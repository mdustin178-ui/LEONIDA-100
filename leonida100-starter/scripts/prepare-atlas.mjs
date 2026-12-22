import { createWriteStream } from "node:fs";
import { mkdir, readFile, rm, cp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn } from "node:child_process";
import { pipeline } from "node:stream/promises";
import { Readable } from "node:stream";
import { x as extract } from "tar";

const ATLAS_COMMIT = "1929fd5b78842ea3a9272a07bd2b4bdfa3be57ab";
const ATLAS_ARCHIVE_URL = `https://codeload.github.com/lmdatech/gta6-leonida-atlas/tar.gz/${ATLAS_COMMIT}`;
const ROOT = process.cwd();
const WORK = join(tmpdir(), `leonida-atlas-${ATLAS_COMMIT.slice(0, 8)}`);
const SOURCE = join(WORK, "source");
const ARCHIVE = join(WORK, "atlas.tar.gz");
const DIST = join(SOURCE, "dist");
const OUTPUT = join(ROOT, "public", "atlas");

function run(command, args, cwd, extraEnv = {}) {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(command, args, {
      cwd,
      env: { ...process.env, ...extraEnv, ATLAS_BASE_PATH: "/atlas/" },
      stdio: "inherit"
    });
    child.on("error", reject);
    child.on("exit", (code) => {
      if (code === 0) resolvePromise();
      else reject(new Error(`${command} ${args.join(" ")} exited with code ${code}`));
    });
  });
}

function patchExactly(source, before, after, label) {
  const count = source.split(before).length - 1;
  if (count !== 1) {
    throw new Error(`Atlas source patch mismatch (${label}): expected one match, found ${count}. Pinned source changed?`);
  }
  return source.replace(before, after);
}

async function patchFile(relativePath, patches) {
  const path = join(SOURCE, relativePath);
  let content = await readFile(path, "utf8");
  for (const [before, after, label] of patches) content = patchExactly(content, before, after, label);
  await writeFile(path, content);
}



