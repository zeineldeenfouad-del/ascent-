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
  'obsidian black': { ar: 'أسود داكن', ckb: 'ڕەشی تۆخ' },
  'midnight black': { ar: 'أسود ليلي', ckb: 'ڕەشی شەو' },
  white: { ar: 'أبيض', ckb: 'سپی' },
  'optical white': { ar: 'أبيض ناصع', ckb: 'سپی بریقەدار' },
  'bone white': { ar: 'أبيض عاجي', ckb: 'سپی عاجی' },
  navy: { ar: 'كحلي', ckb: 'نیلی تۆخ' },
  'midnight navy': { ar: 'كحلي ليلي', ckb: 'نیلی شەو' },
  gray: { ar: 'رمادي', ckb: 'خۆڵەمێشی' },
  grey: { ar: 'رمادي', ckb: 'خۆڵەمێشی' },
  'heather grey': { ar: 'رمادي هيذر', ckb: 'خۆڵەمێشی هیزەر' },
  'heather gray': { ar: 'رمادي هيذر', ckb: 'خۆڵەمێشی هیزەر' },
  'charcoal heather': { ar: 'فحمي هيذر', ckb: 'خەڵووزی هیزەر' },
  charcoal: { ar: 'فحمي', ckb: 'خەڵووزی' },
  red: { ar: 'أحمر', ckb: 'سوور' },
  crimson: { ar: 'قرمزي', ckb: 'سووری تۆخ' },
  burgundy: { ar: 'عنّابي', ckb: 'عەنابی' },
  blue: { ar: 'أزرق', ckb: 'شین' },
  'electric blue': { ar: 'أزرق كهربائي', ckb: 'شینی ڕووناک' },
  cobalt: { ar: 'أزرق كوبالت', ckb: 'شینی کۆباڵت' },
  indigo: { ar: 'نيلي', ckb: 'نیلی' },
  'classic indigo': { ar: 'نيلي كلاسيكي', ckb: 'نیلی کلاسیک' },
  purple: { ar: 'بنفسجي', ckb: 'مۆر' },
  plum: { ar: 'برقوقي', ckb: 'مۆری تۆخ' },
  'electric plum': { ar: 'بنفسجي برقوقي', ckb: 'مۆری کارەبایی' },
  lavender: { ar: 'لافندر', ckb: 'لاڤەندەر' },
  green: { ar: 'أخضر', ckb: 'سەوز' },
  forest: { ar: 'أخضر غابي', ckb: 'سەوزی دارستان' },
  olive: { ar: 'زيتوني', ckb: 'زەیتوونی' },
  beige: { ar: 'بيج', ckb: 'بێجی' },
  sand: { ar: 'رملي', ckb: 'لمی' },
  stone: { ar: 'حجري', ckb: 'بەردی' },
  brown: { ar: 'بني', ckb: 'قاوەیی' },
  pink: { ar: 'وردي', ckb: 'پەمەیی' },
  mustard: { ar: 'خردلي', ckb: 'خەردەلی' },
  yellow: { ar: 'أصفر', ckb: 'زەرد' },
  orange: { ar: 'برتقالي', ckb: 'پرتەقاڵی' },
  gold: { ar: 'ذهبي', ckb: 'زێڕی' },
  silver: { ar: 'فضي', ckb: 'زیوی' },
  cream: { ar: 'كريمي', ckb: 'کرێمی' },
  khaki: { ar: 'كاكي', ckb: 'خاکی' },
  slate: { ar: 'رمادي أردوازي', ckb: 'خۆڵەمێشی شینباو' },
  denim: { ar: 'جينز', ckb: 'جینز' },
};

