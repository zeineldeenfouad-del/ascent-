import {
  GARMENT_MODEL_REGISTRY,
  getSupportedPrintSides,
  type GarmentColorId,
  type GarmentSizeId,
  type GarmentTypeId,
  type PrintSideId,
} from '@ascent/garment-engine';
import {
  convertUsdCentsToCurrencyMinor,
  type CurrencyCode,
  type ExchangeRateConfig,
} from '@ascent/pricing';

export type CatalogCategoryHandle = 'tops' | 'outerwear' | 'headwear' | 'accessories';
export type CatalogCollectionHandle = 'core-atelier' | 'street-essentials' | 'object-edition';
export type AscentRegionCode = 'IQ' | 'INTL';

export interface LocalizedText {
  en: string;
  ar: string;
  ckb: string;
}

export interface AscentCategoryDef {
  handle: CatalogCategoryHandle;
  name: LocalizedText;
  description: LocalizedText;
  rank: number;
}

export interface AscentCollectionDef {
  handle: CatalogCollectionHandle;
  title: LocalizedText;
  subtitle: LocalizedText;
}

export interface AscentRegionDef {
  code: AscentRegionCode;
  name: string;
  currencyCode: CurrencyCode;
  medusaCurrencyCode: 'iqd' | 'usd';
  countries: string[];
  defaultDeliveryUsdCents: number;
  supportsCod: boolean;
}

export interface AscentVariantSeed {
  variantId: string;
  sku: string;
  title: string;
  color: GarmentColorId;
  size: GarmentSizeId;
  basePriceUsdCents: number;
  initialStock: number;
  lowStockThreshold: number;
}

export interface AscentProductSeed {
  productId: string;
  handle: GarmentTypeId;
  garmentType: GarmentTypeId;
  templateId: string;
  title: LocalizedText;
  subtitle: LocalizedText;
  description: LocalizedText;
  categoryHandle: CatalogCategoryHandle;
  collectionHandle: CatalogCollectionHandle;
  fabricSpec: string;
  basePriceUsdCents: number;
  printableSides: PrintSideId[];
  colors: GarmentColorId[];
  sizes: GarmentSizeId[];
  variants: AscentVariantSeed[];
}

export const ASCENT_REGIONS: AscentRegionDef[] = [
  {
    code: 'IQ',
    name: 'Iraq (IQD)',
    currencyCode: 'IQD',
    medusaCurrencyCode: 'iqd',
    countries: ['iq'],
    defaultDeliveryUsdCents: 300,
    supportsCod: true,
  },
  {
    code: 'INTL',
    name: 'International (USD)',
    currencyCode: 'USD',
    medusaCurrencyCode: 'usd',
    countries: ['us', 'gb', 'ae', 'sa', 'jo', 'tr', 'de', 'fr'],
    defaultDeliveryUsdCents: 1500,
    supportsCod: false,
  },
];

export const ASCENT_CATEGORIES: AscentCategoryDef[] = [
  {
    handle: 'tops',
    name: { en: 'Tops', ar: 'القمصان والتيشيرتات', ckb: 'تیشێرت و کراسەکان' },
    description: {
      en: 'Heavyweight cotton tees, polos, long-sleeves, and tailored shirts built for multi-zone custom prints.',
      ar: 'تيشيرتات قطنية فاخرة، بولو، أكمام طويلة وقمصان جاهزة للطباعة المخصصة.',
      ckb: 'تیشێرتی قورس و پۆلۆ و کراس بۆ چاپکردنی تایبەت.',
    },
    rank: 1,
  },
  {
    handle: 'outerwear',
    name: { en: 'Outerwear', ar: 'الهوديز والجاكيتات', ckb: 'هوودی و چاکەتەکان' },
    description: {
      en: '460 GSM brushed fleece hoodies and flight bomber jackets with front, back, and sleeve print zones.',
      ar: 'هوديز فليس ثقيل وجاكيتات بومبر مع مساحات طباعة أمامية وخلفية وعلى الأكمام.',
      ckb: 'هوودی قورس و چاکەتی بۆمبەر بە شوێنی چاپی پێش و پشت و قۆڵ.',
    },
    rank: 2,
  },
  {
    handle: 'headwear',
    name: { en: 'Headwear', ar: 'القبعات', ckb: 'کڵاوەکان' },
    description: {
      en: '6-panel structured brushed canvas caps for bold front emblems and back monograms.',
      ar: 'قبعات قماشية مصقولة بستة ألواح لشعارات أمامية وخلفية.',
      ckb: 'کڵاوی شەش-پانێڵی قورس بۆ لۆگۆی پێش و پشت.',
    },
    rank: 3,
  },
  {
    handle: 'accessories',
    name: { en: 'Bags & Drinkware', ar: 'الحقائب والأكواب', ckb: 'جانتا و کووپەکان' },
    description: {
      en: 'Heavy duck canvas totes and architectural ceramic mugs ready for wrap and emblem prints.',
      ar: 'حقائب كانفاس متينة وأكواب سيراميك فاخرة للطباعة المخصصة.',
      ckb: 'جانتای کانڤاس و کووپی سیرامیک بۆ دیزاینی تایبەت.',
    },
    rank: 4,
  },
];

