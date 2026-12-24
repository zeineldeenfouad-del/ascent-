import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  countUnifiedCartItems,
  mergeLegacyStudioCartIntoMarketplaceCart,
  removeUnifiedCartItem,
  studioItemToMarketplaceCartItem,
  updateUnifiedCartItemQuantity,
} from './unifiedCart';
import type { MarketplaceCartItem } from '../types/marketplace';
import type { CartItem } from '../types/studio';

function makeStudioItem(overrides: Partial<CartItem> = {}): CartItem {
  return {
    id: 'studio_item_1',
    config: {
      garment: 'oversized_hoodie',
      color: 'black',
      fabricToneHex: '#15161A',
      size: 'L',
      activeSide: 'front',
      layers: [],
      selectedLayerId: null,
    },
    unitPrice: 44,
    quantity: 2,
    frontDesignName: 'Wolf Crest',
    backDesignName: 'None',
    thumbnailDataUrl: 'data:image/png;base64,abc',
    createdAt: 1700000000000,
    ...overrides,
  };
}

function makePlainItem(overrides: Partial<MarketplaceCartItem> = {}): MarketplaceCartItem {
  return {
    id: 'mp_item_1',
    productId: 'ascent_tshirt',
    title: 'Essential Tee',
    brand: 'ASCENT',
    price: 24,
    quantity: 1,
    selectedSize: 'M',
    selectedColor: 'Black',
    sellerId: 'ascent-official',
    sellerName: 'ASCENT Shop Official',
    addedAt: 1700000001000,
    ...overrides,
  };
}

describe('unified cart (UX 1.7)', () => {
  it('migrates legacy studio-only items into marketplace cart without losing saved designs or duplicating matches', () => {
    const plain = makePlainItem();
    const matchedStudio = makeStudioItem({ id: 'shared_custom_1', quantity: 1 });
    const matchedMp: MarketplaceCartItem = {
      ...studioItemToMarketplaceCartItem(matchedStudio),
      studioConfig: undefined, // older marketplace cart entry before unification
    };
    const studioOnly = makeStudioItem({ id: 'legacy_only_2', quantity: 2 });

    const merged = mergeLegacyStudioCartIntoMarketplaceCart(
      [plain, matchedMp],
      [matchedStudio, studioOnly],
    );

    assert.equal(merged.length, 3);
    assert.equal(countUnifiedCartItems(merged), 4); // 1 plain + 1 matched + 2 legacy-only
    assert.equal(merged[0].id, 'mp_item_1');
    assert.ok(merged[1].studioConfig, 'matched custom item receives its saved studioConfig');
    assert.equal(merged[1].studioConfig?.garment, 'oversized_hoodie');
    assert.equal(merged[2].id, 'legacy_only_2');
    assert.equal(merged[2].studioConfig?.size, 'L');
    assert.equal(merged[2].quantity, 2);
  });

  it('keeps count and items consistent after adding, updating, and removing both plain and custom items', () => {
    let cart = mergeLegacyStudioCartIntoMarketplaceCart(
      [makePlainItem({ quantity: 1 })],
      [makeStudioItem({ id: 'custom_1', quantity: 1 })],
    );
    assert.equal(countUnifiedCartItems(cart), 2);

    cart = updateUnifiedCartItemQuantity(cart, 'mp_item_1', +2);
    assert.equal(countUnifiedCartItems(cart), 4);

    cart = updateUnifiedCartItemQuantity(cart, 'custom_1', +1);
    assert.equal(countUnifiedCartItems(cart), 5);

    cart = updateUnifiedCartItemQuantity(cart, 'custom_1', -2);
    assert.equal(cart.length, 1);
    assert.equal(countUnifiedCartItems(cart), 3);

    cart = removeUnifiedCartItem(cart, 'mp_item_1');
    assert.equal(cart.length, 0);
    assert.equal(countUnifiedCartItems(cart), 0);
  });
});
