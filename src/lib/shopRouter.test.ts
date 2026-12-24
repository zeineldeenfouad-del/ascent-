import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildShopUrl,
  createDefaultShopRoute,
  parseShopUrl,
  shouldSkipIntroForLocation,
} from './shopRouter.ts';

describe('shop URL routing (UX 1.4)', () => {
  it('round-trips every shop tab and secondary view cleanly', () => {
    const cases = [
      {
        url: '/',
        state: { ...createDefaultShopRoute(), activeTab: 'home' as const, secondaryView: 'none' as const },
      },
      {
        url: '/rising',
        state: { ...createDefaultShopRoute(), activeTab: 'rising' as const, secondaryView: 'none' as const },
      },
      {
        url: '/trending',
        state: { ...createDefaultShopRoute(), activeTab: 'trending' as const, secondaryView: 'none' as const },
      },
      {
        url: '/favorites',
        state: { ...createDefaultShopRoute(), activeTab: 'favorites' as const, secondaryView: 'none' as const },
      },
      {
        url: '/categories',
        state: { ...createDefaultShopRoute(), activeTab: 'categories' as const, secondaryView: 'none' as const },
      },
      {
        url: '/account',
        state: { ...createDefaultShopRoute(), activeTab: 'account' as const, secondaryView: 'none' as const },
      },
      {
        url: '/product/ascent_oversized_hoodie',
        state: {
          ...createDefaultShopRoute(),
          secondaryView: 'product_detail' as const,
          selectedProductId: 'ascent_oversized_hoodie',
        },
      },
      {
        url: '/category/kids-clothing',
        state: {
          ...createDefaultShopRoute(),
          activeTab: 'categories' as const,
          secondaryView: 'category_detail' as const,
          selectedCategoryId: 'kids-clothing' as const,
        },
      },
      {
        url: '/search?q=hoodie',
        state: {
          ...createDefaultShopRoute(),
          secondaryView: 'search' as const,
          submittedSearch: 'hoodie',
        },
      },
      {
        url: '/studio',
        state: { ...createDefaultShopRoute(), secondaryView: 'studio' as const },
      },
      {
        url: '/checkout',
        state: { ...createDefaultShopRoute(), secondaryView: 'checkout' as const },
      },
      {
        url: '/help',
        state: { ...createDefaultShopRoute(), secondaryView: 'help' as const },
      },
      {
        url: '/admin',
        state: { ...createDefaultShopRoute(), secondaryView: 'admin' as const },
      },
      {
        url: '/sign-in',
        state: { ...createDefaultShopRoute(), secondaryView: 'welcome_auth' as const },
      },
    ];

    for (const c of cases) {
      const [pathname, rawSearch] = c.url.split('?');
      const parsed = parseShopUrl(pathname, rawSearch ? `?${rawSearch}` : '');
      assert.deepEqual(parsed, c.state, `parseShopUrl failed for ${c.url}`);
      assert.equal(buildShopUrl(c.state), c.url, `buildShopUrl failed for ${c.url}`);
    }
  });

  it('preserves existing QR AR handoff links and skips intro on deep links', () => {
    const ar = parseShopUrl('/', '?arGarment=hoodie&arColor=black');
    assert.equal(ar.secondaryView, 'studio');
    assert.equal(
      buildShopUrl(ar, '?arGarment=hoodie&arColor=black'),
      '/studio?arGarment=hoodie&arColor=black',
    );

    assert.equal(shouldSkipIntroForLocation('/', ''), false);
    assert.equal(shouldSkipIntroForLocation('/', '?autostart=1'), true);
    assert.equal(shouldSkipIntroForLocation('/', '?arGarment=hoodie'), true);
    assert.equal(shouldSkipIntroForLocation('/product/ascent_hoodie', ''), true);
    assert.equal(shouldSkipIntroForLocation('/category/mens-clothing', ''), true);
  });

  it('handles unknown paths gracefully without throwing', () => {
    const unknown = parseShopUrl('/non-existent-route/123');
    assert.equal(unknown.activeTab, 'home');
    assert.equal(unknown.secondaryView, 'none');

    const badCat = parseShopUrl('/category/not-real-cat');
    assert.equal(badCat.secondaryView, 'category_detail');
    assert.equal(badCat.selectedCategoryId, 'mens-clothing');
  });
});
