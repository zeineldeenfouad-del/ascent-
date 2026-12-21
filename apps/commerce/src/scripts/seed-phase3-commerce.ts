import type { ExecArgs } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import crypto from 'node:crypto';
import { GARMENT_MODEL_REGISTRY } from '@ascent/garment-engine';
import { convertUsdCentsToCurrencyMinor } from '@ascent/pricing';
import {
  ASCENT_CATEGORIES,
  ASCENT_COLLECTIONS,
  ASCENT_REGIONS,
  CANONICAL_PRODUCTS,
} from '../lib/catalog-definition.ts';
import { getActiveExchangeRate, getPgPool } from '../lib/db.ts';
import { logCommerceEvent } from '../lib/logger.ts';

/**
 * Idempotent Phase 3 Commerce Seed Script (P3-03, P3-04, P3-09, P3-10, P3-11).
 * Run with: pnpm --filter @ascent/commerce exec medusa exec ./src/scripts/seed-phase3-commerce.ts
 */
export default async function seedPhase3Commerce({ container }: ExecArgs) {
  const regionService = container.resolve(Modules.REGION);
  const salesChannelService = container.resolve(Modules.SALES_CHANNEL);
  const stockLocationService = container.resolve(Modules.STOCK_LOCATION);
  const productService = container.resolve(Modules.PRODUCT);
  const inventoryService = container.resolve(Modules.INVENTORY);
  const apiKeyService = container.resolve(Modules.API_KEY);

  const exchangeRateRow = await getActiveExchangeRate();
  const exchangeRate = {
    iqdPerUsd: exchangeRateRow.iqd_per_usd,
    iqdRoundingStep: exchangeRateRow.iqd_rounding_step,
  };

  // 1. Default Sales Channel
  const existingChannels = await salesChannelService.listSalesChannels({
    name: 'Ascent Web Storefront',
  });
  const salesChannel =
    existingChannels[0] ??
    (await salesChannelService.createSalesChannels({
      name: 'Ascent Web Storefront',
      description: 'Primary multilingual storefront (en/ar/ckb)',
      is_disabled: false,
    }));

  // 2. Publishable API Key
  const existingKeys = await apiKeyService.listApiKeys({ type: 'publishable' });
  const publishableKey =
    existingKeys[0] ??
    (await apiKeyService.createApiKeys({
      title: 'Ascent Storefront Phase 3 Key',
      type: 'publishable',
      created_by: 'phase3_seed',
    }));

  // 3. Regions & Currencies (P3-11: Iraq IQD + International USD)
  const existingRegions = await regionService.listRegions({});
  for (const regionDef of ASCENT_REGIONS) {
    const already = existingRegions.find(
      (r) => r.currency_code?.toLowerCase() === regionDef.medusaCurrencyCode,
    );
    if (!already) {
      await regionService.createRegions({
        name: regionDef.name,
        currency_code: regionDef.medusaCurrencyCode,
        countries: regionDef.countries,
        automatic_taxes: false,
        metadata: {
          ascent_region_code: regionDef.code,
          default_delivery_usd_cents: regionDef.defaultDeliveryUsdCents,
          supports_cod: regionDef.supportsCod,
        },
      });
      logCommerceEvent('info', 'Seeded Medusa region', { region: regionDef.code });
    }
  }

  // 4. Stock Location (P3-09)
  const existingLocations = await stockLocationService.listStockLocations({
    name: 'Baghdad Central Fulfillment',
  });
  const stockLocation =
    existingLocations[0] ??
    (await stockLocationService.createStockLocations({
      name: 'Baghdad Central Fulfillment',
      address: {
        address_1: 'Karrada Atelier Studio',
        city: 'Baghdad',
        country_code: 'iq',
      },
    }));

  // 5. Product Categories (P3-10)
  const existingCategories = await productService.listProductCategories({});
  const categoryIdByHandle = new Map<string, string>();
  for (const cat of ASCENT_CATEGORIES) {
    const found = existingCategories.find((c) => c.handle === cat.handle);
    if (found) {
      categoryIdByHandle.set(cat.handle, found.id);
    } else {
      const created = await productService.createProductCategories({
        name: cat.name.en,
        handle: cat.handle,
        description: cat.description.en,
        is_active: true,
        is_internal: false,
        rank: cat.rank,
        metadata: { localized: cat.name, description_localized: cat.description },
      });
      categoryIdByHandle.set(cat.handle, created.id);
    }
  }

  // 6. Product Collections (P3-10)
  const existingCollections = await productService.listProductCollections({});
  const collectionIdByHandle = new Map<string, string>();
  for (const col of ASCENT_COLLECTIONS) {
    const found = existingCollections.find((c) => c.handle === col.handle);
    if (found) {
      collectionIdByHandle.set(col.handle, found.id);
    } else {
      const created = await productService.createProductCollections({
        title: col.title.en,
        handle: col.handle,
        metadata: { localized: col.title, subtitle_localized: col.subtitle },
      });
      collectionIdByHandle.set(col.handle, created.id);
    }
  }

  // 7. Products, Variants, SKUs & Inventory Levels (P3-03, P3-04, P3-09)
  const existingProducts = await productService.listProducts({}, { relations: ['variants'] });
  const existingInventoryItems = await inventoryService.listInventoryItems({});
  const invBySku = new Map(existingInventoryItems.map((i) => [i.sku ?? '', i]));

  const db = getPgPool();

  for (const prodDef of CANONICAL_PRODUCTS) {
    const categoryId = categoryIdByHandle.get(prodDef.categoryHandle);
    const collectionId = collectionIdByHandle.get(prodDef.collectionHandle);
    const foundProduct = existingProducts.find((p) => p.handle === prodDef.handle);

    const medusaProduct =
      foundProduct ??
      (await productService.createProducts({
        title: prodDef.title.en,
        subtitle: prodDef.subtitle.en,
        description: prodDef.description.en,
        handle: prodDef.handle,
        status: 'published',
        collection_id: collectionId,
        category_ids: categoryId ? [categoryId] : undefined,
        options: [
          { title: 'Color', values: ['Obsidian Black', 'Optical White'] },
          { title: 'Size', values: prodDef.sizes },
        ],
        variants: prodDef.variants.map((v) => ({
          title: v.title,
          sku: v.sku,
          manage_inventory: true,
          allow_backorder: false,
          options: {
            Color: v.color === 'black' ? 'Obsidian Black' : 'Optical White',
            Size: v.size,
          },
          metadata: {
            ascent_variant_id: v.variantId,
            base_price_usd_cents: v.basePriceUsdCents,
            base_price_iqd: convertUsdCentsToCurrencyMinor(
              v.basePriceUsdCents,
              'IQD',
              exchangeRate,
            ),
            color: v.color,
            size: v.size,
          },
        })),
        metadata: {
          ascent_product_id: prodDef.productId,
          garment_type: prodDef.garmentType,
          garment_template_id: prodDef.templateId,
          fabric_spec: prodDef.fabricSpec,
          printable_sides: prodDef.printableSides,
          localized_title: prodDef.title,
          localized_description: prodDef.description,
        },
      }));

    // Sync Ascent garment template linked to live Medusa product ID
    const garmentModel = GARMENT_MODEL_REGISTRY[prodDef.garmentType];
    await db.query(
      `INSERT INTO ascent_garment_templates (id, medusa_product_id, version, garment_type, printable_zones, is_active)
       VALUES ($1, $2, 1, $3, $4::jsonb, TRUE)
       ON CONFLICT (id) DO UPDATE
         SET medusa_product_id = EXCLUDED.medusa_product_id,
             printable_zones = EXCLUDED.printable_zones,
             is_active = TRUE,
             updated_at = NOW()`,
      [
        prodDef.templateId,
        medusaProduct.id,
        prodDef.garmentType,
        JSON.stringify(garmentModel.printableZones),
      ],
    );

    // Sync Medusa inventory items + Ascent inventory mirror
    for (const variantDef of prodDef.variants) {
      let invItem = invBySku.get(variantDef.sku);
      if (!invItem) {
        invItem = await inventoryService.createInventoryItems({
          sku: variantDef.sku,
          title: `${prodDef.title.en} (${variantDef.title})`,
          requires_shipping: true,
        });
        await inventoryService.createInventoryLevels({
          inventory_item_id: invItem.id,
          location_id: stockLocation.id,
          stocked_quantity: variantDef.initialStock,
        });
        invBySku.set(variantDef.sku, invItem);
      }

      const medusaVariant = medusaProduct.variants?.find((mv) => mv.sku === variantDef.sku);
      const inserted = await db.query(
        `INSERT INTO ascent_inventory_levels (
           sku, medusa_variant_id, medusa_product_id, garment_type, color, size,
           stocked_quantity, reserved_quantity, low_stock_threshold, allow_backorder
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, 0, $8, FALSE)
         ON CONFLICT (sku) DO NOTHING
         RETURNING sku`,
        [
          variantDef.sku,
          medusaVariant?.id ?? variantDef.variantId,
          medusaProduct.id,
          prodDef.garmentType,
          variantDef.color,
          variantDef.size,
          variantDef.initialStock,
          variantDef.lowStockThreshold,
        ],
      );

      if (inserted.rowCount && inserted.rowCount > 0) {
        await db.query(
          `INSERT INTO ascent_inventory_movements (
             id, sku, delta_stocked, delta_reserved, reason, reference_id, actor_id, notes
           ) VALUES ($1, $2, $3, 0, 'initial_seed', $4, 'phase3_seed', 'Initial Phase 3 catalog seed')`,
          [crypto.randomUUID(), variantDef.sku, variantDef.initialStock, medusaProduct.id],
        );
      }
    }
  }

  logCommerceEvent('info', 'Phase 3 commerce seed completed', {
    salesChannelId: salesChannel.id,
    stockLocationId: stockLocation.id,
    productsSeeded: CANONICAL_PRODUCTS.length,
    categoriesSeeded: ASCENT_CATEGORIES.length,
    collectionsSeeded: ASCENT_COLLECTIONS.length,
    regionsSeeded: ASCENT_REGIONS.length,
  });

  console.log(`PHASE3_SEED_OK sales_channel=${salesChannel.id} publishable_key=${publishableKey.token}`);
}
