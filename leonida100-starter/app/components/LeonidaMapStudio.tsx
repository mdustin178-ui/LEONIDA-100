"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";

type MapView = "ingame" | "satellite" | "3d";
type MapPoint = { x: number; y: number };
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

type GtadbLandmark = {
  id: string;
  name: string;
  color: string;
  igCoordinates: [number, number];
};

type GtadbMapInstance = {
  element: HTMLDivElement;
  show: () => void;
  hide: () => void;
  set: (values: Record<string, unknown>) => void;
  addEventListener: (type: string, callback: (event: CustomEvent) => void) => void;
};

declare global {
  interface Window {
    gtadb?: {
      Map3D?: (options: Record<string, unknown>) => GtadbMapInstance;
    };
  }
}

const MAP_STORAGE_KEY = "leonida-custom-map-markers-v1";
const ZERO = 16384;
const MAP_SIZE = 32768;
const TILE_SIZE = 256;

const INGAME_RANGES: Record<number, [number, number, number, number]> = {
  0: [0, 0, 3, 3],
  1: [1, 1, 6, 6],
  2: [2, 2, 12, 12],
  3: [5, 5, 25, 24],
  4: [10, 10, 51, 49],
  5: [20, 20, 103, 99]
};

let gtadbScriptPromise: Promise<void> | null = null;

function loadGtadbRenderer(): Promise<void> {
  if (typeof window === "undefined") return Promise.reject(new Error("Browser not available"));
  if (window.gtadb?.Map3D) return Promise.resolve();
  if (gtadbScriptPromise) return gtadbScriptPromise;

  gtadbScriptPromise = new Promise((resolve, reject) => {
    if (!document.querySelector('link[data-gtadb-map-css="true"]')) {
      const css = document.createElement("link");
      css.rel = "stylesheet";
      css.href = "/vendor/gtadb/maps3d.css";
      css.dataset.gtadbMapCss = "true";
      document.head.appendChild(css);
    }

    const existing = document.querySelector<HTMLScriptElement>('script[data-gtadb-map-js="true"]');
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("3D-Kartenrenderer konnte nicht geladen werden.")), { once: true });
      return;
    }

    const script = document.createElement("script");
    script.src = "/vendor/gtadb/maps3d.js";
    script.async = true;
    script.dataset.gtadbMapJs = "true";
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("3D-Kartenrenderer konnte nicht geladen werden."));
    document.body.appendChild(script);
  });

  return gtadbScriptPromise;
}

function markersForGtadb(markers: MapMarker[]): GtadbLandmark[] {
  return markers.map(marker => ({
    id: marker.id,
    name: marker.name,
    color: marker.color,
    igCoordinates: [marker.x, marker.y]
  }));
}

