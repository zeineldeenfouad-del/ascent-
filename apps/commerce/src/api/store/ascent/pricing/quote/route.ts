import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import {
  calculateCustomizedOrderMinor,
  type CurrencyCode,
  type PricedLayerInput,
} from '@ascent/pricing';
import { GARMENT_MODEL_REGISTRY, type GarmentTypeId } from '@ascent/garment-engine';
import { getActiveExchangeRate } from '../../../../../lib/db.ts';

interface QuoteRequestBody {
  currency?: CurrencyCode;
  includeDelivery?: boolean;
  items?: Array<{
    id?: string;
    garment: GarmentTypeId;
    color?: 'black' | 'white';
    size?: string;
    quantity?: number;
    layers?: PricedLayerInput[];
  }>;
}

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  try {
    const body = (req.body ?? {}) as QuoteRequestBody;
    const currency: CurrencyCode = body.currency === 'IQD' ? 'IQD' : 'USD';
    const items = Array.isArray(body.items) ? body.items : [];
    if (!items.length) {
      res.status(400).json({ error: 'Add at least one item to request a quote.' });
      return;
    }

    const rateRow = await getActiveExchangeRate();
    const exchangeRate = {
      iqdPerUsd: rateRow.iqd_per_usd,
      iqdRoundingStep: rateRow.iqd_rounding_step,
    };
    const deliveryFeeMinor = body.includeDelivery
      ? currency === 'IQD'
        ? Math.floor((300 * exchangeRate.iqdPerUsd + 50) / 100)
        : 300
      : 0;

    const quote = calculateCustomizedOrderMinor({
      currency,
      exchangeRate,
      deliveryFeeMinor,
      lines: items.map((item, index) => {
        const model = GARMENT_MODEL_REGISTRY[item.garment];
        if (!model || !Number.isInteger(item.quantity) || item.quantity! < 1 || item.quantity! > 50) {
          throw new Error('One or more cart items are invalid.');
        }
        return {
          lineId: item.id || `line_${index + 1}`,
          productId: `prod_ascent_${item.garment}`,
          variantId: `var_${item.garment}_${item.color === 'white' ? 'white' : 'black'}_${(item.size || 'M').toLowerCase()}`,
          basePriceUsdCents: model.basePriceUsdCents,
          quantity: item.quantity!,
          layers: Array.isArray(item.layers) ? item.layers : [],
        };
      }),
    });

    res.json({ ok: true, quote });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Unable to compute pricing quote.',
    });
  }
}
