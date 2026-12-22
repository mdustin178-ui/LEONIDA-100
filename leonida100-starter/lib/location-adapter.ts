import type { LocationEntry } from "../data/locations";
import phase5MetaA from "../data/phase5-meta-a.json";
import phase5MetaB from "../data/phase5-meta-b.json";

/**
 * Phase-5-Integration (22.12.2026, Test-Branch, keine Produktion):
 * Quelle ist das unveränderte Paket
 * `leonida-100-audit/phase5-eintraege/eintraege-phase5-403.json`,
 * sha256 bd08a6531ee0e5abdfee645a55da6d53012d4405eb55641cf1b561ef793d256e.
 * Die App-Daten in data/phase5-meta-a/b.json sind daraus abgeleitet
 * (403 IDs, Koordinaten 374 belegt / 29 offen). Details und Entscheidungen:
 * data/PHASE5_INTEGRATION.md. Eine Datenbasis für Karte, Fundorte,
 * Erkundungen und Fortschritt – keine getrennten Listen.
 */
const phase5Meta = [...phase5MetaA, ...phase5MetaB];

export type ExistenceStatus = "confirmed" | "community_reported" | "duplicate_suspect" | "unclear";
export type LocationMeta = {
  id: string; titleDe: string; aliases: string[]; subcategoryDe: string; category: string;
  existenceStatus: ExistenceStatus; sourceType: string; positionAccuracy: string;
  coordinates: { x: number | null; y: number | null }; coordinateSource: string;
  lastCheckedAt: string;
  /**
   * Eligible-Semantik seit Phase 5 (Any-100-Deckel, siehe unten):
   * true heißt "darf zum Completion-Ziel beitragen", nicht mehr
   * "ist eines von exakt 367 fest ausgewählten Zielen".
   * 399 eligible / 4 nicht eligible; der Nenner bleibt 367 über den Deckel.
   */
  countsTowardGoal: boolean; goalGroup: string;
  derivedStatus: "confirmed" | "community"; titleChanged: boolean;
  legacyMapPrecision: "exact" | "area" | null; legacyMapRadius: number | null;
  coordinateStatus: "new" | "existing" | "open";
  coordinatePrecision: "exact" | "area";
  coordinateConfidence: "hoch" | "mittel-hoch" | "mittel" | "niedrig" | "phase4_belegt";
  coordinateSourceName: string | null;
  coordinateSourceUrl: string | null;
  coordinateMatchMethod: string | null;
  coordinateOpenReason: string | null;
  coordinateLicense: string | null;
  coordinateNote: string | null;
  completenessTier: string;
  duplicateNote: string | null;
};
export type EnrichedLocation = LocationEntry & { meta: LocationMeta | null };

const metaById = new Map((phase5Meta as unknown as LocationMeta[]).map(m => [m.id, m]));

/** Gruppen mit Any-100-Spielregel: Beitrag = min(gefunden eligible, 100). */
export const ANY_100_GOAL_GROUPS: Record<string, number> = {
  "waink-scans": 100,
  "cocaine-flamingos": 100,
};

/**
 * Flamingo-Listenkonflikt (Phase 5, ChatGPT-Entscheidung: beide Varianten
 * führen, keine neuen IDs erfinden): Die kanonischen 125er-Listen führen
 * "Catalan Oceanarium 2" (17,-1648) und "Little Hardin 2" (639,6123) als
 * Pins ohne passende Katalog-ID; umgekehrt bleiben die Katalog-Einträge
 * flamingo-lummox-rocks und flamingo-leonida-radar-house ohne Pin
 * ("Position offen"). Die zwei kanonischen Pins werden NICHT als Marker
 * erfunden; der Konflikt wird an den beiden offenen Einträgen sichtbar
 * gemacht.
 */
export const FLAMINGO_CONFLICT_IDS = [
  "flamingo-lummox-rocks",
  "flamingo-leonida-radar-house",
] as const;
export const FLAMINGO_CONFLICT_NOTE =
  "⚠ Flamingo-Listenkonflikt: Kanonische Listen führen zusätzlich Catalan Oceanarium 2 und Little Hardin 2 (Pins ohne Katalog-ID); für diesen Eintrag ist umgekehrt kein Pin belegt – Position offen, keine Zwangszuordnung.";

export function warningsOf(m: LocationMeta): string[] {
  const w: string[] = [];
  if (m.existenceStatus === "duplicate_suspect") w.push("duplicate_suspect");
  if (m.existenceStatus === "unclear") w.push("unclear");
  if (m.coordinates.x === null) w.push("coordinates_open");
  if (!m.countsTowardGoal) w.push("not_eligible");
  if (m.coordinateConfidence === "mittel" || m.coordinateConfidence === "mittel-hoch") {
    w.push("coordinate_confidence_review");
  }
  return w;
}

