import type { LocationEntry } from "../data/locations";
import phase4MetaA from "../data/phase4-meta-a.json";
import phase4MetaB from "../data/phase4-meta-b.json";
const phase4Meta = [...phase4MetaA, ...phase4MetaB];

export type ExistenceStatus = "confirmed" | "community_reported" | "duplicate_suspect" | "unclear";
export type Phase4Meta = {
  id: string; titleDe: string; aliases: string[]; subcategoryDe: string;
  existenceStatus: ExistenceStatus; sourceType: string; positionAccuracy: string;
  coordinates: { x: number | null; y: number | null }; coordinateSource: string;
  lastCheckedAt: string; countsTowardGoal: boolean; goalGroup: string;
  derivedStatus: "confirmed" | "community"; titleChanged: boolean;
  legacyMapPrecision: "exact" | "area" | null; legacyMapRadius: number | null;
};
export type EnrichedLocation = LocationEntry & { phase4: Phase4Meta | null };

const metaById = new Map((phase4Meta as Phase4Meta[]).map(m => [m.id, m]));
export function warningsOf(m: Phase4Meta): string[] {
  const w: string[] = [];
  if (m.existenceStatus === "duplicate_suspect") w.push("duplicate_suspect");
  if (m.existenceStatus === "unclear") w.push("unclear");
  if (m.coordinates.x === null) w.push("coordinates_open");
  if (!m.countsTowardGoal) w.push("not_counting_provisional");
  return w;
}

/** Phase 4: Legacy-Felder bleiben erhalten; neue Felder kommen per stabiler ID dazu.
 * Koordinaten nur aus belegtem Zielschema, niemals alte Werte bei null reaktivieren. */
export function enrichLocations(locations: LocationEntry[]): EnrichedLocation[] {
  return locations.map(entry => {
    const meta = metaById.get(entry.id) ?? null;
    if (!meta) return { ...entry, phase4: null };
    const hasCoords = meta.coordinates.x !== null && meta.coordinates.y !== null;
    return {
      ...entry,
      title: meta.titleDe,
      status: meta.derivedStatus,
      checkedAt: meta.lastCheckedAt,
      mapX: hasCoords ? meta.coordinates.x : null,
      mapY: hasCoords ? meta.coordinates.y : null,
      mapPrecision: hasCoords
        ? (meta.positionAccuracy === "exact_coordinate" ? "exact" as const : "area" as const)
        : (meta.legacyMapPrecision ?? entry.mapPrecision),
      mapRadius: meta.legacyMapRadius ?? entry.mapRadius ?? null,
      phase4: meta,
    };
  });
}

export function warningLabel(meta: Phase4Meta | null): string | null {
  if (!meta) return null;
  if (meta.existenceStatus === "duplicate_suspect") return "⚠ Duplikatverdacht – Prüfung offen";
  if (meta.existenceStatus === "unclear") return "⚠ Ungeklärt – Quelle prüfen";
  return null;
}

export function completionStats(locations: EnrichedLocation[], found: Record<string, boolean>) {
  const counting = locations.filter(l => l.phase4?.countsTowardGoal);
  const foundCounting = counting.filter(l => found[l.id]).length;
  return {
    catalogCount: locations.length,
    goalCount: counting.length,
    notCountingCount: locations.length - counting.length,
    foundCount: foundCounting,
    foundCatalogCount: locations.filter(l => found[l.id]).length,
    completion: counting.length ? Math.round(foundCounting / counting.length * 100) : 0,
  };
}

/** Alte found-IDs/-Werte vollständig erhalten (Gast, Konto, unbekannte IDs). */
export function mergeFoundProgress(
  local: Record<string, boolean>,
  server: Record<string, boolean>,
): Record<string, boolean> {
  return { ...local, ...server };
}
