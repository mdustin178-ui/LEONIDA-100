import type { EnrichedLocation } from "./location-adapter";
import { warningLabel } from "./location-adapter";

/**
 * Map Core (ChatGPT-Abstimmung 22.12.2026): gemeinsame, rendererunabhängige
 * Karten-Datenschicht für alle Ansichten (Ingame 2D, GTA-V-Style, Satellit,
 * Atlas 2D, 3D Explorer). Eine Datenbasis, keine getrennten Listen und keine
 * abweichenden Zählregeln:
 * - 403 Katalog-Einträge, 367 Completion-Ziele (countsTowardGoal).
 * - Nur quellenbelegte Koordinaten werden als Marker gezeigt (Phase 4: 88;
 *   Phase-5-Paket: 374/403, Integration dockt über die Meta-Felder an);
 *   Einträge ohne belegte Koordinate bleiben unmapped und werden nicht
 *   geschätzt oder erfunden.
 * - Warnungen (duplicate_suspect/unclear), coordinateSource und Genauigkeit
 *   reisen mit jedem Marker.
 * - Harte Regel Dustin: alles intern/self-hosted. Tiles liegen unter
 *   /map/… auf der eigenen Domain (Build-Zeit-Vendoring, siehe
 *   scripts/prepare-map.mjs), keine externen Karten-URLs zur Laufzeit.
 */

export type MapViewId = "ingame" | "gtav" | "satellite" | "atlas" | "explorer3d";

export const MAP_VIEWS: { id: MapViewId; label: string; internalPath: string | null; placeholder?: boolean }[] = [
  { id: "ingame", label: "Ingame 2D", internalPath: null },
  { id: "gtav", label: "GTA-V-Style", internalPath: null },
  { id: "satellite", label: "Satellit 2D", internalPath: null, placeholder: true },
  { id: "atlas", label: "Atlas 2D", internalPath: "/atlas/index.html" },
  { id: "explorer3d", label: "3D Explorer", internalPath: "/atlas/index.html?view=3d" },
];

export const MAP_ATTRIBUTION = [
  "Map data: Open GTA 6 Map (fbritoferreira) — CC BY 4.0",
  "GTA VI Map Tiles (CC BY 4.0) — GTADB / map.gtadb.org",
  "Leonida Atlas 0.8.7 — AGPL-3.0-only",
] as const;

/** Tile-Raster der Ingame-Karte (Open GTA 6 Map, self-hosted unter /map). */
export const INGAME_RANGES: Record<number, [number, number, number, number]> = {
  0: [0, 0, 3, 3],
  1: [1, 1, 6, 6],
  2: [2, 2, 12, 12],
  3: [5, 5, 25, 24],
  4: [10, 10, 51, 49],
  5: [20, 20, 103, 99],
};
export const MAP_WORLD_SIZE = 32768;
export const MAP_WORLD_ZERO = 16384;
export const MAP_TILE_SIZE = 256;
export const MAP_MAX_NATIVE_ZOOM = 5;
/** Startansicht: Mitte der belegten Kartenfläche, nicht der leeren Weltmitte. */
export const MAP_DEFAULT_CENTER = { x: -500, y: 900 };
export const MAP_DEFAULT_ZOOM = 0.55;

export function ingameTileUrl(z: number, x: number, y: number): string {
  return `/map/ingame/day/${z}/${z},${y},${x}.webp`;
}

export type MapEntry = {
  id: string;
  title: string;
  category: string;
  subcategory: string;
  region: string;
  x: number;
  y: number;
  precision: "exact" | "area";
  radius: number | null;
  found: boolean;
  countsTowardGoal: boolean;
  existenceStatus: string;
  warning: string | null;
  coordinateSource: string;
  positionAccuracy: string;
  /** Phase 5: Sicherheit der Koordinate (hoch/mittel-hoch/mittel/…). */
  coordinateConfidence: string;
  coordinateSourceName: string;
  completenessTier: string;
};

export type MapCatalogStats = {
  catalogCount: number;
  goalCount: number;
  mappedCount: number;
  unmappedCount: number;
  mappedFoundCount: number;
  warningCount: number;
};

