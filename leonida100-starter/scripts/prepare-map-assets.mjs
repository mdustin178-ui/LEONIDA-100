import { mkdir, writeFile, stat } from "node:fs/promises";
import { dirname, join } from "node:path";

const target = join(process.cwd(), "public", "map-data", "elevation.bin");
const expectedBytes = 1485 * 1997 * 2;

async function exists(path) {
  try {
    const info = await stat(path);
    return info.size === expectedBytes;
  } catch {
    return false;
  }
}

async function main() {
  if (await exists(target)) {
    console.log("[LEONIDA map] Terrain elevation data already prepared.");
    return;
  }
  await mkdir(dirname(target), { recursive: true });
  const response = await fetch("https://api.gtadb.org/data/6/elevation.bin", {
    headers: {
      "User-Agent": "Mozilla/5.0 (compatible; LEONIDA-100/1.0)",
      "Accept": "application/octet-stream,*/*",
      "Origin": "https://map.gtadb.org",
      "Referer": "https://map.gtadb.org/"
    }
  });
  if (!response.ok) {
    throw new Error(`Could not download GTADB terrain data: HTTP ${response.status}`);
  }
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.byteLength !== expectedBytes) {
    throw new Error(`Unexpected terrain data size: ${bytes.byteLength} bytes`);
  }
  await writeFile(target, bytes);
  console.log(`[LEONIDA map] Prepared ${bytes.byteLength.toLocaleString("en-US")} bytes of terrain elevation data.`);
}

main().catch((error) => {
  console.warn("[LEONIDA map] Could not prepare the local terrain file. The 3D view will use the same-origin fallback route.", error);
});
