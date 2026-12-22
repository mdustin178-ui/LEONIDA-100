"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import type { LocationEntry } from "../../data/locations";
import { supabase } from "../../lib/supabase";

type ExplorationCategory = {
  id: string;
  title: string;
  icon: string;
  description: string;
  sourceCategories: string[];
  tone: string;
  goal?: number;
  artwork?: string;
};

const categories: ExplorationCategory[] = [
  { id: "autos", title: "Autos", icon: "🚘", description: "Besondere und fest auffindbare Fahrzeuge", sourceCategories: ["vehicles"], tone: "cars", artwork: "/brand/autos-card.svg" },
  { id: "waffen", title: "Waffen", icon: "🔫", description: "Einzigartige Waffen und besondere Ausrüstung", sourceCategories: ["weapons"], tone: "weapons", artwork: "/brand/waffen-card.svg" },
  { id: "waink-scans", title: "Wainks", icon: "📱", description: "Scanbare Objekte und Entdeckungen", sourceCategories: ["waink-scans"], tone: "waink", goal: 100, artwork: "/brand/wainks-card.svg" },
  { id: "tiere", title: "Tiere", icon: "🦩", description: "Tierarten und besondere Wildtiere", sourceCategories: ["animals"], tone: "animals", artwork: "/brand/tiere-card.svg" },
  { id: "aktivitaeten", title: "Aktivitäten", icon: "🏁", description: "Freizeit, Herausforderungen und Aktivitäten", sourceCategories: ["activities"], tone: "activities", artwork: "/brand/aktivitaeten-card.svg" },
  { id: "easter-eggs", title: "Easter Eggs", icon: "👽", description: "Geheimnisse, Anspielungen und versteckte Details", sourceCategories: ["easter-eggs"], tone: "easter", artwork: "/brand/easter-card.svg" },
  { id: "sammlung", title: "Sammlung", icon: "💎", description: "Sammelobjekte, Beute und besondere Gegenstände", sourceCategories: ["collectibles", "loot", "cocaine-flamingos"], tone: "collection", artwork: "/brand/sammlung-card.svg" },
  { id: "besondere-events", title: "Besondere Events", icon: "🎭", description: "Zufallsereignisse und einmalige Begegnungen", sourceCategories: ["random-events"], tone: "events", artwork: "/brand/events-card.svg" }
];

type CommunitySubmission = {
  id: string;
  created_at: string;
  title: string;
  category: string;
  region: string;
  location_detail: string;
  location_type: "exact" | "area" | "unknown";
  map_x: number | null;
  map_y: number | null;
  map_radius: number | null;
  how_to_find: string | null;
  evidence_url: string | null;
  evidence_note: string | null;
  display_name: string | null;
  status: "pending" | "verified" | "rejected";
};

type MapEntry = {
  id: string;
  title: string;
  mapX: number | null;
  mapY: number | null;
  mapRadius?: number | null;
  mapPrecision?: "exact" | "area";
};

type Props = {
  locations: LocationEntry[];
  found: Record<string, boolean>;
  onToggle: (id: string) => void;
  onShowOnMap: (entry: MapEntry) => void;
  onRequestAuth: () => void;
};

