import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { extractStoreActor, isValidUuid } from '../../../../../lib/auth-context.ts';
import { getPgPool } from '../../../../../lib/db.ts';
import { logCommerceEvent } from '../../../../../lib/logger.ts';

/**
 * GET /store/ascent/orders/:id
 * Fetches a single authenticated customer order with its immutable items and frozen design snapshots (P3-08 & P3-13).
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const { customerId } = extractStoreActor(req);
  if (!customerId) {
    res.status(401).json({ error: 'Customer authentication required.' });
    return;
  }

  const orderId = req.params.id;
  if (!isValidUuid(orderId)) {
    res.status(400).json({ error: 'Invalid order id.' });
    return;
  }

  try {
    const db = getPgPool();
    const orderRes = await db.query(
      `SELECT id, order_number, medusa_order_id, customer_name, customer_email,
              customer_phone_e164, shipping_address_snapshot, region_code, currency_code,
              exchange_rate_iqd_per_usd, base_total_minor, customization_total_minor,
              delivery_fee_minor, total_minor, payment_method, payment_status,
              fulfillment_status, locale, created_at
       FROM ascent_orders
       WHERE id = $1 AND customer_id = $2`,
      [orderId, customerId],
    );
    const order = orderRes.rows[0];
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    const itemsRes = await db.query(
      `SELECT oi.id, oi.medusa_line_item_id, oi.medusa_product_id, oi.medusa_variant_id,
              oi.sku, oi.garment_type, oi.color, oi.size, oi.quantity,
              oi.base_unit_usd_cents, oi.customization_unit_usd_cents,
              oi.unit_minor, oi.line_subtotal_minor, oi.order_design_snapshot_id,
              s.garment_template_id, s.template_version, s.variant_snapshot,
              s.layers_snapshot, s.pricing_snapshot, s.preview_image_key,
              s.production_status, s.created_at AS snapshot_created_at
       FROM ascent_order_items oi
       LEFT JOIN ascent_order_design_snapshots s ON s.id = oi.order_design_snapshot_id
       WHERE oi.order_id = $1
       ORDER BY oi.created_at ASC`,
      [orderId],
    );

    res.json({
      order: {
        ...order,
        base_total_minor: Number(order.base_total_minor),
        customization_total_minor: Number(order.customization_total_minor),
        delivery_fee_minor: Number(order.delivery_fee_minor),
        total_minor: Number(order.total_minor),
        items: itemsRes.rows.map((item) => ({
          id: item.id,
          medusa_line_item_id: item.medusa_line_item_id,
          medusa_product_id: item.medusa_product_id,
          medusa_variant_id: item.medusa_variant_id,
          sku: item.sku,
          garment_type: item.garment_type,
          color: item.color,
          size: item.size,
          quantity: item.quantity,
          base_unit_usd_cents: item.base_unit_usd_cents,
          customization_unit_usd_cents: item.customization_unit_usd_cents,
          unit_minor: Number(item.unit_minor),
          line_subtotal_minor: Number(item.line_subtotal_minor),
          design_snapshot: item.order_design_snapshot_id
            ? {
                id: item.order_design_snapshot_id,
                garment_template_id: item.garment_template_id,
                template_version: item.template_version,
                variant_snapshot: item.variant_snapshot,
                layers_snapshot: item.layers_snapshot,
                pricing_snapshot: item.pricing_snapshot,
                preview_image_key: item.preview_image_key,
                production_status: item.production_status,
                created_at: item.snapshot_created_at,
              }
            : null,
        })),
      },
    });
  } catch (err) {
    logCommerceEvent('error', 'Failed to fetch customer order detail', {
      error: err instanceof Error ? err.message : String(err),
    });
    res.status(500).json({ error: 'Failed to load order details.' });
  }
}
