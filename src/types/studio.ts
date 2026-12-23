import { EXTENDED_GARMENT_CATALOG } from './extendedGarments.ts';

export type Gender = 'male' | 'female';

export type GarmentType =
  // Tops (16)
  | 'tshirt'
  | 'oversized_tshirt'
  | 'slim_tshirt'
  | 'longsleeve'
  | 'polo'
  | 'hoodie'
  | 'oversized_hoodie'
  | 'zip_hoodie'
  | 'sweatshirt'
  | 'sweater'
  | 'cardigan'
  | 'tank_top'
  | 'crop_top'
  | 'shirt'
  | 'dress_shirt'
  | 'flannel_shirt'
  // Jackets & Outerwear (10)
  | 'denim_jacket'
  | 'leather_jacket'
  | 'bomber_jacket'
  | 'puffer_jacket'
  | 'windbreaker'
  | 'varsity_jacket'
  | 'blazer'
  | 'overcoat'
  | 'raincoat'
  | 'vest'
  // Pants & Bottoms (15)
  | 'jeans'
  | 'baggy_jeans'
  | 'skinny_jeans'
  | 'straight_jeans'
  | 'cargo_pants'
  | 'joggers'
  | 'sweatpants'
  | 'track_pants'
  | 'pant'
  | 'chinos'
  | 'leggings'
  | 'shorts'
  | 'basketball_shorts'
  | 'sports_shorts'
  | 'skirt'
  // Sportswear (9)
  | 'basketball_jersey'
  | 'football_jersey'
  | 'soccer_jersey'
  | 'training_shirt'
  | 'sports_tracksuit'
  | 'compression_shirt'
  | 'athletic_shorts'
  | 'sports_leggings'
  | 'jacket'
  // Accessories (8)
  | 'baseball_cap'
  | 'bucket_hat'
  | 'beanie'
  | 'socks'
  | 'scarf'
  | 'gloves'
  | 'backpack'
  | 'gym_bag'
  // Sleepwear & Underwear (5)
  | 'pajama_set'
  | 'sleep_shirt'
  | 'bathrobe'
  | 'underwear'
  | 'boxers'
  // Legacy preserved (1)
  | 'fleece'
  | 'dress';

export type GarmentCategory =
  | 'all'
  | 'tops'
  | 'outerwear'
  | 'bottoms'
  | 'sportswear'
  | 'accessories'
  | 'sleepwear'
  | 'dresses';

export type GarmentColor = 'black' | 'white';

export type GarmentSize = 'XS' | 'S' | 'M' | 'L' | 'XL' | 'XXL';

export type DesignSide = 'front' | 'back' | 'left_sleeve' | 'right_sleeve';

export type InteractionMode = 'rotate' | 'move';

export const APP_OWNER_EMAIL = 'hussamzeineldeen@gmail.com';
export const APP_OWNER_NAME = 'Hussam Zein El Deen';
export const OWNER_WHATSAPP_DISPLAY = '+964 750 829 2450';
export const OWNER_WHATSAPP_DIGITS = '9647508292450';

export type PaymentMethod = 'credit_card' | 'cash_whatsapp';

export type BgRemovalMode = 'edge' | 'white' | 'dark';

export type WindMode = 'still' | 'breeze' | 'runway';

export type BodyPoseMode = 'stand' | 'runway' | 'editorial' | 'stance';

export type StageLightingMood = 'obsidian_rim' | 'gallery_daylight' | 'warm_editorial';

export type FaceSketchStyle = 'pencil' | 'charcoal' | 'ink';

export interface FaceLandmarks {
  skinToneHex: string;
  hairToneHex: string;
  leftEye: [number, number];
  rightEye: [number, number];
  noseTip: [number, number];
  mouthCenter: [number, number];
  jawWidth: number;
  noseDepth: number;
  cheekProminence: number;
  browThickness?: number;
  expression?: string;
}

export interface BodyScanProportions {
  shoulderWidthRatio: number;
  chestDepthRatio: number;
  waistRatio: number;
  torsoLengthRatio: number;
  armLengthRatio: number;
  neckThicknessRatio: number;
  recommendedSize: GarmentSize;
  buildSummary: string;
  scannedAt: number;
}

export type LayerKind =
  | 'design'
  | 'custom_name'
  | 'jersey_number'
  | 'jersey_club_country';

export type DesignSizeTier = 'small' | 'medium' | 'large' | 'xlarge';

export type NameSizeTier = 'small' | 'medium' | 'large';

export type LayerSizeTier = DesignSizeTier | NameSizeTier;

export interface CustomizationChargeItem {
  id: string;
  kind: LayerKind;
  label: string;
  sizeTier: LayerSizeTier;
  side: DesignSide;
  x: number;
  y: number;
  scale: number;
  price: number;
}

