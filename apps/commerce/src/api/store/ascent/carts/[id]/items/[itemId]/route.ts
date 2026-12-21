import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import {
  canAccessOwnedRecord,
  extractStoreActor,
  isValidUuid,
} from '../../../../../../../lib/auth-context.ts';
import {
  evaluateInventoryAvailability,
  type InventoryLevelSnapshot,
} from '../../../../../../../lib/commerce-domain.ts';
import { getPgPool } from '../../../../../../../lib/db.ts';
import { logCommerceEvent } from '../../../../../../../lib/logger.ts';

/**
 * PATCH /store/ascent/carts/:id/items/:itemId
 * Updates line item quantity with live inventory check (P3-07 & P3-09).
 */
export async function PATCH(req: MedusaRequest, res: MedusaResponse) {
  const actor = extractStoreActor(req);
  const cartId = req.params.id;
  const itemId = req.params.itemId;
  if (!isValidUuid(cartId) || !isValidUuid(itemId)) {
    res.status(400).json({ error: 'Invalid cart id or item id.' });
    return;
  }

  const body = (req.body ?? {}) as { quantity?: number };
  const quantity = body.quantity;
  if (typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity < 1 || quantity > 500) {
    res.status(400).json({ error: 'quantity must be an integer between 1 and 500.' });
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
    }>(`SELECT id, customer_id, guest_token, status FROM ascent_carts WHERE id = $1 FOR UPDATE`, [
      cartId,
    ]);
    const cart = cartRes.rows[0];
    if (!cart || !canAccessOwnedRecord(actor, cart)) {
      await client.query('ROLLBACK');
      res.status(404).json({ error: 'Cart not found.' });
      return;
    }
    if (cart.status !== 'active') {
      await client.query('ROLLBACK');
      res.status(409).json({ error: 'Cart is not active.' });
      return;
    }

    const itemRes = await client.query<{ id: string; sku: string }>(
      `SELECT id, sku FROM ascent_cart_items WHERE id = $1 AND cart_id = $2`,
      [itemId, cartId],
    );
    const item = itemRes.rows[0];
    if (!item) {
      await client.query('ROLLBACK');
      res.status(404).json({ error: 'Cart item not found.' });
      return;
    }

    const invRes = await client.query<InventoryLevelSnapshot>(
      `SELECT sku, stocked_quantity, reserved_quantity, low_stock_threshold, allow_backorder
       FROM ascent_inventory_levels
       WHERE sku = $1`,
      [item.sku],
    );
    const inv = invRes.rows[0];
    if (inv) {
      const otherQtyRes = await client.query<{ total: string }>(
        `SELECT COALESCE(SUM(quantity), 0)::text AS total
         FROM ascent_cart_items
         WHERE cart_id = $1 AND sku = $2 AND id <> $3`,
        [cartId, item.sku, itemId],
      );
      const requestedTotal = Number(otherQtyRes.rows[0]?.total ?? '0') + quantity;
      const availability = evaluateInventoryAvailability(inv, requestedTotal);
      if (!availability.ok) {
        await client.query('ROLLBACK');
        res.status(409).json({ error: availability.error, available: availability.available });
        return;
      }
    }

    const updated = await client.query(
      `UPDATE ascent_cart_items
       SET quantity = $3, updated_at = NOW()
       WHERE id = $1 AND cart_id = $2
       RETURNING id, cart_id, medusa_product_id, medusa_variant_id, sku,
                 garment_type, color, size, quantity, design_project_id, updated_at`,
      [itemId, cartId, quantity],
    );

    await client.query(`UPDATE ascent_carts SET updated_at = NOW() WHERE id = $1`, [cartId]);
    await client.query('COMMIT');
    res.json({ item: updated.rows[0] });
  } catch (err) {
    await client.query('ROLLBACK');
    logCommerceEvent('error', 'Failed to update cart item quantity', {
      error: err instanceof Error ? err.message : String(err),
    });
    res.status(500).json({ error: 'Failed to update cart item.' });
  } finally {
    client.release();
  }
}

/**
 * DELETE /store/ascent/carts/:id/items/:itemId
 * Removes a line item from the cart.
 */
export async function DELETE(req: MedusaRequest, res: MedusaResponse) {
  const actor = extractStoreActor(req);
  const cartId = req.params.id;
  const itemId = req.params.itemId;
  if (!isValidUuid(cartId) || !isValidUuid(itemId)) {
    res.status(400).json({ error: 'Invalid cart id or item id.' });
    return;
  }

  try {
    const db = getPgPool();
    const cartRes = await db.query<{
      id: string;
      customer_id: string | null;
      guest_token: string | null;
      status: string;
    }>(`SELECT id, customer_id, guest_token, status FROM ascent_carts WHERE id = $1`, [cartId]);
    const cart = cartRes.rows[0];
    if (!cart || !canAccessOwnedRecord(actor, cart)) {
      res.status(404).json({ error: 'Cart not found.' });
      return;
    }
    if (cart.status !== 'active') {
      res.status(409).json({ error: 'Cart is not active.' });
      return;
    }

    const deleted = await db.query(
      `DELETE FROM ascent_cart_items WHERE id = $1 AND cart_id = $2 RETURNING id`,
      [itemId, cartId],
    );
    if (deleted.rowCount === 0) {
      res.status(404).json({ error: 'Cart item not found.' });
      return;
    }
    await db.query(`UPDATE ascent_carts SET updated_at = NOW() WHERE id = $1`, [cartId]);
    res.json({ ok: true, id: itemId });
  } catch (err) {
    logCommerceEvent('error', 'Failed to delete cart item', {
      error: err instanceof Error ? err.message : String(err),
    });
    res.status(500).json({ error: 'Failed to remove cart item.' });
  }
}
