import { GARMENT_CATALOG, type GarmentMeta, type GarmentType } from '../types/studio.ts';
import type {
  CouponSpec,
  MarketplaceCategoryId,
  MarketplaceCategoryMeta,
  MarketplaceOrderStatus,
  MarketplaceProduct,
  MarketplaceProductStats,
} from '../types/marketplace.ts';

export const MARKETPLACE_CATEGORIES: MarketplaceCategoryMeta[] = [
  {
    id: 'mens-clothing',
    label: "Men's Clothing",
    shortLabel: 'Men',
    description: 'Heavyweight tees, tailored outerwear, knitwear, and everyday bottoms engineered for global wear.',
    subcategories: ['Tops', 'Outerwear', 'Bottoms', 'Tailored Shirts', 'Knitwear'],
    accentHex: '#2563EB',
    previewGarment: 'hoodie',
  },
  {
    id: 'womens-clothing',
    label: "Women's Clothing",
    shortLabel: 'Women',
    description: 'Sculpted dresses, pleated skirts, elevated essentials, and customizable studio staples.',
    subcategories: ['Dresses & Skirts', 'Tops', 'Knitwear', 'Outerwear', 'Lounge'],
    accentHex: '#7C3AED',
    previewGarment: 'cardigan',
  },
  {
    id: 'kids-clothing',
    label: "Kids' Clothing",
    shortLabel: 'Kids',
    description: 'Durable everyday apparel, backpacks, sneakers, and youth sports kits from Ascent Shop Official.',
    subcategories: ['Youth Tees', 'Hoodies', 'Sets', 'Sports Kits', 'Outerwear', 'Footwear', 'Accessories'],
    accentHex: '#0EA5E9',
    imageKey: 'kidsHoodie',
  },
  {
    id: 'shoes',
    label: 'Shoes',
    shortLabel: 'Shoes',
    description: 'Performance runners, court sneakers, and minimalist everyday footwear from Ascent Shop Official.',
    subcategories: ['Running', 'Lifestyle Sneakers', 'Training', 'Slides'],
    accentHex: '#2563EB',
    imageKey: 'footwear',
  },
  {
    id: 'sportswear',
    label: 'Sportswear',
    shortLabel: 'Sport',
    description: 'Breathable training layers, track jackets, cuffed joggers, and athletic shorts.',
    subcategories: ['Track Jackets', 'Joggers', 'Training Tops', 'Shorts'],
    accentHex: '#0284C7',
    previewGarment: 'jacket',
  },
  {
    id: 'basketball',
    label: 'Basketball',
    shortLabel: 'Basketball',
    description: 'Court-ready mesh jerseys and sleeveless tanks with custom name, number, and club prints.',
    subcategories: ['Custom Jerseys', 'Warm-Up Tops', 'Court Shorts'],
    accentHex: '#7C3AED',
    previewGarment: 'basketball_jersey',
  },
  {
    id: 'football',
    label: 'Football',
    shortLabel: 'Football',
    description: 'Aero-mesh matchday jerseys tailored with player name, squad number, and club or country.',
    subcategories: ['Matchday Jerseys', 'Training Kits', 'Track Tops'],
    accentHex: '#2563EB',
    previewGarment: 'football_jersey',
  },
  {
    id: 'accessories',
    label: 'Accessories',
    shortLabel: 'Accessories',
    description: 'Eyewear, headwear, winter sets, and everyday carry accents curated by Ascent Shop Official.',
    subcategories: ['Eyewear', 'Headwear', 'Travel Gear'],
    accentHex: '#4F46E5',
    imageKey: 'accessories',
  },
  {
    id: 'bags',
    label: 'Bags',
    shortLabel: 'Bags',
    description: 'Commuter backpacks, school bags, duffels, and crossbody bags engineered for daily carry.',
    subcategories: ['Backpacks', 'Duffels', 'Crossbody', 'Totes'],
    accentHex: '#1D4ED8',
    imageKey: 'kidsBackpack',
  },
  {
    id: 'watches',
    label: 'Watches',
    shortLabel: 'Watches',
    description: 'Minimalist chronographs, titanium dress watches, and smart timepieces.',
    subcategories: ['Chronographs', 'Minimalist', 'Smartwatches', 'Straps'],
    accentHex: '#6366F1',
    imageKey: 'watches',
  },
  {
    id: 'electronics',
    label: 'Electronics',
    shortLabel: 'Electronics',
    description: 'Wireless audio, smartphones, charging accessories, and portable workspace tech.',
    subcategories: ['Audio', 'Mobile', 'Power & Cables', 'Smart Tech'],
    accentHex: '#0EA5E9',
    imageKey: 'electronics',
  },
  {
    id: 'gaming',
    label: 'Gaming',
    shortLabel: 'Gaming',
    description: 'Precision peripherals, headsets, controllers, and desk setup upgrades.',
    subcategories: ['Headsets', 'Keyboards', 'Controllers', 'Desk Gear'],
    accentHex: '#9333EA',
    imageKey: 'gaming',
  },
  {
    id: 'home-living',
    label: 'Home and Living',
    shortLabel: 'Home',
    description: 'Architectural lighting, throws, ceramics, and calm contemporary home objects.',
    subcategories: ['Lighting', 'Textiles', 'Decor', 'Fragrance'],
    accentHex: '#334155',
    imageKey: 'home',
  },
  {
    id: 'beauty',
    label: 'Beauty',
    shortLabel: 'Beauty',
    description: 'Skincare essentials, grooming tools, and clean fragrance offerings from Ascent Shop Official.',
    subcategories: ['Skincare', 'Grooming', 'Fragrance', 'Tools'],
    accentHex: '#A855F7',
    imageKey: 'beauty',
  },
  {
    id: 'lifestyle',
    label: 'Lifestyle',
    shortLabel: 'Lifestyle',
    description: 'Daily carry, insulated drinkware, studio notebooks, and minimalist travel companions.',
    subcategories: ['Daily Carry', 'Wellness', 'Travel', 'Stationery'],
    accentHex: '#2563EB',
    imageKey: 'lifestyle',
  },
  {
    id: 'new-arrivals',
    label: 'New Arrivals',
    shortLabel: 'New',
    description: 'Latest releases across Ascent Shop Atelier apparel, kids gear, and official drops.',
    subcategories: ['Atelier Drops', 'Custom Kits', 'Kids Collection'],
    accentHex: '#7C3AED',
    imageKey: 'studio',
  },
];

