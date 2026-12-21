import crypto from 'node:crypto';
import {
  getSupportedPrintSides,
  type GarmentColorId,
  type GarmentSizeId,
  type GarmentTypeId,
  type PrintSideId,
} from '@ascent/garment-engine';
import type {
  CurrencyCode,
  LayerKind,
  LayerSizeTier,
  PricedLayerInput,
  PricedLineResult,
} from '@ascent/pricing';

export interface DesignLayerRecord {
  id: string;
  kind: LayerKind;
  side: PrintSideId;
  sizeTier: LayerSizeTier;
  label: string;
  assetKey?: string;
  customText?: string;
  x: number;
  y: number;
  scale: number;
  rotationDeg: number;
}

export interface InventoryLevelSnapshot {
  sku: string;
  stocked_quantity: number;
  reserved_quantity: number;
  low_stock_threshold: number;
  allow_backorder: boolean;
}

export interface ImmutableOrderDesignSnapshotPayload {
  garmentTemplateId: string;
  templateVersion: number;
  variantSnapshot: {
    productId: string;
    variantId: string;
    sku: string;
    garmentType: GarmentTypeId;
    color: GarmentColorId;
    size: GarmentSizeId;
  };
  layersSnapshot: DesignLayerRecord[];
  pricingSnapshot: {
    currency: CurrencyCode;
    baseUnitUsdCents: number;
    customizationUnitUsdCents: number;
    unitUsdCents: number;
    unitMinor: number;
    lineSubtotalMinor: number;
    quantity: number;
    layerCharges: PricedLineResult['layerCharges'];
  };
  currencyCode: CurrencyCode;
  exchangeRateId: number | null;
  exchangeRateIqdPerUsd: number;
  previewImageKey: string;
}

const ALLOWED_KINDS = new Set<LayerKind>(['design', 'custom_name', 'text']);
const ALLOWED_SIZE_TIERS = new Set<LayerSizeTier>(['small', 'medium', 'large', 'xlarge']);
const MAX_LAYERS_PER_DESIGN = 20;
const SAFE_ASSET_KEY_REGEX = /^[a-zA-Z0-9][a-zA-Z0-9/_\-.]{1,180}$/;

export function cleanSafeText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export function sanitizeAssetKey(raw: unknown): string | null {
  if (raw === undefined || raw === null || raw === '') return null;
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (
    !SAFE_ASSET_KEY_REGEX.test(trimmed) ||
    trimmed.includes('..') ||
    trimmed.includes('//') ||
    /^(javascript|data|vbscript|file):/i.test(trimmed)
  ) {
    return null;
  }
  return trimmed;
}

