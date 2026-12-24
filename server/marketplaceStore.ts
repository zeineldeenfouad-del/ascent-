import { buildFullMarketplaceCatalog, emptyProductStats, MARKETPLACE_COUPONS } from '../src/lib/marketplace.ts';
import {
  DEFAULT_STORE_COUNTRY,
  DEFAULT_STORE_CURRENCY,
  resolveStoreCountry,
  resolveStoreCurrency,
} from '../src/lib/i18n.ts';
import { DEFAULT_STORE_EVENTS, mergeEventConfigs, type StoreEventConfig } from '../src/lib/events.ts';
import { DEFAULT_FX_CACHE, DEFAULT_FX_CONFIG, type FxCacheState } from './fxService.ts';
import { DEFAULT_ADMIN_SECURITY_STATE, type AdminSecurityStoreState } from './adminSecurity.ts';
import {
  buildDefaultGarmentManifests,
  type GarmentAssetManifest,
} from '../src/lib/garmentManifest.ts';
import {
  createDefaultRoadmap,
  sanitizeRoadmapState,
  type RoadmapState,
} from '../src/lib/roadmap.ts';
import type { GeneratedArtifactMeta } from './productionEngine.ts';
import type { PrintTechniqueId } from '../src/lib/printTechniques.ts';
import {
  DISCONTINUED_PRODUCT_IDS,
  MERGED_GARMENT_ALIASES,
  VALID_GARMENT_TYPES,
  type DesignSide,
  type GarmentSize,
  type GarmentType,
} from '../src/types/studio.ts';

export interface ProductionJobRecord {
  id: string;
  orderId?: string;
  orderItemIndex?: number;
  ownerUid?: string;
  garmentType: GarmentType;
  garmentLabel: string;
  garmentColorHex: string;
  size: GarmentSize;
  manifestId: string;
  manifestVersion: string;
  technique: PrintTechniqueId;
  zoneSide: DesignSide;
  status: 'queued' | 'processing' | 'completed' | 'failed';
  artifacts: GeneratedArtifactMeta[];
  dpiWarnings: string[];
  errorMessage?: string;
  retries: number;
  accessTokenHash?: string;
  sourceLayers?: Array<{
    id: string;
    label: string;
    side: DesignSide;
    x: number;
    y: number;
    scale: number;
    rotation: number;
    mirrored?: boolean;
    opacity?: number;
    artworkRef?: string;
    customText?: string;
    textColor?: string;
  }>;
  artworkReview?: ArtworkReviewRecord;
  qualityCheck?: QualityCheckRecord;
  createdAt: number;
  updatedAt: number;
}

export interface TryOnJobRecord {
  id: string;
  ownerUid: string;
  deleteTokenHash?: string;
  garmentType: GarmentType;
  garmentColorHex: string;
  garmentPreviewLabel: string;
  hasGarmentReference?: boolean;
  status: 'awaiting_worker' | 'queued' | 'processing' | 'completed' | 'failed' | 'deleted';
  consentTimestamp: number;
  retentionExpiresAt: number;
  hasPrivatePhoto: boolean;
  photoDeletedAt?: number;
  resultUrl?: string;
  note: string;
  createdAt: number;
  updatedAt: number;
}
import type {
  AdminBroadcastLog,
  AnalyticsEvent,
  ArtworkReviewRecord,
  AuditLogEntry,
  CouponSpec,
  CourierCodRecord,
  FxRateConfig,
  LanguageConfig,
  MarketplaceOrderStatus,
  MarketplaceOrderTimelineEvent,
  MarketplaceProduct,
  NotificationItem,
  PlatformSettings,
  PromotionCampaign,
  QualityCheckRecord,
  ReturnOrCancelRequest,
  ReviewRecord,
  RewardTransaction,
  SellerProfile,
  SupportTicket,
  WishlistCollection,
} from '../src/types/marketplace.ts';
import type { OrderRecord, OwnerMessage, SavedLookRecord } from '../src/types/studio.ts';

export interface MarketplaceOrderMeta {
  orderId: string;
  marketplaceStatus: MarketplaceOrderStatus;
  timeline: MarketplaceOrderTimelineEvent[];
  trackingNumber?: string;
  carrier?: string;
  estimatedDelivery?: string;
  returnRequest?: ReturnOrCancelRequest;
  artworkReview?: ArtworkReviewRecord;
  qualityCheck?: QualityCheckRecord;
  codCollection?: CourierCodRecord;
  paymentState: 'pending_cod' | 'pending_provider_verification' | 'confirmed';
  stockRestored?: boolean;
}

