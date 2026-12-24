import type { GarmentType } from '../types/studio';

export const FRONT_BACK_GRID_URL =
  '/assets/aistudio/Complete_Apparel_Catalog_Grid_dd453885.webp';

interface NormalizedBox {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

interface FrontBackPairSpec {
  front: NormalizedBox;
  back: NormalizedBox;
  nativeHex: string;
  imageUrl?: string;
}

// High-resolution dedicated ghost-mannequin studio front/back sheets + 19 blank grid pairs.
// Branded items from the legacy grid remain intentionally excluded.
const BLANK_FRONT_BACK_SPECS: Partial<Record<GarmentType, FrontBackPairSpec>> = {
  // Dedicated 8K-style commercial ghost-mannequin Front + Back sheets
  sweatshirt: {
    front: { x0: 0.015, y0: 0.05, x1: 0.485, y1: 0.95 },
    back: { x0: 0.515, y0: 0.05, x1: 0.985, y1: 0.95 },
    nativeHex: '#2E2E30',
    imageUrl: '/studio-photos/sweatshirt_fb.jpg',
  },
  leather_jacket: {
    front: { x0: 0.015, y0: 0.03, x1: 0.485, y1: 0.97 },
    back: { x0: 0.515, y0: 0.03, x1: 0.985, y1: 0.97 },
    nativeHex: '#1B1C1F',
    imageUrl: '/studio-photos/leather_jacket_fb.jpg',
  },
  bomber_jacket: {
    front: { x0: 0.015, y0: 0.03, x1: 0.485, y1: 0.97 },
    back: { x0: 0.515, y0: 0.03, x1: 0.985, y1: 0.97 },
    nativeHex: '#1B1C1F',
    imageUrl: '/studio-photos/leather_jacket_fb.jpg',
  },
  puffer_jacket: {
    front: { x0: 0.015, y0: 0.04, x1: 0.485, y1: 0.96 },
    back: { x0: 0.515, y0: 0.04, x1: 0.985, y1: 0.96 },
    nativeHex: '#1F2A40',
    imageUrl: '/studio-photos/puffer_jacket_fb.jpg',
  },
  soccer_jersey: {
    front: { x0: 0.015, y0: 0.03, x1: 0.485, y1: 0.97 },
    back: { x0: 0.515, y0: 0.03, x1: 0.985, y1: 0.97 },
    nativeHex: '#ECEEF2',
    imageUrl: '/studio-photos/soccer_jersey_fb.jpg',
  },
  football_jersey: {
    front: { x0: 0.015, y0: 0.03, x1: 0.485, y1: 0.97 },
    back: { x0: 0.515, y0: 0.03, x1: 0.985, y1: 0.97 },
    nativeHex: '#ECEEF2',
    imageUrl: '/studio-photos/soccer_jersey_fb.jpg',
  },
  dress: {
    front: { x0: 0.015, y0: 0.02, x1: 0.485, y1: 0.98 },
    back: { x0: 0.515, y0: 0.02, x1: 0.985, y1: 0.98 },
    nativeHex: '#1A1B1F',
    imageUrl: '/studio-photos/dress_fb.jpg',
  },
  skirt: {
    front: { x0: 0.015, y0: 0.02, x1: 0.485, y1: 0.98 },
    back: { x0: 0.515, y0: 0.02, x1: 0.985, y1: 0.98 },
    nativeHex: '#3A3C42',
    imageUrl: '/studio-photos/skirt_fb.jpg',
  },
  // Legacy 19 blank Front + Back pairs from Complete_Apparel_Catalog_Grid_dd453885.png
  hoodie: {
    front: { x0: 0.005, y0: 0.01, x1: 0.125, y1: 0.228 },
    back: { x0: 0.125, y0: 0.01, x1: 0.245, y1: 0.228 },
    nativeHex: '#15161A',
  },
  oversized_hoodie: {
    front: { x0: 0.252, y0: 0.01, x1: 0.376, y1: 0.228 },
    back: { x0: 0.376, y0: 0.01, x1: 0.495, y1: 0.228 },
    nativeHex: '#E5E7EB',
  },
  zip_hoodie: {
    front: { x0: 0.502, y0: 0.01, x1: 0.62, y1: 0.228 },
    back: { x0: 0.62, y0: 0.01, x1: 0.742, y1: 0.228 },
    nativeHex: '#141D3D',
  },
  denim_jacket: {
    front: { x0: 0.748, y0: 0.01, x1: 0.876, y1: 0.228 },
    back: { x0: 0.876, y0: 0.01, x1: 0.996, y1: 0.228 },
    nativeHex: '#2563EB',
  },
  tshirt: {
    front: { x0: 0.004, y0: 0.238, x1: 0.125, y1: 0.44 },
    back: { x0: 0.125, y0: 0.238, x1: 0.248, y1: 0.44 },
    nativeHex: '#15161A',
  },
  oversized_tshirt: {
    front: { x0: 0.252, y0: 0.238, x1: 0.376, y1: 0.44 },
    back: { x0: 0.376, y0: 0.238, x1: 0.496, y1: 0.44 },
    nativeHex: '#E5E7EB',
  },
  polo: {
    front: { x0: 0.502, y0: 0.238, x1: 0.622, y1: 0.44 },
    back: { x0: 0.622, y0: 0.238, x1: 0.744, y1: 0.44 },
    nativeHex: '#141D3D',
  },
  varsity_jacket: {
    front: { x0: 0.75, y0: 0.238, x1: 0.876, y1: 0.44 },
    back: { x0: 0.876, y0: 0.238, x1: 0.996, y1: 0.44 },
    nativeHex: '#141D3D',
  },
  joggers: {
    front: { x0: 0.508, y0: 0.448, x1: 0.576, y1: 0.652 },
    back: { x0: 0.576, y0: 0.448, x1: 0.642, y1: 0.652 },
    nativeHex: '#15161A',
  },
  cargo_pants: {
    front: { x0: 0.688, y0: 0.448, x1: 0.764, y1: 0.652 },
    back: { x0: 0.764, y0: 0.448, x1: 0.838, y1: 0.652 },
    nativeHex: '#1F6B45',
  },
  jeans: {
    front: { x0: 0.868, y0: 0.448, x1: 0.934, y1: 0.652 },
    back: { x0: 0.934, y0: 0.448, x1: 0.996, y1: 0.652 },
    nativeHex: '#2563EB',
  },
  sweatpants: {
    front: { x0: 0.514, y0: 0.66, x1: 0.579, y1: 0.836 },
    back: { x0: 0.579, y0: 0.66, x1: 0.642, y1: 0.836 },
    nativeHex: '#808792',
  },
  overcoat: {
    front: { x0: 0.644, y0: 0.66, x1: 0.72, y1: 0.836 },
    back: { x0: 0.72, y0: 0.66, x1: 0.785, y1: 0.836 },
    nativeHex: '#15161A',
  },
  sweater: {
    front: { x0: 0.786, y0: 0.66, x1: 0.892, y1: 0.836 },
    back: { x0: 0.892, y0: 0.66, x1: 0.996, y1: 0.836 },
    nativeHex: '#C9BCA6',
  },
  beanie: {
    front: { x0: 0.008, y0: 0.844, x1: 0.102, y1: 0.992 },
    back: { x0: 0.106, y0: 0.844, x1: 0.198, y1: 0.992 },
    nativeHex: '#15161A',
  },
  baseball_cap: {
    front: { x0: 0.212, y0: 0.844, x1: 0.326, y1: 0.992 },
    back: { x0: 0.332, y0: 0.844, x1: 0.436, y1: 0.992 },
    nativeHex: '#15161A',
  },
  scarf: {
    front: { x0: 0.448, y0: 0.844, x1: 0.542, y1: 0.992 },
    back: { x0: 0.544, y0: 0.844, x1: 0.634, y1: 0.992 },
    nativeHex: '#15161A',
  },
  socks: {
    front: { x0: 0.656, y0: 0.844, x1: 0.734, y1: 0.992 },
    back: { x0: 0.734, y0: 0.844, x1: 0.808, y1: 0.992 },
    nativeHex: '#F3F2EC',
  },
  backpack: {
    front: { x0: 0.826, y0: 0.844, x1: 0.91, y1: 0.992 },
    back: { x0: 0.916, y0: 0.844, x1: 0.996, y1: 0.992 },
    nativeHex: '#15161A',
  },
};

export function hasFrontBackPhotoMockup(garment: GarmentType): boolean {
  return Boolean(BLANK_FRONT_BACK_SPECS[garment]);
}

export function getFrontBackPhotoNativeHex(garment: GarmentType): string | undefined {
  return BLANK_FRONT_BACK_SPECS[garment]?.nativeHex;
}

const loadedImages = new Map<string, HTMLImageElement>();
const loadStartedUrls = new Set<string>();
const listeners = new Set<() => void>();
const sliceCache = new Map<string, string>();

function notifyListeners() {
  listeners.forEach((cb) => cb());
}

function ensureSheetLoaded(url: string) {
  if (typeof Image === 'undefined' || loadStartedUrls.has(url)) return;
  loadStartedUrls.add(url);
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    loadedImages.set(url, img);
    notifyListeners();
  };
  img.onerror = () => {
    loadStartedUrls.delete(url);
  };
  img.src = url;
}

