import './server/loadEnv.ts';
import crypto from 'crypto';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { GoogleGenAI } from './server/vendor/genai.mjs';
import {
  applyPromoDiscount,
  calculateGarmentCustomizationPrice,
  getPrintSizeCategory,
  MAX_ITEM_QUANTITY,
  PROMO_CODES,
  resolveEffectiveLayerTier,
  validateAndRecomputeCartOrder,
  type RecomputedOrderValidation,
} from './src/lib/pricing.ts';
import { buildGarmentPriceOverrides } from './src/lib/adminPricing.ts';
import {
  APP_OWNER_EMAIL,
  APPAREL_SIZES,
  GARMENT_CATALOG,
  GARMENT_COLOR_PRESETS,
  getToneLabel,
  isJerseyOnlyGarment,
  sanitizeLayersForGarment,
  SIZE_MEASUREMENTS,
  VALID_GARMENT_TYPES,
  type BgRemovalMode,
  type GarmentColor,
  type GarmentSize,
  type GarmentType,
  type LayerKind,
  type OrderDesignAssetRecord,
  type OrderRecord,
  type OrderSnapshotItem,
  type OrderSnapshotLayer,
  type OrderStatus,
  type OwnerMessage,
  type PlacedDesign,
  type SavedLookRecord,
} from './src/types/studio.ts';
import {
  createDefaultStore,
  hydrateStore,
  type AscentStoreData,
} from './server/marketplaceStore.ts';
import { createAiLimiter } from './server/aiLimits.ts';
import { createRateLimiter, interactionText, registerMarketplaceRoutes } from './server/marketplaceRoutes.ts';
import { registerUserDesignRoutes } from './server/userDesignRoutes.ts';
import { computeFxSnapshot, fetchLiveUsdToIqdRate } from './server/fxService.ts';
import { enqueueOrderProductionJobs, startProductionJobs, type TransientLayerArtwork } from './server/productionQueue.ts';
import {
  snapshotOrderAssetFromDataUrl,
  snapshotOrderAssetFromSvg,
  snapshotOrderAssetFromUserDesign,
} from './server/orderDesignAssets.ts';
import {
  CloudStore,
  configureCloudFiles,
  fetchFile,
  filesSaved,
  keepFile,
  waitForSaves,
} from './server/cloudStore.ts';
import { restoreActiveIccProfile } from './server/iccProfiles.ts';
import { sanitizeSvgPayload } from './server/svgSanitizer.ts';
import { readStoreFile, writeStoreFile } from './server/storeFile.ts';
import { createCompressionMiddleware, getStaticCacheControl } from './server/httpPerformance.ts';
import { COD_COUNTRIES, convertUsdToIqd } from './src/lib/i18n.ts';
import {
  applyEventDiscountToProduct,
  getBaghdadDateParts,
  resolveActiveStoreEvent,
} from './src/lib/events.ts';
import { isProductPurchasable } from './src/lib/productAssets.ts';
import {
  adjustProductStock,
  assertStockAvailable,
  quoteOrder,
  readOrderQuantity,
  type OrderLineInput,
  type ShippingMethod,
} from './src/lib/orderPricing.ts';
import {
  isVerifiedStoreOwner,
  type CountryCode,
  type MarketplaceOrderStatus,
} from './src/types/marketplace.ts';
import { ORDER_STATUS_LABELS, ORDER_STATUS_SEQUENCE } from './src/lib/marketplace.ts';
import { assertReadyForStatus } from './src/lib/orderWorkflow.ts';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const PRICING_SIGNING_KEY =
  process.env.PRICING_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

const FIREBASE_PROJECT_ID = (() => {
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { projectId?: string };
    return parsed.projectId || '';
  } catch {
    return '';
  }
})();

interface VerifiedFirebaseUser {
  uid: string;
  email: string;
  emailVerified: boolean;
}

let cachedGoogleCerts: { certs: Record<string, string>; expiresAt: number } | null = null;

async function fetchGooglePublicCerts(): Promise<Record<string, string>> {
  if (cachedGoogleCerts && Date.now() < cachedGoogleCerts.expiresAt) {
    return cachedGoogleCerts.certs;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com',
  );
  if (!resp.ok) {
    throw new Error('Unable to fetch Firebase public signing certificates.');
  }
  const certs = (await resp.json()) as Record<string, string>;
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const ttlMs = maxAgeMatch ? Math.max(60, Number(maxAgeMatch[1])) * 1000 : 3600_000;
  cachedGoogleCerts = { certs, expiresAt: Date.now() + ttlMs };
  return certs;
}

async function verifyFirebaseBearerToken(req: Request): Promise<VerifiedFirebaseUser | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 3 || !FIREBASE_PROJECT_ID) return null;

  try {
    const [headerB64, payloadB64, sigB64] = parts;
    const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8')) as {
      alg?: string;
      kid?: string;
    };
    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      aud?: string;
      iss?: string;
      sub?: string;
      exp?: number;
      iat?: number;
      email?: string;
      email_verified?: boolean;
    };

    if (header.alg !== 'RS256' || !header.kid) return null;
    const nowSec = Math.floor(Date.now() / 1000);
    if (
      payload.aud !== FIREBASE_PROJECT_ID ||
      payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}` ||
      !payload.sub ||
      typeof payload.exp !== 'number' ||
      payload.exp <= nowSec ||
      typeof payload.iat !== 'number' ||
      payload.iat > nowSec + 300
    ) {
      return null;
    }

    let certs = await fetchGooglePublicCerts();
    let cert = certs[header.kid];
    if (!cert) {
      cachedGoogleCerts = null;
      certs = await fetchGooglePublicCerts();
      cert = certs[header.kid];
    }
    if (!cert) return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${headerB64}.${payloadB64}`);
    verifier.end();
    const sigBuf = Buffer.from(sigB64, 'base64url');
    if (!verifier.verify(cert, sigBuf)) return null;

    return {
      uid: payload.sub,
      email: typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '',
      emailVerified: Boolean(payload.email_verified),
    };
  } catch {
    return null;
  }
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const STORE_FILE = path.join(DATA_DIR, 'ascent-store.json');

/** Set when STORE_DB_KEY is: the store then lives in Firestore instead of in STORE_FILE. */
let cloudStore: CloudStore | null = null;

function readStoreFromFile(): AscentStoreData {
  const saved = readStoreFile<Partial<AscentStoreData>>(STORE_FILE);
  return saved ? hydrateStore(saved) : createDefaultStore();
}

function readStore(): AscentStoreData {
  if (!cloudStore) return readStoreFromFile();
  const saved = cloudStore.read<Partial<AscentStoreData>>();
  const store = hydrateStore(saved);
  cloudStore.linkOrigin(store, saved);
  return store;
}

/** `lazy` is for statistics, where losing the last few seconds doesn't matter. */
function writeStore(data: AscentStoreData, options?: { lazy?: boolean }): void {
  if (cloudStore) cloudStore.write(data, options);
  else writeStoreFile(STORE_FILE, data);
}

// AI Studio's previews run on addresses that start with "ais-". They get their own copy of the
// data, so trying things out in a preview never touches real orders.
const STORE_SPACE = IS_PROD && !process.env.K_SERVICE?.startsWith('ais-') ? 'live' : 'preview';

async function openStore(): Promise<void> {
  const key = process.env.STORE_DB_KEY?.trim();
  if (!key) {
    if (process.env.K_SERVICE) {
      console.error(
        '[store] STORE_DB_KEY is not set. Orders are kept on a temporary disk and WILL BE LOST on the next restart. See .env.example.',
      );
    }
    readStore(); // Fails here, before serving anything, if the store is damaged beyond recovery.
    return;
  }
  const { createFirestoreBackend } = await import('./server/firestoreBackend.ts');
  const backend = createFirestoreBackend(key, STORE_SPACE);
  configureCloudFiles(backend, DATA_DIR);
  const { store, created } = await CloudStore.open({ backend, initial: readStoreFromFile });
  cloudStore = store;
  await restoreActiveIccProfile();
  console.log(`[store] Using the database (${STORE_SPACE}${created ? ', first start: existing data copied in' : ''}).`);
  if (created) await keepLocalFiles();

  // Cloud Run sends this before it stops the server.
  process.once('SIGTERM', () => {
    void store.flush().catch(() => {}).finally(() => process.exit(0));
  });
}

