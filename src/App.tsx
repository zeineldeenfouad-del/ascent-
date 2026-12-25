import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { AnimatedIntro } from './components/AnimatedIntro';
import { HomePage } from './components/marketplace/HomePage';
import { MarketplaceShell } from './components/marketplace/MarketplaceShell';
import { QuickOptionPickerModal } from './components/marketplace/QuickOptionPickerModal';
import { attachMarketplaceMedia } from './components/marketplace/marketplaceMedia';

const Catalog40Modal = lazy(() =>
  import('./components/Catalog40Modal').then((m) => ({ default: m.Catalog40Modal })),
);
const Catalog3DMockupModal = lazy(() =>
  import('./components/Catalog3DMockupModal').then((m) => ({ default: m.Catalog3DMockupModal })),
);
const SavedLooksModal = lazy(() =>
  import('./components/SavedLooksModal').then((m) => ({ default: m.SavedLooksModal })),
);
const SizeGuideModal = lazy(() =>
  import('./components/SizeGuideModal').then((m) => ({ default: m.SizeGuideModal })),
);
const StudioView = lazy(() =>
  import('./components/StudioView').then((m) => ({ default: m.StudioView })),
);
const AccountDashboard = lazy(() =>
  import('./components/marketplace/AccountDashboard').then((m) => ({ default: m.AccountDashboard })),
);
const AdminDashboard = lazy(() =>
  import('./components/marketplace/AdminDashboard').then((m) => ({ default: m.AdminDashboard })),
);
const AiAssistantDrawer = lazy(() =>
  import('./components/marketplace/AiAssistantDrawer').then((m) => ({ default: m.AiAssistantDrawer })),
);
const CartDrawer = lazy(() =>
  import('./components/marketplace/CartCheckoutFlow').then((m) => ({ default: m.CartDrawer })),
);
const CheckoutFlow = lazy(() =>
  import('./components/marketplace/CartCheckoutFlow').then((m) => ({ default: m.CheckoutFlow })),
);
const CategoriesPage = lazy(() =>
  import('./components/marketplace/DiscoveryPages').then((m) => ({ default: m.CategoriesPage })),
);
const CategoryDetailView = lazy(() =>
  import('./components/marketplace/DiscoveryPages').then((m) => ({ default: m.CategoryDetailView })),
);
const CustomerFavoritesPage = lazy(() =>
  import('./components/marketplace/DiscoveryPages').then((m) => ({ default: m.CustomerFavoritesPage })),
);
const RisingProductsPage = lazy(() =>
  import('./components/marketplace/DiscoveryPages').then((m) => ({ default: m.RisingProductsPage })),
);
const TrendingNowPage = lazy(() =>
  import('./components/marketplace/DiscoveryPages').then((m) => ({ default: m.TrendingNowPage })),
);
const HelpCenterPage = lazy(() =>
  import('./components/marketplace/HelpCenterPage').then((m) => ({ default: m.HelpCenterPage })),
);
const ProductDetailPage = lazy(() =>
  import('./components/marketplace/ProductDetailPage').then((m) => ({ default: m.ProductDetailPage })),
);
const SearchPage = lazy(() =>
  import('./components/marketplace/SearchPage').then((m) => ({ default: m.SearchPage })),
);
const WelcomeAuthScreen = lazy(() =>
  import('./components/marketplace/WelcomeAuthScreen').then((m) => ({ default: m.WelcomeAuthScreen })),
);
import {
  GRAPHIC_DESIGNS,
  clearPrivateUploadedGalleryEntries,
  formatDesignLabel,
  padDesignNumber,
  resolveDesignForColor,
  type UnifiedCatalogSpec,
} from './data/designs';
import { clearPrivateDesignCache } from './lib/userDesignsApi';
import {
  deleteSavedLookApi,
  fetchOrdersFromBackend,
  fetchSavedLooksApi,
  persistOrderToBackend,
  saveLookToBackendApi,
} from './lib/backendApi';
import { deliveryCharges, type OrderLineInput } from './lib/orderPricing';
import { prepareOrderLinesWithArtwork, type EnrichedOrderLineInput } from './lib/orderSnapshotPrep';
import { resolveSelectedSize } from './lib/cartSelection';
import {
  countUnifiedCartItems,
  mergeLegacyStudioCartIntoMarketplaceCart,
  removeUnifiedCartItem,
  updateUnifiedCartItemQuantity,
} from './lib/unifiedCart';
import {
  buildShopUrl,
  createDefaultShopRoute,
  parseShopUrl,
  shouldSkipIntroForLocation,
  type ShopRouteState,
} from './lib/shopRouter';
import {
  createDefaultListFilterMemory,
  getCategoryFilterState,
  getSavedScrollPosition,
  popReturnSnapshot,
  pushReturnSnapshot,
  saveScrollPosition,
  updateCategoryFilterState,
  type ListFilterMemory,
  type ReturnSnapshot,
} from './lib/navigationRestore';
import {
  auth,
  createOrderInFirestore,
  deleteCartItemFromFirestore,
  deleteLookFromFirestore,
  fetchAllOrdersForOwner,
  fetchLooksFromFirestore,
  fetchOrdersFromFirestore,
  fetchUserProfile,
  isValidEmailFormat,
  loginWithEmailPassword,
  loginWithGoogle,
  logoutUser,
  readLocalAllOrders,
  recordInboxEmail,
  recordOrderInOwnerDirectory,
  registerLocalCredential,
  registerWithEmailPassword,
  saveLookToFirestore,
  saveUserProfile,
  syncCartItemToFirestore,
  updateCartItemQtyInFirestore,
  verifyLocalCredential,
} from './lib/firebase';
import {
  DEFAULT_STORE_COUNTRY,
  DEFAULT_STORE_CURRENCY,
  formatI18nTemplate,
  getLocaleDir,
  getTranslations,
  resolveStoreCountry,
  resolveStoreCurrency,
} from './lib/i18n';
import {
  localizeGarmentLabel,
  localizeProductTitle,
} from './lib/catalogLocalization';
import { getDefaultCustomerGovernorate } from './lib/deliveryPromise';
import type { EvaluatedActiveEvent } from './lib/events';
import {
  getPrintTechnique,
  type PrintTechniqueId,
} from './lib/printTechniques';
import { defaultPrintZonesForGarment } from './lib/garmentManifest';
import { normalizedToPhysicalPlacement } from './lib/printCoordinates';
import { buildFullMarketplaceCatalog } from './lib/marketplace';
import {
  fetchFxRatesApi,
  fetchMarketplaceProducts,
  fetchNotificationsApi,
  fetchOrderMetaMapApi,
  fetchPublicSettingsApi,
  fetchReviewsApi,
  fetchRewardsApi,
  fetchTicketsApi,
  fetchWishlistsApi,
  markNotificationReadApi,
  recordAnalyticsEventApi,
  updateWishlistApi,
} from './lib/marketplaceApi';
import { buildGarmentPriceOverrides } from './lib/adminPricing';
import { MAX_ITEM_QUANTITY, priceStudioPiece, scaleToSizeTier } from './lib/pricing';
import {
  isAuthorizedAdminEmail,
  type CountryCode,
  type CouponSpec,
  type CurrencyCode,
  type FxRateSnapshot,
  type LanguageConfig,
  type LocaleCode,
  type MarketplaceCartItem,
  type MarketplaceCategoryId,
  type MarketplaceProduct,
  type MarketplaceTab,
  type MarketplaceUserProfile,
  type NotificationItem,
  type PlatformSettings,
  type ReviewRecord,
  type RewardTransaction,
  type SecondaryView,
  type SupportTicket,
  type ThemeMode,
  type WishlistCollection,
} from './types/marketplace';
import type { MarketplaceOrderMeta } from '../server/marketplaceStore';
import {
  GARMENT_CATALOG,
  getPrintableSidesForGarment,
  getValidSizeForGarment,
  isJerseyOnlyGarment,
  OWNER_WHATSAPP_DISPLAY,
  resolveEditionForToneHex,
  sanitizeLayersForGarment,
  VALID_GARMENT_TYPES,
  type CartItem,
  type EmailMessage,
  type GarmentColor,
  type GarmentSize,
  type GarmentType,
  type Gender,
  type OrderRecord,
  type PaymentMethod,
  type PlacedDesign,
  type SavedLookRecord,
  type StudioConfig,
  type UserAccount,
} from './types/studio';

const CART_STORAGE_KEY = 'ascent_shop_cart_v1';
const LOCAL_ACCOUNT_KEY = 'ascent_shop_local_account_v1';
const LOCAL_ORDERS_KEY = 'ascent_shop_local_orders_v1';
const LOCAL_LOOKS_KEY = 'ascent_shop_saved_looks_v1';

const MP_PROFILE_KEY = 'ascent_mp_profile_v1';
const MP_REGION_OVERRIDE_KEY = 'ascent_mp_region_override_v1';
const MP_CART_KEY = 'ascent_mp_cart_v1';
const MP_SAVED_LATER_KEY = 'ascent_mp_saved_later_v1';
const MP_QUICK_WISH_KEY = 'ascent_mp_quick_wish_v1';
const MP_RECENT_VIEWS_KEY = 'ascent_mp_recent_views_v1';
const MP_RECENT_SEARCHES_KEY = 'ascent_mp_recent_searches_v1';

interface RegionOverrideFlags {
  country?: boolean;
  currency?: boolean;
}

const DEFAULT_SETTINGS: PlatformSettings = {
  globalShippingUsd: 7,
  freeShippingThresholdUsd: 100,
  codEnabledCountries: ['IQ', 'AE', 'SA', 'TR'],
  onlinePaymentsMode: 'unconfigured_sandbox',
  maintenanceBanner: '',
  taxRatePercent: 0,
  defaultCountry: DEFAULT_STORE_COUNTRY,
  defaultCurrency: DEFAULT_STORE_CURRENCY,
};

