import type { MarketplaceCategoryId } from '../types/marketplace';
import type { ShopRouteState } from './shopRouter';

export type CategorySortBy = 'relevance' | 'price_asc' | 'price_desc' | 'newest' | 'rating';
export type SearchSortBy = 'relevance' | 'newest' | 'price_asc' | 'price_desc' | 'popularity';
export type RisingSortBy = 'popularity' | 'price_asc' | 'price_desc' | 'rating';
export type TrendingSegment = 'all' | 'clothing' | 'electronics' | 'accessories' | 'sports' | 'home';
export type FavoritesSortBy = 'rating' | 'purchases' | 'price_asc' | 'price_desc';

export interface CategoryFilterState {
  sub: string;
  sortBy: CategorySortBy;
}

export interface SearchFilterState {
  category: MarketplaceCategoryId | 'all';
  size: string;
  color: string;
  minRating: number;
  maxPrice: number;
  inStockOnly: boolean;
  sortBy: SearchSortBy;
}

export interface RisingFilterState {
  category: MarketplaceCategoryId | 'all';
  maxPrice: number;
  minRating: number;
  sortBy: RisingSortBy;
}

export interface ListFilterMemory {
  categoryFilters: Partial<Record<MarketplaceCategoryId, CategoryFilterState>>;
  searchFilters: SearchFilterState;
  risingFilters: RisingFilterState;
  trendingSegment: TrendingSegment;
  favoritesSortBy: FavoritesSortBy;
}

export interface ReturnSnapshot {
  route: ShopRouteState;
  scrollY: number;
  routeKey: string;
  pushedHistory: boolean;
}

export const DEFAULT_CATEGORY_FILTER: CategoryFilterState = {
  sub: 'all',
  sortBy: 'relevance',
};

export const DEFAULT_SEARCH_FILTER: SearchFilterState = {
  category: 'all',
  size: 'all',
  color: 'all',
  minRating: 0,
  maxPrice: 500,
  inStockOnly: false,
  sortBy: 'relevance',
};

export const DEFAULT_RISING_FILTER: RisingFilterState = {
  category: 'all',
  maxPrice: 200,
  minRating: 0,
  sortBy: 'popularity',
};

export function createDefaultListFilterMemory(): ListFilterMemory {
  return {
    categoryFilters: {},
    searchFilters: { ...DEFAULT_SEARCH_FILTER },
    risingFilters: { ...DEFAULT_RISING_FILTER },
    trendingSegment: 'all',
    favoritesSortBy: 'rating',
  };
}

export function getCategoryFilterState(
  memory: ListFilterMemory,
  categoryId: MarketplaceCategoryId,
): CategoryFilterState {
  return memory.categoryFilters[categoryId] ?? DEFAULT_CATEGORY_FILTER;
}

export function updateCategoryFilterState(
  memory: ListFilterMemory,
  categoryId: MarketplaceCategoryId,
  patch: Partial<CategoryFilterState>,
): ListFilterMemory {
  const current = getCategoryFilterState(memory, categoryId);
  return {
    ...memory,
    categoryFilters: {
      ...memory.categoryFilters,
      [categoryId]: {
        ...current,
        ...patch,
      },
    },
  };
}

export function pushReturnSnapshot(
  stack: ReturnSnapshot[],
  snapshot: ReturnSnapshot,
  maxDepth = 20,
): ReturnSnapshot[] {
  const normalized: ReturnSnapshot = {
    ...snapshot,
    scrollY: Math.max(0, Math.round(Number.isFinite(snapshot.scrollY) ? snapshot.scrollY : 0)),
  };
  const next = [...stack, normalized];
  return next.length > maxDepth ? next.slice(next.length - maxDepth) : next;
}

export function popReturnSnapshot(stack: ReturnSnapshot[]): {
  entry: ReturnSnapshot | null;
  nextStack: ReturnSnapshot[];
} {
  if (stack.length === 0) {
    return { entry: null, nextStack: stack };
  }
  return {
    entry: stack[stack.length - 1],
    nextStack: stack.slice(0, -1),
  };
}

export function saveScrollPosition(
  scrollMap: Map<string, number>,
  routeKey: string,
  scrollY: number,
  maxEntries = 50,
): Map<string, number> {
  const next = new Map(scrollMap);
  next.delete(routeKey);
  next.set(routeKey, Math.max(0, Math.round(Number.isFinite(scrollY) ? scrollY : 0)));
  while (next.size > maxEntries) {
    const oldestKey = next.keys().next().value;
    if (oldestKey === undefined) break;
    next.delete(oldestKey);
  }
  return next;
}

export function getSavedScrollPosition(
  scrollMap: Map<string, number>,
  routeKey: string,
): number | null {
  const val = scrollMap.get(routeKey);
  return typeof val === 'number' && Number.isFinite(val) ? val : null;
}
