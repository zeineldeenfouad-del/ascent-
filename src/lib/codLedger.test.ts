import assert from 'node:assert/strict';
import test from 'node:test';
import type { MarketplaceOrderMeta } from '../../server/marketplaceStore.ts';
import type { OrderRecord } from '../types/studio.ts';
import {
  getEffectiveCodRecord,
  isCodOrder,
  orderRevenueUsd,
  orderUsdToIqd,
  recordCourierCodUpdate,
  summarizeCourierCodLedger,
} from './codLedger.ts';

function makeOrder(overrides: Partial<OrderRecord> = {}): OrderRecord {
  return {
    id: 'ord_cod_1',
    orderNumber: 'ASC-COD-1001',
    customerName: 'Ali Hassan',
    customerEmail: 'ali@example.com',
    phone: '+9647701234567',
    phoneVerified: true,
    city: 'Baghdad',
    shippingAddress: 'Karrada St 12',
    paymentMethod: 'cash_whatsapp',
    totalAmount: 120,
    status: 'confirmed',
    itemsSummary: '3x Classic Tee',
    itemsCount: 3,
    createdAt: 1_700_000_000_000,
    ...overrides,
  };
}

function makeMeta(overrides: Partial<MarketplaceOrderMeta> = {}): MarketplaceOrderMeta {
  return {
    orderId: 'ord_cod_1',
    marketplaceStatus: 'shipped',
    paymentState: 'pending_cod',
    timeline: [],
    ...overrides,
  };
}

test('legacy COD orders without codCollection default safely to uncollected with expected order total', () => {
  const order = makeOrder({ totalAmount: 85.5 });
  const meta = makeMeta({ carrier: 'FastIraq Express' });

  assert.equal(isCodOrder(order), true);
  const rec = getEffectiveCodRecord(order, meta);
  assert.equal(rec.courierName, 'FastIraq Express');
  assert.equal(rec.expectedUsd, 85.5);
  assert.equal(rec.collectedUsd, 0);
  assert.equal(rec.settledUsd, 0);
  assert.equal(rec.status, 'uncollected');
});

test('recording partial/full collection and settlement updates status, carrier, and payment state', () => {
  const order = makeOrder({ totalAmount: 100 });
  const initialMeta = makeMeta();

  // Courier collects full $100 from customer
  const collectedMeta = recordCourierCodUpdate(
    order,
    initialMeta,
    { courierName: 'Baghdad Post', collectedUsd: 100, settledUsd: 0, note: 'Paid in cash' },
    'owner@ascent.shop',
    1_700_000_100_000,
  );
  assert.equal(collectedMeta.carrier, 'Baghdad Post');
  assert.equal(collectedMeta.paymentState, 'confirmed');
  assert.equal(collectedMeta.codCollection?.status, 'collected_by_courier');
  assert.equal(collectedMeta.codCollection?.collectedUsd, 100);
  assert.equal(collectedMeta.codCollection?.settledUsd, 0);
  assert.equal(collectedMeta.codCollection?.collectedAt, 1_700_000_100_000);

  // Courier settles $60 to shop
  const partialMeta = recordCourierCodUpdate(
    order,
    collectedMeta,
    { settledUsd: 60, note: 'First cash drop' },
    'owner@ascent.shop',
    1_700_000_200_000,
  );
  assert.equal(partialMeta.codCollection?.status, 'partially_settled');
  assert.equal(partialMeta.codCollection?.settledUsd, 60);
  assert.equal(partialMeta.codCollection?.collectedAt, 1_700_000_100_000);
  assert.equal(partialMeta.codCollection?.settledAt, 1_700_000_200_000);

  // Courier settles remaining $40 (total $100)
  const settledMeta = recordCourierCodUpdate(
    order,
    partialMeta,
    { settledUsd: 100 },
    'owner@ascent.shop',
    1_700_000_300_000,
  );
  assert.equal(settledMeta.codCollection?.status, 'settled');
  assert.equal(settledMeta.codCollection?.settledUsd, 100);
});

