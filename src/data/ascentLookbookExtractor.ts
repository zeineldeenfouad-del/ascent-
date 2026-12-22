import type { GarmentColor } from '../types/studio';
import type { DesignCategory, PrintFinish } from './designs';

export interface Ascent40Spec {
  number: number;
  name: string;
  slug: string;
  styleTitle: string;
  collection: 'men' | 'women' | 'drop';
  category: Exclude<DesignCategory, 'all'>;
  finish: PrintFinish;
}

interface CropBox {
  num: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

const LOOKBOOK_MASTER_SRC =
  '/assets/aistudio/ASCENT_Streetwear_Design_Lookbook__1__6dadf1b3.webp';
const MONOCHROME_MASTER_SRC =
  '/assets/aistudio/Monochrome_Streetwear_Graphic_Collection_0a9ca3cb.webp';

/**
 * Exact 40 design catalog matching the 4 rows x 10 columns
 * in the user's ASCENT Lookbook sheet (01-20 Men's, 21-40 Women's).
 */
export const ASCENT_40_SPECS: Ascent40Spec[] = [
  // Row 1: Men's 01-10
  { number: 1, name: 'ASCENT Brush 2025', slug: 'ascent-brush-2025', styleTitle: 'Luxury Brush Typography', collection: 'men', category: 'typography', finish: 'embossed' },
  { number: 2, name: 'Higher Together Peak', slug: 'higher-together-peak', styleTitle: 'Mountain Emblem Graphic', collection: 'men', category: 'street', finish: 'embossed' },
  { number: 3, name: 'Crowned Lion Crest', slug: 'crowned-lion-crest', styleTitle: 'Royal Gold & Ink Symbolism', collection: 'men', category: 'emblem', finish: 'metallic' },
  { number: 4, name: 'Vertical Grid Ascent', slug: 'vertical-grid-ascent', styleTitle: 'Architectural Lettering', collection: 'men', category: 'typography', finish: 'embossed' },
  { number: 5, name: 'Sculpted Marble David', slug: 'sculpted-marble-david', styleTitle: 'Classical Editorial Bust', collection: 'men', category: 'featured', finish: 'satin' },
  { number: 6, name: 'Dream Bigger Globe', slug: 'dream-bigger-globe', styleTitle: 'Streetwear Sphere Artwork', collection: 'men', category: 'street', finish: 'embossed' },
  { number: 7, name: 'Gold Crown Drip', slug: 'gold-crown-drip', styleTitle: 'Cyber Crown Typography', collection: 'men', category: 'street', finish: 'metallic' },
  { number: 8, name: 'Varsity 23 Ascent', slug: 'varsity-23-ascent', styleTitle: 'Collegiate Heritage Crest', collection: 'men', category: 'emblem', finish: 'embossed' },
  { number: 9, name: 'Rising Red Samurai', slug: 'rising-red-samurai', styleTitle: 'Japanese Sun Illustration', collection: 'men', category: 'featured', finish: 'satin' },
  { number: 10, name: 'Apex Triangle A', slug: 'apex-triangle-a', styleTitle: 'Geometric Atelier Mark', collection: 'men', category: 'geometric', finish: 'metallic' },

  // Row 2: Men's 11-20
  { number: 11, name: 'Play Hard Hoops', slug: 'play-hard-hoops', styleTitle: 'Basketball & Sports Graphic', collection: 'men', category: 'street', finish: 'embossed' },
  { number: 12, name: 'California Palms Sunset', slug: 'california-palms-sunset', styleTitle: 'Retro Horizon Artwork', collection: 'men', category: 'street', finish: 'satin' },
  { number: 13, name: 'Crowned White Drip', slug: 'crowned-white-drip', styleTitle: 'Urban Graffiti Crown', collection: 'men', category: 'street', finish: 'embossed' },
  { number: 14, name: 'Never Give Up', slug: 'never-give-up', styleTitle: 'Motivational Gold Script', collection: 'men', category: 'typography', finish: 'metallic' },
  { number: 15, name: 'Gothic Cross Ascent', slug: 'gothic-cross-ascent', styleTitle: 'Gothic Luxury Emblem', collection: 'men', category: 'emblem', finish: 'metallic' },
  { number: 16, name: 'Wireframe Split Wolf', slug: 'wireframe-split-wolf', styleTitle: 'Polygonal Predator Art', collection: 'men', category: 'geometric', finish: 'satin' },
  { number: 17, name: 'Urban Style Skyscrapers', slug: 'urban-style-skyscrapers', styleTitle: 'Modern Architectural Art', collection: 'men', category: 'geometric', finish: 'embossed' },
  { number: 18, name: 'Ascent University Laurel', slug: 'ascent-university-laurel', styleTitle: 'Vintage College Seal', collection: 'men', category: 'emblem', finish: 'metallic' },
  { number: 19, name: 'Split Geometric Visage', slug: 'split-geometric-visage', styleTitle: 'Abstract Artistic Portrait', collection: 'men', category: 'featured', finish: 'satin' },
  { number: 20, name: 'Signature Script Ascent', slug: 'signature-script-ascent', styleTitle: 'Exclusive Gold Signature', collection: 'men', category: 'featured', finish: 'metallic' },

  // Row 3: Women's 21-30
  { number: 21, name: 'Be Yourself Minimal', slug: 'be-yourself-minimal', styleTitle: 'Elegant Minimalist Type', collection: 'women', category: 'typography', finish: 'satin' },
  { number: 22, name: 'Pink Monarch Butterfly', slug: 'pink-monarch-butterfly', styleTitle: 'Watercolor Butterfly Art', collection: 'women', category: 'botanical', finish: 'satin' },
  { number: 23, name: 'Blush Hibiscus Florals', slug: 'blush-hibiscus-florals', styleTitle: 'Botanical Floral Study', collection: 'women', category: 'botanical', finish: 'satin' },
  { number: 24, name: 'Girl Power Heart', slug: 'girl-power-heart', styleTitle: 'Feminine Gold Typography', collection: 'women', category: 'typography', finish: 'metallic' },
  { number: 25, name: 'Crowned Queen Silhouette', slug: 'crowned-queen-silhouette', styleTitle: 'Modern Portrait Silhouette', collection: 'women', category: 'featured', finish: 'metallic' },
  { number: 26, name: 'Pink Silk Bow', slug: 'pink-silk-bow', styleTitle: 'Coquette Ribbon Artwork', collection: 'women', category: 'featured', finish: 'satin' },
  { number: 27, name: 'Ascent Hoodie Muse', slug: 'ascent-hoodie-muse', styleTitle: 'Editorial Fashion Sketch', collection: 'women', category: 'featured', finish: 'satin' },
  { number: 28, name: 'Brushstroke Pink Heart', slug: 'brushstroke-pink-heart', styleTitle: 'Artistic Blush Heart', collection: 'women', category: 'botanical', finish: 'embossed' },
  { number: 29, name: 'Dream Big Script', slug: 'dream-big-script', styleTitle: 'Romantic Feminine Quote', collection: 'women', category: 'typography', finish: 'satin' },
  { number: 30, name: 'Crescent Moon Florals', slug: 'crescent-moon-florals', styleTitle: 'Celestial Botanical Art', collection: 'women', category: 'botanical', finish: 'metallic' },

  // Row 4: Women's 31-40
  { number: 31, name: 'Blush Noir Rose', slug: 'blush-noir-rose', styleTitle: 'Pink & Ink Rose Study', collection: 'women', category: 'botanical', finish: 'satin' },
  { number: 32, name: 'Good Vibes Only', slug: 'good-vibes-only', styleTitle: 'Positivity Gold Type', collection: 'women', category: 'typography', finish: 'metallic' },
  { number: 33, name: 'Golden Olive Botanicals', slug: 'golden-olive-botanicals', styleTitle: 'Minimal Leaf Wreath', collection: 'women', category: 'botanical', finish: 'metallic' },
  { number: 34, name: 'Rose Shades Leopard', slug: 'rose-shades-leopard', styleTitle: 'Retro Couture Cat', collection: 'women', category: 'featured', finish: 'satin' },
  { number: 35, name: 'Ascent Pink Heart', slug: 'ascent-pink-heart', styleTitle: 'Signature Pastel Heart', collection: 'women', category: 'emblem', finish: 'embossed' },
  { number: 36, name: 'Scarlet Lip Silhouette', slug: 'scarlet-lip-silhouette', styleTitle: 'Line Art Fashion Face', collection: 'women', category: 'featured', finish: 'satin' },
  { number: 37, name: 'Be Happy Crown', slug: 'be-happy-crown', styleTitle: 'Crowned Chic Heart', collection: 'women', category: 'emblem', finish: 'metallic' },
  { number: 38, name: 'Pink Cherry Blossoms', slug: 'pink-cherry-blossoms', styleTitle: 'Delicate Sakura Branch', collection: 'women', category: 'botanical', finish: 'satin' },
  { number: 39, name: 'Retro Sunset Palms', slug: 'retro-sunset-palms', styleTitle: 'Coastal Retro Graphic', collection: 'women', category: 'street', finish: 'satin' },
  { number: 40, name: 'Vertical Noir Rose', slug: 'vertical-noir-rose', styleTitle: 'Exclusive Rose Signature', collection: 'women', category: 'featured', finish: 'satin' },

  // Monochrome Streetwear Collection Drop (41-50)
  { number: 41, name: 'Monochrome Marble David', slug: 'monochrome-marble-david', styleTitle: 'Classical Glitch Sculpture', collection: 'drop', category: 'featured', finish: 'satin' },
  { number: 42, name: 'Crowned Lion Crimson Slash', slug: 'crowned-lion-crimson-slash', styleTitle: 'Sovereign Crimson Roar', collection: 'drop', category: 'emblem', finish: 'embossed' },
  { number: 43, name: 'Cosmic Alpine Eclipse', slug: 'cosmic-alpine-eclipse', styleTitle: 'Moon & Reticle Peak', collection: 'drop', category: 'street', finish: 'satin' },
  { number: 44, name: 'Red Sun Skyline Watcher', slug: 'red-sun-skyline-watcher', styleTitle: 'Crimson Horizon Hoodie', collection: 'drop', category: 'featured', finish: 'satin' },
  { number: 45, name: 'Glitch Split David', slug: 'glitch-split-david', styleTitle: 'Digital Fracture Marble', collection: 'drop', category: 'street', finish: 'satin' },
  { number: 46, name: 'Gold Crown Dripping Skull', slug: 'gold-crown-skull-drip', styleTitle: 'Gilded Royal Skull', collection: 'drop', category: 'featured', finish: 'metallic' },
  { number: 47, name: 'Crimson Enso Dragon', slug: 'crimson-enso-dragon', styleTitle: 'Serpent & Ink Circle', collection: 'drop', category: 'emblem', finish: 'embossed' },
  { number: 48, name: 'Nocturne Palm Horizon', slug: 'nocturne-palm-horizon', styleTitle: 'Halftone Moon Palms', collection: 'drop', category: 'street', finish: 'satin' },
  { number: 49, name: 'Marble Prism Shards', slug: 'marble-prism-shards', styleTitle: 'Monolith Triangle Collage', collection: 'drop', category: 'geometric', finish: 'metallic' },
  { number: 50, name: 'Grunge Compass Rose', slug: 'grunge-compass-rose', styleTitle: 'True North Distress', collection: 'drop', category: 'emblem', finish: 'embossed' },
];

/**
 * Calibrated crop boxes for the 1536x1024 ASCENT Streetwear Lookbook sheet.
 */
const ASCENT_40_CROP_BOXES: CropBox[] = [
  // Row 1 (01-10)
  { num: 1, x: 6, y: 65, w: 207, h: 163 },
  { num: 2, x: 201, y: 52, w: 179, h: 183 },
  { num: 3, x: 386, y: 21, w: 139, h: 234 },
  { num: 4, x: 557, y: 33, w: 91, h: 216 },
  { num: 5, x: 683, y: 39, w: 128, h: 212 },
  { num: 6, x: 830, y: 37, w: 153, h: 196 },
  { num: 7, x: 991, y: 50, w: 154, h: 194 },
  { num: 8, x: 1159, y: 71, w: 117, h: 176 },
  { num: 9, x: 1292, y: 29, w: 114, h: 224 },
  { num: 10, x: 1421, y: 70, w: 108, h: 130 },

  // Row 2 (11-20)
  { num: 11, x: 10, y: 305, w: 149, h: 200 },
  { num: 12, x: 169, y: 311, w: 152, h: 185 },
  { num: 13, x: 328, y: 301, w: 135, h: 205 },
  { num: 14, x: 490, y: 334, w: 113, h: 152 },
  { num: 15, x: 621, y: 324, w: 143, h: 173 },
  { num: 16, x: 777, y: 301, w: 132, h: 208 },
  { num: 17, x: 939, y: 327, w: 128, h: 176 },
  { num: 18, x: 1084, y: 334, w: 123, h: 165 },
  { num: 19, x: 1223, y: 301, w: 169, h: 208 },
  { num: 20, x: 1406, y: 371, w: 121, h: 79 },

  // Row 3 (21-30)
  { num: 21, x: 18, y: 593, w: 137, h: 130 },
  { num: 22, x: 168, y: 566, w: 163, h: 178 },
  { num: 23, x: 351, y: 559, w: 145, h: 192 },
  { num: 24, x: 516, y: 577, w: 147, h: 165 },
  { num: 25, x: 691, y: 557, w: 113, h: 195 },
  { num: 26, x: 826, y: 589, w: 128, h: 134 },
  { num: 27, x: 971, y: 556, w: 133, h: 199 },
  { num: 28, x: 1113, y: 583, w: 124, h: 153 },
  { num: 29, x: 1253, y: 588, w: 132, h: 143 },
  { num: 30, x: 1398, y: 562, w: 118, h: 189 },

  // Row 4 (31-40)
  { num: 31, x: 17, y: 787, w: 123, h: 185 },
  { num: 32, x: 179, y: 808, w: 100, h: 164 },
  { num: 33, x: 315, y: 791, w: 123, h: 185 },
  { num: 34, x: 465, y: 787, w: 131, h: 191 },
  { num: 35, x: 621, y: 813, w: 148, h: 149 },
  { num: 36, x: 780, y: 793, w: 173, h: 177 },
  { num: 37, x: 967, y: 799, w: 140, h: 163 },
  { num: 38, x: 1125, y: 789, w: 123, h: 188 },
  { num: 39, x: 1266, y: 792, w: 114, h: 184 },
  { num: 40, x: 1413, y: 798, w: 94, h: 176 },
];

const MONOCHROME_10_CROP_BOXES: CropBox[] = [
  // 1536x1024 5x2 grid (each cell 307x512, inset by 7px to exclude any dark grid divider seam)
  { num: 41, x: 7, y: 7, w: 294, h: 498 },
  { num: 42, x: 314, y: 7, w: 294, h: 498 },
  { num: 43, x: 621, y: 7, w: 294, h: 498 },
  { num: 44, x: 928, y: 7, w: 294, h: 498 },
  { num: 45, x: 1235, y: 7, w: 294, h: 498 },

  { num: 46, x: 7, y: 519, w: 294, h: 498 },
  { num: 47, x: 314, y: 519, w: 294, h: 498 },
  { num: 48, x: 621, y: 519, w: 294, h: 498 },
  { num: 49, x: 928, y: 519, w: 294, h: 498 },
  { num: 50, x: 1235, y: 519, w: 294, h: 498 },
];

const spriteCache = new Map<string, HTMLCanvasElement>();
const standaloneUrlCache = new Map<string, string>();
const readyListeners = new Set<() => void>();

let lookbookImg: HTMLImageElement | null = null;
let lookbookLoaded = false;
let lookbookFailed = false;

let monochromeImg: HTMLImageElement | null = null;
let monochromeLoaded = false;
let monochromeFailed = false;

function notifyReady(): void {
  readyListeners.forEach((cb) => cb());
}

export function subscribeLookbookSpritesReady(cb: () => void): () => void {
  readyListeners.add(cb);
  return () => {
    readyListeners.delete(cb);
  };
}

function ensureLookbookLoaded(): HTMLImageElement | null {
  if (typeof window === 'undefined' || typeof Image === 'undefined') return null;
  if (lookbookLoaded && lookbookImg) return lookbookImg;
  if (lookbookFailed) return null;
  if (lookbookImg) return null;

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    lookbookLoaded = true;
    spriteCache.clear();
    standaloneUrlCache.clear();
    notifyReady();
  };
  img.onerror = () => {
    lookbookFailed = true;
  };
  img.src = LOOKBOOK_MASTER_SRC;
  lookbookImg = img;
  return null;
}

