import { readFile } from "node:fs/promises";
import { join } from "node:path";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GTADB-Yanis-Tiles (CC BY 4.0, LICENSE-DATA im Quell-Repo) werden aktuell
 * von keiner Ansicht genutzt (3D läuft über den self-hosted Atlas) und
 * deshalb nicht vendored (8.830 Tiles, ca. 42,7 MiB). Diese Route proxied
 * NICHTS Externes mehr: sie liefert nur eine ggf. lokal vendored Kopie
 * unter public/map/gtadb/ aus und antwortet sonst ehrlich mit 404.
 * Harte Regel Dustin, 22.12.2026: alles intern, keine fremden Tile-Server.
 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ path: string[] }> }
) {
  const { path } = await context.params;
  if (!Array.isArray(path) || path.length !== 4) {
    return new Response("Invalid map tile path", { status: 400 });
  }

  const [version, tileSet, zoomText, filename] = path;
  const zoom = Number(zoomText);
  const match = /^(\d+),(\d+),(\d+)\.jpg$/.exec(filename ?? "");
  if (
    version !== "6" ||
    tileSet !== "yanis,18" ||
    !Number.isInteger(zoom) ||
    zoom < 0 ||
    zoom > 5 ||
    !match ||
    Number(match[1]) !== zoom
  ) {
    return new Response("Unsupported map tile", { status: 400 });
  }

  try {
    const file = await readFile(
      join(process.cwd(), "public", "map", "gtadb", "yanis18", String(zoom), filename)
    );
    return new Response(new Uint8Array(file), {
      status: 200,
      headers: {
        "Content-Type": "image/jpeg",
        "Cache-Control": "public, max-age=86400, s-maxage=604800, stale-while-revalidate=2592000",
        "X-Map-Data-Source": "GTA VI Map Tiles (CC BY 4.0) — GTADB / self-hosted"
      }
    });
  } catch {
    return new Response("GTADB tiles are not vendored on this domain yet", {
      status: 404,
      headers: { "Cache-Control": "public, max-age=60" }
    });
  }
}
