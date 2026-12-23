import type {
  LocaleCode,
  MarketplaceCategoryId,
  MarketplaceCategoryMeta,
  MarketplaceOrderStatus,
  MarketplaceProduct,
} from '../types/marketplace.ts';
import type { DesignSide, GarmentCategory, GarmentType } from '../types/studio.ts';
import { MARKETPLACE_CATEGORIES, ORDER_STATUS_LABELS } from './marketplace.ts';
import { GARMENT_CATALOG } from '../types/studio.ts';

interface LocalizedPair {
  ar: string;
  ckb: string;
}

export const GARMENT_LABEL_LOCALIZATION: Record<GarmentType, LocalizedPair> = {
  // Tops (16)
  tshirt: { ar: 'تيشيرت كلاسيكي', ckb: 'تی‌شێرتی کلاسیک' },
  oversized_tshirt: { ar: 'تيشيرت أوفرسايز', ckb: 'تی‌شێرتی ئۆڤەرسایز' },
  slim_tshirt: { ar: 'تيشيرت بقصّة ضيقة', ckb: 'تی‌شێرتی سلیم فیت' },
  longsleeve: { ar: 'تيشيرت كم طويل', ckb: 'تی‌شێرتی قۆڵدرێژ' },
  polo: { ar: 'قميص بولو', ckb: 'کراس پۆلۆ' },
  hoodie: { ar: 'هودي كلاسيكي', ckb: 'هوودی کلاسیک' },
  oversized_hoodie: { ar: 'هودي أوفرسايز', ckb: 'هوودی ئۆڤەرسایز' },
  zip_hoodie: { ar: 'هودي بسحّاب', ckb: 'هوودی زنجیردار' },
  sweatshirt: { ar: 'سويتشيرت', ckb: 'سویتشێرت' },
  sweater: { ar: 'كنزة صوفية', ckb: 'بلووزی خوری' },
  cardigan: { ar: 'كارديغان', ckb: 'کاردیگان' },
  tank_top: { ar: 'تانك توب بدون أكمام', ckb: 'تانک تۆپ بێقۆڵ' },
  crop_top: { ar: 'كروب توب', ckb: 'کرۆپ تۆپ' },
  shirt: { ar: 'قميص بأزرار', ckb: 'کراس دوگمەدار' },
  dress_shirt: { ar: 'قميص رسمي', ckb: 'کراسی فەرمی' },
  flannel_shirt: { ar: 'قميص فلانيل', ckb: 'کراسی فلانێل' },
  // Jackets & Outerwear (10)
  denim_jacket: { ar: 'جاكيت جينز', ckb: 'چاکەتی جینز' },
  leather_jacket: { ar: 'جاكيت جلد', ckb: 'چاکەتی چەرم' },
  bomber_jacket: { ar: 'جاكيت بومبر', ckb: 'چاکەتی بۆمبەر' },
  puffer_jacket: { ar: 'جاكيت منفوخ شتوي', ckb: 'چاکەتی پافەری زستانە' },
  windbreaker: { ar: 'جاكيت مقاوم للرياح', ckb: 'چاکەتی دژەبا' },
  varsity_jacket: { ar: 'جاكيت فارستي جامعي', ckb: 'چاکەتی ڤارسیتی' },
  blazer: { ar: 'بليزر رسمي', ckb: 'بلەیزەری فەرمی' },
  overcoat: { ar: 'معطف طويل', ckb: 'پاڵتۆی درێژ' },
  raincoat: { ar: 'معطف مطر', ckb: 'بارانی دژەباران' },
  vest: { ar: 'صدرية مبطنة', ckb: 'هێلەگی زستانە' },
  // Pants & Bottoms (15)
  jeans: { ar: 'بنطال جينز', ckb: 'پانتۆڵی جینز' },
  baggy_jeans: { ar: 'جينز واسع', ckb: 'جینزی فش' },
  skinny_jeans: { ar: 'جينز ضيق', ckb: 'جینزی تەسک' },
  straight_jeans: { ar: 'جينز مستقيم', ckb: 'جینزی ڕاست' },
  cargo_pants: { ar: 'بنطال كارغو بجيوب', ckb: 'پانتۆڵی کارگۆ' },
  joggers: { ar: 'بنطال جوغر رياضي', ckb: 'پانتۆڵی جۆگەر' },
  sweatpants: { ar: 'بنطال قطني مريح', ckb: 'پانتۆڵی تراکی لۆکە' },
  track_pants: { ar: 'بنطال تراك رياضي', ckb: 'پانتۆڵی وەرزشی' },
  pant: { ar: 'بنطال كلاسيكي', ckb: 'پانتۆڵی کلاسیک' },
  chinos: { ar: 'بنطال تشينو', ckb: 'پانتۆڵی چینۆ' },
  leggings: { ar: 'ليغينغز رياضي', ckb: 'لێگینگی وەرزشی' },
  shorts: { ar: 'شورت كاجوال', ckb: 'شۆرتی ڕۆژانە' },
  basketball_shorts: { ar: 'شورت كرة سلة', ckb: 'شۆرتی باسکە' },
  sports_shorts: { ar: 'شورت رياضي', ckb: 'شۆرتی وەرزشی' },
  skirt: { ar: 'تنورة بطيّات', ckb: 'تەنوورەی چینداری' },
  // Sportswear (9)
  basketball_jersey: { ar: 'قميص كرة سلة', ckb: 'تی‌شێرتی باسکە' },
  football_jersey: { ar: 'قميص كرة قدم', ckb: 'تی‌شێرتی تۆپی پێ' },
  soccer_jersey: { ar: 'قميص مباريات كرة قدم', ckb: 'تی‌شێرتی یاری تۆپی پێ' },
  training_shirt: { ar: 'قميص تدريب رياضي', ckb: 'تی‌شێرتی ڕاهێنان' },
  sports_tracksuit: { ar: 'بدلة رياضية كاملة', ckb: 'تراک سووتی وەرزشی' },
  compression_shirt: { ar: 'قميص ضاغط رياضي', ckb: 'تی‌شێرتی کۆمپرێشن' },
  athletic_shorts: { ar: 'شورت تمرين رياضي', ckb: 'شۆرتی ڕاهێنان' },
  sports_leggings: { ar: 'ليغينغز تدريب', ckb: 'لێگینگی ڕاهێنان' },
  jacket: { ar: 'جاكيت تراك رياضي', ckb: 'چاکەتی وەرزشی' },
  // Accessories (8)
  baseball_cap: { ar: 'قبعة بيسبول', ckb: 'کڵاوی بەیسبۆڵ' },
  bucket_hat: { ar: 'قبعة باكت', ckb: 'کڵاوی بەکێت' },
  beanie: { ar: 'قبعة شتوية صوف', ckb: 'کڵاوی زستانە' },
  socks: { ar: 'جوارب قطنية', ckb: 'گۆرەوی لۆکە' },
  scarf: { ar: 'وشاح شتوي', ckb: 'ملپێچی زستانە' },
  gloves: { ar: 'قفازات شتوية', ckb: 'دەستکێشی زستانە' },
  backpack: { ar: 'حقيبة ظهر', ckb: 'جانتای پشت' },
  gym_bag: { ar: 'حقيبة نادي رياضي', ckb: 'جانتای جیم' },
  // Sleepwear & Underwear (5)
  pajama_set: { ar: 'طقم بيجاما', ckb: 'سێتی بیجامە' },
  sleep_shirt: { ar: 'قميص نوم مريح', ckb: 'کراسی خەو' },
  bathrobe: { ar: 'روب حمام قطني', ckb: 'ڕۆبی گەرماو' },
  underwear: { ar: 'ملابس داخلية', ckb: 'جلی ژێرەوە' },
  boxers: { ar: 'بوكسر قطني', ckb: 'بۆکسەری لۆکە' },
  // Legacy / Dresses (2)
  fleece: { ar: 'جاكيت فليس دافئ', ckb: 'چاکەتی فلیس' },
  dress: { ar: 'فستان أنيق', ckb: 'عەزی شیک' },
};

