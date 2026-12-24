import { MARKETPLACE_CATEGORIES } from './marketplace.ts';
import type { MarketplaceCategoryId, MarketplaceProduct } from '../types/marketplace.ts';

export const MAX_PRODUCT_IMPORT_ROWS = 500;
export const MAX_PRODUCT_IMPORT_BYTES = 2 * 1024 * 1024;

export interface ProductImportRowInput {
  rowNumber: number;
  id?: string;
  sku?: string;
  title?: string;
  subtitle?: string;
  description?: string;
  brand?: string;
  price?: number | string;
  previousPrice?: number | string | null;
  primaryCategory?: string;
  stockQty?: number | string;
  availability?: string;
  dealLabel?: string;
  colors?: string | string[];
  sizes?: string | string[];
  isFeatured?: boolean | string;
  hiddenFromStore?: boolean | string;
  isCustomizable?: boolean | string;
  imageUrl?: string;
}

export interface ProductImportRowError {
  row: number;
  identifier: string;
  message: string;
}

export interface ProductImportPreviewItem {
  row: number;
  action: 'create' | 'update';
  id: string;
  sku: string;
  title: string;
  price: number;
  stockQty: number;
}

export interface ProductImportResult {
  products: MarketplaceProduct[];
  createdCount: number;
  updatedCount: number;
  skippedCount: number;
  errors: ProductImportRowError[];
  preview: ProductImportPreviewItem[];
}

export const SAMPLE_PRODUCT_IMPORT_CSV = [
  'SKU,Title,Subtitle,Category,Price,Regular Price,Stock,Brand,Colors,Sizes,Deal Label,Hidden,Customizable,Image URL',
  'ASC-TEE-001,Heavyweight Boxy Tee,300 GSM Combed Cotton,mens-clothing,29.00,35.00,120,ASCENT SHOP,"Black|White|Navy","S|M|L|XL",New Drop,false,true,',
  'ASC-HOOD-002,Oversized Fleece Hoodie,460 GSM Brushed Fleece,mens-clothing,54.00,,80,ASCENT SHOP,"Black|Gray|Purple","M|L|XL|XXL",,false,true,',
].join('\n');

const VALID_CATEGORY_IDS = new Set<MarketplaceCategoryId>(
  MARKETPLACE_CATEGORIES.map((c) => c.id),
);

const CATEGORY_ALIASES: Record<string, MarketplaceCategoryId> = {
  men: 'mens-clothing',
  mens: 'mens-clothing',
  'mens clothing': 'mens-clothing',
  tops: 'mens-clothing',
  outerwear: 'mens-clothing',
  bottoms: 'mens-clothing',
  women: 'womens-clothing',
  womens: 'womens-clothing',
  'womens clothing': 'womens-clothing',
  dresses: 'womens-clothing',
  kids: 'kids-clothing',
  'kids clothing': 'kids-clothing',
  footwear: 'shoes',
  sneakers: 'shoes',
  sport: 'sportswear',
  sports: 'sportswear',
  home: 'home-living',
  'home living': 'home-living',
  sleepwear: 'lifestyle',
};

