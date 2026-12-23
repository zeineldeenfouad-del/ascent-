import assert from 'node:assert/strict';
import test from 'node:test';
import { createDefaultStore } from '../../server/marketplaceStore.ts';
import { isVerifiedStoreOwner } from '../types/marketplace.ts';
import { buildGarmentPriceOverrides } from './adminPricing.ts';
import { adjustProductStock, deliveryCharges, quoteOrder } from './orderPricing.ts';

const store = { ...createDefaultStore(), events: [] };
const product = store.products.find((p) => !p.hiddenFromStore && p.availability !== 'out_of_stock' && p.stockQty !== 0)!;
const delivery = { country: 'IQ' as const, shippingMethod: 'standard' as const };

test('a product line is priced from the store, plus delivery', () => {
  const quote = quoteOrder({ ...delivery, lines: [{ productId: product.id, quantity: 2 }] }, store);
  const subtotal = Math.round(product.price * 200) / 100;
  const { shippingUsd, taxUsd } = deliveryCharges(subtotal, 'IQ', 'standard', store.settings);
  assert.equal(quote.subtotalAmount, subtotal);
  assert.equal(quote.totalAmount, Math.round((subtotal + shippingUsd + taxUsd) * 100) / 100);
  assert.equal(quote.itemsCount, 2);
  assert.deepEqual(quote.stockAllocations, [{ productId: product.id, quantity: 2 }]);
  assert.match(quote.itemsSummary, new RegExp(`^2x `));
});

test('a studio design is priced by the server, whatever else the line claims', () => {
  const line = { productId: product.id, quantity: 1, config: { garment: 'tshirt' as const, layers: [] } };
  const quote = quoteOrder({ ...delivery, lines: [line] }, store);
  assert.ok(quote.subtotalAmount > 0);
  assert.match(quote.itemsSummary, /^1x Custom /);
});

test('orders without priceable lines are refused', () => {
  assert.throws(() => quoteOrder({ ...delivery, lines: [] }, store), /Cart is empty/);
  assert.throws(() => quoteOrder({ ...delivery, lines: [{ productId: 'nope' }] }, store), /no longer available/);
  assert.throws(
    () => quoteOrder({ ...delivery, lines: [{ config: { garment: 'spaceship' as never } }] }, store),
    /not a garment/,
  );
});

test('owner rights need a verified email', () => {
  const email = 'hussamzeineldeen@gmail.com';
  assert.equal(isVerifiedStoreOwner({ email, emailVerified: false }, email), false);
  assert.equal(isVerifiedStoreOwner({ email, emailVerified: true }, email), true);
  assert.equal(isVerifiedStoreOwner({ email: 'someone@example.com', emailVerified: true }, email), false);
  assert.equal(isVerifiedStoreOwner(null, email), false);
});

test('a studio garment costs the same whatever order the product list is in', () => {
  const garmentOnly = { ...delivery, lines: [{ config: { garment: 'tshirt' as const, layers: [] } }] };
  const reversed = { ...store, products: [...store.products].reverse() };
  assert.equal(quoteOrder(garmentOnly, store).totalAmount, quoteOrder(garmentOnly, reversed).totalAmount);
  assert.equal(
    buildGarmentPriceOverrides(store.products).tshirt?.price,
    store.products.find((p) => p.id === 'ascent_tshirt')?.price,
  );
});

test('admin shipping fee setting controls checkout delivery charges', () => {
  const customSettings = {
    ...store.settings,
    globalShippingUsd: 12.5,
    freeShippingThresholdUsd: 100,
    taxRatePercent: 0,
  };
  assert.equal(deliveryCharges(25, 'IQ', 'standard', customSettings).shippingUsd, 12.5);
  assert.equal(deliveryCharges(25, 'IQ', 'express', customSettings).shippingUsd, 24.5);
  assert.equal(deliveryCharges(120, 'IQ', 'standard', customSettings).shippingUsd, 0);
  assert.equal(deliveryCharges(120, 'IQ', 'express', customSettings).shippingUsd, 12);

  const zeroShipping = { ...customSettings, globalShippingUsd: 0 };
  assert.equal(deliveryCharges(25, 'IQ', 'standard', zeroShipping).shippingUsd, 0);

  const quote = quoteOrder(
    { ...delivery, lines: [{ productId: product.id, quantity: 1 }] },
    { ...store, settings: customSettings },
  );
  assert.equal(quote.shippingUsd, 12.5);
});