export const KIDS_PRODUCT_LOCALIZATION: Record<
  string,
  { ar: { title: string; subtitle: string }; ckb: { title: string; subtitle: string } }
> = {
  kids_fleece_hoodie: {
    ar: { title: 'هودي فليس منتصف الليل للأطفال', subtitle: 'هودي قطني ناعم ومبطن 320 غرام' },
    ckb: { title: 'هوودی فلیسی شەو بۆ منداڵان', subtitle: 'هوودی لۆکەی نەرم ٣٢٠ گرام' },
  },
  kids_basketball_set: {
    ar: { title: 'طقم كرة سلة رياضي للأطفال', subtitle: 'قميص شبكي مسامي مع شورت متناسق' },
    ckb: { title: 'سێتی باسکەی منداڵان', subtitle: 'تی‌شێرت و شۆرتی وەرزشی هەواگۆڕکێ' },
  },
  kids_football_kit: {
    ar: { title: 'طقم كرة قدم للمباريات للأطفال', subtitle: 'قميص كرة قدم وشورت تدريب قطعتان' },
    ckb: { title: 'سێتی تۆپی پێی منداڵان', subtitle: 'تی‌شێرتی تۆپی پێ و شۆرتی ڕاهێنان' },
  },
  kids_graphic_tee: {
    ar: { title: 'تيشيرت قطني بطبعة جبلية للأطفال', subtitle: 'تيشيرت قطن عضوي بطبعة هندسية' },
    ckb: { title: 'تی‌شێرتی گرافیکی منداڵان', subtitle: 'تی‌شێرتی لۆکەی سروشتی بە نەخش' },
  },
  kids_puffer_jacket: {
    ar: { title: 'جاكيت شتوي منفوخ للأطفال', subtitle: 'معطف شتوي مبطن ومقاوم للماء بقبعة' },
    ckb: { title: 'چاکەتی پافەری زستانەی منداڵان', subtitle: 'چاکەتی گەرم و دژەئاو بە کڵاوەوە' },
  },
  kids_running_sneakers: {
    ar: { title: 'حذاء رياضي خفيف للأطفال', subtitle: 'حذاء شبكي مريح بنعل مبطن خفيف' },
    ckb: { title: 'پێڵاوی وەرزشی سووکی منداڵان', subtitle: 'پێڵاوی هەواگۆڕکێ بە بنی نەرم' },
  },
  kids_tech_joggers: {
    ar: { title: 'بنطال جوغر تيك فليس للأطفال', subtitle: 'بنطال مريح بقصّة ضيقة وشريط جانبي' },
    ckb: { title: 'پانتۆڵی جۆگەری فلیس بۆ منداڵان', subtitle: 'پانتۆڵی وەرزشی نەرم بە هێڵی لاوەکی' },
  },
  kids_denim_overalls: {
    ar: { title: 'أوفرول جينز مرن للأطفال', subtitle: 'أوفرول عملي بمشابك فضية قابلة للتعديل' },
    ckb: { title: 'ئۆڤەرۆڵی جینزی منداڵان', subtitle: 'جینزی پتەو بە قوفڵی زیوی' },
  },
  kids_school_backpack: {
    ar: { title: 'حقيبة مدرسية مريحة للأطفال', subtitle: 'حقيبة ظهر مقاومة للماء بأحزمة مبطنة' },
    ckb: { title: 'جانتای قوتابخانەی منداڵان', subtitle: 'جانتای دژەئاو بە قایشی نەرم' },
  },
  kids_beanie_mittens: {
    ar: { title: 'طقم قبعة وقفازات شتوية للأطفال', subtitle: 'قبعة محبوكة دافئة مع قفازات متناسقة' },
    ckb: { title: 'سێتی کڵاو و دەستکێشی زستانەی منداڵان', subtitle: 'کڵاوی گەرم و دەستکێشی هاوشێوە' },
  },
};