async function removeOutboundLinks(relativePath) {
  const path = join(SOURCE, relativePath);
  let content = await readFile(path, "utf8");
  // Convert all links that open another site, or point directly to an external URL, into plain text.
  content = content.replace(
    /<a\b(?=[^>]*\btarget=["']_blank["'])[^>]*>([\s\S]*?)<\/a>/gi,
    "<span>$1</span>"
  );
  content = content.replace(
    /<a\b(?=[^>]*\bhref=["']https?:\/\/)[^>]*>([\s\S]*?)<\/a>/gi,
    "<span>$1</span>"
  );
  await writeFile(path, content);
}
async function main() {
  await rm(WORK, { recursive: true, force: true });
  await mkdir(SOURCE, { recursive: true });

  console.log(`[LEONIDA] Downloading Leonida Atlas source at ${ATLAS_COMMIT} …`);
  const response = await fetch(ATLAS_ARCHIVE_URL, { headers: { "User-Agent": "LEONIDA-100/1.0 Atlas build" } });
  if (!response.ok || !response.body) throw new Error(`Could not download Leonida Atlas: HTTP ${response.status}`);
  await pipeline(Readable.fromWeb(response.body), createWriteStream(ARCHIVE));

  const roots = ["src", "public", "scripts/finalize-build.mjs", "index.html", "package.json", "pnpm-lock.yaml", "pnpm-workspace.yaml", "tsconfig.json", "vite.config.ts", "LICENSE", "NOTICE", "THIRD_PARTY_LICENSES.md"];
  await extract({
    file: ARCHIVE, cwd: SOURCE, strip: 1,
    filter: (entry) => {
      const normalized = entry.replace(/^\.\//, "").replace(/^[^/]+\//, "");
      return roots.some(root => normalized === root || normalized.startsWith(root + "/"));
    }
  });

  // GitHub source archives can omit root legal files from their export. Fetch these
  // notices from the exact pinned commit so every distributed asset keeps its license.
  for (const filename of ["LICENSE", "NOTICE", "THIRD_PARTY_LICENSES.md"]) {
    const legalResponse = await fetch(
      `https://raw.githubusercontent.com/lmdatech/gta6-leonida-atlas/${ATLAS_COMMIT}/${filename}`,
      { headers: { "User-Agent": "LEONIDA-100/1.0 Atlas license sync" } }
    );
    if (!legalResponse.ok) {
      throw new Error(`Could not retrieve pinned Atlas legal file ${filename}: HTTP ${legalResponse.status}`);
    }
    await writeFile(join(SOURCE, filename), await legalResponse.text());
  }

  // Remove the optional analytics iframe entirely. Map and 3D data remain local.
  await patchFile("src/main.tsx", [
    ["import { initializeAnalytics } from './app/analytics';\n", "", "analytics import"],
    ["import { AnalyticsConsent } from './app/AnalyticsConsent';\n", "", "analytics consent import"],
    ["initializeAnalytics(import.meta.env.VITE_ANALYTICS_ID);\n", "", "analytics initialization"],
    ["      <AnalyticsConsent />\n", "", "analytics consent component"]
  ]);

  await patchFile("src/app/App.tsx", [
    [
      `  const goMap = useCallback(() => {
    history.pushState({}, '', import.meta.env.BASE_URL);
    setRoute(resolveRoute(location.pathname, location.search));
  }, []);`,
      `  const goMap = useCallback(() => {
    location.assign("/");
  }, []);`,
      "return to LEONIDA navigation"
    ],
    [
      '<div className="map-actions">',
      `<div className="map-actions">
            <button className="button leonida-home-button" onClick={() => location.assign("/")}>
              <span>LEONIDA 100%</span>
            </button>`,
      "LEONIDA home control"
    ]
  ]);

  await patchFile("src/features/explorer/ExplorerView.tsx", [
    ["Back to atlas", "Back to LEONIDA 100%", "3D explorer exit label"]
  ]);
  await patchFile("src/features/explorer/public-path.ts", [
    ["return `${publicPath('', base)}?${query}`;", "return `${publicPath('index.html', base)}?${query}`;", "static index route"]
  ]);
  await patchFile("src/app/Sidebar.tsx", [
    ["All places", "Alle Orte", "category all"],
    ["Regions", "Regionen", "category regions"],
    ["Landmarks", "Sehenswürdigkeiten", "category landmarks"],
    ["Nature", "Natur", "category nature"],
    ["Transport", "Verkehr", "category transport"],
    ["Businesses", "Geschäfte", "category businesses"],
    ["name: 'Personal'", "name: 'Eigene Marker'", "category personal"],
    ["Personal marker", "Eigener Marker", "personal marker description"],
    ["Choose what appears on the map. Layers at the top draw above the others.", "Wähle, was auf der Karte angezeigt wird. Obere Ebenen liegen über den unteren.", "layer introduction"],
    ["Browse categories", "Kategorien", "category label"],
    ["Favorites", "Favoriten", "favorites filter"],
    ["All evidence", "Alle Nachweise", "evidence all"],
    ["Named entries", "Benannte Orte", "evidence named"],
    ["Uncertain entries", "Unsichere Hinweise", "evidence uncertain"],
    ["Reset filters", "Filter zurücksetzen", "reset filters"],
    ["Loading the public catalogue…", "Öffentlicher Ortskatalog wird geladen …", "catalog loading"],
    ['placeholder="Search places, regions, tags"', 'placeholder="Orte, Regionen oder Tags suchen"', "search placeholder"],
    ['aria-label="Search places, regions, tags"', 'aria-label="Orte, Regionen oder Tags suchen"', "search accessibility label"],
    ["name: 'Explore', icon: Compass", "name: 'Erkunden', icon: Compass", "tab explore"],
    ["name: 'Layers', icon: Layers", "name: 'Ebenen', icon: Layers", "tab layers"],
    ["name: 'Saved', icon: Bookmark", "name: 'Gespeichert', icon: Bookmark", "tab saved"],
    ["\n            Settings\n", "\n            Einstellungen\n", "settings"]
  ]);
  await patchFile("index.html", [
    ['<html lang="en">', '<html lang="de">', "document language"],
    ["Leonida Atlas — Explore your Leonida", "LEONIDA 100% — Leonida Atlas", "document title"]
  ]);

  await patchFile("src/features/project/ProjectPage.tsx", [
    ['import { AnalyticsPreferences } from "../../app/AnalyticsConsent";\n', "", "remove unused analytics preferences import"],
    ["      <AnalyticsPreferences />\n", "", "remove analytics preferences UI"]
  ]);

  for (const relativePath of [
    "src/features/explorer/ExplorerView.tsx",
    "src/features/map/MapView.tsx",
    "src/features/library/PlaceDetails.tsx",
    "src/features/library/RegionalResearch.tsx",
    "src/features/project/ProjectPage.tsx"
  ]) {
    await removeOutboundLinks(relativePath);
  }

  const brandCss = `
:root{--surface:#101522;--surface-raised:#1a2030;--accent:#ff66b7;--muted:#a9b0c5;--border:#343951;--danger:#ffadac}
.brand-header p{color:#69e8dc}
.map-topbar .button.leonida-home-button{border-color:#a34a87;color:#ffd0ea}
.map-topbar .button.leonida-home-button:hover{background:#34213d;border-color:#ff66b7}
.explorer-toolbar h1{color:#fff}
.explorer-kicker{color:#69e8dc}
.explorer-footer a{color:#69e8dc}
`;
  await writeFile(join(SOURCE, "src/app/leonida-brand.css"), brandCss);
  await patchFile("src/main.tsx", [
    ["import './app/atlas.css';\n", "import './app/atlas.css';\nimport './app/leonida-brand.css';\n", "LEONIDA brand stylesheet"]
  ]);

  console.log("[LEONIDA] Installing the Atlas's pinned dependencies …");
  await run("npx", ["--yes", "pnpm@10", "install", "--frozen-lockfile"], SOURCE);
  console.log("[LEONIDA] Building the same-origin Atlas 2D/3D application …");
  await run("npx", ["--yes", "pnpm@10", "run", "build"], SOURCE);

  await cp(DIST, OUTPUT, { recursive: true });
  // Harte Regel: alles intern. Die optionale Analytics-Seite des Atlas
  // (externes Google-Tag-Skript) wird nicht mit ausgeliefert.
  await rm(join(OUTPUT, "analytics.html"), { force: true });
  await rm(join(OUTPUT, "analytics-bootstrap.js"), { force: true });
  await cp(join(SOURCE, "LICENSE"), join(OUTPUT, "LICENSE"));
  await cp(join(SOURCE, "NOTICE"), join(OUTPUT, "NOTICE"));
  await cp(join(SOURCE, "THIRD_PARTY_LICENSES.md"), join(OUTPUT, "THIRD_PARTY_LICENSES.md"));

  let html = await readFile(join(OUTPUT, "index.html"), "utf8");
  if (!html.includes("/atlas/assets/")) throw new Error("Atlas build did not produce expected same-origin asset URLs.");
  // Map-Core-Datenbrücke: Atlas 2D/3D erhalten dieselbe LEONIDA-Datenbasis
  // (403/374/Found-State) von der eigenen Domain, siehe public/leonida-bridge.js.
  if (!html.includes("leonida-bridge")) {
    html = html.replace("</body>", '<script src="/leonida-bridge.js" defer></script></body>');
    await writeFile(join(OUTPUT, "index.html"), html);
  }
  console.log("[LEONIDA] Atlas built into public/atlas. Runtime map files ship from this domain.");
  await rm(WORK, { recursive: true, force: true });
}
main().catch((error) => { console.error("[LEONIDA] Atlas preparation failed:", error); process.exitCode = 1; });
