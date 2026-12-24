import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyDirectClothDiscount,
  buildGarmentPriceOverrides,
  computeEffectiveCouponDiscount,
  escapeCsvCell,
  generateCsv,
  validateCouponPayload,
} from './adminPricing.ts';
import { applyPromoDiscount, resolveCustomizationPricing, validateAndRecomputeCartOrder } from './pricing.ts';
import type { CouponSpec, MarketplaceProduct } from '../types/marketplace.ts';

test('applyDirectClothDiscount handles none, percent, and sale_price safely', () => {
  const none = applyDirectClothDiscount(40, 'none', 20);
  assert.equal(none.hasDiscount, false);
  assert.equal(none.salePrice, 40);
  assert.equal(none.discountPercent, 0);

  const pct = applyDirectClothDiscount(50, 'percent', 25);
  assert.equal(pct.hasDiscount, true);
  assert.equal(pct.salePrice, 37.5);
  assert.equal(pct.discountPercent, 25);

  const sale = applyDirectClothDiscount(60, 'sale_price', 42);
  assert.equal(sale.hasDiscount, true);
  assert.equal(sale.salePrice, 42);
  assert.equal(sale.discountPercent, 30);

  // Clamps discount below $0.50 and percentage above 90%
  const clampedPct = applyDirectClothDiscount(100, 'percent', 99);
  assert.equal(clampedPct.salePrice, 10);
  assert.equal(clampedPct.discountPercent, 90);

  const clampedFloor = applyDirectClothDiscount(2, 'sale_price', 0.01);
  assert.equal(clampedFloor.salePrice, 0.5);

  // Sale price equal to or higher than regular means no discount
  const equal = applyDirectClothDiscount(40, 'sale_price', 55);
  assert.equal(equal.hasDiscount, false);
  assert.equal(equal.salePrice, 40);
});

test('computeEffectiveCouponDiscount enforces active, expiry, maxUses, minSubtotal, percent and fixed', () => {
  const now = Date.parse('2026-12-18T12:00:00.000Z');
  const coupons: CouponSpec[] = [
    {
      code: 'DROP20',
      discountType: 'percent',
      discountRate: 0.2,
      minSubtotalUsd: 50,
      label: '20% Drop',
      active: true,
      expiresAt: '2026-12-31',
      maxUses: 10,
      usedCount: 3,
    },
    {
      code: 'SAVE15',
      discountType: 'fixed',
      discountRate: 0,
      fixedAmountUsd: 15,
      minSubtotalUsd: 0,
      label: '$15 Off',
      active: true,
    },
    {
      code: 'PAUSED10',
      discountType: 'percent',
      discountRate: 0.1,
      minSubtotalUsd: 0,
      label: 'Paused',
      active: false,
    },
    {
      code: 'OLD25',
      discountType: 'percent',
      discountRate: 0.25,
      minSubtotalUsd: 0,
      label: 'Expired',
      active: true,
      expiresAt: '2025-01-01',
    },
    {
      code: 'FULL5',
      discountType: 'percent',
      discountRate: 0.05,
      minSubtotalUsd: 0,
      label: 'Full',
      active: true,
      maxUses: 2,
      usedCount: 2,
    },
  ];

  // Valid percent
  const pOk = computeEffectiveCouponDiscount(100, coupons, 'drop20', now);
  assert.equal(pOk.valid, true);
  assert.equal(pOk.discountAmount, 20);

  // Min subtotal unmet
  const pMin = computeEffectiveCouponDiscount(30, coupons, 'DROP20', now);
  assert.equal(pMin.valid, false);
  assert.match(pMin.message, /Minimum order/i);

  // Fixed dollar off, clamped to subtotal
  const fOk = computeEffectiveCouponDiscount(100, coupons, 'SAVE15', now);
  assert.equal(fOk.valid, true);
  assert.equal(fOk.discountAmount, 15);
  const fClamped = computeEffectiveCouponDiscount(8, coupons, 'SAVE15', now);
  assert.equal(fClamped.valid, true);
  assert.equal(fClamped.discountAmount, 8);

  // Paused, expired, max uses reached
  assert.equal(computeEffectiveCouponDiscount(100, coupons, 'PAUSED10', now).valid, false);
  assert.equal(computeEffectiveCouponDiscount(100, coupons, 'OLD25', now).valid, false);
  assert.equal(computeEffectiveCouponDiscount(100, coupons, 'FULL5', now).valid, false);
});

