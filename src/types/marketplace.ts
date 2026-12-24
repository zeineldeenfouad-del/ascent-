import type { GarmentCategory, GarmentColor, GarmentSize, GarmentType, StudioConfig } from './studio.ts';

export type ThemeMode = 'light' | 'dark';

export type LocaleCode = 'en' | 'ar' | 'ckb';

export type CurrencyCode = 'USD' | 'IQD';

export type CountryCode =
  | 'US'
  | 'GB'
  | 'AE'
  | 'SA'
  | 'IQ'
  | 'DE'
  | 'FR'
  | 'ES'
  | 'CA'
  | 'TR';

export type MarketplaceTab =
  | 'home'
  | 'rising'
  | 'trending'
  | 'favorites'
  | 'categories'
  | 'account';

export type SecondaryView =
  | 'none'
  | 'search'
  | 'category_detail'
  | 'product_detail'
  | 'checkout'
  | 'admin'
  | 'help'
  | 'studio'
  | 'welcome_auth';

export type MarketplaceCategoryId =
  | 'mens-clothing'
  | 'womens-clothing'
  | 'kids-clothing'
  | 'shoes'
  | 'sportswear'
  | 'basketball'
  | 'football'
  | 'accessories'
  | 'bags'
  | 'watches'
  | 'electronics'
  | 'gaming'
  | 'home-living'
  | 'beauty'
  | 'lifestyle'
  | 'new-arrivals';

export interface MarketplaceCategoryMeta {
  id: MarketplaceCategoryId;
  label: string;
  shortLabel: string;
  description: string;
  subcategories: string[];
  accentHex: string;
  imageKey?:
    | 'footwear'
    | 'electronics'
    | 'watches'
    | 'home'
    | 'hero'
    | 'studio'
    | 'kidsHoodie'
    | 'kidsBackpack'
    | 'beauty'
    | 'accessories'
    | 'gaming'
    | 'lifestyle';
  previewGarment?: GarmentType;
}

export interface MarketplaceProductStats {
  views: number;
  searches: number;
  cartAdds: number;
  wishlistAdds: number;
  purchases: number;
  ratingSum: number;
  reviewCount: number;
}

export interface MarketplaceProduct {
  id: string;
  sku: string;
  slug: string;
  title: string;
  subtitle: string;
  brand: string;
  description: string;
  sellerId: string;
  sellerName: string;
  sellerVerified: boolean;
  price: number;
  previousPrice?: number;
  currency: 'USD';
  stockQty: number;
  availability: 'in_stock' | 'low_stock' | 'out_of_stock';
  categories: MarketplaceCategoryId[];
  primaryCategory: MarketplaceCategoryId;
  subcategory: string;
  sizes: string[];
  colors: string[];
  materials: string;
  specs: Record<string, string>;
  returnPolicy: string;
  deliveryEstimateDays: string;
  images: string[];
  videoUrl?: string;
  model3dUrl?: string;
  customImageUrl?: string;
  printableZones?: string[];
  garmentType?: GarmentType;
  garmentCategory?: Exclude<GarmentCategory, 'all'>;
  garmentColor?: GarmentColor;
  isCustomizable: boolean;
  isJerseyKitOnly?: boolean;
  isNewArrival: boolean;
  isDeal: boolean;
  dealLabel?: string;
  originalCatalogPrice?: number;
  isFeatured?: boolean;
  hiddenFromStore?: boolean;
  isSponsored?: boolean;
  sponsoredLabel?: string;
  createdAt: number;
  updatedAt: number;
  status: 'active' | 'draft' | 'archived';
  stats: MarketplaceProductStats;
}

export type MarketplaceOrderStatus =
  | 'order_placed'
  | 'payment_confirmed'
  | 'processing'
  | 'packed'
  | 'shipped'
  | 'out_for_delivery'
  | 'delivered'
  | 'cancelled'
  | 'return_requested';

export interface MarketplaceOrderTimelineEvent {
  status: MarketplaceOrderStatus;
  label: string;
  timestamp: number;
  note?: string;
}

export interface ReturnOrCancelRequest {
  type: 'cancel' | 'return';
  reason: string;
  requestedAt: number;
  status: 'pending' | 'approved' | 'declined' | 'refunded';
  adminNote?: string;
  previousStatus?: MarketplaceOrderStatus;
  decidedAt?: number;
  decidedBy?: string;
  refundedAt?: number;
  refundAmountUsd?: number;
}

export interface ArtworkReviewRecord {
  status: 'pending' | 'approved' | 'rejected';
  note?: string;
  reviewedAt?: number;
  reviewedBy?: string;
}

export interface QualityCheckRecord {
  status: 'pending' | 'passed' | 'failed';
  note?: string;
  checkedAt?: number;
  checkedBy?: string;
}

export type CourierCodStatus =
  | 'uncollected'
  | 'collected_by_courier'
  | 'partially_settled'
  | 'settled';

