import type { GarmentColor, GarmentType } from '../types/studio.ts';

/**
 * Every garment in public/models/*.glb has matching pre-rendered 512x512 studio WebP
 * front and back pictures in public/garment-renders/<garment>_{front,back}.webp.
 */
export const RENDERED_GARMENTS: readonly GarmentType[] = [
  'tshirt',
  'oversized_tshirt',
  'slim_tshirt',
  'crop_top',
  'polo',
  'tank_top',
  'football_jersey',
  'soccer_jersey',
  'basketball_jersey',
  'training_shirt',
  'jeans',
  'straight_jeans',
  'skinny_jeans',
  'baggy_jeans',
  'chinos',
  'pant',
  'cargo_pants',
  'joggers',
  'sweatpants',
  'track_pants',
  'leggings',
  'sports_leggings',
  'shorts',
  'basketball_shorts',
  'sports_shorts',
  'athletic_shorts',
  'skirt',
  'longsleeve',
  'compression_shirt',
  'sweatshirt',
  'sweater',
  'hoodie',
  'oversized_hoodie',
  'zip_hoodie',
  'fleece',
  'shirt',
  'dress_shirt',
  'flannel_shirt',
  'jacket',
  'varsity_jacket',
  'puffer_jacket',
  'cardigan',
  'denim_jacket',
  'leather_jacket',
  'bomber_jacket',
  'windbreaker',
  'blazer',
  'overcoat',
  'raincoat',
  'vest',
  'dress',
  'sleep_shirt',
  'bathrobe',
  'sports_tracksuit',
  'pajama_set',
  'underwear',
  'boxers',
  'baseball_cap',
  'bucket_hat',
  'beanie',
  'socks',
  'scarf',
  'gloves',
  'backpack',
  'gym_bag',
];

const RENDERED_SET = new Set<string>(RENDERED_GARMENTS);

/** Uniform light studio backdrop used behind all garment product pictures. */
export const STUDIO_LIGHT_BG_HEX = '#F4F6F9';

/** Default showcase tone per garment when a caller only specifies black/white edition. */
const DEFAULT_GARMENT_TONES: Partial<Record<GarmentType, string>> = {
  jeans: '#3B5998',
  straight_jeans: '#3B5998',
  skinny_jeans: '#2E436E',
  baggy_jeans: '#5B76A8',
  denim_jacket: '#3B5998',
  cargo_pants: '#3E5242',
  chinos: '#B8A487',
  overcoat: '#2E3138',
  sweater: '#C6B8A2',
  cardigan: '#6E5B4B',
  flannel_shirt: '#6B2A30',
  dress_shirt: '#EEF1F5',
  socks: '#F3F2EC',
  soccer_jersey: '#1E3A8A',
  football_jersey: '#141D3D',
  basketball_jersey: '#991B1B',
  varsity_jacket: '#16213E',
  puffer_jacket: '#1F2A40',
  leather_jacket: '#1A1B1E',
  bomber_jacket: '#2B3A32',
  raincoat: '#C28B2E',
  bathrobe: '#EAE6DE',
};

export function hasGarmentRender(garment: GarmentType): boolean {
  return RENDERED_SET.has(garment);
}

export function getGarmentRenderUrl(garment: GarmentType, side: 'front' | 'back'): string {
  return `/garment-renders/${garment}_${side}.webp`;
}

export function resolveThumbnailToneHex(
  garment: GarmentType,
  color: GarmentColor = 'black',
  toneHex?: string,
): string {
  if (toneHex && /^#[0-9a-fA-F]{6}$/.test(toneHex)) {
    return toneHex;
  }
  if (color === 'white') {
    return '#F3F2EC';
  }
  return DEFAULT_GARMENT_TONES[garment] ?? '#1C1E24';
}