export const ORDER_STATUS_SEQUENCE: MarketplaceOrderStatus[] = [
  'order_placed',
  'payment_confirmed',
  'processing',
  'packed',
  'shipped',
  'out_for_delivery',
  'delivered',
];

export const ORDER_STATUS_LABELS: Record<MarketplaceOrderStatus, string> = {
  order_placed: 'Order Placed',
  payment_confirmed: 'Payment Confirmed',
  processing: 'Processing',
  packed: 'Packed',
  shipped: 'Shipped',
  out_for_delivery: 'Out for Delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  return_requested: 'Return Requested',
};

export const REWARD_TIERS = [
  { id: 'silver', name: 'Silver Member', minPoints: 0, perk: '1 point per $1 spent on eligible orders' },
  { id: 'blue', name: 'Electric Blue', minPoints: 250, perk: '1.25× points + priority support queue' },
  { id: 'navy', name: 'Midnight Navy', minPoints: 750, perk: '1.5× points + birthday voucher eligibility' },
  { id: 'apex', name: 'Apex Violet', minPoints: 1500, perk: '2× points + early drop access & free shipping' },
] as const;

export const MARKETPLACE_COUPONS: CouponSpec[] = [
  { code: 'ASCENT10', discountRate: 0.1, minSubtotalUsd: 0, label: '10% Welcome Savings', active: true },
  { code: 'NEON15', discountRate: 0.15, minSubtotalUsd: 30, label: '15% Style Upgrade', active: true },
  { code: 'ATELIER20', discountRate: 0.2, minSubtotalUsd: 60, label: '20% Member VIP', active: true },
];

export function emptyProductStats(): MarketplaceProductStats {
  return {
    views: 0,
    searches: 0,
    cartAdds: 0,
    wishlistAdds: 0,
    purchases: 0,
    ratingSum: 0,
    reviewCount: 0,
  };
}