function MapCanvas({
  view,
  markers,
  placingMarker,
  onPlaceMarker
}: {
  view: "ingame";
  markers: MapMarker[];
  placingMarker: boolean;
  onPlaceMarker: (point: MapPoint) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const markerRef = useRef(markers);
  const placingRef = useRef(placingMarker);
  const onPlaceRef = useRef(onPlaceMarker);

  useEffect(() => { markerRef.current = markers; }, [markers]);
  useEffect(() => { placingRef.current = placingMarker; }, [placingMarker]);
  useEffect(() => { onPlaceRef.current = onPlaceMarker; }, [onPlaceMarker]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const mapCanvas: HTMLCanvasElement = canvas;

    const ranges = INGAME_RANGES;
    const maxNativeZoom = 5;
    const tileCache = new Map<string, TileRecord>();
    let width = 1;
    let height = 1;
    let dpr = 1;
    let raf = 0;
    let pointerDown = false;
    let moved = false;
    let startX = 0;
    let startY = 0;
    let lastX = 0;
    let lastY = 0;
    let pointerId: number | null = null;
    const map = { centerX: 0, centerY: 0, zoom: 0.55 };

    const tileUrl = (z: number, x: number, y: number) =>
      `/api/map/ingame/day/${z}/${z},${y},${x}.webp`;

    const getTile = (z: number, x: number, y: number): TileRecord => {
      const key = `${z}/${x}/${y}`;
      const cached = tileCache.get(key);
      if (cached) return cached;
      const image = new Image();
      const record: TileRecord = { image, status: "loading" };
      tileCache.set(key, record);
      image.onload = () => {
        record.status = "loaded";
        scheduleDraw();
      };
      image.onerror = () => {
        record.status = "failed";
        scheduleDraw();
      };
      image.decoding = "async";
      image.src = tileUrl(z, x, y);
      return record;
    };

    const worldScale = () => 1024 * Math.pow(2, map.zoom) / MAP_SIZE;
    const screenToWorld = (screenX: number, screenY: number): MapPoint => {
      const scale = worldScale();
      return {
        x: (screenX - width / 2) / scale + map.centerX,
        y: map.centerY - (screenY - height / 2) / scale
      };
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
      context!.drawImage(parent.image, sx, sy, sw, sh, dx, dy, size, size);
    }

    function drawMarkers() {
      const scale = worldScale();
      for (const marker of markerRef.current) {
        const x = width / 2 + (marker.x - map.centerX) * scale;
        const y = height / 2 - (marker.y - map.centerY) * scale;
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
        context!.fillText(marker.name, x + 18, y + 4);
        context!.restore();
      }
    }

    function draw() {
      raf = 0;
      const rect = mapCanvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      dpr = Math.min(2, window.devicePixelRatio || 1);
      const pixelWidth = Math.max(1, Math.floor(width * dpr));
      const pixelHeight = Math.max(1, Math.floor(height * dpr));
      if (mapCanvas.width !== pixelWidth || mapCanvas.height !== pixelHeight) {
        mapCanvas.width = pixelWidth;
        mapCanvas.height = pixelHeight;
      }
      context!.setTransform(dpr, 0, 0, dpr, 0, 0);
      context!.clearRect(0, 0, width, height);
      context!.fillStyle = "#101924";
      context!.fillRect(0, 0, width, height);

      const z = Math.max(0, Math.min(maxNativeZoom, Math.floor(map.zoom)));
      const scale = Math.pow(2, map.zoom - z);
      const drawSize = TILE_SIZE * scale;
      const baseScale = 1024 * Math.pow(2, z) / MAP_SIZE;
      const centerPixelX = (map.centerX + ZERO) * baseScale;
      const centerPixelY = (ZERO - map.centerY) * baseScale;
      const offsetX = width / 2 - centerPixelX * scale;
      const offsetY = height / 2 - centerPixelY * scale;
      const [x0, y0, x1, y1] = ranges[z];

      const minX = Math.max(x0, Math.floor((0 - offsetX) / drawSize));
      const maxX = Math.min(x1, Math.ceil((width - offsetX) / drawSize) - 1);
      const minY = Math.max(y0, Math.floor((0 - offsetY) / drawSize));
      const maxY = Math.min(y1, Math.ceil((height - offsetY) / drawSize) - 1);

      let loadedVisibleTiles = 0;
      let failedVisibleTiles = 0;
      for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          const dx = offsetX + x * drawSize;
          const dy = offsetY + y * drawSize;
          const tile = getTile(z, x, y);
          if (tile.status === "loaded") {
            loadedVisibleTiles++;
            context!.drawImage(tile.image, dx, dy, drawSize, drawSize);
          } else {
            if (tile.status === "failed") failedVisibleTiles++;
            drawFallback(z, x, y, dx, dy, drawSize);
          }
        }
      }

      if (loadedVisibleTiles === 0) {
        const label = failedVisibleTiles > 0
          ? "Kartendaten vorübergehend nicht erreichbar"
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

      drawMarkers();

      if (placingRef.current) {
        context!.save();
        context!.fillStyle = "rgba(4, 8, 15, 0.78)";
        context!.fillRect(16, 16, 255, 34);
        context!.fillStyle = "#82f0e2";
        context!.font = "700 12px Inter, Arial, sans-serif";
        context!.fillText("KLICKE AUF DIE KARTE, UM EINEN MARKER ZU SETZEN", 27, 38);
        context!.restore();
      }
    }

    function scheduleDraw() {
      if (!raf) raf = requestAnimationFrame(draw);
    }

    function resize() {
      scheduleDraw();
    }

    function onPointerDown(event: PointerEvent) {
      if (event.button !== 0 || placingRef.current) return;
      pointerDown = true;
      moved = false;
      pointerId = event.pointerId;
      startX = lastX = event.clientX;
      startY = lastY = event.clientY;
      mapCanvas.setPointerCapture(event.pointerId);
    }

    function onPointerMove(event: PointerEvent) {
      if (!pointerDown || pointerId !== event.pointerId) return;
      const dx = event.clientX - lastX;
      const dy = event.clientY - lastY;
      if (Math.hypot(event.clientX - startX, event.clientY - startY) > 3) moved = true;
      if (moved) {
        const scale = worldScale();
        map.centerX -= dx / scale;
        map.centerY += dy / scale;
        lastX = event.clientX;
        lastY = event.clientY;
        scheduleDraw();
      }
    }

    function onPointerUp(event: PointerEvent) {
      if (placingRef.current) {
        const rect = mapCanvas.getBoundingClientRect();
        const point = screenToWorld(event.clientX - rect.left, event.clientY - rect.top);
        onPlaceRef.current(point);
        scheduleDraw();
        return;
      }
      if (!pointerDown || pointerId !== event.pointerId) return;
      pointerDown = false;
      pointerId = null;
    }

    function onPointerCancel(event: PointerEvent) {
      if (pointerId !== event.pointerId) return;
      pointerDown = false;
      pointerId = null;
    }

    function onWheel(event: WheelEvent) {
      event.preventDefault();
      const rect = mapCanvas.getBoundingClientRect();
      const px = event.clientX - rect.left;
      const py = event.clientY - rect.top;
      const before = screenToWorld(px, py);
      const nextZoom = Math.max(0, Math.min(maxNativeZoom, map.zoom - event.deltaY * 0.0015));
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
    window.addEventListener("resize", resize);
    const observer = new ResizeObserver(resize);
    observer.observe(mapCanvas);
    draw();

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", resize);
      mapCanvas.removeEventListener("pointerdown", onPointerDown);
      mapCanvas.removeEventListener("pointermove", onPointerMove);
      mapCanvas.removeEventListener("pointerup", onPointerUp);
      mapCanvas.removeEventListener("pointercancel", onPointerCancel);
      mapCanvas.removeEventListener("wheel", onWheel);
      tileCache.clear();
      if (raf) cancelAnimationFrame(raf);
    };
  }, [view]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.style.cursor = placingMarker ? "crosshair" : "grab";
  }, [placingMarker]);

  return <canvas ref={canvasRef} className="leonidaMapCanvas" aria-label="GTA VI Ingame-Karte" />;
}