export function parseHexRgb(hex: string): [number, number, number] {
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

/**
 * Recolors a transparent-background neutral studio garment render strictly inside
 * its anti-aliased alpha channel (alpha > 0). Because background pixels have alpha === 0,
 * light highlights on the garment can never be mistaken for background (zero white patches,
 * zero jagged borders).
 */
export function tintRenderRgbaInPlace(rgba: Uint8ClampedArray, targetHex: string): void {
  const [tr, tg, tb] = parseHexRgb(targetHex);
  const targetLum = (tr * 0.299 + tg * 0.587 + tb * 0.114) / 255;
  const BASE_MID_LUM = 0.76;

  for (let i = 0; i < rgba.length; i += 4) {
    const alpha = rgba[i + 3];
    if (alpha === 0) continue;

    const r = rgba[i];
    const g = rgba[i + 1];
    const b = rgba[i + 2];
    const lum = (r * 0.299 + g * 0.587 + b * 0.114) / 255;
    const fold = lum / BASE_MID_LUM;

    let outR: number;
    let outG: number;
    let outB: number;

    if (targetLum < 0.18) {
      // Dark / obsidian black fabrics: preserve crisp charcoal fold highlights and dark seams
      const shade = Math.min(1.45, Math.max(0.35, 0.32 + fold * 0.88));
      const sheen = Math.max(0, fold - 0.84) * 34;
      outR = tr * shade + sheen;
      outG = tg * shade + sheen * 1.02;
      outB = tb * shade + sheen * 1.06;
    } else if (targetLum > 0.82) {
      // Pure white / bone white fabrics: keep gentle cool-gray folds visible on light studio bg
      const shade = Math.min(1.03, Math.max(0.58, 0.42 + fold * 0.58));
      outR = tr * shade;
      outG = tg * shade;
      outB = tb * shade;
    } else {
      // Mid and vibrant dyes: true hue preservation with studio fold contrast
      const shade = Math.min(1.26, Math.max(0.34, 0.14 + fold * 0.88));
      const sheen = Math.max(0, fold - 0.98) * 26;
      outR = tr * shade + sheen;
      outG = tg * shade + sheen;
      outB = tb * shade + sheen;
    }

    rgba[i] = Math.min(255, Math.max(0, Math.round(outR)));
    rgba[i + 1] = Math.min(255, Math.max(0, Math.round(outG)));
    rgba[i + 2] = Math.min(255, Math.max(0, Math.round(outB)));
  }
}

const loadedBaseImages = new Map<string, HTMLImageElement>();
const loadingUrls = new Set<string>();
const readyListeners = new Map<string, Set<() => void>>();
const tintedCache = new Map<string, string>();
const MAX_TINTED_CACHE = 320;

function notifyUrlReady(url: string) {
  const cbs = readyListeners.get(url);
  if (!cbs) return;
  cbs.forEach((cb) => cb());
}

function ensureRenderLoaded(url: string) {
  if (typeof Image === 'undefined' || loadedBaseImages.has(url) || loadingUrls.has(url)) return;
  loadingUrls.add(url);
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    loadingUrls.delete(url);
    loadedBaseImages.set(url, img);
    notifyUrlReady(url);
  };
  img.onerror = () => {
    loadingUrls.delete(url);
  };
  img.src = url;
}

export function subscribeGarmentRenderReady(
  garment: GarmentType,
  side: 'front' | 'back',
  cb: () => void,
): () => void {
  const url = getGarmentRenderUrl(garment, side);
  let set = readyListeners.get(url);
  if (!set) {
    set = new Set();
    readyListeners.set(url, set);
  }
  set.add(cb);
  ensureRenderLoaded(url);
  return () => {
    set?.delete(cb);
    if (set && set.size === 0) {
      readyListeners.delete(url);
    }
  };
}

export function getTintedGarmentRenderUrl(
  garment: GarmentType,
  side: 'front' | 'back',
  targetHex: string,
  outputSize = 360,
): string | null {
  if (!hasGarmentRender(garment) || typeof document === 'undefined') return null;

  const url = getGarmentRenderUrl(garment, side);
  ensureRenderLoaded(url);
  const baseImg = loadedBaseImages.get(url);
  if (!baseImg || baseImg.naturalWidth === 0) return null;

  const cacheKey = `${garment}_${side}_${targetHex.toLowerCase()}_${outputSize}`;
  const cached = tintedCache.get(cacheKey);
  if (cached) return cached;

  // Draw transparent WebP at outputSize, tint only non-transparent garment pixels
  const garmentCanvas = document.createElement('canvas');
  garmentCanvas.width = outputSize;
  garmentCanvas.height = outputSize;
  const gctx = garmentCanvas.getContext('2d');
  if (!gctx) return null;
  gctx.drawImage(baseImg, 0, 0, outputSize, outputSize);

  const imgData = gctx.getImageData(0, 0, outputSize, outputSize);
  tintRenderRgbaInPlace(imgData.data, targetHex);
  gctx.putImageData(imgData, 0, 0);

  // Composite onto uniform light studio background with soft floor shadow
  const out = document.createElement('canvas');
  out.width = outputSize;
  out.height = outputSize;
  const octx = out.getContext('2d');
  if (!octx) return null;

  octx.fillStyle = STUDIO_LIGHT_BG_HEX;
  octx.fillRect(0, 0, outputSize, outputSize);

  // Subtle radial studio vignette for depth
  const bgGrad = octx.createRadialGradient(
    outputSize * 0.5,
    outputSize * 0.44,
    outputSize * 0.08,
    outputSize * 0.5,
    outputSize * 0.5,
    outputSize * 0.72,
  );
  bgGrad.addColorStop(0, 'rgba(255,255,255,0.68)');
  bgGrad.addColorStop(1, 'rgba(226,232,240,0.45)');
  octx.fillStyle = bgGrad;
  octx.fillRect(0, 0, outputSize, outputSize);

  // Grounding studio contact shadow
  octx.save();
  octx.translate(outputSize * 0.5, outputSize * 0.91);
  octx.scale(1, 0.22);
  const shadowGrad = octx.createRadialGradient(0, 0, 0, 0, 0, outputSize * 0.34);
  shadowGrad.addColorStop(0, 'rgba(15, 23, 42, 0.14)');
  shadowGrad.addColorStop(0.65, 'rgba(15, 23, 42, 0.05)');
  shadowGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  octx.fillStyle = shadowGrad;
  octx.beginPath();
  octx.arc(0, 0, outputSize * 0.34, 0, Math.PI * 2);
  octx.fill();
  octx.restore();

  octx.drawImage(garmentCanvas, 0, 0);

  const dataUrl = out.toDataURL('image/webp', 0.88);
  if (tintedCache.size >= MAX_TINTED_CACHE) {
    const oldest = tintedCache.keys().next().value;
    if (oldest) tintedCache.delete(oldest);
  }
  tintedCache.set(cacheKey, dataUrl);
  return dataUrl;
}
