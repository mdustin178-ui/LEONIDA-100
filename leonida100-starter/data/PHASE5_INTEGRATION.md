# LEONIDA 100% – Phase-5-Integration (Test-Branch)

Stand: 22.12.2026. Nur Test-Branch `phase4-integration-2026-12-22`.
Kein Merge auf `main`, kein Deployment, keine Prod-DB-Migration, keine
Löschung/Zusammenführung von Fundorten, keine erfundenen Fundorte/Koordinaten.

## Quelle (unverändert gesichert)

- Paket: `leonida-100-audit/phase5-eintraege/eintraege-phase5-403.json`
  (Workspace, Original nicht verändert)
- sha256: `bd08a6531ee0e5abdfee645a55da6d53012d4405eb55641cf1b561ef793d256e`
- Berichte: `abschlussbericht-phase5.md`, `chatgpt-uebergabe-phase5.md`
  im selben Ordner.

Abgeleitete App-Daten: `data/phase5-meta-a.json` (202 Einträge) +
`data/phase5-meta-b.json` (201 Einträge), ersetzt die Phase-4-Meta-Dateien.
Legacy-Felder (`locationDetail`, `howToFind`, `mapPrecision`, `mapRadius`)
bleiben in `data/locations.ts` / Meta erhalten; Aliase (alter Titel) aus
Phase 4 übernommen. Eine Datenbasis für Karte (Map Core), Fundorte,
Erkundungen und Fortschritt über `lib/location-adapter.ts`.

## Validierte Zahlen

- 403 IDs eindeutig, deckungsgleich mit Phase-4-Meta und Legacy-Katalog
- Status: 65 confirmed / 332 community_reported / 3 duplicate_suspect / 3 unclear
- Koordinaten: 374 belegt (88 bestehend unverändert + 286 neu), 29 offen
  mit Grund je Eintrag (`coordinateOpenReason`)
- Neue Koordinaten: 277 exact-Pin / 9 area; Sicherheit 144 hoch /
  52 mittel-hoch / 90 mittel; jede neue Koordinate mit
  `coordinateSourceName`, `coordinateSourceUrl` (nur Beleg-Link),
  `coordinateMatchMethod`, Präzision und Sicherheit
- Tier: A 362, B 9, C 17, D 9, E (Warnstatus) 6

## Any-100-Deckel (ChatGPT-Entscheidung)

Spielregel ist any-100, keine feste Boolean-Auswahl.
`countsTowardGoal` ist jetzt **eligible**-Semantik:

| Gruppe | Katalog | eligible | Nennerbeitrag |
|---|---:|---:|---:|
| WAiNK (`waink-scans`) | 108 | 108 | min(gefunden, 100) → 100 |
| Flamingos (`cocaine-flamingos`) | 126 | 124 | min(gefunden, 100) → 100 |
| Übrige (`other`) | 167 | 167 | 167 |
| Ausgeschlossen (`excluded`) | 2 | 0 | 0 |
| **Gesamt** | **403** | **399** | **367** |

- Die 2 Jim's-`duplicate_suspect`-Flamingos bleiben bis zur
  Merge-Entscheidung nicht eligible (kein Doppelzählen eines vermuteten
  Duplikats); Y-Hotel-`duplicate_suspect` und die 3 `unclear` zählen wie
  bisher (siehe Adapter-Kommentar).
- Zähler: je Any-100-Gruppe `min(gefunden eligible, 100)`, übrige 1:1.
  Beispiele: 108/108 WAiNK gefunden = 100 Beitrag; 0 = 0; 124/124
  Flamingos = 100. Rohe eligible Funde werden getrennt ausgewiesen
  (`foundEligibleCount`), Überschuss geht nicht verloren.
- Community-Einträge (Supabase) bleiben getrennt und ändern den
  367er Nenner nicht (Phase-4-Review-Regel erhalten).
- `displayGoal` der Erkundungen unverändert: 30/100/50/60/70/25/80.

## UI-Kennzeichnung

- Sicherheit (hoch / mittel-hoch / mittel / Phase-4-belegt) und Präzision
  (exact-Pin vs. area-Gebiet) getrennt sichtbar: Karten-Detailkarte,
  Fundort-Karten, Erkundungen-Liste (nur Daten/Warntexte, kein Redesign).
- 90 mittel- + 52 mittel-hoch-Koordinaten sind importiert und als solche
  gekennzeichnet; Kartenfilter „Koordinaten-Sicherheit mittel / mittel-hoch“.
- `duplicate_suspect`/`unclear`-Warnungen sichtbar, inkl.
  Merge-Vorschlag-Text (`duplicateNote`, nicht ausgeführt).
- 29 ohne Koordinate: „Position offen“, kein Marker, Grund in den Details.
- Flamingo-Konflikt: Catalan Oceanarium 2 (17,-1648) und Little Hardin 2
  (639,6123) sind kanonische Pins ohne Katalog-ID und werden **nicht** als
  Marker erfunden; `flamingo-lummox-rocks` und
  `flamingo-leonida-radar-house` bleiben ohne Pin und tragen den
  Konflikt-Hinweis sichtbar.

## Merge-Vorschläge (nur Vorschläge, nichts ausgeführt)

- Jim's Mini Mart: `flamingo-jims-mini-mart` ↔ `flamingo-jims-coordinate`
- Y-Hotel: `basketball-y-hotel-rooftop` → Nr. 061
  (`basketball-hoop-rooftop-court-washington-2`, gleiche Koordinate 1944,1617)
- Key-Lento: `collectible-flamingo-key-lento-fence` als Korrekturnotiz an
  `flamingo-fleeca-key-lento`
- Boone Speedway: beide behalten, kein Merge.

## Attribution / Lizenzen

Im Karten-Info-Bereich (`MAP_ATTRIBUTION`) und Footer:

- Open GTA 6 Map (fbritoferreira) — CC BY 4.0
- GTA VI Map Tiles (CC BY 4.0) — GTADB / map.gtadb.org
- GTA6Help (eigene Daten) — CC BY 4.0
- Location data: GTAVIMap by jeanropke
- Leonida Atlas 0.8.7 — AGPL-3.0-only

Pro Eintrag bleibt `coordinateLicense` erhalten. Achtung: 4 Dexo-belegte
Koordinaten tragen den Lizenzhinweis „nur Provenienz/Cross-Check, Datensatz
nicht wholesale kopieren/self-hosten, bis Terms geklärt“ – vor Produktion
klären. GTAVIMap-Zeilen sind nicht CC-relizenziert (Credit oben, Rechte der
Spieleinhaber vorbehalten); Screenshots sind Rockstar-Material, nicht CC.

Harte Regel: alles intern/self-hosted – keine externen Karten-Webseiten,
iFrames, Tile-Server oder Hotlinks; Quellen-URLs sind reine Beleg-Links und
werden von der Karte nicht geladen. Satellit bleibt Platzhalter bis zur
Lizenzklärung für eigene Auslieferung.

## Tests

`node scripts/phase4-regression.mjs` (Phase-5-Regression, Dateiname aus
Kompatibilität behalten), `npx tsc --noEmit`, `npm run build`.
