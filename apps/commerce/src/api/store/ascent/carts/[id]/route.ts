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
  safeTokenEquals,
} from '../../../../../lib/auth-context.ts';
import { ASCENT_REGIONS, findCanonicalVariant } from '../../../../../lib/catalog-definition.ts';
import {
  toPricedLayers,
  type DesignLayerRecord,
} from '../../../../../lib/commerce-domain.ts';
import { getActiveExchangeRate, getPgPool } from '../../../../../lib/db.ts';
import { findIraqGovernorate } from '../../../../../lib/iraq-address.ts';
import { logCommerceEvent } from '../../../../../lib/logger.ts';

interface CartRow {
  id: string;
  customer_id: string | null;
  guest_token: string | null;
  region_code: 'IQ' | 'INTL';
  currency_code: CurrencyCode;
  locale: 'en' | 'ar' | 'ckb';
  shipping_address_id: string | null;
  shipping_address_snapshot: Record<string, unknown> | null;
  status: string;
  created_at: string;
  updated_at: string;
}

interface CartItemJoinedRow {
  id: string;
  medusa_product_id: string;
  medusa_variant_id: string;
  sku: string;
  garment_type: string;
  color: string;
  size: string;
  quantity: number;
  design_project_id: string | null;
  design_title: string | null;
  design_layers: DesignLayerRecord[] | null;
  design_preview_image_key: string | null;
  created_at: string;
  updated_at: string;
}

const ALLOWED_REGIONS = new Set(['IQ', 'INTL']);
const ALLOWED_CURRENCIES = new Set(['USD', 'IQD']);
const ALLOWED_LOCALES = new Set(['en', 'ar', 'ckb']);

/**
 * GET /store/ascent/carts/:id
 * Returns the persistent cart with line items and live server-calculated USD/IQD pricing (P3-07 & P3-11).
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const actor = extractStoreActor(req);
  const cartId = req.params.id;
  if (!isValidUuid(cartId)) {
    res.status(400).json({ error: 'Invalid cart id.' });
    return;
  }

  try {
    const db = getPgPool();
    const cartRes = await db.query<CartRow>(
      `SELECT id, customer_id, guest_token, region_code, currency_code, locale,
              shipping_address_id, shipping_address_snapshot, status, created_at, updated_at
       FROM ascent_carts
       WHERE id = $1`,
      [cartId],
    );
    const cart = cartRes.rows[0];
    if (!cart || !canAccessOwnedRecord(actor, cart)) {
      res.status(404).json({ error: 'Cart not found.' });
      return;
    }

    const [itemsRes, rate] = await Promise.all([
      db.query<CartItemJoinedRow>(
        `SELECT ci.id, ci.medusa_product_id, ci.medusa_variant_id, ci.sku,
                ci.garment_type, ci.color, ci.size, ci.quantity, ci.design_project_id,
                dp.title AS design_title, dp.layers AS design_layers,
                dp.preview_image_key AS design_preview_image_key,
                ci.created_at, ci.updated_at
         FROM ascent_cart_items ci
         LEFT JOIN ascent_design_projects dp ON dp.id = ci.design_project_id
         WHERE ci.cart_id = $1
         ORDER BY ci.created_at ASC`,
        [cartId],
      ),
      getActiveExchangeRate(),
    ]);

    const exchangeRate = {
      iqdPerUsd: rate.iqd_per_usd,
      iqdRoundingStep: rate.iqd_rounding_step,
    };

    const region = ASCENT_REGIONS.find((r) => r.code === cart.region_code) ?? ASCENT_REGIONS[0]!;
    let deliveryUsdCents = region.defaultDeliveryUsdCents;
    if (cart.shipping_address_id) {
      const addrRes = await db.query<{ country_code: string; governorate_code: string }>(
        `SELECT country_code, governorate_code FROM ascent_customer_addresses WHERE id = $1`,
        [cart.shipping_address_id],
      );
      const addr = addrRes.rows[0];
      if (addr && addr.country_code === 'IQ') {
        const gov = findIraqGovernorate(addr.governorate_code);
        if (gov) deliveryUsdCents = gov.deliveryUsdCents;
      } else if (addr) {
        deliveryUsdCents = 1500;
      }
    }

    const pricedLines = itemsRes.rows.map((item) => {
      const resolved = findCanonicalVariant({
        variantId: item.medusa_variant_id,
        sku: item.sku,
      });
      const basePriceUsdCents = resolved?.variant.basePriceUsdCents ?? 0;
      const layers = Array.isArray(item.design_layers) ? item.design_layers : [];
      return {
        lineId: item.id,
        productId: item.medusa_product_id,
        variantId: item.medusa_variant_id,
        basePriceUsdCents,
        quantity: item.quantity,
        layers: toPricedLayers(layers),
      };
    });

    const deliveryFeeMinor =
      pricedLines.length > 0
        ? convertUsdCentsToCurrencyMinor(deliveryUsdCents, cart.currency_code, exchangeRate)
        : 0;

    const pricing = calculateCustomizedOrderMinor({
      currency: cart.currency_code,
      exchangeRate,
      deliveryFeeMinor,
      lines: pricedLines,
    });

    const pricingByLine = new Map(pricing.items.map((p) => [p.lineId, p]));

    res.json({
      cart: {
        id: cart.id,
        region_code: cart.region_code,
        currency_code: cart.currency_code,
        locale: cart.locale,
        shipping_address_id: cart.shipping_address_id,
        status: cart.status,
        created_at: cart.created_at,
        updated_at: cart.updated_at,
      },
      items: itemsRes.rows.map((item) => ({
        id: item.id,
        medusa_product_id: item.medusa_product_id,
        medusa_variant_id: item.medusa_variant_id,
        sku: item.sku,
        garment_type: item.garment_type,
        color: item.color,
        size: item.size,
        quantity: item.quantity,
        design_project_id: item.design_project_id,
        design_title: item.design_title,
        layers: item.design_layers ?? [],
        preview_image_key: item.design_preview_image_key,
        pricing: pricingByLine.get(item.id) ?? null,
      })),
      pricing,
    });
  } catch (err) {
    logCommerceEvent('error', 'Failed to fetch cart', {
      error: err instanceof Error ? err.message : String(err),
    });
    res.status(500).json({ error: 'Failed to load cart.' });
  }
}

/**
 * PATCH /store/ascent/carts/:id
 * Updates cart locale (en/ar/ckb), region/currency, shipping address, or claims a guest cart onto an authenticated account (P3-07).
 */
