import type { EnrichedLocation } from "./location-adapter";
import { goalGroupContribution, warningLabel } from "./location-adapter";

/**
 * Map Core (ChatGPT-Abstimmung 22.12.2026): gemeinsame, rendererunabhängige
 * Karten-Datenschicht für alle Ansichten (Ingame 2D, GTA-V-Style, Satellit,
 * Atlas 2D, 3D Beta). Eine Datenbasis, keine getrennten Listen und keine
 * abweichenden Zählregeln:
 * - 403 Katalog-Einträge, 399 eligible, 367 Completion-Nenner über den
 *   Any-100-Deckel (WAiNK/Flamingos je min(gefunden, 100), siehe Adapter).
 * - Nur quellenbelegte Koordinaten werden als Marker gezeigt (Phase 5:
 *   374/403); 29 Einträge ohne belegte Koordinate bleiben unmapped
 *   ("Position offen") und werden nicht geschätzt oder erfunden.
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
  { id: "satellite", label: "Satellit 2D", internalPath: null },
  { id: "atlas", label: "Atlas 2D", internalPath: "/atlas/index.html" },
  { id: "explorer3d", label: "3D Beta", internalPath: "/atlas/index.html?view=3d" },
];

export const MAP_ATTRIBUTION = [
  "Map data: GTA6Help (https://gta6help.com/map/data/), CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/) — eigene Daten/Felder, Änderungen: ausgewählt, umbenannt, gruppiert, ins LEONIDA-Raster übertragen",
  "Location data: GTAVIMap by jeanropke (https://jeanropke.github.io/GTAVIMap/) — Datenwiederverwendung laut GTAVIMap-Terms erlaubt, Rechte der Spieleinhaber vorbehalten, kein Code übernommen, Änderungen: ausgewählt und neu gruppiert",
  "Map data: Open GTA 6 Map by fbritoferreira (https://github.com/fbritoferreira/gta6), CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/), Änderungen: Tiles self-hosted ausgeliefert",
  "GTA VI Landmarks Data / Map Tiles (CC BY 4.0, https://creativecommons.org/licenses/by/4.0/) — GTADB (https://map.gtadb.org), Änderungen: ausgewählt und neu gruppiert",
  "Dexo (gta6.dexo.gg) nur als Provenienz/Cross-Check, keine Dexo-Koordinaten als Marker ausgeliefert",
  "Leonida Atlas 0.8.7 — AGPL-3.0-only",
  "Inoffizielles Fanprojekt, nicht mit Rockstar Games oder Take-Two verbunden",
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
/**
 * Tiles sind nativ 1024x1024 px, werden aber auf 256 CSS-px gezeichnet.
 * Bis Zoom 6 (512 CSS-px je Tile, auf Retina 1024 Geräte-px) wird nie
 * über die native Auflösung hochskaliert: Reinzoomen bleibt scharf,
 * darüber wird der Zoom begrenzt statt pixelig zu werden.
 */
export const MAP_MAX_ZOOM = 6;
/** Startansicht: Mitte der belegten Kartenfläche, nicht der leeren Weltmitte. */
export const MAP_DEFAULT_CENTER = { x: -3500, y: 1000 };
export const MAP_DEFAULT_ZOOM = 0.55;
/**
 * Bounds der belegten Fundorte (374 Marker, x -9114..2056, y -7431..9394)
 * plus etwas Rand. Der Renderer passt die Startansicht per fitBounds auf
 * diese Fläche ein, damit ganz Leonida sichtbar ist statt viel Ozean.
 */
export const MAP_LAND_BOUNDS = { minX: -9600, maxX: 2600, minY: -7900, maxY: 9900 } as const;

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
  /** Phase 5: Sicherheit der Koordinate, getrennt von der Präzision. */
  coordinateConfidence: string;
  coordinateSourceName: string;
  coordinateMatchMethod: string;
  completenessTier: string;
  duplicateNote: string;
};

