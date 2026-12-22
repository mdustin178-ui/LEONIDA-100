"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { supabase } from "../lib/supabase";
import { locations as legacyLocations } from "../data/locations";
import { enrichLocations, completionStats, warningLabel, coordinateLabel, mergeFoundProgress, FLAMINGO_CONFLICT_IDS, FLAMINGO_CONFLICT_NOTE } from "../lib/location-adapter";
const locations = enrichLocations(legacyLocations);
import { unverifiedLeads } from "../data/unverified-leads";
import LeonidaMapStudio from "./components/LeonidaMapStudio";
import Explorations from "./components/Explorations";

const categories = [
  ["collectibles", "Sammelobjekte", "🏆"],
  ["easter-eggs", "Easter Eggs & Geheimnisse", "👽"],
  ["vehicles", "Fahrzeuge", "🚗"],
  ["weapons", "Waffen", "🔫"],
  ["loot", "Loot & Safes", "💰"],
  ["random-events", "Zufallsereignisse", "🎭"],
  ["properties", "Immobilien", "🏠"],
  ["activities", "Aktivitäten & Herausforderungen", "🎯"],
  ["animals", "Tiere & Natur", "🦩"],
  ["missions", "Missionen", "🎬"],
  ["money", "Geld & Überfälle", "💵"],
  ["shops", "Geschäfte & Orte", "🏪"],
  ["corrections", "Kartenkorrekturen", "🧭"],
  ["custom", "Eigene Markierungen", "📍"]
] as const;

const categoryNames: Record<string, string> = Object.fromEntries(
  categories.map(([id, label]) => [id, label])
);

const aliasCategories: Record<string, string[]> = Object.fromEntries(
  categories.map(([id]) => [id, [id]])
);

type ProgressFilter = "all" | "open" | "done";
type Tab = "karte" | "fundorte" | "erkundungen" | "fortschritt" | "erfolge" | "konto" | "infos";
type AuthMode = "login" | "signup";

