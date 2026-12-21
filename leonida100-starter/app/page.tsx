"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";
import { locations } from "../data/locations";
import { unverifiedLeads } from "../data/unverified-leads";

const categories = [
  ["collectibles","Sammelobjekte","🏆"],
  ["easter-eggs","Easter Eggs & Geheimnisse","👽"],
  ["vehicles","Fahrzeuge","🚗"],
  ["weapons","Waffen","🔫"],
  ["loot","Loot & Safes","💰"],
  ["random-events","Zufallsereignisse","🎭"],
  ["properties","Immobilien","🏠"],
  ["activities","Aktivitäten & Herausforderungen","🎯"],
  ["animals","Tiere & Natur","🦩"],
  ["missions","Missionen","🎬"],
  ["money","Geld & Überfälle","💵"],
  ["shops","Geschäfte & Orte","🏪"],
  ["corrections","Kartenkorrekturen","🧭"],
  ["custom","Eigene Markierungen","📍"]
] as const;

const categoryNames: Record<string,string> = Object.fromEntries(
  categories.map(([id,label]) => [id,label])
);
const aliasCategories: Record<string,string[]> = {
  collectibles:["collectibles"],
  "easter-eggs":["easter-eggs"],
  vehicles:["vehicles"],
  weapons:["weapons"],
  loot:["loot"],
  "random-events":["random-events"],
  properties:["properties"],
  activities:["activities"],
  animals:["animals"],
  missions:["missions"],
  money:["money"],
  shops:["shops"],
  corrections:["corrections"],
  custom:["custom"]
};

type ProgressFilter = "all" | "open" | "done";

