/**
 * What an order costs. The server prices every order with quoteOrder() and takes
 * no amount from the browser; checkout screens use deliveryCharges() so that the
 * total a customer sees is the total the server saves.
 */
import type { CountryCode, MarketplaceProduct, PlatformSettings } from '../types/marketplace.ts';
import { VALID_GARMENT_TYPES, type StudioConfig } from '../types/studio.ts';
import { buildGarmentPriceOverrides } from './adminPricing.ts';
import { resolveIraqDeliveryZone } from './deliveryZones.ts';
import { applyEventDiscountToProduct, resolveActiveStoreEvent, type StoreEventConfig } from './events.ts';
import { getCountryConfig } from './i18n.ts';
import {
  applyPromoDiscount,
  calculateBulkLinePricing,
  MAX_ITEM_QUANTITY,
  validateAndRecomputeCartOrder,
} from './pricing.ts';
import { isProductPurchasable } from './productAssets.ts';

export const EXPRESS_SURCHARGE_USD = 12;
const MAX_LINES = 50;

export type ShippingMethod = 'standard' | 'express';

/** One cart line as the browser sends it. `config` marks a studio-designed garment. */
export interface OrderLineInput {
  id?: string;
  productId?: string;
  quantity?: number;
  size?: string;
  color?: string;
  config?: Partial<StudioConfig>;
}

export interface StockAllocation {
  productId: string;
  quantity: number;
}

type DeliverySettings = Pick<
  PlatformSettings,
  | 'globalShippingUsd'
  | 'freeShippingThresholdUsd'
  | 'taxRatePercent'
  | 'customizationPricing'
  | 'bulkPricingTiers'
  | 'iraqDeliveryZones'
>;
type Coupons = NonNullable<Parameters<typeof applyPromoDiscount>[2]>;

const money = (n: number) => Math.round(n * 100) / 100;

export function availabilityForStock(stockQty: number): MarketplaceProduct['availability'] {
  if (stockQty <= 0) return 'out_of_stock';
  if (stockQty <= 5) return 'low_stock';
  return 'in_stock';
}

export function assertStockAvailable(
  products: MarketplaceProduct[],
  allocations: StockAllocation[],
): void {
  for (const { productId, quantity } of allocations) {
    if (!(quantity > 0)) continue;
    const product = products.find((p) => p.id === productId);
    if (!product) {
      throw new Error('A product in your cart is no longer available. Remove it and try again.');
    }
    if (typeof product.stockQty !== 'number' || !Number.isFinite(product.stockQty)) continue;
    const available = Math.max(0, Math.floor(product.stockQty));
    if (quantity > available) {
      throw new Error(
        available === 0
          ? `"${product.title}" is currently out of stock.`
          : `Only ${available} left of "${product.title}". Reduce the quantity and try again.`,
      );
    }
  }
}

export function adjustProductStock(
  products: MarketplaceProduct[],
  allocations: StockAllocation[] | undefined,
  direction: 'deduct' | 'restore',
  now = Date.now(),
): MarketplaceProduct[] {
  if (!allocations || allocations.length === 0) return products;
  const byId = new Map<string, number>();
  for (const entry of allocations) {
    const qty = Math.max(0, Math.floor(Number(entry.quantity) || 0));
    if (!entry.productId || qty === 0) continue;
    byId.set(entry.productId, (byId.get(entry.productId) ?? 0) + qty);
  }
  if (byId.size === 0) return products;

  if (direction === 'deduct') {
    assertStockAvailable(
      products,
      Array.from(byId, ([productId, quantity]) => ({ productId, quantity })),
    );
  }

  return products.map((product) => {
    const delta = byId.get(product.id);
    if (!delta) return product;
    const current = Math.max(0, Math.floor(Number(product.stockQty) || 0));
    const nextStock =
      direction === 'deduct' ? Math.max(0, current - delta) : Math.min(100000, current + delta);
    return {
      ...product,
      stockQty: nextStock,
      availability: availabilityForStock(nextStock),
      updatedAt: now,
    };
  });
}

export function deliveryCharges(
  subtotalUsd: number,
  country: CountryCode,
  shippingMethod: ShippingMethod,
  settings: DeliverySettings,
  governorateOrCity?: string,
): { shippingUsd: number; taxUsd: number; estimatedDelivery?: string; zoneId?: string } {
  const zone = resolveIraqDeliveryZone(country, governorateOrCity, settings.iraqDeliveryZones);
  const defaultGlobalBase =
    typeof settings.globalShippingUsd === 'number' &&
    Number.isFinite(settings.globalShippingUsd) &&
    settings.globalShippingUsd >= 0
      ? money(settings.globalShippingUsd)
      : getCountryConfig(country).baseShippingUsd;
  const configuredBase = zone.feeOverrideUsd !== null ? zone.feeOverrideUsd : defaultGlobalBase;
  const base = subtotalUsd >= settings.freeShippingThresholdUsd ? 0 : configuredBase;
  return {
    shippingUsd: shippingMethod === 'express' ? base + EXPRESS_SURCHARGE_USD : base,
    taxUsd: money(subtotalUsd * (settings.taxRatePercent / 100)),
    ...(zone.estimatedDelivery ? { estimatedDelivery: zone.estimatedDelivery } : {}),
    ...(zone.governorate ? { zoneId: zone.governorate.id } : {}),
  };
}

/** Reads a line's quantity, refusing more than one order line may hold instead of quietly sending fewer. */
export function readOrderQuantity(raw: unknown): number {
  const quantity = Math.max(1, Math.round(Number(raw) || 1));
  if (quantity > MAX_ITEM_QUANTITY) {
    throw new Error(
      `You can order up to ${MAX_ITEM_QUANTITY} pieces of one item at a time. Lower the quantity, or contact us for a larger order.`,
    );
  }
  return quantity;
}

