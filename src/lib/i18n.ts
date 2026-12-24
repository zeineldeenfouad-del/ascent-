import type { CountryCode, CurrencyCode, LocaleCode } from '../types/marketplace.ts';

export interface CurrencyConfig {
  code: CurrencyCode;
  symbol: string;
  label: string;
  nativeLabel: string;
  rateFromUsd: number;
  decimals: number;
}

export const DEFAULT_USD_TO_IQD_RATE = 1310;
export const DEFAULT_IQD_ROUNDING_STEP = 250;

export const CURRENCIES: Record<CurrencyCode, CurrencyConfig> = {
  USD: {
    code: 'USD',
    symbol: '$',
    label: 'US Dollar',
    nativeLabel: 'USD ($)',
    rateFromUsd: 1,
    decimals: 2,
  },
  IQD: {
    code: 'IQD',
    symbol: 'IQD ',
    label: 'Iraqi Dinar',
    nativeLabel: 'IQD (د.ع)',
    rateFromUsd: DEFAULT_USD_TO_IQD_RATE,
    decimals: 0,
  },
};

export interface CountryConfig {
  code: CountryCode;
  name: string;
  region: string;
  defaultCurrency: CurrencyCode;
  shippingDays: string;
  baseShippingUsd: number;
  supportsCod: boolean;
}

export const COUNTRIES: CountryConfig[] = [
  { code: 'IQ', name: 'Iraq', region: 'Middle East', defaultCurrency: 'IQD', shippingDays: '2–4 business days', baseShippingUsd: 5, supportsCod: true },
  { code: 'US', name: 'United States', region: 'North America', defaultCurrency: 'USD', shippingDays: '3–5 business days', baseShippingUsd: 7, supportsCod: false },
  { code: 'CA', name: 'Canada', region: 'North America', defaultCurrency: 'USD', shippingDays: '4–6 business days', baseShippingUsd: 9, supportsCod: false },
  { code: 'GB', name: 'United Kingdom', region: 'Europe', defaultCurrency: 'USD', shippingDays: '3–5 business days', baseShippingUsd: 8, supportsCod: false },
  { code: 'DE', name: 'Germany', region: 'Europe', defaultCurrency: 'USD', shippingDays: '3–6 business days', baseShippingUsd: 8, supportsCod: false },
  { code: 'FR', name: 'France', region: 'Europe', defaultCurrency: 'USD', shippingDays: '3–6 business days', baseShippingUsd: 8, supportsCod: false },
  { code: 'ES', name: 'Spain', region: 'Europe', defaultCurrency: 'USD', shippingDays: '4–7 business days', baseShippingUsd: 9, supportsCod: false },
  { code: 'AE', name: 'United Arab Emirates', region: 'Middle East', defaultCurrency: 'USD', shippingDays: '2–4 business days', baseShippingUsd: 6, supportsCod: true },
  { code: 'SA', name: 'Saudi Arabia', region: 'Middle East', defaultCurrency: 'USD', shippingDays: '3–5 business days', baseShippingUsd: 7, supportsCod: true },
  { code: 'TR', name: 'Turkey', region: 'EMEA', defaultCurrency: 'USD', shippingDays: '4–6 business days', baseShippingUsd: 8, supportsCod: true },
];

/** Where orders can be placed. Until a card processor is connected, that is cash on delivery only. */
export const COD_COUNTRIES = COUNTRIES.filter((c) => c.supportsCod);

/** The given country when it can be ordered to, otherwise the shop's home country. */
export function orderableCountry(code: CountryCode): CountryCode {
  return COD_COUNTRIES.some((c) => c.code === code) ? code : 'IQ';
}

export const DEFAULT_STORE_COUNTRY: CountryCode = 'IQ';
export const DEFAULT_STORE_CURRENCY: CurrencyCode = 'IQD';

export function resolveStoreCountry(
  value: unknown,
  fallback: CountryCode = DEFAULT_STORE_COUNTRY,
): CountryCode {
  if (typeof value === 'string') {
    const normalized = value.trim().toUpperCase();
    if (COUNTRIES.some((c) => c.code === normalized)) {
      return normalized as CountryCode;
    }
  }
  return fallback;
}

export function resolveStoreCurrency(
  value: unknown,
  fallback: CurrencyCode = DEFAULT_STORE_CURRENCY,
): CurrencyCode {
  if (typeof value === 'string') {
    const normalized = value.trim().toUpperCase();
    if (normalized === 'USD' || normalized === 'IQD') {
      return normalized as CurrencyCode;
    }
  }
  return fallback;
}

export interface FormatMoneyOptions {
  usdToIqdRate?: number;
  iqdRoundingStep?: number;
}

export function roundIqd(amountIqd: number, step = DEFAULT_IQD_ROUNDING_STEP): number {
  const safeStep = Number.isFinite(step) && step >= 1 ? Math.round(step) : 1;
  if (safeStep <= 1) return Math.round(amountIqd);
  return Math.round(amountIqd / safeStep) * safeStep;
}

export function convertUsdToIqd(
  amountUsd: number,
  rate: number = DEFAULT_USD_TO_IQD_RATE,
  roundingStep: number = DEFAULT_IQD_ROUNDING_STEP,
): number {
  const safeRate = Number.isFinite(rate) && rate > 0 ? rate : DEFAULT_USD_TO_IQD_RATE;
  return roundIqd(amountUsd * safeRate, roundingStep);
}

export function formatMoney(
  amountUsd: number,
  currency: CurrencyCode = 'USD',
  options?: FormatMoneyOptions | number,
): string {
  const rate =
    typeof options === 'number'
      ? options
      : options?.usdToIqdRate ?? DEFAULT_USD_TO_IQD_RATE;
  const roundingStep =
    typeof options === 'object' && options?.iqdRoundingStep !== undefined
      ? options.iqdRoundingStep
      : DEFAULT_IQD_ROUNDING_STEP;

  if (currency === 'IQD') {
    const rounded = convertUsdToIqd(amountUsd, rate, roundingStep);
    return `IQD ${rounded.toLocaleString('en-US', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    })}`;
  }

  const formatted = (Number.isFinite(amountUsd) ? amountUsd : 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `$${formatted}`;
}

export function getCountryConfig(code: CountryCode): CountryConfig {
  return COUNTRIES.find((c) => c.code === code) ?? COUNTRIES[0];
}

export const COUNTRY_LOCALIZATION: Record<
  CountryCode,
  { ar: { name: string; region: string }; ckb: { name: string; region: string } }
> = {
  IQ: {
    ar: { name: 'العراق', region: 'الشرق الأوسط' },
    ckb: { name: 'عێراق', region: 'ڕۆژهەڵاتی ناوەڕاست' },
  },
  US: {
    ar: { name: 'الولايات المتحدة', region: 'أمريكا الشمالية' },
    ckb: { name: 'ویلایەتە یەکگرتووەکان', region: 'ئەمریکای باکوور' },
  },
  CA: {
    ar: { name: 'كندا', region: 'أمريكا الشمالية' },
    ckb: { name: 'کەنەدا', region: 'ئەمریکای باکوور' },
  },
  GB: {
    ar: { name: 'المملكة المتحدة', region: 'أوروبا' },
    ckb: { name: 'شانشینی یەکگرتوو', region: 'ئەورووپا' },
  },
  DE: {
    ar: { name: 'ألمانيا', region: 'أوروبا' },
    ckb: { name: 'ئەڵمانیا', region: 'ئەورووپا' },
  },
  FR: {
    ar: { name: 'فرنسا', region: 'أوروبا' },
    ckb: { name: 'فەرەنسا', region: 'ئەورووپا' },
  },
  ES: {
    ar: { name: 'إسبانيا', region: 'أوروبا' },
    ckb: { name: 'ئیسپانیا', region: 'ئەورووپا' },
  },
  AE: {
    ar: { name: 'الإمارات العربية المتحدة', region: 'الشرق الأوسط' },
    ckb: { name: 'ئیماراتی یەکگرتووی عەرەبی', region: 'ڕۆژهەڵاتی ناوەڕاست' },
  },
  SA: {
    ar: { name: 'المملكة العربية السعودية', region: 'الشرق الأوسط' },
    ckb: { name: 'سعودیە', region: 'ڕۆژهەڵاتی ناوەڕاست' },
  },
  TR: {
    ar: { name: 'تركيا', region: 'أوروبا والشرق الأوسط' },
    ckb: { name: 'تورکیا', region: 'ئەورووپا و ڕۆژهەڵاتی ناوەڕاست' },
  },
};

export function localizeCountryName(code: CountryCode, locale: LocaleCode): string {
  const cfg = getCountryConfig(code);
  if (locale === 'en') return cfg.name;
  return COUNTRY_LOCALIZATION[cfg.code]?.[locale]?.name ?? cfg.name;
}

export function localizeCountryRegion(code: CountryCode, locale: LocaleCode): string {
  const cfg = getCountryConfig(code);
  if (locale === 'en') return cfg.region;
  return COUNTRY_LOCALIZATION[cfg.code]?.[locale]?.region ?? cfg.region;
}

export function localizeCurrencyLabel(code: CurrencyCode, locale: LocaleCode): string {
  if (locale === 'en') return CURRENCIES[code].label;
  if (code === 'IQD') return locale === 'ar' ? 'دينار عراقي' : 'دیناری عێراقی';
  return locale === 'ar' ? 'دولار أمريكي' : 'دۆلاری ئەمریکی';
}

export function localizeShippingDays(shippingDays: string, locale: LocaleCode): string {
  if (locale === 'en') return shippingDays;
  const trimmed = shippingDays.trim();
  const rangeMatch = trimmed.match(/^(\d+\s*[–-]\s*\d+|\d+)\s+business\s+days?$/i);
  if (rangeMatch) {
    const numPart = rangeMatch[1].replace(/\s+/g, '');
    return locale === 'ar' ? `${numPart} أيام عمل` : `${numPart} ڕۆژی کارکردن`;
  }
  const daysMatch = trimmed.match(/^(\d+\s*[–-]\s*\d+|\d+)\s+days?$/i);
  if (daysMatch) {
    const numPart = daysMatch[1].replace(/\s+/g, '');
    return locale === 'ar' ? `${numPart} أيام` : `${numPart} ڕۆژ`;
  }
  const hoursMatch = trimmed.match(/^(\d+\s*[–-]\s*\d+|\d+)\s+hours?$/i);
  if (hoursMatch) {
    const numPart = hoursMatch[1].replace(/\s+/g, '');
    return locale === 'ar' ? `${numPart} ساعة` : `${numPart} کاتژمێر`;
  }
  return shippingDays;
}

export function formatI18nTemplate(
  template: string,
  vars?: Record<string, string | number>,
): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (_, k: string) =>
    vars[k] !== undefined ? String(vars[k]) : `{${k}}`,
  );
}