/** Alle Einträge mit belegter Koordinate als Karten-Marker (eine Datenbasis). */
export function buildMapEntries(
  locations: EnrichedLocation[],
  found: Record<string, boolean>,
): { entries: MapEntry[]; stats: MapCatalogStats } {
  const entries: MapEntry[] = [];
  for (const entry of locations) {
    if (entry.mapX === null || entry.mapY === null) continue;
    entries.push({
      id: entry.id,
      title: entry.title,
      category: entry.category,
      subcategory: entry.phase4?.subcategoryDe ?? "",
      region: entry.region,
      x: entry.mapX,
      y: entry.mapY,
      precision: entry.phase4?.coordinatePrecision === "area" ? "area" : entry.mapPrecision ?? "exact",
      radius: entry.mapRadius ?? null,
      found: !!found[entry.id],
      countsTowardGoal: !!entry.phase4?.countsTowardGoal,
      existenceStatus: entry.phase4?.existenceStatus ?? entry.status,
      warning: warningLabel(entry.phase4),
      coordinateSource: entry.phase4?.coordinateSource ?? "",
      positionAccuracy: entry.phase4?.positionAccuracy ?? "",
      coordinateConfidence: entry.phase4?.coordinateConfidence ?? "",
      coordinateSourceName: entry.phase4?.coordinateSourceName ?? "",
      completenessTier: entry.phase4?.completenessTier ?? "",
    });
  }
  return {
    entries,
    stats: {
      catalogCount: locations.length,
      goalCount: locations.filter(l => l.phase4?.countsTowardGoal).length,
      mappedCount: entries.length,
      unmappedCount: locations.length - entries.length,
      mappedFoundCount: entries.filter(e => e.found).length,
      warningCount: entries.filter(e => e.warning).length,
    },
  };
}

export type MapFilter = "all" | "open" | "done" | "warnings" | "confidence";

export function filterMapEntries(
  entries: MapEntry[],
  options: { query?: string; filter?: MapFilter; category?: string },
): MapEntry[] {
  const q = (options.query ?? "").trim().toLowerCase();
  const filter = options.filter ?? "all";
  const category = options.category ?? "all";
  return entries.filter(entry => {
    if (category !== "all" && entry.category !== category) return false;
    if (filter === "open" && entry.found) return false;
    if (filter === "done" && !entry.found) return false;
    if (filter === "warnings" && !entry.warning) return false;
    if (filter === "confidence" && !["mittel", "niedrig"].includes(entry.coordinateConfidence)) return false;
    if (!q) return true;
    return [entry.title, entry.region, entry.subcategory, entry.category]
      .some(value => value.toLowerCase().includes(q));
  });
}

export type MapCluster = {
  key: string;
  x: number;
  y: number;
  count: number;
  foundCount: number;
  warningCount: number;
  entries: MapEntry[];
};

/**
 * Raster-Cluster in Weltkoordinaten. Die Zellgröße bestimmt der Renderer
 * aus dem Zoom; bei hohem Zoom ist sie klein genug, dass jeder Marker
 * einzeln erscheint. Cluster zeigen Anzahl statt riesiger Zahlenkreise.
 */
export function clusterMapEntries(entries: MapEntry[], cellSizeWorld: number): MapCluster[] {
  if (cellSizeWorld <= 0) {
    return entries.map(entry => ({
      key: entry.id, x: entry.x, y: entry.y, count: 1,
      foundCount: entry.found ? 1 : 0, warningCount: entry.warning ? 1 : 0,
      entries: [entry],
    }));
  }
  const cells = new Map<string, MapEntry[]>();
  for (const entry of entries) {
    const key = `${Math.floor(entry.x / cellSizeWorld)}:${Math.floor(entry.y / cellSizeWorld)}`;
    const cell = cells.get(key);
    if (cell) cell.push(entry);
    else cells.set(key, [entry]);
  }
  return [...cells.entries()].map(([key, cell]) => ({
    key,
    x: cell.reduce((sum, e) => sum + e.x, 0) / cell.length,
    y: cell.reduce((sum, e) => sum + e.y, 0) / cell.length,
    count: cell.length,
    foundCount: cell.filter(e => e.found).length,
    warningCount: cell.filter(e => e.warning).length,
    entries: cell,
  }));
}

/** Zellgröße so wählen, dass Marker auf dem Bildschirm ~56 px Abstand halten. */
export function clusterCellSizeForZoom(zoom: number): number {
  const worldScale = 1024 * Math.pow(2, zoom) / MAP_WORLD_SIZE;
  return 56 / worldScale;
}
