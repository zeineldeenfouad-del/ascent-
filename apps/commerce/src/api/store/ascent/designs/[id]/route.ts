import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import {
  canAccessOwnedRecord,
  extractStoreActor,
  isValidUuid,
} from '../../../../../lib/auth-context.ts';
import { findCanonicalVariant } from '../../../../../lib/catalog-definition.ts';
import {
  cleanSafeText,
  sanitizeAssetKey,
  validateDesignLayers,
} from '../../../../../lib/commerce-domain.ts';
import { getPgPool } from '../../../../../lib/db.ts';
import { logCommerceEvent } from '../../../../../lib/logger.ts';

interface DesignProjectRow {
  id: string;
  customer_id: string | null;
  guest_token: string | null;
  title: string;
  status: string;
  medusa_product_id: string;
  medusa_variant_id: string;
  garment_template_id: string;
  template_version: number;
  layers: unknown;
  preview_image_key: string | null;
  created_at: string;
  updated_at: string;
}

/**
 * GET /store/ascent/designs/:id
 * Fetches a single design project with ownership verification.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const actor = extractStoreActor(req);
  const id = req.params.id;
  if (!isValidUuid(id)) {
    res.status(400).json({ error: 'Invalid design project id.' });
    return;
  }

  try {
    const db = getPgPool();
    const result = await db.query<DesignProjectRow>(
      `SELECT id, customer_id, guest_token, title, status, medusa_product_id, medusa_variant_id,
              garment_template_id, template_version, layers, preview_image_key, created_at, updated_at
       FROM ascent_design_projects
       WHERE id = $1`,
      [id],
    );
    const project = result.rows[0];
    if (!project || !canAccessOwnedRecord(actor, project)) {
      res.status(404).json({ error: 'Design project not found.' });
      return;
    }

    res.json({
      project: {
        id: project.id,
        title: project.title,
        status: project.status,
        medusa_product_id: project.medusa_product_id,
        medusa_variant_id: project.medusa_variant_id,
        garment_template_id: project.garment_template_id,
        template_version: project.template_version,
        layers: project.layers,
        preview_image_key: project.preview_image_key,
        created_at: project.created_at,
        updated_at: project.updated_at,
      },
    });
  } catch (err) {
    logCommerceEvent('error', 'Failed to fetch design project', {
      error: err instanceof Error ? err.message : String(err),
    });
    res.status(500).json({ error: 'Failed to load design project.' });
  }
}

/**
 * PATCH /store/ascent/designs/:id
 * Updates mutable draft/saved design projects only. Never mutates past ascent_order_design_snapshots (P3-12 & P3-13).
 */
