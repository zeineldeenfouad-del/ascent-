import { COUNTRIES, resolveStoreCountry, resolveStoreCurrency } from '../src/lib/i18n.ts';
import { keepFile } from './cloudStore.ts';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Express, NextFunction, Request, Response } from 'express';
import type { GoogleGenAI } from '@google/genai';
import { registerCustomizationRoutes } from './customizationRoutes.ts';
import {
  appendAuditLog,
  pushNotification,
  type AscentStoreData,
  type MarketplaceOrderMeta,
} from './marketplaceStore.ts';
import {
  buildFullMarketplaceCatalog,
  calculatePurchaseRewardPoints,
  computeTrendScore,
  emptyProductStats,
  filterAndSortProducts,
  MARKETPLACE_CATEGORIES,
  ORDER_STATUS_LABELS,
  ORDER_STATUS_SEQUENCE,
} from '../src/lib/marketplace.ts';
import {
  applyDirectClothDiscount,
  validateCouponPayload,
} from '../src/lib/adminPricing.ts';
import { adjustProductStock } from '../src/lib/orderPricing.ts';
import { sanitizeIraqDeliveryZones } from '../src/lib/deliveryZones.ts';
import { sanitizeRoadmapState } from '../src/lib/roadmap.ts';
import { orderRevenueUsd, orderUsdToIqd, recordCourierCodUpdate, summarizeCourierCodLedger } from '../src/lib/codLedger.ts';
import {
  MAX_PRODUCT_IMPORT_BYTES,
  applyProductImport,
  parseProductImportContent,
} from '../src/lib/productImport.ts';
import { resolveBulkPricingTiers, resolveCustomizationPricing } from '../src/lib/pricing.ts';
import {
  assertReadyForStatus,
  decideReturnOrCancelRequest,
  recordOrderQualityCheck,
  reviewOrderArtwork,
  reviewProductionJob,
  submitReturnOrCancelRequest,
  type ReturnDecisionAction,
} from '../src/lib/orderWorkflow.ts';
import {
  isAuthorizedAdminEmail,
  type AdminBroadcastLog,
  type AdminSecurityPublicState,
  type AnalyticsEvent,
  type CouponSpec,
  type FxRateConfig,
  type LanguageConfig,
  type MarketplaceCategoryId,
  type MarketplaceOrderStatus,
  type MarketplaceProduct,
  type NotificationItem,
  type PromotionCampaign,
  type ReviewRecord,
  type RewardTransaction,
  type SellerProfile,
  type SupportTicket,
  type WishlistCollection,
} from '../src/types/marketplace.ts';
import { computeFxSnapshot, fetchLiveUsdToIqdRate } from './fxService.ts';
import {
  buildTotpOtpauthUri,
  generateBase32Secret,
  generateRecoveryCodes,
  hashOwnerPasscode,
  recordAdminLoginAttempt,
  sanitizeDeviceId,
  verifyEnvPasscode,
  verifyOwnerPasscode,
  verifyRecoveryCode,
  verifyTotpCode,
} from './adminSecurity.ts';
import {
  applyEventDiscountToProduct,
  DEFAULT_EVENT_BANNER_PATHS,
  getBaghdadDateParts,
  getEventDiscountPercent,
  isEventActiveNow,
  resolveActiveStoreEvent,
  sanitizeDiscountPercent,
  STORE_TIMEZONE,
  type StoreEventConfig,
} from '../src/lib/events.ts';
import {
  isSafeModelFilename,
  isSafeProductImageFilename,
  MAX_PRODUCT_IMAGE_BYTES,
  sanitizePrintableZones,
  sanitizeStringList,
  validate3dModelBuffer,
} from '../src/lib/productAssets.ts';
import { VALID_GARMENT_TYPES, type GarmentType } from '../src/types/studio.ts';

export interface VerifiedUser {
  uid: string;
  email: string;
  emailVerified: boolean;
}

interface RegisterMarketplaceDeps {
  app: Express;
  readStore: () => AscentStoreData;
  writeStore: (data: AscentStoreData, options?: { lazy?: boolean }) => void;
  verifyBearer: (req: Request) => Promise<VerifiedUser | null>;
  createGeminiClient: () => GoogleGenAI;
  extractErrorDetails: (err: unknown) => { status: number; message: string };
}