export function isValidEmail(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (trimmed.length < 5 || trimmed.length > 254) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

export function validateDesignLayers(
  garmentType: GarmentTypeId,
  rawLayers: unknown,
): { ok: true; layers: DesignLayerRecord[] } | { ok: false; error: string } {
  if (!Array.isArray(rawLayers)) {
    return { ok: false, error: 'layers must be an array.' };
  }
  if (rawLayers.length > MAX_LAYERS_PER_DESIGN) {
    return { ok: false, error: `A design may have at most ${MAX_LAYERS_PER_DESIGN} layers.` };
  }

  const supportedSides = new Set<PrintSideId>(getSupportedPrintSides(garmentType));
  const seenIds = new Set<string>();
  const validated: DesignLayerRecord[] = [];

  for (let i = 0; i < rawLayers.length; i += 1) {
    const item = rawLayers[i];
    if (!item || typeof item !== 'object') {
      return { ok: false, error: `Layer at index ${i} must be an object.` };
    }
    const candidate = item as Record<string, unknown>;
    const id = cleanSafeText(candidate.id, 64);
    if (!id || !/^[a-zA-Z0-9_-]{1,64}$/.test(id)) {
      return { ok: false, error: `Layer at index ${i} has an invalid id.` };
    }
    if (seenIds.has(id)) {
      return { ok: false, error: `Duplicate layer id "${id}".` };
    }
    seenIds.add(id);

    const kind = candidate.kind as LayerKind;
    if (!ALLOWED_KINDS.has(kind)) {
      return { ok: false, error: `Layer "${id}" has unsupported kind.` };
    }

    const side = candidate.side as PrintSideId;
    if (!supportedSides.has(side)) {
      return {
        ok: false,
        error: `Print side "${String(candidate.side)}" is not supported on ${garmentType}.`,
      };
    }

    const sizeTier = candidate.sizeTier as LayerSizeTier;
    if (!ALLOWED_SIZE_TIERS.has(sizeTier)) {
      return { ok: false, error: `Layer "${id}" has invalid sizeTier.` };
    }

    const x = typeof candidate.x === 'number' ? candidate.x : 0;
    const y = typeof candidate.y === 'number' ? candidate.y : 0;
    const scale = typeof candidate.scale === 'number' ? candidate.scale : 1;
    const rotationDeg = typeof candidate.rotationDeg === 'number' ? candidate.rotationDeg : 0;

    if (!Number.isFinite(x) || x < -1 || x > 1) {
      return { ok: false, error: `Layer "${id}" x coordinate must be within [-1, 1].` };
    }
    if (!Number.isFinite(y) || y < -1 || y > 1) {
      return { ok: false, error: `Layer "${id}" y coordinate must be within [-1, 1].` };
    }
    if (!Number.isFinite(scale) || scale < 0.2 || scale > 2.0) {
      return { ok: false, error: `Layer "${id}" scale must be within [0.2, 2.0].` };
    }
    if (!Number.isFinite(rotationDeg) || rotationDeg < -180 || rotationDeg > 180) {
      return { ok: false, error: `Layer "${id}" rotationDeg must be within [-180, 180].` };
    }

    let assetKey: string | undefined;
    if (candidate.assetKey !== undefined && candidate.assetKey !== null && candidate.assetKey !== '') {
      const cleanedKey = sanitizeAssetKey(candidate.assetKey);
      if (!cleanedKey) {
        return { ok: false, error: `Layer "${id}" has an unsafe assetKey.` };
      }
      assetKey = cleanedKey;
    }

    const customText =
      candidate.customText !== undefined ? cleanSafeText(candidate.customText, 64) : undefined;
    if ((kind === 'custom_name' || kind === 'text') && (!customText || customText.length < 1)) {
      return { ok: false, error: `Layer "${id}" requires non-empty customText.` };
    }

    const label = cleanSafeText(candidate.label, 64) || customText || kind;

    validated.push({
      id,
      kind,
      side,
      sizeTier,
      label,
      ...(assetKey ? { assetKey } : {}),
      ...(customText ? { customText } : {}),
      x: Math.round(x * 10000) / 10000,
      y: Math.round(y * 10000) / 10000,
      scale: Math.round(scale * 10000) / 10000,
      rotationDeg: Math.round(rotationDeg * 100) / 100,
    });
  }

  return { ok: true, layers: validated };
}

export function toPricedLayers(layers: DesignLayerRecord[]): PricedLayerInput[] {
  return layers.map((layer) => ({
    id: layer.id,
    kind: layer.kind,
    side: layer.side,
    sizeTier: layer.sizeTier,
    label: layer.label,
  }));
}

export function evaluateInventoryAvailability(
  level: InventoryLevelSnapshot | null | undefined,
  requestedQty: number,
): { ok: true; available: number } | { ok: false; available: number; error: string } {
  if (!Number.isInteger(requestedQty) || requestedQty < 1 || requestedQty > 500) {
    return { ok: false, available: 0, error: 'Quantity must be an integer between 1 and 500.' };
  }
  if (!level) {
    return { ok: false, available: 0, error: 'Inventory record not found for requested SKU.' };
  }
  const available = Math.max(0, level.stocked_quantity - level.reserved_quantity);
  if (!level.allow_backorder && available < requestedQty) {
    return {
      ok: false,
      available,
      error: `Insufficient stock for ${level.sku}: requested ${requestedQty}, available ${available}.`,
    };
  }
  return { ok: true, available };
}

export function buildImmutableOrderDesignSnapshot(params: {
  garmentTemplateId: string;
  templateVersion: number;
  productId: string;
  variantId: string;
  sku: string;
  garmentType: GarmentTypeId;
  color: GarmentColorId;
  size: GarmentSizeId;
  layers: DesignLayerRecord[];
  pricedLine: PricedLineResult;
  exchangeRateId: number | null;
  exchangeRateIqdPerUsd: number;
  previewImageKey?: string | null;
}): ImmutableOrderDesignSnapshotPayload {
  const safePreview =
    sanitizeAssetKey(params.previewImageKey) ?? `previews/${params.garmentType}_${params.color}.png`;

  return {
    garmentTemplateId: params.garmentTemplateId,
    templateVersion: params.templateVersion,
    variantSnapshot: structuredClone({
      productId: params.productId,
      variantId: params.variantId,
      sku: params.sku,
      garmentType: params.garmentType,
      color: params.color,
      size: params.size,
    }),
    layersSnapshot: structuredClone(params.layers),
    pricingSnapshot: structuredClone({
      currency: params.pricedLine.currency,
      baseUnitUsdCents: params.pricedLine.baseUnitUsdCents,
      customizationUnitUsdCents: params.pricedLine.customizationUnitUsdCents,
      unitUsdCents: params.pricedLine.unitUsdCents,
      unitMinor: params.pricedLine.unitMinor,
      lineSubtotalMinor: params.pricedLine.lineSubtotalMinor,
      quantity: params.pricedLine.quantity,
      layerCharges: params.pricedLine.layerCharges,
    }),
    currencyCode: params.pricedLine.currency,
    exchangeRateId: params.exchangeRateId && params.exchangeRateId > 0 ? params.exchangeRateId : null,
    exchangeRateIqdPerUsd: params.exchangeRateIqdPerUsd,
    previewImageKey: safePreview,
  };
}

export function generateOrderNumber(now = new Date()): string {
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `ASC-${y}${m}${d}-${suffix}`;
}
