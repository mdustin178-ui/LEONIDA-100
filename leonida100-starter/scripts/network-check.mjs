// Netzwerk-Check (Blocker 3): keine externen Requests aus Atlas/3D/Client.
// Scannt ausgelieferte Atlas-Dateien und Client-/Server-Code auf externe
// URLs in ladefähigen Kontexten (src/href/fetch/import). Reine Beleg-Links
// in Datenfeldern (sourceUrl) werden nicht geladen und sind ausgenommen.
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";

const root = process.cwd();
const findings = [];
// Ladefähige Kontexte; reine Anker-Links (z. B. Leaflet-Attribution) laden nichts.
const loadPattern = /src\s*=\s*["']https?:\/\/|<link[^>]+href\s*=\s*["']https?:\/\/|fetch\(\s*["'`]https?:\/\/|url\(\s*["']?https?:\/\/|from\s+["']https?:\/\//g;

function scan(dir, exts) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    const stat = statSync(path);
    if (stat.isDirectory()) { scan(path, exts); continue; }
    if (!exts.some(ext => name.endsWith(ext))) continue;
    const text = readFileSync(path, "utf8");
    for (const match of text.matchAll(loadPattern)) {
      findings.push({ file: relative(root, path), match: match[0].slice(0, 80) });
    }
  }
}
scan(join(root, "public", "atlas"), [".html", ".js", ".css"]);
scan(join(root, "app"), [".tsx", ".ts", ".css"]);
scan(join(root, "lib"), [".ts"]);
const bridge = readFileSync(join(root, "public", "leonida-bridge.js"), "utf8");
if (/https?:\/\//.test(bridge)) findings.push({ file: "public/leonida-bridge.js", match: "external-url" });

const report = {
  checkedAt: new Date().toISOString(),
  scope: ["public/atlas/**", "app/**", "lib/**", "public/leonida-bridge.js"],
  externalLoadFindings: findings,
  ok: findings.length === 0,
};
writeFileSync(join(root, "third-party", "network-check.json"), JSON.stringify(report, null, 2) + "\n");
console.log(`Netzwerk-Check: ${findings.length} externe Lade-URLs gefunden`);
for (const f of findings) console.log("FUND", f.file, f.match);
process.exit(findings.length ? 1 : 0);
