import type { CouponSpec, MarketplaceProduct } from '../types/marketplace';
import type { GarmentType } from '../types/studio';

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

export interface DirectClothDiscountResult {
  regularPrice: number;
  salePrice: number;
  discountPercent: number;
  hasDiscount: boolean;
}

export function applyDirectClothDiscount(
  regularPriceInput: number,
  mode: 'none' | 'percent' | 'sale_price',
  valueInput: number,
): DirectClothDiscountResult {
  const regularPrice = roundMoney(Math.min(5000, Math.max(0.5, Number(regularPriceInput) || 0.5)));

  if (mode === 'none' || !Number.isFinite(valueInput) || valueInput <= 0) {
    return {
      regularPrice,
      salePrice: regularPrice,
      discountPercent: 0,
      hasDiscount: false,
    };
  }

  if (mode === 'percent') {
    const pct = Math.min(90, Math.max(1, Math.round(valueInput)));
    const salePrice = roundMoney(Math.max(0.5, regularPrice * (1 - pct / 100)));
    return {
      regularPrice,
      salePrice,
      discountPercent: Math.round(((regularPrice - salePrice) / regularPrice) * 100),
      hasDiscount: salePrice < regularPrice,
    };
  }

  const clampedSale = roundMoney(Math.min(regularPrice, Math.max(0.5, valueInput)));
  if (clampedSale >= regularPrice) {
    return {
      regularPrice,
      salePrice: regularPrice,
      discountPercent: 0,
      hasDiscount: false,
    };
  }

  return {
    regularPrice,
    salePrice: clampedSale,
    discountPercent: Math.round(((regularPrice - clampedSale) / regularPrice) * 100),
    hasDiscount: true,
  };
}

export interface CouponEvaluationResult {
  valid: boolean;
  code: string;
  discountType: 'percent' | 'fixed';
  discountRate: number;
  discountAmount: number;
  label?: string;
  message: string;
}

export function computeEffectiveCouponDiscount(
  subtotal: number,
  coupons: CouponSpec[],
  rawCode?: string,
  nowMs = Date.now(),
): CouponEvaluationResult {
  const normalized = (rawCode ?? '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!normalized) {
    return {
      valid: false,
      code: '',
      discountType: 'percent',
      discountRate: 0,
      discountAmount: 0,
      message: 'Enter a promo code.',
    };
  }

  const spec = coupons.find((c) => c.code.toUpperCase() === normalized);
  if (!spec) {
    return {
      valid: false,
      code: normalized,
      discountType: 'percent',
      discountRate: 0,
      discountAmount: 0,
      message: `Promo code "${normalized}" is invalid or does not exist.`,
    };
  }

  if (!spec.active) {
    return {
      valid: false,
      code: spec.code,
      discountType: spec.discountType ?? 'percent',
      discountRate: 0,
      discountAmount: 0,
      message: `Promo code "${spec.code}" is currently paused.`,
    };
  }

  if (spec.expiresAt) {
    const endOfDay = Date.parse(`${spec.expiresAt}T23:59:59.999Z`);
    if (Number.isFinite(endOfDay) && nowMs > endOfDay) {
      return {
        valid: false,
        code: spec.code,
        discountType: spec.discountType ?? 'percent',
        discountRate: 0,
        discountAmount: 0,
        message: `Promo code "${spec.code}" expired on ${spec.expiresAt}.`,
      };
    }
  }

  if (
    typeof spec.maxUses === 'number' &&
    spec.maxUses > 0 &&
    (spec.usedCount ?? 0) >= spec.maxUses
  ) {
    return {
      valid: false,
      code: spec.code,
      discountType: spec.discountType ?? 'percent',
      discountRate: 0,
      discountAmount: 0,
      message: `Promo code "${spec.code}" has reached its usage limit.`,
    };
  }

  const minSub = Math.max(0, Number(spec.minSubtotalUsd) || 0);
  if (subtotal < minSub) {
    return {
      valid: false,
      code: spec.code,
      discountType: spec.discountType ?? 'percent',
      discountRate: 0,
      discountAmount: 0,
      message: `Minimum order of $${minSub.toFixed(2)} required for "${spec.code}".`,
    };
  }

  const discountType: 'percent' | 'fixed' =
    spec.discountType === 'fixed' && typeof spec.fixedAmountUsd === 'number' && spec.fixedAmountUsd > 0
      ? 'fixed'
      : 'percent';

  if (discountType === 'fixed') {
    const fixedAmt = roundMoney(Math.min(subtotal, Math.max(0, spec.fixedAmountUsd ?? 0)));
    return {
      valid: true,
      code: spec.code,
      discountType: 'fixed',
      discountRate: subtotal > 0 ? roundMoney(fixedAmt / subtotal) : 0,
      discountAmount: fixedAmt,
      label: spec.label,
      message: `${spec.label} applied (-$${fixedAmt.toFixed(2)})`,
    };
  }

  const rate = Math.min(0.9, Math.max(0, Number(spec.discountRate) || 0));
  const discountAmount = roundMoney(subtotal * rate);
  return {
    valid: true,
    code: spec.code,
    discountType: 'percent',
    discountRate: rate,
    discountAmount,
    label: spec.label,
    message: `${spec.label} applied (-$${discountAmount.toFixed(2)})`,
  };
}