export interface TranslationDict {
  brandSlogan: string;
  navHome: string;
  navRising: string;
  navTrending: string;
  navFavorites: string;
  navCategories: string;
  navAccount: string;
  navHomeShort: string;
  navRisingShort: string;
  navTrendingShort: string;
  navFavoritesShort: string;
  navCategoriesShort: string;
  navAccountShort: string;
  navStudio: string;
  navHelp: string;
  searchPlaceholder: string;
  cartLabel: string;
  addToCart: string;
  buyNow: string;
  viewProduct: string;
  customize3D: string;
  customizeShort: string;
  customizeJersey: string;
  backToStore: string;
  wishlistAdd: string;
  wishlistSaved: string;
  share: string;
  signIn: string;
  createAccount: string;
  continueGuest: string;
  emptyStateNoActivity: string;
  todaysDeals: string;
  newArrivals: string;
  recommendedForYou: string;
  popularCategories: string;
  recentlyViewed: string;
  continueShopping: string;
  bestSellers: string;
  featuredBrands: string;
  sponsored: string;
  lightMode: string;
  darkMode: string;
  aiAssistant: string;
  aiSearch: string;
  checkout: string;
  subtotal: string;
  shipping: string;
  discount: string;
  total: string;
  placeOrder: string;
  applyCode: string;
  staleRateWarning: string;
  liveRateLabel: string;
  marketRateLabel: string;
  manualRateLabel: string;
  lockedRateLabel: string;
  seasonalEventLabel: string;
  inStock: string;
  lowStock: string;
  outOfStock: string;
  officialStoreOnly: string;
  // Discovery, Search & Categories
  allCategories: string;
  browseCategories: string;
  viewAll: string;
  sortBy: string;
  sortFeatured: string;
  sortPriceLow: string;
  sortPriceHigh: string;
  sortNewest: string;
  sortPopular: string;
  filters: string;
  clearFilters: string;
  noProductsFound: string;
  searchResultsFor: string;
  recentSearches: string;
  itemsCountLabel: string;
  risingSubtitle: string;
  trendingSubtitle: string;
  favoritesSubtitle: string;
  // Product Detail
  selectSize: string;
  selectColor: string;
  chooseOptionsTitle: string;
  pleaseSelectSize: string;
  cancelLabel: string;
  closeLabel: string;
  quantity: string;
  bulkSavingsLabel: string;
  offBulk: string;
  description: string;
  specifications: string;
  shippingReturns: string;
  reviews: string;
  writeReview: string;
  submitReview: string;
  noReviewsYet: string;
  relatedProducts: string;
  customizableBadge: string;
  // Cart & Checkout
  yourCart: string;
  cartEmpty: string;
  cartEmptyHint: string;
  savedForLater: string;
  saveForLater: string;
  moveToCart: string;
  remove: string;
  promoCode: string;
  promoPlaceholder: string;
  freeLabel: string;
  tax: string;
  proceedToCheckout: string;
  checkoutTitle: string;
  stepShipping: string;
  stepDelivery: string;
  stepPayment: string;
  stepReview: string;
  fullName: string;
  emailAddress: string;
  phoneNumber: string;
  countryLabel: string;
  governorateLabel: string;
  selectGovernorate: string;
  cityLabel: string;
  shippingAddress: string;
  standardDelivery: string;
  expressDelivery: string;
  cashOnDelivery: string;
  codNote: string;
  nextStep: string;
  previousStep: string;
  orderConfirmed: string;
  orderNumber: string;
  placingOrder: string;
  // Account & Orders
  accountOverview: string;
  myOrders: string;
  wishlist: string;
  addresses: string;
  notifications: string;
  rewards: string;
  settingsLabel: string;
  signOut: string;
  signInPrompt: string;
  noOrdersYet: string;
  trackingNumber: string;
  carrierLabel: string;
  estimatedDelivery: string;
  requestCancel: string;
  requestReturn: string;
  cancelReasonPlaceholder: string;
  submitRequest: string;
  requestPending: string;
  requestApproved: string;
  requestDeclined: string;
  requestRefunded: string;
  addAddress: string;
  saveChanges: string;
  // Help Center
  helpCenterTitle: string;
  helpCenterSubtitle: string;
  faqTitle: string;
  contactSupport: string;
  ticketSubject: string;
  ticketMessage: string;
  sendTicket: string;
  yourTickets: string;
  // 3D Studio
  studioTitle: string;
  studioTabCloth: string;
  studioTabDesigns: string;
  studioTabAdjust: string;
  studioTabJersey: string;
  studioQuickLook: string;
  studioSelectGarment: string;
  studioGarmentColor: string;
  studioSize: string;
  studioPrintSide: string;
  studioAddCustomName: string;
  studioCustomNamePlaceholder: string;
  studioUploadArtwork: string;
  studioClearSide: string;
  studioResetView: string;
  studioRotateMode: string;
  studioMoveMode: string;
  studioSavedLooks: string;
  studioSizeGuide: string;
  studioOpenCatalog: string;
  studioOpen3DCatalog: string;
  studioAddedToCart: string;
  studioOrderPlaced: string;
  // Remaining storefront, event, cart, checkout, product, account, auth, help, and toast strings
  offAllItems: string;
  shopEventDeals: string;
  endsLabel: string;
  loadingLabel: string;
  noNotificationsYet: string;
  adminPanelLabel: string;
  ownerAdminSignIn: string;
  administratorDashboard: string;
  saveAmountLabel: string;
  resetZoom: string;
  zoomTexture: string;
  bulkTiersLabel: string;
  bulkPriceEach: string;
  lineTotalLabel: string;
  quickFavorites: string;
  materialsLabel: string;
  verifiedReviewHint: string;
  ratingLabel: string;
  reviewHeadlinePlaceholder: string;
  reviewBodyPlaceholder: string;
  optionalPhotoHint: string;
  verifiedPurchase: string;
  reportLabel: string;
  reviewReportedToast: string;
  reviewPublishedToast: string;
  verifiedReviewPublishedToast: string;
  reviewPhotoTooLargeToast: string;
  reviewBodyRequiredToast: string;
  reviewSubmitFailedToast: string;
  productLinkCopiedToast: string;
  bulkLineTag: string;
  standardSizeLabel: string;
  updatedLabel: string;
  serverVerifiedTotalsNote: string;
  checkoutContactError: string;
  checkoutAddressError: string;
  checkoutOrderFailed: string;
  decreaseQuantity: string;
  increaseQuantity: string;
  itemQuantityLabel: string;
  closeCartLabel: string;
  addedToCartToast: string;
  savedToWishlistToast: string;
  removedFromWishlistToast: string;
  savedToCollectionToast: string;
  removedFromCollectionToast: string;
  savedForLaterToast: string;
  movedToCartToast: string;
  continuingAsGuestToast: string;
  welcomeToast: string;
  accountCreatedLocalToast: string;
  signedInAsToast: string;
  signedInGoogleAsToast: string;
  signedOutToast: string;
  orderPlacedToast: string;
  savedLookToast: string;
  missingDesignError: string;
  liveActivitySignal: string;
  aiTrendDiscovery: string;
  liveAiTrendReport: string;
  basisLabel: string;
  aiTrendError: string;
  trendingLinkCopiedToast: string;
  shareCancelledToast: string;
  maxPriceLabel: string;
  aiSearchUnavailable: string;
  securityPrivacy: string;
  firstNameLabel: string;
  lastNameLabel: string;
  usernameLabel: string;
  emailVerificationLabel: string;
  verifiedLabel: string;
  unverifiedLabel: string;
  verifyLabel: string;
  verificationSentToast: string;
  verificationFailedToast: string;
  profilePhotoLabel: string;
  profilePhotoUpdatedToast: string;
  addressSavedToast: string;
  enterReasonFirstToast: string;
  cancelRequestedToast: string;
  returnRequestedToast: string;
  requestFailedToast: string;
  wishlistCollectionsTitle: string;
  collectionCreatedToast: string;
  collectionSyncError: string;
  newCollectionPlaceholder: string;
  createLabel: string;
  savedFavoritesTitle: string;
  savedFavoritesHint: string;
  shareLinkCopiedToast: string;
  collectionDeletedToast: string;
  addressLabelPlaceholder: string;
  paymentMethodsTitle: string;
  paymentMethodsCodDesc: string;
  availablePointsLabel: string;
  referralCodeLabel: string;
  ptsToNextTier: string;
  highestTierUnlocked: string;
  availableCouponsTitle: string;
  noCouponsNotice: string;
  pointsHistoryTitle: string;
  pointsHistoryEmpty: string;
  myReviewsTitle: string;
  noMyReviewsYet: string;
  notificationsPrefsTitle: string;
  noAlertsYet: string;
  loginSecurityTitle: string;
  passwordResetTitle: string;
  passwordResetHint: string;
  sendLinkLabel: string;
  passwordResetSentToast: string;
  passwordResetFailedToast: string;
  twoFactorTitle: string;
  twoFactorHint: string;
  marketingEmailsLabel: string;
  deleteAccountTitle: string;
  deleteAccountDesc: string;
  deleteAccountBtn: string;
  accountDeletedToast: string;
  accountDeleteFailedToast: string;
  skipIntroLabel: string;
  introPreparingLabel: string;
  replayIntroLabel: string;
  replayIntroDesc: string;
  artworkUpdateNeeded: string;
  artworkUpdateFallback: string;
  lockedFxLabel: string;
  ptsShort: string;
  aiSupportUnavailable: string;
  ticketRequiredFieldsToast: string;
  ticketSubmittedToast: string;
  ticketFailedToast: string;
  replyPlaceholder: string;
  replyLabel: string;
  replyFailedToast: string;
  authHeroHeadline: string;
  authHeroSubtext: string;
  authFirebaseNote: string;
  welcomeHeading: string;
  welcomeSubtext: string;
  loginToAccount: string;
  continueWithGoogle: string;
  storeOwnerAdminCta: string;
  passwordLabel: string;
  enterPasswordPlaceholder: string;
  showPasswordLabel: string;
  hidePasswordLabel: string;
  rememberMeLabel: string;
  forgotPasswordLink: string;
  loginBtn: string;
  signInWithGoogle: string;
  newToShopPrompt: string;
  passwordMinPlaceholder: string;
  confirmPasswordPlaceholder: string;
  maleFitPref: string;
  femaleFitPref: string;
  agreeTermsLabel: string;
  alreadyHaveAccountPrompt: string;
  resetPasswordTitle: string;
  resetPasswordDesc: string;
  sendRecoveryLink: string;
  backToSignIn: string;
  authEnterEmailPassError: string;
  authSignInFailed: string;
  authEnterNamesError: string;
  authValidEmailError: string;
  authWeakPasswordError: string;
  authPasswordMismatchError: string;
  authAcceptTermsError: string;
  authRegisterFailed: string;
  authAccountCreatedNotice: string;
  authEnterResetEmailError: string;
  authResetSentNotice: string;
  authResetFailedError: string;
  authGoogleFailedError: string;
  authEmailExistsError: string;
  authWrongPasswordError: string;
  authUserNotFoundError: string;
  authPopupClosedError: string;
  authPopupBlockedError: string;
  authNetworkError: string;
  authGenericError: string;
  aiDrawerSubtitle: string;
  aiDrawerWelcome: string;
  aiDrawerChip1: string;
  aiDrawerChip2: string;
  aiDrawerChip3: string;
  aiDrawerChecking: string;
  aiDrawerPlaceholder: string;
  aiDrawerError: string;
  aiDrawerSendLabel: string;
  homeDeliveryPromiseTitle: string;
  homeDeliveryPromiseDesc: string;
  helpDeliveryFaqAnswer: string;
  helpCodCountriesFaqAnswer: string;
}

