import assert from 'node:assert/strict';
import test from 'node:test';
import { createDefaultStore } from '../../server/marketplaceStore.ts';
import { isVerifiedStoreOwner } from '../types/marketplace.ts';
import { buildGarmentPriceOverrides } from './adminPricing.ts';
import { deliveryCharges, quoteOrder } from './orderPricing.ts';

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
