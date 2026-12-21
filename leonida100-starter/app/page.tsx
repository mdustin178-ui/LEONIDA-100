"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";

type Spot = { id: string; category: string; title: string; region: string; status: boolean };
const categories = [
  ["collectibles","Sammelobjekte","🏆"],["easter-eggs","Easter Eggs & Geheimnisse","👽"],
  ["vehicles","Fahrzeuge","🚗"],["weapons","Waffen","🔫"],["properties","Immobilien","🏠"],
  ["activities","Aktivitäten & Herausforderungen","🎯"],["animals","Tiere & Natur","🦩"],
  ["missions","Missionen","🎬"],["money","Geld & Überfälle","💰"],["custom","Eigene Markierungen","📍"]
] as const;

export default function Home() {
  const [tab,setTab] = useState("karte");
  const [email,setEmail] = useState("");
  const [password,setPassword] = useState("");
  const [user,setUser] = useState<string|null>(null);
  const [message,setMessage] = useState("Noch nicht mit einem Konto verbunden.");
  const [selected,setSelected] = useState<string>("all");
  const [search,setSearch] = useState("");
  const [spots,setSpots] = useState<Spot[]>([]);
  const [found,setFound] = useState<Record<string,boolean>>({});
  const [mode,setMode] = useState<"2d"|"3d">("2d");

  useEffect(() => {
    const saved = localStorage.getItem("leonida-progress");
    if (saved) setFound(JSON.parse(saved));
    if (!supabase) return;
    supabase.auth.getSession().then(({data}) => setUser(data.session?.user.email ?? null));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user.email ?? null);
      if (session?.user) loadProgress(session.user.id);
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
    setFound(next); localStorage.setItem("leonida-progress",JSON.stringify(next));
    setMessage("Fortschritt mit deinem Konto synchronisiert.");
  }

  async function auth(action:"login"|"signup") {
    if (!supabase) { setMessage("Bitte zuerst Supabase-Projekt und .env.local einrichten (siehe README)."); return; }
    const result = action === "signup"
      ? await supabase.auth.signUp({email,password})
      : await supabase.auth.signInWithPassword({email,password});
    setMessage(result.error?.message ?? (action==="signup" ? "Registrierung gestartet. Prüfe ggf. deine E-Mails." : "Angemeldet."));
    if (result.data.user) { setUser(result.data.user.email ?? null); await loadProgress(result.data.user.id); }
  }

  async function toggle(id:string) {
    const next = {...found,[id]:!found[id]};
    setFound(next); localStorage.setItem("leonida-progress",JSON.stringify(next));
    if (!supabase) return;
    const {data} = await supabase.auth.getUser();
    if (!data.user) return;
    const {error} = await supabase.from("user_progress").upsert({
      user_id:data.user.id, location_id:id, found:next[id], updated_at:new Date().toISOString()
    },{onConflict:"user_id,location_id"});
    if (error) setMessage("Lokal gespeichert; Cloud-Sync fehlgeschlagen: "+error.message);
  }

  const visible = useMemo(() => spots.filter(s =>
    (selected==="all" || s.category===selected) &&
    (s.title.toLowerCase().includes(search.toLowerCase()) || s.region.toLowerCase().includes(search.toLowerCase()))
  ),[spots,selected,search]);

  return <main className="shell">
    <header className="top">
      <div><div className="eyebrow">FAN PROJECT · PLAYSTATION 5 · DEUTSCH</div><h1>LEONIDA <em>100%</em></h1><p>Dein ultimativer Begleiter durch Vice City und den Staat Leonida.</p></div>
      <div className="account"><span className="liveDot"/>{user ? user : "Gastmodus"}<button onClick={async()=>{if(supabase && user) await supabase.auth.signOut();setUser(null);setMessage("Abgemeldet.");}}>Abmelden</button></div>
    </header>
    <section className="heroStats">
      <div><small>Dein Fortschritt</small><strong>{Object.values(found).filter(Boolean).length}</strong><span>markierte Fundorte</span></div>
      <div><small>Synchronisierung</small><strong>{user?"LIVE":"—"}</strong><span>{user?"Konto verbunden":"Anmelden für Cloud-Sync"}</span></div>
      <div><small>Karten-Layer</small><strong>10</strong><span>Kategorien geplant</span></div>
    </section>
    <nav className="tabs">
      {["karte","fortschritt","konto","quellen"].map(t=><button className={tab===t?"selected":""} onClick={()=>setTab(t)} key={t}>{({karte:"Karte",fortschritt:"Mein Fortschritt",konto:"Konto & Sync",quellen:"Daten & Quellen"} as Record<string,string>)[t]}</button>)}
    </nav>
    {tab==="karte" && <section className="mapLayout">
      <aside className="side">
        <h2>Leonida-Karte</h2><p className="hint">Fundorte suchen und Kategorien auswählen.</p>
        <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Fundort oder Region suchen …"/>
        <div className="categoryList">
          <button className={selected==="all"?"cat active":"cat"} onClick={()=>setSelected("all")}>✦ Alle Kategorien</button>
          {categories.map(([id,label,emoji])=><button key={id} className={selected===id?"cat active":"cat"} onClick={()=>setSelected(id)}><span>{emoji}</span>{label}</button>)}
        </div>
        <p className="hint">Die eingebettete Community-Karte enthält ihre eigenen Fundort-Layer. Diese Liste wird in der nächsten Ausbaustufe direkt mit den Kartendaten verbunden.</p>
      </aside>
      <div className="mapFrame">
        <div className="mapToolbar"><div><b>LEONIDA / INTERAKTIVE KARTE</b><span>Community-Kartendaten · mit Quellenangabe</span></div><div className="switch"><button className={mode==="2d"?"on":""} onClick={()=>setMode("2d")}>2D</button><button className={mode==="3d"?"on":""} onClick={()=>setMode("3d")}>3D</button></div></div>
        {mode==="2d" ? <iframe title="GTA VI Leonida Community-Karte" src="https://gta6.fbritoferreira.com/?embed=1&lang=de" loading="lazy" allowFullScreen/> :
          <div className="future3d"><div className="sunset">LEONIDA / 3D VIEW</div><h2>3D-Ansicht in Entwicklung</h2><p>Die verfügbare offene Leonida-Karte liefert detaillierte 2D-Kartendaten und Rasterkacheln. Echte 3D-Gebäudemodelle sind darin nicht enthalten. Wir ergänzen eine räumliche Perspektive erst mit verlässlichen 3D-Daten, statt eine falsche 3D-Stadt vorzutäuschen.</p><button onClick={()=>setMode("2d")}>Zur 2D-Karte</button></div>}
        <div className="mapCredit">Kartendaten: Open GTA 6 Map · CC BY 4.0 · Unabhängiges Fanprojekt</div>
      </div>
    </section>}
    {tab==="fortschritt" && <section className="content"><h2>Mein Fortschritt</h2><p className="hint">Deine persönlichen Markierungen werden lokal gespeichert. Nach Anmeldung werden sie mit deinem Konto synchronisiert.</p><div className="progressBox"><b>{Object.values(found).filter(Boolean).length} erledigt</b><div className="progressTrack"><i style={{width:Math.min(100,Object.values(found).filter(Boolean).length/300*100)+"%"}}/></div><small>Die Anzahl ist aktuell nur dein persönlicher Marker-Zähler, keine offizielle Ingame-100%-Anzeige.</small></div><p>{message}</p></section>}
    {tab==="konto" && <section className="content auth"><h2>Konto & Gerätesynchronisierung</h2><p className="hint">Mit demselben Konto auf iPhone und PC anmelden. Änderungen werden dann über Supabase synchronisiert.</p><label>E-Mail<input value={email} onChange={e=>setEmail(e.target.value)} type="email" placeholder="du@beispiel.de"/></label><label>Passwort<input value={password} onChange={e=>setPassword(e.target.value)} type="password" placeholder="Mindestens 6 Zeichen"/></label><div className="authActions"><button onClick={()=>auth("login")}>Anmelden</button><button className="secondary" onClick={()=>auth("signup")}>Konto erstellen</button><button className="secondary" onClick={()=>loadProgress()}>Sync neu laden</button></div><p className="status">{message}</p>{!supabase&&<p className="warning">Cloud-Synchronisierung ist noch nicht aktiviert. Trage zuerst die Supabase-Zugangsdaten in .env.local ein und führe supabase/schema.sql aus.</p>}</section>}
    {tab==="quellen" && <section className="content"><h2>Datenbasis & Transparenz</h2><p>Die eingebettete Karte nutzt das offene Community-Projekt „Open GTA 6 Map“. Es veröffentlicht Kartengrundlage, Orte, Kategorien, Bezirke, Straßen und weitere Datensätze als JSON und Kartenkacheln.</p><ul><li><a href="https://github.com/fbritoferreira/gta6" target="_blank">Open GTA 6 Map – GitHub</a></li><li><a href="https://gta6.fbritoferreira.com/" target="_blank">Community-Karte öffnen</a></li><li><a href="https://creativecommons.org/licenses/by/4.0/" target="_blank">CC BY 4.0 Lizenz</a></li></ul><p className="warning">Fundorte können sich ändern oder von der Community ergänzt werden. Neue Einträge müssen vor Aufnahme auf Existenz, Position und Quelle geprüft werden. Keine erfundenen oder unbestätigten Funde als Fakten ausgeben.</p></section>}
    <footer>LEONIDA 100% · Inoffizielles Fanprojekt · Nicht mit Rockstar Games oder Take-Two verbunden. <br/>Kartendaten: Open GTA 6 Map, CC BY 4.0. Namensnennung und Lizenzhinweis bleiben sichtbar.</footer>
  </main>;
}
