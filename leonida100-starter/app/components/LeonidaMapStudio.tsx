"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import type { EnrichedLocation } from "../../lib/location-adapter";
import {
  buildMapEntries,
  buildRegionLabels,
  clusterCellSizeForZoom,
  clusterRadius,
  markerSizeForZoom,
  clusterMapEntries,
  filterMapEntries,
  ingameTileUrl,
  MAP_ATTRIBUTION,
  MAP_DEFAULT_CENTER,
  MAP_DEFAULT_ZOOM,
  MAP_LAND_BOUNDS,
  MAP_MAX_NATIVE_ZOOM,
  MAP_MAX_ZOOM,
  MAP_TILE_SIZE,
  MAP_VIEWS,
  MAP_WORLD_SIZE,
  MAP_WORLD_ZERO,
  INGAME_RANGES,
  type MapEntry,
  type MapFilter,
} from "../../lib/map-core";
import { remapTileImage, type MapPaletteStyle } from "../../lib/map-palette";
import {
  entryInGroup,
  iconForEntry,
  MAP_CATEGORY_GROUPS,
  MAP_ICON_PATHS,
  type MapIconKey,
} from "../../lib/map-icons";

/** Weißes Kategorie-Icon (eigenes SVG) in der Leiste. */
function CategoryIcon({ icon, size = 16 }: { icon: MapIconKey; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d={MAP_ICON_PATHS[icon]} fill="currentColor" fillRule="evenodd" />
    </svg>
  );
}

type MapView = "ingame" | "gtav" | "satellite";
type MapPoint = { x: number; y: number };
export type MapFocusTarget = { id: string; name: string; x: number; y: number; radius?: number | null; precision?: "exact" | "area" };
type MapMarker = MapPoint & {
  id: string;
  name: string;
  color: string;
  createdAt: string;
};

type TileRecord = {
  image: HTMLImageElement;
  status: "loading" | "loaded" | "failed";
};

type HitTarget = { x: number; y: number; r: number; entryIds: string[]; center: MapPoint };

const MAP_STORAGE_KEY = "leonida-custom-map-markers-v1";