export async function PATCH(req: MedusaRequest, res: MedusaResponse) {
  const actor = extractStoreActor(req);
  const id = req.params.id;
  if (!isValidUuid(id)) {
    res.status(400).json({ error: 'Invalid design project id.' });
    return;
  }

  const body = (req.body ?? {}) as {
    title?: string;
    layers?: unknown;
    color?: string;
    size?: string;
    sku?: string;
    variantId?: string;
    previewImageKey?: string | null;
  };

  try {
    const db = getPgPool();
    const existingRes = await db.query<DesignProjectRow>(
      `SELECT id, customer_id, guest_token, title, status, medusa_product_id, medusa_variant_id,
              garment_template_id, template_version, layers, preview_image_key, created_at, updated_at
       FROM ascent_design_projects
       WHERE id = $1`,
      [id],
    );
    const existing = existingRes.rows[0];
    if (!existing || !canAccessOwnedRecord(actor, existing)) {
      res.status(404).json({ error: 'Design project not found.' });
      return;
    }

    const currentVariant = findCanonicalVariant({ variantId: existing.medusa_variant_id });
    if (!currentVariant) {
      res.status(400).json({ error: 'Design project references an unknown garment variant.' });
      return;
    }

    let nextProductId = existing.medusa_product_id;
    let nextVariantId = existing.medusa_variant_id;
    let nextGarmentType = currentVariant.product.garmentType;

    if (body.color || body.size || body.sku || body.variantId) {
      const resolvedNext = findCanonicalVariant({
        garmentType: currentVariant.product.garmentType,
        color: body.color ?? currentVariant.variant.color,
        size: body.size ?? currentVariant.variant.size,
        sku: body.sku,
        variantId: body.variantId,
      });
      if (!resolvedNext) {
        res.status(400).json({ error: 'Requested garment variant is invalid.' });
        return;
      }
      nextProductId = resolvedNext.product.productId;
      nextVariantId = resolvedNext.variant.variantId;
      nextGarmentType = resolvedNext.product.garmentType;
    }

    let nextLayers = existing.layers;
    if (body.layers !== undefined) {
      const layerCheck = validateDesignLayers(nextGarmentType, body.layers);
      if (!layerCheck.ok) {
        res.status(400).json({ error: layerCheck.error });
        return;
      }
      nextLayers = layerCheck.layers;
    }

    const nextTitle =
      body.title !== undefined ? cleanSafeText(body.title, 80) || existing.title : existing.title;

    let nextPreview = existing.preview_image_key;
    if (body.previewImageKey !== undefined) {
      if (body.previewImageKey === null || body.previewImageKey === '') {
        nextPreview = null;
      } else {
        const cleaned = sanitizeAssetKey(body.previewImageKey);
        if (!cleaned) {
          res.status(400).json({ error: 'Invalid previewImageKey format.' });
          return;
        }
        nextPreview = cleaned;
      }
    }

    const updated = await db.query(
      `UPDATE ascent_design_projects
       SET title = $2,
           medusa_product_id = $3,
           medusa_variant_id = $4,
           layers = $5::jsonb,
           preview_image_key = $6,
           updated_at = NOW()
       WHERE id = $1
       RETURNING id, title, status, medusa_product_id, medusa_variant_id,
                 garment_template_id, template_version, layers, preview_image_key,
                 created_at, updated_at`,
      [id, nextTitle, nextProductId, nextVariantId, JSON.stringify(nextLayers), nextPreview],
    );

    res.json({ ok: true, project: updated.rows[0] });
  } catch (err) {
    logCommerceEvent('error', 'Failed to update design project', {
      error: err instanceof Error ? err.message : String(err),
    });
    res.status(500).json({ error: 'Failed to update design project.' });
  }
}

/**
 * DELETE /store/ascent/designs/:id
 * Soft-archives designs referenced by past order snapshots; deletes unreferenced draft designs.
 */
export async function DELETE(req: MedusaRequest, res: MedusaResponse) {
  const actor = extractStoreActor(req);
  const id = req.params.id;
  if (!isValidUuid(id)) {
    res.status(400).json({ error: 'Invalid design project id.' });
    return;
  }

  try {
    const db = getPgPool();
    const existingRes = await db.query<{ id: string; customer_id: string | null; guest_token: string | null }>(
      `SELECT id, customer_id, guest_token FROM ascent_design_projects WHERE id = $1`,
      [id],
    );
    const existing = existingRes.rows[0];
    if (!existing || !canAccessOwnedRecord(actor, existing)) {
      res.status(404).json({ error: 'Design project not found.' });
      return;
    }

    const snapRef = await db.query<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM ascent_order_design_snapshots WHERE source_design_project_id = $1`,
      [id],
    );

    if (Number(snapRef.rows[0]?.count ?? '0') > 0) {
      await db.query(
        `UPDATE ascent_design_projects SET status = 'archived', updated_at = NOW() WHERE id = $1`,
        [id],
      );
      res.json({ ok: true, id, archived: true });
      return;
    }

    await db.query(`DELETE FROM ascent_design_projects WHERE id = $1`, [id]);
    res.json({ ok: true, id, deleted: true });
  } catch (err) {
    logCommerceEvent('error', 'Failed to delete design project', {
      error: err instanceof Error ? err.message : String(err),
    });
    res.status(500).json({ error: 'Failed to delete design project.' });
  }
}