/** Copies the uploads that came with the code to the database, once. */
async function keepLocalFiles(): Promise<void> {
  for (const folder of ['production-sources', 'icc-profiles', ...PUBLIC_UPLOAD_FOLDERS]) {
    const dir = path.join(DATA_DIR, folder);
    if (!fs.existsSync(dir)) continue;
    for (const name of fs.readdirSync(dir)) keepFile(path.join(dir, name));
  }
}

const PUBLIC_UPLOAD_FOLDERS = ['product-images', 'product-models', 'event-banners'];

function signOrderPayload(validated: RecomputedOrderValidation): string {
  const canonicalPayload = JSON.stringify({
    itemsCount: validated.itemsCount,
    basePriceTotal: validated.basePriceTotal,
    designsTotal: validated.designsTotal,
    namesTotal: validated.namesTotal,
    promoCode: validated.promoCode ?? '',
    discountAmount: validated.discountAmount ?? 0,
    totalAmount: validated.totalAmount,
    items: validated.items.map((it) => ({
      id: it.id,
      garment: it.garment,
      quantity: it.quantity,
      unitPrice: it.unitPrice,
    })),
  });

  return crypto
    .createHmac('sha256', PRICING_SIGNING_KEY)
    .update(canonicalPayload)
    .digest('hex')
    .slice(0, 32);
}

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw Object.assign(
      new Error('GEMINI_API_KEY is not configured. Add your API key in Settings > Secrets.'),
      { statusCode: 500 },
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function withRetry<T>(fn: () => Promise<T>, maxAttempts = 2): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient = /429|503|UNAVAILABLE|RESOURCE_EXHAUSTED|timeout/i.test(msg);
      if (!isTransient || attempt === maxAttempts) break;
      await new Promise((r) => setTimeout(r, 700 * attempt));
    }
  }
  throw lastErr;
}

