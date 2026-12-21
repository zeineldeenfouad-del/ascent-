/**
 * What an order costs. The server prices every order with quoteOrder() and takes
 * no amount from the browser; checkout screens use deliveryCharges() so that the
 * total a customer sees is the total the server saves.
 */
import type { CountryCode, MarketplaceProduct, PlatformSettings } from '../types/marketplace.ts';
import { VALID_GARMENT_TYPES, type StudioConfig } from '../types/studio.ts';
import { buildGarmentPriceOverrides } from './adminPricing.ts';
import { applyEventDiscountToProduct, resolveActiveStoreEvent, type StoreEventConfig } from './events.ts';
import { getCountryConfig } from './i18n.ts';
import { applyPromoDiscount, validateAndRecomputeCartOrder } from './pricing.ts';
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

type DeliverySettings = Pick<PlatformSettings, 'freeShippingThresholdUsd' | 'taxRatePercent'>;
type Coupons = NonNullable<Parameters<typeof applyPromoDiscount>[2]>;

const money = (n: number) => Math.round(n * 100) / 100;

export function deliveryCharges(
  subtotalUsd: number,
  country: CountryCode,
  shippingMethod: ShippingMethod,
  settings: DeliverySettings,
): { shippingUsd: number; taxUsd: number } {
  const base = subtotalUsd >= settings.freeShippingThresholdUsd ? 0 : getCountryConfig(country).baseShippingUsd;
  return {
    shippingUsd: shippingMethod === 'express' ? base + EXPRESS_SURCHARGE_USD : base,
    taxUsd: money(subtotalUsd * (settings.taxRatePercent / 100)),
  };
}

/** Prices a cart from the store's own data. Throws a message fit for the customer. */
export function quoteOrder(
  request: {
    lines: OrderLineInput[];
    promoCode?: string;
    country: CountryCode;
    shippingMethod: ShippingMethod;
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
  let plainSubtotal = 0;
  let plainCount = 0;

  for (const line of lines) {
    if (!line || typeof line !== 'object') throw new Error('Invalid cart line.');
    const quantity = Math.min(50, Math.max(1, Math.round(Number(line.quantity) || 1)));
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
    }

    if (garment) {
      custom.push({ id: line.id, quantity, config: line.config });
    } else {
      plainSubtotal = money(plainSubtotal + product!.price * quantity);
      plainCount += quantity;
      summary.push(`${quantity}x ${product!.title}${variant ? ` (${variant})` : ''}`);
    }
  }

  const studio = validateAndRecomputeCartOrder(
    custom.map(({ id, quantity, config }) => ({ id, quantity, config })),
    undefined,
    {
      priceOverrides: buildGarmentPriceOverrides(products),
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

  const subtotal = money(plainSubtotal + studio.subtotalAmount);
  const promo = applyPromoDiscount(subtotal, request.promoCode, store.coupons);
  const discountAmount = promo.valid ? promo.discountAmount : 0;
  const { shippingUsd, taxUsd } = deliveryCharges(subtotal, request.country, request.shippingMethod, store.settings);
  const totalAmount = money(Math.max(0, subtotal - discountAmount) + shippingUsd + taxUsd);
  if (!(totalAmount > 0)) throw new Error('Order total must be greater than zero.');

  return {
    ...studio,
    itemsCount: studio.itemsCount + plainCount,
    basePriceTotal: money(studio.basePriceTotal + plainSubtotal),
    subtotalAmount: subtotal,
    ...(promo.valid ? { promoCode: promo.code, promoLabel: promo.label } : {}),
    discountAmount,
    shippingUsd,
    taxUsd,
    totalAmount,
    itemsSummary: summary.join(' | ').slice(0, 1000),
    pricingBreakdownText: [
      ...studio.pricingBreakdownText.split('\n').slice(0, -1),
      `Subtotal: $${subtotal.toFixed(2)} | Discount: -$${discountAmount.toFixed(2)} | Shipping: $${shippingUsd.toFixed(2)} | Tax: $${taxUsd.toFixed(2)} | Total: $${totalAmount.toFixed(2)}`,
    ]
      .join('\n')
      .slice(0, 1400),
  };
}
