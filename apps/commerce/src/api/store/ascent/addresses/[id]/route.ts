import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { extractStoreActor, isValidUuid } from '../../../../../lib/auth-context.ts';
import { getPgPool } from '../../../../../lib/db.ts';
import {
  validateCustomerAddress,
  type CustomerAddressInput,
} from '../../../../../lib/iraq-address.ts';

export async function PATCH(req: MedusaRequest, res: MedusaResponse) {
  const actor = extractStoreActor(req);
  if (!actor.customerId) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const id = req.params.id;
  if (!isValidUuid(id)) {
    res.status(400).json({ error: 'Invalid address ID.' });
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

    const owned = await client.query(
      `SELECT id FROM ascent_customer_addresses WHERE id = $1 AND customer_id = $2`,
      [id, actor.customerId],
    );
    if (owned.rowCount === 0) {
      await client.query('ROLLBACK');
      res.status(404).json({ error: 'Address not found.' });
      return;
    }

    if (addr.isDefault) {
      await client.query(
        `UPDATE ascent_customer_addresses
         SET is_default = FALSE
         WHERE customer_id = $1 AND is_default = TRUE AND id <> $2`,
        [actor.customerId, id],
      );
    }

    const updated = await client.query(
      `UPDATE ascent_customer_addresses
       SET label = $3,
           recipient_name = $4,
           phone_e164 = $5,
           country_code = $6,
           governorate_code = $7,
           city = $8,
           district = $9,
           street_address = $10,
           landmark = $11,
           postal_code = $12,
           is_default = $13,
           updated_at = NOW()
       WHERE id = $1 AND customer_id = $2
       RETURNING id, label, recipient_name, phone_e164, country_code, governorate_code,
                 city, district, street_address, landmark, postal_code, is_default, updated_at`,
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
        addr.isDefault,
      ],
    );

    await client.query('COMMIT');
    res.json({ ok: true, address: updated.rows[0] });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Unable to update address.',
    });
  } finally {
    client.release();
  }
}

export async function DELETE(req: MedusaRequest, res: MedusaResponse) {
  const actor = extractStoreActor(req);
  if (!actor.customerId) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const id = req.params.id;
  if (!isValidUuid(id)) {
    res.status(400).json({ error: 'Invalid address ID.' });
    return;
  }

  try {
    const db = getPgPool();
    const deleted = await db.query(
      `DELETE FROM ascent_customer_addresses
       WHERE id = $1 AND customer_id = $2
       RETURNING id`,
      [id, actor.customerId],
    );
    if (deleted.rowCount === 0) {
      res.status(404).json({ error: 'Address not found.' });
      return;
    }
    res.json({ ok: true, deletedId: id });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Unable to delete address.',
    });
  }
}
