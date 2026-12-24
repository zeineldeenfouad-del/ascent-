import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createDefaultListFilterMemory,
  getCategoryFilterState,
  getSavedScrollPosition,
  popReturnSnapshot,
  pushReturnSnapshot,
  saveScrollPosition,
  updateCategoryFilterState,
  type ReturnSnapshot,
} from './navigationRestore';
import { buildShopUrl } from './shopRouter';
import { buildFullMarketplaceCatalog, filterAndSortProducts } from './marketplace';

describe('navigationRestore', () => {
  it('saves and restores category filters independently per category', () => {
    let memory = createDefaultListFilterMemory();
    assert.deepEqual(getCategoryFilterState(memory, 'mens-clothing'), {
      sub: 'all',
      sortBy: 'relevance',
    });

    memory = updateCategoryFilterState(memory, 'mens-clothing', {
      sub: 'Hoodies',
      sortBy: 'price_asc',
    });
    memory = updateCategoryFilterState(memory, 'sportswear', {
      sortBy: 'newest',
    });

    assert.deepEqual(getCategoryFilterState(memory, 'mens-clothing'), {
      sub: 'Hoodies',
      sortBy: 'price_asc',
    });
    assert.deepEqual(getCategoryFilterState(memory, 'sportswear'), {
      sub: 'all',
      sortBy: 'newest',
    });
    assert.deepEqual(getCategoryFilterState(memory, 'womens-clothing'), {
      sub: 'all',
      sortBy: 'relevance',
    });
  });

  it('pushes and pops return snapshots with exact route and scroll position', () => {
    const categoryRoute = {
      activeTab: 'categories' as const,
      secondaryView: 'category_detail' as const,
      selectedCategoryId: 'mens-clothing' as const,
      selectedProductId: null,
      submittedSearch: '',
    };
    const searchRoute = {
      activeTab: 'home' as const,
      secondaryView: 'search' as const,
      selectedCategoryId: 'mens-clothing' as const,
      selectedProductId: null,
      submittedSearch: 'hoodie',
    };

    let stack: ReturnSnapshot[] = [];
    stack = pushReturnSnapshot(stack, {
      route: categoryRoute,
      scrollY: 1340.6,
      routeKey: buildShopUrl(categoryRoute),
      pushedHistory: true,
    });
    stack = pushReturnSnapshot(stack, {
      route: searchRoute,
      scrollY: 420,
      routeKey: buildShopUrl(searchRoute),
      pushedHistory: true,
    });

    const firstPop = popReturnSnapshot(stack);
    assert.ok(firstPop.entry);
    assert.equal(firstPop.entry.routeKey, '/search?q=hoodie');
    assert.equal(firstPop.entry.scrollY, 420);

    const secondPop = popReturnSnapshot(firstPop.nextStack);
    assert.ok(secondPop.entry);
    assert.equal(secondPop.entry.routeKey, '/category/mens-clothing');
    assert.equal(secondPop.entry.scrollY, 1341);

    const emptyPop = popReturnSnapshot(secondPop.nextStack);
    assert.equal(emptyPop.entry, null);
  });

  it('remembers scroll positions per route URL and evicts oldest beyond limit', () => {
    let map = new Map<string, number>();
    map = saveScrollPosition(map, '/category/mens-clothing', 1280, 2);
    map = saveScrollPosition(map, '/search?q=jacket', 640, 2);
    assert.equal(getSavedScrollPosition(map, '/category/mens-clothing'), 1280);
    assert.equal(getSavedScrollPosition(map, '/search?q=jacket'), 640);

    map = saveScrollPosition(map, '/rising', 300, 2);
    assert.equal(getSavedScrollPosition(map, '/category/mens-clothing'), null);
    assert.equal(getSavedScrollPosition(map, '/search?q=jacket'), 640);
    assert.equal(getSavedScrollPosition(map, '/rising'), 300);
  });

  it('keeps category product ordering deterministic across sorts and reversed input order (UX 1.5)', () => {
    const catalog = buildFullMarketplaceCatalog();
    const reversed = [...catalog].reverse();
    const sorts = [
      'relevance',
      'popularity',
      'newest',
      'price_asc',
      'price_desc',
      'rating',
      'purchases',
    ] as const;

    for (const sortBy of sorts) {
      const a = filterAndSortProducts(catalog, { category: 'mens-clothing', sortBy }).map((p) => p.id);
      const b = filterAndSortProducts(reversed, { category: 'mens-clothing', sortBy }).map((p) => p.id);
      assert.deepEqual(a, b, `Order changed for sortBy=${sortBy}`);
    }
  });
});
