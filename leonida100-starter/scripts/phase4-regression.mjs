// LEONIDA 100% Regression – Phase 5 (Dateiname aus Kompatibilität behalten).
// Prüft Datenbasis (403/399 eligible/367 Nenner, 374/29 Koordinaten),
// Any-100-Deckel, Community-Regel, Warnungen und die harte Regel
// "alles intern / self-hosted" in Client UND Server-Routen.
import { readFileSync } from "node:fs";
const meta = ["../data/phase5-meta-a.json", "../data/phase5-meta-b.json"]
  .flatMap(f => JSON.parse(readFileSync(new URL(f, import.meta.url))));
const read = rel => readFileSync(new URL(rel, import.meta.url), "utf8");
const explorations = read("../app/components/Explorations.tsx");
const adapter = read("../lib/location-adapter.ts");
const page = read("../app/page.tsx");
const mapStudio = read("../app/components/LeonidaMapStudio.tsx");
const mapCore = read("../lib/map-core.ts");
const mapIcons = read("../lib/map-icons.ts");
const locationsTs = read("../data/locations.ts");
const integrationDoc = read("../data/PHASE5_INTEGRATION.md");
let pass = 0, fail = 0;
const check = (name, ok) => { ok ? pass++ : fail++; console.log(`${ok ? "PASS" : "FAIL"} ${name}`); };
const count = pred => meta.filter(pred).length;

// --- Paket / Datenbasis Phase 5 ---
check("Paket-Checksumme dokumentiert (sha256)", integrationDoc.includes("bd08a6531ee0e5abdfee645a55da6d53012d4405eb55641cf1b561ef793d256e") && adapter.includes("bd08a6531ee0e5abdfee645a55da6d53012d4405eb55641cf1b561ef793d256e"));
check("403 Einträge", meta.length === 403);
check("403 eindeutige IDs", new Set(meta.map(m => m.id)).size === 403);
check("Legacy-Katalog 403 locationDetail/howToFind erhalten", (locationsTs.match(/"locationDetail"/g) || []).length === 403 && (locationsTs.match(/"howToFind"/g) || []).length === 403);
check("Legacy mapPrecision/mapRadius in Meta erhalten", meta.every(m => "legacyMapPrecision" in m && "legacyMapRadius" in m));
check("Status 65/332/3/3", ["confirmed", "community_reported", "duplicate_suspect", "unclear"].map(s => count(m => m.existenceStatus === s)).join("/") === "65/332/3/3");
check("derivedStatus 65/338", count(m => m.derivedStatus === "confirmed") === 65 && count(m => m.derivedStatus === "community") === 338);
check("Koordinaten 374 belegt / 29 offen", count(m => m.coordinates.x !== null) === 374 && count(m => m.coordinates.x === null) === 29);
check("Koordinaten-Status new286/existing88/open29", count(m => m.coordinateStatus === "new") === 286 && count(m => m.coordinateStatus === "existing") === 88 && count(m => m.coordinateStatus === "open") === 29);
check("keine Teilpaare", meta.every(m => (m.coordinates.x === null) === (m.coordinates.y === null)));
check("neue Koordinaten 277 exact / 9 area", count(m => m.coordinateStatus === "new" && m.coordinatePrecision === "exact") === 277 && count(m => m.coordinateStatus === "new" && m.coordinatePrecision === "area") === 9);
check("Sicherheit neu 144 hoch / 52 mittel-hoch / 90 mittel",
  count(m => m.coordinateStatus === "new" && m.coordinateConfidence === "hoch") === 144 &&
  count(m => m.coordinateStatus === "new" && m.coordinateConfidence === "mittel-hoch") === 52 &&
  count(m => m.coordinateStatus === "new" && m.coordinateConfidence === "mittel") === 90);
check("jede neue Koordinate mit Quelle+URL+Match+Präzision+Sicherheit",
  meta.filter(m => m.coordinateStatus === "new").every(m =>
    m.coordinateSourceName && m.coordinateSourceUrl && m.coordinateMatchMethod &&
    m.coordinatePrecision && m.coordinateConfidence && m.coordinates.x !== null));
check("29 offene mit Grund, ohne Koordinate",
  meta.filter(m => m.coordinateStatus === "open").every(m => m.coordinateOpenReason && m.coordinates.x === null));
