/**
 * Eigene Farbpaletten für die internen Karten-Tiles (Open GTA 6 Map,
 * CC BY 4.0, self-hosted). Nur Stilreferenz an Dustins Referenzbildern:
 * Es werden keine Rockstar-/Fan-Bilder kopiert oder eingebettet, sondern
 * die eigenen Tiles per Canvas-Pixel-Remapping umgefärbt.
 *
 * Ausgangsfarben der Tiles (Stichprobe 25.12.2026):
 * Ozean petrol ~#005090, Land creme/beige ~#f0e0d0, Stadt lavendel ~#e0e0f0,
 * Straßen nahezu Weiß.
 */

export type MapPaletteStyle = "ingame" | "satellite";

type Rgb = [number, number, number];

const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
  clamp(a[0] + (b[0] - a[0]) * t),
  clamp(a[1] + (b[1] - a[1]) * t),
  clamp(a[2] + (b[2] - a[2]) * t),
];

/** Deterministisches Rauschen für Textur/Relief, intern generiert. */
function noise(x: number, y: number, seed: number): number {
  let h = (x * 374761393 + y * 668265263 + seed * 974634211) | 0;
  h = (h ^ (h >> 13)) | 0;
  h = Math.imul(h, 1274126177);
  return (((h ^ (h >> 16)) >>> 0) % 1000) / 1000;
}

export type TilePixelKind = "water" | "shallow" | "city" | "land" | "sand" | "road" | "dark";

/** Klassifiziert einen Tile-Pixel anhand der Ausgangsfarben. */
export function classifyTilePixel(r: number, g: number, b: number): TilePixelKind {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  // Straßen/Wege: nahezu Weiß, geringe Sättigung.
  if (lum > 238 && max - min < 18) return "road";
  // Wasser: Blau klar dominant (Ozean petrol, Flüsse/Seen).
  if (b > r + 28 && b >= g - 6) return lum > 92 ? "shallow" : "water";
  if (g > r + 18 && b > r + 18) return "shallow";
  // Stadt: lavendel/grau, Blau >= Rot, hell, wenig Sättigung.
  if (b >= r - 4 && lum > 168 && max - min < 52) return "city";
  // Sand/Strand: gelblich, Rot und Grün hoch, Blau deutlich tiefer.
  if (r > 205 && g > 165 && r - b > 62) return "sand";
  if (lum < 72) return "dark";
  return "land";
}

/**
 * Färbt einen Pixel in die Zielpalette um.
 * ingame: Vice-City-Poster-Look (kräftiges Türkis, sattes Grün,
 * helles Rosa-Grau in der Stadt, weiße Straßen; Kontrast so, dass
 * Straßen, Labels und Icons klar erkennbar bleiben). satellite: stilisierte Satelliten-Palette aus denselben
 * eigenen Kartendaten (tiefblauer Ozean, türkise Riffe, Vegetationsgrün
 * mit Textur, graue Stadt, Sandstrände) – keine echten Satellitenbilder.
 */
export function remapTilePixel(
  r: number, g: number, b: number,
  style: MapPaletteStyle,
  x = 0, y = 0, seed = 0,
): Rgb {
  const kind = classifyTilePixel(r, g, b);
  const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  const n = noise(x, y, seed);
  const n2 = noise(x >> 3, y >> 3, seed + 7);

  if (style === "ingame") {
    switch (kind) {
      case "water": return mix([0, 104, 164], [0, 168, 196], lum * 1.6);
      case "shallow": return mix([24, 204, 198], [128, 238, 218], Math.min(1, lum));
      case "city": {
        // Helles Rosa-Grau (Vice-City-Akzent, dezent), dunkler als die
        // weißen Straßen, damit das Straßennetz erkennbar bleibt.
        const v = 186 + n2 * 30;
        return [clamp(v + 14), clamp(v), clamp(v + 10)];
      }
      case "sand": return mix([238, 224, 168], [250, 240, 196], n2);
      case "road": return [252, 252, 250];
      case "dark": return mix([24, 92, 52], [36, 118, 64], n2);
      default: {
        // Land: Grün-Abstufungen mit Relief-Wirkung über Helligkeit+Rauschen.
        const t = Math.max(0, Math.min(1, (lum - 0.55) * 1.9 + (n2 - 0.5) * 0.35));
        const base = mix([26, 132, 64], [112, 196, 96], t);
        const relief = 0.92 + n * 0.16;
        return [clamp(base[0] * relief), clamp(base[1] * relief), clamp(base[2] * relief)];
      }
    }
  }

  // satellite
  switch (kind) {
    case "water": return mix([4, 42, 84], [8, 84, 128], lum * 1.7 + n2 * 0.12);
    case "shallow": return mix([16, 150, 158], [64, 214, 196], Math.min(1, lum + n2 * 0.15));
    case "city": {
      const v = 118 + n * 46 + n2 * 22;
      return [clamp(v), clamp(v + 2), clamp(v + 5)];
    }
    case "sand": return mix([222, 200, 148], [242, 226, 182], n2);
    case "road": return [196, 198, 200];
    case "dark": return mix([38, 52, 36], [64, 74, 48], n2);
    default: {
      const t = Math.max(0, Math.min(1, (lum - 0.5) * 1.7 + (n2 - 0.5) * 0.5));
      const base = mix([28, 84, 38], [96, 150, 66], t);
      const texture = 0.82 + n * 0.36;
      return [clamp(base[0] * texture), clamp(base[1] * texture), clamp(base[2] * texture)];
    }
  }
}

/**
 * Färbt ein geladenes Tile in ein eigenes Canvas um (gecacht vom Aufrufer).
 * Gibt null zurück, wenn Canvas/ImageData nicht verfügbar ist (Fallback:
 * Original-Tile zeichnen).
 */
export function remapTileImage(
  image: HTMLImageElement,
  style: MapPaletteStyle,
  seed: number,
): HTMLCanvasElement | null {
  try {
    const w = image.naturalWidth || 256;
    const h = image.naturalHeight || 256;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(image, 0, 0);
    const data = ctx.getImageData(0, 0, w, h);
    const px = data.data;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        if (px[i + 3] === 0) continue;
        const [nr, ng, nb] = remapTilePixel(px[i], px[i + 1], px[i + 2], style, x, y, seed);
        px[i] = nr; px[i + 1] = ng; px[i + 2] = nb;
      }
    }
    ctx.putImageData(data, 0, 0);
    return canvas;
  } catch {
    return null;
  }
}
