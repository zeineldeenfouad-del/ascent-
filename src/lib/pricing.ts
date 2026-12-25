import {
  GARMENT_CATALOG,
  isJerseyOnlyGarment,
  type CustomizationChargeItem,
  type DesignSide,
  type DesignSizeTier,
  type GarmentColor,
  type GarmentPricingBreakdown,
  type GarmentSize,
  type GarmentType,
  type LayerKind,
  type LayerSizeTier,
  type NameSizeTier,
  type OrderCustomizationRecord,
  type PlacedDesign,
  type StudioConfig,
} from '../types/studio.ts';
import type { BulkPricingTier, CustomizationPricingConfig } from '../types/marketplace.ts';
import { calculateTechniqueSurchargeUsd, getPrintTechnique, type PrintTechniqueId } from './printTechniques.ts';
import { defaultPrintZonesForGarment } from './garmentManifest.ts';
import { normalizedToPhysicalPlacement } from './printCoordinates.ts';

export const MAX_ITEM_QUANTITY = 500;

export const DEFAULT_BULK_PRICING_TIERS: BulkPricingTier[] = [
  { minQty: 25, discountPercent: 10 },
  { minQty: 100, discountPercent: 15 },
  { minQty: 250, discountPercent: 22 },
];

export function resolveBulkPricingTiers(override?: BulkPricingTier[]): BulkPricingTier[] {
  if (!Array.isArray(override) || override.length === 0) {
    return DEFAULT_BULK_PRICING_TIERS.map((t) => ({ ...t }));
  }
  const byMinQty = new Map<number, number>();
  for (const entry of override) {
    if (!entry || typeof entry !== 'object') continue;
    const minQty = Math.round(Number(entry.minQty));
    const discountPercent = Math.round(Number(entry.discountPercent) * 100) / 100;
    if (!Number.isFinite(minQty) || minQty < 2 || minQty > MAX_ITEM_QUANTITY) continue;
    if (!Number.isFinite(discountPercent) || discountPercent < 0 || discountPercent > 60) continue;
    byMinQty.set(minQty, discountPercent);
  }
  if (byMinQty.size === 0) {
    return DEFAULT_BULK_PRICING_TIERS.map((t) => ({ ...t }));
  }
  return Array.from(byMinQty, ([minQty, discountPercent]) => ({ minQty, discountPercent }))
    .sort((a, b) => a.minQty - b.minQty)
    .slice(0, 6);
}

export function getBulkDiscountPercent(
  quantity: number,
  tiers?: BulkPricingTier[],
): number {
  const qty = Math.max(0, Math.floor(Number(quantity) || 0));
  if (qty <= 1) return 0;
  const resolved = resolveBulkPricingTiers(tiers);
  let best = 0;
  for (const tier of resolved) {
    if (qty >= tier.minQty && tier.discountPercent > best) {
      best = tier.discountPercent;
    }
  }
  return best;
}

export interface BulkLinePricing {
  quantity: number;
  rawUnitPrice: number;
  discountPercent: number;
  effectiveUnitPrice: number;
  rawSubtotal: number;
  bulkSavingsUsd: number;
  lineSubtotal: number;
}

export function calculateBulkLinePricing(
  unitPrice: number,
  quantity: number,
  tiers?: BulkPricingTier[],
): BulkLinePricing {
  const qty = Math.min(MAX_ITEM_QUANTITY, Math.max(1, Math.round(Number(quantity) || 1)));
  const rawUnitPrice = roundMoney(Math.max(0, Number(unitPrice) || 0));
  const rawSubtotal = roundMoney(rawUnitPrice * qty);
  const discountPercent = getBulkDiscountPercent(qty, tiers);
  if (discountPercent <= 0) {
    return {
      quantity: qty,
      rawUnitPrice,
      discountPercent: 0,
      effectiveUnitPrice: rawUnitPrice,
      rawSubtotal,
      bulkSavingsUsd: 0,
      lineSubtotal: rawSubtotal,
    };
  }
  const bulkSavingsUsd = roundMoney(rawSubtotal * (discountPercent / 100));
  const lineSubtotal = roundMoney(Math.max(0, rawSubtotal - bulkSavingsUsd));
  const effectiveUnitPrice = roundMoney(lineSubtotal / qty);
  return {
    quantity: qty,
    rawUnitPrice,
    discountPercent,
    effectiveUnitPrice,
    rawSubtotal,
    bulkSavingsUsd,
    lineSubtotal,
  };
}