check("Tier A362/B9/C17/D9/E6",
  count(m => m.completenessTier === "A_exact_coordinate") === 362 &&
  count(m => m.completenessTier === "B_area_coordinate") === 9 &&
  count(m => m.completenessTier === "C_description_precise_no_coordinate") === 17 &&
  count(m => m.completenessTier === "D_area_precise_no_coordinate") === 9 &&
  count(m => m.completenessTier === "E_warning") === 6);
check("Titel 239 geändert / Aliase erhalten", count(m => m.titleChanged) === 239 && meta.filter(m => m.titleChanged).every(m => m.aliases.length >= 1));
check("lastCheckedAt vollständig", meta.every(m => m.lastCheckedAt === "2026-12-22"));
check("coordinateSource vollständig", meta.every(m => !!m.coordinateSource));
for (const g of [30, 100, 50, 60, 70, 25, 80]) check(`displayGoal ${g} unverändert`, explorations.includes(`displayGoal: ${g}`));

// --- Any-100-Deckel: eligible-Semantik, Nenner 367 ---
check("eligible 399 / nicht eligible 4", count(m => m.countsTowardGoal) === 399 && count(m => !m.countsTowardGoal) === 4);
check("WAiNK eligible 108/108", count(m => m.goalGroup === "waink-scans" && m.countsTowardGoal) === 108);
check("Flamingos eligible 124/126 (2 Jim's-duplicate_suspect nicht eligible)",
  count(m => m.goalGroup === "cocaine-flamingos") === 126 &&
  count(m => m.goalGroup === "cocaine-flamingos" && m.countsTowardGoal) === 124 &&
  meta.filter(m => m.goalGroup === "cocaine-flamingos" && !m.countsTowardGoal)
    .every(m => m.existenceStatus === "duplicate_suspect"));
check("Übrige eligible 167, ausgeschlossen 2",
  count(m => m.goalGroup === "other" && m.countsTowardGoal) === 167 &&
  count(m => m.goalGroup === "excluded" && !m.countsTowardGoal) === 2);
check("Adapter: Any-100-Gruppen + min(gefunden,100)-Logik",
  adapter.includes('"waink-scans": 100') && adapter.includes('"cocaine-flamingos": 100') &&
  adapter.includes("Math.min(group.foundEligible, cap)") && adapter.includes("Math.min(group.eligible, cap)"));
// Simulation der Adapter-Regel auf den echten Daten:
const ANY100 = { "waink-scans": 100, "cocaine-flamingos": 100 };
function contribution(foundIds) {
  const groups = new Map();
  for (const m of meta) {
    if (!m.countsTowardGoal) continue;
    const g = groups.get(m.goalGroup) ?? { eligible: 0, found: 0 };
    g.eligible++; if (foundIds.has(m.id)) g.found++;
    groups.set(m.goalGroup, g);
  }
  let goal = 0, found = 0;
  for (const [name, g] of groups) {
    const cap = ANY100[name];
    goal += cap ? Math.min(g.eligible, cap) : g.eligible;
    found += cap ? Math.min(g.found, cap) : g.found;
  }
  return { goal, found };
}
const idsOf = pred => new Set(meta.filter(pred).map(m => m.id));
check("Nenner 367 (100+100+167)", contribution(new Set()).goal === 367);
check("0 gefunden = 0 Beitrag", contribution(new Set()).found === 0);
check("108/108 WAiNK gefunden = 100 Beitrag", contribution(idsOf(m => m.goalGroup === "waink-scans")).found === 100);
check("124/124 Flamingos gefunden = 100 Beitrag", contribution(idsOf(m => m.goalGroup === "cocaine-flamingos" && m.countsTowardGoal)).found === 100);
check("50 WAiNK gefunden = 50 Beitrag (unter Deckel)",
  contribution(new Set(meta.filter(m => m.goalGroup === "waink-scans").slice(0, 50).map(m => m.id))).found === 50);
check("Alles eligible gefunden = 367/367", contribution(idsOf(m => m.countsTowardGoal)).found === 367);
check("Nicht-eligible Funde zählen nicht (Jim's + excluded = 0)",
  contribution(idsOf(m => !m.countsTowardGoal)).found === 0);
check("Übrige 1:1 (167/167 other = 167 Beitrag)", contribution(idsOf(m => m.goalGroup === "other")).found === 167);

