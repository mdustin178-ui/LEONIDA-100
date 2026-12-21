"use client";

import { useMemo, useState } from "react";
import type { LocationEntry } from "../../data/locations";

type ExplorationCategory = {
  id: string;
  title: string;
  icon: string;
  description: string;
  sourceCategories: string[];
  tone: string;
};

const categories: ExplorationCategory[] = [
  { id: "autos", title: "Autos", icon: "🚘", description: "Besondere und fest auffindbare Fahrzeuge", sourceCategories: ["vehicles"], tone: "cars" },
  { id: "waffen", title: "Waffen", icon: "🔫", description: "Einzigartige Waffen und besondere Ausrüstung", sourceCategories: ["weapons"], tone: "weapons" },
  { id: "waink-scans", title: "WAiNK-Scans", icon: "📱", description: "Scanbare Objekte und Entdeckungen", sourceCategories: [], tone: "waink" },
  { id: "tiere", title: "Tiere", icon: "🦩", description: "Tierarten und besondere Wildtiere", sourceCategories: ["animals"], tone: "animals" },
  { id: "aktivitaeten", title: "Aktivitäten", icon: "🏁", description: "Freizeit, Herausforderungen und Aktivitäten", sourceCategories: ["activities"], tone: "activities" },
  { id: "easter-eggs", title: "Easter Eggs", icon: "👽", description: "Geheimnisse, Anspielungen und versteckte Details", sourceCategories: ["easter-eggs"], tone: "easter" },
  { id: "sammlung", title: "Sammlung", icon: "💎", description: "Sammelobjekte, Beute und besondere Gegenstände", sourceCategories: ["collectibles", "loot"], tone: "collection" },
  { id: "besondere-events", title: "Besondere Events", icon: "🎭", description: "Zufallsereignisse und einmalige Begegnungen", sourceCategories: ["random-events"], tone: "events" }
];

type Props = {
  locations: LocationEntry[];
  found: Record<string, boolean>;
  onToggle: (id: string) => void;
  onShowOnMap: (entry: LocationEntry) => void;
};