/**
 * Legacy-Felder (locationDetail/howToFind/mapPrecision/mapRadius) bleiben
 * erhalten; Phase-5-Felder kommen per stabiler ID dazu. Koordinaten nur aus
 * belegtem Zielschema, niemals alte Werte bei null reaktivieren: 374 Marker,
 * 29 Einträge ehrlich ohne Marker ("Position offen").
 */
export function enrichLocations(locations: LocationEntry[]): EnrichedLocation[] {
  return locations.map(entry => {
    const meta = metaById.get(entry.id) ?? null;
    if (!meta) return { ...entry, meta: null };
    const hasCoords = meta.coordinates.x !== null && meta.coordinates.y !== null;
    return {
      ...entry,
      title: meta.titleDe,
      status: meta.derivedStatus,
      checkedAt: meta.lastCheckedAt,
      mapX: hasCoords ? meta.coordinates.x : null,
      mapY: hasCoords ? meta.coordinates.y : null,
      mapPrecision: hasCoords
        ? meta.coordinatePrecision
        : (meta.legacyMapPrecision ?? entry.mapPrecision),
      mapRadius: meta.legacyMapRadius ?? entry.mapRadius ?? null,
      meta,
    };
  });
}

/**
 * Verbindliche Completion-/Community-Regel (ChatGPT-Review Phase 4,
 * Any-100-Deckel Phase 5, 22.12.2026):
 * - Katalog: 403 Einträge. Eligible (countsTowardGoal): 399, davon
 *   WAiNK 108/108, Flamingos 124/126 (die 2 Jim's-duplicate_suspects sind
 *   bis zur Merge-Entscheidung nicht eligible), übrige 167, ausgeschlossen 2.
 * - Any-100-Deckel: WAiNK und Flamingos tragen jeweils min(gefunden, 100)
 *   zum Ziel bei; übrige Gruppen zählen 1:1. Nenner = 100 + 100 + 167 = 367.
 *   Es gibt keine feste Boolean-Auswahl von 100 IDs mehr – jeder eligible
 *   Fund zählt, Überschuss über 100 je Gruppe wird gedeckelt, nicht verloren
 *   (foundEligibleCount weist ihn getrennt aus).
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
 * angenommen hat. Phase 5 hat die Fälle geprüft, aber keine Löschung/
 * Zusammenführung ausgeführt; die Zählung wird nicht still geändert.
 */
export const UNCLEAR_PROVISIONAL_COUNTING_IDS = [
  "card-gellhorn-mailbox-north",
  "meteorite-capri-sound",
  "collectible-flamingo-key-lento-fence",
] as const;

export function warningLabel(meta: LocationMeta | null): string | null {
  if (!meta) return null;
  if (meta.existenceStatus === "duplicate_suspect") return "⚠ Duplikatverdacht – Prüfung offen";
  if (meta.existenceStatus === "unclear") {
    return meta.countsTowardGoal
      ? "⚠ Ungeklärt – Quelle prüfen · zählt vorläufig zum Completion-Ziel"
      : "⚠ Ungeklärt – Quelle prüfen";
  }
  return null;
}

/** Sichtbare Kennzeichnung: Sicherheit und Präzision getrennt ausweisen. */
export function coordinateLabel(meta: LocationMeta | null): string | null {
  if (!meta) return null;
  if (meta.coordinates.x === null || meta.coordinates.y === null) {
    return "Position offen – keine belegte Koordinate, kein Marker";
  }
  const precision = meta.coordinatePrecision === "area"
    ? "Präzision: Gebiet (area)"
    : "Präzision: exakter Pin (exact)";
  const confidence = meta.coordinateConfidence === "phase4_belegt"
    ? "Sicherheit: Phase-4-belegt"
    : `Sicherheit: ${meta.coordinateConfidence}`;
  return `${precision} · ${confidence}`;
}

/**
 * Gedeckelte Zählung je goalGroup über eine (Teil-)Menge kuratierter
 * Einträge. Rückgabe: Nennerbeitrag, Zählerbeitrag (gedeckelt) und
 * rohe eligible Funde (ungedeckelt, für ehrliche Zusatzanzeige).
 */