export interface GarmentPricingBreakdown {
  garment: GarmentType;
  garmentLabel: string;
  basePrice: number;
  designCount: number;
  nameCount: number;
  smallDesignCount: number;
  smallDesignTotal: number;
  mediumDesignCount: number;
  mediumDesignTotal: number;
  largeDesignCount: number;
  largeDesignTotal: number;
  xlargeDesignCount: number;
  xlargeDesignTotal: number;
  smallNameCount: number;
  smallNameTotal: number;
  mediumNameCount: number;
  mediumNameTotal: number;
  largeNameCount: number;
  largeNameTotal: number;
  designsTotal: number;
  namesTotal: number;
  customizationTotal: number;
  unitPrice: number;
  lineItems: CustomizationChargeItem[];
}

export interface OrderCustomizationRecord {
  itemLabel?: string;
  kind: LayerKind;
  label: string;
  sizeTier: LayerSizeTier;
  side: DesignSide;
  x: number;
  y: number;
  price: number;
}

export interface PlacedDesign {
  id: string;
  designId: string;
  side: DesignSide;
  /** Whether this placed layer is a graphic/artwork design or a custom name print */
  kind?: LayerKind;
  /** Pricing size tier synced bidirectionally with 3D canvas scale */
  sizeTier?: LayerSizeTier;
  /** Human-readable artwork title or custom name string */
  label?: string;
  /** Exact custom name string when kind === 'custom_name' */
  customText?: string;
  /** Normalized horizontal offset on printable canvas: -1 (left) to 1 (right), 0 = center */
  x: number;
  /** Normalized vertical offset on printable canvas: -1 (bottom) to 1 (top), 0 = center */
  y: number;
  /** Scale multiplier: 0.25 to 1.65 */
  scale: number;
  /** Rotation in degrees: -180 to 180 */
  rotation: number;
  /** Always strips backgrounds cleanly when true (default true) */
  removeBg?: boolean;
  /** Background color match threshold (15 to 90, default 42) */
  bgTolerance?: number;
  /** Background removal strategy: smart border flood-fill, white paper, or dark box */
  bgMode?: BgRemovalMode;
  /** Layer opacity (0.1 to 1.0, default 1.0) */
  opacity?: number;
}

export interface GarmentDyePreset {
  id: string;
  label: string;
  hex: string;
  edition: GarmentColor;
}

export const GARMENT_COLOR_PRESETS: GarmentDyePreset[] = [
  { id: 'black', label: 'Black', hex: '#15161A', edition: 'black' },
  { id: 'white', label: 'White', hex: '#F3F2EC', edition: 'white' },
  { id: 'navy', label: 'Navy', hex: '#141D3D', edition: 'black' },
  { id: 'gray', label: 'Gray', hex: '#8E94A0', edition: 'black' },
  { id: 'red', label: 'Red', hex: '#B91C1C', edition: 'black' },
  { id: 'blue', label: 'Blue', hex: '#2563EB', edition: 'black' },
  { id: 'purple', label: 'Purple', hex: '#6D28D9', edition: 'black' },
  { id: 'green', label: 'Green', hex: '#15803D', edition: 'black' },
  { id: 'beige', label: 'Beige', hex: '#D6C7B2', edition: 'white' },
  { id: 'brown', label: 'Brown', hex: '#5C4033', edition: 'black' },
  { id: 'pink', label: 'Pink', hex: '#EC4899', edition: 'black' },
];

export function resolveEditionForToneHex(
  hex?: string,
  fallback: GarmentColor = 'black',
): GarmentColor {
  if (!hex || typeof hex !== 'string') return fallback;
  const normalized = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(normalized)) return fallback;
  const r = parseInt(normalized.slice(0, 2), 16);
  const g = parseInt(normalized.slice(2, 4), 16);
  const b = parseInt(normalized.slice(4, 6), 16);
  const luma = 0.299 * r + 0.587 * g + 0.114 * b;
  return luma >= 148 ? 'white' : 'black';
}

export function getToneLabel(
  fabricToneHex?: string,
  fallbackColor: GarmentColor = 'black',
): string {
  if (fabricToneHex) {
    const match = GARMENT_COLOR_PRESETS.find(
      (p) => p.hex.toLowerCase() === fabricToneHex.toLowerCase(),
    );
    if (match) return match.label;
    return 'Custom Dye';
  }
  return fallbackColor === 'white' ? 'Optical White' : 'Obsidian Black';
}

export interface SavedLookRecord {
  id: string;
  name: string;
  garment: GarmentType;
  color: GarmentColor;
  fabricToneHex?: string;
  size: GarmentSize;
  layers: PlacedDesign[];
  thumbnailDataUrl: string;
  ownerUid?: string;
  ownerEmail?: string;
  createdAt: number;
}

export interface StudioConfig {
  gender?: Gender;
  garment: GarmentType;
  color: GarmentColor;
  /** Optional dyed garment hex tint (cotton, denim, fleece, wool, leather, polyester) */
  fabricToneHex?: string;
  size: GarmentSize;
  activeSide: DesignSide;
  layers: PlacedDesign[];
  selectedLayerId: string | null;
  /** Selected manufacturing/visual print technique ID (default 'dtg') */
  printTechnique?: string;
  /** Versioned garment manifest ID and version */
  manifestId?: string;
  manifestVersion?: string;
}

