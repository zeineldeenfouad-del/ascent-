import { getPrintTechnique } from './printTechniques';
import { MAX_ITEM_QUANTITY, priceStudioPiece } from './pricing';
import type { MarketplaceCartItem } from '../types/marketplace';
import { GARMENT_CATALOG, VALID_GARMENT_TYPES, type CartItem } from '../types/studio';

export function studioItemToMarketplaceCartItem(item: CartItem): MarketplaceCartItem {
  const garmentSpec = GARMENT_CATALOG.find((g) => g.id === item.config.garment);
  const garmentLabel = garmentSpec?.label ?? 'Custom Garment';
  const techniqueId = getPrintTechnique(item.printTechnique ?? item.config.printTechnique).id;
  const techLabel = getPrintTechnique(techniqueId).shortLabel;
  const breakdown = item.pricingBreakdown ?? priceStudioPiece(item.config);
  const frontSummary = item.frontDesignName || 'None';
  const backSummary = item.backDesignName || 'None';

  return {
    id: item.id,
    productId: `atelier-${item.config.garment}`,
    title: `Custom ${garmentLabel}`,
    brand: 'ASCENT Atelier',
    price: Number.isFinite(item.unitPrice) && item.unitPrice > 0 ? item.unitPrice : breakdown.unitPrice,
    quantity: Math.min(MAX_ITEM_QUANTITY, Math.max(1, Math.round(Number(item.quantity) || 1))),
    selectedSize: item.config.size,
    selectedColor: item.config.color === 'white' ? 'Optical White' : 'Midnight Black',
    imageUrl: item.thumbnailDataUrl,
    garmentType: item.config.garment,
    sellerId: 'ascent-atelier',
    sellerName: 'ASCENT Shop Official',
    customizationSummary: `Front: ${frontSummary} · Back/Sleeves: ${backSummary} · Print: ${techLabel}`,
    customizationMeta: {
      garment: item.config.garment,
      color: item.config.color,
      size: item.config.size,
      fabricToneHex: item.config.fabricToneHex,
      layersCount: item.config.layers.length,
      basePrice: item.basePrice ?? breakdown.basePrice,
      customizationTotal: item.customizationTotal ?? breakdown.customizationTotal,
    },
    studioConfig: item.config,
    addedAt: item.createdAt || Date.now(),
  };
}

/**
 * Merges any legacy Studio cart items (from `ascent_shop_cart_v1`) into the
 * single unified marketplace cart without duplicating items or losing saved
 * 3D customization configs.
 */
export function mergeLegacyStudioCartIntoMarketplaceCart(
  marketplaceCart: MarketplaceCartItem[],
  legacyStudioCart: CartItem[],
): MarketplaceCartItem[] {
  const legacyById = new Map<string, CartItem>();
  for (const item of legacyStudioCart) {
    if (!item?.id || !item.config || !VALID_GARMENT_TYPES.includes(item.config.garment)) continue;
    legacyById.set(item.id, item);
  }

  const seen = new Set<string>();
  const unified: MarketplaceCartItem[] = [];

  for (const item of marketplaceCart) {
    if (!item?.id || seen.has(item.id)) continue;
    const qty = Math.min(MAX_ITEM_QUANTITY, Math.round(Number(item.quantity) || 0));
    if (qty <= 0) continue;
    seen.add(item.id);
    const matchingLegacy = legacyById.get(item.id);
    if (matchingLegacy && !item.studioConfig) {
      unified.push({
        ...item,
        quantity: qty,
        studioConfig: matchingLegacy.config,
      });
    } else {
      unified.push({
        ...item,
        quantity: qty,
      });
    }
  }

  for (const legacy of legacyById.values()) {
    if (seen.has(legacy.id)) continue;
    if ((legacy.quantity ?? 0) <= 0) continue;
    seen.add(legacy.id);
    unified.push(studioItemToMarketplaceCartItem(legacy));
  }

  return unified;
}

export function countUnifiedCartItems(cart: MarketplaceCartItem[]): number {
  return cart.reduce((sum, item) => sum + Math.max(0, Math.round(Number(item.quantity) || 0)), 0);
}

export function updateUnifiedCartItemQuantity(
  cart: MarketplaceCartItem[],
  id: string,
  delta: number,
  maxQty = MAX_ITEM_QUANTITY,
): MarketplaceCartItem[] {
  return cart
    .map((item) =>
      item.id === id
        ? { ...item, quantity: Math.min(maxQty, item.quantity + delta) }
        : item,
    )
    .filter((item) => item.quantity > 0);
}

export function removeUnifiedCartItem(
  cart: MarketplaceCartItem[],
  id: string,
): MarketplaceCartItem[] {
  return cart.filter((item) => item.id !== id);
}