export const CATEGORY_LOCALIZATION: Record<
  MarketplaceCategoryId,
  {
    ar: { label: string; shortLabel: string; description: string };
    ckb: { label: string; shortLabel: string; description: string };
  }
> = {
  'mens-clothing': {
    ar: {
      label: 'ملابس رجالية',
      shortLabel: 'رجالي',
      description: 'تيشيرتات فاخرة، جاكيتات، كنزات وبناطيل يومية بتصميم عصري.',
    },
    ckb: {
      label: 'جلوبەرگی پیاوان',
      shortLabel: 'پیاوان',
      description: 'تی‌شێرتی کوالێتی بەرز، چاکەت، بلووز و پانتۆڵی ڕۆژانە.',
    },
  },
  'womens-clothing': {
    ar: {
      label: 'ملابس نسائية',
      shortLabel: 'نسائي',
      description: 'فساتين أنيقة، تنانير، وقطع يومية قابلة للتخصيص في الاستوديو.',
    },
    ckb: {
      label: 'جلوبەرگی خانمان',
      shortLabel: 'خانمان',
      description: 'عەزی شیک، تەنوورە و جلوبەرگی ڕۆژانەی شیاوی دیزاین.',
    },
  },
  'kids-clothing': {
    ar: {
      label: 'ملابس أطفال',
      shortLabel: 'أطفال',
      description: 'ملابس متينة للأطفال، حقائب مدرسية، أحذية وأطقم رياضية.',
    },
    ckb: {
      label: 'جلوبەرگی منداڵان',
      shortLabel: 'منداڵان',
      description: 'جلوبەرگی بەهێزی منداڵان، جانتای قوتابخانە، پێڵاو و سێتی وەرزشی.',
    },
  },
  shoes: {
    ar: {
      label: 'أحذية',
      shortLabel: 'أحذية',
      description: 'أحذية جري وأحذية رياضية وكاجوال مريحة للاستخدام اليومي.',
    },
    ckb: {
      label: 'پێڵاو',
      shortLabel: 'پێڵاو',
      description: 'پێڵاوی ڕاکردن و وەرزشی و ڕۆژانەی مۆدێرن.',
    },
  },
  sportswear: {
    ar: {
      label: 'ملابس رياضية',
      shortLabel: 'رياضة',
      description: 'ملابس تدريب مسامية، جاكيتات تراك، بنطال جوغر وشورتات رياضية.',
    },
    ckb: {
      label: 'جلی وەرزشی',
      shortLabel: 'وەرزش',
      description: 'جلوبەرگی ڕاهێنان، چاکەتی تراک، جۆگەر و شۆرتی وەرزشی.',
    },
  },
  basketball: {
    ar: {
      label: 'كرة السلة',
      shortLabel: 'كرة السلة',
      description: 'قمصان كرة سلة قابلة لطباعة الاسم والرقم واسم الفريق.',
    },
    ckb: {
      label: 'باسکە',
      shortLabel: 'باسکە',
      description: 'تی‌شێرتی باسکە بە چاپکردنی ناو و ژمارە و ناوی یانە.',
    },
  },
  football: {
    ar: {
      label: 'كرة القدم',
      shortLabel: 'كرة القدم',
      description: 'قمصان مباريات كرة قدم مخصصة بالاسم والرقم والنادي.',
    },
    ckb: {
      label: 'تۆپی پێ',
      shortLabel: 'تۆپی پێ',
      description: 'تی‌شێرتی تۆپی پێ بە دیزاینی ناو و ژمارە و یانە.',
    },
  },
  accessories: {
    ar: {
      label: 'إكسسوارات',
      shortLabel: 'إكسسوارات',
      description: 'قبعات، أطقم شتوية، جوارب وإكسسوارات يومية مميزة.',
    },
    ckb: {
      label: 'ئیکسسوارات',
      shortLabel: 'ئیکسسوارات',
      description: 'کڵاو، سێتی زستانە، گۆرەوی و پێداویستی ڕۆژانە.',
    },
  },
  bags: {
    ar: {
      label: 'حقائب',
      shortLabel: 'حقائب',
      description: 'حقائب ظهر يومية ومدرسية وحقائب نادي رياضي.',
    },
    ckb: {
      label: 'جانتا',
      shortLabel: 'جانتا',
      description: 'جانتای پشت، جانتای قوتابخانە و جانتای جیم.',
    },
  },
  watches: {
    ar: {
      label: 'ساعات',
      shortLabel: 'ساعات',
      description: 'ساعات كلاسيكية وذكية بتصاميم عصرية.',
    },
    ckb: {
      label: 'کاتژمێر',
      shortLabel: 'کاتژمێر',
      description: 'کاتژمێری کلاسیک و زیرەک بە دیزاینی مۆدێرن.',
    },
  },
  electronics: {
    ar: {
      label: 'إلكترونيات',
      shortLabel: 'إلكترونيات',
      description: 'سماعات لاسلكية وإكسسوارات شحن وأجهزة ذكية.',
    },
    ckb: {
      label: 'ئەلیکترۆنیات',
      shortLabel: 'ئەلیکترۆنی',
      description: 'بیستۆکی بێ‌وایەر و پێداویستی شەحن و ئامێری زیرەک.',
    },
  },
  gaming: {
    ar: {
      label: 'ألعاب الفيديو',
      shortLabel: 'ألعاب',
      description: 'ملحقات ألعاب وسماعات ومستلزمات مكتب اللعب.',
    },
    ckb: {
      label: 'گەیمینگ',
      shortLabel: 'یاری',
      description: 'پێداویستی یاری و بیستۆک و کەلوپەلی مێزی گەیمینگ.',
    },
  },
  'home-living': {
    ar: {
      label: 'المنزل والمعيشة',
      shortLabel: 'المنزل',
      description: 'قطع ديكور وإضاءة ومنسوجات منزلية عصرية.',
    },
    ckb: {
      label: 'ماڵ و ژیان',
      shortLabel: 'ماڵەوە',
      description: 'ڕووناکی، دیکۆر و کەلوپەلی مۆدێرنی ماڵەوە.',
    },
  },
  beauty: {
    ar: {
      label: 'الجمال والعناية',
      shortLabel: 'الجمال',
      description: 'منتجات العناية بالبشرة والعطور والأدوات اليومية.',
    },
    ckb: {
      label: 'جوانی و چاودێری',
      shortLabel: 'جوانی',
      description: 'بەرهەمەکانی چاودێری پێست و بۆن و پێداویستی.',
    },
  },
  lifestyle: {
    ar: {
      label: 'أسلوب الحياة',
      shortLabel: 'لايف ستايل',
      description: 'ملابس نوم مريحة ومستلزمات السفر والاستخدام اليومي.',
    },
    ckb: {
      label: 'شێوازی ژیان',
      shortLabel: 'لایفستایل',
      description: 'جلی خەوی ئاسوودە و پێداویستی گەشت و ڕۆژانە.',
    },
  },
  'new-arrivals': {
    ar: {
      label: 'وصل حديثاً',
      shortLabel: 'جديد',
      description: 'أحدث الإصدارات من ملابس الاستوديو ومجموعة الأطفال.',
    },
    ckb: {
      label: 'نوێترینەکان',
      shortLabel: 'نوێ',
      description: 'نوێترین بەرهەمەکانی ستۆدیۆ و کۆمەڵەی منداڵان.',
    },
  },
};

