import { readFile } from "node:fs/promises";
import { join } from "node:path";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GTADB-Elevation (ca. 5,9 MB, CC BY 4.0) wird aktuell von keiner Ansicht
 * genutzt (3D läuft über den self-hosted Atlas) und deshalb nicht
 * vendored. Diese Route proxied NICHTS Externes mehr: sie liefert nur eine
 * ggf. lokal vendored Kopie unter public/map/gtadb/elevation.bin aus und
 * antwortet sonst ehrlich mit 404. Harte Regel Dustin, 22.12.2026.
 */
export async function GET() {
  try {
    const file = await readFile(
      join(process.cwd(), "public", "map", "gtadb", "elevation.bin")
    );
    return new Response(new Uint8Array(file), {
      status: 200,
      headers: {
        "Content-Type": "application/octet-stream",
        "Cache-Control": "public, max-age=86400, s-maxage=604800, stale-while-revalidate=2592000",
        "X-Map-Data-Source": "GTADB / CC BY 4.0 / self-hosted"
      }
    });
  } catch {
    return new Response("Elevation data is not vendored on this domain yet", {
      status: 404,
      headers: { "Cache-Control": "public, max-age=60" }
    });
  }
}