function mapGarmentToCategories(garment: GarmentMeta): {
  primary: MarketplaceCategoryId;
  categories: MarketplaceCategoryId[];
  subcategory: string;
} {
  switch (garment.id) {
    case 'football_jersey':
      return {
        primary: 'football',
        categories: ['football', 'sportswear', 'mens-clothing', 'womens-clothing', 'new-arrivals'],
        subcategory: 'Matchday Jerseys',
      };
    case 'basketball_jersey':
      return {
        primary: 'basketball',
        categories: ['basketball', 'sportswear', 'mens-clothing', 'womens-clothing', 'new-arrivals'],
        subcategory: 'Custom Jerseys',
      };
    case 'jacket':
    case 'joggers':
    case 'sweatpants':
    case 'shorts':
    case 'tank_top':
      return {
        primary: 'sportswear',
        categories: ['sportswear', 'mens-clothing', 'womens-clothing', 'new-arrivals'],
        subcategory: garment.id === 'jacket' ? 'Track Jackets' : garment.category === 'bottoms' ? 'Bottoms' : 'Training Tops',
      };
    case 'dress':
    case 'skirt':
      return {
        primary: 'womens-clothing',
        categories: ['womens-clothing', 'new-arrivals'],
        subcategory: 'Dresses & Skirts',
      };
    case 'hoodie':
    case 'zip_hoodie':
    case 'varsity_jacket':
    case 'puffer_jacket':
    case 'fleece':
    case 'cardigan':
    case 'overcoat':
      return {
        primary: 'mens-clothing',
        categories: ['mens-clothing', 'womens-clothing', 'new-arrivals'],
        subcategory: 'Outerwear',
      };
    case 'jeans':
    case 'cargo_pants':
    case 'pant':
      return {
        primary: 'mens-clothing',
        categories: ['mens-clothing', 'womens-clothing'],
        subcategory: 'Bottoms',
      };
    default:
      return {
        primary: 'mens-clothing',
        categories: ['mens-clothing', 'womens-clothing', 'new-arrivals'],
        subcategory: garment.id === 'shirt' || garment.id === 'polo' ? 'Tailored Shirts' : 'Tops',
      };
  }
}

function getDefaultGarmentColor(garment: GarmentType): 'black' | 'white' {
  if (garment === 'tshirt' || garment === 'shirt' || garment === 'longsleeve' || garment === 'sweatpants') {
    return 'white';
  }
  return 'black';
}

/**
 * Generates real catalog listings directly from the 25 authentic Ascent Shop
 * customizable studio garments. All activity, sales, and review counters start at 0
 * and increment strictly from actual user events.
 */
export function buildBaseAtelierCatalog(): MarketplaceProduct[] {
  const baseTimestamp = 1765000000000;
  return GARMENT_CATALOG.map((g, idx) => {
    const mapped = mapGarmentToCategories(g);
    const isJersey = g.id === 'football_jersey' || g.id === 'basketball_jersey';
    const isDeal = g.id === 'tshirt' || g.id === 'hoodie' || g.id === 'jacket';
    const previousPrice = isDeal ? Math.round(g.price * 1.25) : undefined;
    const defaultColor = getDefaultGarmentColor(g.id);

    return {
      id: `ascent_${g.id}`,
      sku: `ASC-${String(idx + 1).padStart(3, '0')}`,
      slug: g.id.replace(/_/g, '-'),
      title: g.label,
      subtitle: g.subtitle,
      brand: 'ASCENT ATELIER',
      description: g.description,
      sellerId: 'ascent_official',
      sellerName: 'Ascent Shop Official',
      sellerVerified: true,
      price: g.price,
      ...(previousPrice ? { previousPrice } : {}),
      currency: 'USD',
      stockQty: 50,
      availability: 'in_stock',
      categories: mapped.categories,
      primaryCategory: mapped.primary,
      subcategory: mapped.subcategory,
      sizes: [...g.availableSizes],
      colors: ['Obsidian Black', 'Optical White', 'Midnight Navy', 'Electric Plum', 'Heather Grey'],
      materials: g.fabricSpec,
      specs: {
        Construction: g.subtitle,
        Material: g.fabricSpec,
        Fit: g.fitGuide,
        Customization: isJersey
          ? 'Player Name, Jersey Number & Club/Country (Front & Back)'
          : g.printableSides.length === 4
            ? '3D Studio: Front, Back & Dual-Sleeve Artwork'
            : '3D Studio: Front & Back Artwork',
        Sizes: g.availableSizes.join(' · '),
        Origin: 'Ascent Shop Official Atelier',
      },
      returnPolicy: '30-day unworn returns on blank garments. Custom printed items eligible for defect replacement.',
      deliveryEstimateDays: '3–7 business days (international tracked)',
      images: [],
      garmentType: g.id,
      garmentCategory: g.category,
      garmentColor: defaultColor,
      isCustomizable: true,
      isJerseyKitOnly: isJersey,
      isNewArrival: mapped.categories.includes('new-arrivals'),
      isDeal,
      createdAt: baseTimestamp + idx * 86400_000,
      updatedAt: baseTimestamp + idx * 86400_000,
      status: 'active',
      stats: emptyProductStats(),
    };
  });
}