export const SUBCATEGORY_LOCALIZATION: Record<string, LocalizedPair> = {
  tops: { ar: 'قطع علوية', ckb: 'سەرەوە' },
  outerwear: { ar: 'جاكيتات ومعاطف', ckb: 'چاکەت و پاڵتۆ' },
  bottoms: { ar: 'بناطيل وشورتات', ckb: 'پانتۆڵ و شۆرت' },
  'tailored shirts': { ar: 'قمصان مفصّلة', ckb: 'کراسەکان' },
  knitwear: { ar: 'ملابس محبوكة', ckb: 'بلووز و خوری' },
  'dresses & skirts': { ar: 'فساتين وتنانير', ckb: 'عەزی و تەنوورە' },
  lounge: { ar: 'ملابس منزلية', ckb: 'جلی ئاسوودە' },
  'youth tees': { ar: 'تيشيرتات أطفال', ckb: 'تی‌شێرتی منداڵان' },
  hoodies: { ar: 'هوديز', ckb: 'هوودی' },
  sets: { ar: 'أطقم', ckb: 'سێتەکان' },
  'sports kits': { ar: 'أطقم رياضية', ckb: 'سێتی وەرزشی' },
  footwear: { ar: 'أحذية', ckb: 'پێڵاو' },
  accessories: { ar: 'إكسسوارات', ckb: 'ئیکسسوارات' },
  running: { ar: 'أحذية جري', ckb: 'ڕاکردن' },
  'lifestyle sneakers': { ar: 'أحذية كاجوال', ckb: 'پێڵاوی ڕۆژانە' },
  training: { ar: 'تدريب', ckb: 'ڕاهێنان' },
  slides: { ar: 'شباشب رياضية', ckb: 'نەعلی وەرزشی' },
  'track jackets': { ar: 'جاكيتات تراك', ckb: 'چاکەتی تراک' },
  joggers: { ar: 'بنطال جوغر', ckb: 'جۆگەر' },
  'training tops': { ar: 'قمصان تدريب', ckb: 'تی‌شێرتی ڕاهێنان' },
  shorts: { ar: 'شورتات', ckb: 'شۆرت' },
  'custom jerseys': { ar: 'قمصان مخصصة', ckb: 'تی‌شێرتی تایبەت' },
  'warm-up tops': { ar: 'قمصان إحماء', ckb: 'تی‌شێرتی گەرمکردن' },
  'court shorts': { ar: 'شورتات ملعب', ckb: 'شۆرتی باسکە' },
  'matchday jerseys': { ar: 'قمصان مباريات', ckb: 'تی‌شێرتی یاری' },
  'training kits': { ar: 'أطقم تدريب', ckb: 'سێتی ڕاهێنان' },
  'track tops': { ar: 'جاكيتات تدريب', ckb: 'چاکەتی ڕاهێنان' },
  eyewear: { ar: 'نظارات', ckb: 'چاویلکە' },
  headwear: { ar: 'قبعات', ckb: 'کڵاو' },
  'travel gear': { ar: 'مستلزمات السفر', ckb: 'کەلوپەلی گەشت' },
  backpacks: { ar: 'حقائب ظهر', ckb: 'جانتای پشت' },
  duffels: { ar: 'حقائب رياضية', ckb: 'جانتای وەرزشی' },
  crossbody: { ar: 'حقائب كتف', ckb: 'جانتای شان' },
  totes: { ar: 'حقائب يد', ckb: 'جانتای دەست' },
  chronographs: { ar: 'ساعات كرونوغراف', ckb: 'کرۆنۆگراف' },
  minimalist: { ar: 'تصميم بسيط', ckb: 'سادە' },
  smartwatches: { ar: 'ساعات ذكية', ckb: 'کاتژمێری زیرەک' },
  straps: { ar: 'أحزمة ساعات', ckb: 'قایشی کاتژمێر' },
  audio: { ar: 'صوتيات', ckb: 'دەنگ و بیستۆک' },
  mobile: { ar: 'موبايل', ckb: 'مۆبایل' },
  'power & cables': { ar: 'شحن وكابلات', ckb: 'شەحن و کێبڵ' },
  'smart tech': { ar: 'أجهزة ذكية', ckb: 'ئامێری زیرەک' },
  headsets: { ar: 'سماعات ألعاب', ckb: 'بیستۆکی یاری' },
  keyboards: { ar: 'لوحات مفاتيح', ckb: 'کیبۆرد' },
  controllers: { ar: 'أذرع تحكم', ckb: 'دەسکی یاری' },
  'desk gear': { ar: 'مستلزمات المكتب', ckb: 'کەلوپەلی مێز' },
  lighting: { ar: 'إضاءة', ckb: 'ڕووناکی' },
  textiles: { ar: 'منسوجات', ckb: 'قوماش' },
  decor: { ar: 'ديكور', ckb: 'دیکۆر' },
  fragrance: { ar: 'عطور', ckb: 'بۆن' },
  skincare: { ar: 'العناية بالبشرة', ckb: 'چاودێری پێست' },
  grooming: { ar: 'العناية الشخصية', ckb: 'چاودێری کەسی' },
  tools: { ar: 'أدوات', ckb: 'ئامراز' },
  'daily carry': { ar: 'مستلزمات يومية', ckb: 'پێداویستی ڕۆژانە' },
  wellness: { ar: 'العافية', ckb: 'تەندروستی' },
  travel: { ar: 'السفر', ckb: 'گەشت' },
  stationery: { ar: 'قرطاسية', ckb: 'کەلوپەلی نووسین' },
  'atelier drops': { ar: 'إصدارات الأستوديو', ckb: 'وەشانی ستۆدیۆ' },
  'custom kits': { ar: 'أطقم مخصصة', ckb: 'سێتی تایبەت' },
  'kids collection': { ar: 'مجموعة الأطفال', ckb: 'کۆمەڵەی منداڵان' },
};