function MapCanvas({
  style,
  entries,
  markers,
  placingMarker,
  onPlaceMarker,
  focusTarget,
  selectedId,
  onSelectEntry,
  controlsRef,
}: {
  style: "ingame" | "gtav" | "satellite";
  entries: MapEntry[];
  markers: MapMarker[];
  placingMarker: boolean;
  onPlaceMarker: (point: MapPoint) => void;
  focusTarget: MapFocusTarget | null;
  selectedId: string | null;
  onSelectEntry: (entry: MapEntry | null) => void;
  controlsRef: React.MutableRefObject<{
    zoomBy: (delta: number) => void;
    reset: () => void;
    centerOn: (point: MapPoint, zoom?: number) => void;
  } | null>;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const entriesRef = useRef(entries);
  const markerRef = useRef(markers);
  const placingRef = useRef(placingMarker);
  const onPlaceRef = useRef(onPlaceMarker);
  const onSelectRef = useRef(onSelectEntry);
  const selectedRef = useRef(selectedId);
  const styleRef = useRef(style);
  const redrawRef = useRef<(() => void) | null>(null);

  useEffect(() => { entriesRef.current = entries; }, [entries]);
  useEffect(() => { markerRef.current = markers; }, [markers]);
  useEffect(() => { placingRef.current = placingMarker; }, [placingMarker]);
  useEffect(() => { onPlaceRef.current = onPlaceMarker; }, [onPlaceMarker]);
  useEffect(() => { onSelectRef.current = onSelectEntry; }, [onSelectEntry]);
  useEffect(() => { selectedRef.current = selectedId; }, [selectedId]);
  useEffect(() => { styleRef.current = style; redrawRef.current?.(); }, [style]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const mapCanvas: HTMLCanvasElement = canvas;

    const tileCache = new Map<string, TileRecord>();
    const remapCache = new Map<string, HTMLCanvasElement | null>();
    const getRemappedTile = (z: number, x: number, y: number, image: HTMLImageElement, style: MapPaletteStyle) => {
      const key = `${style}/${z}/${x}/${y}`;
      if (remapCache.has(key)) return remapCache.get(key) ?? null;
      const remapped = remapTileImage(image, style, z * 100000 + x * 1000 + y);
      remapCache.set(key, remapped);
      if (remapCache.size > 420) {
        const oldest = remapCache.keys().next().value;
        if (oldest) remapCache.delete(oldest);
      }
      return remapped;
    };
    const hitTargets: HitTarget[] = [];
    let width = 1;
    let height = 1;
    let raf = 0;
    const map = {
      centerX: focusTarget?.x ?? MAP_DEFAULT_CENTER.x,
      centerY: focusTarget?.y ?? MAP_DEFAULT_CENTER.y,
      zoom: focusTarget ? 3.15 : MAP_DEFAULT_ZOOM,
    };
    const regionLabels = buildRegionLabels(entriesRef.current);
    let fittedToLand = !!focusTarget;
    const pointers = new Map<number, { x: number; y: number }>();
    let moved = false;
    let downX = 0;
    let downY = 0;
    let pinchDistance = 0;

    const getTile = (z: number, x: number, y: number): TileRecord => {
      const key = `${z}/${x}/${y}`;
      const cached = tileCache.get(key);
      if (cached) return cached;
      const image = new Image();
      const record: TileRecord = { image, status: "loading" };
      tileCache.set(key, record);
      image.onload = () => { record.status = "loaded"; scheduleDraw(); };
      image.onerror = () => { record.status = "failed"; scheduleDraw(); };
      image.decoding = "async";
      // Self-hosted auf der eigenen Domain, kein externer Tile-Server.
      image.src = ingameTileUrl(z, x, y);
      return record;
    };

    const worldScale = () => 1024 * Math.pow(2, map.zoom) / MAP_WORLD_SIZE;
    const worldToScreen = (point: MapPoint): MapPoint => {
      const scale = worldScale();
      return {
        x: width / 2 + (point.x - map.centerX) * scale,
        y: height / 2 - (point.y - map.centerY) * scale,
      };
    };
    const screenToWorld = (screenX: number, screenY: number): MapPoint => {
      const scale = worldScale();
      return {
        x: (screenX - width / 2) / scale + map.centerX,
        y: map.centerY - (screenY - height / 2) / scale,
      };
    };
    const clampZoom = (zoom: number) => Math.max(0, Math.min(MAP_MAX_ZOOM, zoom));
    // Startausschnitt: ganz Leonida (Bounds der belegten Marker) einpassen,
    // statt mit viel leerem Ozean zu starten.
    const fitToLand = () => {
      const rect = mapCanvas.getBoundingClientRect();
      const w = Math.max(1, rect.width);
      const h = Math.max(1, rect.height);
      const boundsW = MAP_LAND_BOUNDS.maxX - MAP_LAND_BOUNDS.minX;
      const boundsH = MAP_LAND_BOUNDS.maxY - MAP_LAND_BOUNDS.minY;
      const scale = Math.min((w - 24) / boundsW, (h - 24) / boundsH);
      map.centerX = (MAP_LAND_BOUNDS.minX + MAP_LAND_BOUNDS.maxX) / 2;
      map.centerY = (MAP_LAND_BOUNDS.minY + MAP_LAND_BOUNDS.maxY) / 2;
      map.zoom = clampZoom(Math.log2(scale * MAP_WORLD_SIZE / 1024));
    };

    function drawFallback(z: number, x: number, y: number, dx: number, dy: number, size: number) {
      if (z <= 0) return;
      const parentX = Math.floor(x / 2);
      const parentY = Math.floor(y / 2);
      const parent = getTile(z - 1, parentX, parentY);
      if (parent.status !== "loaded") return;
      const sx = (x - parentX * 2) * parent.image.naturalWidth / 2;
      const sy = (y - parentY * 2) * parent.image.naturalHeight / 2;
      const sw = parent.image.naturalWidth / 2;
      const sh = parent.image.naturalHeight / 2;
      const src = styleRef.current === "gtav"
        ? parent.image
        : getRemappedTile(z - 1, parentX, parentY, parent.image, styleRef.current) ?? parent.image;
      context!.drawImage(src, sx, sy, sw, sh, dx, dy, size, size);
    }

    const iconPathCache = new Map<MapIconKey, Path2D>();
    const getIconPath = (icon: MapIconKey): Path2D => {
      let path = iconPathCache.get(icon);
      if (!path) { path = new Path2D(MAP_ICON_PATHS[icon]); iconPathCache.set(icon, path); }
      return path;
    };
    // Ingame-Marker: winziges weißes Kategorie-Icon in kleinem dunklem
    // Kreis (max. 21px, Gesamtansicht 13px), kein großer schwarzer Kasten.
    // Gefunden = grüner Kreis + Haken, unsicher = gelbe Raute wie Ingame.
    const drawIconBadge = (
      x: number, y: number, icon: MapIconKey,
      opts: { size: number; found?: boolean; warning?: boolean; selected?: boolean; dimmed?: boolean },
    ) => {
      const size = opts.size;
      const half = size / 2;
      context!.save();
      context!.shadowColor = "rgba(0,0,0,0.55)";
      context!.shadowBlur = 2;
      context!.fillStyle = opts.found ? "rgba(18,92,64,0.92)" : opts.dimmed ? "rgba(30,34,48,0.78)" : "rgba(13,17,34,0.85)";
      context!.beginPath();
      context!.arc(x, y, half, 0, Math.PI * 2);
      context!.fill();
      context!.shadowBlur = 0;
      context!.lineWidth = opts.selected ? 2 : 1;
      context!.strokeStyle = opts.selected ? "#ff58ad" : opts.warning ? "#ffb84d" : "rgba(255,255,255,0.65)";
      context!.stroke();
      const iconSize = size * 0.78;
      context!.translate(x - iconSize / 2, y - iconSize / 2);
      context!.scale(iconSize / 24, iconSize / 24);
      context!.fillStyle = opts.found ? "#b8ffd9" : "#fff";
      context!.fill(getIconPath(icon), "evenodd");
      context!.restore();
      if (opts.warning) {
        context!.save();
        context!.translate(x + half - 0.5, y - half + 0.5);
        context!.rotate(Math.PI / 4);
        context!.fillStyle = "#ffd23e";
        context!.strokeStyle = "#7a5200";
        context!.lineWidth = 1;
        context!.fillRect(-2.6, -2.6, 5.2, 5.2);
        context!.strokeRect(-2.6, -2.6, 5.2, 5.2);
        context!.restore();
      }
      if (opts.found) {
        context!.save();
        context!.fillStyle = "#2fbf8f";
        context!.beginPath();
        context!.arc(x + half - 0.5, y + half - 0.5, 4.2, 0, Math.PI * 2);
        context!.fill();
        context!.lineWidth = 1.4;
        context!.strokeStyle = "#fff";
        context!.stroke();
        context!.fillStyle = "#fff";
        context!.font = "800 6.5px Inter, Arial, sans-serif";
        context!.textAlign = "center";
        context!.fillText("✓", x + half - 0.5, y + half + 1.8);
        context!.restore();
      }
    };

    function drawEntryMarkers() {
      hitTargets.length = 0;
      if (focusTarget) {
        const { x, y } = worldToScreen(focusTarget);
        const scale = worldScale();
        const areaRadius = focusTarget.radius && focusTarget.radius > 0
          ? Math.max(26, focusTarget.radius * scale)
          : 26;
        context!.save();
        context!.shadowColor = "#ff58ad";
        context!.shadowBlur = 22;
        context!.fillStyle = focusTarget.precision === "area" || focusTarget.radius
          ? "rgba(255, 88, 173, 0.18)"
          : "rgba(255, 88, 173, 0.10)";
        context!.strokeStyle = "#ff75c5";
        context!.lineWidth = 3;
        context!.beginPath();
        context!.arc(x, y, areaRadius, 0, Math.PI * 2);
        context!.fill();
        context!.stroke();
        context!.shadowBlur = 0;
        context!.fillStyle = "#ff58ad";
        context!.beginPath();
        context!.arc(x, y, 7, 0, Math.PI * 2);
        context!.fill();
        context!.lineWidth = 2;
        context!.strokeStyle = "#fff";
        context!.stroke();
        context!.font = "700 12px Inter, Arial, sans-serif";
        const textWidth = context!.measureText(focusTarget.name).width;
        const labelWidth = Math.min(width - 32, textWidth + 24);
        context!.fillStyle = "rgba(8, 11, 19, 0.9)";
        context!.fillRect(Math.max(16, x - labelWidth / 2), Math.max(18, y - areaRadius - 43), labelWidth, 28);
        context!.fillStyle = "#fff";
        context!.textAlign = "center";
        context!.fillText(focusTarget.name, width / 2, Math.max(36, y - areaRadius - 25), labelWidth - 12);
        context!.restore();
        return;
      }

      const clusters = clusterMapEntries(entriesRef.current, clusterCellSizeForZoom(map.zoom));
      for (const cluster of clusters) {
        const { x, y } = worldToScreen(cluster);
        if (x < -80 || x > width + 80 || y < -80 || y > height + 80) continue;
        context!.save();
        if (cluster.count > 1) {
          const markerSize = markerSizeForZoom(map.zoom, width < 640);
          const badgeR = clusterRadius(cluster.count, width < 640);
          hitTargets.push({ x, y, r: 18, entryIds: cluster.entries.map(e => e.id), center: { x: cluster.x, y: cluster.y } });
          const dominant = cluster.entries[0];
          drawIconBadge(x, y, iconForEntry(dominant.category, dominant.subcategory), {
            size: markerSize,
            found: cluster.foundCount === cluster.count,
            warning: cluster.warningCount > 0,
          });
          // Kleine, dezente Zähl-Blase (max. 15px) statt knallpinker Riesenblase.
          context!.save();
          const badgeX = x + markerSize / 2 - 1;
          const badgeY = y - markerSize / 2 + 1;
          context!.fillStyle = "rgba(27,31,58,0.94)";
          context!.beginPath();
          context!.arc(badgeX, badgeY, badgeR, 0, Math.PI * 2);
          context!.fill();
          context!.lineWidth = 1;
          context!.strokeStyle = "rgba(255,255,255,0.85)";
          context!.stroke();
          context!.fillStyle = "#fff";
          context!.font = "800 8px Inter, Arial, sans-serif";
          context!.textAlign = "center";
          context!.fillText(String(cluster.count), badgeX, badgeY + 2.8);
          context!.restore();
        } else {
          const entry = cluster.entries[0];
          const selected = entry.id === selectedRef.current;
          hitTargets.push({ x, y, r: 18, entryIds: [entry.id], center: { x: entry.x, y: entry.y } });
          if (entry.precision === "area" && entry.radius) {
            const areaRadius = Math.max(18, entry.radius * worldScale());
            context!.fillStyle = "rgba(255, 88, 173, 0.14)";
            context!.strokeStyle = "rgba(255, 117, 197, 0.75)";
            context!.lineWidth = 2;
            context!.beginPath();
            context!.arc(x, y, areaRadius, 0, Math.PI * 2);
            context!.fill();
            context!.stroke();
          }
          drawIconBadge(x, y, iconForEntry(entry.category, entry.subcategory), {
            size: selected ? 24 : markerSizeForZoom(map.zoom, width < 640),
            found: entry.found,
            warning: !!entry.warning,
            selected,
            dimmed: !entry.countsTowardGoal,
          });
          if (map.zoom >= 2.2 || selected) {
            context!.font = "700 11px Inter, Arial, sans-serif";
            const label = entry.title.length > 34 ? `${entry.title.slice(0, 33)}…` : entry.title;
            const textWidth = context!.measureText(label).width;
            context!.fillStyle = "rgba(8, 11, 19, 0.82)";
            context!.fillRect(x + 13, y - 11, textWidth + 12, 22);
            context!.fillStyle = "#fff";
            context!.textAlign = "left";
            context!.fillText(label, x + 19, y + 4);
          }
        }
        context!.restore();
      }

      for (const marker of markerRef.current) {
        const { x, y } = worldToScreen(marker);
        if (x < -120 || x > width + 120 || y < -90 || y > height + 90) continue;
        context!.save();
        context!.shadowColor = "#000b";
        context!.shadowBlur = 10;
        context!.fillStyle = marker.color || "#ff4fa3";
        context!.beginPath();
        context!.arc(x, y, 7, 0, Math.PI * 2);
        context!.fill();
        context!.lineWidth = 2;
        context!.strokeStyle = "#fff";
        context!.stroke();
        context!.shadowBlur = 0;
        context!.font = "700 12px Inter, Arial, sans-serif";
        const textWidth = context!.measureText(marker.name).width;
        context!.fillStyle = "rgba(8, 11, 19, 0.82)";
        context!.fillRect(x + 12, y - 11, textWidth + 12, 22);
        context!.fillStyle = "#fff";
        context!.textAlign = "left";
        context!.fillText(marker.name, x + 18, y + 4);
        context!.restore();
      }
    }

    function drawRegionLabels() {
      if (focusTarget) return;
      const drawn: { x: number; y: number }[] = [];
      context!.save();
      context!.textAlign = "center";
      for (const label of regionLabels) {
        if (label.tier === 2 && map.zoom < 1.5) continue;
        const { x, y } = worldToScreen(label);
        if (x < 40 || x > width - 40 || y < 24 || y > height - 16) continue;
        if (drawn.some(d => Math.hypot(d.x - x, d.y - y) < 86)) continue;
        drawn.push({ x, y });
        const size = label.tier === 1 ? Math.min(30, 16 + map.zoom * 4.5) : Math.min(14, 10 + map.zoom * 1.2);
        context!.font = `800 ${size}px Inter, Arial, sans-serif`;
        try { (context as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = label.tier === 1 ? "3px" : "1px"; } catch { /* ältere Browser */ }
        context!.lineWidth = label.tier === 1 ? 5 : 3.5;
        context!.strokeStyle = "rgba(6, 12, 22, 0.9)";
        context!.strokeText(label.name.toUpperCase(), x, y);
        context!.fillStyle = label.tier === 1 ? "rgba(255,255,255,0.95)" : "rgba(230,240,255,0.9)";
        context!.fillText(label.name.toUpperCase(), x, y);
      }
      try { (context as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = "0px"; } catch { /* ignore */ }
      context!.restore();
    }

    function draw() {
      raf = 0;
      if (!fittedToLand) { fitToLand(); fittedToLand = true; }
      const rect = mapCanvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const pixelWidth = Math.max(1, Math.floor(width * dpr));
      const pixelHeight = Math.max(1, Math.floor(height * dpr));
      if (mapCanvas.width !== pixelWidth || mapCanvas.height !== pixelHeight) {
        mapCanvas.width = pixelWidth;
        mapCanvas.height = pixelHeight;
      }
      context!.setTransform(dpr, 0, 0, dpr, 0, 0);
      context!.imageSmoothingEnabled = true;
      context!.imageSmoothingQuality = "high";
      context!.clearRect(0, 0, width, height);
      const gtav = styleRef.current === "gtav";
      context!.fillStyle = gtav ? "#cfc7ab" : styleRef.current === "satellite" ? "#042a54" : "#0092b4";
      context!.fillRect(0, 0, width, height);

      // Höchste passende Tile-Stufe wählen (ceil statt floor): Tiles
      // werden nur herunter-, nie hochskaliert -> scharf beim Reinzoomen.
      const z = Math.max(0, Math.min(MAP_MAX_NATIVE_ZOOM, Math.ceil(map.zoom)));
      const scale = Math.pow(2, map.zoom - z);
      const drawSize = MAP_TILE_SIZE * scale;
      const baseScale = 1024 * Math.pow(2, z) / MAP_WORLD_SIZE;
      const centerPixelX = (map.centerX + MAP_WORLD_ZERO) * baseScale;
      const centerPixelY = (MAP_WORLD_ZERO - map.centerY) * baseScale;
      const offsetX = width / 2 - centerPixelX * scale;
      const offsetY = height / 2 - centerPixelY * scale;
      const [x0, y0, x1, y1] = INGAME_RANGES[z];
      const minX = Math.max(x0, Math.floor((0 - offsetX) / drawSize));
      const maxX = Math.min(x1, Math.ceil((width - offsetX) / drawSize) - 1);
      const minY = Math.max(y0, Math.floor((0 - offsetY) / drawSize));
      const maxY = Math.min(y1, Math.ceil((height - offsetY) / drawSize) - 1);

      let loadedVisibleTiles = 0;
      let failedVisibleTiles = 0;
      context!.save();
      if (gtav) {
        // Eigener GTA-V-Style auf denselben internen Tiles: reduzierte,
        // helle Kartenfarben statt fremder Tile-Quelle.
        context!.filter = "sepia(0.55) saturate(0.35) contrast(1.05) brightness(1.1)";
      }
      // Ingame/Satellit: eigene Tiles per Canvas-Palette umgefärbt
      // (lib/map-palette.ts), keine Fremd-Bilder, alles intern.
      for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          const dx = offsetX + x * drawSize;
          const dy = offsetY + y * drawSize;
          const tile = getTile(z, x, y);
          if (tile.status === "loaded") {
            loadedVisibleTiles++;
            const src = gtav
              ? tile.image
              : getRemappedTile(z, x, y, tile.image, styleRef.current as MapPaletteStyle) ?? tile.image;
            context!.drawImage(src, dx, dy, drawSize, drawSize);
          } else {
            if (tile.status === "failed") failedVisibleTiles++;
            drawFallback(z, x, y, dx, dy, drawSize);
          }
        }
      }
      context!.restore();

      if (styleRef.current === "ingame") {
        // Feines Koordinatenraster wie auf der Poster-Referenz (Spec v1.0):
        // Linien im Welt-Raster plus Spalten-/Zeilen-Koordinaten am Rand.
        context!.save();
        const gridWorld = 4096;
        const gridPx = gridWorld * worldScale();
        if (gridPx > 42) {
          context!.strokeStyle = "rgba(255,255,255,0.20)";
          context!.lineWidth = 1;
          context!.beginPath();
          const startCol = Math.ceil(screenToWorld(0, 0).x / gridWorld);
          const endCol = Math.floor(screenToWorld(width, 0).x / gridWorld);
          for (let col = startCol; col <= endCol; col++) {
            const gx = worldToScreen({ x: col * gridWorld, y: 0 }).x;
            context!.moveTo(gx, 0); context!.lineTo(gx, height);
          }
          const startRow = Math.ceil(screenToWorld(0, height).y / gridWorld);
          const endRow = Math.floor(screenToWorld(0, 0).y / gridWorld);
          for (let row = startRow; row <= endRow; row++) {
            const gy = worldToScreen({ x: 0, y: row * gridWorld }).y;
            context!.moveTo(0, gy); context!.lineTo(width, gy);
          }
          context!.stroke();
          // Koordinaten-Beschriftung (1-9 / A-M) dezent am oberen/linken Rand
          context!.font = "700 9px Inter, Arial, sans-serif";
          context!.fillStyle = "rgba(255,255,255,0.75)";
          context!.textAlign = "center";
          for (let col = startCol; col <= endCol; col++) {
            const gx = worldToScreen({ x: (col + 0.5) * gridWorld, y: 0 }).x;
            if (gx > 52 && gx < width - 8) context!.fillText(String(((col % 9) + 9) % 9 + 1), gx, 12);
          }
          for (let row = startRow; row <= endRow; row++) {
            const gy = worldToScreen({ x: 0, y: (row + 0.5) * gridWorld }).y;
            if (gy > 16 && gy < height - 8) context!.fillText(String.fromCharCode(65 + (((-row) % 13) + 13) % 13), width - 10, gy + 3);
          }
        }
        context!.restore();
      }

      if (loadedVisibleTiles === 0) {
        const label = failedVisibleTiles > 0
          ? "Kartendaten auf dieser Domain nicht gefunden"
          : "Leonida-Karte wird geladen …";
        context!.save();
        context!.fillStyle = "rgba(6, 11, 19, 0.78)";
        context!.fillRect(width / 2 - 180, height / 2 - 23, 360, 46);
        context!.fillStyle = failedVisibleTiles > 0 ? "#ffc2c2" : "#c5f8ee";
        context!.font = "700 12px Inter, Arial, sans-serif";
        context!.textAlign = "center";
        context!.fillText(label, width / 2, height / 2 + 4);
        context!.restore();
      }

      drawEntryMarkers();
      drawRegionLabels();

      if (placingRef.current) {
        context!.save();
        context!.fillStyle = "rgba(4, 8, 15, 0.78)";
        context!.fillRect(16, 16, 255, 34);
        context!.fillStyle = "#82f0e2";
        context!.font = "700 12px Inter, Arial, sans-serif";
        context!.textAlign = "left";
        context!.fillText("KLICKE AUF DIE KARTE, UM EINEN MARKER ZU SETZEN", 27, 38);
        context!.restore();
      }
    }

    function scheduleDraw() {
      if (!raf) raf = requestAnimationFrame(draw);
    }
    redrawRef.current = scheduleDraw;

    controlsRef.current = {
      zoomBy: (delta: number) => {
        map.zoom = clampZoom(map.zoom + delta);
        scheduleDraw();
      },
      reset: () => {
        fitToLand();
        scheduleDraw();
      },
      centerOn: (point: MapPoint, zoom?: number) => {
        map.centerX = point.x;
        map.centerY = point.y;
        if (zoom !== undefined) map.zoom = clampZoom(zoom);
        scheduleDraw();
      },
    };

    function onPointerDown(event: PointerEvent) {
      if (event.button !== 0 && event.pointerType === "mouse") return;
      mapCanvas.setPointerCapture(event.pointerId);
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pointers.size === 1) {
        moved = false;
        downX = event.clientX;
        downY = event.clientY;
      }
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        pinchDistance = Math.hypot(a.x - b.x, a.y - b.y);
        moved = true;
      }
    }

    function onPointerMove(event: PointerEvent) {
      const previous = pointers.get(event.pointerId);
      if (!previous) return;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        const distance = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinchDistance > 0 && distance > 0) {
          map.zoom = clampZoom(map.zoom + Math.log2(distance / pinchDistance));
        }
        pinchDistance = distance;
        moved = true;
        scheduleDraw();
        return;
      }
      if (placingRef.current) return;
      const dx = event.clientX - previous.x;
      const dy = event.clientY - previous.y;
      if (Math.hypot(event.clientX - downX, event.clientY - downY) > 4) moved = true;
      if (moved) {
        const scale = worldScale();
        map.centerX -= dx / scale;
        map.centerY += dy / scale;
        scheduleDraw();
      }
    }

    function onPointerUp(event: PointerEvent) {
      const wasPinching = pointers.size > 1;
      pointers.delete(event.pointerId);
      if (wasPinching || moved) return;
      const rect = mapCanvas.getBoundingClientRect();
      const px = event.clientX - rect.left;
      const py = event.clientY - rect.top;
      if (placingRef.current) {
        onPlaceRef.current(screenToWorld(px, py));
        scheduleDraw();
        return;
      }
      const hit = [...hitTargets].reverse().find(target => Math.hypot(target.x - px, target.y - py) <= target.r);
      if (!hit) {
        onSelectRef.current(null);
        return;
      }
      if (hit.entryIds.length > 1) {
        map.centerX = hit.center.x;
        map.centerY = hit.center.y;
        map.zoom = clampZoom(map.zoom + 1);
        scheduleDraw();
        return;
      }
      const entry = entriesRef.current.find(candidate => candidate.id === hit.entryIds[0]) ?? null;
      onSelectRef.current(entry);
      scheduleDraw();
    }

    function onPointerCancel(event: PointerEvent) {
      pointers.delete(event.pointerId);
    }

    function onWheel(event: WheelEvent) {
      event.preventDefault();
      const rect = mapCanvas.getBoundingClientRect();
      const px = event.clientX - rect.left;
      const py = event.clientY - rect.top;
      const before = screenToWorld(px, py);
      const nextZoom = clampZoom(map.zoom - event.deltaY * 0.0015);
      if (Math.abs(nextZoom - map.zoom) < 0.0001) return;
      map.zoom = nextZoom;
      const scale = worldScale();
      map.centerX = before.x - (px - width / 2) / scale;
      map.centerY = before.y + (py - height / 2) / scale;
      scheduleDraw();
    }

    mapCanvas.addEventListener("pointerdown", onPointerDown);
    mapCanvas.addEventListener("pointermove", onPointerMove);
    mapCanvas.addEventListener("pointerup", onPointerUp);
    mapCanvas.addEventListener("pointercancel", onPointerCancel);
    mapCanvas.addEventListener("wheel", onWheel, { passive: false });
    mapCanvas.addEventListener("contextmenu", event => event.preventDefault());
    window.addEventListener("resize", scheduleDraw);
    const observer = new ResizeObserver(scheduleDraw);
    observer.observe(mapCanvas);
    draw();

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", scheduleDraw);
      mapCanvas.removeEventListener("pointerdown", onPointerDown);
      mapCanvas.removeEventListener("pointermove", onPointerMove);
      mapCanvas.removeEventListener("pointerup", onPointerUp);
      mapCanvas.removeEventListener("pointercancel", onPointerCancel);
      mapCanvas.removeEventListener("wheel", onWheel);
      tileCache.clear();
      remapCache.clear();
      if (raf) cancelAnimationFrame(raf);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusTarget?.id]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.style.cursor = placingMarker ? "crosshair" : "grab";
  }, [placingMarker]);

  return <canvas ref={canvasRef} className="leonidaMapCanvas" aria-label="GTA VI Ingame-Karte mit Fundorten" />;
}