function createDefaultProfile(): MarketplaceUserProfile {
  return {
    firstName: '',
    lastName: '',
    username: '',
    country: DEFAULT_STORE_COUNTRY,
    language: 'en',
    currency: DEFAULT_STORE_CURRENCY,
    theme: 'light',
    twoFactorEnabled: false,
    marketingOptIn: false,
    dataSharingOptIn: false,
    referralCode: `ASC-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
    addresses: [],
    paymentMethods: [],
    notificationPrefs: {
      orders: true,
      shipping: true,
      promotions: true,
      priceDrops: true,
      wishlistAlerts: true,
      sellerMessages: true,
      securityAlerts: true,
    },
  };
}

function readJsonStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function sanitizePhoneForFirestore(raw: string): string {
  const cleaned = raw.replace(/[^\d+]/g, '');
  if (/^\+?\d{7,15}$/.test(cleaned)) return cleaned;
  const digits = cleaned.replace(/\D/g, '');
  if (digits.length >= 7) return digits.slice(0, 15);
  return '0000000';
}

function mapLegacyGarment(rawGarment: unknown): GarmentType {
  if (rawGarment === 'street_tee') return 'shirt';
  if (
    typeof rawGarment === 'string' &&
    VALID_GARMENT_TYPES.includes(rawGarment as GarmentType)
  ) {
    return rawGarment as GarmentType;
  }
  return 'tshirt';
}

function migrateLegacyCartItem(item: CartItem): CartItem {
  const cfg = item.config as StudioConfig & {
    garment: string;
    frontDesign?: PlacedDesign | null;
    backDesign?: PlacedDesign | null;
  };
  const normalizedGarment = mapLegacyGarment(cfg.garment);
  let nextConfig: StudioConfig;

  if (Array.isArray(cfg.layers)) {
    const sanitizedLayers = sanitizeLayersForGarment(normalizedGarment, cfg.layers);
    nextConfig = {
      garment: normalizedGarment,
      color: cfg.color === 'white' ? 'white' : 'black',
      fabricToneHex: cfg.fabricToneHex,
      size: getValidSizeForGarment(normalizedGarment, cfg.size || 'M'),
      activeSide: getPrintableSidesForGarment(normalizedGarment).includes(cfg.activeSide)
        ? cfg.activeSide
        : 'front',
      layers: sanitizedLayers,
      selectedLayerId:
        sanitizedLayers.some((l) => l.id === cfg.selectedLayerId)
          ? cfg.selectedLayerId ?? null
          : sanitizedLayers[0]?.id ?? null,
    };
  } else {
    const migratedLayers: PlacedDesign[] = [];
    if (cfg.frontDesign) {
      migratedLayers.push({
        ...cfg.frontDesign,
        id: cfg.frontDesign.id || 'migrated_front',
        side: 'front',
        removeBg: cfg.frontDesign.removeBg !== false,
      });
    }
    if (cfg.backDesign) {
      migratedLayers.push({
        ...cfg.backDesign,
        id: cfg.backDesign.id || 'migrated_back',
        side: 'back',
        removeBg: cfg.backDesign.removeBg !== false,
      });
    }
    nextConfig = {
      garment: normalizedGarment,
      color: cfg.color === 'white' ? 'white' : 'black',
      fabricToneHex: cfg.fabricToneHex,
      size: getValidSizeForGarment(normalizedGarment, cfg.size || 'M'),
      activeSide: cfg.activeSide || 'front',
      layers: migratedLayers,
      selectedLayerId: migratedLayers[0]?.id ?? null,
    };
  }

  const { printSurchargeUsd, ...breakdown } = priceStudioPiece(nextConfig);

  return {
    ...item,
    config: nextConfig,
    unitPrice: breakdown.unitPrice,
    basePrice: breakdown.basePrice,
    designsTotal: breakdown.designsTotal,
    namesTotal: breakdown.namesTotal,
    customizationTotal: breakdown.customizationTotal,
    printSurchargeUsd,
    pricingBreakdown: breakdown,
  };
}

function formatAuthError(err: unknown, locale: LocaleCode = 'en'): { code: string; message: string } {
  const t = getTranslations(locale);
  const raw = err instanceof Error ? err.message : String(err);
  const objCode =
    err && typeof err === 'object' && 'code' in err && typeof (err as { code?: unknown }).code === 'string'
      ? (err as { code: string }).code
      : '';
  const codeMatch = raw.match(/\((auth\/[^)]+)\)/);
  const code = objCode.startsWith('auth/') ? objCode : codeMatch ? codeMatch[1] : '';
  const host = typeof window !== 'undefined' ? window.location.hostname : '';
  switch (code) {
    case 'auth/email-already-in-use':
      return { code, message: t.authEmailExistsError };
    case 'auth/invalid-email':
      return { code, message: t.authValidEmailError };
    case 'auth/weak-password':
      return { code, message: t.authWeakPasswordError };
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
      return { code, message: t.authWrongPasswordError };
    case 'auth/user-not-found':
      return { code, message: t.authUserNotFoundError };
    case 'auth/popup-closed-by-user':
      return { code, message: t.authPopupClosedError };
    case 'auth/popup-blocked':
      return { code, message: t.authPopupBlockedError };
    case 'auth/cancelled-popup-request':
      return { code, message: t.authPopupClosedError };
    case 'auth/unauthorized-domain':
      return {
        code,
        message:
          locale === 'en'
            ? `This domain${host ? ` (${host})` : ''} is not authorized for Google Sign-In in Firebase Console → Authentication → Settings → Authorized domains.`
            : t.authGoogleFailedError,
      };
    case 'auth/operation-not-allowed':
      return {
        code,
        message:
          locale === 'en'
            ? 'Google Sign-In is disabled in Firebase Console → Authentication → Sign-in method. Enable the Google provider and try again.'
            : t.authGoogleFailedError,
      };
    case 'auth/account-exists-with-different-credential':
      return {
        code,
        message: t.authEmailExistsError,
      };
    case 'auth/network-request-failed':
      return { code, message: t.authNetworkError };
    case 'auth/web-storage-unsupported':
    case 'auth/missing-initial-state':
      return {
        code,
        message: t.authGoogleFailedError,
      };
    default:
      return { code, message: locale === 'en' ? raw || t.authGenericError : t.authGenericError };
  }
}

export default function App() {
  const initialRoute = useMemo(
    () =>
      typeof window !== 'undefined'
        ? parseShopUrl(window.location.pathname, window.location.search)
        : createDefaultShopRoute(),
    [],
  );

  const [showIntro, setShowIntro] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? !shouldSkipIntroForLocation(window.location.pathname, window.location.search)
      : true,
  );

  // Navigation state (synced with browser URL & Back/Forward history)
  const [activeTab, setActiveTab] = useState<MarketplaceTab>(initialRoute.activeTab);
  const [secondaryView, setSecondaryView] = useState<SecondaryView>(initialRoute.secondaryView);
  const openArOnStart = useRef(false);
  const [selectedCategoryId, setSelectedCategoryId] = useState<MarketplaceCategoryId>(
    initialRoute.selectedCategoryId,
  );
  const [selectedProductId, setSelectedProductId] = useState<string | null>(
    initialRoute.selectedProductId,
  );
  const [searchQuery, setSearchQuery] = useState(initialRoute.submittedSearch);
  const [submittedSearch, setSubmittedSearch] = useState(initialRoute.submittedSearch);
  const [listFilters, setListFilters] = useState<ListFilterMemory>(createDefaultListFilterMemory);
  const skipNextHistoryPushRef = useRef(true);
  const returnStackRef = useRef<ReturnSnapshot[]>([]);
  const scrollPositionsRef = useRef<Map<string, number>>(new Map());
  const pendingScrollRestoreRef = useRef<number | null>(null);

  // Drawers & modals
  const [cartOpen, setCartOpen] = useState(false);
  const [aiDrawerOpen, setAiDrawerOpen] = useState(false);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [catalog3DOpen, setCatalog3DOpen] = useState(false);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [looksModalOpen, setLooksModalOpen] = useState(false);
  const [looksCapturePreview, setLooksCapturePreview] = useState('');
  const [savingLook, setSavingLook] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [quickOptionTarget, setQuickOptionTarget] = useState<{
    product: MarketplaceProduct;
    mode: 'cart' | 'buy_now';
    initialColor?: string;
    initialQuantity?: number;
  } | null>(null);

  // Checkout promo carry-over
  const [checkoutPromo, setCheckoutPromo] = useState<{ code?: string; discount?: number }>({});

  // Track explicit visitor country/currency overrides so non-overridden visitors follow Store Settings defaults (Iraq / IQD)
  const regionOverrideRef = useRef<RegionOverrideFlags>(
    readJsonStorage<RegionOverrideFlags>(MP_REGION_OVERRIDE_KEY, {}),
  );

  const markRegionOverride = useCallback((patch: RegionOverrideFlags) => {
    const next: RegionOverrideFlags = { ...regionOverrideRef.current, ...patch };
    regionOverrideRef.current = next;
    try {
      localStorage.setItem(MP_REGION_OVERRIDE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota
    }
  }, []);

  // Profile & preferences
  const [profile, setProfile] = useState<MarketplaceUserProfile>(() => {
    const stored = readJsonStorage<Partial<MarketplaceUserProfile>>(MP_PROFILE_KEY, {});
    const overrides = regionOverrideRef.current;
    return {
      ...createDefaultProfile(),
      ...stored,
      country: overrides.country
        ? resolveStoreCountry(stored.country)
        : DEFAULT_STORE_COUNTRY,
      currency: overrides.currency
        ? resolveStoreCurrency(stored.currency)
        : DEFAULT_STORE_CURRENCY,
      notificationPrefs: {
        ...createDefaultProfile().notificationPrefs,
        ...(stored.notificationPrefs ?? {}),
      },
    };
  });

  const applyStoreDefaultRegion = useCallback((nextSettings: PlatformSettings) => {
    const overrides = regionOverrideRef.current;
    const nextCountry = resolveStoreCountry(nextSettings.defaultCountry);
    const nextCurrency = resolveStoreCurrency(nextSettings.defaultCurrency);
    setProfile((prev) => {
      const targetCountry = overrides.country ? prev.country : nextCountry;
      const targetCurrency = overrides.currency ? prev.currency : nextCurrency;
      if (prev.country === targetCountry && prev.currency === targetCurrency) {
        return prev;
      }
      return {
        ...prev,
        country: targetCountry,
        currency: targetCurrency,
      };
    });
  }, []);

  // Marketplace data
  const [products, setProducts] = useState<MarketplaceProduct[]>(() =>
    attachMarketplaceMedia(buildFullMarketplaceCatalog()),
  );
  const [productsLoading, setProductsLoading] = useState(true);
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [settings, setSettings] = useState<PlatformSettings>(DEFAULT_SETTINGS);
  const [activeEvent, setActiveEvent] = useState<EvaluatedActiveEvent | null>(null);
  const [fxSnapshot, setFxSnapshot] = useState<FxRateSnapshot | null>(null);
  const [enabledLanguages, setEnabledLanguages] = useState<LanguageConfig[]>([]);
  const [liveCoupons, setLiveCoupons] = useState<CouponSpec[]>([]);
  const [wishlistCollections, setWishlistCollections] = useState<WishlistCollection[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [orderMetaMap, setOrderMetaMap] = useState<Record<string, MarketplaceOrderMeta>>({});
  const [rewards, setRewards] = useState<{
    balance: number;
    lifetimeEarned: number;
    transactions: RewardTransaction[];
  }>({ balance: 0, lifetimeEarned: 0, transactions: [] });

  // Single unified shopping cart (migrating any legacy Studio cart items without data loss)
  const [marketplaceCart, setMarketplaceCart] = useState<MarketplaceCartItem[]>(() => {
    const savedMp = readJsonStorage<MarketplaceCartItem[]>(MP_CART_KEY, []);
    const rawStudio = readJsonStorage<CartItem[]>(CART_STORAGE_KEY, []);
    const migratedStudio = rawStudio
      .map(migrateLegacyCartItem)
      .filter((item) => VALID_GARMENT_TYPES.includes(item.config?.garment));
    return mergeLegacyStudioCartIntoMarketplaceCart(savedMp, migratedStudio);
  });
  const [savedForLater, setSavedForLater] = useState<MarketplaceCartItem[]>(() =>
    readJsonStorage<MarketplaceCartItem[]>(MP_SAVED_LATER_KEY, []),
  );
  const [quickWishlistIds, setQuickWishlistIds] = useState<string[]>(() =>
    readJsonStorage<string[]>(MP_QUICK_WISH_KEY, []),
  );
  const [recentlyViewedIds, setRecentlyViewedIds] = useState<string[]>(() =>
    readJsonStorage<string[]>(MP_RECENT_VIEWS_KEY, []),
  );
  const [recentSearches, setRecentSearches] = useState<string[]>(() =>
    readJsonStorage<string[]>(MP_RECENT_SEARCHES_KEY, []),
  );

  // Preserved 3D Studio state
  const [studioConfig, setStudioConfig] = useState<StudioConfig>({
    garment: 'tshirt',
    color: 'black',
    fabricToneHex: '#15161A',
    size: 'M',
    activeSide: 'front',
    layers: [],
    selectedLayerId: null,
  });
  const [savedLooks, setSavedLooks] = useState<SavedLookRecord[]>(() =>
    readJsonStorage<SavedLookRecord[]>(LOCAL_LOOKS_KEY, []),
  );

  // Account & Orders
  const [account, setAccount] = useState<UserAccount | null>(() =>
    readJsonStorage<UserAccount | null>(LOCAL_ACCOUNT_KEY, null),
  );
  const [orders, setOrders] = useState<OrderRecord[]>(() =>
    readJsonStorage<OrderRecord[]>(LOCAL_ORDERS_KEY, []),
  );
  const [allCustomerOrders, setAllCustomerOrders] = useState<OrderRecord[]>(() =>
    readLocalAllOrders(),
  );

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = window.setTimeout(() => setToastMsg(null), 3200);
    return () => window.clearTimeout(t);
  }, [toastMsg]);

  // Apply Tailwind v4 dark mode & RTL direction on <html>
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', profile.theme === 'dark');
    root.dir = getLocaleDir(profile.language);
    root.lang = profile.language;
  }, [profile.theme, profile.language]);

  // Persist localStorage keys
  useEffect(() => {
    try {
      localStorage.setItem(MP_PROFILE_KEY, JSON.stringify(profile));
    } catch {
      // Ignore quota
    }
  }, [profile]);

  // Handle mobile WebAR QR handoff query params (?arGarment=...&arColor=...)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const arGarment = params.get('arGarment');
    const arColor = params.get('arColor');
    if (arGarment && VALID_GARMENT_TYPES.includes(arGarment as GarmentType)) {
      const nextGarment = arGarment as GarmentType;
      const isHex = arColor ? /^#[0-9a-fA-F]{6}$/.test(arColor) : false;
      const isWhite = arColor === 'white' || (isHex && arColor!.toLowerCase().startsWith('#f'));
      setStudioConfig((prev) => ({
        ...prev,
        garment: nextGarment,
        color: isWhite ? 'white' : 'black',
        ...(isHex ? { fabricToneHex: arColor! } : {}),
      }));
      openArOnStart.current = true;
      setSecondaryView('studio');
    }
  }, []);

  // The link opens AR once; coming back to the studio later doesn't
  useEffect(() => {
    if (secondaryView === 'studio') openArOnStart.current = false;
  }, [secondaryView]);

  // Take manual scroll restoration so Back/Forward and in-app Back restore exact scrollY reliably
  useEffect(() => {
    if (typeof window === 'undefined' || !('scrollRestoration' in window.history)) return;
    const prev = window.history.scrollRestoration;
    window.history.scrollRestoration = 'manual';
    return () => {
      window.history.scrollRestoration = prev;
    };
  }, []);

  // Keep browser address bar in sync with active page (supports refresh, copied links, Back/Forward)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const nextUrl = buildShopUrl(
      {
        activeTab,
        secondaryView,
        selectedCategoryId,
        selectedProductId,
        submittedSearch,
      },
      window.location.search,
    );
    const currentUrl = `${window.location.pathname}${window.location.search}`;
    if (skipNextHistoryPushRef.current) {
      skipNextHistoryPushRef.current = false;
      if (nextUrl !== currentUrl) {
        window.history.replaceState({ shopRoute: true }, '', nextUrl);
      }
      return;
    }
    if (nextUrl !== currentUrl) {
      window.history.pushState({ shopRoute: true }, '', nextUrl);
    }
  }, [activeTab, secondaryView, selectedCategoryId, selectedProductId, submittedSearch]);

  // Restore saved scroll position after a Back/Forward or "Back to store" transition renders
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const targetY = pendingScrollRestoreRef.current;
    if (targetY === null) return;
    pendingScrollRestoreRef.current = null;
    let frame2 = 0;
    const frame1 = window.requestAnimationFrame(() => {
      frame2 = window.requestAnimationFrame(() => {
        window.scrollTo({ top: targetY, behavior: 'auto' });
      });
    });
    return () => {
      window.cancelAnimationFrame(frame1);
      if (frame2) window.cancelAnimationFrame(frame2);
    };
  }, [activeTab, secondaryView, selectedCategoryId, selectedProductId, submittedSearch]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handlePopState = () => {
      const parsed = parseShopUrl(window.location.pathname, window.location.search);
      const targetKey = buildShopUrl(parsed);
      if (pendingScrollRestoreRef.current === null) {
        const savedY = getSavedScrollPosition(scrollPositionsRef.current, targetKey);
        if (savedY !== null) {
          pendingScrollRestoreRef.current = savedY;
        }
      }
      // Keep returnStack aligned when user navigates back with the browser Back button
      const top = returnStackRef.current[returnStackRef.current.length - 1];
      if (top && top.routeKey === targetKey) {
        returnStackRef.current = popReturnSnapshot(returnStackRef.current).nextStack;
      }
      skipNextHistoryPushRef.current = true;
      setActiveTab(parsed.activeTab);
      setSecondaryView(parsed.secondaryView);
      setSelectedCategoryId(parsed.selectedCategoryId);
      setSelectedProductId(parsed.selectedProductId);
      setSubmittedSearch(parsed.submittedSearch);
      setSearchQuery(parsed.submittedSearch);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(MP_CART_KEY, JSON.stringify(marketplaceCart));
      // Clear legacy separate studio cart key once persisted in the unified cart
      if (localStorage.getItem(CART_STORAGE_KEY) !== null) {
        localStorage.removeItem(CART_STORAGE_KEY);
      }
    } catch {
      // Ignore quota
    }
  }, [marketplaceCart]);

  useEffect(() => {
    try {
      localStorage.setItem(MP_SAVED_LATER_KEY, JSON.stringify(savedForLater));
    } catch {
      // Ignore quota
    }
  }, [savedForLater]);

  useEffect(() => {
    try {
      localStorage.setItem(MP_QUICK_WISH_KEY, JSON.stringify(quickWishlistIds));
    } catch {
      // Ignore quota
    }
  }, [quickWishlistIds]);

  useEffect(() => {
    try {
      localStorage.setItem(MP_RECENT_VIEWS_KEY, JSON.stringify(recentlyViewedIds));
    } catch {
      // Ignore quota
    }
  }, [recentlyViewedIds]);

  useEffect(() => {
    try {
      localStorage.setItem(MP_RECENT_SEARCHES_KEY, JSON.stringify(recentSearches));
    } catch {
      // Ignore quota
    }
  }, [recentSearches]);

  useEffect(() => {
    try {
      if (account?.isLocalFallback) {
        localStorage.setItem(LOCAL_ACCOUNT_KEY, JSON.stringify(account));
      } else if (!account) {
        localStorage.removeItem(LOCAL_ACCOUNT_KEY);
      }
    } catch {
      // Ignore quota
    }
  }, [account]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_ORDERS_KEY, JSON.stringify(orders));
    } catch {
      // Ignore quota
    }
  }, [orders]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_LOOKS_KEY, JSON.stringify(savedLooks));
    } catch {
      // Ignore quota
    }
  }, [savedLooks]);

  // Initial public catalog/reviews/settings hydration
  useEffect(() => {
    let active = true;
    setProductsLoading(true);
    Promise.all([
      fetchMarketplaceProducts().catch(() => null),
      fetchReviewsApi().catch(() => []),
      fetchPublicSettingsApi().catch(() => null),
    ]).then(([remoteProducts, remoteReviews, pubSettings]) => {
      if (!active) return;
      if (remoteProducts && remoteProducts.length > 0) {
        setProducts(attachMarketplaceMedia(remoteProducts));
      }
      setReviews(remoteReviews);
      if (pubSettings?.settings) {
        setSettings(pubSettings.settings);
        applyStoreDefaultRegion(pubSettings.settings);
      }
      if (pubSettings?.activeEvent !== undefined) {
        setActiveEvent(pubSettings.activeEvent ?? null);
      }
      if (pubSettings?.fx) {
        setFxSnapshot(pubSettings.fx);
      }
      if (Array.isArray(pubSettings?.languages)) {
        setEnabledLanguages(pubSettings.languages);
      }
      if (Array.isArray(pubSettings?.coupons)) {
        setLiveCoupons(pubSettings.coupons);
      }
      setProductsLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  // Load saved looks from backend
  useEffect(() => {
    let active = true;
    void fetchSavedLooksApi(account?.email).then((remoteLooks) => {
      if (!active || remoteLooks.length === 0) return;
      setSavedLooks((prev) => {
        const seen = new Set(remoteLooks.map((l) => l.id));
        return [...remoteLooks, ...prev.filter((l) => !seen.has(l.id))].sort(
          (a, b) => b.createdAt - a.createdAt,
        );
      });
    });
    return () => {
      active = false;
    };
  }, [account?.email]);

  const hydrateAuthenticatedMarketplaceData = useCallback(async (acc: UserAccount) => {
    const emailLower = acc.email.toLowerCase();
    const isAdmin = isAuthorizedAdminEmail(emailLower);

    const [fbOrders, fbLooks, backendOrders, wishlists, notifs, rewardData, ticketList, metaMap] =
      await Promise.all([
        acc.isLocalFallback ? Promise.resolve([]) : fetchOrdersFromFirestore(acc.uid).catch(() => []),
        acc.isLocalFallback ? Promise.resolve([]) : fetchLooksFromFirestore(acc.uid).catch(() => []),
        fetchOrdersFromBackend({ email: emailLower }).catch(() => null),
        fetchWishlistsApi().catch(() => []),
        fetchNotificationsApi().catch(() => []),
        fetchRewardsApi().catch(() => ({ balance: 0, lifetimeEarned: 0, transactions: [] })),
        fetchTicketsApi().catch(() => []),
        fetchOrderMetaMapApi().catch(() => ({})),
      ]);

    const mergedOrders = [...fbOrders];
    if (backendOrders) {
      const seenOrd = new Set(mergedOrders.map((o) => o.id));
      for (const bo of backendOrders) {
        if (!seenOrd.has(bo.id)) mergedOrders.push(bo);
      }
    }
    if (mergedOrders.length > 0) {
      setOrders(mergedOrders.sort((a, b) => b.createdAt - a.createdAt));
    }
    if (fbLooks.length > 0) {
      setSavedLooks((prev) => {
        const seen = new Set(fbLooks.map((l) => l.id));
        return [...fbLooks, ...prev.filter((l) => !seen.has(l.id))].sort(
          (a, b) => b.createdAt - a.createdAt,
        );
      });
    }
    setWishlistCollections(wishlists);
    setNotifications(notifs);
    setRewards(rewardData);
    setTickets(ticketList);
    setOrderMetaMap(metaMap);

    if (isAdmin) {
      const [masterOrders, backendOwnerOrders] = await Promise.all([
        acc.isLocalFallback ? Promise.resolve(readLocalAllOrders()) : fetchAllOrdersForOwner().catch(() => []),
        fetchOrdersFromBackend({ owner: true }).catch(() => null),
      ]);
      const seenAll = new Set(masterOrders.map((o) => o.id));
      const mergedAll = [...masterOrders];
      if (backendOwnerOrders) {
        for (const bo of backendOwnerOrders) {
          if (!seenAll.has(bo.id)) mergedAll.push(bo);
        }
      }
      setAllCustomerOrders(mergedAll.sort((a, b) => b.createdAt - a.createdAt));
    }
  }, []);

  const lastAuthUidRef = useRef<string | null>(null);

  // Firebase Auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        if (lastAuthUidRef.current) {
          clearPrivateDesignCache();
          clearPrivateUploadedGalleryEntries();
          lastAuthUidRef.current = null;
        }
        return;
      }
      if (lastAuthUidRef.current && lastAuthUidRef.current !== fbUser.uid) {
        clearPrivateDesignCache();
        clearPrivateUploadedGalleryEntries();
      }
      lastAuthUidRef.current = fbUser.uid;
      let fbProfile: Awaited<ReturnType<typeof fetchUserProfile>> = null;
      try {
        fbProfile = await fetchUserProfile(fbUser.uid);
      } catch (err) {
        console.warn('Firestore profile lookup skipped (using verified Firebase Auth session):', err);
      }
      const emailLower = (fbProfile?.email || fbUser.email || '').trim().toLowerCase();
      const hasVerifiedGoogle =
        fbUser.emailVerified ||
        fbUser.providerData.some((p) => p.providerId === 'google.com' && Boolean(p.email));
      const hydratedAccount: UserAccount = {
        uid: fbUser.uid,
        email: emailLower,
        displayName: fbProfile?.displayName || fbUser.displayName || emailLower.split('@')[0] || 'Ascent Member',
        gender: fbProfile?.gender ?? 'male',
        phone: fbProfile?.phone,
        phoneVerified: fbProfile?.phoneVerified,
        emailVerified: hasVerifiedGoogle,
        isLocalFallback: false,
      };
      setAccount(hydratedAccount);
      setProfile((prev) => {
        const parts = hydratedAccount.displayName.split(' ');
        return {
          ...prev,
          firstName: prev.firstName || parts[0] || '',
          lastName: prev.lastName || parts.slice(1).join(' ') || '',
          username: prev.username || emailLower.split('@')[0] || '',
        };
      });
      try {
        await hydrateAuthenticatedMarketplaceData(hydratedAccount);
      } catch (err) {
        console.warn('Marketplace hydration partially skipped:', err);
      }
    });
    return () => unsubscribe();
  }, [hydrateAuthenticatedMarketplaceData]);

  // Derived sets & counts
  const wishlistIds = useMemo(() => {
    const set = new Set(quickWishlistIds);
    for (const col of wishlistCollections) {
      for (const pid of col.productIds) set.add(pid);
    }
    return set;
  }, [quickWishlistIds, wishlistCollections]);

  const totalCartCount = useMemo(
    () => countUnifiedCartItems(marketplaceCart),
    [marketplaceCart],
  );

  const activeProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId) ?? products[0] ?? null,
    [products, selectedProductId],
  );

  const garmentPriceOverrides = useMemo(
    () => buildGarmentPriceOverrides(products),
    [products],
  );

  const isAdmin = Boolean(account && isAuthorizedAdminEmail(account.email));

  // Navigation handlers
  const getCurrentRouteState = (): ShopRouteState => ({
    activeTab,
    secondaryView,
    selectedCategoryId,
    selectedProductId,
    submittedSearch,
  });

  const rememberCurrentScroll = () => {
    if (typeof window === 'undefined') return;
    const currentKey = buildShopUrl(getCurrentRouteState());
    scrollPositionsRef.current = saveScrollPosition(
      scrollPositionsRef.current,
      currentKey,
      window.scrollY,
    );
  };

  const scrollTopSmooth = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectTab = (tab: MarketplaceTab) => {
    rememberCurrentScroll();
    setActiveTab(tab);
    setSecondaryView('none');
    scrollTopSmooth();
  };

  const handleOpenSecondary = (view: SecondaryView) => {
    rememberCurrentScroll();
    setSecondaryView(view);
    if (view !== 'studio') scrollTopSmooth();
  };

  const handleOpenCategory = (categoryId: MarketplaceCategoryId) => {
    rememberCurrentScroll();
    setSelectedCategoryId(categoryId);
    setSecondaryView('category_detail');
    scrollTopSmooth();
  };

  const handleSubmitSearch = (q: string) => {
    rememberCurrentScroll();
    const trimmed = q.trim();
    setSearchQuery(trimmed);
    setSubmittedSearch(trimmed);
    setSecondaryView('search');
    if (trimmed) {
      setRecentSearches((prev) => [trimmed, ...prev.filter((s) => s.toLowerCase() !== trimmed.toLowerCase())].slice(0, 8));
      void recordAnalyticsEventApi({
        type: 'search',
        query: trimmed,
        userUid: account?.uid,
      });
    }
    scrollTopSmooth();
  };

  const handleViewProduct = (product: MarketplaceProduct) => {
    const currentRoute = getCurrentRouteState();
    const currentKey = buildShopUrl(currentRoute);
    const currentY = typeof window !== 'undefined' ? window.scrollY : 0;
    scrollPositionsRef.current = saveScrollPosition(
      scrollPositionsRef.current,
      currentKey,
      currentY,
    );
    const nextKey = buildShopUrl({
      ...currentRoute,
      secondaryView: 'product_detail',
      selectedProductId: product.id,
    });
    if (currentKey !== nextKey) {
      returnStackRef.current = pushReturnSnapshot(returnStackRef.current, {
        route: currentRoute,
        scrollY: currentY,
        routeKey: currentKey,
        pushedHistory: true,
      });
    }
    setSelectedProductId(product.id);
    setSecondaryView('product_detail');
    setRecentlyViewedIds((prev) => [product.id, ...prev.filter((id) => id !== product.id)].slice(0, 12));
    void recordAnalyticsEventApi({
      type: 'view',
      productId: product.id,
      categoryId: product.primaryCategory,
      userUid: account?.uid,
    });
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  };

  const handleBackFromProduct = () => {
    const { entry, nextStack } = popReturnSnapshot(returnStackRef.current);
    returnStackRef.current = nextStack;
    if (entry) {
      pendingScrollRestoreRef.current = entry.scrollY;
      if (entry.pushedHistory && typeof window !== 'undefined') {
        window.history.back();
        return;
      }
      setActiveTab(entry.route.activeTab);
      setSecondaryView(entry.route.secondaryView);
      setSelectedCategoryId(entry.route.selectedCategoryId);
      setSelectedProductId(entry.route.selectedProductId);
      setSubmittedSearch(entry.route.submittedSearch);
      setSearchQuery(entry.route.submittedSearch);
      return;
    }
    setSecondaryView('none');
    scrollTopSmooth();
  };

  const handleAddMarketplaceItem = (
    product: MarketplaceProduct,
    options?: { size?: string; color?: string; quantity?: number },
  ): boolean => {
    if (product.availability === 'out_of_stock' || product.stockQty === 0) {
      return false;
    }
    const sizeResolution = resolveSelectedSize(product, options?.size);
    if (!sizeResolution.ok) {
      setQuickOptionTarget({
        product,
        mode: 'cart',
        initialColor: options?.color,
        initialQuantity: options?.quantity,
      });
      return false;
    }
    const selectedSize = sizeResolution.size;
    const selectedColor = options?.color ?? product.colors[0];
    const addQty = Math.min(MAX_ITEM_QUANTITY, Math.max(1, Math.round(Number(options?.quantity) || 1)));
    const matchKey = `${product.id}__${selectedSize ?? ''}__${selectedColor ?? ''}`;

    setMarketplaceCart((prev) => {
      const existingIdx = prev.findIndex(
        (it) =>
          !it.customizationMeta &&
          `${it.productId}__${it.selectedSize ?? ''}__${it.selectedColor ?? ''}` === matchKey,
      );
      if (existingIdx !== -1) {
        return prev.map((it, idx) =>
          idx === existingIdx
            ? { ...it, quantity: Math.min(MAX_ITEM_QUANTITY, it.quantity + addQty) }
            : it,
        );
      }
      const nextItem: MarketplaceCartItem = {
        id: `mp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        productId: product.id,
        title: product.title,
        brand: product.brand,
        price: product.price,
        previousPrice: product.previousPrice,
        quantity: addQty,
        selectedSize,
        selectedColor,
        imageUrl: product.images[0],
        garmentType: product.garmentType,
        sellerId: product.sellerId,
        sellerName: product.sellerName,
        addedAt: Date.now(),
      };
      return [nextItem, ...prev];
    });

    void recordAnalyticsEventApi({
      type: 'cart_add',
      productId: product.id,
      categoryId: product.primaryCategory,
      userUid: account?.uid,
    });
    showToast(
      formatI18nTemplate(getTranslations(profile.language).addedToCartToast, {
        qty: addQty > 1 ? `${addQty}× ` : '',
        title: localizeProductTitle(product, profile.language),
      }),
    );
    return true;
  };

  const handleBuyNow = (
    product: MarketplaceProduct,
    options?: { size?: string; color?: string; quantity?: number },
  ) => {
    if (product.availability === 'out_of_stock' || product.stockQty === 0) {
      return;
    }
    const sizeResolution = resolveSelectedSize(product, options?.size);
    if (!sizeResolution.ok) {
      setQuickOptionTarget({
        product,
        mode: 'buy_now',
        initialColor: options?.color,
        initialQuantity: options?.quantity,
      });
      return;
    }
    const added = handleAddMarketplaceItem(product, {
      ...options,
      size: sizeResolution.size,
    });
    if (!added) return;
    setCheckoutPromo({});
    setSecondaryView('checkout');
    scrollTopSmooth();
  };

  const handleToggleWishlist = async (product: MarketplaceProduct, collectionId?: string) => {
    if (collectionId && account) {
      const col = wishlistCollections.find((c) => c.id === collectionId);
      if (col) {
        const exists = col.productIds.includes(product.id);
        const nextIds = exists
          ? col.productIds.filter((id) => id !== product.id)
          : [...col.productIds, product.id];
        try {
          const updated = await updateWishlistApi(col.id, { productIds: nextIds });
          setWishlistCollections((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
          const tLoc = getTranslations(profile.language);
          showToast(
            formatI18nTemplate(
              exists ? tLoc.removedFromCollectionToast : tLoc.savedToCollectionToast,
              { name: col.name },
            ),
          );
          return;
        } catch {
          // Fall through to local quick toggle
        }
      }
    }

    const adding = !quickWishlistIds.includes(product.id);
    setQuickWishlistIds((prev) =>
      adding ? [product.id, ...prev] : prev.filter((id) => id !== product.id),
    );
    const tLoc = getTranslations(profile.language);
    const localizedTitle = localizeProductTitle(product, profile.language);
    if (adding) {
      void recordAnalyticsEventApi({
        type: 'wishlist_add',
        productId: product.id,
        categoryId: product.primaryCategory,
        userUid: account?.uid,
      });
      showToast(formatI18nTemplate(tLoc.savedToWishlistToast, { title: localizedTitle }));
    } else {
      showToast(formatI18nTemplate(tLoc.removedFromWishlistToast, { title: localizedTitle }));
    }
  };

  const handleCustomizeProduct = (product: MarketplaceProduct) => {
    const targetGarment: GarmentType =
      product.garmentType && VALID_GARMENT_TYPES.includes(product.garmentType)
        ? product.garmentType
        : 'tshirt';
    const targetColor: GarmentColor = product.garmentColor === 'white' ? 'white' : 'black';
    const targetTone = targetColor === 'white' ? '#F1F5F9' : '#15161A';
    const validSides = getPrintableSidesForGarment(targetGarment);

    setStudioConfig((prev) => {
      const switchedGarment = prev.garment !== targetGarment;
      const sanitizedLayers = switchedGarment
        ? []
        : sanitizeLayersForGarment(
            targetGarment,
            prev.layers.map((layer) => ({
              ...layer,
              designId: resolveDesignForColor(layer.designId, targetColor),
              removeBg: layer.removeBg !== false,
            })),
          );
      return {
        ...prev,
        garment: targetGarment,
        color: targetColor,
        fabricToneHex: targetTone,
        size: getValidSizeForGarment(targetGarment, prev.size),
        activeSide: validSides.includes(prev.activeSide) ? prev.activeSide : 'front',
        layers: sanitizedLayers,
        selectedLayerId: switchedGarment
          ? null
          : sanitizedLayers.some((l) => l.id === prev.selectedLayerId)
            ? prev.selectedLayerId
            : sanitizedLayers[0]?.id ?? null,
      };
    });
    setSecondaryView('studio');
  };

  // Unified cart drawer actions (covers both plain shop items and custom Studio items)
  const handleUpdateMarketplaceCartQty = (id: string, delta: number) => {
    const existing = marketplaceCart.find((it) => it.id === id);
    const nextQty = existing ? Math.min(MAX_ITEM_QUANTITY, existing.quantity + delta) : 0;
    setMarketplaceCart((prev) => updateUnifiedCartItemQuantity(prev, id, delta, MAX_ITEM_QUANTITY));
    if (existing?.studioConfig && account && !account.isLocalFallback) {
      if (nextQty <= 0) {
        void deleteCartItemFromFirestore(account.uid, id).catch(() => {});
      } else {
        void updateCartItemQtyInFirestore(account.uid, id, nextQty, existing.studioConfig.size).catch(() => {});
      }
    }
  };

  const handleRemoveMarketplaceCartItem = (id: string) => {
    const existing = marketplaceCart.find((it) => it.id === id);
    setMarketplaceCart((prev) => removeUnifiedCartItem(prev, id));
    if (existing?.studioConfig && account && !account.isLocalFallback) {
      void deleteCartItemFromFirestore(account.uid, id).catch(() => {});
    }
  };

  const handleSaveForLater = (item: MarketplaceCartItem) => {
    setMarketplaceCart((prev) => prev.filter((it) => it.id !== item.id));
    setSavedForLater((prev) => [item, ...prev.filter((it) => it.id !== item.id)]);
    const localizedTitle = localizeProductTitle(
      {
        id: item.productId,
        title: item.title,
        garmentType: item.garmentType,
      },
      profile.language,
    );
    showToast(
      formatI18nTemplate(getTranslations(profile.language).savedForLaterToast, {
        title: localizedTitle,
      }),
    );
  };

  const handleMoveToCart = (item: MarketplaceCartItem) => {
    setSavedForLater((prev) => prev.filter((it) => it.id !== item.id));
    setMarketplaceCart((prev) => [item, ...prev]);
    const localizedTitle = localizeProductTitle(
      {
        id: item.productId,
        title: item.title,
        garmentType: item.garmentType,
      },
      profile.language,
    );
    showToast(
      formatI18nTemplate(getTranslations(profile.language).movedToCartToast, {
        title: localizedTitle,
      }),
    );
  };

  // Auth handlers
  const handleCreateAccount = async (params: {
    firstName: string;
    lastName: string;
    username: string;
    email: string;
    password: string;
    country: CountryCode;
    dateOfBirth: string;
    gender: Gender;
  }): Promise<{ ok: boolean; notice?: string; error?: string }> => {
    const tLoc = getTranslations(profile.language);
    const normalizedEmail = params.email.trim().toLowerCase();
    const displayName = `${params.firstName.trim()} ${params.lastName.trim()}`.trim() || params.username.trim();
    if (!isValidEmailFormat(normalizedEmail)) {
      return { ok: false, error: tLoc.authValidEmailError };
    }
    if (params.password.length < 6) {
      return { ok: false, error: tLoc.authWeakPasswordError };
    }

    const updateProfileFields = () => {
      markRegionOverride({ country: true });
      setProfile((prev) => ({
        ...prev,
        firstName: params.firstName.trim(),
        lastName: params.lastName.trim(),
        username: params.username.trim() || normalizedEmail.split('@')[0],
        country: params.country,
        dateOfBirth: params.dateOfBirth || undefined,
      }));
    };

    try {
      const { account: newAcc, verificationSent } = await registerWithEmailPassword({
        displayName,
        email: normalizedEmail,
        password: params.password,
        gender: params.gender,
      });
      setAccount(newAcc);
      updateProfileFields();
      await hydrateAuthenticatedMarketplaceData(newAcc);
      setSecondaryView('none');
      showToast(tLoc.welcomeToast);
      return {
        ok: true,
        notice: verificationSent
          ? tLoc.authAccountCreatedNotice
          : tLoc.welcomeToast,
      };
    } catch (err) {
      const parsed = formatAuthError(err, profile.language);
      if (parsed.code === 'auth/operation-not-allowed') {
        try {
          const localAcc = await registerLocalCredential({
            displayName,
            email: normalizedEmail,
            password: params.password,
            gender: params.gender,
          });
          setAccount(localAcc);
          updateProfileFields();
          setSecondaryView('none');
          showToast(tLoc.accountCreatedLocalToast);
          return { ok: true, notice: tLoc.accountCreatedLocalToast };
        } catch (localErr) {
          return { ok: false, error: formatAuthError(localErr, profile.language).message };
        }
      }
      return { ok: false, error: parsed.message };
    }
  };

  const handleSignIn = async (
    email: string,
    password: string,
    _remember: boolean,
    opts?: { stayOnAdmin?: boolean },
  ): Promise<{ ok: boolean; error?: string; account?: UserAccount }> => {
    const tLoc = getTranslations(profile.language);
    const normalizedEmail = email.trim().toLowerCase();
    if (!isValidEmailFormat(normalizedEmail)) {
      return { ok: false, error: tLoc.authValidEmailError };
    }
    if (password.length < 6) {
      return { ok: false, error: tLoc.authWeakPasswordError };
    }

    try {
      const signedIn = await loginWithEmailPassword(normalizedEmail, password);
      setAccount(signedIn);
      await hydrateAuthenticatedMarketplaceData(signedIn);
      if (!opts?.stayOnAdmin) {
        setSecondaryView('none');
      }
      showToast(formatI18nTemplate(tLoc.signedInAsToast, { name: signedIn.displayName }));
      return { ok: true, account: signedIn };
    } catch (err) {
      const parsed = formatAuthError(err, profile.language);
      if (
        parsed.code === 'auth/operation-not-allowed' ||
        parsed.code === 'auth/invalid-credential' ||
        parsed.code === 'auth/user-not-found'
      ) {
        try {
          const verifiedLocal = await verifyLocalCredential(normalizedEmail, password);
          setAccount(verifiedLocal);
          await hydrateAuthenticatedMarketplaceData(verifiedLocal);
          if (!opts?.stayOnAdmin) {
            setSecondaryView('none');
          }
          showToast(formatI18nTemplate(tLoc.signedInAsToast, { name: verifiedLocal.displayName }));
          return { ok: true, account: verifiedLocal };
        } catch (localErr) {
          const localParsed = formatAuthError(localErr, profile.language);
          if (
            parsed.code !== 'auth/operation-not-allowed' &&
            localParsed.code === 'auth/user-not-found'
          ) {
            return { ok: false, error: parsed.message };
          }
          return { ok: false, error: localParsed.message };
        }
      }
      return { ok: false, error: parsed.message };
    }
  };

  const handleGoogleSignIn = async (opts?: {
    stayOnAdmin?: boolean;
    loginHint?: string;
  }): Promise<{ ok: boolean; error?: string; account?: UserAccount }> => {
    const tLoc = getTranslations(profile.language);
    try {
      const signedIn = await loginWithGoogle('male', { loginHint: opts?.loginHint });
      setAccount(signedIn);
      void hydrateAuthenticatedMarketplaceData(signedIn).catch(() => {});
      if (!opts?.stayOnAdmin) {
        setSecondaryView('none');
      }
      showToast(formatI18nTemplate(tLoc.signedInGoogleAsToast, { name: signedIn.displayName }));
      return { ok: true, account: signedIn };
    } catch (err) {
      return { ok: false, error: formatAuthError(err, profile.language).message };
    }
  };

  const handleSignOut = async () => {
    try {
      if (account && !account.isLocalFallback) {
        await logoutUser();
      }
    } catch {
      // Ignore sign-out errors
    }
    clearPrivateDesignCache();
    clearPrivateUploadedGalleryEntries();
    setAccount(null);
    setOrders([]);
    setWishlistCollections([]);
    setNotifications([]);
    setRewards({ balance: 0, lifetimeEarned: 0, transactions: [] });
    setTickets([]);
    setOrderMetaMap({});
    localStorage.removeItem(LOCAL_ACCOUNT_KEY);
    showToast(getTranslations(profile.language).signedOutToast);
  };

  // Preserved 3D Studio helpers
  const summarizeLayersForZone = (
    layers: PlacedDesign[],
    zones: StudioConfig['activeSide'][],
  ): string => {
    const matching = layers.filter((l) => zones.includes(l.side));
    if (matching.length === 0) return 'None';
    return matching
      .map((l) => {
        const meta = GRAPHIC_DESIGNS.find((d) => d.id === l.designId);
        const label =
          l.kind === 'custom_name'
            ? `Name "${l.customText || l.label || 'Custom Text'}"`
            : l.kind === 'jersey_number'
              ? `#${l.customText || l.label || '10'}`
              : l.kind === 'jersey_club_country'
                ? `Club "${l.customText || l.label || 'ASCENT FC'}"`
                : l.label || formatDesignLabel(meta);
        return zones.length > 1
          ? `[${l.side.replace('_', ' ')}] ${label}`
          : label;
      })
      .join(' + ');
  };

  const handleAddStudioToCart = (thumbnailDataUrl: string) => {
    const frontSummary = summarizeLayersForZone(studioConfig.layers, ['front']);
    const backSummary = summarizeLayersForZone(studioConfig.layers, [
      'back',
      'left_sleeve',
      'right_sleeve',
    ]);
    const techniqueId: PrintTechniqueId = getPrintTechnique(studioConfig.printTechnique).id;
    const { printSurchargeUsd, ...breakdown } = priceStudioPiece(studioConfig, {
      priceOverrides: garmentPriceOverrides,
      customizationPricing: settings.customizationPricing,
    });
    const manifestId = studioConfig.manifestId || `manifest_${studioConfig.garment}_v1`;
    const manifestVersion = studioConfig.manifestVersion || '1.0.0';
    const itemId = `item_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const garmentLabel =
      GARMENT_CATALOG.find((g) => g.id === studioConfig.garment)?.label ?? 'Custom Garment';

    const newItem: CartItem = {
      id: itemId,
      config: {
        ...structuredClone(studioConfig),
        printTechnique: techniqueId,
        manifestId,
        manifestVersion,
      },
      unitPrice: breakdown.unitPrice,
      basePrice: breakdown.basePrice,
      designsTotal: breakdown.designsTotal,
      namesTotal: breakdown.namesTotal,
      customizationTotal: breakdown.customizationTotal,
      printTechnique: techniqueId,
      printSurchargeUsd,
      manifestId,
      manifestVersion,
      pricingBreakdown: breakdown,
      quantity: 1,
      frontDesignName: frontSummary,
      backDesignName: backSummary,
      thumbnailDataUrl,
      createdAt: Date.now(),
    };

    const techLabel = getPrintTechnique(techniqueId).shortLabel;
    const mpItem: MarketplaceCartItem = {
      id: itemId,
      productId: `atelier-${studioConfig.garment}`,
      title: `Custom ${garmentLabel}`,
      brand: 'ASCENT Atelier',
      price: breakdown.unitPrice,
      quantity: 1,
      selectedSize: studioConfig.size,
      selectedColor: studioConfig.color === 'white' ? 'Optical White' : 'Midnight Black',
      imageUrl: thumbnailDataUrl,
      garmentType: studioConfig.garment,
      sellerId: 'ascent-atelier',
      sellerName: 'ASCENT Shop Official',
      customizationSummary: `Front: ${frontSummary} · Back/Sleeves: ${backSummary} · Print: ${techLabel}`,
      customizationMeta: {
        garment: studioConfig.garment,
        color: studioConfig.color,
        size: studioConfig.size,
        fabricToneHex: studioConfig.fabricToneHex,
        layersCount: studioConfig.layers.length,
        basePrice: breakdown.basePrice,
        customizationTotal: breakdown.customizationTotal,
      },
      studioConfig: newItem.config,
      addedAt: Date.now(),
    };

    setMarketplaceCart((prev) => [mpItem, ...prev]);
    showToast(
      formatI18nTemplate(getTranslations(profile.language).addedToCartToast, {
        qty: '',
        title: localizeGarmentLabel(studioConfig.garment, profile.language),
      }),
    );

    if (account && !account.isLocalFallback) {
      void syncCartItemToFirestore(account.uid, newItem).catch((err) => {
        console.error('Cart Firestore sync error:', err);
      });
    }
  };

  const handleApplyCatalogDesign = (spec: UnifiedCatalogSpec, targetColor: GarmentColor) => {
    const numStr = padDesignNumber(spec.number);
    const nextId = `ascent-${numStr}-${targetColor}`;
    setStudioConfig((prev) => {
      const nextGarment = isJerseyOnlyGarment(prev.garment) ? 'tshirt' : prev.garment;
      const nextSize = getValidSizeForGarment(nextGarment, prev.size);
      const activeSide = prev.activeSide;
      const targetLayer =
        (prev.selectedLayerId
          ? prev.layers.find((l) => l.id === prev.selectedLayerId && l.side === activeSide)
          : null) ?? prev.layers.find((l) => l.side === activeSide);
      const designObj = GRAPHIC_DESIGNS.find((d) => d.id === nextId);
      const specLabel = designObj ? formatDesignLabel(designObj) : `${numStr} · ${spec.name}`;

      if (targetLayer) {
        return {
          ...prev,
          garment: nextGarment,
          size: nextSize,
          color: targetColor,
          layers: prev.layers.map((l) =>
            l.id === targetLayer.id
              ? {
                  ...l,
                  designId: nextId,
                  kind: 'design' as const,
                  label: specLabel,
                  sizeTier: l.sizeTier ?? scaleToSizeTier(l.scale, 'design'),
                  removeBg: true,
                }
              : { ...l, designId: resolveDesignForColor(l.designId, targetColor) },
          ),
          selectedLayerId: targetLayer.id,
        };
      }

      const defaultScale = 0.85;
      const created: PlacedDesign = {
        id: `layer_${Date.now().toString(36)}`,
        designId: nextId,
        side: activeSide,
        kind: 'design',
        sizeTier: scaleToSizeTier(defaultScale, 'design'),
        label: specLabel,
        x: 0,
        y: 0.14,
        scale: defaultScale,
        rotation: 0,
        removeBg: true,
        bgMode: 'edge',
        bgTolerance: 42,
      };
      return {
        ...prev,
        garment: nextGarment,
        size: nextSize,
        color: targetColor,
        layers: [
          ...prev.layers.map((l) => ({
            ...l,
            designId: resolveDesignForColor(l.designId, targetColor),
          })),
          created,
        ],
        selectedLayerId: created.id,
      };
    });
    setCatalogOpen(false);
    setSecondaryView('studio');
  };

  const handleSaveLook = async (name: string) => {
    setSavingLook(true);
    try {
      const saved = await saveLookToBackendApi({
        name,
        config: studioConfig,
        thumbnailDataUrl: looksCapturePreview,
        ownerUid: account?.uid,
        ownerEmail: account?.email,
      });
      setSavedLooks((prev) => [saved, ...prev.filter((l) => l.id !== saved.id)]);
      if (account && !account.isLocalFallback) {
        void saveLookToFirestore(account.uid, saved).catch(() => {});
      }
      showToast(formatI18nTemplate(getTranslations(profile.language).savedLookToast, { name }));
    } finally {
      setSavingLook(false);
    }
  };

  const handleLoadLook = (look: SavedLookRecord) => {
    const validSides = getPrintableSidesForGarment(look.garment);
    const sanitizedLayers = sanitizeLayersForGarment(look.garment, look.layers);
    setStudioConfig({
      garment: look.garment,
      color: look.color,
      fabricToneHex: look.fabricToneHex,
      size: getValidSizeForGarment(look.garment, look.size),
      activeSide: validSides[0] ?? 'front',
      layers: sanitizedLayers,
      selectedLayerId: sanitizedLayers[0]?.id ?? null,
    });
    setLooksModalOpen(false);
    setSecondaryView('studio');
  };

  const handleDeleteLook = async (lookId: string) => {
    setSavedLooks((prev) => prev.filter((l) => l.id !== lookId));
    await deleteSavedLookApi(lookId);
    if (account && !account.isLocalFallback) {
      await deleteLookFromFirestore(account.uid, lookId);
    }
  };

  // Unified Marketplace Order Submission
  const handlePlaceMarketplaceOrder = async (payload: {
    customerName: string;
    customerEmail: string;
    phone: string;
    shippingAddress: string;
    city: string;
    country: CountryCode;
    shippingMethod: 'standard' | 'express';
    paymentMethod: PaymentMethod;
    promoCode?: string;
    totalUsd: number;
    /** Set by the studio's own checkout, which orders the studio cart only. */
    studioOnly?: boolean;
  }): Promise<OrderRecord> => {
    const now = Date.now();
    const orderNumber = `ASC-${Math.floor(100000 + Math.random() * 900000)}`;
    const rawLines: EnrichedOrderLineInput[] = marketplaceCart.map((it) => {
      if (it.customizationMeta && !it.studioConfig) {
        const localizedTitle = localizeProductTitle(
          {
            id: it.productId,
            title: it.title,
            garmentType: it.garmentType,
          },
          profile.language,
        );
        throw new Error(
          formatI18nTemplate(getTranslations(profile.language).missingDesignError, {
            title: localizedTitle,
          }),
        );
      }
      const catalogProduct = products.find((p) => p.id === it.productId);
      return {
        id: it.id,
        productId: it.productId,
        productTitle: it.title,
        ...(catalogProduct?.model3dUrl ? { model3dUrl: catalogProduct.model3dUrl } : {}),
        quantity: it.quantity,
        size: it.selectedSize,
        color: it.selectedColor,
        ...(it.studioConfig ? { config: it.studioConfig } : {}),
      };
    });
    const lines = await prepareOrderLinesWithArtwork(rawLines);
    const orderedIds = new Set(lines.map((l) => l.id));

    const cleanPhone = sanitizePhoneForFirestore(payload.phone);
    const order: OrderRecord = {
      id: `order_${now}_${Math.random().toString(36).slice(2, 6)}`,
      orderNumber,
      customerName: payload.customerName.trim(),
      customerEmail: payload.customerEmail.trim().toLowerCase(),
      phone: cleanPhone,
      phoneVerified: Boolean(account?.phoneVerified),
      shippingAddress: `${payload.shippingAddress.trim()}`,
      city: `${payload.city.trim()}, ${payload.country}`,
      paymentMethod: payload.paymentMethod,
      itemsSummary: 'Ascent Shop Order',
      itemsCount: lines.length,
      ...(payload.promoCode ? { promoCode: payload.promoCode } : {}),
      totalAmount: Number(payload.totalUsd.toFixed(2)),
      currencyAtOrder: profile.currency,
      status: 'confirmed',
      createdAt: now,
    };

    // Throws if the server did not save it, so nothing below runs and the cart is kept.
    const savedOrder = await persistOrderToBackend(order, {
      cartItems: lines,
      country: payload.country,
      shippingMethod: payload.shippingMethod,
    });

    if (account && !account.isLocalFallback) {
      const emailMsg: EmailMessage = {
        id: `order_email_${now}`,
        toEmail: savedOrder.customerEmail,
        subject: `Ascent Shop Order Placed · ${savedOrder.orderNumber}`,
        body: `Hello ${savedOrder.customerName},\n\nYour order (${savedOrder.orderNumber}) has been received.\n\nItems:\n${savedOrder.itemsSummary}\n\nPayment: ${
          savedOrder.paymentMethod === 'cash_whatsapp'
            ? `Cash on Delivery / WhatsApp (${OWNER_WHATSAPP_DISPLAY})`
            : 'Card order, not paid'
        }\nTotal: $${savedOrder.totalAmount.toFixed(2)}\n\n— Ascent Shop`,
        type: 'order',
        createdAt: now,
      };
      await Promise.all([
        recordOrderInOwnerDirectory(savedOrder, account.uid).catch(() => {}),
        createOrderInFirestore(account.uid, savedOrder).catch(() => {}),
        recordInboxEmail(account.uid, emailMsg).catch(() => {}),
        ...marketplaceCart
          .filter((item) => item.studioConfig && orderedIds.has(item.id))
          .map((item) => deleteCartItemFromFirestore(account.uid, item.id).catch(() => {})),
      ]);
    } else if (account?.isLocalFallback) {
      await recordOrderInOwnerDirectory(savedOrder, account.uid).catch(() => {});
    }

    // Record real purchase analytics events
    const ordered = marketplaceCart.filter((it) => orderedIds.has(it.id));
    for (const it of ordered) {
      void recordAnalyticsEventApi({
        type: 'purchase',
        productId: it.productId,
        userUid: account?.uid,
        valueUsd: it.price * it.quantity,
      });
    }
    setProducts((prev) =>
      prev.map((p) => {
        const boughtQty = ordered
          .filter((it) => it.productId === p.id)
          .reduce((s, it) => s + it.quantity, 0);
        return boughtQty > 0
          ? { ...p, stats: { ...p.stats, purchases: p.stats.purchases + boughtQty } }
          : p;
      }),
    );

    // Refresh products, order tracking meta & rewards so live stock reflects the order
    void fetchMarketplaceProducts()
      .then((remote) => {
        if (remote && remote.length > 0) setProducts(attachMarketplaceMedia(remote));
      })
      .catch(() => {});
    if (account) {
      void fetchOrderMetaMapApi().then(setOrderMetaMap).catch(() => {});
      void fetchRewardsApi().then(setRewards).catch(() => {});
    }

    setOrders((prev) => [savedOrder, ...prev]);
    setAllCustomerOrders((prev) => [savedOrder, ...prev]);
    setMarketplaceCart((prev) => prev.filter((it) => !orderedIds.has(it.id)));
    setCheckoutPromo({});
    showToast(
      formatI18nTemplate(getTranslations(profile.language).orderPlacedToast, {
        num: savedOrder.orderNumber,
      }),
    );
    return savedOrder;
  };

  // Studio-only order placement wrapper (kept compatible with StudioView prop)
  const handlePlaceStudioOrder = async (shipping: {
    customerName: string;
    customerEmail: string;
    phone: string;
    phoneVerified: boolean;
    shippingAddress: string;
    city: string;
    country: CountryCode;
    paymentMethod: PaymentMethod;
    whatsappNotified?: boolean;
    promoCode?: string;
  }): Promise<OrderRecord> => {
    return handlePlaceMarketplaceOrder({
      studioOnly: true,
      customerName: shipping.customerName,
      customerEmail: shipping.customerEmail,
      phone: shipping.phone,
      shippingAddress: shipping.shippingAddress,
      city: shipping.city,
      country: shipping.country,
      shippingMethod: 'standard',
      paymentMethod: shipping.paymentMethod,
      promoCode: shipping.promoCode,
      totalUsd: 0, // the server prices the order
    });
  };

  const handleMarkNotificationRead = (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    void markNotificationReadApi(id);
  };

  const activeLayerForModal =
    (studioConfig.selectedLayerId
      ? studioConfig.layers.find((l) => l.id === studioConfig.selectedLayerId)
      : null) ?? studioConfig.layers.find((l) => l.side === studioConfig.activeSide);

  const customerGovernorate = useMemo(
    () => getDefaultCustomerGovernorate(profile.addresses, profile.country),
    [profile.addresses, profile.country],
  );

  const sharedCartDrawer = cartOpen ? (
    <Suspense fallback={null}>
      <CartDrawer
        open={cartOpen}
        items={marketplaceCart}
        savedForLater={savedForLater}
        currency={profile.currency}
        locale={profile.language}
        fx={fxSnapshot}
        country={profile.country}
        governorateOrCity={customerGovernorate}
        settings={settings}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateMarketplaceCartQty}
        onRemove={handleRemoveMarketplaceCartItem}
        onSaveForLater={handleSaveForLater}
        onMoveToCart={handleMoveToCart}
        onProceedCheckout={(code, discount) => {
          setCheckoutPromo({ code, discount });
          setCartOpen(false);
          setSecondaryView('checkout');
          scrollTopSmooth();
        }}
      />
    </Suspense>
  ) : null;

  const sharedToast = toastMsg ? (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 left-1/2 z-[120] -translate-x-1/2 rounded-xl border border-[#2563EB]/40 bg-[#0B122E] px-4 py-2.5 text-[13px] font-semibold text-white shadow-xl lg:bottom-6"
    >
      {toastMsg}
    </div>
  ) : null;

  // Full-screen preserved 3D Studio mode (shares the exact same CartDrawer, count, and CheckoutFlow)
  if (secondaryView === 'studio') {
    return (
      <>
        <Suspense
          fallback={
            <div className="flex min-h-screen items-center justify-center bg-[#060A1F] text-[14px] font-semibold text-white/80">
              {getTranslations(profile.language).loadingLabel}
            </div>
          }
        >
          <StudioView
            config={studioConfig}
            account={account}
            cart={[]}
            unifiedCartCount={totalCartCount}
            onOpenUnifiedCart={() => setCartOpen(true)}
            savedLooksCount={savedLooks.length}
            activeModel3dUrl={
              products.find((p) => p.garmentType === studioConfig.garment && p.model3dUrl)
                ?.model3dUrl
            }
            openArOnStart={openArOnStart.current}
            priceOverrides={garmentPriceOverrides}
            customizationPricing={settings.customizationPricing}
            bulkPricingTiers={settings.bulkPricingTiers}
            locale={profile.language}
            currency={profile.currency}
            fx={fxSnapshot}
            onChangeConfig={setStudioConfig}
            onAddToCart={handleAddStudioToCart}
            onUpdateCartQuantity={handleUpdateMarketplaceCartQty}
            onRemoveCartItem={handleRemoveMarketplaceCartItem}
            onPlaceOrder={handlePlaceStudioOrder}
            defaultCountry={profile.country}
            deliveryFor={(subtotalUsd, country, governorateOrCity) =>
              deliveryCharges(subtotalUsd, country, 'standard', settings, governorateOrCity)
            }
            onOpenCatalog={() => setCatalogOpen(true)}
            onOpen3DCatalog={() => setCatalog3DOpen(true)}
            onOpenLooksModal={(thumb) => {
              setLooksCapturePreview(thumb);
              setLooksModalOpen(true);
            }}
            onOpenSizeGuide={() => setSizeGuideOpen(true)}
            onOpenAccountModal={() => {
              setActiveTab('account');
              setSecondaryView('none');
            }}
            onOpenSignIn={() => setSecondaryView('welcome_auth')}
            onBackToWelcome={() => setSecondaryView('none')}
          />

          {catalogOpen && (
            <Catalog40Modal
              locale={profile.language}
              open={catalogOpen}
              currentColor={studioConfig.color}
              activeDesignId={activeLayerForModal?.designId}
              onClose={() => setCatalogOpen(false)}
              onApplyDesign={handleApplyCatalogDesign}
            />
          )}

          {catalog3DOpen && (
            <Catalog3DMockupModal
              locale={profile.language}
              open={catalog3DOpen}
              initialGarment={studioConfig.garment}
              initialColor={studioConfig.color}
              initialToneHex={studioConfig.fabricToneHex}
              initialSize={studioConfig.size}
              priceOverrides={garmentPriceOverrides}
              onClose={() => setCatalog3DOpen(false)}
              onSelectForStudio={({ garment, color, fabricToneHex, size, side }) => {
                setStudioConfig((prev) => {
                  const switchedGarment = prev.garment !== garment;
                  return {
                    ...prev,
                    garment,
                    color,
                    fabricToneHex,
                    size,
                    activeSide: side,
                    layers: switchedGarment ? [] : prev.layers,
                    selectedLayerId: switchedGarment ? null : prev.selectedLayerId,
                  };
                });
              }}
            />
          )}

          {sizeGuideOpen && (
            <SizeGuideModal
              locale={profile.language}
              open={sizeGuideOpen}
              garment={studioConfig.garment}
              currentSize={studioConfig.size}
              onSelectSize={(sz) => setStudioConfig((prev) => ({ ...prev, size: sz }))}
              onClose={() => setSizeGuideOpen(false)}
            />
          )}

          {looksModalOpen && (
            <SavedLooksModal
              locale={profile.language}
              open={looksModalOpen}
              looks={savedLooks}
              currentConfig={studioConfig}
              saving={savingLook}
              onSaveLook={handleSaveLook}
              onLoadLook={handleLoadLook}
              onDeleteLook={handleDeleteLook}
              onClose={() => setLooksModalOpen(false)}
            />
          )}
        </Suspense>
        {sharedCartDrawer}
        {sharedToast}
      </>
    );
  }

  return (
    <>
      {showIntro && (
        <AnimatedIntro locale={profile.language} onComplete={() => setShowIntro(false)} />
      )}

      <MarketplaceShell
        activeTab={activeTab}
        secondaryView={secondaryView}
        onSelectTab={handleSelectTab}
        onOpenSecondary={handleOpenSecondary}
        onOpenCategory={handleOpenCategory}
        onViewProduct={handleViewProduct}
        searchQuery={searchQuery}
        onChangeSearchQuery={setSearchQuery}
        onSubmitSearch={handleSubmitSearch}
        recentSearches={recentSearches}
        products={products}
        cartCount={totalCartCount}
        onOpenCart={() => setCartOpen(true)}
        onOpenAiAssistant={() => setAiDrawerOpen(true)}
        notifications={notifications}
        onMarkNotificationRead={handleMarkNotificationRead}
        account={account}
        theme={profile.theme}
        onToggleTheme={() =>
          setProfile((prev) => ({ ...prev, theme: prev.theme === 'dark' ? 'light' : 'dark' }))
        }
        locale={profile.language}
        onChangeLocale={(language: LocaleCode) => setProfile((prev) => ({ ...prev, language }))}
        currency={profile.currency}
        onChangeCurrency={(currency: CurrencyCode) => {
          markRegionOverride({ currency: true });
          setProfile((prev) => ({ ...prev, currency }));
          if (currency === 'IQD' && (!fxSnapshot || fxSnapshot.isStale)) {
            void fetchFxRatesApi().then(setFxSnapshot).catch(() => {});
          }
        }}
        country={profile.country}
        onChangeCountry={(country: CountryCode) => {
          markRegionOverride({ country: true });
          setProfile((prev) => ({ ...prev, country }));
        }}
        maintenanceBanner={settings.maintenanceBanner}
        isAdmin={isAdmin}
        onOpenAdmin={() => handleOpenSecondary('admin')}
        flashSaleEnabled={Boolean(settings.flashSaleEnabled)}
        flashSaleHeadline={settings.flashSaleHeadline}
        flashSaleEndsAt={settings.flashSaleEndsAt}
        activeEvent={activeEvent}
        fx={fxSnapshot}
        enabledLanguages={enabledLanguages}
      >
        <Suspense
          fallback={
            <div className="mx-auto max-w-4xl py-16 text-center text-[14px] text-[#64748B] dark:text-[#94A3B8]">
              {getTranslations(profile.language).loadingLabel}
            </div>
          }
        >
        {secondaryView === 'search' ? (
          <SearchPage
            query={submittedSearch}
            products={products}
            currency={profile.currency}
            locale={profile.language}
            fx={fxSnapshot}
            wishlistIds={wishlistIds}
            recentSearches={recentSearches}
            filterState={listFilters.searchFilters}
            onChangeFilterState={(patch) =>
              setListFilters((prev) => ({
                ...prev,
                searchFilters: { ...prev.searchFilters, ...patch },
              }))
            }
            onBack={() => setSecondaryView('none')}
            onSubmitSearch={handleSubmitSearch}
            onViewProduct={handleViewProduct}
            onAddToCart={handleAddMarketplaceItem}
            onToggleWishlist={handleToggleWishlist}
            onCustomize={handleCustomizeProduct}
          />
        ) : secondaryView === 'category_detail' ? (
          <CategoryDetailView
            categoryId={selectedCategoryId}
            products={products}
            currency={profile.currency}
            locale={profile.language}
            fx={fxSnapshot}
            wishlistIds={wishlistIds}
            filterState={getCategoryFilterState(listFilters, selectedCategoryId)}
            onChangeFilterState={(patch) =>
              setListFilters((prev) => updateCategoryFilterState(prev, selectedCategoryId, patch))
            }
            onBack={() => {
              rememberCurrentScroll();
              setActiveTab('categories');
              setSecondaryView('none');
            }}
            onViewProduct={handleViewProduct}
            onAddToCart={handleAddMarketplaceItem}
            onToggleWishlist={handleToggleWishlist}
            onCustomize={handleCustomizeProduct}
          />
        ) : secondaryView === 'product_detail' && !activeProduct && productsLoading ? (
          <div className="mx-auto max-w-4xl py-16 text-center text-[14px] text-[#64748B] dark:text-[#94A3B8]">
            {getTranslations(profile.language).loadingLabel}
          </div>
        ) : secondaryView === 'product_detail' && activeProduct ? (
          <ProductDetailPage
            product={activeProduct}
            allProducts={products}
            reviews={reviews.filter((r) => r.productId === activeProduct.id && r.status === 'published')}
            currency={profile.currency}
            locale={profile.language}
            country={profile.country}
            governorateOrCity={customerGovernorate}
            settings={settings}
            fx={fxSnapshot}
            account={account}
            wishlistIds={wishlistIds}
            wishlistCollections={wishlistCollections}
            bulkPricingTiers={settings.bulkPricingTiers}
            onBack={handleBackFromProduct}
            onAddToCart={handleAddMarketplaceItem}
            onBuyNow={handleBuyNow}
            onToggleWishlist={handleToggleWishlist}
            onCustomize={handleCustomizeProduct}
            onViewProduct={handleViewProduct}
            onReviewCreated={(newReview) => {
              setReviews((prev) => [newReview, ...prev]);
              setProducts((prev) =>
                prev.map((p) =>
                  p.id === newReview.productId
                    ? {
                        ...p,
                        stats: {
                          ...p.stats,
                          reviewCount: p.stats.reviewCount + 1,
                          ratingSum: p.stats.ratingSum + newReview.rating,
                        },
                      }
                    : p,
                ),
              );
              if (account) void fetchRewardsApi().then(setRewards).catch(() => {});
            }}
            onToast={showToast}
          />
        ) : secondaryView === 'checkout' ? (
          <CheckoutFlow
            items={marketplaceCart}
            currency={profile.currency}
            locale={profile.language}
            fx={fxSnapshot}
            defaultCountry={profile.country}
            defaultCity={customerGovernorate}
            account={account}
            promoCode={checkoutPromo.code}
            discountAmount={checkoutPromo.discount}
            settings={settings}
            onCancel={() => setSecondaryView('none')}
            onSubmitOrder={handlePlaceMarketplaceOrder}
            onDone={() => {
              setActiveTab('account');
              setSecondaryView('none');
            }}
          />
        ) : secondaryView === 'admin' ? (
          <AdminDashboard
            account={account}
            products={products}
            orders={allCustomerOrders.length > 0 ? allCustomerOrders : orders}
            orderMetaMap={orderMetaMap}
            reviews={reviews}
            currency={profile.currency}
            fx={fxSnapshot}
            onProductsUpdated={(nextList) =>
              setProducts(attachMarketplaceMedia(nextList.filter((p) => !p.hiddenFromStore && p.status !== 'archived')))
            }
            onSettingsUpdated={(nextSettings) => {
              setSettings(nextSettings);
              applyStoreDefaultRegion(nextSettings);
              void fetchPublicSettingsApi()
                .then((pub) => {
                  setActiveEvent(pub.activeEvent ?? null);
                  if (pub.fx) setFxSnapshot(pub.fx);
                  if (Array.isArray(pub.languages)) setEnabledLanguages(pub.languages);
                  if (Array.isArray(pub.coupons)) setLiveCoupons(pub.coupons);
                })
                .catch(() => {});
            }}
            onOrderMetaUpdated={(meta) =>
              setOrderMetaMap((prev) => ({ ...prev, [meta.orderId]: meta }))
            }
            onOwnerOrdersLoaded={(nextOrders, nextMeta) => {
              setAllCustomerOrders(nextOrders);
              setOrderMetaMap((prev) => ({ ...prev, ...nextMeta }));
            }}
            onOpenAuth={() => setSecondaryView('welcome_auth')}
            onLogin={(email, password, remember) =>
              handleSignIn(email, password, remember, { stayOnAdmin: true })
            }
            onGoogleSignIn={(opts) =>
              handleGoogleSignIn({ stayOnAdmin: true, loginHint: opts?.loginHint })
            }
            onSignOut={handleSignOut}
            onVerifiedOwner={(verifiedEmail) => {
              setAccount((prev) => {
                if (!prev) return prev;
                const updated: UserAccount = {
                  ...prev,
                  email: verifiedEmail,
                  emailVerified: true,
                  isLocalFallback: false,
                };
                void hydrateAuthenticatedMarketplaceData(updated);
                return updated;
              });
            }}
            onEventsChanged={() => {
              void fetchPublicSettingsApi()
                .then((pub) => {
                  setActiveEvent(pub.activeEvent ?? null);
                  if (pub.fx) setFxSnapshot(pub.fx);
                  if (Array.isArray(pub.languages)) setEnabledLanguages(pub.languages);
                  if (Array.isArray(pub.coupons)) setLiveCoupons(pub.coupons);
                })
                .catch(() => {});
              void fetchMarketplaceProducts()
                .then((list) => {
                  if (list.length > 0) setProducts(attachMarketplaceMedia(list));
                })
                .catch(() => {});
            }}
            onToast={showToast}
          />
        ) : secondaryView === 'help' ? (
          <HelpCenterPage
            account={account}
            tickets={tickets}
            locale={profile.language}
            country={profile.country}
            governorateOrCity={customerGovernorate}
            settings={settings}
            onTicketCreated={(t) => setTickets((prev) => [t, ...prev])}
            onTicketUpdated={(t) => setTickets((prev) => prev.map((x) => (x.id === t.id ? t : x)))}
            onToast={showToast}
          />
        ) : activeTab === 'home' ? (
          <HomePage
            products={products}
            loading={productsLoading}
            currency={profile.currency}
            locale={profile.language}
            country={profile.country}
            governorateOrCity={customerGovernorate}
            settings={settings}
            fx={fxSnapshot}
            activeEvent={activeEvent}
            wishlistIds={wishlistIds}
            recentlyViewedIds={recentlyViewedIds}
            recentSearches={recentSearches}
            onViewProduct={handleViewProduct}
            onAddToCart={handleAddMarketplaceItem}
            onToggleWishlist={handleToggleWishlist}
            onCustomize={handleCustomizeProduct}
            onOpenCategory={handleOpenCategory}
            onSelectTab={handleSelectTab}
            onOpenStudio={() => setSecondaryView('studio')}
            onOpen3DCatalog={() => setCatalog3DOpen(true)}
            onSubmitSearch={handleSubmitSearch}
          />
        ) : activeTab === 'rising' ? (
          <RisingProductsPage
            products={products}
            currency={profile.currency}
            locale={profile.language}
            fx={fxSnapshot}
            wishlistIds={wishlistIds}
            filterState={listFilters.risingFilters}
            onChangeFilterState={(patch) =>
              setListFilters((prev) => ({
                ...prev,
                risingFilters: { ...prev.risingFilters, ...patch },
              }))
            }
            onViewProduct={handleViewProduct}
            onAddToCart={handleAddMarketplaceItem}
            onToggleWishlist={handleToggleWishlist}
            onCustomize={handleCustomizeProduct}
          />
        ) : activeTab === 'trending' ? (
          <TrendingNowPage
            products={products}
            currency={profile.currency}
            locale={profile.language}
            fx={fxSnapshot}
            wishlistIds={wishlistIds}
            segmentState={listFilters.trendingSegment}
            onChangeSegment={(trendingSegment) =>
              setListFilters((prev) => ({ ...prev, trendingSegment }))
            }
            onViewProduct={handleViewProduct}
            onAddToCart={handleAddMarketplaceItem}
            onToggleWishlist={handleToggleWishlist}
            onCustomize={handleCustomizeProduct}
            onToast={showToast}
          />
        ) : activeTab === 'favorites' ? (
          <CustomerFavoritesPage
            products={products}
            reviews={reviews}
            currency={profile.currency}
            locale={profile.language}
            fx={fxSnapshot}
            wishlistIds={wishlistIds}
            sortState={listFilters.favoritesSortBy}
            onChangeSort={(favoritesSortBy) =>
              setListFilters((prev) => ({ ...prev, favoritesSortBy }))
            }
            onViewProduct={handleViewProduct}
            onAddToCart={handleAddMarketplaceItem}
            onToggleWishlist={handleToggleWishlist}
            onCustomize={handleCustomizeProduct}
          />
        ) : activeTab === 'categories' ? (
          <CategoriesPage products={products} locale={profile.language} onOpenCategory={handleOpenCategory} />
        ) : (
          <AccountDashboard
            account={account}
            profile={profile}
            orders={orders}
            orderMetaMap={orderMetaMap}
            products={products}
            reviews={reviews}
            notifications={notifications}
            wishlistCollections={wishlistCollections}
            quickWishlistIds={quickWishlistIds}
            recentlyViewedIds={recentlyViewedIds}
            coupons={liveCoupons}
            fx={fxSnapshot}
            rewards={rewards}
            onUpdateProfile={(patch) => setProfile((prev) => ({ ...prev, ...patch }))}
            onUpdateTheme={(theme: ThemeMode) => setProfile((prev) => ({ ...prev, theme }))}
            onUpdateLocale={(language: LocaleCode) => setProfile((prev) => ({ ...prev, language }))}
            onUpdateCurrency={(currency: CurrencyCode) => {
              markRegionOverride({ currency: true });
              setProfile((prev) => ({ ...prev, currency }));
            }}
            onUpdateCountry={(country: CountryCode) => {
              markRegionOverride({ country: true });
              setProfile((prev) => ({ ...prev, country }));
            }}
            onSignOut={handleSignOut}
            onOpenAuth={() => setSecondaryView('welcome_auth')}
            onOpenAdmin={() => setSecondaryView('admin')}
            onOpenHelp={() => setSecondaryView('help')}
            onReplayIntro={() => setShowIntro(true)}
            onViewProduct={handleViewProduct}
            onAddToCart={handleAddMarketplaceItem}
            onWishlistChange={setWishlistCollections}
            onOrderMetaUpdated={(meta) =>
              setOrderMetaMap((prev) => ({ ...prev, [meta.orderId]: meta }))
            }
            onToast={showToast}
          />
        )}
        </Suspense>
      </MarketplaceShell>

      {sharedCartDrawer}

      {aiDrawerOpen && (
        <Suspense fallback={null}>
          <AiAssistantDrawer
            open={aiDrawerOpen}
            products={products}
            currency={profile.currency}
            locale={profile.language}
            fx={fxSnapshot}
            onClose={() => setAiDrawerOpen(false)}
            onViewProduct={(p) => {
              setAiDrawerOpen(false);
              handleViewProduct(p);
            }}
          />
        </Suspense>
      )}

      {secondaryView === 'welcome_auth' && (
        <Suspense fallback={null}>
          <WelcomeAuthScreen
            defaultCountry={resolveStoreCountry(settings.defaultCountry)}
            locale={profile.language}
            onClose={() => setSecondaryView('none')}
            onContinueGuest={() => {
              setSecondaryView('none');
              showToast(getTranslations(profile.language).continuingAsGuestToast);
            }}
            onLogin={handleSignIn}
            onRegister={handleCreateAccount}
            onGoogleSignIn={handleGoogleSignIn}
            onOpenAdmin={() => setSecondaryView('admin')}
          />
        </Suspense>
      )}

      {catalog3DOpen && (
        <Suspense fallback={null}>
          <Catalog3DMockupModal
            locale={profile.language}
            open={catalog3DOpen}
            initialGarment={studioConfig.garment}
            initialColor={studioConfig.color}
            initialToneHex={studioConfig.fabricToneHex}
            initialSize={studioConfig.size}
            priceOverrides={garmentPriceOverrides}
            onClose={() => setCatalog3DOpen(false)}
            onSelectForStudio={({ garment, color, fabricToneHex, size, side }) => {
              setStudioConfig((prev) => {
                const switchedGarment = prev.garment !== garment;
                return {
                  ...prev,
                  garment,
                  color,
                  fabricToneHex,
                  size,
                  activeSide: side,
                  layers: switchedGarment ? [] : prev.layers,
                  selectedLayerId: switchedGarment ? null : prev.selectedLayerId,
                };
              });
              setSecondaryView('studio');
            }}
          />
        </Suspense>
      )}

      <QuickOptionPickerModal
        product={quickOptionTarget?.product ?? null}
        mode={quickOptionTarget?.mode ?? 'cart'}
        initialColor={quickOptionTarget?.initialColor}
        currency={profile.currency}
        locale={profile.language}
        fx={fxSnapshot}
        onClose={() => setQuickOptionTarget(null)}
        onConfirm={({ size, color }) => {
          if (!quickOptionTarget) return;
          const target = quickOptionTarget;
          setQuickOptionTarget(null);
          if (target.mode === 'buy_now') {
            handleBuyNow(target.product, {
              size,
              color,
              quantity: target.initialQuantity,
            });
          } else {
            handleAddMarketplaceItem(target.product, {
              size,
              color,
              quantity: target.initialQuantity,
            });
          }
        }}
      />

      {sharedToast}
    </>
  );
}
