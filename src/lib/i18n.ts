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
