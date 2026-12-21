# LEONIDA 100% — Starterprojekt

Deutschsprachiger GTA-VI-Fan-Tracker mit Vice-City-Farbwelt, eingebetteter Community-Karte, vorbereitetem Supabase-Login und Cloud-Fortschritt.

## Was bereits enthalten ist
- Responsive Oberfläche für iPhone und PC.
- Vice-City-Farbpalette (Pink, Türkis, Violett, Sunset-Orange).
- Eingebettete Leonida-Karte von Open GTA 6 Map (Deutsch, Community-Daten).
- Kategorien-Navigation als UI-Grundlage.
- Supabase-Auth- und Fortschritts-Sync-Code.
- SQL-Schema mit Row Level Security.
- Quellen- und Lizenzhinweis.

## Ehrliche Grenzen des ersten Builds
- Die Karte wird zunächst als Community-Karte eingebettet. Unsere Kategorien-Navigation filtert die eingebettete Karte noch nicht direkt.
- Die 3D-Schaltfläche ist eine gekennzeichnete Vorschau. Die offene Kartengrundlage liefert detaillierte 2D-Kacheln und Ortsdaten, aber keine vollständigen echten 3D-Gebäudemodelle.
- Die Sync-Funktion speichert eigene Fortschritts-IDs in Supabase. Die Fortschrittsmarkierungen innerhalb der eingebetteten Drittanbieter-Karte werden nicht automatisch mit diesem Konto verbunden.
- Die Projektdateien sind noch nicht online veröffentlicht. Dafür sind deine eigenen Vercel- und Supabase-Projekte sowie eine einmalige Einrichtung nötig.

## Lokal starten (Windows)
1. Node.js LTS installieren: https://nodejs.org/
2. ZIP entpacken und im Projektordner PowerShell öffnen.
3. `npm install`
4. `.env.example` in `.env.local` kopieren.
5. Supabase-Projekt erstellen: https://supabase.com/dashboard
6. Project URL und Publishable Key in `.env.local` eintragen.
7. `supabase/schema.sql` im Supabase SQL Editor ausführen.
8. `npm run dev`
9. Browser öffnen: http://localhost:3000

## Online veröffentlichen
1. Projekt in ein eigenes privates GitHub-Repository hochladen.
2. Bei https://vercel.com mit GitHub anmelden und das Repository importieren.
3. Die beiden Umgebungsvariablen aus `.env.local` in Vercel eintragen.
4. Deploy drücken.
5. Die Vercel-Domain in Supabase Auth > URL Configuration als Site URL und Redirect URL eintragen.

Bitte niemals den Supabase Secret Key oder Service-Role-Key in `.env.local` mit `NEXT_PUBLIC_`-Präfix oder in Frontend-Code eintragen. Im Browser gehört ausschließlich der Publishable Key hin.

## Kartendaten & Lizenz
Die eingebettete Karte nutzt Open GTA 6 Map:
https://github.com/fbritoferreira/gta6
Kartengrundlage und Daten werden dort unter CC BY 4.0 bereitgestellt. Namensnennung und Lizenzhinweis müssen erhalten bleiben. Vor dem Import in eine eigene Karte müssen Datenstruktur, Aktualisierungsrhythmus und Lizenzanforderungen geprüft werden.

Projekt ist ein inoffizielles Fanprojekt und nicht mit Rockstar Games oder Take-Two verbunden.
