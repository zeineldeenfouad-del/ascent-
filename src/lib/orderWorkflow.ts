import type { MarketplaceOrderMeta } from '../../server/marketplaceStore.ts';
import type {
  MarketplaceOrderStatus,
  MarketplaceProduct,
} from '../types/marketplace.ts';
import type { OrderRecord } from '../types/studio.ts';
import {
  canCustomerCancelOrder,
  canCustomerRequestReturn,
  ORDER_STATUS_LABELS,
} from './marketplace.ts';
import { adjustProductStock } from './orderPricing.ts';

export type ReturnDecisionAction = 'approve' | 'decline' | 'refund';

const money = (n: number) => Math.round(n * 100) / 100;

/**
 * Records a customer's cancellation or return request without auto-cancelling or auto-restoring stock.
 * Enforces status eligibility: shipped/packed orders cannot be cancelled; only delivered orders can request a return.
 */
export function submitReturnOrCancelRequest(
  existingMeta: MarketplaceOrderMeta,
  reqType: 'cancel' | 'return',
  rawReason: string,
  now = Date.now(),
): MarketplaceOrderMeta {
  const reason = rawReason.trim().slice(0, 400);
  if (!reason) {
    throw new Error('Please share a brief reason for your request.');
  }

  if (existingMeta.returnRequest?.status === 'pending') {
    throw new Error('A cancellation or return request is already pending review for this order.');
  }
  if (existingMeta.returnRequest?.status === 'refunded') {
    throw new Error('This order has already been refunded.');
  }

  const currentStatus = existingMeta.marketplaceStatus;

  if (reqType === 'cancel') {
    if (!canCustomerCancelOrder(currentStatus)) {
      throw new Error(
        currentStatus === 'cancelled'
          ? 'This order is already cancelled.'
          : 'This order can no longer be cancelled because it has already been packed, shipped, or delivered.',
      );
    }
  } else {
    if (!canCustomerRequestReturn(currentStatus)) {
      throw new Error('Returns can only be requested after an order has been delivered.');
    }
  }

  const nextStatus: MarketplaceOrderStatus =
    reqType === 'return' ? 'return_requested' : currentStatus;

  const timeline = [
    ...(Array.isArray(existingMeta.timeline) ? existingMeta.timeline : []),
    {
      status: nextStatus,
      label:
        reqType === 'cancel'
          ? 'Cancellation Requested (Pending Owner Review)'
          : ORDER_STATUS_LABELS.return_requested,
      timestamp: now,
      note: reason,
    },
  ];

  return {
    ...existingMeta,
    marketplaceStatus: nextStatus,
    timeline,
    returnRequest: {
      type: reqType,
      reason,
      requestedAt: now,
      status: 'pending',
      previousStatus: currentStatus,
    },
  };
}

/**
 * Applies the store owner's decision (approve, decline, or refund) to a customer's
 * cancellation or return request, updating order status and stock atomically.
 */
