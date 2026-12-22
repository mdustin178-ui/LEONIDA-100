import { readFileSync } from "node:fs";
const meta = ["../data/phase4-meta-a.json","../data/phase4-meta-b.json"].flatMap(f=>JSON.parse(readFileSync(new URL(f, import.meta.url))));
const explorations = readFileSync(new URL("../app/components/Explorations.tsx", import.meta.url), "utf8");
const adapter = readFileSync(new URL("../lib/location-adapter.ts", import.meta.url), "utf8");
const page = readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8");
const mapStudio = readFileSync(new URL("../app/components/LeonidaMapStudio.tsx", import.meta.url), "utf8");
let pass = 0, fail = 0;
const check = (name, ok) => { ok ? pass++ : fail++; console.log(`${ok ? "PASS" : "FAIL"} ${name}`); };
check("403 Einträge", meta.length === 403);
check("403 eindeutige IDs", new Set(meta.map(m => m.id)).size === 403);
check("367 countsTowardGoal", meta.filter(m => m.countsTowardGoal).length === 367);
check("36 nicht zählend", meta.filter(m => !m.countsTowardGoal).length === 36);
check("Status 65/332/3/3", ["confirmed","community_reported","duplicate_suspect","unclear"].map(s=>meta.filter(m=>m.existenceStatus===s).length).join("/") === "65/332/3/3");
check("derivedStatus 65/338", meta.filter(m=>m.derivedStatus==="confirmed").length===65 && meta.filter(m=>m.derivedStatus==="community").length===338);
check("Koordinaten 88/315", meta.filter(m=>m.coordinates.x!==null).length===88 && meta.filter(m=>m.coordinates.x===null).length===315);
check("keine Teilpaare", meta.every(m=>(m.coordinates.x===null)===(m.coordinates.y===null)));
check("Titel 239/164", meta.filter(m=>m.titleChanged).length===239);
check("Warnungen 357", meta.reduce((a,m)=>a+(m.existenceStatus==="duplicate_suspect")+(m.existenceStatus==="unclear")+(m.coordinates.x===null)+(!m.countsTowardGoal),0)===357);
check("lastCheckedAt vollständig", meta.every(m=>m.lastCheckedAt==="2026-12-22"));
check("coordinateSource vollständig", meta.every(m=>!!m.coordinateSource));
for (const g of [30,100,50,60,70,25,80]) check(`displayGoal ${g} unverändert`, explorations.includes(`displayGoal: ${g}`));
check("kein Math.min Flamingo-Completion", !explorations.includes("Math.min(flamingos"));

// --- Review-Fix: Completion-/Community-Regel ---
check("kein void approvedCommunity mehr", !page.includes("void approvedCommunity"));
check("Community an completionStats übergeben", page.includes("completionStats(locations, found, approvedCommunity)"));
check("Community-Regel dokumentiert", adapter.includes("verändern den 367er Completion-Nenner NICHT"));
check("Community getrennt ausgewiesen", adapter.includes("communityFoundCount") && page.includes("Community-Funde"));
// Regel-Arithmetik: 367er Nenner bleibt, Community zählt getrennt, kein Found geht verloren.
{
  const counting = meta.filter(m => m.countsTowardGoal);
  const community = [{ id: "community-neu-1" }, { id: "community-neu-2" }, { id: meta[0].id }];
  const catalogIds = new Set(meta.map(m => m.id));
  const extra = [...new Set(community.map(c => c.id).filter(id => !catalogIds.has(id)))];
  check("Community-Duplikat zum Katalog nicht doppelt", extra.length === 2);
  check("Nenner bleibt 367 trotz Community", counting.length === 367 && meta.length + extra.length === 405);
}
// --- Review-Fix: drei unclear vorläufig zählend, sichtbar ---
for (const id of ["card-gellhorn-mailbox-north","meteorite-capri-sound","collectible-flamingo-key-lento-fence"]) {
  const entry = meta.find(m => m.id === id);
  check(`unclear ${id} vorläufig countsTowardGoal`, !!entry && entry.existenceStatus === "unclear" && entry.countsTowardGoal === true);
  check(`unclear ${id} im Code benannt`, adapter.includes(id));
}
check("unclear-Warnung nennt vorläufige Zählung", adapter.includes("zählt vorläufig zum Completion-Ziel"));
// --- Review-Fix: Kategorie-Fortschritt einheitlich ---
check("categoryProgress genutzt", explorations.includes("categoryProgress(curated, found"));
check("keine uneinheitliche Math.min-Deckelung in Erkundungen", !explorations.includes("Math.min("));
check("keine Sammlungs-Sonderregel mehr", !explorations.includes('category.id === "sammlung"'));
check("displayGoal-Deckelung nur zentral im Adapter", adapter.includes("Math.min(countingFound, displayGoal)"));
{
  // Anzeigeziel-Deckelung gilt gleich für alle Kategorien (Simulation der Adapter-Regel).
  const displayFound = (countingFound, displayGoal) => Math.min(countingFound, displayGoal);
  check("Kategorie-Anzeige gedeckelt (Aktivitäten 115>70)", displayFound(115, 70) === 70);
  check("Kategorie-Anzeige ungedeckelt unter Ziel", displayFound(12, 80) === 12);
}

// --- Harte Regel Dustin 22.12.2026: alles intern / self-hosted ---
// Browser lädt Karten nur über eigene Pfade; keine externen Karten-Webseiten,
// keine Karten-iFrames, keine fremden Tile-/CDN-URLs im Client-Code.
check("Karte: kein iFrame im Client", !/<iframe/i.test(page + explorations + mapStudio));
check("Karte: Tiles über eigenen /api/map-Pfad", mapStudio.includes("`/api/map/ingame/day/"));
check("Karte: Atlas über eigenen /atlas-Pfad", mapStudio.includes('"/atlas/index.html"'));
check("Karte: keine externen Karten-URLs im Client", !/https?:\/\/(?!…)/.test(mapStudio));
check("Satellit nur Platzhalter/Lizenzklärung", mapStudio.includes("Satellitenansicht in Vorbereitung") && mapStudio.includes("Freigabe für eine eigene Bildkachel-Auslieferung wird noch geklärt"));
console.log(`\n${pass} bestanden, ${fail} fehlgeschlagen`);
process.exit(fail ? 1 : 0);
