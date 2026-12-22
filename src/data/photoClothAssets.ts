import type { GarmentColor, GarmentType } from '../types/studio';

export const PHOTO_MOCKUP_GRID_URL =
  '/assets/aistudio/Monochrome_Apparel_Mockup_Grid_1f716e9c.webp';
export const PHOTO_SLEEVE_REF_URL =
  '/assets/aistudio/Image_November_23__2026_-_6_17PM_84fc92f8';
export const PHOTO_CHEST_REF_URL =
  '/assets/aistudio/Image_November_23__2026_-_6_18PM_3eb602e9';

export type PhotoMockupGarment =
  | 'tshirt'
  | 'tank_top'
  | 'football_jersey'
  | 'basketball_jersey'
  | 'polo'
  | 'shirt'
  | 'sweatshirt'
  | 'sweater'
  | 'hoodie'
  | 'zip_hoodie'
  | 'jacket'
  | 'puffer_jacket'
  | 'cardigan'
  | 'overcoat'
  | 'cargo_pants'
  | 'joggers'
  | 'sweatpants'
  | 'shorts';

interface GridCell {
  row: number;
  col: number;
}

const CELL_BY_GARMENT: Record<PhotoMockupGarment, GridCell> = {
  hoodie: { row: 0, col: 0 },
  tshirt: { row: 2, col: 2 },
  sweatshirt: { row: 0, col: 2 },
  zip_hoodie: { row: 0, col: 3 },
  puffer_jacket: { row: 0, col: 4 },
  jacket: { row: 1, col: 0 },
  joggers: { row: 1, col: 1 },
  sweatpants: { row: 1, col: 2 },
  cargo_pants: { row: 1, col: 3 },
  shorts: { row: 1, col: 4 },
  basketball_jersey: { row: 2, col: 0 },
  football_jersey: { row: 2, col: 1 },
  tank_top: { row: 2, col: 4 },
  polo: { row: 3, col: 0 },
  shirt: { row: 3, col: 1 },
  sweater: { row: 3, col: 2 },
  cardigan: { row: 3, col: 3 },
  overcoat: { row: 3, col: 4 },
};

const PHOTO_MOCKUP_SET = new Set<string>(Object.keys(CELL_BY_GARMENT));

let gridImage: HTMLImageElement | null = null;
let gridLoaded = false;
let gridFailed = false;

const sliceCache = new Map<string, string>();
const readyListeners = new Set<() => void>();

export function hasPhotoClothMockup(
  garment: GarmentType,
): garment is PhotoMockupGarment {
  return PHOTO_MOCKUP_SET.has(garment);
}

export function subscribePhotoMockupsReady(cb: () => void): () => void {
  readyListeners.add(cb);
  return () => {
    readyListeners.delete(cb);
  };
}

function ensureMockupGridLoaded(): void {
  if (typeof window === 'undefined' || gridImage || gridFailed) return;
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    gridLoaded = true;
    sliceCache.clear();
    readyListeners.forEach((cb) => cb());
  };
  img.onerror = () => {
    gridFailed = true;
  };
  img.src = PHOTO_MOCKUP_GRID_URL;
  gridImage = img;
}

if (typeof window !== 'undefined') {
  ensureMockupGridLoaded();
}

/**
 * Slices the user's 5x5 Monochrome Apparel Mockup Grid (rows 0..3 only; accessories on row 4 excluded)
 * into an individual square garment card.
 */
export function getClothMockupSliceUrl(
  garment: PhotoMockupGarment,
  color: GarmentColor,
  _side: 'front' | 'back' = 'front',
  size = 240,
): string | null {
  if (typeof document === 'undefined') return null;
  ensureMockupGridLoaded();
  if (!gridLoaded || !gridImage || gridImage.naturalWidth === 0) {
    return null;
  }

  const key = `${garment}-${color}-${size}`;
  const cached = sliceCache.get(key);
  if (cached) return cached;

  const cell =
    garment === 'tshirt' && color === 'white'
      ? { row: 0, col: 1 }
      : garment === 'tank_top' && color === 'white'
        ? { row: 2, col: 3 }
        : CELL_BY_GARMENT[garment];

  const imgW = gridImage.naturalWidth;
  const imgH = gridImage.naturalHeight;
  const cellW = imgW / 5;
  const cellH = imgH / 5;

  const padX = cellW * 0.015;
  const padY = cellH * 0.015;
  const sx = cell.col * cellW + padX;
  const sy = cell.row * cellH + padY;
  const sw = cellW - padX * 2;
  const sh = cellH - padY * 2;

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#050712';
  ctx.fillRect(0, 0, size, size);

  const aspect = sw / sh;
  let dw = size;
  let dh = size;
  if (aspect > 1) {
    dh = size / aspect;
  } else {
    dw = size * aspect;
  }
  const dx = (size - dw) * 0.5;
  const dy = (size - dh) * 0.5;
  ctx.drawImage(gridImage, sx, sy, sw, sh, dx, dy, dw, dh);

  const url = canvas.toDataURL('image/png');
  sliceCache.set(key, url);
  return url;
}