export interface CourierCodRecord {
  courierName: string;
  expectedUsd: number;
  collectedUsd: number;
  settledUsd: number;
  status: CourierCodStatus;
  collectedAt?: number;
  settledAt?: number;
  note?: string;
  updatedAt: number;
  updatedBy?: string;
}

export interface MarketplaceCartItem {
  id: string;
  productId: string;
  title: string;
  brand: string;
  price: number;
  previousPrice?: number;
  quantity: number;
  selectedSize?: string;
  selectedColor?: string;
  imageUrl?: string;
  garmentType?: GarmentType;
  sellerId: string;
  sellerName: string;
  customizationSummary?: string;
  customizationMeta?: {
    garment: GarmentType;
    color: GarmentColor;
    size: GarmentSize;
    fabricToneHex?: string;
    layersCount: number;
    basePrice: number;
    customizationTotal: number;
    layers?: Array<{
      id: string;
      designId: string;
      side: string;
      kind?: string;
      sizeTier?: string;
      label?: string;
      customText?: string;
      x: number;
      y: number;
      scale: number;
      rotation: number;
      removeBg?: boolean;
    }>;
    previewDataUrl?: string;
    backPreviewDataUrl?: string;
  };
  studioConfig?: StudioConfig;
  addedAt: number;
}

export interface ReviewRecord {
  id: string;
  productId: string;
  authorUid: string;
  authorName: string;
  authorEmail: string;
  rating: number;
  title: string;
  body: string;
  photoDataUrl?: string;
  verifiedPurchase: boolean;
  reportedCount: number;
  status: 'published' | 'flagged' | 'removed';
  createdAt: number;
  updatedAt: number;
}