export type MapCatalogStats = {
  catalogCount: number;
  goalCount: number;
  eligibleCount: number;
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
      subcategory: entry.meta?.subcategoryDe ?? "",
      region: entry.region,
      x: entry.mapX,
      y: entry.mapY,
      precision: entry.meta?.coordinatePrecision ?? entry.mapPrecision ?? "exact",
      radius: entry.mapRadius ?? null,
      found: !!found[entry.id],
      countsTowardGoal: !!entry.meta?.countsTowardGoal,
      existenceStatus: entry.meta?.existenceStatus ?? entry.status,
      warning: warningLabel(entry.meta),
      coordinateSource: entry.meta?.coordinateSource ?? "",
      positionAccuracy: entry.meta?.positionAccuracy ?? "",
      coordinateConfidence: entry.meta?.coordinateConfidence ?? "",
      coordinateSourceName: entry.meta?.coordinateSourceName ?? "",
      coordinateMatchMethod: entry.meta?.coordinateMatchMethod ?? "",
      completenessTier: entry.meta?.completenessTier ?? "",
      duplicateNote: entry.meta?.duplicateNote ?? "",
    });
  }
  return {
    entries,
    stats: {
      catalogCount: locations.length,
      goalCount: goalGroupContribution(locations, found).goalCount,
      eligibleCount: locations.filter(l => l.meta?.countsTowardGoal).length,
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
    if (filter === "confidence" && !["mittel", "mittel-hoch"].includes(entry.coordinateConfidence)) return false;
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

/** Zellgröße so wählen, dass Marker auf dem Bildschirm ~44 px Abstand halten. */
export function clusterCellSizeForZoom(zoom: number): number {
  const worldScale = 1024 * Math.pow(2, zoom) / MAP_WORLD_SIZE;
  // Gesamtansicht stärker clustern (wenige, kleine Symbole, Karte sichtbar),
  // beim Reinzoomen feiner auflösen.
  const cellPx = zoom < 1 ? 56 : zoom < 2 ? 44 : 34;
  return cellPx / worldScale;
}

/** Marker-Größe in px, zoomabhängig: Gesamtansicht winzig, nah max. 21px. */
export function markerSizeForZoom(zoom: number, compact = false): number {
  const base = zoom < 1 ? 13 : zoom < 1.8 ? 16 : zoom < 2.8 ? 19 : 21;
  return compact ? Math.round(base * 0.92) : base;
}

/** Cluster-Zähl-Badge-Radius in px: Durchmesser max. 15px, dezent. */
export function clusterRadius(count: number, compact = false): number {
  const r = count >= 10 ? 7.5 : 6.5;
  return compact ? r * 0.92 : r;
}

export type RegionLabel = { name: string; x: number; y: number; count: number; tier: 1 | 2 };

/**
 * Gebietsbeschriftungen nur aus vorhandenen Daten: Gebietsname ist der
 * Teil der Eintrags-Region vor dem „·“, Position ist der Median der
 * belegten Marker dieses Gebiets. Nichts erfunden, keine Fremdnamen.
 */
export function buildRegionLabels(entries: MapEntry[]): RegionLabel[] {
  const groups = new Map<string, MapEntry[]>();
  for (const entry of entries) {
    const name = (entry.region || "").split("·")[0].trim();
    if (!name) continue;
    const group = groups.get(name);
    if (group) group.push(entry);
    else groups.set(name, [entry]);
  }
  const median = (values: number[]) => {
    const sorted = [...values].sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length / 2)];
  };
  return [...groups.entries()]
    .filter(([, group]) => group.length >= 3)
    .map(([name, group]) => ({
      name,
      x: median(group.map(e => e.x)),
      y: median(group.map(e => e.y)),
      count: group.length,
      tier: (group.length >= 8 ? 1 : 2) as 1 | 2,
    }))
    .sort((a, b) => b.count - a.count);
}