export function goalGroupContribution(
  locations: EnrichedLocation[],
  found: Record<string, boolean>,
) {
  const groups = new Map<string, { eligible: number; foundEligible: number }>();
  for (const location of locations) {
    if (!location.meta?.countsTowardGoal) continue;
    const group = groups.get(location.meta.goalGroup) ?? { eligible: 0, foundEligible: 0 };
    group.eligible += 1;
    if (found[location.id]) group.foundEligible += 1;
    groups.set(location.meta.goalGroup, group);
  }
  let goalCount = 0;
  let foundCount = 0;
  let eligibleCount = 0;
  let foundEligibleCount = 0;
  const byGroup: Record<string, { eligible: number; foundEligible: number; goal: number; found: number }> = {};
  for (const [name, group] of groups) {
    const cap = ANY_100_GOAL_GROUPS[name];
    const goal = cap ? Math.min(group.eligible, cap) : group.eligible;
    const foundCapped = cap ? Math.min(group.foundEligible, cap) : group.foundEligible;
    byGroup[name] = { eligible: group.eligible, foundEligible: group.foundEligible, goal, found: foundCapped };
    goalCount += goal;
    foundCount += foundCapped;
    eligibleCount += group.eligible;
    foundEligibleCount += group.foundEligible;
  }
  return { goalCount, foundCount, eligibleCount, foundEligibleCount, byGroup };
}

export function completionStats(
  locations: EnrichedLocation[],
  found: Record<string, boolean>,
  communityEntries: CommunityEntryRef[] = [],
) {
  const contribution = goalGroupContribution(locations, found);
  const catalogIds = new Set(locations.map(l => l.id));
  // Community-Einträge, die bereits kuratiert im Katalog stehen, nicht doppelt zählen.
  const community = communityEntries.filter(entry => entry.id && !catalogIds.has(entry.id));
  const communityIds = [...new Set(community.map(entry => entry.id))];
  const communityFoundCount = communityIds.filter(id => found[id]).length;
  const foundCatalogCount = locations.filter(l => found[l.id]).length;
  return {
    catalogCount: locations.length,
    // Nenner 367 = 100 (WAiNK-Deckel) + 100 (Flamingo-Deckel) + 167 übrige.
    goalCount: contribution.goalCount,
    eligibleCount: contribution.eligibleCount,
    notEligibleCount: locations.length - contribution.eligibleCount,
    // Kompatibilität: früher "nicht zählend" (36), jetzt nicht eligible (4).
    notCountingCount: locations.length - contribution.eligibleCount,
    // Zähler gedeckelt (Any-100); rohe eligible Funde getrennt ausgewiesen.
    foundCount: contribution.foundCount,
    foundEligibleCount: contribution.foundEligibleCount,
    goalByGroup: contribution.byGroup,
    foundCatalogCount,
    completion: contribution.goalCount
      ? Math.round(contribution.foundCount / contribution.goalCount * 100)
      : 0,
    // Getrennte Community-Ausweisung; Nenner bleibt 367 (siehe Regel oben).
    communityCount: communityIds.length,
    communityFoundCount,
    catalogWithCommunityCount: locations.length + communityIds.length,
    foundTotalCount: foundCatalogCount + communityFoundCount,
    unclearCountingCount: locations.filter(
      l => l.meta?.existenceStatus === "unclear" && l.meta.countsTowardGoal,
    ).length,
    mappedCount: locations.filter(l => l.mapX !== null && l.mapY !== null).length,
    unmappedCount: locations.filter(l => l.mapX === null || l.mapY === null).length,
  };
}

/**
 * Einheitlicher Kategorie-Fortschritt für Erkundungen:
 * - Zählende Funde kommen aus der eligible-Semantik inkl. Any-100-Deckel
 *   (goalGroupContribution); z. B. WAiNK-Kategorie max. 100 Beitrag,
 *   Sammlung enthält den Flamingo-Deckel (max. 100) plus übrige 1:1.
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
  const contribution = goalGroupContribution(curated, found);
  const curatedIds = new Set(curated.map(entry => entry.id));
  const communityIds = [...new Set(
    communityEntries.map(entry => entry.id).filter(id => id && !curatedIds.has(id)),
  )];
  const communityFound = communityIds.filter(id => found[id]).length;
  const displayFound = displayGoal ? Math.min(contribution.foundCount, displayGoal) : contribution.foundCount;
  return {
    countingTotal: contribution.goalCount,
    countingFound: contribution.foundCount,
    eligibleTotal: contribution.eligibleCount,
    eligibleFound: contribution.foundEligibleCount,
    foundTotal: curated.filter(entry => found[entry.id]).length + communityFound,
    communityCount: communityIds.length,
    communityFound,
    displayGoal: displayGoal ?? contribution.goalCount,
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