export function decideReturnOrCancelRequest(params: {
  order: Pick<OrderRecord, 'id' | 'orderNumber' | 'totalAmount' | 'stockAllocations'>;
  meta: MarketplaceOrderMeta;
  products: MarketplaceProduct[];
  decision: ReturnDecisionAction;
  adminNote?: string;
  refundAmountUsd?: number;
  actorEmail: string;
  now?: number;
}): { orderMeta: MarketplaceOrderMeta; products: MarketplaceProduct[]; stockRestoredNow: boolean } {
  const { order, meta, decision, actorEmail } = params;
  const now = params.now ?? Date.now();
  const req = meta.returnRequest;

  if (!req) {
    throw new Error('This order does not have a cancellation or return request.');
  }
  if (req.status === 'declined' || req.status === 'refunded') {
    throw new Error(`This request has already been ${req.status}.`);
  }
  if (req.status === 'approved' && decision !== 'refund') {
    throw new Error('An approved request can only be marked as refunded.');
  }

  const note = typeof params.adminNote === 'string' ? params.adminNote.trim().slice(0, 300) : '';
  const maxRefund = Math.max(0, money(Number(order.totalAmount) || 0));
  let validatedRefund: number | undefined = req.refundAmountUsd;

  if (decision === 'refund') {
    const rawRefund =
      params.refundAmountUsd === undefined || params.refundAmountUsd === null
        ? maxRefund
        : Number(params.refundAmountUsd);
    if (!Number.isFinite(rawRefund) || rawRefund < 0 || rawRefund > maxRefund) {
      throw new Error(`Refund amount must be between $0.00 and $${maxRefund.toFixed(2)}.`);
    }
    validatedRefund = money(rawRefund);
  }

  let nextProducts = params.products;
  let stockRestored = Boolean(meta.stockRestored);
  let stockRestoredNow = false;
  let nextStatus: MarketplaceOrderStatus = meta.marketplaceStatus;

  const shouldRestoreStock =
    (decision === 'approve' && req.type === 'cancel') || decision === 'refund';

  if (shouldRestoreStock && !stockRestored && order.stockAllocations?.length) {
    nextProducts = adjustProductStock(params.products, order.stockAllocations, 'restore', now);
    stockRestored = true;
    stockRestoredNow = true;
  }

  let timelineLabel = '';
  if (decision === 'approve') {
    if (req.type === 'cancel') {
      nextStatus = 'cancelled';
      timelineLabel = 'Cancellation Approved';
    } else {
      nextStatus = 'return_requested';
      timelineLabel = 'Return Approved (Awaiting Refund)';
    }
  } else if (decision === 'decline') {
    if (meta.marketplaceStatus === 'return_requested') {
      nextStatus = req.previousStatus ?? 'delivered';
    }
    timelineLabel = req.type === 'cancel' ? 'Cancellation Declined' : 'Return Declined';
  } else {
    if (req.type === 'cancel') {
      nextStatus = 'cancelled';
    }
    timelineLabel =
      req.type === 'cancel'
        ? `Cancellation Refunded ($${(validatedRefund ?? 0).toFixed(2)})`
        : `Return Refunded ($${(validatedRefund ?? 0).toFixed(2)})`;
  }

  const nextRequest = {
    ...req,
    status:
      decision === 'approve'
        ? ('approved' as const)
        : decision === 'decline'
          ? ('declined' as const)
          : ('refunded' as const),
    ...(note ? { adminNote: note } : req.adminNote ? { adminNote: req.adminNote } : {}),
    decidedAt: req.decidedAt ?? now,
    decidedBy: actorEmail,
    ...(decision === 'refund'
      ? { refundedAt: now, refundAmountUsd: validatedRefund }
      : {}),
  };

  const timeline = [
    ...(Array.isArray(meta.timeline) ? meta.timeline : []),
    {
      status: nextStatus,
      label: timelineLabel,
      timestamp: now,
      ...(note ? { note } : {}),
    },
  ];

  return {
    orderMeta: {
      ...meta,
      marketplaceStatus: nextStatus,
      stockRestored,
      returnRequest: nextRequest,
      timeline,
    },
    products: nextProducts,
    stockRestoredNow,
  };
}

/**
 * Records staff artwork approval or rejection with an optional/required note.
 * Rejecting artwork requires a note explaining what needs fixing.
 */
export function reviewOrderArtwork(params: {
  meta: MarketplaceOrderMeta;
  status: 'approved' | 'rejected';
  note?: string;
  actorEmail: string;
  now?: number;
}): MarketplaceOrderMeta {
  const now = params.now ?? Date.now();
  const note = typeof params.note === 'string' ? params.note.trim().slice(0, 300) : '';
  if (params.status === 'rejected' && !note) {
    throw new Error('Please include a note explaining why the artwork was rejected.');
  }
  const label = params.status === 'approved' ? 'Artwork Approved' : 'Artwork Rejected';
  return {
    ...params.meta,
    artworkReview: {
      status: params.status,
      ...(note ? { note } : {}),
      reviewedAt: now,
      reviewedBy: params.actorEmail,
    },
    timeline: [
      ...(Array.isArray(params.meta.timeline) ? params.meta.timeline : []),
      {
        status: params.meta.marketplaceStatus,
        label,
        timestamp: now,
        ...(note ? { note } : {}),
      },
    ],
  };
}