export const ORDER_STATUS_LOCALIZATION: Record<MarketplaceOrderStatus, LocalizedPair> = {
  order_placed: { ar: 'تم استلام الطلب', ckb: 'داواکاری تۆمار کرا' },
  payment_confirmed: { ar: 'تم تأكيد الدفع', ckb: 'پارەدان پەسەند کرا' },
  processing: { ar: 'قيد التجهيز والطباعة', ckb: 'لە ئامادەکردن و چاپدایە' },
  packed: { ar: 'تم التغليف', ckb: 'پێچراوەتەوە' },
  shipped: { ar: 'تم الشحن', ckb: 'نێردراوە' },
  out_for_delivery: { ar: 'خرج للتوصيل', ckb: 'لە ڕێگای گەیاندندایە' },
  delivered: { ar: 'تم التسليم', ckb: 'گەیشتووەتە دەست' },
  cancelled: { ar: 'ملغي', ckb: 'هەڵوەشێنراوەتەوە' },
  return_requested: { ar: 'طلب إرجاع', ckb: 'داوای گەڕاندنەوە' },
};

export const GARMENT_CATEGORY_LOCALIZATION: Record<GarmentCategory, { en: string; ar: string; ckb: string }> = {
  all: { en: 'All', ar: 'الكل', ckb: 'هەمووی' },
  tops: { en: 'Tops', ar: 'قطع علوية', ckb: 'سەرەوە' },
  outerwear: { en: 'Outerwear', ar: 'جاكيتات ومعاطف', ckb: 'چاکەت و پاڵتۆ' },
  bottoms: { en: 'Bottoms', ar: 'بناطيل وشورتات', ckb: 'پانتۆڵ و شۆرت' },
  sportswear: { en: 'Sportswear', ar: 'رياضي', ckb: 'وەرزشی' },
  accessories: { en: 'Accessories', ar: 'إكسسوارات', ckb: 'ئیکسسوارات' },
  sleepwear: { en: 'Sleepwear', ar: 'ملابس نوم', ckb: 'جلی خەو' },
  dresses: { en: 'Dresses', ar: 'فساتين', ckb: 'عەزی' },
};

