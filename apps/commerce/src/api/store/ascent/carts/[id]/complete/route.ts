import crypto from 'node:crypto';
import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import {
  calculateCustomizedOrderMinor,
  convertUsdCentsToCurrencyMinor,
  type CurrencyCode,
} from '@ascent/pricing';
import {
  canAccessOwnedRecord,
  extractStoreActor,
  isValidUuid,
} from '../../../../../../lib/auth-context.ts';
import { findCanonicalVariant } from '../../../../../../lib/catalog-definition.ts';
import {
  buildImmutableOrderDesignSnapshot,
  cleanSafeText,
  evaluateInventoryAvailability,
  generateOrderNumber,
  isValidEmail,
  toPricedLayers,
  type DesignLayerRecord,
  type InventoryLevelSnapshot,
} from '../../../../../../lib/commerce-domain.ts';
import { getActiveExchangeRate, getPgPool } from '../../../../../../lib/db.ts';
import {
  findIraqGovernorate,
  validateCustomerAddress,
  type CustomerAddressInput,
  type ValidatedCustomerAddress,
} from '../../../../../../lib/iraq-address.ts';
import { logCommerceEvent } from '../../../../../../lib/logger.ts';

type PaymentMethod = 'cod' | 'psp_card' | 'psp_wallet';
const ALLOWED_PAYMENT_METHODS = new Set<PaymentMethod>(['cod', 'psp_card', 'psp_wallet']);

interface CartForCheckoutRow {
  id: string;
  customer_id: string | null;
  guest_token: string | null;
  region_code: 'IQ' | 'INTL';
  currency_code: CurrencyCode;
  locale: 'en' | 'ar' | 'ckb';
  shipping_address_id: string | null;
  status: string;
}

interface CartItemForCheckoutRow {
  id: string;
  medusa_product_id: string;
  medusa_variant_id: string;
  sku: string;
  garment_type: string;
  color: string;
  size: string;
  quantity: number;
  design_project_id: string | null;
  garment_template_id: string | null;
  template_version: number | null;
  design_layers: DesignLayerRecord[] | null;
  design_preview_image_key: string | null;
}

