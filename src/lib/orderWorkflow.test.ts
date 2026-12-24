import assert from 'node:assert/strict';
import test from 'node:test';
import { createDefaultStore, type MarketplaceOrderMeta } from '../../server/marketplaceStore.ts';
import { adjustProductStock } from './orderPricing.ts';
import {
  assertReadyForPacking,
  assertReadyForStatus,
  jobsForOrder,
  syncOrderReviewFromJobs,
  decideReturnOrCancelRequest,
  recordOrderQualityCheck,
  reviewOrderArtwork,
  reviewProductionJob,
  submitReturnOrCancelRequest,
} from './orderWorkflow.ts';

function makeMeta(status: MarketplaceOrderMeta['marketplaceStatus']): MarketplaceOrderMeta {
  return {
    orderId: 'ord_test_1',
    marketplaceStatus: status,
    timeline: [{ status, label: status, timestamp: 1000 }],
    paymentState: 'pending_cod',
  };
}

test('shipped, packed, out_for_delivery, and delivered orders cannot be cancelled by customer', () => {
  for (const status of ['packed', 'shipped', 'out_for_delivery', 'delivered', 'cancelled'] as const) {
    assert.throws(
      () => submitReturnOrCancelRequest(makeMeta(status), 'cancel', 'Changed my mind'),
      /no longer be cancelled|already cancelled/,
    );
  }
});

test('cancellation request stays pending until owner decides, without auto-cancelling or restoring stock', () => {
  const initial = makeMeta('processing');
  const afterReq = submitReturnOrCancelRequest(initial, 'cancel', 'Ordered wrong size', 2000);
  assert.equal(afterReq.marketplaceStatus, 'processing');
  assert.equal(afterReq.stockRestored, undefined);
  assert.equal(afterReq.returnRequest?.type, 'cancel');
  assert.equal(afterReq.returnRequest?.status, 'pending');
  assert.equal(afterReq.returnRequest?.previousStatus, 'processing');

  // Duplicate pending request is blocked
  assert.throws(
    () => submitReturnOrCancelRequest(afterReq, 'cancel', 'Again', 2100),
    /already pending/,
  );
});

test('owner approve, decline, and refund decisions manage status, refund bounds, and one-time stock restore', () => {
  const store = createDefaultStore();
  const prod = store.products[0];
  const startStock = prod.stockQty;
  const deductedProducts = adjustProductStock(store.products, [{ productId: prod.id, quantity: 3 }], 'deduct');
  assert.equal(deductedProducts[0].stockQty, startStock - 3);

  const order = {
    id: 'ord_test_1',
    orderNumber: 'ASC-1001',
    totalAmount: 95,
    stockAllocations: [{ productId: prod.id, quantity: 3 }],
  };

  // 1. Decline a cancellation: keeps status and does not restore stock
  const pendingCancel = submitReturnOrCancelRequest(makeMeta('order_placed'), 'cancel', 'Need change', 2000);
  const declined = decideReturnOrCancelRequest({
    order,
    meta: pendingCancel,
    products: deductedProducts,
    decision: 'decline',
    adminNote: 'Already entered printing press',
    actorEmail: 'owner@example.com',
    now: 3000,
  });
  assert.equal(declined.orderMeta.marketplaceStatus, 'order_placed');
  assert.equal(declined.orderMeta.returnRequest?.status, 'declined');
  assert.equal(declined.stockRestoredNow, false);
  assert.equal(declined.products[0].stockQty, startStock - 3);

  // 2. Approve a cancellation: cancels order and restores stock once
  const approved = decideReturnOrCancelRequest({
    order,
    meta: pendingCancel,
    products: deductedProducts,
    decision: 'approve',
    adminNote: 'Cancelled before print',
    actorEmail: 'owner@example.com',
    now: 4000,
  });
  assert.equal(approved.orderMeta.marketplaceStatus, 'cancelled');
  assert.equal(approved.orderMeta.returnRequest?.status, 'approved');
  assert.equal(approved.stockRestoredNow, true);
  assert.equal(approved.products[0].stockQty, startStock);

  // 3. Follow-up refund on approved cancellation validates bounds and does NOT double-restore stock
  assert.throws(
    () =>
      decideReturnOrCancelRequest({
        order,
        meta: approved.orderMeta,
        products: approved.products,
        decision: 'refund',
        refundAmountUsd: 120,
        actorEmail: 'owner@example.com',
        now: 5000,
      }),
    /between \$0\.00 and \$95\.00/,
  );

  const refunded = decideReturnOrCancelRequest({
    order,
    meta: approved.orderMeta,
    products: approved.products,
    decision: 'refund',
    refundAmountUsd: 95,
    adminNote: 'Refunded in full',
    actorEmail: 'owner@example.com',
    now: 5000,
  });
  assert.equal(refunded.orderMeta.returnRequest?.status, 'refunded');
  assert.equal(refunded.orderMeta.returnRequest?.refundAmountUsd, 95);
  assert.equal(refunded.stockRestoredNow, false);
  assert.equal(refunded.products[0].stockQty, startStock);

  // 4. Return request only allowed on delivered; declining restores delivered status
  assert.throws(
    () => submitReturnOrCancelRequest(makeMeta('shipped'), 'return', 'Damaged', 6000),
    /after an order has been delivered/,
  );
  const pendingReturn = submitReturnOrCancelRequest(makeMeta('delivered'), 'return', 'Wrong fit', 6100);
  assert.equal(pendingReturn.marketplaceStatus, 'return_requested');
  const declinedReturn = decideReturnOrCancelRequest({
    order,
    meta: pendingReturn,
    products: deductedProducts,
    decision: 'decline',
    adminNote: 'Worn item',
    actorEmail: 'owner@example.com',
    now: 6200,
  });
  assert.equal(declinedReturn.orderMeta.marketplaceStatus, 'delivered');
  assert.equal(declinedReturn.orderMeta.returnRequest?.status, 'declined');
});

