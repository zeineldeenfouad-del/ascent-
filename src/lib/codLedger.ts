import type { MarketplaceOrderMeta } from '../../server/marketplaceStore.ts';
import type { CourierCodRecord, CourierCodStatus } from '../types/marketplace.ts';
import type { OrderRecord } from '../types/studio.ts';

const money = (n: number) => Math.round(n * 100) / 100;

export function isCodOrder(order: Pick<OrderRecord, 'paymentMethod'>): boolean {
  return order.paymentMethod === 'cash_whatsapp';
}

export function deriveCodStatus(collectedUsd: number, settledUsd: number): CourierCodStatus {
  if (collectedUsd <= 0) return 'uncollected';
  if (settledUsd >= collectedUsd) return 'settled';
  if (settledUsd > 0) return 'partially_settled';
  return 'collected_by_courier';
}

export function getEffectiveCodRecord(
  order: Pick<OrderRecord, 'totalAmount' | 'paymentMethod' | 'createdAt'>,
  meta?: Pick<MarketplaceOrderMeta, 'carrier' | 'codCollection'>,
): CourierCodRecord {
  const expectedUsd = money(Math.max(0, Number(order.totalAmount) || 0));
  const existing = meta?.codCollection;
  if (existing) {
    const collectedUsd = money(Math.max(0, Math.min(expectedUsd, Number(existing.collectedUsd) || 0)));
    const settledUsd = money(Math.max(0, Math.min(collectedUsd, Number(existing.settledUsd) || 0)));
    return {
      ...existing,
      courierName: (existing.courierName || meta?.carrier || '').trim(),
      expectedUsd,
      collectedUsd,
      settledUsd,
      status: deriveCodStatus(collectedUsd, settledUsd),
    };
  }
  return {
    courierName: (meta?.carrier || '').trim(),
    expectedUsd,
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
  if (meta.marketplaceStatus === 'cancelled') {
    throw new Error('Cannot record courier cash collection on a cancelled order.');
  }

  const prev = getEffectiveCodRecord(order, meta);
  const expectedUsd = prev.expectedUsd;

  const nextCourier =
    input.courierName !== undefined
      ? String(input.courierName).trim().slice(0, 64)
      : prev.courierName;

  const rawCollected =
    input.collectedUsd !== undefined ? Number(input.collectedUsd) : prev.collectedUsd;
  if (!Number.isFinite(rawCollected) || rawCollected < 0) {
    throw new Error('Collected cash amount must be zero or greater.');
  }
  if (rawCollected > expectedUsd + 0.001) {
    throw new Error(
      `Collected cash ($${rawCollected.toFixed(2)}) cannot exceed order total ($${expectedUsd.toFixed(2)}).`,
    );
  }
  const collectedUsd = money(Math.min(expectedUsd, rawCollected));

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
    expectedUsd,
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
    paymentState: collectedUsd >= expectedUsd && expectedUsd > 0 ? 'confirmed' : meta.paymentState,
    codCollection,
  };
}

export interface CourierCodSummaryRow {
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
  couriers: CourierCodSummaryRow[];
}

export function summarizeCourierCodLedger(
  orders: OrderRecord[],
  orderMetaMap: Record<string, MarketplaceOrderMeta | undefined>,
): CourierCodLedgerSummary {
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
    if (meta?.marketplaceStatus === 'cancelled') continue;

    const rec = getEffectiveCodRecord(order, meta);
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
    };
    row.orderCount += 1;
    row.expectedUsd = money(row.expectedUsd + rec.expectedUsd);
    row.collectedUsd = money(row.collectedUsd + rec.collectedUsd);
    row.settledUsd = money(row.settledUsd + rec.settledUsd);
    row.owedToShopUsd = money(row.owedToShopUsd + owedToShopUsd);
    row.uncollectedUsd = money(row.uncollectedUsd + uncollectedUsd);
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
    couriers,
  };
}
