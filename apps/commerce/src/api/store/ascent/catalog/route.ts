import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import type { CurrencyCode } from '@ascent/pricing';
import {
  ASCENT_CATEGORIES,
  ASCENT_COLLECTIONS,
  CANONICAL_PRODUCTS,
  priceProductForRegion,
} from '../../../../lib/catalog-definition.ts';
import { getActiveExchangeRate, getPgPool } from '../../../../lib/db.ts';

interface StockRow {
  sku: string;
  stocked_quantity: number;
  reserved_quantity: number;
  low_stock_threshold: number;
  allow_backorder: boolean;
}

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  try {
    const query = req.query as Record<string, string | undefined>;
    const currency: CurrencyCode = query.currency?.toUpperCase() === 'IQD' ? 'IQD' : 'USD';
    const categoryFilter = query.category?.trim().toLowerCase();
    const collectionFilter = query.collection?.trim().toLowerCase();

    const rateRow = await getActiveExchangeRate();
    const exchangeRate = {
      iqdPerUsd: rateRow.iqd_per_usd,
      iqdRoundingStep: rateRow.iqd_rounding_step,
    };

    const stockBySku = new Map<string, StockRow>();
    try {
      const db = getPgPool();
      const stockRes = await db.query<StockRow>(
        `SELECT sku, stocked_quantity, reserved_quantity, low_stock_threshold, allow_backorder
         FROM ascent_inventory_levels`,
      );
      for (const row of stockRes.rows) {
        stockBySku.set(row.sku, row);
      }
    } catch {
      // Allow catalog read even before inventory mirror is seeded
    }

    const filtered = CANONICAL_PRODUCTS.filter((p) => {
      if (categoryFilter && p.categoryHandle !== categoryFilter) return false;
      if (collectionFilter && p.collectionHandle !== collectionFilter) return false;
      return true;
    }).map((product) => {
      const priced = priceProductForRegion(product, currency, exchangeRate);
      return {
        ...priced,
        variants: priced.variants.map((variant) => {
          const stock = stockBySku.get(variant.sku);
          const availableQuantity = stock
            ? Math.max(0, stock.stocked_quantity - stock.reserved_quantity)
            : variant.initialStock;
          const allowBackorder = stock ? stock.allow_backorder : false;
          return {
            ...variant,
            availableQuantity,
            inStock: allowBackorder || availableQuantity > 0,
            lowStock:
              !allowBackorder &&
              availableQuantity > 0 &&
              availableQuantity <= (stock?.low_stock_threshold ?? variant.lowStockThreshold),
          };
        }),
      };
    });

    res.json({
      ok: true,
      currency,
      exchangeRate,
      categories: ASCENT_CATEGORIES,
      collections: ASCENT_COLLECTIONS,
      products: filtered,
    });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Unable to load catalog.',
    });
  }
}