export const SIDE_LABEL_LOCALIZATION: Record<DesignSide, { en: string; ar: string; ckb: string }> = {
  front: { en: 'Front', ar: 'الأمام', ckb: 'پێشەوە' },
  back: { en: 'Back', ar: 'الخلف', ckb: 'پشتەوە' },
  left_sleeve: { en: 'Left Sleeve', ar: 'الكم الأيسر', ckb: 'قۆڵی چەپ' },
  right_sleeve: { en: 'Right Sleeve', ar: 'الكم الأيمن', ckb: 'قۆڵی ڕاست' },
};

export const COLOR_LOCALIZATION: Record<string, LocalizedPair> = {
  black: { ar: 'أسود', ckb: 'ڕەش' },
  white: { ar: 'أبيض', ckb: 'سپی' },
  navy: { ar: 'كحلي', ckb: 'نیلی تۆخ' },
  gray: { ar: 'رمادي', ckb: 'خۆڵەمێشی' },
  grey: { ar: 'رمادي', ckb: 'خۆڵەمێشی' },
  red: { ar: 'أحمر', ckb: 'سوور' },
  blue: { ar: 'أزرق', ckb: 'شین' },
  purple: { ar: 'بنفسجي', ckb: 'مۆر' },
  green: { ar: 'أخضر', ckb: 'سەوز' },
  beige: { ar: 'بيج', ckb: 'بێجی' },
  brown: { ar: 'بني', ckb: 'قاوەیی' },
  pink: { ar: 'وردي', ckb: 'پەمەیی' },
};

