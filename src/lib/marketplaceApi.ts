import type {
  DesignSide,
  OrderCustomizationSnapshot,
  OrderDesignAssetRecord,
  OrderRecord,
  OrderSnapshotItem,
  OrderSnapshotLayer,
  PrintSizeCategory,
} from '../types/studio';
import { auth, getCurrentIdToken } from './firebase';
import type {
  AdminBroadcastLog,
  AdminSecurityPublicState,
  AnalyticsEvent,
  AuditLogEntry,
  CouponSpec,
  FxRateConfig,
  FxRateSnapshot,
  LanguageConfig,
  MarketplaceCategoryId,
  MarketplaceOrderStatus,
  MarketplaceProduct,
  NotificationItem,
  PlatformSettings,
  PromotionCampaign,
  ReviewRecord,
  RewardTransaction,
  SellerProfile,
  SupportTicket,
  WishlistCollection,
} from '../types/marketplace';
import type { EvaluatedActiveEvent, StoreEventConfig } from './events';
import type { RoadmapState } from './roadmap';
import type { MarketplaceOrderMeta } from '../../server/marketplaceStore';

function getBrowserDeviceId(): string {
  try {
    const key = 'ascent_admin_device_id';
    let id = localStorage.getItem(key);
    if (!id) {
      id = `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem(key, id);
    }
    return id;
  } catch {
    return 'dev_browser_default';
  }
}

// In-memory only Owner Panel passcode token (never written to localStorage/sessionStorage)
let ownerPasscodeToken: string | null = null;

export function setOwnerPasscodeToken(token: string | null): void {
  ownerPasscodeToken = token && token.startsWith('ascent_owner_') ? token : null;
}

export function hasOwnerPasscodeToken(): boolean {
  return Boolean(ownerPasscodeToken);
}

export async function getAdminHeaders(json = true): Promise<Record<string, string>> {
  return getHeaders(json, false);
}

async function getHeaders(json = true, forceRefresh = false): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'X-Ascent-Device-Id': getBrowserDeviceId(),
  };
  if (json) headers['Content-Type'] = 'application/json';
  if (ownerPasscodeToken) {
    headers.Authorization = `Bearer ${ownerPasscodeToken}`;
    return headers;
  }
  try {
    const token = await getCurrentIdToken(forceRefresh);
    if (token) headers.Authorization = `Bearer ${token}`;
  } catch {
    // Unauthenticated or local fallback session
  }
  return headers;
}

export async function fetchAdminPasscodeStatusApi(): Promise<{
  ok: boolean;
  configured: boolean;
  source: 'env' | 'setup' | 'none';
}> {
  const res = await fetch('/api/admin/passcode/status');
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    configured?: boolean;
    source?: 'env' | 'setup' | 'none';
  };
  return {
    ok: res.ok,
    configured: Boolean(data.configured),
    source: data.source ?? 'none',
  };
}

export async function setupAdminPasscodeApi(payload: {
  name: string;
  email: string;
  passcode: string;
  confirmPasscode: string;
}): Promise<{ ok: boolean; owner?: { uid: string; email: string; displayName: string }; error?: string }> {
  const res = await fetch('/api/admin/passcode/setup', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Ascent-Device-Id': getBrowserDeviceId(),
    },
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    token?: string;
    owner?: { uid: string; email: string; displayName: string };
    error?: string;
  };
  if (!res.ok || !data.token || !data.owner) {
    return { ok: false, error: data.error || 'Could not configure Owner Panel passcode.' };
  }
  setOwnerPasscodeToken(data.token);
  return { ok: true, owner: data.owner };
}

export async function loginAdminPasscodeApi(payload: {
  name: string;
  email: string;
  passcode: string;
}): Promise<{ ok: boolean; owner?: { uid: string; email: string; displayName: string }; error?: string }> {
  const res = await fetch('/api/admin/passcode/login', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Ascent-Device-Id': getBrowserDeviceId(),
    },
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    token?: string;
    owner?: { uid: string; email: string; displayName: string };
    error?: string;
  };
  if (!res.ok || !data.token || !data.owner) {
    return { ok: false, error: data.error || 'Incorrect Owner Panel passcode.' };
  }
  setOwnerPasscodeToken(data.token);
  return { ok: true, owner: data.owner };
}

export async function logoutAdminPasscodeApi(): Promise<void> {
  const token = ownerPasscodeToken;
  setOwnerPasscodeToken(null);
  if (!token) return;
  try {
    await fetch('/api/admin/passcode/logout', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'X-Ascent-Device-Id': getBrowserDeviceId(),
      },
    });
  } catch {
    // Ignore logout network error
  }
}

export async function checkAdminSessionApi(): Promise<{
  ok: boolean;
  owner?: { uid: string; email: string; emailVerified: boolean };
  eventsCount?: number;
  activeEventId?: string | null;
  code?: string;
  error?: string;
}> {
  let res = await fetch('/api/admin/session-check', { headers: await getHeaders(false, true) });
  if (res.status === 401 && auth.currentUser) {
    res = await fetch('/api/admin/session-check', { headers: await getHeaders(false, true) });
  }
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    owner?: { uid: string; email: string; emailVerified: boolean };
    eventsCount?: number;
    activeEventId?: string | null;
    code?: string;
    error?: string;
  };
  if (!res.ok) {
    return {
      ok: false,
      code: data.code,
      error: data.error || 'Owner authorization check failed.',
    };
  }
  return {
    ok: true,
    owner: data.owner,
    eventsCount: data.eventsCount,
    activeEventId: data.activeEventId ?? null,
  };
}

export async function fetchMarketplaceProducts(params?: {
  q?: string;
  category?: MarketplaceCategoryId | 'all';
  sort?: string;
}): Promise<MarketplaceProduct[]> {
  const qs = new URLSearchParams();
  if (params?.q) qs.set('q', params.q);
  if (params?.category && params.category !== 'all') qs.set('category', params.category);
  if (params?.sort) qs.set('sort', params.sort);
  const res = await fetch(`/api/products?${qs.toString()}`);
  if (!res.ok) throw new Error('Unable to load marketplace products.');
  const data = (await res.json()) as { products?: MarketplaceProduct[] };
  return Array.isArray(data.products) ? data.products : [];
}

export async function createSellerProductApi(
  payload: Partial<MarketplaceProduct>,
): Promise<MarketplaceProduct> {
  const res = await fetch('/api/products', {
    method: 'POST',
    headers: await getHeaders(true),
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as {
    product?: MarketplaceProduct;
    error?: string;
  };
  if (!res.ok || !data.product) throw new Error(data.error || 'Could not create product.');
  return data.product;
}

export async function updateSellerProductApi(
  productId: string,
  patch: Partial<MarketplaceProduct>,
): Promise<MarketplaceProduct> {
  const res = await fetch(`/api/products/${encodeURIComponent(productId)}`, {
    method: 'PATCH',
    headers: await getHeaders(true),
    body: JSON.stringify(patch),
  });
  const data = (await res.json().catch(() => ({}))) as {
    product?: MarketplaceProduct;
    error?: string;
  };
  if (!res.ok || !data.product) throw new Error(data.error || 'Could not update product.');
  return data.product;
}

export async function deleteMarketplaceProductApi(productId: string): Promise<void> {
  const res = await fetch(`/api/products/${encodeURIComponent(productId)}`, {
    method: 'DELETE',
    headers: await getHeaders(false),
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error || 'Could not delete product.');
  }
}

export async function recordAnalyticsEventApi(
  event: Omit<AnalyticsEvent, 'id' | 'createdAt'>,
): Promise<void> {
  try {
    await fetch('/api/analytics/event', {
      method: 'POST',
      headers: await getHeaders(true),
      body: JSON.stringify(event),
    });
  } catch {
    // Non-blocking telemetry
  }
}

export async function fetchTrendsApi(): Promise<{
  rising: MarketplaceProduct[];
  trending: MarketplaceProduct[];
  totalEvents: number;
  hasActivity: boolean;
}> {
  const res = await fetch('/api/trends');
  if (!res.ok) throw new Error('Unable to fetch trend data.');
  return (await res.json()) as {
    rising: MarketplaceProduct[];
    trending: MarketplaceProduct[];
    totalEvents: number;
    hasActivity: boolean;
  };
}

export async function runAiTrendDiscoveryApi(): Promise<{
  summary: string;
  signals: Array<{ productTitle: string; reason: string; momentum: string }>;
  dataBasis: string;
}> {
  const res = await fetch('/api/ai/trends', {
    method: 'POST',
    headers: await getHeaders(true),
    body: JSON.stringify({}),
  });
  const data = (await res.json().catch(() => ({}))) as {
    summary?: string;
    signals?: Array<{ productTitle: string; reason: string; momentum: string }>;
    dataBasis?: string;
    error?: string;
  };
  if (!res.ok) throw new Error(data.error || 'AI Trend Discovery is currently unavailable.');
  return {
    summary: data.summary ?? '',
    signals: Array.isArray(data.signals) ? data.signals : [],
    dataBasis: data.dataBasis ?? 'Live store catalog and engagement records',
  };
}

export async function askAiShoppingAssistantApi(
  prompt: string,
  context?: { currency?: string; category?: string },
): Promise<{
  reply: string;
  recommendedProductIds: string[];
}> {
  const res = await fetch('/api/ai/assistant', {
    method: 'POST',
    headers: await getHeaders(true),
    body: JSON.stringify({ prompt, context }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    reply?: string;
    recommendedProductIds?: string[];
    error?: string;
  };
  if (!res.ok) throw new Error(data.error || 'AI Shopping Assistant is unavailable.');
  return {
    reply: data.reply ?? '',
    recommendedProductIds: Array.isArray(data.recommendedProductIds)
      ? data.recommendedProductIds
      : [],
  };
}

export async function askAiSupportAssistantApi(prompt: string): Promise<{ reply: string }> {
  const res = await fetch('/api/ai/support', {
    method: 'POST',
    headers: await getHeaders(true),
    body: JSON.stringify({ prompt }),
  });
  const data = (await res.json().catch(() => ({}))) as { reply?: string; error?: string };
  if (!res.ok) throw new Error(data.error || 'AI Support Assistant is unavailable.');
  return { reply: data.reply ?? '' };
}

export async function fetchReviewsApi(productId?: string): Promise<ReviewRecord[]> {
  const qs = productId ? `?productId=${encodeURIComponent(productId)}` : '';
  const res = await fetch(`/api/reviews${qs}`);
  if (!res.ok) return [];
  const data = (await res.json()) as { reviews?: ReviewRecord[] };
  return Array.isArray(data.reviews) ? data.reviews : [];
}

export async function submitReviewApi(payload: {
  productId: string;
  rating: number;
  title: string;
  body: string;
  photoDataUrl?: string;
  authorName?: string;
  authorEmail?: string;
}): Promise<ReviewRecord> {
  const res = await fetch('/api/reviews', {
    method: 'POST',
    headers: await getHeaders(true),
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as { review?: ReviewRecord; error?: string };
  if (!res.ok || !data.review) throw new Error(data.error || 'Could not publish review.');
  return data.review;
}

export async function moderateOrReportReviewApi(
  reviewId: string,
  action: 'report' | 'remove' | 'restore',
): Promise<ReviewRecord> {
  const res = await fetch(`/api/reviews/${encodeURIComponent(reviewId)}`, {
    method: 'PATCH',
    headers: await getHeaders(true),
    body: JSON.stringify({ action }),
  });
  const data = (await res.json().catch(() => ({}))) as { review?: ReviewRecord; error?: string };
  if (!res.ok || !data.review) throw new Error(data.error || 'Could not update review.');
  return data.review;
}

export async function fetchWishlistsApi(): Promise<WishlistCollection[]> {
  const res = await fetch('/api/wishlist', { headers: await getHeaders(false) });
  if (!res.ok) return [];
  const data = (await res.json()) as { collections?: WishlistCollection[] };
  return Array.isArray(data.collections) ? data.collections : [];
}

export async function createWishlistApi(name: string): Promise<WishlistCollection> {
  const res = await fetch('/api/wishlist', {
    method: 'POST',
    headers: await getHeaders(true),
    body: JSON.stringify({ name }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    collection?: WishlistCollection;
    error?: string;
  };
  if (!res.ok || !data.collection) throw new Error(data.error || 'Could not create collection.');
  return data.collection;
}

export async function updateWishlistApi(
  id: string,
  patch: { name?: string; productIds?: string[]; isPublic?: boolean },
): Promise<WishlistCollection> {
  const res = await fetch(`/api/wishlist/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: await getHeaders(true),
    body: JSON.stringify(patch),
  });
  const data = (await res.json().catch(() => ({}))) as {
    collection?: WishlistCollection;
    error?: string;
  };
  if (!res.ok || !data.collection) throw new Error(data.error || 'Could not update collection.');
  return data.collection;
}

