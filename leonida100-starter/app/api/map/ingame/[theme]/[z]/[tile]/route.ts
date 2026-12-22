import { readFile } from "node:fs/promises";
import { join } from "node:path";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Self-hosted Ingame-Tiles: ausgeliefert wird ausschließlich die zur
 * Build-Zeit vendored Kopie unter public/map/ingame/day/ (Open GTA 6 Map,
 * CC BY 4.0, siehe scripts/prepare-map.mjs). Kein externer Tile-Server,
 * kein Proxy, kein Hotlink zur Laufzeit (harte Regel Dustin, 22.12.2026).
 * Der Client lädt Tiles direkt als statische Dateien unter /map/…;
 * diese Route bleibt als interner, gleicher Pfad für Kompatibilität.
 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ theme: string; z: string; tile: string }> }
) {
  const { theme, z, tile } = await context.params;
  const zoom = Number(z);
  const match = /^(\d+),(\d+),(\d+)\.webp$/.exec(tile ?? "");
  if (
    theme !== "day" ||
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
      join(process.cwd(), "public", "map", "ingame", "day", String(zoom), tile)
    );
    return new Response(new Uint8Array(file), {
      status: 200,
      headers: {
        "Content-Type": "image/webp",
        "Cache-Control": "public, max-age=86400, s-maxage=604800, stale-while-revalidate=2592000",
        "X-Map-Data-Source": "Open GTA 6 Map (fbritoferreira) / CC BY 4.0 / self-hosted"
      }
    });
  } catch {
    return new Response("Ingame map tile not vendored on this domain", {
      status: 404,
      headers: { "Cache-Control": "public, max-age=60" }
    });
  }
}