test('artwork rejection and failed quality check require notes and gate packing', () => {
  const base = makeMeta('processing');

  // Cannot pack before QC passed (or before custom artwork approved)
  assert.throws(() => assertReadyForPacking(base, false), /quality check/);
  assert.throws(() => assertReadyForPacking(base, true), /Approve the custom artwork/);

  // Rejecting artwork without a note fails
  assert.throws(
    () => reviewOrderArtwork({ meta: base, status: 'rejected', note: '   ', actorEmail: 'staff@example.com' }),
    /note/,
  );

  // Rejecting artwork with a note succeeds and blocks packing even if QC were later passed
  const rejected = reviewOrderArtwork({
    meta: base,
    status: 'rejected',
    note: 'Logo resolution below 150 DPI',
    actorEmail: 'staff@example.com',
    now: 2000,
  });
  assert.equal(rejected.artworkReview?.status, 'rejected');
  assert.equal(rejected.artworkReview?.note, 'Logo resolution below 150 DPI');
  assert.throws(() => assertReadyForPacking(rejected, true), /rejected artwork/);

  // Approve artwork
  const approved = reviewOrderArtwork({
    meta: rejected,
    status: 'approved',
    note: 'Updated vector received',
    actorEmail: 'staff@example.com',
    now: 3000,
  });
  assert.equal(approved.artworkReview?.status, 'approved');
  assert.throws(() => assertReadyForPacking(approved, true), /quality check/);

  // Failing QC without a note is rejected
  assert.throws(
    () => recordOrderQualityCheck({ meta: approved, status: 'failed', actorEmail: 'staff@example.com' }),
    /note/,
  );

  const failedQc = recordOrderQualityCheck({
    meta: approved,
    status: 'failed',
    note: 'Slight ink smudge on collar',
    actorEmail: 'staff@example.com',
    now: 4000,
  });
  assert.equal(failedQc.qualityCheck?.status, 'failed');
  assert.throws(() => assertReadyForPacking(failedQc, true), /failed quality check/);

  // Passing QC unlocks packing
  const passedQc = recordOrderQualityCheck({
    meta: failedQc,
    status: 'passed',
    note: 'Reprinted and inspected clean',
    actorEmail: 'staff@example.com',
    now: 5000,
  });
  assert.doesNotThrow(() => assertReadyForPacking(passedQc, true));

  // reviewProductionJob updates job fields with the same validation
  const stubJob: {
    artworkReview?: MarketplaceOrderMeta['artworkReview'];
    qualityCheck?: MarketplaceOrderMeta['qualityCheck'];
    updatedAt: number;
  } = { updatedAt: 1000 };
  const job = reviewProductionJob({
    job: stubJob,
    artworkStatus: 'approved',
    artworkNote: 'Press-ready',
    qcStatus: 'passed',
    qcNote: 'Color verified',
    actorEmail: 'staff@example.com',
    now: 6000,
  });
  assert.equal(job.artworkReview?.status, 'approved');
  assert.equal(job.qualityCheck?.status, 'passed');
  assert.equal(job.updatedAt, 6000);
});