export interface CartItem {
  id: string;
  config: StudioConfig;
  unitPrice: number;
  basePrice?: number;
  designsTotal?: number;
  namesTotal?: number;
  customizationTotal?: number;
  printTechnique?: string;
  printSurchargeUsd?: number;
  manifestId?: string;
  manifestVersion?: string;
  pricingBreakdown?: GarmentPricingBreakdown;
  quantity: number;
  frontDesignName: string;
  backDesignName: string;
  thumbnailDataUrl: string;
  createdAt: number;
}

export interface UserAccount {
  uid: string;
  email: string;
  displayName: string;
  gender: Gender;
  emailVerified: boolean;
  phone?: string;
  phoneVerified?: boolean;
  isLocalFallback?: boolean;
}

export interface EmailMessage {
  id: string;
  toEmail: string;
  subject: string;
  body: string;
  type: 'welcome' | 'order';
  createdAt: number;
}

export interface OwnerMessage {
  id: string;
  senderEmail: string;
  senderName: string;
  senderUid?: string;
  message: string;
  status: 'sent' | 'read';
  createdAt: number;
}

export interface EmailLookupResult {
  status: 'exists' | 'available';
  email: string;
  firstName?: string;
  isOwnerEmail?: boolean;
}

export type OrderStatus = 'confirmed' | 'in_production' | 'shipped';

export interface OrderRecord {
  id: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  phone: string;
  phoneVerified: boolean;
  shippingAddress: string;
  city: string;
  paymentMethod: PaymentMethod;
  cardBrand?: string;
  cardLast4?: string;
  whatsappNotified?: boolean;
  itemsSummary: string;
  itemsCount: number;
  basePriceTotal?: number;
  designsTotal?: number;
  namesTotal?: number;
  customizationTotal?: number;
  customizations?: OrderCustomizationRecord[];
  pricingBreakdownText?: string;
  serverVerified?: boolean;
  verificationSignature?: string;
  promoCode?: string;
  discountAmount?: number;
  shippingUsd?: number;
  taxUsd?: number;
  totalAmount: number;
  currencyAtOrder?: 'USD' | 'IQD';
  lockedUsdToIqdRate?: number;
  totalIqdAtOrder?: number;
  rateSource?: 'live_api' | 'market_override' | 'manual_fallback';
  /** Immutable customization snapshot IDs & auto-queued print production jobs */
  productionJobIds?: string[];
  /** Product quantities deducted when the order was placed, used to restore stock on cancel */
  stockAllocations?: Array<{ productId: string; quantity: number }>;
  customizationSnapshot?: {
    manifestIds: string[];
    printTechniques: string[];
    itemCountWithCustomPrint: number;
    capturedAt: number;
    items: Array<{
      id: string;
      garment: GarmentType;
      size: GarmentSize;
      color: GarmentColor;
      fabricToneHex?: string;
      printTechnique: string;
      manifestId: string;
      manifestVersion: string;
      quantity: number;
      layers: Array<{
        id: string;
        side: DesignSide;
        label: string;
        kind: LayerKind;
        x: number;
        y: number;
        scale: number;
        rotation: number;
        opacity: number;
      }>;
    }>;
  };
  status: OrderStatus;
  createdAt: number;
}

export interface GarmentMeta {
  id: GarmentType;
  label: string;
  subtitle: string;
  fabricSpec: string;
  description: string;
  fitGuide: string;
  price: number;
  category: Exclude<GarmentCategory, 'all'>;
  availableSizes: GarmentSize[];
  supportsHumanBody: boolean;
  printableSides: DesignSide[];
  badge?: string;
}

export const APPAREL_SIZES: GarmentSize[] = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];

export const SIZE_SPECS: Record<GarmentSize, { label: string; fitNote: string; scale: number }> = {
  XS: { label: 'XS', fitNote: 'Chest 34–36" · Tailored', scale: 0.94 },
  S: { label: 'S', fitNote: 'Chest 36–38" · Slim', scale: 0.97 },
  M: { label: 'M', fitNote: 'Chest 39–41" · Standard', scale: 1.0 },
  L: { label: 'L', fitNote: 'Chest 42–44" · Relaxed', scale: 1.04 },
  XL: { label: 'XL', fitNote: 'Chest 45–47" · Boxy', scale: 1.08 },
  XXL: { label: 'XXL', fitNote: 'Chest 48–50" · Oversized', scale: 1.12 },
};

export interface SizeMeasurementRow {
  size: GarmentSize;
  chestIn: string;
  shoulderIn: string;
  lengthIn: string;
  waistIn: string;
  chestCm: string;
  shoulderCm: string;
  lengthCm: string;
  waistCm: string;
}

