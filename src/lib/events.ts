import type { LocaleCode } from '../types/marketplace.ts';

export const STORE_TIMEZONE = 'Asia/Baghdad';

export type EventOverrideMode = 'auto' | 'force_on' | 'force_off';

export interface StoreEventTheme {
  bannerGradient: string;
  accentHex: string;
  secondaryHex: string;
  badgeBgClass: string;
  textColorHex: string;
  motifLabel: string;
}

export interface StoreEventConfig {
  id: string;
  name: string;
  category: 'global' | 'kurdish' | 'iraqi' | 'religious' | 'shopping' | 'seasonal';
  priority: number;
  startMonthDay: string; // MM-DD (evaluated in Asia/Baghdad)
  endMonthDay: string;   // MM-DD (inclusive, supports year wrap like 12-28..01-03)
  dateNote?: string;
  titles: Record<LocaleCode, string>;
  subtitles: Record<LocaleCode, string>;
  ctaLabels: Record<LocaleCode, string>;
  promoBadge: string;
  theme: StoreEventTheme;
  overrideMode: EventOverrideMode;
  description?: string;
  imageUrl?: string;
  isCustom?: boolean;
  customHeadline?: string;
  customStartDate?: string; // optional YYYY-MM-DD override
  customEndDate?: string;   // optional YYYY-MM-DD override
  discountPercent?: number; // automatic sitewide % discount applied to all items when this event is ON (0–90)
}

export const DEFAULT_EVENT_DISCOUNTS: Record<string, number> = {
  christmas: 25,
  new_year: 20,
  valentines_day: 20,
  ramadan: 20,
  eid_al_fitr: 25,
  eid_al_adha: 25,
  nowruz: 20,
  kurdish_flag_day: 15,
  kurdish_celebrations: 20,
  iraqi_national_day: 15,
  halloween: 20,
  black_friday: 40,
  cyber_monday: 35,
  singles_day: 30,
  mothers_day: 20,
  fathers_day: 20,
  womens_day: 20,
  childrens_day: 20,
  easter: 15,
  back_to_school: 20,
  summer_sale: 30,
  winter_sale: 30,
};

export function sanitizeDiscountPercent(raw: unknown, fallback = 20): number {
  const num = Number(raw);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, Math.min(90, Math.round(num)));
}

export function getEventDiscountPercent(event?: Pick<StoreEventConfig, 'id' | 'discountPercent'> | null): number {
  if (!event) return 0;
  if (typeof event.discountPercent === 'number' && Number.isFinite(event.discountPercent)) {
    return Math.max(0, Math.min(90, Math.round(event.discountPercent)));
  }
  return DEFAULT_EVENT_DISCOUNTS[event.id] ?? 20;
}

export function applyEventDiscountToPrice(
  basePrice: number,
  discountPercent: number,
): number {
  const safeBase = Number.isFinite(basePrice) && basePrice > 0 ? basePrice : 0;
  const pct = Math.max(0, Math.min(90, Math.round(discountPercent)));
  if (pct <= 0 || safeBase <= 0) return Math.round(safeBase * 100) / 100;
  return Math.max(0.5, Math.round(safeBase * (1 - pct / 100) * 100) / 100);
}

export const EVENT_NAME_LOCALIZATION: Record<string, { ar: string; ckb: string }> = {
  christmas: { ar: 'عيد الميلاد', ckb: 'کریسمس' },
  new_year: { ar: 'رأس السنة', ckb: 'ساڵی نوێ' },
  valentines_day: { ar: 'عيد الحب', ckb: 'ڤالانتاین' },
  ramadan: { ar: 'رمضان', ckb: 'ڕەمەزان' },
  eid_al_fitr: { ar: 'عيد الفطر', ckb: 'جەژنی ڕەمەزان' },
  eid_al_adha: { ar: 'عيد الأضحى', ckb: 'جەژنی قوربان' },
  nowruz: { ar: 'نوروز', ckb: 'نەورۆز' },
  kurdish_flag_day: { ar: 'يوم العلم الكردستاني', ckb: 'ڕۆژی ئاڵای کوردستان' },
  kurdish_celebrations: { ar: 'احتفالات كردستان', ckb: 'بۆنەکانی کوردستان' },
  iraqi_national_day: { ar: 'اليوم الوطني العراقي', ckb: 'ڕۆژی نیشتمانیی عێراق' },
  halloween: { ar: 'هالوين', ckb: 'هالۆوین' },
  black_friday: { ar: 'الجمعة السوداء', ckb: 'هەینی ڕەش' },
  cyber_monday: { ar: 'الاثنين الإلكتروني', ckb: 'دووشەممەی ئەلیکترۆنی' },
  singles_day: { ar: 'مهرجان 11.11', ckb: 'فێستیڤاڵی 11.11' },
  mothers_day: { ar: 'عيد الأم', ckb: 'ڕۆژی دایک' },
  fathers_day: { ar: 'عيد الأب', ckb: 'ڕۆژی باوک' },
  womens_day: { ar: 'اليوم العالمي للمرأة', ckb: 'ڕۆژی جیهانی ژنان' },
  childrens_day: { ar: 'يوم الطفل العالمي', ckb: 'ڕۆژی جیهانی منداڵان' },
  easter: { ar: 'عيد الفصح', ckb: 'جەژنی ئیستەر' },
  back_to_school: { ar: 'العودة إلى المدارس', ckb: 'گەڕانەوە بۆ قوتابخانە' },
  summer_sale: { ar: 'تخفيضات الصيف', ckb: 'داشکاندنی هاوینە' },
  winter_sale: { ar: 'تخفيضات الشتاء', ckb: 'داشکاندنی زستانە' },
};

export const EVENT_BADGE_LOCALIZATION: Record<string, { ar: string; ckb: string }> = {
  christmas: { ar: 'مختارات الأعياد', ckb: 'هەڵبژاردەی جەژن' },
  new_year: { ar: 'رأس السنة', ckb: 'ساڵی نوێ' },
  valentines_day: { ar: 'عيد الحب', ckb: 'ڤالانتاین' },
  ramadan: { ar: 'رمضان', ckb: 'ڕەمەزان' },
  eid_al_fitr: { ar: 'عيد الفطر', ckb: 'جەژنی ڕەمەزان' },
  eid_al_adha: { ar: 'عيد الأضحى', ckb: 'جەژنی قوربان' },
  nowruz: { ar: 'نوروز', ckb: 'نەورۆز' },
  kurdish_flag_day: { ar: 'يوم العلم', ckb: 'ڕۆژی ئاڵا' },
  kurdish_celebrations: { ar: 'كردستان', ckb: 'کوردستان' },
  iraqi_national_day: { ar: 'يوم العراق', ckb: 'ڕۆژی عێراق' },
  halloween: { ar: 'هالوين', ckb: 'هالۆوین' },
  black_friday: { ar: 'الجمعة السوداء', ckb: 'هەینی ڕەش' },
  cyber_monday: { ar: 'الاثنين الإلكتروني', ckb: 'دووشەممەی ئەلیکترۆنی' },
  singles_day: { ar: '11.11', ckb: '11.11' },
  mothers_day: { ar: 'عيد الأم', ckb: 'ڕۆژی دایک' },
  fathers_day: { ar: 'عيد الأب', ckb: 'ڕۆژی باوک' },
  womens_day: { ar: 'يوم المرأة', ckb: 'ڕۆژی ژنان' },
  childrens_day: { ar: 'يوم الطفل', ckb: 'ڕۆژی منداڵان' },
  easter: { ar: 'عيد الفصح', ckb: 'ئیستەر' },
  back_to_school: { ar: 'العودة للمدارس', ckb: 'گەڕانەوە بۆ قوتابخانە' },
  summer_sale: { ar: 'عروض الصيف', ckb: 'داشکاندنی هاوین' },
  winter_sale: { ar: 'عروض الشتاء', ckb: 'داشکاندنی زستان' },
};