export default function Explorations({ locations, found, onToggle, onShowOnMap, onRequestAuth }: Props) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "open" | "done">("all");
  const [query, setQuery] = useState("");
  const [communityEntries, setCommunityEntries] = useState<CommunitySubmission[]>([]);
  const [showSuggestionForm, setShowSuggestionForm] = useState(false);
  const [suggestionTitle, setSuggestionTitle] = useState("");
  const [suggestionRegion, setSuggestionRegion] = useState("");
  const [suggestionDetail, setSuggestionDetail] = useState("");
  const [suggestionHowTo, setSuggestionHowTo] = useState("");
  const [suggestionEvidence, setSuggestionEvidence] = useState("");
  const [suggestionDisplayName, setSuggestionDisplayName] = useState("");
  const [suggestionCategory, setSuggestionCategory] = useState("autos");
  const [submitting, setSubmitting] = useState(false);
  const [submitMessage, setSubmitMessage] = useState("");

  const selectedCategory = categories.find(category => category.id === selectedId) ?? null;
  useEffect(() => {
    if (!supabase) return;
    let active = true;
    void supabase
      .from("community_location_submissions")
      .select("*")
      .neq("status", "rejected")
      .order("created_at", { ascending: false })
      .limit(200)
      .then(({ data, error }) => {
        if (!active || error || !data) return;
        setCommunityEntries(data as CommunitySubmission[]);
      });

    const channel = supabase
      .channel("leonida-community-location-submissions")
      .on("postgres_changes", {
        event: "*",
        schema: "public",
        table: "community_location_submissions"
      }, (payload) => {
        const incoming = (payload.new ?? payload.old) as CommunitySubmission;
        if (!incoming?.id) return;
        setCommunityEntries(current => {
          if (payload.eventType === "DELETE" || incoming.status === "rejected") {
            return current.filter(item => item.id !== incoming.id);
          }
          return [incoming, ...current.filter(item => item.id !== incoming.id)]
            .sort((a,b) => b.created_at.localeCompare(a.created_at));
        });
      })
      .subscribe();

    return () => {
      active = false;
      void supabase?.removeChannel(channel);
    };
  }, []);

  const entries = useMemo(() => {
    if (!selectedCategory) return [];
    const curated = locations.filter(entry => selectedCategory.sourceCategories.includes(entry.category));
    const community = communityEntries
      .filter(entry => entry.category === selectedCategory.id && entry.status !== "rejected")
      .map(entry => ({
        id: entry.id,
        title: entry.title,
        category: selectedCategory.id,
        region: entry.region,
        locationDetail: entry.location_detail,
        howToFind: entry.how_to_find ?? "",
        sourceName: "LEONIDA-Community",
        sourceStatus: entry.status === "verified" ? "Community · geprüft" : "Community · neu eingereicht",
        verification: entry.evidence_note ?? "Von einem Community-Mitglied eingereicht.",
        sourceUrl: entry.evidence_url ?? "",
        mapUrl: "",
        firstSeenDate: null,
        imagePath: null,
        mapX: entry.map_x,
        mapY: entry.map_y,
        mapRadius: entry.map_radius,
        mapPrecision: entry.location_type === "area" ? "area" as const : entry.location_type === "exact" ? "exact" as const : undefined,
        checkedAt: entry.created_at.slice(0,10),
        status: "confirmed" as const,
        communityStatus: entry.status,
        displayName: entry.display_name
      }));
    return [...curated, ...community];
  }, [locations, selectedCategory, communityEntries]);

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
    if (category.goal) return category.goal;
    if (category.id === "sammlung") {
      const regularItems = locations.filter(entry => category.sourceCategories.includes(entry.category) && entry.category !== "cocaine-flamingos").length;
      const communityCount = communityEntries.filter(entry => entry.category === category.id && entry.status === "verified").length;
      return regularItems + 100 + communityCount;
    }
    const curatedCount = locations.filter(entry => category.sourceCategories.includes(entry.category)).length;
    const communityCount = communityEntries.filter(entry => entry.category === category.id && entry.status === "verified").length;
    return curatedCount + communityCount;
  }

  function categoryFound(category: ExplorationCategory) {
    const curated = locations.filter(entry => category.sourceCategories.includes(entry.category));
    const verifiedCommunity = communityEntries
      .filter(entry => entry.category === category.id && entry.status === "verified")
      .map(entry => ({ id: entry.id }));
    if (category.id === "sammlung") {
      const regular = curated.filter(entry => entry.category !== "cocaine-flamingos");
      const flamingos = curated.filter(entry => entry.category === "cocaine-flamingos");
      const regularFound = regular.filter(entry => found[entry.id]).length;
      const flamingoFound = Math.min(flamingos.filter(entry => found[entry.id]).length, 100);
      return regularFound + flamingoFound + verifiedCommunity.filter(entry => found[entry.id]).length;
    }
    const foundCount = [...curated, ...verifiedCommunity].filter(entry => found[entry.id]).length;
    return category.goal ? Math.min(foundCount, category.goal) : foundCount;
  }

  async function submitSuggestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) {
      setSubmitMessage("Die Community-Funktion ist für dieses Deployment noch nicht eingerichtet.");
      return;
    }
    setSubmitting(true);
    setSubmitMessage("");
    try {
      const { data: authData } = await supabase.auth.getUser();
      if (!authData.user) {
        setSubmitMessage("Zum Einreichen brauchst du ein LEONIDA-Konto. Deine Angaben bleiben hier erhalten – melde dich kurz an und sende sie danach ab.");
        onRequestAuth();
        return;
      }
      const { data, error } = await supabase
        .from("community_location_submissions")
        .insert({
          title: suggestionTitle.trim(),
          category: selectedCategory?.id ?? suggestionCategory,
          region: suggestionRegion.trim(),
          location_detail: suggestionDetail.trim(),
          location_type: "unknown",
          how_to_find: suggestionHowTo.trim() || null,
          evidence_url: suggestionEvidence.trim() || null,
          display_name: suggestionDisplayName.trim() || null,
          submitted_by: authData.user.id,
          status: "pending"
        })
        .select("*")
        .single();
      if (error) throw error;
      const created = data as CommunitySubmission;
      setCommunityEntries(current => [created, ...current.filter(item => item.id !== created.id)]);
      setSuggestionTitle("");
      setSuggestionRegion("");
      setSuggestionDetail("");
      setSuggestionHowTo("");
      setSuggestionEvidence("");
      setSuggestionDisplayName("");
      setShowSuggestionForm(false);
      setSubmitMessage("Danke! Dein Fundort wurde gespeichert und ist sofort als Community-Hinweis sichtbar. Die Kartenposition wird ergänzt, sobald sie geprüft ist.");
    } catch (error) {
      setSubmitMessage(error instanceof Error ? error.message : "Der Fundort konnte nicht gespeichert werden.");
    } finally {
      setSubmitting(false);
    }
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
            const listedCount = locations.filter(entry => category.sourceCategories.includes(entry.category)).length + communityEntries.filter(entry => entry.category === category.id && entry.status !== "rejected").length;
            const percent = count ? Math.round(done / count * 100) : 0;
            return (
              <button
                type="button"
                className={`explorationCategoryCard explorationTone-${category.tone}`}
                key={category.id}
                onClick={() => setSelectedId(category.id)}
              >
                <div className="explorationCategoryArtwork">
                  {category.artwork ? <img className="explorationCategoryImage" src={category.artwork} alt="" /> : <span className="explorationCategoryIcon">{category.icon}</span>}
                  <span className="explorationArtworkWord">LEONIDA / 100%</span>
                  <span className="explorationArtworkGlow" />
                </div>
                <div className="explorationCategoryInfo">
                  <div className="explorationCategoryTitle"><b>{category.title}</b><span>↗</span></div>
                  <p>{category.description}</p>
                  <div className="explorationCategoryMeta">
                    <span>{category.goal ? `${listedCount} Scans gelistet · ${count} für 100%` : category.id === "sammlung" ? `${listedCount} Einträge · 100 Flamingos für 100%` : count ? `${count} Einträge` : "Einträge werden ergänzt"}</span>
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
              <b>{entries.length} {selectedCategory.goal ? "Scans gelistet" : "Einträge"}</b>
              <span>{selectedCategory.goal
                ? `${Math.min(entries.filter(entry => found[entry.id]).length, selectedCategory.goal)} / ${selectedCategory.goal} für 100% · ${entries.filter(entry => found[entry.id]).length} insgesamt gefunden`
                : selectedCategory.id === "sammlung"
                  ? `${entries.filter(entry => entry.category !== "cocaine-flamingos" && found[entry.id]).length} normale Sammlungsfunde + ${Math.min(entries.filter(entry => entry.category === "cocaine-flamingos" && found[entry.id]).length, 100)} / 100 Flamingos für 100%`
                  : `${entries.filter(entry => found[entry.id]).length} davon gefunden · inklusive Community-Hinweisen`}</span>
            </div>
            <div className="explorationFilters">
              <input value={query} onChange={event => setQuery(event.target.value)} placeholder="Kategorie durchsuchen …" aria-label="Kategorie durchsuchen" />
              <div>
                <button className={filter === "all" ? "active" : ""} onClick={() => setFilter("all")}>Alle</button>
                <button className={filter === "open" ? "active" : ""} onClick={() => setFilter("open")}>Offen</button>
                <button className={filter === "done" ? "active" : ""} onClick={() => setFilter("done")}>Gefunden</button>
              </div>
              <button className="explorationAddButton" onClick={() => { setSuggestionCategory(selectedCategory.id); setShowSuggestionForm(value => !value); setSubmitMessage(""); }}>
                ＋ Fundort hinzufügen
              </button>
            </div>
          </div>
          {showSuggestionForm && (
            <form className="explorationSuggestionForm" onSubmit={submitSuggestion}>
              <div className="suggestionFormHeading">
                <b>Neuen Fundort beitragen</b>
                <span>Dein Hinweis wird sofort gespeichert und live angezeigt – zunächst als ungeprüfter Community-Eintrag.</span>
              </div>
              <div className="suggestionFormGrid">
                <label>Name des Fundorts<input required minLength={3} maxLength={120} value={suggestionTitle} onChange={event => setSuggestionTitle(event.target.value)} placeholder="z. B. Verstecktes Fahrzeug" /></label>
                <label>Gebiet / Stadtteil<input required minLength={2} maxLength={120} value={suggestionRegion} onChange={event => setSuggestionRegion(event.target.value)} placeholder="z. B. Vice City · Ocean Beach" /></label>
                <label className="suggestionWide">Genaue Beschreibung<input required minLength={5} maxLength={1200} value={suggestionDetail} onChange={event => setSuggestionDetail(event.target.value)} placeholder="Straße, Gebäude, Landmarke oder Suchgebiet" /></label>
                <label className="suggestionWide">Wie findet man es? <span className="suggestionOptional">optional</span><textarea maxLength={2000} value={suggestionHowTo} onChange={event => setSuggestionHowTo(event.target.value)} placeholder="Wegbeschreibung, Bedingungen, Uhrzeit oder Missionsfortschritt …" /></label>
                <label>Quelle / Video / Beleg <span className="suggestionOptional">optional</span><input type="url" maxLength={500} value={suggestionEvidence} onChange={event => setSuggestionEvidence(event.target.value)} placeholder="https://…" /></label>
                <label>Dein Anzeigename <span className="suggestionOptional">optional</span><input maxLength={40} value={suggestionDisplayName} onChange={event => setSuggestionDisplayName(event.target.value)} placeholder="z. B. LeonidaHunter" /></label>
              </div>
              <p className="suggestionFormNote">Noch kein Karten-Pin? Kein Problem: Wir speichern zuerst den beschriebenen Ort. Ein Marker wird erst gesetzt, wenn die Position auf unserer internen Karte sauber bestimmt ist.</p>
              <div className="suggestionFormActions">
                <button type="button" className="explorationCancelButton" onClick={() => setShowSuggestionForm(false)}>Abbrechen</button>
                <button type="submit" disabled={submitting}>{submitting ? "Wird gespeichert …" : "Fundort einreichen"}</button>
              </div>
            </form>
          )}
          {submitMessage && <p className="explorationSubmitMessage" role="status">{submitMessage}</p>}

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
                const imagePath = entry.imagePath;
                const mapRadius = entry.mapRadius;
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
                      {entry.status === "community" && (entry as LocationEntry & { communityStatus?: string }).communityStatus !== "pending" && (
                        <span className="communityPendingTag">COMMUNITY-GUIDE · NOCH NICHT INGAME GEPRÜFT</span>
                      )}
                      <h3>{entry.title}</h3>
                      <p className="explorationLocation"><b>📍 {entry.region}</b><span>{entry.locationDetail}</span></p>
                      <details className="explorationHowTo">
                        <summary>Fundhinweis anzeigen</summary>
                        <p>{entry.howToFind}</p>
                        <small>{entry.verification} · Quelle: {entry.sourceName}</small>
                      </details>
                      {(entry as LocationEntry & { communityStatus?: "pending" | "verified" }).communityStatus === "pending" && (
                        <div className="communityPendingTag">COMMUNITY-HINWEIS · IN PRÜFUNG</div>
                      )}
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