function normalizeHeader(header: string): string {
  return header
    .replace(/^\uFEFF/, '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
}

const HEADER_MAP: Record<string, keyof Omit<ProductImportRowInput, 'rowNumber'>> = {
  id: 'id',
  productid: 'id',
  sku: 'sku',
  code: 'sku',
  title: 'title',
  name: 'title',
  productname: 'title',
  subtitle: 'subtitle',
  description: 'description',
  desc: 'description',
  brand: 'brand',
  price: 'price',
  priceusd: 'price',
  currentprice: 'price',
  currentpriceusd: 'price',
  saleprice: 'price',
  previousprice: 'previousPrice',
  previouspriceusd: 'previousPrice',
  regularprice: 'previousPrice',
  regularpriceusd: 'previousPrice',
  compareatprice: 'previousPrice',
  category: 'primaryCategory',
  primarycategory: 'primaryCategory',
  stock: 'stockQty',
  stockqty: 'stockQty',
  quantity: 'stockQty',
  qty: 'stockQty',
  availability: 'availability',
  deallabel: 'dealLabel',
  badge: 'dealLabel',
  colors: 'colors',
  sizes: 'sizes',
  featured: 'isFeatured',
  isfeatured: 'isFeatured',
  hidden: 'hiddenFromStore',
  hiddenfromstore: 'hiddenFromStore',
  customizable: 'isCustomizable',
  iscustomizable: 'isCustomizable',
  image: 'imageUrl',
  imageurl: 'imageUrl',
  customimageurl: 'imageUrl',
};

/** RFC-4180 compliant CSV parser supporting quoted fields, embedded commas, and escaped quotes. */
export function parseCsvMatrix(text: string): string[][] {
  const input = text.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (inQuotes) {
      if (ch === '"') {
        if (input[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\r') {
      if (input[i + 1] === '\n') i += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else if (ch === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

export function parseProductImportContent(
  content: string,
  format?: 'csv' | 'json',
): ProductImportRowInput[] {
  if (typeof content !== 'string' || !content.trim()) {
    throw new Error('Import file is empty.');
  }
  if (content.length > MAX_PRODUCT_IMPORT_BYTES) {
    throw new Error('Import file is too large (maximum 2 MB).');
  }

  const trimmed = content.replace(/^\uFEFF/, '').trim();
  const detectedFormat =
    format ?? (trimmed.startsWith('[') || trimmed.startsWith('{') ? 'json' : 'csv');

  if (detectedFormat === 'json') {
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      throw new Error('Invalid JSON syntax in import file.');
    }
    const rawList = Array.isArray(parsed)
      ? parsed
      : parsed && typeof parsed === 'object' && Array.isArray((parsed as { products?: unknown }).products)
        ? (parsed as { products: unknown[] }).products
        : null;
    if (!rawList) {
      throw new Error('JSON import must be an array of products or { "products": [...] }.');
    }
    if (rawList.length > MAX_PRODUCT_IMPORT_ROWS) {
      throw new Error(`Import exceeds maximum of ${MAX_PRODUCT_IMPORT_ROWS} rows per batch.`);
    }
    return rawList.map((entry, idx) => {
      const obj = entry && typeof entry === 'object' ? (entry as Record<string, unknown>) : {};
      const out: ProductImportRowInput = { rowNumber: idx + 1 };
      for (const [k, v] of Object.entries(obj)) {
        const mapped = HEADER_MAP[normalizeHeader(k)];
        if (!mapped || v === undefined) continue;
        (out as unknown as Record<string, unknown>)[mapped] = v;
      }
      return out;
    });
  }

  const matrix = parseCsvMatrix(trimmed);
  if (matrix.length < 2) {
    throw new Error('CSV file must include a header row and at least one product row.');
  }
  const headers = matrix[0].map((h) => HEADER_MAP[normalizeHeader(h)] ?? null);
  if (!headers.some(Boolean)) {
    throw new Error('CSV header row has no recognized product columns (e.g. SKU, Title, Price, Stock).');
  }
  const dataRows = matrix.slice(1);
  if (dataRows.length > MAX_PRODUCT_IMPORT_ROWS) {
    throw new Error(`Import exceeds maximum of ${MAX_PRODUCT_IMPORT_ROWS} rows per batch.`);
  }

  return dataRows.map((cells, idx) => {
    const out: ProductImportRowInput = { rowNumber: idx + 2 };
    headers.forEach((field, colIdx) => {
      if (!field) return;
      const val = cells[colIdx];
      if (val === undefined) return;
      const trimmedVal = val.trim();
      if (trimmedVal !== '') {
        (out as unknown as Record<string, unknown>)[field] = trimmedVal;
      }
    });
    return out;
  });
}

function parseOptionalBool(val: unknown): boolean | undefined {
  if (typeof val === 'boolean') return val;
  if (typeof val !== 'string') return undefined;
  const lower = val.trim().toLowerCase();
  if (['true', 'yes', '1', 'y'].includes(lower)) return true;
  if (['false', 'no', '0', 'n'].includes(lower)) return false;
  return undefined;
}

function parseListField(val: unknown, maxItems: number, maxLen: number): string[] | undefined {
  if (Array.isArray(val)) {
    const clean = val
      .map((v) => String(v).trim().slice(0, maxLen))
      .filter(Boolean)
      .slice(0, maxItems);
    return clean.length > 0 ? clean : undefined;
  }
  if (typeof val === 'string' && val.trim()) {
    const clean = val
      .split(/[|;,]/g)
      .map((s) => s.trim().slice(0, maxLen))
      .filter(Boolean)
      .slice(0, maxItems);
    return clean.length > 0 ? clean : undefined;
  }
  return undefined;
}

function resolveCategory(raw?: string): MarketplaceCategoryId | undefined {
  if (!raw || typeof raw !== 'string') return undefined;
  const cleaned = raw.trim().toLowerCase();
  if (VALID_CATEGORY_IDS.has(cleaned as MarketplaceCategoryId)) {
    return cleaned as MarketplaceCategoryId;
  }
  const slugified = cleaned.replace(/\s+/g, '-');
  if (VALID_CATEGORY_IDS.has(slugified as MarketplaceCategoryId)) {
    return slugified as MarketplaceCategoryId;
  }
  return CATEGORY_ALIASES[cleaned];
}

function validateSafeImageUrl(raw?: string): string | undefined | 'invalid' {
  if (!raw || typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('/')) {
    if (trimmed.startsWith('//')) return 'invalid';
    return trimmed.slice(0, 500);
  }
  try {
    const url = new URL(trimmed);
    if (url.protocol === 'https:' || url.protocol === 'http:') {
      return url.toString().slice(0, 500);
    }
    return 'invalid';
  } catch {
    return 'invalid';
  }
}

function deriveAvailability(
  stockQty: number,
  requested?: string,
): MarketplaceProduct['availability'] {
  if (stockQty <= 0) return 'out_of_stock';
  if (requested === 'in_stock' || requested === 'low_stock' || requested === 'out_of_stock') {
    return requested;
  }
  return stockQty <= 5 ? 'low_stock' : 'in_stock';
}

export function applyProductImport(
  existingProducts: MarketplaceProduct[],
  rows: ProductImportRowInput[],
  now = Date.now(),
): ProductImportResult {
  const nextProducts = existingProducts.map((p) => ({
    ...p,
    categories: [...p.categories],
    colors: [...p.colors],
    sizes: [...p.sizes],
    images: [...p.images],
    stats: { ...p.stats },
  }));

  const indexById = new Map<string, number>();
  const indexBySku = new Map<string, number>();
  nextProducts.forEach((p, idx) => {
    indexById.set(p.id, idx);
    if (p.sku) indexBySku.set(p.sku.trim().toLowerCase(), idx);
  });

  const errors: ProductImportRowError[] = [];
  const preview: ProductImportPreviewItem[] = [];
  let createdCount = 0;
  let updatedCount = 0;
  let seq = 0;
  // Products without a code get the next free one, so two files never produce the same code.
  const takenSkus = new Set(indexBySku.keys());
  for (const row of rows) {
    if (typeof row.sku === 'string' && row.sku.trim()) takenSkus.add(row.sku.trim().toLowerCase());
  }
  let autoSku = 0;
  const nextAutoSku = (): string => {
    let sku: string;
    do {
      autoSku += 1;
      sku = `ASC-IMP-${String(autoSku).padStart(4, '0')}`;
    } while (takenSkus.has(sku.toLowerCase()));
    return sku;
  };

  for (const row of rows) {
    const idTrim = typeof row.id === 'string' ? row.id.trim() : '';
    const skuTrim = typeof row.sku === 'string' ? row.sku.trim() : '';
    const titleTrim = typeof row.title === 'string' ? row.title.trim().slice(0, 120) : '';
    const identifier = skuTrim || titleTrim || idTrim || `Row ${row.rowNumber}`;

    let matchIdx: number | undefined;
    if (idTrim && indexById.has(idTrim)) {
      matchIdx = indexById.get(idTrim);
    } else if (skuTrim && indexBySku.has(skuTrim.toLowerCase())) {
      matchIdx = indexBySku.get(skuTrim.toLowerCase());
    }

    // Validate price when provided (required for new products)
    let parsedPrice: number | undefined;
    if (row.price !== undefined && String(row.price).trim() !== '') {
      const n = Number(row.price);
      if (!Number.isFinite(n) || n < 0.5 || n > 5000) {
        errors.push({
          row: row.rowNumber,
          identifier,
          message: 'Price must be between $0.50 and $5,000.',
        });
        continue;
      }
      parsedPrice = Math.round(n * 100) / 100;
    }

    // Validate previous / regular price when provided
    let parsedPreviousPrice: number | null | undefined;
    if (row.previousPrice !== undefined && row.previousPrice !== null && String(row.previousPrice).trim() !== '') {
      const n = Number(row.previousPrice);
      if (!Number.isFinite(n) || n < 0 || n > 10000) {
        errors.push({
          row: row.rowNumber,
          identifier,
          message: 'Regular / previous price must be a valid number between $0 and $10,000.',
        });
        continue;
      }
      parsedPreviousPrice = Math.round(n * 100) / 100;
    }

    // Validate stock quantity when provided
    let parsedStock: number | undefined;
    if (row.stockQty !== undefined && String(row.stockQty).trim() !== '') {
      const n = Number(row.stockQty);
      if (!Number.isFinite(n) || n < 0 || n > 100000) {
        errors.push({
          row: row.rowNumber,
          identifier,
          message: 'Stock must be a number between 0 and 100,000.',
        });
        continue;
      }
      parsedStock = Math.round(n);
    }

    // Validate safe image URL if supplied
    const safeImageUrl = validateSafeImageUrl(row.imageUrl);
    if (safeImageUrl === 'invalid') {
      errors.push({
        row: row.rowNumber,
        identifier,
        message: 'Image URL must start with https://, http://, or /.',
      });
      continue;
    }

    const categoryText = String(row.primaryCategory ?? '').trim();
    const matched = matchIdx !== undefined ? nextProducts[matchIdx] : undefined;
    // Older catalog exports wrote the garment group ("Tops") in this column. Seeing the product's
    // own group again is not a request to move it to another category.
    const categoryUnchanged =
      matched !== undefined &&
      [matched.primaryCategory, matched.garmentCategory].some(
        (c) => c?.toLowerCase() === categoryText.toLowerCase(),
      );
    const resolvedCategory = categoryUnchanged ? undefined : resolveCategory(categoryText);
    if (categoryText && !categoryUnchanged && !resolvedCategory) {
      errors.push({
        row: row.rowNumber,
        identifier,
        message: `Category "${categoryText.slice(0, 40)}" was not recognised. Use one of: ${[...VALID_CATEGORY_IDS].join(', ')}.`,
      });
      continue;
    }
    const colors = parseListField(row.colors, 16, 32);
    const sizes = parseListField(row.sizes, 12, 16);
    const isFeatured = parseOptionalBool(row.isFeatured);
    const hiddenFromStore = parseOptionalBool(row.hiddenFromStore);
    const isCustomizable = parseOptionalBool(row.isCustomizable);

    if (matchIdx !== undefined) {
      const current = nextProducts[matchIdx];
      const nextPrice = parsedPrice ?? current.price;
      let nextPreviousPrice = current.previousPrice;
      if (parsedPreviousPrice !== undefined) {
        nextPreviousPrice =
          parsedPreviousPrice !== null && parsedPreviousPrice > nextPrice
            ? parsedPreviousPrice
            : undefined;
      } else if (nextPreviousPrice !== undefined && nextPreviousPrice <= nextPrice) {
        nextPreviousPrice = undefined;
      }

      const nextStock = parsedStock ?? current.stockQty;
      const nextCategories = resolvedCategory
        ? Array.from(new Set([resolvedCategory, ...current.categories]))
        : current.categories;
      const nextHidden = hiddenFromStore ?? current.hiddenFromStore;

      const updated: MarketplaceProduct = {
        ...current,
        ...(titleTrim ? { title: titleTrim } : {}),
        ...(typeof row.subtitle === 'string' && row.subtitle.trim()
          ? { subtitle: row.subtitle.trim().slice(0, 160) }
          : {}),
        ...(typeof row.description === 'string' && row.description.trim()
          ? { description: row.description.trim().slice(0, 2000) }
          : {}),
        ...(typeof row.brand === 'string' && row.brand.trim()
          ? { brand: row.brand.trim().slice(0, 60) }
          : {}),
        price: nextPrice,
        previousPrice: nextPreviousPrice,
        isDeal: Boolean(nextPreviousPrice && nextPreviousPrice > nextPrice),
        ...(typeof row.dealLabel === 'string'
          ? { dealLabel: row.dealLabel.trim().slice(0, 32) || undefined }
          : {}),
        stockQty: nextStock,
        availability: deriveAvailability(nextStock, row.availability),
        ...(resolvedCategory ? { primaryCategory: resolvedCategory, categories: nextCategories } : {}),
        ...(colors ? { colors } : {}),
        ...(sizes ? { sizes } : {}),
        ...(isFeatured !== undefined ? { isFeatured } : {}),
        ...(nextHidden !== undefined
          ? { hiddenFromStore: nextHidden, status: nextHidden ? 'archived' : 'active' }
          : {}),
        ...(isCustomizable !== undefined ? { isCustomizable } : {}),
        ...(safeImageUrl
          ? {
              customImageUrl: safeImageUrl,
              images: [safeImageUrl, ...current.images.filter((u) => u !== safeImageUrl)],
            }
          : {}),
        updatedAt: now,
      };

      nextProducts[matchIdx] = updated;
      updatedCount += 1;
      preview.push({
        row: row.rowNumber,
        action: 'update',
        id: updated.id,
        sku: updated.sku,
        title: updated.title,
        price: updated.price,
        stockQty: updated.stockQty,
      });
    } else {
      if (!titleTrim) {
        errors.push({
          row: row.rowNumber,
          identifier,
          message: 'New products require a title.',
        });
        continue;
      }
      if (parsedPrice === undefined) {
        errors.push({
          row: row.rowNumber,
          identifier,
          message: 'New products require a valid price ($0.50–$5,000).',
        });
        continue;
      }

      seq += 1;
      const newId =
        idTrim && /^[a-zA-Z0-9_-]{3,64}$/.test(idTrim) && !indexById.has(idTrim)
          ? idTrim
          : `imp_${now.toString(36)}_${seq}`;
      const newSku =
        skuTrim.slice(0, 48) || nextAutoSku();
      const primaryCategory: MarketplaceCategoryId = resolvedCategory ?? 'mens-clothing';
      const nextStock = parsedStock ?? 25;
      const nextPreviousPrice =
        parsedPreviousPrice !== undefined &&
        parsedPreviousPrice !== null &&
        parsedPreviousPrice > parsedPrice
          ? parsedPreviousPrice
          : undefined;
      const nextHidden = hiddenFromStore ?? false;

      const created: MarketplaceProduct = {
        id: newId,
        sku: newSku,
        slug:
          titleTrim
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, '')
            .slice(0, 60) || newId,
        title: titleTrim,
        subtitle:
          typeof row.subtitle === 'string' && row.subtitle.trim()
            ? row.subtitle.trim().slice(0, 160)
            : 'ASCENT SHOP Exclusive',
        brand:
          typeof row.brand === 'string' && row.brand.trim()
            ? row.brand.trim().slice(0, 60)
            : 'ASCENT SHOP',
        description:
          typeof row.description === 'string' && row.description.trim()
            ? row.description.trim().slice(0, 2000)
            : `${titleTrim} from ASCENT SHOP Official.`,
        sellerId: 'ascent_official',
        sellerName: 'Ascent Shop Official',
        sellerVerified: true,
        price: parsedPrice,
        ...(nextPreviousPrice !== undefined ? { previousPrice: nextPreviousPrice } : {}),
        originalCatalogPrice: nextPreviousPrice ?? parsedPrice,
        currency: 'USD',
        stockQty: nextStock,
        availability: deriveAvailability(nextStock, row.availability),
        categories: Array.from(new Set<MarketplaceCategoryId>([primaryCategory, 'new-arrivals'])),
        primaryCategory,
        subcategory: 'Studio Collection',
        sizes: sizes ?? ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
        colors: colors ?? ['Black', 'White', 'Navy'],
        materials: 'Premium studio-grade blend',
        specs: {},
        returnPolicy: '30-day returns on unworn items.',
        deliveryEstimateDays: '3–7 business days',
        images: safeImageUrl ? [safeImageUrl] : [],
        ...(safeImageUrl ? { customImageUrl: safeImageUrl } : {}),
        isCustomizable: isCustomizable ?? false,
        isNewArrival: true,
        isDeal: Boolean(nextPreviousPrice),
        ...(typeof row.dealLabel === 'string' && row.dealLabel.trim()
          ? { dealLabel: row.dealLabel.trim().slice(0, 32) }
          : {}),
        ...(isFeatured !== undefined ? { isFeatured } : {}),
        hiddenFromStore: nextHidden,
        status: nextHidden ? 'archived' : 'active',
        createdAt: now,
        updatedAt: now,
        stats: {
          views: 0,
          searches: 0,
          cartAdds: 0,
          wishlistAdds: 0,
          purchases: 0,
          ratingSum: 0,
          reviewCount: 0,
        },
      };

      const insertIdx = nextProducts.length;
      nextProducts.push(created);
      indexById.set(created.id, insertIdx);
      indexBySku.set(created.sku.toLowerCase(), insertIdx);
      createdCount += 1;
      preview.push({
        row: row.rowNumber,
        action: 'create',
        id: created.id,
        sku: created.sku,
        title: created.title,
        price: created.price,
        stockQty: created.stockQty,
      });
    }
  }

  return {
    products: nextProducts,
    createdCount,
    updatedCount,
    skippedCount: errors.length,
    errors,
    preview,
  };
}