function ensureMonochromeLoaded(): HTMLImageElement | null {
  if (typeof window === 'undefined' || typeof Image === 'undefined') return null;
  if (monochromeLoaded && monochromeImg) return monochromeImg;
  if (monochromeFailed) return null;
  if (monochromeImg) return null;

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    monochromeLoaded = true;
    spriteCache.clear();
    standaloneUrlCache.clear();
    notifyReady();
  };
  img.onerror = () => {
    monochromeFailed = true;
  };
  img.src = MONOCHROME_MASTER_SRC;
  monochromeImg = img;
  return null;
}

if (typeof window !== 'undefined') {
  ensureLookbookLoaded();
  ensureMonochromeLoaded();
}

/**
 * Removes the outer rectangular black box around Monochrome Collection cards (41-50)
 * using edge-seeded BFS matting while preserving interior shadows, red splashes & gold ink.
 */
function stripOuterBlackBackdrop(data: Uint8ClampedArray, size: number): void {
  const total = size * size;
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const isBgPixel = (idx: number): boolean => {
    const off = idx * 4;
    const a = data[off + 3];
    if (a < 24) return true;
    const r = data[off];
    const g = data[off + 1];
    const b = data[off + 2];
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const sat = maxC - minC;
    const lum = r * 0.299 + g * 0.587 + b * 0.114;
    return lum < 36 && sat < 26;
  };

  const trySeed = (idx: number) => {
    if (visited[idx]) return;
    if (isBgPixel(idx)) {
      visited[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < size; x++) {
    trySeed(x);
    trySeed((size - 1) * size + x);
  }
  for (let y = 0; y < size; y++) {
    trySeed(y * size);
    trySeed(y * size + (size - 1));
  }

  while (head < tail) {
    const idx = queue[head++];
    data[idx * 4 + 3] = 0;

    const x = idx % size;
    const y = (idx - x) / size;
    if (x > 0) trySeed(idx - 1);
    if (x < size - 1) trySeed(idx + 1);
    if (y > 0) trySeed(idx - size);
    if (y < size - 1) trySeed(idx + size);
  }

  // Smooth anti-aliased edge feathering along removed border + subtle dark halo cleanup
  for (let idx = 0; idx < total; idx++) {
    if (visited[idx]) continue;
    const off = idx * 4;
    const a = data[off + 3];
    if (a === 0) continue;

    const r = data[off];
    const g = data[off + 1];
    const b = data[off + 2];
    const sat = Math.max(r, g, b) - Math.min(r, g, b);
    const lum = r * 0.299 + g * 0.587 + b * 0.114;

    if (lum < 58 && sat < 26) {
      const x = idx % size;
      const y = (idx - x) / size;
      const touchesRemoved =
        (x > 0 && visited[idx - 1]) ||
        (x < size - 1 && visited[idx + 1]) ||
        (y > 0 && visited[idx - size]) ||
        (y < size - 1 && visited[idx + size]);
      if (touchesRemoved) {
        const keep = Math.max(0, Math.min(1, (lum - 24) / 34));
        data[off + 3] = Math.round(a * keep);
      }
    }
  }
}

/**
 * Extracts a crisp transparent RGBA sprite for any of the 50 catalog cells:
 * - 01-40 from the cream lookbook sheet (with black-fabric neutral ink inversion)
 * - 41-50 from the Monochrome Collection sheet (with edge-seeded black-box removal)
 */
function getOrBuildSprite(number: number, clothColor: GarmentColor): HTMLCanvasElement | null {
  const key = `${number}-${clothColor}`;
  const cached = spriteCache.get(key);
  if (cached) return cached;

  const isMonochromeDrop = number >= 41;
  const master = isMonochromeDrop ? ensureMonochromeLoaded() : ensureLookbookLoaded();
  if (!master) return null;

  const box = isMonochromeDrop
    ? MONOCHROME_10_CROP_BOXES.find((b) => b.num === number)
    : ASCENT_40_CROP_BOXES.find((b) => b.num === number);
  if (!box) return null;

  const canvasSize = 440;
  const pad = isMonochromeDrop ? 16 : 26;
  const avail = canvasSize - pad * 2;
  const scale = Math.min(avail / box.w, avail / box.h);
  const dw = Math.max(1, Math.round(box.w * scale));
  const dh = Math.max(1, Math.round(box.h * scale));
  const dx = Math.round((canvasSize - dw) / 2);
  const dy = Math.round((canvasSize - dh) / 2);

  const canvas = document.createElement('canvas');
  canvas.width = canvasSize;
  canvas.height = canvasSize;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const scaleX = (master.naturalWidth || 1536) / 1536;
  const scaleY = (master.naturalHeight || 1024) / 1024;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.clearRect(0, 0, canvasSize, canvasSize);
  ctx.drawImage(
    master,
    box.x * scaleX,
    box.y * scaleY,
    box.w * scaleX,
    box.h * scaleY,
    dx,
    dy,
    dw,
    dh,
  );

  const imgData = ctx.getImageData(0, 0, canvasSize, canvasSize);
  const data = imgData.data;

  if (isMonochromeDrop) {
    stripOuterBlackBackdrop(data, canvasSize);
    ctx.putImageData(imgData, 0, 0);
    spriteCache.set(key, canvas);
    return canvas;
  }

  // Background keying + Black-cloth neutral ink inversion (01-40)
  const isBlackFabric = clothColor === 'black';

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const a = data[i + 3];
    if (a === 0) continue;

    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const sat = maxC - minC;
    const lum = (r * 0.299 + g * 0.587 + b * 0.114);

    // Strip cream / off-white card sheet background cleanly with smooth antialiasing
    if (minC > 220 && sat < 26) {
      data[i + 3] = 0;
      continue;
    }
    if (minC > 192 && sat < 24) {
      const fade = Math.max(0, Math.min(1, (222 - minC) / 30));
      data[i + 3] = Math.round(a * fade);
    }

    // For cell #1 & #2 top-left edge guard: avoid stray box corner line if touching left margin
    if ((number === 1 || number === 2) && data[i + 3] > 0) {
      const px = (i / 4) % canvasSize;
      const py = Math.floor(i / 4 / canvasSize);
      if (px < dx + 3 || py < dy + 2) {
        data[i + 3] = 0;
        continue;
      }
    }

    // On black fabric, map neutral dark-ink strokes to warm parchment ivory while preserving colors
    if (isBlackFabric && data[i + 3] > 0 && sat < 26 && lum < 92) {
      const t = 1 - lum / 92;
      data[i] = Math.round(r + (244 - r) * t * 0.94);
      data[i + 1] = Math.round(g + (242 - g) * t * 0.94);
      data[i + 2] = Math.round(b + (232 - b) * t * 0.94);
    }
  }

  ctx.putImageData(imgData, 0, 0);
  spriteCache.set(key, canvas);
  return canvas;
}

export function renderLookbookDesign(
  ctx: CanvasRenderingContext2D,
  size: number,
  spec: Ascent40Spec,
  clothColor: GarmentColor,
): void {
  const sprite = getOrBuildSprite(spec.number, clothColor);
  if (!sprite) {
    // Clean minimal geometric loading placeholder until image finishes decoding
    ctx.save();
    ctx.strokeStyle = clothColor === 'black' ? 'rgba(212,175,55,0.35)' : 'rgba(20,21,25,0.22)';
    ctx.lineWidth = Math.max(2, size * 0.008);
    ctx.strokeRect(size * 0.2, size * 0.2, size * 0.6, size * 0.6);
    ctx.restore();
    return;
  }
  ctx.drawImage(sprite, 0, 0, size, size);
}

export function getLookbookSpriteDataUrl(
  spec: Ascent40Spec,
  clothColor: GarmentColor,
  size = 512,
): string {
  const key = `${spec.number}-${clothColor}-${size}`;
  const cached = standaloneUrlCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.clearRect(0, 0, size, size);
  renderLookbookDesign(ctx, size, spec, clothColor);

  const url = canvas.toDataURL('image/png');
  const isSheetReady = spec.number >= 41 ? monochromeLoaded : lookbookLoaded;
  if (isSheetReady) {
    standaloneUrlCache.set(key, url);
  }
  return url;
}

// Re-export helper map for quick image registration checks
const customImageElements = new Map<string, HTMLImageElement>();

export function getOrLoadCustomImage(src: string): HTMLImageElement | null {
  if (!src) return null;
  const cached = customImageElements.get(src);
  if (cached) {
    return cached.complete && cached.naturalWidth > 0 ? cached : null;
  }
  if (typeof Image === 'undefined') return null;

  const img = new Image();
  if (!src.startsWith('data:') && !src.startsWith('blob:')) {
    img.crossOrigin = 'anonymous';
  }
  img.onload = () => {
    notifyReady();
  };
  img.src = src;
  customImageElements.set(src, img);
  return img.complete && img.naturalWidth > 0 ? img : null;
}