export function createRateLimiter(maxRequests: number, windowMs: number) {
  const buckets = new Map<string, { count: number; resetAt: number }>();
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${ip}:${req.path}`;
    const now = Date.now();
    const existing = buckets.get(key);
    if (!existing || now > existing.resetAt) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }
    if (existing.count >= maxRequests) {
      res.status(429).json({ error: 'Too many requests. Please slow down and try again.' });
      return;
    }
    existing.count += 1;
    next();
  };
}

/**
 * Whether a record saved under an email address belongs to this user. Anyone can sign up with
 * someone else's address, so an unverified email never counts.
 */
export function ownsEmail(user: VerifiedUser, email: string | undefined): boolean {
  return user.emailVerified && Boolean(user.email) && email?.trim().toLowerCase() === user.email;
}

function isAdminUser(user: VerifiedUser | null): boolean {
  if (!user || !user.emailVerified) return false;
  return isAuthorizedAdminEmail(user.email);
}

/**
 * True only for a browser on the server's own machine during development. Claiming the
 * first Owner Panel passcode is limited to this; a hosted store sets OWNER_ADMIN_PASSCODE.
 */
function isLocalDevRequest(req: Request): boolean {
  return (
    process.env.NODE_ENV !== 'production' &&
    ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '') &&
    /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(req.headers.host ?? '') &&
    !req.headers['x-forwarded-for'] &&
    !req.headers.forwarded
  );
}

function safeImageDataUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 1_200_000) return undefined;
  if (trimmed.startsWith('data:image/')) return trimmed;
  return undefined;
}

/** The text Gemini answered with. An empty answer is an error, so it is never shown as a real one. */
export function interactionText(interaction: { output_text?: string }): string {
  const text = interaction.output_text?.trim();
  if (!text) throw new Error('The AI gave no answer. Please try again.');
  return text;
}

export function registerMarketplaceRoutes({
  app,
  readStore,
  writeStore,
  verifyBearer,
  createGeminiClient,
  extractErrorDetails,
}: RegisterMarketplaceDeps): void {
  const writeLimiter = createRateLimiter(60, 60_000);
  const passcodeLimiter = createRateLimiter(12, 15 * 60_000);

  // Ephemeral server-side owner passcode sessions (separate from customer sign-in)
  const OWNER_PASSCODE_PREFIX = 'ascent_owner_';
  const OWNER_SESSION_TTL_MS = 12 * 3600_000;
  const ownerPasscodeSessions = new Map<
    string,
    { uid: string; email: string; displayName: string; deviceId: string; expiresAt: number }
  >();

  const hashSessionToken = (rawToken: string): string =>
    crypto.createHash('sha256').update(rawToken).digest('hex');

  const issueOwnerPasscodeSession = (email: string, displayName: string, deviceId: string) => {
    // Prune expired sessions lazily
    const now = Date.now();
    for (const [k, v] of ownerPasscodeSessions.entries()) {
      if (v.expiresAt <= now) ownerPasscodeSessions.delete(k);
    }
    const rawToken = `${OWNER_PASSCODE_PREFIX}${crypto.randomBytes(32).toString('base64url')}`;
    const expiresAt = now + OWNER_SESSION_TTL_MS;
    const uid = `owner_passcode_${crypto.createHash('sha256').update(email).digest('hex').slice(0, 12)}`;
    ownerPasscodeSessions.set(hashSessionToken(rawToken), {
      uid,
      email,
      displayName: displayName.slice(0, 60) || 'Store Owner',
      deviceId,
      expiresAt,
    });
    return { token: rawToken, uid, expiresAt };
  };

  const resolveOwnerPasscodeSession = (req: Request): VerifiedUser | null => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
    const rawToken = authHeader.slice(7).trim();
    if (!rawToken.startsWith(OWNER_PASSCODE_PREFIX)) return null;
    const entry = ownerPasscodeSessions.get(hashSessionToken(rawToken));
    if (!entry) return null;
    if (entry.expiresAt <= Date.now()) {
      ownerPasscodeSessions.delete(hashSessionToken(rawToken));
      return null;
    }
    if (!isAuthorizedAdminEmail(entry.email)) return null;
    return { uid: entry.uid, email: entry.email, emailVerified: true };
  };

  /** For routes shared with customers: the owner's passcode session counts as the owner, unless its device was revoked. */
  const verifyOwnerOrBearer = async (req: Request): Promise<VerifiedUser | null> => {
    const owner = resolveOwnerPasscodeSession(req);
    if (!owner) return verifyBearer(req);
    const { requireTrustedDevice, trustedDevices } = readStore().adminSecurity;
    const deviceId = sanitizeDeviceId(req.headers['x-ascent-device-id']);
    const revoked =
      requireTrustedDevice && trustedDevices.some((d) => d.id === deviceId && d.status === 'revoked');
    return revoked ? null : owner;
  };

  const currentFxOptions = (store: AscentStoreData) => {
    const fx = computeFxSnapshot(store.fxConfig, store.fxCache);
    return { usdToIqdRate: fx.effectiveRate, iqdRoundingStep: fx.iqdRoundingStep };
  };

  // Public store settings, active coupons, live FX rate, active event, & enabled languages
  app.get('/api/settings/public', (_req: Request, res: Response) => {
    const store = readStore();
    const activeEvent = resolveActiveStoreEvent(store.events, new Date());
    const fx = computeFxSnapshot(store.fxConfig, store.fxCache);
    res.json({
      ok: true,
      settings: store.settings,
      coupons: store.coupons.filter((c) => c.active),
      activeEvent,
      fx,
      languages: store.languages.filter((l) => l.enabled),
      timezone: STORE_TIMEZONE,
    });
  });

  // Public live FX rate snapshot (USD base -> IQD)
  app.get('/api/fx/rates', (_req: Request, res: Response) => {
    const store = readStore();
    const fx = computeFxSnapshot(store.fxConfig, store.fxCache);
    res.json({ ok: true, fx });
  });

  // Public active seasonal/cultural event (evaluated in Asia/Baghdad)
  app.get('/api/events/active', (_req: Request, res: Response) => {
    const store = readStore();
    const activeEvent = resolveActiveStoreEvent(store.events, new Date());
    const baghdad = getBaghdadDateParts(new Date());
    res.json({ ok: true, activeEvent, baghdadTime: baghdad.formattedTime, timezone: STORE_TIMEZONE });
  });

  // Marketplace Products — public GET with search/filter/sort
  app.get('/api/products', (req: Request, res: Response) => {
    const store = readStore();
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;
    const category =
      typeof req.query.category === 'string'
        ? (req.query.category as MarketplaceCategoryId | 'all')
        : 'all';
    const sort =
      typeof req.query.sort === 'string'
        ? (req.query.sort as 'relevance' | 'newest' | 'price_asc' | 'price_desc' | 'rating' | 'popularity' | 'purchases')
        : 'relevance';
    const minPrice = req.query.minPrice !== undefined ? Number(req.query.minPrice) : undefined;
    const maxPrice = req.query.maxPrice !== undefined ? Number(req.query.maxPrice) : undefined;
    const visibleProducts = store.products.filter((p) => !p.hiddenFromStore && p.status !== 'archived');
    const activeEvent = resolveActiveStoreEvent(store.events, new Date());
    const discountedProducts = visibleProducts.map((p) => applyEventDiscountToProduct(p, activeEvent));
    const products = filterAndSortProducts(discountedProducts, {
      query: q,
      category,
      sortBy: sort,
      minPrice: Number.isFinite(minPrice) ? minPrice : undefined,
      maxPrice: Number.isFinite(maxPrice) ? maxPrice : undefined,
    });
    res.json({
      ok: true,
      products,
      categories: MARKETPLACE_CATEGORIES,
      activeEventDiscountPercent: getEventDiscountPercent(activeEvent?.event),
    });
  });

  // Create product (Admin only — buy-only storefront)
  app.post('/api/products', writeLimiter, async (req: Request, res: Response) => {
    const user = await verifyOwnerOrBearer(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const store = readStore();
    const admin = isAdminUser(user);
    if (!admin) {
      res.status(403).json({
        error: 'Ascent Shop is a buy-only storefront. Only administrators can publish products.',
      });
      return;
    }

    const body = (req.body ?? {}) as Partial<MarketplaceProduct>;
    const title = String(body.title ?? '').trim().slice(0, 120);
    const description = String(body.description ?? '').trim().slice(0, 2000);
    const brand = String(body.brand ?? 'ASCENT SHOP')
      .trim()
      .slice(0, 60);
    const price = Number(body.price);
    const stockQty = Math.max(0, Math.min(10000, Math.round(Number(body.stockQty ?? 10))));
    const primaryCategory: MarketplaceCategoryId = MARKETPLACE_CATEGORIES.some((c) => c.id === body.primaryCategory)
      ? (body.primaryCategory as MarketplaceCategoryId)
      : 'mens-clothing';

    if (!title || !description || !Number.isFinite(price) || price <= 0 || price > 100_000) {
      res.status(400).json({ error: 'Valid title, description, and positive price are required.' });
      return;
    }

    const rawImages = Array.isArray(body.images) ? body.images.slice(0, 5) : [];
    const images = rawImages
      .map((img) => safeImageDataUrl(img))
      .filter((v): v is string => Boolean(v));

    const now = Date.now();
    const id = `prod_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const prevPrice = Number(body.previousPrice);
    const categories: MarketplaceCategoryId[] =
      Array.isArray(body.categories) && body.categories.length > 0
        ? (body.categories.filter((c) =>
            MARKETPLACE_CATEGORIES.some((m) => m.id === c),
          ) as MarketplaceCategoryId[])
        : [primaryCategory];
    if (categories.length === 0) categories.push(primaryCategory);
    if (!categories.includes('new-arrivals')) categories.push('new-arrivals');

    const product: MarketplaceProduct = {
      id,
      sku: `SLR-${Math.floor(1000 + Math.random() * 9000)}`,
      slug: title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60),
      title,
      subtitle: String(body.subtitle ?? '').trim().slice(0, 120) || 'Verified Marketplace Listing',
      brand,
      description,
      sellerId: 'ascent_official',
      sellerName: 'Ascent Shop Official',
      sellerVerified: true,
      price: Math.round(price * 100) / 100,
      ...(Number.isFinite(prevPrice) && prevPrice > price
        ? { previousPrice: Math.round(prevPrice * 100) / 100 }
        : {}),
      currency: 'USD',
      stockQty,
      availability: stockQty === 0 ? 'out_of_stock' : stockQty <= 5 ? 'low_stock' : 'in_stock',
      categories,
      primaryCategory,
      subcategory: String(body.subcategory ?? 'Featured').trim().slice(0, 60),
      sizes: Array.isArray(body.sizes) ? body.sizes.slice(0, 10).map((s) => String(s).slice(0, 16)) : [],
      colors: Array.isArray(body.colors) ? body.colors.slice(0, 10).map((c) => String(c).slice(0, 32)) : [],
      materials: String(body.materials ?? 'Standard retail specification').slice(0, 200),
      specs: body.specs && typeof body.specs === 'object' ? body.specs : {},
      returnPolicy: String(body.returnPolicy ?? '30-day returns on unused items.').slice(0, 240),
      deliveryEstimateDays: String(body.deliveryEstimateDays ?? '4–9 business days').slice(0, 60),
      images,
      ...(typeof body.videoUrl === 'string' && body.videoUrl.startsWith('https://')
        ? { videoUrl: body.videoUrl.slice(0, 300) }
        : {}),
      isCustomizable: false,
      isNewArrival: true,
      isDeal: Number.isFinite(prevPrice) && prevPrice > price,
      createdAt: now,
      updatedAt: now,
      status: 'active',
      stats: emptyProductStats(),
    };

    store.products = [product, ...store.products];
    appendAuditLog(
      store,
      user.uid,
      user.email,
      'product.create',
      'product',
      product.id,
      `Listed "${product.title}" at $${product.price.toFixed(2)}`,
    );
    writeStore(store);
    res.status(201).json({ ok: true, product });
  });

  // Update product (Owner seller or Admin)
  app.patch('/api/products/:id', writeLimiter, async (req: Request, res: Response) => {
    const user = await verifyOwnerOrBearer(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const store = readStore();
    const idx = store.products.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    const existing = store.products[idx];
    const admin = isAdminUser(user);
    if (!admin) {
      res.status(403).json({ error: 'Administrator authorization required to modify products.' });
      return;
    }
    const body = (req.body ?? {}) as Partial<MarketplaceProduct>;
    const nextPrice =
      body.price !== undefined && Number.isFinite(Number(body.price)) && Number(body.price) > 0
        ? Math.round(Number(body.price) * 100) / 100
        : existing.price;
    const nextStock =
      body.stockQty !== undefined && Number.isFinite(Number(body.stockQty))
        ? Math.max(0, Math.min(10000, Math.round(Number(body.stockQty))))
        : existing.stockQty;

    const updated: MarketplaceProduct = {
      ...existing,
      ...(body.title ? { title: String(body.title).trim().slice(0, 120) } : {}),
      ...(body.description ? { description: String(body.description).trim().slice(0, 2000) } : {}),
      price: nextPrice,
      stockQty: nextStock,
      availability: nextStock === 0 ? 'out_of_stock' : nextStock <= 5 ? 'low_stock' : 'in_stock',
      ...(body.status === 'active' || body.status === 'draft' || body.status === 'archived'
        ? { status: body.status }
        : {}),
      ...(admin && typeof body.isSponsored === 'boolean'
        ? { isSponsored: body.isSponsored, sponsoredLabel: body.isSponsored ? 'Sponsored' : undefined }
        : {}),
      ...(admin && typeof body.isDeal === 'boolean' ? { isDeal: body.isDeal } : {}),
      updatedAt: Date.now(),
    };
    store.products[idx] = updated;
    appendAuditLog(
      store,
      user.uid,
      user.email,
      'product.update',
      'product',
      updated.id,
      `Updated "${updated.title}" ($${updated.price.toFixed(2)}, stock ${updated.stockQty})`,
    );
    writeStore(store);
    res.json({ ok: true, product: updated });
  });

  app.delete('/api/products/:id', writeLimiter, async (req: Request, res: Response) => {
    const user = await verifyOwnerOrBearer(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const store = readStore();
    const target = store.products.find((p) => p.id === req.params.id);
    if (!target) {
      res.json({ ok: true });
      return;
    }
    const admin = isAdminUser(user);
    if (!admin) {
      res.status(403).json({ error: 'Administrator authorization required to delete products.' });
      return;
    }
    store.products = store.products.filter((p) => p.id !== target.id);
    appendAuditLog(store, user.uid, user.email, 'product.delete', 'product', target.id, `Removed "${target.title}"`);
    writeStore(store);
    res.json({ ok: true });
  });

  // Real Analytics Event Recording
  app.post('/api/analytics/event', writeLimiter, (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Partial<AnalyticsEvent>;
    const validTypes: AnalyticsEvent['type'][] = [
      'view',
      'search',
      'click',
      'cart_add',
      'wishlist_add',
      'purchase',
      'checkout_start',
    ];
    if (!body.type || !validTypes.includes(body.type)) {
      res.status(400).json({ error: 'Invalid event type.' });
      return;
    }
    const store = readStore();
    const event: AnalyticsEvent = {
      id: `evt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      type: body.type,
      ...(body.productId ? { productId: String(body.productId).slice(0, 120) } : {}),
      ...(body.categoryId ? { categoryId: String(body.categoryId).slice(0, 60) } : {}),
      ...(body.query ? { query: String(body.query).trim().slice(0, 120) } : {}),
      ...(typeof body.valueUsd === 'number' && Number.isFinite(body.valueUsd)
        ? { valueUsd: Math.max(0, body.valueUsd) }
        : {}),
      createdAt: Date.now(),
    };
    store.analyticsEvents = [event, ...store.analyticsEvents].slice(0, 2000);

    if (event.productId) {
      const prod = store.products.find((p) => p.id === event.productId);
      if (prod) {
        if (event.type === 'view') prod.stats.views += 1;
        if (event.type === 'search') prod.stats.searches += 1;
        if (event.type === 'cart_add') prod.stats.cartAdds += 1;
        if (event.type === 'wishlist_add') prod.stats.wishlistAdds += 1;
        if (event.type === 'purchase') prod.stats.purchases += 1;
      }
    }
    if (event.type === 'search' && event.query) {
      const tokens = event.query.toLowerCase().split(/\s+/).filter(Boolean);
      for (const prod of store.products) {
        const hay = `${prod.title} ${prod.brand} ${prod.subcategory}`.toLowerCase();
        if (tokens.some((t) => hay.includes(t))) {
          prod.stats.searches += 1;
        }
      }
    }
    writeStore(store, { lazy: true });
    res.json({ ok: true });
  });

  // Real Activity-Based Trends
  app.get('/api/trends', (_req: Request, res: Response) => {
    const store = readStore();
    const active = store.products.filter((p) => p.status === 'active' && !p.hiddenFromStore);
    const activeEvent = resolveActiveStoreEvent(store.events, new Date());
    const totalEvents = store.analyticsEvents.length;
    const scored = active
      .map((p) => ({ product: applyEventDiscountToProduct(p, activeEvent), score: computeTrendScore(p.stats) }))
      .sort((a, b) => b.score - a.score || b.product.createdAt - a.product.createdAt);
    const hasActivity = scored.some((s) => s.score > 0);
    res.json({
      ok: true,
      hasActivity,
      totalEvents,
      rising: scored.slice(0, 12).map((s) => s.product),
      trending: [...scored]
        .sort(
          (a, b) =>
            b.product.stats.purchases - a.product.stats.purchases ||
            b.product.stats.cartAdds - a.product.stats.cartAdds ||
            b.score - a.score,
        )
        .slice(0, 12)
        .map((s) => s.product),
    });
  });

  // AI Trend Discovery (Interactions API with gemini-4-hydrogen)
  app.post('/api/ai/trends', async (_req: Request, res: Response) => {
    try {
      const store = readStore();
      const topProducts = [...store.products]
        .filter((p) => p.status === 'active')
        .sort((a, b) => computeTrendScore(b.stats) - computeTrendScore(a.stats))
        .slice(0, 12)
        .map((p) => ({
          title: p.title,
          category: p.primaryCategory,
          price: p.price,
          views: p.stats.views,
          searches: p.stats.searches,
          cartAdds: p.stats.cartAdds,
          purchases: p.stats.purchases,
          reviews: p.stats.reviewCount,
        }));
      const recentQueries = store.analyticsEvents
        .filter((e) => e.type === 'search' && e.query)
        .slice(0, 20)
        .map((e) => e.query);

      const ai = createGeminiClient();
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction:
          'You are the Ascent Shop Trend Discovery Analyst. Analyze ONLY the real engagement data provided. NEVER fabricate sales numbers, percentages, or fake customer counts. If engagement counters are mostly 0, state honestly that the marketplace is gathering initial live signals and highlight emerging catalog categories cleanly. Return strict JSON with keys: summary (string), signals (array of {productTitle, reason, momentum}), dataBasis (string).',
        input: JSON.stringify({
          totalRecordedEvents: store.analyticsEvents.length,
          totalOrders: store.orders.length,
          topProducts,
          recentQueries,
        }),
      });

      const text = interactionText(interaction);
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      const parsed = jsonMatch
        ? (JSON.parse(jsonMatch[0]) as {
            summary?: string;
            signals?: Array<{ productTitle?: string; reason?: string; momentum?: string }>;
            dataBasis?: string;
          })
        : { summary: text, signals: [], dataBasis: 'Live catalog and activity records' };

      res.json({
        ok: true,
        summary: String(parsed.summary || 'Trend analysis completed based on live store records.'),
        signals: Array.isArray(parsed.signals)
          ? parsed.signals.slice(0, 5).map((s) => ({
              productTitle: String(s.productTitle || ''),
              reason: String(s.reason || ''),
              momentum: String(s.momentum || 'Observing'),
            }))
          : [],
        dataBasis: String(
          parsed.dataBasis ||
            `${store.analyticsEvents.length} recorded events · ${store.orders.length} orders`,
        ),
      });
    } catch (err) {
      const { status, message } = extractErrorDetails(err);
      res.status(status).json({ error: message });
    }
  });

  // AI Shopping Assistant (grounded strictly in real catalog)
  app.post('/api/ai/assistant', async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as {
        prompt?: string;
        context?: { currency?: string; category?: string };
      };
      const prompt = String(body.prompt ?? '').trim().slice(0, 500);
      if (!prompt) {
        res.status(400).json({ error: 'Please ask a shopping question.' });
        return;
      }

      const store = readStore();
      const catalogSnapshot = store.products
        .filter((p) => p.status === 'active')
        .slice(0, 40)
        .map((p) => ({
          id: p.id,
          title: p.title,
          brand: p.brand,
          priceUsd: p.price,
          category: p.primaryCategory,
          availability: p.availability,
          isCustomizable: p.isCustomizable,
          isJerseyKitOnly: p.isJerseyKitOnly,
          materials: p.materials,
        }));

      const ai = createGeminiClient();
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction:
          'You are the Ascent Shop AI Shopping Assistant ("WEAR YOUR STYLE."). Recommend ONLY products present in the provided JSON catalog. Never invent prices, stock, discounts, reviews, or fake products. Note that football_jersey and basketball_jersey only accept Player Name, Number, and Club/Country customization. Return strict JSON with keys: reply (concise 2-4 sentence helpful response) and recommendedProductIds (array of up to 4 exact product id strings from the catalog).',
        input: JSON.stringify({
          userQuestion: prompt,
          currencyPreference: body.context?.currency || 'USD',
          catalog: catalogSnapshot,
        }),
      });

      const rawText = interactionText(interaction);
      const jsonMatch = rawText.match(/\{[\s\S]*\}/);
      const parsed = jsonMatch
        ? (JSON.parse(jsonMatch[0]) as { reply?: string; recommendedProductIds?: string[] })
        : { reply: rawText, recommendedProductIds: [] };
      const validIds = new Set(catalogSnapshot.map((p) => p.id));
      const ids = Array.isArray(parsed.recommendedProductIds)
        ? parsed.recommendedProductIds.filter((id) => validIds.has(id)).slice(0, 4)
        : [];

      res.json({
        ok: true,
        reply: String(parsed.reply || 'Here are matching items currently available in Ascent Shop.'),
        recommendedProductIds: ids,
      });
    } catch (err) {
      const { status, message } = extractErrorDetails(err);
      res.status(status).json({ error: message });
    }
  });

  // AI Customer Support Assistant
  app.post('/api/ai/support', async (req: Request, res: Response) => {
    try {
      const prompt = String((req.body as { prompt?: string } | undefined)?.prompt ?? '').trim().slice(0, 500);
      if (!prompt) {
        res.status(400).json({ error: 'Please describe how we can help.' });
        return;
      }
      const store = readStore();
      const ai = createGeminiClient();
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction:
          'You are the Ascent Shop Customer Support Assistant. Answer concisely and accurately using only these facts: International shipping is $5–$9 depending on region (free above threshold if configured), Cash on Delivery is available in IQ, AE, SA, TR; standard blank garments allow 30-day unworn returns; custom printed items qualify for defect replacement; orders can be cancelled before shipping; users can open a support ticket from Help Center for account-specific issues. Never invent order statuses or refund confirmations.',
        input: JSON.stringify({
          question: prompt,
          freeShippingThresholdUsd: store.settings.freeShippingThresholdUsd,
          codCountries: store.settings.codEnabledCountries,
        }),
      });
      res.json({
        ok: true,
        reply: interactionText(interaction),
      });
    } catch (err) {
      const { status, message } = extractErrorDetails(err);
      res.status(status).json({ error: message });
    }
  });

  // AI Smart Product Search (grounded strictly in active store catalog)
  app.post('/api/ai/search', async (req: Request, res: Response) => {
    try {
      const query = String((req.body as { query?: string } | undefined)?.query ?? '')
        .trim()
        .slice(0, 240);
      if (!query) {
        res.status(400).json({ error: 'Please enter a search phrase.' });
        return;
      }
      const store = readStore();
      const visible = store.products.filter((p) => !p.hiddenFromStore && p.status === 'active');
      const catalog = visible.slice(0, 75).map((p) => ({
        id: p.id,
        title: p.title,
        brand: p.brand,
        category: p.primaryCategory,
        subcategory: p.subcategory,
        priceUsd: p.price,
        isCustomizable: p.isCustomizable,
        materials: p.materials.slice(0, 80),
      }));
      const ai = createGeminiClient();
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction:
          'You are the Ascent Shop smart search ranker. Match the shopper query (in English, Arabic, or Kurdish Sorani) ONLY to exact product ids from the provided catalog JSON. Never invent products. Return strict JSON: { summary: string, productIds: string[] (up to 12 exact ids ranked best-first) }.',
        input: JSON.stringify({ query, catalog }),
      });
      const rawText = interactionText(interaction);
      const jsonMatch = rawText.match(/\{[\s\S]*\}/);
      const parsed = jsonMatch
        ? (JSON.parse(jsonMatch[0]) as { summary?: string; productIds?: string[] })
        : { summary: '', productIds: [] };
      const validIds = new Set(visible.map((p) => p.id));
      const rankedIds = Array.isArray(parsed.productIds)
        ? parsed.productIds.filter((id) => validIds.has(id)).slice(0, 12)
        : [];
      res.json({
        ok: true,
        summary: String(parsed.summary || `Matched ${rankedIds.length} products for "${query}".`),
        productIds: rankedIds,
      });
    } catch (err) {
      const { status, message } = extractErrorDetails(err);
      res.status(status).json({ error: message });
    }
  });

  // Reviews (with verified-purchase check against real orders)
  app.get('/api/reviews', (req: Request, res: Response) => {
    const store = readStore();
    const productId = typeof req.query.productId === 'string' ? req.query.productId : '';
    const filtered = store.reviews.filter((r) => {
      if (r.status === 'removed') return false;
      if (productId && r.productId !== productId) return false;
      return true;
    });
    res.json({ ok: true, reviews: filtered.sort((a, b) => b.createdAt - a.createdAt) });
  });

  app.post('/api/reviews', writeLimiter, async (req: Request, res: Response) => {
    const user = await verifyBearer(req);
    const body = (req.body ?? {}) as {
      productId?: string;
      rating?: number;
      title?: string;
      body?: string;
      photoDataUrl?: string;
      authorName?: string;
      authorEmail?: string;
    };
    const productId = String(body.productId ?? '').trim();
    const rating = Math.round(Number(body.rating));
    const title = String(body.title ?? '').trim().slice(0, 100);
    const reviewBody = String(body.body ?? '').trim().slice(0, 1200);
    if (!productId || !Number.isFinite(rating) || rating < 1 || rating > 5 || !reviewBody) {
      res.status(400).json({ error: 'Product, rating (1–5), and review text are required.' });
      return;
    }

    const store = readStore();
    const product = store.products.find((p) => p.id === productId);
    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    const authorEmail = user?.email || String(body.authorEmail ?? '').trim().toLowerCase();
    const authorName = String(body.authorName || user?.email?.split('@')[0] || 'Ascent Customer').slice(0, 60);
    const verifiedPurchase = Boolean(
      user &&
        store.orders.some(
          (o) =>
            ownsEmail(user, o.customerEmail) &&
            o.itemsSummary.toLowerCase().includes(product.title.toLowerCase()),
        ),
    );

    const now = Date.now();
    const review: ReviewRecord = {
      id: `rev_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      productId,
      authorUid: user?.uid || `guest_${authorEmail || now}`,
      authorName,
      authorEmail,
      rating,
      title: title || 'Customer Review',
      body: reviewBody,
      photoDataUrl: safeImageDataUrl(body.photoDataUrl),
      verifiedPurchase,
      reportedCount: 0,
      status: 'published',
      createdAt: now,
      updatedAt: now,
    };

    store.reviews = [review, ...store.reviews].slice(0, 1000);
    product.stats.ratingSum += rating;
    product.stats.reviewCount += 1;

    if (verifiedPurchase && authorEmail) {
      const reward: RewardTransaction = {
        id: `rwd_${now.toString(36)}_rev`,
        userUid: user?.uid || '',
        userEmail: authorEmail,
        type: 'review_earn',
        points: 15,
        description: `Verified review for ${product.title}`,
        createdAt: now,
      };
      store.rewards = [reward, ...store.rewards].slice(0, 1000);
    }
    writeStore(store);
    res.status(201).json({ ok: true, review });
  });

  app.patch('/api/reviews/:id', writeLimiter, async (req: Request, res: Response) => {
    const user = await verifyOwnerOrBearer(req);
    const store = readStore();
    const idx = store.reviews.findIndex((r) => r.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Review not found.' });
      return;
    }
    const review = store.reviews[idx];
    const action = String((req.body as { action?: string } | undefined)?.action ?? '');
    if (action === 'report') {
      review.reportedCount += 1;
      if (review.reportedCount >= 2 && review.status === 'published') review.status = 'flagged';
      review.updatedAt = Date.now();
      writeStore(store);
      res.json({ ok: true, review });
      return;
    }
    if (!isAdminUser(user)) {
      res.status(403).json({ error: 'Admin authorization required for moderation.' });
      return;
    }
    const product = store.products.find((p) => p.id === review.productId);
    if (action === 'remove' && review.status !== 'removed') {
      review.status = 'removed';
      if (product) {
        product.stats.ratingSum = Math.max(0, product.stats.ratingSum - review.rating);
        product.stats.reviewCount = Math.max(0, product.stats.reviewCount - 1);
      }
      appendAuditLog(store, user!.uid, user!.email, 'review.remove', 'review', review.id, `Removed review on ${review.productId}`);
    } else if (action === 'restore' && review.status === 'removed') {
      review.status = 'published';
      if (product) {
        product.stats.ratingSum += review.rating;
        product.stats.reviewCount += 1;
      }
    } else if (action === 'restore') {
      review.status = 'published';
      review.reportedCount = 0;
    }
    review.updatedAt = Date.now();
    writeStore(store);
    res.json({ ok: true, review });
  });

  // Wishlist Collections
  app.get('/api/wishlist', async (req: Request, res: Response) => {
    const user = await verifyBearer(req);
    if (!user) {
      res.status(401).json({ error: 'Sign in to access saved wishlist collections.' });
      return;
    }
    const store = readStore();
    const collections = store.wishlists.filter(
      (w) => w.ownerUid === user.uid || ownsEmail(user, w.ownerEmail),
    );
    res.json({ ok: true, collections });
  });

  app.post('/api/wishlist', writeLimiter, async (req: Request, res: Response) => {
    const user = await verifyBearer(req);
    if (!user) {
      res.status(401).json({ error: 'Sign in to create wishlist collections.' });
      return;
    }
    const name = String((req.body as { name?: string } | undefined)?.name ?? '').trim().slice(0, 60);
    if (!name) {
      res.status(400).json({ error: 'Collection name is required.' });
      return;
    }
    const now = Date.now();
    const collection: WishlistCollection = {
      id: `wl_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      ownerUid: user.uid,
      ownerEmail: user.email,
      name,
      productIds: [],
      shareToken: Math.random().toString(36).slice(2, 10),
      isPublic: false,
      createdAt: now,
      updatedAt: now,
    };
    const store = readStore();
    store.wishlists = [collection, ...store.wishlists].slice(0, 500);
    writeStore(store);
    res.status(201).json({ ok: true, collection });
  });

  app.patch('/api/wishlist/:id', writeLimiter, async (req: Request, res: Response) => {
    const user = await verifyBearer(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const store = readStore();
    const idx = store.wishlists.findIndex((w) => w.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Collection not found.' });
      return;
    }
    const existing = store.wishlists[idx];
    if (existing.ownerUid !== user.uid && !ownsEmail(user, existing.ownerEmail)) {
      res.status(403).json({ error: 'Not authorized to modify this collection.' });
      return;
    }
    const body = (req.body ?? {}) as { name?: string; productIds?: string[]; isPublic?: boolean };
    store.wishlists[idx] = {
      ...existing,
      ...(body.name ? { name: String(body.name).trim().slice(0, 60) } : {}),
      ...(Array.isArray(body.productIds)
        ? { productIds: Array.from(new Set(body.productIds.slice(0, 100).map((s) => String(s)))) }
        : {}),
      ...(typeof body.isPublic === 'boolean' ? { isPublic: body.isPublic } : {}),
      updatedAt: Date.now(),
    };
    writeStore(store);
    res.json({ ok: true, collection: store.wishlists[idx] });
  });

  app.delete('/api/wishlist/:id', writeLimiter, async (req: Request, res: Response) => {
    const user = await verifyBearer(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const store = readStore();
    store.wishlists = store.wishlists.filter(
      (w) => !(w.id === req.params.id && (w.ownerUid === user.uid || ownsEmail(user, w.ownerEmail))),
    );
    writeStore(store);
    res.json({ ok: true });
  });

  // Sellers & Approval Workflow
  app.get('/api/sellers', async (req: Request, res: Response) => {
    const user = await verifyOwnerOrBearer(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const store = readStore();
    const sellers = isAdminUser(user)
      ? store.sellers
      : store.sellers.filter(
          (s) => s.ownerUid === user.uid || ownsEmail(user, s.ownerEmail),
        );
    res.json({ ok: true, sellers });
  });

  app.post('/api/sellers', writeLimiter, (_req: Request, res: Response) => {
    res.status(403).json({
      error: 'Ascent Shop is a buy-only storefront. Customer selling is disabled.',
    });
  });

  app.patch('/api/sellers/:id/status', writeLimiter, async (req: Request, res: Response) => {
    const user = await requireAdmin(req, res);
    if (!user) return;
    const status = String((req.body as { status?: string } | undefined)?.status ?? '') as SellerProfile['status'];
    if (!['pending', 'approved', 'rejected', 'suspended'].includes(status)) {
      res.status(400).json({ error: 'Invalid seller status.' });
      return;
    }
    const store = readStore();
    const idx = store.sellers.findIndex((s) => s.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Seller not found.' });
      return;
    }
    store.sellers[idx] = { ...store.sellers[idx], status, updatedAt: Date.now() };
    const seller = store.sellers[idx];
    pushNotification(
      store,
      seller.ownerUid,
      seller.ownerEmail,
      'seller',
      `Seller Store ${status.charAt(0).toUpperCase() + status.slice(1)}`,
      `Your seller account "${seller.businessName}" is now ${status}.`,
      'seller',
    );
    appendAuditLog(
      store,
      user!.uid,
      user!.email,
      `seller.${status}`,
      'seller',
      seller.id,
      `Set seller "${seller.businessName}" to ${status}`,
    );
    writeStore(store);
    res.json({ ok: true, seller });
  });

  // Promotions (clearly labeled Sponsored)
  app.get('/api/promotions', async (req: Request, res: Response) => {
    const user = await verifyOwnerOrBearer(req);
    const store = readStore();
    if (isAdminUser(user)) {
      res.json({ ok: true, promotions: store.promotions });
      return;
    }
    if (user) {
      const seller = store.sellers.find(
        (s) => s.ownerUid === user.uid || ownsEmail(user, s.ownerEmail),
      );
      const list = seller
        ? store.promotions.filter((p) => p.sellerId === seller.id || p.status === 'active')
        : store.promotions.filter((p) => p.status === 'active');
      res.json({ ok: true, promotions: list });
      return;
    }
    res.json({ ok: true, promotions: store.promotions.filter((p) => p.status === 'active') });
  });

  app.post('/api/promotions', writeLimiter, async (req: Request, res: Response) => {
    const user = await verifyOwnerOrBearer(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const store = readStore();
    const admin = isAdminUser(user);
    if (!admin) {
      res.status(403).json({ error: 'Administrator authorization required to create promotions.' });
      return;
    }
    const body = (req.body ?? {}) as Partial<PromotionCampaign>;
    const product = store.products.find((p) => p.id === body.productId);
    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    const campaign: PromotionCampaign = {
      id: `promo_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      sellerId: 'ascent_official',
      sellerName: 'Ascent Shop Official',
      productId: product.id,
      productTitle: product.title,
      placement:
        body.placement === 'featured_banner' || body.placement === 'trending_collection'
          ? body.placement
          : 'sponsored_grid',
      headline: String(body.headline || `Featured: ${product.title}`).trim().slice(0, 80),
      budgetUsd: Math.max(0, Math.min(50_000, Number(body.budgetUsd) || 0)),
      status: admin ? 'active' : 'pending',
      impressions: 0,
      clicks: 0,
      createdAt: Date.now(),
    };
    if (admin) {
      product.isSponsored = true;
      product.sponsoredLabel = 'Sponsored';
    }
    store.promotions = [campaign, ...store.promotions];
    writeStore(store);
    res.status(201).json({ ok: true, promotion: campaign });
  });

  app.patch('/api/promotions/:id', writeLimiter, async (req: Request, res: Response) => {
    const user = await requireAdmin(req, res);
    if (!user) return;
    const store = readStore();
    const idx = store.promotions.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Promotion not found.' });
      return;
    }
    const status = String((req.body as { status?: string } | undefined)?.status ?? '') as PromotionCampaign['status'];
    if (!['pending', 'active', 'paused', 'ended', 'rejected'].includes(status)) {
      res.status(400).json({ error: 'Invalid status.' });
      return;
    }
    store.promotions[idx] = { ...store.promotions[idx], status };
    const prod = store.products.find((p) => p.id === store.promotions[idx].productId);
    if (prod) {
      prod.isSponsored = status === 'active';
      prod.sponsoredLabel = status === 'active' ? 'Sponsored' : undefined;
    }
    appendAuditLog(
      store,
      user!.uid,
      user!.email,
      `promotion.${status}`,
      'promotion',
      store.promotions[idx].id,
      `Set promotion "${store.promotions[idx].headline}" to ${status}`,
    );
    writeStore(store);
    res.json({ ok: true, promotion: store.promotions[idx] });
  });

  // Support Tickets
  app.get('/api/tickets', async (req: Request, res: Response) => {
    const user = await verifyOwnerOrBearer(req);
    if (!user) {
      res.status(401).json({ error: 'Sign in to view support tickets.' });
      return;
    }
    const store = readStore();
    const tickets = isAdminUser(user)
      ? store.tickets
      : store.tickets.filter(
          (t) => t.userUid === user.uid || ownsEmail(user, t.userEmail),
        );
    res.json({ ok: true, tickets: [...tickets].sort((a, b) => b.updatedAt - a.updatedAt) });
  });

  app.post('/api/tickets', writeLimiter, async (req: Request, res: Response) => {
    const user = await verifyBearer(req);
    const body = (req.body ?? {}) as {
      subject?: string;
      category?: SupportTicket['category'];
      orderNumber?: string;
      message?: string;
      userEmail?: string;
      userName?: string;
    };
    const subject = String(body.subject ?? '').trim().slice(0, 120);
    const message = String(body.message ?? '').trim().slice(0, 1500);
    const userEmail = (user?.email || String(body.userEmail ?? '')).trim().toLowerCase().slice(0, 160);
    if (!subject || !message || !userEmail) {
      res.status(400).json({ error: 'Subject, email, and message are required.' });
      return;
    }
    const now = Date.now();
    const ticket: SupportTicket = {
      id: `tkt_${now.toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      userUid: user?.uid || `guest_${now}`,
      userEmail,
      userName: String(body.userName || userEmail.split('@')[0] || 'Customer').slice(0, 60),
      subject,
      category: body.category || 'other',
      ...(body.orderNumber ? { orderNumber: String(body.orderNumber).trim().slice(0, 32) } : {}),
      message,
      status: 'open',
      replies: [],
      createdAt: now,
      updatedAt: now,
    };
    const store = readStore();
    store.tickets = [ticket, ...store.tickets].slice(0, 500);
    writeStore(store);
    res.status(201).json({ ok: true, ticket });
  });

  app.patch('/api/tickets/:id', writeLimiter, async (req: Request, res: Response) => {
    const user = await verifyOwnerOrBearer(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const store = readStore();
    const idx = store.tickets.findIndex((t) => t.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Ticket not found.' });
      return;
    }
    const ticket = store.tickets[idx];
    const admin = isAdminUser(user);
    if (!admin && ticket.userUid !== user.uid && !ownsEmail(user, ticket.userEmail)) {
      res.status(403).json({ error: 'Not authorized to update this ticket.' });
      return;
    }
    const body = (req.body ?? {}) as { reply?: string; status?: SupportTicket['status'] };
    if (body.reply && body.reply.trim()) {
      ticket.replies.push({
        id: `rep_${Date.now().toString(36)}`,
        senderRole: admin ? 'admin' : 'customer',
        senderName: admin ? 'Ascent Support' : ticket.userName,
        body: body.reply.trim().slice(0, 1200),
        createdAt: Date.now(),
      });
      if (admin) {
        pushNotification(
          store,
          ticket.userUid,
          ticket.userEmail,
          'system',
          `Support Reply: ${ticket.subject}`,
          body.reply.trim().slice(0, 160),
          'help',
        );
      }
    }
    if (admin && body.status && ['open', 'in_progress', 'resolved'].includes(body.status)) {
      ticket.status = body.status;
    }
    ticket.updatedAt = Date.now();
    writeStore(store);
    res.json({ ok: true, ticket });
  });

  // Notifications & Rewards
  app.get('/api/notifications', async (req: Request, res: Response) => {
    const user = await verifyBearer(req);
    if (!user) {
      res.json({ ok: true, notifications: [] });
      return;
    }
    const store = readStore();
    const items = store.notifications.filter(
      (n) => n.userUid === user.uid || ownsEmail(user, n.userEmail),
    );
    res.json({ ok: true, notifications: items.slice(0, 60) });
  });

  app.patch('/api/notifications/:id', writeLimiter, async (req: Request, res: Response) => {
    const user = await verifyBearer(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const store = readStore();
    const note = store.notifications.find(
      (n) => n.id === req.params.id && (n.userUid === user.uid || ownsEmail(user, n.userEmail)),
    );
    if (note) {
      note.read = true;
      writeStore(store);
    }
    res.json({ ok: true });
  });

  app.get('/api/rewards', async (req: Request, res: Response) => {
    const user = await verifyBearer(req);
    if (!user) {
      res.json({ ok: true, balance: 0, lifetimeEarned: 0, transactions: [] });
      return;
    }
    const store = readStore();
    const tx = store.rewards.filter(
      (r) => r.userUid === user.uid || ownsEmail(user, r.userEmail),
    );
    const balance = tx.reduce((sum, item) => sum + item.points, 0);
    const lifetimeEarned = tx.filter((i) => i.points > 0).reduce((s, i) => s + i.points, 0);
    res.json({ ok: true, balance, lifetimeEarned, transactions: tx });
  });

  // Order metadata & return/cancel workflow
  app.get('/api/orders/meta', async (req: Request, res: Response) => {
    const user = await verifyOwnerOrBearer(req);
    if (!user) {
      res.json({ ok: true, meta: {} });
      return;
    }
    const store = readStore();
    if (isAdminUser(user)) {
      res.json({ ok: true, meta: store.orderMeta });
      return;
    }
    const allowedIds = new Set(
      store.orders
        .filter((o) => ownsEmail(user, o.customerEmail))
        .map((o) => o.id),
    );
    const meta: Record<string, MarketplaceOrderMeta> = {};
    for (const [k, v] of Object.entries(store.orderMeta)) {
      if (allowedIds.has(k)) meta[k] = v;
    }
    res.json({ ok: true, meta });
  });

  app.post('/api/orders/:id/return', writeLimiter, async (req: Request, res: Response) => {
    const user = await verifyBearer(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const store = readStore();
    const order = store.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    if (!isAdminUser(user) && !ownsEmail(user, order.customerEmail)) {
      res.status(403).json({
        error: user.emailVerified
          ? 'Not authorized to request a return on this order.'
          : 'Verify your email address to manage your orders. You can send the link from your account profile.',
      });
      return;
    }
    const body = (req.body ?? {}) as { type?: 'cancel' | 'return'; reason?: string };
    const reqType = body.type === 'cancel' ? 'cancel' : 'return';
    const reason = String(body.reason ?? '').trim().slice(0, 400);
    if (!reason) {
      res.status(400).json({ error: 'Please share a brief reason for your request.' });
      return;
    }
    const existingMeta: MarketplaceOrderMeta = store.orderMeta[order.id] ?? {
      orderId: order.id,
      marketplaceStatus: 'order_placed',
      timeline: [
        {
          status: 'order_placed',
          label: ORDER_STATUS_LABELS.order_placed,
          timestamp: order.createdAt,
        },
      ],
      paymentState:
        order.paymentMethod === 'cash_whatsapp' ? 'pending_cod' : 'pending_provider_verification',
    };
    let updatedMeta: MarketplaceOrderMeta;
    try {
      updatedMeta = submitReturnOrCancelRequest(existingMeta, reqType, reason);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Unable to submit request for this order.',
      });
      return;
    }
    store.orderMeta[order.id] = updatedMeta;
    pushNotification(
      store,
      user.uid,
      user.email,
      'order',
      reqType === 'cancel' ? 'Cancellation Requested' : 'Return Requested',
      `Order ${order.orderNumber} ${reqType === 'cancel' ? 'cancellation' : 'return'} request submitted and awaiting store review.`,
      'account',
    );
    writeStore(store);
    res.json({ ok: true, orderMeta: updatedMeta });
  });

  // Helper endpoint to award purchase rewards after verified order creation
  app.post('/api/rewards/award-order', writeLimiter, async (req: Request, res: Response) => {
    const user = await verifyBearer(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const orderId = String((req.body as { orderId?: string } | undefined)?.orderId ?? '');
    const store = readStore();
    const order = store.orders.find((o) => o.id === orderId && ownsEmail(user, o.customerEmail));
    if (!order) {
      res.status(404).json({ error: 'Matching order not found.' });
      return;
    }
    const already = store.rewards.some((r) => r.id === `rwd_ord_${order.id}`);
    if (already) {
      res.json({ ok: true, pointsAwarded: 0 });
      return;
    }
    const lifetime = store.rewards
      .filter((r) => ownsEmail(user, r.userEmail) && r.points > 0)
      .reduce((s, r) => s + r.points, 0);
    const pts = calculatePurchaseRewardPoints(order.totalAmount, lifetime);
    if (pts > 0) {
      store.rewards = [
        {
          id: `rwd_ord_${order.id}`,
          userUid: user.uid,
          userEmail: user.email,
          type: 'purchase_earn',
          points: pts,
          description: `Order ${order.orderNumber} rewards`,
          createdAt: Date.now(),
        },
        ...store.rewards,
      ];
      writeStore(store);
    }
    res.json({ ok: true, pointsAwarded: pts });
  });

  // Admin Overview, Settings, Coupons
  app.get('/api/admin/overview', async (req: Request, res: Response) => {
    const user = await requireAdmin(req, res);
    if (!user) return;
    const store = readStore();
    const totalRevenueUsd = store.orders.reduce((sum, o) => sum + orderRevenueUsd(o, store.orderMeta[o.id]), 0);
    const fxNow = currentFxOptions(store);
    const totalRevenueIqd = store.orders.reduce(
      (sum, o) => sum + orderUsdToIqd(o, orderRevenueUsd(o, store.orderMeta[o.id]), fxNow),
      0,
    );
    const totalViews = store.analyticsEvents.filter((e) => e.type === 'view').length;
    const totalSearches = store.analyticsEvents.filter((e) => e.type === 'search').length;
    const totalCartAdds = store.analyticsEvents.filter((e) => e.type === 'cart_add').length;
    const conversionRatePercent =
      totalViews > 0 ? Math.round((store.orders.length / totalViews) * 1000) / 10 : 0;

    const catCounts = new Map<string, number>();
    const searchCounts = new Map<string, number>();
    for (const evt of store.analyticsEvents) {
      if (evt.categoryId) catCounts.set(evt.categoryId, (catCounts.get(evt.categoryId) ?? 0) + 1);
      if (evt.type === 'search' && evt.query) {
        const key = evt.query.toLowerCase();
        searchCounts.set(key, (searchCounts.get(key) ?? 0) + 1);
      }
    }

    const activeDealsCount = store.products.filter(
      (p) => typeof p.previousPrice === 'number' && p.previousPrice > p.price,
    ).length;
    const activeCouponsCount = store.coupons.filter((c) => c.active).length;
    const hiddenProductsCount = store.products.filter((p) => p.hiddenFromStore).length;
    const uniqueEmails = new Set(store.orders.map((o) => o.customerEmail.toLowerCase()));

    res.json({
      ok: true,
      kpis: {
        totalRevenueUsd: Math.round(totalRevenueUsd * 100) / 100,
        totalRevenueIqd,
        totalOrders: store.orders.length,
        totalProducts: store.products.length,
        activeDealsCount,
        activeCouponsCount,
        hiddenProductsCount,
        totalCustomersCount: uniqueEmails.size,
        lowStockCount: store.products.filter((p) => p.stockQty <= 5).length,
        pendingSellers: store.sellers.filter((s) => s.status === 'pending').length,
        approvedSellers: store.sellers.filter((s) => s.status === 'approved').length,
        openTickets: store.tickets.filter((t) => t.status !== 'resolved').length,
        flaggedReviews: store.reviews.filter((r) => r.status === 'flagged').length,
        totalViews,
        totalSearches,
        totalCartAdds,
        conversionRatePercent,
      },
      settings: store.settings,
      coupons: store.coupons,
      auditLogs: store.auditLogs.slice(0, 80),
      topCategories: Array.from(catCounts.entries())
        .map(([categoryId, count]) => ({ categoryId, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 8),
      recentSearches: Array.from(searchCounts.entries())
        .map(([query, count]) => ({ query, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 8),
    });
  });

  // Admin: Fetch ALL products including hidden items
  app.get('/api/admin/products', async (req: Request, res: Response) => {
    const user = await requireAdmin(req, res);
    if (!user) return;
    const store = readStore();
    res.json({ ok: true, products: store.products });
  });

  // Admin: Create new product / customizable garment
  app.post('/api/admin/products', writeLimiter, async (req: Request, res: Response) => {
    const user = await requireAdmin(req, res);
    if (!user) return;
    const body = (req.body ?? {}) as {
      title?: string;
      subtitle?: string;
      description?: string;
      brand?: string;
      price?: number;
      stockQty?: number;
      primaryCategory?: MarketplaceCategoryId;
      categories?: MarketplaceCategoryId[];
      garmentType?: GarmentType;
      isCustomizable?: boolean;
      colors?: string[];
      sizes?: string[];
      printableZones?: string[];
      dealLabel?: string;
    };
    const title = String(body.title ?? '').trim().slice(0, 120);
    const price = Number(body.price);
    if (!title || !Number.isFinite(price) || price <= 0 || price > 5000) {
      res.status(400).json({ error: 'Valid product title and price ($0.50–$5,000) are required.' });
      return;
    }
    const primaryCategory = MARKETPLACE_CATEGORIES.some((c) => c.id === body.primaryCategory)
      ? body.primaryCategory!
      : 'mens-clothing';
    const categories = Array.isArray(body.categories) && body.categories.length > 0
      ? body.categories.filter((c) => MARKETPLACE_CATEGORIES.some((m) => m.id === c))
      : [primaryCategory];
    if (!categories.includes(primaryCategory)) categories.unshift(primaryCategory);
    if (!categories.includes('new-arrivals')) categories.push('new-arrivals');

    const stockQty = Math.max(0, Math.min(100000, Math.round(Number(body.stockQty ?? 25))));
    const garmentType = body.garmentType && VALID_GARMENT_TYPES.includes(body.garmentType)
      ? body.garmentType
      : undefined;
    const now = Date.now();
    const id = `custom_${now.toString(36)}_${crypto.randomBytes(3).toString('hex')}`;
    const product: MarketplaceProduct = {
      id,
      sku: `ASC-${Math.floor(1000 + Math.random() * 9000)}`,
      slug: title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60) || id,
      title,
      subtitle: String(body.subtitle ?? '').trim().slice(0, 160) || 'ASCENT SHOP Exclusive',
      brand: String(body.brand ?? 'ASCENT SHOP').trim().slice(0, 60) || 'ASCENT SHOP',
      description: String(body.description ?? '').trim().slice(0, 2000) || `${title} from ASCENT SHOP Official.`,
      sellerId: 'ascent_official',
      sellerName: 'Ascent Shop Official',
      sellerVerified: true,
      price: Math.round(Math.max(0.5, price) * 100) / 100,
      originalCatalogPrice: Math.round(Math.max(0.5, price) * 100) / 100,
      currency: 'USD',
      stockQty,
      availability: stockQty === 0 ? 'out_of_stock' : stockQty <= 5 ? 'low_stock' : 'in_stock',
      categories,
      primaryCategory,
      subcategory: 'Studio Collection',
      sizes: sanitizeStringList(body.sizes, 12, 16).length > 0
        ? sanitizeStringList(body.sizes, 12, 16)
        : ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
      colors: sanitizeStringList(body.colors, 16, 32).length > 0
        ? sanitizeStringList(body.colors, 16, 32)
        : ['Black', 'White', 'Navy', 'Blue', 'Purple'],
      printableZones: sanitizePrintableZones(body.printableZones),
      materials: 'Premium studio-grade blend',
      specs: {},
      returnPolicy: '30-day returns on unworn items.',
      deliveryEstimateDays: '3–7 business days',
      images: [],
      ...(garmentType ? { garmentType, garmentColor: 'black' as const } : {}),
      isCustomizable: Boolean(body.isCustomizable ?? Boolean(garmentType)),
      isNewArrival: true,
      isDeal: false,
      ...(typeof body.dealLabel === 'string' && body.dealLabel.trim()
        ? { dealLabel: body.dealLabel.trim().slice(0, 32) }
        : {}),
      createdAt: now,
      updatedAt: now,
      status: 'active',
      stats: emptyProductStats(),
    };
    const store = readStore();
    store.products = [product, ...store.products];
    appendAuditLog(store, user.uid, user.email, 'product.create', 'product', product.id, `Created "${product.title}" ($${product.price.toFixed(2)})`);
    writeStore(store);
    res.status(201).json({ ok: true, product });
  });

  // Admin: Bulk import/update products from CSV or JSON file (supports dryRun preview)
  app.post('/api/admin/products/import', writeLimiter, async (req: Request, res: Response) => {
    const user = await requireAdmin(req, res);
    if (!user) return;
    const body = (req.body ?? {}) as {
      content?: string;
      format?: 'csv' | 'json';
      dryRun?: boolean;
    };
    const content = typeof body.content === 'string' ? body.content : '';
    if (!content.trim()) {
      res.status(400).json({ error: 'Import file content is required.' });
      return;
    }
    if (content.length > MAX_PRODUCT_IMPORT_BYTES) {
      res.status(413).json({ error: 'Import file exceeds 2 MB limit.' });
      return;
    }
    const format = body.format === 'csv' || body.format === 'json' ? body.format : undefined;
    const dryRun = Boolean(body.dryRun);

    let rows;
    try {
      rows = parseProductImportContent(content, format);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Unable to parse product import file.',
      });
      return;
    }

    const store = readStore();
    const result = applyProductImport(store.products, rows);

    if (!dryRun && (result.createdCount > 0 || result.updatedCount > 0)) {
      store.products = result.products;
      appendAuditLog(
        store,
        user.uid,
        user.email,
        'product.bulk_import',
        'product',
        'catalog',
        `Imported products: ${result.createdCount} created, ${result.updatedCount} updated, ${result.skippedCount} skipped`,
      );
      writeStore(store);
    }

    res.json({
      ok: true,
      dryRun,
      createdCount: result.createdCount,
      updatedCount: result.updatedCount,
      skippedCount: result.skippedCount,
      errors: result.errors,
      preview: result.preview.slice(0, 100),
      ...(dryRun ? {} : { products: result.products }),
    });
  });

  // Admin: Delete product permanently
  app.delete('/api/admin/products/:id', writeLimiter, async (req: Request, res: Response) => {
    const user = await requireAdmin(req, res);
    if (!user) return;
    const productId = String(req.params.id ?? '');
    const store = readStore();
    const target = store.products.find((p) => p.id === productId);
    if (!target) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    store.products = store.products.filter((p) => p.id !== productId);
    appendAuditLog(store, user.uid, user.email, 'product.delete', 'product', productId, `Deleted "${target.title}"`);
    writeStore(store);
    res.json({ ok: true, deletedId: productId });
  });

  // Admin: Edit single garment/product price, direct cloth discount, 3D model, customization, stock, visibility
  app.patch('/api/admin/products/:id', writeLimiter, async (req: Request, res: Response) => {
    const user = await requireAdmin(req, res);
    if (!user) return;
    const productId = String(req.params.id ?? '');
    const store = readStore();
    const idx = store.products.findIndex((p) => p.id === productId);
    if (idx === -1) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    const current = store.products[idx];
    const body = (req.body ?? {}) as {
      title?: string;
      subtitle?: string;
      description?: string;
      brand?: string;
      price?: number;
      previousPrice?: number | null;
      discountMode?: 'none' | 'percent' | 'sale_price';
      discountValue?: number;
      dealLabel?: string | null;
      stockQty?: number;
      availability?: MarketplaceProduct['availability'];
      isFeatured?: boolean;
      hiddenFromStore?: boolean;
      isCustomizable?: boolean;
      garmentType?: GarmentType;
      primaryCategory?: MarketplaceCategoryId;
      categories?: MarketplaceCategoryId[];
      colors?: string[];
      sizes?: string[];
      printableZones?: string[];
      model3dUrl?: string | null;
      customImageUrl?: string | null;
      resetToDefault?: boolean;
    };

    if (body.resetToDefault) {
      const defaults = buildFullMarketplaceCatalog();
      const orig = defaults.find((d) => d.id === current.id);
      if (orig) {
        const restored: MarketplaceProduct = {
          ...orig,
          stats: current.stats,
          updatedAt: Date.now(),
        };
        store.products[idx] = restored;
        appendAuditLog(
          store,
          user!.uid,
          user!.email,
          'product.reset',
          'product',
          current.id,
          `Reset "${current.title}" to default price $${orig.price.toFixed(2)}`,
        );
        writeStore(store);
        res.json({ ok: true, product: restored });
        return;
      }
    }

    const updated: MarketplaceProduct = { ...current, updatedAt: Date.now() };
    if (updated.originalCatalogPrice === undefined) {
      updated.originalCatalogPrice =
        typeof current.previousPrice === 'number' && current.previousPrice > current.price
          ? current.previousPrice
          : current.price;
    }

    if (typeof body.title === 'string' && body.title.trim()) {
      updated.title = body.title.trim().slice(0, 120);
    }
    if (typeof body.subtitle === 'string') {
      updated.subtitle = body.subtitle.trim().slice(0, 160);
    }

    if (body.discountMode) {
      const regBase =
        typeof body.previousPrice === 'number' && Number.isFinite(body.previousPrice) && body.previousPrice > 0
          ? body.previousPrice
          : typeof body.price === 'number' && Number.isFinite(body.price) && body.price > 0
            ? body.price
            : updated.previousPrice ?? updated.price;
      const result = applyDirectClothDiscount(regBase, body.discountMode, Number(body.discountValue) || 0);
      updated.price = result.salePrice;
      if (result.hasDiscount) {
        updated.previousPrice = result.regularPrice;
        updated.isDeal = true;
      } else {
        delete updated.previousPrice;
        updated.isDeal = false;
      }
    } else {
      if (typeof body.price === 'number' && Number.isFinite(body.price)) {
        updated.price = Math.round(Math.min(5000, Math.max(0.5, body.price)) * 100) / 100;
      }
      if (body.previousPrice === null) {
        delete updated.previousPrice;
        updated.isDeal = false;
      } else if (typeof body.previousPrice === 'number' && Number.isFinite(body.previousPrice)) {
        const prevRounded = Math.round(Math.min(5000, Math.max(0.5, body.previousPrice)) * 100) / 100;
        if (prevRounded > updated.price) {
          updated.previousPrice = prevRounded;
          updated.isDeal = true;
        } else {
          delete updated.previousPrice;
          updated.isDeal = false;
        }
      }
    }

    if (body.dealLabel === null || body.dealLabel === '') {
      delete updated.dealLabel;
    } else if (typeof body.dealLabel === 'string') {
      updated.dealLabel = body.dealLabel.trim().slice(0, 32);
    }

    if (typeof body.stockQty === 'number' && Number.isFinite(body.stockQty)) {
      updated.stockQty = Math.max(0, Math.min(100000, Math.round(body.stockQty)));
      if (updated.stockQty === 0) updated.availability = 'out_of_stock';
      else if (updated.stockQty <= 5) updated.availability = 'low_stock';
      else updated.availability = 'in_stock';
    }
    if (
      body.availability === 'in_stock' ||
      body.availability === 'low_stock' ||
      body.availability === 'out_of_stock' ||
      body.availability === 'preorder'
    ) {
      updated.availability = body.availability;
    }
    if (typeof body.isFeatured === 'boolean') {
      updated.isFeatured = body.isFeatured;
    }
    if (typeof body.hiddenFromStore === 'boolean') {
      updated.hiddenFromStore = body.hiddenFromStore;
    }
    if (typeof body.description === 'string') {
      updated.description = body.description.trim().slice(0, 2000);
    }
    if (typeof body.brand === 'string' && body.brand.trim()) {
      updated.brand = body.brand.trim().slice(0, 60);
    }
    if (typeof body.isCustomizable === 'boolean') {
      updated.isCustomizable = body.isCustomizable;
    }
    if (body.garmentType && VALID_GARMENT_TYPES.includes(body.garmentType)) {
      updated.garmentType = body.garmentType;
    }
    if (body.primaryCategory && MARKETPLACE_CATEGORIES.some((c) => c.id === body.primaryCategory)) {
      updated.primaryCategory = body.primaryCategory;
      if (!updated.categories.includes(body.primaryCategory)) {
        updated.categories = [body.primaryCategory, ...updated.categories];
      }
    }
    if (Array.isArray(body.categories)) {
      const validCats = body.categories.filter((c) => MARKETPLACE_CATEGORIES.some((m) => m.id === c));
      if (validCats.length > 0) updated.categories = validCats;
    }
    if (Array.isArray(body.colors)) {
      updated.colors = sanitizeStringList(body.colors, 16, 32);
    }
    if (Array.isArray(body.sizes)) {
      updated.sizes = sanitizeStringList(body.sizes, 12, 16);
    }
    if (Array.isArray(body.printableZones)) {
      updated.printableZones = sanitizePrintableZones(body.printableZones);
    }
    if (body.model3dUrl === null) {
      delete updated.model3dUrl;
    }
    if (body.customImageUrl === null) {
      delete updated.customImageUrl;
      updated.images = updated.images.filter((img) => !img.startsWith('/api/product-images/'));
    }

    store.products[idx] = updated;
    appendAuditLog(
      store,
      user.uid,
      user.email,
      'product.update',
      'product',
      updated.id,
      `Updated "${updated.title}" → $${updated.price.toFixed(2)}${updated.previousPrice ? ` (was $${updated.previousPrice.toFixed(2)})` : ''}`,
    );
    writeStore(store);
    res.json({ ok: true, product: updated });
  });

  // Admin: Bulk cloth discount across a category or the whole store
  app.post('/api/admin/products/bulk-discount', writeLimiter, async (req: Request, res: Response) => {
    const user = await requireAdmin(req, res);
    if (!user) return;
    const body = (req.body ?? {}) as {
      target?: string;
      action?: 'apply' | 'clear';
      percentOff?: number;
      dealLabel?: string;
    };
    const target = String(body.target ?? 'all').trim().toLowerCase();
    const action = body.action === 'clear' ? 'clear' : 'apply';
    const percentOff = Math.min(85, Math.max(1, Math.round(Number(body.percentOff) || 0)));
    const dealLabel = typeof body.dealLabel === 'string' ? body.dealLabel.trim().slice(0, 32) : '';

    if (action === 'apply' && (!Number.isFinite(Number(body.percentOff)) || percentOff < 1)) {
      res.status(400).json({ error: 'Enter a valid discount percentage (1%–85%).' });
      return;
    }

    const store = readStore();
    let affectedCount = 0;
    const now = Date.now();
    store.products = store.products.map((p) => {
      const matches =
        target === 'all' ||
        (target === 'kids' && p.brand.toLowerCase().includes('kids')) ||
        (target === 'studio' && Boolean(p.garmentType)) ||
        p.garmentCategory === target ||
        p.primaryCategory === target ||
        p.categories.includes(target as MarketplaceCategoryId);
      if (!matches) return p;

      affectedCount += 1;
      const regularBase =
        p.originalCatalogPrice ??
        (typeof p.previousPrice === 'number' && p.previousPrice > p.price ? p.previousPrice : p.price);

      if (action === 'clear') {
        const cleared: MarketplaceProduct = {
          ...p,
          price: regularBase,
          isDeal: false,
          updatedAt: now,
        };
        delete cleared.previousPrice;
        delete cleared.dealLabel;
        return cleared;
      }

      const resDisc = applyDirectClothDiscount(regularBase, 'percent', percentOff);
      return {
        ...p,
        originalCatalogPrice: regularBase,
        price: resDisc.salePrice,
        previousPrice: resDisc.regularPrice,
        isDeal: resDisc.hasDiscount,
        ...(dealLabel ? { dealLabel } : {}),
        updatedAt: now,
      };
    });

    appendAuditLog(
      store,
      user!.uid,
      user!.email,
      action === 'clear' ? 'discount.bulk_clear' : 'discount.bulk_apply',
      'catalog',
      target,
      action === 'clear'
        ? `Cleared cloth discounts on ${affectedCount} items (${target})`
        : `Applied ${percentOff}% off across ${affectedCount} items (${target})`,
    );
    writeStore(store);
    res.json({ ok: true, affectedCount, products: store.products });
  });

  app.patch('/api/admin/settings', writeLimiter, async (req: Request, res: Response) => {
    const user = await requireAdmin(req, res);
    if (!user) return;
    const store = readStore();
    const body = (req.body ?? {}) as Partial<typeof store.settings>;
    store.settings = {
      ...store.settings,
      ...(typeof body.globalShippingUsd === 'number' &&
      Number.isFinite(body.globalShippingUsd) &&
      body.globalShippingUsd >= 0
        ? { globalShippingUsd: Math.round(body.globalShippingUsd * 100) / 100 }
        : {}),
      ...(typeof body.freeShippingThresholdUsd === 'number' &&
      Number.isFinite(body.freeShippingThresholdUsd) &&
      body.freeShippingThresholdUsd >= 0
        ? { freeShippingThresholdUsd: Math.round(body.freeShippingThresholdUsd * 100) / 100 }
        : {}),
      ...(typeof body.taxRatePercent === 'number' &&
      Number.isFinite(body.taxRatePercent) &&
      body.taxRatePercent >= 0 &&
      body.taxRatePercent <= 35
        ? { taxRatePercent: body.taxRatePercent }
        : {}),
      ...(typeof body.maintenanceBanner === 'string'
        ? { maintenanceBanner: body.maintenanceBanner.trim().slice(0, 180) }
        : {}),
      ...(typeof body.flashSaleEnabled === 'boolean'
        ? { flashSaleEnabled: body.flashSaleEnabled }
        : {}),
      ...(typeof body.flashSaleHeadline === 'string'
        ? { flashSaleHeadline: body.flashSaleHeadline.trim().slice(0, 140) }
        : {}),
      ...(typeof body.flashSaleEndsAt === 'string'
        ? { flashSaleEndsAt: body.flashSaleEndsAt.trim().slice(0, 32) }
        : {}),
      ...(Array.isArray(body.codEnabledCountries)
        ? {
            codEnabledCountries: body.codEnabledCountries
              .map((c) => String(c).toUpperCase().slice(0, 4))
              .slice(0, 20) as typeof store.settings.codEnabledCountries,
          }
        : {}),
      ...(typeof body.defaultCountry === 'string' &&
      COUNTRIES.some((c) => c.code === body.defaultCountry!.trim().toUpperCase())
        ? { defaultCountry: resolveStoreCountry(body.defaultCountry) }
        : {}),
      ...(typeof body.defaultCurrency === 'string' &&
      ['USD', 'IQD'].includes(body.defaultCurrency.trim().toUpperCase())
        ? { defaultCurrency: resolveStoreCurrency(body.defaultCurrency) }
        : {}),
      ...(body.customizationPricing && typeof body.customizationPricing === 'object'
        ? { customizationPricing: resolveCustomizationPricing(body.customizationPricing) }
        : {}),
      ...(Array.isArray(body.bulkPricingTiers)
        ? { bulkPricingTiers: resolveBulkPricingTiers(body.bulkPricingTiers) }
        : {}),
      ...(Array.isArray(body.iraqDeliveryZones)
        ? { iraqDeliveryZones: sanitizeIraqDeliveryZones(body.iraqDeliveryZones) }
        : {}),
    };
    appendAuditLog(
      store,
      user!.uid,
      user!.email,
      'settings.update',
      'settings',
      'global',
      `Updated defaults ${resolveStoreCountry(store.settings.defaultCountry)} · ${resolveStoreCurrency(store.settings.defaultCurrency)} · shipping $${store.settings.globalShippingUsd} / free over $${store.settings.freeShippingThresholdUsd}${store.settings.flashSaleEnabled ? ' · Flash Sale ON' : ''}`,
    );
    writeStore(store);
    res.json({ ok: true, settings: store.settings });
  });

  app.post('/api/admin/coupons', writeLimiter, async (req: Request, res: Response) => {
    const user = await requireAdmin(req, res);
    if (!user) return;
    const validation = validateCouponPayload((req.body ?? {}) as Partial<CouponSpec>);
    if (!validation.ok) {
      res.status(400).json({ error: validation.error });
      return;
    }
    const store = readStore();
    const existing = store.coupons.find((c) => c.code === validation.spec.code);
    const spec: CouponSpec = {
      ...validation.spec,
      usedCount: existing?.usedCount ?? validation.spec.usedCount ?? 0,
    };
    store.coupons = [spec, ...store.coupons.filter((c) => c.code !== spec.code)];
    appendAuditLog(
      store,
      user!.uid,
      user!.email,
      existing ? 'coupon.update' : 'coupon.create',
      'coupon',
      spec.code,
      `${existing ? 'Updated' : 'Created'} coupon ${spec.code} (${spec.label})`,
    );
    writeStore(store);
    res.json({ ok: true, coupons: store.coupons });
  });

  app.delete('/api/admin/coupons/:code', writeLimiter, async (req: Request, res: Response) => {
    const user = await requireAdmin(req, res);
    if (!user) return;
    const code = String(req.params.code ?? '').trim().toUpperCase();
    const store = readStore();
    const exists = store.coupons.some((c) => c.code.toUpperCase() === code);
    if (!exists) {
      res.status(404).json({ error: 'Coupon code not found.' });
      return;
    }
    store.coupons = store.coupons.filter((c) => c.code.toUpperCase() !== code);
    appendAuditLog(store, user!.uid, user!.email, 'coupon.delete', 'coupon', code, `Deleted coupon ${code}`);
    writeStore(store);
    res.json({ ok: true, coupons: store.coupons });
  });

  // Admin: every order with its status details, for the Owner Panel
  app.get('/api/admin/orders', async (req: Request, res: Response) => {
    const user = await requireAdmin(req, res);
    if (!user) return;
    const store = readStore();
    res.json({
      ok: true,
      orders: [...store.orders].sort((a, b) => b.createdAt - a.createdAt),
      orderMeta: store.orderMeta,
    });
  });

  // Admin: Update order status, tracking number, carrier, estimated delivery
  app.patch('/api/admin/orders/:id', writeLimiter, async (req: Request, res: Response) => {
    const user = await requireAdmin(req, res);
    if (!user) return;
    const orderId = String(req.params.id ?? '');
    const store = readStore();
    const order = store.orders.find((o) => o.id === orderId);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    const body = (req.body ?? {}) as {
      status?: MarketplaceOrderStatus;
      trackingNumber?: string;
      carrier?: string;
      estimatedDelivery?: string;
      note?: string;
    };
    const meta: MarketplaceOrderMeta = store.orderMeta[orderId] ?? {
      orderId,
      marketplaceStatus: 'order_placed',
      timeline: [],
      paymentState: order.paymentMethod === 'cash_whatsapp' ? 'pending_cod' : 'confirmed',
    };
    const validStatus =
      body.status &&
      (ORDER_STATUS_SEQUENCE.includes(body.status) ||
        body.status === 'cancelled' ||
        body.status === 'return_requested');
    if (validStatus && body.status) {
      const prevStatus = meta.marketplaceStatus;
      try {
        assertReadyForStatus({ order, meta, jobs: store.productionJobs, nextStatus: body.status });
      } catch (err) {
        res.status(400).json({
          error:
            err instanceof Error
              ? err.message
              : 'Complete artwork approval and quality check before packing.',
        });
        return;
      }
      if (body.status === 'cancelled' && !meta.stockRestored && order.stockAllocations?.length) {
        store.products = adjustProductStock(store.products, order.stockAllocations, 'restore');
        meta.stockRestored = true;
      } else if (
        prevStatus === 'cancelled' &&
        body.status !== 'cancelled' &&
        meta.stockRestored &&
        order.stockAllocations?.length
      ) {
        try {
          store.products = adjustProductStock(store.products, order.stockAllocations, 'deduct');
          meta.stockRestored = false;
        } catch (err) {
          res.status(409).json({
            error: err instanceof Error ? err.message : 'Not enough stock left to reopen this order.',
          });
          return;
        }
      }
      meta.marketplaceStatus = body.status;
      meta.timeline.push({
        status: body.status,
        label: ORDER_STATUS_LABELS[body.status],
        timestamp: Date.now(),
        ...(body.note ? { note: String(body.note).trim().slice(0, 200) } : {}),
      });
    }
    if (typeof body.trackingNumber === 'string') {
      meta.trackingNumber = body.trackingNumber.trim().slice(0, 64);
    }
    if (typeof body.carrier === 'string') {
      meta.carrier = body.carrier.trim().slice(0, 48);
    }
    if (typeof body.estimatedDelivery === 'string') {
      meta.estimatedDelivery = body.estimatedDelivery.trim().slice(0, 64);
    }
    store.orderMeta[orderId] = meta;
    pushNotification(
      store,
      order.id,
      order.customerEmail,
      'shipping',
      `Order ${order.orderNumber} Updated`,
      meta.trackingNumber
        ? `Status: ${ORDER_STATUS_LABELS[meta.marketplaceStatus]} · Tracking: ${meta.trackingNumber}`
        : `Status: ${ORDER_STATUS_LABELS[meta.marketplaceStatus]}`,
      'account',
    );
    appendAuditLog(
      store,
      user!.uid,
      user!.email,
      'order.fulfill',
      'order',
      orderId,
      `Order ${order.orderNumber} → ${ORDER_STATUS_LABELS[meta.marketplaceStatus]}${meta.trackingNumber ? ` (${meta.trackingNumber})` : ''}`,
    );
    writeStore(store);
    res.json({ ok: true, orderMeta: meta });
  });

  // Admin: Decide a customer's cancellation or return request (approve, decline, or refund)
  app.patch('/api/admin/orders/:id/return-decision', writeLimiter, async (req: Request, res: Response) => {
    const user = await requireAdmin(req, res);
    if (!user) return;
    const orderId = String(req.params.id ?? '');
    const store = readStore();
    const order = store.orders.find((o) => o.id === orderId);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    const existingMeta = store.orderMeta[orderId];
    if (!existingMeta?.returnRequest) {
      res.status(400).json({ error: 'This order does not have a cancellation or return request.' });
      return;
    }
    const body = (req.body ?? {}) as {
      decision?: string;
      adminNote?: string;
      refundAmountUsd?: number;
    };
    const decision = body.decision as ReturnDecisionAction;
    if (decision !== 'approve' && decision !== 'decline' && decision !== 'refund') {
      res.status(400).json({ error: 'Decision must be approve, decline, or refund.' });
      return;
    }

    let result: ReturnType<typeof decideReturnOrCancelRequest>;
    try {
      result = decideReturnOrCancelRequest({
        order,
        meta: existingMeta,
        products: store.products,
        decision,
        adminNote: body.adminNote,
        refundAmountUsd: body.refundAmountUsd,
        actorEmail: user!.email,
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Unable to process request decision.',
      });
      return;
    }

    store.products = result.products;
    store.orderMeta[orderId] = result.orderMeta;
    const reqInfo = result.orderMeta.returnRequest!;
    const reqWord = reqInfo.type === 'cancel' ? 'Cancellation' : 'Return';
    const noteSuffix = reqInfo.adminNote ? ` Note: ${reqInfo.adminNote}` : '';
    const refundSuffix =
      decision === 'refund' && typeof reqInfo.refundAmountUsd === 'number'
        ? ` Refunded $${reqInfo.refundAmountUsd.toFixed(2)}.`
        : '';

    pushNotification(
      store,
      order.id,
      order.customerEmail,
      'order',
      `Order ${order.orderNumber} ${reqWord} ${reqInfo.status.charAt(0).toUpperCase() + reqInfo.status.slice(1)}`,
      `Your ${reqWord.toLowerCase()} request for order ${order.orderNumber} was ${reqInfo.status}.${refundSuffix}${noteSuffix}`,
      'account',
    );
    appendAuditLog(
      store,
      user!.uid,
      user!.email,
      `order.return_${decision}`,
      'order',
      orderId,
      `${reqWord} ${reqInfo.status} on ${order.orderNumber}${refundSuffix}${result.stockRestoredNow ? ' (stock restored)' : ''}`,
    );
    writeStore(store);
    res.json({ ok: true, orderMeta: result.orderMeta, stockRestoredNow: result.stockRestoredNow });
  });

  // Admin: Record artwork approval/rejection and pre-packing quality check on an order
  app.patch('/api/admin/orders/:id/production', writeLimiter, async (req: Request, res: Response) => {
    const user = await requireAdmin(req, res);
    if (!user) return;
    const orderId = String(req.params.id ?? '');
    const store = readStore();
    const order = store.orders.find((o) => o.id === orderId);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    const body = (req.body ?? {}) as {
      artworkStatus?: 'approved' | 'rejected';
      artworkNote?: string;
      qcStatus?: 'passed' | 'failed';
      qcNote?: string;
    };
    if (!body.artworkStatus && !body.qcStatus) {
      res.status(400).json({ error: 'Provide an artwork review decision or a quality check result.' });
      return;
    }

    let meta: MarketplaceOrderMeta = store.orderMeta[orderId] ?? {
      orderId,
      marketplaceStatus: 'order_placed',
      timeline: [
        {
          status: 'order_placed',
          label: ORDER_STATUS_LABELS.order_placed,
          timestamp: order.createdAt,
        },
      ],
      paymentState: order.paymentMethod === 'cash_whatsapp' ? 'pending_cod' : 'confirmed',
    };

    try {
      if (body.artworkStatus === 'approved' || body.artworkStatus === 'rejected') {
        meta = reviewOrderArtwork({
          meta,
          status: body.artworkStatus,
          note: body.artworkNote,
          actorEmail: user!.email,
        });
      }
      if (body.qcStatus === 'passed' || body.qcStatus === 'failed') {
        meta = recordOrderQualityCheck({
          meta,
          status: body.qcStatus,
          note: body.qcNote,
          actorEmail: user!.email,
        });
      }
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Unable to record production step.',
      });
      return;
    }

    store.orderMeta[orderId] = meta;
    // Sync review to any linked production jobs for this order
    store.productionJobs = store.productionJobs.map((job) =>
      job.orderId === orderId
        ? reviewProductionJob({
            job,
            artworkStatus: body.artworkStatus,
            artworkNote: body.artworkNote,
            qcStatus: body.qcStatus,
            qcNote: body.qcNote,
            actorEmail: user!.email,
          })
        : job,
    );

    const summaryParts: string[] = [];
    if (body.artworkStatus) {
      summaryParts.push(`Artwork ${body.artworkStatus}${meta.artworkReview?.note ? `: ${meta.artworkReview.note}` : ''}`);
      pushNotification(
        store,
        order.id,
        order.customerEmail,
        'order',
        `Order ${order.orderNumber} Artwork ${body.artworkStatus === 'approved' ? 'Approved' : 'Needs Update'}`,
        body.artworkStatus === 'approved'
          ? `Your artwork for order ${order.orderNumber} was approved for printing.`
          : `Artwork rejected for order ${order.orderNumber}: ${meta.artworkReview?.note || 'Please contact support.'}`,
        'account',
      );
    }
    if (body.qcStatus) {
      summaryParts.push(`QC ${body.qcStatus}${meta.qualityCheck?.note ? `: ${meta.qualityCheck.note}` : ''}`);
    }

    appendAuditLog(
      store,
      user!.uid,
      user!.email,
      'order.production_step',
      'order',
      orderId,
      `Order ${order.orderNumber}: ${summaryParts.join(' · ')}`,
    );
    writeStore(store);
    res.json({ ok: true, orderMeta: meta });
  });

  // Admin: Courier COD Cash Ledger summary
  app.get('/api/admin/cod-ledger', async (req: Request, res: Response) => {
    const user = await requireAdmin(req, res);
    if (!user) return;
    const store = readStore();
    res.json({ ok: true, ledger: summarizeCourierCodLedger(store.orders, store.orderMeta, currentFxOptions(store)) });
  });

  // Admin: Record cash collected by courier and cash remitted/settled to shop for a COD order
  app.patch('/api/admin/orders/:id/cod-collection', writeLimiter, async (req: Request, res: Response) => {
    const user = await requireAdmin(req, res);
    if (!user) return;
    const orderId = String(req.params.id ?? '');
    const store = readStore();
    const order = store.orders.find((o) => o.id === orderId);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    const body = (req.body ?? {}) as {
      courierName?: string;
      collectedUsd?: number;
      settledUsd?: number;
      note?: string;
    };
    const existingMeta: MarketplaceOrderMeta = store.orderMeta[orderId] ?? {
      orderId,
      marketplaceStatus: 'order_placed',
      timeline: [
        {
          status: 'order_placed',
          label: ORDER_STATUS_LABELS.order_placed,
          timestamp: order.createdAt,
        },
      ],
      paymentState: 'pending_cod',
    };

    let updatedMeta: MarketplaceOrderMeta;
    try {
      updatedMeta = recordCourierCodUpdate(order, existingMeta, body, user!.email);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Unable to record courier COD update.',
      });
      return;
    }

    store.orderMeta[orderId] = updatedMeta;
    const cod = updatedMeta.codCollection!;
    const owed = Math.max(0, Math.round((cod.collectedUsd - cod.settledUsd) * 100) / 100);
    appendAuditLog(
      store,
      user!.uid,
      user!.email,
      'order.cod_collection',
      'order',
      orderId,
      `Order ${order.orderNumber} COD (${cod.courierName || 'Unassigned'}): collected $${cod.collectedUsd.toFixed(2)}, settled $${cod.settledUsd.toFixed(2)}, owed $${owed.toFixed(2)}`,
    );
    writeStore(store);
    res.json({
      ok: true,
      orderMeta: updatedMeta,
      ledger: summarizeCourierCodLedger(store.orders, store.orderMeta, currentFxOptions(store)),
    });
  });

  // Admin: Customer directory derived from real orders
  app.get('/api/admin/customers', async (req: Request, res: Response) => {
    const user = await requireAdmin(req, res);
    if (!user) return;
    const store = readStore();
    const byEmail = new Map<
      string,
      { email: string; name: string; cities: Set<string>; ordersCount: number; totalSpentUsd: number; totalSpentIqd: number; lastOrderAt: number }
    >();
    const fxNow = currentFxOptions(store);
    for (const o of store.orders) {
      const spentUsd = orderRevenueUsd(o, store.orderMeta[o.id]);
      const spentIqd = orderUsdToIqd(o, spentUsd, fxNow);
      const email = o.customerEmail.toLowerCase();
      const prev = byEmail.get(email);
      if (prev) {
        prev.ordersCount += 1;
        prev.totalSpentUsd = Math.round((prev.totalSpentUsd + spentUsd) * 100) / 100;
        prev.totalSpentIqd += spentIqd;
        prev.lastOrderAt = Math.max(prev.lastOrderAt, o.createdAt);
        if (o.city) prev.cities.add(o.city);
      } else {
        byEmail.set(email, {
          email,
          name: o.customerName,
          cities: new Set(o.city ? [o.city] : []),
          ordersCount: 1,
          totalSpentUsd: spentUsd,
          totalSpentIqd: spentIqd,
          lastOrderAt: o.createdAt,
        });
      }
    }
    const customers = Array.from(byEmail.values())
      .map((c) => ({ ...c, cities: Array.from(c.cities) }))
      .sort((a, b) => b.totalSpentUsd - a.totalSpentUsd);
    res.json({ ok: true, customers });
  });

  // Delete authenticated user's personal backend records (GDPR / Account Deletion)
  app.delete('/api/account', writeLimiter, async (req: Request, res: Response) => {
    const user = await verifyBearer(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required to delete account records.' });
      return;
    }
    const store = readStore();
    store.wishlists = store.wishlists.filter(
      (w) => w.ownerUid !== user.uid && !ownsEmail(user, w.ownerEmail),
    );
    store.notifications = store.notifications.filter(
      (n) => n.userUid !== user.uid && !ownsEmail(user, n.userEmail),
    );
    store.looks = store.looks.filter(
      (l) => l.ownerUid !== user.uid && !ownsEmail(user, l.ownerEmail),
    );
    appendAuditLog(store, user.uid, user.email, 'account.delete_data', 'account', user.uid, 'Purged personal wishlists, notifications, and looks');
    writeStore(store);
    res.json({ ok: true });
  });

  const EVENT_BANNERS_DIR = path.resolve(process.cwd(), '.data', 'event-banners');
  const PRODUCT_MODELS_DIR = path.resolve(process.cwd(), '.data', 'product-models');
  const PRODUCT_IMAGES_DIR = path.resolve(process.cwd(), '.data', 'product-images');

  const safeEventImageUrl = (raw: unknown): string | undefined => {
    if (typeof raw !== 'string') return undefined;
    const trimmed = raw.trim();
    if (!trimmed || trimmed.length > 400) return undefined;
    if (trimmed.startsWith('/event-banners/') || trimmed.startsWith('/api/event-banners/')) {
      return trimmed;
    }
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'https:') return parsed.toString();
    } catch {
      return undefined;
    }
    return undefined;
  };

  // Serve owner-uploaded event banners securely from .data/event-banners/
  app.get('/api/event-banners/:filename', (req: Request, res: Response) => {
    const filename = String(req.params.filename ?? '');
    if (!/^[a-zA-Z0-9_-]+\.(png|jpg|jpeg|webp)$/.test(filename)) {
      res.status(400).json({ error: 'Invalid banner filename.' });
      return;
    }
    const resolved = path.resolve(EVENT_BANNERS_DIR, filename);
    if (!resolved.startsWith(EVENT_BANNERS_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Event banner not found.' });
      return;
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.sendFile(resolved);
  });

  // Serve owner-uploaded GLB/GLTF/USDZ 3D garment models securely from .data/product-models/
  app.get('/api/product-models/:filename', (req: Request, res: Response) => {
    const filename = String(req.params.filename ?? '');
    if (!isSafeModelFilename(filename)) {
      res.status(400).json({ error: 'Invalid 3D model filename.' });
      return;
    }
    const resolved = path.resolve(PRODUCT_MODELS_DIR, filename);
    if (!resolved.startsWith(PRODUCT_MODELS_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: '3D model not found.' });
      return;
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    const mime = filename.endsWith('.glb')
      ? 'model/gltf-binary'
      : filename.endsWith('.usdz')
        ? 'model/vnd.usdz+zip'
        : 'model/gltf+json';
    res.setHeader('Content-Type', mime);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.sendFile(resolved);
  });

  // Serve owner-uploaded product photos securely from .data/product-images/
  app.get('/api/product-images/:filename', (req: Request, res: Response) => {
    const filename = String(req.params.filename ?? '');
    if (!isSafeProductImageFilename(filename)) {
      res.status(400).json({ error: 'Invalid product image filename.' });
      return;
    }
    const resolved = path.resolve(PRODUCT_IMAGES_DIR, filename);
    if (!resolved.startsWith(PRODUCT_IMAGES_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Product image not found.' });
      return;
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.sendFile(resolved);
  });

  // Admin: Upload validated GLB/GLTF/USDZ 3D model (max 9 MB binary)
  app.post('/api/admin/products/:id/upload-model', writeLimiter, async (req: Request, res: Response) => {
    const user = await requireAdmin(req, res);
    if (!user) return;
    const productId = String(req.params.id ?? '');
    const store = readStore();
    const idx = store.products.findIndex((p) => p.id === productId);
    if (idx === -1) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    const origName = typeof req.body?.filename === 'string' ? req.body.filename.trim().toLowerCase() : '';
    const ext = origName.endsWith('.glb')
      ? 'glb'
      : origName.endsWith('.gltf')
        ? 'gltf'
        : origName.endsWith('.usdz')
          ? 'usdz'
          : null;
    if (!ext) {
      res.status(400).json({ error: 'Please upload a .glb, .gltf, or .usdz 3D model file.' });
      return;
    }
    const rawB64 = typeof req.body?.dataBase64 === 'string' ? req.body.dataBase64.trim() : '';
    const cleanedB64 = rawB64.includes('base64,') ? rawB64.split('base64,')[1] : rawB64;
    if (!cleanedB64 || !/^[A-Za-z0-9+/=\s]+$/.test(cleanedB64)) {
      res.status(400).json({ error: 'Invalid base64 3D model payload.' });
      return;
    }
    const buffer = Buffer.from(cleanedB64, 'base64');
    const check = validate3dModelBuffer(buffer, ext);
    if (!check.ok) {
      res.status(400).json({ error: check.error });
      return;
    }

    fs.mkdirSync(PRODUCT_MODELS_DIR, { recursive: true });
    const safeId = productId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) || 'prod';
    const filename = `${safeId}_${Date.now()}.${ext}`;
    const destPath = path.resolve(PRODUCT_MODELS_DIR, filename);
    if (!destPath.startsWith(PRODUCT_MODELS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid upload destination.' });
      return;
    }
    fs.writeFileSync(destPath, buffer);
    keepFile(destPath);
    const model3dUrl = `/api/product-models/${filename}`;
    if (ext === 'usdz') {
      const targetManifest = store.garmentManifests.find(
        (m) => m.garmentType === store.products[idx].garmentType,
      );
      if (targetManifest) {
        targetManifest.usdzUrl = model3dUrl;
        targetManifest.updatedAt = Date.now();
        targetManifest.updatedBy = user.email;
      }
    } else {
      store.products[idx] = { ...store.products[idx], model3dUrl, updatedAt: Date.now() };
      const targetManifest = store.garmentManifests.find(
        (m) => m.garmentType === store.products[idx].garmentType,
      );
      if (targetManifest) {
        targetManifest.glbUrl = model3dUrl;
        targetManifest.assetSource = 'licensed_glb';
        targetManifest.updatedAt = Date.now();
        targetManifest.updatedBy = user.email;
      }
    }
    appendAuditLog(store, user.uid, user.email, 'product.model_upload', 'product', productId, `Uploaded 3D model (${ext.toUpperCase()}) for "${store.products[idx].title}"`);
    writeStore(store);
    res.json({ ok: true, model3dUrl, format: ext, product: store.products[idx] });
  });

  // Admin: Upload product image (PNG, JPG, WebP, max 2 MB)
  app.post('/api/admin/products/:id/upload-image', writeLimiter, async (req: Request, res: Response) => {
    const user = await requireAdmin(req, res);
    if (!user) return;
    const productId = String(req.params.id ?? '');
    const store = readStore();
    const idx = store.products.findIndex((p) => p.id === productId);
    if (idx === -1) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    const rawDataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl.trim() : '';
    const match = rawDataUrl.match(/^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/);
    if (!match) {
      res.status(400).json({ error: 'Please upload a PNG, JPG, or WebP image file.' });
      return;
    }
    const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length === 0 || buffer.length > MAX_PRODUCT_IMAGE_BYTES) {
      res.status(400).json({ error: 'Image must be smaller than 2 MB.' });
      return;
    }
    fs.mkdirSync(PRODUCT_IMAGES_DIR, { recursive: true });
    const safeId = productId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) || 'prod';
    const filename = `${safeId}_${Date.now()}.${ext}`;
    const destPath = path.resolve(PRODUCT_IMAGES_DIR, filename);
    if (!destPath.startsWith(PRODUCT_IMAGES_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid upload destination.' });
      return;
    }
    fs.writeFileSync(destPath, buffer);
    keepFile(destPath);
    const imageUrl = `/api/product-images/${filename}`;
    const prevImages = store.products[idx].images.filter((img) => !img.startsWith('/api/product-images/'));
    store.products[idx] = {
      ...store.products[idx],
      customImageUrl: imageUrl,
      images: [imageUrl, ...prevImages].slice(0, 6),
      updatedAt: Date.now(),
    };
    appendAuditLog(store, user.uid, user.email, 'product.image_upload', 'product', productId, `Uploaded photo for "${store.products[idx].title}"`);
    writeStore(store);
    res.json({ ok: true, imageUrl, product: store.products[idx] });
  });

  // Public status for Owner Panel passcode setup (never exposes hash, salt, or owner email)
  app.get('/api/admin/passcode/status', (_req: Request, res: Response) => {
    const envPasscode = process.env.OWNER_ADMIN_PASSCODE?.trim();
    if (envPasscode) {
      res.json({ ok: true, configured: true, source: 'env' });
      return;
    }
    const store = readStore();
    const hasSetup = Boolean(
      store.adminSecurity.ownerPasscodeHash && store.adminSecurity.ownerPasscodeSalt,
    );
    res.json({ ok: true, configured: hasSetup, source: hasSetup ? 'setup' : 'none' });
  });

  // One-time first-run Owner Panel passcode claim (locks itself immediately once configured)
  app.post('/api/admin/passcode/setup', passcodeLimiter, (req: Request, res: Response) => {
    const envPasscode = process.env.OWNER_ADMIN_PASSCODE?.trim();
    const store = readStore();
    if (
      envPasscode ||
      (store.adminSecurity.ownerPasscodeHash && store.adminSecurity.ownerPasscodeSalt)
    ) {
      res.status(409).json({
        error: 'An Owner Panel passcode is already configured. Please unlock using your existing passcode.',
      });
      return;
    }

    if (!isLocalDevRequest(req)) {
      res.status(403).json({
        error: 'Set OWNER_ADMIN_PASSCODE in the server environment to enable the Owner Panel passcode.',
      });
      return;
    }

    const body = (req.body ?? {}) as {
      name?: string;
      email?: string;
      passcode?: string;
      confirmPasscode?: string;
    };
    const email = String(body.email ?? '').trim().toLowerCase();
    const displayName = String(body.name ?? '').trim().slice(0, 60) || 'Store Owner';
    const passcode = typeof body.passcode === 'string' ? body.passcode : '';
    const confirmPasscode = typeof body.confirmPasscode === 'string' ? body.confirmPasscode : '';

    if (!isAuthorizedAdminEmail(email)) {
      res.status(403).json({
        error: 'Enter your registered ASCENT SHOP owner email to claim the Owner Panel passcode.',
      });
      return;
    }
    if (passcode.length < 8 || passcode.length > 128) {
      res.status(400).json({
        error: 'Choose an Owner Panel passcode between 8 and 128 characters.',
      });
      return;
    }
    if (passcode !== confirmPasscode) {
      res.status(400).json({ error: 'Passcodes do not match.' });
      return;
    }

    const { salt, hash } = hashOwnerPasscode(passcode);
    store.adminSecurity.ownerPasscodeSalt = salt;
    store.adminSecurity.ownerPasscodeHash = hash;
    store.adminSecurity.ownerPasscodeEmail = email;
    store.adminSecurity.ownerPasscodeUpdatedAt = Date.now();

    const deviceId = sanitizeDeviceId(req.headers['x-ascent-device-id']);
    const ua = String(req.headers['user-agent'] ?? '').slice(0, 160);
    const ipSummary = String(req.ip || req.socket.remoteAddress || 'unknown').slice(0, 48);

    const session = issueOwnerPasscodeSession(email, displayName, deviceId);
    recordAdminLoginAttempt(store.adminSecurity, {
      email,
      deviceId,
      outcome: 'success',
      ipSummary,
      userAgent: ua,
    });
    appendAuditLog(
      store,
      session.uid,
      email,
      'owner.passcode_setup',
      'security',
      'owner_passcode',
      'Configured one-time Owner Panel passcode (hashed on server).',
    );
    writeStore(store);

    res.status(201).json({
      ok: true,
      token: session.token,
      expiresAt: session.expiresAt,
      owner: {
        uid: session.uid,
        email,
        displayName,
        emailVerified: true,
        authMethod: 'passcode',
      },
    });
  });

  // Owner Panel passcode sign-in (separate from customer sign-in)
  app.post('/api/admin/passcode/login', passcodeLimiter, (req: Request, res: Response) => {
    const body = (req.body ?? {}) as { name?: string; email?: string; passcode?: string };
    const email = String(body.email ?? '').trim().toLowerCase();
    const displayName = String(body.name ?? '').trim().slice(0, 60) || 'Store Owner';
    const passcode = typeof body.passcode === 'string' ? body.passcode : '';
    const deviceId = sanitizeDeviceId(req.headers['x-ascent-device-id']);
    const ua = String(req.headers['user-agent'] ?? '').slice(0, 160);
    const ipSummary = String(req.ip || req.socket.remoteAddress || 'unknown').slice(0, 48);

    if (!isAuthorizedAdminEmail(email)) {
      res.status(403).json({
        error: 'This email is not registered as the ASCENT SHOP store owner.',
      });
      return;
    }

    const envPasscode = process.env.OWNER_ADMIN_PASSCODE?.trim();
    const store = readStore();
    let valid = false;

    if (envPasscode) {
      valid = verifyEnvPasscode(passcode, envPasscode);
    } else if (store.adminSecurity.ownerPasscodeHash && store.adminSecurity.ownerPasscodeSalt) {
      valid = verifyOwnerPasscode(
        passcode,
        store.adminSecurity.ownerPasscodeSalt,
        store.adminSecurity.ownerPasscodeHash,
      );
    } else {
      res.status(400).json({
        error: 'Owner Panel passcode is not set up yet. Complete the one-time setup first.',
      });
      return;
    }

    if (!valid) {
      recordAdminLoginAttempt(store.adminSecurity, {
        email,
        deviceId,
        outcome: 'denied_unauthorized',
        ipSummary,
        userAgent: ua,
      });
      writeStore(store);
      res.status(401).json({ error: 'Incorrect Owner Panel passcode.' });
      return;
    }

    if (store.adminSecurity.requireTrustedDevice) {
      const dev = store.adminSecurity.trustedDevices.find((d) => d.id === deviceId);
      if (dev && dev.status === 'revoked') {
        recordAdminLoginAttempt(store.adminSecurity, {
          email,
          deviceId,
          outcome: 'denied_untrusted_device',
          ipSummary,
          userAgent: ua,
        });
        writeStore(store);
        res.status(403).json({ error: 'This device has been revoked by the store owner.' });
        return;
      }
    }

    const session = issueOwnerPasscodeSession(email, displayName, deviceId);
    recordAdminLoginAttempt(store.adminSecurity, {
      email,
      deviceId,
      outcome: 'success',
      ipSummary,
      userAgent: ua,
    });
    writeStore(store);

    res.json({
      ok: true,
      token: session.token,
      expiresAt: session.expiresAt,
      owner: {
        uid: session.uid,
        email,
        displayName,
        emailVerified: true,
        authMethod: 'passcode',
      },
    });
  });

  app.post('/api/admin/passcode/logout', (req: Request, res: Response) => {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const rawToken = authHeader.slice(7).trim();
      if (rawToken.startsWith(OWNER_PASSCODE_PREFIX)) {
        ownerPasscodeSessions.delete(hashSessionToken(rawToken));
      }
    }
    res.json({ ok: true });
  });

  // Helper to verify admin & return clear actionable errors without weakening security
  const requireAdmin = async (req: Request, res: Response): Promise<VerifiedUser | null> => {
    const passcodeUser = resolveOwnerPasscodeSession(req);
    const user = passcodeUser ?? (await verifyBearer(req));
    const deviceId = sanitizeDeviceId(req.headers['x-ascent-device-id']);
    const ua = String(req.headers['user-agent'] ?? '').slice(0, 160);
    const ipSummary = String(req.ip || req.socket.remoteAddress || 'unknown').slice(0, 48);

    if (!user) {
      res.status(401).json({
        error: 'Please unlock the Owner Panel with your Owner Passcode or sign in with your verified Google account.',
        code: 'AUTH_REQUIRED',
      });
      return null;
    }
    if (!isAuthorizedAdminEmail(user.email)) {
      const s = readStore();
      recordAdminLoginAttempt(s.adminSecurity, {
        email: user.email,
        deviceId,
        outcome: 'denied_unauthorized',
        ipSummary,
        userAgent: ua,
      });
      writeStore(s);
      res.status(403).json({
        error: `Account ${user.email} is not authorized as the ASCENT SHOP store owner.`,
        code: 'NOT_OWNER',
      });
      return null;
    }
    if (!user.emailVerified) {
      res.status(403).json({
        error: 'Your owner email address must be verified before opening the Admin Panel. Use your Owner Passcode or sign in with Google.',
        code: 'EMAIL_UNVERIFIED',
      });
      return null;
    }

    const s = readStore();
    if (s.adminSecurity.requireTrustedDevice) {
      const dev = s.adminSecurity.trustedDevices.find((d) => d.id === deviceId);
      if (dev && dev.status === 'revoked') {
        recordAdminLoginAttempt(s.adminSecurity, {
          email: user.email,
          deviceId,
          outcome: 'denied_untrusted_device',
          ipSummary,
          userAgent: ua,
        });
        writeStore(s);
        res.status(403).json({
          error: 'This device has been revoked by the store owner.',
          code: 'DEVICE_REVOKED',
        });
        return null;
      }
    }
    return user;
  };

  // Admin session check (confirms verified owner identity with backend immediately after login)
  app.get('/api/admin/session-check', async (req: Request, res: Response) => {
    const user = await requireAdmin(req, res);
    if (!user) return;
    const store = readStore();
    const activeEvent = resolveActiveStoreEvent(store.events, new Date());
    res.json({
      ok: true,
      owner: {
        uid: user.uid,
        email: user.email,
        emailVerified: user.emailVerified,
      },
      eventsCount: store.events.length,
      activeEventId: activeEvent?.event.id ?? null,
    });
  });

  // Admin: All Seasonal & Custom Events (Asia/Baghdad + manual owner ON/OFF toggles)
  app.get('/api/admin/events', async (req: Request, res: Response) => {
    const user = await requireAdmin(req, res);
    if (!user) return;
    const store = readStore();
    const now = new Date();
    const baghdad = getBaghdadDateParts(now);
    const activeEvent = resolveActiveStoreEvent(store.events, now);
    res.json({
      ok: true,
      timezone: STORE_TIMEZONE,
      baghdadTime: baghdad.formattedTime,
      activeEventId: activeEvent?.event.id ?? null,
      activeEventSource: activeEvent?.source ?? null,
      events: store.events.map((ev) => ({
        ...ev,
        imageUrl: ev.imageUrl || DEFAULT_EVENT_BANNER_PATHS[ev.id] || '/event-banners/black_friday.jpg',
        status: isEventActiveNow(ev, now),
      })),
    });
  });

  // Admin: Create Custom Event
  app.post('/api/admin/events', writeLimiter, async (req: Request, res: Response) => {
    const user = await requireAdmin(req, res);
    if (!user) return;
    const body = (req.body ?? {}) as {
      name?: string;
      description?: string;
      category?: StoreEventConfig['category'];
      startMonthDay?: string;
      endMonthDay?: string;
      customStartDate?: string;
      customEndDate?: string;
      customHeadline?: string;
      promoBadge?: string;
      ctaLabel?: string;
      accentHex?: string;
      secondaryHex?: string;
      imageUrl?: string;
      overrideMode?: 'auto' | 'force_on' | 'force_off';
    };
    const cleanName = typeof body.name === 'string' ? body.name.trim().slice(0, 80) : '';
    if (!cleanName) {
      res.status(400).json({ error: 'Event name is required.' });
      return;
    }
    const slug = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 32) || 'custom';
    const id = `custom_${slug}_${crypto.randomBytes(2).toString('hex')}`;
    const desc = typeof body.description === 'string' ? body.description.trim().slice(0, 240) : '';
    const headline = typeof body.customHeadline === 'string' && body.customHeadline.trim()
      ? body.customHeadline.trim().slice(0, 120)
      : cleanName;
    const accent = typeof body.accentHex === 'string' && /^#[0-9a-fA-F]{6}$/.test(body.accentHex) ? body.accentHex : '#2563EB';
    const secondary = typeof body.secondaryHex === 'string' && /^#[0-9a-fA-F]{6}$/.test(body.secondaryHex) ? body.secondaryHex : '#7C3AED';
    const startMd =
      typeof body.startMonthDay === 'string' && /^\d{2}-\d{2}$/.test(body.startMonthDay)
        ? body.startMonthDay
        : typeof body.customStartDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.customStartDate)
          ? body.customStartDate.slice(5)
          : '01-01';
    const endMd =
      typeof body.endMonthDay === 'string' && /^\d{2}-\d{2}$/.test(body.endMonthDay)
        ? body.endMonthDay
        : typeof body.customEndDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.customEndDate)
          ? body.customEndDate.slice(5)
          : '01-07';

    const created: StoreEventConfig = {
      id,
      name: cleanName,
      description: desc || undefined,
      category:
        body.category === 'global' ||
        body.category === 'kurdish' ||
        body.category === 'iraqi' ||
        body.category === 'religious' ||
        body.category === 'shopping' ||
        body.category === 'seasonal'
          ? body.category
          : 'shopping',
      priority: 85,
      startMonthDay: startMd,
      endMonthDay: endMd,
      customStartDate:
        typeof body.customStartDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.customStartDate)
          ? body.customStartDate
          : undefined,
      customEndDate:
        typeof body.customEndDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.customEndDate)
          ? body.customEndDate
          : undefined,
      titles: { en: headline, ar: headline, ckb: headline },
      subtitles: { en: desc, ar: desc, ckb: desc },
      ctaLabels: {
        en: typeof body.ctaLabel === 'string' && body.ctaLabel.trim() ? body.ctaLabel.trim().slice(0, 48) : 'Shop Event',
        ar: 'تسوّق الحدث',
        ckb: 'کڕینی بۆنە',
      },
      promoBadge:
        typeof body.promoBadge === 'string' && body.promoBadge.trim()
          ? body.promoBadge.trim().slice(0, 28).toUpperCase()
          : 'FEATURED',
      theme: {
        bannerGradient: `linear-gradient(110deg, #060A1F 0%, ${accent} 55%, ${secondary} 100%)`,
        accentHex: accent,
        secondaryHex: secondary,
        badgeBgClass: 'bg-blue-600 text-white',
        textColorHex: '#FFFFFF',
        motifLabel: cleanName,
      },
      imageUrl: safeEventImageUrl(body.imageUrl) || '/event-banners/black_friday.jpg',
      overrideMode:
        body.overrideMode === 'force_on' || body.overrideMode === 'force_off' || body.overrideMode === 'auto'
          ? body.overrideMode
          : 'force_off',
      discountPercent: sanitizeDiscountPercent((body as { discountPercent?: unknown }).discountPercent, 20),
      isCustom: true,
    };

    const store = readStore();
    store.events.push(created);
    appendAuditLog(store, user.uid, user.email, 'event.create', 'event', created.id, `Created custom event "${created.name}"`);
    writeStore(store);

    const now = new Date();
    const activeEvent = resolveActiveStoreEvent(store.events, now);
    res.status(201).json({
      ok: true,
      event: { ...created, status: isEventActiveNow(created, now) },
      activeEventId: activeEvent?.event.id ?? null,
    });
  });

  // Admin: Update Event (ON/OFF toggle, schedule, name, description, banner, theme)
  app.patch('/api/admin/events/:id', writeLimiter, async (req: Request, res: Response) => {
    const user = await requireAdmin(req, res);
    if (!user) return;
    const id = String(req.params.id ?? '');
    const store = readStore();
    const idx = store.events.findIndex((e) => e.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Event not found.' });
      return;
    }
    const body = (req.body ?? {}) as {
      overrideMode?: 'auto' | 'force_on' | 'force_off';
      name?: string;
      description?: string | null;
      promoBadge?: string;
      ctaLabel?: string;
      customHeadline?: string | null;
      startMonthDay?: string;
      endMonthDay?: string;
      customStartDate?: string | null;
      customEndDate?: string | null;
      imageUrl?: string | null;
      discountPercent?: number;
      theme?: Partial<StoreEventConfig['theme']>;
    };
    const ev: StoreEventConfig = {
      ...store.events[idx],
      titles: { ...store.events[idx].titles },
      subtitles: { ...store.events[idx].subtitles },
      ctaLabels: { ...store.events[idx].ctaLabels },
      theme: { ...store.events[idx].theme },
    };

    if (
      body.overrideMode === 'auto' ||
      body.overrideMode === 'force_on' ||
      body.overrideMode === 'force_off'
    ) {
      ev.overrideMode = body.overrideMode;
    }
    if (body.discountPercent !== undefined) {
      ev.discountPercent = sanitizeDiscountPercent(body.discountPercent, ev.discountPercent ?? 20);
    }
    if (typeof body.name === 'string' && body.name.trim()) {
      ev.name = body.name.trim().slice(0, 80);
    }
    if (body.description === null) {
      delete ev.description;
    } else if (typeof body.description === 'string') {
      const desc = body.description.trim().slice(0, 240);
      ev.description = desc || undefined;
      if (desc) {
        ev.subtitles.en = desc;
      }
    }
    if (typeof body.promoBadge === 'string' && body.promoBadge.trim()) {
      ev.promoBadge = body.promoBadge.trim().slice(0, 28);
    }
    if (typeof body.ctaLabel === 'string' && body.ctaLabel.trim()) {
      ev.ctaLabels.en = body.ctaLabel.trim().slice(0, 48);
    }
    if (body.customHeadline === null || body.customHeadline === '') {
      delete ev.customHeadline;
    } else if (typeof body.customHeadline === 'string') {
      ev.customHeadline = body.customHeadline.trim().slice(0, 120);
    }
    if (typeof body.startMonthDay === 'string' && /^\d{2}-\d{2}$/.test(body.startMonthDay)) {
      ev.startMonthDay = body.startMonthDay;
    }
    if (typeof body.endMonthDay === 'string' && /^\d{2}-\d{2}$/.test(body.endMonthDay)) {
      ev.endMonthDay = body.endMonthDay;
    }
    if (body.customStartDate === null || body.customStartDate === '') {
      delete ev.customStartDate;
    } else if (typeof body.customStartDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.customStartDate)) {
      ev.customStartDate = body.customStartDate;
    }
    if (body.customEndDate === null || body.customEndDate === '') {
      delete ev.customEndDate;
    } else if (typeof body.customEndDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.customEndDate)) {
      ev.customEndDate = body.customEndDate;
    }
    if (body.imageUrl === null || body.imageUrl === '') {
      ev.imageUrl = DEFAULT_EVENT_BANNER_PATHS[ev.id] || '/event-banners/black_friday.jpg';
    } else if (typeof body.imageUrl === 'string') {
      const safe = safeEventImageUrl(body.imageUrl);
      if (!safe) {
        res.status(400).json({ error: 'Invalid banner image URL. Use https:// or upload an image file.' });
        return;
      }
      ev.imageUrl = safe;
    }
    if (body.theme && typeof body.theme === 'object') {
      if (typeof body.theme.accentHex === 'string' && /^#[0-9a-fA-F]{6}$/.test(body.theme.accentHex)) {
        ev.theme.accentHex = body.theme.accentHex;
      }
      if (typeof body.theme.secondaryHex === 'string' && /^#[0-9a-fA-F]{6}$/.test(body.theme.secondaryHex)) {
        ev.theme.secondaryHex = body.theme.secondaryHex;
      }
      if (typeof body.theme.bannerGradient === 'string' && body.theme.bannerGradient.trim()) {
        ev.theme.bannerGradient = body.theme.bannerGradient.trim().slice(0, 180);
      } else if (body.theme.accentHex || body.theme.secondaryHex) {
        ev.theme.bannerGradient = `linear-gradient(110deg, #060A1F 0%, ${ev.theme.accentHex} 55%, ${ev.theme.secondaryHex} 100%)`;
      }
      if (typeof body.theme.motifLabel === 'string' && body.theme.motifLabel.trim()) {
        ev.theme.motifLabel = body.theme.motifLabel.trim().slice(0, 48);
      }
    }

    store.events[idx] = ev;
    appendAuditLog(
      store,
      user.uid,
      user.email,
      'event.update',
      'event',
      ev.id,
      `Event "${ev.name}" → ${ev.overrideMode}`,
    );
    writeStore(store);
    const now = new Date();
    const activeEvent = resolveActiveStoreEvent(store.events, now);
    res.json({
      ok: true,
      event: {
        ...ev,
        imageUrl: ev.imageUrl || DEFAULT_EVENT_BANNER_PATHS[ev.id] || '/event-banners/black_friday.jpg',
        status: isEventActiveNow(ev, now),
      },
      activeEventId: activeEvent?.event.id ?? null,
    });
  });

  // Admin: Upload custom event picture (PNG, JPEG, or WebP, max 2 MB)
  app.post('/api/admin/events/:id/upload-banner', writeLimiter, async (req: Request, res: Response) => {
    const user = await requireAdmin(req, res);
    if (!user) return;
    const id = String(req.params.id ?? '');
    const store = readStore();
    const idx = store.events.findIndex((e) => e.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Event not found.' });
      return;
    }
    const rawDataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl.trim() : '';
    const match = rawDataUrl.match(/^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/);
    if (!match) {
      res.status(400).json({ error: 'Please upload a PNG, JPG, or WebP image file.' });
      return;
    }
    const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length === 0 || buffer.length > 2 * 1024 * 1024) {
      res.status(400).json({ error: 'Image must be smaller than 2 MB.' });
      return;
    }

    fs.mkdirSync(EVENT_BANNERS_DIR, { recursive: true });
    const safeId = id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) || 'event';
    const filename = `${safeId}_${Date.now()}.${ext}`;
    const destPath = path.resolve(EVENT_BANNERS_DIR, filename);
    if (!destPath.startsWith(EVENT_BANNERS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid upload destination.' });
      return;
    }
    fs.writeFileSync(destPath, buffer);
    keepFile(destPath);

    const newUrl = `/api/event-banners/${filename}`;
    store.events[idx] = { ...store.events[idx], imageUrl: newUrl };
    appendAuditLog(store, user.uid, user.email, 'event.banner_upload', 'event', id, `Uploaded custom banner for "${store.events[idx].name}"`);
    writeStore(store);

    const now = new Date();
    const activeEvent = resolveActiveStoreEvent(store.events, now);
    res.json({
      ok: true,
      imageUrl: newUrl,
      event: { ...store.events[idx], status: isEventActiveNow(store.events[idx], now) },
      activeEventId: activeEvent?.event.id ?? null,
    });
  });

  // Admin: Delete custom event only (built-in 22 events cannot be deleted)
  app.delete('/api/admin/events/:id', writeLimiter, async (req: Request, res: Response) => {
    const user = await requireAdmin(req, res);
    if (!user) return;
    const id = String(req.params.id ?? '');
    const store = readStore();
    const target = store.events.find((e) => e.id === id);
    if (!target) {
      res.status(404).json({ error: 'Event not found.' });
      return;
    }
    if (!target.isCustom) {
      res.status(400).json({ error: 'Built-in seasonal events cannot be deleted. Turn them OFF instead.' });
      return;
    }
    store.events = store.events.filter((e) => e.id !== id);
    appendAuditLog(store, user.uid, user.email, 'event.delete', 'event', id, `Deleted custom event "${target.name}"`);
    writeStore(store);
    const activeEvent = resolveActiveStoreEvent(store.events, new Date());
    res.json({ ok: true, activeEventId: activeEvent?.event.id ?? null });
  });

  // Admin: Live Exchange Rates & FX Configuration (USD <-> IQD)
  app.get('/api/admin/fx', async (req: Request, res: Response) => {
    const user = await requireAdmin(req, res);
    if (!user) return;
    const store = readStore();
    res.json({
      ok: true,
      fxConfig: store.fxConfig,
      fx: computeFxSnapshot(store.fxConfig, store.fxCache),
    });
  });

  app.patch('/api/admin/fx', writeLimiter, async (req: Request, res: Response) => {
    const user = await requireAdmin(req, res);
    if (!user) return;
    const body = (req.body ?? {}) as Partial<FxRateConfig>;
    const store = readStore();
    const next: FxRateConfig = { ...store.fxConfig };
    if (
      body.mode === 'live_api' ||
      body.mode === 'market_override' ||
      body.mode === 'manual_fallback'
    ) {
      next.mode = body.mode;
    }
    if (typeof body.marketUsdToIqdRate === 'number' && Number.isFinite(body.marketUsdToIqdRate)) {
      next.marketUsdToIqdRate = Math.min(5000, Math.max(500, Math.round(body.marketUsdToIqdRate)));
    }
    if (typeof body.manualFallbackUsdToIqdRate === 'number' && Number.isFinite(body.manualFallbackUsdToIqdRate)) {
      next.manualFallbackUsdToIqdRate = Math.min(
        5000,
        Math.max(500, Math.round(body.manualFallbackUsdToIqdRate)),
      );
    }
    if (typeof body.iqdRoundingStep === 'number' && Number.isFinite(body.iqdRoundingStep)) {
      const allowedSteps = [1, 50, 100, 250, 500, 1000];
      const closest = allowedSteps.reduce((best, cur) =>
        Math.abs(cur - body.iqdRoundingStep!) < Math.abs(best - body.iqdRoundingStep!) ? cur : best,
      );
      next.iqdRoundingStep = closest;
    }
    if (typeof body.staleAfterHours === 'number' && Number.isFinite(body.staleAfterHours)) {
      next.staleAfterHours = Math.min(168, Math.max(1, Math.round(body.staleAfterHours)));
    }
    store.fxConfig = next;
    appendAuditLog(
      store,
      user.uid,
      user.email,
      'fx.config_update',
      'fx',
      'USD_IQD',
      `Mode=${next.mode}, Market=${next.marketUsdToIqdRate}, Fallback=${next.manualFallbackUsdToIqdRate}, Step=${next.iqdRoundingStep}`,
    );
    writeStore(store);
    res.json({ ok: true, fxConfig: next, fx: computeFxSnapshot(next, store.fxCache) });
  });

  app.post('/api/admin/fx/refresh', writeLimiter, async (req: Request, res: Response) => {
    const user = await requireAdmin(req, res);
    if (!user) return;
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
    appendAuditLog(
      store,
      user.uid,
      user.email,
      'fx.manual_refresh',
      'fx',
      'USD_IQD',
      result.ok ? `Refreshed live USD→IQD = ${result.rate}` : `FX refresh failed: ${result.error}`,
    );
    writeStore(store);
    res.json({
      ok: result.ok,
      fxConfig: store.fxConfig,
      fx: computeFxSnapshot(store.fxConfig, store.fxCache),
      ...(result.error ? { error: result.error } : {}),
    });
  });

  // Admin: Languages Configuration (Strictly EN, AR, CKB)
  app.get('/api/admin/languages', async (req: Request, res: Response) => {
    const user = await requireAdmin(req, res);
    if (!user) return;
    const store = readStore();
    res.json({ ok: true, languages: store.languages });
  });

  app.patch('/api/admin/languages', writeLimiter, async (req: Request, res: Response) => {
    const user = await requireAdmin(req, res);
    if (!user) return;
    const body = (req.body ?? {}) as { languages?: Array<Partial<LanguageConfig>> };
    const store = readStore();
    if (Array.isArray(body.languages)) {
      const updated = store.languages.map((lang) => {
        const patch = body.languages!.find((p) => p.code === lang.code);
        if (!patch) return lang;
        return {
          ...lang,
          enabled: typeof patch.enabled === 'boolean' ? patch.enabled : lang.enabled,
          isDefault: typeof patch.isDefault === 'boolean' ? patch.isDefault : lang.isDefault,
        };
      });
      // Guarantee at least one enabled & exactly one default
      if (!updated.some((l) => l.enabled)) updated[0].enabled = true;
      const defaultIdx = updated.findIndex((l) => l.isDefault && l.enabled);
      const chosenDefault = defaultIdx >= 0 ? defaultIdx : updated.findIndex((l) => l.enabled);
      store.languages = updated.map((l, i) => ({ ...l, isDefault: i === chosenDefault }));
      appendAuditLog(
        store,
        user.uid,
        user.email,
        'languages.update',
        'languages',
        'store',
        store.languages.map((l) => `${l.code}:${l.enabled ? 'on' : 'off'}${l.isDefault ? '*' : ''}`).join(', '),
      );
      writeStore(store);
    }
    res.json({ ok: true, languages: store.languages });
  });

  // Admin: Notifications Broadcast + History
  app.get('/api/admin/notifications/broadcast', async (req: Request, res: Response) => {
    const user = await requireAdmin(req, res);
    if (!user) return;
    const store = readStore();
    res.json({ ok: true, broadcasts: store.broadcastLogs.slice(0, 60) });
  });

  app.post('/api/admin/notifications/broadcast', writeLimiter, async (req: Request, res: Response) => {
    const user = await requireAdmin(req, res);
    if (!user) return;
    const body = (req.body ?? {}) as {
      title?: string;
      body?: string;
      type?: NotificationItem['type'];
      audience?: 'all_customers' | 'recent_buyers';
    };
    const title = String(body.title ?? '').trim().slice(0, 100);
    const msg = String(body.body ?? '').trim().slice(0, 320);
    if (!title || !msg) {
      res.status(400).json({ error: 'Title and message are required.' });
      return;
    }
    const store = readStore();
    const audience: 'all_customers' | 'recent_buyers' =
      body.audience === 'recent_buyers' ? 'recent_buyers' : 'all_customers';
    const recipientEmails = new Set<string>();
    const cutoff = Date.now() - 30 * 86400_000;
    for (const o of store.orders) {
      if (audience === 'all_customers' || o.createdAt >= cutoff) {
        if (o.customerEmail) recipientEmails.add(o.customerEmail.toLowerCase());
      }
    }
    const noteType: NotificationItem['type'] =
      body.type === 'promo' || body.type === 'order' || body.type === 'security' || body.type === 'system'
        ? body.type
        : 'promo';
    for (const email of recipientEmails) {
      pushNotification(store, 'broadcast', email, noteType, title, msg, 'home');
    }
    const log: AdminBroadcastLog = {
      id: `bc_${Date.now().toString(36)}`,
      title,
      body: msg,
      type: noteType,
      audience,
      recipientCount: recipientEmails.size,
      sentBy: user.email,
      createdAt: Date.now(),
    };
    store.broadcastLogs = [log, ...store.broadcastLogs].slice(0, 100);
    appendAuditLog(
      store,
      user.uid,
      user.email,
      'notification.broadcast',
      'notification',
      log.id,
      `Sent "${title}" to ${log.recipientCount} customer(s)`,
    );
    writeStore(store);
    res.json({ ok: true, broadcast: log, broadcasts: store.broadcastLogs.slice(0, 60) });
  });

  // Admin: Security (2FA TOTP, Trusted Devices, Recovery Codes, Login Activity)
  const buildPublicSecurityState = (
    store: AscentStoreData,
    deviceId: string,
  ): AdminSecurityPublicState => {
    const dev = store.adminSecurity.trustedDevices.find((d) => d.id === deviceId);
    return {
      totpEnabled: store.adminSecurity.totpEnabled,
      requireTrustedDevice: store.adminSecurity.requireTrustedDevice,
      sessionTtlMinutes: store.adminSecurity.sessionTtlMinutes,
      recoveryCodesRemaining: store.adminSecurity.recoveryCodeHashes.length,
      trustedDevices: store.adminSecurity.trustedDevices.slice(0, 40),
      recentLogins: store.adminSecurity.recentLogins.slice(0, 60),
      currentDeviceId: deviceId,
      currentDeviceTrusted: dev?.status === 'approved',
      recoveryInstructions:
        'If locked out of 2FA or a revoked device, sign in with your verified owner Google/Firebase email and use one of your single-use scrypt-hashed recovery codes. Server owners can also reset adminSecurity in .data/ascent-store.json on the host machine.',
    };
  };

  app.get('/api/admin/security/status', async (req: Request, res: Response) => {
    const user = await requireAdmin(req, res);
    if (!user) return;
    const deviceId = sanitizeDeviceId(req.headers['x-ascent-device-id']);
    const ua = String(req.headers['user-agent'] ?? '').slice(0, 160);
    const store = readStore();
    const existing = store.adminSecurity.trustedDevices.find((d) => d.id === deviceId);
    if (existing) {
      existing.lastSeenAt = Date.now();
      existing.lastEmail = user.email;
    } else {
      store.adminSecurity.trustedDevices = [
        {
          id: deviceId,
          label: `Browser (${deviceId.slice(-6)})`,
          userAgent: ua,
          status: (store.adminSecurity.trustedDevices.length === 0 ? 'approved' : 'pending') as
            | 'approved'
            | 'pending',
          createdAt: Date.now(),
          lastSeenAt: Date.now(),
          lastEmail: user.email,
        },
        ...store.adminSecurity.trustedDevices,
      ].slice(0, 30);
    }
    recordAdminLoginAttempt(store.adminSecurity, {
      email: user.email,
      deviceId,
      outcome: 'success',
      ipSummary: String(req.ip || req.socket.remoteAddress || 'unknown').slice(0, 48),
      userAgent: ua,
    });
    writeStore(store);
    res.json({ ok: true, security: buildPublicSecurityState(store, deviceId) });
  });

  app.patch('/api/admin/security/policy', writeLimiter, async (req: Request, res: Response) => {
    const user = await requireAdmin(req, res);
    if (!user) return;
    const body = (req.body ?? {}) as { requireTrustedDevice?: boolean; sessionTtlMinutes?: number };
    const store = readStore();
    if (typeof body.requireTrustedDevice === 'boolean') {
      store.adminSecurity.requireTrustedDevice = body.requireTrustedDevice;
    }
    if (typeof body.sessionTtlMinutes === 'number' && Number.isFinite(body.sessionTtlMinutes)) {
      store.adminSecurity.sessionTtlMinutes = Math.min(480, Math.max(15, Math.round(body.sessionTtlMinutes)));
    }
    appendAuditLog(
      store,
      user.uid,
      user.email,
      'security.policy_update',
      'security',
      'admin',
      `RequireTrustedDevice=${store.adminSecurity.requireTrustedDevice}, SessionTTL=${store.adminSecurity.sessionTtlMinutes}m`,
    );
    writeStore(store);
    const deviceId = sanitizeDeviceId(req.headers['x-ascent-device-id']);
    res.json({ ok: true, security: buildPublicSecurityState(store, deviceId) });
  });

  app.post('/api/admin/security/2fa/setup', writeLimiter, async (req: Request, res: Response) => {
    const user = await requireAdmin(req, res);
    if (!user) return;
    const store = readStore();
    const secret = generateBase32Secret(20);
    store.adminSecurity.pendingTotpSecretBase32 = secret;
    writeStore(store);
    res.json({
      ok: true,
      secretBase32: secret,
      otpauthUri: buildTotpOtpauthUri(secret, user.email),
    });
  });

  app.post('/api/admin/security/2fa/verify-enable', writeLimiter, async (req: Request, res: Response) => {
    const user = await requireAdmin(req, res);
    if (!user) return;
    const code = String((req.body as { code?: string } | undefined)?.code ?? '');
    const store = readStore();
    const pending = store.adminSecurity.pendingTotpSecretBase32;
    if (!pending) {
      res.status(400).json({ error: 'Start 2FA setup first.' });
      return;
    }
    if (!verifyTotpCode(pending, code)) {
      res.status(400).json({ error: 'Invalid 6-digit authenticator code.' });
      return;
    }
    const recovery = generateRecoveryCodes(6);
    store.adminSecurity.totpSecretBase32 = pending;
    delete store.adminSecurity.pendingTotpSecretBase32;
    store.adminSecurity.totpEnabled = true;
    store.adminSecurity.recoveryCodeHashes = recovery.hashes;
    pushNotification(
      store,
      user.uid,
      user.email,
      'security',
      'Owner 2FA Enabled',
      'Authenticator app 2FA and 6 recovery codes are now active on your Ascent Shop admin account.',
      'admin',
    );
    appendAuditLog(store, user.uid, user.email, 'security.2fa_enable', 'security', 'admin', 'Enabled TOTP 2FA');
    writeStore(store);
    const deviceId = sanitizeDeviceId(req.headers['x-ascent-device-id']);
    res.json({
      ok: true,
      recoveryCodes: recovery.plainCodes,
      security: buildPublicSecurityState(store, deviceId),
    });
  });

  app.post('/api/admin/security/2fa/disable', writeLimiter, async (req: Request, res: Response) => {
    const user = await requireAdmin(req, res);
    if (!user) return;
    const code = String((req.body as { code?: string } | undefined)?.code ?? '');
    const store = readStore();
    const secret = store.adminSecurity.totpSecretBase32;
    const okTotp = secret ? verifyTotpCode(secret, code) : false;
    let okRecovery = false;
    if (!okTotp) {
      const idx = store.adminSecurity.recoveryCodeHashes.findIndex((h) => verifyRecoveryCode(code, h));
      if (idx >= 0) {
        okRecovery = true;
        store.adminSecurity.recoveryCodeHashes.splice(idx, 1);
      }
    }
    if (!okTotp && !okRecovery) {
      recordAdminLoginAttempt(store.adminSecurity, {
        email: user.email,
        deviceId: sanitizeDeviceId(req.headers['x-ascent-device-id']),
        outcome: 'denied_2fa',
        ipSummary: String(req.ip || 'unknown').slice(0, 48),
        userAgent: String(req.headers['user-agent'] ?? '').slice(0, 160),
      });
      writeStore(store);
      res.status(400).json({ error: 'Valid 6-digit code or recovery code required to disable 2FA.' });
      return;
    }
    store.adminSecurity.totpEnabled = false;
    delete store.adminSecurity.totpSecretBase32;
    store.adminSecurity.recoveryCodeHashes = [];
    appendAuditLog(
      store,
      user.uid,
      user.email,
      'security.2fa_disable',
      'security',
      'admin',
      okRecovery ? 'Disabled TOTP 2FA using recovery code' : 'Disabled TOTP 2FA',
    );
    writeStore(store);
    const deviceId = sanitizeDeviceId(req.headers['x-ascent-device-id']);
    res.json({ ok: true, security: buildPublicSecurityState(store, deviceId) });
  });

  app.post('/api/admin/security/devices/approve', writeLimiter, async (req: Request, res: Response) => {
    const user = await requireAdmin(req, res);
    if (!user) return;
    const targetId = sanitizeDeviceId((req.body as { deviceId?: string } | undefined)?.deviceId);
    const store = readStore();
    const dev = store.adminSecurity.trustedDevices.find((d) => d.id === targetId);
    if (!dev) {
      res.status(404).json({ error: 'Device not found.' });
      return;
    }
    dev.status = 'approved';
    dev.lastSeenAt = Date.now();
    appendAuditLog(store, user.uid, user.email, 'security.device_approve', 'device', targetId, `Approved device ${dev.label}`);
    writeStore(store);
    res.json({ ok: true, security: buildPublicSecurityState(store, sanitizeDeviceId(req.headers['x-ascent-device-id'])) });
  });

  app.post('/api/admin/security/devices/revoke', writeLimiter, async (req: Request, res: Response) => {
    const user = await requireAdmin(req, res);
    if (!user) return;
    const targetId = sanitizeDeviceId((req.body as { deviceId?: string } | undefined)?.deviceId);
    const store = readStore();
    const dev = store.adminSecurity.trustedDevices.find((d) => d.id === targetId);
    if (!dev) {
      res.status(404).json({ error: 'Device not found.' });
      return;
    }
    dev.status = 'revoked';
    pushNotification(
      store,
      user.uid,
      user.email,
      'security',
      'Admin Device Revoked',
      `Device "${dev.label}" was revoked from owner admin access.`,
      'admin',
    );
    appendAuditLog(store, user.uid, user.email, 'security.device_revoke', 'device', targetId, `Revoked device ${dev.label}`);
    writeStore(store);
    res.json({ ok: true, security: buildPublicSecurityState(store, sanitizeDeviceId(req.headers['x-ascent-device-id'])) });
  });

  app.post('/api/admin/security/recovery-codes/regenerate', writeLimiter, async (req: Request, res: Response) => {
    const user = await requireAdmin(req, res);
    if (!user) return;
    const store = readStore();
    if (!store.adminSecurity.totpEnabled) {
      res.status(400).json({ error: 'Enable 2FA first before regenerating recovery codes.' });
      return;
    }
    const recovery = generateRecoveryCodes(6);
    store.adminSecurity.recoveryCodeHashes = recovery.hashes;
    appendAuditLog(store, user.uid, user.email, 'security.recovery_regenerate', 'security', 'admin', 'Regenerated 6 owner recovery codes');
    writeStore(store);
    res.json({
      ok: true,
      recoveryCodes: recovery.plainCodes,
      security: buildPublicSecurityState(store, sanitizeDeviceId(req.headers['x-ascent-device-id'])),
    });
  });

  // Owner-only 6-Month Development Roadmap & Progress Tracker
  app.get('/api/admin/roadmap', async (req: Request, res: Response) => {
    const user = await requireAdmin(req, res);
    if (!user) return;
    const store = readStore();
    const roadmap = sanitizeRoadmapState(store.roadmap);
    res.json({ ok: true, roadmap });
  });

  app.put('/api/admin/roadmap', writeLimiter, async (req: Request, res: Response) => {
    const user = await requireAdmin(req, res);
    if (!user) return;
    const body = (req.body ?? {}) as { roadmap?: unknown };
    if (!body.roadmap || typeof body.roadmap !== 'object') {
      res.status(400).json({ error: 'Valid roadmap payload is required.' });
      return;
    }
    const store = readStore();
    const nextRoadmap = sanitizeRoadmapState(body.roadmap, new Date().toISOString());
    nextRoadmap.updatedAt = new Date().toISOString();
    store.roadmap = nextRoadmap;
    writeStore(store);
    res.json({ ok: true, roadmap: nextRoadmap });
  });

  // Register 3D customization manifest, authoritative print pricing, PNG/PDF/SVG/CMYK TIFF production engine, AR QR, and AI try-on queue routes
  registerCustomizationRoutes({
    app,
    readStore,
    writeStore,
    verifyBearer,
    requireAdmin,
    writeLimiter,
  });

  // Ensure helper import is used by TS check
  void ORDER_STATUS_SEQUENCE;
}