export const SIZE_MEASUREMENTS: SizeMeasurementRow[] = [
  {
    size: 'XS',
    chestIn: '34–36"',
    shoulderIn: '17.0"',
    lengthIn: '26.5"',
    waistIn: '28–29"',
    chestCm: '86–91 cm',
    shoulderCm: '43 cm',
    lengthCm: '67 cm',
    waistCm: '71–74 cm',
  },
  {
    size: 'S',
    chestIn: '36–38"',
    shoulderIn: '18.0"',
    lengthIn: '27.5"',
    waistIn: '30–31"',
    chestCm: '91–97 cm',
    shoulderCm: '46 cm',
    lengthCm: '70 cm',
    waistCm: '76–79 cm',
  },
  {
    size: 'M',
    chestIn: '39–41"',
    shoulderIn: '19.2"',
    lengthIn: '28.5"',
    waistIn: '32–33"',
    chestCm: '99–104 cm',
    shoulderCm: '49 cm',
    lengthCm: '72 cm',
    waistCm: '81–84 cm',
  },
  {
    size: 'L',
    chestIn: '42–44"',
    shoulderIn: '20.4"',
    lengthIn: '29.5"',
    waistIn: '34–35"',
    chestCm: '107–112 cm',
    shoulderCm: '52 cm',
    lengthCm: '75 cm',
    waistCm: '86–89 cm',
  },
  {
    size: 'XL',
    chestIn: '45–47"',
    shoulderIn: '21.6"',
    lengthIn: '30.5"',
    waistIn: '36–38"',
    chestCm: '114–119 cm',
    shoulderCm: '55 cm',
    lengthCm: '77 cm',
    waistCm: '91–97 cm',
  },
  {
    size: 'XXL',
    chestIn: '48–50"',
    shoulderIn: '22.8"',
    lengthIn: '31.5"',
    waistIn: '39–41"',
    chestCm: '122–127 cm',
    shoulderCm: '58 cm',
    lengthCm: '80 cm',
    waistCm: '99–104 cm',
  },
];

export const VALID_GARMENT_TYPES: GarmentType[] = [
  // Tops (16)
  'tshirt',
  'oversized_tshirt',
  'slim_tshirt',
  'longsleeve',
  'polo',
  'hoodie',
  'oversized_hoodie',
  'zip_hoodie',
  'sweatshirt',
  'sweater',
  'cardigan',
  'tank_top',
  'crop_top',
  'shirt',
  'dress_shirt',
  'flannel_shirt',
  // Jackets & Outerwear (11 incl. preserved fleece)
  'denim_jacket',
  'leather_jacket',
  'bomber_jacket',
  'puffer_jacket',
  'windbreaker',
  'varsity_jacket',
  'blazer',
  'overcoat',
  'raincoat',
  'vest',
  'fleece',
  // Pants & Bottoms (15)
  'jeans',
  'baggy_jeans',
  'skinny_jeans',
  'straight_jeans',
  'cargo_pants',
  'joggers',
  'sweatpants',
  'track_pants',
  'pant',
  'chinos',
  'leggings',
  'shorts',
  'basketball_shorts',
  'sports_shorts',
  'skirt',
  // Sportswear (9)
  'basketball_jersey',
  'football_jersey',
  'soccer_jersey',
  'training_shirt',
  'sports_tracksuit',
  'compression_shirt',
  'athletic_shorts',
  'sports_leggings',
  'jacket',
  // Accessories (8)
  'baseball_cap',
  'bucket_hat',
  'beanie',
  'socks',
  'scarf',
  'gloves',
  'backpack',
  'gym_bag',
  // Sleepwear & Underwear (5)
  'pajama_set',
  'sleep_shirt',
  'bathrobe',
  'underwear',
  'boxers',
  // Dresses (1)
  'dress',
];

export const JERSEY_ONLY_GARMENTS: ReadonlyArray<GarmentType> = [
  'football_jersey',
  'basketball_jersey',
  'soccer_jersey',
];

export function isJerseyOnlyGarment(garment: GarmentType): boolean {
  return (
    garment === 'football_jersey' ||
    garment === 'basketball_jersey' ||
    garment === 'soccer_jersey'
  );
}

export function isJerseyKitKind(kind: LayerKind | undefined): boolean {
  return (
    kind === 'custom_name' ||
    kind === 'jersey_number' ||
    kind === 'jersey_club_country'
  );
}

export function sanitizeLayersForGarment(
  garment: GarmentType,
  layers: PlacedDesign[],
): PlacedDesign[] {
  if (!isJerseyOnlyGarment(garment)) {
    return layers;
  }
  const validSides = getPrintableSidesForGarment(garment);
  return layers.filter(
    (l) => validSides.includes(l.side) && isJerseyKitKind(l.kind),
  );
}

