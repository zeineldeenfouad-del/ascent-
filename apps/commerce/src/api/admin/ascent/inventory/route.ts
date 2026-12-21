import crypto from 'node:crypto';
import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { cleanSafeText } from '../../../../lib/commerce-domain.ts';
import { getPgPool } from '../../../../lib/db.ts';
import { logCommerceEvent } from '../../../../lib/logger.ts';

const ALLOWED_ADJUSTMENT_REASONS = new Set(['restock', 'adjustment', 'return', 'release']);

/**
 * GET /admin/ascent/inventory
 * Lists inventory levels across all Ascent SKUs with available stock and low-stock indicators (P3-09).
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const lowStockOnly = req.query.lowStockOnly === 'true';

  try {
    const db = getPgPool();
    const result = await db.query(
      `SELECT sku, medusa_variant_id, medusa_product_id, garment_type, color, size,
              stocked_quantity, reserved_quantity,
              GREATEST(0, stocked_quantity - reserved_quantity) AS available_quantity,
              low_stock_threshold, allow_backorder,
              (GREATEST(0, stocked_quantity - reserved_quantity) <= low_stock_threshold) AS is_low_stock,
              updated_at
       FROM ascent_inventory_levels
       ${lowStockOnly ? 'WHERE GREATEST(0, stocked_quantity - reserved_quantity) <= low_stock_threshold' : ''}
       ORDER BY garment_type ASC, color ASC, size ASC`,
    );

    res.json({
      inventory: result.rows,
      count: result.rows.length,
    });
  } catch (err) {
    logCommerceEvent('error', 'Failed to load admin inventory levels', {
      error: err instanceof Error ? err.message : String(err),
    });
    res.status(500).json({ error: 'Failed to load inventory.' });
  }
}

/**
 * POST /admin/ascent/inventory
 * Applies a transactional stock adjustment or restock and records an immutable ledger row (P3-09).
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const authCtx = (req as MedusaRequest & { auth_context?: { actor_id?: string } }).auth_context;
  const adminId = authCtx?.actor_id ?? 'admin';

  const body = (req.body ?? {}) as {
    sku?: string;
    deltaStocked?: number;
    reason?: string;
    lowStockThreshold?: number;
    allowBackorder?: boolean;
    notes?: string;
  };

  const sku = cleanSafeText(body.sku, 64).toUpperCase();
  const deltaStocked = typeof body.deltaStocked === 'number' ? body.deltaStocked : 0;
  const reason = cleanSafeText(body.reason || 'adjustment', 32).toLowerCase();
  const notes = cleanSafeText(body.notes, 240) || null;

  if (!sku) {
    res.status(400).json({ error: 'sku is required.' });
    return;
  }
  if (!Number.isInteger(deltaStocked) || Math.abs(deltaStocked) > 100000) {
    res.status(400).json({ error: 'deltaStocked must be a reasonable integer.' });
    return;
  }
  if (!ALLOWED_ADJUSTMENT_REASONS.has(reason)) {
    res.status(400).json({ error: 'reason must be restock, adjustment, return, or release.' });
    return;
  }

  const client = await getPgPool().connect();
  try {
    await client.query('BEGIN');

    const currentRes = await client.query<{
      sku: string;
      stocked_quantity: number;
      reserved_quantity: number;
      low_stock_threshold: number;
      allow_backorder: boolean;
    }>(
      `SELECT sku, stocked_quantity, reserved_quantity, low_stock_threshold, allow_backorder
       FROM ascent_inventory_levels
       WHERE sku = $1
       FOR UPDATE`,
      [sku],
    );
    const current = currentRes.rows[0];
    if (!current) {
      await client.query('ROLLBACK');
      res.status(404).json({ error: `Inventory SKU "${sku}" not found.` });
      return;
    }

    const nextStocked = current.stocked_quantity + deltaStocked;
    if (nextStocked < 0) {
      await client.query('ROLLBACK');
      res.status(400).json({ error: 'Stocked quantity cannot become negative.' });
      return;
    }
    const nextAllowBackorder =
      typeof body.allowBackorder === 'boolean' ? body.allowBackorder : current.allow_backorder;
    if (!nextAllowBackorder && nextStocked < current.reserved_quantity) {
      await client.query('ROLLBACK');
      res.status(409).json({
        error: `Stocked quantity (${nextStocked}) cannot drop below reserved quantity (${current.reserved_quantity}).`,
      });
      return;
    }

    const nextThreshold =
      typeof body.lowStockThreshold === 'number' &&
      Number.isInteger(body.lowStockThreshold) &&
      body.lowStockThreshold >= 0
        ? body.lowStockThreshold
        : current.low_stock_threshold;

    const updated = await client.query(
      `UPDATE ascent_inventory_levels
       SET stocked_quantity = $2,
           low_stock_threshold = $3,
           allow_backorder = $4,
           updated_at = NOW()
       WHERE sku = $1
       RETURNING sku, stocked_quantity, reserved_quantity,
                 GREATEST(0, stocked_quantity - reserved_quantity) AS available_quantity,
                 low_stock_threshold, allow_backorder, updated_at`,
      [sku, nextStocked, nextThreshold, nextAllowBackorder],
    );

    await client.query(
      `INSERT INTO ascent_inventory_movements (
         id, sku, delta_stocked, delta_reserved, reason, reference_id, actor_id, notes
       )
       VALUES ($1, $2, $3, 0, $4, NULL, $5, $6)`,
      [crypto.randomUUID(), sku, deltaStocked, reason, adminId, notes],
    );

    await client.query('COMMIT');
    res.json({ level: updated.rows[0] });
  } catch (err) {
    await client.query('ROLLBACK');
    logCommerceEvent('error', 'Failed to adjust admin inventory', {
      error: err instanceof Error ? err.message : String(err),
    });
    res.status(500).json({ error: 'Failed to update inventory level.' });
  } finally {
    client.release();
  }
}