export function subscribeFrontBackMockupsReady(cb: () => void): () => void {
  listeners.add(cb);
  ensureSheetLoaded(FRONT_BACK_GRID_URL);
  Object.values(BLANK_FRONT_BACK_SPECS).forEach((spec) => {
    if (spec?.imageUrl) ensureSheetLoaded(spec.imageUrl);
  });
  return () => {
    listeners.delete(cb);
  };
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function getFrontBackPhotoSliceUrl(
  garment: GarmentType,
  side: 'front' | 'back',
  targetHex?: string,
  outputSize = 320,
): string | null {
  const spec = BLANK_FRONT_BACK_SPECS[garment];
  if (!spec || typeof document === 'undefined') return null;

  const sheetUrl = spec.imageUrl || FRONT_BACK_GRID_URL;
  ensureSheetLoaded(sheetUrl);
  const sourceImg = loadedImages.get(sheetUrl);
  if (!sourceImg) return null;

  const tintKey = targetHex ? targetHex.toLowerCase() : 'native';
  const cacheKey = `${garment}_${side}_${tintKey}_${outputSize}`;
  const cached = sliceCache.get(cacheKey);
  if (cached) return cached;

  const box = side === 'front' ? spec.front : spec.back;
  const iw = sourceImg.naturalWidth;
  const ih = sourceImg.naturalHeight;
  const sx = Math.round(box.x0 * iw);
  const sy = Math.round(box.y0 * ih);
  const sw = Math.max(1, Math.round((box.x1 - box.x0) * iw));
  const sh = Math.max(1, Math.round((box.y1 - box.y0) * ih));

  const tmp = document.createElement('canvas');
  tmp.width = sw;
  tmp.height = sh;
  const tctx = tmp.getContext('2d');
  if (!tctx) return null;
  tctx.drawImage(sourceImg, sx, sy, sw, sh, 0, 0, sw, sh);

  // Detect non-white garment pixels to tightly center on pure white studio ground
  let minX = sw;
  let minY = sh;
  let maxX = 0;
  let maxY = 0;
  const imgData = tctx.getImageData(0, 0, sw, sh);
  const d = imgData.data;

  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      const i = (y * sw + x) * 4;
      const lum = (d[i] + d[i + 1] + d[i + 2]) / 3;
      if (lum < 242 && d[i + 3] > 20) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX <= minX || maxY <= minY) {
    minX = 0;
    minY = 0;
    maxX = sw - 1;
    maxY = sh - 1;
  }

  // Optional subtle color tinting on garment pixels only (preserves folds, shadows, white backdrop)
  if (
    targetHex &&
    targetHex.toLowerCase() !== spec.nativeHex.toLowerCase() &&
    /^#[0-9a-fA-F]{6}$/.test(targetHex)
  ) {
    // Flood-fill true exterior white background pixels from the 4 edges so white garments
    // (like white crew socks or white tees) never get interior white pixels punched out.
    const totalPx = sw * sh;
    const isBg = new Uint8Array(totalPx);
    const queue = new Int32Array(totalPx);
    let qHead = 0;
    let qTail = 0;

    const trySeed = (x: number, y: number) => {
      const idx = y * sw + x;
      if (isBg[idx]) return;
      const p = idx * 4;
      const lum = (d[p] * 0.299 + d[p + 1] * 0.587 + d[p + 2] * 0.114) / 255;
      const sat = (Math.max(d[p], d[p + 1], d[p + 2]) - Math.min(d[p], d[p + 1], d[p + 2])) / 255;
      // Only treat true studio-white backdrop pixels as background so light-colored garments
      // (like light-gray hoodies, white tees, and socks) never bleed into white patches.
      if (lum > 0.975 && sat < 0.03) {
        isBg[idx] = 1;
        queue[qTail++] = idx;
      }
    };

    for (let x = 0; x < sw; x++) {
      trySeed(x, 0);
      trySeed(x, sh - 1);
    }
    for (let y = 0; y < sh; y++) {
      trySeed(0, y);
      trySeed(sw - 1, y);
    }
    while (qHead < qTail) {
      const cur = queue[qHead++];
      const cx = cur % sw;
      const cy = (cur - cx) / sw;
      if (cx > 0) trySeed(cx - 1, cy);
      if (cx + 1 < sw) trySeed(cx + 1, cy);
      if (cy > 0) trySeed(cx, cy - 1);
      if (cy + 1 < sh) trySeed(cx, cy + 1);
    }

    const [tr, tg, tb] = hexToRgb(targetHex);
    const [nr, ng, nb] = hexToRgb(spec.nativeHex);
    const nativeLum = Math.max(0.14, (nr * 0.299 + ng * 0.587 + nb * 0.114) / 255);
    const targetLum = (tr * 0.299 + tg * 0.587 + tb * 0.114) / 255;

    for (let idx = 0; idx < totalPx; idx++) {
      if (isBg[idx]) continue;
      const i = idx * 4;
      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];
      const lum = (r * 0.299 + g * 0.587 + b * 0.114) / 255;

      // Soften 1px silhouette border adjacent to background to eliminate jagged edges
      const px = idx % sw;
      const py = (idx - px) / sw;
      const touchesBg =
        (px > 0 && isBg[idx - 1]) ||
        (px + 1 < sw && isBg[idx + 1]) ||
        (py > 0 && isBg[idx - sw]) ||
        (py + 1 < sh && isBg[idx + sw]);

      // Normalize garment fold shading against native color luminance
      const fold = Math.min(1.32, Math.max(0.28, lum / Math.max(0.24, nativeLum)));
      const shadeMul = targetLum < 0.22 ? 0.45 + fold * 0.52 : fold;
      const outR = Math.min(255, Math.max(0, tr * shadeMul));
      const outG = Math.min(255, Math.max(0, tg * shadeMul));
      const outB = Math.min(255, Math.max(0, tb * shadeMul));
      const baseBlend = nativeLum > 0.72 && targetLum < 0.25 ? 0.95 : 0.88;
      const blend = touchesBg ? baseBlend * 0.65 : baseBlend;
      d[i] = Math.round(r * (1 - blend) + outR * blend);
      d[i + 1] = Math.round(g * (1 - blend) + outG * blend);
      d[i + 2] = Math.round(b * (1 - blend) + outB * blend);
    }
    tctx.putImageData(imgData, 0, 0);
  }

  const out = document.createElement('canvas');
  out.width = outputSize;
  out.height = outputSize;
  const octx = out.getContext('2d');
  if (!octx) return null;
  octx.fillStyle = '#FFFFFF';
  octx.fillRect(0, 0, outputSize, outputSize);

  const cw = maxX - minX + 1;
  const ch = maxY - minY + 1;
  const pad = outputSize * 0.08;
  const avail = outputSize - pad * 2;
  const scale = Math.min(avail / cw, avail / ch);
  const dw = cw * scale;
  const dh = ch * scale;
  const dx = (outputSize - dw) * 0.5;
  const dy = (outputSize - dh) * 0.5;

  octx.drawImage(tmp, minX, minY, cw, ch, dx, dy, dw, dh);
  const url = out.toDataURL('image/png');
  sliceCache.set(cacheKey, url);
  return url;
}

