import type { MarketplaceOrderMeta } from '../../server/marketplaceStore.ts';
import type { CourierCodRecord, CourierCodStatus } from '../types/marketplace.ts';
import type { OrderRecord } from '../types/studio.ts';
import { convertUsdToIqd, type FormatMoneyOptions } from './i18n.ts';

const money = (n: number) => Math.round(n * 100) / 100;

/**
 * Dinars for part or all of an order, at the rate the customer agreed to when ordering.
 * Today's rate is only used for old orders that never saved one.
 */
export function orderUsdToIqd(
  order: Pick<OrderRecord, 'totalAmount' | 'lockedUsdToIqdRate' | 'totalIqdAtOrder'>,
  amountUsd: number,
  current?: FormatMoneyOptions,
): number {
  if (order.totalIqdAtOrder && money(amountUsd) === money(Number(order.totalAmount) || 0)) {
    return order.totalIqdAtOrder;
  }
  return convertUsdToIqd(
    amountUsd,
    order.lockedUsdToIqdRate ?? current?.usdToIqdRate,
    current?.iqdRoundingStep,
  );
}

/** What the shop keeps from an order: nothing once cancelled, and less whatever was refunded. */
export function orderRevenueUsd(
  order: Pick<OrderRecord, 'totalAmount'>,
  meta?: Partial<Pick<MarketplaceOrderMeta, 'marketplaceStatus' | 'returnRequest'>>,
): number {
  const totalUsd = Math.max(0, Number(order.totalAmount) || 0);
  if (meta?.marketplaceStatus === 'cancelled') return 0;
  if (meta?.returnRequest?.status === 'refunded') {
    return money(Math.max(0, totalUsd - (meta.returnRequest.refundAmountUsd ?? totalUsd)));
  }
  return money(totalUsd);
}

export function isCodOrder(order: Pick<OrderRecord, 'paymentMethod'>): boolean {
  return order.paymentMethod === 'cash_whatsapp';
}

export function deriveCodStatus(collectedUsd: number, settledUsd: number): CourierCodStatus {
  if (collectedUsd <= 0) return 'uncollected';
  if (settledUsd >= collectedUsd) return 'settled';
  if (settledUsd > 0) return 'partially_settled';
  return 'collected_by_courier';
}

type CodMeta = Pick<MarketplaceOrderMeta, 'carrier' | 'codCollection'> &
  Partial<Pick<MarketplaceOrderMeta, 'marketplaceStatus' | 'returnRequest'>>;

/** Cash the courier should collect: nothing more once cancelled, and less whatever was refunded. */
function expectedCashUsd(totalUsd: number, collectedUsd: number, meta?: CodMeta): number {
  if (meta?.marketplaceStatus === 'cancelled') return collectedUsd;
  if (meta?.returnRequest?.status === 'refunded') {
    const refunded = meta.returnRequest.refundAmountUsd ?? totalUsd;
    return money(Math.max(collectedUsd, totalUsd - refunded));
  }
  return totalUsd;
}

export function getEffectiveCodRecord(
  order: Pick<OrderRecord, 'totalAmount' | 'paymentMethod' | 'createdAt'>,
  meta?: CodMeta,
): CourierCodRecord {
  const totalUsd = money(Math.max(0, Number(order.totalAmount) || 0));
  const existing = meta?.codCollection;
  if (existing) {
    const collectedUsd = money(Math.max(0, Math.min(totalUsd, Number(existing.collectedUsd) || 0)));
    const settledUsd = money(Math.max(0, Math.min(collectedUsd, Number(existing.settledUsd) || 0)));
    return {
      ...existing,
      courierName: (existing.courierName || meta?.carrier || '').trim(),
      expectedUsd: expectedCashUsd(totalUsd, collectedUsd, meta),
      collectedUsd,
      settledUsd,
      status: deriveCodStatus(collectedUsd, settledUsd),
    };
  }
  return {
    courierName: (meta?.carrier || '').trim(),
    expectedUsd: expectedCashUsd(totalUsd, 0, meta),
    collectedUsd: 0,
    settledUsd: 0,
    status: 'uncollected',
    updatedAt: order.createdAt,
  };
}