export const GARMENT_CATALOG: GarmentMeta[] = [
  // --- TOPS (9) ---
  {
    id: 'tshirt',
    label: 'T-Shirt',
    subtitle: 'Heavyweight Boxy Crew Tee',
    fabricSpec: '280 GSM Combed Cotton Jersey · Sleeve Prints',
    description:
      'Cut from dense 280 GSM combed cotton jersey with a structured ribbed neckline and dropped shoulder seams. Holds crisp edges for bold front, back, and dual-sleeve graphics without losing natural movement.',
    fitGuide: 'Relaxed boxy torso with true-to-size shoulder drop across XS–XXL.',
    price: 10,
    category: 'tops',
    availableSizes: APPAREL_SIZES,
    supportsHumanBody: true,
    printableSides: ['front', 'back', 'left_sleeve', 'right_sleeve'],
    badge: 'Sleeve Prints',
  },
  {
    id: 'tank_top',
    label: 'Tank Top',
    subtitle: 'Ribbed Scoop-Neck Sleeveless Tank',
    fabricSpec: '240 GSM Combed Rib Cotton · Deep Armholes',
    description:
      'Sleeveless atelier tank cut in stretch 240 GSM ribbed cotton with a deep scoop U-neckline, reinforced shoulder straps, and contoured armhole bindings primed for crisp chest or back prints.',
    fitGuide: 'Streamlined athletic tank drape with tapered shoulder straps across XS–XXL.',
    price: 14,
    category: 'tops',
    availableSizes: APPAREL_SIZES,
    supportsHumanBody: true,
    printableSides: ['front', 'back'],
    badge: 'Ribbed Tank',
  },
  {
    id: 'football_jersey',
    label: 'Football Jersey',
    subtitle: 'Matchday Stadium Raglan Kit',
    fabricSpec: '190 GSM Breathable Aero-Mesh Knit · Shoulder Panels',
    description:
      'Engineered matchday football jersey knitted in breathable aero-mesh with sculpted contrast shoulder panels and ribbed stadium V-collar. Exclusively tailored for custom Player Name, Jersey Number, and Club or Country identity.',
    fitGuide: 'Athletic stadium fit across chest and shoulders across XS–XXL.',
    price: 32,
    category: 'sportswear',
    availableSizes: APPAREL_SIZES,
    supportsHumanBody: true,
    printableSides: ['front', 'back'],
    badge: 'Name · No. · Club',
  },
  {
    id: 'basketball_jersey',
    label: 'Basketball Jersey',
    subtitle: 'Sleeveless Court Mesh Tank',
    fabricSpec: '220 GSM Open-Hole Court Mesh · Striped V-Neck & Armholes',
    description:
      'Heavy-drape sleeveless basketball jersey featuring double-striped athletic ribbing around the V-neck and deep curved armholes plus side racing trim. Exclusively tailored for custom Player Name, Jersey Number, and Club or Country identity.',
    fitGuide: 'Relaxed sleeveless court cut across XS–XXL.',
    price: 30,
    category: 'sportswear',
    availableSizes: APPAREL_SIZES,
    supportsHumanBody: true,
    printableSides: ['front', 'back'],
    badge: 'Name · No. · Club',
  },
  {
    id: 'polo',
    label: 'Polo Shirt',
    subtitle: 'Structured Knit Piqué Polo',
    fabricSpec: '260 GSM Honeycomb Cotton Piqué · 2-Button Placket',
    description:
      'Tailored breathable honeycomb cotton piqué featuring a flat-knit collar, tonal two-button placket, and clean short sleeves. Balances sharp smart-casual structure with customizable chest, back, and sleeve zones.',
    fitGuide: 'Tailored athletic shoulder with clean straight hem; size up for looser drape.',
    price: 18,
    category: 'tops',
    availableSizes: APPAREL_SIZES,
    supportsHumanBody: true,
    printableSides: ['front', 'back', 'left_sleeve', 'right_sleeve'],
    badge: 'Piqué Collar',
  },
  {
    id: 'longsleeve',
    label: 'Long-Sleeve',
    subtitle: 'Optical Heavyweight Long Tee',
    fabricSpec: '300 GSM Ring-Spun Jersey · Rib Cuffs',
    description:
      'Woven from 300 GSM ring-spun cotton jersey with snug ribbed wrist cuffs and elongated sleeves designed for forearm typography or crest hits alongside chest and full-back prints.',
    fitGuide: 'Slightly boxy street cut with structured wrist cuffs.',
    price: 22,
    category: 'tops',
    availableSizes: APPAREL_SIZES,
    supportsHumanBody: true,
    printableSides: ['front', 'back', 'left_sleeve', 'right_sleeve'],
    badge: 'Sleeve Prints',
  },
  {
    id: 'shirt',
    label: 'Shirt',
    subtitle: 'Tailored Collared Button-Down',
    fabricSpec: '240 GSM Crisp Poplin Twill · Chest Pocket',
    description:
      'Architectural button-down crafted in tightly woven 240 GSM cotton poplin with a pointed collar, mother-of-pearl finish buttons, and contoured back yoke for sharp studio layering.',
    fitGuide: 'Crisp tailored silhouette; true to collar and chest measurement.',
    price: 26,
    category: 'tops',
    availableSizes: APPAREL_SIZES,
    supportsHumanBody: true,
    printableSides: ['front', 'back', 'left_sleeve', 'right_sleeve'],
    badge: 'Tailored Collar',
  },
  {
    id: 'sweatshirt',
    label: 'Sweatshirt',
    subtitle: 'Boxy Crewneck Drop-Shoulder Sweat',
    fabricSpec: '450 GSM French Terry · V-Gusset & 2×2 Rib',
    description:
      'Heavyweight 450 GSM French terry crewneck finished with a heritage collar V-gusset, wide 2×2 ribbed cuffs, and smooth outer face engineered for vivid graphics and custom typography.',
    fitGuide: 'Boxy cropped-proportion torso with generous sleeve volume.',
    price: 24,
    category: 'tops',
    availableSizes: APPAREL_SIZES,
    supportsHumanBody: true,
    printableSides: ['front', 'back', 'left_sleeve', 'right_sleeve'],
    badge: 'Crew Fleece',
  },
  {
    id: 'sweater',
    label: 'Knit Sweater',
    subtitle: 'Heavy Rib Crewneck Knit',
    fabricSpec: '520 GSM Merino-Wool Rib Knit · Sleeve Zones',
    description:
      'Lofty 520 GSM merino-wool blend knitwear constructed with tactile vertical ribbing, reinforced shoulder linking, and a plush hand-feel that layers effortlessly under coats.',
    fitGuide: 'Relaxed classic knit fit that settles naturally across the shoulders.',
    price: 36,
    category: 'tops',
    availableSizes: APPAREL_SIZES,
    supportsHumanBody: true,
    printableSides: ['front', 'back', 'left_sleeve', 'right_sleeve'],
    badge: 'Merino Wool',
  },

  // --- OUTERWEAR (8) ---
  {
    id: 'hoodie',
    label: 'Hoodie',
    subtitle: 'Heavyweight Kangaroo Pullover',
    fabricSpec: '460 GSM Brushed Cotton Fleece · Double Hood',
    description:
      'Signature 460 GSM brushed fleece pullover built with a structured double-layered hood, deep kangaroo pocket, and plush brushed interior. Four printable zones accommodate chest, back, and sleeve artwork.',
    fitGuide: 'Oversized atelier block with structured waist ribbing.',
    price: 25,
    category: 'tops',
    availableSizes: APPAREL_SIZES,
    supportsHumanBody: true,
    printableSides: ['front', 'back', 'left_sleeve', 'right_sleeve'],
    badge: '4-Zone Print',
  },
  {
    id: 'zip_hoodie',
    label: 'Zip Hoodie',
    subtitle: 'Heavyweight Full-Zip Hooded Jacket',
    fabricSpec: '480 GSM Fleece · Metal Tooth Zipper & Split Pockets',
    description:
      'Constructed from 480 GSM dense fleece with a full-length metal zipper, split kangaroo pockets, and double-lined hood so you can wear it open over tees or sealed against night air.',
    fitGuide: 'Structured boxy cut with room for midweight layering underneath.',
    price: 29,
    category: 'tops',
    availableSizes: APPAREL_SIZES,
    supportsHumanBody: true,
    printableSides: ['front', 'back', 'left_sleeve', 'right_sleeve'],
    badge: 'Full Metal Zip',
  },
  {
    id: 'jacket',
    label: 'Training Jacket',
    subtitle: 'Striped Full-Zip Track Jacket',
    fabricSpec: '320 GSM Matte Tricot & Twin Sleeve Stripes · Stand Zip',
    description:
      'Athletic zip track jacket built with a ribbed stand collar, full front zipper, welt hand pockets, and twin contrast stripes continuing seamlessly from shoulder to cuff.',
    fitGuide: 'Structured track cut with ribbed hem and cuffs across XS–XXL.',
    price: 48,
    category: 'sportswear',
    availableSizes: APPAREL_SIZES,
    supportsHumanBody: true,
    printableSides: ['front', 'back', 'left_sleeve', 'right_sleeve'],
    badge: 'Track Stripes',
  },
  {
    id: 'varsity_jacket',
    label: 'Varsity Jacket',
    subtitle: 'Wool Body & Pebbled Leather Sleeves',
    fabricSpec: 'Melton Wool + Full-Grain Leather Sleeves · Striped Rib',
    description:
      'Heritage letterman silhouette combining a heavyweight melton wool bodice with contrast full-grain leather sleeves, snap storm front, and striped varsity ribbing.',
    fitGuide: 'Boxy heritage fit designed to sit cleanly over hoodies or knitwear.',
    price: 54,
    category: 'outerwear',
    availableSizes: APPAREL_SIZES,
    supportsHumanBody: true,
    printableSides: ['front', 'back', 'left_sleeve', 'right_sleeve'],
    badge: 'Wool & Leather',
  },
  {
    id: 'puffer_jacket',
    label: 'Puffer Jacket',
    subtitle: 'Down-Fill Quilted Baffle',
    fabricSpec: 'Thermal Ripstop Polyester Shell · High Stand Collar',
    description:
      'High-loft quilted baffle jacket crafted in matte ripstop shell with a wind-sealing stand collar, tonal hardware, and sculpted cold-weather volume.',
    fitGuide: 'Generous insulated volume; choose regular size for layering.',
    price: 62,
    category: 'outerwear',
    availableSizes: APPAREL_SIZES,
    supportsHumanBody: true,
    printableSides: ['front', 'back', 'left_sleeve', 'right_sleeve'],
    badge: 'Down Baffle',
  },
  {
    id: 'fleece',
    label: 'Zip Fleece',
    subtitle: 'Sherpa Quarter-Zip Pullover',
    fabricSpec: '440 GSM Thermal Sherpa · High Collar',
    description:
      'High-pile 440 GSM thermal sherpa pullover featuring a stand collar with quarter-zip closure, bound elastic trim, and soft interior jersey backing for cold-weather comfort.',
    fitGuide: 'Relaxed outdoor fit with elastic-bound hem and cuffs.',
    price: 38,
    category: 'outerwear',
    availableSizes: APPAREL_SIZES,
    supportsHumanBody: true,
    printableSides: ['front', 'back', 'left_sleeve', 'right_sleeve'],
    badge: 'Sherpa Fleece',
  },
  {
    id: 'cardigan',
    label: 'Knit Cardigan',
    subtitle: 'V-Neck 4-Button Knit Cardigan',
    fabricSpec: '500 GSM Merino-Rib Knit · 4-Button Placket',
    description:
      'Plush 500 GSM merino-ribbed knit cardigan framed by a deep ribbed V-neckline, four horn-style front buttons, and structured rib cuffs for effortless studio layering.',
    fitGuide: 'Relaxed knit drape across shoulders with ribbed waist trim.',
    price: 38,
    category: 'tops',
    availableSizes: APPAREL_SIZES,
    supportsHumanBody: true,
    printableSides: ['front', 'back', 'left_sleeve', 'right_sleeve'],
    badge: '4-Button Knit',
  },
  {
    id: 'overcoat',
    label: 'Wool Overcoat',
    subtitle: 'Long-Line Lapel Trench Coat',
    fabricSpec: '600 GSM Tailored Melton Wool · Notched Lapel',
    description:
      'Full-length tailored overcoat sculpted in 600 GSM melton wool with crisp notched lapels, structured shoulder pads, and a sweeping straight drape engineered for statement evening styling.',
    fitGuide: 'Tailored long-line cut designed to clear knitwear and blazers.',
    price: 74,
    category: 'outerwear',
    availableSizes: APPAREL_SIZES,
    supportsHumanBody: true,
    printableSides: ['front', 'back'],
    badge: 'Melton Wool',
  },

  // --- BOTTOMS (6) ---
  {
    id: 'jeans',
    label: 'Denim Jeans',
    subtitle: 'Selvedge Straight 5-Pocket Denim',
    fabricSpec: '14 oz 3×1 Twill Cotton Denim · Copper Rivets',
    description:
      'Classic 5-pocket straight jeans cut from 14 oz 3×1 indigo twill denim with contrast saddle stitching, copper-finish rivets, and structured leg fall.',
    fitGuide: 'Mid-rise straight leg from hip through ankle.',
    price: 34,
    category: 'bottoms',
    availableSizes: APPAREL_SIZES,
    supportsHumanBody: true,
    printableSides: ['front', 'back'],
    badge: '14oz Denim',
  },
  {
    id: 'cargo_pants',
    label: 'Cargo Pants',
    subtitle: 'Multi-Pocket Utility Cargo',
    fabricSpec: '360 GSM Ripstop Twill · 3D Bellows Pockets',
    description:
      'Tactical wide-cut utility cargos tailored in tear-resistant 360 GSM ripstop twill with expandable bellows thigh pockets and articulated knee paneling.',
    fitGuide: 'Relaxed straight-wide utility silhouette.',
    price: 36,
    category: 'bottoms',
    availableSizes: APPAREL_SIZES,
    supportsHumanBody: true,
    printableSides: ['front', 'back'],
    badge: 'Cargo Pockets',
  },
  {
    id: 'pant',
    label: 'Trousers',
    subtitle: 'Tailored Relaxed Trouser',
    fabricSpec: '340 GSM Combed Cotton Twill · Pressed Crease',
    description:
      'Elevated pleated twill trousers with a crisp center-front crease, tailored waistband, and fluid straight drape ideal for subtle monogram or typographic hits.',
    fitGuide: 'Relaxed tailored leg with clean break at the shoe.',
    price: 22,
    category: 'bottoms',
    availableSizes: APPAREL_SIZES,
    supportsHumanBody: true,
    printableSides: ['front', 'back'],
  },
  {
    id: 'joggers',
    label: 'Cuffed Joggers',
    subtitle: 'Tapered Rib-Cuff Lounge Track',
    fabricSpec: '400 GSM Brushed Cotton Fleece · Ankle Rib',
    description:
      'Tapered athleisure joggers knitted from 400 GSM brushed fleece with an encased elastic drawcord waist, side welt pockets, and snug ribbed ankle cuffs.',
    fitGuide: 'Tapered through the calf with secure ankle ribbing.',
    price: 26,
    category: 'bottoms',
    availableSizes: APPAREL_SIZES,
    supportsHumanBody: true,
    printableSides: ['front', 'back'],
    badge: 'Rib Cuffs',
  },
  {
    id: 'sweatpants',
    label: 'Sweatpants',
    subtitle: 'Heavyweight Stacked Open-Hem',
    fabricSpec: '440 GSM Heavy Loopback Fleece · Drawstring',
    description:
      'Heavyweight 440 GSM loopback fleece sweatpants with an open wide hem that stacks naturally over sneakers, paired with deep side pockets and braided drawstring.',
    fitGuide: 'Relaxed straight lounge block with open stacked hem.',
    price: 28,
    category: 'bottoms',
    availableSizes: APPAREL_SIZES,
    supportsHumanBody: true,
    printableSides: ['front', 'back'],
    badge: 'Heavy Fleece',
  },
  {
    id: 'shorts',
    label: 'Street Shorts',
    subtitle: 'Above-Knee Relaxed Short',
    fabricSpec: '380 GSM French Terry · Braided Drawcord',
    description:
      'Breathable 380 GSM French terry shorts cut above the knee with raw-edge hem reinforcement, deep pockets, and smooth leg panels primed for front or back graphics.',
    fitGuide: 'Relaxed above-knee length with adjustable elastic waist.',
    price: 18,
    category: 'bottoms',
    availableSizes: APPAREL_SIZES,
    supportsHumanBody: true,
    printableSides: ['front', 'back'],
  },

  // --- DRESSES & SKIRTS (2) ---
  {
    id: 'dress',
    label: 'Tailored Dress',
    subtitle: 'Sculpted Bodice & Pleated A-Line',
    fabricSpec: 'Matte Crepe Polyester Blend · Fluid Drape',
    description:
      'Sculpted atelier dress pairing a contoured bodice with a flowing pleated A-line skirt in matte crepe blend that moves gracefully while displaying crisp front or back motifs.',
    fitGuide: 'Fitted bodice transitioning into a flared A-line drape.',
    price: 42,
    category: 'dresses',
    availableSizes: APPAREL_SIZES,
    supportsHumanBody: true,
    printableSides: ['front', 'back'],
    badge: 'A-Line Drape',
  },
  {
    id: 'skirt',
    label: 'Pleated Skirt',
    subtitle: 'Structured High-Waist Pleat Skirt',
    fabricSpec: 'Tailored Twill Polyester-Wool · Knife Pleats',
    description:
      'High-waisted knife-pleated skirt tailored from crisp twill suiting fabric that holds sharp geometric pleats and frames custom emblems along the front or back panels.',
    fitGuide: 'High-rise structured waistband with crisp A-line flare.',
    price: 26,
    category: 'bottoms',
    availableSizes: APPAREL_SIZES,
    supportsHumanBody: true,
    printableSides: ['front', 'back'],
    badge: 'Pleated Cut',
  },
  ...EXTENDED_GARMENT_CATALOG,
];