/**
 * Generates 10 official ASCENT KIDS listings with honest zero-initialized stats.
 * Images are bound on the frontend via marketplaceMedia.ts so this module stays
 * pure for both Node (server.ts) and Vite client bundles.
 */
export function buildKidsCatalog(): MarketplaceProduct[] {
  const baseTimestamp = 1767500000000;
  const kidsSpecs: Array<{
    id: string;
    sku: string;
    title: string;
    subtitle: string;
    description: string;
    price: number;
    previousPrice?: number;
    categories: MarketplaceCategoryId[];
    subcategory: string;
    sizes: string[];
    colors: string[];
    materials: string;
    specs: Record<string, string>;
    isDeal: boolean;
    garmentType?: GarmentType;
    isCustomizable?: boolean;
    isJerseyKitOnly?: boolean;
  }> = [
    {
      id: 'kids_fleece_hoodie',
      sku: 'ASC-K01',
      title: 'Kids Midnight Fleece Hoodie',
      subtitle: 'Brushed 320 GSM cotton-blend pullover hoodie',
      description:
        'Ultra-soft brushed fleece hoodie built for school days and weekend play. Features double-lined hood without drawstrings for youth safety, reinforced ribbed cuffs, and a roomy kangaroo pocket.',
      price: 24,
      previousPrice: 30,
      categories: ['kids-clothing', 'new-arrivals'],
      subcategory: 'Hoodies',
      sizes: ['XS (4-5Y)', 'S (6-7Y)', 'M (8-10Y)', 'L (11-12Y)', 'XL (13-14Y)'],
      colors: ['Midnight Navy', 'Obsidian Black', 'Heather Grey'],
      materials: '80% Ring-Spun Cotton, 20% Recycled Polyester Fleece (320 GSM)',
      specs: {
        AgeGroup: '4–14 Years',
        Fabric: '320 GSM Brushed Fleece',
        Fit: 'Relaxed Everyday Youth Fit',
        Safety: 'Cord-free double-lined hood',
        Care: 'Machine wash cold inside out',
      },
      isDeal: true,
      garmentType: 'hoodie',
      isCustomizable: true,
    },
    {
      id: 'kids_basketball_set',
      sku: 'ASC-K02',
      title: 'Kids Electric Court Basketball Set',
      subtitle: 'Two-piece breathable mesh jersey & shorts',
      description:
        'Lightweight two-piece youth basketball kit with moisture-wicking athletic mesh, contrast midnight navy trim, and elastic waistband shorts built for court drills and pickup games.',
      price: 28,
      categories: ['kids-clothing', 'basketball', 'sportswear', 'new-arrivals'],
      subcategory: 'Sports Kits',
      sizes: ['XS (4-5Y)', 'S (6-7Y)', 'M (8-10Y)', 'L (11-12Y)', 'XL (13-14Y)'],
      colors: ['Electric Blue', 'Midnight Navy'],
      materials: '100% Breathable Micro-Mesh Recycled Polyester',
      specs: {
        AgeGroup: '4–14 Years',
        Includes: 'Sleeveless Jersey + Matching Shorts',
        Ventilation: 'Full micro-perforated side panels',
        Waistband: 'Covered elastic with interior drawcord',
        Care: 'Quick-dry machine wash cold',
      },
      isDeal: false,
      garmentType: 'basketball_jersey',
      isCustomizable: true,
      isJerseyKitOnly: true,
    },
    {
      id: 'kids_football_kit',
      sku: 'ASC-K03',
      title: 'Kids Apex Matchday Football Kit',
      subtitle: 'Two-piece soccer jersey & training shorts',
      description:
        'High-mobility football jersey and matching shorts finished in midnight navy with electric blue and violet accents. Sweat-wicking knit keeps young players cool through every half.',
      price: 29,
      categories: ['kids-clothing', 'football', 'sportswear', 'new-arrivals'],
      subcategory: 'Sports Kits',
      sizes: ['XS (4-5Y)', 'S (6-7Y)', 'M (8-10Y)', 'L (11-12Y)', 'XL (13-14Y)'],
      colors: ['Midnight Navy / Electric Blue', 'Obsidian Black'],
      materials: '100% Aero-Knit Moisture-Wicking Polyester',
      specs: {
        AgeGroup: '4–14 Years',
        Includes: 'Short-Sleeve Match Jersey + Shorts',
        Seams: 'Chafe-free flatlock shoulder seams',
        Fit: 'Athletic Youth Cut',
        Care: 'Machine wash cold, hang dry',
      },
      isDeal: false,
      garmentType: 'football_jersey',
      isCustomizable: true,
      isJerseyKitOnly: true,
    },
    {
      id: 'kids_graphic_tee',
      sku: 'ASC-K04',
      title: 'Kids Mountain Peak Graphic Tee',
      subtitle: 'Organic cotton crew tee with geometric print',
      description:
        'Everyday white organic cotton t-shirt stamped with the signature Ascent blue and violet geometric mountain peak emblem. Tag-free collar prevents itching during all-day wear.',
      price: 14,
      categories: ['kids-clothing', 'new-arrivals'],
      subcategory: 'Youth Tees',
      sizes: ['XS (4-5Y)', 'S (6-7Y)', 'M (8-10Y)', 'L (11-12Y)', 'XL (13-14Y)'],
      colors: ['Optical White'],
      materials: '100% Organic Combed Cotton (185 GSM)',
      specs: {
        AgeGroup: '4–14 Years',
        Collar: 'Tag-free ribbed crewneck',
        Print: 'Water-based soft-hand graphic ink',
        Fit: 'Classic Straight Youth Fit',
        Care: 'Machine wash cold with like colors',
      },
      isDeal: false,
      garmentType: 'tshirt',
      isCustomizable: true,
    },
    {
      id: 'kids_puffer_jacket',
      sku: 'ASC-K05',
      title: 'Kids Quilted Storm Puffer Jacket',
      subtitle: 'Water-resistant insulated hooded winter coat',
      description:
        'Warm quilted puffer jacket combining matte black and midnight navy panels with lightweight synthetic down insulation, wind-blocking zip placket, and zippered hand pockets.',
      price: 46,
      previousPrice: 56,
      categories: ['kids-clothing', 'new-arrivals'],
      subcategory: 'Outerwear',
      sizes: ['XS (4-5Y)', 'S (6-7Y)', 'M (8-10Y)', 'L (11-12Y)', 'XL (13-14Y)'],
      colors: ['Obsidian Black / Navy'],
      materials: 'Recycled Ripstop Nylon Shell + Thermal Poly-Fill Insulation',
      specs: {
        AgeGroup: '4–14 Years',
        Weather: 'Water-resistant DWR outer coating',
        Closure: 'Full zip with chin guard',
        Pockets: '2 zippered side hand pockets',
        Care: 'Machine wash gentle, tumble dry low',
      },
      isDeal: true,
      garmentType: 'puffer_jacket',
      isCustomizable: true,
    },
    {
      id: 'kids_running_sneakers',
      sku: 'ASC-K06',
      title: 'Kids Stride Lightweight Sneakers',
      subtitle: 'Breathable mesh runners with cushioned EVA sole',
      description:
        'Responsive everyday sneakers crafted with breathable navy and white mesh uppers, electric blue overlays, cushioned foam midsoles, and non-marking rubber traction pods.',
      price: 38,
      categories: ['kids-clothing', 'shoes', 'sportswear', 'new-arrivals'],
      subcategory: 'Footwear',
      sizes: ['US 1Y', 'US 2Y', 'US 3Y', 'US 4Y', 'US 5Y', 'US 6Y'],
      colors: ['Navy / White / Electric Blue'],
      materials: 'Engineered Mesh Upper, EVA Foam Midsole, Rubber Outsole',
      specs: {
        AgeGroup: 'Youth US 1Y–6Y',
        Weight: 'Ultra-lightweight flexible build',
        Outsole: 'Non-marking multi-surface grip',
        Lining: 'Padded breathable collar',
        Care: 'Wipe clean with damp cloth',
      },
      isDeal: false,
      isCustomizable: false,
    },
    {
      id: 'kids_tech_joggers',
      sku: 'ASC-K07',
      title: 'Kids Tech Fleece Joggers',
      subtitle: 'Tapered heather knit pants with navy side stripe',
      description:
        'Smooth double-knit tech fleece joggers built for sports warmups and everyday comfort. Features elastic ankle cuffs, midnight navy side striping, and secure side pockets.',
      price: 22,
      categories: ['kids-clothing', 'sportswear', 'new-arrivals'],
      subcategory: 'Sets',
      sizes: ['XS (4-5Y)', 'S (6-7Y)', 'M (8-10Y)', 'L (11-12Y)', 'XL (13-14Y)'],
      colors: ['Charcoal Heather / Navy'],
      materials: '72% Cotton, 28% Polyester Double-Knit Tech Fleece',
      specs: {
        AgeGroup: '4–14 Years',
        Pockets: '2 deep front seam pockets',
        Leg: 'Tapered athletic ankle cuffs',
        Waistband: 'Soft elastic with drawcord',
        Care: 'Machine wash cold',
      },
      isDeal: false,
      garmentType: 'joggers',
      isCustomizable: true,
    },
    {
      id: 'kids_denim_overalls',
      sku: 'ASC-K08',
      title: 'Kids Indigo Stretch Denim Overalls',
      subtitle: 'Classic utility dungarees with silver clasps',
      description:
        'Durable indigo stretch denim overalls engineered for active climbing and layering over tees or hoodies. Equipped with adjustable straps, brushed silver hardware, and reinforced knee seams.',
      price: 32,
      categories: ['kids-clothing', 'new-arrivals'],
      subcategory: 'Sets',
      sizes: ['XS (4-5Y)', 'S (6-7Y)', 'M (8-10Y)', 'L (11-12Y)'],
      colors: ['Classic Indigo'],
      materials: '98% Cotton Denim, 2% Elastane Comfort Stretch',
      specs: {
        AgeGroup: '4–12 Years',
        Hardware: 'Rust-resistant silver buckle clasps',
        Pockets: 'Front bib pocket + 4 utility pockets',
        Straps: 'Adjustable shoulder straps for growth',
        Care: 'Machine wash cold inside out',
      },
      isDeal: false,
      garmentType: 'jeans',
      isCustomizable: true,
    },
    {
      id: 'kids_school_backpack',
      sku: 'ASC-K09',
      title: 'Kids Ergonomic School Backpack',
      subtitle: 'Water-resistant navy daypack with padded straps',
      description:
        'Organized school backpack with a spacious books compartment, front zip stationery organizer, dual side bottle sleeves, padded ergonomic shoulder straps, and reinforced bottom panel.',
      price: 29,
      categories: ['kids-clothing', 'bags', 'accessories', 'new-arrivals'],
      subcategory: 'Accessories',
      sizes: ['One Size (18L)'],
      colors: ['Midnight Navy / Electric Blue'],
      materials: '600D Water-Resistant Coated Recycled Polyester',
      specs: {
        Capacity: '18 Liters',
        Dimensions: '40 × 28 × 14 cm',
        Comfort: 'Contoured breathable mesh back panel',
        Storage: 'Fits notebooks, lunchbox & water bottle',
        Care: 'Spot clean with mild soap',
      },
      isDeal: false,
      garmentType: 'backpack',
      isCustomizable: true,
    },
    {
      id: 'kids_beanie_mittens',
      sku: 'ASC-K10',
      title: 'Kids Ribbed Beanie & Mittens Set',
      subtitle: 'Warm knit winter hat and matching mittens',
      description:
        'Soft stretch ribbed knit beanie and matching insulated mittens finished in midnight navy with electric blue and soft lavender cuff stripes for chilly morning commutes.',
      price: 16,
      categories: ['kids-clothing', 'accessories', 'new-arrivals'],
      subcategory: 'Accessories',
      sizes: ['S/M (4-8Y)', 'L/XL (9-14Y)'],
      colors: ['Midnight Navy / Blue / Lavender'],
      materials: 'Soft Anti-Itch Acrylic & Cotton Blend Knit',
      specs: {
        AgeGroup: '4–14 Years',
        Includes: '1 Ribbed Beanie + 1 Pair of Mittens',
        Lining: 'Soft brushed interior cuff',
        Fit: 'High-stretch comfortable knit',
        Care: 'Hand wash cold, lay flat to dry',
      },
      isDeal: false,
      garmentType: 'beanie',
      isCustomizable: true,
    },
  ];

  return kidsSpecs.map((item, idx) => ({
    id: item.id,
    sku: item.sku,
    slug: item.id.replace(/_/g, '-'),
    title: item.title,
    subtitle: item.subtitle,
    brand: 'ASCENT KIDS',
    description: item.description,
    sellerId: 'ascent_official',
    sellerName: 'Ascent Shop Official',
    sellerVerified: true,
    price: item.price,
    ...(item.previousPrice ? { previousPrice: item.previousPrice } : {}),
    currency: 'USD',
    stockQty: 40,
    availability: 'in_stock',
    categories: item.categories,
    primaryCategory: 'kids-clothing',
    subcategory: item.subcategory,
    sizes: item.sizes,
    colors: item.colors,
    materials: item.materials,
    specs: item.specs,
    returnPolicy: '30-day unworn returns with tags attached.',
    deliveryEstimateDays: '3–7 business days (international tracked)',
    images: [],
    ...(item.garmentType ? { garmentType: item.garmentType } : {}),
    isCustomizable: Boolean(item.isCustomizable),
    isJerseyKitOnly: Boolean(item.isJerseyKitOnly),
    isNewArrival: true,
    isDeal: item.isDeal,
    createdAt: baseTimestamp + idx * 3600_000,
    updatedAt: baseTimestamp + idx * 3600_000,
    status: 'active',
    stats: emptyProductStats(),
  }));
}