export interface AscentStoreData {
  orders: OrderRecord[];
  orderMeta: Record<string, MarketplaceOrderMeta>;
  looks: SavedLookRecord[];
  messages: OwnerMessage[];
  products: MarketplaceProduct[];
  reviews: ReviewRecord[];
  wishlists: WishlistCollection[];
  sellers: SellerProfile[];
  promotions: PromotionCampaign[];
  tickets: SupportTicket[];
  notifications: NotificationItem[];
  rewards: RewardTransaction[];
  analyticsEvents: AnalyticsEvent[];
  auditLogs: AuditLogEntry[];
  coupons: CouponSpec[];
  settings: PlatformSettings;
  events: StoreEventConfig[];
  fxConfig: FxRateConfig;
  fxCache: FxCacheState;
  languages: LanguageConfig[];
  broadcastLogs: AdminBroadcastLog[];
  adminSecurity: AdminSecurityStoreState;
  garmentManifests: GarmentAssetManifest[];
  productionJobs: ProductionJobRecord[];
  tryOnJobs: TryOnJobRecord[];
  /** AI requests on the given Baghdad day, for the daily limit in aiLimits.ts. */
  aiUsage: { day: string; count: number };
  /** Owner-only 6-month development roadmap & progress tracker. */
  roadmap: RoadmapState;
}

export const DEFAULT_LANGUAGES: LanguageConfig[] = [
  { code: 'en', name: 'English', nativeName: 'English', dir: 'ltr', enabled: true, isDefault: true },
  { code: 'ar', name: 'Arabic', nativeName: 'العربية', dir: 'rtl', enabled: true, isDefault: false },
  { code: 'ckb', name: 'Kurdish (Sorani)', nativeName: 'کوردی سۆرانی', dir: 'rtl', enabled: true, isDefault: false },
];

export const DEFAULT_PLATFORM_SETTINGS: PlatformSettings = {
  globalShippingUsd: 7,
  freeShippingThresholdUsd: 100,
  codEnabledCountries: ['IQ', 'AE', 'SA', 'TR'],
  onlinePaymentsMode: 'unconfigured_sandbox',
  maintenanceBanner: '',
  taxRatePercent: 0,
  defaultCountry: DEFAULT_STORE_COUNTRY,
  defaultCurrency: DEFAULT_STORE_CURRENCY,
};

export function createDefaultStore(): AscentStoreData {
  return {
    orders: [],
    orderMeta: {},
    looks: [],
    messages: [],
    products: buildFullMarketplaceCatalog(),
    reviews: [],
    wishlists: [],
    sellers: [],
    promotions: [],
    tickets: [],
    notifications: [],
    rewards: [],
    analyticsEvents: [],
    auditLogs: [],
    coupons: MARKETPLACE_COUPONS.map((c) => ({ ...c })),
    settings: { ...DEFAULT_PLATFORM_SETTINGS },
    events: DEFAULT_STORE_EVENTS.map((e) => ({ ...e })),
    fxConfig: { ...DEFAULT_FX_CONFIG },
    fxCache: { ...DEFAULT_FX_CACHE },
    languages: DEFAULT_LANGUAGES.map((l) => ({ ...l })),
    broadcastLogs: [],
    adminSecurity: {
      ...DEFAULT_ADMIN_SECURITY_STATE,
      recoveryCodeHashes: [],
      trustedDevices: [],
      recentLogins: [],
    },
    garmentManifests: buildDefaultGarmentManifests(),
    productionJobs: [],
    tryOnJobs: [],
    aiUsage: { day: '', count: 0 },
    roadmap: createDefaultRoadmap(),
  };
}