export const DESIGN_TIER_PRICES: Record<DesignSizeTier, number> = {
  small: 2,
  medium: 4,
  large: 6,
  xlarge: 10,
};

export const NAME_TIER_PRICES: Record<NameSizeTier, number> = {
  small: 2,
  medium: 4,
  large: 8,
};

function sanitizeTierPrice(raw: unknown, fallback: number): number {
  // An empty box means "not set", never free.
  if (raw === null || raw === undefined || (typeof raw === 'string' && !raw.trim())) return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return Math.round(Math.min(500, n) * 100) / 100;
}

export function resolveCustomizationPricing(
  override?: Partial<{
    designTierPrices?: Partial<Record<DesignSizeTier, number>>;
    nameTierPrices?: Partial<Record<NameSizeTier, number>>;
  }>,
): CustomizationPricingConfig {
  const d = override?.designTierPrices;
  const n = override?.nameTierPrices;
  return {
    designTierPrices: {
      small: sanitizeTierPrice(d?.small, DESIGN_TIER_PRICES.small),
      medium: sanitizeTierPrice(d?.medium, DESIGN_TIER_PRICES.medium),
      large: sanitizeTierPrice(d?.large, DESIGN_TIER_PRICES.large),
      xlarge: sanitizeTierPrice(d?.xlarge, DESIGN_TIER_PRICES.xlarge),
    },
    nameTierPrices: {
      small: sanitizeTierPrice(n?.small, NAME_TIER_PRICES.small),
      medium: sanitizeTierPrice(n?.medium, NAME_TIER_PRICES.medium),
      large: sanitizeTierPrice(n?.large, NAME_TIER_PRICES.large),
    },
  };
}

export const DESIGN_TIER_SCALES: Record<DesignSizeTier, number> = {
  small: 0.50,
  medium: 0.85,
  large: 1.15,
  xlarge: 1.48,
};

export const NAME_TIER_SCALES: Record<NameSizeTier, number> = {
  small: 0.52,
  medium: 0.86,
  large: 1.24,
};

export const DESIGN_TIER_LABELS: Record<DesignSizeTier, string> = {
  small: 'Small',
  medium: 'Medium',
  large: 'Large',
  xlarge: 'Extra-Large',
};

export const NAME_TIER_LABELS: Record<NameSizeTier, string> = {
  small: 'Small',
  medium: 'Medium',
  large: 'Large',
};

export function getPrintSizeCategory(
  sizeTier?: LayerSizeTier,
  scale?: number,
): 'S' | 'M' | 'L' | 'XL' | '2XL' {
  const s = typeof scale === 'number' && Number.isFinite(scale) ? scale : 0.85;
  if (s >= 1.62) return '2XL';
  if (sizeTier === 'xlarge' || s >= 1.32) return 'XL';
  if (sizeTier === 'large' || s >= 1.0) return 'L';
  if (sizeTier === 'small' || s < 0.65) return 'S';
  return 'M';
}

export const GARMENT_BASE_PRICE_MAP: Record<GarmentType, number> = GARMENT_CATALOG.reduce(
  (acc, item) => {
    acc[item.id] = item.price;
    return acc;
  },
  {} as Record<GarmentType, number>,
);

const GARMENT_LABEL_MAP: Record<GarmentType, string> = GARMENT_CATALOG.reduce(
  (acc, item) => {
    acc[item.id] = item.label;
    return acc;
  },
  {} as Record<GarmentType, string>,
);

export function getGarmentBasePrice(garment: GarmentType): number {
  return GARMENT_BASE_PRICE_MAP[garment] ?? 10;
}

export function isKitTextKind(kind: LayerKind): boolean {
  return (
    kind === 'custom_name' ||
    kind === 'jersey_number' ||
    kind === 'jersey_club_country'
  );
}

