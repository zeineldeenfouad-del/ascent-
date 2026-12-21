import type { MarketplaceProduct } from '../types/marketplace.ts';

export const ALLOWED_PRINTABLE_ZONES = [
  'front',
  'back',
  'chest',
  'upper_back',
  'lower_back',
  'left_sleeve',
  'right_sleeve',
] as const;

export type PrintableZoneId = (typeof ALLOWED_PRINTABLE_ZONES)[number];

export const PRINTABLE_ZONE_LABELS: Record<PrintableZoneId, string> = {
  front: 'Center Front',
  back: 'Center Back',
  chest: 'Left Chest',
  upper_back: 'Upper Back',
  lower_back: 'Lower Back',
  left_sleeve: 'Left Sleeve',
  right_sleeve: 'Right Sleeve',
};

export const MAX_MODEL_BYTES = 9 * 1024 * 1024; // 9 MB raw (~12 MB base64, safely inside 14 MB body limit)
export const MAX_PRODUCT_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB

const SAFE_MODEL_FILENAME_RE = /^[a-zA-Z0-9_-]+\.(glb|gltf|usdz)$/;
const SAFE_IMAGE_FILENAME_RE = /^[a-zA-Z0-9_-]+\.(png|jpg|jpeg|webp)$/;

export function isSafeModelFilename(name: string): boolean {
  return SAFE_MODEL_FILENAME_RE.test(name);
}

export function isSafeProductImageFilename(name: string): boolean {
  return SAFE_IMAGE_FILENAME_RE.test(name);
}

/**
 * Validates raw uploaded 3D model bytes:
 * - `.glb`: must start with magic bytes `glTF` (0x67 0x6C 0x54 0x46) and version 2.
 * - `.gltf`: must parse as JSON object containing `asset.version` string.
 * - `.usdz`: must be a valid ZIP container starting with `PK\x03\x04` magic bytes.
 */
export function validate3dModelBuffer(
  buffer: Uint8Array,
  ext: 'glb' | 'gltf' | 'usdz',
): { ok: true } | { ok: false; error: string } {
  if (!buffer || buffer.byteLength === 0) {
    return { ok: false, error: 'Uploaded 3D model file is empty.' };
  }
  if (buffer.byteLength > MAX_MODEL_BYTES) {
    return { ok: false, error: '3D model must be 9 MB or smaller.' };
  }
  if (ext === 'usdz') {
    if (
      buffer.byteLength < 30 ||
      buffer[0] !== 0x50 ||
      buffer[1] !== 0x4b ||
      (buffer[2] !== 0x03 && buffer[2] !== 0x05)
    ) {
      return { ok: false, error: 'File does not contain a valid USDZ (ZIP) archive header.' };
    }
    return { ok: true };
  }
  if (ext === 'glb') {
    if (buffer.byteLength < 12) {
      return { ok: false, error: 'Invalid GLB binary header.' };
    }
    const isMagic =
      buffer[0] === 0x67 &&
      buffer[1] === 0x6c &&
      buffer[2] === 0x54 &&
      buffer[3] === 0x46;
    if (!isMagic) {
      return { ok: false, error: 'File does not contain a valid GLB (glTF binary) header.' };
    }
    const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
    const version = view.getUint32(4, true);
    if (version !== 2) {
      return { ok: false, error: `Unsupported GLB version (${version}). Please upload GLB 2.0.` };
    }
    return { ok: true };
  }

  try {
    const text = new TextDecoder('utf-8', { fatal: false }).decode(buffer);
    const parsed = JSON.parse(text) as { asset?: { version?: unknown } };
    if (!parsed || typeof parsed !== 'object' || typeof parsed.asset?.version !== 'string') {
      return { ok: false, error: 'Invalid glTF JSON: missing asset.version field.' };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'Invalid glTF file: could not parse JSON.' };
  }
}

export function sanitizePrintableZones(zones: unknown): PrintableZoneId[] {
  if (!Array.isArray(zones)) return ['front', 'back'];
  const valid = zones
    .map((z) => String(z).trim().toLowerCase())
    .filter((z): z is PrintableZoneId =>
      (ALLOWED_PRINTABLE_ZONES as readonly string[]).includes(z),
    );
  return valid.length > 0 ? Array.from(new Set(valid)) : ['front', 'back'];
}

export function sanitizeStringList(input: unknown, maxItems = 16, maxLen = 32): string[] {
  if (!Array.isArray(input)) return [];
  const out: string[] = [];
  for (const item of input) {
    const trimmed = String(item ?? '').trim().slice(0, maxLen);
    if (trimmed && !out.includes(trimmed)) out.push(trimmed);
    if (out.length >= maxItems) break;
  }
  return out;
}

export function isProductPurchasable(product?: Partial<MarketplaceProduct> | null): {
  purchasable: boolean;
  reason?: string;
} {
  if (!product) return { purchasable: false, reason: 'Product is no longer available.' };
  if (product.hiddenFromStore || product.status === 'archived' || product.status === 'draft') {
    return { purchasable: false, reason: `"${product.title || 'Item'}" is currently unavailable.` };
  }
  if (product.availability === 'out_of_stock' || product.stockQty === 0) {
    return { purchasable: false, reason: `"${product.title || 'Item'}" is currently out of stock.` };
  }
  return { purchasable: true };
}

/**
 * Normalizes a safe printable-area nudge step, clamping coordinates strictly inside [-0.92, 0.92]
 * so designs stay inside the garment's printable zone.
 */
export function clampPrintableCoord(val: number, limit = 0.92): number {
  if (!Number.isFinite(val)) return 0;
  return Number(Math.max(-limit, Math.min(limit, val)).toFixed(2));
}

export const DESIGN_ZONE_PRESETS: Array<{
  id: PrintableZoneId;
  label: string;
  side: 'front' | 'back' | 'left_sleeve' | 'right_sleeve';
  x: number;
  y: number;
  scale: number;
}> = [
  { id: 'front', label: 'Center Front', side: 'front', x: 0, y: 0.08, scale: 0.85 },
  { id: 'chest', label: 'Left Chest', side: 'front', x: 0.34, y: 0.28, scale: 0.42 },
  { id: 'back', label: 'Center Back', side: 'back', x: 0, y: 0.08, scale: 0.95 },
  { id: 'upper_back', label: 'Upper Back', side: 'back', x: 0, y: 0.36, scale: 0.72 },
  { id: 'lower_back', label: 'Lower Back', side: 'back', x: 0, y: -0.32, scale: 0.72 },
  { id: 'left_sleeve', label: 'Left Sleeve', side: 'left_sleeve', x: 0, y: 0, scale: 0.65 },
  { id: 'right_sleeve', label: 'Right Sleeve', side: 'right_sleeve', x: 0, y: 0, scale: 0.65 },
];