export function validateCouponPayload(
  raw: Partial<CouponSpec>,
): { ok: true; spec: CouponSpec } | { ok: false; error: string } {
  const code = String(raw.code ?? '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 20);

  if (!code || code.length < 2) {
    return { ok: false, error: 'Code must be 2–20 letters or numbers.' };
  }

  const discountType: 'percent' | 'fixed' = raw.discountType === 'fixed' ? 'fixed' : 'percent';
  const minSubtotalUsd = roundMoney(Math.max(0, Math.min(5000, Number(raw.minSubtotalUsd) || 0)));

  let expiresAt: string | undefined;
  if (typeof raw.expiresAt === 'string' && raw.expiresAt.trim()) {
    const trimmed = raw.expiresAt.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      return { ok: false, error: 'Expiry date must be YYYY-MM-DD.' };
    }
    expiresAt = trimmed;
  }

  let maxUses: number | undefined;
  if (raw.maxUses !== undefined && raw.maxUses !== null && String(raw.maxUses) !== '') {
    const parsedMax = Math.round(Number(raw.maxUses));
    if (!Number.isFinite(parsedMax) || parsedMax < 1 || parsedMax > 100000) {
      return { ok: false, error: 'Max uses must be between 1 and 100,000.' };
    }
    maxUses = parsedMax;
  }

  if (discountType === 'fixed') {
    const fixedAmt = roundMoney(Number(raw.fixedAmountUsd));
    if (!Number.isFinite(fixedAmt) || fixedAmt < 0.5 || fixedAmt > 500) {
      return { ok: false, error: 'Fixed discount must be between $0.50 and $500.00.' };
    }
    const label = String(raw.label || `$${fixedAmt.toFixed(2)} Off`).trim().slice(0, 60);
    return {
      ok: true,
      spec: {
        code,
        discountType: 'fixed',
        discountRate: 0,
        fixedAmountUsd: fixedAmt,
        minSubtotalUsd,
        label,
        active: raw.active !== false,
        ...(expiresAt ? { expiresAt } : {}),
        ...(maxUses !== undefined ? { maxUses } : {}),
        usedCount: Math.max(0, Math.round(Number(raw.usedCount) || 0)),
      },
    };
  }

  const rate = Number(raw.discountRate);
  if (!Number.isFinite(rate) || rate < 0.01 || rate > 0.9) {
    return { ok: false, error: 'Percentage discount must be between 1% and 90%.' };
  }
  const roundedRate = Math.round(rate * 100) / 100;
  const label = String(raw.label || `${Math.round(roundedRate * 100)}% Off`).trim().slice(0, 60);
  return {
    ok: true,
    spec: {
      code,
      discountType: 'percent',
      discountRate: roundedRate,
      minSubtotalUsd,
      label,
      active: raw.active !== false,
      ...(expiresAt ? { expiresAt } : {}),
      ...(maxUses !== undefined ? { maxUses } : {}),
      usedCount: Math.max(0, Math.round(Number(raw.usedCount) || 0)),
    },
  };
}

export interface GarmentPriceOverrideEntry {
  price: number;
  previousPrice?: number;
  dealLabel?: string;
}

export function buildGarmentPriceOverrides(
  products: MarketplaceProduct[],
): Partial<Record<GarmentType, GarmentPriceOverrideEntry>> {
  const map: Partial<Record<GarmentType, GarmentPriceOverrideEntry>> = {};
  // Several products can share a garment (adult and kids tees). Pick one the same way
  // whatever order the list is in, so the browser and the server charge the same price:
  // an adult product before a kids one, then by id.
  const rank = (p: MarketplaceProduct) => `${p.id.startsWith('kids_') ? 1 : 0}${p.id}`;
  const lastWins = [...products].sort((a, b) => (rank(a) < rank(b) ? 1 : -1));
  for (const p of lastWins) {
    if (!p.garmentType) continue;
    map[p.garmentType] = {
      price: p.price,
      ...(typeof p.previousPrice === 'number' && p.previousPrice > p.price
        ? { previousPrice: p.previousPrice }
        : {}),
      ...(p.dealLabel ? { dealLabel: p.dealLabel } : {}),
    };
  }
  return map;
}

export function escapeCsvCell(val: unknown): string {
  const raw = String(val ?? '');
  // Guard spreadsheet formula injection
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function generateCsv(headers: string[], rows: unknown[][]): string {
  const headLine = headers.map(escapeCsvCell).join(',');
  const bodyLines = rows.map((row) => row.map(escapeCsvCell).join(','));
  return [headLine, ...bodyLines].join('\n');
}