export function localizeEventName(
  event: Pick<StoreEventConfig, 'id' | 'name'>,
  locale: LocaleCode,
): string {
  if (locale === 'en') return event.name;
  const def = DEFAULT_STORE_EVENTS.find((d) => d.id === event.id);
  if (def && event.name.trim().toLowerCase() === def.name.trim().toLowerCase()) {
    return EVENT_NAME_LOCALIZATION[event.id]?.[locale] ?? event.name;
  }
  const byName = DEFAULT_STORE_EVENTS.find(
    (d) => d.name.trim().toLowerCase() === event.name.trim().toLowerCase(),
  );
  if (byName) {
    return EVENT_NAME_LOCALIZATION[byName.id]?.[locale] ?? event.name;
  }
  return event.name;
}

export function localizeEventBadge(
  event: Pick<StoreEventConfig, 'id' | 'promoBadge'>,
  locale: LocaleCode,
): string {
  if (locale === 'en') return event.promoBadge;
  const def = DEFAULT_STORE_EVENTS.find((d) => d.id === event.id);
  if (def && event.promoBadge.trim().toUpperCase() === def.promoBadge.trim().toUpperCase()) {
    return EVENT_BADGE_LOCALIZATION[event.id]?.[locale] ?? event.promoBadge;
  }
  if (event.promoBadge.trim().toUpperCase() === 'EVENT') {
    return locale === 'ar' ? 'فعالية' : 'بۆنە';
  }
  return event.promoBadge;
}

export function localizeDealLabel(
  dealLabel: string | undefined,
  locale: LocaleCode,
): string | undefined {
  if (!dealLabel || locale === 'en') return dealLabel;
  const trimmed = dealLabel.trim();
  if (!trimmed) return dealLabel;

  // Match "${EventName} −${pct}%" or "${EventName} -${pct}%"
  const suffixMatch = trimmed.match(/^(.+?)\s*[−-]\s*(\d+)%$/);
  if (suffixMatch) {
    const rawName = suffixMatch[1].trim();
    const pct = suffixMatch[2];
    const matchedEv = DEFAULT_STORE_EVENTS.find(
      (d) => d.name.toLowerCase() === rawName.toLowerCase(),
    );
    const localizedName = matchedEv
      ? (EVENT_NAME_LOCALIZATION[matchedEv.id]?.[locale] ?? rawName)
      : rawName;
    return `${localizedName} −${pct}%`;
  }

  // Match "${pct}% OFF · ${EventName}"
  const prefixMatch = trimmed.match(/^(\d+)%\s*OFF\s*[·-]\s*(.+)$/i);
  if (prefixMatch) {
    const pct = prefixMatch[1];
    const rawName = prefixMatch[2].trim();
    const matchedEv = DEFAULT_STORE_EVENTS.find(
      (d) => d.name.toLowerCase() === rawName.toLowerCase(),
    );
    const localizedName = matchedEv
      ? (EVENT_NAME_LOCALIZATION[matchedEv.id]?.[locale] ?? rawName)
      : rawName;
    return locale === 'ar'
      ? `خصم ${pct}% · ${localizedName}`
      : `داشکاندن ${pct}% · ${localizedName}`;
  }

  // Match generic "${pct}% OFF"
  const pctOffMatch = trimmed.match(/^(\d+)%\s*OFF$/i);
  if (pctOffMatch) {
    return locale === 'ar' ? `خصم ${pctOffMatch[1]}%` : `داشکاندن ${pctOffMatch[1]}%`;
  }

  const lower = trimmed.toLowerCase();
  if (lower === 'sale' || lower === 'deal' || lower === 'hot deal') {
    return locale === 'ar' ? 'عرض خاص' : 'ئۆفەری تایبەت';
  }
  if (lower === 'limited offer' || lower === 'flash sale') {
    return locale === 'ar' ? 'عرض لفترة محدودة' : 'ئۆفەری کاتی سنووردار';
  }
  return dealLabel;
}

/**
 * Dynamically applies an active event's sitewide discount to a product WITHOUT mutating stored catalog prices,
 * so switching the event OFF immediately restores every item's original price.
 */
export function applyEventDiscountToProduct<
  T extends { price: number; previousPrice?: number; isDeal?: boolean; dealLabel?: string },
>(product: T, activeEvent?: { event: StoreEventConfig } | null): T {
  const pct = getEventDiscountPercent(activeEvent?.event);
  if (!activeEvent || pct <= 0) return product;
  const originalBase =
    typeof product.previousPrice === 'number' && product.previousPrice > product.price
      ? product.previousPrice
      : product.price;
  const eventPrice = applyEventDiscountToPrice(originalBase, pct);
  // Respect an even deeper existing manual sale price if the owner set one
  if (product.price <= eventPrice) {
    return {
      ...product,
      isDeal: true,
      dealLabel: product.dealLabel || `${pct}% OFF · ${activeEvent.event.name}`,
    };
  }
  return {
    ...product,
    price: eventPrice,
    previousPrice: Math.round(originalBase * 100) / 100,
    isDeal: true,
    dealLabel: `${activeEvent.event.name} −${pct}%`,
  };
}

export const DEFAULT_EVENT_BANNER_PATHS: Record<string, string> = {
  christmas: '/event-banners/christmas.jpg',
  new_year: '/event-banners/new_year.jpg',
  valentines_day: '/event-banners/valentines_day.jpg',
  ramadan: '/event-banners/ramadan.jpg',
  eid_al_fitr: '/event-banners/eid_al_fitr.jpg',
  eid_al_adha: '/event-banners/eid_al_adha.svg',
  nowruz: '/event-banners/nowruz.svg',
  kurdish_flag_day: '/event-banners/kurdish_flag_day.svg',
  kurdish_celebrations: '/event-banners/kurdish_celebrations.svg',
  iraqi_national_day: '/event-banners/iraqi_national_day.svg',
  halloween: '/event-banners/halloween.svg',
  black_friday: '/event-banners/black_friday.jpg',
  cyber_monday: '/event-banners/cyber_monday.svg',
  singles_day: '/event-banners/singles_day.svg',
  mothers_day: '/event-banners/mothers_day.svg',
  fathers_day: '/event-banners/fathers_day.svg',
  womens_day: '/event-banners/womens_day.svg',
  childrens_day: '/event-banners/childrens_day.svg',
  easter: '/event-banners/easter.svg',
  back_to_school: '/event-banners/back_to_school.svg',
  summer_sale: '/event-banners/summer_sale.svg',
  winter_sale: '/event-banners/winter_sale.svg',
};