export const GARMENT_SIZES: GarmentSize[] = APPAREL_SIZES;

export function getGarmentMeta(garment: GarmentType): GarmentMeta {
  return GARMENT_CATALOG.find((g) => g.id === garment) ?? GARMENT_CATALOG[0];
}

export function isWearableGarment(garment: GarmentType): boolean {
  return Boolean(GARMENT_CATALOG.find((g) => g.id === garment)?.supportsHumanBody);
}

export function getPrintableSidesForGarment(garment: GarmentType): DesignSide[] {
  return getGarmentMeta(garment).printableSides;
}

export function getValidSizeForGarment(garment: GarmentType, currentSize: GarmentSize): GarmentSize {
  const meta = GARMENT_CATALOG.find((g) => g.id === garment);
  if (!meta) return 'M';
  if (meta.availableSizes.includes(currentSize)) return currentSize;
  return meta.availableSizes.includes('M') ? 'M' : meta.availableSizes[0];
}

export function formatSideLabel(side: DesignSide, _garment?: GarmentType): string {
  if (side === 'left_sleeve') return 'Left Sleeve';
  if (side === 'right_sleeve') return 'Right Sleeve';
  return side === 'front' ? 'Front' : 'Back';
}

export function getCatalogForGender(_gender?: Gender): GarmentMeta[] {
  return [...GARMENT_CATALOG];
}
