import { locations } from "../../../data/locations";
import { enrichLocations } from "../../../lib/location-adapter";
import { buildMapEntries, MAP_ATTRIBUTION, MAP_VIEWS } from "../../../lib/map-core";

/**
 * Map-Core-Datenbrücke für Atlas 2D und 3D Explorer (Blocker 1).
 * Liefert dieselbe Datenbasis wie Ingame/GTA-V-Style: 403 Katalog,
 * 374 Marker mit belegter Koordinate, 29 ehrlich ohne Position.
 * Found-State kommt clientseitig aus localStorage "leonida-progress"
 * (gleicher Schlüssel wie die Hauptseite), damit Abhaken in jeder
 * Ansicht konsistent ist. Nur eigene Domain, keine externen Requests.
 */
export function GET() {
  const enriched = enrichLocations(locations);
  const { entries, stats } = buildMapEntries(enriched, {});
  const unmapped = enriched
    .filter(entry => entry.mapX === null || entry.mapY === null)
    .map(entry => ({ id: entry.id, title: entry.title, category: entry.category, region: entry.region }));
  return Response.json(
    {
      source: "leonida-map-core",
      version: 1,
      views: MAP_VIEWS.map(view => view.id),
      stats,
      entries,
      unmapped,
      attribution: MAP_ATTRIBUTION,
      foundStorageKey: "leonida-progress",
    },
    { headers: { "Cache-Control": "public, max-age=300" } },
  );
}
