import { MARKETPLACE_CATEGORIES } from './marketplace.ts';
import type {
  MarketplaceCategoryId,
  MarketplaceTab,
  SecondaryView,
} from '../types/marketplace.ts';

export interface ShopRouteState {
  activeTab: MarketplaceTab;
  secondaryView: SecondaryView;
  selectedCategoryId: MarketplaceCategoryId;
  selectedProductId: string | null;
  submittedSearch: string;
}

const VALID_TABS: readonly MarketplaceTab[] = [
  'home',
  'rising',
  'trending',
  'favorites',
  'categories',
  'account',
];

const VALID_CATEGORY_IDS = new Set<string>(MARKETPLACE_CATEGORIES.map((c) => c.id));

const DEFAULT_CATEGORY: MarketplaceCategoryId = 'mens-clothing';

export function createDefaultShopRoute(): ShopRouteState {
  return {
    activeTab: 'home',
    secondaryView: 'none',
    selectedCategoryId: DEFAULT_CATEGORY,
    selectedProductId: null,
    submittedSearch: '',
  };
}

function safeDecode(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

export function parseShopUrl(pathname: string, search = ''): ShopRouteState {
  const base = createDefaultShopRoute();
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);

  // Preserve existing mobile WebAR QR handoff links (/?arGarment=...&arColor=...)
  if (params.get('arGarment')) {
    return {
      ...base,
      secondaryView: 'studio',
    };
  }

  const trimmed = pathname.replace(/\/+$/, '') || '/';
  const parts = trimmed.split('/').filter(Boolean);

  if (parts.length === 0) {
    // Support legacy query-style product/search links if any exist
    const qProduct = params.get('product');
    if (qProduct) {
      return {
        ...base,
        secondaryView: 'product_detail',
        selectedProductId: qProduct,
      };
    }
    const qSearch = params.get('q');
    if (qSearch) {
      return {
        ...base,
        secondaryView: 'search',
        submittedSearch: qSearch,
      };
    }
    return base;
  }

  const head = parts[0].toLowerCase();

  if (head === 'product' && parts[1]) {
    return {
      ...base,
      secondaryView: 'product_detail',
      selectedProductId: safeDecode(parts[1]),
    };
  }

  if (head === 'category' && parts[1]) {
    const rawCat = safeDecode(parts[1]);
    return {
      ...base,
      activeTab: 'categories',
      secondaryView: 'category_detail',
      selectedCategoryId: VALID_CATEGORY_IDS.has(rawCat)
        ? (rawCat as MarketplaceCategoryId)
        : DEFAULT_CATEGORY,
    };
  }

  if (head === 'search') {
    return {
      ...base,
      secondaryView: 'search',
      submittedSearch: (params.get('q') ?? '').trim(),
    };
  }

  if (head === 'studio') {
    return { ...base, secondaryView: 'studio' };
  }

  if (head === 'checkout') {
    return { ...base, secondaryView: 'checkout' };
  }

  if (head === 'help') {
    return { ...base, secondaryView: 'help' };
  }

  if (head === 'admin') {
    return { ...base, secondaryView: 'admin' };
  }

  if (head === 'sign-in' || head === 'login' || head === 'auth') {
    return { ...base, secondaryView: 'welcome_auth' };
  }

  if (VALID_TABS.includes(head as MarketplaceTab)) {
    return {
      ...base,
      activeTab: head as MarketplaceTab,
      secondaryView: 'none',
    };
  }

  return base;
}

export function buildShopUrl(state: ShopRouteState, currentSearch = ''): string {
  switch (state.secondaryView) {
    case 'product_detail':
      if (state.selectedProductId) {
        return `/product/${encodeURIComponent(state.selectedProductId)}`;
      }
      return '/';
    case 'category_detail':
      return `/category/${encodeURIComponent(state.selectedCategoryId)}`;
    case 'search': {
      const q = state.submittedSearch.trim();
      return q ? `/search?q=${encodeURIComponent(q)}` : '/search';
    }
    case 'studio': {
      // Preserve ?arGarment=... query string when entering Studio via QR handoff
      if (currentSearch && /arGarment=/.test(currentSearch)) {
        const cleanSearch = currentSearch.startsWith('?') ? currentSearch : `?${currentSearch}`;
        return `/studio${cleanSearch}`;
      }
      return '/studio';
    }
    case 'checkout':
      return '/checkout';
    case 'help':
      return '/help';
    case 'admin':
      return '/admin';
    case 'welcome_auth':
      return '/sign-in';
    case 'none':
    default:
      return state.activeTab === 'home' ? '/' : `/${state.activeTab}`;
  }
}

export function shouldSkipIntroForLocation(pathname: string, search: string): boolean {
  if (/autostart=1|arGarment=/.test(search)) return true;
  const trimmed = pathname.replace(/\/+$/, '') || '/';
  return trimmed !== '/';
}