/** Prices a cart from the store's own data. Throws a message fit for the customer. */
export function quoteOrder(
  request: {
    lines: OrderLineInput[];
    promoCode?: string;
    country: CountryCode;
    shippingMethod: ShippingMethod;
    governorate?: string;
    city?: string;
  },
  store: {
    products: MarketplaceProduct[];
    coupons: Coupons;
    settings: DeliverySettings;
    events: StoreEventConfig[];
  },
) {
  const { lines } = request;
  if (!Array.isArray(lines) || lines.length === 0 || lines.length > MAX_LINES) {
    throw new Error('Cart is empty or too large. Add products and try again.');
  }

  const event = resolveActiveStoreEvent(store.events, new Date());
  const products = store.products.map((p) => applyEventDiscountToProduct(p, event));
  const custom: OrderLineInput[] = [];
  const summary: string[] = [];
  const requestedByProductId = new Map<string, number>();
  let plainSubtotal = 0;
  let plainRawSubtotal = 0;
  let plainBulkSavings = 0;
  let plainCount = 0;

  for (const line of lines) {
    if (!line || typeof line !== 'object') throw new Error('Invalid cart line.');
    const quantity = readOrderQuantity(line.quantity);
    const variant = [line.color, line.size].filter(Boolean).join(', ').slice(0, 60);
    const garment = line.config?.garment;

    if (line.config && (!garment || !VALID_GARMENT_TYPES.includes(garment))) {
      throw new Error('A custom item in your cart is not a garment we make.');
    }
    const product = garment
      ? products.find((p) => p.garmentType === garment)
      : products.find((p) => p.id === line.productId);
    if (!garment && !product) {
      throw new Error('A product in your cart is no longer available. Remove it and try again.');
    }
    if (product) {
      const check = isProductPurchasable(product);
      if (!check.purchasable) throw new Error(check.reason || `"${product.title}" is currently unavailable.`);
      requestedByProductId.set(product.id, (requestedByProductId.get(product.id) ?? 0) + quantity);
    }

    if (garment) {
      custom.push({ id: line.id, quantity, config: line.config });
    } else {
      const bulk = calculateBulkLinePricing(product!.price, quantity, store.settings.bulkPricingTiers);
      plainRawSubtotal = money(plainRawSubtotal + bulk.rawSubtotal);
      plainBulkSavings = money(plainBulkSavings + bulk.bulkSavingsUsd);
      plainSubtotal = money(plainSubtotal + bulk.lineSubtotal);
      plainCount += quantity;
      summary.push(
        `${quantity}x ${product!.title}${variant ? ` (${variant})` : ''}${bulk.discountPercent > 0 ? ` [-${bulk.discountPercent}% bulk]` : ''}`,
      );
    }
  }

  const stockAllocations: StockAllocation[] = Array.from(
    requestedByProductId,
    ([productId, quantity]) => ({ productId, quantity }),
  );
  assertStockAvailable(store.products, stockAllocations);

  const studio = validateAndRecomputeCartOrder(
    custom.map(({ id, quantity, config }) => ({ id, quantity, config })),
    undefined,
    {
      priceOverrides: buildGarmentPriceOverrides(products),
      customizationPricing: store.settings.customizationPricing,
      bulkPricingTiers: store.settings.bulkPricingTiers,
    },
  );
  for (const [index, item] of studio.items.entries()) {
    const prints = (custom[index]?.config?.layers ?? [])
      .map((l) => `${l.side}: ${l.customText || l.label || 'artwork'}`)
      .join('; ');
    summary.push(
      `${item.quantity}x Custom ${item.garmentLabel} (${item.color}, ${item.size})${prints ? ` — ${prints}` : ''}`,
    );
  }

  const bulkDiscountTotal = money(plainBulkSavings + studio.bulkDiscountTotal);
  const subtotal = money(plainSubtotal + studio.subtotalAmount);
  const promo = applyPromoDiscount(subtotal, request.promoCode, store.coupons);
  const discountAmount = promo.valid ? promo.discountAmount : 0;
  const { shippingUsd, taxUsd, estimatedDelivery, zoneId } = deliveryCharges(
    subtotal,
    request.country,
    request.shippingMethod,
    store.settings,
    request.governorate || request.city,
  );
  const totalAmount = money(Math.max(0, subtotal - discountAmount) + shippingUsd + taxUsd);
  if (!(totalAmount > 0)) throw new Error('Order total must be greater than zero.');

  return {
    ...studio,
    itemsCount: studio.itemsCount + plainCount,
    basePriceTotal: money(studio.basePriceTotal + plainRawSubtotal),
    bulkDiscountTotal,
    subtotalAmount: subtotal,
    ...(promo.valid ? { promoCode: promo.code, promoLabel: promo.label } : {}),
    discountAmount,
    shippingUsd,
    taxUsd,
    ...(estimatedDelivery ? { estimatedDelivery } : {}),
    ...(zoneId ? { deliveryZoneId: zoneId } : {}),
    totalAmount,
    stockAllocations,
    itemsSummary: summary.join(' | ').slice(0, 1000),
    pricingBreakdownText: [
      ...studio.pricingBreakdownText.split('\n').slice(0, -1),
      `${bulkDiscountTotal > 0 ? `Bulk Savings: -$${bulkDiscountTotal.toFixed(2)} | ` : ''}Subtotal: $${subtotal.toFixed(2)} | Discount: -$${discountAmount.toFixed(2)} | Shipping: $${shippingUsd.toFixed(2)} | Tax: $${taxUsd.toFixed(2)} | Total: $${totalAmount.toFixed(2)}`,
    ]
      .join('\n')
      .slice(0, 1400),
  };
}