export const ASCENT_COLLECTIONS: AscentCollectionDef[] = [
  {
    handle: 'core-atelier',
    title: { en: 'Core Atelier', ar: 'مجموعة الأتيليه الأساسية', ckb: 'کۆمەڵەی سەرەکی ئاتێلیێ' },
    subtitle: {
      en: 'Signature heavyweight blanks engineered for precision 3D customization.',
      ar: 'قطع أساسية فاخرة مصممة خصيصاً للتخصيص ثلاثي الأبعاد.',
      ckb: 'بەرهەمە سەرەکییە قورسەکان بۆ دیزاینی ٣دی.',
    },
  },
  {
    handle: 'street-essentials',
    title: { en: 'Street Essentials', ar: 'أساسيات الستريت وير', ckb: 'پێداویستی ستریت وێر' },
    subtitle: {
      en: 'Boxy streetwear silhouettes with reinforced seams and crisp print registration.',
      ar: 'قصّات عصرية مريحة بخياطة متينة ودقة طباعة عالية.',
      ckb: 'بڕینی ستریت وێر بە دوورینی توندوتۆڵ و چاپی ورد.',
    },
  },
  {
    handle: 'object-edition',
    title: { en: 'Object Edition', ar: 'إصدار الإكسسوارات', ckb: 'وەشانی ئێکسسوارات' },
    subtitle: {
      en: 'Daily carryalls and studio stoneware customized in monochrome obsidian or optical white.',
      ar: 'حقائب يومية وأكواب سيراميك بالأسود والأبيض الفاخر.',
      ckb: 'جانتای ڕۆژانە و کووپی سیرامیک بە ڕەش و سپی.',
    },
  },
];

const PRODUCT_METADATA: Record<
  GarmentTypeId,
  {
    title: LocalizedText;
    subtitle: LocalizedText;
    description: LocalizedText;
    categoryHandle: CatalogCategoryHandle;
    collectionHandle: CatalogCollectionHandle;
    fabricSpec: string;
    initialStockPerVariant: number;
  }