export function inferLayerKind(layer: Partial<PlacedDesign>): LayerKind {
  if (layer.kind === 'custom_name') return 'custom_name';
  if (layer.kind === 'jersey_number') return 'jersey_number';
  if (layer.kind === 'jersey_club_country') return 'jersey_club_country';
  if (layer.kind === 'design') return 'design';
  if (typeof layer.customText === 'string' && layer.customText.trim().length > 0) {
    return 'custom_name';
  }
  return 'design';
}

export function scaleToSizeTier(scale: number, kind: LayerKind): LayerSizeTier {
  const s = Number.isFinite(scale) ? scale : 0.85;
  if (isKitTextKind(kind)) {
    if (s < 0.65) return 'small';
    if (s < 1.05) return 'medium';
    return 'large';
  }
  if (s < 0.65) return 'small';
  if (s < 1.00) return 'medium';
  if (s < 1.32) return 'large';
  return 'xlarge';
}

export function getPresetScaleForTier(tier: LayerSizeTier, kind: LayerKind): number {
  if (isKitTextKind(kind)) {
    const nameTier: NameSizeTier = tier === 'xlarge' ? 'large' : tier;
    return NAME_TIER_SCALES[nameTier];
  }
  return DESIGN_TIER_SCALES[tier as DesignSizeTier] ?? DESIGN_TIER_SCALES.medium;
}

export function resolveEffectiveLayerTier(layer: Partial<PlacedDesign>): LayerSizeTier {
  const kind = inferLayerKind(layer);
  const rawTier = layer.sizeTier;
  if (isKitTextKind(kind)) {
    if (rawTier === 'small' || rawTier === 'medium' || rawTier === 'large') {
      return rawTier;
    }
    if (rawTier === 'xlarge') return 'large';
    return scaleToSizeTier(Number(layer.scale ?? 0.86), kind);
  }
  if (
    rawTier === 'small' ||
    rawTier === 'medium' ||
    rawTier === 'large' ||
    rawTier === 'xlarge'
  ) {
    return rawTier;
  }
  return scaleToSizeTier(Number(layer.scale ?? 0.85), 'design');
}

export function getLayerPrice(
  kind: LayerKind,
  tier: LayerSizeTier,
  customizationPricing?: CustomizationPricingConfig,
): number {
  const resolved = customizationPricing ? resolveCustomizationPricing(customizationPricing) : null;
  if (isKitTextKind(kind)) {
    const clampedTier: NameSizeTier = tier === 'xlarge' ? 'large' : tier;
    return resolved ? resolved.nameTierPrices[clampedTier] : NAME_TIER_PRICES[clampedTier];
  }
  const designPrices = resolved ? resolved.designTierPrices : DESIGN_TIER_PRICES;
  return designPrices[tier as DesignSizeTier] ?? designPrices.medium;
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

function clampCoord(val: unknown): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return 0;
  return Math.round(Math.min(1.5, Math.max(-1.5, n)) * 100) / 100;
}

function sanitizeSide(side: unknown): DesignSide {
  if (
    side === 'back' ||
    side === 'left_sleeve' ||
    side === 'right_sleeve'
  ) {
    return side;
  }
  return 'front';
}