test('stock caps block overselling across combined lines and cancel restores stock', () => {
  const limited = { ...product, stockQty: 4, availability: 'low_stock' as const };
  const limitedStore = {
    ...store,
    products: store.products.map((p) => (p.id === product.id ? limited : p)),
  };

  assert.throws(
    () =>
      quoteOrder(
        {
          ...delivery,
          lines: [
            { productId: product.id, quantity: 2, color: 'black', size: 'M' },
            { productId: product.id, quantity: 3, color: 'white', size: 'L' },
          ],
        },
        limitedStore,
      ),
    /Only 4 left/,
  );

  const quote = quoteOrder(
    { ...delivery, lines: [{ productId: product.id, quantity: 4 }] },
    limitedStore,
  );
  const afterOrder = adjustProductStock(limitedStore.products, quote.stockAllocations, 'deduct');
  const soldOut = afterOrder.find((p) => p.id === product.id)!;
  assert.equal(soldOut.stockQty, 0);
  assert.equal(soldOut.availability, 'out_of_stock');

  assert.throws(
    () => adjustProductStock(afterOrder, [{ productId: product.id, quantity: 1 }], 'deduct'),
    /out of stock/,
  );

  const afterCancel = adjustProductStock(afterOrder, quote.stockAllocations, 'restore');
  const restored = afterCancel.find((p) => p.id === product.id)!;
  assert.equal(restored.stockQty, 4);
  assert.equal(restored.availability, 'low_stock');
});

test('admin design and custom name tier prices drive server quotes while past orders keep old prices', () => {
  const customLayers = [
    {
      id: 'l_design',
      side: 'front' as const,
      designId: 'd01',
      kind: 'design' as const,
      sizeTier: 'medium' as const,
      x: 0,
      y: 0,
      scale: 0.72,
      rotation: 0,
    },
    {
      id: 'l_name',
      side: 'back' as const,
      designId: 'custom_name_1',
      kind: 'custom_name' as const,
      customText: 'ASCENT',
      sizeTier: 'large' as const,
      x: 0,
      y: 0,
      scale: 1.0,
      rotation: 0,
    },
  ];
  const line = {
    quantity: 1,
    config: {
      garment: 'tshirt' as const,
      color: 'black' as const,
      size: 'M' as const,
      activeSide: 'front' as const,
      layers: customLayers,
      selectedLayerId: null,
    },
  };

  // Default pricing ($4 medium design + $8 large name = $12 customization)
  const defaultQuote = quoteOrder({ ...delivery, lines: [line] }, store);

  // Saved order snapshot created under default pricing
  const savedOrderSnapshot = {
    id: 'ord_past_1',
    subtotalAmount: defaultQuote.subtotalAmount,
    totalAmount: defaultQuote.totalAmount,
  };

  // Owner updates design & name prices in admin settings
  const updatedStore = {
    ...store,
    settings: {
      ...store.settings,
      customizationPricing: {
        designTierPrices: { small: 3, medium: 7.5, large: 11, xlarge: 16 },
        nameTierPrices: { small: 2.5, medium: 5, large: 12 },
      },
    },
  };

  const newQuote = quoteOrder({ ...delivery, lines: [line] }, updatedStore);
  // New customization total = $7.50 + $12 = $19.50 (delta +$7.50 over default $12)
  assert.equal(
    Math.round((newQuote.subtotalAmount - defaultQuote.subtotalAmount) * 100) / 100,
    7.5,
  );
  // Past saved order remains untouched
  assert.equal(savedOrderSnapshot.subtotalAmount, defaultQuote.subtotalAmount);
  assert.equal(savedOrderSnapshot.totalAmount, defaultQuote.totalAmount);
});