function Map3DView({
  active,
  markers,
  placingMarker,
  onPlaceMarker,
  onError
}: {
  active: boolean;
  markers: MapMarker[];
  placingMarker: boolean;
  onPlaceMarker: (point: MapPoint) => void;
  onError: (message: string | null) => void;
}) {
  const mountRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<GtadbMapInstance | null>(null);
  const pointRef = useRef<MapPoint | null>(null);
  const placementRef = useRef(placingMarker);
  const placeRef = useRef(onPlaceMarker);
  const markersRef = useRef(markers);

  useEffect(() => { placementRef.current = placingMarker; }, [placingMarker]);
  useEffect(() => { placeRef.current = onPlaceMarker; }, [onPlaceMarker]);
  useEffect(() => { markersRef.current = markers; }, [markers]);

  useEffect(() => {
    let cancelled = false;
    if (!active) {
      mapRef.current?.hide();
      return;
    }
    if (mapRef.current) {
      mapRef.current.show();
      return () => { mapRef.current?.hide(); };
    }

    const start = async () => {
      try {
        await loadGtadbRenderer();
        if (cancelled || !mountRef.current || !window.gtadb?.Map3D) return;

        type ElevationData = {
          width: number;
          height: number;
          scaleXY: number;
          scaleZ: number;
          zero: [number, number];
          offset: number;
          pixels: Uint16Array;
        };
        let elevationData: ElevationData | null = null;
        let elevationPromise: Promise<ElevationData> | null = null;

        const loadElevation = async (): Promise<ElevationData> => {
          const candidates = [
            "/map-data/elevation.bin",
            "/api/map/elevation",
            "https://api.gtadb.org/data/6/elevation.bin"
          ];
          let bytes: ArrayBuffer | null = null;
          for (const url of candidates) {
            try {
              const response = await fetch(url, {
                cache: "force-cache",
                mode: url.startsWith("http") ? "cors" : "same-origin"
              });
              if (!response.ok) continue;
              const candidate = await response.arrayBuffer();
              if (candidate.byteLength === 1485 * 1997 * 2) {
                bytes = candidate;
                break;
              }
            } catch {
              // Try the next same-origin / browser-readable source.
            }
          }
          if (!bytes) {
            throw new Error("Die Höhenkarte ist derzeit nicht abrufbar. Die 3D-Ansicht benötigt die GTADB-Terrain-Datei.");
          }
          const data: ElevationData = {
            width: 1485,
            height: 1997,
            scaleXY: 0.1,
            scaleZ: 92.466616,
            zero: [1075, 1075],
            offset: -303.1033271360121,
            pixels: new Uint16Array(bytes)
          };
          elevationData = data;
          return data;
        };

        // GTADB calls getElevation() once to load the heightmap and then
        // synchronously calls getElevation(x, y) while picking terrain points.
        const getElevation = (x?: number, y?: number): Promise<ElevationData> | number | null => {
          if (typeof x === "number" && typeof y === "number") {
            const data = elevationData;
            if (!data) return null;
            const imageX = data.zero[0] + x * data.scaleXY;
            const imageY = data.zero[1] - y * data.scaleXY;
            if (
              imageX < 0 || imageX > data.width - 1 ||
              imageY < 0 || imageY > data.height - 1
            ) return null;
            const x0 = Math.floor(imageX);
            const y0 = Math.floor(imageY);
            const x1 = Math.min(data.width - 1, x0 + 1);
            const y1 = Math.min(data.height - 1, y0 + 1);
            const tx = imageX - x0;
            const ty = imageY - y0;
            const valueAt = (px: number, py: number) => data.pixels[py * data.width + px];
            const top = valueAt(x0, y0) * (1 - tx) + valueAt(x1, y0) * tx;
            const bottom = valueAt(x0, y1) * (1 - tx) + valueAt(x1, y1) * tx;
            const value = top * (1 - ty) + bottom * ty;
            return value === 0 ? null : value / data.scaleZ + data.offset;
          }
          if (!elevationPromise) elevationPromise = loadElevation();
          return elevationPromise;
        };

        const data = markersForGtadb(markersRef.current);
        const map = window.gtadb.Map3D({
          parentElement: mountRef.current,
          tileRoot: "/api/map/tiles",
          getElevation,
          v: 6,
          tileSet: "yanis,18",
          x: -4200,
          y: 2100,
          z: 1.6,
          landmarks: data,
          currentLandmarks: data
        });
        mapRef.current = map;
        map.addEventListener("mapmousemove", (event) => {
          const point = event.detail as { x?: number | null; y?: number | null };
          if (typeof point.x === "number" && Number.isFinite(point.x) && typeof point.y === "number" && Number.isFinite(point.y)) {
            pointRef.current = { x: Number(point.x), y: Number(point.y) };
          }
        });
        map.element.addEventListener("click", () => {
          if (!placementRef.current || !pointRef.current) return;
          placeRef.current(pointRef.current);
        });
        map.show();
        onError(null);
      } catch (error) {
        const text = error instanceof Error ? error.message : "Die 3D-Karte konnte nicht geladen werden.";
        onError(text);
      }
    };

    void start();
    return () => {
      cancelled = true;
      mapRef.current?.hide();
    };
  }, [active, onError]);

  useEffect(() => {
    const data = markersForGtadb(markers);
    mapRef.current?.set({ landmarks: data, currentLandmarks: data });
  }, [markers]);

  return <div ref={mountRef} className={`leonida3dMount ${placingMarker ? "placing" : ""}`} />;
}