test('validateCouponPayload validates percent/fixed coupons and rejects bad inputs', () => {
  const badCode = validateCouponPayload({ code: '!', discountRate: 0.2 });
  assert.equal(badCode.ok, false);

  const badPct = validateCouponPayload({ code: 'HI100', discountType: 'percent', discountRate: 0.99 });
  assert.equal(badPct.ok, false);

  const badDate = validateCouponPayload({
    code: 'SPRING10',
    discountType: 'percent',
    discountRate: 0.1,
    expiresAt: '12/31/2026',
  });
  assert.equal(badDate.ok, false);

  const goodFixed = validateCouponPayload({
    code: 'vip-12',
    discountType: 'fixed',
    fixedAmountUsd: 12.5,
    minSubtotalUsd: 40,
    expiresAt: '2027-06-01',
    maxUses: 50,
    label: 'VIP $12.50 Off',
  });
  assert.equal(goodFixed.ok, true);
  if (goodFixed.ok) {
    assert.equal(goodFixed.spec.code, 'VIP12');
    assert.equal(goodFixed.spec.discountType, 'fixed');
    assert.equal(goodFixed.spec.fixedAmountUsd, 12.5);
    assert.equal(goodFixed.spec.maxUses, 50);
  }
});

test('buildGarmentPriceOverrides maps garmentType prices and deal labels', () => {
  const sampleProducts = [
    {
      id: 'garment-hoodie',
      garmentType: 'hoodie',
      price: 36,
      previousPrice: 48,
      dealLabel: 'Flash Sale',
    },
    {
      id: 'kids-bottle',
      price: 18,
    },
  ] as MarketplaceProduct[];

  const map = buildGarmentPriceOverrides(sampleProducts);
  assert.equal(map.hoodie?.price, 36);
  assert.equal(map.hoodie?.previousPrice, 48);
  assert.equal(map.hoodie?.dealLabel, 'Flash Sale');
  assert.equal(Object.keys(map).length, 1);
});

test('generateCsv escapes quotes and prevents spreadsheet formula injection', () => {
  assert.equal(escapeCsvCell('=CMD|"/C calc"!A0'), '"\'=CMD|""/C calc""!A0"');
  assert.equal(escapeCsvCell('+SUM(A1:A2)'), '"\'+SUM(A1:A2)"');
  assert.equal(escapeCsvCell('@alert'), '"\'@alert"');
  const csv = generateCsv(['Name', 'Note'], [['Hoodie', '=HYPERLINK("bad")']]);
  const lines = csv.split('\n');
  assert.equal(lines.length, 2);
  assert.ok(lines[1].includes('"\'=HYPERLINK(""bad"")"'));
});

test('applyPromoDiscount and validateAndRecomputeCartOrder respect live coupons and price overrides', () => {
  const liveCoupons: CouponSpec[] = [
    {
      code: 'OWNER10',
      discountType: 'fixed',
      discountRate: 0,
      fixedAmountUsd: 10,
      minSubtotalUsd: 20,
      label: 'Owner $10 Off',
      active: true,
    },
  ];
  const promoRes = applyPromoDiscount(50, 'owner10', liveCoupons);
  assert.equal(promoRes.valid, true);
  assert.equal(promoRes.discountAmount, 10);

  const order = validateAndRecomputeCartOrder(
    [{ id: '1', quantity: 2, garment: 'hoodie', color: 'black', size: 'L', layers: [] }],
    'OWNER10',
    {
      liveCoupons,
      priceOverrides: { hoodie: { price: 30 } },
    },
  );
  assert.equal(order.basePriceTotal, 60);
  assert.equal(order.subtotalAmount, 60);
  assert.equal(order.discountAmount, 10);
  assert.equal(order.totalAmount, 50);
  assert.equal(order.promoCode, 'OWNER10');
});

test('an empty design or name price falls back to the default instead of becoming free', () => {
  const blank = '' as unknown as number;
  const pricing = resolveCustomizationPricing({
    designTierPrices: { small: blank, medium: null as unknown as number, large: 0 },
    nameTierPrices: { small: blank },
  });
  assert.equal(pricing.designTierPrices.small, 2);
  assert.equal(pricing.designTierPrices.medium, 4);
  assert.equal(pricing.designTierPrices.large, 0);
  assert.equal(pricing.nameTierPrices.small, 2);
});
