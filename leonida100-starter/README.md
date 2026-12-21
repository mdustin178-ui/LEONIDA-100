# LEONIDA 100% — GTA VI Fundort-Tracker

Deutschsprachiges, responsives Fanprojekt für Vice City und Leonida. Die Oberfläche nutzt eine Vice-City-Farbwelt, eine eingebettete Community-Karte und einen eigenen, quellengeprüften Fundort-Katalog.

## Aktueller Stand

- **45 einzeln benannte Katalogeinträge** in `data/locations.ts`, jeweils mit Kategorie, Region, Ortsbeschreibung, Fundanleitung, Quellenlink, Prüfdatum und Status.
- **Unbestätigte Hinweise separat:** `data/unverified-leads.ts`. Diese werden im Bereich „Daten & Quellen“ ausdrücklich als unbestätigt angezeigt und nicht in den bestätigten Katalog eingemischt.
- Rechercheprotokoll und Ausschlüsse: `data/RESEARCH_NOTES.md`.
- Kategorien, Suche, Detailanleitungen, Quell- und Kartenlinks sowie „Als gefunden markieren“ funktionieren für den eigenen Katalog.
- Persönlicher Fortschritt: lokal gespeichert; nach Anmeldung über die bestehende Supabase-Tabelle `user_progress` synchronisiert, sofern Auth und Tabellenrechte korrekt eingerichtet sind.
- Die Fortschrittsmarkierungen in der eingebetteten Drittanbieter-Karte sind nicht automatisch mit dem LEONIDA-Konto verbunden.

## Karte, Lizenz und Grenzen

- Die Ingame-Karte verwendet GTAMap.io: https://gtamap.io/ (Ingame map, Community map und Streets als externe Kartenlayer).
- Eine separate 2D-Satellitenansicht ist über GTAMap.io verfügbar: https://gtamap.io/gta-6-satellite-map/. Sie kombiniert Community-Luftbildmaterial, Gelände und GTA-VI-Bodentexturen; Detailgrad variiert regional.
- Der Button „Ganze Karte öffnen“ öffnet die aktuell ausgewählte externe Kartenansicht in einem neuen Tab.
- Die vorherige Open-GTA-6-Map-Einbettung wurde entfernt. Deren Kreise konnten sowohl Pin-Cluster als auch Suchradius-Flächen für bestimmte Fundbereiche darstellen.
- Die 3D-Schaltfläche ist eine gekennzeichnete Vorschau. Die verfügbare offene Kartengrundlage liefert keine vollständigen echten 3D-Gebäudemodelle.
- GTAMap.io veröffentlicht seine Kartendaten- und Bildquellen in https://gtamap.io/credits/. Die Community-Kartendaten von GTADB und Open GTA 6 Map stehen unter CC BY 4.0; Namensnennung beibehalten. Siehe https://creativecommons.org/licenses/by/4.0/.
- Community-Verifizierung ist keine offizielle Rockstar-Bestätigung. Nicht einzeln benannte Summen oder ungeklärte Hinweise werden nicht als bestätigte Orte ausgegeben.
- Die Fundortliste ist derzeit eine versionierte TypeScript-Datenquelle im Repository, keine Supabase-Standorttabelle. Die bestehende Supabase-Tabelle `user_progress` bleibt ausschließlich für persönliche Fundort-Markierungen zuständig.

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