export default function LeonidaMapStudio({
  locations,
  found,
  onToggleFound,
  focusTarget,
  onClearFocus,
}: {
  locations: EnrichedLocation[];
  found: Record<string, boolean>;
  onToggleFound: (id: string) => void;
  focusTarget: MapFocusTarget | null;
  onClearFocus: () => void;
}) {
  const [view, setView] = useState<MapView>("ingame");
  const [markers, setMarkers] = useState<MapMarker[]>([]);
  const [markersReady, setMarkersReady] = useState(false);
  const [placingMarker, setPlacingMarker] = useState(false);
  const [draftPoint, setDraftPoint] = useState<MapPoint | null>(null);
  const [draftName, setDraftName] = useState("");
  const [mapError, setMapError] = useState<string | null>(null);
  const [showOwnMarkers, setShowOwnMarkers] = useState(true);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<MapFilter>("all");
  const [selected, setSelected] = useState<MapEntry | null>(null);
  const [activeGroups, setActiveGroups] = useState<Set<string>>(
    () => new Set(MAP_CATEGORY_GROUPS.map(group => group.id)),
  );
  const toggleGroup = useCallback((id: string) => {
    setActiveGroups(current => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }, []);
  const controlsRef = useRef<{
    zoomBy: (delta: number) => void;
    reset: () => void;
    centerOn: (point: MapPoint, zoom?: number) => void;
  } | null>(null);

  const { entries, stats } = useMemo(() => buildMapEntries(locations, found), [locations, found]);
  const groupCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const group of MAP_CATEGORY_GROUPS) {
      counts.set(group.id, entries.filter(entry => entryInGroup(entry, group)).length);
    }
    return counts;
  }, [entries]);
  const visibleEntries = useMemo(
    () => filterMapEntries(entries, { query, filter })
      .filter(entry => MAP_CATEGORY_GROUPS.some(
        group => activeGroups.has(group.id) && entryInGroup(entry, group),
      )),
    [entries, query, filter, activeGroups],
  );
  const searchResults = useMemo(
    () => (query.trim() ? visibleEntries.slice(0, 8) : []),
    [query, visibleEntries],
  );
  const selectedLive = selected ? entries.find(entry => entry.id === selected.id) ?? null : null;

  useEffect(() => {
    try {
      const saved = localStorage.getItem(MAP_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setMarkers(parsed);
      }
    } catch {
      // Ignore a malformed local marker backup and keep the empty list.
    } finally {
      setMarkersReady(true);
    }
  }, []);

  useEffect(() => {
    if (!markersReady) return;
    try {
      localStorage.setItem(MAP_STORAGE_KEY, JSON.stringify(markers));
    } catch {
      setMapError("Der Browser konnte die Markierungen nicht lokal speichern.");
    }
  }, [markers, markersReady]);

  const startMarkerPlacement = useCallback(() => {
    setDraftPoint(null);
    setDraftName("");
    setPlacingMarker(true);
    setMapError(null);
  }, []);

  const onPlaceMarker = useCallback((point: MapPoint) => {
    setDraftPoint(point);
    setDraftName(`Eigener Marker ${markers.length + 1}`);
    setPlacingMarker(false);
  }, [markers.length]);

  const saveDraft = useCallback((event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!draftPoint) return;
    const name = draftName.trim() || `Eigener Marker ${markers.length + 1}`;
    const marker: MapMarker = {
      id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name,
      x: Math.round(draftPoint.x),
      y: Math.round(draftPoint.y),
      color: "#ff58ad",
      createdAt: new Date().toISOString()
    };
    setMarkers(current => [...current, marker]);
    setDraftPoint(null);
    setDraftName("");
  }, [draftPoint, draftName, markers.length]);

  const deleteMarker = useCallback((id: string) => {
    setMarkers(current => current.filter(marker => marker.id !== id));
  }, []);

  const cancelMarkerPlacement = useCallback(() => {
    setPlacingMarker(false);
    setDraftPoint(null);
    setDraftName("");
  }, []);

  const jumpToEntry = useCallback((entry: MapEntry) => {
    setSelected(entry);
    controlsRef.current?.centerOn({ x: entry.x, y: entry.y }, 3.4);
  }, []);

  return (
    <section className="leonidaMapStudio">
      <div className="mapStudioHeader">
        <div>
          <div className="eyebrow">LEONIDA / INTERAKTIVE KARTE</div>
          <h2>Deine Karte von Leonida</h2>
          <p>
            Alle Ansichten, Zoomstufen und Marker bleiben direkt in LEONIDA.
            {stats.mappedCount} von {stats.catalogCount} Fundorten haben eine belegte Koordinate
            und stehen als Marker auf der Karte ({stats.mappedFoundCount} gefunden);
            für {stats.unmappedCount} ist die Position noch offen und wird nicht geschätzt.
          </p>
        </div>
        <div className="mapStudioActions">
          <button
            className={placingMarker ? "placeMarkerButton active" : "placeMarkerButton"}
            onClick={placingMarker ? cancelMarkerPlacement : startMarkerPlacement}
            title="Eigenen Marker auf der Karte platzieren"
          >
            {placingMarker ? "Platzieren abbrechen" : "＋ Marker setzen"}
          </button>
        </div>
      </div>

      <div className="mapModeBar mapModeBarStudio" role="group" aria-label="Kartenansicht auswählen">
        {MAP_VIEWS.map(mapView => (
          <button
            key={mapView.id}
            className={view === mapView.id ? "active" : ""}
            onClick={() => {
              if (mapView.internalPath) {
                try {
                  localStorage.setItem("leonida-map-core-handoff", JSON.stringify({
                    view: mapView.id, catalogCount: stats.catalogCount,
                    mappedCount: stats.mappedCount, goalCount: stats.goalCount,
                    foundStorageKey: "leonida-progress", at: new Date().toISOString(),
                  }));
                } catch { /* Handoff ist nur ein Beleg, kein Blocker. */ }
                window.location.assign(mapView.internalPath);
                return;
              }
              setView(mapView.id as MapView);
              setMapError(null);
            }}
          >
            {mapView.label}
          </button>
        ))}
        <div className="mapModeSpacer" />
        {focusTarget ? (
          <button className="mapFocusResetButton" onClick={onClearFocus}>Alle Fundorte anzeigen</button>
        ) : (
          <button className={showOwnMarkers ? "markerVisibilityButton active" : "markerVisibilityButton"} onClick={() => setShowOwnMarkers(value => !value)}>
            {showOwnMarkers ? "Eigene Marker sichtbar" : "Eigene Marker ausgeblendet"} · {markers.length}
          </button>
        )}
      </div>

      <div className="mapToolbar">
        <label className="mapSearch">
          <span>Fundort auf der Karte suchen</span>
          <input
            value={query}
            onChange={event => setQuery(event.target.value)}
            placeholder="Name, Gebiet oder Kategorie …"
          />
        </label>
        <label className="mapFilter">
          <span>Anzeigen</span>
          <select value={filter} onChange={event => setFilter(event.target.value as MapFilter)} >
            <option value="all">Alle Marker ({entries.length})</option>
            <option value="open">Nur offen</option>
            <option value="done">Nur gefunden</option>
            <option value="warnings">Nur mit Warnung</option>
            <option value="confidence">Position nur ungefähr bekannt</option>
          </select>
        </label>
        <div className="mapToolbarInfo">
          {visibleEntries.length} Marker auf der Karte · {stats.goalCount} Ziele für 100 % · {stats.unmappedCount} Fundorte noch ohne genaue Position
        </div>
        <div className="mapLegend" aria-label="Kartenlegende">
          <span><i className="legendCluster">12</i> Kleines Symbol mit Zahl = mehrere Fundorte, antippen zoomt rein</span>
          <span><i className="legendDot" /> Weißes Symbol = Kategorie des Fundorts, links filterbar</span>
          <span><i className="legendDone" /> Grün = gefunden</span>
          <span><i className="legendWarn" /> Gelbe Raute = Position noch unsicher</span>
        </div>
        {searchResults.length > 0 && (
          <div className="mapSearchResults">
            {searchResults.map(entry => (
              <button key={entry.id} onClick={() => jumpToEntry(entry)}>
                <b>{entry.title}</b>
                <small>{entry.region}{entry.found ? " · gefunden" : ""}{entry.warning ? " · Warnung" : ""}</small>
              </button>
            ))}
          </div>
        )}
      </div>

      {focusTarget && (
        <div className="mapFocusBanner">
          <span>FOKUSANSICHT</span>
          <b>{focusTarget.name}</b>
          <small>{focusTarget.precision === "area" || focusTarget.radius ? "Nur das markierte Fundgebiet wird angezeigt." : "Nur der gesuchte Fundort wird angezeigt."}</small>
        </div>
      )}
      <div className="mapStudioViewport">
        <MapCanvas
            key={focusTarget?.id ?? "all"}
            style={view}
            entries={focusTarget ? [] : visibleEntries}
            markers={!focusTarget && showOwnMarkers ? markers : []}
            placingMarker={placingMarker}
            onPlaceMarker={onPlaceMarker}
            focusTarget={focusTarget}
            selectedId={selectedLive?.id ?? null}
            onSelectEntry={setSelected}
            controlsRef={controlsRef}
          />
        {!focusTarget && (
          <nav className="mapCategoryRail" aria-label="Kategorien filtern">
            <button
              className={activeGroups.size === MAP_CATEGORY_GROUPS.length ? "active" : ""}
              title="Alle Kategorien anzeigen"
              aria-label="Alle Kategorien anzeigen"
              onClick={() => setActiveGroups(new Set(MAP_CATEGORY_GROUPS.map(group => group.id)))}
            >
              <CategoryIcon icon="all" />
              <small>Alle</small>
              {activeGroups.size === MAP_CATEGORY_GROUPS.length && <i className="railDiamond" aria-hidden="true" />}
            </button>
            {MAP_CATEGORY_GROUPS.map(group => {
              const count = groupCounts.get(group.id) ?? 0;
              const soon = count === 0;
              const active = activeGroups.has(group.id) && !soon;
              return (
                <button
                  key={group.id}
                  className={`${active ? "active" : ""}${soon ? " soon" : ""}`}
                  title={soon ? `${group.label}: bald, noch keine Daten (0 Marker)` : `${group.label} (${count} Marker) ${active ? "ausblenden" : "einblenden"}`}
                  aria-label={soon ? `${group.label}: bald, noch keine Daten` : `${group.label} ${active ? "ausblenden" : "einblenden"}`}
                  aria-pressed={soon ? undefined : active}
                  aria-disabled={soon || undefined}
                  onClick={() => { if (!soon) toggleGroup(group.id); }}
                >
                  <CategoryIcon icon={group.icon} />
                  <small>{soon ? "bald" : group.label}</small>
                  {active && <i className="railDiamond" aria-hidden="true" />}
                </button>
              );
            })}
          </nav>
        )}
        <div className="mapZoomControls" role="group" aria-label="Karte zoomen">
            <button aria-label="Hineinzoomen" onClick={() => controlsRef.current?.zoomBy(0.6)}>＋</button>
            <button aria-label="Herauszoomen" onClick={() => controlsRef.current?.zoomBy(-0.6)}>−</button>
            <button aria-label="Ansicht zurücksetzen" onClick={() => controlsRef.current?.reset()}>⌂</button>
        </div>
        {selectedLive && (
          <div className="mapEntryCard">
            <button className="mapEntryClose" aria-label="Fundort schließen" onClick={() => setSelected(null)}>×</button>
            <div className="draftEyebrow">{selectedLive.subcategory || selectedLive.category}</div>
            <b>{selectedLive.title}</b>
            <small>{selectedLive.region}</small>
            {selectedLive.warning && <span className="mapEntryWarning">{selectedLive.warning}</span>}
            <span>
              {selectedLive.precision === "area" ? "Position: ungefähres Gebiet" : "Position: genauer Punkt"}
              {selectedLive.countsTowardGoal ? " · zählt für die 100 %" : " · zählt nicht für die 100 %"}
            </span>
            {selectedLive.coordinateConfidence && <span>Wie sicher die Position ist: {selectedLive.coordinateConfidence}</span>}
            {selectedLive.coordinateMatchMethod && <span>Zuordnung: {selectedLive.coordinateMatchMethod}</span>}
            {selectedLive.duplicateNote && <span>Möglicher Doppel-Eintrag (noch nicht zusammengeführt): {selectedLive.duplicateNote}</span>}
            {(selectedLive.coordinateSourceName || selectedLive.coordinateSource) && (
              <span>Koordinatenquelle: {selectedLive.coordinateSourceName || selectedLive.coordinateSource}</span>
            )}
            <button
              className={selectedLive.found ? "mapEntryFound done" : "mapEntryFound"}
              onClick={() => onToggleFound(selectedLive.id)}
            >
              {selectedLive.found ? "✓ Gefunden – rückgängig machen" : "Als gefunden markieren"}
            </button>
          </div>
        )}
        {placingMarker && (
          <div className="mapPlacementHint">
            <span className="placementDot" /> Klicke auf die Karte, um deinen Marker zu setzen.
          </div>
        )}
        {draftPoint && (
          <form className="mapMarkerDraft" onSubmit={saveDraft}>
            <div className="draftEyebrow">NEUER MARKER</div>
            <label htmlFor="marker-name">Name deiner Markierung</label>
            <input id="marker-name" autoFocus maxLength={60} value={draftName} onChange={event => setDraftName(event.target.value)} />
            <p>X {draftPoint.x.toFixed(0)} · Y {draftPoint.y.toFixed(0)}</p>
            <div className="draftActions">
              <button type="button" className="secondary" onClick={cancelMarkerPlacement}>Abbrechen</button>
              <button type="submit">Marker speichern</button>
            </div>
          </form>
        )}
        {mapError && <div className="mapErrorBanner">{mapError}</div>}
      </div>

      <div className="mapStudioBottom">
        <div className="mapCredits">
          <b>Kartendaten & Lizenzen</b>
          {MAP_ATTRIBUTION.map(line => <span key={line}>{line}</span>)}
          <span>Satellit 2D: stilisierte Satelliten-Ansicht aus eigenen Kartendaten, keine echten Satellitenbilder und keine fremden Bilddaten.</span>
          <span>Ingame-Karte, GTA-V-Style und Atlas-2D/3D werden unter unserer eigenen LEONIDA-Domain bereitgestellt. Keine fremden Karten-Webseiten, keine Karten-iFrames, keine externen Tile-Server.</span>
        </div>
        {markers.length > 0 && (
          <div className="customMarkerList">
            <div className="customMarkerListTitle">
              <b>Deine eigenen Marker</b>
              <span>{markers.length} gespeichert</span>
            </div>
            {markers.map(marker => (
              <div className="customMarkerRow" key={marker.id}>
                <span className="customMarkerSwatch" style={{ background: marker.color }} />
                <div>
                  <b>{marker.name}</b>
                  <small>X {marker.x} · Y {marker.y}</small>
                </div>
                <button aria-label={`Marker ${marker.name} löschen`} title="Marker löschen" onClick={() => deleteMarker(marker.id)}>×</button>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
