export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Pinned public GTADB tile snapshot (Yanis V18), used by the in-page 3D terrain renderer.
const GTADB_TILE_REVISION = "4beb4eacc14e39f1e955a44f96e1704be2e3f145";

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
  const match = /^(\\d+),(\\d+),(\\d+)\\.jpg$/.exec(filename ?? "");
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

  const upstreamUrl = `https://raw.githubusercontent.com/rolux/gtadb.org/${GTADB_TILE_REVISION}/maps/tiles/6/yanis,18/${zoom}/${filename}`;
  try {
    const upstream = await fetch(upstreamUrl, {
      headers: { "User-Agent": "LEONIDA-100/1.0 map tile proxy" },
      next: { revalidate: 604800 }
    });
    if (!upstream.ok || !upstream.body) {
      return new Response("3D map tile unavailable", {
        status: upstream.status || 502,
        headers: { "Cache-Control": "public, max-age=60" }
      });
    }
    return new Response(upstream.body, {
      status: 200,
      headers: {
        "Content-Type": "image/jpeg",
        "Cache-Control": "public, max-age=86400, s-maxage=604800, stale-while-revalidate=2592000",
        "X-Map-Data-Source": "GTADB Yanis V18 / CC BY 4.0",
        "X-Map-Data-Revision": GTADB_TILE_REVISION
      }
    });
  } catch {
    return new Response("3D map tile source temporarily unavailable", { status: 502 });
  }
}
