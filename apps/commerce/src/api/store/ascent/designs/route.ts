import crypto from 'node:crypto';
import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { extractStoreActor } from '../../../../lib/auth-context.ts';
import { findCanonicalVariant } from '../../../../lib/catalog-definition.ts';
import {
  cleanSafeText,
  sanitizeAssetKey,
  validateDesignLayers,
} from '../../../../lib/commerce-domain.ts';
import { getPgPool } from '../../../../lib/db.ts';
import { logCommerceEvent } from '../../../../lib/logger.ts';

/**
 * GET /store/ascent/designs
 * Lists saved customization design projects for the authenticated customer or guest token (P3-12).
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const actor = extractStoreActor(req);
  if (!actor.customerId && !actor.guestToken) {
    res.status(401).json({ error: 'Customer authentication or x-ascent-guest-token header is required.' });
    return;
  }

  try {
    const db = getPgPool();
    const result = actor.customerId
      ? await db.query(
          `SELECT id, title, status, medusa_product_id, medusa_variant_id,
                  garment_template_id, template_version, layers, preview_image_key,
                  created_at, updated_at
           FROM ascent_design_projects
           WHERE customer_id = $1 AND status <> 'archived'
           ORDER BY updated_at DESC
           LIMIT 100`,
          [actor.customerId],
        )
      : await db.query(
          `SELECT id, title, status, medusa_product_id, medusa_variant_id,
                  garment_template_id, template_version, layers, preview_image_key,
                  created_at, updated_at
           FROM ascent_design_projects
           WHERE guest_token = $1 AND customer_id IS NULL AND status <> 'archived'
           ORDER BY updated_at DESC
           LIMIT 100`,
          [actor.guestToken],
        );

    res.json({ designs: result.rows, count: result.rows.length });
  } catch (err) {
    logCommerceEvent('error', 'Failed to list design projects', {
      error: err instanceof Error ? err.message : String(err),
    });
    res.status(500).json({ error: 'Failed to load design projects.' });
  }
}

/**
 * POST /store/ascent/designs
 * Persists a new customization design project linked to a canonical product variant and garment template (P3-12).
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const actor = extractStoreActor(req);
  if (!actor.customerId && !actor.guestToken) {
    res.status(401).json({ error: 'Customer authentication or x-ascent-guest-token header is required.' });
    return;
  }

  const body = (req.body ?? {}) as {
    title?: string;
    garmentType?: string;
    color?: string;
    size?: string;
    sku?: string;
    variantId?: string;
    layers?: unknown;
    previewImageKey?: string;
  };

  const resolved = findCanonicalVariant({
    garmentType: body.garmentType,
    color: body.color,
    size: body.size,
    sku: body.sku,
    variantId: body.variantId,
  });

  if (!resolved) {
    res.status(400).json({ error: 'Select a valid Ascent garment variant (garmentType, color, size or sku).' });
    return;
  }

  const layerCheck = validateDesignLayers(resolved.product.garmentType, body.layers ?? []);
  if (!layerCheck.ok) {
    res.status(400).json({ error: layerCheck.error });
    return;
  }

  const title = cleanSafeText(body.title, 80) || `${resolved.product.title.en} Custom`;
  const previewImageKey = body.previewImageKey ? sanitizeAssetKey(body.previewImageKey) : null;
  if (body.previewImageKey && !previewImageKey) {
    res.status(400).json({ error: 'Invalid previewImageKey format.' });
    return;
  }

  const id = crypto.randomUUID();
  try {
    const db = getPgPool();
    const inserted = await db.query(
      `INSERT INTO ascent_design_projects (
         id, customer_id, guest_token, title, status,
         medusa_product_id, medusa_variant_id,
         garment_template_id, template_version, layers, preview_image_key
       )
       VALUES ($1, $2, $3, $4, 'draft', $5, $6, $7, 1, $8::jsonb, $9)
       RETURNING id, title, status, medusa_product_id, medusa_variant_id,
                 garment_template_id, template_version, layers, preview_image_key,
                 created_at, updated_at`,
      [
        id,
        actor.customerId,
        actor.customerId ? null : actor.guestToken,
        title,
        resolved.product.productId,
        resolved.variant.variantId,
        resolved.product.templateId,
        JSON.stringify(layerCheck.layers),
        previewImageKey,
      ],
    );

    res.status(201).json({
      project: inserted.rows[0],
      variant: {
        sku: resolved.variant.sku,
        garmentType: resolved.product.garmentType,
        color: resolved.variant.color,
        size: resolved.variant.size,
      },
    });
  } catch (err) {
    logCommerceEvent('error', 'Failed to create design project', {
      error: err instanceof Error ? err.message : String(err),
    });
    res.status(500).json({ error: 'Failed to save design project.' });
  }
}