export function calculateGarmentCustomizationPrice(params: {
  garment: GarmentType;
  color?: GarmentColor;
  size?: GarmentSize;
  layers?: PlacedDesign[];
  customizationPricing?: CustomizationPricingConfig;
}): GarmentPricingBreakdown {
  const garment: GarmentType =
    params.garment && GARMENT_BASE_PRICE_MAP[params.garment] !== undefined
      ? params.garment
      : 'tshirt';
  const garmentLabel = GARMENT_LABEL_MAP[garment] ?? 'T-Shirt';
  const basePrice = getGarmentBasePrice(garment);
  const jerseyOnly = isJerseyOnlyGarment(garment);
  const resolvedPricing = resolveCustomizationPricing(params.customizationPricing);

  const rawLayers = Array.isArray(params.layers) ? params.layers : [];
  // Strictly deduplicate by layer ID so a single layer is never charged twice
  const seenIds = new Set<string>();
  const lineItems: CustomizationChargeItem[] = [];

  let smallDesignCount = 0;
  let mediumDesignCount = 0;
  let largeDesignCount = 0;
  let xlargeDesignCount = 0;
  let smallNameCount = 0;
  let mediumNameCount = 0;
  let largeNameCount = 0;

  for (let i = 0; i < rawLayers.length; i++) {
    const layer = rawLayers[i];
    if (!layer || typeof layer !== 'object') continue;
    const id =
      typeof layer.id === 'string' && layer.id.trim()
        ? layer.id.trim()
        : `layer_${i}`;
    if (seenIds.has(id)) continue;

    const kind = inferLayerKind(layer);
    if (jerseyOnly && !isKitTextKind(kind)) {
      continue;
    }
    seenIds.add(id);

    const sizeTier = resolveEffectiveLayerTier(layer);
    const price = getLayerPrice(kind, sizeTier, resolvedPricing);
    const scaleNum = Number(layer.scale);
    const scale = Number.isFinite(scaleNum)
      ? Math.round(Math.min(2.0, Math.max(0.2, scaleNum)) * 100) / 100
      : getPresetScaleForTier(sizeTier, kind);

    if (isKitTextKind(kind)) {
      if (sizeTier === 'small') smallNameCount += 1;
      else if (sizeTier === 'medium') mediumNameCount += 1;
      else largeNameCount += 1;
    } else {
      if (sizeTier === 'small') smallDesignCount += 1;
      else if (sizeTier === 'medium') mediumDesignCount += 1;
      else if (sizeTier === 'large') largeDesignCount += 1;
      else xlargeDesignCount += 1;
    }

    const fallbackLabel =
      kind === 'jersey_number'
        ? `#${(layer.customText || layer.label || '10').trim()}`
        : kind === 'jersey_club_country'
          ? (layer.customText || layer.label || 'CLUB / COUNTRY').trim()
          : kind === 'custom_name'
            ? (layer.customText || layer.label || 'Custom Name').trim()
            : (layer.label || layer.designId || 'Graphic Design').trim();

    lineItems.push({
      id,
      kind,
      label: fallbackLabel.slice(0, 64),
      sizeTier,
      side: sanitizeSide(layer.side),
      x: clampCoord(layer.x),
      y: clampCoord(layer.y),
      scale,
      price,
    });
  }

  const smallDesignTotal = roundMoney(smallDesignCount * resolvedPricing.designTierPrices.small);
  const mediumDesignTotal = roundMoney(mediumDesignCount * resolvedPricing.designTierPrices.medium);
  const largeDesignTotal = roundMoney(largeDesignCount * resolvedPricing.designTierPrices.large);
  const xlargeDesignTotal = roundMoney(xlargeDesignCount * resolvedPricing.designTierPrices.xlarge);

  const smallNameTotal = roundMoney(smallNameCount * resolvedPricing.nameTierPrices.small);
  const mediumNameTotal = roundMoney(mediumNameCount * resolvedPricing.nameTierPrices.medium);
  const largeNameTotal = roundMoney(largeNameCount * resolvedPricing.nameTierPrices.large);

  const designCount =
    smallDesignCount + mediumDesignCount + largeDesignCount + xlargeDesignCount;
  const nameCount = smallNameCount + mediumNameCount + largeNameCount;

  const designsTotal = roundMoney(
    smallDesignTotal + mediumDesignTotal + largeDesignTotal + xlargeDesignTotal,
  );
  const namesTotal = roundMoney(smallNameTotal + mediumNameTotal + largeNameTotal);
  const customizationTotal = roundMoney(designsTotal + namesTotal);
  const unitPrice = roundMoney(basePrice + customizationTotal);

  return {
    garment,
    garmentLabel,
    basePrice,
    designCount,
    nameCount,
    smallDesignCount,
    smallDesignTotal,
    mediumDesignCount,
    mediumDesignTotal,
    largeDesignCount,
    largeDesignTotal,
    xlargeDesignCount,
    xlargeDesignTotal,
    smallNameCount,
    smallNameTotal,
    mediumNameCount,
    mediumNameTotal,
    largeNameCount,
    largeNameTotal,
    designsTotal,
    namesTotal,
    customizationTotal,
    unitPrice,
    lineItems,
  };
}