export function localizeGarmentLabel(
  garmentType: GarmentType,
  locale: LocaleCode,
  fallback?: string,
): string {
  if (locale === 'en') {
    if (fallback) return fallback;
    return GARMENT_CATALOG.find((g) => g.id === garmentType)?.label ?? garmentType;
  }
  const entry = GARMENT_LABEL_LOCALIZATION[garmentType];
  if (entry) return entry[locale];
  return fallback ?? GARMENT_CATALOG.find((g) => g.id === garmentType)?.label ?? garmentType;
}

export function localizeProductTitle(
  product: Pick<MarketplaceProduct, 'id' | 'title' | 'garmentType'>,
  locale: LocaleCode,
): string {
  if (locale === 'en') return product.title;
  const kidsEntry = KIDS_PRODUCT_LOCALIZATION[product.id];
  if (kidsEntry) return kidsEntry[locale].title;
  if (product.garmentType && product.id === `garment_${product.garmentType}`) {
    return localizeGarmentLabel(product.garmentType, locale, product.title);
  }
  return product.title;
}

export function localizeProductSubtitle(
  product: Pick<MarketplaceProduct, 'id' | 'subtitle' | 'garmentType' | 'isCustomizable'>,
  locale: LocaleCode,
): string {
  if (locale === 'en') return product.subtitle;
  const kidsEntry = KIDS_PRODUCT_LOCALIZATION[product.id];
  if (kidsEntry) return kidsEntry[locale].subtitle;
  if (product.garmentType && product.id === `garment_${product.garmentType}`) {
    return product.isCustomizable
      ? locale === 'ar'
        ? 'قطعة أستوديو فاخرة قابلة للتخصيص ثلاثي الأبعاد'
        : 'پارچەی کوالێتی بەرز و شیاوی دیزاینی 3D'
      : locale === 'ar'
        ? 'مجموعة Ascent Shop الرسمية'
        : 'کۆمەڵەی فەرمی Ascent Shop';
  }
  return product.subtitle;
}

export function localizeCategory(
  category: MarketplaceCategoryMeta,
  locale: LocaleCode,
): { label: string; shortLabel: string; description: string } {
  if (locale === 'en') {
    return {
      label: category.label,
      shortLabel: category.shortLabel,
      description: category.description,
    };
  }
  const entry = CATEGORY_LOCALIZATION[category.id];
  if (!entry) {
    return {
      label: category.label,
      shortLabel: category.shortLabel,
      description: category.description,
    };
  }
  return entry[locale];
}

export function localizeCategoryLabel(categoryId: MarketplaceCategoryId, locale: LocaleCode): string {
  const cat = MARKETPLACE_CATEGORIES.find((c) => c.id === categoryId);
  if (!cat) return categoryId;
  return localizeCategory(cat, locale).label;
}

export function localizeGarmentCategoryLabel(category: GarmentCategory, locale: LocaleCode): string {
  return GARMENT_CATEGORY_LOCALIZATION[category]?.[locale] ?? category;
}

export function localizeOrderStatus(status: MarketplaceOrderStatus, locale: LocaleCode): string {
  if (locale === 'en') return ORDER_STATUS_LABELS[status] ?? status.replace(/_/g, ' ');
  return ORDER_STATUS_LOCALIZATION[status]?.[locale] ?? ORDER_STATUS_LABELS[status] ?? status;
}

export function localizeSideLabel(side: DesignSide, locale: LocaleCode): string {
  return SIDE_LABEL_LOCALIZATION[side]?.[locale] ?? side;
}

export function localizeColorName(color: string, locale: LocaleCode): string {
  if (locale === 'en') return color;
  const key = color.trim().toLowerCase();
  return COLOR_LOCALIZATION[key]?.[locale] ?? color;
}
