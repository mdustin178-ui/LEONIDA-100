export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_TILESETS = new Set(["yanis,18", "satellite,1", "day", "gtadb,1", "terrain", "roadmap", "hybrid", "radar", "cyber,1"]);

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
    !ALLOWED_TILESETS.has(tileSet) ||
    !Number.isInteger(zoom) ||
    zoom < 0 ||
    zoom > 7 ||
    !match ||
    Number(match[1]) !== zoom
  ) {
    return new Response("Unsupported map tile", { status: 400 });
  }

  const upstreamUrl = `https://maps.gtadb.org/tiles/${version}/${encodeURIComponent(tileSet)}/${zoom}/${filename}`;
  try {
    const upstream = await fetch(upstreamUrl, {
      headers: { "User-Agent": "LEONIDA-100/1.0 map tile proxy" },
      next: { revalidate: 604800 }
    });
    if (!upstream.ok || !upstream.body) {
      return new Response("Map tile unavailable", {
        status: upstream.status || 502,
        headers: { "Cache-Control": "public, max-age=60" }
      });
    }
    return new Response(upstream.body, {
      status: 200,
      headers: {
        "Content-Type": "image/jpeg",
        "Cache-Control": "public, max-age=86400, s-maxage=604800, stale-while-revalidate=2592000",
        "X-Map-Data-Source": "GTADB / CC BY 4.0"
      }
    });
  } catch {
    return new Response("Map tile source temporarily unavailable", { status: 502 });
  }
}
