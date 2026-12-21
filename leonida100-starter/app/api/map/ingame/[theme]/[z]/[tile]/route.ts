export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ theme: string; z: string; tile: string }> }
) {
  const { theme, z, tile } = await context.params;
  const zoom = Number(z);
  const match = /^(\d+),(\d+),(\d+)\.webp$/.exec(tile ?? "");
  if (
    !["day", "night"].includes(theme) ||
    !Number.isInteger(zoom) ||
    zoom < 0 ||
    zoom > 5 ||
    !match ||
    Number(match[1]) !== zoom
  ) {
    return new Response("Unsupported map tile", { status: 400 });
  }

  const upstreamUrl = `https://gta6.fbritoferreira.com/tiles/${theme}/${zoom}/${tile}`;
  try {
    const upstream = await fetch(upstreamUrl, {
      headers: { "User-Agent": "LEONIDA-100/1.0 map tile proxy" },
      next: { revalidate: 604800 }
    });
    if (!upstream.ok || !upstream.body) {
      return new Response("Ingame map tile unavailable", {
        status: upstream.status || 502,
        headers: { "Cache-Control": "public, max-age=60" }
      });
    }
    return new Response(upstream.body, {
      status: 200,
      headers: {
        "Content-Type": "image/webp",
        "Cache-Control": "public, max-age=86400, s-maxage=604800, stale-while-revalidate=2592000",
        "X-Map-Data-Source": "Open GTA 6 Map / CC BY 4.0"
      }
    });
  } catch {
    return new Response("Ingame map tile source temporarily unavailable", { status: 502 });
  }
}