const fabricPatchCache = new Map<string, HTMLCanvasElement>();

function resolveFallbackPhotoGarment(garment: GarmentType, surfaceMode?: string): GarmentType {
  if (BLANK_FRONT_BACK_SPECS[garment]) return garment;
  switch (surfaceMode) {
    case 'leather':
      return 'leather_jacket';
    case 'ripstop':
      return 'puffer_jacket';
    case 'poly_drape':
      return 'dress';
    case 'knit_rib':
    case 'wool':
      return 'skirt';
    case 'denim':
      return 'denim_jacket';
    case 'twill_cargo':
      return 'cargo_pants';
    case 'fleece':
      return 'sweatshirt';
    case 'pique':
      return 'polo';
    default:
      return 'sweatshirt';
  }
}

/**
 * Extracts a pure interior photographic fabric detail & fold shading canvas (neutralized
 * around mid-gray 128) from the real ghost-mannequin studio front/back photographs.
 * Zero exterior white background pixels enter the map, allowing safe `overlay`/`soft-light`
 * blending over any garment dye color (black, white, navy, sage, red, etc.) on the 3D mesh.
 */
export function getFrontBackPhotoFabricCanvas(
  garment: GarmentType,
  side: 'front' | 'back' | 'left_sleeve' | 'right_sleeve',
  surfaceMode?: string,
  outputSize = 512,
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const resolvedGarment = resolveFallbackPhotoGarment(garment, surfaceMode);
  const spec = BLANK_FRONT_BACK_SPECS[resolvedGarment];
  if (!spec) return null;

  const sheetUrl = spec.imageUrl || FRONT_BACK_GRID_URL;
  ensureSheetLoaded(sheetUrl);
  const sourceImg = loadedImages.get(sheetUrl);
  if (!sourceImg || sourceImg.naturalWidth === 0) return null;

  const photoSide: 'front' | 'back' = side === 'back' ? 'back' : 'front';
  const cacheKey = `${resolvedGarment}_${side}_${outputSize}`;
  const cached = fabricPatchCache.get(cacheKey);
  if (cached) return cached;

  const box = photoSide === 'front' ? spec.front : spec.back;
  const iw = sourceImg.naturalWidth;
  const ih = sourceImg.naturalHeight;
  const bx = box.x0 * iw;
  const by = box.y0 * ih;
  const bw = (box.x1 - box.x0) * iw;
  const bh = (box.y1 - box.y0) * ih;

  // Crop strictly inside the garment's continuous cloth body (avoiding collar hole & outer white ground)
  const isSleeve = side === 'left_sleeve' || side === 'right_sleeve';
  const ix0 = isSleeve ? (side === 'left_sleeve' ? 0.14 : 0.72) : 0.28;
  const ix1 = isSleeve ? (side === 'left_sleeve' ? 0.28 : 0.86) : 0.72;
  const iy0 = isSleeve ? 0.34 : resolvedGarment === 'skirt' ? 0.22 : 0.28;
  const iy1 = isSleeve ? 0.76 : resolvedGarment === 'dress' ? 0.82 : 0.84;

  const sx = Math.round(bx + bw * ix0);
  const sy = Math.round(by + bh * iy0);
  const sw = Math.max(8, Math.round(bw * (ix1 - ix0)));
  const sh = Math.max(8, Math.round(bh * (iy1 - iy0)));

  const canvas = document.createElement('canvas');
  canvas.width = outputSize;
  canvas.height = outputSize;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(sourceImg, sx, sy, sw, sh, 0, 0, outputSize, outputSize);

  const imgData = ctx.getImageData(0, 0, outputSize, outputSize);
  const d = imgData.data;

  // Compute mean luminance of the sampled interior cloth pixels (ignoring near-white gaps if any)
  let lumSum = 0;
  let lumCount = 0;
  for (let i = 0; i < d.length; i += 16) {
    const lum = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
    if (lum < 248) {
      lumSum += lum;
      lumCount += 1;
    }
  }
  const meanLum = lumCount > 0 ? lumSum / lumCount : 128;

  // Normalize around neutral 128 mid-gray while boosting micro-fold & weave contrast safely
  const contrastBoost =
    surfaceMode === 'leather' || surfaceMode === 'ripstop'
      ? 2.1
      : surfaceMode === 'fleece' || surfaceMode === 'knit_rib' || surfaceMode === 'wool'
        ? 1.85
        : 1.7;

  for (let i = 0; i < d.length; i += 4) {
    const lum = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
    // Clamp outlier studio-white pixels back to neutral so zero white edge leaks occur
    const centered = lum > 246 ? 0 : (lum - meanLum) * contrastBoost;
    const v = Math.max(24, Math.min(232, Math.round(128 + centered)));
    d[i] = v;
    d[i + 1] = v;
    d[i + 2] = v;
    d[i + 3] = 255;
  }
  ctx.putImageData(imgData, 0, 0);

  if (fabricPatchCache.size > 48) {
    const oldest = fabricPatchCache.keys().next().value;
    if (oldest) fabricPatchCache.delete(oldest);
  }
  fabricPatchCache.set(cacheKey, canvas);
  return canvas;
}