/**
 * Records a quality check (pass or fail) prior to packing.
 * Failing a quality check requires a note describing the defect.
 */
export function recordOrderQualityCheck(params: {
  meta: MarketplaceOrderMeta;
  status: 'passed' | 'failed';
  note?: string;
  actorEmail: string;
  now?: number;
}): MarketplaceOrderMeta {
  const now = params.now ?? Date.now();
  const note = typeof params.note === 'string' ? params.note.trim().slice(0, 300) : '';
  if (params.status === 'failed' && !note) {
    throw new Error('Please include a note explaining what failed the quality check.');
  }
  const label = params.status === 'passed' ? 'Quality Check Passed' : 'Quality Check Failed';
  return {
    ...params.meta,
    qualityCheck: {
      status: params.status,
      ...(note ? { note } : {}),
      checkedAt: now,
      checkedBy: params.actorEmail,
    },
    timeline: [
      ...(Array.isArray(params.meta.timeline) ? params.meta.timeline : []),
      {
        status: params.meta.marketplaceStatus,
        label,
        timestamp: now,
        ...(note ? { note } : {}),
      },
    ],
  };
}

/**
 * Verifies production readiness before marking an order as packed.
 */
export function assertReadyForPacking(
  meta: MarketplaceOrderMeta,
  hasCustomArtwork: boolean,
): void {
  if (meta.artworkReview?.status === 'rejected') {
    throw new Error('Cannot pack an order with rejected artwork. Approve updated artwork first.');
  }
  if (hasCustomArtwork && meta.artworkReview?.status !== 'approved') {
    throw new Error('Approve the custom artwork before marking this order as packed.');
  }
  if (meta.qualityCheck?.status === 'failed') {
    throw new Error('Cannot pack an order that failed quality check. Record a passed quality check first.');
  }
  if (meta.qualityCheck?.status !== 'passed') {
    throw new Error('Record a passed quality check before marking this order as packed.');
  }
}

/**
 * Updates artwork approval and/or quality check fields on a ProductionJobRecord.
 */
export function reviewProductionJob<
  T extends {
    artworkReview?: MarketplaceOrderMeta['artworkReview'];
    qualityCheck?: MarketplaceOrderMeta['qualityCheck'];
    updatedAt: number;
  },
>(params: {
  job: T;
  artworkStatus?: 'approved' | 'rejected';
  artworkNote?: string;
  qcStatus?: 'passed' | 'failed';
  qcNote?: string;
  actorEmail: string;
  now?: number;
}): T {
  const now = params.now ?? Date.now();
  let nextArtwork = params.job.artworkReview;
  let nextQc = params.job.qualityCheck;

  if (params.artworkStatus) {
    const note = typeof params.artworkNote === 'string' ? params.artworkNote.trim().slice(0, 300) : '';
    if (params.artworkStatus === 'rejected' && !note) {
      throw new Error('Please include a note explaining why the artwork was rejected.');
    }
    nextArtwork = {
      status: params.artworkStatus,
      ...(note ? { note } : {}),
      reviewedAt: now,
      reviewedBy: params.actorEmail,
    };
  }

  if (params.qcStatus) {
    const note = typeof params.qcNote === 'string' ? params.qcNote.trim().slice(0, 300) : '';
    if (params.qcStatus === 'failed' && !note) {
      throw new Error('Please include a note explaining what failed the quality check.');
    }
    nextQc = {
      status: params.qcStatus,
      ...(note ? { note } : {}),
      checkedAt: now,
      checkedBy: params.actorEmail,
    };
  }

  return {
    ...params.job,
    ...(nextArtwork ? { artworkReview: nextArtwork } : {}),
    ...(nextQc ? { qualityCheck: nextQc } : {}),
    updatedAt: now,
  };
}
