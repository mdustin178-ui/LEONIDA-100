# LEONIDA 100% – Rechercheprotokoll
## Prüfung vom 21.12.2026

### Eingepflegte Daten

Der versionierte Datenkatalog liegt in `data/locations.ts`. Er enthält **45 einzeln benannte Einträge**, alle mit Quellenlink, Kategorie, Region, Wegbeschreibung bzw. Ortsnotiz, Prüfdatum und Status. Nicht veröffentlichte bzw. nicht eindeutig lokalisierte Hinweise wurden nicht als bestätigte Orte eingetragen.

Quellengruppen:
- **Leonida Routes – Hidden & Unique Weapons:** 11 einzeln beschriebene bestätigte Fundstellen (Waffen, Verstecke und NPC-Waffenfund).
- **GTA6 GPS – verifizierte Community-Pins:** 34 Einträge auf Basis der Contributor-/Verified-Dokumentation, darunter Kartenkorrekturen und die im Spiel nachgeprüften Sammel-, Aktivitäts-, Fahrzeug- und Zufallsereignis-Pins.
- Alle Datensätze verwenden den Status `confirmed` nur dort, wo die Quelle explizit „Confirmed“/„Verified“ ausweist oder eine bestätigte, mehrfach dokumentierte Fundstelle beschreibt. Der Status bezeichnet eine Community-Verifizierung, keine offizielle Rockstar-Bestätigung.

### Besonders wichtige neue bzw. präzisierte Fahrzeugdaten

- **Declasse '80 Impaler (Custom), Hamlet:** Die Contributor-Seite nennt zwei Ingame-Screenshots und führt den Pin als „Verified“. Die Kartenposition ist X -2893, Y -3371. Erster Karten-Eintrag: 19.12.2026; Verifizierungsnachweis: Dezember 2026.
- **Pfister Buttermilk Comet Retro, Capri:** Neuer von GTA6 GPS als „Verified“ geführter Community-Beitrag (TrustDmoneyTV). Die Garage liegt an Coconut Cove Court. Zusätzliche Fahrzeug-Guides beschreiben den Zugang über eine Seiten-/Hintertür mit Snap Gun. Koordinaten wurden nicht übernommen, weil in den geöffneten Nachweisen keine übereinstimmenden Ingame-Koordinaten vorlagen.

### Ausdrücklich unbestätigt – nicht im bestätigten Katalog

Diese Hinweise stehen getrennt in `data/unverified-leads.ts` und werden nicht als bestätigte Fundorte angezeigt:

1. **Collectible Card – Gellhorn Ave mailbox (south), Port Gellhorn:** GTA6 GPS kennzeichnet den Hinweis mit „Needs confirmation“. Zweite Ingame-Bestätigung fehlt.
2. **Pegassi '96 Infernus – Spawn-Meldung, Vice City:** GTA6 GPS kennzeichnet die Meldung mit „Needs confirmation“. Zweite Ingame-Bestätigung und belastbare Position fehlen.

### Nicht einzeln übernommen

Der Änderungsverlauf von GTA6 GPS listet für den 20.12.2026 neue Pins in den Kategorien Yellow Loot Boxes und Random Events; die aktuelle Seite zeigt aggregierte Zuwächse, aber keine eindeutigen Namen/Einzelpositionen für alle neuen Pins. Eine ältere zwischengespeicherte Suchfassung zeigte eine abweichende Gesamtzahl. Diese Summen wurden deshalb nicht in einzelne Fundorte umgedeutet. Erst wenn konkrete Pin-Namen, Region und ein individueller Kartenlink geprüft werden können, werden einzelne Einträge ergänzt.

Der Declasse '80 Impaler ist separat aufgenommen, weil er einen eigenen Namen, Region, Pin und zwei Ingame-Screenshots hat.

### Abgleich und Bestandsschutz

- Beim vorherigen App-Stand war das interne `spots`-Array leer; es gab keine vorbefüllten LEONIDA-Fundorte, die entfernt oder ersetzt werden mussten.
- Bestehende persönliche Fortschritts-IDs werden nicht gelöscht. Die neuen Katalog-IDs sind zusätzliche Einträge und können mit der bestehenden `user_progress`-Tabelle synchronisiert werden.
- Die Supabase-Schreibberechtigung war bei diesem Lauf nicht verfügbar. Daher liegt der Katalog als versionierte TypeScript-Datenquelle im GitHub-Repository. Es wurde keine neue Datenbanktabelle vorgetäuscht oder stillschweigend angelegt.

### Quellen

- Leonida Routes: https://gta6map.page/secrets/
- GTA6 GPS – Contributor-Verifizierung: https://gta6gps.com/contributors
- GTA6 GPS – Änderungsverlauf: https://gta6gps.com/map/whats-new
- GTA6 GPS – Declasse '80 Impaler (Custom), Pin: https://gta6gps.com/?p=pin-990094
- GTA6 GPS – Pfister Buttermilk Comet Retro: https://gta6gps.com/map/places/pfister-buttermilk-comet-retro
- GTA6 GPS – Mer-Can Blast: https://gta6gps.com/map/places/mer-can-blast
- GTA6 GPS – Richardson Jewelry & Diamonds: https://gta6gps.com/map/places/richardson-jewelry-and-diamonds
- GTA6 GPS – Vice City Portal Substation 10: https://gta6gps.com/map/places/vice-city-portal-substation-10