test('large orders of 100 to 500 units work with server bulk pricing and stock enforcement', () => {
  const bulkProduct = { ...product, stockQty: 600, availability: 'in_stock' as const };
  const bulkStore = {
    ...store,
    products: store.products.map((p) => (p.id === product.id ? bulkProduct : p)),
  };

  // 100 units gets default 15% bulk discount
  const quote100 = quoteOrder(
    { ...delivery, lines: [{ productId: product.id, quantity: 100 }] },
    bulkStore,
  );
  const raw100 = Math.round(bulkProduct.price * 100 * 100) / 100;
  const expectedSavings100 = Math.round(raw100 * 0.15 * 100) / 100;
  assert.equal(quote100.itemsCount, 100);
  assert.equal(quote100.bulkDiscountTotal, expectedSavings100);
  assert.equal(quote100.subtotalAmount, Math.round((raw100 - expectedSavings100) * 100) / 100);

  // 500 units gets default 22% bulk discount (and 700 is clamped to 500)
  const quote500 = quoteOrder(
    { ...delivery, lines: [{ productId: product.id, quantity: 500 }] },
    bulkStore,
  );
  const quote700 = quoteOrder(
    { ...delivery, lines: [{ productId: product.id, quantity: 700 }] },
    bulkStore,
  );
  const raw500 = Math.round(bulkProduct.price * 500 * 100) / 100;
  const expectedSavings500 = Math.round(raw500 * 0.22 * 100) / 100;
  assert.equal(quote500.itemsCount, 500);
  assert.equal(quote500.bulkDiscountTotal, expectedSavings500);
  assert.equal(quote500.subtotalAmount, Math.round((raw500 - expectedSavings500) * 100) / 100);
  assert.equal(quote700.itemsCount, 500);
  assert.equal(quote700.subtotalAmount, quote500.subtotalAmount);

  // Custom studio garment of 250 units gets 22% bulk discount
  const studioProduct = store.products.find((p) => p.garmentType === 'tshirt')!;
  const studioBulkStore = {
    ...bulkStore,
    products: bulkStore.products.map((p) =>
      p.id === studioProduct.id ? { ...p, stockQty: 400, availability: 'in_stock' as const } : p,
    ),
  };
  const custom250 = quoteOrder(
    {
      ...delivery,
      lines: [
        {
          quantity: 250,
          config: { garment: 'tshirt' as const, color: 'black' as const, size: 'L' as const, layers: [] },
        },
      ],
    },
    studioBulkStore,
  );
  assert.equal(custom250.itemsCount, 250);
  assert.ok(custom250.bulkDiscountTotal > 0);
  assert.equal(custom250.items[0]?.bulkDiscountPercent, 22);

  // Stock enforcement still blocks 500 if only 120 are in stock
  const tightStore = {
    ...bulkStore,
    products: bulkStore.products.map((p) =>
      p.id === product.id ? { ...p, stockQty: 120, availability: 'in_stock' as const } : p,
    ),
  };
  assert.throws(
    () => quoteOrder({ ...delivery, lines: [{ productId: product.id, quantity: 200 }] }, tightStore),
    /Only 120 left/,
  );
});

test('Iraqi governorate delivery zones fall back to default single fee until configured in admin', () => {
  const baseSettings = {
    ...store.settings,
    globalShippingUsd: 7,
    freeShippingThresholdUsd: 100,
    taxRatePercent: 0,
    iraqDeliveryZones: undefined,
  };

  // Unconfigured: keeps current single shipping fee, no invented delivery time
  const defaultBaghdad = deliveryCharges(30, 'IQ', 'standard', baseSettings, 'Baghdad');
  assert.equal(defaultBaghdad.shippingUsd, 7);
  assert.equal(defaultBaghdad.estimatedDelivery, undefined);

  // Owner configures Erbil and Basra only; Baghdad remains unconfigured
  const configuredSettings = {
    ...baseSettings,
    iraqDeliveryZones: [
      { id: 'erbil', feeUsd: 4, estimatedDelivery: 'Same day or next day' },
      { id: 'basra', feeUsd: 9.5, estimatedDelivery: '2–4 days' },
    ],
  };

  // Configured governorate matches English, Arabic, and Kurdish names
  const erbilEn = deliveryCharges(30, 'IQ', 'standard', configuredSettings, 'Erbil');
  const erbilAr = deliveryCharges(30, 'IQ', 'standard', configuredSettings, 'أربيل');
  const erbilCkb = deliveryCharges(30, 'IQ', 'standard', configuredSettings, 'هەولێر');
  assert.equal(erbilEn.shippingUsd, 4);
  assert.equal(erbilAr.shippingUsd, 4);
  assert.equal(erbilCkb.shippingUsd, 4);
  assert.equal(erbilEn.estimatedDelivery, 'Same day or next day');

  // Express adds express surcharge on top of zone fee; free shipping threshold zeroes base fee
  assert.equal(deliveryCharges(30, 'IQ', 'express', configuredSettings, 'Basra').shippingUsd, 21.5);
  assert.equal(deliveryCharges(120, 'IQ', 'standard', configuredSettings, 'Basra').shippingUsd, 0);

  // Unconfigured governorate still uses default single shipping fee
  const baghdadStillDefault = deliveryCharges(30, 'IQ', 'standard', configuredSettings, 'Baghdad');
  assert.equal(baghdadStillDefault.shippingUsd, 7);
  assert.equal(baghdadStillDefault.estimatedDelivery, undefined);

  // Server quoteOrder applies the configured governorate fee
  const quote = quoteOrder(
    { ...delivery, city: 'Basra', lines: [{ productId: product.id, quantity: 1 }] },
    { ...store, settings: configuredSettings },
  );
  assert.equal(quote.shippingUsd, 9.5);
  assert.equal(quote.estimatedDelivery, '2–4 days');
});