test('an order cannot skip packing checks by going straight to shipped or delivered', () => {
  const order = { id: 'ord_gate', itemsSummary: '1x Classic Tee' };
  const meta: MarketplaceOrderMeta = {
    orderId: 'ord_gate',
    marketplaceStatus: 'processing',
    paymentState: 'pending_cod',
    timeline: [],
  };
  for (const nextStatus of ['packed', 'shipped', 'out_for_delivery', 'delivered'] as const) {
    assert.throws(() => assertReadyForStatus({ order, meta, jobs: [], nextStatus }), /quality check/);
  }
  assert.doesNotThrow(() => assertReadyForStatus({ order, meta, jobs: [], nextStatus: 'cancelled' }));
  assert.throws(() =>
    assertReadyForStatus({
      order,
      meta: { ...meta, marketplaceStatus: 'return_requested' },
      jobs: [],
      nextStatus: 'delivered',
    }),
  );
  // Orders that were already packed carry on.
  assert.doesNotThrow(() =>
    assertReadyForStatus({ order, meta: { ...meta, marketplaceStatus: 'packed' }, jobs: [], nextStatus: 'shipped' }),
  );
});

test('one rejected custom item holds the whole order until every item is approved and passed', () => {
  const order = { id: 'ord_multi', productionJobIds: ['a', 'b'] };
  const base: MarketplaceOrderMeta = {
    orderId: 'ord_multi',
    marketplaceStatus: 'processing',
    paymentState: 'pending_cod',
    timeline: [],
  };
  const job = (id: string, art?: 'approved' | 'rejected', qc?: 'passed' | 'failed') => ({
    id,
    orderId: 'ord_multi',
    ...(art ? { artworkReview: { status: art, note: art === 'rejected' ? 'Blurry' : undefined } } : {}),
    ...(qc ? { qualityCheck: { status: qc } } : {}),
  });
  const sync = (jobs: ReturnType<typeof job>[], meta = base) =>
    syncOrderReviewFromJobs({ meta, jobs: jobsForOrder(order, jobs), actorEmail: 'staff@example.com' });

  const mixed = [job('a', 'rejected'), job('b', 'approved', 'passed')];
  const held = sync(mixed);
  assert.equal(held.artworkReview?.status, 'rejected');
  assert.equal(held.artworkReview?.note, 'Blurry');
  assert.equal(held.qualityCheck?.status, 'pending');
  assert.throws(() => assertReadyForStatus({ order, meta: held, jobs: mixed, nextStatus: 'packed' }));

  const done = [job('a', 'approved', 'passed'), job('b', 'approved', 'passed')];
  // A stray job that only names the order doesn't count.
  const ready = sync([...done, job('stray', 'rejected')], held);
  assert.equal(ready.artworkReview?.status, 'approved');
  assert.equal(ready.qualityCheck?.status, 'passed');
  assert.doesNotThrow(() => assertReadyForStatus({ order, meta: ready, jobs: done, nextStatus: 'packed' }));
});

test('a cancellation cannot be approved once the parcel has left, and no stock comes back', () => {
  const catalog = createDefaultStore().products.slice(0, 1);
  const order = {
    id: 'ord_test_1',
    orderNumber: 'ASC-1',
    totalAmount: 30,
    stockAllocations: [{ productId: catalog[0].id, quantity: 1 }],
  };
  const requested = submitReturnOrCancelRequest(makeMeta('processing'), 'cancel', 'Changed my mind');
  const decide = (
    marketplaceStatus: MarketplaceOrderMeta['marketplaceStatus'],
    decision: 'approve' | 'decline' | 'refund',
  ) =>
    decideReturnOrCancelRequest({
      order,
      meta: { ...requested, marketplaceStatus },
      products: catalog,
      decision,
      actorEmail: 'owner@ascent.shop',
    });

  for (const status of ['shipped', 'out_for_delivery', 'delivered'] as const) {
    assert.throws(() => decide(status, 'approve'), /already been shipped/);
    assert.throws(() => decide(status, 'refund'), /already been shipped/);
  }
  const declined = decide('shipped', 'decline');
  assert.equal(declined.orderMeta.marketplaceStatus, 'shipped');
  assert.equal(declined.stockRestoredNow, false);

  // Packed but still in the shop: it can still be cancelled, and refunded afterwards.
  const approved = decide('packed', 'approve');
  assert.equal(approved.orderMeta.marketplaceStatus, 'cancelled');
  assert.equal(approved.stockRestoredNow, true);
  const refunded = decideReturnOrCancelRequest({
    order,
    meta: approved.orderMeta,
    products: approved.products,
    decision: 'refund',
    actorEmail: 'owner@ascent.shop',
  });
  assert.equal(refunded.orderMeta.returnRequest?.status, 'refunded');
});
