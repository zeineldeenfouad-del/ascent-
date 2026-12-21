import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { convertUsdCentsToCurrencyMinor } from '@ascent/pricing';
import { ASCENT_REGIONS } from '../../../../lib/catalog-definition.ts';
import { IRAQ_GOVERNORATES } from '../../../../lib/iraq-address.ts';
import { getActiveExchangeRate } from '../../../../lib/db.ts';

export async function GET(_req: MedusaRequest, res: MedusaResponse) {
  try {
    const rateRow = await getActiveExchangeRate();
    const exchangeRate = {
      id: rateRow.id,
      iqdPerUsd: rateRow.iqd_per_usd,
      iqdRoundingStep: rateRow.iqd_rounding_step,
    };

    const regions = ASCENT_REGIONS.map((region) => ({
      ...region,
      defaultDeliveryFeeMinor: convertUsdCentsToCurrencyMinor(
        region.defaultDeliveryUsdCents,
        region.currencyCode,
        exchangeRate,
      ),
    }));

    const iraqDeliveryZones = IRAQ_GOVERNORATES.map((gov) => ({
      ...gov,
      deliveryFeeUsdCents: gov.deliveryUsdCents,
      deliveryFeeIqd: convertUsdCentsToCurrencyMinor(gov.deliveryUsdCents, 'IQD', exchangeRate),
    }));

    res.json({
      ok: true,
      exchangeRate,
      regions,
      iraqDeliveryZones,
    });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Unable to load regions.',
    });
  }
}