export async function deleteWishlistApi(id: string): Promise<void> {
  await fetch(`/api/wishlist/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: await getHeaders(false),
  });
}

export async function fetchSellersApi(): Promise<SellerProfile[]> {
  const res = await fetch('/api/sellers', { headers: await getHeaders(false) });
  if (!res.ok) return [];
  const data = (await res.json()) as { sellers?: SellerProfile[] };
  return Array.isArray(data.sellers) ? data.sellers : [];
}

export async function registerSellerApi(payload: {
  businessName: string;
  contactEmail: string;
  contactPhone: string;
  verificationNotes: string;
  storeDescription: string;
  storeLogoDataUrl?: string;
  categories: MarketplaceCategoryId[];
}): Promise<SellerProfile> {
  const res = await fetch('/api/sellers', {
    method: 'POST',
    headers: await getHeaders(true),
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as { seller?: SellerProfile; error?: string };
  if (!res.ok || !data.seller) throw new Error(data.error || 'Could not submit seller application.');
  return data.seller;
}

export async function updateSellerStatusApi(
  sellerId: string,
  status: SellerProfile['status'],
): Promise<SellerProfile> {
  const res = await fetch(`/api/sellers/${encodeURIComponent(sellerId)}/status`, {
    method: 'PATCH',
    headers: await getHeaders(true),
    body: JSON.stringify({ status }),
  });
  const data = (await res.json().catch(() => ({}))) as { seller?: SellerProfile; error?: string };
  if (!res.ok || !data.seller) throw new Error(data.error || 'Could not update seller status.');
  return data.seller;
}

export async function fetchPromotionsApi(): Promise<PromotionCampaign[]> {
  const res = await fetch('/api/promotions', { headers: await getHeaders(false) });
  if (!res.ok) return [];
  const data = (await res.json()) as { promotions?: PromotionCampaign[] };
  return Array.isArray(data.promotions) ? data.promotions : [];
}

export async function createPromotionApi(payload: {
  productId: string;
  placement: PromotionCampaign['placement'];
  headline: string;
  budgetUsd: number;
}): Promise<PromotionCampaign> {
  const res = await fetch('/api/promotions', {
    method: 'POST',
    headers: await getHeaders(true),
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as {
    promotion?: PromotionCampaign;
    error?: string;
  };
  if (!res.ok || !data.promotion) throw new Error(data.error || 'Could not create promotion.');
  return data.promotion;
}

export async function updatePromotionStatusApi(
  id: string,
  status: PromotionCampaign['status'],
): Promise<PromotionCampaign> {
  const res = await fetch(`/api/promotions/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: await getHeaders(true),
    body: JSON.stringify({ status }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    promotion?: PromotionCampaign;
    error?: string;
  };
  if (!res.ok || !data.promotion) throw new Error(data.error || 'Could not update promotion.');
  return data.promotion;
}

export async function fetchTicketsApi(): Promise<SupportTicket[]> {
  const res = await fetch('/api/tickets', { headers: await getHeaders(false) });
  if (!res.ok) return [];
  const data = (await res.json()) as { tickets?: SupportTicket[] };
  return Array.isArray(data.tickets) ? data.tickets : [];
}

export async function createTicketApi(payload: {
  subject: string;
  category: SupportTicket['category'];
  orderNumber?: string;
  message: string;
  userEmail?: string;
  userName?: string;
}): Promise<SupportTicket> {
  const res = await fetch('/api/tickets', {
    method: 'POST',
    headers: await getHeaders(true),
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as { ticket?: SupportTicket; error?: string };
  if (!res.ok || !data.ticket) throw new Error(data.error || 'Could not submit support ticket.');
  return data.ticket;
}

export async function replyTicketApi(
  id: string,
  body: string,
  status?: SupportTicket['status'],
): Promise<SupportTicket> {
  const res = await fetch(`/api/tickets/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: await getHeaders(true),
    body: JSON.stringify({ reply: body, status }),
  });
  const data = (await res.json().catch(() => ({}))) as { ticket?: SupportTicket; error?: string };
  if (!res.ok || !data.ticket) throw new Error(data.error || 'Could not update support ticket.');
  return data.ticket;
}

export async function fetchNotificationsApi(): Promise<NotificationItem[]> {
  const res = await fetch('/api/notifications', { headers: await getHeaders(false) });
  if (!res.ok) return [];
  const data = (await res.json()) as { notifications?: NotificationItem[] };
  return Array.isArray(data.notifications) ? data.notifications : [];
}

export async function markNotificationReadApi(id: string): Promise<void> {
  await fetch(`/api/notifications/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: await getHeaders(true),
    body: JSON.stringify({ read: true }),
  });
}

export async function fetchRewardsApi(): Promise<{
  balance: number;
  lifetimeEarned: number;
  transactions: RewardTransaction[];
}> {
  const res = await fetch('/api/rewards', { headers: await getHeaders(false) });
  if (!res.ok) return { balance: 0, lifetimeEarned: 0, transactions: [] };
  return (await res.json()) as {
    balance: number;
    lifetimeEarned: number;
    transactions: RewardTransaction[];
  };
}

export async function fetchOrderMetaMapApi(): Promise<Record<string, MarketplaceOrderMeta>> {
  const res = await fetch('/api/orders/meta', { headers: await getHeaders(false) });
  if (!res.ok) return {};
  const data = (await res.json()) as { meta?: Record<string, MarketplaceOrderMeta> };
  return data.meta ?? {};
}

export async function fetchAdminOrdersApi(): Promise<{
  orders: OrderRecord[];
  orderMeta: Record<string, MarketplaceOrderMeta>;
}> {
  const res = await fetch('/api/admin/orders', { headers: await getHeaders(false) });
  if (!res.ok) throw new Error('Could not load orders.');
  const data = (await res.json()) as {
    orders?: OrderRecord[];
    orderMeta?: Record<string, MarketplaceOrderMeta>;
  };
  return { orders: data.orders ?? [], orderMeta: data.orderMeta ?? {} };
}

export async function updateMarketplaceOrderStatusApi(
  orderId: string,
  status: MarketplaceOrderStatus,
  tracking?: { carrier?: string; trackingNumber?: string; estimatedDelivery?: string; note?: string },
): Promise<MarketplaceOrderMeta | null> {
  const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}/status`, {
    method: 'PATCH',
    headers: await getHeaders(true),
    body: JSON.stringify({ status, ...tracking }),
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { orderMeta?: MarketplaceOrderMeta };
  return data.orderMeta ?? null;
}

export async function requestOrderCancelOrReturnApi(
  orderId: string,
  type: 'cancel' | 'return',
  reason: string,
): Promise<MarketplaceOrderMeta> {
  const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}/return`, {
    method: 'POST',
    headers: await getHeaders(true),
    body: JSON.stringify({ type, reason }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    orderMeta?: MarketplaceOrderMeta;
    error?: string;
  };
  if (!res.ok || !data.orderMeta) throw new Error(data.error || 'Could not submit request.');
  return data.orderMeta;
}

export interface AdminOverviewData {
  kpis: {
    totalRevenueUsd: number;
    totalRevenueIqd?: number;
    totalOrders: number;
    totalProducts: number;
    activeDealsCount?: number;
    activeCouponsCount?: number;
    hiddenProductsCount?: number;
    totalCustomersCount?: number;
    lowStockCount: number;
    pendingSellers: number;
    approvedSellers: number;
    openTickets: number;
    flaggedReviews: number;
    totalViews: number;
    totalSearches: number;
    totalCartAdds: number;
    conversionRatePercent: number;
  };
  settings: PlatformSettings;
  coupons: CouponSpec[];
  auditLogs: AuditLogEntry[];
  topCategories: Array<{ categoryId: string; count: number }>;
  recentSearches: Array<{ query: string; count: number }>;
}

export interface AdminCustomerSummary {
  email: string;
  name: string;
  cities: string[];
  ordersCount: number;
  totalSpentUsd: number;
  totalSpentIqd?: number;
  lastOrderAt: number;
}

export interface AdminProductPatch {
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
  garmentType?: MarketplaceProduct['garmentType'];
  primaryCategory?: MarketplaceProduct['primaryCategory'];
  categories?: MarketplaceProduct['categories'];
  colors?: string[];
  sizes?: string[];
  printableZones?: string[];
  model3dUrl?: string | null;
  customImageUrl?: string | null;
  resetToDefault?: boolean;
}

export async function fetchAdminOverviewApi(): Promise<AdminOverviewData> {
  const res = await fetch('/api/admin/overview', { headers: await getHeaders(false) });
  const data = (await res.json().catch(() => ({}))) as AdminOverviewData & { error?: string };
  if (!res.ok) throw new Error(data.error || 'Administrator authorization required.');
  return data;
}

export async function fetchAdminProductsApi(): Promise<MarketplaceProduct[]> {
  const res = await fetch('/api/admin/products', { headers: await getHeaders(false) });
  const data = (await res.json().catch(() => ({}))) as {
    products?: MarketplaceProduct[];
    error?: string;
  };
  if (!res.ok || !data.products) throw new Error(data.error || 'Could not load admin products.');
  return data.products;
}

export async function createAdminProductApi(payload: {
  title: string;
  subtitle?: string;
  description?: string;
  brand?: string;
  price: number;
  stockQty?: number;
  primaryCategory: MarketplaceProduct['primaryCategory'];
  categories?: MarketplaceProduct['categories'];
  garmentType?: MarketplaceProduct['garmentType'];
  isCustomizable?: boolean;
  colors?: string[];
  sizes?: string[];
  printableZones?: string[];
  dealLabel?: string;
}): Promise<MarketplaceProduct> {
  const res = await fetch('/api/admin/products', {
    method: 'POST',
    headers: await getHeaders(true),
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as {
    product?: MarketplaceProduct;
    error?: string;
  };
  if (!res.ok || !data.product) throw new Error(data.error || 'Could not create product.');
  return data.product;
}

export interface ProductImportApiResponse {
  ok: boolean;
  dryRun: boolean;
  createdCount: number;
  updatedCount: number;
  skippedCount: number;
  errors: Array<{ row: number; identifier: string; message: string }>;
  preview: Array<{
    row: number;
    action: 'create' | 'update';
    id: string;
    sku: string;
    title: string;
    price: number;
    stockQty: number;
  }>;
  products?: MarketplaceProduct[];
}

export async function importAdminProductsApi(payload: {
  content: string;
  format?: 'csv' | 'json';
  dryRun?: boolean;
}): Promise<ProductImportApiResponse> {
  const res = await fetch('/api/admin/products/import', {
    method: 'POST',
    headers: await getHeaders(true),
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as ProductImportApiResponse & {
    error?: string;
  };
  if (!res.ok) throw new Error(data.error || 'Could not import products.');
  return data;
}

export async function deleteAdminProductApi(productId: string): Promise<void> {
  const res = await fetch(`/api/admin/products/${encodeURIComponent(productId)}`, {
    method: 'DELETE',
    headers: await getHeaders(false),
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new Error(data.error || 'Could not delete product.');
}

export async function updateAdminProductApi(
  productId: string,
  patch: AdminProductPatch,
): Promise<MarketplaceProduct> {
  const res = await fetch(`/api/admin/products/${encodeURIComponent(productId)}`, {
    method: 'PATCH',
    headers: await getHeaders(true),
    body: JSON.stringify(patch),
  });
  const data = (await res.json().catch(() => ({}))) as {
    product?: MarketplaceProduct;
    error?: string;
  };
  if (!res.ok || !data.product) throw new Error(data.error || 'Could not update product.');
  return data.product;
}

export async function uploadAdminProductModelApi(
  productId: string,
  filename: string,
  dataBase64: string,
): Promise<{ model3dUrl: string; product: MarketplaceProduct }> {
  const res = await fetch(`/api/admin/products/${encodeURIComponent(productId)}/upload-model`, {
    method: 'POST',
    headers: await getHeaders(true),
    body: JSON.stringify({ filename, dataBase64 }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    model3dUrl?: string;
    product?: MarketplaceProduct;
    error?: string;
  };
  if (!res.ok || !data.model3dUrl || !data.product) {
    throw new Error(data.error || 'Could not upload 3D model.');
  }
  return { model3dUrl: data.model3dUrl, product: data.product };
}

export async function uploadAdminProductImageApi(
  productId: string,
  dataUrl: string,
): Promise<{ imageUrl: string; product: MarketplaceProduct }> {
  const res = await fetch(`/api/admin/products/${encodeURIComponent(productId)}/upload-image`, {
    method: 'POST',
    headers: await getHeaders(true),
    body: JSON.stringify({ dataUrl }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    imageUrl?: string;
    product?: MarketplaceProduct;
    error?: string;
  };
  if (!res.ok || !data.imageUrl || !data.product) {
    throw new Error(data.error || 'Could not upload product image.');
  }
  return { imageUrl: data.imageUrl, product: data.product };
}

export async function applyAdminBulkDiscountApi(payload: {
  target: string;
  action: 'apply' | 'clear';
  percentOff?: number;
  dealLabel?: string;
}): Promise<{ affectedCount: number; products: MarketplaceProduct[] }> {
  const res = await fetch('/api/admin/products/bulk-discount', {
    method: 'POST',
    headers: await getHeaders(true),
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as {
    affectedCount?: number;
    products?: MarketplaceProduct[];
    error?: string;
  };
  if (!res.ok || !data.products) throw new Error(data.error || 'Could not apply bulk discount.');
  return { affectedCount: data.affectedCount ?? 0, products: data.products };
}

export async function updateAdminSettingsApi(
  patch: Partial<PlatformSettings>,
): Promise<PlatformSettings> {
  const res = await fetch('/api/admin/settings', {
    method: 'PATCH',
    headers: await getHeaders(true),
    body: JSON.stringify(patch),
  });
  const data = (await res.json().catch(() => ({}))) as {
    settings?: PlatformSettings;
    error?: string;
  };
  if (!res.ok || !data.settings) throw new Error(data.error || 'Could not save settings.');
  return data.settings;
}

export async function saveAdminCouponApi(coupon: CouponSpec): Promise<CouponSpec[]> {
  const res = await fetch('/api/admin/coupons', {
    method: 'POST',
    headers: await getHeaders(true),
    body: JSON.stringify(coupon),
  });
  const data = (await res.json().catch(() => ({}))) as { coupons?: CouponSpec[]; error?: string };
  if (!res.ok || !data.coupons) throw new Error(data.error || 'Could not save coupon.');
  return data.coupons;
}

export async function deleteAdminCouponApi(code: string): Promise<CouponSpec[]> {
  const res = await fetch(`/api/admin/coupons/${encodeURIComponent(code)}`, {
    method: 'DELETE',
    headers: await getHeaders(false),
  });
  const data = (await res.json().catch(() => ({}))) as { coupons?: CouponSpec[]; error?: string };
  if (!res.ok || !data.coupons) throw new Error(data.error || 'Could not delete coupon.');
  return data.coupons;
}

export async function updateAdminOrderFulfillmentApi(
  orderId: string,
  payload: {
    status?: MarketplaceOrderStatus;
    trackingNumber?: string;
    carrier?: string;
    estimatedDelivery?: string;
    note?: string;
  },
): Promise<MarketplaceOrderMeta> {
  const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}`, {
    method: 'PATCH',
    headers: await getHeaders(true),
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as {
    orderMeta?: MarketplaceOrderMeta;
    error?: string;
  };
  if (!res.ok || !data.orderMeta) throw new Error(data.error || 'Could not update order.');
  return data.orderMeta;
}

export async function decideAdminOrderReturnApi(
  orderId: string,
  payload: {
    decision: 'approve' | 'decline' | 'refund';
    adminNote?: string;
    refundAmountUsd?: number;
  },
): Promise<{ orderMeta: MarketplaceOrderMeta; stockRestoredNow?: boolean }> {
  const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}/return-decision`, {
    method: 'PATCH',
    headers: await getHeaders(true),
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as {
    orderMeta?: MarketplaceOrderMeta;
    stockRestoredNow?: boolean;
    error?: string;
  };
  if (!res.ok || !data.orderMeta) {
    throw new Error(data.error || 'Could not record decision.');
  }
  return { orderMeta: data.orderMeta, stockRestoredNow: data.stockRestoredNow };
}

export async function updateAdminOrderProductionApi(
  orderId: string,
  payload: {
    artworkStatus?: 'approved' | 'rejected';
    artworkNote?: string;
    qcStatus?: 'passed' | 'failed';
    qcNote?: string;
  },
): Promise<MarketplaceOrderMeta> {
  const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}/production`, {
    method: 'PATCH',
    headers: await getHeaders(true),
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as {
    orderMeta?: MarketplaceOrderMeta;
    error?: string;
  };
  if (!res.ok || !data.orderMeta) {
    throw new Error(data.error || 'Could not save production step.');
  }
  return data.orderMeta;
}

export async function updateAdminOrderCodCollectionApi(
  orderId: string,
  payload: {
    courierName?: string;
    collectedUsd?: number;
    settledUsd?: number;
    note?: string;
  },
): Promise<MarketplaceOrderMeta> {
  const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}/cod-collection`, {
    method: 'PATCH',
    headers: await getHeaders(true),
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as {
    orderMeta?: MarketplaceOrderMeta;
    error?: string;
  };
  if (!res.ok || !data.orderMeta) {
    throw new Error(data.error || 'Could not save courier cash collection.');
  }
  return data.orderMeta;
}

export async function fetchAdminCustomersApi(): Promise<AdminCustomerSummary[]> {
  const res = await fetch('/api/admin/customers', { headers: await getHeaders(false) });
  const data = (await res.json().catch(() => ({}))) as {
    customers?: AdminCustomerSummary[];
    error?: string;
  };
  if (!res.ok || !data.customers) throw new Error(data.error || 'Could not load customers.');
  return data.customers;
}

export async function fetchPublicSettingsApi(): Promise<{
  settings: PlatformSettings;
  coupons: CouponSpec[];
  activeEvent?: EvaluatedActiveEvent | null;
  fx?: FxRateSnapshot;
  languages?: LanguageConfig[];
  timezone?: string;
}> {
  const res = await fetch('/api/settings/public');
  if (!res.ok) throw new Error('Could not load store settings.');
  return (await res.json()) as {
    settings: PlatformSettings;
    coupons: CouponSpec[];
    activeEvent?: EvaluatedActiveEvent | null;
    fx?: FxRateSnapshot;
    languages?: LanguageConfig[];
    timezone?: string;
  };
}

export async function runAiSearchApi(query: string): Promise<{
  summary: string;
  productIds: string[];
}> {
  const res = await fetch('/api/ai/search', {
    method: 'POST',
    headers: await getHeaders(true),
    body: JSON.stringify({ query }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    summary?: string;
    productIds?: string[];
    error?: string;
  };
  if (!res.ok) throw new Error(data.error || 'AI Search is currently unavailable.');
  return {
    summary: data.summary ?? '',
    productIds: Array.isArray(data.productIds) ? data.productIds : [],
  };
}

export async function fetchFxRatesApi(): Promise<FxRateSnapshot> {
  const res = await fetch('/api/fx/rates');
  if (!res.ok) throw new Error('Could not load exchange rates.');
  const data = (await res.json()) as { fx: FxRateSnapshot };
  return data.fx;
}

export async function fetchAdminFxApi(): Promise<{
  fxConfig: FxRateConfig;
  fx: FxRateSnapshot;
}> {
  const res = await fetch('/api/admin/fx', { headers: await getHeaders(false) });
  const data = (await res.json().catch(() => ({}))) as {
    fxConfig?: FxRateConfig;
    fx?: FxRateSnapshot;
    error?: string;
  };
  if (!res.ok || !data.fxConfig || !data.fx) throw new Error(data.error || 'Could not load FX settings.');
  return { fxConfig: data.fxConfig, fx: data.fx };
}

export async function updateAdminFxApi(
  patch: Partial<FxRateConfig>,
): Promise<{ fxConfig: FxRateConfig; fx: FxRateSnapshot }> {
  const res = await fetch('/api/admin/fx', {
    method: 'PATCH',
    headers: await getHeaders(true),
    body: JSON.stringify(patch),
  });
  const data = (await res.json().catch(() => ({}))) as {
    fxConfig?: FxRateConfig;
    fx?: FxRateSnapshot;
    error?: string;
  };
  if (!res.ok || !data.fxConfig || !data.fx) throw new Error(data.error || 'Could not update FX settings.');
  return { fxConfig: data.fxConfig, fx: data.fx };
}

export async function refreshAdminFxApi(): Promise<{
  ok: boolean;
  fxConfig: FxRateConfig;
  fx: FxRateSnapshot;
  error?: string;
}> {
  const res = await fetch('/api/admin/fx/refresh', {
    method: 'POST',
    headers: await getHeaders(true),
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    fxConfig?: FxRateConfig;
    fx?: FxRateSnapshot;
    error?: string;
  };
  if (!res.ok || !data.fxConfig || !data.fx) throw new Error(data.error || 'Could not refresh FX rates.');
  return { ok: Boolean(data.ok), fxConfig: data.fxConfig, fx: data.fx, error: data.error };
}

export interface AdminEventRow extends StoreEventConfig {
  status: { active: boolean; source: 'manual_on' | 'manual_off' | 'scheduled' | 'inactive' };
}

export async function fetchAdminEventsApi(): Promise<{
  timezone: string;
  baghdadTime: string;
  activeEventId: string | null;
  activeEventSource: string | null;
  events: AdminEventRow[];
}> {
  const res = await fetch('/api/admin/events', { headers: await getHeaders(false) });
  const data = (await res.json().catch(() => ({}))) as {
    timezone?: string;
    baghdadTime?: string;
    activeEventId?: string | null;
    activeEventSource?: string | null;
    events?: AdminEventRow[];
    error?: string;
  };
  if (!res.ok || !data.events) throw new Error(data.error || 'Could not load seasonal events.');
  return {
    timezone: data.timezone || 'Asia/Baghdad',
    baghdadTime: data.baghdadTime || '',
    activeEventId: data.activeEventId ?? null,
    activeEventSource: data.activeEventSource ?? null,
    events: data.events,
  };
}

export async function createAdminEventApi(payload: {
  name: string;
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
  discountPercent?: number;
  overrideMode?: 'auto' | 'force_on' | 'force_off';
}): Promise<{ event: AdminEventRow; activeEventId: string | null }> {
  const res = await fetch('/api/admin/events', {
    method: 'POST',
    headers: await getHeaders(true),
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as {
    event?: AdminEventRow;
    activeEventId?: string | null;
    error?: string;
  };
  if (!res.ok || !data.event) throw new Error(data.error || 'Could not create custom event.');
  return { event: data.event, activeEventId: data.activeEventId ?? null };
}

export async function updateAdminEventApi(
  id: string,
  patch: {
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
  },
): Promise<{ event: AdminEventRow; activeEventId: string | null }> {
  const res = await fetch(`/api/admin/events/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: await getHeaders(true),
    body: JSON.stringify(patch),
  });
  const data = (await res.json().catch(() => ({}))) as {
    event?: AdminEventRow;
    activeEventId?: string | null;
    error?: string;
  };
  if (!res.ok || !data.event) throw new Error(data.error || 'Could not update event.');
  return { event: data.event, activeEventId: data.activeEventId ?? null };
}

export async function uploadAdminEventBannerApi(
  id: string,
  dataUrl: string,
): Promise<{ imageUrl: string; event: AdminEventRow; activeEventId: string | null }> {
  const res = await fetch(`/api/admin/events/${encodeURIComponent(id)}/upload-banner`, {
    method: 'POST',
    headers: await getHeaders(true),
    body: JSON.stringify({ dataUrl }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    imageUrl?: string;
    event?: AdminEventRow;
    activeEventId?: string | null;
    error?: string;
  };
  if (!res.ok || !data.event || !data.imageUrl) {
    throw new Error(data.error || 'Could not upload event banner.');
  }
  return {
    imageUrl: data.imageUrl,
    event: data.event,
    activeEventId: data.activeEventId ?? null,
  };
}

export async function deleteAdminEventApi(id: string): Promise<{ activeEventId: string | null }> {
  const res = await fetch(`/api/admin/events/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: await getHeaders(false),
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    activeEventId?: string | null;
    error?: string;
  };
  if (!res.ok) throw new Error(data.error || 'Could not delete event.');
  return { activeEventId: data.activeEventId ?? null };
}

export async function fetchAdminLanguagesApi(): Promise<LanguageConfig[]> {
  const res = await fetch('/api/admin/languages', { headers: await getHeaders(false) });
  const data = (await res.json().catch(() => ({}))) as { languages?: LanguageConfig[]; error?: string };
  if (!res.ok || !data.languages) throw new Error(data.error || 'Could not load languages.');
  return data.languages;
}

export async function updateAdminLanguagesApi(languages: LanguageConfig[]): Promise<LanguageConfig[]> {
  const res = await fetch('/api/admin/languages', {
    method: 'PATCH',
    headers: await getHeaders(true),
    body: JSON.stringify({ languages }),
  });
  const data = (await res.json().catch(() => ({}))) as { languages?: LanguageConfig[]; error?: string };
  if (!res.ok || !data.languages) throw new Error(data.error || 'Could not save languages.');
  return data.languages;
}

export async function fetchAdminBroadcastsApi(): Promise<AdminBroadcastLog[]> {
  const res = await fetch('/api/admin/notifications/broadcast', { headers: await getHeaders(false) });
  const data = (await res.json().catch(() => ({}))) as { broadcasts?: AdminBroadcastLog[]; error?: string };
  if (!res.ok || !data.broadcasts) throw new Error(data.error || 'Could not load broadcast logs.');
  return data.broadcasts;
}

export async function sendAdminBroadcastApi(payload: {
  title: string;
  body: string;
  type: NotificationItem['type'];
  audience: 'all_customers' | 'recent_buyers';
}): Promise<{ broadcast: AdminBroadcastLog; broadcasts: AdminBroadcastLog[] }> {
  const res = await fetch('/api/admin/notifications/broadcast', {
    method: 'POST',
    headers: await getHeaders(true),
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as {
    broadcast?: AdminBroadcastLog;
    broadcasts?: AdminBroadcastLog[];
    error?: string;
  };
  if (!res.ok || !data.broadcast) throw new Error(data.error || 'Could not send notification.');
  return { broadcast: data.broadcast, broadcasts: data.broadcasts ?? [data.broadcast] };
}

export async function fetchAdminSecurityStatusApi(): Promise<AdminSecurityPublicState> {
  const res = await fetch('/api/admin/security/status', { headers: await getHeaders(false) });
  const data = (await res.json().catch(() => ({}))) as { security?: AdminSecurityPublicState; error?: string };
  if (!res.ok || !data.security) throw new Error(data.error || 'Could not load admin security status.');
  return data.security;
}

export async function updateAdminSecurityPolicyApi(patch: {
  requireTrustedDevice?: boolean;
  sessionTtlMinutes?: number;
}): Promise<AdminSecurityPublicState> {
  const res = await fetch('/api/admin/security/policy', {
    method: 'PATCH',
    headers: await getHeaders(true),
    body: JSON.stringify(patch),
  });
  const data = (await res.json().catch(() => ({}))) as { security?: AdminSecurityPublicState; error?: string };
  if (!res.ok || !data.security) throw new Error(data.error || 'Could not update security policy.');
  return data.security;
}

export async function setupAdmin2faApi(): Promise<{ secretBase32: string; otpauthUri: string }> {
  const res = await fetch('/api/admin/security/2fa/setup', {
    method: 'POST',
    headers: await getHeaders(true),
  });
  const data = (await res.json().catch(() => ({}))) as {
    secretBase32?: string;
    otpauthUri?: string;
    error?: string;
  };
  if (!res.ok || !data.secretBase32 || !data.otpauthUri) {
    throw new Error(data.error || 'Could not start 2FA setup.');
  }
  return { secretBase32: data.secretBase32, otpauthUri: data.otpauthUri };
}

export async function verifyEnableAdmin2faApi(code: string): Promise<{
  recoveryCodes: string[];
  security: AdminSecurityPublicState;
}> {
  const res = await fetch('/api/admin/security/2fa/verify-enable', {
    method: 'POST',
    headers: await getHeaders(true),
    body: JSON.stringify({ code }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    recoveryCodes?: string[];
    security?: AdminSecurityPublicState;
    error?: string;
  };
  if (!res.ok || !data.security || !data.recoveryCodes) {
    throw new Error(data.error || 'Invalid authenticator code.');
  }
  return { recoveryCodes: data.recoveryCodes, security: data.security };
}

export async function disableAdmin2faApi(code: string): Promise<AdminSecurityPublicState> {
  const res = await fetch('/api/admin/security/2fa/disable', {
    method: 'POST',
    headers: await getHeaders(true),
    body: JSON.stringify({ code }),
  });
  const data = (await res.json().catch(() => ({}))) as { security?: AdminSecurityPublicState; error?: string };
  if (!res.ok || !data.security) throw new Error(data.error || 'Could not disable 2FA.');
  return data.security;
}

export async function approveAdminDeviceApi(deviceId: string): Promise<AdminSecurityPublicState> {
  const res = await fetch('/api/admin/security/devices/approve', {
    method: 'POST',
    headers: await getHeaders(true),
    body: JSON.stringify({ deviceId }),
  });
  const data = (await res.json().catch(() => ({}))) as { security?: AdminSecurityPublicState; error?: string };
  if (!res.ok || !data.security) throw new Error(data.error || 'Could not approve device.');
  return data.security;
}

export async function revokeAdminDeviceApi(deviceId: string): Promise<AdminSecurityPublicState> {
  const res = await fetch('/api/admin/security/devices/revoke', {
    method: 'POST',
    headers: await getHeaders(true),
    body: JSON.stringify({ deviceId }),
  });
  const data = (await res.json().catch(() => ({}))) as { security?: AdminSecurityPublicState; error?: string };
  if (!res.ok || !data.security) throw new Error(data.error || 'Could not revoke device.');
  return data.security;
}

export async function regenerateRecoveryCodesApi(): Promise<{
  recoveryCodes: string[];
  security: AdminSecurityPublicState;
}> {
  const res = await fetch('/api/admin/security/recovery-codes/regenerate', {
    method: 'POST',
    headers: await getHeaders(true),
  });
  const data = (await res.json().catch(() => ({}))) as {
    recoveryCodes?: string[];
    security?: AdminSecurityPublicState;
    error?: string;
  };
  if (!res.ok || !data.security || !data.recoveryCodes) {
    throw new Error(data.error || 'Could not regenerate recovery codes.');
  }
  return { recoveryCodes: data.recoveryCodes, security: data.security };
}

export async function deleteAccountDataApi(): Promise<void> {
  const res = await fetch('/api/account', {
    method: 'DELETE',
    headers: await getHeaders(false),
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error || 'Could not delete account records.');
  }
}

export async function fetchAdminRoadmapApi(): Promise<RoadmapState> {
  const res = await fetch('/api/admin/roadmap', { headers: await getHeaders(false) });
  const data = (await res.json().catch(() => ({}))) as { roadmap?: RoadmapState; error?: string };
  if (!res.ok || !data.roadmap) {
    throw new Error(data.error || 'Could not load development roadmap.');
  }
  return data.roadmap;
}

export async function saveAdminRoadmapApi(roadmap: RoadmapState): Promise<RoadmapState> {
  const res = await fetch('/api/admin/roadmap', {
    method: 'PUT',
    headers: await getHeaders(true),
    body: JSON.stringify({ roadmap }),
  });
  const data = (await res.json().catch(() => ({}))) as { roadmap?: RoadmapState; error?: string };
  if (!res.ok || !data.roadmap) {
    throw new Error(data.error || 'Could not save development roadmap.');
  }
  return data.roadmap;
}

// ---------------------------------------------------------------------------
// Admin 3D Order Design Viewer & Printing Details API (Strictly Owner-Only)
// ---------------------------------------------------------------------------

export interface AdminOrderLayerPrintMetrics {
  zoneLabel: string;
  zoneWidthMm: number;
  zoneHeightMm: number;
  centerXmm: number;
  centerYmm: number;
  widthMm: number;
  heightMm: number;
  widthCm: number;
  heightCm: number;
  pixelWidthAt300Dpi: number;
  pixelHeightAt300Dpi: number;
  rotationDeg: number;
  withinSafeBounds: boolean;
  withinBleedBounds: boolean;
}

export interface AdminOrderLayerDetail extends OrderSnapshotLayer {
  printSizeCategory: PrintSizeCategory;
  metrics: AdminOrderLayerPrintMetrics;
  asset: OrderDesignAssetRecord | null;
}

export interface AdminOrderProductionArtifact {
  id: string;
  kind: 'png_300dpi' | 'tiff_cmyk_icc' | 'svg_sanitized' | 'pdf_sheet';
  filename: string;
  mimeType: string;
  byteLength: number;
  widthPx?: number;
  heightPx?: number;
  dpi?: number;
  colorSpace: 'sRGB' | 'CMYK' | 'vector';
  createdAt: number;
}

export interface AdminOrderProductionJobSummary {
  id: string;
  zoneSide: DesignSide;
  status: 'queued' | 'processing' | 'completed' | 'failed';
  technique: string;
  dpiWarnings: string[];
  artifacts: AdminOrderProductionArtifact[];
}

export interface AdminOrderItemDetail {
  itemIndex: number;
  item: OrderSnapshotItem;
  printSizeCategories: PrintSizeCategory[];
  layers: AdminOrderLayerDetail[];
  productionJobs: AdminOrderProductionJobSummary[];
}

export interface AdminOrderDesignBundleResponse {
  ok: boolean;
  readOnly: boolean;
  order: OrderRecord;
  orderMeta: MarketplaceOrderMeta | null;
  snapshot: OrderCustomizationSnapshot | null;
  itemDetails: AdminOrderItemDetail[];
  originalAssets: OrderDesignAssetRecord[];
}

export async function fetchAdminOrderDesignBundleApi(
  orderId: string,
): Promise<AdminOrderDesignBundleResponse> {
  const res = await fetch(
    `/api/admin/orders/${encodeURIComponent(orderId)}/design-bundle`,
    { headers: await getHeaders(false) },
  );
  const data = (await res.json().catch(() => ({}))) as Partial<AdminOrderDesignBundleResponse> & {
    error?: string;
  };
  if (!res.ok || !data.order) {
    throw new Error(data.error || 'Could not load 3D order design bundle.');
  }
  return data as AdminOrderDesignBundleResponse;
}

export async function fetchAdminOrderAssetBlobUrl(
  orderId: string,
  assetId: string,
): Promise<string> {
  const res = await fetch(
    `/api/admin/orders/${encodeURIComponent(orderId)}/assets/${encodeURIComponent(assetId)}`,
    { headers: await getHeaders(false) },
  );
  if (!res.ok) {
    throw new Error('Could not load protected order design asset.');
  }
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}

export async function downloadAdminOrderAssetFile(
  orderId: string,
  assetId: string,
  fallbackFilename: string,
): Promise<void> {
  const res = await fetch(
    `/api/admin/orders/${encodeURIComponent(orderId)}/assets/${encodeURIComponent(assetId)}?download=1`,
    { headers: await getHeaders(false) },
  );
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Could not download original uploaded file.');
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fallbackFilename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function fetchAdminOrderArtifactBlobUrl(
  orderId: string,
  artifactId: string,
): Promise<string> {
  const res = await fetch(
    `/api/admin/orders/${encodeURIComponent(orderId)}/artifacts/${encodeURIComponent(artifactId)}`,
    { headers: await getHeaders(false) },
  );
  if (!res.ok) {
    throw new Error('Could not load print-ready artwork preview.');
  }
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}

export async function downloadAdminOrderArtifactFile(
  orderId: string,
  artifactId: string,
  fallbackFilename: string,
): Promise<void> {
  const res = await fetch(
    `/api/admin/orders/${encodeURIComponent(orderId)}/artifacts/${encodeURIComponent(artifactId)}?download=1`,
    { headers: await getHeaders(false) },
  );
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Could not download production print file.');
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fallbackFilename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