export interface CourierCodUpdateInput {
  courierName?: string;
  collectedUsd?: number;
  settledUsd?: number;
  note?: string;
}

export function recordCourierCodUpdate(
  order: Pick<OrderRecord, 'id' | 'totalAmount' | 'paymentMethod' | 'createdAt'>,
  meta: MarketplaceOrderMeta,
  input: CourierCodUpdateInput,
  actorEmail: string,
  now = Date.now(),
): MarketplaceOrderMeta {
  if (!isCodOrder(order)) {
    throw new Error('Cash-on-delivery collection can only be recorded on COD orders.');
  }
  const prev = getEffectiveCodRecord(order, meta);
  const cancelled = meta.marketplaceStatus === 'cancelled';
  // Cash taken before a cancellation still has to be handed over, but no more can be collected.
  if (cancelled && prev.collectedUsd <= 0) {
    throw new Error('Cannot record courier cash collection on a cancelled order.');
  }
  const totalUsd = money(Math.max(0, Number(order.totalAmount) || 0));
  const limitUsd = cancelled ? prev.collectedUsd : totalUsd;

  const nextCourier =
    input.courierName !== undefined
      ? String(input.courierName).trim().slice(0, 64)
      : prev.courierName;

  const rawCollected =
    input.collectedUsd !== undefined ? Number(input.collectedUsd) : prev.collectedUsd;
  if (!Number.isFinite(rawCollected) || rawCollected < 0) {
    throw new Error('Collected cash amount must be zero or greater.');
  }
  if (rawCollected > limitUsd + 0.001) {
    throw new Error(
      cancelled
        ? `This order is cancelled, so collected cash cannot go above $${limitUsd.toFixed(2)}.`
        : `Collected cash ($${rawCollected.toFixed(2)}) cannot exceed order total ($${limitUsd.toFixed(2)}).`,
    );
  }
  const collectedUsd = money(Math.min(limitUsd, rawCollected));

  const rawSettled =
    input.settledUsd !== undefined ? Number(input.settledUsd) : prev.settledUsd;
  if (!Number.isFinite(rawSettled) || rawSettled < 0) {
    throw new Error('Settled cash amount must be zero or greater.');
  }
  if (rawSettled > collectedUsd + 0.001) {
    throw new Error(
      `Settled amount ($${rawSettled.toFixed(2)}) cannot exceed cash collected by courier ($${collectedUsd.toFixed(2)}).`,
    );
  }
  const settledUsd = money(Math.min(collectedUsd, rawSettled));
  const status = deriveCodStatus(collectedUsd, settledUsd);

  const note =
    input.note !== undefined
      ? String(input.note).trim().slice(0, 240) || undefined
      : prev.note;

  const codCollection: CourierCodRecord = {
    courierName: nextCourier,
    expectedUsd: expectedCashUsd(totalUsd, collectedUsd, meta),
    collectedUsd,
    settledUsd,
    status,
    ...(collectedUsd > 0 ? { collectedAt: prev.collectedAt ?? now } : {}),
    ...(settledUsd > 0 ? { settledAt: prev.settledAt ?? now } : {}),
    ...(note ? { note } : {}),
    updatedAt: now,
    updatedBy: actorEmail,
  };

  return {
    ...meta,
    carrier: nextCourier || meta.carrier,
    paymentState: !cancelled && collectedUsd >= totalUsd && totalUsd > 0 ? 'confirmed' : meta.paymentState,
    codCollection,
  };
}

/** The same totals in dinars, each order counted at its own locked rate. */
export interface CourierCodIqdTotals {
  expectedIqd: number;
  collectedIqd: number;
  settledIqd: number;
  owedToShopIqd: number;
  uncollectedIqd: number;
}

const emptyIqdTotals = (): CourierCodIqdTotals => ({
  expectedIqd: 0,
  collectedIqd: 0,
  settledIqd: 0,
  owedToShopIqd: 0,
  uncollectedIqd: 0,
});

export interface CourierCodSummaryRow extends CourierCodIqdTotals {
  courierName: string;
  orderCount: number;
  expectedUsd: number;
  collectedUsd: number;
  settledUsd: number;
  owedToShopUsd: number;
  uncollectedUsd: number;
}

