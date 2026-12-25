/**
 * Eigene, einfache Kategorie-Icons im Ingame-Stil (weiße Symbole auf
 * dunklem Grund). Alle Pfade sind von Hand gezeichnete Grundformen
 * (24x24-Raster), keine Rockstar-Assets und keine fremden Icon-Sets.
 * Dieselben Pfade nutzt der Canvas-Renderer (Path2D) und die
 * Kategorie-Leiste (SVG), damit Marker und Filter gleich aussehen.
 */

export type MapIconKey =
  | "all" | "scan" | "flamingo" | "basketball" | "weapon" | "vehicle"
  | "loot" | "activity" | "animal" | "collectible" | "event" | "shop"
  | "easter" | "info" | "food" | "clothing" | "health" | "search";

/** SVG-Pfade (fill) im 24x24-Raster, eigene Grundformen. */
export const MAP_ICON_PATHS: Record<MapIconKey, string> = {
  // Navigations-Pfeil
  all: "M12 2 L20 21 L12 16.5 L4 21 Z",
  // Scan-Rahmen mit Punkt (WAiNK)
  scan: "M3 8 V4 a1 1 0 0 1 1-1 h4 v2.4 H5.4 V8 Z M16 3 h4 a1 1 0 0 1 1 1 v4 h-2.4 V5.4 H16 Z M21 16 v4 a1 1 0 0 1-1 1 h-4 v-2.4 h2.6 V16 Z M8 21 H4 a1 1 0 0 1-1-1 v-4 h2.4 v2.6 H8 Z M12 9.2 a2.8 2.8 0 1 1 0 5.6 a2.8 2.8 0 1 1 0-5.6 Z",
  // Flamingo (vereinfachte Silhouette: Hals, Körper, Bein)
  flamingo: "M15.5 3 a2.4 2.4 0 0 1 2.2 3.4 L14 8.2 c2.9.3 5 2.3 5 5 a5.2 5.2 0 0 1-5.2 5.2 H9.6 L8.4 22 H6.2 L7.6 17.4 a5.4 5.4 0 0 1-2.4-4.6 c0-2.6 1.9-4.7 4.4-5.2 l3.6-3.1 A2.4 2.4 0 0 1 15.5 3 Z",
  // Basketball
  basketball: "M12 2.5 a9.5 9.5 0 1 1 0 19 a9.5 9.5 0 1 1 0-19 Z M4.2 8.2 h15.6 v2 H4.2 Z M4.2 13.8 h15.6 v2 H4.2 Z M11 3 h2 v18 h-2 Z",
  // Pistole (vereinfacht)
  weapon: "M2.5 6.5 h15 l1.2 3.4 h-5.1 l1.4 6.6 a1.4 1.4 0 0 1-1.4 1.7 h-2.7 a1.4 1.4 0 0 1-1.3-1 L8.3 12 H5.6 v2.2 H2.5 Z M18.9 6.5 h2.6 v3.4 h-1.7 Z",
  // Auto
  vehicle: "M5.2 11 L7 6.4 A2 2 0 0 1 8.9 5 h6.2 A2 2 0 0 1 17 6.4 L18.8 11 H20 a1.6 1.6 0 0 1 1.6 1.6 V17 h-2.4 a2.8 2.8 0 0 1-5.5 0 H10.3 a2.8 2.8 0 0 1-5.5 0 H2.4 v-4.4 A1.6 1.6 0 0 1 4 11 Z M7.6 14.4 a1.5 1.5 0 1 0 0 3 a1.5 1.5 0 1 0 0-3 Z M16.4 14.4 a1.5 1.5 0 1 0 0 3 a1.5 1.5 0 1 0 0-3 Z M7.3 11 l1.2-3.4 h7 L16.7 11 Z",
  // Geldsack
  loot: "M9 3.2 h6 l-1 2.6 c3 .9 5 3.6 5 6.9 a7 7 0 0 1-14 0 c0-3.3 2-6 5-6.9 Z M12 9.4 c-1.7 0-2.9 1-2.9 2.4 c0 2.9 4.3 1.9 4.3 3.7 c0 .8-.7 1.3-1.7 1.4 v1.2 h-1.4 v-1.2 c-1.2-.2-2.1-1-2.2-2.2 h1.9 c.1.8.7 1.2 1.5 1.2 c.9 0 1.5-.5 1.5-1.2 c0-2.8-4.3-1.8-4.3-3.7 c0-1.3 1-2.3 2.4-2.5 V7.3 h1.4 v1.2 c1.2.2 2.1 1 2.2 2.1 h-1.9 c-.1-.7-.6-1.2-1.4-1.2 Z",
  // Zielscheibe (Aktivität)
  activity: "M12 2.8 a9.2 9.2 0 1 1 0 18.4 a9.2 9.2 0 1 1 0-18.4 Z M12 6.4 a5.6 5.6 0 1 1 0 11.2 a5.6 5.6 0 1 1 0-11.2 Z M12 10 a2 2 0 1 1 0 4 a2 2 0 1 1 0-4 Z",
  // Pfote (Tier)
  animal: "M7.2 5.4 a2.1 2.7 0 1 1 0 5.4 a2.1 2.7 0 1 1 0-5.4 Z M16.8 5.4 a2.1 2.7 0 1 1 0 5.4 a2.1 2.7 0 1 1 0-5.4 Z M12 11.6 c3.4 0 6.2 2.6 6.2 5.4 a3.4 3.4 0 0 1-3.4 3.4 c-1 0-1.7-.4-2.8-.4 s-1.8.4-2.8.4 A3.4 3.4 0 0 1 5.8 17 c0-2.8 2.8-5.4 6.2-5.4 Z",
  // Buch (Sammelobjekt)
  collectible: "M5 3.5 A1.5 1.5 0 0 1 6.5 2 H19 v17.5 H6.7 A1.7 1.7 0 0 0 5 21.2 Z M5 19.5 V5 a2.5 2.5 0 0 1 2.5-2.5 V2 H6.5 A1.5 1.5 0 0 0 5 3.5 Z M19 21.5 H6.5 A1.5 1.5 0 0 1 5 20 v-.8 a1.7 1.7 0 0 1 1.7-1.7 H19 Z",
  // Lupe (Ereignis/Suche)
  event: "M10.5 3 a7.5 7.5 0 1 1-4.6 13.4 L2.6 19.7 a1.6 1.6 0 0 0 2.3 2.3 l3.3-3.3 A7.5 7.5 0 1 0 10.5 3 Z M10.5 5.4 a5.1 5.1 0 1 1 0 10.2 a5.1 5.1 0 1 1 0-10.2 Z",
  search: "M10.5 3 a7.5 7.5 0 1 1-4.6 13.4 L2.6 19.7 a1.6 1.6 0 0 0 2.3 2.3 l3.3-3.3 A7.5 7.5 0 1 0 10.5 3 Z M10.5 5.4 a5.1 5.1 0 1 1 0 10.2 a5.1 5.1 0 1 1 0-10.2 Z",
  // Einkaufswagen (Shop)
  shop: "M2.8 3.5 h2.6 l2.3 11.2 a2 2 0 0 0 2 1.6 h8.9 a2 2 0 0 0 2-1.6 l1.4-6.2 H7.2 l-.5-2.6 a1.4 1.4 0 0 0-1.4-1.1 H2.8 Z M8.4 18.6 a1.9 1.9 0 1 1 0 3.8 a1.9 1.9 0 1 1 0-3.8 Z M17.6 18.6 a1.9 1.9 0 1 1 0 3.8 a1.9 1.9 0 1 1 0-3.8 Z",
  // Ei (Easter Egg)
  easter: "M12 2.6 c3.6 0 6.8 5.4 6.8 10.6 a6.8 6.8 0 1 1-13.6 0 C5.2 8 8.4 2.6 12 2.6 Z M8.6 12.4 l2-1.6 2 1.6 2-1.6 2 1.6 v2.2 l-2-1.6-2 1.6-2-1.6-2 1.6 Z",
  // Info
  info: "M12 2.5 a9.5 9.5 0 1 1 0 19 a9.5 9.5 0 1 1 0-19 Z M11 10.5 h2.2 V17 H11 Z M12.1 6.6 a1.5 1.5 0 1 1 0 3 a1.5 1.5 0 1 1 0-3 Z",
  // Besteck (Essen, für spätere Inhalte)
  food: "M6.2 2.8 v6.2 a2.4 2.4 0 0 0 2.4 2.4 v9.8 h2.4 v-9.8 a2.4 2.4 0 0 0 2.4-2.4 V2.8 h-2.2 v5.6 h-1.4 V2.8 h-1.4 v5.6 H7 V2.8 Z M17.8 2.8 c1.9 1.6 2.8 4.2 2.8 7 c0 2-.8 3.2-2.1 3.6 v7.8 h-2.4 V2.8 Z",
  // T-Shirt (Kleidung, für spätere Inhalte)
  clothing: "M8.6 3.4 A3.6 3.6 0 0 0 12 5.6 a3.6 3.6 0 0 0 3.4-2.2 l5.4 3-2 4-2.4-1.2 V21 H7.6 V9.2 L5.2 10.4 l-2-4 Z",
  // H / Gesundheit (für spätere Inhalte)
  health: "M5 3.5 h4.6 v6.6 h4.8 V3.5 H19 v17 h-4.6 v-6.6 h-4.8 v6.6 H5 Z",
};

