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

/**
 * Weiches Wert-Rauschen (Spec v1.0): bilineare Interpolation über ein
 * grobes Hash-Gitter plus feinere Oktaven. Erzeugt Relief, Vegetations-
 * flecken und Ozean-Tiefenstruktur wie auf einer gedruckten Poster-Karte
 * statt körnigem Pixelrauschen oder flachen Farbflächen.
 */
function smoothNoise(x: number, y: number, seed: number, cell: number): number {
  const gx = x / cell, gy = y / cell;
  const x0 = Math.floor(gx), y0 = Math.floor(gy);
  const fx = gx - x0, fy = gy - y0;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = noise(x0, y0, seed), b = noise(x0 + 1, y0, seed);
  const c = noise(x0, y0 + 1, seed), d = noise(x0 + 1, y0 + 1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
function reliefNoise(x: number, y: number, seed: number): number {
  return smoothNoise(x, y, seed, 96) * 0.5
    + smoothNoise(x, y, seed + 11, 40) * 0.32
    + smoothNoise(x, y, seed + 23, 15) * 0.18;
}
/** Mehrstufiger Farbverlauf über Stützpunkte (Poster-Abstufungen). */
function ramp(stops: Rgb[], t: number): Rgb {
  const c = Math.max(0, Math.min(0.9999, t));
  const i = Math.floor(c * (stops.length - 1));
  return mix(stops[i], stops[i + 1], c * (stops.length - 1) - i);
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
    // Spec v1.0 Poster: leuchtend türkiser Ozean mit Tiefenbändern,
    // sattes natürliches Grün mit Relief, grau/hellgraue Städte klar
    // abgegrenzt, weiße abgestufte Straßen, keine Neon-Effekte.
    const relief = reliefNoise(x, y, seed);
    switch (kind) {
      case "water": {
        // Tiefenstruktur: Verlauf + dezente Konturbänder wie Bathymetrie.
        const depth = Math.max(0, Math.min(1, lum * 1.9 + (relief - 0.5) * 0.55));
        // Boss 25.12.: Wasser außen/tief etwas dunkler, Flachwasser hell.
        const base = ramp([[0, 74, 130], [0, 104, 156], [0, 132, 176], [20, 168, 192]], depth);
        const band = Math.abs(((depth * 7) % 1) - 0.5);
        const contour = band > 0.44 ? 1.07 : 1;
        return [clamp(base[0] * contour), clamp(base[1] * contour), clamp(base[2] * contour)];
      }
      case "shallow": {
        const t = Math.max(0, Math.min(1, lum * 0.85 + (relief - 0.5) * 0.4));
        return ramp([[32, 198, 196], [92, 224, 208], [158, 240, 220]], t);
      }
      case "city": {
        // Hellgrau mit feiner Blockstruktur, klar vom Grün abgegrenzt,
        // dunkler als weiße Straßen.
        const block = smoothNoise(x, y, seed + 31, 9);
        const v = 188 + block * 26 + (relief - 0.5) * 14;
        return [clamp(v + 6), clamp(v + 4), clamp(v + 12)];
      }
      case "sand": return ramp([[232, 216, 160], [246, 236, 192]], relief);
      case "road": return [252, 252, 250];
      case "dark": return ramp([[22, 78, 46], [38, 106, 58]], relief);
      default: {
        // Land: Wald -> Wiese -> helles Tiefland, Relief über weiches
        // Rauschen + Ausgangshelligkeit, natürlich statt Neon.
        const t = Math.max(0, Math.min(1, (lum - 0.5) * 1.55 + (relief - 0.5) * 0.85));
        const base = ramp([[30, 104, 56], [52, 138, 66], [86, 168, 80], [112, 196, 96]], t);
        const shade = 0.94 + relief * 0.12;
        return [clamp(base[0] * shade), clamp(base[1] * shade), clamp(base[2] * shade)];
      }
    }
  }

  // satellite: gleiche Logik, stilisiert aus eigenen Tiles
  const sRelief = reliefNoise(x, y, seed + 41);
  switch (kind) {
    case "water": return ramp([[4, 42, 84], [6, 66, 108], [10, 96, 136]], Math.max(0, Math.min(1, lum * 1.7 + (sRelief - 0.5) * 0.5)));
    case "shallow": return ramp([[16, 150, 158], [64, 214, 196]], Math.min(1, lum + (sRelief - 0.5) * 0.35));
    case "city": {
      const v = 118 + n * 46 + n2 * 22;
      return [clamp(v), clamp(v + 2), clamp(v + 5)];
    }
    case "sand": return mix([222, 200, 148], [242, 226, 182], n2);
    case "road": return [196, 198, 200];
    case "dark": return mix([38, 52, 36], [64, 74, 48], n2);
    default: {
      const t = Math.max(0, Math.min(1, (lum - 0.5) * 1.6 + (sRelief - 0.5) * 0.9));
      const base = ramp([[26, 76, 34], [52, 112, 46], [96, 150, 66]], t);
      const texture = 0.86 + sRelief * 0.28 + n * 0.08;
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
    const orig = new Uint8ClampedArray(px);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        if (px[i + 3] === 0) continue;
        const [nr, ng, nb] = remapTilePixel(px[i], px[i + 1], px[i + 2], style, x, y, seed);
        px[i] = nr; px[i + 1] = ng; px[i + 2] = nb;
      }
    }
    // Kanten-Pass (Spec v1.0): helle Küstenlinie Wasser/Land und feine
    // Stadt-/Straßenkanten aus der Klassifikation, damit Küsten, Inseln
    // und Stadtgrenzen wie auf dem Poster klar lesbar sind.
    const kinds = new Uint8Array(w * h);
    for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
      const i = (yy * w + xx) * 4;
      kinds[yy * w + xx] = px[i + 3] === 0 ? 255 : "water shallow city land sand road dark".split(" ").indexOf(classifyTilePixel(orig[i], orig[i + 1], orig[i + 2]));
    }
    for (let yy = 1; yy < h - 1; yy++) for (let xx = 1; xx < w - 1; xx++) {
      const k = kinds[yy * w + xx];
      if (k === 255) continue;
      const right = kinds[yy * w + xx + 1], down = kinds[(yy + 1) * w + xx];
      const i = (yy * w + xx) * 4;
      const isWater = k <= 1, neighborWater = right <= 1 || down <= 1;
      if (isWater !== neighborWater && k !== 5) {
        // Küste: auf Wasserseite helles Türkis-Weiß, auf Landseite Sandrand
        if (isWater) { px[i] = clamp(px[i] * 0.55 + 150); px[i + 1] = clamp(px[i + 1] * 0.6 + 110); px[i + 2] = clamp(px[i + 2] * 0.6 + 105); }
        else if (style === "ingame") { px[i] = clamp(px[i] * 0.7 + 72); px[i + 1] = clamp(px[i + 1] * 0.7 + 64); px[i + 2] = clamp(px[i + 2] * 0.7 + 42); }
      } else if (k === 2 && (right === 3 || down === 3)) {
        px[i] = clamp(px[i] * 0.88); px[i + 1] = clamp(px[i + 1] * 0.88); px[i + 2] = clamp(px[i + 2] * 0.9);
      }
    }
    ctx.putImageData(data, 0, 0);
    return canvas;
  } catch {
    return null;
  }
}