export default function Home() {
  const [tab,setTab] = useState("karte");
  const [email,setEmail] = useState("");
  const [password,setPassword] = useState("");
  const [user,setUser] = useState<string|null>(null);
  const [message,setMessage] = useState("Noch nicht mit einem Konto verbunden.");
  const [selected,setSelected] = useState<string>("all");
  const [search,setSearch] = useState("");
  const [progressFilter,setProgressFilter] = useState<ProgressFilter>("all");
  const [found,setFound] = useState<Record<string,boolean>>({});
  const [mapView,setMapView] = useState<"ingame"|"3d">("ingame");

  useEffect(() => {
    try {
      const saved = localStorage.getItem("leonida-progress");
      if (saved) setFound(JSON.parse(saved));
    } catch {
      setMessage("Lokaler Fortschritt konnte nicht gelesen werden.");
    }
    if (!supabase) return;
    supabase.auth.getSession().then(({data}) => setUser(data.session?.user.email ?? null));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user.email ?? null);
      if (session?.user) void loadProgress(session.user.id);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const client = supabase;
    if (!client || !user) return;
    let channel: ReturnType<typeof client.channel> | null = null;
    client.auth.getUser().then(({data}) => {
      if (!data.user) return;
      channel = client
        .channel("progress-" + data.user.id)
        .on("postgres_changes", {
          event: "*", schema: "public", table: "user_progress",
          filter: "user_id=eq." + data.user.id
        }, (payload) => {
          const row = (payload.new ?? payload.old) as {location_id?: string; found?: boolean};
          if (!row.location_id) return;
          setFound(current => {
            const next = {...current, [row.location_id!]: row.found ?? false};
            localStorage.setItem("leonida-progress", JSON.stringify(next));
            return next;
          });
        })
        .subscribe();
    });
    return () => { if (channel) void client.removeChannel(channel); };
  }, [user]);

  async function loadProgress(uid?: string) {
    if (!supabase) return;
    const id = uid ?? (await supabase.auth.getUser()).data.user?.id;
    if (!id) return;
    const {data,error} = await supabase.from("user_progress").select("location_id,found").eq("user_id",id);
    if (error) { setMessage("Synchronisierung konnte nicht geladen werden: "+error.message); return; }
    const next: Record<string,boolean> = {};
    data?.forEach(row => next[row.location_id] = row.found);
    setFound(next);
    localStorage.setItem("leonida-progress",JSON.stringify(next));
    setMessage("Fortschritt mit deinem Konto synchronisiert.");
  }

  async function auth(action:"login"|"signup") {
    if (!supabase) { setMessage("Supabase ist für dieses Deployment nicht eingerichtet."); return; }
    const result = action === "signup"
      ? await supabase.auth.signUp({email,password})
      : await supabase.auth.signInWithPassword({email,password});
    setMessage(result.error?.message ?? (action==="signup" ? "Registrierung gestartet. Prüfe ggf. deine E-Mails." : "Angemeldet."));
    if (result.data.user) {
      setUser(result.data.user.email ?? null);
      await loadProgress(result.data.user.id);
    }
  }

  async function toggle(id:string) {
    const next = {...found,[id]:!found[id]};
    setFound(next);
    localStorage.setItem("leonida-progress",JSON.stringify(next));
    if (!supabase) return;
    const {data} = await supabase.auth.getUser();
    if (!data.user) return;
    const {error} = await supabase.from("user_progress").upsert({
      user_id:data.user.id, location_id:id, found:next[id], updated_at:new Date().toISOString()
    },{onConflict:"user_id,location_id"});
    if (error) setMessage("Lokal gespeichert; Cloud-Sync fehlgeschlagen: "+error.message);
  }

  const visible = useMemo(() => locations.filter(item => {
    const matchesCategory = selected==="all" ||
      (aliasCategories[selected] ?? [selected]).includes(item.category);
    const q = search.trim().toLowerCase();
    const matchesSearch = !q || [
      item.title,item.region,item.locationDetail,item.howToFind,item.category
    ].some(value => value.toLowerCase().includes(q));
    const matchesProgress = progressFilter==="all" ||
      (progressFilter==="done" ? !!found[item.id] : !found[item.id]);
    return matchesCategory && matchesSearch && matchesProgress;
  }),[selected,search,progressFilter,found]);

  const foundCount = locations.filter(item => found[item.id]).length;
  const completion = locations.length ? Math.round(foundCount / locations.length * 100) : 0;

  return <main className="shell">
    <header className="top">
      <div>
        <div className="eyebrow">FAN PROJECT · PLAYSTATION 5 · DEUTSCH</div>
        <h1>LEONIDA <em>100%</em></h1>
        <p>Dein ultimativer Begleiter durch Vice City und den Staat Leonida.</p>
      </div>
      <div className="account"><span className="liveDot"/>{user ? user : "Gastmodus"}
        <button onClick={async()=>{if(supabase && user) await supabase.auth.signOut();setUser(null);setMessage("Abgemeldet.");}}>Abmelden</button>
      </div>
    </header>

    <section className="heroStats">
      <div><small>Dein Fortschritt</small><strong>{foundCount} / {locations.length}</strong><span>bestätigte Katalogeinträge abgehakt</span></div>
      <div><small>Synchronisierung</small><strong>{user?"LIVE":"—"}</strong><span>{user?"Konto verbunden":"Anmelden für Cloud-Sync"}</span></div>
      <div><small>Geprüfte Daten</small><strong>{locations.length}</strong><span>Einträge mit Quellenangabe</span></div>
    </section>

    <nav className="tabs">
      {["karte","fortschritt","konto","quellen"].map(t=>
        <button className={tab===t?"selected":""} onClick={()=>setTab(t)} key={t}>
          {({karte:"Karte & Fundorte",fortschritt:"Mein Fortschritt",konto:"Konto & Sync",quellen:"Daten & Quellen"} as Record<string,string>)[t]}
        </button>
      )}
    </nav>

    {tab==="karte" && <>
      <section className="mapLayout">
        <aside className="side">
          <h2>Leonida-Karte</h2>
          <p className="hint">Wähle die Kartenoptik oben rechts in der Karte. Die Karte hat eigene Such- und Ebenenfilter. Satellit 2D öffnet separat in einem neuen Tab; deine LEONIDA-Fundortliste bleibt darunter.</p>
          <div className="mapFeatureList">
            <div><span>▧</span><section><b>Ingame-Karte</b><small>Detailreiche Leonida-Karte mit Straßen, Orten und 82 Community-Kategorien – direkt hier eingebettet.</small></section></div>
            <div><span>◩</span><section><b>Satellit 2D</b><small>Die Satellitenansicht von GTAMap.io öffnet separat, weil der Anbieter die Einbettung blockiert.</small></section></div>
            <div><span>⌖</span><section><b>Eigene Fundorte</b><small>Deine bestätigten LEONIDA-Einträge und persönlichen Häkchen findest du unter der Karte.</small></section></div>
          </div>
          <div className="sideSearch">
            <h3>LEONIDA-Fundorte filtern</h3>
            <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Fundort, Region oder Hinweis …"/>
            <div className="categoryList">
              <button className={selected==="all"?"cat active":"cat"} onClick={()=>setSelected("all")}>✦ Alle Kategorien <small>{locations.length}</small></button>
              {categories.map(([id,label,emoji])=>
                <button key={id} className={selected===id?"cat active":"cat"} onClick={()=>setSelected(id)}>
                  <span>{emoji}</span>{label}
                  <small>{locations.filter(item => item.category===id).length}</small>
                </button>
              )}
            </div>
          </div>
        </aside>

        <div className="mapFrame mapFrameNew">
          <div className="mapToolbar mapToolbarNew">
            <div className="mapTitle">
              <b>LEONIDA / INTERAKTIVE DETAILKARTE</b>
              <span>{mapView==="3d" ? "3D-Ansicht · noch nicht verfügbar" : "Ingame-Karte · deutsch · Community-Daten"}</span>
            </div>
            <a className="fullMapButton" href="https://gta6land.com/de/map" target="_blank" rel="noopener noreferrer">
              Ganze Karte öffnen ↗
            </a>
          </div>
          <div className="mapModeBar" role="group" aria-label="Kartenansicht auswählen">
            <button className={mapView==="ingame"?"active":""} onClick={()=>setMapView("ingame")}>Ingame-Karte</button>
            <a className="mapExternalButton" href="https://gtamap.io/gta-6-satellite-map/" target="_blank" rel="noopener noreferrer">
              Satellit 2D extern öffnen ↗
            </a>
            <button className={mapView==="3d"?"active":""} onClick={()=>setMapView("3d")}>3D (bald)</button>
          </div>
          {mapView==="3d" ? <div className="future3d">
            <div className="sunset">LEONIDA / 3D VIEW</div>
            <h2>Eine echte 3D-Karte ist noch nicht verfügbar</h2>
            <p>Die neue Ingame-Karte ist direkt eingebettet. Eine frei nutzbare, echte 3D-Kartenansicht mit vollständigen Gebäudemodellen ist derzeit nicht dokumentiert.</p>
            <button onClick={()=>setMapView("ingame")}>Zur Ingame-Karte</button>
          </div> : <iframe
            title="GTA VI Leonida Ingame-Karte von GTA6 Land"
            src="https://gta6land.com/embed/map?lang=de"
            loading="lazy"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />}
          <p className="mapProviderCredit">
            <a href="https://gta6land.com/de/map" target="_blank" rel="noopener noreferrer">Interaktive GTA 6 Karte von GTA6 Land</a>
            {" "}· Kartendaten: GTA VI Landmarks Data / GTADB, CC BY 4.0. Community-Karte, keine offizielle Rockstar-Karte.
          </p>
        </div>
      </section>

      <section className="catalog">
        <div className="catalogHeading">
          <div><div className="eyebrow">LEONIDA-DATENBANK</div><h2>Bestätigte Fundorte</h2>
            <p className="hint">{visible.length} von {locations.length} Einträgen · geprüft am 21.12.2026</p>
          </div>
          <div className="progressPills">
            <button className={progressFilter==="all"?"selected":""} onClick={()=>setProgressFilter("all")}>Alle</button>
            <button className={progressFilter==="open"?"selected":""} onClick={()=>setProgressFilter("open")}>Offen</button>
            <button className={progressFilter==="done"?"selected":""} onClick={()=>setProgressFilter("done")}>Erledigt</button>
          </div>
        </div>
        {visible.length===0 ? <p className="emptyState">Keine passenden Fundorte gefunden. Suche ändern oder eine andere Kategorie wählen.</p> :
          <div className="locationGrid">
            {visible.map(item=><article className={found[item.id]?"locationCard done":"locationCard"} key={item.id}>
              <div className="locationTop">
                <span className="categoryTag">{categoryNames[item.category] ?? item.category}</span>
                <span className="verifiedTag">✓ Bestätigt</span>
              </div>
              <h3>{item.title}</h3>
              <p className="region">📍 {item.region}</p>
              <p>{item.locationDetail}</p>
              <details>
                <summary>Fundanleitung & Prüfdetails</summary>
                <p>{item.howToFind}</p>
                <p className="sourceMeta"><b>Quellenprüfung:</b> {item.verification}</p>
                <p className="sourceMeta"><b>Quelle:</b> {item.sourceName} · {item.sourceStatus}</p>
                {item.firstSeenDate && <p className="sourceMeta"><b>Erstveröffentlicht / aktualisiert:</b> {item.firstSeenDate}</p>}
                <p className="sourceMeta"><b>Zuletzt geprüft:</b> {item.checkedAt}</p>
                {item.mapX!==null && item.mapY!==null && <p className="sourceMeta"><b>Kartenkoordinaten:</b> X {item.mapX}, Y {item.mapY}</p>}
                <div className="sourceLinks">
                  <a href={item.sourceUrl} target="_blank" rel="noreferrer">Quelle öffnen ↗</a>
                  <a href={item.mapUrl} target="_blank" rel="noreferrer">Karten-Pin öffnen ↗</a>
                </div>
              </details>
              <div className="cardActions">
                <span>{found[item.id]?"Als gefunden markiert":"Noch offen"}</span>
                <button className={found[item.id]?"markButton marked":"markButton"} onClick={()=>void toggle(item.id)}>
                  {found[item.id]?"✓ Gefunden":"Als gefunden markieren"}
                </button>
              </div>
            </article>)}
          </div>
        }
        <p className="catalogFootnote">„Bestätigt“ bedeutet: Die verlinkte Community-Quelle kennzeichnet den Eintrag als bestätigt/verifiziert oder dokumentiert mehrere nachvollziehbare Nachweise. Das ist keine offizielle Rockstar-Bestätigung. Nicht verifizierte Hinweise werden nicht als Fundorte geführt.</p>
      </section>
    </>}

    {tab==="fortschritt" && <section className="content">
      <h2>Mein Fortschritt</h2>
      <p className="hint">Deine persönlichen Markierungen werden lokal gespeichert. Nach Anmeldung werden sie mit deinem Konto synchronisiert.</p>
      <div className="progressBox">
        <b>{foundCount} von {locations.length} bestätigten Katalogeinträgen erledigt ({completion} %)</b>
        <div className="progressTrack"><i style={{width:completion+"%"}}/></div>
        <small>Diese Anzeige bezieht sich nur auf den LEONIDA-Katalog und ist keine offizielle Ingame-100%-Anzeige.</small>
      </div>
      <p>{message}</p>
      <button onClick={()=>setTab("karte")}>Fundorte öffnen</button>
    </section>}

    {tab==="konto" && <section className="content auth">
      <h2>Konto & Gerätesynchronisierung</h2>
      <p className="hint">Mit demselben Konto auf iPhone und PC anmelden. Änderungen werden dann über Supabase synchronisiert.</p>
      <label>E-Mail<input value={email} onChange={e=>setEmail(e.target.value)} type="email" placeholder="du@beispiel.de"/></label>
      <label>Passwort<input value={password} onChange={e=>setPassword(e.target.value)} type="password" placeholder="Mindestens 6 Zeichen"/></label>
      <div className="authActions">
        <button onClick={()=>void auth("login")}>Anmelden</button>
        <button className="secondary" onClick={()=>void auth("signup")}>Konto erstellen</button>
        <button className="secondary" onClick={()=>void loadProgress()}>Sync neu laden</button>
      </div>
      <p className="status">{message}</p>
      {!supabase&&<p className="warning">Cloud-Synchronisierung ist für dieses Deployment nicht aktiviert.</p>}
    </section>}

    {tab==="quellen" && <section className="content">
      <h2>Datenbasis & Transparenz</h2>
      <p>Der Fundortkatalog liegt versioniert im GitHub-Projekt unter <code>data/locations.ts</code>. Jeder Eintrag enthält Region, Ortsbeschreibung, Fundanleitung, Quellenstatus, Prüfdatum und einen Link zur Quelle bzw. zum Karten-Pin.</p>
      <ul>
        <li><a href="https://gta6map.page/secrets/" target="_blank" rel="noreferrer">Leonida Routes – Hidden & Unique Weapons</a></li>
        <li><a href="https://gta6gps.com/contributors" target="_blank" rel="noreferrer">GTA6 GPS – verifizierte Community-Beiträge</a></li>
        <li><a href="https://gta6gps.com/map/whats-new" target="_blank" rel="noreferrer">GTA6 GPS – Änderungsverlauf</a></li>
        <li><a href="https://gta6land.com/de/map" target="_blank" rel="noreferrer">GTA6 Land – interaktive Ingame-Karte (deutsch)</a></li>
        <li><a href="https://gta6land.com/embed" target="_blank" rel="noreferrer">GTA6 Land – Einbettungsanleitung</a></li>
        <li><a href="https://gtamap.io/gta-6-satellite-map/" target="_blank" rel="noreferrer">GTAMap.io – 2D-Satellitenkarte</a></li>
        <li><a href="https://gtamap.io/credits/" target="_blank" rel="noreferrer">GTAMap.io – Kartenquellen und Lizenzen</a></li>
        <li><a href="https://github.com/fbritoferreira/gta6" target="_blank" rel="noreferrer">Open GTA 6 Map – GitHub und CC BY 4.0</a></li>
        <li><a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0 Lizenz</a></li>
      </ul>
      <h3>Offene Prüfhinweise</h3>
      <p className="hint">Diese Meldungen sind ausdrücklich unbestätigt und erscheinen deshalb nicht in der Fundortliste.</p>
      <div className="unverifiedGrid">
        {unverifiedLeads.map(lead=><article className="unverifiedCard" key={lead.id}>
          <div className="unverifiedBadge">⚠ UNBESTÄTIGT</div>
          <b>{lead.title}</b><span>{lead.region} · {lead.category}</span>
          <p>{lead.reason}</p>
          <a href={lead.sourceUrl} target="_blank" rel="noreferrer">Prüfquelle öffnen ↗</a>
        </article>)}
      </div>
      <p className="warning">Community-Verifizierung ist keine offizielle Rockstar-Bestätigung. Summen ohne konkrete Fundnamen und Positionen werden nicht als Einzelfunde eingetragen. Weitere Details stehen in data/RESEARCH_NOTES.md im GitHub-Projekt.</p>
      <p className="hint">Die eingebettete Karte von GTA6 Land ist ein eigenständiges Community-Angebot; persönliche LEONIDA-Markierungen bleiben in unserer Fundortliste. Die Satellitenansicht von GTAMap.io lässt sich nicht in die Website einbetten und öffnet deshalb separat.</p>
    </section>}

    <footer>LEONIDA 100% · Inoffizielles Fanprojekt · Nicht mit Rockstar Games oder Take-Two verbunden. <br/>Karte: GTA6 Land · Kartendaten GTA VI Landmarks / GTADB, CC BY 4.0. Namensnennung bleibt unter der eingebetteten Karte sichtbar.</footer>
  </main>;
}