const SPEC_KEY_LOCALIZATION: Record<string, LocalizedPair> = {
  construction: { ar: 'التصميم', ckb: 'شێواز' },
  material: { ar: 'الخامة', ckb: 'قوماش' },
  materials: { ar: 'الخامات', ckb: 'قوماشەکان' },
  fit: { ar: 'القصّة', ckb: 'فیت' },
  customization: { ar: 'التخصيص', ckb: 'دیزاینی تایبەت' },
  sizes: { ar: 'المقاسات', ckb: 'قەبارەکان' },
  origin: { ar: 'المصدر', ckb: 'سەرچاوە' },
  agegroup: { ar: 'الفئة العمرية', ckb: 'تەمەن' },
  fabric: { ar: 'النسيج', ckb: 'قوماش' },
  safety: { ar: 'السلامة', ckb: 'سەلامەتی' },
  care: { ar: 'العناية', ckb: 'چاودێری' },
  includes: { ar: 'المحتويات', ckb: 'پێکهاتە' },
  ventilation: { ar: 'التهوية', ckb: 'هەواگۆڕکێ' },
  waistband: { ar: 'الخصر', ckb: 'کەمەر' },
  seams: { ar: 'الخياطة', ckb: 'دوورین' },
  collar: { ar: 'الياقة', ckb: 'یەخە' },
  print: { ar: 'الطباعة', ckb: 'چاپ' },
  weather: { ar: 'الطقس', ckb: 'کەشوهەوا' },
  closure: { ar: 'الإغلاق', ckb: 'داخستن' },
  pockets: { ar: 'الجيوب', ckb: 'گیرفانەکان' },
  weight: { ar: 'الوزن', ckb: 'کێش' },
  outsole: { ar: 'النعل', ckb: 'بن' },
  lining: { ar: 'البطانة', ckb: 'ناوپۆش' },
  leg: { ar: 'الساق', ckb: 'قاچ' },
  hardware: { ar: 'الأجزاء المعدنية', ckb: 'ئیکسسواراتی کانزا' },
  straps: { ar: 'الأحزمة', ckb: 'قایشەکان' },
  capacity: { ar: 'السعة', ckb: 'قەبارە' },
  dimensions: { ar: 'الأبعاد', ckb: 'پێوانەکان' },
  comfort: { ar: 'الراحة', ckb: 'ئاسوودەیی' },
  storage: { ar: 'التخزين', ckb: 'هەڵگرتن' },
};

const NOTIFICATION_PREF_LOCALIZATION: Record<string, LocalizedPair> = {
  orders: { ar: 'تحديثات الطلبات', ckb: 'نوێکاری داواکارییەکان' },
  shipping: { ar: 'تنبيهات الشحن والتوصيل', ckb: 'ئاگادارکردنەوەی گەیاندن' },
  promotions: { ar: 'العروض والتخفيضات', ckb: 'ئۆفەر و داشکاندنەکان' },
  priceDrops: { ar: 'انخفاض الأسعار', ckb: 'دابەزینی نرخ' },
  wishlistAlerts: { ar: 'تنبيهات المفضلة', ckb: 'ئاگادارکردنەوەی دڵخوازەکان' },
  sellerMessages: { ar: 'رسائل المتجر', ckb: 'نامەکانی فرۆشگا' },
  securityAlerts: { ar: 'تنبيهات الأمان', ckb: 'ئاگادارکردنەوەی ئاسایش' },
};

const TICKET_STATUS_LOCALIZATION: Record<string, LocalizedPair> = {
  open: { ar: 'مفتوحة', ckb: 'کراوە' },
  in_progress: { ar: 'قيد المعالجة', ckb: 'لە پرۆسەدایە' },
  resolved: { ar: 'تم الحل', ckb: 'چارەسەر کرا' },
  closed: { ar: 'مغلقة', ckb: 'داخراو' },
};

const REWARD_TIER_LOCALIZATION: Record<
  string,
  { ar: { name: string; perk: string }; ckb: { name: string; perk: string } }