/** What the chosen print technique adds to one piece. Standard DTG printing costs nothing extra. */
export function layersTechniqueSurchargeUsd(params: {
  garment: GarmentType;
  size: GarmentSize;
  layers: PlacedDesign[];
  technique?: string;
  quantity?: number;
}): number {
  const techniqueId = getPrintTechnique(params.technique).id;
  if (techniqueId === 'dtg' || params.layers.length === 0) return 0;
  const zones = defaultPrintZonesForGarment(params.garment);
  let total = 0;
  for (const l of params.layers) {
    const zone = zones.find((z) => z.side === l.side) ?? zones[0];
    const phys = normalizedToPhysicalPlacement(
      zone,
      {
        x: Number(l.x) || 0,
        y: Number(l.y) || 0,
        scale: Number(l.scale) || 0.85,
        rotation: Number(l.rotation) || 0,
      },
      params.size,
    );
    total += calculateTechniqueSurchargeUsd(techniqueId, phys.areaMm2, params.quantity ?? 1);
  }
  return roundMoney(total);
}

/** Price of one Studio piece as checkout will charge it: the shop's own garment price plus the print technique. */
export function priceStudioPiece(
  config: Pick<StudioConfig, 'garment' | 'color' | 'size' | 'layers' | 'printTechnique'>,
  options?: {
    priceOverrides?: Partial<Record<GarmentType, { price: number }>>;
    customizationPricing?: CustomizationPricingConfig;
  },
): GarmentPricingBreakdown & { printSurchargeUsd: number } {
  const raw = calculateGarmentCustomizationPrice({
    ...config,
    customizationPricing: options?.customizationPricing,
  });
  const override = options?.priceOverrides?.[config.garment];
  const basePrice =
    override && Number.isFinite(override.price) && override.price > 0
      ? roundMoney(override.price)
      : raw.basePrice;
  const printSurchargeUsd = layersTechniqueSurchargeUsd({
    garment: config.garment,
    size: config.size,
    layers: config.layers,
    technique: config.printTechnique,
  });
  const customizationTotal = roundMoney(raw.customizationTotal + printSurchargeUsd);
  return {
    ...raw,
    basePrice,
    designsTotal: roundMoney(raw.designsTotal + printSurchargeUsd),
    customizationTotal,
    unitPrice: roundMoney(basePrice + customizationTotal),
    printSurchargeUsd,
  };
}

export interface RecomputedOrderItem {
  id: string;
  garment: GarmentType;
  garmentLabel: string;
  color: GarmentColor;
  size: GarmentSize;
  quantity: number;
  basePrice: number;
  designsTotal: number;
  namesTotal: number;
  customizationTotal: number;
  printTechnique?: PrintTechniqueId;
  printSurchargeUsd?: number;
  bulkDiscountPercent?: number;
  bulkSavingsUsd?: number;
  unitPrice: number;
  lineSubtotal: number;
  breakdown: GarmentPricingBreakdown;
}

/**
 * Deterministic signature so two different designs, print techniques, or sizes of the
 * same garment variant remain separate cart lines.
 */
export function buildCartDesignSignature(config: Partial<StudioConfig>): string {
  const layersKey = (config.layers ?? [])
    .map(
      (l) =>
        `${l.side}:${l.designId}:${l.kind ?? 'design'}:${Math.round((l.x ?? 0) * 100)}:${Math.round((l.y ?? 0) * 100)}:${Math.round((l.scale ?? 1) * 100)}:${Math.round(l.rotation ?? 0)}:${Math.round((l.opacity ?? 1) * 100)}:${l.customText ?? ''}`,
    )
    .sort()
    .join('|');
  return [
    config.garment ?? 'tshirt',
    config.color ?? 'black',
    config.fabricToneHex ?? '',
    config.size ?? 'M',
    config.printTechnique ?? 'dtg',
    layersKey,
  ].join('::');
}

export interface PromoCodeSpec {
  code: string;
  discountRate: number;
  label: string;
}

export const PROMO_CODES: Record<string, PromoCodeSpec> = {
  ASCENT10: { code: 'ASCENT10', discountRate: 0.1, label: '10% Studio Welcome' },
  NEON15: { code: 'NEON15', discountRate: 0.15, label: '15% Purple Neon Drop' },
  ATELIER20: { code: 'ATELIER20', discountRate: 0.2, label: '20% Atelier VIP' },
};

export interface PromoValidationResult {
  valid: boolean;
  code: string;
  discountRate: number;
  discountAmount: number;
  label?: string;
  message?: string;
}