export function buildFullMarketplaceCatalog(): MarketplaceProduct[] {
  return [...buildBaseAtelierCatalog(), ...buildKidsCatalog()];
}

export function getAverageRating(stats: MarketplaceProductStats): number {
  if (!stats || stats.reviewCount <= 0) return 0;
  return Math.round((stats.ratingSum / stats.reviewCount) * 10) / 10;
}

/**
 * Computes a real engagement trend score strictly from recorded user activity.
 * Zero activity yields a score of 0 — never fabricated.
 */
export function computeTrendScore(stats: MarketplaceProductStats): number {
  if (!stats) return 0;
  return (
    stats.views * 1 +
    stats.searches * 2 +
    stats.wishlistAdds * 4 +
    stats.cartAdds * 6 +
    stats.purchases * 12
  );
}

export function computeRewardTier(lifetimePoints: number) {
  const pts = Math.max(0, Math.floor(lifetimePoints));
  let current: (typeof REWARD_TIERS)[number] = REWARD_TIERS[0];
  let next: (typeof REWARD_TIERS)[number] | null = REWARD_TIERS[1] ?? null;
  for (let i = 0; i < REWARD_TIERS.length; i++) {
    if (pts >= REWARD_TIERS[i].minPoints) {
      current = REWARD_TIERS[i];
      next = REWARD_TIERS[i + 1] ?? null;
    }
  }
  return { current, next, lifetimePoints: pts };
}

