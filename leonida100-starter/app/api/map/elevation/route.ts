export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const upstream = await fetch("https://api.gtadb.org/data/6/elevation.bin", {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; LEONIDA-100/1.0)",
        "Accept": "application/octet-stream,*/*",
        "Origin": "https://map.gtadb.org",
        "Referer": "https://map.gtadb.org/"
      },
      next: { revalidate: 604800 }
    });
    if (!upstream.ok || !upstream.body) {
      return new Response("Terrain data unavailable", { status: upstream.status || 502 });
    }
    return new Response(upstream.body, {
      status: 200,
      headers: {
        "Content-Type": "application/octet-stream",
        "Cache-Control": "public, max-age=86400, s-maxage=604800, stale-while-revalidate=2592000",
        "X-Map-Data-Source": "GTADB / CC BY 4.0"
      }
    });
  } catch {
    return new Response("Terrain data source temporarily unavailable", { status: 502 });
  }
}
