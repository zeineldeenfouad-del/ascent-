import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clampPrintableCoord,
  isProductPurchasable,
  isSafeModelFilename,
  isSafeProductImageFilename,
  sanitizePrintableZones,
  validate3dModelBuffer,
} from './productAssets.ts';
import {
  applyEventDiscountToPrice,
  applyEventDiscountToProduct,
  getEventDiscountPercent,
  sanitizeDiscountPercent,
  type StoreEventConfig,
} from './events.ts';
import type { MarketplaceProduct } from '../types/marketplace.ts';

function makeValidGlb(version = 2): Uint8Array {
  const buf = new Uint8Array(12);
  buf[0] = 0x67; // g
  buf[1] = 0x6c; // l
  buf[2] = 0x54; // T
  buf[3] = 0x46; // F
  new DataView(buf.buffer).setUint32(4, version, true);
  new DataView(buf.buffer).setUint32(8, 12, true);
  return buf;
}

test('validate3dModelBuffer accepts valid GLB v2 and rejects invalid magic/version', () => {
  assert.deepEqual(validate3dModelBuffer(makeValidGlb(2), 'glb'), { ok: true });
  assert.equal(validate3dModelBuffer(makeValidGlb(1), 'glb').ok, false);
  assert.equal(validate3dModelBuffer(new Uint8Array([1, 2, 3]), 'glb').ok, false);
  assert.equal(validate3dModelBuffer(new Uint8Array(12), 'glb').ok, false);
  assert.equal(validate3dModelBuffer(new Uint8Array(0), 'glb').ok, false);
});

test('validate3dModelBuffer accepts valid glTF JSON and rejects malformed JSON', () => {
  const enc = new TextEncoder();
  assert.deepEqual(
    validate3dModelBuffer(enc.encode(JSON.stringify({ asset: { version: '2.0' } })), 'gltf'),
    { ok: true },
  );
  assert.equal(
    validate3dModelBuffer(enc.encode(JSON.stringify({ nodes: [] })), 'gltf').ok,
    false,
  );
  assert.equal(validate3dModelBuffer(enc.encode('{bad json'), 'gltf').ok, false);
});

test('filename validators block traversal and disallowed extensions', () => {
  assert.equal(isSafeModelFilename('hoodie_v2-123.glb'), true);
  assert.equal(isSafeModelFilename('jacket.gltf'), true);
  assert.equal(isSafeModelFilename('../secret.glb'), false);
  assert.equal(isSafeModelFilename('malware.exe'), false);
  assert.equal(isSafeModelFilename('icon.svg'), false);

  assert.equal(isSafeProductImageFilename('tee_front-1.png'), true);
  assert.equal(isSafeProductImageFilename('photo.webp'), true);
  assert.equal(isSafeProductImageFilename('..%2Fpass.png'), false);
  assert.equal(isSafeProductImageFilename('xss.svg'), false);
});

test('isProductPurchasable blocks out of stock, zero qty, hidden, and archived items', () => {
  assert.equal(
    isProductPurchasable({ title: 'Tee', availability: 'in_stock', stockQty: 12, status: 'active' }).purchasable,
    true,
  );
  assert.equal(
    isProductPurchasable({ title: 'Tee', availability: 'out_of_stock', stockQty: 10, status: 'active' }).purchasable,
    false,
  );
  assert.equal(
    isProductPurchasable({ title: 'Tee', availability: 'in_stock', stockQty: 0, status: 'active' }).purchasable,
    false,
  );
  assert.equal(
    isProductPurchasable({ title: 'Tee', availability: 'in_stock', stockQty: 5, hiddenFromStore: true }).purchasable,
    false,
  );
  assert.equal(
    isProductPurchasable({ title: 'Tee', availability: 'in_stock', stockQty: 5, status: 'archived' }).purchasable,
    false,
  );
});

test('clampPrintableCoord and sanitizePrintableZones constrain values safely', () => {
  assert.equal(clampPrintableCoord(1.8), 0.92);
  assert.equal(clampPrintableCoord(-2.1), -0.92);
  assert.equal(clampPrintableCoord(0.126), 0.13);
  assert.equal(clampPrintableCoord(Number.NaN), 0);

  assert.deepEqual(sanitizePrintableZones(['front', 'chest', 'invalid', 'front']), [
    'front',
    'chest',
  ]);
  assert.deepEqual(sanitizePrintableZones([]), ['front', 'back']);
});

test('event discount helpers apply non-destructively and respect deeper manual sales', () => {
  assert.equal(sanitizeDiscountPercent(120), 90);
  assert.equal(sanitizeDiscountPercent(-10), 0);
  assert.equal(sanitizeDiscountPercent(25.4), 25);

  const baseProduct = {
    id: 'p1',
    sku: 'ASC-1',
    title: 'Hoodie',
    subtitle: 'Heavy',
    brand: 'ASCENT',
    description: 'Desc',
    price: 100,
    currency: 'USD',
    categories: ['tops'],
    primaryCategory: 'tops',
    images: [],
    colors: ['black'],
    sizes: ['M'],
    availability: 'in_stock',
    stockQty: 20,
    isCustomizable: true,
    isSponsored: false,
    isFeatured: false,
    status: 'active',
    stats: {
      views: 0,
      likes: 0,
      wishlistCount: 0,
      addToCartCount: 0,
      purchaseCount: 0,
      reviewCount: 0,
      ratingSum: 0,
      recentMomentum: 0,
    },
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  } as unknown as MarketplaceProduct;

  const event = {
    id: 'black-friday',
    name: 'Black Friday',
    description: 'Big sale',
    bannerImage: '/event-banners/black-friday.png',
    startDate: '2026-11-20',
    endDate: '2026-11-30',
    enabled: true,
    discountPercent: 40,
    theme: {
      accentColor: '#2563EB',
      secondaryColor: '#7C3AED',
      bannerText: 'Black Friday',
      badgeLabel: '40% OFF',
      surfaceTint: 'midnight',
    },
    sortOrder: 1,
    isCustom: false,
  } as unknown as StoreEventConfig;

  assert.equal(getEventDiscountPercent(event), 40);
  assert.equal(applyEventDiscountToPrice(100, 40), 60);

  const discounted = applyEventDiscountToProduct(baseProduct, { event });
  assert.equal(discounted.price, 60);
  assert.equal(discounted.previousPrice, 100);
  // Stored product remains untouched
  assert.equal(baseProduct.price, 100);
  assert.equal(baseProduct.previousPrice, undefined);

  // When event is null/OFF, original price is restored
  const restored = applyEventDiscountToProduct(baseProduct, null);
  assert.equal(restored.price, 100);

  // Deeper manual sale ($50 off $100) is preserved over 40% event discount ($60)
  const manualSale = { ...baseProduct, price: 50, previousPrice: 100, dealLabel: 'Clearance' };
  const withEvent = applyEventDiscountToProduct(manualSale, { event });
  assert.equal(withEvent.price, 50);
  assert.equal(withEvent.previousPrice, 100);
});