test('COD updates reject invalid bounds, non-COD orders, and cancelled orders', () => {
  const codOrder = makeOrder({ totalAmount: 50 });
  const activeMeta = makeMeta();

  assert.throws(
    () => recordCourierCodUpdate(codOrder, activeMeta, { collectedUsd: -5 }, 'owner@ascent.shop'),
    /zero or greater/i,
  );
  assert.throws(
    () => recordCourierCodUpdate(codOrder, activeMeta, { collectedUsd: 55 }, 'owner@ascent.shop'),
    /cannot exceed order total/i,
  );
  assert.throws(
    () =>
      recordCourierCodUpdate(
        codOrder,
        activeMeta,
        { collectedUsd: 30, settledUsd: 35 },
        'owner@ascent.shop',
      ),
    /cannot exceed cash collected/i,
  );

  const cancelledMeta = makeMeta({ marketplaceStatus: 'cancelled' });
  assert.throws(
    () => recordCourierCodUpdate(codOrder, cancelledMeta, { collectedUsd: 50 }, 'owner@ascent.shop'),
    /cancelled order/i,
  );

  const cardOrder = makeOrder({ paymentMethod: 'credit_card' });
  assert.equal(isCodOrder(cardOrder), false);
  assert.throws(
    () => recordCourierCodUpdate(cardOrder, activeMeta, { collectedUsd: 50 }, 'owner@ascent.shop'),
    /only be recorded on COD orders/i,
  );
});

test('summarizeCourierCodLedger aggregates totals per courier and excludes cancelled and non-COD orders', () => {
  const o1 = makeOrder({ id: 'o1', totalAmount: 100 });
  const o2 = makeOrder({ id: 'o2', totalAmount: 60 });
  const o3 = makeOrder({ id: 'o3', totalAmount: 80 });
  const o4Cancelled = makeOrder({ id: 'o4', totalAmount: 200 });
  const o5Card = makeOrder({ id: 'o5', totalAmount: 150, paymentMethod: 'credit_card' });

  const m1 = recordCourierCodUpdate(
    o1,
    makeMeta({ orderId: 'o1' }),
    { courierName: 'Erbil Express', collectedUsd: 100, settledUsd: 40 },
    'owner@ascent.shop',
  );
  const m2 = recordCourierCodUpdate(
    o2,
    makeMeta({ orderId: 'o2' }),
    { courierName: 'Erbil Express', collectedUsd: 60, settledUsd: 60 },
    'owner@ascent.shop',
  );
  const m3 = makeMeta({ orderId: 'o3', carrier: 'Basra Courier' }); // uncollected legacy order
  const m4 = makeMeta({ orderId: 'o4', marketplaceStatus: 'cancelled' });
  const m5 = makeMeta({ orderId: 'o5' });

  const summary = summarizeCourierCodLedger([o1, o2, o3, o4Cancelled, o5Card], {
    o1: m1,
    o2: m2,
    o3: m3,
    o4: m4,
    o5: m5,
  });

  assert.equal(summary.totalOrders, 3);
  assert.equal(summary.totalExpectedUsd, 240);
  assert.equal(summary.totalCollectedUsd, 160);
  assert.equal(summary.totalSettledUsd, 100);
  assert.equal(summary.totalOwedToShopUsd, 60);
  assert.equal(summary.totalUncollectedUsd, 80);

  assert.equal(summary.couriers.length, 2);
  assert.equal(summary.couriers[0].courierName, 'Erbil Express');
  assert.equal(summary.couriers[0].orderCount, 2);
  assert.equal(summary.couriers[0].owedToShopUsd, 60);
  assert.equal(summary.couriers[1].courierName, 'Basra Courier');
  assert.equal(summary.couriers[1].uncollectedUsd, 80);
  assert.equal(summary.couriers[1].owedToShopUsd, 0);
});

test('refunded orders stop counting as cash to collect, and partial refunds only reduce it', () => {
  const refund = (refundAmountUsd: number) =>
    makeMeta({
      marketplaceStatus: 'delivered',
      returnRequest: { type: 'return', reason: 'Too small', requestedAt: 1, status: 'refunded', refundAmountUsd },
    });
  const order = makeOrder({ totalAmount: 100 });

  assert.equal(summarizeCourierCodLedger([order], { [order.id]: refund(100) }).totalOrders, 0);

  const partial = summarizeCourierCodLedger([order], { [order.id]: refund(30) });
  assert.equal(partial.totalExpectedUsd, 70);
  assert.equal(partial.totalUncollectedUsd, 70);

  // Cash the courier already took is still owed to the shop after a full refund.
  const collected = recordCourierCodUpdate(order, refund(100), { collectedUsd: 100 }, 'owner@ascent.shop');
  const ledger = summarizeCourierCodLedger([order], { [order.id]: collected });
  assert.equal(ledger.totalOwedToShopUsd, 100);
  assert.equal(ledger.totalUncollectedUsd, 0);
});

