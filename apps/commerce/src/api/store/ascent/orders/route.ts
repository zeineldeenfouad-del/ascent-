import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { extractStoreActor } from '../../../../lib/auth-context.ts';
import { getPgPool } from '../../../../lib/db.ts';
import { logCommerceEvent } from '../../../../lib/logger.ts';

/**
 * GET /store/ascent/orders
 * Lists authenticated customer's immutable order history (P3-08).
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const { customerId } = extractStoreActor(req);
  if (!customerId) {
    res.status(401).json({ error: 'Customer authentication required.' });
    return;
  }

  try {
    const db = getPgPool();
    const result = await db.query(
      `SELECT o.id, o.order_number, o.medusa_order_id, o.region_code, o.currency_code,
              o.exchange_rate_iqd_per_usd, o.base_total_minor, o.customization_total_minor,
              o.delivery_fee_minor, o.total_minor, o.payment_method, o.payment_status,
              o.fulfillment_status, o.locale, o.created_at,
              COUNT(oi.id)::int AS line_count,
              COALESCE(SUM(oi.quantity), 0)::int AS items_count
       FROM ascent_orders o
       LEFT JOIN ascent_order_items oi ON oi.order_id = o.id
       WHERE o.customer_id = $1
       GROUP BY o.id
       ORDER BY o.created_at DESC
       LIMIT 100`,
      [customerId],
    );

    res.json({
      orders: result.rows.map((row) => ({
        ...row,
        base_total_minor: Number(row.base_total_minor),
        customization_total_minor: Number(row.customization_total_minor),
        delivery_fee_minor: Number(row.delivery_fee_minor),
        total_minor: Number(row.total_minor),
      })),
      count: result.rows.length,
    });
  } catch (err) {
    logCommerceEvent('error', 'Failed to list customer orders', {
      error: err instanceof Error ? err.message : String(err),
    });
    res.status(500).json({ error: 'Failed to load orders.' });
  }
}