export function calculatePurchaseRewardPoints(subtotalUsd: number, lifetimePoints = 0): number {
  const cleanSubtotal = Math.max(0, subtotalUsd);
  const { current } = computeRewardTier(lifetimePoints);
  const multiplier =
    current.id === 'apex' ? 2 : current.id === 'navy' ? 1.5 : current.id === 'blue' ? 1.25 : 1;
  return Math.max(0, Math.floor(cleanSubtotal * multiplier));
}

export interface ProductFilterOptions {
  query?: string;
  category?: MarketplaceCategoryId | 'all';
  brand?: string;
  minPrice?: number;
  maxPrice?: number;
  size?: string;
  color?: string;
  minRating?: number;
  inStockOnly?: boolean;
  sortBy?: 'relevance' | 'newest' | 'price_asc' | 'price_desc' | 'rating' | 'popularity' | 'purchases';
}

export function filterAndSortProducts(
  products: MarketplaceProduct[],
  opts: ProductFilterOptions = {},
): MarketplaceProduct[] {
  const q = (opts.query ?? '').trim().toLowerCase();
  const tokens = q ? q.split(/\s+/).filter(Boolean) : [];

  const filtered = products.filter((p) => {
    if (p.status !== 'active') return false;
    if (opts.category && opts.category !== 'all' && !p.categories.includes(opts.category)) {
      return false;
    }
    if (opts.brand && opts.brand !== 'all' && p.brand.toLowerCase() !== opts.brand.toLowerCase()) {
      return false;
    }
    if (typeof opts.minPrice === 'number' && Number.isFinite(opts.minPrice) && p.price < opts.minPrice) {
      return false;
    }
    if (typeof opts.maxPrice === 'number' && Number.isFinite(opts.maxPrice) && p.price > opts.maxPrice) {
      return false;
    }
    if (opts.size && opts.size !== 'all' && !p.sizes.includes(opts.size)) {
      return false;
    }
    if (
      opts.color &&
      opts.color !== 'all' &&
      !p.colors.some((c) => c.toLowerCase().includes(opts.color!.toLowerCase()))
    ) {
      return false;
    }
    if (typeof opts.minRating === 'number' && opts.minRating > 0) {
      if (getAverageRating(p.stats) < opts.minRating) return false;
    }
    if (opts.inStockOnly && p.availability === 'out_of_stock') {
      return false;
    }
    if (tokens.length > 0) {
      const haystack = [
        p.title,
        p.subtitle,
        p.brand,
        p.description,
        p.subcategory,
        p.materials,
        ...p.categories,
      ]
        .join(' ')
        .toLowerCase();
      if (!tokens.every((tok) => haystack.includes(tok))) return false;
    }
    return true;
  });

  const sortBy = opts.sortBy ?? 'relevance';
  return [...filtered].sort((a, b) => {
    switch (sortBy) {
      case 'price_asc':
        return a.price - b.price || a.id.localeCompare(b.id);
      case 'price_desc':
        return b.price - a.price || a.id.localeCompare(b.id);
      case 'newest':
        return b.createdAt - a.createdAt || a.id.localeCompare(b.id);
      case 'rating':
        return (
          getAverageRating(b.stats) - getAverageRating(a.stats) ||
          b.stats.reviewCount - a.stats.reviewCount ||
          a.title.localeCompare(b.title) ||
          a.id.localeCompare(b.id)
        );
      case 'purchases':
        return (
          b.stats.purchases - a.stats.purchases ||
          computeTrendScore(b.stats) - computeTrendScore(a.stats) ||
          a.id.localeCompare(b.id)
        );
      case 'popularity':
        return (
          computeTrendScore(b.stats) - computeTrendScore(a.stats) ||
          b.createdAt - a.createdAt ||
          a.id.localeCompare(b.id)
        );
      case 'relevance':
      default: {
        if (tokens.length > 0) {
          const aExact = a.title.toLowerCase().includes(q) ? 1 : 0;
          const bExact = b.title.toLowerCase().includes(q) ? 1 : 0;
          if (aExact !== bExact) return bExact - aExact;
        }
        return (
          (b.isSponsored ? 1 : 0) - (a.isSponsored ? 1 : 0) ||
          computeTrendScore(b.stats) - computeTrendScore(a.stats) ||
          b.createdAt - a.createdAt ||
          a.id.localeCompare(b.id)
        );
      }
    }
  });
}

