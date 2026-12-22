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
  // Phase-5-Andockfelder (optional, bis zur Integration der Phase-5-Daten):
  // Sicherheit/Präzision/Quelle je Koordinate aus eintraege-phase5-403.json.
  coordinateConfidence?: "hoch" | "mittel-hoch" | "mittel" | "niedrig" | "phase4_belegt" | string;
  coordinatePrecision?: "exact" | "area" | string;
  coordinateSourceName?: string;
  completenessTier?: string;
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

/**
 * Verbindliche Completion-/Community-Regel (ChatGPT-Review Phase 4, 22.12.2026):
 * - Basis bleibt der kuratierte Katalog: 403 Einträge, davon 367 Completion-Ziele
 *   (countsTowardGoal) und 36 vorläufig nicht zählende Einträge.
 * - Dynamisch geladene, verifizierte Community-Einträge aus Supabase sind
 *   zusätzliche Katalog-/Community-Funde. Sie werden getrennt ausgewiesen
 *   (communityCount / communityFoundCount) und ihr Found-Status bleibt erhalten.
 * - Sie verändern den 367er Completion-Nenner NICHT stillschweigend. Erst wenn
 *   ein Community-Eintrag kuratiert mit countsTowardGoal in den Katalog
 *   aufgenommen wird, zählt er zum Completion-Ziel.
 * - Kein Found-Wert geht verloren: mergeFoundProgress erhält alle IDs.
 */
export type CommunityEntryRef = { id: string; category?: string };

/**
 * Drei unclear-Einträge zählen vorläufig weiter zum Completion-Ziel
 * (countsTowardGoal: true), weil Dustin 367/403 und Status 65/332/3/3
 * angenommen hat. Die Zählung wird nicht still geändert; Phase 5 klärt die
 * Fälle quellenbelegt, danach wird countsTowardGoal ggf. ausdrücklich angepasst.
 */
export const UNCLEAR_PROVISIONAL_COUNTING_IDS = [
  "card-gellhorn-mailbox-north",
  "meteorite-capri-sound",
  "collectible-flamingo-key-lento-fence",
] as const;

export function warningLabel(meta: Phase4Meta | null): string | null {
  if (!meta) return null;
  if (meta.existenceStatus === "duplicate_suspect") return "⚠ Duplikatverdacht – Prüfung offen";
  if (meta.existenceStatus === "unclear") {
    return meta.countsTowardGoal
      ? "⚠ Ungeklärt – Quelle prüfen · zählt vorläufig zum Completion-Ziel"
      : "⚠ Ungeklärt – Quelle prüfen";
  }
  return null;
}

export function completionStats(
  locations: EnrichedLocation[],
  found: Record<string, boolean>,
  communityEntries: CommunityEntryRef[] = [],
) {
  const counting = locations.filter(l => l.phase4?.countsTowardGoal);
  const foundCounting = counting.filter(l => found[l.id]).length;
  const catalogIds = new Set(locations.map(l => l.id));
  // Community-Einträge, die bereits kuratiert im Katalog stehen, nicht doppelt zählen.
  const community = communityEntries.filter(entry => entry.id && !catalogIds.has(entry.id));
  const communityIds = [...new Set(community.map(entry => entry.id))];
  const communityFoundCount = communityIds.filter(id => found[id]).length;
  const foundCatalogCount = locations.filter(l => found[l.id]).length;
  return {
    catalogCount: locations.length,
    goalCount: counting.length,
    notCountingCount: locations.length - counting.length,
    foundCount: foundCounting,
    foundCatalogCount,
    completion: counting.length ? Math.round(foundCounting / counting.length * 100) : 0,
    // Getrennte Community-Ausweisung; Nenner bleibt 367 (siehe Regel oben).
    communityCount: communityIds.length,
    communityFoundCount,
    catalogWithCommunityCount: locations.length + communityIds.length,
    foundTotalCount: foundCatalogCount + communityFoundCount,
    unclearCountingCount: locations.filter(
      l => l.phase4?.existenceStatus === "unclear" && l.phase4.countsTowardGoal,
    ).length,
  };
}

/**
 * Einheitlicher Kategorie-Fortschritt für Erkundungen:
 * - Zählende Funde kommen immer aus countsTowardGoal (keine Kategorie-Sonderregel).
 * - displayGoal ist eine separate Anzeige (30/100/50/60/70/25/80, unverändert);
 *   die Anzeige wird für ALLE Kategorien gleich auf displayGoal gedeckelt.
 * - Community-Funde werden getrennt gezählt und ändern weder Nenner noch Anzeigeziel.
 */
export function categoryProgress(
  curated: EnrichedLocation[],
  found: Record<string, boolean>,
  displayGoal: number | undefined,
  communityEntries: CommunityEntryRef[] = [],
) {
  const counting = curated.filter(entry => entry.phase4?.countsTowardGoal);
  const countingFound = counting.filter(entry => found[entry.id]).length;
  const curatedIds = new Set(curated.map(entry => entry.id));
  const communityIds = [...new Set(
    communityEntries.map(entry => entry.id).filter(id => id && !curatedIds.has(id)),
  )];
  const communityFound = communityIds.filter(id => found[id]).length;
  const displayFound = displayGoal ? Math.min(countingFound, displayGoal) : countingFound;
  return {
    countingTotal: counting.length,
    countingFound,
    foundTotal: curated.filter(entry => found[entry.id]).length + communityFound,
    communityCount: communityIds.length,
    communityFound,
    displayGoal: displayGoal ?? counting.length,
    displayFound,
    displayPercent: displayGoal ? Math.round(displayFound / displayGoal * 100) : 0,
  };
}

/** Alte found-IDs/-Werte vollständig erhalten (Gast, Konto, unbekannte IDs). */
export function mergeFoundProgress(
  local: Record<string, boolean>,
  server: Record<string, boolean>,
): Record<string, boolean> {
  return { ...local, ...server };
}