> = {
  tshirt: {
    title: { en: 'Ascent Heavyweight T-Shirt', ar: 'تيشيرت أسينت الثقيل', ckb: 'تیشێرتی قورسی ئاسێنت' },
    subtitle: { en: '280 GSM Boxy Crew Tee', ar: 'قطن ممشط ٢٨٠ غرام', ckb: 'لۆکەی قورس ٢٨٠ گرام' },
    description: {
      en: 'Heavyweight 280 GSM combed cotton jersey with structured collar and 4 printable zones (front, back, left & right sleeves).',
      ar: 'تيشيرت من القطن الممشط الفاخر بوزن ٢٨٠ غرام مع ياقة متماسكة و٤ مناطق للطباعة.',
      ckb: 'تیشێرتی لۆکەی قورسی ٢٨٠ گرام بە ٤ ناوچەی چاپکردن (پێش، پشت، هەردوو قۆڵ).',
    },
    categoryHandle: 'tops',
    collectionHandle: 'core-atelier',
    fabricSpec: '280 GSM Combed Cotton Jersey',
    initialStockPerVariant: 60,
  },
  hoodie: {
    title: { en: 'Ascent Heavyweight Hoodie', ar: 'هودي أسينت الثقيل', ckb: 'هوودی قورسی ئاسێنت' },
    subtitle: { en: '460 GSM Brushed Fleece Pullover', ar: 'فليس قطني ثقيل ٤٦٠ غرام', ckb: 'فلیسی لۆکە ٤٦٠ گرام' },
    description: {
      en: 'Double-lined hood, kangaroo pocket, and 460 GSM brushed cotton fleece engineered for crisp DTF and metallic prints.',
      ar: 'هودي بقبعة مزدوجة وجيب أمامي من الفليس القطني الثقيل بوزن ٤٦٠ غرام.',
      ckb: 'هوودی قورس بە گیرفانی پێشەوە و کڵاوی دوو-چین لە فلیسی ٤٦٠ گرام.',
    },
    categoryHandle: 'outerwear',
    collectionHandle: 'core-atelier',
    fabricSpec: '460 GSM Brushed Cotton Fleece',
    initialStockPerVariant: 40,
  },
  polo: {
    title: { en: 'Ascent Knit Piqué Polo', ar: 'بولو أسينت بيكيه', ckb: 'پۆلۆی پیکێی ئاسێنت' },
    subtitle: { en: '260 GSM Honeycomb Cotton Piqué', ar: 'قطن بيكيه ٢٦٠ غرام', ckb: 'لۆکەی پیکێ ٢٦٠ گرام' },
    description: {
      en: 'Structured 2-button placket polo crafted from breathable 260 GSM honeycomb piqué.',
      ar: 'قميص بولو بياقة متماسكة وزرّين من قطن البيكيه الفاخر.',
      ckb: 'پۆلۆی دوو-دوگمە لە قوماشی پیکێی هەواکێش ٢٦٠ گرام.',
    },
    categoryHandle: 'tops',
    collectionHandle: 'core-atelier',
    fabricSpec: '260 GSM Honeycomb Cotton Piqué',
    initialStockPerVariant: 35,
  },
  longsleeve: {
    title: { en: 'Ascent Optical Long-Sleeve', ar: 'تيشيرت أسينت بأكمام طويلة', ckb: 'تیشێرتی قۆڵدرێژی ئاسێنت' },
    subtitle: { en: '300 GSM Ring-Spun Jersey', ar: 'جيرسيه قطني ٣٠٠ غرام', ckb: 'لۆکەی ٣٠٠ گرام بە قۆڵی لاستیک' },
    description: {
      en: 'Heavy 300 GSM long-sleeve tee with ribbed cuffs designed for full sleeve typography and bold back graphics.',
      ar: 'تيشيرت بأكمام طويلة ووزن ٣٠٠ غرام مع أساور محبوكة مثالي للطباعة على الأكمام والظهر.',
      ckb: 'تیشێرتی قۆڵدرێژی ٣٠٠ گرام گونجاو بۆ نوسینی سەر قۆڵ و دیزاینی پشت.',
    },
    categoryHandle: 'tops',
    collectionHandle: 'street-essentials',
    fabricSpec: '300 GSM Ring-Spun Jersey · Rib Cuffs',
    initialStockPerVariant: 45,
  },
  shirt: {
    title: { en: 'Ascent Tailored Button-Down', ar: 'قميص أسينت المصمم', ckb: 'کراسی دوگمەداری ئاسێنت' },
    subtitle: { en: '240 GSM Crisp Poplin Twill', ar: 'بوبلين قطني فاخر ٢٤٠ غرام', ckb: 'پۆپلینی قورس ٢٤٠ گرام' },
    description: {
      en: 'Structured collared button-down shirt in 240 GSM crisp poplin twill for refined atelier crests and monograms.',
      ar: 'قميص رسمي بياقة متماسكة من البوبلين الفاخر مناسب للشعارات والتطريز العصري.',
      ckb: 'کراسی یەخەدار لە پۆپلینی ٢٤٠ گرام بۆ لۆگۆ و نوسینی تایبەت.',
    },
    categoryHandle: 'tops',
    collectionHandle: 'core-atelier',
    fabricSpec: '240 GSM Crisp Poplin Twill',
    initialStockPerVariant: 30,
  },
  jacket: {
    title: { en: 'Ascent Flight Bomber Jacket', ar: 'جاكيت بومبر أسينت', ckb: 'چاکەتی بۆمبەری ئاسێنت' },
    subtitle: { en: 'Matte Nylon Twill · Brass Zip', ar: 'نايلون تويل مطفي وسحاب نحاسي', ckb: 'نایلۆنی مات و زنجیری مس' },
    description: {
      en: 'Structured flight bomber with quilted interior lining, metal hardware, and 4 custom print zones.',
      ar: 'جاكيت بومبر ببطانة مبطنة وسحاب معدني فاخر مع ٤ مناطق للتخصيص.',
      ckb: 'چاکەتی بۆمبەر بە ناوپۆشی گەرم و ٤ ناوچەی چاپکردن.',
    },
    categoryHandle: 'outerwear',
    collectionHandle: 'street-essentials',
    fabricSpec: 'Matte Nylon Twill & Quilted Lining',
    initialStockPerVariant: 25,
  },
  cap: {
    title: { en: 'Ascent 6-Panel Studio Cap', ar: 'قبعة أسينت ٦ ألواح', ckb: 'کڵاوی ٦-پانێڵی ئاسێنت' },
    subtitle: { en: '310 GSM Brushed Cotton Canvas', ar: 'كانفاس قطني ٣١٠ غرام', ckb: 'کانڤاسی لۆکە ٣١٠ گرام' },
    description: {
      en: 'Curved-visor 6-panel cap in heavyweight 310 GSM brushed canvas with adjustable strap.',
      ar: 'قبعة بستة ألواح ومقدمة منحنية من الكانفاس القطني المتين.',
      ckb: 'کڵاوی ٦-پانێڵی قورس بە قایشی ڕێکخستنی پشتەوە.',
    },
    categoryHandle: 'headwear',
    collectionHandle: 'street-essentials',
    fabricSpec: '310 GSM Brushed Cotton Canvas',
    initialStockPerVariant: 50,
  },
  tote: {
    title: { en: 'Ascent Heavy Canvas Tote', ar: 'حقيبة كانفاس أسينت', ckb: 'جانتای کانڤاسی ئاسێنت' },
    subtitle: { en: '16 oz Organic Duck Canvas', ar: 'كانفاس عضوي ثقيل ١٦ أونصة', ckb: 'کانڤاسی ئەندامی قورس ١٦ ئۆنس' },
    description: {
      en: 'Architectural daily carryall with reinforced webbed straps and large front/back print area.',
      ar: 'حقيبة يومية واسعة بأحزمة مقوّاة ومساحة طباعة أمامية وخلفية كبيرة.',
      ckb: 'جانتای ڕۆژانەی قورس بە دەستکی بەهێز و ڕووبەری چاپی گەورە.',
    },
    categoryHandle: 'accessories',
    collectionHandle: 'object-edition',
    fabricSpec: '16 oz Organic Duck Canvas',
    initialStockPerVariant: 50,
  },
  mug: {
    title: { en: 'Ascent Stoneware Ceramic Mug', ar: 'كوب سيراميك أسينت', ckb: 'کووپی سیرامیکی ئاسێنت' },
    subtitle: { en: '12 oz Glazed Architectural Vessel', ar: 'سيراميك مصقول ١٢ أونصة', ckb: 'سیرامیکی بریقەدار ١٢ ئۆنس' },
    description: {
      en: 'Heavy-wall 12 oz glazed stoneware mug supporting front emblem and back custom name wraps.',
      ar: 'كوب سيراميك فاخر بسعة ١٢ أونصة يدعم الطباعة الأمامية والخلفية.',
      ckb: 'کووپی سیرامیکی قورس ١٢ ئۆنس بۆ چاپکردنی پێش و پشت.',
    },
    categoryHandle: 'accessories',
    collectionHandle: 'object-edition',
    fabricSpec: '12 oz Glazed Stoneware Ceramic',
    initialStockPerVariant: 50,
  },
};

