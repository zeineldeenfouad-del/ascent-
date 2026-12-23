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
