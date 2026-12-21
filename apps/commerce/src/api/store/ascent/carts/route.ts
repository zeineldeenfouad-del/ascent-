import crypto from 'node:crypto';
import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { extractStoreActor } from '../../../../lib/auth-context.ts';
import { getPgPool } from '../../../../lib/db.ts';
import { logCommerceEvent } from '../../../../lib/logger.ts';

const ALLOWED_REGIONS = new Set(['IQ', 'INTL']);
const ALLOWED_CURRENCIES = new Set(['USD', 'IQD']);
const ALLOWED_LOCALES = new Set(['en', 'ar', 'ckb']);

/**
 * POST /store/ascent/carts
 * Gets or creates the single active persistent cart for the authenticated customer or guest token (P3-07).
 * Preserves items across browser sessions and en/ar/ckb language switches.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const actor = extractStoreActor(req);
  const body = (req.body ?? {}) as {
    regionCode?: string;
    currencyCode?: string;
    locale?: string;
  };

  const regionCode = ALLOWED_REGIONS.has(String(body.regionCode ?? '').toUpperCase())
    ? String(body.regionCode).toUpperCase()
    : 'IQ';
  const defaultCurrency = regionCode === 'IQ' ? 'IQD' : 'USD';
  const currencyCode = ALLOWED_CURRENCIES.has(String(body.currencyCode ?? '').toUpperCase())
    ? String(body.currencyCode).toUpperCase()
    : defaultCurrency;
  const locale = ALLOWED_LOCALES.has(String(body.locale ?? '').toLowerCase())
    ? String(body.locale).toLowerCase()
    : 'en';

  const guestToken = actor.customerId
    ? null
    : actor.guestToken ?? crypto.randomBytes(24).toString('hex');

  try {
    const db = getPgPool();

    const existing = actor.customerId
      ? await db.query(
          `SELECT id, region_code, currency_code, locale, shipping_address_id, status, created_at, updated_at
           FROM ascent_carts
           WHERE customer_id = $1 AND status = 'active'
           LIMIT 1`,
          [actor.customerId],
        )
      : await db.query(
          `SELECT id, region_code, currency_code, locale, shipping_address_id, status, created_at, updated_at
           FROM ascent_carts
           WHERE guest_token = $1 AND customer_id IS NULL AND status = 'active'
           LIMIT 1`,
          [guestToken],
        );

    if (existing.rows[0]) {
      res.json({
        cart: existing.rows[0],
        ...(guestToken ? { guestToken } : {}),
        created: false,
      });
      return;
    }

    const cartId = crypto.randomUUID();
    const created = await db.query(
      `INSERT INTO ascent_carts (id, customer_id, guest_token, region_code, currency_code, locale, status)
       VALUES ($1, $2, $3, $4, $5, $6, 'active')
       RETURNING id, region_code, currency_code, locale, shipping_address_id, status, created_at, updated_at`,
      [cartId, actor.customerId, guestToken, regionCode, currencyCode, locale],
    );

    res.status(201).json({
      cart: created.rows[0],
      ...(guestToken ? { guestToken } : {}),
      created: true,
    });
  } catch (err) {
    logCommerceEvent('error', 'Failed to get or create persistent cart', {
      error: err instanceof Error ? err.message : String(err),
    });
    res.status(500).json({ error: 'Failed to initialize cart.' });
  }
}