/**
 * POST /store/ascent/carts/:id/complete
 * Atomic checkout endpoint (P3-08, P3-09, P3-13):
 *  - Idempotent via idempotencyKey
 *  - Server-authoritative pricing via @ascent/pricing + active USD/IQD exchange rate
 *  - Row-locked inventory reservation/deduction + movement ledger
 *  - Creates immutable ascent_orders, ascent_order_items, and ascent_order_design_snapshots
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const actor = extractStoreActor(req);
  const cartId = req.params.id;
  if (!isValidUuid(cartId)) {
    res.status(400).json({ error: 'Invalid cart id.' });
    return;
  }

  const body = (req.body ?? {}) as {
    idempotencyKey?: string;
    customerEmail?: string;
    paymentMethod?: PaymentMethod;
    shippingAddressId?: string;
    shippingAddress?: CustomerAddressInput;
  };

  const idempotencyKey = body.idempotencyKey
    ? cleanSafeText(body.idempotencyKey, 128)
    : null;
  if (body.idempotencyKey && (!idempotencyKey || idempotencyKey.length < 8)) {
    res.status(400).json({ error: 'idempotencyKey must be 8-128 characters.' });
    return;
  }

  const paymentMethod = (body.paymentMethod ?? 'cod') as PaymentMethod;
  if (!ALLOWED_PAYMENT_METHODS.has(paymentMethod)) {
    res.status(400).json({ error: 'paymentMethod must be cod, psp_card, or psp_wallet.' });
    return;
  }

  if (!isValidEmail(body.customerEmail)) {
    res.status(400).json({ error: 'A valid customerEmail is required for order confirmation.' });
    return;
  }
  const customerEmail = body.customerEmail.trim().toLowerCase();

  const client = await getPgPool().connect();
  try {
    await client.query('BEGIN');

    if (idempotencyKey) {
      const existingOrderRes = await client.query<{
        id: string;
        order_number: string;
        customer_id: string | null;
        guest_token: string | null;
        currency_code: string;
        total_minor: string;
        payment_status: string;
        fulfillment_status: string;
        created_at: string;
      }>(
        `SELECT id, order_number, customer_id, guest_token, currency_code,
                total_minor, payment_status, fulfillment_status, created_at
         FROM ascent_orders
         WHERE idempotency_key = $1`,
        [idempotencyKey],
      );
      const existingOrder = existingOrderRes.rows[0];
      if (existingOrder) {
        if (!canAccessOwnedRecord(actor, existingOrder)) {
          await client.query('ROLLBACK');
          res.status(409).json({ error: 'Idempotency key already used.' });
          return;
        }
        await client.query('COMMIT');
        res.json({
          order: {
            id: existingOrder.id,
            order_number: existingOrder.order_number,
            currency_code: existingOrder.currency_code,
            total_minor: Number(existingOrder.total_minor),
            payment_status: existingOrder.payment_status,
            fulfillment_status: existingOrder.fulfillment_status,
            created_at: existingOrder.created_at,
          },
          idempotentReplay: true,
        });
        return;
      }
    }

    const cartRes = await client.query<CartForCheckoutRow>(
      `SELECT id, customer_id, guest_token, region_code, currency_code, locale, shipping_address_id, status
       FROM ascent_carts
       WHERE id = $1
       FOR UPDATE`,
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
      res.status(409).json({ error: 'Cart has already been completed or abandoned.' });
      return;
    }

    if (paymentMethod === 'cod' && cart.region_code !== 'IQ') {
      await client.query('ROLLBACK');
      res.status(400).json({ error: 'Cash on Delivery is only available for Iraq (IQ) deliveries.' });
      return;
    }

    // Resolve and validate shipping address
    let validatedAddress: ValidatedCustomerAddress;
    const savedAddressId = body.shippingAddressId ?? cart.shipping_address_id;

    if (body.shippingAddress) {
      const check = validateCustomerAddress(body.shippingAddress);
      if (!check.ok) {
        await client.query('ROLLBACK');
        res.status(400).json({ error: check.error });
        return;
      }
      validatedAddress = check.address;
    } else if (savedAddressId && actor.customerId && isValidUuid(savedAddressId)) {
      const addrRes = await client.query<{
        label: string;
        recipient_name: string;
        phone_e164: string;
        country_code: string;
        governorate_code: string;
        city: string;
        district: string | null;
        street_address: string;
        landmark: string | null;
        postal_code: string | null;
        is_default: boolean;
      }>(
        `SELECT label, recipient_name, phone_e164, country_code, governorate_code,
                city, district, street_address, landmark, postal_code, is_default
         FROM ascent_customer_addresses
         WHERE id = $1 AND customer_id = $2`,
        [savedAddressId, actor.customerId],
      );
      const saved = addrRes.rows[0];
      if (!saved) {
        await client.query('ROLLBACK');
        res.status(404).json({ error: 'Saved shipping address not found.' });
        return;
      }
      const matchedGov = saved.country_code === 'IQ' ? findIraqGovernorate(saved.governorate_code) : null;
      validatedAddress = {
        label: saved.label,
        recipientName: saved.recipient_name,
        phoneE164: saved.phone_e164,
        countryCode: saved.country_code,
        governorateCode: saved.governorate_code,
        governorateNameEn: matchedGov?.en ?? saved.governorate_code,
        city: saved.city,
        district: saved.district,
        streetAddress: saved.street_address,
        landmark: saved.landmark,
        postalCode: saved.postal_code,
        isDefault: saved.is_default,
        deliveryUsdCents: matchedGov?.deliveryUsdCents ?? 1500,
      };
    } else {
      await client.query('ROLLBACK');
      res.status(400).json({ error: 'Provide a valid shippingAddress or saved shippingAddressId.' });
      return;
    }

    const itemsRes = await client.query<CartItemForCheckoutRow>(
      `SELECT ci.id, ci.medusa_product_id, ci.medusa_variant_id, ci.sku,
              ci.garment_type, ci.color, ci.size, ci.quantity, ci.design_project_id,
              dp.garment_template_id, dp.template_version,
              dp.layers AS design_layers, dp.preview_image_key AS design_preview_image_key
       FROM ascent_cart_items ci
       LEFT JOIN ascent_design_projects dp ON dp.id = ci.design_project_id
       WHERE ci.cart_id = $1
       ORDER BY ci.created_at ASC`,
      [cartId],
    );

    if (itemsRes.rows.length === 0) {
      await client.query('ROLLBACK');
      res.status(400).json({ error: 'Cannot complete checkout for an empty cart.' });
      return;
    }

    // Aggregate SKU quantities and lock inventory rows in deterministic order to prevent deadlocks
    const qtyBySku = new Map<string, number>();
    for (const item of itemsRes.rows) {
      qtyBySku.set(item.sku, (qtyBySku.get(item.sku) ?? 0) + item.quantity);
    }
    const sortedSkus = [...qtyBySku.keys()].sort();
    const invRes = await client.query<InventoryLevelSnapshot>(
      `SELECT sku, stocked_quantity, reserved_quantity, low_stock_threshold, allow_backorder
       FROM ascent_inventory_levels
       WHERE sku = ANY($1::text[])
       ORDER BY sku ASC
       FOR UPDATE`,
      [sortedSkus],
    );
    const invBySku = new Map(invRes.rows.map((row) => [row.sku, row]));

    for (const sku of sortedSkus) {
      const requested = qtyBySku.get(sku) ?? 0;
      const level = invBySku.get(sku);
      if (level) {
        const check = evaluateInventoryAvailability(level, requested);
        if (!check.ok) {
          await client.query('ROLLBACK');
          res.status(409).json({ error: check.error, sku, available: check.available });
          return;
        }
      }
    }

    // Recompute authoritative order totals server-side
    const activeRate = await getActiveExchangeRate();
    const exchangeRate = {
      iqdPerUsd: activeRate.iqd_per_usd,
      iqdRoundingStep: activeRate.iqd_rounding_step,
    };

    const resolvedItems = itemsRes.rows.map((item) => {
      const canonical = findCanonicalVariant({
        variantId: item.medusa_variant_id,
        sku: item.sku,
      });
      if (!canonical) {
        throw new Error(`Unknown catalog variant ${item.sku}.`);
      }
      const layers = Array.isArray(item.design_layers) ? item.design_layers : [];
      return { item, canonical, layers };
    });

    const deliveryFeeMinor = convertUsdCentsToCurrencyMinor(
      validatedAddress.deliveryUsdCents,
      cart.currency_code,
      exchangeRate,
    );

    const pricing = calculateCustomizedOrderMinor({
      currency: cart.currency_code,
      exchangeRate,
      deliveryFeeMinor,
      lines: resolvedItems.map(({ item, canonical, layers }) => ({
        lineId: item.id,
        productId: canonical.product.productId,
        variantId: canonical.variant.variantId,
        basePriceUsdCents: canonical.variant.basePriceUsdCents,
        quantity: item.quantity,
        layers: toPricedLayers(layers),
      })),
    });
    const pricedByLine = new Map(pricing.items.map((p) => [p.lineId, p]));

    const orderId = crypto.randomUUID();
    const orderNumber = generateOrderNumber();
    const medusaOrderId = `ord_ascent_${orderId.replace(/-/g, '').slice(0, 16)}`;
    const paymentStatus = paymentMethod === 'cod' ? 'cod_pending_collection' : 'pending';

    // Deduct stock and record inventory movements
    for (const sku of sortedSkus) {
      const qty = qtyBySku.get(sku) ?? 0;
      const level = invBySku.get(sku);
      if (level) {
        await client.query(
          `UPDATE ascent_inventory_levels
           SET stocked_quantity = GREATEST(0, stocked_quantity - $2), updated_at = NOW()
           WHERE sku = $1`,
          [sku, qty],
        );
        await client.query(
          `INSERT INTO ascent_inventory_movements (
             id, sku, delta_stocked, delta_reserved, reason, reference_id, actor_id, notes
           )
           VALUES ($1, $2, $3, 0, 'fulfill', $4, $5, $6)`,
          [
            crypto.randomUUID(),
            sku,
            -qty,
            orderNumber,
            actor.customerId ?? `guest:${cart.guest_token?.slice(0, 12) ?? 'anon'}`,
            `Order ${orderNumber} checkout deduction`,
          ],
        );
      }
    }

    // Create immutable order header
    await client.query(
      `INSERT INTO ascent_orders (
         id, order_number, idempotency_key, medusa_order_id, source_cart_id,
         customer_id, guest_token, customer_name, customer_email, customer_phone_e164,
         shipping_address_snapshot, region_code, currency_code,
         exchange_rate_id, exchange_rate_iqd_per_usd,
         base_total_minor, customization_total_minor, delivery_fee_minor, total_minor,
         payment_method, payment_status, fulfillment_status, locale
       )
       VALUES (
         $1, $2, $3, $4, $5,
         $6, $7, $8, $9, $10,
         $11::jsonb, $12, $13,
         $14, $15,
         $16, $17, $18, $19,
         $20, $21, 'pending', $22
       )`,
      [
        orderId,
        orderNumber,
        idempotencyKey,
        medusaOrderId,
        cart.id,
        cart.customer_id,
        cart.guest_token,
        validatedAddress.recipientName,
        customerEmail,
        validatedAddress.phoneE164,
        JSON.stringify(validatedAddress),
        cart.region_code,
        cart.currency_code,
        activeRate.id > 0 ? activeRate.id : null,
        activeRate.iqd_per_usd,
        pricing.baseTotalMinor,
        pricing.customizationTotalMinor,
        pricing.deliveryFeeMinor,
        pricing.totalMinor,
        paymentMethod,
        paymentStatus,
        cart.locale,
      ],
    );

    const createdSnapshots: Array<{ id: string; sku: string; lineItemId: string }> = [];

    for (const { item, canonical, layers } of resolvedItems) {
      const pricedLine = pricedByLine.get(item.id);
      if (!pricedLine) {
        throw new Error(`Missing priced line for item ${item.id}.`);
      }
      const orderItemId = crypto.randomUUID();
      const medusaLineItemId = `li_${orderItemId.replace(/-/g, '').slice(0, 16)}`;
      const snapshotId = crypto.randomUUID();

      const snapshotPayload = buildImmutableOrderDesignSnapshot({
        garmentTemplateId: item.garment_template_id ?? canonical.product.templateId,
        templateVersion: item.template_version ?? 1,
        productId: canonical.product.productId,
        variantId: canonical.variant.variantId,
        sku: canonical.variant.sku,
        garmentType: canonical.product.garmentType,
        color: canonical.variant.color,
        size: canonical.variant.size,
        layers,
        pricedLine,
        exchangeRateId: activeRate.id,
        exchangeRateIqdPerUsd: activeRate.iqd_per_usd,
        previewImageKey: item.design_preview_image_key,
      });

      await client.query(
        `INSERT INTO ascent_order_design_snapshots (
           id, medusa_order_id, medusa_line_item_id, source_design_project_id,
           garment_template_id, template_version,
           variant_snapshot, layers_snapshot, pricing_snapshot,
           currency_code, exchange_rate_id, exchange_rate_iqd_per_usd,
           preview_image_key, production_status
         )
         VALUES (
           $1, $2, $3, $4,
           $5, $6,
           $7::jsonb, $8::jsonb, $9::jsonb,
           $10, $11, $12,
           $13, 'pending_render'
         )`,
        [
          snapshotId,
          medusaOrderId,
          medusaLineItemId,
          item.design_project_id,
          snapshotPayload.garmentTemplateId,
          snapshotPayload.templateVersion,
          JSON.stringify(snapshotPayload.variantSnapshot),
          JSON.stringify(snapshotPayload.layersSnapshot),
          JSON.stringify(snapshotPayload.pricingSnapshot),
          snapshotPayload.currencyCode,
          snapshotPayload.exchangeRateId,
          snapshotPayload.exchangeRateIqdPerUsd,
          snapshotPayload.previewImageKey,
        ],
      );

      await client.query(
        `INSERT INTO ascent_order_items (
           id, order_id, medusa_line_item_id, medusa_product_id, medusa_variant_id,
           sku, garment_type, color, size, quantity,
           base_unit_usd_cents, customization_unit_usd_cents,
           unit_minor, line_subtotal_minor, order_design_snapshot_id
         )
         VALUES (
           $1, $2, $3, $4, $5,
           $6, $7, $8, $9, $10,
           $11, $12,
           $13, $14, $15
         )`,
        [
          orderItemId,
          orderId,
          medusaLineItemId,
          canonical.product.productId,
          canonical.variant.variantId,
          canonical.variant.sku,
          canonical.product.garmentType,
          canonical.variant.color,
          canonical.variant.size,
          item.quantity,
          pricedLine.baseUnitUsdCents,
          pricedLine.customizationUnitUsdCents,
          pricedLine.unitMinor,
          pricedLine.lineSubtotalMinor,
          snapshotId,
        ],
      );

      if (item.design_project_id) {
        await client.query(
          `UPDATE ascent_design_projects SET status = 'ordered', updated_at = NOW() WHERE id = $1`,
          [item.design_project_id],
        );
      }

      createdSnapshots.push({
        id: snapshotId,
        sku: canonical.variant.sku,
        lineItemId: medusaLineItemId,
      });
    }

    await client.query(
      `UPDATE ascent_carts
       SET status = 'completed',
           shipping_address_snapshot = $2::jsonb,
           updated_at = NOW()
       WHERE id = $1`,
      [cart.id, JSON.stringify(validatedAddress)],
    );

    await client.query('COMMIT');

    logCommerceEvent('info', 'Completed Ascent checkout order', {
      orderNumber,
      region: cart.region_code,
      currency: cart.currency_code,
      itemsCount: pricing.itemsCount,
      totalMinor: pricing.totalMinor,
    });

    res.status(201).json({
      order: {
        id: orderId,
        order_number: orderNumber,
        medusa_order_id: medusaOrderId,
        region_code: cart.region_code,
        currency_code: cart.currency_code,
        payment_method: paymentMethod,
        payment_status: paymentStatus,
        fulfillment_status: 'pending',
        shipping_address: validatedAddress,
        pricing,
        snapshots: createdSnapshots,
      },
    });
  } catch (err) {
    await client.query('ROLLBACK');
    logCommerceEvent('error', 'Checkout completion failed', {
      error: err instanceof Error ? err.message : String(err),
    });
    res.status(500).json({ error: 'Failed to complete checkout.' });
  } finally {
    client.release();
  }
}
