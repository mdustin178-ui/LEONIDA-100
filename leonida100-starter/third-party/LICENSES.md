# LEONIDA 100% – Lizenzübersicht Karteninhalte (Blocker 2)

Stand: 23.12.2026. Alle Karteninhalte werden self-hosted auf der eigenen
Domain ausgeliefert, keine externen Karten-Webseiten, iFrames, Tile-Server
oder Hotlinks zur Laufzeit.

| Inhalt | Herkunft / Urheber | Lizenz | Version / Pin | Attribution auf der Seite |
|---|---|---|---|---|
| Ingame-Tiles (8.993) | Open GTA 6 Map, fbritoferreira | CC BY 4.0 | Commit `be817862a3ce98f6c715cdf7f4272336ad81be74`, Manifest `third-party/open-gta6-map/manifest.json`, Lizenztext `third-party/open-gta6-map/LICENSE.txt` | „Map data: Open GTA 6 Map (fbritoferreira) — CC BY 4.0“ |
| Atlas 2D / 3D Explorer (Code + generierte Dateien) | Leonida Atlas, lmdatech/gta6-leonida-atlas | AGPL-3.0-only | Release 0.8.7, Commit `1929fd5b78842ea3a9272a07bd2b4bdfa3be57ab`, `third-party/leonida-atlas/UPSTREAM.md` | „Leonida Atlas 0.8.7 — AGPL-3.0-only“, Lizenz/NOTICE/THIRD_PARTY_LICENSES unter `/atlas/` |
| Koordinaten / Fundortdaten (CC-BY-Teile) | GTA6Help (eigene Daten), Open GTA 6 Map, GTADB Landmarks/Tiles | CC BY 4.0 | Phase-5-Paket, sha256 `bd08a6531ee0e5abdfee645a55da6d53012d4405eb55641cf1b561ef793d256e`, je Eintrag `coordinateLicense` | „Location data: GTA6Help (eigene Daten) — CC BY 4.0“, „GTA VI Map Tiles (CC BY 4.0) — GTADB“ |
| Koordinaten (GTAVIMap-Zeilen) | GTAVIMap by jeanropke | Rechte der Spieleinhaber vorbehalten, Credit erforderlich | je Eintrag in `coordinateLicense` | „Location data: GTAVIMap by jeanropke“ |
| Dexo-belegte Koordinaten (4) | Dexo | Lizenzvorbehalt je Eintrag in `coordinateLicense` | Phase-5-Paket | Vorbehalt bleibt am Eintrag dokumentiert; keine Screenshots, keine Weiterlizenzierung behauptet |
| Screenshots / photoUrl | Rockstar-Material | NICHT CC BY | — | Werden nicht als CC-Inhalt ausgeliefert |
| Satellitenansicht | Community-Satellitenkarte ohne dokumentierte Freigabe | ungeklärt | — | Sauberer Platzhalter, keine Bilddaten gespiegelt |
| Build-Skripte | `scripts/prepare-map.mjs`, `scripts/prepare-atlas.mjs`, `scripts/phase4-regression.mjs` | Teil dieses Repos; Atlas-Patches im Build-Skript offengelegt | gepinnte Commits oben | — |

## AGPL-3.0-Pflichten (Atlas)

- Lizenztext, NOTICE und THIRD_PARTY_LICENSES werden unter `/atlas/`
  mit ausgeliefert.
- Der vollständige Quellcode des ausgelieferten Atlas entspricht dem
  gepinnten Upstream-Commit; LEONIDA-spezifische Änderungen (Analytics
  entfernt, Navigation/Branding, Map-Core-Datenbrücke
  `public/leonida-bridge.js`) sind im öffentlichen Build-Skript
  `scripts/prepare-atlas.mjs` und in `third-party/leonida-atlas/UPSTREAM.md`
  dokumentiert (Corresponding Source über das öffentliche Repo).
- Änderungsvermerke: Analytics-iFrame entfernt, LEONIDA-Navigation und
  Farbpalette ergänzt, Datenbrücke zur LEONIDA-Map-Core-API ergänzt.