export function applyPromoDiscount(
  subtotal: number,
  rawPromoCode?: string,
  liveCoupons?: Array<{
    code: string;
    discountType?: 'percent' | 'fixed';
    discountRate: number;
    fixedAmountUsd?: number;
    minSubtotalUsd?: number;
    label: string;
    active?: boolean;
    expiresAt?: string;
    maxUses?: number;
    usedCount?: number;
  }>,
): PromoValidationResult {
  const normalized = (rawPromoCode ?? '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!normalized) {
    return {
      valid: false,
      code: '',
      discountRate: 0,
      discountAmount: 0,
    };
  }
  const liveMatch = liveCoupons?.find((c) => c.code.toUpperCase() === normalized);
  if (liveMatch) {
    if (liveMatch.active === false) {
      return {
        valid: false,
        code: liveMatch.code,
        discountRate: 0,
        discountAmount: 0,
        message: `Promo code "${liveMatch.code}" is currently paused.`,
      };
    }
    if (liveMatch.expiresAt) {
      const endOfDay = Date.parse(`${liveMatch.expiresAt}T23:59:59.999Z`);
      if (Number.isFinite(endOfDay) && Date.now() > endOfDay) {
        return {
          valid: false,
          code: liveMatch.code,
          discountRate: 0,
          discountAmount: 0,
          message: `Promo code "${liveMatch.code}" expired on ${liveMatch.expiresAt}.`,
        };
      }
    }
    if (
      typeof liveMatch.maxUses === 'number' &&
      liveMatch.maxUses > 0 &&
      (liveMatch.usedCount ?? 0) >= liveMatch.maxUses
    ) {
      return {
        valid: false,
        code: liveMatch.code,
        discountRate: 0,
        discountAmount: 0,
        message: `Promo code "${liveMatch.code}" has reached its usage limit.`,
      };
    }
    const minSub = Math.max(0, Number(liveMatch.minSubtotalUsd) || 0);
    if (subtotal < minSub) {
      return {
        valid: false,
        code: liveMatch.code,
        discountRate: 0,
        discountAmount: 0,
        message: `Minimum order of $${minSub.toFixed(2)} required for "${liveMatch.code}".`,
      };
    }
    if (
      liveMatch.discountType === 'fixed' &&
      typeof liveMatch.fixedAmountUsd === 'number' &&
      liveMatch.fixedAmountUsd > 0
    ) {
      const discountAmount = roundMoney(Math.min(subtotal, liveMatch.fixedAmountUsd));
      return {
        valid: true,
        code: liveMatch.code,
        discountRate: subtotal > 0 ? roundMoney(discountAmount / subtotal) : 0,
        discountAmount,
        label: liveMatch.label,
        message: `${liveMatch.label} applied (-$${discountAmount.toFixed(2)})`,
      };
    }
    const rate = Math.min(0.9, Math.max(0, Number(liveMatch.discountRate) || 0));
    const discountAmount = roundMoney(subtotal * rate);
    return {
      valid: true,
      code: liveMatch.code,
      discountRate: rate,
      discountAmount,
      label: liveMatch.label,
      message: `${liveMatch.label} applied (-$${discountAmount.toFixed(2)})`,
    };
  }
  const spec = PROMO_CODES[normalized];
  if (!spec) {
    return {
      valid: false,
      code: normalized,
      discountRate: 0,
      discountAmount: 0,
      message: `Promo code "${normalized}" is invalid or expired.`,
    };
  }
  const discountAmount = roundMoney(subtotal * spec.discountRate);
  return {
    valid: true,
    code: spec.code,
    discountRate: spec.discountRate,
    discountAmount,
    label: spec.label,
    message: `${spec.label} applied (-$${discountAmount.toFixed(2)})`,
  };
}

export interface RecomputedOrderValidation {
  items: RecomputedOrderItem[];
  itemsCount: number;
  basePriceTotal: number;
  designsTotal: number;
  namesTotal: number;
  customizationTotal: number;
  bulkDiscountTotal: number;
  subtotalAmount: number;
  promoCode?: string;
  discountAmount: number;
  promoLabel?: string;
  totalAmount: number;
  customizations: OrderCustomizationRecord[];
  pricingBreakdownText: string;
}