export interface WishlistCollection {
  id: string;
  ownerUid: string;
  ownerEmail: string;
  name: string;
  productIds: string[];
  shareToken: string;
  isPublic: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface SellerProfile {
  id: string;
  ownerUid: string;
  ownerEmail: string;
  businessName: string;
  contactEmail: string;
  contactPhone: string;
  verificationNotes: string;
  storeDescription: string;
  storeLogoDataUrl?: string;
  categories: MarketplaceCategoryId[];
  status: 'pending' | 'approved' | 'rejected' | 'suspended';
  createdAt: number;
  updatedAt: number;
}

export interface PromotionCampaign {
  id: string;
  sellerId: string;
  sellerName: string;
  productId: string;
  productTitle: string;
  placement: 'sponsored_grid' | 'featured_banner' | 'trending_collection';
  headline: string;
  budgetUsd: number;
  status: 'pending' | 'active' | 'paused' | 'ended' | 'rejected';
  impressions: number;
  clicks: number;
  createdAt: number;
}

export interface SupportTicket {
  id: string;
  userUid: string;
  userEmail: string;
  userName: string;
  subject: string;
  category: 'order' | 'delivery' | 'return' | 'payment' | 'account' | 'seller' | 'other';
  orderNumber?: string;
  message: string;
  status: 'open' | 'in_progress' | 'resolved';
  replies: Array<{
    id: string;
    senderRole: 'customer' | 'admin';
    senderName: string;
    body: string;
    createdAt: number;
  }>;
  createdAt: number;
  updatedAt: number;
}

export interface NotificationItem {
  id: string;
  userUid: string;
  userEmail: string;
  type: 'order' | 'shipping' | 'promo' | 'wishlist' | 'seller' | 'security' | 'system';
  title: string;
  body: string;
  read: boolean;
  linkView?: string;
  createdAt: number;
}

export interface NotificationPreferences {
  orders: boolean;
  shipping: boolean;
  promotions: boolean;
  priceDrops: boolean;
  wishlistAlerts: boolean;
  sellerMessages: boolean;
  securityAlerts: boolean;
}

export interface RewardTransaction {
  id: string;
  userUid: string;
  userEmail: string;
  type: 'purchase_earn' | 'review_earn' | 'referral_bonus' | 'birthday_bonus' | 'redeem' | 'adjust';
  points: number;
  description: string;
  createdAt: number;
}

export interface UserAddress {
  id: string;
  label: string;
  recipientName: string;
  phone: string;
  street: string;
  city: string;
  stateOrRegion: string;
  postalCode: string;
  country: CountryCode;
  isDefault: boolean;
}

export interface PaymentMethodSummary {
  id: string;
  type: 'card' | 'cod';
  label: string;
  last4?: string;
  brand?: string;
  expiry?: string;
  isDefault: boolean;
}

export interface AuditLogEntry {
  id: string;
  actorUid: string;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
  createdAt: number;
}

export interface AnalyticsEvent {
  id: string;
  type: 'view' | 'search' | 'click' | 'cart_add' | 'wishlist_add' | 'purchase' | 'checkout_start';
  productId?: string;
  categoryId?: string;
  query?: string;
  userUid?: string;
  sessionId?: string;
  valueUsd?: number;
  createdAt: number;
}

export interface MarketplaceUserProfile {
  firstName: string;
  lastName: string;
  username: string;
  country: CountryCode;
  dateOfBirth?: string;
  photoDataUrl?: string;
  language: LocaleCode;
  currency: CurrencyCode;
  theme: ThemeMode;
  twoFactorEnabled: boolean;
  marketingOptIn: boolean;
  dataSharingOptIn: boolean;
  referralCode: string;
  addresses: UserAddress[];
  paymentMethods: PaymentMethodSummary[];
  notificationPrefs: NotificationPreferences;
}

export interface CustomizationPricingConfig {
  designTierPrices: {
    small: number;
    medium: number;
    large: number;
    xlarge: number;
  };
  nameTierPrices: {
    small: number;
    medium: number;
    large: number;
  };
}

export interface BulkPricingTier {
  minQty: number;
  discountPercent: number;
}

export interface IraqDeliveryZoneConfig {
  id: string;
  feeUsd: number | null;
  estimatedDelivery: string;
}

export interface PlatformSettings {
  globalShippingUsd: number;
  freeShippingThresholdUsd: number;
  codEnabledCountries: CountryCode[];
  onlinePaymentsMode: 'unconfigured_sandbox' | 'stripe_configured';
  maintenanceBanner: string;
  taxRatePercent: number;
  defaultCountry?: CountryCode;
  defaultCurrency?: CurrencyCode;
  flashSaleEnabled?: boolean;
  flashSaleHeadline?: string;
  flashSaleEndsAt?: string;
  customizationPricing?: CustomizationPricingConfig;
  bulkPricingTiers?: BulkPricingTier[];
  iraqDeliveryZones?: IraqDeliveryZoneConfig[];
}

export interface CouponSpec {
  code: string;
  discountType?: 'percent' | 'fixed';
  discountRate: number;
  fixedAmountUsd?: number;
  minSubtotalUsd: number;
  label: string;
  active: boolean;
  expiresAt?: string;
  maxUses?: number;
  usedCount?: number;
  pointsCost?: number;
}

export interface FxRateConfig {
  mode: 'live_api' | 'market_override' | 'manual_fallback';
  marketUsdToIqdRate: number;
  manualFallbackUsdToIqdRate: number;
  iqdRoundingStep: number; // e.g., 1, 250, 500, 1000
  refreshIntervalHours: number;
  staleAfterHours: number;
}

export interface FxRateSnapshot {
  baseCurrency: 'USD';
  quoteCurrency: 'IQD';
  liveOfficialRate: number | null;
  effectiveRate: number;
  source: 'live_api' | 'market_override' | 'manual_fallback';
  provider: string;
  iqdRoundingStep: number;
  lastUpdatedAt: number | null;
  lastAttemptAt: number | null;
  lastError?: string;
  isStale: boolean;
}

export interface LanguageConfig {
  code: LocaleCode;
  name: string;
  nativeName: string;
  dir: 'ltr' | 'rtl';
  enabled: boolean;
  isDefault: boolean;
}

export interface AdminTrustedDevice {
  id: string;
  label: string;
  userAgent: string;
  status: 'approved' | 'pending' | 'revoked';
  createdAt: number;
  lastSeenAt: number;
  lastEmail: string;
}

export interface AdminLoginEvent {
  id: string;
  email: string;
  deviceId: string;
  outcome: 'success' | 'denied_untrusted_device' | 'denied_2fa' | 'denied_unauthorized' | 'recovery_used';
  ipSummary: string;
  userAgent: string;
  createdAt: number;
}

export interface AdminSecurityPublicState {
  totpEnabled: boolean;
  requireTrustedDevice: boolean;
  sessionTtlMinutes: number;
  recoveryCodesRemaining: number;
  trustedDevices: AdminTrustedDevice[];
  recentLogins: AdminLoginEvent[];
  currentDeviceId: string;
  currentDeviceTrusted: boolean;
  recoveryInstructions: string;
}

export interface AdminBroadcastLog {
  id: string;
  title: string;
  body: string;
  type: NotificationItem['type'];
  audience: 'all_customers' | 'recent_buyers';
  recipientCount: number;
  sentBy: string;
  createdAt: number;
}

export const ADMIN_EMAILS: ReadonlyArray<string> = [
  'hussamzeineldeen@gmail.com',
  'zeineldeenfouad@gmail.com',
];

/** Owner rights need a sign-in whose email address has been verified. */
export function isVerifiedStoreOwner(
  user: { email: string; emailVerified: boolean } | null,
  appOwnerEmail?: string,
): boolean {
  if (!user || !user.emailVerified) return false;
  return isAuthorizedAdminEmail(user.email) || (Boolean(appOwnerEmail) && user.email === appOwnerEmail);
}

export function isAuthorizedAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return ADMIN_EMAILS.includes(email.trim().toLowerCase());
}