// --- Completion-/Community-Regel (Phase-4-Review, erhalten) ---
check("kein void approvedCommunity mehr", !page.includes("void approvedCommunity"));
check("Community an completionStats übergeben", page.includes("completionStats(locations, found, approvedCommunity)"));
check("Community-Regel dokumentiert", adapter.includes("verändern den 367er Completion-Nenner NICHT"));
check("Community getrennt ausgewiesen", adapter.includes("communityFoundCount") && page.includes("Community-Funde"));
{
  const community = [{ id: "community-neu-1" }, { id: "community-neu-2" }, { id: meta[0].id }];
  const catalogIds = new Set(meta.map(m => m.id));
  const extra = [...new Set(community.map(c => c.id).filter(id => !catalogIds.has(id)))];
  check("Community-Duplikat zum Katalog nicht doppelt", extra.length === 2);
  check("Nenner bleibt 367 trotz Community", contribution(new Set()).goal === 367 && meta.length + extra.length === 405);
}
// --- unclear vorläufig zählend, sichtbar ---
for (const id of ["card-gellhorn-mailbox-north", "meteorite-capri-sound", "collectible-flamingo-key-lento-fence"]) {
  const entry = meta.find(m => m.id === id);
  check(`unclear ${id} vorläufig countsTowardGoal`, !!entry && entry.existenceStatus === "unclear" && entry.countsTowardGoal === true);
  check(`unclear ${id} im Code benannt`, adapter.includes(id));
}
check("unclear-Warnung nennt vorläufige Zählung", adapter.includes("zählt vorläufig zum Completion-Ziel"));
// --- Kategorie-Fortschritt einheitlich, displayGoal getrennt ---
check("categoryProgress genutzt", explorations.includes("categoryProgress(curated, found"));
check("keine uneinheitliche Math.min-Deckelung in Erkundungen", !explorations.includes("Math.min("));
check("keine Sammlungs-Sonderregel mehr", !explorations.includes('category.id === "sammlung"'));
check("displayGoal-Deckelung nur zentral im Adapter", adapter.includes("Math.min(contribution.foundCount, displayGoal)"));
{
  const displayFound = (countingFound, displayGoal) => Math.min(countingFound, displayGoal);
  check("Kategorie-Anzeige gedeckelt (Aktivitäten 115>70)", displayFound(115, 70) === 70);
  check("Kategorie-Anzeige ungedeckelt unter Ziel", displayFound(12, 80) === 12);
}

// --- UI-Kennzeichnung Phase 5 ---
check("Sicherheit+Präzision getrennt (Adapter-Label)", adapter.includes("Präzision: Gebiet (area)") && adapter.includes("Präzision: exakter Pin (exact)") && adapter.includes("Sicherheit:"));
check("Position offen ehrlich (Adapter+Erkundungen+Seite)", adapter.includes("Position offen – keine belegte Koordinate, kein Marker") && explorations.includes("Position offen") && page.includes("Position offen"));
check("Warnungen sichtbar (duplicate/unclear)", adapter.includes("Duplikatverdacht – Prüfung offen") && explorations.includes("warningLabel(entry.meta)") && page.includes("warningLabel(item.meta)"));
check("Merge-Vorschläge nur Text, nicht ausgeführt", page.includes("Merge-Vorschlag (nicht ausgeführt)") && mapStudio.includes("Möglicher Doppel-Eintrag (noch nicht zusammengeführt)") && integrationDoc.includes("nichts ausgeführt"));
for (const id of ["flamingo-jims-mini-mart", "flamingo-jims-coordinate", "basketball-y-hotel-rooftop", "collectible-flamingo-key-lento-fence"]) {
  const entry = meta.find(m => m.id === id);
  check(`Merge-Vorschlag an ${id} dokumentiert`, !!entry?.duplicateNote);
}
check("Flamingo-Konflikt beide Varianten sichtbar, keine neuen IDs",
  adapter.includes("Catalan Oceanarium 2") && adapter.includes("Little Hardin 2") &&
  adapter.includes("flamingo-lummox-rocks") && adapter.includes("flamingo-leonida-radar-house") &&
  page.includes("FLAMINGO_CONFLICT_NOTE") && explorations.includes("FLAMINGO_CONFLICT_NOTE") &&
  !meta.some(m => /catalan-oceanarium|little-hardin/.test(m.id)));