export function getEventBannerUrl(event: Pick<StoreEventConfig, 'id' | 'imageUrl'>): string {
  if (event.imageUrl && event.imageUrl.trim()) {
    return event.imageUrl.trim();
  }
  return DEFAULT_EVENT_BANNER_PATHS[event.id] || '/event-banners/black_friday.jpg';
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatEventDateRange(
  event: Pick<StoreEventConfig, 'startMonthDay' | 'endMonthDay' | 'customStartDate' | 'customEndDate'>,
): string {
  if (event.customStartDate && event.customEndDate) {
    const fmtIso = (iso: string) => {
      const [y, m, d] = iso.split('-').map(Number);
      if (!y || !m || !d) return iso;
      return `${MONTH_NAMES[m - 1] ?? m} ${String(d).padStart(2, '0')}, ${y}`;
    };
    return `${fmtIso(event.customStartDate)} – ${fmtIso(event.customEndDate)}`;
  }
  const fmtMd = (md: string) => {
    const [m, d] = md.split('-').map(Number);
    if (!m || !d) return md;
    return `${MONTH_NAMES[m - 1] ?? m} ${String(d).padStart(2, '0')}`;
  };
  return `${fmtMd(event.startMonthDay)} – ${fmtMd(event.endMonthDay)}`;
}

export const DEFAULT_STORE_EVENTS: StoreEventConfig[] = [
  {
    id: 'christmas',
    name: 'Christmas',
    category: 'global',
    priority: 75,
    startMonthDay: '12-20',
    endMonthDay: '12-26',
    titles: {
      en: 'Christmas Atelier Collection',
      ar: 'تشكيلة عيد الميلاد الخاصة',
      ckb: 'کۆمەڵەی تایبەتی کریسمس',
    },
    subtitles: {
      en: 'Warm winter outerwear & custom studio hoodies for holiday gifting.',
      ar: 'معاطف شتوية وهوديز مخصصة لهدايا موسم الأعياد.',
      ckb: 'جلی زستانە و هوودی تایبەت بۆ دیاری جەژنەکان.',
    },
    ctaLabels: { en: 'Shop Winter Drops', ar: 'تسوّق الشتاء', ckb: 'کڕینی زستانە' },
    promoBadge: 'HOLIDAY EDIT',
    theme: {
      bannerGradient: 'linear-gradient(110deg, #0B122E 0%, #14532D 55%, #991B1B 100%)',
      accentHex: '#DC2626',
      secondaryHex: '#16A34A',
      badgeBgClass: 'bg-red-600 text-white',
      textColorHex: '#FFFFFF',
      motifLabel: 'Christmas Season',
    },
    overrideMode: 'auto',
  },
  {
    id: 'new_year',
    name: 'New Year',
    category: 'global',
    priority: 80,
    startMonthDay: '12-29',
    endMonthDay: '01-03',
    titles: {
      en: 'New Year Edition Drops',
      ar: 'إصدارات رأس السنة الجديدة',
      ckb: 'وەشانی ساڵی نوێ',
    },
    subtitles: {
      en: 'Step into the new year with fresh tailored silhouettes & custom 3D prints.',
      ar: 'ابدأ العام الجديد بأزياء عصرية وتصاميم ثلاثية الأبعاد مخصصة.',
      ckb: 'بە ستایلی نوێ و دیزاینی 3D بچۆ ناو ساڵی نوێ.',
    },
    ctaLabels: { en: 'Explore New Year', ar: 'استكشف التشكيلة', ckb: 'گەڕان لە ساڵی نوێ' },
    promoBadge: 'NEW YEAR',
    theme: {
      bannerGradient: 'linear-gradient(110deg, #060A1F 0%, #1E3A8A 55%, #B45309 100%)',
      accentHex: '#F59E0B',
      secondaryHex: '#2563EB',
      badgeBgClass: 'bg-amber-500 text-slate-950',
      textColorHex: '#FFFFFF',
      motifLabel: 'New Year Celebration',
    },
    overrideMode: 'auto',
  },
  {
    id: 'valentines_day',
    name: "Valentine's Day",
    category: 'global',
    priority: 70,
    startMonthDay: '02-10',
    endMonthDay: '02-15',
    titles: {
      en: "Valentine's Custom Match Sets",
      ar: 'تشكيلة عيد الحب المخصصة',
      ckb: 'کۆمەڵەی دیزاینکراوی ڤالانتاین',
    },
    subtitles: {
      en: 'Design matching embroidered hoodies, tees & custom name pieces.',
      ar: 'صمّم هوديز وقمصان متناسقة بأسماء وتفاصيل مخصصة.',
      ckb: 'هوودی و تی‌شێرتی هاوشێوە بە ناوی تایبەت دیزاین بکە.',
    },
    ctaLabels: { en: 'Customize Pairs', ar: 'خصّص الآن', ckb: 'دیزاینی بکە' },
    promoBadge: 'VALENTINES',
    theme: {
      bannerGradient: 'linear-gradient(110deg, #0B122E 0%, #831843 55%, #E11D48 100%)',
      accentHex: '#E11D48',
      secondaryHex: '#EC4899',
      badgeBgClass: 'bg-rose-600 text-white',
      textColorHex: '#FFFFFF',
      motifLabel: "Valentine's Edit",
    },
    overrideMode: 'auto',
  },
  {
    id: 'ramadan',
    name: 'Ramadan',
    category: 'religious',
    priority: 90,
    startMonthDay: '02-18',
    endMonthDay: '03-19',
    dateNote: 'Lunar calendar — adjust exact start/end in Admin if needed',
    titles: {
      en: 'Ramadan Kareem Collection',
      ar: 'رمضان كريم — تشكيلة الشهر الفضيل',
      ckb: 'ڕەمەزان پیرۆز — کۆمەڵەی تایبەت',
    },
    subtitles: {
      en: 'Refined evening layers, modest silhouettes & fast delivery across Iraq.',
      ar: 'أزياء أنيقة للأمسيات وتوصيل سريع إلى جميع محافظات العراق.',
      ckb: 'جلوبەرگی ڕێک و گەیاندنی خێرا بۆ هەموو شارەکانی عێراق و کوردستان.',
    },
    ctaLabels: { en: 'Shop Ramadan', ar: 'تسوّق رمضان', ckb: 'کڕینی ڕەمەزان' },
    promoBadge: 'RAMADAN',
    theme: {
      bannerGradient: 'linear-gradient(110deg, #060A1F 0%, #1E1B4B 50%, #0F766E 100%)',
      accentHex: '#F59E0B',
      secondaryHex: '#14B8A6',
      badgeBgClass: 'bg-amber-400 text-slate-950',
      textColorHex: '#FFFFFF',
      motifLabel: 'Ramadan Kareem',
    },
    overrideMode: 'auto',
  },
  {
    id: 'eid_al_fitr',
    name: 'Eid al-Fitr',
    category: 'religious',
    priority: 95,
    startMonthDay: '03-20',
    endMonthDay: '03-24',
    dateNote: 'Lunar calendar — owner can toggle ON/OFF anytime',
    titles: {
      en: 'Eid al-Fitr Celebration Sale',
      ar: 'عيد فطر مبارك — عروض العيد',
      ckb: 'جەژنی ڕەمەزان پیرۆز — داشکاندنی جەژن',
    },
    subtitles: {
      en: 'Dress the whole family with custom shirts, kids outfits & festive essentials.',
      ar: 'تشكيلة كاملة للعائلة والأطفال بمناسبة عيد الفطر المبارك.',
      ckb: 'کۆمەڵەی تەواو بۆ خێزان و منداڵان بە بۆنەی جەژنی ڕەمەزان.',
    },
    ctaLabels: { en: 'Shop Eid Looks', ar: 'تسوّق للعيد', ckb: 'کڕینی جەژن' },
    promoBadge: 'EID AL-FITR',
    theme: {
      bannerGradient: 'linear-gradient(110deg, #0B122E 0%, #065F46 55%, #D97706 100%)',
      accentHex: '#FBBF24',
      secondaryHex: '#10B981',
      badgeBgClass: 'bg-emerald-500 text-white',
      textColorHex: '#FFFFFF',
      motifLabel: 'Eid Mubarak',
    },
    overrideMode: 'auto',
  },
  {
    id: 'eid_al_adha',
    name: 'Eid al-Adha',
    category: 'religious',
    priority: 95,
    startMonthDay: '05-26',
    endMonthDay: '05-31',
    dateNote: 'Lunar calendar — owner can toggle ON/OFF anytime',
    titles: {
      en: 'Eid al-Adha Family Collection',
      ar: 'عيد أضحى مبارك — تشكيلة العائلة',
      ckb: 'جەژنی قوربان پیرۆز — کۆمەڵەی خێزان',
    },
    subtitles: {
      en: 'Elevated mens, womens & kids wardrobe essentials ready for Eid.',
      ar: 'أزياء متكاملة للرجال والنساء والأطفال جاهزة لعيد الأضحى.',
      ckb: 'جلوبەرگی پیاوان و ژنان و منداڵان ئامادە بۆ جەژنی قوربان.',
    },
    ctaLabels: { en: 'Explore Eid Deals', ar: 'تسوّق عروض العيد', ckb: 'ئۆفەرەکانی جەژن' },
    promoBadge: 'EID AL-ADHA',
    theme: {
      bannerGradient: 'linear-gradient(110deg, #060A1F 0%, #064E3B 55%, #B45309 100%)',
      accentHex: '#F59E0B',
      secondaryHex: '#059669',
      badgeBgClass: 'bg-amber-500 text-slate-950',
      textColorHex: '#FFFFFF',
      motifLabel: 'Eid al-Adha',
    },
    overrideMode: 'auto',
  },
  {
    id: 'nowruz',
    name: 'Nowruz',
    category: 'kurdish',
    priority: 96,
    startMonthDay: '03-19',
    endMonthDay: '03-23',
    titles: {
      en: 'Happy Nowruz — Spring Renewal',
      ar: 'نوروز سعيد — إشراقة الربيع',
      ckb: 'نەورۆزتان پیرۆز — جەژنی بەهار و نوێبوونەوە',
    },
    subtitles: {
      en: 'Celebrate Kurdish New Year with vibrant spring apparel & custom studio prints.',
      ar: 'احتفل بعيد نوروز وبداية الربيع بتصاميم عصرية مخصصة.',
      ckb: 'یادی سەری ساڵی کوردی بە جلوبەرگی بەهارە و دیزاینی تایبەت بکەرەوە.',
    },
    ctaLabels: { en: 'Shop Nowruz', ar: 'تسوّق نوروز', ckb: 'کڕینی نەورۆز' },
    promoBadge: 'NOWRUZ',
    theme: {
      bannerGradient: 'linear-gradient(110deg, #DC2626 0%, #16A34A 52%, #EAB308 100%)',
      accentHex: '#EAB308',
      secondaryHex: '#16A34A',
      badgeBgClass: 'bg-yellow-400 text-slate-950',
      textColorHex: '#FFFFFF',
      motifLabel: 'Kurdish Nowruz',
    },
    overrideMode: 'auto',
  },
  {
    id: 'kurdish_flag_day',
    name: 'Kurdish Flag Day',
    category: 'kurdish',
    priority: 92,
    startMonthDay: '12-16',
    endMonthDay: '12-18',
    titles: {
      en: 'Kurdish Flag Day Pride Edition',
      ar: 'يوم العلم الكردستاني — إصدار خاص',
      ckb: 'ڕۆژی ئاڵای کوردستان پیرۆز بێت',
    },
    subtitles: {
      en: 'Honor the colors of red, white, green & golden sun with custom jerseys and hoodies.',
      ar: 'احتفِ بألوان العلم الكردستاني مع هوديز وقمصان رياضية مخصصة.',
      ckb: 'ڕەنگەکانی سوور و سپی و سەوز و خۆری زێڕین بە هەود و تی‌شێرتی تایبەت بەرز ڕابگرە.',
    },
    ctaLabels: { en: 'Customize Heritage Gear', ar: 'خصّص تصميمك', ckb: 'دیزاینی بکە' },
    promoBadge: 'FLAG DAY',
    theme: {
      bannerGradient: 'linear-gradient(110deg, #B91C1C 0%, #FFFFFF 48%, #15803D 100%)',
      accentHex: '#EAB308',
      secondaryHex: '#15803D',
      badgeBgClass: 'bg-amber-400 text-slate-950',
      textColorHex: '#0F172A',
      motifLabel: 'Kurdish Flag Day',
    },
    overrideMode: 'auto',
  },
  {
    id: 'kurdish_celebrations',
    name: 'Kurdish Celebrations',
    category: 'kurdish',
    priority: 82,
    startMonthDay: '03-05',
    endMonthDay: '03-14',
    titles: {
      en: 'Kurdistan Spring & Heritage Days',
      ar: 'أيام الربيع والتراث الكردي',
      ckb: 'بۆنە نیشتمانییەکان و ڕۆژانی بەهاری کوردستان',
    },
    subtitles: {
      en: 'Custom streetwear & youth outfits celebrating culture and unity.',
      ar: 'أزياء عصرية ومخصصة تحتفي بالتراث والأصالة.',
      ckb: 'جلوبەرگی هاوچەرخ و منداڵان بۆ یادکردنەوەی فەرهەنگ و یەکڕیزی.',
    },
    ctaLabels: { en: 'View Collection', ar: 'عرض التشكيلة', ckb: 'بینینی کۆمەڵە' },
    promoBadge: 'KURDISTAN',
    theme: {
      bannerGradient: 'linear-gradient(110deg, #065F46 0%, #B45309 50%, #991B1B 100%)',
      accentHex: '#FBBF24',
      secondaryHex: '#16A34A',
      badgeBgClass: 'bg-emerald-600 text-white',
      textColorHex: '#FFFFFF',
      motifLabel: 'Kurdish Celebrations',
    },
    overrideMode: 'auto',
  },
  {
    id: 'iraqi_national_day',
    name: 'Iraqi National Day',
    category: 'iraqi',
    priority: 92,
    startMonthDay: '10-02',
    endMonthDay: '10-04',
    titles: {
      en: 'Iraqi National Day Celebration',
      ar: 'اليوم الوطني العراقي — فخر واعتزاز',
      ckb: 'ڕۆژی نیشتمانیی عێراق',
    },
    subtitles: {
      en: 'Fast nationwide delivery across Baghdad, Erbil, Basra, Mosul & Sulaymaniyah.',
      ar: 'توصيل سريع إلى بغداد، أربيل، البصرة، الموصل، السليمانية وجميع المحافظات.',
      ckb: 'گەیاندنی خێرا بۆ بەغداد، هەولێر، بەسرە، موسڵ، سلێمانی و هەموو شارەکان.',
    },
    ctaLabels: { en: 'Shop Iraq Specials', ar: 'تسوّق عروض العراق', ckb: 'کڕینی ئۆفەرەکان' },
    promoBadge: 'IRAQ DAY',
    theme: {
      bannerGradient: 'linear-gradient(110deg, #991B1B 0%, #0F172A 55%, #15803D 100%)',
      accentHex: '#22C55E',
      secondaryHex: '#DC2626',
      badgeBgClass: 'bg-emerald-600 text-white',
      textColorHex: '#FFFFFF',
      motifLabel: 'Iraqi National Day',
    },
    overrideMode: 'auto',
  },
  {
    id: 'halloween',
    name: 'Halloween',
    category: 'global',
    priority: 68,
    startMonthDay: '10-24',
    endMonthDay: '10-31',
    titles: {
      en: 'Midnight Shadow Drop',
      ar: 'تشكيلة ليالي الظلال — هالوين',
      ckb: 'وەشانی تاریکی شەو — هالۆوین',
    },
    subtitles: {
      en: 'Limited black & neon-violet custom graphic hoodies and streetwear.',
      ar: 'هوديز سوداء مخصصة بطبعات بنفسجية نيون جريئة.',
      ckb: 'هوودی ڕەش و دیزاینی مۆری نیۆن بۆ ستایلی تایبەت.',
    },
    ctaLabels: { en: 'Shop Dark Drop', ar: 'تسوّق الآن', ckb: 'کڕینی ئێستا' },
    promoBadge: 'HALLOWEEN',
    theme: {
      bannerGradient: 'linear-gradient(110deg, #09090B 0%, #581C87 55%, #EA580C 100%)',
      accentHex: '#F97316',
      secondaryHex: '#9333EA',
      badgeBgClass: 'bg-orange-500 text-slate-950',
      textColorHex: '#FFFFFF',
      motifLabel: 'Halloween Drop',
    },
    overrideMode: 'auto',
  },
  {
    id: 'black_friday',
    name: 'Black Friday',
    category: 'shopping',
    priority: 98,
    startMonthDay: '11-24',
    endMonthDay: '11-29',
    titles: {
      en: 'Black Friday Mega Sale',
      ar: 'تخفيضات الجمعة السوداء الكبرى',
      ckb: 'گەورەترین داشکاندنی هەینی ڕەش',
    },
    subtitles: {
      en: 'Our deepest markdowns of the year across 3D garments & kids kits.',
      ar: 'أكبر تخفيضات العام على الملابس المخصصة وملابس الأطفال.',
      ckb: 'گەورەترین داشکاندنی ساڵ لەسەر جلوبەرگی دیزاینکراو و منداڵان.',
    },
    ctaLabels: { en: 'Shop Black Friday', ar: 'تسوّق التخفيضات', ckb: 'کڕینی داشکاندنەکان' },
    promoBadge: 'BLACK FRIDAY',
    theme: {
      bannerGradient: 'linear-gradient(110deg, #020617 0%, #1E293B 55%, #2563EB 100%)',
      accentHex: '#3B82F6',
      secondaryHex: '#FACC15',
      badgeBgClass: 'bg-yellow-400 text-slate-950',
      textColorHex: '#FFFFFF',
      motifLabel: 'Black Friday',
    },
    overrideMode: 'auto',
  },
  {
    id: 'cyber_monday',
    name: 'Cyber Monday',
    category: 'shopping',
    priority: 97,
    startMonthDay: '11-30',
    endMonthDay: '12-02',
    titles: {
      en: 'Cyber Monday Studio Flash',
      ar: 'عروض الاثنين الإلكتروني السريعة',
      ckb: 'ئۆفەری خێرای دووشەممەی ئەلیکترۆنی',
    },
    subtitles: {
      en: 'Extended electric-blue savings on custom 3D studio prints & jerseys.',
      ar: 'خصومات حصرية ليوم واحد على التصاميم ثلاثية الأبعاد والقمصان.',
      ckb: 'داشکاندنی تایبەت بۆ دیزاینی 3D و تی‌شێرتی وەرزشی.',
    },
    ctaLabels: { en: 'Shop Cyber Deals', ar: 'تسوّق العروض', ckb: 'ئۆفەرەکان ببینە' },
    promoBadge: 'CYBER MONDAY',
    theme: {
      bannerGradient: 'linear-gradient(110deg, #060A1F 0%, #1D4ED8 55%, #7C3AED 100%)',
      accentHex: '#38BDF8',
      secondaryHex: '#A855F7',
      badgeBgClass: 'bg-cyan-400 text-slate-950',
      textColorHex: '#FFFFFF',
      motifLabel: 'Cyber Monday',
    },
    overrideMode: 'auto',
  },
  {
    id: 'singles_day',
    name: "Singles' Day (11.11)",
    category: 'shopping',
    priority: 85,
    startMonthDay: '11-10',
    endMonthDay: '11-12',
    titles: {
      en: '11.11 Global Shopping Festival',
      ar: 'مهرجان التسوق العالمي 11.11',
      ckb: 'فێستیڤاڵی جیهانی کڕین 11.11',
    },
    subtitles: {
      en: 'Exclusive promo codes and direct markdowns across the entire store.',
      ar: 'أكواد خصم حصرية وتخفيضات مباشرة على جميع المنتجات.',
      ckb: 'کۆدی داشکاندن و ئۆفەری تایبەت لەسەر هەموو بەرهەمەکان.',
    },
    ctaLabels: { en: 'Explore 11.11', ar: 'تسوّق 11.11', ckb: 'کڕینی 11.11' },
    promoBadge: '11.11',
    theme: {
      bannerGradient: 'linear-gradient(110deg, #0B122E 0%, #4338CA 55%, #EC4899 100%)',
      accentHex: '#F472B6',
      secondaryHex: '#60A5FA',
      badgeBgClass: 'bg-pink-500 text-white',
      textColorHex: '#FFFFFF',
      motifLabel: '11.11 Festival',
    },
    overrideMode: 'auto',
  },
  {
    id: 'mothers_day',
    name: "Mother's Day",
    category: 'global',
    priority: 72,
    startMonthDay: '03-20',
    endMonthDay: '03-22',
    titles: {
      en: "Mother's Day Gift Edit",
      ar: 'هدايا عيد الأم الفاخرة',
      ckb: 'دیاری ڕۆژی دایک',
    },
    subtitles: {
      en: 'Thoughtful knitwear, cardigans & personalized custom gifts.',
      ar: 'قطع أنيقة وهدايا مخصصة للتعبير عن التقدير.',
      ckb: 'جلوبەرگی ناسک و دیاری تایبەت بۆ دایکان.',
    },
    ctaLabels: { en: 'Shop Gifts', ar: 'تسوّق الهدايا', ckb: 'کڕینی دیاری' },
    promoBadge: 'MOTHERS DAY',
    theme: {
      bannerGradient: 'linear-gradient(110deg, #4C0519 0%, #9D174D 55%, #F472B6 100%)',
      accentHex: '#F9A8D4',
      secondaryHex: '#BE185D',
      badgeBgClass: 'bg-pink-200 text-pink-950',
      textColorHex: '#FFFFFF',
      motifLabel: "Mother's Day",
    },
    overrideMode: 'auto',
  },
  {
    id: 'fathers_day',
    name: "Father's Day",
    category: 'global',
    priority: 72,
    startMonthDay: '06-18',
    endMonthDay: '06-22',
    titles: {
      en: "Father's Day Essentials",
      ar: 'هدايا عيد الأب العملية',
      ckb: 'دیاری ڕۆژی باوک',
    },
    subtitles: {
      en: 'Tailored polo shirts, jackets & personalized jerseys he will wear daily.',
      ar: 'قمصان بولو وجاكيتات أنيقة وقمصان رياضية مخصصة.',
      ckb: 'پۆلۆ و جاکەت و تی‌شێرتی وەرزشی تایبەت.',
    },
    ctaLabels: { en: 'Shop Menswear', ar: 'تسوّق للرجال', ckb: 'کڕینی پیاوان' },
    promoBadge: 'FATHERS DAY',
    theme: {
      bannerGradient: 'linear-gradient(110deg, #0B122E 0%, #1E3A8A 60%, #475569 100%)',
      accentHex: '#93C5FD',
      secondaryHex: '#64748B',
      badgeBgClass: 'bg-sky-200 text-slate-950',
      textColorHex: '#FFFFFF',
      motifLabel: "Father's Day",
    },
    overrideMode: 'auto',
  },
  {
    id: 'womens_day',
    name: "International Women's Day",
    category: 'global',
    priority: 72,
    startMonthDay: '03-07',
    endMonthDay: '03-09',
    titles: {
      en: "International Women's Day",
      ar: 'اليوم العالمي للمرأة',
      ckb: 'ڕۆژی جیهانی ژنان',
    },
    subtitles: {
      en: 'Celebrate strength & elegance with curated womenswear & custom prints.',
      ar: 'احتفلي بالأناقة والتميز مع تشكيلة النساء المخصصة.',
      ckb: 'بۆنەی ڕێزگرتن لە خانمان بە کۆمەڵەی هەڵبژێردراوی ژنان.',
    },
    ctaLabels: { en: "Shop Women's", ar: 'تسوّق للنساء', ckb: 'کڕینی ژنان' },
    promoBadge: 'WOMENS DAY',
    theme: {
      bannerGradient: 'linear-gradient(110deg, #3B0764 0%, #7E22CE 55%, #C084FC 100%)',
      accentHex: '#E9D5FF',
      secondaryHex: '#9333EA',
      badgeBgClass: 'bg-purple-200 text-purple-950',
      textColorHex: '#FFFFFF',
      motifLabel: "Women's Day",
    },
    overrideMode: 'auto',
  },
  {
    id: 'childrens_day',
    name: "Children's Day",
    category: 'global',
    priority: 74,
    startMonthDay: '05-31',
    endMonthDay: '06-02',
    titles: {
      en: "Children's Day Custom Fun",
      ar: 'يوم الطفل العالمي — تشكيلة الأطفال',
      ckb: 'ڕۆژی جیهانی منداڵان',
    },
    subtitles: {
      en: 'Customize kids hoodies, football kits & playful tees right in 3D Studio.',
      ar: 'خصّص ملابس الأطفال وأطقم الكرة والهوديز في استوديو 3D.',
      ckb: 'هوودی و تی‌شێرت و جلی وەرزشی منداڵان بە ئارەزووی خۆت دیزاین بکە.',
    },
    ctaLabels: { en: 'Shop Kids 3D', ar: 'تسوّق للأطفال', ckb: 'کڕینی منداڵان' },
    promoBadge: 'KIDS DAY',
    theme: {
      bannerGradient: 'linear-gradient(110deg, #0284C7 0%, #2563EB 50%, #7C3AED 100%)',
      accentHex: '#FDE047',
      secondaryHex: '#38BDF8',
      badgeBgClass: 'bg-yellow-300 text-slate-950',
      textColorHex: '#FFFFFF',
      motifLabel: "Children's Day",
    },
    overrideMode: 'auto',
  },
  {
    id: 'easter',
    name: 'Easter',
    category: 'global',
    priority: 65,
    startMonthDay: '04-03',
    endMonthDay: '04-06',
    dateNote: 'Moveable spring holiday — adjust in Admin if needed',
    titles: {
      en: 'Easter Spring Wardrobe',
      ar: 'تشكيلة ربيع عيد الفصح',
      ckb: 'کۆمەڵەی بەهاری جەژنی ئیستەر',
    },
    subtitles: {
      en: 'Fresh pastel & clean white studio essentials for the new season.',
      ar: 'قطع ربيعية منعشة وأساسية بإطلالات هادئة.',
      ckb: 'جلوبەرگی بەهارەی سادە و جوان بۆ وەرزی نوێ.',
    },
    ctaLabels: { en: 'Shop Spring', ar: 'تسوّق الربيع', ckb: 'کڕینی بەهارە' },
    promoBadge: 'EASTER',
    theme: {
      bannerGradient: 'linear-gradient(110deg, #0F172A 0%, #4F46E5 50%, #10B981 100%)',
      accentHex: '#6EE7B7',
      secondaryHex: '#A78BFA',
      badgeBgClass: 'bg-emerald-200 text-emerald-950',
      textColorHex: '#FFFFFF',
      motifLabel: 'Easter Spring',
    },
    overrideMode: 'auto',
  },
  {
    id: 'back_to_school',
    name: 'Back to School',
    category: 'seasonal',
    priority: 78,
    startMonthDay: '08-25',
    endMonthDay: '09-20',
    titles: {
      en: 'Back to School Ready',
      ar: 'العودة إلى المدارس',
      ckb: 'گەڕانەوە بۆ قوتابخانە',
    },
    subtitles: {
      en: 'Durable youth hoodies, ergonomic backpacks, sneakers & everyday sets.',
      ar: 'حقائب مريحة وهوديز وأحذية متينة للطلاب والأطفال.',
      ckb: 'جانتای قوتابخانە و هوودی و پێڵاوی بەرگەگر بۆ منداڵان.',
    },
    ctaLabels: { en: 'Shop School Gear', ar: 'تسوّق للمدرسة', ckb: 'کڕینی قوتابخانە' },
    promoBadge: 'BACK TO SCHOOL',
    theme: {
      bannerGradient: 'linear-gradient(110deg, #0B122E 0%, #0369A1 55%, #2563EB 100%)',
      accentHex: '#38BDF8',
      secondaryHex: '#FBBF24',
      badgeBgClass: 'bg-sky-400 text-slate-950',
      textColorHex: '#FFFFFF',
      motifLabel: 'Back to School',
    },
    overrideMode: 'auto',
  },
  {
    id: 'summer_sale',
    name: 'Summer Sale',
    category: 'seasonal',
    priority: 60,
    startMonthDay: '07-01',
    endMonthDay: '07-31',
    titles: {
      en: 'Summer Essentials Sale',
      ar: 'تخفيضات الصيف الكبرى',
      ckb: 'داشکاندنی هاوینە',
    },
    subtitles: {
      en: 'Breathable cotton tees, athletic shorts & custom sports jerseys.',
      ar: 'قمصان قطنية خفيفة وشورتات وقمصان رياضية مخصصة.',
      ckb: 'تی‌شێرتی لۆکە و شۆرت و جلی وەرزشی بۆ گەرمای هاوین.',
    },
    ctaLabels: { en: 'Shop Summer', ar: 'تسوّق الصيف', ckb: 'کڕینی هاوینە' },
    promoBadge: 'SUMMER SALE',
    theme: {
      bannerGradient: 'linear-gradient(110deg, #0C4A6E 0%, #0284C7 55%, #F59E0B 100%)',
      accentHex: '#FDE047',
      secondaryHex: '#0EA5E9',
      badgeBgClass: 'bg-amber-300 text-slate-950',
      textColorHex: '#FFFFFF',
      motifLabel: 'Summer Sale',
    },
    overrideMode: 'auto',
  },
  {
    id: 'winter_sale',
    name: 'Winter Sale',
    category: 'seasonal',
    priority: 60,
    startMonthDay: '01-10',
    endMonthDay: '02-05',
    titles: {
      en: 'Winter Outerwear Clearance',
      ar: 'تخفيضات الأزياء الشتوية',
      ckb: 'داشکاندنی جلی زستانە',
    },
    subtitles: {
      en: 'Puffer jackets, brushed fleece hoodies & cozy winter knitwear.',
      ar: 'جاكيتات منفوخة وهوديز مبطنة وملابس صوفية دافئة.',
      ckb: 'جاکەتی زستانە و هوودی گەرم بە نرخی داشکێنراو.',
    },
    ctaLabels: { en: 'Shop Winter Sale', ar: 'تسوّق الشتاء', ckb: 'کڕینی زستانە' },
    promoBadge: 'WINTER SALE',
    theme: {
      bannerGradient: 'linear-gradient(110deg, #060A1F 0%, #1E3A8A 55%, #38BDF8 100%)',
      accentHex: '#7DD3FC',
      secondaryHex: '#2563EB',
      badgeBgClass: 'bg-sky-200 text-slate-950',
      textColorHex: '#FFFFFF',
      motifLabel: 'Winter Sale',
    },
    overrideMode: 'auto',
  },
];

export function getBaghdadDateParts(date: Date = new Date()): {
  year: number;
  month: number;
  day: number;
  monthDay: string;
  isoDate: string;
  formattedTime: string;
} {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: STORE_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = formatter.formatToParts(date);
  const map = new Map(parts.map((p) => [p.type, p.value]));
  const year = Number(map.get('year') ?? date.getUTCFullYear());
  const monthStr = map.get('month') ?? '01';
  const dayStr = map.get('day') ?? '01';
  const hourStr = map.get('hour') ?? '00';
  const minStr = map.get('minute') ?? '00';
  return {
    year,
    month: Number(monthStr),
    day: Number(dayStr),
    monthDay: `${monthStr}-${dayStr}`,
    isoDate: `${year}-${monthStr}-${dayStr}`,
    formattedTime: `${year}-${monthStr}-${dayStr} ${hourStr}:${minStr} AST`,
  };
}

function isMonthDayInRange(current: string, start: string, end: string): boolean {
  if (start <= end) {
    return current >= start && current <= end;
  }
  // Wraps across New Year (e.g., 12-29 .. 01-03)
  return current >= start || current <= end;
}

export function isEventActiveNow(
  event: StoreEventConfig,
  now: Date = new Date(),
): { active: boolean; source: 'manual_on' | 'manual_off' | 'scheduled' | 'inactive' } {
  if (event.overrideMode === 'force_on') {
    return { active: true, source: 'manual_on' };
  }
  if (event.overrideMode === 'force_off') {
    return { active: false, source: 'manual_off' };
  }

  const baghdad = getBaghdadDateParts(now);

  if (event.customStartDate && event.customEndDate) {
    const active = baghdad.isoDate >= event.customStartDate && baghdad.isoDate <= event.customEndDate;
    return { active, source: active ? 'scheduled' : 'inactive' };
  }

  const active = isMonthDayInRange(baghdad.monthDay, event.startMonthDay, event.endMonthDay);
  return { active, source: active ? 'scheduled' : 'inactive' };
}

export interface EvaluatedActiveEvent {
  event: StoreEventConfig;
  source: 'manual_on' | 'scheduled';
  evaluatedAt: string;
  timezone: string;
}

export function resolveActiveStoreEvent(
  events: StoreEventConfig[],
  now: Date = new Date(),
): EvaluatedActiveEvent | null {
  const baghdad = getBaghdadDateParts(now);
  const candidates: Array<{ event: StoreEventConfig; source: 'manual_on' | 'scheduled' }> = [];
  for (const ev of events) {
    const res = isEventActiveNow(ev, now);
    if (res.active && (res.source === 'manual_on' || res.source === 'scheduled')) {
      candidates.push({ event: ev, source: res.source });
    }
  }
  if (candidates.length === 0) return null;

  candidates.sort((a, b) => {
    // Manual ON always wins over automatic schedule; otherwise highest priority wins.
    const aManual = a.source === 'manual_on' ? 1 : 0;
    const bManual = b.source === 'manual_on' ? 1 : 0;
    if (aManual !== bManual) return bManual - aManual;
    return b.event.priority - a.event.priority;
  });

  const winner = candidates[0];
  return {
    event: winner.event,
    source: winner.source,
    evaluatedAt: baghdad.formattedTime,
    timezone: STORE_TIMEZONE,
  };
}

export function mergeEventConfigs(saved?: Partial<StoreEventConfig>[]): StoreEventConfig[] {
  const byId = new Map<string, Partial<StoreEventConfig>>();
  const customItems: StoreEventConfig[] = [];
  const defaultIds = new Set(DEFAULT_STORE_EVENTS.map((d) => d.id));

  if (Array.isArray(saved)) {
    for (const item of saved) {
      if (item && typeof item.id === 'string') {
        byId.set(item.id, item);
        if (!defaultIds.has(item.id) && item.isCustom) {
          const fallbackName = typeof item.name === 'string' && item.name.trim() ? item.name.trim().slice(0, 80) : 'Custom Event';
          const fallbackTitle = item.titles?.en?.trim() || fallbackName;
          const fallbackSub = item.subtitles?.en?.trim() || (typeof item.description === 'string' ? item.description.trim() : '');
          customItems.push({
            id: item.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64),
            name: fallbackName,
            description: typeof item.description === 'string' ? item.description.slice(0, 220) : fallbackSub.slice(0, 220),
            category:
              item.category === 'global' ||
              item.category === 'kurdish' ||
              item.category === 'iraqi' ||
              item.category === 'religious' ||
              item.category === 'shopping' ||
              item.category === 'seasonal'
                ? item.category
                : 'shopping',
            priority: typeof item.priority === 'number' && Number.isFinite(item.priority) ? Math.min(100, Math.max(1, Math.round(item.priority))) : 75,
            startMonthDay:
              typeof item.startMonthDay === 'string' && /^\d{2}-\d{2}$/.test(item.startMonthDay)
                ? item.startMonthDay
                : '01-01',
            endMonthDay:
              typeof item.endMonthDay === 'string' && /^\d{2}-\d{2}$/.test(item.endMonthDay)
                ? item.endMonthDay
                : '01-07',
            titles: {
              en: item.titles?.en?.slice(0, 120) || fallbackTitle,
              ar: item.titles?.ar?.slice(0, 120) || fallbackTitle,
              ckb: item.titles?.ckb?.slice(0, 120) || fallbackTitle,
            },
            subtitles: {
              en: item.subtitles?.en?.slice(0, 240) || fallbackSub,
              ar: item.subtitles?.ar?.slice(0, 240) || fallbackSub,
              ckb: item.subtitles?.ckb?.slice(0, 240) || fallbackSub,
            },
            ctaLabels: {
              en: item.ctaLabels?.en?.slice(0, 48) || 'Shop Now',
              ar: item.ctaLabels?.ar?.slice(0, 48) || 'تسوّق الآن',
              ckb: item.ctaLabels?.ckb?.slice(0, 48) || 'ئێستا بکڕە',
            },
            promoBadge: typeof item.promoBadge === 'string' && item.promoBadge.trim() ? item.promoBadge.trim().slice(0, 28) : 'EVENT',
            theme: {
              bannerGradient:
                typeof item.theme?.bannerGradient === 'string' && item.theme.bannerGradient.trim()
                  ? item.theme.bannerGradient.slice(0, 180)
                  : 'linear-gradient(110deg, #060A1F 0%, #1E3A8A 55%, #2563EB 100%)',
              accentHex: typeof item.theme?.accentHex === 'string' && /^#[0-9a-fA-F]{6}$/.test(item.theme.accentHex) ? item.theme.accentHex : '#2563EB',
              secondaryHex: typeof item.theme?.secondaryHex === 'string' && /^#[0-9a-fA-F]{6}$/.test(item.theme.secondaryHex) ? item.theme.secondaryHex : '#7C3AED',
              badgeBgClass: typeof item.theme?.badgeBgClass === 'string' ? item.theme.badgeBgClass.slice(0, 64) : 'bg-blue-600 text-white',
              textColorHex: typeof item.theme?.textColorHex === 'string' && /^#[0-9a-fA-F]{6}$/.test(item.theme.textColorHex) ? item.theme.textColorHex : '#FFFFFF',
              motifLabel: typeof item.theme?.motifLabel === 'string' ? item.theme.motifLabel.slice(0, 48) : fallbackName,
            },
            imageUrl: typeof item.imageUrl === 'string' && item.imageUrl.trim() ? item.imageUrl.trim().slice(0, 400) : undefined,
            overrideMode:
              item.overrideMode === 'force_on' ||
              item.overrideMode === 'force_off' ||
              item.overrideMode === 'auto'
                ? item.overrideMode
                : 'auto',
            customHeadline: typeof item.customHeadline === 'string' ? item.customHeadline.slice(0, 120) : undefined,
            customStartDate:
              typeof item.customStartDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.customStartDate)
                ? item.customStartDate
                : undefined,
            customEndDate:
              typeof item.customEndDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.customEndDate)
                ? item.customEndDate
                : undefined,
            discountPercent: sanitizeDiscountPercent(item.discountPercent, 20),
            isCustom: true,
          });
        }
      }
    }
  }

  const mergedDefaults = DEFAULT_STORE_EVENTS.map((def) => {
    const override = byId.get(def.id);
    const defaultBanner = DEFAULT_EVENT_BANNER_PATHS[def.id];
    const defaultDiscount = DEFAULT_EVENT_DISCOUNTS[def.id] ?? 20;
    if (!override) return { ...def, imageUrl: defaultBanner, discountPercent: defaultDiscount };
    return {
      ...def,
      name:
        typeof override.name === 'string' && override.name.trim()
          ? override.name.trim().slice(0, 80)
          : def.name,
      description:
        typeof override.description === 'string' && override.description.trim()
          ? override.description.trim().slice(0, 240)
          : undefined,
      startMonthDay:
        typeof override.startMonthDay === 'string' && /^\d{2}-\d{2}$/.test(override.startMonthDay)
          ? override.startMonthDay
          : def.startMonthDay,
      endMonthDay:
        typeof override.endMonthDay === 'string' && /^\d{2}-\d{2}$/.test(override.endMonthDay)
          ? override.endMonthDay
          : def.endMonthDay,
      promoBadge:
        typeof override.promoBadge === 'string' && override.promoBadge.trim()
          ? override.promoBadge.trim().slice(0, 28)
          : def.promoBadge,
      titles: override.titles
        ? {
            en: typeof override.titles.en === 'string' && override.titles.en.trim() ? override.titles.en.slice(0, 120) : def.titles.en,
            ar: typeof override.titles.ar === 'string' && override.titles.ar.trim() ? override.titles.ar.slice(0, 120) : def.titles.ar,
            ckb: typeof override.titles.ckb === 'string' && override.titles.ckb.trim() ? override.titles.ckb.slice(0, 120) : def.titles.ckb,
          }
        : def.titles,
      subtitles: override.subtitles
        ? {
            en: typeof override.subtitles.en === 'string' && override.subtitles.en.trim() ? override.subtitles.en.slice(0, 240) : def.subtitles.en,
            ar: typeof override.subtitles.ar === 'string' && override.subtitles.ar.trim() ? override.subtitles.ar.slice(0, 240) : def.subtitles.ar,
            ckb: typeof override.subtitles.ckb === 'string' && override.subtitles.ckb.trim() ? override.subtitles.ckb.slice(0, 240) : def.subtitles.ckb,
          }
        : def.subtitles,
      ctaLabels: override.ctaLabels
        ? {
            en: typeof override.ctaLabels.en === 'string' && override.ctaLabels.en.trim() ? override.ctaLabels.en.slice(0, 48) : def.ctaLabels.en,
            ar: typeof override.ctaLabels.ar === 'string' && override.ctaLabels.ar.trim() ? override.ctaLabels.ar.slice(0, 48) : def.ctaLabels.ar,
            ckb: typeof override.ctaLabels.ckb === 'string' && override.ctaLabels.ckb.trim() ? override.ctaLabels.ckb.slice(0, 48) : def.ctaLabels.ckb,
          }
        : def.ctaLabels,
      theme: override.theme
        ? {
            ...def.theme,
            ...(typeof override.theme.bannerGradient === 'string' && override.theme.bannerGradient.trim()
              ? { bannerGradient: override.theme.bannerGradient.slice(0, 180) }
              : {}),
            ...(typeof override.theme.accentHex === 'string' && /^#[0-9a-fA-F]{6}$/.test(override.theme.accentHex)
              ? { accentHex: override.theme.accentHex }
              : {}),
            ...(typeof override.theme.secondaryHex === 'string' && /^#[0-9a-fA-F]{6}$/.test(override.theme.secondaryHex)
              ? { secondaryHex: override.theme.secondaryHex }
              : {}),
            ...(typeof override.theme.motifLabel === 'string' && override.theme.motifLabel.trim()
              ? { motifLabel: override.theme.motifLabel.slice(0, 48) }
              : {}),
          }
        : def.theme,
      imageUrl:
        typeof override.imageUrl === 'string' && override.imageUrl.trim()
          ? override.imageUrl.trim().slice(0, 400)
          : defaultBanner,
      overrideMode:
        override.overrideMode === 'force_on' ||
        override.overrideMode === 'force_off' ||
        override.overrideMode === 'auto'
          ? override.overrideMode
          : def.overrideMode,
      customHeadline:
        typeof override.customHeadline === 'string' ? override.customHeadline.slice(0, 120) : undefined,
      customStartDate:
        typeof override.customStartDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(override.customStartDate)
          ? override.customStartDate
          : undefined,
      customEndDate:
        typeof override.customEndDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(override.customEndDate)
          ? override.customEndDate
          : undefined,
      discountPercent: sanitizeDiscountPercent(override.discountPercent, defaultDiscount),
    };
  });

  return [...mergedDefaults, ...customItems];
}