export const CANONICAL_COLORS: GarmentColorId[] = ['black', 'white'];

export function buildVariantSku(
  garmentType: GarmentTypeId,
  color: GarmentColorId,
  size: GarmentSizeId,
): string {
  const colorCode = color === 'black' ? 'BLK' : 'WHT';
  return `ASC-${garmentType.toUpperCase()}-${colorCode}-${size.toUpperCase()}`;
}

export function buildVariantId(
  garmentType: GarmentTypeId,
  color: GarmentColorId,
  size: GarmentSizeId,
): string {
  return `var_${garmentType}_${color}_${size.toLowerCase()}`;
}

export function buildCanonicalCatalog(): AscentProductSeed[] {
  const garmentIds = Object.keys(GARMENT_MODEL_REGISTRY) as GarmentTypeId[];
  return garmentIds.map((garmentType) => {
    const model = GARMENT_MODEL_REGISTRY[garmentType];
    const meta = PRODUCT_METADATA[garmentType];
    const variants: AscentVariantSeed[] = [];

    for (const color of CANONICAL_COLORS) {
      const colorLabel = color === 'black' ? 'Obsidian Black' : 'Optical White';
      for (const size of model.availableSizes) {
        variants.push({
          variantId: buildVariantId(garmentType, color, size),
          sku: buildVariantSku(garmentType, color, size),
          title: `${colorLabel} / ${size}`,
          color,
          size,
          basePriceUsdCents: model.basePriceUsdCents,
          initialStock: meta.initialStockPerVariant,
          lowStockThreshold: 5,
        });
      }
    }

    return {
      productId: `prod_ascent_${garmentType}`,
      handle: garmentType,
      garmentType,
      templateId: `tpl_${garmentType}_v1`,
      title: meta.title,
      subtitle: meta.subtitle,
      description: meta.description,
      categoryHandle: meta.categoryHandle,
      collectionHandle: meta.collectionHandle,
      fabricSpec: meta.fabricSpec,
      basePriceUsdCents: model.basePriceUsdCents,
      printableSides: getSupportedPrintSides(garmentType),
      colors: [...CANONICAL_COLORS],
      sizes: [...model.availableSizes],
      variants,
    };
  });
}

