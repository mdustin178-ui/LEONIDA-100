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

- Die interaktive Ingame-Karte wird direkt über den ausdrücklich für Einbettungen vorgesehenen Endpunkt von GTA6 Land angezeigt: https://gta6land.com/embed/map?lang=de
- Der Anbieter dokumentiert die Einbettung ausdrücklich, unterstützt Deutsch und nennt 5.167 Orte in 82 Kategorien (Stand der aktuell geprüften Anbieterseite). Die Karte ist eine Community-Karte; einzelne Positionen können laut Anbieter noch einige Meter abweichen.
- Der Button „Ganze Karte öffnen“ öffnet die vollständige deutsche Karte: https://gta6land.com/de/map
- Die Karte muss mit sichtbarer Attribution und einem normalen Link unter dem Frame eingebettet bleiben. Diese Quellenzeile ist in LEONIDA sichtbar eingebaut. Einbettungsbedingungen: https://gta6land.com/embed
- Eine separate 2D-Satellitenansicht ist über GTAMap.io verfügbar: https://gtamap.io/gta-6-satellite-map/. GTAMap.io blockiert die Einbettung in fremde Seiten (Browser-Screenshot zeigte „Verbindung abgelehnt“); deshalb öffnet diese Ansicht in einem neuen Tab und wird nicht in einem leeren iFrame vorgetäuscht.
- Eine echte 3D-Ansicht ist weiterhin nicht verfügbar und wird als Vorschau gekennzeichnet.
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