export function getAutocompleteSuggestions(
  products: MarketplaceProduct[],
  query: string,
  limit = 6,
): {
  queries: string[];
  categories: MarketplaceCategoryMeta[];
  products: MarketplaceProduct[];
} {
  const q = query.trim().toLowerCase();
  if (!q) {
    return {
      queries: ['Hoodie', 'Football Jersey', 'Basketball Jersey', 'Track Jacket', 'Cargo Pants'],
      categories: MARKETPLACE_CATEGORIES.slice(0, 4),
      products: products.slice(0, 4),
    };
  }

  const matchedCategories = MARKETPLACE_CATEGORIES.filter(
    (c) =>
      c.label.toLowerCase().includes(q) ||
      c.subcategories.some((s) => s.toLowerCase().includes(q)),
  ).slice(0, 3);

  const matchedProducts = filterAndSortProducts(products, { query: q }).slice(0, limit);

  const querySet = new Set<string>();
  for (const p of matchedProducts) {
    querySet.add(p.title);
    if (querySet.size >= 4) break;
  }
  for (const c of matchedCategories) {
    querySet.add(c.label);
    if (querySet.size >= 5) break;
  }

  return {
    queries: Array.from(querySet),
    categories: matchedCategories,
    products: matchedProducts,
  };
}

export function canCustomerCancelOrder(status: MarketplaceOrderStatus): boolean {
  return status === 'order_placed' || status === 'payment_confirmed' || status === 'processing';
}

export function canCustomerRequestReturn(status: MarketplaceOrderStatus): boolean {
  return status === 'delivered';
}

export function getStatusIndex(status: MarketplaceOrderStatus): number {
  const idx = ORDER_STATUS_SEQUENCE.indexOf(status);
  return idx >= 0 ? idx : 0;
}