export const CANONICAL_PRODUCTS: AscentProductSeed[] = buildCanonicalCatalog();

export function findCanonicalVariant(params: {
  garmentType?: string;
  color?: string;
  size?: string;
  sku?: string;
  variantId?: string;
}): { product: AscentProductSeed; variant: AscentVariantSeed } | null {
  for (const product of CANONICAL_PRODUCTS) {
    if (params.garmentType && product.garmentType !== params.garmentType) continue;
    for (const variant of product.variants) {
      if (params.sku && variant.sku.toUpperCase() === params.sku.toUpperCase()) {
        return { product, variant };
      }
      if (params.variantId && variant.variantId === params.variantId) {
        return { product, variant };
      }
      if (
        params.garmentType &&
        params.color &&
        params.size &&
        variant.color === params.color &&
        variant.size.toUpperCase() === params.size.toUpperCase()
      ) {
        return { product, variant };
      }
    }
  }
  return null;
}

export function priceProductForRegion(
  product: AscentProductSeed,
  currency: CurrencyCode,
  exchangeRate: ExchangeRateConfig,
) {
  const baseMinor = convertUsdCentsToCurrencyMinor(
    product.basePriceUsdCents,
    currency,
    exchangeRate,
  );
  return {
    ...product,
    currency,
    basePriceMinor: baseMinor,
    variants: product.variants.map((v) => ({
      ...v,
      currency,
      priceMinor: convertUsdCentsToCurrencyMinor(v.basePriceUsdCents, currency, exchangeRate),
    })),
  };
}