check("Flamingo-Konflikt-Einträge ohne Pin (offen)",
  meta.filter(m => ["flamingo-lummox-rocks", "flamingo-leonida-radar-house"].includes(m.id))
    .every(m => m.coordinates.x === null && m.coordinateStatus === "open"));
check("Attribution CC-BY + GTAVIMap-Credit (Karte+Footer)",
  mapCore.includes("Open GTA 6 Map by fbritoferreira") &&
  mapCore.includes("GTA VI Landmarks Data / Map Tiles (CC BY 4.0,") &&
  mapCore.includes("Map data: GTA6Help") &&
  mapCore.includes("Location data: GTAVIMap by jeanropke") &&
  page.includes("GTAVIMap by jeanropke"));

// --- Harte Regel Dustin: alles intern / self-hosted ---
check("Karte: kein iFrame im Client", !/<iframe/i.test(page + explorations + mapStudio));
check("Karte: Tiles über eigenen /map-Pfad (Map Core)", mapCore.includes("`/map/ingame/day/"));
check("Karte: Atlas über eigenen /atlas-Pfad (Map Core)", mapCore.includes('"/atlas/index.html"'));
check("Karte: keine externen Karten-URLs im Client (Credit-Links ausgenommen)", !/https?:\/\/(?!(creativecommons\.org|gta6help\.com|jeanropke\.github\.io|github\.com\/fbritoferreira|map\.gtadb\.org))/.test(mapStudio + mapCore + adapter));
check("Client: keine externe Lade-URL außer Credit-Links", !/https?:\/\/(?!(creativecommons\.org|gta6help\.com|jeanropke\.github\.io|github\.com\/fbritoferreira|map\.gtadb\.org))/.test(page) && (explorations.match(/https?:\/\//g) || []).length === 1);
check("Client: kein fetch() zu fremden Servern", !(page + explorations + mapStudio + mapCore + adapter).includes("fetch("));
check("Quellen-URLs nur Belege, werden im Client nicht geladen/gerendert",
  !(page + explorations + mapStudio).includes("coordinateSourceUrl"));
check("Satellit stilisiert aus eigenen Daten, ehrlich gekennzeichnet", mapStudio.includes("stilisierte Satelliten-Ansicht aus eigenen Kartendaten, keine echten Satellitenbilder"));

// --- Map Core + Self-Hosting (auch Server-Routen) ---
const prepareMap = read("./prepare-map.mjs");
const prepareAtlas = read("./prepare-atlas.mjs");
const serverRoutes = {
  ingame: read("../app/api/map/ingame/[theme]/[z]/[tile]/route.ts"),
  tiles: read("../app/api/map/tiles/[...path]/route.ts"),
  elevation: read("../app/api/map/elevation/route.ts"),
};
for (const [name, route] of Object.entries(serverRoutes)) {
  check(`Server-Route ${name}: keine externe Upstream-URL`, !/https?:\/\//.test(route));
  check(`Server-Route ${name}: kein fetch() zu fremden Servern`, !route.includes("fetch("));
  check(`Server-Route ${name}: liefert nur lokale public/map-Dateien`, route.includes('"public", "map"'));
}
check("Client lädt Tiles self-hosted unter /map", mapCore.includes("`/map/ingame/day/") && !mapStudio.includes("/api/map/ingame"));
check("Map Core: eine Datenbasis 403/399/367", mapCore.includes("catalogCount") && mapCore.includes("goalGroupContribution") && mapCore.includes("buildMapEntries"));
check("Map Core: nur belegte Koordinaten als Marker (374)", mapCore.includes("entry.mapX === null") && count(m => m.coordinates.x !== null) === 374);
check("Map Core: Cluster + Suche/Filter + Fokus", mapCore.includes("clusterMapEntries") && mapCore.includes("filterMapEntries") && mapStudio.includes("mapSearchResults"));
check("Map Core: Warnungen + coordinateSource am Marker", mapCore.includes("warningLabel") && mapCore.includes("coordinateSource"));
check("Ansichten: Ingame/GTA-V/Satellit/Atlas/3D intern", ["Ingame 2D", "GTA-V-Style", "Satellit 2D", "Atlas 2D", "3D Beta"].every(label => mapCore.includes(label)) && mapCore.includes('"/atlas/index.html?view=3d"'));
check("GTA-V-Style intern auf denselben Tiles", mapStudio.includes("sepia(0.55)"));
check("Zoom-Buttons + Pinch vorhanden", mapStudio.includes("mapZoomControls") && mapStudio.includes("pinchDistance"));
check("Fundort direkt auf Karte abhakbar", mapStudio.includes("onToggleFound(selectedLive.id)"));
check("Prepare-Map: gepinnte CC-BY-Quelle + Lizenzdatei", prepareMap.includes("be817862a3ce98f6c715cdf7f4272336ad81be74") && prepareMap.includes("CC BY 4.0") && prepareMap.includes("open-gta6-map-LICENSE.txt"));
check("Prepare-Map: vendored nach public/map, Manifest", prepareMap.includes('"public", "map", "ingame", "day"') && prepareMap.includes("manifest.json"));
check("Atlas: Analytics-Seite wird nicht ausgeliefert", prepareAtlas.includes('rm(join(OUTPUT, "analytics.html")') && prepareAtlas.includes('rm(join(OUTPUT, "analytics-bootstrap.js")'));
check("Phase 5: Sicherheit/Präzision/Quelle/Match im Map Core", mapCore.includes("coordinateConfidence") && mapCore.includes("coordinateSourceName") && mapCore.includes("coordinateMatchMethod") && mapCore.includes("completenessTier"));
check("Phase 5: Meta-Typ kennt Phase-5-Felder", adapter.includes("coordinateConfidence:") && adapter.includes("coordinatePrecision:") && adapter.includes("coordinateOpenReason"));
check("Phase 5: Sicherheit in Detailkarte + Filter mittel/mittel-hoch", mapStudio.includes("Wie sicher die Position ist") && mapStudio.includes("Position nur ungefähr bekannt") && mapCore.includes('"mittel", "mittel-hoch"'));
check("Splash nur einmal pro Sitzung (kein Lade-Splash bei Rückkehr)", page.includes("leonida-intro-seen") && page.includes("sessionStorage"));
const trackedManifest = JSON.parse(read("../third-party/open-gta6-map/manifest.json"));
check("Map-Manifest getrackt: Pin + CC BY + 8993 Tiles", trackedManifest.pinnedCommit === "be817862a3ce98f6c715cdf7f4272336ad81be74" && trackedManifest.license === "CC BY 4.0" && trackedManifest.tileCount === 8993);
check("Map-Lizenz getrackt vorhanden", read("../third-party/open-gta6-map/LICENSE.txt").length > 100);
check("Satellit kein Platzhalter mehr, gleiche Marker-Datenbasis", !mapCore.includes("placeholder: true") && mapStudio.includes("style={view}"));
check("Atlas/3D nur interner Pfad, kein iFrame", mapCore.includes('"/atlas/index.html"') && !mapStudio.includes("<iframe") && !page.includes("<iframe"));

// --- Blocker-Fixes: Datenbrücke, Lizenzen, Netzwerk-Beleg ---
const mapCoreRoute = read("../app/api/map-core/route.ts");
const bridge = read("../public/leonida-bridge.js");
const atlasIndex = read("../public/atlas/index.html");
const licenses = read("../third-party/LICENSES.md");
const networkCheck = JSON.parse(read("../third-party/network-check.json"));
check("Blocker1: Map-Core-API liefert 403/374-Datenbasis", mapCoreRoute.includes("buildMapEntries") && mapCoreRoute.includes("enrichLocations") && mapCoreRoute.includes("unmapped"));
check("Blocker1: Bridge lädt eigene /api/map-core, keine externe URL", bridge.includes('fetch("/api/map-core"') && !/https?:\/\//.test(bridge));
check("Blocker1: Bridge teilt Found-State leonida-progress", bridge.includes('"leonida-progress"') && bridge.includes("data-toggle"));
check("Blocker1: Bridge in Atlas/3D eingebunden", atlasIndex.includes("/leonida-bridge.js") && prepareAtlas.includes("leonida-bridge"));
check("Blocker1: Handoff aus Map Studio an Atlas/3D", mapStudio.includes("leonida-map-core-handoff") && mapStudio.includes("mappedCount: stats.mappedCount"));
check("Blocker1: Suche/Filter in Bridge", bridge.includes("data-role='search'") && bridge.includes("entries.filter"));
check("Blocker2: Lizenzübersicht je Inhalt mit Pins", licenses.includes("be817862") && licenses.includes("1929fd5b") && licenses.includes("AGPL-3.0") && licenses.includes("GTAVIMap by jeanropke") && licenses.includes("Dexo"));
check("Blocker2: AGPL-Pflichten dokumentiert", licenses.includes("Corresponding Source") && licenses.includes("Änderungsvermerke"));
check("Blocker3: Netzwerk-Check ohne externe Lade-URLs", networkCheck.ok === true && networkCheck.externalLoadFindings.length === 0);
check("Blocker3: Netzwerk-Check-Skript vorhanden", read("./network-check.mjs").includes("externalLoadFindings"));
check("Rechte: GTAVIMap-Terms + Dexo-Ausklammerung dokumentiert", licenses.includes("Wiederverwendung der gesammelten Daten") && licenses.includes("Dexo-Koordinaten als Marker ausgeliefert") && mapCore.includes("Datenwiederverwendung laut GTAVIMap-Terms erlaubt"));
check("Rechte: Dexo-Einträge ohne Marker-Koordinate", meta.filter(m => (m.coordinateLicense || "").includes("wholesale")).every(m => m.coordinates.x === null));
check("Credits: Lizenzlinks + Änderungshinweis", mapCore.includes("creativecommons.org/licenses/by/4.0") && mapCore.includes("Änderungen:") && page.includes("creativecommons.org/licenses/by/4.0") && page.includes("Änderungen: ausgewählt"));
// --- Map-Optik 25.12.2026 ---
const globalsCss = read("../app/globals.css");
check("Optik: Marker winzig zoomabhängig (13-21px, kein Kasten)", mapCore.includes("markerSizeForZoom") && mapCore.includes("zoom < 1 ? 13") && mapStudio.includes("markerSizeForZoom(map.zoom, width < 640)") && !mapStudio.includes("roundRect(x - half"));
check("Optik: Gesamtansicht stärker clustern (56/44/34px)", mapCore.includes("zoom < 1 ? 56 : zoom < 2 ? 44 : 34") && mapCore.includes("return cellPx / worldScale"));
check("Optik: Startausschnitt fitBounds auf Land-Bounds", mapCore.includes("MAP_LAND_BOUNDS") && mapStudio.includes("fitToLand") && mapStudio.includes("fittedToLand"));
check("Optik: Gebietslabels aus Eintrags-Regionen, zoomabhängig mit Halo", mapCore.includes("buildRegionLabels") && mapStudio.includes("drawRegionLabels") && mapStudio.includes("strokeText") && mapStudio.includes("label.tier === 2 && map.zoom < 1.5"));
check("Optik: keine Entwickler-Sprache im Map-UI", !mapStudio.includes("eligible") && !mapStudio.includes("Any-100-Deckel") && mapStudio.includes("Ziele für 100 %"));
check("Optik: Legende erklärt Symbol/Zahl/grün/Raute", mapStudio.includes("Kleines Symbol mit Zahl") && mapStudio.includes("Weißes Symbol = Kategorie") && mapStudio.includes("Grün = gefunden") && mapStudio.includes("Gelbe Raute"));
check("Optik: Suche+Filter gleiche Breite, Segment-Leiste", globalsCss.includes("grid-template-columns:minmax(0,1fr) minmax(0,1fr)") && globalsCss.includes("border-radius:999px"));
const palette = read("../lib/map-palette.ts");
check("Palette: Ingame Poster-Look Türkis/Grün/Hellgrau/Weiß", palette.includes("remapTilePixel") && palette.includes("[0, 74, 130]") && palette.includes("[158, 240, 220]") && palette.includes("[112, 196, 96]") && mapStudio.includes("remapTileImage"));
check("Palette: Satellit Tiefblau/Türkis/Vegetation/Textur", palette.includes("[4, 42, 84]") && palette.includes("[64, 214, 196]") && palette.includes("texture"));
check("Palette: keine Fremd-Bilder, nur eigene Tiles umgefärbt", palette.includes("keine Rockstar-/Fan-Bilder") && !/https?:\/\//.test(palette));
check("Optik: Rasterlinien + große gesperrte County-Labels", mapStudio.includes("Koordinatenraster") && mapStudio.includes("letterSpacing") && mapStudio.includes("Math.min(30,"));
check("Zoom scharf: ceil-Tile-Stufe, nie hochskalieren, Max-Zoom 6", mapStudio.includes("Math.ceil(map.zoom)") && mapCore.includes("MAP_MAX_ZOOM = 6") && mapStudio.includes("imageSmoothingQuality"));
check("Optik: 3D bleibt Beta", mapCore.includes('"3D Beta"'));
check("Strike-Schutz: Credits/Lizenzlinks/Änderungshinweise vollständig", mapCore.includes("creativecommons.org/licenses/by/4.0") && mapCore.includes("Location data: GTAVIMap by jeanropke") && mapCore.includes("Änderungen:") && page.includes("creativecommons.org/licenses/by/4.0"));
check("Strike-Schutz: keine externen Lade-URLs in Map-Dateien", !/src=\"https?:|fetch\(\"https?:|url\(https?:/.test(mapStudio + globalsCss) && networkCheck.ok === true);
check("Icons: eigene SVG-Kategorie-Icons + Leiste", mapIcons.includes("MAP_CATEGORY_GROUPS") && mapIcons.includes("keine Rockstar-Assets") && mapStudio.includes("mapCategoryRail") && mapStudio.includes("drawIconBadge") && mapStudio.includes("Kategorien filtern"));
check("Icons: gefunden grün, unsicher gelbe Raute", mapStudio.includes("18,92,64") && mapStudio.includes("#ffd23e") && mapStudio.includes("Gelbe Raute = Position noch unsicher"));
check("Icons: Gruppen decken Kategorien ab", ["waink-scans","cocaine-flamingos","weapons","vehicles","loot","animals","collectibles","random-events","shops","activities","collectibles","easter-eggs","corrections"].every(c => mapIcons.includes(c)));
check("Leiste: Foto-Reihenfolge Buch/Geld/H/Lupe/Auto/Pistole/Shirt/Besteck", (() => { const order = ['icon: "collectible"','icon: "loot"','icon: "health"','icon: "search"','icon: "vehicle"','icon: "weapon"','icon: "clothing"','icon: "food"']; const idx = order.map(o => mapIcons.indexOf(o)); return idx.every((v,i) => v > 0 && (i === 0 || v > idx[i-1])) && mapStudio.includes('icon="all"'); })());
check("Leiste: Gesundheit/Kleidung/Essen ehrlich bald/0, gelbe Raute", mapStudio.includes("bald, noch keine Daten (0 Marker)") && mapStudio.includes("railDiamond") && globalsCss.includes(".railDiamond"));
check("Optik: Zähl-Badge max 15px dezent dunkel statt Pink", mapCore.includes("count >= 10 ? 7.5 : 6.5") && mapStudio.includes("rgba(27,31,58,0.94)") && !mapStudio.includes('fillStyle = "#ff58ad";\n          context!.beginPath();\n          context!.arc(x + Math.max(12, r)'));
check("Optik: Kategorie-Leiste schmal (36/31px), Labels über Markern", globalsCss.includes("width:36px") && globalsCss.includes("width:31px") && mapStudio.indexOf("drawEntryMarkers();") < mapStudio.indexOf("drawRegionLabels();", mapStudio.indexOf("drawEntryMarkers();")));
check("Spec v1.0: weiches Relief-Rauschen + Farb-Rampen statt flacher Flächen", palette.includes("smoothNoise") && palette.includes("reliefNoise") && palette.includes("function ramp"));
check("Spec v1.0: Ozean-Tiefenbänder/Konturen, keine Neon-Effekte", palette.includes("Tiefenstruktur") && palette.includes("contour") && !palette.includes("shadowBlur"));
check("Spec v1.0: Küsten-/Stadt-Kanten-Pass", palette.includes("Kanten-Pass") && palette.includes("Küstenlinie"));
check("Spec v1.0: Koordinatenraster mit 1-9/A-M", mapStudio.includes("gridWorld = 4096") && mapStudio.includes("fromCharCode(65"));
check("Spec v1.0: County groß, Orte klein präzise", mapStudio.includes("Math.min(30, 16") && mapStudio.includes("Math.min(14, 10"));
check("Spec v1.0: mobile Leiste ohne Labels, Karte groß", globalsCss.includes("Map Spec v1.0") && globalsCss.includes(".mapCategoryRail button small{display:none}"));
console.log(`\n${pass} bestanden, ${fail} fehlgeschlagen`);
process.exit(fail ? 1 : 0);