export function hydrateStore(parsed: Partial<AscentStoreData>): AscentStoreData {
  const base = createDefaultStore();
  const allowedCategoryIds = new Set([
    'mens-clothing',
    'womens-clothing',
    'kids-clothing',
    'sportswear',
    'basketball',
    'football',
    'new-arrivals',
  ]);
  const activeGarmentSet = new Set<string>(VALID_GARMENT_TYPES);
  const rawProducts = Array.isArray(parsed.products)
    ? parsed.products.filter((p) => p && !DISCONTINUED_PRODUCT_IDS.has(p.id))
    : [];
  const mergedProducts = [...rawProducts];
  const existingIds = new Set(rawProducts.map((p) => p.id));
  const defaultsById = new Map(base.products.map((p) => [p.id, p]));
  for (const atelierItem of base.products) {
    if (!existingIds.has(atelierItem.id)) {
      mergedProducts.push(atelierItem);
    }
  }
  const normalizedProducts = mergedProducts.map((p) => {
    const def = defaultsById.get(p.id);
    // Preserve customized kids garmentType mappings when upgrading an older saved store
    const upgradedKids =
      p.id.startsWith('kids_') && def?.isCustomizable && !p.isCustomizable
        ? {
            garmentType: def.garmentType,
            isCustomizable: def.isCustomizable,
            isJerseyKitOnly: def.isJerseyKitOnly,
          }
        : {};
    const filteredCategories = Array.isArray(p.categories)
      ? p.categories.filter((c) => allowedCategoryIds.has(c))
      : [];
    const safeCategories =
      filteredCategories.length > 0 ? filteredCategories : (def?.categories ?? ['mens-clothing']);
    return {
      ...p,
      ...upgradedKids,
      categories: safeCategories,
      stats: { ...emptyProductStats(), ...(p.stats ?? {}) },
    };
  });

  // Preserve every customer saved look; remap merged garment aliases (soccer_jersey / sports_shorts).
  const normalizedLooks = (Array.isArray(parsed.looks) ? parsed.looks : []).map((look) => {
    const remapped = MERGED_GARMENT_ALIASES[look.garment as string];
    return remapped ? { ...look, garment: remapped } : look;
  });

  // Strictly enforce only EN, AR, CKB
  const allowedLangs = new Set(['en', 'ar', 'ckb']);
  const savedLangs = Array.isArray(parsed.languages) ? parsed.languages : [];
  const languages = DEFAULT_LANGUAGES.map((def) => {
    const found = savedLangs.find((l) => l && allowedLangs.has(l.code) && l.code === def.code);
    return found ? { ...def, enabled: Boolean(found.enabled), isDefault: Boolean(found.isDefault) } : { ...def };
  });
  if (!languages.some((l) => l.isDefault)) {
    languages[0].isDefault = true;
    languages[0].enabled = true;
  }

  return {
    orders: Array.isArray(parsed.orders) ? parsed.orders : [],
    orderMeta: parsed.orderMeta && typeof parsed.orderMeta === 'object' ? parsed.orderMeta : {},
    looks: normalizedLooks,
    messages: Array.isArray(parsed.messages) ? parsed.messages : [],
    products: normalizedProducts,
    reviews: Array.isArray(parsed.reviews) ? parsed.reviews : [],
    wishlists: Array.isArray(parsed.wishlists) ? parsed.wishlists : [],
    sellers: Array.isArray(parsed.sellers) ? parsed.sellers : [],
    promotions: Array.isArray(parsed.promotions) ? parsed.promotions : [],
    tickets: Array.isArray(parsed.tickets) ? parsed.tickets : [],
    notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
    rewards: Array.isArray(parsed.rewards) ? parsed.rewards : [],
    analyticsEvents: Array.isArray(parsed.analyticsEvents) ? parsed.analyticsEvents : [],
    auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
    coupons:
      Array.isArray(parsed.coupons) && parsed.coupons.length > 0 ? parsed.coupons : base.coupons,
    settings: {
      ...DEFAULT_PLATFORM_SETTINGS,
      ...(parsed.settings ?? {}),
      defaultCountry: resolveStoreCountry(parsed.settings?.defaultCountry),
      defaultCurrency: resolveStoreCurrency(parsed.settings?.defaultCurrency),
    },
    events: mergeEventConfigs(parsed.events),
    fxConfig: { ...DEFAULT_FX_CONFIG, ...(parsed.fxConfig ?? {}) },
    fxCache: { ...DEFAULT_FX_CACHE, ...(parsed.fxCache ?? {}) },
    languages,
    broadcastLogs: Array.isArray(parsed.broadcastLogs) ? parsed.broadcastLogs : [],
    adminSecurity: {
      ...DEFAULT_ADMIN_SECURITY_STATE,
      ...(parsed.adminSecurity ?? {}),
      recoveryCodeHashes: Array.isArray(parsed.adminSecurity?.recoveryCodeHashes)
        ? parsed.adminSecurity!.recoveryCodeHashes
        : [],
      trustedDevices: Array.isArray(parsed.adminSecurity?.trustedDevices)
        ? parsed.adminSecurity!.trustedDevices
        : [],
      recentLogins: Array.isArray(parsed.adminSecurity?.recentLogins)
        ? parsed.adminSecurity!.recentLogins
        : [],
    },
    garmentManifests: (() => {
      const saved = Array.isArray(parsed.garmentManifests)
        ? parsed.garmentManifests.filter((m) => m && activeGarmentSet.has(m.garmentType))
        : [];
      return saved.length > 0 ? saved : base.garmentManifests;
    })(),
    productionJobs: Array.isArray(parsed.productionJobs) ? parsed.productionJobs : [],
    tryOnJobs: Array.isArray(parsed.tryOnJobs) ? parsed.tryOnJobs : [],
    aiUsage: { ...base.aiUsage, ...(parsed.aiUsage ?? {}) },
    roadmap: sanitizeRoadmapState(parsed.roadmap),
  };
}

export function appendAuditLog(
  store: AscentStoreData,
  actorUid: string,
  actorEmail: string,
  action: string,
  targetType: string,
  targetId: string,
  summary: string,
): void {
  const entry: AuditLogEntry = {
    id: `audit_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    actorUid,
    actorEmail,
    action,
    targetType,
    targetId,
    summary: summary.slice(0, 240),
    createdAt: Date.now(),
  };
  store.auditLogs = [entry, ...store.auditLogs].slice(0, 500);
}

export function pushNotification(
  store: AscentStoreData,
  userUid: string,
  userEmail: string,
  type: NotificationItem['type'],
  title: string,
  body: string,
  linkView?: string,
): void {
  const note: NotificationItem = {
    id: `notif_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    userUid,
    userEmail: userEmail.toLowerCase(),
    type,
    title: title.slice(0, 100),
    body: body.slice(0, 320),
    read: false,
    ...(linkView ? { linkView } : {}),
    createdAt: Date.now(),
  };
  store.notifications = [note, ...store.notifications].slice(0, 500);
}
