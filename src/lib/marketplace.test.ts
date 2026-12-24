import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildBaseAtelierCatalog,
  buildFullMarketplaceCatalog,
  buildKidsCatalog,
  calculatePurchaseRewardPoints,
  canCustomerCancelOrder,
  canCustomerRequestReturn,
  computeRewardTier,
  computeTrendScore,
  filterAndSortProducts,
  getAutocompleteSuggestions,
  getAverageRating,
  MARKETPLACE_CATEGORIES,
} from './marketplace.ts';
import { formatMoney, getLocaleDir, getTranslations } from './i18n.ts';
import { isAuthorizedAdminEmail } from '../types/marketplace.ts';
import { hydrateStore } from '../../server/marketplaceStore.ts';

test('marketplace catalog seeds all 45 real studio garments with zero fabricated metrics', () => {
  const catalog = buildBaseAtelierCatalog();
  assert.equal(catalog.length, 45);
  for (const item of catalog) {
    assert.equal(item.stats.views, 0);
    assert.equal(item.stats.purchases, 0);
    assert.equal(item.stats.reviewCount, 0);
    assert.equal(computeTrendScore(item.stats), 0);
    assert.equal(getAverageRating(item.stats), 0);
  }
});

test('kids catalog seeds strictly 7 official items with zero fabricated metrics', () => {
  const kids = buildKidsCatalog();
  assert.equal(kids.length, 7);
  const full = buildFullMarketplaceCatalog();
  assert.equal(full.length, 52);
  for (const item of kids) {
    assert.ok(item.categories.includes('kids-clothing'), `${item.id} must be in kids-clothing`);
    assert.equal(item.sellerId, 'ascent_official');
    assert.equal(item.stats.views, 0);
    assert.equal(item.stats.purchases, 0);
    assert.equal(item.stats.reviewCount, 0);
    assert.equal(computeTrendScore(item.stats), 0);
    assert.equal(getAverageRating(item.stats), 0);
  }
});

test('marketplace includes the 7 active fashion categories and removes empty/non-fashion departments', () => {
  assert.equal(MARKETPLACE_CATEGORIES.length, 7);
  const ids = new Set(MARKETPLACE_CATEGORIES.map((c) => c.id));
  for (const required of [
    'mens-clothing',
    'womens-clothing',
    'kids-clothing',
    'sportswear',
    'basketball',
    'football',
    'new-arrivals',
  ]) {
    assert.ok(ids.has(required as never), `Missing category ${required}`);
  }
  for (const removed of [
    'watches',
    'electronics',
    'gaming',
    'home-living',
    'beauty',
    'lifestyle',
    'shoes',
    'accessories',
    'bags',
  ]) {
    assert.equal(ids.has(removed as never), false, `Removed category ${removed} still present`);
  }
});

test('hydrateStore protects existing orders and accounts while remapping merged look aliases and filtering discontinued products', () => {
  const hydrated = hydrateStore({
    products: [
      { ...buildBaseAtelierCatalog()[0], id: 'ascent_beanie' },
      { ...buildBaseAtelierCatalog()[0], id: 'kids_running_sneakers' },
      {
        ...buildBaseAtelierCatalog()[0],
        id: 'custom_kept_tee',
        categories: ['mens-clothing', 'electronics' as never, 'lifestyle' as never],
      },
    ],
    orders: [{ id: 'ORD-LEGACY-1', garment: 'soccer_jersey' }] as never,
    looks: [
      { id: 'look_1', garment: 'soccer_jersey' },
      { id: 'look_2', garment: 'sports_shorts' },
    ] as never,
  });

  assert.equal(hydrated.orders.length, 1);
  assert.equal(hydrated.orders[0].id, 'ORD-LEGACY-1');
  assert.equal(hydrated.products.some((p) => p.id === 'ascent_beanie'), false);
  assert.equal(hydrated.products.some((p) => p.id === 'kids_running_sneakers'), false);
  const custom = hydrated.products.find((p) => p.id === 'custom_kept_tee');
  assert.ok(custom);
  assert.deepEqual(custom.categories, ['mens-clothing']);
  assert.equal((hydrated.looks[0] as { garment?: string }).garment, 'football_jersey');
  assert.equal((hydrated.looks[1] as { garment?: string }).garment, 'athletic_shorts');
});

test('search, filter, and sorting operate accurately on real activity scores', () => {
  const catalog = buildBaseAtelierCatalog();
  const hoodie = catalog.find((p) => p.garmentType === 'hoodie')!;
  const tee = catalog.find((p) => p.garmentType === 'tshirt')!;
  hoodie.stats = {
    views: 10,
    searches: 3,
    cartAdds: 2,
    wishlistAdds: 1,
    purchases: 1,
    ratingSum: 5,
    reviewCount: 1,
  };
  tee.stats = {
    views: 2,
    searches: 0,
    cartAdds: 0,
    wishlistAdds: 0,
    purchases: 0,
    ratingSum: 0,
    reviewCount: 0,
  };

  assert.equal(computeTrendScore(hoodie.stats), 10 + 6 + 4 + 12 + 12);
  assert.equal(getAverageRating(hoodie.stats), 5);

  const popular = filterAndSortProducts(catalog, { sortBy: 'popularity' });
  assert.equal(popular[0].id, hoodie.id);

  const football = filterAndSortProducts(catalog, { category: 'football' });
  assert.ok(football.some((p) => p.garmentType === 'football_jersey'));

  const suggestions = getAutocompleteSuggestions(catalog, 'jersey');
  assert.ok(suggestions.products.length >= 2);
});

test('rewards tiers and points scale transparently', () => {
  assert.equal(computeRewardTier(0).current.id, 'silver');
  assert.equal(computeRewardTier(300).current.id, 'blue');
  assert.equal(computeRewardTier(800).current.id, 'navy');
  assert.equal(computeRewardTier(2000).current.id, 'apex');

  assert.equal(calculatePurchaseRewardPoints(100, 0), 100);
  assert.equal(calculatePurchaseRewardPoints(100, 300), 125);
  assert.equal(calculatePurchaseRewardPoints(100, 2000), 200);
});

test('order cancellation and return eligibility match status workflow', () => {
  assert.equal(canCustomerCancelOrder('order_placed'), true);
  assert.equal(canCustomerCancelOrder('processing'), true);
  assert.equal(canCustomerCancelOrder('shipped'), false);
  assert.equal(canCustomerRequestReturn('delivered'), true);
  assert.equal(canCustomerRequestReturn('processing'), false);
});

test('i18n, currency formatting, and RBAC checks behave cleanly', () => {
  assert.equal(formatMoney(100, 'USD'), '$100.00');
  assert.equal(formatMoney(100, 'IQD'), 'IQD 131,000');
  assert.equal(getLocaleDir('ar'), 'rtl');
  assert.equal(getLocaleDir('en'), 'ltr');
  assert.equal(getTranslations('en').brandSlogan, 'WEAR YOUR STYLE.');

  assert.equal(isAuthorizedAdminEmail('zeineldeenfouad@gmail.com'), true);
  assert.equal(isAuthorizedAdminEmail('hussamzeineldeen@gmail.com'), true);
  assert.equal(isAuthorizedAdminEmail('shopper@example.com'), false);
});
