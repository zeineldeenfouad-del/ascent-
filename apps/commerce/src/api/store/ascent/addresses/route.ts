import crypto from 'node:crypto';
import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { extractStoreActor } from '../../../../lib/auth-context.ts';
import { getPgPool } from '../../../../lib/db.ts';
import {
  validateCustomerAddress,
  type CustomerAddressInput,
} from '../../../../lib/iraq-address.ts';

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const actor = extractStoreActor(req);
  if (!actor.customerId) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  try {
    const db = getPgPool();
    const result = await db.query(
      `SELECT id, label, recipient_name, phone_e164, country_code, governorate_code,
              city, district, street_address, landmark, postal_code, is_default, created_at, updated_at
       FROM ascent_customer_addresses
       WHERE customer_id = $1
       ORDER BY is_default DESC, updated_at DESC`,
      [actor.customerId],
    );
    res.json({ ok: true, addresses: result.rows });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Unable to list addresses.',
    });
  }
}

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const actor = extractStoreActor(req);
  if (!actor.customerId) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const checked = validateCustomerAddress((req.body ?? {}) as CustomerAddressInput);
  if (!checked.ok) {
    res.status(400).json({ error: checked.error });
    return;
  }

  const addr = checked.address;
  const db = getPgPool();
  const client = await db.connect();

  try {
    await client.query('BEGIN');

    const countRes = await client.query<{ total: string }>(
      `SELECT COUNT(*)::text AS total FROM ascent_customer_addresses WHERE customer_id = $1`,
      [actor.customerId],
    );
    const isFirstAddress = Number(countRes.rows[0]?.total ?? 0) === 0;
    const makeDefault = addr.isDefault || isFirstAddress;

    if (makeDefault) {
      await client.query(
        `UPDATE ascent_customer_addresses
         SET is_default = FALSE
         WHERE customer_id = $1 AND is_default = TRUE`,
        [actor.customerId],
      );
    }

    const id = crypto.randomUUID();
    const inserted = await client.query(
      `INSERT INTO ascent_customer_addresses (
         id, customer_id, label, recipient_name, phone_e164, country_code,
         governorate_code, city, district, street_address, landmark, postal_code, is_default
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
       RETURNING id, label, recipient_name, phone_e164, country_code, governorate_code,
                 city, district, street_address, landmark, postal_code, is_default, created_at, updated_at`,
      [
        id,
        actor.customerId,
        addr.label,
        addr.recipientName,
        addr.phoneE164,
        addr.countryCode,
        addr.governorateCode,
        addr.city,
        addr.district,
        addr.streetAddress,
        addr.landmark,
        addr.postalCode,
        makeDefault,
      ],
    );

    await client.query('COMMIT');
    res.status(201).json({ ok: true, address: inserted.rows[0] });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Unable to save address.',
    });
  } finally {
    client.release();
  }
}