export default function Home() {
  const [tab, setTab] = useState<Tab>("karte");
  const [mapFocus, setMapFocus] = useState<{ id: string; name: string; x: number; y: number; radius?: number | null; precision?: "exact" | "area" } | null>(null);
  const [approvedCommunity, setApprovedCommunity] = useState<{ id: string; category: string }[]>([]);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [user, setUser] = useState<string | null>(null);
  const [message, setMessage] = useState("Du nutzt LEONIDA aktuell im Gastmodus.");
  const [selected, setSelected] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [progressFilter, setProgressFilter] = useState<ProgressFilter>("all");
  const [found, setFound] = useState<Record<string, boolean>>({});
  const [showAuth, setShowAuth] = useState(false);
  const [authMode, setAuthMode] = useState<AuthMode>("login");
  const [authLoading, setAuthLoading] = useState(false);
  const [introVisible, setIntroVisible] = useState(true);

  useEffect(() => {
    // Lade-Splash nur einmal pro Sitzung, nicht bei jeder Rückkehr
    // (z. B. aus Atlas/3D zurück zur Hauptseite).
    if (window.sessionStorage.getItem("leonida-intro-seen")) {
      setIntroVisible(false);
      return;
    }
    window.sessionStorage.setItem("leonida-intro-seen", "1");
    const timer = window.setTimeout(() => setIntroVisible(false), 3500);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const client = supabase;
    if (!client) return;
    let active = true;
    void client
      .from("community_location_submissions")
      .select("id,category")
      .eq("status", "verified")
      .then(({ data, error }) => {
        if (!active || error || !data) return;
        setApprovedCommunity(data.map(row => ({ id: row.id, category: row.category })));
      });
    const channel = client
      .channel("leonida-approved-community-progress")
      .on("postgres_changes", {
        event: "*",
        schema: "public",
        table: "community_location_submissions"
      }, (payload) => {
        const row = (payload.new ?? payload.old) as { id?: string; category?: string; status?: string };
        if (!row.id) return;
        setApprovedCommunity(current => {
          const rowId = row.id;
          if (!rowId) return current;
          if (payload.eventType === "DELETE" || row.status !== "verified") {
            return current.filter(item => item.id !== rowId);
          }
          return current.some(item => item.id === rowId) ? current : [...current, { id: rowId, category: row.category ?? "" }];
        });
      })
      .subscribe();
    return () => {
      active = false;
      void client.removeChannel(channel);
    };
  }, []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("leonida-progress");
      if (saved) setFound(JSON.parse(saved));
    } catch {
      setMessage("Der lokal gespeicherte Fortschritt konnte nicht gelesen werden.");
    }

    if (!supabase) return;
    void supabase.auth.getSession().then(({ data }) => {
      const sessionUser = data.session?.user;
      setUser(sessionUser?.email ?? null);
      if (sessionUser) void loadProgress(sessionUser.id);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user.email ?? null);
      if (session?.user) {
        void loadProgress(session.user.id);
        setShowAuth(false);
      }
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const client = supabase;
    if (!client || !user) return;
    let channel: ReturnType<typeof client.channel> | null = null;
    void client.auth.getUser().then(({ data }) => {
      if (!data.user) return;
      channel = client
        .channel("progress-" + data.user.id)
        .on("postgres_changes", {
          event: "*",
          schema: "public",
          table: "user_progress",
          filter: "user_id=eq." + data.user.id
        }, (payload) => {
          const row = (payload.new ?? payload.old) as { location_id?: string; found?: boolean };
          if (!row.location_id) return;
          setFound(current => {
            const next = { ...current, [row.location_id!]: row.found ?? false };
            localStorage.setItem("leonida-progress", JSON.stringify(next));
            return next;
          });
        })
        .subscribe();
    });
    return () => {
      if (channel) void client.removeChannel(channel);
    };
  }, [user]);

  async function loadProgress(uid?: string) {
    if (!supabase) return;
    const id = uid ?? (await supabase.auth.getUser()).data.user?.id;
    if (!id) return;
    const { data, error } = await supabase
      .from("user_progress")
      .select("location_id,found")
      .eq("user_id", id);
    if (error) {
      setMessage("Synchronisierung konnte nicht geladen werden: " + error.message);
      return;
    }
    let localProgress: Record<string, boolean> = {};
    try {
      const localValue = localStorage.getItem("leonida-progress");
      const parsed = localValue ? JSON.parse(localValue) : {};
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        localProgress = Object.fromEntries(
          Object.entries(parsed).filter((entry): entry is [string, boolean] => typeof entry[1] === "boolean")
        );
      }
    } catch {
      localProgress = {};
    }
    const serverRows = data ?? [];
    const serverProgress: Record<string, boolean> = {};
    serverRows.forEach(row => { serverProgress[row.location_id] = row.found; });
    const next = mergeFoundProgress(localProgress, serverProgress);
    setFound(next);
    localStorage.setItem("leonida-progress", JSON.stringify(next));

    const serverIds = new Set(serverRows.map(row => row.location_id));
    const guestProgress = Object.entries(localProgress)
      .filter(([locationId]) => !serverIds.has(locationId))
      .map(([location_id, found]) => ({ user_id: id, location_id, found, updated_at: new Date().toISOString() }));
    if (guestProgress.length) {
      const { error: importError } = await supabase
        .from("user_progress")
        .upsert(guestProgress, { onConflict: "user_id,location_id" });
      if (importError) {
        setMessage("Konto verbunden. Lokaler Fortschritt konnte nicht vollständig synchronisiert werden: " + importError.message);
        return;
      }
    }
    setMessage("Dein Fortschritt ist mit deinem Konto synchronisiert.");
  }

  async function handleAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) {
      setMessage("Die Konto-Funktion ist für dieses Deployment nicht eingerichtet.");
      return;
    }
    setAuthLoading(true);
    setMessage("");
    try {
      const result = authMode === "signup"
        ? await supabase.auth.signUp({ email: email.trim(), password })
        : await supabase.auth.signInWithPassword({ email: email.trim(), password });

      if (result.error) {
        setMessage(result.error.message);
        return;
      }

      if (result.data.session && result.data.user) {
        setUser(result.data.user.email ?? email.trim());
        await loadProgress(result.data.user.id);
        setShowAuth(false);
        setMessage("Du bist angemeldet.");
      } else if (authMode === "signup") {
        setMessage("Dein Konto wurde vorbereitet. Bitte bestätige deine E-Mail-Adresse, bevor du dich anmeldest.");
      } else {
        setMessage("Anmeldung konnte nicht abgeschlossen werden. Prüfe deine Zugangsdaten.");
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Es ist ein unbekannter Fehler aufgetreten.");
    } finally {
      setAuthLoading(false);
    }
  }

  async function toggle(id: string) {
    const next = { ...found, [id]: !found[id] };
    setFound(next);
    localStorage.setItem("leonida-progress", JSON.stringify(next));
    if (!supabase) return;
    const { data } = await supabase.auth.getUser();
    if (!data.user) return;
    const { error } = await supabase.from("user_progress").upsert({
      user_id: data.user.id,
      location_id: id,
      found: next[id],
      updated_at: new Date().toISOString()
    }, { onConflict: "user_id,location_id" });
    if (error) setMessage("Lokal gespeichert; Cloud-Sync fehlgeschlagen: " + error.message);
  }

  function openAuth(mode: AuthMode = "login") {
    setAuthMode(mode);
    setShowAuth(true);
    setMessage("");
  }

  function showOnMap(entry: { id: string; title: string; mapX: number | null; mapY: number | null; mapRadius?: number | null; mapPrecision?: "exact" | "area" }) {
    if (entry.mapX === null || entry.mapY === null) return;
    const mapRadius = entry.mapRadius;
    const mapPrecision = entry.mapPrecision;
    setMapFocus({
      id: entry.id,
      name: entry.title,
      x: entry.mapX,
      y: entry.mapY,
      radius: mapRadius ?? null,
      precision: mapPrecision ?? (mapRadius ? "area" : "exact")
    });
    setTab("karte");
  }

  async function accountAction() {
    if (!supabase || !user) {
      openAuth("login");
      return;
    }
    await supabase.auth.signOut();
    setUser(null);
    setMessage("Du wurdest abgemeldet. Dein Gerät bleibt im Gastmodus.");
  }

  const visible = useMemo(() => locations.filter(item => {
    const matchesCategory = selected === "all" ||
      (aliasCategories[selected] ?? [selected]).includes(item.category);
    const q = search.trim().toLowerCase();
    const matchesSearch = !q || [
      item.title, item.region, item.locationDetail, item.howToFind, item.category
    ].some(value => value.toLowerCase().includes(q));
    const matchesProgress = progressFilter === "all" ||
      (progressFilter === "done" ? !!found[item.id] : !found[item.id]);
    return matchesCategory && matchesSearch && matchesProgress;
  }), [selected, search, progressFilter, found]);

  // Phase 5: Completion-Nenner 367 über Any-100-Deckel (WAiNK/Flamingos je
  // min(gefunden, 100) + 167 übrige), 399 eligible, Katalog 403, Koordinaten
  // 374/29. Verifizierte Community-Einträge werden getrennt ausgewiesen und
  // ändern den 367er Nenner nicht (Regel in lib/location-adapter.ts).
  const stats = completionStats(locations, found, approvedCommunity);
  const totalEntryCount = stats.goalCount;
  const catalogCount = stats.catalogCount;
  const foundCount = stats.foundCount;
  const completion = stats.completion;

  return (
    <>
      {introVisible && (
        <div className="leonidaIntro" role="status" aria-label="LEONIDA 100 Prozent wird geladen">
          <img src="/brand/leonida-intro.webp" alt="LEONIDA 100% – Dein GTA 6 Completion Tracker" className="introFullImage" />
          <div className="mobileIntroArtwork" aria-hidden="true">
            <img src="/brand/leonida-logo.svg" alt="" className="mobileIntroLogo" />
            <p className="mobileIntroSubtitle">DEIN GTA 6 COMPLETION TRACKER</p>
            <div className="introProgressTrack mobileIntroProgress"><span /></div>
          </div>
          <div className="introProgressTrack desktopIntroProgress" aria-hidden="true"><span /></div>
        </div>
      )}

      <main className="shell">
        <header className="top topRefined mainHeader">
          <div className="brandLockup">
            <img src="/brand/leonida-logo.svg" alt="LEONIDA 100%" className="brandLogo" />
          </div>
          <nav className="tabs tabsRefined mainNav" aria-label="Hauptnavigation">
            {([
              ["karte", "Karte", <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15" /></svg>],
              ["fundorte", "Fundorte", <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></svg>],
              ["erkundungen", "Erkundungen", <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="m15.8 8.2-2.5 5.1-5.1 2.5 2.5-5.1z" /></svg>],
              ["fortschritt", "100% Fortschritt", <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V10m5 10V4m5 16v-7m5 7V7" /></svg>],
              ["erfolge", "Erfolge", <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 21h8m-4-4v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v2a4 4 0 0 0 4 4m9-6h3v2a4 4 0 0 1-4 4" /></svg>],
              ["konto", "Konto", <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg>],
              ["infos", "Infos", <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 11v5m0-8h.01" /></svg>]
            ] as [Tab, string, React.ReactNode][]).map(([id, label, icon]) => (
              <button className={tab === id ? "selected" : ""} onClick={() => setTab(id)} key={id}>
                {icon}<span>{label}</span>
              </button>
            ))}
          </nav>
          <div className="account accountRefined">
            <span className="liveDot" />
            <span>{user ?? "Gastmodus"}</span>
            <button className="accountButton" onClick={() => void accountAction()}>
              {user ? "Abmelden" : "Anmelden"}
            </button>
          </div>
        </header>

        <section className="heroStats heroStatsRefined" aria-label="Dein Überblick">
          <div>
            <small>Gefundene Orte</small>
            <strong>{foundCount} / {totalEntryCount}</strong>
            <span>{totalEntryCount} Completion-Ziele (Any-100-Deckel) · {catalogCount} Fundorte · {stats.mappedCount} mit Koordinate, {stats.unmappedCount} Position offen{stats.communityCount > 0 ? ` · +${stats.communityCount} Community-Funde (${stats.communityFoundCount} gefunden)` : ""}</span>
          </div>
          <div>
            <small>Konto & Synchronisierung</small>
            <strong>{user ? "LIVE" : "GAST"}</strong>
            <span>{user ? "Konto verbunden" : "Anmeldung für Geräte-Sync"}</span>
          </div>
          <div className="completionStat">
            <small>100% Fortschritt</small>
            <strong>{completion}%</strong>
            <span>Completion-Ziele, Katalog {catalogCount} Fundorte</span>
          </div>
        </section>

        {tab === "karte" && (
          <section className="pageSection">
            <div className="sectionHeading">
              <div><span className="sectionKicker">01 / DIE WELT</span><h2>Kartenansicht</h2></div>
              <p>Alle Kartenansichten bleiben innerhalb von LEONIDA und deiner Website-Adresse.</p>
            </div>
            <LeonidaMapStudio locations={locations} found={found} onToggleFound={id => void toggle(id)} focusTarget={mapFocus} onClearFocus={() => setMapFocus(null)} />
          </section>
        )}

        {tab === "fundorte" && (
          <section className="catalog catalogRefined">
            <div className="catalogHeading">
              <div>
                <span className="sectionKicker">02 / DEINE SAMMLUNG</span>
                <h2>Fundorte & Entdeckungen</h2>
                <p className="hint">{visible.length} von {locations.length} Fundorten · {totalEntryCount} Completion-Ziele</p>
              </div>
              <div className="progressPills">
                <button className={progressFilter === "all" ? "selected" : ""} onClick={() => setProgressFilter("all")}>Alle</button>
                <button className={progressFilter === "open" ? "selected" : ""} onClick={() => setProgressFilter("open")}>Offen</button>
                <button className={progressFilter === "done" ? "selected" : ""} onClick={() => setProgressFilter("done")}>Erledigt</button>
              </div>
            </div>

            <div className="catalogControls">
              <input value={search} onChange={event => setSearch(event.target.value)} placeholder="Fundorte durchsuchen …" aria-label="Fundorte durchsuchen" />
              <select value={selected} onChange={event => setSelected(event.target.value)} aria-label="Kategorie auswählen">
                <option value="all">Alle Kategorien</option>
                {categories.map(([id, label]) => <option value={id} key={id}>{label}</option>)}
              </select>
            </div>

            {visible.length === 0 ? (
              <p className="emptyState">Keine passenden Fundorte gefunden. Passe deine Suche oder Kategorie an.</p>
            ) : (
              <div className="locationGrid">
                {visible.map(item => (
                  <article className={found[item.id] ? "locationCard done" : "locationCard"} key={item.id}>
                    <div className="locationTop">
                      <span className="categoryTag">{categoryNames[item.category] ?? item.category}</span>
                      <span className={item.status === "community" ? "verifiedTag communitySourceTag" : "verifiedTag"}>{warningLabel(item.meta) ?? (item.status === "community" ? "Community-Guide · noch nicht ingame geprüft" : "✓ Bestätigt")}</span>
                    </div>
                    <h3>{item.title}</h3>
                    <p className="region">📍 {item.region}{item.meta ? ` · ${item.meta.subcategoryDe}` : ""}{item.meta && !item.meta.countsTowardGoal ? " · zählt nicht zum Completion-Ziel" : ""}</p>
                    {coordinateLabel(item.meta) && <p className="sourceMeta"><b>Koordinate:</b> {coordinateLabel(item.meta)}</p>}
                    {(FLAMINGO_CONFLICT_IDS as readonly string[]).includes(item.id) && <p className="sourceMeta">{FLAMINGO_CONFLICT_NOTE}</p>}
                    <p>{item.locationDetail}</p>
                    <details>
                      <summary>Fundanleitung & Prüfdetails</summary>
                      <p>{item.howToFind}</p>
                      <p className="sourceMeta"><b>Quellenprüfung:</b> {item.verification}</p>
                      <p className="sourceMeta"><b>Quelle:</b> {item.sourceName} · {item.sourceStatus}</p>
                      {item.firstSeenDate && <p className="sourceMeta"><b>Erstveröffentlicht / aktualisiert:</b> {item.firstSeenDate}</p>}
                      <p className="sourceMeta"><b>Zuletzt geprüft:</b> {item.checkedAt}</p>
                      {item.mapX !== null && item.mapY !== null && <p className="sourceMeta"><b>Kartenkoordinaten:</b> X {item.mapX}, Y {item.mapY}</p>}
                      {item.meta && <p className="sourceMeta"><b>Koordinatenquelle:</b> {item.meta.coordinateSourceName ?? item.meta.coordinateSource} · <b>Präzision:</b> {item.meta.coordinatePrecision} · <b>Sicherheit:</b> {item.meta.coordinateConfidence}</p>}
                      {item.meta?.coordinateMatchMethod && <p className="sourceMeta"><b>Zuordnung:</b> {item.meta.coordinateMatchMethod}</p>}
                      {item.meta?.coordinateOpenReason && <p className="sourceMeta"><b>Position offen:</b> {item.meta.coordinateOpenReason}</p>}
                      {item.meta?.duplicateNote && <p className="sourceMeta"><b>Duplikat-/Merge-Vorschlag (nicht ausgeführt):</b> {item.meta.duplicateNote}</p>}
                      {item.meta?.titleChanged && <p className="sourceMeta"><b>Alter Titel:</b> {item.meta.aliases.join(", ")}</p>}
                    </details>
                    <div className="cardActions">
                      <span>{found[item.id] ? "Als gefunden markiert" : "Noch offen"}</span>
                      <button className={found[item.id] ? "markButton marked" : "markButton"} onClick={() => void toggle(item.id)}>
                        {found[item.id] ? "✓ Gefunden" : "Als gefunden markieren"}
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
            <p className="catalogFootnote">„Bestätigt“ bezeichnet Community-Nachweise und ist keine offizielle Rockstar-Bestätigung. Nicht verifizierte Hinweise werden getrennt geführt.</p>
          </section>
        )}

        {tab === "erkundungen" && (
          <Explorations
            locations={locations}
            found={found}
            onToggle={(id) => void toggle(id)}
            onShowOnMap={showOnMap}
            onRequestAuth={() => openAuth("login")}
          />
        )}

        {tab === "fortschritt" && (
          <section className="content progressPage">
            <div className="sectionHeading">
              <div><span className="sectionKicker">03 / DEIN ABENTEUER</span><h2>100% Fortschritt</h2></div>
              <p>Deine persönliche Übersicht über alle abgehakten LEONIDA-Fundorte.</p>
            </div>
            <div className="progressHero">
              <div className="progressHeroNumber">{completion}<span>%</span></div>
              <div className="progressHeroCopy">
                <b>{foundCount} von {totalEntryCount} Completion-Zielen erledigt · {catalogCount} Fundorte im Katalog{stats.communityCount > 0 ? ` · ${stats.communityFoundCount} von ${stats.communityCount} Community-Funden erledigt (zählen erst nach kuratierter Aufnahme zum Completion-Ziel)` : ""}</b>
                <span>Der Fortschritt bezieht sich auf den LEONIDA-Katalog, nicht auf den internen GTA-VI-Spielstand.</span>
              </div>
              <div className="progressTrack"><i style={{ width: completion + "%" }} /></div>
            </div>
            <div className="progressSummaryGrid">
              <div><small>Erledigt</small><strong>{foundCount}</strong></div>
              <div><small>Noch offen</small><strong>{Math.max(0, totalEntryCount - foundCount)}</strong></div>
              <div><small>Completion-Ziele / Fundorte</small><strong>{totalEntryCount} / {catalogCount}</strong></div>
            </div>
            <button onClick={() => setTab("fundorte")}>Fundorte anzeigen</button>
          </section>
        )}

        {tab === "erfolge" && (
          <section className="content achievementsPage">
            <div className="sectionHeading">
              <div><span className="sectionKicker">05 / DEINE MEILENSTEINE</span><h2>Erfolge</h2></div>
              <p>Eigene LEONIDA-Erfolge – keine offiziellen PlayStation- oder GTA-Trophäen.</p>
            </div>
            <div className="achievementGrid">
              {[
                { id: "first-25", icon: "🏁", title: "25 Entdeckungen", description: "Markiere 25 Einträge als gefunden.", done: foundCount >= 25, value: Math.min(foundCount, 25), target: 25 },
                { id: "category-complete", icon: "🏆", title: "Kategorie abgeschlossen", description: "Schließe eine Kategorie vollständig ab.", done: categories.some(([categoryId]) => { const items = locations.filter(item => item.category === categoryId && item.meta?.countsTowardGoal); return items.length > 0 && items.every(item => found[item.id]); }), value: categories.filter(([categoryId]) => { const items = locations.filter(item => item.category === categoryId && item.meta?.countsTowardGoal); return items.length > 0 && items.every(item => found[item.id]); }).length, target: 1 },
                { id: "halfway", icon: "🌴", title: "Halbzeit", description: "Erreiche 50 Prozent Katalogfortschritt.", done: completion >= 50, value: Math.min(completion, 50), target: 50 },
                { id: "one-hundred", icon: "💯", title: "LEONIDA 100%", description: "Schließe den gesamten aktuellen Katalog ab.", done: completion === 100, value: completion, target: 100 }
              ].map(achievement => (
                <article className={achievement.done ? "achievementCard achieved" : "achievementCard"} key={achievement.id}>
                  <div className="achievementIcon">{achievement.icon}</div>
                  <div className="achievementCopy">
                    <span className="achievementState">{achievement.done ? "ERREICHT" : "NOCH OFFEN"}</span>
                    <h3>{achievement.title}</h3>
                    <p>{achievement.description}</p>
                    <div className="achievementProgress"><i style={{ width: Math.min(100, achievement.value / achievement.target * 100) + "%" }} /></div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {tab === "konto" && (
          <section className="content accountPage">
            <div className="sectionHeading">
              <div><span className="sectionKicker">04 / DEIN PROFIL</span><h2>Konto & Synchronisierung</h2></div>
              <p>Dein Fortschritt bleibt an deinem Konto und kann auf deinen Geräten synchronisiert werden.</p>
            </div>
            <div className="accountStatusCard">
              <span className="accountStatusDot" />
              <div><b>{user ? "Du bist angemeldet" : "Du bist im Gastmodus"}</b><small>{user ?? "Dein Fortschritt wird aktuell nur in diesem Browser gespeichert."}</small></div>
              <button onClick={() => void accountAction()}>{user ? "Abmelden" : "Anmelden / Registrieren"}</button>
            </div>
            <p className="status">{message}</p>
            <div className="ps5Notice">
              <span className="ps5NoticeIcon">PS5</span>
              <div>
                <b>PS5-Spielstand einlesen</b>
                <p>Über den offiziellen Weg kannst du einen einzelnen PS5-Spielstand nicht auf einen USB-Stick kopieren. PlayStation Plus erlaubt das Wiederherunterladen auf Konsolen, stellt einer Website aber keine auslesbare Save-Datei bereit. Sony unterstützt den Transfer zwischen PS5-Konsolen, nicht den direkten Browserzugriff auf deinen Spielstand.</p>
                <small>Es gibt inzwischen inoffizielle PC-Tools, die einen Spielstand über das lokale Netzwerk von einer PS5 auslesen und entschlüsseln können. Damit wäre ein späterer LEONIDA-Import grundsätzlich denkbar: Das PC-Tool müsste eine unterstützte Datei exportieren, die LEONIDA lokal im Browser auswertet. Eine direkte Verbindung der Website zur PS5 gibt es nicht – und wir bauen den Import erst, wenn Dateiformat, Sicherheit und Datenschutz sauber geprüft sind.</small>
              </div>
            </div>
          </section>
        )}

        {tab === "infos" && (
          <section className="content infoPage">
            <div className="sectionHeading">
              <div><span className="sectionKicker">05 / PROJEKT & DATEN</span><h2>Infos & Transparenz</h2></div>
              <p>Was in LEONIDA enthalten ist und wie bestätigte Fundorte eingeordnet werden.</p>
            </div>
            <div className="infoGrid">
              <article><b>Eine eigene Oberfläche</b><p>Karten, Fundorte, Fortschritt und Konto bleiben innerhalb der LEONIDA-Website. Kartenansichten werden unter derselben Website-Adresse ausgeliefert; es gibt keine externen Karten-iFrames.</p></article>
              <article><b>Community-Daten</b><p>Die Fundorte beruhen auf dokumentierten Community-Hinweisen. „Bestätigt“ ist keine offizielle Rockstar-Kennzeichnung.</p></article>
              <article><b>Dein Fortschritt</b><p>Ohne Anmeldung bleibt dein Fortschritt lokal im Browser. Mit Anmeldung kann er über dein LEONIDA-Konto synchronisiert werden.</p></article>
              <article><b>Offene Hinweise</b><p>Nicht ausreichend belegte Hinweise werden getrennt angezeigt und nicht als bestätigte Fundorte gezählt.</p></article>
            </div>
            <h3 className="subSectionTitle">Offene Prüfhinweise</h3>
            <div className="unverifiedGrid">
              {unverifiedLeads.map(lead => (
                <article className="unverifiedCard" key={lead.id}>
                  <div className="unverifiedBadge">⚠ UNBESTÄTIGT</div>
                  <b>{lead.title}</b><span>{lead.region} · {lead.category}</span>
                  <p>{lead.reason}</p>
                </article>
              ))}
            </div>
          </section>
        )}

        <footer className="footerRefined">
          <span className="footerBrand">LEONIDA 100%</span>
          <span>Inoffizielles Fanprojekt · Nicht mit Rockstar Games oder Take-Two verbunden.</span>
          <span>Map data: <a href="https://gta6help.com/map/data/">GTA6Help</a>, <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> · Location data: <a href="https://jeanropke.github.io/GTAVIMap/">GTAVIMap by jeanropke</a> · <a href="https://github.com/fbritoferreira/gta6">Open GTA 6 Map by fbritoferreira</a>, CC BY 4.0 · <a href="https://map.gtadb.org">GTA VI Landmarks Data (GTADB)</a>, CC BY 4.0 · Änderungen: ausgewählt, umbenannt, gruppiert</span>
        </footer>
      </main>

      {showAuth && (
        <div className="authOverlay" onMouseDown={event => { if (event.target === event.currentTarget) setShowAuth(false); }}>
          <section className="authDialog" role="dialog" aria-modal="true" aria-labelledby="authTitle">
            <button className="authClose" type="button" onClick={() => setShowAuth(false)} aria-label="Anmeldefenster schließen">×</button>
            <img src="/brand/leonida-logo.svg" alt="LEONIDA 100%" className="authLogo" />
            <span className="sectionKicker">DEIN PROFIL</span>
            <h2 id="authTitle">{authMode === "login" ? "Willkommen zurück." : "Werde Teil von LEONIDA."}</h2>
            <p>{authMode === "login" ? "Melde dich an und setze deinen Fortschritt fort." : "Erstelle dein Konto und nimm deinen Fortschritt auf all deine Geräte mit."}</p>
            <div className="authModeTabs">
              <button className={authMode === "login" ? "active" : ""} onClick={() => { setAuthMode("login"); setMessage(""); }}>Anmelden</button>
              <button className={authMode === "signup" ? "active" : ""} onClick={() => { setAuthMode("signup"); setMessage(""); }}>Registrieren</button>
            </div>
            <form onSubmit={handleAuth}>
              <label>E-Mail-Adresse<input type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} placeholder="name@beispiel.de" /></label>
              <label>Passwort<input type="password" autoComplete={authMode === "login" ? "current-password" : "new-password"} required minLength={6} value={password} onChange={event => setPassword(event.target.value)} placeholder="Mindestens 6 Zeichen" /></label>
              <button type="submit" className="authSubmit" disabled={authLoading || !supabase}>{authLoading ? "Einen Moment …" : authMode === "login" ? "Anmelden" : "Konto erstellen"}</button>
            </form>
            {message && <p className="authMessage" role="status">{message}</p>}
            {!supabase && <p className="warning">Die Konto-Funktion ist für dieses Deployment nicht eingerichtet.</p>}
            <small className="authFootnote">Du kannst LEONIDA weiterhin ohne Konto im Gastmodus nutzen.</small>
          </section>
        </div>
      )}
    </>
  );
}