function SatellitePending() {
  return (
    <div className="satellitePending">
      <div className="satellitePendingKicker">SATELLIT 2D</div>
      <h3>Satellitenansicht in Vorbereitung</h3>
      <p>
        Die hochauflösende Leonida-Satellitenkarte, die derzeit in der Community kursiert,
        hat keine eindeutig dokumentierte Freigabe zum Weiterhosten in LEONIDA.
        Wir zeigen deshalb keine fremden Webseiten und spiegeln keine ungeklärten Bilddaten.
      </p>
      <span>Die Ansicht wird hier in LEONIDA ergänzt, sobald eine sauber nutzbare Bildquelle vorliegt.</span>
    </div>
  );
}

export default function LeonidaMapStudio() {
  const [view, setView] = useState<MapView>("ingame");
  const [markers, setMarkers] = useState<MapMarker[]>([]);
  const [markersReady, setMarkersReady] = useState(false);
  const [placingMarker, setPlacingMarker] = useState(false);
  const [draftPoint, setDraftPoint] = useState<MapPoint | null>(null);
  const [draftName, setDraftName] = useState("");
  const [mapError, setMapError] = useState<string | null>(null);
  const [showMarkers, setShowMarkers] = useState(true);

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

  return (
    <section className="leonidaMapStudio">
      <div className="mapStudioHeader">
        <div>
          <div className="eyebrow">LEONIDA / INTERAKTIVE KARTE</div>
          <h2>Deine Karte von Leonida</h2>
          <p>Alle Ansichten, Zoomstufen und eigenen Marker bleiben direkt in LEONIDA.</p>
        </div>
        <div className="mapStudioActions">
          <button
            className={placingMarker ? "placeMarkerButton active" : "placeMarkerButton"}
            onClick={placingMarker ? cancelMarkerPlacement : startMarkerPlacement}
            disabled={view === "satellite"}
            title={view === "satellite" ? "Marker setzen ist in dieser Ansicht noch nicht verfügbar." : "Eigenen Marker auf der Karte platzieren"}
          >
            {placingMarker ? "Platzieren abbrechen" : "＋ Marker setzen"}
          </button>
        </div>
      </div>

      <div className="mapModeBar mapModeBarStudio" role="group" aria-label="Kartenansicht auswählen">
        <button className={view === "ingame" ? "active" : ""} onClick={() => { setView("ingame"); setMapError(null); }}>
          Ingame 2D
        </button>
        <button className={view === "satellite" ? "active" : ""} onClick={() => { setView("satellite"); cancelMarkerPlacement(); setMapError(null); }}>
          Satellit 2D
        </button>
        <button className={view === "3d" ? "active" : ""} onClick={() => { setView("3d"); setMapError(null); }}>
          3D Terrain
        </button>
        <div className="mapModeSpacer" />
        <button className={showMarkers ? "markerVisibilityButton active" : "markerVisibilityButton"} onClick={() => setShowMarkers(value => !value)}>
          {showMarkers ? "Marker sichtbar" : "Marker ausgeblendet"} · {markers.length}
        </button>
      </div>

      <div className="mapStudioViewport">
        {view === "ingame" && (
          <MapCanvas
            key="ingame"
            view="ingame"
            markers={showMarkers ? markers : []}
            placingMarker={placingMarker}
            onPlaceMarker={onPlaceMarker}
          />
        )}
        {view === "satellite" && <SatellitePending />}
        <div className={view === "3d" ? "map3dLayer active" : "map3dLayer"}>
          <Map3DView
            active={view === "3d"}
            markers={showMarkers ? markers : []}
            placingMarker={placingMarker}
            onPlaceMarker={onPlaceMarker}
            onError={setMapError}
          />
        </div>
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
        {view === "3d" && (
          <div className="map3dControlsHint">
            Ziehen: bewegen · Mausrad: Zoom · Strg + Ziehen: drehen · WASD: bewegen
          </div>
        )}
      </div>

      <div className="mapStudioBottom">
        <div className="mapCredits">
          <b>Kartendaten & Lizenzen</b>
          <span><a href="https://github.com/fbritoferreira/gta6" target="_blank" rel="noreferrer">Map data from Open GTA 6 Map (fbritoferreira), CC BY 4.0</a></span>
          <span><a href="https://map.gtadb.org/" target="_blank" rel="noreferrer">GTA VI Map Tiles (CC BY 4.0) — GTADB</a></span>
          <span>Satellit 2D: Freigabe für eine eigene Bildkachel-Auslieferung wird noch geklärt.</span>
          <span><a href="https://github.com/rolux/gtamaplib-vc" target="_blank" rel="noreferrer">GTADB 3D-Terrain-Renderer — MIT-Lizenz</a></span>
          <span>Die Kartenoberfläche bleibt in LEONIDA. Ingame-Kacheln und 3D-Terrain werden über unsere eigenen /api/map-Routen geladen; keine fremden Karten-Webseiten, iFrames oder Weiterleitungen.</span>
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
