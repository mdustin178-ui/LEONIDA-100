import { mkdir, writeFile, stat } from "node:fs/promises";
import { dirname, join } from "node:path";

/**
 * Self-Hosting der Ingame-Karten-Tiles (harte Regel Dustin, 22.12.2026:
 * alles intern auf der Seite, nichts Externes mapmäßig).
 *
 * Die Tiles werden zur Build-Zeit aus einer gepinnten, lizenzierten Quelle
 * in public/map/ vendored und danach ausschließlich über die eigene Domain
 * ausgeliefert (/map/ingame/day/…). Zur Laufzeit gibt es keine externen
 * Tile-Server, Hotlinks oder Proxys mehr. Gleiches Muster wie der Atlas
 * (scripts/prepare-atlas.mjs), der ebenfalls build-zeitig vendored wird.
 *
 * Quelle/Lizenz: Open GTA 6 Map (fbritoferreira), CC BY 4.0 – Daten, Tiles
 * und Originalmaterial dürfen mit Attribution weitergegeben und gehostet
 * werden. Attribution steht in der UI (Map Core) und die Lizenzdatei wird
 * nach public/map/licenses/ mit ausgeliefert.
 *
 * Umfang: Tag-Tiles Zoom 0–5, 8.993 Dateien, ca. 78,5 MiB (Stand Pin).
 * Nacht-Tiles (ca. 62,9 MiB) und GTADB-Yanis-Tiles/Elevation (ca. 48,6 MiB,
 * aktuell von keiner Ansicht genutzt) werden bewusst nicht vendored;
 * GTA-V-Style entsteht als eigener interner Style auf denselben Tiles.
 */
const INGAME_COMMIT = "be817862a3ce98f6c715cdf7f4272336ad81be74";
const INGAME_BASE = `https://raw.githubusercontent.com/fbritoferreira/gta6/${INGAME_COMMIT}/public/tiles/day`;
const LICENSE_URL = `https://raw.githubusercontent.com/fbritoferreira/gta6/${INGAME_COMMIT}/LICENSE`;
const ROOT = process.cwd();
const OUTPUT = join(ROOT, "public", "map", "ingame", "day");
const RANGES = {
  0: [0, 0, 3, 3],
  1: [1, 1, 6, 6],
  2: [2, 2, 12, 12],
  3: [5, 5, 25, 24],
  4: [10, 10, 51, 49],
  5: [20, 20, 103, 99],
};
const CONCURRENCY = 24;

function tileList() {
  const tiles = [];
  for (const [zText, [x0, y0, x1, y1]] of Object.entries(RANGES)) {
    const z = Number(zText);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) tiles.push({ z, x, y });
    }
  }
  return tiles;
}

async function exists(path) {
  try {
    const info = await stat(path);
    return info.size > 0 ? info.size : 0;
  } catch {
    return 0;
  }
}

async function download(url, path) {
  let lastError;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const response = await fetch(url, {
        headers: { "User-Agent": "LEONIDA-100/1.0 map vendoring (build time)" },
      });
      if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
      const buffer = Buffer.from(await response.arrayBuffer());
      await mkdir(dirname(path), { recursive: true });
      await writeFile(path, buffer);
      return buffer.length;
    } catch (error) {
      lastError = error;
      await new Promise(resolve => setTimeout(resolve, attempt * 1000));
    }
  }
  throw lastError;
}

async function main() {
  const tiles = tileList();
  console.log(`[LEONIDA] Vendoring ${tiles.length} Ingame map tiles (pin ${INGAME_COMMIT.slice(0, 8)}) into public/map …`);
  let done = 0;
  let downloaded = 0;
  const queue = [...tiles];
  async function worker() {
    let workerBytes = 0;
    while (queue.length) {
      const { z, x, y } = queue.pop();
      const name = `${z},${y},${x}.webp`;
      const path = join(OUTPUT, String(z), name);
      const existing = await exists(path);
      if (existing) {
        workerBytes += existing;
      } else {
        workerBytes += await download(`${INGAME_BASE}/${z}/${name}`, path);
        downloaded++;
      }
      done++;
      if (done % 1000 === 0) console.log(`[LEONIDA] Map tiles ${done}/${tiles.length} …`);
    }
    return workerBytes;
  }
  const bytes = (await Promise.all(Array.from({ length: CONCURRENCY }, worker)))
    .reduce((sum, value) => sum + value, 0);

  const licensePath = join(ROOT, "public", "map", "licenses", "open-gta6-map-LICENSE.txt");
  if (!(await exists(licensePath))) await download(LICENSE_URL, licensePath);

  const manifest = {
    source: "Open GTA 6 Map (fbritoferreira)",
    license: "CC BY 4.0",
    attribution: "Map data: Open GTA 6 Map (fbritoferreira) — CC BY 4.0",
    pinnedCommit: INGAME_COMMIT,
    theme: "day",
    zoomLevels: [0, 5],
    tileCount: tiles.length,
    totalBytes: bytes,
    vendoredAt: new Date().toISOString(),
    runtimePath: "/map/ingame/day/{z}/{z},{y},{x}.webp",
  };
  await writeFile(join(ROOT, "public", "map", "manifest.json"), JSON.stringify(manifest, null, 2));
  // Manifest + Lizenz zusätzlich getrackt ablegen (public/map ist gitignored),
  // damit Pin/Lizenz/Attribution im Repo nachvollziehbar bleiben.
  const trackedDir = join(ROOT, "third-party", "open-gta6-map");
  await mkdir(trackedDir, { recursive: true });
  await writeFile(join(trackedDir, "manifest.json"), JSON.stringify(manifest, null, 2));
  const { copyFile } = await import("node:fs/promises");
  await copyFile(licensePath, join(trackedDir, "LICENSE.txt"));
  console.log(`[LEONIDA] Map vendored: ${tiles.length} tiles, ${(bytes / 1048576).toFixed(1)} MiB (${downloaded} downloaded). Runtime serves tiles from this domain only.`);
}

main().catch(error => {
  console.error("[LEONIDA] Map preparation failed:", error);
  process.exitCode = 1;
});