export default function Explorations({ locations, found, onToggle, onShowOnMap }: Props) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "open" | "done">("all");
  const [query, setQuery] = useState("");

  const selectedCategory = categories.find(category => category.id === selectedId) ?? null;
  const entries = useMemo(() => {
    if (!selectedCategory) return [];
    return locations.filter(entry => selectedCategory.sourceCategories.includes(entry.category));
  }, [locations, selectedCategory]);

  const visibleEntries = useMemo(() => {
    const term = query.trim().toLocaleLowerCase("de");
    return entries.filter(entry => {
      const matchesTerm = !term || [entry.title, entry.region, entry.locationDetail, entry.howToFind]
        .some(value => value.toLocaleLowerCase("de").includes(term));
      const matchesStatus = filter === "all" || (filter === "done" ? !!found[entry.id] : !found[entry.id]);
      return matchesTerm && matchesStatus;
    });
  }, [entries, query, filter, found]);

  function categoryCount(category: ExplorationCategory) {
    return locations.filter(entry => category.sourceCategories.includes(entry.category)).length;
  }

  function categoryFound(category: ExplorationCategory) {
    const items = locations.filter(entry => category.sourceCategories.includes(entry.category));
    return items.filter(entry => found[entry.id]).length;
  }

  return (
    <section className="explorationsPage">
      <div className="explorationsHeading">
        <div>
          <span className="sectionKicker">LEONIDA / ERKUNDUNGEN</span>
          <h2>{selectedCategory ? selectedCategory.title : "Erkundungen"}</h2>
          <p>{selectedCategory ? selectedCategory.description : "Entdecke Leonida Kategorie für Kategorie – wie im Ingame-Menü."}</p>
        </div>
        {selectedCategory && (
          <button className="explorationBackButton" onClick={() => { setSelectedId(null); setQuery(""); setFilter("all"); }}>
            ← Alle Kategorien
          </button>
        )}
      </div>

      {!selectedCategory ? (
        <div className="explorationCategoryGrid">
          {categories.map(category => {
            const count = categoryCount(category);
            const done = categoryFound(category);
            const percent = count ? Math.round(done / count * 100) : 0;
            return (
              <button
                type="button"
                className={`explorationCategoryCard explorationTone-${category.tone}`}
                key={category.id}
                onClick={() => setSelectedId(category.id)}
              >
                <div className="explorationCategoryArtwork">
                  <span className="explorationCategoryIcon">{category.icon}</span>
                  <span className="explorationArtworkWord">LEONIDA / 100%</span>
                  <span className="explorationArtworkGlow" />
                </div>
                <div className="explorationCategoryInfo">
                  <div className="explorationCategoryTitle"><b>{category.title}</b><span>↗</span></div>
                  <p>{category.description}</p>
                  <div className="explorationCategoryMeta">
                    <span>{count ? `${count} Einträge` : "Einträge werden ergänzt"}</span>
                    {count > 0 && <strong>{done}/{count} · {percent}%</strong>}
                  </div>
                  {count > 0 && <div className="explorationMiniTrack"><i style={{ width: percent + "%" }} /></div>}
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <>
          <div className="explorationListToolbar">
            <div className="explorationListCount">
              <b>{entries.length} Einträge</b>
              <span>{entries.filter(entry => found[entry.id]).length} davon gefunden</span>
            </div>
            <div className="explorationFilters">
              <input value={query} onChange={event => setQuery(event.target.value)} placeholder="Kategorie durchsuchen …" aria-label="Kategorie durchsuchen" />
              <div>
                <button className={filter === "all" ? "active" : ""} onClick={() => setFilter("all")}>Alle</button>
                <button className={filter === "open" ? "active" : ""} onClick={() => setFilter("open")}>Offen</button>
                <button className={filter === "done" ? "active" : ""} onClick={() => setFilter("done")}>Gefunden</button>
              </div>
            </div>
          </div>

          {entries.length === 0 ? (
            <div className="explorationEmpty">
              <span>{selectedCategory.icon}</span>
              <b>Diese Kategorie wird gerade aufgebaut.</b>
              <p>Sobald konkrete Einträge und verlässliche Funddaten vorliegen, erscheinen sie hier mit eigenem Bild und Kartenposition.</p>
            </div>
          ) : visibleEntries.length === 0 ? (
            <div className="explorationEmpty compact"><b>Keine passenden Einträge gefunden.</b><p>Ändere den Filter oder deine Suche.</p></div>
          ) : (
            <div className="explorationEntryList">
              {visibleEntries.map(entry => {
                const exactMapPoint = Number.isFinite(entry.mapX) && Number.isFinite(entry.mapY);
                const imagePath = (entry as LocationEntry & { imagePath?: string | null }).imagePath;
                const mapRadius = (entry as LocationEntry & { mapRadius?: number | null }).mapRadius;
                return (
                  <article className={found[entry.id] ? "explorationEntryCard isDone" : "explorationEntryCard"} key={entry.id}>
                    <div className="explorationItemVisual">
                      {imagePath ? <img src={imagePath} alt={entry.title} /> : (
                        <>
                          <span>{selectedCategory.icon}</span>
                          <b>{entry.title}</b>
                          <small>ABBILDUNG FOLGT</small>
                        </>
                      )}
                    </div>
                    <div className="explorationEntryDetails">
                      <div className="explorationEntryTopline">
                        <span className="explorationEntryType">{selectedCategory.title}</span>
                        <span className={found[entry.id] ? "explorationStatus done" : "explorationStatus"}>
                          {found[entry.id] ? "✓ Gefunden" : "Noch offen"}
                        </span>
                      </div>
                      <h3>{entry.title}</h3>
                      <p className="explorationLocation"><b>📍 {entry.region}</b><span>{entry.locationDetail}</span></p>
                      <details className="explorationHowTo">
                        <summary>Fundhinweis anzeigen</summary>
                        <p>{entry.howToFind}</p>
                        <small>{entry.verification} · Quelle: {entry.sourceName}</small>
                      </details>
                      {exactMapPoint ? (
                        <button className="explorationMapButton" onClick={() => onShowOnMap(entry)}>
                          ◎ Auf Karte anzeigen {mapRadius ? "· Fundgebiet" : "· Exakter Fundort"}
                        </button>
                      ) : (
                        <div className="explorationMapPending">Kartenposition noch nicht verlässlich hinterlegt – kein erfundener Marker.</div>
                      )}
                    </div>
                    <div className="explorationEntryAction">
                      <button className={found[entry.id] ? "explorationFoundButton active" : "explorationFoundButton"} onClick={() => onToggle(entry.id)}>
                        {found[entry.id] ? "✓ Erledigt" : "Als gefunden markieren"}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}
    </section>
  );
}