/** Kategorie-Gruppe der Icon-Leiste (Filter) mit deutschem Label. */
export type MapCategoryGroup = {
  id: string;
  label: string;
  icon: MapIconKey;
  /** Eintrags-Kategorien (category-Feld), die zu dieser Gruppe gehören. */
  categories: string[];
  /** Optional feiner: nur Einträge, deren Unterkategorie das enthält. */
  subcategoryIncludes?: string;
};

/**
 * Linke Icon-Leiste exakt in der Reihenfolge von Dustins Ingame-Foto:
 * Navigation/Pfeil, Karte/Buch, Geldsack, H, Lupe, Auto, Pistole,
 * T-Shirt, Besteck. Eigene SVG-Icons im gleichen Stil, keine
 * Rockstar-Assets. Gesundheit/Kleidung/Essen haben noch keine Daten
 * (ehrlich 0 / bald, nichts erfunden) und sind als vorbereitete
 * Filter sichtbar. Alle vorhandenen Kategorien sind einer Gruppe
 * zugeordnet, damit kein Marker durch die Leiste verschwindet.
 */
export const MAP_CATEGORY_GROUPS: MapCategoryGroup[] = [
  { id: "collect", label: "Sammeln", icon: "collectible", categories: ["collectibles", "waink-scans", "cocaine-flamingos", "easter-eggs", "corrections"] },
  { id: "money", label: "Geld", icon: "loot", categories: ["loot", "shops"] },
  { id: "health", label: "Gesundheit", icon: "health", categories: ["health"] },
  { id: "discover", label: "Entdecken", icon: "search", categories: ["random-events", "animals", "activities"] },
  { id: "vehicles", label: "Fahrzeuge", icon: "vehicle", categories: ["vehicles"] },
  { id: "weapons", label: "Waffen", icon: "weapon", categories: ["weapons"] },
  { id: "clothing", label: "Kleidung", icon: "clothing", categories: ["clothing"] },
  { id: "food", label: "Essen", icon: "food", categories: ["food"] },
];

/** Icon für einen Eintrag aus Kategorie + Unterkategorie ableiten. */
const ENTRY_ICONS: Record<string, MapIconKey> = {
  "waink-scans": "scan",
  "cocaine-flamingos": "flamingo",
  weapons: "weapon",
  vehicles: "vehicle",
  loot: "loot",
  activities: "activity",
  animals: "animal",
  collectibles: "collectible",
  "random-events": "event",
  shops: "shop",
  "easter-eggs": "easter",
  corrections: "info",
  health: "health",
  clothing: "clothing",
  food: "food",
};
export function iconForEntry(category: string, subcategory = ""): MapIconKey {
  if (category === "activities" && subcategory.includes("Basketball")) return "basketball";
  return ENTRY_ICONS[category] ?? "info";
}

/** Gehört ein Eintrag zu einer Filter-Gruppe? */
export function entryInGroup(
  entry: { category: string; subcategory: string },
  group: MapCategoryGroup,
): boolean {
  if (!group.categories.includes(entry.category)) return false;
  if (group.subcategoryIncludes) return entry.subcategory.includes(group.subcategoryIncludes);
  return true;
}
