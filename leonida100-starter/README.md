# LEONIDA 100% — GTA VI Fundort-Tracker

Deutschsprachiges, responsives Fanprojekt für Vice City und Leonida. Die Website enthält eine eigene Kartenoberfläche, einen quellengeprüften Fundort-Katalog und ein persönliches Fortschrittssystem.

## Kartenstudio

Die Kartenansicht wird vollständig innerhalb von LEONIDA gerendert. Es werden keine externen Karten-Webseiten in iFrames geöffnet und die Karten-Modi leiten nicht auf andere Websites weiter.

- **Ingame 2D:** Open GTA 6 Map Raster-Kacheln mit eigenem Canvas-Renderer, Zoom und Verschieben.
- **Satellit 2D:** Die Option bleibt direkt in LEONIDA sichtbar, ist aber noch in Vorbereitung. Für die hochauflösende Satellitenbild-Pyramide liegt derzeit keine eindeutig dokumentierte Freigabe zur Weiterveröffentlichung in einer eigenen Website vor. Daher werden keine ungeklärten Bilder gespiegelt.
- **3D Terrain:** WebGL-2-Terrainrenderer von GTADB mit echter Höhenkarte, frei beweglicher Kamera sowie Zoom und Drehen. Das ist eine 3D-Geländeansicht, keine vollständig modellierte 3D-Stadt mit sämtlichen Gebäuden.
- **Eigene Marker:** Über „Marker setzen“ kann ein Punkt auf der aktuellen Ansicht platziert und benannt werden. Die Koordinaten werden in den drei Ansichten wiederverwendet.
- **Marker-Speicherung:** Eigene Marker werden im Browser unter `localStorage` gespeichert. Sie bleiben nach einem Reload auf demselben Browser/Gerät erhalten. Gerätesynchronisierung über Supabase ist für diese Marker noch nicht eingerichtet.
- **Fundort-Overlay:** Die geprüften Katalog-Fundorte werden vorerst nicht als Karten-Overlay dargestellt. Die Fundortliste bleibt unterhalb des Kartenstudios separat.

### Kartenquellen und Lizenzhinweise

- Ingame-Kacheln: Open GTA 6 Map, GitHub-Repository https://github.com/fbritoferreira/gta6. Vorgesehene Namensnennung: **“Map data from Open GTA 6 Map (fbritoferreira), CC BY 4.0”**.
- GTADB-Yanis-V18-Terrain-Kacheln für die 3D-Ansicht: GTADB, CC BY 4.0. Vorgesehene Namensnennung: **“GTA VI Map Tiles (CC BY 4.0) — https://map.gtadb.org”**. Die Satelliten-Bildquelle ist noch nicht freigegeben.
- 3D-Terrainrenderer: GTADB.ORG / GTAMapLib-VC, MIT-Lizenz; die vollständige Lizenz liegt unter `public/vendor/gtadb/LICENSE`.
- Die 3D-Karte bezieht Höheninformationen aus dem GTADB-Elevation-Datensatz. Beim Öffnen der 3D-Ansicht wird zuerst eine lokale Datei, danach die LEONIDA-API-Route und zuletzt der browserseitig erlaubte GTADB-Datenendpunkt versucht. Ohne zugängliche Höhendaten zeigt LEONIDA eine sichtbare Fehlermeldung statt eine falsche 3D-Ansicht vorzutäuschen.
- Kartendaten und Spielmarken sind Community-Inhalte, keine offiziellen Rockstar-Daten.

### Same-origin-Auslieferung

Die Browseroberfläche fragt LEONIDA-eigene Routen unter `/api/map/...` an. Die Ingame-Kacheln und die 3D-Terrain-Kacheln werden aus öffentlichen, fest gepinnten GitHub-Repositories der Datenanbieter bezogen. Es werden derzeit keine Satellitenbild-Kacheln über eine Live-Drittanbieter-API vermittelt. Dadurch bleibt die Kartenbedienung auf der LEONIDA-Domain; es wird kein Fremd-Website-Frame eingebettet. Die Rasterdaten selbst stammen weiterhin von den genannten Community-Quellen und sind nicht vollständig in unser Git-Repository kopiert.

## Fundort-Katalog und Fortschritt

- **45 einzeln benannte Katalogeinträge** in `data/locations.ts`, jeweils mit Kategorie, Region, Ortsbeschreibung, Fundanleitung, Quellenlink, Prüfdatum und Status.
- **Unbestätigte Hinweise separat:** `data/unverified-leads.ts`. Diese werden im Bereich „Daten & Quellen“ ausdrücklich als unbestätigt angezeigt und nicht in den bestätigten Katalog eingemischt.
- Rechercheprotokoll und Ausschlüsse: `data/RESEARCH_NOTES.md`.
- Kategorien, Suche, Detailanleitungen, Quell- und Kartenlinks sowie „Als gefunden markieren“ funktionieren für den eigenen Katalog.
- Persönlicher Fundort-Fortschritt: lokal gespeichert; nach Anmeldung über die bestehende Supabase-Tabelle `user_progress` synchronisiert, sofern Auth und Tabellenrechte korrekt eingerichtet sind.
- Der eigene Markerbestand auf der Karte ist davon getrennt und aktuell lokal im Browser gespeichert.

## Lokal starten (Windows)

1. Node.js LTS installieren: https://nodejs.org/
2. In den Projektordner `leonida100-starter` wechseln und PowerShell öffnen.
3. `npm install`
4. `.env.example` nach `.env.local` kopieren.
5. Supabase Project URL und Publishable Key in `.env.local` eintragen.
6. `npm run dev`
7. Browser öffnen: http://localhost:3000

## Online-Veröffentlichung

Das GitHub-Repository ist mit Vercel verbunden. Commits auf dem Produktions-Branch lösen den bestehenden Vercel-Git-Workflow aus. In Vercel muss das Projekt-Root auf `leonida100-starter` zeigen und die beiden öffentlichen Client-Variablen für Supabase müssen in den Deployment-Umgebungen gesetzt sein.

## Sicherheit

Niemals den Supabase Secret Key oder Service-Role-Key mit `NEXT_PUBLIC_`-Präfix oder in Frontend-Code eintragen. Im Browser darf ausschließlich der Publishable Key verwendet werden.

## Haftungshinweis

LEONIDA 100% ist ein inoffizielles Fanprojekt und nicht mit Rockstar Games oder Take-Two Interactive verbunden. Alle Spielnamen und Marken gehören ihren jeweiligen Rechteinhabern.