export interface CourierCodLedgerSummary {
  totalOrders: number;
  totalExpectedUsd: number;
  totalCollectedUsd: number;
  totalSettledUsd: number;
  totalOwedToShopUsd: number;
  totalUncollectedUsd: number;
  totalsIqd: CourierCodIqdTotals;
  couriers: CourierCodSummaryRow[];
}

export function summarizeCourierCodLedger(
  orders: OrderRecord[],
  orderMetaMap: Record<string, MarketplaceOrderMeta | undefined>,
  currentRate?: FormatMoneyOptions,
): CourierCodLedgerSummary {
  const totalsIqd = emptyIqdTotals();
  const byCourier = new Map<string, CourierCodSummaryRow>();
  let totalOrders = 0;
  let totalExpectedUsd = 0;
  let totalCollectedUsd = 0;
  let totalSettledUsd = 0;
  let totalOwedToShopUsd = 0;
  let totalUncollectedUsd = 0;

  for (const order of orders) {
    if (!isCodOrder(order)) continue;
    const meta = orderMetaMap[order.id];
    const rec = getEffectiveCodRecord(order, meta);
    // Cancelled or fully refunded with no cash taken: nothing left to track.
    const closed =
      meta?.marketplaceStatus === 'cancelled' || meta?.returnRequest?.status === 'refunded';
    if (closed && rec.expectedUsd <= 0 && rec.collectedUsd <= 0) continue;

    const courierKey = rec.courierName || 'Unassigned Courier';
    const owedToShopUsd = money(Math.max(0, rec.collectedUsd - rec.settledUsd));
    const uncollectedUsd = money(Math.max(0, rec.expectedUsd - rec.collectedUsd));

    const row = byCourier.get(courierKey) ?? {
      courierName: courierKey,
      orderCount: 0,
      expectedUsd: 0,
      collectedUsd: 0,
      settledUsd: 0,
      owedToShopUsd: 0,
      uncollectedUsd: 0,
      ...emptyIqdTotals(),
    };
    row.orderCount += 1;
    row.expectedUsd = money(row.expectedUsd + rec.expectedUsd);
    row.collectedUsd = money(row.collectedUsd + rec.collectedUsd);
    row.settledUsd = money(row.settledUsd + rec.settledUsd);
    row.owedToShopUsd = money(row.owedToShopUsd + owedToShopUsd);
    row.uncollectedUsd = money(row.uncollectedUsd + uncollectedUsd);
    const expectedIqd = orderUsdToIqd(order, rec.expectedUsd, currentRate);
    const collectedIqd = orderUsdToIqd(order, rec.collectedUsd, currentRate);
    const settledIqd = orderUsdToIqd(order, rec.settledUsd, currentRate);
    for (const sums of [row, totalsIqd]) {
      sums.expectedIqd += expectedIqd;
      sums.collectedIqd += collectedIqd;
      sums.settledIqd += settledIqd;
      sums.owedToShopIqd += Math.max(0, collectedIqd - settledIqd);
      sums.uncollectedIqd += Math.max(0, expectedIqd - collectedIqd);
    }
    byCourier.set(courierKey, row);

    totalOrders += 1;
    totalExpectedUsd = money(totalExpectedUsd + rec.expectedUsd);
    totalCollectedUsd = money(totalCollectedUsd + rec.collectedUsd);
    totalSettledUsd = money(totalSettledUsd + rec.settledUsd);
    totalOwedToShopUsd = money(totalOwedToShopUsd + owedToShopUsd);
    totalUncollectedUsd = money(totalUncollectedUsd + uncollectedUsd);
  }

  const couriers = Array.from(byCourier.values()).sort(
    (a, b) => b.owedToShopUsd - a.owedToShopUsd || b.expectedUsd - a.expectedUsd,
  );

  return {
    totalOrders,
    totalExpectedUsd,
    totalCollectedUsd,
    totalSettledUsd,
    totalOwedToShopUsd,
    totalUncollectedUsd,
    totalsIqd,
    couriers,
  };
}