test('cash taken before a cancellation stays in the ledger until the courier hands it over', () => {
  const order = makeOrder({ totalAmount: 100 });
  const collected = recordCourierCodUpdate(order, makeMeta(), { collectedUsd: 40 }, 'owner@ascent.shop');
  const cancelled = { ...collected, marketplaceStatus: 'cancelled' as const };

  const ledger = summarizeCourierCodLedger([order], { [order.id]: cancelled });
  assert.equal(ledger.totalOwedToShopUsd, 40);
  assert.equal(ledger.totalUncollectedUsd, 0);

  assert.throws(
    () => recordCourierCodUpdate(order, cancelled, { collectedUsd: 50 }, 'owner@ascent.shop'),
    /cancelled/i,
  );
  const settled = recordCourierCodUpdate(order, cancelled, { settledUsd: 40 }, 'owner@ascent.shop');
  assert.equal(settled.paymentState, 'pending_cod');
  assert.equal(summarizeCourierCodLedger([order], { [order.id]: settled }).totalOwedToShopUsd, 0);
});

test('dinar totals use the rate each order was placed at, not today\'s rate', () => {
  const orders = [
    makeOrder({ id: 'a', totalAmount: 44.45, lockedUsdToIqdRate: 1520, totalIqdAtOrder: 67_500 }),
    makeOrder({ id: 'b', totalAmount: 100, lockedUsdToIqdRate: 1400, totalIqdAtOrder: 140_000 }),
    makeOrder({ id: 'c', totalAmount: 10 }),
  ];
  const now = { usdToIqdRate: 1600, iqdRoundingStep: 250 };
  const meta = {
    a: makeMeta({ orderId: 'a', carrier: 'Baran' }),
    b: recordCourierCodUpdate(
      orders[1],
      makeMeta({ orderId: 'b', carrier: 'Baran' }),
      { collectedUsd: 100, settledUsd: 50 },
      'owner@ascent.shop',
    ),
    c: makeMeta({ orderId: 'c', carrier: 'Baran' }),
  };
  const { totalsIqd, couriers } = summarizeCourierCodLedger(orders, meta, now);

  assert.equal(orderUsdToIqd(orders[0], 44.45, now), 67_500);
  assert.equal(orderUsdToIqd(orders[1], 50, now), 70_000);
  assert.equal(totalsIqd.expectedIqd, 67_500 + 140_000 + 16_000);
  assert.equal(totalsIqd.collectedIqd, 140_000);
  assert.equal(totalsIqd.settledIqd, 70_000);
  assert.equal(totalsIqd.owedToShopIqd, 70_000);
  assert.equal(totalsIqd.uncollectedIqd, 67_500 + 16_000);
  assert.equal(couriers.length, 1);
  assert.equal(couriers[0].owedToShopIqd, 70_000);
});

test('revenue leaves out cancelled orders and whatever was refunded', () => {
  const order = makeOrder({ totalAmount: 120, lockedUsdToIqdRate: 1500, totalIqdAtOrder: 180_000 });
  const refund = (refundAmountUsd?: number) =>
    makeMeta({
      marketplaceStatus: 'delivered',
      returnRequest: { type: 'return', reason: 'Too small', status: 'refunded', requestedAt: 1, refundAmountUsd },
    });

  assert.equal(orderRevenueUsd(order), 120);
  assert.equal(orderRevenueUsd(order, makeMeta()), 120);
  assert.equal(orderRevenueUsd(order, makeMeta({ marketplaceStatus: 'cancelled' })), 0);
  assert.equal(orderRevenueUsd(order, refund(20)), 100);
  assert.equal(orderRevenueUsd(order, refund()), 0);
  assert.equal(orderUsdToIqd(order, orderRevenueUsd(order, refund(20))), 150_000);
  assert.equal(orderUsdToIqd(order, 0), 0);
});
