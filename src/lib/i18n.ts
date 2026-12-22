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