const EN_DICT: TranslationDict = {
  brandSlogan: 'WEAR YOUR STYLE.',
  navHome: 'HOME',
  navRising: 'RISING PRODUCTS',
  navTrending: 'TRENDING NOW',
  navFavorites: 'CUSTOMER FAVORITES',
  navCategories: 'CATEGORIES',
  navAccount: 'ACCOUNT',
  navHomeShort: 'HOME',
  navRisingShort: 'RISING',
  navTrendingShort: 'TRENDING',
  navFavoritesShort: 'FAVORITES',
  navCategoriesShort: 'CATEGORIES',
  navAccountShort: 'ACCOUNT',
  navStudio: '3D Studio',
  navHelp: 'Help',
  searchPlaceholder: 'Search apparel, kids clothing, custom jerseys, brands...',
  cartLabel: 'Cart',
  addToCart: 'Add to Cart',
  buyNow: 'Buy Now',
  viewProduct: 'View Product',
  customize3D: 'CUSTOMIZE IN 3D STUDIO',
  customizeShort: 'CUSTOMIZE',
  customizeJersey: 'CUSTOMIZE NAME, NUMBER & CLUB',
  backToStore: 'Back to store',
  wishlistAdd: 'Add to Wishlist',
  wishlistSaved: 'Saved in Wishlist',
  share: 'Share',
  signIn: 'Sign In',
  createAccount: 'Create Account',
  continueGuest: 'Continue as Guest',
  emptyStateNoActivity: 'Activity metrics reflect real shopper interactions and update live.',
  todaysDeals: "Today's Deals",
  newArrivals: 'New Arrivals',
  recommendedForYou: 'Recommended For You',
  popularCategories: 'Popular Categories',
  recentlyViewed: 'Recently Viewed',
  continueShopping: 'Continue Shopping',
  bestSellers: 'Best Sellers',
  featuredBrands: 'Featured Brands',
  sponsored: 'Featured',
  lightMode: 'Light',
  darkMode: 'Dark',
  aiAssistant: 'AI Shopping Assistant',
  aiSearch: 'AI Search',
  checkout: 'Checkout',
  subtotal: 'Subtotal',
  shipping: 'Shipping',
  discount: 'Discount',
  total: 'Total',
  placeOrder: 'Place Order',
  applyCode: 'Apply',
  staleRateWarning: 'Exchange rate may be outdated — using last confirmed rate.',
  liveRateLabel: 'Live FX',
  marketRateLabel: 'Market Rate',
  manualRateLabel: 'Manual Rate',
  lockedRateLabel: 'Locked Order Rate',
  seasonalEventLabel: 'Seasonal Event',
  inStock: 'In Stock',
  lowStock: 'Low Stock',
  outOfStock: 'Out of Stock',
  officialStoreOnly: 'Official Ascent Shop Store',
  allCategories: 'All Categories',
  browseCategories: 'Browse Categories',
  viewAll: 'View All',
  sortBy: 'Sort by',
  sortFeatured: 'Featured',
  sortPriceLow: 'Price: Low to High',
  sortPriceHigh: 'Price: High to Low',
  sortNewest: 'Newest',
  sortPopular: 'Most Popular',
  filters: 'Filters',
  clearFilters: 'Clear Filters',
  noProductsFound: 'No products match your current selection.',
  searchResultsFor: 'Search results for',
  recentSearches: 'Recent Searches',
  itemsCountLabel: 'items',
  risingSubtitle: 'Fastest-rising styles gaining attention from shoppers right now.',
  trendingSubtitle: 'Top-viewed and most-ordered pieces across Ascent Shop.',
  favoritesSubtitle: 'Highest-rated pieces loved by verified shoppers.',
  selectSize: 'Select Size',
  selectColor: 'Select Color',
  chooseOptionsTitle: 'Choose Size & Color',
  pleaseSelectSize: 'Please select a size before adding to cart.',
  cancelLabel: 'Cancel',
  closeLabel: 'Close',
  quantity: 'Quantity',
  bulkSavingsLabel: 'Bulk discount',
  offBulk: 'off',
  description: 'Description',
  specifications: 'Specifications',
  shippingReturns: 'Shipping & Returns',
  reviews: 'Customer Reviews',
  writeReview: 'Write a Review',
  submitReview: 'Submit Review',
  noReviewsYet: 'No reviews yet. Be the first to share your thoughts.',
  relatedProducts: 'You May Also Like',
  customizableBadge: '3D Customizable',
  yourCart: 'Your Cart',
  cartEmpty: 'Your cart is empty',
  cartEmptyHint: 'Explore ready-to-wear essentials or customize your own garment in the 3D Studio.',
  savedForLater: 'Saved for Later',
  saveForLater: 'Save for Later',
  moveToCart: 'Move to Cart',
  remove: 'Remove',
  promoCode: 'Promo Code',
  promoPlaceholder: 'Enter discount code',
  freeLabel: 'Free',
  tax: 'Tax',
  proceedToCheckout: 'Proceed to Checkout',
  checkoutTitle: 'Checkout',
  stepShipping: 'Shipping',
  stepDelivery: 'Delivery',
  stepPayment: 'Payment',
  stepReview: 'Review',
  fullName: 'Full Name',
  emailAddress: 'Email Address',
  phoneNumber: 'Phone Number',
  countryLabel: 'Country',
  governorateLabel: 'Governorate',
  selectGovernorate: 'Select Iraqi governorate',
  cityLabel: 'City',
  shippingAddress: 'Street Address & Landmark',
  standardDelivery: 'Standard Delivery',
  expressDelivery: 'Express Delivery',
  cashOnDelivery: 'Cash on Delivery',
  codNote: 'Pay in cash when your courier delivers your order.',
  nextStep: 'Continue',
  previousStep: 'Back',
  orderConfirmed: 'Order Confirmed',
  orderNumber: 'Order Number',
  placingOrder: 'Placing Order…',
  accountOverview: 'Overview',
  myOrders: 'My Orders',
  wishlist: 'Wishlist',
  addresses: 'Addresses',
  notifications: 'Notifications',
  rewards: 'Rewards',
  settingsLabel: 'Settings',
  signOut: 'Sign Out',
  signInPrompt: 'Sign in to view your orders, saved looks, wishlist, and rewards.',
  noOrdersYet: 'You have not placed any orders yet.',
  trackingNumber: 'Tracking',
  carrierLabel: 'Courier',
  estimatedDelivery: 'Estimated Delivery',
  requestCancel: 'Request Cancellation',
  requestReturn: 'Request Return',
  cancelReasonPlaceholder: 'Tell us why you want to cancel or return this order...',
  submitRequest: 'Submit Request',
  requestPending: 'Pending Owner Review',
  requestApproved: 'Approved',
  requestDeclined: 'Declined',
  requestRefunded: 'Refunded',
  addAddress: 'Add Address',
  saveChanges: 'Save Changes',
  helpCenterTitle: 'Help & Support Center',
  helpCenterSubtitle: 'Answers to common questions about ordering, custom 3D printing, delivery, and returns.',
  faqTitle: 'Frequently Asked Questions',
  contactSupport: 'Contact Support',
  ticketSubject: 'Subject',
  ticketMessage: 'How can we help?',
  sendTicket: 'Send Message',
  yourTickets: 'Your Support Tickets',
  studioTitle: '3D Design Studio',
  studioTabCloth: 'Cloth',
  studioTabDesigns: 'Designs',
  studioTabAdjust: 'Adjust',
  studioTabJersey: 'Jersey Kit',
  studioQuickLook: 'Quick Look',
  studioSelectGarment: 'Select Garment',
  studioGarmentColor: 'Fabric Color',
  studioSize: 'Size',
  studioPrintSide: 'Print Side',
  studioAddCustomName: 'Add Custom Name',
  studioCustomNamePlaceholder: 'Type name or text...',
  studioUploadArtwork: 'Upload Artwork',
  studioClearSide: 'Clear Side',
  studioResetView: 'Reset View',
  studioRotateMode: 'Rotate 3D',
  studioMoveMode: 'Move Print',
  studioSavedLooks: 'Saved Looks',
  studioSizeGuide: 'Size Guide',
  studioOpenCatalog: 'Design Catalog',
  studioOpen3DCatalog: '3D Garments',
  studioAddedToCart: 'Custom piece added to cart.',
  studioOrderPlaced: 'Order placed successfully.',
  offAllItems: '{n}% OFF ALL ITEMS',
  shopEventDeals: 'Shop Event Deals ({n})',
  endsLabel: 'Ends {v}',
  loadingLabel: 'Loading…',
  noNotificationsYet: 'No notifications yet. Order updates, shipping alerts, and price drops appear here.',
  adminPanelLabel: 'Admin Panel',
  ownerAdminSignIn: 'Owner Admin Sign-In',
  administratorDashboard: 'Administrator Dashboard',
  saveAmountLabel: 'Save {v}',
  resetZoom: 'Reset Zoom',
  zoomTexture: 'Zoom Texture',
  bulkTiersLabel: 'Bulk tiers:',
  bulkPriceEach: 'Bulk price: {price} each (−{pct}%)',
  lineTotalLabel: 'Line total: {total} (save {save})',
  quickFavorites: 'Quick Favorites',
  materialsLabel: 'Materials',
  verifiedReviewHint: 'Verified purchases automatically receive a badge and +15 Ascent Rewards points.',
  ratingLabel: 'Rating',
  reviewHeadlinePlaceholder: 'Review headline',
  reviewBodyPlaceholder: 'Share honest feedback on fit, quality, or delivery...',
  optionalPhotoHint: 'Optional Photo (under 900 KB)',
  verifiedPurchase: 'Verified Purchase',
  reportLabel: 'Report',
  reviewReportedToast: 'Review reported for moderation.',
  reviewPublishedToast: 'Review published.',
  verifiedReviewPublishedToast: 'Verified review published! +15 Ascent Rewards earned.',
  reviewPhotoTooLargeToast: 'Please choose an image under 900 KB.',
  reviewBodyRequiredToast: 'Please write a short review before submitting.',
  reviewSubmitFailedToast: 'Unable to submit review.',
  productLinkCopiedToast: 'Product link copied.',
  bulkLineTag: '−{pct}% bulk ({price}/ea)',
  standardSizeLabel: 'Standard',
  updatedLabel: 'Updated:',
  serverVerifiedTotalsNote: 'Totals are recomputed and verified on the Ascent Shop server.',
  checkoutContactError: 'Please enter your name, a valid email, and a valid phone number.',
  checkoutAddressError: 'Please enter a complete city and street address.',
  checkoutOrderFailed: 'Order could not be placed. Please retry.',
  decreaseQuantity: 'Decrease quantity',
  increaseQuantity: 'Increase quantity',
  itemQuantityLabel: 'Item quantity',
  closeCartLabel: 'Close cart',
  addedToCartToast: 'Added {qty}"{title}" to cart.',
  savedToWishlistToast: 'Saved "{title}" to your wishlist.',
  removedFromWishlistToast: 'Removed "{title}" from wishlist.',
  savedToCollectionToast: 'Saved to {name}.',
  removedFromCollectionToast: 'Removed from {name}.',
  savedForLaterToast: 'Saved "{title}" for later.',
  movedToCartToast: 'Moved "{title}" back to cart.',
  continuingAsGuestToast: 'Continuing as guest.',
  welcomeToast: 'Welcome to Ascent Shop!',
  accountCreatedLocalToast: 'Account created locally.',
  signedInAsToast: 'Signed in as {name}',
  signedInGoogleAsToast: 'Signed in with Google as {name}',
  signedOutToast: 'Signed out.',
  orderPlacedToast: 'Order {num} placed.',
  savedLookToast: 'Saved look "{name}".',
  missingDesignError: 'The design for "{title}" is missing. Remove it and add it again.',
  liveActivitySignal: 'Live Activity Signal',
  aiTrendDiscovery: 'AI Trend Discovery',
  liveAiTrendReport: 'Live AI Trend Report',
  basisLabel: 'Basis:',
  aiTrendError: 'Unable to run AI Trend Discovery.',
  trendingLinkCopiedToast: 'Trending page link copied.',
  shareCancelledToast: 'Share cancelled.',
  maxPriceLabel: 'Max {price}',
  aiSearchUnavailable: 'AI Search is currently unavailable.',
  securityPrivacy: 'Security & Privacy',
  firstNameLabel: 'First name',
  lastNameLabel: 'Last name',
  usernameLabel: 'Username',
  emailVerificationLabel: 'Email Verification',
  verifiedLabel: 'Verified',
  unverifiedLabel: 'Unverified',
  verifyLabel: 'Verify',
  verificationSentToast: 'Verification email sent.',
  verificationFailedToast: 'Could not send verification email right now.',
  profilePhotoLabel: 'Profile Photo',
  profilePhotoUpdatedToast: 'Profile photo updated.',
  addressSavedToast: 'Address saved.',
  enterReasonFirstToast: 'Please enter a short reason first.',
  cancelRequestedToast: 'Cancellation requested.',
  returnRequestedToast: 'Return requested.',
  requestFailedToast: 'Unable to submit request.',
  wishlistCollectionsTitle: 'Wishlist & Collections',
  collectionCreatedToast: 'Collection created.',
  collectionSyncError: 'Sign in with a verified account to sync collections.',
  newCollectionPlaceholder: 'New collection name (e.g. Summer Kits)',
  createLabel: 'Create',
  savedFavoritesTitle: 'Saved Favorites',
  savedFavoritesHint: 'Tap the heart icon on any product to save it here.',
  shareLinkCopiedToast: 'Share link copied.',
  collectionDeletedToast: 'Collection deleted.',
  addressLabelPlaceholder: 'Label (Home / Office)',
  paymentMethodsTitle: 'Payment Methods',
  paymentMethodsCodDesc: 'Pay cash when your order arrives. Cash on Delivery is available in Iraq, the United Arab Emirates, Saudi Arabia and Turkey. Card payment is not available yet.',
  availablePointsLabel: 'Available Points',
  referralCodeLabel: 'Referral code:',
  ptsToNextTier: '{pts} pts to {tier}',
  highestTierUnlocked: 'Highest tier unlocked',
  availableCouponsTitle: 'Available Coupons',
  noCouponsNotice: 'No active discount codes right now. Check back during seasonal events.',
  pointsHistoryTitle: 'Points History',
  pointsHistoryEmpty: 'Earn points on completed orders and verified product reviews.',
  myReviewsTitle: 'My Reviews',
  noMyReviewsYet: 'You have not published any product reviews yet.',
  notificationsPrefsTitle: 'Notifications & Preferences',
  noAlertsYet: 'No alerts yet.',
  loginSecurityTitle: 'Login, Security & Privacy',
  passwordResetTitle: 'Password Reset',
  passwordResetHint: 'Send a secure reset link to {email}.',
  sendLinkLabel: 'Send Link',
  passwordResetSentToast: 'Password reset email sent.',
  passwordResetFailedToast: 'Unable to send password reset right now.',
  twoFactorTitle: 'Two-Factor Authentication Preference',
  twoFactorHint: 'SMS/TOTP enrollment requires Firebase Identity Platform MFA enabled in Console.',
  marketingEmailsLabel: 'Marketing & promotional emails',
  deleteAccountTitle: 'Delete Account Data',
  deleteAccountDesc: 'Deletes your saved wishlists, notifications, and looks from the backend and signs you out.',
  deleteAccountBtn: 'Delete My Data & Sign Out',
  accountDeletedToast: 'Account data deleted.',
  accountDeleteFailedToast: 'Unable to delete account data.',
  skipIntroLabel: 'Skip Intro',
  introPreparingLabel: 'Preparing the experience',
  replayIntroLabel: 'Replay Intro',
  replayIntroDesc: 'Watch the cinematic ASCENT SHOP launch introduction again.',
  artworkUpdateNeeded: 'Artwork update needed:',
  artworkUpdateFallback: 'Please contact support regarding your print artwork.',
  lockedFxLabel: 'Locked FX:',
  ptsShort: 'pts',
  aiSupportUnavailable: 'AI support is unavailable right now.',
  ticketRequiredFieldsToast: 'Please enter a subject, email, and message.',
  ticketSubmittedToast: 'Support ticket submitted.',
  ticketFailedToast: 'Unable to submit ticket.',
  replyPlaceholder: 'Add a follow-up reply...',
  replyLabel: 'Reply',
  replyFailedToast: 'Unable to send reply.',
  authHeroHeadline: 'Your global style destination, powered by 3D customization.',
  authHeroSubtext: 'Sign in for synced carts, multi-collection wishlists, verified order tracking, and Ascent Rewards.',
  authFirebaseNote: 'Protected sign-in · No plaintext passwords stored',
  welcomeHeading: 'Welcome to Ascent Shop',
  welcomeSubtext: 'Wear your style across curated global departments and our live 3D clothing customization studio.',
  loginToAccount: 'Login to Your Account',
  continueWithGoogle: 'Continue with Google',
  storeOwnerAdminCta: 'Store Owner? Open Admin Sign-In',
  passwordLabel: 'Password',
  enterPasswordPlaceholder: 'Enter password',
  showPasswordLabel: 'Show password',
  hidePasswordLabel: 'Hide password',
  rememberMeLabel: 'Remember me',
  forgotPasswordLink: 'Forgot password?',
  loginBtn: 'Login',
  signInWithGoogle: 'Sign in with Google',
  newToShopPrompt: 'New to Ascent Shop?',
  passwordMinPlaceholder: 'Password (6+ chars)',
  confirmPasswordPlaceholder: 'Confirm password',
  maleFitPref: 'Men fit preference',
  femaleFitPref: 'Women fit preference',
  agreeTermsLabel: 'I agree to the Ascent Shop Terms of Service and Privacy Policy. A verification email will be sent.',
  alreadyHaveAccountPrompt: 'Already have an account?',
  resetPasswordTitle: 'Reset Password',
  resetPasswordDesc: 'We will send a secure account recovery link to your email.',
  sendRecoveryLink: 'Send Recovery Link',
  backToSignIn: 'Back to Sign In',
  authEnterEmailPassError: 'Enter your email and password (minimum 6 characters).',
  authSignInFailed: 'Sign-in failed.',
  authEnterNamesError: 'Please enter your first name, last name, and username.',
  authValidEmailError: 'Please enter a valid email address.',
  authWeakPasswordError: 'Password must be at least 6 characters.',
  authPasswordMismatchError: 'Passwords do not match.',
  authAcceptTermsError: 'Please agree to the Terms of Service and Privacy Policy.',
  authRegisterFailed: 'Registration failed.',
  authAccountCreatedNotice: 'Account created! Please check your email to verify.',
  authEnterResetEmailError: 'Enter the email address registered to your account.',
  authResetSentNotice: 'If an account exists for that email, a password reset link has been sent.',
  authResetFailedError: 'Unable to send password reset email.',
  authGoogleFailedError: 'Google sign-in failed.',
  authEmailExistsError: 'An account with this email already exists. Sign in instead.',
  authWrongPasswordError: 'Incorrect password for this email address.',
  authUserNotFoundError: 'No account found for this email. Create an account first.',
  authPopupClosedError: 'Google sign-in window was closed before finishing. Click the button again to continue.',
  authPopupBlockedError: 'Your browser blocked the sign-in window. Allow popups for this site and try again.',
  authNetworkError: 'Network error while signing in. Check your connection and try again.',
  authGenericError: 'Authentication failed. Please try again.',
  aiDrawerSubtitle: 'Grounded in live Ascent Shop inventory',
  aiDrawerWelcome: 'Ask me to recommend outfits, compare garments, suggest gifts under a budget, or find custom football and basketball jerseys from the live Ascent Shop catalog.',
  aiDrawerChip1: 'Suggest a streetwear outfit under $60',
  aiDrawerChip2: 'Compare football and basketball jerseys',
  aiDrawerChip3: 'Best outerwear for cold weather',
  aiDrawerChecking: 'Checking live catalog...',
  aiDrawerPlaceholder: 'Ask about products, sizes, or jerseys...',
  aiDrawerError: 'Unable to reach AI Shopping Assistant right now.',
  aiDrawerSendLabel: 'Send message',
  homeDeliveryPromiseTitle: 'Tracked Delivery ({n} Countries)',
  homeDeliveryPromiseDesc: '{estimate} to {destination}. Cash on Delivery across {countries}.',
  helpDeliveryFaqAnswer: 'Estimated delivery to {destination} is {estimate}. Every shipped order displays live tracking milestones in Account → My Orders.',
  helpCodCountriesFaqAnswer: 'Cash on Delivery is currently supported in {countries}. Availability updates automatically based on your checkout country.',
};