export async function PATCH(req: MedusaRequest, res: MedusaResponse) {
  const actor = extractStoreActor(req);
  const cartId = req.params.id;
  if (!isValidUuid(cartId)) {
    res.status(400).json({ error: 'Invalid cart id.' });
    return;
  }

  const body = (req.body ?? {}) as {
    locale?: string;
    regionCode?: string;
    currencyCode?: string;
    shippingAddressId?: string | null;
    claimForCustomer?: boolean;
  };

  const client = await getPgPool().connect();
  try {
    await client.query('BEGIN');

    const cartRes = await client.query<CartRow>(
      `SELECT id, customer_id, guest_token, region_code, currency_code, locale,
              shipping_address_id, shipping_address_snapshot, status, created_at, updated_at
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
      res.status(409).json({ error: 'Completed or abandoned carts cannot be modified.' });
      return;
    }

    let nextCustomerId = cart.customer_id;
    let nextGuestToken = cart.guest_token;

    if (
      body.claimForCustomer &&
      actor.customerId &&
      !cart.customer_id &&
      actor.guestToken &&
      safeTokenEquals(actor.guestToken, cart.guest_token)
    ) {
      const existingCustomerCart = await client.query<{ id: string }>(
        `SELECT id FROM ascent_carts WHERE customer_id = $1 AND status = 'active' AND id <> $2 LIMIT 1 FOR UPDATE`,
        [actor.customerId, cart.id],
      );
      if (existingCustomerCart.rows[0]) {
        const targetCartId = existingCustomerCart.rows[0].id;
        await client.query(
          `UPDATE ascent_cart_items SET cart_id = $1, updated_at = NOW() WHERE cart_id = $2`,
          [targetCartId, cart.id],
        );
        await client.query(
          `UPDATE ascent_design_projects
           SET customer_id = $1, guest_token = NULL, updated_at = NOW()
           WHERE guest_token = $2 AND customer_id IS NULL`,
          [actor.customerId, cart.guest_token],
        );
        await client.query(
          `UPDATE ascent_carts SET status = 'abandoned', updated_at = NOW() WHERE id = $1`,
          [cart.id],
        );
        const mergedCart = await client.query(
          `SELECT id, region_code, currency_code, locale, shipping_address_id, status, created_at, updated_at
           FROM ascent_carts WHERE id = $1`,
          [targetCartId],
        );
        await client.query('COMMIT');
        res.json({ cart: mergedCart.rows[0], mergedIntoCartId: targetCartId });
        return;
      }

      nextCustomerId = actor.customerId;
      nextGuestToken = null;
      await client.query(
        `UPDATE ascent_design_projects
         SET customer_id = $1, guest_token = NULL, updated_at = NOW()
         WHERE guest_token = $2 AND customer_id IS NULL`,
        [actor.customerId, cart.guest_token],
      );
    }

    const nextLocale = body.locale
      ? ALLOWED_LOCALES.has(body.locale.toLowerCase())
        ? (body.locale.toLowerCase() as 'en' | 'ar' | 'ckb')
        : null
      : cart.locale;
    if (!nextLocale) {
      await client.query('ROLLBACK');
      res.status(400).json({ error: 'locale must be one of en, ar, ckb.' });
      return;
    }

    const nextRegion = body.regionCode
      ? ALLOWED_REGIONS.has(body.regionCode.toUpperCase())
        ? (body.regionCode.toUpperCase() as 'IQ' | 'INTL')
        : null
      : cart.region_code;
    if (!nextRegion) {
      await client.query('ROLLBACK');
      res.status(400).json({ error: 'regionCode must be IQ or INTL.' });
      return;
    }

    const nextCurrency = body.currencyCode
      ? ALLOWED_CURRENCIES.has(body.currencyCode.toUpperCase())
        ? (body.currencyCode.toUpperCase() as CurrencyCode)
        : null
      : body.regionCode
        ? nextRegion === 'IQ'
          ? 'IQD'
          : 'USD'
        : cart.currency_code;
    if (!nextCurrency) {
      await client.query('ROLLBACK');
      res.status(400).json({ error: 'currencyCode must be USD or IQD.' });
      return;
    }

    let nextShippingAddressId = cart.shipping_address_id;
    if (body.shippingAddressId !== undefined) {
      if (body.shippingAddressId === null || body.shippingAddressId === '') {
        nextShippingAddressId = null;
      } else {
        if (!actor.customerId || !isValidUuid(body.shippingAddressId)) {
          await client.query('ROLLBACK');
          res.status(400).json({ error: 'Valid saved shippingAddressId belonging to the signed-in customer is required.' });
          return;
        }
        const addrRes = await client.query<{ id: string }>(
          `SELECT id FROM ascent_customer_addresses WHERE id = $1 AND customer_id = $2`,
          [body.shippingAddressId, actor.customerId],
        );
        if (!addrRes.rows[0]) {
          await client.query('ROLLBACK');
          res.status(404).json({ error: 'Shipping address not found.' });
          return;
        }
        nextShippingAddressId = addrRes.rows[0].id;
      }
    }

    const updated = await client.query(
      `UPDATE ascent_carts
       SET customer_id = $2,
           guest_token = $3,
           region_code = $4,
           currency_code = $5,
           locale = $6,
           shipping_address_id = $7,
           updated_at = NOW()
       WHERE id = $1
       RETURNING id, region_code, currency_code, locale, shipping_address_id, status, created_at, updated_at`,
      [
        cartId,
        nextCustomerId,
        nextGuestToken,
        nextRegion,
        nextCurrency,
        nextLocale,
        nextShippingAddressId,
      ],
    );

    await client.query('COMMIT');
    res.json({ cart: updated.rows[0] });
  } catch (err) {
    await client.query('ROLLBACK');
    logCommerceEvent('error', 'Failed to update cart', {
      error: err instanceof Error ? err.message : String(err),
    });
    res.status(500).json({ error: 'Failed to update cart.' });
  } finally {
    client.release();
  }
}
