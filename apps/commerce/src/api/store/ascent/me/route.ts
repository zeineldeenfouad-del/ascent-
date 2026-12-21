import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { Modules } from '@medusajs/framework/utils';
import { extractStoreActor } from '../../../../lib/auth-context.ts';
import { getPgPool } from '../../../../lib/db.ts';

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const actor = extractStoreActor(req);
  if (!actor.customerId) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  try {
    const customerService = req.scope.resolve(Modules.CUSTOMER);
    const customer = await customerService.retrieveCustomer(actor.customerId);
    const db = getPgPool();

    const [addressesRes, activeCartRes, designsRes] = await Promise.all([
      db.query(
        `SELECT id, label, recipient_name, phone_e164, country_code, governorate_code,
                city, district, street_address, landmark, postal_code, is_default, updated_at
         FROM ascent_customer_addresses
         WHERE customer_id = $1
         ORDER BY is_default DESC, updated_at DESC`,
        [actor.customerId],
      ),
      db.query(
        `SELECT id, region_code, currency_code, locale, updated_at
         FROM ascent_carts
         WHERE customer_id = $1 AND status = 'active'
         ORDER BY updated_at DESC
         LIMIT 1`,
        [actor.customerId],
      ),
      db.query(
        `SELECT id, title, medusa_product_id, medusa_variant_id, garment_template_id,
                status, preview_image_key, updated_at
         FROM ascent_design_projects
         WHERE customer_id = $1 AND status <> 'archived'
         ORDER BY updated_at DESC
         LIMIT 25`,
        [actor.customerId],
      ),
    ]);

    res.json({
      ok: true,
      customer: {
        id: customer.id,
        email: customer.email,
        firstName: customer.first_name ?? '',
        lastName: customer.last_name ?? '',
        phone: customer.phone ?? null,
      },
      addresses: addressesRes.rows,
      activeCart: activeCartRes.rows[0] ?? null,
      designProjects: designsRes.rows,
    });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Unable to load customer profile.',
    });
  }
}