const AR_DICT: TranslationDict = {
  brandSlogan: 'ارتدِ أسلوبك.',
  navHome: 'الرئيسية',
  navRising: 'منتجات صاعدة',
  navTrending: 'الرائج الآن',
  navFavorites: 'مفضلات العملاء',
  navCategories: 'الفئات',
  navAccount: 'حسابي',
  navHomeShort: 'الرئيسية',
  navRisingShort: 'صاعدة',
  navTrendingShort: 'الرائج',
  navFavoritesShort: 'المفضلات',
  navCategoriesShort: 'الفئات',
  navAccountShort: 'حسابي',
  navStudio: 'استوديو 3D',
  navHelp: 'مساعدة',
  searchPlaceholder: 'ابحث عن الملابس، ملابس الأطفال، القمصان الرياضية...',
  cartLabel: 'السلة',
  addToCart: 'أضف إلى السلة',
  buyNow: 'اشترِ الآن',
  viewProduct: 'عرض المنتج',
  customize3D: 'خصّص الآن في استوديو 3D',
  customizeShort: 'خصّص الآن',
  customizeJersey: 'خصّص الاسم والرقم والنادي',
  backToStore: 'العودة إلى المتجر',
  wishlistAdd: 'أضف إلى المفضلة',
  wishlistSaved: 'محفوظ في المفضلة',
  share: 'مشاركة',
  signIn: 'تسجيل الدخول',
  createAccount: 'إنشاء حساب',
  continueGuest: 'متابعة كضيف',
  emptyStateNoActivity: 'تعكس المؤشرات تفاعل المتسوقين الفعلي وتتحدث مباشرة.',
  todaysDeals: 'عروض اليوم',
  newArrivals: 'وصل حديثاً',
  recommendedForYou: 'مقترح لك',
  popularCategories: 'الفئات الشائعة',
  recentlyViewed: 'شاهدته مؤخراً',
  continueShopping: 'متابعة التسوق',
  bestSellers: 'الأكثر مبيعاً',
  featuredBrands: 'العلامات المميزة',
  sponsored: 'مميز',
  lightMode: 'فاتح',
  darkMode: 'داكن',
  aiAssistant: 'مساعد التسوق الذكي',
  aiSearch: 'بحث ذكي',
  checkout: 'إتمام الطلب',
  subtotal: 'المجموع الفرعي',
  shipping: 'الشحن',
  discount: 'الخصم',
  total: 'الإجمالي',
  placeOrder: 'تأكيد الطلب',
  applyCode: 'تطبيق',
  staleRateWarning: 'قد يكون سعر الصرف غير محدّث — يتم استخدام آخر سعر معتمد.',
  liveRateLabel: 'سعر مباشر',
  marketRateLabel: 'سعر السوق العراقي',
  manualRateLabel: 'سعر يدوي',
  lockedRateLabel: 'سعر الصرف المثبت للطلب',
  seasonalEventLabel: 'فعالية موسمية',
  inStock: 'متوفر',
  lowStock: 'كمية محدودة',
  outOfStock: 'غير متوفر',
  officialStoreOnly: 'متجر Ascent Shop الرسمي',
  allCategories: 'جميع الفئات',
  browseCategories: 'تصفح الفئات',
  viewAll: 'عرض الكل',
  sortBy: 'ترتيب حسب',
  sortFeatured: 'المميزة',
  sortPriceLow: 'السعر: من الأقل للأعلى',
  sortPriceHigh: 'السعر: من الأعلى للأقل',
  sortNewest: 'الأحدث',
  sortPopular: 'الأكثر شعبية',
  filters: 'تصفية',
  clearFilters: 'مسح التصفية',
  noProductsFound: 'لا توجد منتجات مطابقة لاختيارك حالياً.',
  searchResultsFor: 'نتائج البحث عن',
  recentSearches: 'عمليات البحث الأخيرة',
  itemsCountLabel: 'منتج',
  risingSubtitle: 'أكثر القطع الصاعدة التي يزداد الإقبال عليها الآن.',
  trendingSubtitle: 'أكثر القطع مشاهدةً وطلباً في متجر Ascent Shop.',
  favoritesSubtitle: 'أعلى المنتجات تقييماً ومفضلة لدى عملائنا.',
  selectSize: 'اختر المقاس',
  selectColor: 'اختر اللون',
  chooseOptionsTitle: 'اختر المقاس واللون',
  pleaseSelectSize: 'يرجى اختيار المقاس قبل الإضافة إلى السلة.',
  cancelLabel: 'إلغاء',
  closeLabel: 'إغلاق',
  quantity: 'الكمية',
  bulkSavingsLabel: 'خصم الجملة',
  offBulk: 'خصم',
  description: 'الوصف',
  specifications: 'المواصفات',
  shippingReturns: 'الشحن والإرجاع',
  reviews: 'تقييمات العملاء',
  writeReview: 'أضف تقييمك',
  submitReview: 'إرسال التقييم',
  noReviewsYet: 'لا توجد تقييمات بعد. كن أول من يشاركنا رأيه.',
  relatedProducts: 'منتجات قد تعجبك',
  customizableBadge: 'قابل للتخصيص 3D',
  yourCart: 'سلة التسوق',
  cartEmpty: 'سلة التسوق فارغة',
  cartEmptyHint: 'تصفح الملابس الجاهزة أو صمّم قطعتك الخاصة في استوديو 3D.',
  savedForLater: 'محفوظ لوقت لاحق',
  saveForLater: 'حفظ لوقت لاحق',
  moveToCart: 'نقل إلى السلة',
  remove: 'حذف',
  promoCode: 'كود الخصم',
  promoPlaceholder: 'أدخل كود الخصم',
  freeLabel: 'مجاني',
  tax: 'الضريبة',
  proceedToCheckout: 'المتابعة لإتمام الطلب',
  checkoutTitle: 'إتمام الطلب',
  stepShipping: 'عنوان الشحن',
  stepDelivery: 'التوصيل',
  stepPayment: 'الدفع',
  stepReview: 'المراجعة',
  fullName: 'الاسم الكامل',
  emailAddress: 'البريد الإلكتروني',
  phoneNumber: 'رقم الهاتف',
  countryLabel: 'الدولة',
  governorateLabel: 'المحافظة',
  selectGovernorate: 'اختر المحافظة العراقية',
  cityLabel: 'المدينة',
  shippingAddress: 'العنوان وأقرب نقطة دالة',
  standardDelivery: 'توصيل قياسي',
  expressDelivery: 'توصيل سريع',
  cashOnDelivery: 'الدفع عند الاستلام',
  codNote: 'ادفع نقداً للمندوب عند استلام طلبك.',
  nextStep: 'متابعة',
  previousStep: 'رجوع',
  orderConfirmed: 'تم تأكيد طلبك بنجاح',
  orderNumber: 'رقم الطلب',
  placingOrder: 'جارٍ إرسال الطلب…',
  accountOverview: 'نظرة عامة',
  myOrders: 'طلباتي',
  wishlist: 'المفضلة',
  addresses: 'العناوين',
  notifications: 'الإشعارات',
  rewards: 'المكافآت',
  settingsLabel: 'الإعدادات',
  signOut: 'تسجيل الخروج',
  signInPrompt: 'سجّل الدخول لعرض طلباتك وتصاميمك المحفوظة والمفضلة.',
  noOrdersYet: 'لم تقم بأي طلبات بعد.',
  trackingNumber: 'رقم التتبع',
  carrierLabel: 'شركة التوصيل',
  estimatedDelivery: 'موعد التوصيل المتوقع',
  requestCancel: 'طلب إلغاء',
  requestReturn: 'طلب إرجاع',
  cancelReasonPlaceholder: 'اكتب سبب رغبتك في إلغاء أو إرجاع الطلب...',
  submitRequest: 'إرسال الطلب',
  requestPending: 'بانتظار مراجعة الإدارة',
  requestApproved: 'تمت الموافقة',
  requestDeclined: 'مرفوض',
  requestRefunded: 'تم استرداد المبلغ',
  addAddress: 'إضافة عنوان',
  saveChanges: 'حفظ التغييرات',
  helpCenterTitle: 'مركز المساعدة والدعم',
  helpCenterSubtitle: 'إجابات حول الطلب والطباعة ثلاثية الأبعاد والتوصيل والإرجاع.',
  faqTitle: 'الأسئلة الشائعة',
  contactSupport: 'تواصل مع الدعم',
  ticketSubject: 'الموضوع',
  ticketMessage: 'كيف يمكننا مساعدتك؟',
  sendTicket: 'إرسال الرسالة',
  yourTickets: 'تذاكر الدعم الخاصة بك',
  studioTitle: 'استوديو التصميم 3D',
  studioTabCloth: 'القطعة',
  studioTabDesigns: 'التصاميم',
  studioTabAdjust: 'التعديل',
  studioTabJersey: 'طقم رياضي',
  studioQuickLook: 'معاينة سريعة',
  studioSelectGarment: 'اختر القطعة',
  studioGarmentColor: 'لون القماش',
  studioSize: 'المقاس',
  studioPrintSide: 'جهة الطباعة',
  studioAddCustomName: 'إضافة اسم مخصص',
  studioCustomNamePlaceholder: 'اكتب الاسم أو النص...',
  studioUploadArtwork: 'رفع تصميمك',
  studioClearSide: 'مسح الجهة',
  studioResetView: 'إعادة ضبط العرض',
  studioRotateMode: 'تدوير 3D',
  studioMoveMode: 'تحريك الطباعة',
  studioSavedLooks: 'التصاميم المحفوظة',
  studioSizeGuide: 'دليل المقاسات',
  studioOpenCatalog: 'مكتبة التصاميم',
  studioOpen3DCatalog: 'كتالوج القطع 3D',
  studioAddedToCart: 'تمت إضافة القطعة المخصصة إلى السلة.',
  studioOrderPlaced: 'تم تسجيل طلبك بنجاح.',
  offAllItems: 'خصم {n}% على جميع المنتجات',
  shopEventDeals: 'تسوّق عروض الفعالية ({n})',
  endsLabel: 'ينتهي {v}',
  loadingLabel: 'جارٍ التحميل…',
  noNotificationsYet: 'لا توجد إشعارات بعد. ستظهر هنا تحديثات الطلبات وتنبيهات الشحن وتخفيضات الأسعار.',
  adminPanelLabel: 'لوحة الإدارة',
  ownerAdminSignIn: 'دخول مالك المتجر',
  administratorDashboard: 'لوحة تحكم المدير',
  saveAmountLabel: 'وفّر {v}',
  resetZoom: 'إلغاء التكبير',
  zoomTexture: 'تكبير القماش',
  bulkTiersLabel: 'شرائح الجملة:',
  bulkPriceEach: 'سعر الجملة: {price} للقطعة (−{pct}%)',
  lineTotalLabel: 'إجمالي السطر: {total} (توفير {save})',
  quickFavorites: 'المفضلة السريعة',
  materialsLabel: 'الخامات',
  verifiedReviewHint: 'تحصل المشتريات الموثّقة تلقائياً على شارة و+15 نقطة في مكافآت Ascent.',
  ratingLabel: 'التقييم',
  reviewHeadlinePlaceholder: 'عنوان التقييم',
  reviewBodyPlaceholder: 'شاركنا رأيك الصادق حول المقاس أو الجودة أو التوصيل...',
  optionalPhotoHint: 'صورة اختيارية (أقل من 900 كيلوبايت)',
  verifiedPurchase: 'عملية شراء موثّقة',
  reportLabel: 'إبلاغ',
  reviewReportedToast: 'تم الإبلاغ عن التقييم للمراجعة.',
  reviewPublishedToast: 'تم نشر التقييم.',
  verifiedReviewPublishedToast: 'تم نشر التقييم الموثّق! كسبت +15 نقطة مكافآت.',
  reviewPhotoTooLargeToast: 'يرجى اختيار صورة أقل من 900 كيلوبايت.',
  reviewBodyRequiredToast: 'يرجى كتابة تقييم قصير قبل الإرسال.',
  reviewSubmitFailedToast: 'تعذّر إرسال التقييم.',
  productLinkCopiedToast: 'تم نسخ رابط المنتج.',
  bulkLineTag: '−{pct}% جملة ({price}/قطعة)',
  standardSizeLabel: 'قياسي',
  updatedLabel: 'آخر تحديث:',
  serverVerifiedTotalsNote: 'يتم إعادة حساب الإجمالي والتحقق منه على خادم Ascent Shop.',
  checkoutContactError: 'يرجى إدخال الاسم وبريد إلكتروني صحيح ورقم هاتف صحيح.',
  checkoutAddressError: 'يرجى إدخال المدينة والعنوان الكامل.',
  checkoutOrderFailed: 'تعذّر إتمام الطلب. يرجى المحاولة مجدداً.',
  decreaseQuantity: 'تقليل الكمية',
  increaseQuantity: 'زيادة الكمية',
  itemQuantityLabel: 'كمية المنتج',
  closeCartLabel: 'إغلاق السلة',
  addedToCartToast: 'تمت إضافة {qty}«{title}» إلى السلة.',
  savedToWishlistToast: 'تم حفظ «{title}» في المفضلة.',
  removedFromWishlistToast: 'تمت إزالة «{title}» من المفضلة.',
  savedToCollectionToast: 'تم الحفظ في {name}.',
  removedFromCollectionToast: 'تمت الإزالة من {name}.',
  savedForLaterToast: 'تم حفظ «{title}» لوقت لاحق.',
  movedToCartToast: 'تم نقل «{title}» إلى السلة.',
  continuingAsGuestToast: 'المتابعة كضيف.',
  welcomeToast: 'مرحباً بك في Ascent Shop!',
  accountCreatedLocalToast: 'تم إنشاء الحساب محلياً.',
  signedInAsToast: 'تم تسجيل الدخول باسم {name}',
  signedInGoogleAsToast: 'تم تسجيل الدخول عبر Google باسم {name}',
  signedOutToast: 'تم تسجيل الخروج.',
  orderPlacedToast: 'تم تأكيد الطلب {num}.',
  savedLookToast: 'تم حفظ التصميم «{name}».',
  missingDesignError: 'تصميم «{title}» غير مكتمل. يرجى إزالته وإضافته مجدداً.',
  liveActivitySignal: 'مؤشر النشاط المباشر',
  aiTrendDiscovery: 'اكتشاف الرائج بالذكاء الاصطناعي',
  liveAiTrendReport: 'تقرير الرائج المباشر بالذكاء الاصطناعي',
  basisLabel: 'المرجع:',
  aiTrendError: 'تعذّر تشغيل تحليل الرائج حالياً.',
  trendingLinkCopiedToast: 'تم نسخ رابط صفحة الرائج.',
  shareCancelledToast: 'تم إلغاء المشاركة.',
  maxPriceLabel: 'الحد الأقصى {price}',
  aiSearchUnavailable: 'البحث الذكي غير متاح حالياً.',
  securityPrivacy: 'الأمان والخصوصية',
  firstNameLabel: 'الاسم الأول',
  lastNameLabel: 'اسم العائلة',
  usernameLabel: 'اسم المستخدم',
  emailVerificationLabel: 'توثيق البريد الإلكتروني',
  verifiedLabel: 'موثّق',
  unverifiedLabel: 'غير موثّق',
  verifyLabel: 'توثيق',
  verificationSentToast: 'تم إرسال رسالة التوثيق.',
  verificationFailedToast: 'تعذّر إرسال رسالة التوثيق حالياً.',
  profilePhotoLabel: 'الصورة الشخصية',
  profilePhotoUpdatedToast: 'تم تحديث الصورة الشخصية.',
  addressSavedToast: 'تم حفظ العنوان.',
  enterReasonFirstToast: 'يرجى كتابة سبب قصير أولاً.',
  cancelRequestedToast: 'تم إرسال طلب الإلغاء.',
  returnRequestedToast: 'تم إرسال طلب الإرجاع.',
  requestFailedToast: 'تعذّر إرسال الطلب.',
  wishlistCollectionsTitle: 'المفضلة والقوائم',
  collectionCreatedToast: 'تم إنشاء القائمة.',
  collectionSyncError: 'سجّل الدخول بحساب موثّق لمزامنة القوائم.',
  newCollectionPlaceholder: 'اسم قائمة جديدة (مثلاً: أطقم الصيف)',
  createLabel: 'إنشاء',
  savedFavoritesTitle: 'المفضلات المحفوظة',
  savedFavoritesHint: 'اضغط على أيقونة القلب في أي منتج لحفظه هنا.',
  shareLinkCopiedToast: 'تم نسخ رابط المشاركة.',
  collectionDeletedToast: 'تم حذف القائمة.',
  addressLabelPlaceholder: 'التسمية (المنزل / العمل)',
  paymentMethodsTitle: 'طرق الدفع',
  paymentMethodsCodDesc: 'ادفع نقداً عند وصول طلبك. الدفع عند الاستلام متاح في العراق والإمارات والسعودية وتركيا. الدفع بالبطاقة غير متاح حالياً.',
  availablePointsLabel: 'النقاط المتاحة',
  referralCodeLabel: 'كود الدعوة:',
  ptsToNextTier: 'متبقي {pts} نقطة للوصول إلى {tier}',
  highestTierUnlocked: 'تم الوصول لأعلى مستوى',
  availableCouponsTitle: 'أكواد الخصم المتاحة',
  noCouponsNotice: 'لا توجد أكواد خصم نشطة حالياً. تحقق مجدداً خلال العروض الموسمية.',
  pointsHistoryTitle: 'سجل النقاط',
  pointsHistoryEmpty: 'اكسب النقاط من الطلبات المكتملة والتقييمات الموثّقة.',
  myReviewsTitle: 'تقييماتي',
  noMyReviewsYet: 'لم تقم بنشر أي تقييمات بعد.',
  notificationsPrefsTitle: 'الإشعارات والتفضيلات',
  noAlertsYet: 'لا توجد تنبيهات بعد.',
  loginSecurityTitle: 'تسجيل الدخول والأمان والخصوصية',
  passwordResetTitle: 'إعادة تعيين كلمة المرور',
  passwordResetHint: 'إرسال رابط آمن لإعادة التعيين إلى {email}.',
  sendLinkLabel: 'إرسال الرابط',
  passwordResetSentToast: 'تم إرسال رابط إعادة تعيين كلمة المرور.',
  passwordResetFailedToast: 'تعذّر إرسال رابط إعادة التعيين حالياً.',
  twoFactorTitle: 'تفضيل التحقق بخطوتين',
  twoFactorHint: 'يتطلب تفعيل التحقق بخطوتين إعدادات إضافية من لوحة المصادقة.',
  marketingEmailsLabel: 'رسائل العروض والتخفيضات',
  deleteAccountTitle: 'حذف بيانات الحساب',
  deleteAccountDesc: 'يحذف قوائم المفضلة والإشعارات والتصاميم المحفوظة من الخادم ويسجّل خروجك.',
  deleteAccountBtn: 'حذف بياناتي وتسجيل الخروج',
  accountDeletedToast: 'تم حذف بيانات الحساب.',
  accountDeleteFailedToast: 'تعذّر حذف بيانات الحساب.',
  skipIntroLabel: 'تخطي المقدمة',
  introPreparingLabel: 'جاري تجهيز التجربة',
  replayIntroLabel: 'إعادة تشغيل المقدمة',
  replayIntroDesc: 'شاهد المقدمة السينمائية الرسمية لمتجر ASCENT SHOP مرة أخرى.',
  artworkUpdateNeeded: 'مطلوب تعديل التصميم:',
  artworkUpdateFallback: 'يرجى التواصل مع الدعم بخصوص تصميم الطباعة.',
  lockedFxLabel: 'سعر الصرف المثبت:',
  ptsShort: 'نقطة',
  aiSupportUnavailable: 'الدعم الذكي غير متاح حالياً.',
  ticketRequiredFieldsToast: 'يرجى إدخال الموضوع والبريد الإلكتروني والرسالة.',
  ticketSubmittedToast: 'تم إرسال تذكرة الدعم.',
  ticketFailedToast: 'تعذّر إرسال التذكرة.',
  replyPlaceholder: 'أضف رداً للمتابعة...',
  replyLabel: 'رد',
  replyFailedToast: 'تعذّر إرسال الرد.',
  authHeroHeadline: 'وجهتك العالمية للأزياء، مدعومة بالتخصيص ثلاثي الأبعاد.',
  authHeroSubtext: 'سجّل الدخول لمزامنة السلة وقوائم المفضلة وتتبع الطلبات ومكافآت Ascent.',
  authFirebaseNote: 'تسجيل دخول محمي · لا يتم حفظ كلمات المرور كنص عادي',
  welcomeHeading: 'مرحباً بك في Ascent Shop',
  welcomeSubtext: 'ارتدِ أسلوبك عبر أقسامنا المختارة واستوديو تخصيص الملابس ثلاثي الأبعاد.',
  loginToAccount: 'تسجيل الدخول إلى حسابك',
  continueWithGoogle: 'المتابعة باستخدام Google',
  storeOwnerAdminCta: 'مالك المتجر؟ فتح دخول الإدارة',
  passwordLabel: 'كلمة المرور',
  enterPasswordPlaceholder: 'أدخل كلمة المرور',
  showPasswordLabel: 'إظهار كلمة المرور',
  hidePasswordLabel: 'إخفاء كلمة المرور',
  rememberMeLabel: 'تذكرني',
  forgotPasswordLink: 'نسيت كلمة المرور؟',
  loginBtn: 'دخول',
  signInWithGoogle: 'تسجيل الدخول عبر Google',
  newToShopPrompt: 'جديد في Ascent Shop؟',
  passwordMinPlaceholder: 'كلمة المرور (6 أحرف فأكثر)',
  confirmPasswordPlaceholder: 'تأكيد كلمة المرور',
  maleFitPref: 'تفضيل مقاسات الرجال',
  femaleFitPref: 'تفضيل مقاسات النساء',
  agreeTermsLabel: 'أوافق على شروط الخدمة وسياسة الخصوصية في Ascent Shop. سيتم إرسال رسالة توثيق.',
  alreadyHaveAccountPrompt: 'لديك حساب بالفعل؟',
  resetPasswordTitle: 'إعادة تعيين كلمة المرور',
  resetPasswordDesc: 'سنرسل رابط استعادة آمن إلى بريدك الإلكتروني.',
  sendRecoveryLink: 'إرسال رابط الاستعادة',
  backToSignIn: 'العودة لتسجيل الدخول',
  authEnterEmailPassError: 'أدخل البريد الإلكتروني وكلمة المرور (6 أحرف على الأقل).',
  authSignInFailed: 'فشل تسجيل الدخول.',
  authEnterNamesError: 'يرجى إدخال الاسم الأول واسم العائلة واسم المستخدم.',
  authValidEmailError: 'يرجى إدخال بريد إلكتروني صحيح.',
  authWeakPasswordError: 'يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.',
  authPasswordMismatchError: 'كلمتا المرور غير متطابقتين.',
  authAcceptTermsError: 'يرجى الموافقة على شروط الخدمة وسياسة الخصوصية.',
  authRegisterFailed: 'فشل إنشاء الحساب.',
  authAccountCreatedNotice: 'تم إنشاء الحساب! يرجى التحقق من بريدك الإلكتروني للتوثيق.',
  authEnterResetEmailError: 'أدخل البريد الإلكتروني المسجّل في حسابك.',
  authResetSentNotice: 'إذا كان هناك حساب لهذا البريد، فقد تم إرسال رابط إعادة تعيين كلمة المرور.',
  authResetFailedError: 'تعذّر إرسال رسالة إعادة تعيين كلمة المرور.',
  authGoogleFailedError: 'فشل تسجيل الدخول عبر Google.',
  authEmailExistsError: 'يوجد حساب بهذا البريد بالفعل. سجّل الدخول بدلاً من ذلك.',
  authWrongPasswordError: 'كلمة المرور غير صحيحة لهذا البريد.',
  authUserNotFoundError: 'لا يوجد حساب لهذا البريد. أنشئ حساباً أولاً.',
  authPopupClosedError: 'تم إغلاق نافذة Google قبل الإكمال. اضغط الزر مجدداً للمتابعة.',
  authPopupBlockedError: 'حظر المتصفح نافذة تسجيل الدخول. اسمح بالنوافذ المنبثقة وحاول مجدداً.',
  authNetworkError: 'خطأ في الاتصال أثناء تسجيل الدخول. تحقق من الإنترنت وحاول مجدداً.',
  authGenericError: 'فشلت المصادقة. يرجى المحاولة مجدداً.',
  aiDrawerSubtitle: 'مرتبط بمخزون Ascent Shop المباشر',
  aiDrawerWelcome: 'اسألني عن تنسيق ملابس، مقارنة قطع، اقتراح هدايا ضمن ميزانية، أو العثور على قمصان كرة القدم والسلة المخصصة من كتالوج Ascent Shop.',
  aiDrawerChip1: 'اقترح إطلالة كاجوال بسعر مناسب',
  aiDrawerChip2: 'قارن بين قمصان كرة القدم والسلة',
  aiDrawerChip3: 'أفضل الجاكيتات للطقس البارد',
  aiDrawerChecking: 'جارٍ البحث في الكتالوج المباشر...',
  aiDrawerPlaceholder: 'اسأل عن المنتجات أو المقاسات أو القمصان...',
  aiDrawerError: 'تعذّر الوصول لمساعد التسوق الذكي حالياً.',
  aiDrawerSendLabel: 'إرسال الرسالة',
  homeDeliveryPromiseTitle: 'توصيل متابع ({n} دول)',
  homeDeliveryPromiseDesc: '{estimate} إلى {destination}. الدفع عند الاستلام في {countries}.',
  helpDeliveryFaqAnswer: 'التوصيل المتوقع إلى {destination} هو {estimate}. يعرض كل طلب مشحون مراحل التتبع المباشرة داخل الحساب ← طلباتي.',
  helpCodCountriesFaqAnswer: 'الدفع عند الاستلام متاح حالياً في {countries}، ويتم تحديثه تلقائياً حسب بلد التوصيل.',
};

