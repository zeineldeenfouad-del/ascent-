import crypto from 'node:crypto';
import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import {
  canAccessOwnedRecord,
  extractStoreActor,
  isValidUuid,
} from '../../../../../../lib/auth-context.ts';
import { findCanonicalVariant } from '../../../../../../lib/catalog-definition.ts';
import {
  evaluateInventoryAvailability,
  type InventoryLevelSnapshot,
} from '../../../../../../lib/commerce-domain.ts';
import { getPgPool } from '../../../../../../lib/db.ts';
import { logCommerceEvent } from '../../../../../../lib/logger.ts';

/**
 * POST /store/ascent/carts/:id/items
 * Adds a garment variant (optionally linked to a saved design project) into the persistent cart after checking stock (P3-07 & P3-09).
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const actor = extractStoreActor(req);
  const cartId = req.params.id;
  if (!isValidUuid(cartId)) {
    res.status(400).json({ error: 'Invalid cart id.' });
    return;
  }

  const body = (req.body ?? {}) as {
    garmentType?: string;
    color?: string;
    size?: string;
    sku?: string;
    variantId?: string;
    quantity?: number;
    designProjectId?: string | null;
  };

  const quantity = typeof body.quantity === 'number' ? body.quantity : 1;
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 500) {
    res.status(400).json({ error: 'quantity must be an integer between 1 and 500.' });
    return;
  }

  const resolved = findCanonicalVariant({
    garmentType: body.garmentType,
    color: body.color,
    size: body.size,
    sku: body.sku,
    variantId: body.variantId,
  });
  if (!resolved) {
    res.status(400).json({ error: 'Select a valid product variant.' });
    return;
  }

  if (body.designProjectId && !isValidUuid(body.designProjectId)) {
    res.status(400).json({ error: 'Invalid designProjectId.' });
    return;
  }

  const client = await getPgPool().connect();
  try {
    await client.query('BEGIN');

    const cartRes = await client.query<{
      id: string;
      customer_id: string | null;
      guest_token: string | null;
      status: string;
    }>(
      `SELECT id, customer_id, guest_token, status FROM ascent_carts WHERE id = $1 FOR UPDATE`,
      [cartId],
    );
    const cart = cartRes.rows[0];
    if (!cart || !canAccessOwnedRecord(actor, cart)) {
      await client.query('ROLLBACK');
      res.status(404).json({ error: 'Cart not found.' });
      return;
    }
    if (cart.status !== 'active') {
      await client.query('ROLLBACK');
      res.status(409).json({ error: 'Cannot add items to a non-active cart.' });
      return;
    }

    const invRes = await client.query<InventoryLevelSnapshot>(
      `SELECT sku, stocked_quantity, reserved_quantity, low_stock_threshold, allow_backorder
       FROM ascent_inventory_levels
       WHERE sku = $1`,
      [resolved.variant.sku],
    );
    const inv = invRes.rows[0];
    if (inv) {
      const existingQtyRes = await client.query<{ total: string }>(
        `SELECT COALESCE(SUM(quantity), 0)::text AS total
         FROM ascent_cart_items
         WHERE cart_id = $1 AND sku = $2`,
        [cartId, resolved.variant.sku],
      );
      const requestedTotal = Number(existingQtyRes.rows[0]?.total ?? '0') + quantity;
      const availability = evaluateInventoryAvailability(inv, requestedTotal);
      if (!availability.ok) {
        await client.query('ROLLBACK');
        res.status(409).json({ error: availability.error, available: availability.available });
        return;
      }
    }

    let verifiedDesignId: string | null = null;
    if (body.designProjectId) {
      const designRes = await client.query<{
        id: string;
        customer_id: string | null;
        guest_token: string | null;
        medusa_product_id: string;
        status: string;
      }>(
        `SELECT id, customer_id, guest_token, medusa_product_id, status
         FROM ascent_design_projects
         WHERE id = $1`,
        [body.designProjectId],
      );
      const design = designRes.rows[0];
      if (!design || !canAccessOwnedRecord(actor, design) || design.status === 'archived') {
        await client.query('ROLLBACK');
        res.status(404).json({ error: 'Design project not found.' });
        return;
      }
      if (design.medusa_product_id !== resolved.product.productId) {
        await client.query('ROLLBACK');
        res.status(400).json({ error: 'Design project does not match the selected garment type.' });
        return;
      }
      verifiedDesignId = design.id;

      if (design.status === 'draft') {
        await client.query(
          `UPDATE ascent_design_projects SET status = 'in_cart', updated_at = NOW() WHERE id = $1`,
          [design.id],
        );
      }
    }

    const itemId = crypto.randomUUID();
    const inserted = await client.query(
      `INSERT INTO ascent_cart_items (
         id, cart_id, medusa_product_id, medusa_variant_id, sku,
         garment_type, color, size, quantity, design_project_id
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING id, cart_id, medusa_product_id, medusa_variant_id, sku,
                 garment_type, color, size, quantity, design_project_id, created_at, updated_at`,
      [
        itemId,
        cartId,
        resolved.product.productId,
        resolved.variant.variantId,
        resolved.variant.sku,
        resolved.product.garmentType,
        resolved.variant.color,
        resolved.variant.size,
        quantity,
        verifiedDesignId,
      ],
    );

    await client.query(`UPDATE ascent_carts SET updated_at = NOW() WHERE id = $1`, [cartId]);
    await client.query('COMMIT');
    res.status(201).json({ item: inserted.rows[0] });
  } catch (err) {
    await client.query('ROLLBACK');
    logCommerceEvent('error', 'Failed to add item to cart', {
      error: err instanceof Error ? err.message : String(err),
    });
    res.status(500).json({ error: 'Failed to add item to cart.' });
  } finally {
    client.release();
  }
}