export function validateAndRecomputeCartOrder(
  rawItems: Array<{
    id?: string;
    quantity?: number;
    config?: Partial<StudioConfig>;
    garment?: GarmentType;
    color?: GarmentColor;
    size?: GarmentSize;
    layers?: PlacedDesign[];
  }>,
  promoCodeInput?: string,
  options?: {
    liveCoupons?: Array<{
      code: string;
      discountType?: 'percent' | 'fixed';
      discountRate: number;
      fixedAmountUsd?: number;
      minSubtotalUsd?: number;
      label: string;
      active?: boolean;
      expiresAt?: string;
      maxUses?: number;
      usedCount?: number;
    }>;
    priceOverrides?: Partial<Record<GarmentType, { price: number }>>;
    customizationPricing?: CustomizationPricingConfig;
    bulkPricingTiers?: BulkPricingTier[];
  },
): RecomputedOrderValidation {
  const items: RecomputedOrderItem[] = [];
  const customizations: OrderCustomizationRecord[] = [];
  let itemsCount = 0;
  let basePriceTotal = 0;
  let designsTotal = 0;
  let namesTotal = 0;
  let bulkDiscountTotal = 0;
  const textLines: string[] = [];

  for (let idx = 0; idx < rawItems.length; idx++) {
    const raw = rawItems[idx];
    if (!raw || typeof raw !== 'object') continue;
    const cfg = raw.config ?? {};
    const garmentRaw = (cfg.garment ?? raw.garment ?? 'tshirt') as GarmentType;
    const garment: GarmentType =
      GARMENT_BASE_PRICE_MAP[garmentRaw] !== undefined ? garmentRaw : 'tshirt';
    const color: GarmentColor =
      (cfg.color ?? raw.color) === 'white' ? 'white' : 'black';
    const size = (cfg.size ?? raw.size ?? 'M') as GarmentSize;
    const layers = Array.isArray(cfg.layers)
      ? cfg.layers
      : Array.isArray(raw.layers)
        ? raw.layers
        : [];
    const qtyRaw = Number(raw.quantity ?? 1);
    const quantity = Number.isFinite(qtyRaw)
      ? Math.min(MAX_ITEM_QUANTITY, Math.max(1, Math.round(qtyRaw)))
      : 1;

    const rawBreakdown = calculateGarmentCustomizationPrice({
      garment,
      color,
      size,
      layers,
      customizationPricing: options?.customizationPricing,
    });
    const override = options?.priceOverrides?.[garment];
    const effectiveBase =
      override && Number.isFinite(override.price) && override.price > 0
        ? roundMoney(override.price)
        : rawBreakdown.basePrice;
    const printTechniqueRaw = cfg.printTechnique;
    const techniqueId: PrintTechniqueId | undefined = printTechniqueRaw
      ? getPrintTechnique(printTechniqueRaw).id
      : undefined;
    const printSurchargeUsd = techniqueId
      ? layersTechniqueSurchargeUsd({ garment, size, layers, technique: techniqueId, quantity })
      : 0;

    const breakdown: GarmentPricingBreakdown =
      effectiveBase !== rawBreakdown.basePrice || printSurchargeUsd > 0
        ? {
            ...rawBreakdown,
            basePrice: effectiveBase,
            customizationTotal: roundMoney(rawBreakdown.customizationTotal + printSurchargeUsd),
            unitPrice: roundMoney(effectiveBase + rawBreakdown.customizationTotal + printSurchargeUsd),
          }
        : rawBreakdown;

    const bulkLine = calculateBulkLinePricing(
      breakdown.unitPrice,
      quantity,
      options?.bulkPricingTiers,
    );
    const lineSubtotal = bulkLine.lineSubtotal;
    itemsCount += quantity;
    basePriceTotal = roundMoney(basePriceTotal + breakdown.basePrice * quantity);
    designsTotal = roundMoney(designsTotal + breakdown.designsTotal * quantity + printSurchargeUsd * quantity);
    namesTotal = roundMoney(namesTotal + breakdown.namesTotal * quantity);
    bulkDiscountTotal = roundMoney(bulkDiscountTotal + bulkLine.bulkSavingsUsd);

    const techLabel = techniqueId && techniqueId !== 'dtg' ? ` · ${getPrintTechnique(techniqueId).shortLabel}` : '';
    const itemTitle = `${quantity}x ${breakdown.garmentLabel} (${color.toUpperCase()} · ${size}${techLabel})`;
    const itemCharges: string[] = [`Base $${breakdown.basePrice.toFixed(2)}`];

    for (const c of breakdown.lineItems) {
      customizations.push({
        itemLabel: itemTitle,
        kind: c.kind,
        label: c.label,
        sizeTier: c.sizeTier,
        side: c.side,
        x: c.x,
        y: c.y,
        price: c.price,
      });
      itemCharges.push(
        `${c.kind === 'custom_name' ? 'Name' : 'Design'} "${c.label}" [${c.sizeTier.toUpperCase()} · ${c.side}] +$${c.price.toFixed(2)}`,
      );
    }
    if (printSurchargeUsd > 0 && techniqueId) {
      itemCharges.push(`Print Technique ${getPrintTechnique(techniqueId).shortLabel} +$${printSurchargeUsd.toFixed(2)}`);
    }
    if (bulkLine.discountPercent > 0) {
      itemCharges.push(`Bulk -${bulkLine.discountPercent}% (-$${bulkLine.bulkSavingsUsd.toFixed(2)})`);
    }

    textLines.push(
      `${itemTitle}: ${itemCharges.join(', ')} = $${lineSubtotal.toFixed(2)}`,
    );

    items.push({
      id: typeof raw.id === 'string' && raw.id ? raw.id : `item_${idx + 1}`,
      garment,
      garmentLabel: breakdown.garmentLabel,
      color,
      size,
      quantity,
      basePrice: breakdown.basePrice,
      designsTotal: roundMoney(breakdown.designsTotal + printSurchargeUsd),
      namesTotal: breakdown.namesTotal,
      customizationTotal: breakdown.customizationTotal,
      ...(techniqueId ? { printTechnique: techniqueId } : {}),
      ...(printSurchargeUsd > 0 ? { printSurchargeUsd } : {}),
      ...(bulkLine.discountPercent > 0
        ? {
            bulkDiscountPercent: bulkLine.discountPercent,
            bulkSavingsUsd: bulkLine.bulkSavingsUsd,
          }
        : {}),
      unitPrice: bulkLine.effectiveUnitPrice,
      lineSubtotal,
      breakdown,
    });
  }

  const customizationTotal = roundMoney(designsTotal + namesTotal);
  const rawSubtotalAmount = roundMoney(basePriceTotal + customizationTotal);
  const subtotalAmount = roundMoney(Math.max(0, rawSubtotalAmount - bulkDiscountTotal));
  const promo = applyPromoDiscount(subtotalAmount, promoCodeInput, options?.liveCoupons);
  const discountAmount = promo.valid ? promo.discountAmount : 0;
  const totalAmount = roundMoney(Math.max(0, subtotalAmount - discountAmount));

  textLines.push(
    promo.valid
      ? `Base: $${basePriceTotal.toFixed(2)} | Designs: $${designsTotal.toFixed(2)} | Names: $${namesTotal.toFixed(2)}${bulkDiscountTotal > 0 ? ` | Bulk Savings: -$${bulkDiscountTotal.toFixed(2)}` : ''} | Promo (${promo.code}): -$${discountAmount.toFixed(2)} | Final Total: $${totalAmount.toFixed(2)}`
      : `Base: $${basePriceTotal.toFixed(2)} | Designs: $${designsTotal.toFixed(2)} | Names: $${namesTotal.toFixed(2)}${bulkDiscountTotal > 0 ? ` | Bulk Savings: -$${bulkDiscountTotal.toFixed(2)}` : ''} | Final Total: $${totalAmount.toFixed(2)}`,
  );

  return {
    items,
    itemsCount,
    basePriceTotal,
    designsTotal,
    namesTotal,
    customizationTotal,
    bulkDiscountTotal,
    subtotalAmount,
    ...(promo.valid ? { promoCode: promo.code, promoLabel: promo.label } : {}),
    discountAmount,
    totalAmount,
    customizations: customizations.slice(0, 30),
    pricingBreakdownText: textLines.join('\n').slice(0, 1400),
  };
}