function sanitizeAiSvgOutput(raw: string): string {
  const trimmed = raw.trim();
  const svgStart = trimmed.indexOf('<svg');
  const svgEnd = trimmed.lastIndexOf('</svg>');
  if (svgStart === -1 || svgEnd === -1) {
    throw new Error('AI did not return a valid SVG graphic.');
  }
  let svg = sanitizeSvgPayload(trimmed.slice(svgStart, svgEnd + 6)).sanitized;
  if (!/viewBox\s*=/i.test(svg)) {
    svg = svg.replace('<svg', '<svg viewBox="0 0 512 512"');
  }
  if (!/xmlns\s*=/i.test(svg)) {
    svg = svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  return svg;
}

function extractErrorDetails(err: unknown): { status: number; message: string } {
  if (err && typeof err === 'object' && 'statusCode' in err) {
    const code = Number((err as { statusCode?: number }).statusCode) || 500;
    const msg = err instanceof Error ? err.message : 'AI service error.';
    return { status: code, message: msg };
  }
  const msg = err instanceof Error ? err.message : String(err);
  if (/PERMISSION_DENIED|403/i.test(msg)) {
    return {
      status: 403,
      message: 'Gemini API permission denied. Please check GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (/API_KEY_INVALID|400/i.test(msg) && /key/i.test(msg)) {
    return {
      status: 400,
      message: 'Gemini API key is invalid. Please check GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (/RESOURCE_EXHAUSTED|429/i.test(msg)) {
    return {
      status: 429,
      message: 'Gemini rate limit reached. Please wait a moment and try again.',
    };
  }
  return { status: 500, message: msg || 'Failed to generate AI response.' };
}

async function startServer() {
  await openStore();

  const app = express();
  // Rate limits are per visitor address. Behind a proxy that address is only correct when the
  // number of proxies is known. Cloud Run (which sets K_SERVICE) has one.
  const proxyHops = Number(process.env.TRUST_PROXY_HOPS || (process.env.K_SERVICE ? 1 : 0));
  if (!Number.isInteger(proxyHops) || proxyHops < 0) {
    throw new Error('TRUST_PROXY_HOPS must be a whole number, 0 or more.');
  }
  app.set('trust proxy', proxyHops);
  let warnedAboutProxy = proxyHops > 0;
  app.use((req, _res, next) => {
    if (!warnedAboutProxy && req.headers['x-forwarded-for']) {
      warnedAboutProxy = true;
      console.warn(
        '[proxy] Requests arrive through a proxy but TRUST_PROXY_HOPS is not set, so all visitors may share one rate limit. See .env.example.',
      );
    }
    next();
  });
  app.use(createCompressionMiddleware());
  app.use(express.json({ limit: '24mb' }));

  app.use('/api', waitForSaves);

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      model: 'gemini-helium',
      timezone: 'Asia/Baghdad',
      // "temporary" means orders are lost when the server restarts.
      storage: cloudStore ? `database-${STORE_SPACE}` : process.env.K_SERVICE ? 'temporary' : 'local-file',
    });
  });

  // After a restart, uploaded pictures and models are fetched from the database when first needed.
  for (const folder of PUBLIC_UPLOAD_FOLDERS) {
    app.get(`/api/${folder}/:filename`, async (req: Request, _res: Response, next) => {
      const name = String(req.params.filename);
      // Only names the store uses, so that made-up names can't use up the database quota.
      if (cloudStore && /^[a-zA-Z0-9_-]+\.[a-z0-9]+$/.test(name) && cloudStore.mentions(`/api/${folder}/${name}`)) {
        await fetchFile(path.join(DATA_DIR, folder, name)).catch((err) => {
          console.error('[store] A file could not be fetched:', err instanceof Error ? err.message : err);
        });
      }
      next();
    });
  }

  app.get('/api/catalog', (_req: Request, res: Response) => {
    const store = readStore();
    const overrides = buildGarmentPriceOverrides(store.products);
    const mergedGarments = GARMENT_CATALOG.map((g) => {
      const ov = overrides[g.id];
      return ov ? { ...g, price: ov.price, previousPrice: ov.previousPrice, dealLabel: ov.dealLabel } : g;
    });
    res.json({
      ok: true,
      garments: mergedGarments,
      priceOverrides: overrides,
      colorPresets: GARMENT_COLOR_PRESETS,
      sizeMeasurements: SIZE_MEASUREMENTS,
      promoCodes: store.coupons.filter((c) => c.active),
      totalArtworkCount: 173,
      updatedAt: Date.now(),
    });
  });

  app.post('/api/promo/validate', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as { code?: string; subtotal?: number };
    const subtotal = Math.max(0, Number(body.subtotal) || 0);
    const store = readStore();
    const result = applyPromoDiscount(subtotal, body.code, store.coupons);
    if (!result.valid) {
      res.status(400).json({ ok: false, ...result });
      return;
    }
    res.json({ ok: true, ...result });
  });

  // Server-authoritative live clothing customization price calculation
  app.post('/api/pricing/calculate', (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as {
        garment?: GarmentType;
        color?: GarmentColor;
        size?: GarmentSize;
        layers?: PlacedDesign[];
      };
      const store = readStore();
      const overrides = buildGarmentPriceOverrides(store.products);
      const garment = body.garment ?? 'tshirt';
      const rawBreakdown = calculateGarmentCustomizationPrice({
        garment,
        color: body.color,
        size: body.size,
        layers: Array.isArray(body.layers) ? body.layers : [],
        customizationPricing: store.settings.customizationPricing,
      });
      const ov = overrides[garment];
      const breakdown = ov
        ? {
            ...rawBreakdown,
            basePrice: ov.price,
            unitPrice: Math.round((ov.price + rawBreakdown.customizationTotal) * 100) / 100,
          }
        : rawBreakdown;
      res.json({ ok: true, breakdown });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Unable to calculate customization price.',
      });
    }
  });

  // Server-authoritative checkout validation & HMAC pricing signature
  app.post('/api/orders/validate-checkout', (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as {
        promoCode?: string;
        items?: Array<{
          id?: string;
          quantity?: number;
          config?: {
            garment?: GarmentType;
            color?: GarmentColor;
            size?: GarmentSize;
            layers?: PlacedDesign[];
          };
          garment?: GarmentType;
          color?: GarmentColor;
          size?: GarmentSize;
          layers?: PlacedDesign[];
        }>;
      };

      const rawItems = Array.isArray(body.items) ? body.items : [];
      if (rawItems.length === 0) {
        res.status(400).json({ error: 'Cart is empty. Add at least one product before checkout.' });
        return;
      }

      const store = readStore();
      const activeEvent = resolveActiveStoreEvent(store.events, new Date());
      // Block checkout for any unavailable, hidden, archived, or out-of-stock item
      const requestedByProductId = new Map<string, number>();
      for (const item of rawItems) {
        const garmentId = item.config?.garment ?? item.garment;
        const matched = store.products.find(
          (p) => (item.id && p.id === item.id) || (garmentId && p.garmentType === garmentId),
        );
        if (matched) {
          const check = isProductPurchasable(matched);
          if (!check.purchasable) {
            res.status(400).json({ error: check.reason || `"${matched.title}" is currently unavailable.` });
            return;
          }
          const qty = readOrderQuantity(item.quantity);
          requestedByProductId.set(matched.id, (requestedByProductId.get(matched.id) ?? 0) + qty);
        }
      }
      assertStockAvailable(
        store.products,
        Array.from(requestedByProductId, ([productId, quantity]) => ({ productId, quantity })),
      );
      const discountedProducts = store.products.map((p) => applyEventDiscountToProduct(p, activeEvent));
      const priceOverrides = buildGarmentPriceOverrides(discountedProducts);
      const validated = validateAndRecomputeCartOrder(rawItems, body.promoCode, {
        liveCoupons: store.coupons,
        priceOverrides,
        customizationPricing: store.settings.customizationPricing,
        bulkPricingTiers: store.settings.bulkPricingTiers,
      });
      if (validated.items.length === 0 || validated.totalAmount <= 0) {
        res.status(400).json({ error: 'No valid products found in checkout payload.' });
        return;
      }

      const verificationSignature = signOrderPayload(validated);

      res.json({
        ok: true,
        ...validated,
        verificationSignature,
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Server checkout validation failed.',
      });
    }
  });

  app.get('/api/orders', async (req: Request, res: Response) => {
    const authUser = await verifyFirebaseBearerToken(req);
    if (!authUser) {
      res.status(401).json({ error: 'Authentication required to access order records.' });
      return;
    }

    const store = readStore();
    const isOwnerQuery = req.query.owner === '1';
    if (!authUser.emailVerified) {
      res.status(403).json({ error: 'Verify your email address to view order records.' });
      return;
    }
    const isStoreOwner = isVerifiedStoreOwner(authUser, APP_OWNER_EMAIL);

    if (isOwnerQuery) {
      if (!isStoreOwner) {
        res.status(403).json({ error: 'Owner authorization required.' });
        return;
      }
      res.json({
        ok: true,
        orders: [...store.orders].sort((a, b) => b.createdAt - a.createdAt),
      });
      return;
    }

    const emailFilter =
      typeof req.query.email === 'string' ? req.query.email.trim().toLowerCase() : authUser.email;
    if (emailFilter !== authUser.email && !isStoreOwner) {
      res.status(403).json({ error: 'You may only view orders belonging to your account.' });
      return;
    }

    res.json({
      ok: true,
      orders: store.orders
        .filter((o) => o.customerEmail.toLowerCase() === emailFilter)
        .sort((a, b) => b.createdAt - a.createdAt),
    });
  });

  app.post('/api/orders', createRateLimiter(20, 10 * 60_000), async (req: Request, res: Response) => {
    try {
      const raw = (req.body ?? {}) as Partial<OrderRecord> & {
        cartItems?: Array<
          OrderLineInput & {
            config?: OrderLineInput['config'] & {
              printTechnique?: string;
              manifestId?: string;
              manifestVersion?: string;
            };
          }
        >;
        country?: CountryCode;
        shippingMethod?: ShippingMethod;
      };
      const orderNumber = String(raw.orderNumber ?? '').trim().slice(0, 32);
      const customerName = String(raw.customerName ?? '').trim().slice(0, 80);
      const customerEmail = String(raw.customerEmail ?? '').trim().toLowerCase().slice(0, 160);
      const phone = String(raw.phone ?? '').trim().slice(0, 40);
      const shippingAddress = String(raw.shippingAddress ?? '').trim().slice(0, 240);
      const city = String(raw.city ?? '').trim().slice(0, 80);

      if (!orderNumber || !customerName || !customerEmail || !phone || !shippingAddress || !city) {
        res.status(400).json({ error: 'Invalid or incomplete order payload.' });
        return;
      }

      // No card processor is connected, so a card order could never be paid.
      if (raw.paymentMethod !== 'cash_whatsapp') {
        res.status(400).json({ error: 'Card payment is not available yet. Please choose cash on delivery.' });
        return;
      }
      const country = COD_COUNTRIES.find((c) => c.code === (raw.country ?? 'IQ'));
      if (!country) {
        res.status(400).json({ error: 'Cash on delivery is not available in this country yet.' });
        return;
      }

      // Amounts, summary, order ID and status are all set here, never taken from the browser.
      let quote: ReturnType<typeof quoteOrder>;
      try {
        quote = quoteOrder(
          {
            lines: raw.cartItems ?? [],
            promoCode: raw.promoCode,
            country: country.code,
            shippingMethod: raw.shippingMethod === 'express' ? 'express' : 'standard',
            city,
            governorate:
              typeof (raw as { governorate?: unknown }).governorate === 'string'
                ? String((raw as { governorate?: string }).governorate).trim().slice(0, 80)
                : undefined,
          },
          readStore(),
        );
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to price this order.' });
        return;
      }
      const totalAmount = quote.totalAmount;
      const numberTaken = readStore().orders.some((o) => o.orderNumber === orderNumber);

      const order: OrderRecord = {
        id: `order_${Date.now()}_${crypto.randomBytes(8).toString('hex')}`,
        orderNumber: numberTaken ? `ASC-${crypto.randomInt(1_000_000, 10_000_000)}` : orderNumber,
        customerName,
        customerEmail,
        phone,
        phoneVerified: Boolean(raw.phoneVerified),
        shippingAddress,
        city,
        paymentMethod: 'cash_whatsapp',
        ...(raw.whatsappNotified !== undefined
          ? { whatsappNotified: Boolean(raw.whatsappNotified) }
          : {}),
        itemsSummary: quote.itemsSummary,
        itemsCount: quote.itemsCount,
        basePriceTotal: quote.basePriceTotal,
        designsTotal: quote.designsTotal,
        namesTotal: quote.namesTotal,
        customizationTotal: quote.customizationTotal,
        customizations: quote.customizations,
        pricingBreakdownText: quote.pricingBreakdownText,
        serverVerified: true,
        verificationSignature: signOrderPayload(quote),
        ...(quote.promoCode ? { promoCode: quote.promoCode } : {}),
        ...(quote.discountAmount > 0 ? { discountAmount: quote.discountAmount } : {}),
        shippingUsd: quote.shippingUsd,
        taxUsd: quote.taxUsd,
        totalAmount,
        ...(quote.stockAllocations.length > 0 ? { stockAllocations: quote.stockAllocations } : {}),
        status: 'confirmed',
        createdAt: Date.now(),
      };

      const store = readStore();
      const fxSnap = computeFxSnapshot(store.fxConfig, store.fxCache);
      const currencyAtOrder: 'USD' | 'IQD' =
        (raw as { currencyAtOrder?: string }).currencyAtOrder === 'IQD' ? 'IQD' : 'USD';
      const lockedUsdToIqdRate = fxSnap.effectiveRate;
      const totalIqdAtOrder = convertUsdToIqd(
        totalAmount,
        lockedUsdToIqdRate,
        fxSnap.iqdRoundingStep,
      );
      order.currencyAtOrder = currencyAtOrder;
      order.lockedUsdToIqdRate = lockedUsdToIqdRate;
      order.totalIqdAtOrder = totalIqdAtOrder;
      order.rateSource = fxSnap.source;

      // Freeze immutable 3D customization snapshot, original design assets & auto-queue production bundles
      if (Array.isArray(raw.cartItems) && raw.cartItems.length > 0) {
        const authUser = await verifyFirebaseBearerToken(req).catch(() => null);
        const transientArtworkByLayerId: Record<string, TransientLayerArtwork> = {};
        const orderAssets: OrderDesignAssetRecord[] = [];
        const assetByUserDesignId = new Map<string, { asset: OrderDesignAssetRecord; dataUrl: string }>();
        const assetBySha256 = new Map<string, OrderDesignAssetRecord>();

        const snapItems: OrderSnapshotItem[] = [];
        let customIdx = 0;

        for (let idx = 0; idx < raw.cartItems.length; idx++) {
          const ci = raw.cartItems[idx] as OrderLineInput & {
            productTitle?: string;
            model3dUrl?: string;
          };
          const cfg = ci.config ?? {};
          const rawLayers = Array.isArray(cfg.layers) ? cfg.layers.slice(0, 12) : [];
          if (!ci.config || rawLayers.length === 0) continue;

          const gType: GarmentType = cfg.garment ?? 'tshirt';
          const manifest =
            store.garmentManifests.find((m) => m.garmentType === gType && m.status === 'published') ??
            store.garmentManifests.find((m) => m.garmentType === gType);
          const matchedProduct =
            (ci.productId ? store.products.find((p) => p.id === ci.productId) : undefined) ??
            store.products.find((p) => p.garmentType === gType);
          const quotedStudioItem = quote.items[customIdx];
          customIdx += 1;

          const garmentColor: GarmentColor = cfg.color === 'white' ? 'white' : 'black';
          const fabricToneHex =
            typeof cfg.fabricToneHex === 'string' && /^#[0-9a-fA-F]{6}$/.test(cfg.fabricToneHex.trim())
              ? cfg.fabricToneHex.trim().toUpperCase()
              : undefined;
          const colorLabel = getToneLabel(fabricToneHex, garmentColor);

          const layers: OrderSnapshotLayer[] = [];
          for (let layerIdx = 0; layerIdx < rawLayers.length; layerIdx++) {
            const l = rawLayers[layerIdx];
            const layerId = String(l.id || `layer_${idx}_${layerIdx}_${crypto.randomBytes(2).toString('hex')}`);
            const rawLayer = l as unknown as Record<string, unknown>;
            const side =
              l.side === 'back' || l.side === 'left_sleeve' || l.side === 'right_sleeve'
                ? l.side
                : 'front';
            const kind: LayerKind =
              l.kind === 'custom_name' ||
              l.kind === 'jersey_number' ||
              l.kind === 'jersey_club_country'
                ? l.kind
                : 'design';
            const scaleNum = Number(l.scale);
            const safeScale = Number.isFinite(scaleNum)
              ? Math.round(Math.min(2.0, Math.max(0.2, scaleNum)) * 1000) / 1000
              : 0.85;
            const resolvedTier = resolveEffectiveLayerTier({
              kind,
              sizeTier: l.sizeTier,
              scale: safeScale,
            });
            const printSizeCategory = getPrintSizeCategory(resolvedTier, safeScale);

            const rawDataUrl = typeof rawLayer.dataUrl === 'string' ? rawLayer.dataUrl : undefined;
            const rawSvgText = typeof rawLayer.svgText === 'string' ? rawLayer.svgText : undefined;
            const rawUserDesignId =
              typeof rawLayer.userDesignId === 'string' && /^[a-zA-Z0-9_-]{3,80}$/.test(rawLayer.userDesignId)
                ? rawLayer.userDesignId
                : typeof l.designId === 'string' && l.designId.startsWith('my-design-')
                  ? l.designId.replace(/^my-design-/, '').replace(/-(black|white)$/, '')
                  : undefined;
            const rawOriginalFileName =
              typeof rawLayer.originalFileName === 'string'
                ? rawLayer.originalFileName.slice(0, 140)
                : undefined;
            const rawSourceType =
              rawLayer.artworkSourceType === 'uploaded' ||
              rawLayer.artworkSourceType === 'ai_svg' ||
              rawLayer.artworkSourceType === 'custom_text' ||
              rawLayer.artworkSourceType === 'jersey_kit' ||
              rawLayer.artworkSourceType === 'library'
                ? rawLayer.artworkSourceType
                : rawUserDesignId
                  ? 'uploaded'
                  : kind === 'jersey_number' || kind === 'jersey_club_country'
                    ? 'jersey_kit'
                    : kind === 'custom_name'
                      ? 'custom_text'
                      : rawSvgText
                        ? 'ai_svg'
                        : 'library';

            let savedAsset: OrderDesignAssetRecord | undefined;
            let productionDataUrl = rawDataUrl;
            let productionSvgText = rawSvgText;

            // 1. If layer comes from customer's private My Designs, copy exact untouched bytes immutably
            if (rawUserDesignId && authUser?.uid) {
              const cached = assetByUserDesignId.get(rawUserDesignId);
              if (cached) {
                savedAsset = cached.asset;
                productionDataUrl = cached.dataUrl;
              } else {
                const snapRes = await snapshotOrderAssetFromUserDesign({
                  orderId: order.id,
                  uid: authUser.uid,
                  userDesignId: rawUserDesignId,
                  originalFileName: rawOriginalFileName,
                });
                if (snapRes) {
                  savedAsset = snapRes.asset;
                  productionDataUrl = snapRes.dataUrl;
                  assetByUserDesignId.set(rawUserDesignId, snapRes);
                  assetBySha256.set(snapRes.asset.sha256, snapRes.asset);
                  orderAssets.push(snapRes.asset);
                }
              }
            }

            // 2. Persist immutable copy of uploaded image, AI SVG, or custom artwork if not already stored
            if (!savedAsset && rawSvgText && (rawSourceType === 'ai_svg' || rawSourceType === 'uploaded')) {
              const svgSnap = snapshotOrderAssetFromSvg({
                orderId: order.id,
                svgText: rawSvgText,
                sourceType: rawSourceType === 'uploaded' ? 'uploaded' : 'ai_svg',
                originalFileName: rawOriginalFileName || `${String(l.label || 'design').slice(0, 48)}.svg`,
                userDesignId: rawUserDesignId,
              });
              if (svgSnap) {
                const existing = assetBySha256.get(svgSnap.asset.sha256);
                savedAsset = existing ?? svgSnap.asset;
                if (!existing) {
                  assetBySha256.set(svgSnap.asset.sha256, svgSnap.asset);
                  orderAssets.push(svgSnap.asset);
                }
                productionSvgText = svgSnap.svgText;
                productionDataUrl = svgSnap.dataUrl;
              }
            } else if (
              !savedAsset &&
              rawDataUrl &&
              (rawSourceType === 'uploaded' ||
                rawSourceType === 'ai_svg' ||
                rawSourceType === 'custom_text' ||
                rawSourceType === 'jersey_kit')
            ) {
              const dataSnap = await snapshotOrderAssetFromDataUrl({
                orderId: order.id,
                dataUrl: rawDataUrl,
                sourceType:
                  rawSourceType === 'uploaded'
                    ? 'uploaded'
                    : rawSourceType === 'ai_svg'
                      ? 'ai_svg'
                      : 'custom_text',
                originalFileName:
                  rawOriginalFileName ||
                  `${String(l.label || l.customText || 'design').slice(0, 48)}.png`,
                userDesignId: rawUserDesignId,
              });
              if (dataSnap) {
                const existing = assetBySha256.get(dataSnap.asset.sha256);
                savedAsset = existing ?? dataSnap.asset;
                if (!existing) {
                  assetBySha256.set(dataSnap.asset.sha256, dataSnap.asset);
                  orderAssets.push(dataSnap.asset);
                }
                productionDataUrl = dataSnap.dataUrl;
                if (dataSnap.svgText) productionSvgText = dataSnap.svgText;
              }
            }

            transientArtworkByLayerId[layerId] = {
              ...(productionDataUrl ? { dataUrl: productionDataUrl } : {}),
              ...(productionSvgText ? { svgText: productionSvgText } : {}),
              ...(typeof rawLayer.mirrored === 'boolean' ? { mirrored: rawLayer.mirrored } : {}),
              ...(typeof l.customText === 'string' ? { customText: l.customText.slice(0, 120) } : {}),
              ...(typeof rawLayer.textColor === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(rawLayer.textColor)
                ? { textColor: rawLayer.textColor }
                : {}),
            };

            const bgMode: BgRemovalMode | undefined =
              l.bgMode === 'edge' || l.bgMode === 'white' || l.bgMode === 'dark'
                ? l.bgMode
                : undefined;

            layers.push({
              id: layerId,
              ...(typeof l.designId === 'string' && l.designId.trim()
                ? { designId: l.designId.trim().slice(0, 120) }
                : {}),
              side,
              label: String(l.label || l.customText || l.designId || 'Artwork').slice(0, 80),
              kind,
              sizeTier: resolvedTier,
              printSizeCategory,
              ...(typeof l.customText === 'string' && l.customText.trim()
                ? { customText: l.customText.trim().slice(0, 120) }
                : {}),
              ...(typeof rawLayer.textColor === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(rawLayer.textColor)
                ? { textColor: rawLayer.textColor }
                : {}),
              x: Number.isFinite(Number(l.x)) ? Math.round(Number(l.x) * 1000) / 1000 : 0,
              y: Number.isFinite(Number(l.y)) ? Math.round(Number(l.y) * 1000) / 1000 : 0,
              scale: safeScale,
              rotation: Number.isFinite(Number(l.rotation))
                ? Math.round(Number(l.rotation) * 100) / 100
                : 0,
              opacity:
                typeof l.opacity === 'number' && Number.isFinite(l.opacity)
                  ? Math.max(0.1, Math.min(1, l.opacity))
                  : 1,
              visible: l.visible !== false,
              removeBg: typeof l.removeBg === 'boolean' ? l.removeBg : true,
              ...(bgMode ? { bgMode } : {}),
              ...(typeof l.bgTolerance === 'number' && Number.isFinite(l.bgTolerance)
                ? { bgTolerance: Math.max(10, Math.min(95, Math.round(l.bgTolerance))) }
                : {}),
              artworkSourceType: rawSourceType,
              ...(savedAsset ? { assetId: savedAsset.assetId } : {}),
              ...(savedAsset?.originalFileName
                ? { originalFileName: savedAsset.originalFileName }
                : rawOriginalFileName
                  ? { originalFileName: rawOriginalFileName }
                  : {}),
              ...(rawUserDesignId ? { userDesignId: rawUserDesignId } : {}),
              layerOrder: layerIdx,
            });
          }

          snapItems.push({
            id: String(ci.id || `item_${idx + 1}`),
            ...(matchedProduct?.id || ci.productId
              ? { productId: String(ci.productId || matchedProduct?.id).slice(0, 80) }
              : {}),
            productTitle: String(
              ci.productTitle ||
                matchedProduct?.title ||
                quotedStudioItem?.garmentLabel ||
                GARMENT_CATALOG.find((g) => g.id === gType)?.label ||
                gType,
            ).slice(0, 120),
            garment: gType,
            ...(ci.model3dUrl || matchedProduct?.model3dUrl || manifest?.glbUrl
              ? {
                  model3dUrl: String(
                    ci.model3dUrl || matchedProduct?.model3dUrl || manifest?.glbUrl,
                  ).slice(0, 260),
                }
              : {}),
            size: (cfg.size ?? 'M') as GarmentSize,
            color: garmentColor,
            ...(fabricToneHex ? { fabricToneHex } : {}),
            colorLabel,
            printTechnique: String(cfg.printTechnique || 'dtg').slice(0, 32),
            manifestId: String(cfg.manifestId || manifest?.id || `manifest_${gType}_v1`).slice(0, 64),
            manifestVersion: String(cfg.manifestVersion || manifest?.version || '1.0.0').slice(0, 24),
            quantity: Math.max(1, Math.min(MAX_ITEM_QUANTITY, Math.round(Number(ci.quantity) || 1))),
            ...(quotedStudioItem
              ? {
                  unitPrice: quotedStudioItem.unitPrice,
                  basePrice: quotedStudioItem.basePrice,
                  customizationTotal: quotedStudioItem.customizationTotal,
                }
              : {}),
            layers,
          });
        }

        if (snapItems.length > 0) {
          order.customizationSnapshot = {
            manifestIds: Array.from(new Set(snapItems.map((si) => si.manifestId))),
            printTechniques: Array.from(new Set(snapItems.map((si) => si.printTechnique))),
            itemCountWithCustomPrint: snapItems.length,
            capturedAt: Date.now(),
            items: snapItems,
            ...(orderAssets.length > 0 ? { assets: orderAssets } : {}),
          };
          const jobIds = enqueueOrderProductionJobs(order, store, transientArtworkByLayerId);
          // An order whose artwork wasn't saved can't be printed, so it isn't accepted.
          await filesSaved();
          if (jobIds.length > 0) {
            order.productionJobIds = jobIds;
          }
        }
      }

      // Re-read after awaiting artwork saves so concurrent orders can't oversell the last units.
      const freshStore = readStore();
      try {
        freshStore.products = adjustProductStock(
          freshStore.products,
          order.stockAllocations,
          'deduct',
        );
      } catch (err) {
        res.status(409).json({
          error: err instanceof Error ? err.message : 'Not enough stock left to complete this order.',
        });
        return;
      }
      if (order.productionJobIds && order.productionJobIds.length > 0) {
        const newJobIdSet = new Set(order.productionJobIds);
        const existingIds = new Set(freshStore.productionJobs.map((j) => j.id));
        const addedJobs = store.productionJobs.filter(
          (j) => newJobIdSet.has(j.id) && !existingIds.has(j.id),
        );
        freshStore.productionJobs = [...addedJobs, ...freshStore.productionJobs];
      }
      freshStore.orders = [order, ...freshStore.orders];
      freshStore.orderMeta[order.id] = {
        orderId: order.id,
        marketplaceStatus: 'order_placed',
        timeline: [
          {
            status: 'order_placed',
            label: ORDER_STATUS_LABELS.order_placed,
            timestamp: order.createdAt,
            note: 'Cash on delivery order placed — pending courier confirmation.',
          },
        ],
        paymentState: 'pending_cod',
        estimatedDelivery: quote.estimatedDelivery || '3–7 business days after confirmation',
        stockRestored: false,
      };
      if (order.promoCode) {
        freshStore.coupons = freshStore.coupons.map((c) =>
          c.code.toUpperCase() === order.promoCode!.toUpperCase()
            ? { ...c, usedCount: (c.usedCount ?? 0) + 1 }
            : c,
        );
      }
      writeStore(freshStore);
      startProductionJobs(order.productionJobIds ?? [], readStore, writeStore);
      res.status(201).json({
        ok: true,
        order,
        orderMeta: freshStore.orderMeta[order.id],
        productionJobIds: order.productionJobIds ?? [],
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Unable to save order.',
      });
    }
  });

  app.patch('/api/orders/:id/status', async (req: Request, res: Response) => {
    const authUser = await verifyFirebaseBearerToken(req);
    if (!authUser) {
      res.status(401).json({ error: 'Authentication required to update order status.' });
      return;
    }
    if (!isVerifiedStoreOwner(authUser, APP_OWNER_EMAIL)) {
      res.status(403).json({ error: 'Owner authorization required.' });
      return;
    }

    const orderId = String(req.params.id || '').trim();
    const body = (req.body ?? {}) as {
      status?: string;
      carrier?: string;
      trackingNumber?: string;
      estimatedDelivery?: string;
      note?: string;
    };
    const rawStatus = String(body.status || '');
    const isMarketplaceStatus = ORDER_STATUS_SEQUENCE.includes(rawStatus as MarketplaceOrderStatus) ||
      rawStatus === 'cancelled' ||
      rawStatus === 'return_requested';
    const legacyStatus: OrderStatus | null =
      rawStatus === 'confirmed' || rawStatus === 'in_production' || rawStatus === 'shipped'
        ? rawStatus
        : isMarketplaceStatus
          ? rawStatus === 'delivered' || rawStatus === 'shipped' || rawStatus === 'out_for_delivery'
            ? 'shipped'
            : rawStatus === 'processing' || rawStatus === 'packed'
              ? 'in_production'
              : 'confirmed'
          : null;
    if (!orderId || !legacyStatus) {
      res.status(400).json({ error: 'Valid order ID and status are required.' });
      return;
    }
    const store = readStore();
    const idx = store.orders.findIndex((o) => o.id === orderId);
    if (idx === -1) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    const mpStatus: MarketplaceOrderStatus = isMarketplaceStatus
      ? (rawStatus as MarketplaceOrderStatus)
      : legacyStatus === 'shipped'
        ? 'shipped'
        : legacyStatus === 'in_production'
          ? 'processing'
          : 'order_placed';
    const meta = store.orderMeta[orderId] ?? {
      orderId,
      marketplaceStatus: mpStatus,
      timeline: [],
      paymentState:
        store.orders[idx].paymentMethod === 'cash_whatsapp'
          ? ('pending_cod' as const)
          : ('pending_provider_verification' as const),
    };
    try {
      assertReadyForStatus({
        order: store.orders[idx],
        // A brand new record above already carries the requested status.
        meta: store.orderMeta[orderId] ?? { ...meta, marketplaceStatus: 'order_placed' },
        jobs: store.productionJobs,
        nextStatus: mpStatus,
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Complete the quality check before packing.',
      });
      return;
    }
    store.orders[idx] = { ...store.orders[idx], status: legacyStatus };
    const prevStatus = meta.marketplaceStatus;
    if (mpStatus === 'cancelled' && !meta.stockRestored && store.orders[idx].stockAllocations?.length) {
      store.products = adjustProductStock(store.products, store.orders[idx].stockAllocations, 'restore');
      meta.stockRestored = true;
    } else if (
      prevStatus === 'cancelled' &&
      mpStatus !== 'cancelled' &&
      meta.stockRestored &&
      store.orders[idx].stockAllocations?.length
    ) {
      try {
        store.products = adjustProductStock(store.products, store.orders[idx].stockAllocations, 'deduct');
        meta.stockRestored = false;
      } catch (err) {
        res.status(409).json({
          error: err instanceof Error ? err.message : 'Not enough stock left to reopen this order.',
        });
        return;
      }
    }
    meta.marketplaceStatus = mpStatus;
    if (mpStatus === 'payment_confirmed') meta.paymentState = 'confirmed';
    if (body.carrier) meta.carrier = String(body.carrier).slice(0, 60);
    if (body.trackingNumber) meta.trackingNumber = String(body.trackingNumber).slice(0, 80);
    if (body.estimatedDelivery) meta.estimatedDelivery = String(body.estimatedDelivery).slice(0, 80);
    meta.timeline.push({
      status: mpStatus,
      label: ORDER_STATUS_LABELS[mpStatus] ?? rawStatus,
      timestamp: Date.now(),
      ...(body.note ? { note: String(body.note).slice(0, 200) } : {}),
    });
    store.orderMeta[orderId] = meta;
    writeStore(store);
    res.json({ ok: true, order: store.orders[idx], orderMeta: meta });
  });

  app.get('/api/orders/track/:orderNumber', (req: Request, res: Response) => {
    const targetNum = String(req.params.orderNumber || '').trim().toUpperCase();
    if (!targetNum) {
      res.status(400).json({ error: 'Order number is required.' });
      return;
    }
    const store = readStore();
    const found = store.orders.find((o) => o.orderNumber.toUpperCase() === targetNum);
    if (!found) {
      res.status(404).json({ error: `Order ${targetNum} not found.` });
      return;
    }
    res.json({
      ok: true,
      order: {
        id: found.id,
        orderNumber: found.orderNumber,
        status: found.status,
        customerName: found.customerName,
        city: found.city,
        paymentMethod: found.paymentMethod,
        itemsCount: found.itemsCount,
        itemsSummary: found.itemsSummary,
        promoCode: found.promoCode,
        discountAmount: found.discountAmount,
        totalAmount: found.totalAmount,
        createdAt: found.createdAt,
      },
    });
  });

  app.get('/api/looks', (req: Request, res: Response) => {
    const email =
      typeof req.query.email === 'string' ? req.query.email.trim().toLowerCase() : '';
    const store = readStore();
    const filtered = email
      ? store.looks.filter(
          (l) => !l.ownerEmail || l.ownerEmail.toLowerCase() === email,
        )
      : store.looks.filter((l) => !l.ownerEmail);
    res.json({
      ok: true,
      looks: filtered.sort((a, b) => b.createdAt - a.createdAt),
    });
  });

  app.post('/api/looks', (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as Partial<SavedLookRecord>;
      const garment: GarmentType =
        typeof body.garment === 'string' && VALID_GARMENT_TYPES.includes(body.garment as GarmentType)
          ? (body.garment as GarmentType)
          : 'tshirt';
      const size: GarmentSize =
        typeof body.size === 'string' && APPAREL_SIZES.includes(body.size as GarmentSize)
          ? (body.size as GarmentSize)
          : 'M';
      const color: GarmentColor = body.color === 'white' ? 'white' : 'black';
      const name = String(body.name ?? 'Custom 3D Look').trim().slice(0, 60) || 'Custom 3D Look';
      const layers = sanitizeLayersForGarment(
        garment,
        Array.isArray(body.layers) ? body.layers.slice(0, 20) : [],
      );
      const rawThumb = typeof body.thumbnailDataUrl === 'string' ? body.thumbnailDataUrl : '';
      const thumbnailDataUrl = rawThumb.length <= 1_500_000 ? rawThumb : '';

      const look: SavedLookRecord = {
        id: `look_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        name,
        garment,
        color,
        ...(typeof body.fabricToneHex === 'string' && /^#[0-9a-fA-F]{6}$/.test(body.fabricToneHex)
          ? { fabricToneHex: body.fabricToneHex }
          : {}),
        size,
        layers,
        thumbnailDataUrl,
        ...(body.ownerUid ? { ownerUid: String(body.ownerUid).slice(0, 128) } : {}),
        ...(body.ownerEmail
          ? { ownerEmail: String(body.ownerEmail).trim().toLowerCase().slice(0, 160) }
          : {}),
        createdAt: Date.now(),
      };

      const store = readStore();
      store.looks = [look, ...store.looks].slice(0, 100);
      writeStore(store);
      res.status(201).json({ ok: true, look });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Unable to save studio look.',
      });
    }
  });

  app.delete('/api/looks/:id', async (req: Request, res: Response) => {
    const id = String(req.params.id || '').trim();
    if (!id) {
      res.status(400).json({ error: 'Look ID is required.' });
      return;
    }
    const target = readStore().looks.find((l) => l.id === id);
    if (!target) {
      res.json({ ok: true });
      return;
    }
    if (target.ownerUid || target.ownerEmail) {
      const authUser = await verifyFirebaseBearerToken(req);
      if (!authUser) {
        res.status(401).json({ error: 'Authentication required to delete saved look.' });
        return;
      }
      const isLookOwner =
        isVerifiedStoreOwner(authUser, APP_OWNER_EMAIL) ||
        (target.ownerUid && target.ownerUid === authUser.uid) ||
        (authUser.emailVerified && target.ownerEmail && target.ownerEmail.toLowerCase() === authUser.email);
      if (!isLookOwner) {
        res.status(403).json({ error: 'Not authorized to delete this saved look.' });
        return;
      }
    }
    // Read again: orders may have been saved while the token was being checked.
    const store = readStore();
    store.looks = store.looks.filter((l) => l.id !== id);
    writeStore(store);
    res.json({ ok: true });
  });

  app.get('/api/messages', async (req: Request, res: Response) => {
    const authUser = await verifyFirebaseBearerToken(req);
    if (!authUser) {
      res.status(401).json({ error: 'Authentication required to read messages.' });
      return;
    }
    const store = readStore();
    const isStoreOwner = isVerifiedStoreOwner(authUser, APP_OWNER_EMAIL);
    const filtered = isStoreOwner
      ? store.messages
      : store.messages.filter(
          (m) =>
            (authUser.emailVerified && m.senderEmail.toLowerCase() === authUser.email) ||
            (m.senderUid && m.senderUid === authUser.uid),
        );
    res.json({
      ok: true,
      messages: [...filtered].sort((a, b) => b.createdAt - a.createdAt),
    });
  });

  app.post('/api/messages', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Partial<OwnerMessage>;
    const senderEmail = String(body.senderEmail ?? '').trim().toLowerCase().slice(0, 160);
    const senderName = String(body.senderName ?? '').trim().slice(0, 80);
    const messageText = String(body.message ?? '').trim().slice(0, 1000);
    if (!senderEmail || !senderName || !messageText) {
      res.status(400).json({ error: 'Name, email, and message are required.' });
      return;
    }
    const msg: OwnerMessage = {
      id: `msg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      senderEmail,
      senderName,
      ...(body.senderUid ? { senderUid: String(body.senderUid).slice(0, 128) } : {}),
      message: messageText,
      status: 'sent',
      createdAt: Date.now(),
    };
    const store = readStore();
    store.messages = [msg, ...store.messages].slice(0, 250);
    writeStore(store);
    res.status(201).json({ ok: true, message: msg });
  });

  // Covers every AI route, here and in marketplaceRoutes.ts.
  app.use('/api/ai', createAiLimiter({ readStore, writeStore }));

  // 1. AI Custom Streetwear Print Forge
  app.post('/api/ai/generate-print', async (req: Request, res: Response) => {
    try {
      const { prompt, color, garment, finish } = req.body as {
        prompt?: string;
        color?: 'black' | 'white';
        garment?: string;
        finish?: 'metallic' | 'embossed' | 'satin';
      };

      const cleanPrompt = String(prompt ?? '').trim().slice(0, 500);
      if (!cleanPrompt) {
        res.status(400).json({ error: 'Please describe the graphic print you want to create.' });
        return;
      }

      const clothColor: 'black' | 'white' = color === 'white' ? 'white' : 'black';
      const targetGarment: GarmentType =
        typeof garment === 'string' && VALID_GARMENT_TYPES.includes(garment as GarmentType)
          ? (garment as GarmentType)
          : 'tshirt';
      const requestedFinish: 'metallic' | 'embossed' | 'satin' =
        finish === 'embossed' || finish === 'satin' ? finish : 'metallic';

      const ai = createGeminiClient();

      const paletteDirection =
        clothColor === 'black'
          ? 'Designed for DARK / NAVY BLACK cloth: use luminous neon violet (#E879F9 -> #A855F7 -> #7E22CE), electric lilac (#C084FC), deep indigo (#312E81), and crisp lavender-white (#F3F1FF) accents with transparent background. Avoid dark fills that vanish on black.'
          : 'Designed for WHITE optical cloth: use deep midnight navy (#060A1F -> #121A44), vivid electric purple (#9333EA -> #A855F7), indigo-slate (#312E81), and crisp obsidian (#0B1130) accents with transparent background. Avoid pure white outer areas that vanish on white.';

      const interaction = await withRetry(() =>
        ai.interactions.create({
          model: 'gemini-helium',
          store: false,
          system_instruction: `You are the Creative Graphic Director at Ascent Shop, a luxury clothing-only atelier themed in deep navy blue and neon purple.
Return strictly valid JSON ONLY (no markdown fences) with keys: title, finish, suggestedScale, suggestedRotation, styleNotes, svgMarkup.
Rules for svgMarkup:
- Valid standalone <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">...</svg> artwork with transparent background (NO full-canvas background <rect>).
- Center composition cleanly inside x: 48..464, y: 48..464 so it sits naturally in 3D.
- Use <defs> with rich <linearGradient> or <radialGradient> stops, bold geometric frames, intricate linework, emblem silhouettes, botanical or celestial accents, and sharp display lettering if text fits the prompt.
- ${paletteDirection}
- Produce clean, valid XML SVG with balanced double quotes and no scripts or external image URLs.
- finish must be one of: metallic, embossed, satin. suggestedScale between 0.75 and 1.15. suggestedRotation between -12 and 12.`,
          input: `Create a high-craft luxury clothing graphic print for a ${clothColor} ${targetGarment} featuring a ${requestedFinish} finish. User concept: "${cleanPrompt}".`,
        }),
      );

      const rawOutput = interactionText(interaction);
      const jsonMatch = rawOutput.match(/\{[\s\S]*\}/);
      const rawJson = (jsonMatch ? jsonMatch[0] : rawOutput).trim();
      if (!rawJson) {
        throw new Error('Gemini returned an empty response.');
      }

      const parsed = JSON.parse(rawJson) as {
        title?: string;
        finish?: string;
        suggestedScale?: number;
        suggestedRotation?: number;
        styleNotes?: string;
        svgMarkup?: string;
      };

      const sanitizedSvg = sanitizeAiSvgOutput(parsed.svgMarkup ?? '');
      const normalizedFinish: 'metallic' | 'embossed' | 'satin' =
        parsed.finish === 'embossed' || parsed.finish === 'satin'
          ? parsed.finish
          : 'metallic';

      res.json({
        title: (parsed.title || 'Atelier AI Print').slice(0, 32),
        finish: normalizedFinish,
        suggestedScale: Math.min(1.25, Math.max(0.65, Number(parsed.suggestedScale) || 0.92)),
        suggestedRotation: Math.min(25, Math.max(-25, Number(parsed.suggestedRotation) || 0)),
        styleNotes: parsed.styleNotes || 'Custom AI-forged streetwear graphic.',
        svgMarkup: sanitizedSvg,
        edition: clothColor,
      });
    } catch (err) {
      const { status, message } = extractErrorDetails(err);
      res.status(status).json({ error: message });
    }
  });

  // 2. AI Lookbook Stylist
  app.post('/api/ai/stylist', async (req: Request, res: Response) => {
    try {
      const { prompt, currentConfig, availableDesigns } = req.body as {
        prompt?: string;
        currentConfig?: {
          garment?: string;
          color?: string;
          size?: string;
        };
        availableDesigns?: Array<{
          id: string;
          name: string;
          edition: 'black' | 'white';
          category: string;
        }>;
      };

      const cleanPrompt = String(prompt ?? '').trim().slice(0, 500);
      if (!cleanPrompt) {
        res.status(400).json({ error: 'Please ask the AI Stylist for a look or styling direction.' });
        return;
      }

      const designsList = Array.isArray(availableDesigns) ? availableDesigns : [];
      const blackDesigns = designsList.filter((d) => d.edition === 'black');
      const whiteDesigns = designsList.filter((d) => d.edition === 'white');

      const ai = createGeminiClient();

      // The browser sends this list, so its size is capped: long input costs more.
      const listDesigns = (designs: typeof designsList) =>
        designs.slice(0, 80).map((d) => `- ${d.id} (${d.name}, ${d.category})`.slice(0, 160)).join('\n');
      const designCatalogText = [
        'DARK FABRIC INK SET (only use when color="black"):',
        listDesigns(blackDesigns),
        '',
        'LIGHT FABRIC INK SET (only use when color="white"):',
        listDesigns(whiteDesigns),
      ].join('\n');

      const interaction = await withRetry(() =>
        ai.interactions.create({
          model: 'gemini-helium',
          store: false,
          system_instruction: `You are the Head Clothing Atelier Stylist for Ascent Shop (clothing-only luxury apparel studio).
Return strictly valid JSON ONLY (no markdown fences) with keys: headline (string), reply (string), recommendedLook ({ garment, color, size, frontDesignId, backDesignId, frontScale, backScale }).
Catalog rules (STRICT):
- Valid garments ONLY (all sizes XS..XXL):
  * Tops: "tshirt", "tank_top", "polo", "longsleeve", "shirt", "sweatshirt", "sweater", "football_jersey", "basketball_jersey", "soccer_jersey"
  * Outerwear: "hoodie", "zip_hoodie", "jacket", "varsity_jacket", "puffer_jacket", "fleece", "cardigan", "overcoat"
  * Bottoms: "jeans", "cargo_pants", "pant", "joggers", "sweatpants", "shorts"
  * Dresses & Skirts: "dress", "skirt"
- Valid colors: "black" | "white"
- Jersey kit rule: "football_jersey", "basketball_jersey", and "soccer_jersey" use Player Name, Number, and Club/Country only (set frontDesignId and backDesignId to "").
- Color lock rule: If color is "black", frontDesignId and backDesignId MUST come from DARK FABRIC INK SET. If color is "white", they MUST come from LIGHT FABRIC INK SET.
- Keep reply warm, editorial, and concise (2-3 sentences).`,
          input: `Current studio selection: ${JSON.stringify(currentConfig ?? {}).slice(0, 300)}.
User styling request: "${cleanPrompt}"

Choose the ideal product, color edition, size, and matching design IDs strictly from the catalog below:
${designCatalogText}`,
        }),
      );

      const rawOutput = interactionText(interaction);
      const jsonMatch = rawOutput.match(/\{[\s\S]*\}/);
      const rawJson = (jsonMatch ? jsonMatch[0] : rawOutput).trim();
      if (!rawJson) {
        throw new Error('Gemini Stylist returned an empty response.');
      }

      const parsed = JSON.parse(rawJson) as {
        headline?: string;
        reply?: string;
        recommendedLook?: {
          garment?: string;
          color?: string;
          size?: string;
          frontDesignId?: string;
          backDesignId?: string;
          frontScale?: number;
          backScale?: number;
        };
      };

      const look = parsed.recommendedLook ?? {};
      const validGarment: GarmentType = VALID_GARMENT_TYPES.includes(look.garment as GarmentType)
        ? (look.garment as GarmentType)
        : 'tshirt';
      const validColor = look.color === 'white' ? 'white' : 'black';
      const validSizes = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
      const validSize = validSizes.includes(look.size ?? '')
        ? (look.size as string)
        : 'M';

      const isJerseyKit = isJerseyOnlyGarment(validGarment);
      const pool = validColor === 'black' ? blackDesigns : whiteDesigns;
      const frontMatch = isJerseyKit
        ? null
        : pool.find((d) => d.id === look.frontDesignId) ?? pool[0];
      const backMatch = isJerseyKit
        ? null
        : look.backDesignId
          ? pool.find((d) => d.id === look.backDesignId) ?? null
          : null;

      res.json({
        headline: parsed.headline || 'Curated Atelier Look',
        reply: parsed.reply || 'Here is a balanced look sculpted for your selected item.',
        recommendedLook: {
          garment: validGarment,
          color: validColor,
          size: validSize,
          frontDesignId: frontMatch ? frontMatch.id : '',
          backDesignId: backMatch ? backMatch.id : '',
          frontScale: Math.min(1.35, Math.max(0.65, Number(look.frontScale) || 0.92)),
          backScale: Math.min(1.35, Math.max(0.65, Number(look.backScale) || 0.88)),
        },
      });
    } catch (err) {
      const { status, message } = extractErrorDetails(err);
      res.status(status).json({ error: message });
    }
  });

  // Register expanded marketplace REST & AI Interactions endpoints
  registerMarketplaceRoutes({
    app,
    readStore,
    writeStore,
    verifyBearer: verifyFirebaseBearerToken,
    createGeminiClient,
    extractErrorDetails,
  });

  // Private per-account My Designs image storage & thumbnail routes (401 when signed out)
  registerUserDesignRoutes({
    app,
    verifyBearer: verifyFirebaseBearerToken,
    uploadLimiter: createRateLimiter(30, 60_000),
  });

  const staticCacheHeaders = (res: Response, filePath: string) => {
    res.setHeader('Cache-Control', getStaticCacheControl(filePath));
  };

  // Serve MediaPipe WASM runtime in dev & prod so Live Body AR never hits SPA index.html
  const mediapipeWasmDir = path.resolve(process.cwd(), 'node_modules', '@mediapipe', 'tasks-vision', 'wasm');
  if (fs.existsSync(mediapipeWasmDir)) {
    app.use('/mediapipe-wasm', express.static(mediapipeWasmDir, { fallthrough: false, setHeaders: staticCacheHeaders }));
  }

  if (!IS_PROD) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir, { setHeaders: staticCacheHeaders }));
    // Not copied into dist/, see vite.config.ts.
    app.use(express.static(path.resolve(process.cwd(), 'public'), { setHeaders: staticCacheHeaders }));
    app.use('/src/assets', express.static(path.resolve(process.cwd(), 'src', 'assets'), { setHeaders: staticCacheHeaders }));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.setHeader('Cache-Control', getStaticCacheControl(indexFile));
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  // Background FX refresh helper (runs safely on boot & interval)
  const refreshFxRatesQuietly = async () => {
    try {
      const result = await fetchLiveUsdToIqdRate();
      const store = readStore();
      store.fxCache = {
        ...store.fxCache,
        provider: result.provider,
        lastAttemptAt: Date.now(),
        ...(result.ok && result.rate
          ? { liveOfficialRate: result.rate, lastUpdatedAt: Date.now(), lastError: undefined }
          : { lastError: result.error }),
      };
      writeStore(store, { lazy: true });
    } catch {
      // Non-fatal: fallback rate remains active
    }
  };
  void refreshFxRatesQuietly();
  // A failed background check must not stop the server.
  const logErrors = (task: () => void) => {
    try {
      task();
    } catch (err) {
      console.error('[background]', err);
    }
  };
  setInterval(() => logErrors(() => {
    const store = readStore();
    const hours = Math.max(1, store.fxConfig.refreshIntervalHours || 6);
    const lastAttempt = store.fxCache.lastAttemptAt ?? 0;
    if (Date.now() - lastAttempt >= hours * 3600_000) {
      void refreshFxRatesQuietly();
    }
  }), 30 * 60_000);

  // Background Asia/Baghdad seasonal event scheduler (checks every 60 seconds)
  let lastLoggedEventId: string | null = null;
  const tickEventScheduler = () => {
    const store = readStore();
    const active = resolveActiveStoreEvent(store.events, new Date());
    const currentId = active ? `${active.event.id}:${active.source}` : null;
    if (currentId !== lastLoggedEventId) {
      lastLoggedEventId = currentId;
      const baghdad = getBaghdadDateParts(new Date());
      console.log(
        `[Events Scheduler · ${baghdad.formattedTime}] Active event → ${
          active ? `${active.event.name} (${active.source})` : 'Default Storefront'
        }`,
      );
    }
  };
  tickEventScheduler();
  setInterval(() => logErrors(tickEventScheduler), 60_000);

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Ascent Shop full-stack server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Ascent Shop server:', err);
  process.exit(1);
});