> = {
  silver: {
    ar: { name: 'عضو فضي', perk: 'نقطة واحدة مقابل كل دولار على الطلبات المؤهلة' },
    ckb: { name: 'ئەندامی زیوی', perk: '١ خاڵ بۆ هەر دۆلارێک لە داواکارییە شایستەکان' },
  },
  blue: {
    ar: { name: 'الأزرق الكهربائي', perk: 'نقاط ×1.25 + أولوية في الدعم' },
    ckb: { name: 'شینی ڕووناک', perk: '١.٢٥× خاڵ + پێشەنگی لە پشتگیری' },
  },
  navy: {
    ar: { name: 'الكحلي الفاخر', perk: 'نقاط ×1.5 + قسيمة عيد ميلاد' },
    ckb: { name: 'نیلی شەو', perk: '١.٥× خاڵ + کۆپۆنی ڕۆژی لەدایکبوون' },
  },
  apex: {
    ar: { name: 'قمة بنفسجية', perk: 'نقاط ×2 + وصول مبكر للإصدارات وشحن مجاني' },
    ckb: { name: 'لووتکەی مۆر', perk: '٢× خاڵ + گەیشتنی زووتر و گەیاندنی بێبەرامبەر' },
  },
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

const DEFAULT_GARMENT_BY_ID = new Map(GARMENT_CATALOG.map((g) => [g.id, g]));

function isBuiltInStudioProductId(id: string, garmentType?: GarmentType): boolean {
  if (!garmentType) return false;
  return id === `ascent_${garmentType}` || id === `garment_${garmentType}`;
}

export function localizeProductTitle(
  product: Pick<MarketplaceProduct, 'id' | 'title' | 'garmentType'>,
  locale: LocaleCode,
): string {
  if (locale === 'en') return product.title;
  const kidsEntry = KIDS_PRODUCT_LOCALIZATION[product.id];
  if (kidsEntry) return kidsEntry[locale].title;
  if (product.garmentType) {
    const spec = DEFAULT_GARMENT_BY_ID.get(product.garmentType);
    if (isBuiltInStudioProductId(product.id, product.garmentType)) {
      // Preserve owner-edited titles saved from Admin
      if (spec && product.title.trim() !== spec.label.trim()) {
        return product.title;
      }
      return localizeGarmentLabel(product.garmentType, locale, product.title);
    }
    if (product.id === `atelier-${product.garmentType}` && spec && product.title.trim() === `Custom ${spec.label}`) {
      const locGarment = localizeGarmentLabel(product.garmentType, locale, spec.label);
      return locale === 'ar' ? `مخصص — ${locGarment}` : `دیزاینکراو — ${locGarment}`;
    }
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
  if (product.garmentType && isBuiltInStudioProductId(product.id, product.garmentType)) {
    const spec = DEFAULT_GARMENT_BY_ID.get(product.garmentType);
    // Preserve owner-edited subtitles saved from Admin
    if (spec && product.subtitle.trim() !== spec.subtitle.trim()) {
      return product.subtitle;
    }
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

export function localizeProductDescription(
  product: Pick<
    MarketplaceProduct,
    'id' | 'title' | 'description' | 'garmentType' | 'isCustomizable' | 'isJerseyKitOnly'
  >,
  locale: LocaleCode,
): string {
  if (locale === 'en') return product.description;
  const kidsEntry = KIDS_PRODUCT_LOCALIZATION[product.id];
  if (kidsEntry) {
    return locale === 'ar'
      ? `${kidsEntry.ar.title} — ${kidsEntry.ar.subtitle}. جودة رسمية من Ascent Shop.`
      : `${kidsEntry.ckb.title} — ${kidsEntry.ckb.subtitle}. کوالێتی فەرمی Ascent Shop.`;
  }
  if (product.garmentType && isBuiltInStudioProductId(product.id, product.garmentType)) {
    const spec = DEFAULT_GARMENT_BY_ID.get(product.garmentType);
    if (spec && product.description.trim() !== spec.description.trim()) {
      return product.description;
    }
    const locName = localizeGarmentLabel(product.garmentType, locale, product.title);
    if (product.isJerseyKitOnly) {
      return locale === 'ar'
        ? `${locName} من مجموعة Ascent Shop الرسمية. يمكنك تخصيص اسم اللاعب والرقم واسم النادي أو المنتخب على الأمام والخلف في استوديو 3D.`
        : `${locName} لە کۆمەڵەی فەرمی Ascent Shop. دەتوانیت ناوی یاریزان، ژمارە و ناوی یانە یان وڵات لە پێشەوە و پشتەوە لە ستۆدیۆی 3D دیزاین بکەیت.`;
    }
    return product.isCustomizable
      ? locale === 'ar'
        ? `${locName} بخامة عالية الجودة من Ascent Shop الرسمية. اطلبها سادة أو خصّصها بالتصاميم والأسماء مباشرة في استوديو 3D.`
        : `${locName} بە قوماشی کوالێتی بەرز لە Ascent Shop. بە سادەیی داوای بکە یان بە دیزاین و ناوی خۆت لە ستۆدیۆی 3D بیڕازێنەوە.`
      : locale === 'ar'
        ? `${locName} من مجموعة Ascent Shop الرسمية بخامة متينة ومريحة للاستخدام اليومي.`
        : `${locName} لە کۆمەڵەی فەرمی Ascent Shop بە قوماشی پتەو و ئاسوودە بۆ بەکارهێنانی ڕۆژانە.`;
  }
  return product.description;
}

export function localizeReturnPolicy(policy: string, locale: LocaleCode): string {
  if (locale === 'en') return policy;
  const trimmed = policy.trim();
  if (
    trimmed ===
      '30-day unworn returns on blank garments. Custom printed items eligible for defect replacement.' ||
    trimmed.toLowerCase().startsWith('30-day unworn returns')
  ) {
    return locale === 'ar'
      ? 'إرجاع خلال 30 يوماً للملابس السادة غير الملبوسة. استبدال مجاني للقطع المطبوعة عند وجود عيب.'
      : 'گەڕاندنەوە تا 30 ڕۆژ بۆ جلە سادە لەبەرنەکراوەکان. گۆڕینی بێبەرامبەر بۆ چاپی تایبەت لە کاتی بوونی کێشە.';
  }
  return policy;
}

export function localizeSpecKey(key: string, locale: LocaleCode): string {
  if (locale === 'en') return key;
  const normalized = key.trim().toLowerCase().replace(/\s+/g, '');
  return SPEC_KEY_LOCALIZATION[normalized]?.[locale] ?? key;
}

export function localizeSpecValue(key: string, value: string, locale: LocaleCode): string {
  if (locale === 'en') return value;
  const trimmed = value.trim();
  const lower = trimmed.toLowerCase();
  if (lower === 'ascent shop official atelier') {
    return locale === 'ar' ? 'أستوديو Ascent Shop الرسمي' : 'ستۆدیۆی فەرمی Ascent Shop';
  }
  if (lower === '3d studio: front & back artwork') {
    return locale === 'ar' ? 'استوديو 3D: طباعة الأمام والخلف' : 'ستۆدیۆی 3D: چاپی پێشەوە و پشتەوە';
  }
  if (lower === '3d studio: front, back & dual-sleeve artwork') {
    return locale === 'ar' ? 'استوديو 3D: طباعة الأمام والخلف والأكمام' : 'ستۆدیۆی 3D: چاپی پێشەوە، پشتەوە و قۆڵەکان';
  }
  if (lower === 'player name, jersey number & club/country (front & back)') {
    return locale === 'ar' ? 'اسم اللاعب والرقم والنادي/المنتخب (الأمام والخلف)' : 'ناوی یاریزان، ژمارە و یانە/وڵات (پێشەوە و پشتەوە)';
  }
  if (key.toLowerCase() === 'sizes') return trimmed;
  return value;
}

export function localizeSubcategory(subcategory: string, locale: LocaleCode): string {
  if (locale === 'en') return subcategory;
  const key = subcategory.trim().toLowerCase();
  return SUBCATEGORY_LOCALIZATION[key]?.[locale] ?? subcategory;
}

export function localizeNotificationPrefKey(key: string, locale: LocaleCode): string {
  if (locale === 'en') {
    return key.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase());
  }
  return NOTIFICATION_PREF_LOCALIZATION[key]?.[locale] ?? key;
}

export function localizeTicketStatus(status: string, locale: LocaleCode): string {
  if (locale === 'en') return status.replace(/_/g, ' ');
  return TICKET_STATUS_LOCALIZATION[status]?.[locale] ?? status.replace(/_/g, ' ');
}

export function localizeRewardTier(
  tierId: string,
  fallbackName: string,
  fallbackPerk: string,
  locale: LocaleCode,
): { name: string; perk: string } {
  if (locale === 'en') return { name: fallbackName, perk: fallbackPerk };
  const entry = REWARD_TIER_LOCALIZATION[tierId];
  return entry ? entry[locale] : { name: fallbackName, perk: fallbackPerk };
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
  const trimmed = color.trim();
  const direct = COLOR_LOCALIZATION[trimmed.toLowerCase()];
  if (direct) return direct[locale];
  if (trimmed.includes('/')) {
    return trimmed
      .split('/')
      .map((part) => {
        const clean = part.trim();
        return COLOR_LOCALIZATION[clean.toLowerCase()]?.[locale] ?? clean;
      })
      .join(' / ');
  }
  return color;
}