const CKB_DICT: TranslationDict = {
  brandSlogan: 'ستایلی خۆت بپۆشە.',
  navHome: 'سەرەکی',
  navRising: 'بەرهەمە بەرزبووەکان',
  navTrending: 'باوی ئێستا',
  navFavorites: 'دڵخوازی کڕیاران',
  navCategories: 'پۆلەکان',
  navAccount: 'هەژمار',
  navHomeShort: 'سەرەکی',
  navRisingShort: 'بەرزبوو',
  navTrendingShort: 'باو',
  navFavoritesShort: 'دڵخواز',
  navCategoriesShort: 'پۆلەکان',
  navAccountShort: 'هەژمار',
  navStudio: 'ستۆدیۆی 3D',
  navHelp: 'یارمەتی',
  searchPlaceholder: 'گەڕان بۆ جلوبەرگ، جلی منداڵان، تی‌شێرتی وەرزشی...',
  cartLabel: 'سەبەتە',
  addToCart: 'زیادکردن بۆ سەبەتە',
  buyNow: 'ئێستا بکڕە',
  viewProduct: 'بینینی بەرهەم',
  customize3D: 'دیزاینی بکە لە ستۆدیۆی 3D',
  customizeShort: 'دیزاینی بکە',
  customizeJersey: 'دیزاینی ناو، ژمارە و یانە',
  backToStore: 'گەڕانەوە بۆ فرۆشگا',
  wishlistAdd: 'زیادکردن بۆ لیستی دڵخواز',
  wishlistSaved: 'لە دڵخوازەکاندا هەڵگیراوە',
  share: 'هاوبەشکردن',
  signIn: 'چوونەژوورەوە',
  createAccount: 'دروستکردنی هەژمار',
  continueGuest: 'بەردەوامبوون وەک میوان',
  emptyStateNoActivity: 'ئامارەکان چالاکی ڕاستەقینەی کڕیاران پیشان دەدەن و بە ڕاستەوخۆ نوێ دەبنەوە.',
  todaysDeals: 'ئۆفەرەکانی ئەمڕۆ',
  newArrivals: 'نوێترین گەیشتنەکان',
  recommendedForYou: 'پێشنیارکراو بۆ تۆ',
  popularCategories: 'پۆلە باوەکان',
  recentlyViewed: 'بەمدواییە بینراو',
  continueShopping: 'بەردەوامبوون لە کڕین',
  bestSellers: 'پڕفرۆشترینەکان',
  featuredBrands: 'براندە هەڵبژێردراوەکان',
  sponsored: 'هەڵبژێردراو',
  lightMode: 'ڕووناک',
  darkMode: 'تاریک',
  aiAssistant: 'یاریدەدەری کڕینی زیرەک',
  aiSearch: 'گەڕانی زیرەک',
  checkout: 'تەواوکردنی داواکاری',
  subtotal: 'کۆی لاوەکی',
  shipping: 'گەیاندن',
  discount: 'داشکاندن',
  total: 'کۆی گشتی',
  placeOrder: 'تۆمارکردنی داواکاری',
  applyCode: 'جێبەجێکردن',
  staleRateWarning: 'ڕەنگە نرخی گۆڕینەوە کۆن بێت — دوایین نرخی پەسەندکراو بەکاردێت.',
  liveRateLabel: 'نرخی ڕاستەوخۆ',
  marketRateLabel: 'نرخی بازاڕی عێراق',
  manualRateLabel: 'نرخی دەستی',
  lockedRateLabel: 'نرخی جێگیرکراوی داواکاری',
  seasonalEventLabel: 'بۆنەی وەرزی',
  inStock: 'بەردەستە',
  lowStock: 'بڕی کەم ماوە',
  outOfStock: 'تەواو بووە',
  officialStoreOnly: 'فرۆشگای فەرمی Ascent Shop',
  allCategories: 'هەموو پۆلەکان',
  browseCategories: 'گەڕان لە پۆلەکاندا',
  viewAll: 'بینینی هەمووی',
  sortBy: 'ڕیزکردن بەپێی',
  sortFeatured: 'هەڵبژێردراو',
  sortPriceLow: 'نرخ: کەم بۆ زۆر',
  sortPriceHigh: 'نرخ: زۆر بۆ کەم',
  sortNewest: 'نوێترین',
  sortPopular: 'باوترین',
  filters: 'پاڵاوتن',
  clearFilters: 'سڕینەوەی پاڵاوتن',
  noProductsFound: 'هیچ بەرهەمێک لەگەڵ هەڵبژاردنەکەتدا نەدۆزرایەوە.',
  searchResultsFor: 'ئەنجامی گەڕان بۆ',
  recentSearches: 'گەڕانەکانی پێشوو',
  itemsCountLabel: 'بەرهەم',
  risingSubtitle: 'ئەو بەرهەمانەی ئێستا بە خێرایی سەرنجی کڕیاران ڕادەکێشن.',
  trendingSubtitle: 'زۆرترین بینراو و داواکراو لە Ascent Shop.',
  favoritesSubtitle: 'بەرزترین هەڵسەنگێندراو و دڵخوازترین لای کڕیاران.',
  selectSize: 'قەبارە هەڵبژێرە',
  selectColor: 'ڕەنگ هەڵبژێرە',
  chooseOptionsTitle: 'قەبارە و ڕەنگ هەڵبژێرە',
  pleaseSelectSize: 'تکایە پێش زیادکردن بۆ سەبەتە قەبارەیەک هەڵبژێرە.',
  cancelLabel: 'هەڵوەشاندنەوە',
  closeLabel: 'داخستن',
  quantity: 'بڕ (دانە)',
  bulkSavingsLabel: 'داشکاندنی کۆ',
  offBulk: 'داشکاندن',
  description: 'وەسف',
  specifications: 'تایبەتمەندییەکان',
  shippingReturns: 'گەیاندن و گەڕاندنەوە',
  reviews: 'هەڵسەنگاندنی کڕیاران',
  writeReview: 'هەڵسەنگاندن بنووسە',
  submitReview: 'ناردنی هەڵسەنگاندن',
  noReviewsYet: 'هێشتا هیچ هەڵسەنگاندنێک نییە. ببە بە یەکەم کەس.',
  relatedProducts: 'لەوانەیە ئەمانەشت بەدڵ بێت',
  customizableBadge: 'شیاوی دیزاینی 3D',
  yourCart: 'سەبەتەی کڕین',
  cartEmpty: 'سەبەتەکەت بەتاڵە',
  cartEmptyHint: 'بەرهەمە ئامادەکان ببینە یان لە ستۆدیۆی 3D پارچەی خۆت دیزاین بکە.',
  savedForLater: 'هەڵگیراو بۆ دواتر',
  saveForLater: 'هەڵگرتن بۆ دواتر',
  moveToCart: 'گواستنەوە بۆ سەبەتە',
  remove: 'سڕینەوە',
  promoCode: 'کۆدی داشکاندن',
  promoPlaceholder: 'کۆدی داشکاندن بنووسە',
  freeLabel: 'بێبەرامبەر',
  tax: 'باج',
  proceedToCheckout: 'بەردەوامبوون بۆ تەواوکردنی داواکاری',
  checkoutTitle: 'تەواوکردنی داواکاری',
  stepShipping: 'ناونیشان',
  stepDelivery: 'گەیاندن',
  stepPayment: 'پارەدان',
  stepReview: 'پێداچوونەوە',
  fullName: 'ناوی تەواو',
  emailAddress: 'ئیمەیڵ',
  phoneNumber: 'ژمارەی مۆبایل',
  countryLabel: 'وڵات',
  governorateLabel: 'پارێزگا',
  selectGovernorate: 'پارێزگای عێراق هەڵبژێرە',
  cityLabel: 'شار',
  shippingAddress: 'ناونیشان و نزیکترین نیشانە',
  standardDelivery: 'گەیاندنی ئاسایی',
  expressDelivery: 'گەیاندنی خێرا',
  cashOnDelivery: 'پارەدان لە کاتی وەرگرتن',
  codNote: 'لە کاتی گەیشتنی داواکارییەکەت پارەکە بە کاش بدە بە گەیەنەر.',
  nextStep: 'بەردەوامبە',
  previousStep: 'گەڕانەوە',
  orderConfirmed: 'داواکارییەکەت پەسەند کرا',
  orderNumber: 'ژمارەی داواکاری',
  placingOrder: 'داواکاری دەنێردرێت…',
  accountOverview: 'پوختە',
  myOrders: 'داواکارییەکانم',
  wishlist: 'دڵخوازەکان',
  addresses: 'ناونیشانەکان',
  notifications: 'ئاگادارکردنەوەکان',
  rewards: 'خەڵاتەکان',
  settingsLabel: 'ڕێکخستنەکان',
  signOut: 'چوونەدەرەوە',
  signInPrompt: 'بچۆ ژوورەوە بۆ بینینی داواکاری و دیزاینە هەڵگیراوەکانت.',
  noOrdersYet: 'هێشتا هیچ داواکارییەکت تۆمار نەکردووە.',
  trackingNumber: 'ژمارەی شوێنپێهەڵگرتن',
  carrierLabel: 'کۆمپانیای گەیاندن',
  estimatedDelivery: 'کاتی پێشبینیکراوی گەیشتن',
  requestCancel: 'داوای هەڵوەشاندنەوە',
  requestReturn: 'داوای گەڕاندنەوە',
  cancelReasonPlaceholder: 'هۆکاری هەڵوەشاندنەوە یان گەڕاندنەوەی داواکاری بنووسە...',
  submitRequest: 'ناردنی داواکاری',
  requestPending: 'چاوەڕوانی پێداچوونەوەی فرۆشگایە',
  requestApproved: 'پەسەند کرا',
  requestDeclined: 'ڕەت کرایەوە',
  requestRefunded: 'پارە گەڕێندرایەوە',
  addAddress: 'زیادکردنی ناونیشان',
  saveChanges: 'پاشەکەوتکردنی گۆڕانکاری',
  helpCenterTitle: 'ناوەندی یارمەتی و پشتگیری',
  helpCenterSubtitle: 'وەڵامی پرسیارە باوەکان لەبارەی کڕین، چاپی 3D، گەیاندن و گەڕاندنەوە.',
  faqTitle: 'پرسیارە باوەکان',
  contactSupport: 'پەیوەندی بە پشتگیرییەوە',
  ticketSubject: 'بابەت',
  ticketMessage: 'چۆن دەتوانین یارمەتیت بدەین؟',
  sendTicket: 'ناردنی نامە',
  yourTickets: 'تیکێتەکانی پشتگیریت',
  studioTitle: 'ستۆدیۆی دیزاینی 3D',
  studioTabCloth: 'جلوبەرگ',
  studioTabDesigns: 'دیزاینەکان',
  studioTabAdjust: 'ڕێکخستن',
  studioTabJersey: 'سێتی وەرزشی',
  studioQuickLook: 'بینینی خێرا',
  studioSelectGarment: 'جلوبەرگ هەڵبژێرە',
  studioGarmentColor: 'ڕەنگی قوماش',
  studioSize: 'قەبارە',
  studioPrintSide: 'لای چاپکردن',
  studioAddCustomName: 'زیادکردنی ناوی تایبەت',
  studioCustomNamePlaceholder: 'ناو یان نووسین بنووسە...',
  studioUploadArtwork: 'بارکردنی دیزاین',
  studioClearSide: 'پاککردنەوەی ئەم لایە',
  studioResetView: 'ڕێکخستنەوەی پیشاندان',
  studioRotateMode: 'سووڕاندنی 3D',
  studioMoveMode: 'جووڵاندنی چاپ',
  studioSavedLooks: 'دیزاینە هەڵگیراوەکان',
  studioSizeGuide: 'ڕێنمایی قەبارە',
  studioOpenCatalog: 'کتێبخانەی دیزاین',
  studioOpen3DCatalog: 'کەتەلۆگی 3D',
  studioAddedToCart: 'پارچە دیزاینکراوەکە زیادکرا بۆ سەبەتە.',
  studioOrderPlaced: 'داواکارییەکەت بە سەرکەوتوویی تۆمار کرا.',
  offAllItems: 'داشکاندنی {n}% لەسەر هەموو کاڵاکان',
  shopEventDeals: 'کڕینی ئۆفەرەکانی بۆنە ({n})',
  endsLabel: 'کۆتایی دێت {v}',
  loadingLabel: 'باردەکرێت…',
  noNotificationsYet: 'هێشتا هیچ ئاگادارکردنەوەیەک نییە. نوێکاری داواکاری و گەیاندن و داشکاندنەکان لێرە دەردەکەون.',
  adminPanelLabel: 'پانێڵی بەڕێوەبردن',
  ownerAdminSignIn: 'چوونەژوورەوەی خاوەنی فرۆشگا',
  administratorDashboard: 'داشبۆردی بەڕێوەبەر',
  saveAmountLabel: 'پاشەکەوت {v}',
  resetZoom: 'لابردنی گەورەکردن',
  zoomTexture: 'گەورەکردنی قوماش',
  bulkTiersLabel: 'ئاستەکانی کڕینی کۆ:',
  bulkPriceEach: 'نرخی کۆ: {price} بۆ هەر دانەیەک (−{pct}%)',
  lineTotalLabel: 'کۆی هێڵ: {total} (پاشەکەوت {save})',
  quickFavorites: 'دڵخوازی خێرا',
  materialsLabel: 'قوماشەکان',
  verifiedReviewHint: 'کڕینە پشتڕاستکراوەکان بە خۆکار نیشانە و +15 خاڵی خەڵاتی Ascent وەردەگرن.',
  ratingLabel: 'هەڵسەنگاندن',
  reviewHeadlinePlaceholder: 'ناونیشانی هەڵسەنگاندن',
  reviewBodyPlaceholder: 'بۆچوونی ڕاستگۆیانەت لەسەر قەبارە، کوالێتی یان گەیاندن بنووسە...',
  optionalPhotoHint: 'وێنەی ئارەزوومەندانە (کەمتر لە 900 کیلۆبایت)',
  verifiedPurchase: 'کڕینی پشتڕاستکراو',
  reportLabel: 'ڕاپۆرت',
  reviewReportedToast: 'هەڵسەنگاندنەکە بۆ پێداچوونەوە ڕاپۆرت کرا.',
  reviewPublishedToast: 'هەڵسەنگاندنەکە بڵاو کرایەوە.',
  verifiedReviewPublishedToast: 'هەڵسەنگاندنی پشتڕاستکراو بڵاو کرایەوە! +15 خاڵت بەدەستهێنا.',
  reviewPhotoTooLargeToast: 'تکایە وێنەیەک هەڵبژێرە کە کەمتر لە 900 کیلۆبایت بێت.',
  reviewBodyRequiredToast: 'تکایە پێش ناردن کورتە هەڵسەنگاندنێک بنووسە.',
  reviewSubmitFailedToast: 'نەتوانرا هەڵسەنگاندنەکە بنێردرێت.',
  productLinkCopiedToast: 'لینکی بەرهەمەکە کۆپی کرا.',
  bulkLineTag: '−{pct}% کۆ ({price}/دانە)',
  standardSizeLabel: 'ئاسایی',
  updatedLabel: 'نوێکراوەتەوە:',
  serverVerifiedTotalsNote: 'کۆی گشتی لەسەر سێرڤەری Ascent Shop دووبارە هەژمار و پشتڕاست دەکرێتەوە.',
  checkoutContactError: 'تکایە ناو، ئیمەیڵی دروست و ژمارەی مۆبایلی دروست بنووسە.',
  checkoutAddressError: 'تکایە شار و ناونیشانی تەواو بنووسە.',
  checkoutOrderFailed: 'نەتوانرا داواکارییەکە تۆمار بکرێت. تکایە دووبارە هەوڵبدە.',
  decreaseQuantity: 'کەمکردنەوەی بڕ',
  increaseQuantity: 'زیادکردنی بڕ',
  itemQuantityLabel: 'بڕی بەرهەم',
  closeCartLabel: 'داخستنی سەبەتە',
  addedToCartToast: '{qty}«{title}» زیاد کرا بۆ سەبەتە.',
  savedToWishlistToast: '«{title}» لە دڵخوازەکاندا پاشەکەوت کرا.',
  removedFromWishlistToast: '«{title}» لە دڵخوازەکان لابرا.',
  savedToCollectionToast: 'لە {name} پاشەکەوت کرا.',
  removedFromCollectionToast: 'لە {name} لابرا.',
  savedForLaterToast: '«{title}» بۆ دواتر پاشەکەوت کرا.',
  movedToCartToast: '«{title}» گوازرایەوە بۆ سەبەتە.',
  continuingAsGuestToast: 'بەردەوامبوون وەک میوان.',
  welcomeToast: 'بەخێربێیت بۆ Ascent Shop!',
  accountCreatedLocalToast: 'هەژمار بە ناوخۆیی دروست کرا.',
  signedInAsToast: 'چوویتە ژوورەوە وەک {name}',
  signedInGoogleAsToast: 'بە Google چوویتە ژوورەوە وەک {name}',
  signedOutToast: 'چوویتە دەرەوە.',
  orderPlacedToast: 'داواکاری {num} تۆمار کرا.',
  savedLookToast: 'دیزاینی «{name}» پاشەکەوت کرا.',
  missingDesignError: 'دیزاینی «{title}» تەواو نییە. لایببە و دووبارە زیادی بکە.',
  liveActivitySignal: 'ئاماژەی چالاکی ڕاستەوخۆ',
  aiTrendDiscovery: 'دۆزینەوەی باوەکان بە AI',
  liveAiTrendReport: 'ڕاپۆرتی ڕاستەوخۆی باوەکان بە AI',
  basisLabel: 'بنەما:',
  aiTrendError: 'نەتوانرا شیکردنەوەی باوەکان کار پێ بکرێت.',
  trendingLinkCopiedToast: 'لینکی پەڕەی باوەکان کۆپی کرا.',
  shareCancelledToast: 'هاوبەشکردن هەڵوەشێنرایەوە.',
  maxPriceLabel: 'زۆرترین نرخ {price}',
  aiSearchUnavailable: 'گەڕانی زیرەک ئێستا بەردەست نییە.',
  securityPrivacy: 'ئاسایش و تایبەتمەندی',
  firstNameLabel: 'ناوی یەکەم',
  lastNameLabel: 'ناوی دووەم',
  usernameLabel: 'ناوی بەکارهێنەر',
  emailVerificationLabel: 'پشتڕاستکردنەوەی ئیمەیڵ',
  verifiedLabel: 'پشتڕاستکراو',
  unverifiedLabel: 'پشتڕاستنەکراو',
  verifyLabel: 'پشتڕاستکردنەوە',
  verificationSentToast: 'ئیمەیڵی پشتڕاستکردنەوە نێردرا.',
  verificationFailedToast: 'ئێستا نەتوانرا ئیمەیڵی پشتڕاستکردنەوە بنێردرێت.',
  profilePhotoLabel: 'وێنەی پڕۆفایل',
  profilePhotoUpdatedToast: 'وێنەی پڕۆفایل نوێ کرایەوە.',
  addressSavedToast: 'ناونیشان پاشەکەوت کرا.',
  enterReasonFirstToast: 'تکایە سەرەتا هۆکارێکی کورت بنووسە.',
  cancelRequestedToast: 'داوای هەڵوەشاندنەوە نێردرا.',
  returnRequestedToast: 'داوای گەڕاندنەوە نێردرا.',
  requestFailedToast: 'نەتوانرا داواکارییەکە بنێردرێت.',
  wishlistCollectionsTitle: 'دڵخوازەکان و کۆمەڵەکان',
  collectionCreatedToast: 'کۆمەڵەکە دروست کرا.',
  collectionSyncError: 'بە هەژماری پشتڕاستکراو بچۆ ژوورەوە بۆ هاوکاتکردنی کۆمەڵەکان.',
  newCollectionPlaceholder: 'ناوی کۆمەڵەی نوێ (بۆ نموونە: سێتی هاوینە)',
  createLabel: 'دروستکردن',
  savedFavoritesTitle: 'دڵخوازە پاشەکەوتکراوەکان',
  savedFavoritesHint: 'دەست بنێ بە نیشانەی دڵ لەسەر هەر بەرهەمێک بۆ پاشەکەوتکردنی لێرە.',
  shareLinkCopiedToast: 'لینکی هاوبەشکردن کۆپی کرا.',
  collectionDeletedToast: 'کۆمەڵەکە سڕایەوە.',
  addressLabelPlaceholder: 'ناونیشان (ماڵ / کار)',
  paymentMethodsTitle: 'شێوازەکانی پارەدان',
  paymentMethodsCodDesc: 'کاتێک داواکارییەکەت دەگات بە کاش پارە بدە. پارەدان لە کاتی وەرگرتن لە عێراق، ئیمارات، سعودیە و تورکیا بەردەستە. پارەدان بە کارت هێشتا بەردەست نییە.',
  availablePointsLabel: 'خاڵە بەردەستەکان',
  referralCodeLabel: 'کۆدی بانگهێشت:',
  ptsToNextTier: '{pts} خاڵ ماوە بۆ {tier}',
  highestTierUnlocked: 'بەرزترین ئاست کراوەتەوە',
  availableCouponsTitle: 'کۆدەکانی داشکاندن',
  noCouponsNotice: 'ئێستا هیچ کۆدێکی داشکاندن چالاک نییە. لە کاتی بۆنەکاندا سەردان بکەرەوە.',
  pointsHistoryTitle: 'مێژووی خاڵەکان',
  pointsHistoryEmpty: 'لە داواکاری تەواوبوو و هەڵسەنگاندنی پشتڕاستکراودا خاڵ بەدەستبهێنە.',
  myReviewsTitle: 'هەڵسەنگاندنەکانم',
  noMyReviewsYet: 'هێشتا هیچ هەڵسەنگاندنێکت بڵاو نەکردووەتەوە.',
  notificationsPrefsTitle: 'ئاگادارکردنەوە و هەڵبژاردنەکان',
  noAlertsYet: 'هێشتا هیچ ئاگادارکردنەوەیەک نییە.',
  loginSecurityTitle: 'چوونەژوورەوە، ئاسایش و تایبەتمەندی',
  passwordResetTitle: 'گۆڕینی وشەی نهێنی',
  passwordResetHint: 'ناردنی لینکێکی پارێزراوی گۆڕین بۆ {email}.',
  sendLinkLabel: 'ناردنی لینک',
  passwordResetSentToast: 'لینکی گۆڕینی وشەی نهێنی نێردرا.',
  passwordResetFailedToast: 'ئێستا نەتوانرا لینکی گۆڕین بنێردرێت.',
  twoFactorTitle: 'پشتڕاستکردنەوەی دوو هەنگاوی',
  twoFactorHint: 'چالاککردنی پشتڕاستکردنەوەی دوو هەنگاوی پێویستی بە ڕێکخستنی زیادەیە.',
  marketingEmailsLabel: 'ئیمەیڵی ئۆفەر و داشکاندنەکان',
  deleteAccountTitle: 'سڕینەوەی داتای هەژمار',
  deleteAccountDesc: 'دڵخوازەکان، ئاگادارکردنەوە و دیزاینە پاشەکەوتکراوەکانت دەسڕێتەوە و دەتباتە دەرەوە.',
  deleteAccountBtn: 'سڕینەوەی داتاکانم و چوونەدەرەوە',
  accountDeletedToast: 'داتای هەژمار سڕایەوە.',
  accountDeleteFailedToast: 'نەتوانرا داتای هەژمار بسڕدرێتەوە.',
  skipIntroLabel: 'پەڕینەوەی پێشەکی',
  introPreparingLabel: 'ئامادەکردنی ئەزموونەکە',
  replayIntroLabel: 'دووبارە لێدانی پێشەکی',
  replayIntroDesc: 'دووبارە سەیری پێشەکیی سینەمایی فەرمی ASCENT SHOP بکەرەوە.',
  artworkUpdateNeeded: 'پێویستە دیزاینەکە نوێ بکرێتەوە:',
  artworkUpdateFallback: 'تکایە سەبارەت بە دیزاینی چاپەکەت پەیوەندی بە پشتگیرییەوە بکە.',
  lockedFxLabel: 'نرخی گۆڕینەوەی جێگیر:',
  ptsShort: 'خاڵ',
  aiSupportUnavailable: 'پشتگیری زیرەک ئێستا بەردەست نییە.',
  ticketRequiredFieldsToast: 'تکایە بابەت، ئیمەیڵ و نامە بنووسە.',
  ticketSubmittedToast: 'تیکێتی پشتگیری نێردرا.',
  ticketFailedToast: 'نەتوانرا تیکێتەکە بنێردرێت.',
  replyPlaceholder: 'وەڵامێکی بەدواداچوون بنووسە...',
  replyLabel: 'وەڵام',
  replyFailedToast: 'نەتوانرا وەڵامەکە بنێردرێت.',
  authHeroHeadline: 'شوێنی جیهانی ستایلەکەت، بە هێزی دیزاینی 3D.',
  authHeroSubtext: 'بچۆ ژوورەوە بۆ هاوکاتکردنی سەبەتە، کۆمەڵەی دڵخوازەکان، بەدواداچوونی داواکاری و خەڵاتەکانی Ascent.',
  authFirebaseNote: 'چوونەژوورەوەی پارێزراو · هیچ وشەیەکی نهێنی بە دەقی ئاسایی هەڵناگیرێت',
  welcomeHeading: 'بەخێربێیت بۆ Ascent Shop',
  welcomeSubtext: 'ستایلی خۆت بپۆشە لە بەشە هەڵبژێردراوەکان و ستۆدیۆی دیزاینی جلوبەرگی 3D.',
  loginToAccount: 'چوونەژوورەوە بۆ هەژمارەکەت',
  continueWithGoogle: 'بەردەوامبوون لەگەڵ Google',
  storeOwnerAdminCta: 'خاوەنی فرۆشگایت؟ چوونەژوورەوەی بەڕێوەبردن',
  passwordLabel: 'وشەی نهێنی',
  enterPasswordPlaceholder: 'وشەی نهێنی بنووسە',
  showPasswordLabel: 'پیشاندانی وشەی نهێنی',
  hidePasswordLabel: 'شاردنەوەی وشەی نهێنی',
  rememberMeLabel: 'منت لەبیر بێت',
  forgotPasswordLink: 'وشەی نهێنیت لەبیرچووە؟',
  loginBtn: 'چوونەژوورەوە',
  signInWithGoogle: 'چوونەژوورەوە بە Google',
  newToShopPrompt: 'نوێیت لە Ascent Shop؟',
  passwordMinPlaceholder: 'وشەی نهێنی (٦ پیت یان زیاتر)',
  confirmPasswordPlaceholder: 'دووبارەکردنەوەی وشەی نهێنی',
  maleFitPref: 'قەبارەی پیاوان',
  femaleFitPref: 'قەبارەی خانمان',
  agreeTermsLabel: 'ڕازیم بە مەرجەکانی خزمەتگوزاری و سیاسەتی تایبەتمەندی Ascent Shop. ئیمەیڵی پشتڕاستکردنەوە دەنێردرێت.',
  alreadyHaveAccountPrompt: 'پێشتر هەژمارت هەیە؟',
  resetPasswordTitle: 'گۆڕینی وشەی نهێنی',
  resetPasswordDesc: 'لینکێکی پارێزراوی گەڕاندنەوەی هەژمار دەنێرین بۆ ئیمەیڵەکەت.',
  sendRecoveryLink: 'ناردنی لینکی گەڕاندنەوە',
  backToSignIn: 'گەڕانەوە بۆ چوونەژوورەوە',
  authEnterEmailPassError: 'ئیمەیڵ و وشەی نهێنی (لایەنی کەم ٦ پیت) بنووسە.',
  authSignInFailed: 'چوونەژوورەوە سەرکەوتوو نەبوو.',
  authEnterNamesError: 'تکایە ناوی یەکەم، ناوی دووەم و ناوی بەکارهێنەر بنووسە.',
  authValidEmailError: 'تکایە ئیمەیڵێکی دروست بنووسە.',
  authWeakPasswordError: 'وشەی نهێنی دەبێت لایەنی کەم ٦ پیت بێت.',
  authPasswordMismatchError: 'وشە نهێنییەکان وەک یەک نین.',
  authAcceptTermsError: 'تکایە ڕەزامەندی بدە بە مەرجەکانی خزمەتگوزاری و تایبەتمەندی.',
  authRegisterFailed: 'دروستکردنی هەژمار سەرکەوتوو نەبوو.',
  authAccountCreatedNotice: 'هەژمار دروست کرا! تکایە ئیمەیڵەکەت بپشکنە بۆ پشتڕاستکردنەوە.',
  authEnterResetEmailError: 'ئەو ئیمەیڵە بنووسە کە بۆ هەژمارەکەت تۆمار کراوە.',
  authResetSentNotice: 'ئەگەر هەژمارێک بۆ ئەم ئیمەیڵە هەبێت، لینکی گۆڕینی وشەی نهێنی نێردراوە.',
  authResetFailedError: 'نەتوانرا ئیمەیڵی گۆڕینی وشەی نهێنی بنێردرێت.',
  authGoogleFailedError: 'چوونەژوورەوە بە Google سەرکەوتوو نەبوو.',
  authEmailExistsError: 'هەژمارێک بەم ئیمەیڵەوە هەیە. لە بری ئەوە بچۆ ژوورەوە.',
  authWrongPasswordError: 'وشەی نهێنی هەڵەیە بۆ ئەم ئیمەیڵە.',
  authUserNotFoundError: 'هیچ هەژمارێک بۆ ئەم ئیمەیڵە نەدۆزرایەوە. سەرەتا هەژمار دروست بکە.',
  authPopupClosedError: 'پەنجەرەی Google پێش تەواوبوون داخرا. دووبارە کرتە بکە بۆ بەردەوامبوون.',
  authPopupBlockedError: 'وێبگەڕەکەت پەنجەرەی چوونەژوورەوەی بلۆک کرد. ڕێگە بە پۆپئاپ بدە و دووبارە هەوڵبدە.',
  authNetworkError: 'کێشەی ئینتەرنێت لە کاتی چوونەژوورەوەدا. پەیوەندییەکەت بپشکنە و دووبارە هەوڵبدە.',
  authGenericError: 'چوونەژوورەوە سەرکەوتوو نەبوو. تکایە دووبارە هەوڵبدە.',
  aiDrawerSubtitle: 'بەستراوە بە کۆگای ڕاستەوخۆی Ascent Shop',
  aiDrawerWelcome: 'پرسیارم لێبکە بۆ پێشنیاری جلوبەرگ، بەراوردکردنی پارچەکان، دیاری بەگوێرەی بودجە، یان دۆزینەوەی درێسی تایبەتی تۆپی پێ و باسکە لە کەتەلۆگی Ascent Shop.',
  aiDrawerChip1: 'ستایلێکی ڕۆژانە بە نرخی گونجاو پێشنیار بکە',
  aiDrawerChip2: 'بەراورد لە نێوان درێسی تۆپی پێ و باسکە بکە',
  aiDrawerChip3: 'باشترین چاکەتەکان بۆ کەشی سارد',
  aiDrawerChecking: 'پشکنینی کەتەلۆگی ڕاستەوخۆ...',
  aiDrawerPlaceholder: 'پرسیار دەربارەی بەرهەم، قەبارە یان درێس بکە...',
  aiDrawerError: 'ئێستا نەتوانرا پەیوەندی بە یاریدەدەری زیرەک بکرێت.',
  aiDrawerSendLabel: 'ناردنی نامە',
  homeDeliveryPromiseTitle: 'گەیاندنی بەدواداچوو ({n} وڵات)',
  homeDeliveryPromiseDesc: '{estimate} بۆ {destination}. پارەدان لە کاتی وەرگرتن لە {countries}.',
  helpDeliveryFaqAnswer: 'کاتی پێشبینیکراوی گەیاندن بۆ {destination} بریتییە لە {estimate}. هەموو داواکارییە نێردراوەکان قۆناغەکانی بەدواداچوونیان لە هەژمار ← داواکارییەکانم نیشان دەدرێت.',
  helpCodCountriesFaqAnswer: 'پارەدان لە کاتی وەرگرتن ئێستا لە {countries} بەردەستە و بە شێوەی خۆکار بەگوێرەی وڵات نوێ دەبێتەوە.',
};

export const LOCALE_OPTIONS: Array<{
  code: LocaleCode;
  label: string;
  englishName: string;
  dir: 'ltr' | 'rtl';
}> = [
  { code: 'en', label: 'English', englishName: 'English', dir: 'ltr' },
  { code: 'ar', label: 'العربية', englishName: 'Arabic', dir: 'rtl' },
  { code: 'ckb', label: 'کوردی سۆرانی', englishName: 'Kurdish (Sorani)', dir: 'rtl' },
];

export function getTranslations(locale: LocaleCode): TranslationDict {
  switch (locale) {
    case 'ar':
      return AR_DICT;
    case 'ckb':
      return CKB_DICT;
    default:
      return EN_DICT;
  }
}

export function getLocaleDir(locale: LocaleCode): 'ltr' | 'rtl' {
  return locale === 'ar' || locale === 'ckb' ? 'rtl' : 'ltr';
}
