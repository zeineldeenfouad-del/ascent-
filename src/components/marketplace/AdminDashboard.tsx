import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Bell,
  Box,
  Calendar,
  CheckCircle2,
  Clock,
  Coins,
  Download,
  Edit3,
  EyeOff,
  Flame,
  HelpCircle,
  History,
  Languages,
  Layers,
  LogOut,
  MapPin,
  Megaphone,
  Menu,
  Package,
  Pause,
  Percent,
  Phone,
  Play,
  Plus,
  Printer,
  RefreshCw,
  Rocket,
  RotateCcw,
  Search,
  Settings,
  Shield,
  Sparkles,
  Star,
  Tag,
  Trash2,
  TrendingUp,
  Upload,
  User,
  Users,
  X,
} from 'lucide-react';
import {
  AdminAnalyticsSection,
  AdminCurrenciesSection,
  AdminExchangeRatesSection,
  AdminHelpSection,
  AdminLanguagesSection,
  AdminNotificationsSection,
  AdminPromotionsSection,
  OwnerSecurityPanel,
} from './AdminExtendedSections';
import { AdminCustomizationPanel } from './AdminCustomizationPanel';
import { AdminEventsManager } from './AdminEventsManager';
import { AdminOrder3DViewerModal } from './AdminOrder3DViewerModal';
import { AdminRoadmapDashboard } from './AdminRoadmapDashboard';
import { AscentLogo } from './AscentLogo';
import { OwnerAdminGate } from './OwnerAdminGate';
import { ClothProductThumbnail } from '../ClothProductThumbnail';
import {
  applyDirectClothDiscount,
  generateCsv,
} from '../../lib/adminPricing';
import {
  COUNTRIES,
  CURRENCIES,
  DEFAULT_STORE_COUNTRY,
  DEFAULT_STORE_CURRENCY,
  formatMoney,
  resolveStoreCountry,
  resolveStoreCurrency,
} from '../../lib/i18n';
import { ORDER_STATUS_LABELS, ORDER_STATUS_SEQUENCE } from '../../lib/marketplace';
import {
  getEffectiveCodRecord,
  isCodOrder,
  orderUsdToIqd,
  summarizeCourierCodLedger,
} from '../../lib/codLedger';
import { IRAQ_GOVERNORATES, sanitizeIraqDeliveryZones } from '../../lib/deliveryZones';
import {
  getPrintSizeCategory,
  resolveBulkPricingTiers,
  resolveCustomizationPricing,
  resolveEffectiveLayerTier,
} from '../../lib/pricing';
import { SAMPLE_PRODUCT_IMPORT_CSV } from '../../lib/productImport';
import {
  applyAdminBulkDiscountApi,
  checkAdminSessionApi,
  createAdminProductApi,
  decideAdminOrderReturnApi,
  deleteAdminCouponApi,
  deleteAdminProductApi,
  fetchAdminCustomersApi,
  fetchAdminOverviewApi,
  fetchAdminProductsApi,
  fetchTicketsApi,
  hasOwnerPasscodeToken,
  importAdminProductsApi,
  logoutAdminPasscodeApi,
  moderateOrReportReviewApi,
  replyTicketApi,
  saveAdminCouponApi,
  fetchAdminOrdersApi,
  updateAdminOrderCodCollectionApi,
  updateAdminOrderFulfillmentApi,
  updateAdminOrderProductionApi,
  updateAdminProductApi,
  updateAdminSettingsApi,
  uploadAdminProductImageApi,
  uploadAdminProductModelApi,
  type AdminCustomerSummary,
  type AdminOverviewData,
  type ProductImportApiResponse,
} from '../../lib/marketplaceApi';
import {
  ALLOWED_PRINTABLE_ZONES,
  MAX_MODEL_BYTES,
  MAX_PRODUCT_IMAGE_BYTES,
  PRINTABLE_ZONE_LABELS,
  type PrintableZoneId,
} from '../../lib/productAssets';
import { GARMENT_CATALOG, type GarmentType } from '../../types/studio';
import {
  isAuthorizedAdminEmail,
  type CountryCode,
  type CouponSpec,
  type CurrencyCode,
  type FxRateSnapshot,
  type MarketplaceOrderStatus,
  type MarketplaceProduct,
  type PlatformSettings,
  type ReviewRecord,
  type SupportTicket,
} from '../../types/marketplace';
import type { MarketplaceOrderMeta } from '../../../server/marketplaceStore';
import type { OrderRecord, UserAccount } from '../../types/studio';

type AdminTab =
  | 'overview'
  | 'roadmap'
  | 'prices'
  | 'orders'
  | 'customers'
  | 'promotions'
  | 'coupons'
  | 'events'
  | 'customization'
  | 'languages'
  | 'currencies'
  | 'exchange_rates'
  | 'notifications'
  | 'settings'
  | 'analytics'
  | 'help';

const COD_COUNTRIES: Array<{ code: CountryCode; label: string }> = [
  { code: 'IQ', label: 'Iraq' },
  { code: 'AE', label: 'UAE' },
  { code: 'SA', label: 'Saudi Arabia' },
  { code: 'TR', label: 'Turkey' },
  { code: 'US', label: 'United States' },
  { code: 'GB', label: 'United Kingdom' },
  { code: 'CA', label: 'Canada' },
  { code: 'DE', label: 'Germany' },
  { code: 'FR', label: 'France' },
  { code: 'ES', label: 'Spain' },
];

const BULK_TARGETS = [
  { id: 'all', label: 'All Store Products (52)' },
  { id: 'studio', label: 'All 3D Studio Clothes (45)' },
  { id: 'kids', label: 'All ASCENT Kids Items (7)' },
  { id: 'tops', label: 'Category: Tops' },
  { id: 'outerwear', label: 'Category: Outerwear & Jackets' },
  { id: 'bottoms', label: 'Category: Pants & Bottoms' },
  { id: 'sportswear', label: 'Category: Sportswear & Jerseys' },
  { id: 'accessories', label: 'Category: Bags' },
];

interface AdminDashboardProps {
  account: UserAccount | null;
  products: MarketplaceProduct[];
  orders: OrderRecord[];
  orderMetaMap: Record<string, MarketplaceOrderMeta>;
  reviews: ReviewRecord[];
  currency: CurrencyCode;
  fx?: FxRateSnapshot | null;
  onProductsUpdated: (products: MarketplaceProduct[]) => void;
  onSettingsUpdated: (settings: PlatformSettings) => void;
  onOrderMetaUpdated: (meta: MarketplaceOrderMeta) => void;
  onOpenAuth?: () => void;
  onLogin: (
    email: string,
    password: string,
    remember: boolean,
  ) => Promise<{ ok: boolean; error?: string; account?: UserAccount }>;
  onGoogleSignIn: (opts?: { loginHint?: string }) => Promise<{ ok: boolean; error?: string; account?: UserAccount }>;
  onSignOut: () => Promise<void>;
  onVerifiedOwner?: (verifiedEmail: string) => void;
  /** Orders fetched with the owner passcode, which App.tsx can't load through a customer sign-in. */
  onOwnerOrdersLoaded?: (orders: OrderRecord[], meta: Record<string, MarketplaceOrderMeta>) => void;
  onEventsChanged?: () => void;
  onToast: (msg: string) => void;
}

function triggerCsvDownload(filename: string, csvContent: string) {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function getCouponStatusBadge(c: CouponSpec): { label: string; className: string } {
  if (!c.active) {
    return {
      label: 'Paused',
      className: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
    };
  }
  if (c.expiresAt) {
    const endOfDay = Date.parse(`${c.expiresAt}T23:59:59.999Z`);
    if (Number.isFinite(endOfDay) && Date.now() > endOfDay) {
      return {
        label: 'Expired',
        className: 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300',
      };
    }
  }
  if (typeof c.maxUses === 'number' && c.maxUses > 0 && (c.usedCount ?? 0) >= c.maxUses) {
    return {
      label: 'Limit Reached',
      className: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
    };
  }
  return {
    label: 'Active',
    className: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  };
}

export function AdminDashboard({
  account,
  products: storefrontProducts,
  orders,
  orderMetaMap,
  reviews: initialReviews,
  currency,
  fx = null,
  onProductsUpdated,
  onSettingsUpdated,
  onOrderMetaUpdated,
  onLogin,
  onGoogleSignIn,
  onSignOut,
  onVerifiedOwner,
  onOwnerOrdersLoaded,
  onEventsChanged,
  onToast,
}: AdminDashboardProps) {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [sessionState, setSessionState] = useState<'checking' | 'verified' | 'required'>('checking');
  const [sessionCheckError, setSessionCheckError] = useState<string | null>(null);
  const [passcodeOwner, setPasscodeOwner] = useState<{ email: string; displayName: string } | null>(null);
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [savedFx, setFxState] = useState<FxRateSnapshot | null>(null);
  const fxState = savedFx ?? fx;
  const fxOpts = useMemo(
    () =>
      fxState
        ? { usdToIqdRate: fxState.effectiveRate, iqdRoundingStep: fxState.iqdRoundingStep }
        : undefined,
    [fxState],
  );
  const [adminProducts, setAdminProducts] = useState<MarketplaceProduct[]>(storefrontProducts);
  const [customers, setCustomers] = useState<AdminCustomerSummary[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [localReviews, setLocalReviews] = useState<ReviewRecord[]>(initialReviews);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Admin 3D Order Design Viewer & Selected Order Details Panels
  const [viewerOrderState, setViewerOrderState] = useState<{
    orderId: string;
    itemIndex: number;
    initialTab: '3d' | 'printing';
  } | null>(null);
  const [expandedOrderPanel, setExpandedOrderPanel] = useState<
    Record<string, 'customer' | 'history' | null>
  >({});

  // Prices & Direct Cloth Discounts state
  const [productSearch, setProductSearch] = useState('');
  const [productFilter, setProductFilter] = useState('all');
  const [onSaleOnly, setOnSaleOnly] = useState(false);
  const [hiddenOnly, setHiddenOnly] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkTarget, setBulkTarget] = useState('studio');
  const [bulkPercent, setBulkPercent] = useState('20');
  const [bulkLabel, setBulkLabel] = useState('Flash Sale');
  const [bulkBusy, setBulkBusy] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importFileName, setImportFileName] = useState('');
  const [importContent, setImportContent] = useState('');
  const [importFormat, setImportFormat] = useState<'csv' | 'json'>('csv');
  const [importPreview, setImportPreview] = useState<ProductImportApiResponse | null>(null);
  const [importBusy, setImportBusy] = useState(false);

  // Product edit modal state
  const [editingProduct, setEditingProduct] = useState<MarketplaceProduct | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editSubtitle, setEditSubtitle] = useState('');
  const [editRegularPrice, setEditRegularPrice] = useState('');
  const [editDiscountMode, setEditDiscountMode] = useState<'none' | 'percent' | 'sale_price'>('none');
  const [editDiscountValue, setEditDiscountValue] = useState('');
  const [editDealLabel, setEditDealLabel] = useState('');
  const [editStockQty, setEditStockQty] = useState('50');
  const [editAvailability, setEditAvailability] = useState<MarketplaceProduct['availability']>('in_stock');
  const [editFeatured, setEditFeatured] = useState(false);
  const [editHidden, setEditHidden] = useState(false);
  const [editCustomizable, setEditCustomizable] = useState(true);
  const [editPrintableZones, setEditPrintableZones] = useState<PrintableZoneId[]>(['front', 'back']);
  const [editModel3dUrl, setEditModel3dUrl] = useState<string | undefined>(undefined);
  const [editCustomImageUrl, setEditCustomImageUrl] = useState<string | undefined>(undefined);
  const [uploadingModel, setUploadingModel] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [confirmDeleteProduct, setConfirmDeleteProduct] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);

  // Create product modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newSubtitle, setNewSubtitle] = useState('');
  const [newPrice, setNewPrice] = useState('39');
  const [newStock, setNewStock] = useState('50');
  const [newCategory, setNewCategory] =
    useState<MarketplaceProduct['primaryCategory']>('mens-clothing');
  const [newGarmentType, setNewGarmentType] = useState<GarmentType>('tshirt');
  const [newCustomizable, setNewCustomizable] = useState(true);
  const [creatingProduct, setCreatingProduct] = useState(false);

  // Coupon form state
  const [couponEditingCode, setCouponEditingCode] = useState<string | null>(null);
  const [couponCode, setCouponCode] = useState('');
  const [couponType, setCouponType] = useState<'percent' | 'fixed'>('percent');
  const [couponPercent, setCouponPercent] = useState('15');
  const [couponFixedUsd, setCouponFixedUsd] = useState('10');
  const [couponMinSub, setCouponMinSub] = useState('0');
  const [couponExpiry, setCouponExpiry] = useState('');
  const [couponMaxUses, setCouponMaxUses] = useState('');
  const [couponLabel, setCouponLabel] = useState('');
  const [couponActive, setCouponActive] = useState(true);
  const [savingCoupon, setSavingCoupon] = useState(false);
  const [confirmDeleteCoupon, setConfirmDeleteCoupon] = useState<string | null>(null);

  // Orders fulfillment state
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | 'pending_requests' | MarketplaceOrderStatus>('all');
  const [orderDrafts, setOrderDrafts] = useState<
    Record<
      string,
      {
        status: MarketplaceOrderStatus;
        trackingNumber: string;
        carrier: string;
        estimatedDelivery: string;
        note: string;
      }
    >
  >({});
  const [savingOrderId, setSavingOrderId] = useState<string | null>(null);
  const [returnNoteDrafts, setReturnNoteDrafts] = useState<Record<string, string>>({});
  const [refundAmountDrafts, setRefundAmountDrafts] = useState<Record<string, string>>({});
  const [decidingOrderId, setDecidingOrderId] = useState<string | null>(null);
  const [productionNoteDrafts, setProductionNoteDrafts] = useState<Record<string, string>>({});
  const [savingProductionOrderId, setSavingProductionOrderId] = useState<string | null>(null);
  const [codDrafts, setCodDrafts] = useState<
    Record<
      string,
      {
        courierName: string;
        collectedUsd: string;
        settledUsd: string;
        note: string;
      }
    >
  >({});
  const [savingCodOrderId, setSavingCodOrderId] = useState<string | null>(null);

  // Support ticket reply drafts
  const [ticketReplies, setTicketReplies] = useState<Record<string, string>>({});

  // Store Settings state
  const [bannerText, setBannerText] = useState('');
  const [flashSaleEnabled, setFlashSaleEnabled] = useState(false);
  const [flashSaleHeadline, setFlashSaleHeadline] = useState('');
  const [flashSaleEndsAt, setFlashSaleEndsAt] = useState('');
  const [defaultCountry, setDefaultCountry] = useState<CountryCode>(DEFAULT_STORE_COUNTRY);
  const [defaultCurrency, setDefaultCurrency] = useState<CurrencyCode>(DEFAULT_STORE_CURRENCY);
  const [shippingUsd, setShippingUsd] = useState('7');
  const [freeShipThreshold, setFreeShipThreshold] = useState('100');
  const [taxRatePct, setTaxRatePct] = useState('0');
  const [codCountries, setCodCountries] = useState<CountryCode[]>(['IQ', 'AE', 'SA', 'TR']);
  const [designPriceSmall, setDesignPriceSmall] = useState('2');
  const [designPriceMedium, setDesignPriceMedium] = useState('4');
  const [designPriceLarge, setDesignPriceLarge] = useState('6');
  const [designPriceXlarge, setDesignPriceXlarge] = useState('10');
  const [namePriceSmall, setNamePriceSmall] = useState('2');
  const [namePriceMedium, setNamePriceMedium] = useState('4');
  const [namePriceLarge, setNamePriceLarge] = useState('8');
  const [bulkPct25, setBulkPct25] = useState('10');
  const [bulkPct100, setBulkPct100] = useState('15');
  const [bulkPct250, setBulkPct250] = useState('22');
  const [iraqZonesOpen, setIraqZonesOpen] = useState(false);
  const [iraqZoneDrafts, setIraqZoneDrafts] = useState<
    Record<string, { feeUsd: string; estimatedDelivery: string }>
  >({});
  const [savingSettings, setSavingSettings] = useState(false);
  const [auditSearch, setAuditSearch] = useState('');

  const authorized = Boolean(
    hasOwnerPasscodeToken() ||
      (account &&
        isAuthorizedAdminEmail(account.email) &&
        !account.isLocalFallback &&
        account.emailVerified),
  );

  useEffect(() => {
    setLocalReviews(initialReviews);
  }, [initialReviews]);

  useEffect(() => {
    let cancelled = false;
    if (!authorized) {
      setSessionState('required');
      setSessionCheckError(null);
      return;
    }
    setSessionState('checking');
    setSessionCheckError(null);
    void checkAdminSessionApi().then((res) => {
      if (cancelled) return;
      if (res.ok) {
        if (hasOwnerPasscodeToken() && res.owner?.email) {
          setPasscodeOwner((prev) => prev ?? { email: res.owner!.email, displayName: 'Store Owner' });
        }
        setSessionState('verified');
      } else {
        setPasscodeOwner(null);
        setSessionState('required');
        setSessionCheckError(res.error || 'Owner session verification required.');
      }
    });
    return () => {
      cancelled = true;
    };
  }, [authorized, account?.uid, account?.email, account?.emailVerified]);

  const onOwnerOrdersLoadedRef = useRef(onOwnerOrdersLoaded);
  onOwnerOrdersLoadedRef.current = onOwnerOrdersLoaded;

  const loadAllAdminData = useCallback(async () => {
    if (sessionState !== 'verified') return;
    setLoading(true);
    setError(null);
    try {
      const [ov, prods, custs, tks, ownerOrders] = await Promise.all([
        fetchAdminOverviewApi(),
        fetchAdminProductsApi().catch(() => storefrontProducts),
        fetchAdminCustomersApi().catch(() => []),
        fetchTicketsApi().catch(() => []),
        fetchAdminOrdersApi().catch(() => null),
      ]);
      if (ownerOrders) onOwnerOrdersLoadedRef.current?.(ownerOrders.orders, ownerOrders.orderMeta);
      setOverview(ov);
      setAdminProducts(prods);
      setCustomers(custs);
      setTickets(tks);

      setBannerText(ov.settings.maintenanceBanner || '');
      setFlashSaleEnabled(Boolean(ov.settings.flashSaleEnabled));
      setFlashSaleHeadline(ov.settings.flashSaleHeadline || '');
      setFlashSaleEndsAt(ov.settings.flashSaleEndsAt || '');
      setDefaultCountry(resolveStoreCountry(ov.settings.defaultCountry));
      setDefaultCurrency(resolveStoreCurrency(ov.settings.defaultCurrency));
      setShippingUsd(String(ov.settings.globalShippingUsd ?? 7));
      setFreeShipThreshold(String(ov.settings.freeShippingThresholdUsd ?? 100));
      setTaxRatePct(String(ov.settings.taxRatePercent ?? 0));
      setCodCountries(ov.settings.codEnabledCountries ?? ['IQ', 'AE', 'SA', 'TR']);
      const cp = resolveCustomizationPricing(ov.settings.customizationPricing);
      setDesignPriceSmall(String(cp.designTierPrices.small));
      setDesignPriceMedium(String(cp.designTierPrices.medium));
      setDesignPriceLarge(String(cp.designTierPrices.large));
      setDesignPriceXlarge(String(cp.designTierPrices.xlarge));
      setNamePriceSmall(String(cp.nameTierPrices.small));
      setNamePriceMedium(String(cp.nameTierPrices.medium));
      setNamePriceLarge(String(cp.nameTierPrices.large));
      const bulkTiers = resolveBulkPricingTiers(ov.settings.bulkPricingTiers);
      setBulkPct25(String(bulkTiers.find((t) => t.minQty === 25)?.discountPercent ?? 10));
      setBulkPct100(String(bulkTiers.find((t) => t.minQty === 100)?.discountPercent ?? 15));
      setBulkPct250(String(bulkTiers.find((t) => t.minQty === 250)?.discountPercent ?? 22));
      const zoneDraftMap: Record<string, { feeUsd: string; estimatedDelivery: string }> = {};
      for (const z of ov.settings.iraqDeliveryZones ?? []) {
        zoneDraftMap[z.id] = {
          feeUsd: z.feeUsd === null || z.feeUsd === undefined ? '' : String(z.feeUsd),
          estimatedDelivery: z.estimatedDelivery || '',
        };
      }
      setIraqZoneDrafts(zoneDraftMap);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load administrator data. Make sure you are signed in with a verified admin account.',
      );
    } finally {
      setLoading(false);
    }
  }, [sessionState, storefrontProducts]);

  useEffect(() => {
    void loadAllAdminData();
  }, [loadAllAdminData]);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    return adminProducts.filter((p) => {
      if (productFilter === 'studio' && !p.garmentType) return false;
      if (productFilter === 'kids' && !p.categories.includes('kids-clothing')) return false;
      if (
        !['all', 'studio', 'kids'].includes(productFilter) &&
        p.garmentCategory !== productFilter &&
        p.primaryCategory !== productFilter
      ) {
        return false;
      }
      if (onSaleOnly && !(typeof p.previousPrice === 'number' && p.previousPrice > p.price)) {
        return false;
      }
      if (hiddenOnly && !p.hiddenFromStore && p.status !== 'archived') return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.garmentCategory?.toLowerCase().includes(q) ?? false) ||
        (p.dealLabel?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [adminProducts, productFilter, onSaleOnly, hiddenOnly, productSearch]);

  const activeDealsCount = useMemo(
    () =>
      adminProducts.filter((p) => typeof p.previousPrice === 'number' && p.previousPrice > p.price)
        .length,
    [adminProducts],
  );

  const openEditModal = (product: MarketplaceProduct) => {
    const hasSale = typeof product.previousPrice === 'number' && product.previousPrice > product.price;
    setEditingProduct(product);
    setEditTitle(product.title);
    setEditSubtitle(product.subtitle);
    setEditRegularPrice(String(hasSale ? product.previousPrice : product.price));
    if (hasSale) {
      setEditDiscountMode('sale_price');
      setEditDiscountValue(String(product.price));
    } else {
      setEditDiscountMode('none');
      setEditDiscountValue('');
    }
    setEditDealLabel(product.dealLabel || '');
    setEditStockQty(String(product.stockQty ?? 50));
    setEditAvailability(product.availability);
    setEditFeatured(Boolean(product.isFeatured));
    setEditHidden(Boolean(product.hiddenFromStore || product.status === 'archived'));
    setEditCustomizable(Boolean(product.isCustomizable));
    setEditPrintableZones(
      (product.printableZones?.length
        ? product.printableZones
        : ['front', 'back']) as PrintableZoneId[],
    );
    setEditModel3dUrl(product.model3dUrl);
    setEditCustomImageUrl(product.customImageUrl);
    setConfirmDeleteProduct(false);
  };

  const editPreview = useMemo(
    () =>
      applyDirectClothDiscount(
        Number(editRegularPrice) || 0.5,
        editDiscountMode,
        Number(editDiscountValue) || 0,
      ),
    [editRegularPrice, editDiscountMode, editDiscountValue],
  );

  const handleSaveProduct = async (resetToDefault = false) => {
    if (!editingProduct) return;
    setSavingProduct(true);
    try {
      const updated = await updateAdminProductApi(
        editingProduct.id,
        resetToDefault
          ? { resetToDefault: true }
          : {
              title: editTitle.trim(),
              subtitle: editSubtitle.trim(),
              price: editPreview.regularPrice,
              discountMode: editDiscountMode,
              discountValue: Number(editDiscountValue) || 0,
              dealLabel: editDealLabel.trim() || null,
              stockQty: Math.max(0, Math.round(Number(editStockQty) || 0)),
              availability: editAvailability,
              isFeatured: editFeatured,
              hiddenFromStore: editHidden,
              isCustomizable: editCustomizable,
              printableZones: editPrintableZones,
              ...(editModel3dUrl === undefined && editingProduct.model3dUrl
                ? { model3dUrl: null }
                : {}),
              ...(editCustomImageUrl === undefined && editingProduct.customImageUrl
                ? { customImageUrl: null }
                : {}),
            },
      );
      const nextList = adminProducts.map((p) => (p.id === updated.id ? updated : p));
      setAdminProducts(nextList);
      onProductsUpdated(nextList);
      setEditingProduct(null);
      onToast(
        resetToDefault
          ? `Reset "${updated.title}" to default catalog price ($${updated.price.toFixed(2)}).`
          : `Saved "${updated.title}" ($${updated.price.toFixed(2)}).`,
      );
      void fetchAdminOverviewApi().then(setOverview).catch(() => {});
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to save product.');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleCreateProduct = async () => {
    if (!newTitle.trim()) {
      onToast('Please enter a product name.');
      return;
    }
    setCreatingProduct(true);
    try {
      const created = await createAdminProductApi({
        title: newTitle.trim(),
        subtitle: newSubtitle.trim() || 'Custom ASCENT SHOP Garment',
        price: Math.max(0.5, Number(newPrice) || 39),
        stockQty: Math.max(0, Math.round(Number(newStock) || 0)),
        primaryCategory: newCategory,
        garmentType: newGarmentType,
        isCustomizable: newCustomizable,
        printableZones: ['front', 'back'],
      });
      const nextList = [created, ...adminProducts];
      setAdminProducts(nextList);
      onProductsUpdated(nextList);
      setCreateOpen(false);
      setNewTitle('');
      setNewSubtitle('');
      onToast(`Created "${created.title}".`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to create product.');
    } finally {
      setCreatingProduct(false);
    }
  };

  const handleDownloadImportTemplate = () => {
    const blob = new Blob([SAMPLE_PRODUCT_IMPORT_CSV], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ascent-product-import-template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFileSelected = async (file: File) => {
    setImportBusy(true);
    try {
      const text = await file.text();
      const fmt: 'csv' | 'json' = file.name.toLowerCase().endsWith('.json') ? 'json' : 'csv';
      setImportFileName(file.name);
      setImportContent(text);
      setImportFormat(fmt);
      const preview = await importAdminProductsApi({ content: text, format: fmt, dryRun: true });
      setImportPreview(preview);
      onToast(
        `Preview ready: ${preview.createdCount} new, ${preview.updatedCount} updates, ${preview.skippedCount} skipped.`,
      );
    } catch (err) {
      setImportPreview(null);
      onToast(err instanceof Error ? err.message : 'Unable to preview import file.');
    } finally {
      setImportBusy(false);
    }
  };

  const handleConfirmProductImport = async () => {
    if (!importContent.trim()) return;
    setImportBusy(true);
    try {
      const result = await importAdminProductsApi({
        content: importContent,
        format: importFormat,
        dryRun: false,
      });
      if (result.products) {
        setAdminProducts(result.products);
        onProductsUpdated(result.products);
      }
      setImportPreview(null);
      setImportContent('');
      setImportFileName('');
      setImportOpen(false);
      onToast(
        `Imported products: ${result.createdCount} added, ${result.updatedCount} updated${result.skippedCount ? `, ${result.skippedCount} skipped` : ''}.`,
      );
      void fetchAdminOverviewApi().then(setOverview).catch(() => {});
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Product import failed.');
    } finally {
      setImportBusy(false);
    }
  };

  const handleDeleteProduct = async () => {
    if (!editingProduct) return;
    setSavingProduct(true);
    try {
      await deleteAdminProductApi(editingProduct.id);
      const nextList = adminProducts.filter((p) => p.id !== editingProduct.id);
      setAdminProducts(nextList);
      onProductsUpdated(nextList);
      onToast(`Deleted "${editingProduct.title}".`);
      setEditingProduct(null);
      setConfirmDeleteProduct(false);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to delete product.');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleUploadModel = async (file: File) => {
    if (!editingProduct) return;
    if (file.size > MAX_MODEL_BYTES) {
      onToast('3D model must be 9 MB or smaller.');
      return;
    }
    const lower = file.name.toLowerCase();
    const ext: 'glb' | 'gltf' | null = lower.endsWith('.glb')
      ? 'glb'
      : lower.endsWith('.gltf')
        ? 'gltf'
        : null;
    if (!ext) {
      onToast('Please upload a .glb or .gltf 3D model file.');
      return;
    }
    setUploadingModel(true);
    try {
      const reader = new FileReader();
      const base64 = await new Promise<string>((resolve, reject) => {
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read file.'));
        reader.readAsDataURL(file);
      });
      const { model3dUrl, product: updated } = await uploadAdminProductModelApi(
        editingProduct.id,
        file.name,
        base64,
      );
      setEditModel3dUrl(model3dUrl);
      const nextList = adminProducts.map((p) => (p.id === updated.id ? updated : p));
      setAdminProducts(nextList);
      onProductsUpdated(nextList);
      onToast(`Uploaded ${ext.toUpperCase()} 3D model for "${updated.title}".`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to upload 3D model.');
    } finally {
      setUploadingModel(false);
    }
  };

  const handleUploadProductImage = async (file: File) => {
    if (!editingProduct) return;
    if (file.size > MAX_PRODUCT_IMAGE_BYTES) {
      onToast('Product photo must be 2 MB or smaller.');
      return;
    }
    setUploadingImage(true);
    try {
      const reader = new FileReader();
      const dataUrl = await new Promise<string>((resolve, reject) => {
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read image.'));
        reader.readAsDataURL(file);
      });
      const { imageUrl, product: updated } = await uploadAdminProductImageApi(
        editingProduct.id,
        dataUrl,
      );
      setEditCustomImageUrl(imageUrl);
      const nextList = adminProducts.map((p) => (p.id === updated.id ? updated : p));
      setAdminProducts(nextList);
      onProductsUpdated(nextList);
      onToast(`Updated photo for "${updated.title}".`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to upload product photo.');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleBulkDiscount = async (action: 'apply' | 'clear') => {
    setBulkBusy(true);
    try {
      const res = await applyAdminBulkDiscountApi({
        target: bulkTarget,
        action,
        percentOff: action === 'apply' ? Math.max(1, Math.min(90, Number(bulkPercent) || 0)) : undefined,
        dealLabel: action === 'apply' ? bulkLabel.trim() || 'Sale' : undefined,
      });
      setAdminProducts(res.products);
      onProductsUpdated(res.products);
      onToast(
        action === 'apply'
          ? `Applied ${bulkPercent}% off to ${res.affectedCount} items!`
          : `Cleared discounts on ${res.affectedCount} items.`,
      );
      void fetchAdminOverviewApi().then(setOverview).catch(() => {});
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Bulk discount failed.');
    } finally {
      setBulkBusy(false);
    }
  };

  const resetCouponForm = () => {
    setCouponEditingCode(null);
    setCouponCode('');
    setCouponType('percent');
    setCouponPercent('15');
    setCouponFixedUsd('10');
    setCouponMinSub('0');
    setCouponExpiry('');
    setCouponMaxUses('');
    setCouponLabel('');
    setCouponActive(true);
  };

  const handleEditCoupon = (c: CouponSpec) => {
    setCouponEditingCode(c.code);
    setCouponCode(c.code);
    const isFixed = c.discountType === 'fixed' && typeof c.fixedAmountUsd === 'number';
    setCouponType(isFixed ? 'fixed' : 'percent');
    setCouponPercent(String(Math.round((c.discountRate || 0.15) * 100)));
    setCouponFixedUsd(String(c.fixedAmountUsd ?? 10));
    setCouponMinSub(String(c.minSubtotalUsd ?? 0));
    setCouponExpiry(c.expiresAt ?? '');
    setCouponMaxUses(c.maxUses ? String(c.maxUses) : '');
    setCouponLabel(c.label);
    setCouponActive(c.active);
  };

  const handleSaveCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCoupon(true);
    try {
      const payload: CouponSpec = {
        code: couponCode.trim().toUpperCase(),
        discountType: couponType,
        discountRate: couponType === 'percent' ? (Number(couponPercent) || 0) / 100 : 0,
        ...(couponType === 'fixed' ? { fixedAmountUsd: Number(couponFixedUsd) || 0 } : {}),
        minSubtotalUsd: Math.max(0, Number(couponMinSub) || 0),
        label:
          couponLabel.trim() ||
          (couponType === 'fixed' ? `$${Number(couponFixedUsd).toFixed(2)} Off` : `${couponPercent}% Off`),
        active: couponActive,
        ...(couponExpiry.trim() ? { expiresAt: couponExpiry.trim() } : {}),
        ...(couponMaxUses.trim() ? { maxUses: Math.round(Number(couponMaxUses)) } : {}),
      };
      const updatedCoupons = await saveAdminCouponApi(payload);
      setOverview((prev) => (prev ? { ...prev, coupons: updatedCoupons } : prev));
      onToast(couponEditingCode ? `Updated code ${payload.code}.` : `Created code ${payload.code}.`);
      resetCouponForm();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to save discount code.');
    } finally {
      setSavingCoupon(false);
    }
  };

  const handleToggleCouponActive = async (c: CouponSpec) => {
    try {
      const updatedCoupons = await saveAdminCouponApi({ ...c, active: !c.active });
      setOverview((prev) => (prev ? { ...prev, coupons: updatedCoupons } : prev));
      onToast(`${c.code} ${!c.active ? 'activated' : 'paused'}.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to update coupon status.');
    }
  };

  const handleDeleteCoupon = async (code: string) => {
    try {
      const updatedCoupons = await deleteAdminCouponApi(code);
      setOverview((prev) => (prev ? { ...prev, coupons: updatedCoupons } : prev));
      setConfirmDeleteCoupon(null);
      if (couponEditingCode === code) resetCouponForm();
      onToast(`Deleted discount code ${code}.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to delete coupon.');
    }
  };

  const handleSaveOrderFulfillment = async (order: OrderRecord) => {
    const existingMeta = orderMetaMap[order.id];
    const draft = orderDrafts[order.id] ?? {
      status: existingMeta?.marketplaceStatus ?? 'order_placed',
      trackingNumber: existingMeta?.trackingNumber ?? '',
      carrier: existingMeta?.carrier ?? '',
      estimatedDelivery: existingMeta?.estimatedDelivery ?? '',
      note: '',
    };
    setSavingOrderId(order.id);
    try {
      const meta = await updateAdminOrderFulfillmentApi(order.id, {
        status: draft.status,
        trackingNumber: draft.trackingNumber.trim() || undefined,
        carrier: draft.carrier.trim() || undefined,
        estimatedDelivery: draft.estimatedDelivery.trim() || undefined,
        note: draft.note.trim() || undefined,
      });
      onOrderMetaUpdated(meta);
      onToast(`Updated order ${order.orderNumber} (${meta.marketplaceStatus.replace(/_/g, ' ')}).`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update order.');
    } finally {
      setSavingOrderId(null);
    }
  };

  const handleReturnDecision = async (
    order: OrderRecord,
    decision: 'approve' | 'decline' | 'refund',
  ) => {
    setDecidingOrderId(order.id);
    try {
      const adminNote = (returnNoteDrafts[order.id] ?? '').trim() || undefined;
      const rawRefund = refundAmountDrafts[order.id];
      const refundAmountUsd =
        decision === 'refund'
          ? rawRefund !== undefined && rawRefund.trim() !== ''
            ? Number(rawRefund)
            : order.totalAmount
          : undefined;
      const { orderMeta: updatedMeta, stockRestoredNow } = await decideAdminOrderReturnApi(
        order.id,
        { decision, adminNote, refundAmountUsd },
      );
      onOrderMetaUpdated(updatedMeta);
      if (stockRestoredNow) {
        const refreshed = await fetchAdminProductsApi().catch(() => null);
        if (refreshed) {
          setAdminProducts(refreshed);
          onProductsUpdated(refreshed);
        }
      }
      onToast(
        `Order ${order.orderNumber} request ${decision === 'approve' ? 'approved' : decision === 'decline' ? 'declined' : 'refunded'}.${stockRestoredNow ? ' Stock restored.' : ''}`,
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update request.');
    } finally {
      setDecidingOrderId(null);
    }
  };

  const handleOrderProductionStep = async (
    order: OrderRecord,
    payload: { artworkStatus?: 'approved' | 'rejected'; qcStatus?: 'passed' | 'failed' },
  ) => {
    setSavingProductionOrderId(order.id);
    try {
      const note = (productionNoteDrafts[order.id] ?? '').trim() || undefined;
      const updatedMeta = await updateAdminOrderProductionApi(order.id, {
        ...(payload.artworkStatus ? { artworkStatus: payload.artworkStatus, artworkNote: note } : {}),
        ...(payload.qcStatus ? { qcStatus: payload.qcStatus, qcNote: note } : {}),
      });
      onOrderMetaUpdated(updatedMeta);
      setProductionNoteDrafts((prev) => ({ ...prev, [order.id]: '' }));
      const label = payload.artworkStatus
        ? `Artwork ${payload.artworkStatus}`
        : `Quality check ${payload.qcStatus}`;
      onToast(`Order ${order.orderNumber}: ${label}.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not record production step.');
    } finally {
      setSavingProductionOrderId(null);
    }
  };

  const codLedger = useMemo(
    () => summarizeCourierCodLedger(orders, orderMetaMap, fxOpts),
    [orders, orderMetaMap, fxOpts],
  );
  /** Shows dinars already added up at each order's own rate, or the dollar amount. */
  const showMoney = (usd: number, iqd?: number) =>
    currency === 'IQD' && iqd !== undefined
      ? `IQD ${iqd.toLocaleString('en-US')}`
      : formatMoney(usd, currency, fxOpts);

  const handleSaveOrderCod = async (
    order: OrderRecord,
    override?: { collectedUsd?: number; settledUsd?: number },
  ) => {
    const existingMeta = orderMetaMap[order.id];
    const effective = getEffectiveCodRecord(order, existingMeta);
    const draft = codDrafts[order.id] ?? {
      courierName: effective.courierName,
      collectedUsd: String(effective.collectedUsd),
      settledUsd: String(effective.settledUsd),
      note: effective.note ?? '',
    };
    setSavingCodOrderId(order.id);
    try {
      const nextCollected =
        override?.collectedUsd !== undefined
          ? override.collectedUsd
          : Number(draft.collectedUsd);
      const nextSettled =
        override?.settledUsd !== undefined
          ? override.settledUsd
          : Number(draft.settledUsd);
      const updatedMeta = await updateAdminOrderCodCollectionApi(order.id, {
        courierName: draft.courierName.trim(),
        collectedUsd: Number.isFinite(nextCollected) ? nextCollected : 0,
        settledUsd: Number.isFinite(nextSettled) ? nextSettled : 0,
        note: draft.note.trim(),
      });
      onOrderMetaUpdated(updatedMeta);
      const saved = getEffectiveCodRecord(order, updatedMeta);
      setCodDrafts((prev) => ({
        ...prev,
        [order.id]: {
          courierName: saved.courierName,
          collectedUsd: String(saved.collectedUsd),
          settledUsd: String(saved.settledUsd),
          note: saved.note ?? '',
        },
      }));
      onToast(
        `Saved COD cash for ${order.orderNumber}: collected $${saved.collectedUsd.toFixed(2)}, settled $${saved.settledUsd.toFixed(2)}.`,
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update courier COD cash.');
    } finally {
      setSavingCodOrderId(null);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const amounts = [
      shippingUsd,
      freeShipThreshold,
      designPriceSmall,
      designPriceMedium,
      designPriceLarge,
      designPriceXlarge,
      namePriceSmall,
      namePriceMedium,
      namePriceLarge,
      bulkPct25,
      bulkPct100,
      bulkPct250,
    ];
    if (amounts.some((v) => !v.trim() || !(Number(v) >= 0))) {
      onToast('Settings not saved: fill in every price and discount box. Enter 0 if you mean free or no discount.');
      return;
    }
    setSavingSettings(true);
    try {
      const updated = await updateAdminSettingsApi({
        maintenanceBanner: bannerText.trim(),
        flashSaleEnabled,
        flashSaleHeadline: flashSaleHeadline.trim(),
        flashSaleEndsAt: flashSaleEndsAt.trim(),
        defaultCountry,
        defaultCurrency,
        globalShippingUsd: Math.max(0, Number(shippingUsd) || 0),
        freeShippingThresholdUsd: Math.max(0, Number(freeShipThreshold) || 0),
        taxRatePercent: Math.max(0, Math.min(35, Number(taxRatePct) || 0)),
        codEnabledCountries: codCountries,
        customizationPricing: resolveCustomizationPricing({
          designTierPrices: {
            small: Number(designPriceSmall),
            medium: Number(designPriceMedium),
            large: Number(designPriceLarge),
            xlarge: Number(designPriceXlarge),
          },
          nameTierPrices: {
            small: Number(namePriceSmall),
            medium: Number(namePriceMedium),
            large: Number(namePriceLarge),
          },
        }),
        bulkPricingTiers: resolveBulkPricingTiers([
          { minQty: 25, discountPercent: Number(bulkPct25) },
          { minQty: 100, discountPercent: Number(bulkPct100) },
          { minQty: 250, discountPercent: Number(bulkPct250) },
        ]),
        iraqDeliveryZones: sanitizeIraqDeliveryZones(
          IRAQ_GOVERNORATES.map((gov) => {
            const d = iraqZoneDrafts[gov.id];
            const feeStr = (d?.feeUsd ?? '').trim();
            return {
              id: gov.id,
              feeUsd: feeStr === '' ? null : Number(feeStr),
              estimatedDelivery: (d?.estimatedDelivery ?? '').trim(),
            };
          }),
        ),
      });
      setOverview((prev) => (prev ? { ...prev, settings: updated } : prev));
      onSettingsUpdated(updated);
      onToast('Store settings saved and live across Ascent Shop.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to save store settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleExportCatalogCsv = () => {
    const csv = generateCsv(
      ['ID', 'SKU', 'Title', 'Category', 'Current Price USD', 'Regular Price USD', 'Deal Label', 'Stock', 'Availability', 'Hidden', 'Views', 'Purchases'],
      adminProducts.map((p) => [
        p.id,
        p.sku,
        p.title,
        p.primaryCategory,
        p.price.toFixed(2),
        (p.previousPrice && p.previousPrice > p.price ? p.previousPrice : p.price).toFixed(2),
        p.dealLabel || '',
        p.stockQty,
        p.availability,
        p.hiddenFromStore ? 'YES' : 'NO',
        p.stats.views,
        p.stats.purchases,
      ]),
    );
    triggerCsvDownload('ascent-shop-catalog.csv', csv);
    onToast('Catalog exported as CSV.');
  };

  const handleExportOrdersCsv = () => {
    const csv = generateCsv(
      ['Order Number', 'Customer', 'Email', 'Phone', 'City', 'Total USD', 'Payment Method', 'Status', 'Tracking', 'Created At'],
      orders.map((o) => {
        const meta = orderMetaMap[o.id];
        return [
          o.orderNumber,
          o.customerName,
          o.customerEmail,
          o.phone,
          o.city,
          o.totalAmount.toFixed(2),
          o.paymentMethod,
          meta?.marketplaceStatus ?? o.status,
          meta?.trackingNumber ?? '',
          new Date(o.createdAt).toISOString(),
        ];
      }),
    );
    triggerCsvDownload('ascent-shop-orders.csv', csv);
    onToast('Orders exported as CSV.');
  };

  const pendingReturnCount = useMemo(
    () => orders.filter((o) => orderMetaMap[o.id]?.returnRequest?.status === 'pending').length,
    [orders, orderMetaMap],
  );

  const filteredOrders = useMemo(() => {
    if (orderStatusFilter === 'all') return orders;
    if (orderStatusFilter === 'pending_requests') {
      return orders.filter((o) => orderMetaMap[o.id]?.returnRequest?.status === 'pending');
    }
    return orders.filter((o) => (orderMetaMap[o.id]?.marketplaceStatus ?? 'order_placed') === orderStatusFilter);
  }, [orders, orderMetaMap, orderStatusFilter]);

  const filteredAuditLogs = useMemo(() => {
    const list = overview?.auditLogs ?? [];
    const q = auditSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (l) =>
        l.action.toLowerCase().includes(q) ||
        l.summary.toLowerCase().includes(q) ||
        l.actorEmail.toLowerCase().includes(q),
    );
  }, [overview?.auditLogs, auditSearch]);

  if (sessionState === 'checking') {
    return (
      <div className="mx-auto flex max-w-lg flex-col items-center justify-center rounded-3xl border border-[#1E295A] bg-[#060C24] p-10 text-center text-white shadow-xl">
        <RefreshCw className="h-7 w-7 animate-spin text-[#60A5FA]" />
        <p className="mt-4 text-[14px] font-bold">Verifying owner session…</p>
        <p className="mt-1 text-[12px] text-[#94A3B8]">Checking secure administrator authorization with the server.</p>
      </div>
    );
  }

  if (sessionState !== 'verified') {
    return (
      <div className="space-y-3 py-2">
        {sessionCheckError && authorized && (
          <div className="mx-auto max-w-lg rounded-2xl border border-amber-500/40 bg-amber-950/50 px-4 py-3 text-[12.5px] font-medium text-amber-200">
            {sessionCheckError}
          </div>
        )}
        <OwnerAdminGate
          account={account}
          onLogin={onLogin}
          onGoogleSignIn={onGoogleSignIn}
          onSignOut={onSignOut}
          onVerified={(verifiedEmail, meta) => {
            setSessionCheckError(null);
            if (meta?.authMethod === 'passcode') {
              setPasscodeOwner({
                email: verifiedEmail,
                displayName: meta.displayName || 'Store Owner',
              });
              setSessionState('verified');
              return;
            }
            setPasscodeOwner(null);
            setSessionState('verified');
            onVerifiedOwner?.(verifiedEmail);
          }}
          onToast={onToast}
        />
      </div>
    );
  }

  const navItems: Array<{ id: AdminTab; label: string; icon: typeof TrendingUp; badge?: number }> = [
    { id: 'overview', label: 'Dashboard', icon: TrendingUp },
    { id: 'roadmap', label: '6-Month Roadmap', icon: Rocket },
    { id: 'prices', label: 'Products', icon: Package, badge: adminProducts.length },
    { id: 'orders', label: 'Orders', icon: Tag, badge: orders.length || undefined },
    { id: 'customers', label: 'Customers & Support', icon: Users },
    { id: 'promotions', label: 'Promotions', icon: Megaphone },
    { id: 'coupons', label: 'Discount Codes', icon: Percent, badge: overview?.coupons.length || undefined },
    { id: 'events', label: 'Events & Themes', icon: Calendar },
    { id: 'customization', label: '3D & Print Studio', icon: Package },
    { id: 'languages', label: 'Languages', icon: Languages },
    { id: 'currencies', label: 'Currencies', icon: Coins },
    { id: 'exchange_rates', label: 'Exchange Rates', icon: RefreshCw },
    { id: 'notifications', label: 'Notifications', icon: Bell, badge: overview?.kpis.openTickets || undefined },
    { id: 'settings', label: 'Store Settings', icon: Settings },
    { id: 'analytics', label: 'Analytics & Reports', icon: BarChart3 },
    { id: 'help', label: 'Help & Support', icon: HelpCircle },
  ];

  const displayOwnerEmail = passcodeOwner?.email || account?.email || '';
  const ownerShortName = passcodeOwner?.displayName || account?.displayName?.trim() || 'Owner';
  const ownerInitial = (ownerShortName[0] || displayOwnerEmail[0] || 'O').toUpperCase();
  const openTicketsCount = overview?.kpis.openTickets ?? 0;

  return (
    <div className="relative overflow-hidden rounded-3xl border border-[#1E295A] bg-[#060C24] text-white shadow-2xl">
      <div className="flex min-h-[760px]">
        {/* Desktop Midnight-Navy Sidebar */}
        <aside className="hidden w-[248px] shrink-0 flex-col border-r border-[#17214C] bg-[#050A1F] lg:flex">
          <div className="flex h-[82px] items-center border-b border-[#17214C] px-5">
            <AscentLogo lightText sizeClass="h-14" />
          </div>
          <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Owner Panel Navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`admin-nav-${item.id}`}
                  onClick={() => setTab(item.id)}
                  className={`flex h-10 w-full items-center justify-between gap-2 rounded-xl px-3 text-left text-[13px] font-semibold transition ${
                    active
                      ? 'bg-[#2563EB] text-white shadow-lg shadow-[#2563EB]/30'
                      : 'text-[#CBD5E1] hover:bg-[#10183B] hover:text-white'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {typeof item.badge === 'number' && item.badge > 0 && (
                    <span
                      className={`rounded-md px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold ${
                        active ? 'bg-white/20 text-white' : 'bg-[#121C47] text-[#93C5FD]'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
          <div className="border-t border-[#17214C] p-4">
            <div className="rounded-2xl border border-[#1E295A] bg-gradient-to-br from-[#0B1437] to-[#080E29] p-3.5 text-center">
              <div className="mx-auto flex h-8 w-8 items-center justify-center rounded-lg bg-[#2563EB]/20 text-[#60A5FA]">
                <Shield className="h-4 w-4" />
              </div>
              <div className="mt-2 text-[12px] font-extrabold tracking-wide text-white">ASCENT SHOP</div>
              <div className="text-[10.5px] text-[#94A3B8]">Verified Owner Panel</div>
            </div>
          </div>
        </aside>

        {/* Mobile Slide-Over Sidebar */}
        {mobileNavOpen && (
          <div
            className="fixed inset-0 z-[105] flex bg-slate-950/75 backdrop-blur-sm lg:hidden"
            onClick={(e) => {
              if (e.target === e.currentTarget) setMobileNavOpen(false);
            }}
          >
            <aside className="flex h-full w-[264px] flex-col border-r border-[#1E295A] bg-[#050A1F] text-white shadow-2xl">
              <div className="flex h-[74px] items-center justify-between border-b border-[#17214C] px-4">
                <AscentLogo compact lightText sizeClass="h-12" />
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  aria-label="Close navigation menu"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#232E66] text-[#CBD5E1]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-3">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = tab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setTab(item.id);
                        setMobileNavOpen(false);
                      }}
                      className={`flex h-10 w-full items-center justify-between gap-2 rounded-xl px-3 text-left text-[13px] font-semibold transition ${
                        active
                          ? 'bg-[#2563EB] text-white shadow-md shadow-[#2563EB]/25'
                          : 'text-[#CBD5E1] hover:bg-[#10183B] hover:text-white'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {typeof item.badge === 'number' && item.badge > 0 && (
                        <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${active ? 'bg-white/20 text-white' : 'bg-[#121C47] text-[#93C5FD]'}`}>
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>
            </aside>
          </div>
        )}

        {/* Right Main Column */}
        <div className="flex min-w-0 flex-1 flex-col bg-[#060C24]">
          {/* Top Owner Panel Header */}
          <header className="flex min-h-[74px] flex-wrap items-center justify-between gap-3 border-b border-[#17214C] bg-gradient-to-r from-[#070E2A] via-[#0B153A] to-[#0A1335] px-4 py-3 sm:px-6">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                aria-label="Open owner navigation"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#232E66] bg-[#0B1333] text-[#CBD5E1] lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-400/15 text-amber-400 ring-1 ring-amber-400/35">
                  <Shield className="h-4.5 w-4.5" />
                </span>
                <div>
                  <div className="flex items-center gap-1.5 text-[15px] font-extrabold text-white">
                    <span>Owner Panel</span>
                    <CheckCircle2 className="h-4 w-4 text-[#3B82F6]" />
                  </div>
                  <div className="text-[11px] text-[#94A3B8]">{displayOwnerEmail}</div>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => void loadAllAdminData()}
                disabled={loading}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#253268] bg-[#0B1438] px-3 text-[12px] font-bold text-[#E2E8F0] transition hover:border-[#3B82F6] hover:bg-[#111E4F] disabled:opacity-60"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Refresh Data</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('notifications')}
                aria-label="Notifications"
                className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-[#253268] bg-[#0B1438] text-[#CBD5E1] transition hover:border-[#3B82F6] hover:text-white"
              >
                <Bell className="h-4 w-4" />
                {openTicketsCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4.5 min-w-[18px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-extrabold text-white">
                    {openTicketsCount}
                  </span>
                )}
              </button>
              <div className="flex items-center gap-2 rounded-xl border border-[#253268] bg-[#0B1438] px-2.5 py-1.5">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#2563EB] text-[12px] font-extrabold text-white">
                  {ownerInitial}
                </span>
                <span className="hidden max-w-[120px] truncate text-[12.5px] font-bold text-white sm:inline">
                  {ownerShortName}
                </span>
              </div>
              {hasOwnerPasscodeToken() && (
                <button
                  type="button"
                  data-testid="owner-panel-lock-btn"
                  onClick={() => {
                    void logoutAdminPasscodeApi().then(() => {
                      setPasscodeOwner(null);
                      setSessionState('required');
                      onOwnerOrdersLoaded?.([], {});
                      onToast('Owner Panel locked.');
                    });
                  }}
                  aria-label="Lock Owner Panel"
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#253268] bg-[#0B1438] px-3 text-[12px] font-bold text-[#CBD5E1] transition hover:border-red-500/60 hover:text-red-300"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Lock</span>
                </button>
              )}
            </div>
          </header>

          {/* Main Tab Content Area */}
          <div className={`min-w-0 flex-1 space-y-5 p-4 sm:p-6 ${tab === 'events' || tab === 'roadmap' ? 'bg-[#04081A]' : 'bg-[#F8FAFC] text-[#0F172A] dark:bg-[#070E28] dark:text-white'}`}>
            {error && (
              <div className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-[13px] text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
                {error}
              </div>
            )}

      {/* TAB 1: OVERVIEW */}
      {tab === 'overview' && (
        <div className="space-y-5">
          {/* Quick Action Buttons */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <button
              type="button"
              onClick={() => setTab('coupons')}
              className="flex items-center gap-2.5 rounded-2xl border border-[#2563EB]/25 bg-[#EFF6FF] p-3.5 text-left transition hover:border-[#2563EB] dark:border-[#2563EB]/40 dark:bg-[#121A44]"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#2563EB] text-white">
                <Tag className="h-4 w-4" />
              </div>
              <div>
                <div className="text-[12.5px] font-bold">Add Discount Code</div>
                <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">% or $ off coupons</div>
              </div>
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('prices');
                setBulkOpen(false);
              }}
              className="flex items-center gap-2.5 rounded-2xl border border-[#7C3AED]/25 bg-[#F5F3FF] p-3.5 text-left transition hover:border-[#7C3AED] dark:border-[#7C3AED]/40 dark:bg-[#1B1242]"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#7C3AED] text-white">
                <Edit3 className="h-4 w-4" />
              </div>
              <div>
                <div className="text-[12.5px] font-bold">Edit Cloth Prices</div>
                <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">{adminProducts.length} store products</div>
              </div>
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('prices');
                setBulkOpen(true);
              }}
              className="flex items-center gap-2.5 rounded-2xl border border-amber-500/25 bg-amber-50 p-3.5 text-left transition hover:border-amber-500 dark:border-amber-500/35 dark:bg-amber-950/30"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-white">
                <Flame className="h-4 w-4" />
              </div>
              <div>
                <div className="text-[12.5px] font-bold">Launch Bulk Sale</div>
                <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">Category-wide % off</div>
              </div>
            </button>
            <button
              type="button"
              onClick={() => setTab('orders')}
              className="flex items-center gap-2.5 rounded-2xl border border-emerald-500/25 bg-emerald-50 p-3.5 text-left transition hover:border-emerald-500 dark:border-emerald-500/35 dark:bg-emerald-950/30"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
                <Package className="h-4 w-4" />
              </div>
              <div>
                <div className="text-[12.5px] font-bold">Fulfill Orders</div>
                <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">Add tracking &amp; status</div>
              </div>
            </button>
          </div>

          {overview && (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {[
                  { label: 'Total Revenue', val: showMoney(overview.kpis.totalRevenueUsd, overview.kpis.totalRevenueIqd) },
                  { label: 'Total Orders', val: String(overview.kpis.totalOrders) },
                  { label: 'Active Cloth Deals', val: String(overview.kpis.activeDealsCount ?? activeDealsCount) },
                  { label: 'Active Discount Codes', val: String(overview.kpis.activeCouponsCount ?? overview.coupons.filter((c) => c.active).length) },
                  { label: 'Customers', val: String(overview.kpis.totalCustomersCount ?? customers.length) },
                  { label: 'Low Stock Items', val: String(overview.kpis.lowStockCount) },
                  { label: 'Hidden Products', val: String(overview.kpis.hiddenProductsCount ?? 0) },
                  { label: 'Open Support Tickets', val: String(overview.kpis.openTickets) },
                  { label: 'Product Views', val: String(overview.kpis.totalViews) },
                  { label: 'Searches', val: String(overview.kpis.totalSearches) },
                  { label: 'Cart Additions', val: String(overview.kpis.totalCartAdds) },
                  { label: 'Conversion Rate (est.)', val: `${overview.kpis.conversionRatePercent}%` },
                ].map((k) => (
                  <div
                    key={k.label}
                    className="rounded-2xl border border-[#E2E8F0] bg-white p-4 dark:border-[#232E66] dark:bg-[#0B1130]"
                  >
                    <div className="text-[11.5px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                      {k.label}
                    </div>
                    <div className="mt-1 font-mono-tabular text-[22px] font-extrabold text-[#0F172A] dark:text-white">
                      {k.val}
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 dark:border-[#232E66] dark:bg-[#0B1130]">
                  <h3 className="text-[15px] font-bold">Top Recorded Searches</h3>
                  {overview.recentSearches.length === 0 ? (
                    <p className="mt-2 text-[12.5px] text-[#64748B]">No shopper searches logged yet.</p>
                  ) : (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {overview.recentSearches.map((s) => (
                        <span
                          key={s.query}
                          className="rounded-lg bg-[#F1F5F9] px-3 py-1 text-[12px] font-semibold dark:bg-[#121A44]"
                        >
                          {s.query} ({s.count})
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 dark:border-[#232E66] dark:bg-[#0B1130]">
                  <h3 className="text-[15px] font-bold">Top Categories</h3>
                  {overview.topCategories.length === 0 ? (
                    <p className="mt-2 text-[12.5px] text-[#64748B]">Category activity will appear as customers browse.</p>
                  ) : (
                    <div className="mt-3 space-y-2">
                      {overview.topCategories.slice(0, 6).map((cat) => (
                        <div key={cat.categoryId} className="flex items-center justify-between text-[12.5px]">
                          <span className="font-medium capitalize">{cat.categoryId.replace(/-/g, ' ')}</span>
                          <span className="font-mono-tabular font-bold text-[#2563EB]">{cat.count} events</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 2: PRICES & DIRECT CLOTH DISCOUNTS */}
      {tab === 'prices' && (
        <div className="space-y-4">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-[#E2E8F0] bg-white p-3.5 dark:border-[#232E66] dark:bg-[#0B1130]">
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
              <input
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                placeholder="Search clothes by name, SKU, category, or deal label..."
                className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white pl-9 pr-3 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]"
              />
            </div>

            <select
              value={productFilter}
              onChange={(e) => setProductFilter(e.target.value)}
              className="h-10 rounded-xl border border-[#CBD5E1] bg-white px-3 text-[12.5px] font-semibold dark:border-[#232E66] dark:bg-[#121A44]"
            >
              <option value="all">All Products</option>
              <option value="studio">3D Studio Clothes (45)</option>
              <option value="kids">ASCENT Kids (7)</option>
              <option value="tops">Tops</option>
              <option value="outerwear">Outerwear</option>
              <option value="bottoms">Bottoms</option>
              <option value="sportswear">Sportswear</option>
              <option value="accessories">Bags</option>
            </select>

            <button
              type="button"
              onClick={() => setOnSaleOnly((v) => !v)}
              className={`h-10 rounded-xl border px-3 text-[12px] font-bold transition ${
                onSaleOnly
                  ? 'border-[#2563EB] bg-[#EFF6FF] text-[#2563EB] dark:bg-[#121A44]'
                  : 'border-[#CBD5E1] bg-white dark:border-[#232E66] dark:bg-[#121A44]'
              }`}
            >
              On Sale ({activeDealsCount})
            </button>

            <button
              type="button"
              onClick={() => setHiddenOnly((v) => !v)}
              className={`h-10 rounded-xl border px-3 text-[12px] font-bold transition ${
                hiddenOnly
                  ? 'border-amber-500 bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                  : 'border-[#CBD5E1] bg-white dark:border-[#232E66] dark:bg-[#121A44]'
              }`}
            >
              Hidden
            </button>

            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#2563EB] px-3.5 text-[12px] font-bold text-white shadow-sm hover:bg-[#1D4ED8]"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Product
            </button>

            <button
              type="button"
              onClick={() => setBulkOpen((v) => !v)}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-3.5 text-[12px] font-bold text-white shadow-sm"
            >
              <Flame className="h-3.5 w-3.5" />
              Bulk Sale Builder
            </button>

            <button
              type="button"
              onClick={() => setImportOpen((v) => !v)}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3 text-[12px] font-bold hover:bg-slate-50 dark:border-[#232E66] dark:bg-[#121A44]"
            >
              <Upload className="h-3.5 w-3.5" />
              Import File
            </button>

            <button
              type="button"
              onClick={handleExportCatalogCsv}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3 text-[12px] font-semibold hover:bg-slate-50 dark:border-[#232E66] dark:bg-[#121A44]"
            >
              <Download className="h-3.5 w-3.5" />
              CSV
            </button>
          </div>

          {/* Bulk Product Import Panel (CSV / JSON) */}
          {importOpen && (
            <div className="space-y-3 rounded-2xl border border-[#2563EB]/30 bg-white p-4 shadow-sm dark:border-[#3B82F6]/40 dark:bg-[#0B1130]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="flex items-center gap-1.5 text-[15px] font-extrabold">
                    <Upload className="h-4 w-4 text-[#2563EB]" />
                    Bulk Product Import (CSV or JSON)
                  </h3>
                  <p className="text-[12px] text-[#64748B] dark:text-[#94A3B8]">
                    Upload a CSV or JSON file to add new products or update existing items by ID or SKU. Export your catalog CSV, edit prices or stock, and upload it right back.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setImportOpen(false)}
                  aria-label="Close product import"
                  className="rounded-lg p-1 text-[#64748B] hover:bg-black/5 dark:hover:bg-white/10"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <label className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-[#2563EB] px-3.5 text-[12.5px] font-bold text-white hover:bg-[#1D4ED8]">
                  <Upload className="h-3.5 w-3.5" />
                  {importBusy ? 'Checking File…' : 'Choose CSV / JSON File'}
                  <input
                    type="file"
                    accept=".csv,.json,text/csv,application/json"
                    disabled={importBusy}
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleImportFileSelected(f);
                      e.target.value = '';
                    }}
                  />
                </label>
                <button
                  type="button"
                  onClick={handleDownloadImportTemplate}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3 text-[12px] font-semibold hover:bg-slate-50 dark:border-[#232E66] dark:bg-[#121A44]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download Sample CSV
                </button>
                {importFileName && (
                  <span className="text-[12px] font-medium text-[#475569] dark:text-[#CBD5E1]">
                    Selected: <strong>{importFileName}</strong>
                  </span>
                )}
              </div>

              {importPreview && (
                <div className="space-y-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 dark:border-[#232E66] dark:bg-[#080E27]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-[12.5px]">
                      <span className="rounded-md bg-emerald-100 px-2 py-0.5 font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                        +{importPreview.createdCount} New
                      </span>
                      <span className="rounded-md bg-blue-100 px-2 py-0.5 font-bold text-blue-800 dark:bg-blue-950/60 dark:text-blue-300">
                        {importPreview.updatedCount} Updates
                      </span>
                      {importPreview.skippedCount > 0 && (
                        <span className="rounded-md bg-red-100 px-2 py-0.5 font-bold text-red-700 dark:bg-red-950/60 dark:text-red-300">
                          {importPreview.skippedCount} Skipped (Errors)
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={
                        importBusy ||
                        (importPreview.createdCount === 0 && importPreview.updatedCount === 0)
                      }
                      onClick={() => void handleConfirmProductImport()}
                      className="h-9 rounded-lg bg-emerald-600 px-4 text-[12px] font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                    >
                      {importBusy ? 'Importing…' : 'Confirm & Apply Import'}
                    </button>
                  </div>

                  {importPreview.errors.length > 0 && (
                    <div className="max-h-32 overflow-y-auto rounded-lg border border-red-200 bg-red-50/70 p-2.5 text-[11.5px] text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300">
                      <div className="mb-1 font-bold">Rows with validation errors (will be skipped):</div>
                      {importPreview.errors.slice(0, 20).map((err, i) => (
                        <div key={`${err.row}-${i}`}>
                          Row {err.row} ({err.identifier}): {err.message}
                        </div>
                      ))}
                    </div>
                  )}

                  {importPreview.preview.length > 0 && (
                    <div className="max-h-44 overflow-auto rounded-lg border border-[#E2E8F0] dark:border-[#232E66]">
                      <table className="w-full min-w-[480px] text-left text-[11.5px]">
                        <thead className="bg-white text-[10.5px] font-bold uppercase text-[#64748B] dark:bg-[#121A44] dark:text-[#94A3B8]">
                          <tr>
                            <th className="px-2.5 py-1.5">Row</th>
                            <th className="px-2.5 py-1.5">Action</th>
                            <th className="px-2.5 py-1.5">SKU</th>
                            <th className="px-2.5 py-1.5">Title</th>
                            <th className="px-2.5 py-1.5 text-right">Price</th>
                            <th className="px-2.5 py-1.5 text-right">Stock</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#232E66]">
                          {importPreview.preview.slice(0, 25).map((item) => (
                            <tr key={`${item.row}-${item.id}`}>
                              <td className="px-2.5 py-1 font-mono-tabular">{item.row}</td>
                              <td className="px-2.5 py-1 font-bold uppercase">
                                <span
                                  className={
                                    item.action === 'create'
                                      ? 'text-emerald-600 dark:text-emerald-400'
                                      : 'text-[#2563EB] dark:text-[#60A5FA]'
                                  }
                                >
                                  {item.action}
                                </span>
                              </td>
                              <td className="px-2.5 py-1 font-mono-tabular">{item.sku}</td>
                              <td className="px-2.5 py-1 font-semibold">{item.title}</td>
                              <td className="px-2.5 py-1 text-right font-mono-tabular">
                                ${item.price.toFixed(2)}
                              </td>
                              <td className="px-2.5 py-1 text-right font-mono-tabular">
                                {item.stockQty}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Bulk Sale Builder */}
          {bulkOpen && (
            <div className="rounded-2xl border border-[#2563EB]/30 bg-gradient-to-br from-[#EFF6FF] via-white to-[#F5F3FF] p-4 shadow-sm dark:border-[#3B82F6]/40 dark:from-[#0B1130] dark:via-[#0F173B] dark:to-[#1B1242]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="flex items-center gap-1.5 text-[15px] font-extrabold">
                    <Sparkles className="h-4 w-4 text-[#7C3AED]" />
                    Bulk Category &amp; Storewide Sale Builder
                  </h3>
                  <p className="text-[12px] text-[#64748B] dark:text-[#94A3B8]">
                    Apply a direct discount (no promo code needed!) across an entire category or the whole store in one click.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setBulkOpen(false)}
                  aria-label="Close bulk sale builder"
                  className="rounded-lg p-1 text-[#64748B] hover:bg-black/5 dark:hover:bg-white/10"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-[#64748B]">Target Group</label>
                  <select
                    value={bulkTarget}
                    onChange={(e) => setBulkTarget(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[12.5px] dark:border-[#232E66] dark:bg-[#121A44]"
                  >
                    {BULK_TARGETS.map((t) => (
                      <option key={t.id} value={t.id}>{t.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-[#64748B]">Discount (% Off)</label>
                  <input
                    type="number"
                    min="1"
                    max="90"
                    value={bulkPercent}
                    onChange={(e) => setBulkPercent(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13px] font-bold dark:border-[#232E66] dark:bg-[#121A44]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-[#64748B]">Deal Badge Label</label>
                  <input
                    value={bulkLabel}
                    onChange={(e) => setBulkLabel(e.target.value)}
                    placeholder="Flash Sale / Weekend Drop"
                    className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]"
                  />
                </div>
                <div className="flex items-end gap-2">
                  <button
                    type="button"
                    disabled={bulkBusy}
                    onClick={() => void handleBulkDiscount('apply')}
                    className="h-10 flex-1 rounded-xl bg-[#2563EB] px-3 text-[12.5px] font-bold text-white hover:bg-[#1D4ED8] disabled:opacity-60"
                  >
                    {bulkBusy ? 'Applying…' : 'Apply Sale'}
                  </button>
                  <button
                    type="button"
                    disabled={bulkBusy}
                    onClick={() => void handleBulkDiscount('clear')}
                    className="h-10 rounded-xl border border-red-300 bg-white px-3 text-[12px] font-bold text-red-600 hover:bg-red-50 disabled:opacity-60 dark:border-red-900 dark:bg-[#121A44] dark:text-red-300"
                  >
                    Clear Sales
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Product Catalog Table */}
          <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white dark:border-[#232E66] dark:bg-[#0B1130]">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-[13px]">
                <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wider text-[#64748B] dark:border-[#232E66] dark:bg-[#121A44] dark:text-[#94A3B8]">
                  <tr>
                    <th className="px-4 py-3">Product</th>
                    <th className="px-3 py-3">Category</th>
                    <th className="px-3 py-3">Price &amp; Discount</th>
                    <th className="px-3 py-3">Stock</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#232E66]">
                  {filteredProducts.map((p) => {
                    const hasDiscount = typeof p.previousPrice === 'number' && p.previousPrice > p.price;
                    const discountPct = hasDiscount
                      ? Math.round(((p.previousPrice! - p.price) / p.previousPrice!) * 100)
                      : 0;
                    return (
                      <tr key={p.id} className="hover:bg-[#F8FAFC]/80 dark:hover:bg-[#121A44]/50">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-[#E2E8F0] bg-white dark:border-[#232E66]">
                              {p.images[0] ? (
                                <img src={p.images[0]} alt={p.title} className="h-full w-full object-cover" />
                              ) : p.garmentType ? (
                                <ClothProductThumbnail
                                  garment={p.garmentType}
                                  color={p.garmentColor ?? 'black'}
                                  alt={p.title}
                                  className="h-full w-full object-contain"
                                />
                              ) : null}
                            </div>
                            <div className="min-w-0">
                              <div className="truncate font-bold text-[#0F172A] dark:text-white">{p.title}</div>
                              <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">{p.sku}</div>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3 text-[12px] capitalize text-[#475569] dark:text-[#CBD5E1]">
                          {p.garmentCategory || p.primaryCategory.replace(/-/g, ' ')}
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono-tabular text-[14px] font-extrabold text-[#0F172A] dark:text-white">
                              ${p.price.toFixed(2)}
                            </span>
                            {hasDiscount && (
                              <>
                                <span className="font-mono-tabular text-[12px] text-[#94A3B8] line-through">
                                  ${p.previousPrice!.toFixed(2)}
                                </span>
                                <span className="rounded bg-[#2563EB] px-1.5 py-0.5 text-[10px] font-bold text-white">
                                  −{discountPct}%
                                </span>
                              </>
                            )}
                            {p.dealLabel && (
                              <span className="rounded bg-[#7C3AED]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#7C3AED] dark:text-[#C084FC]">
                                {p.dealLabel}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-3 font-mono-tabular text-[12.5px]">{p.stockQty}</td>
                        <td className="px-3 py-3">
                          <div className="flex flex-wrap gap-1">
                            {p.hiddenFromStore || p.status === 'archived' ? (
                              <span className="inline-flex items-center gap-1 rounded bg-slate-200 px-2 py-0.5 text-[10.5px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                <EyeOff className="h-3 w-3" /> Hidden
                              </span>
                            ) : (
                              <span className="rounded bg-emerald-100 px-2 py-0.5 text-[10.5px] font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                                Live
                              </span>
                            )}
                            {p.isFeatured && (
                              <span className="inline-flex items-center gap-0.5 rounded bg-amber-100 px-2 py-0.5 text-[10.5px] font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                                <Star className="h-3 w-3" /> Featured
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => openEditModal(p)}
                            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#2563EB] px-3 text-[12px] font-bold text-white hover:bg-[#1D4ED8]"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            Edit Price / Sale
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {filteredProducts.length === 0 && (
              <div className="p-8 text-center text-[13px] text-[#64748B]">
                No products match your current filter.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: DISCOUNT CODES */}
      {tab === 'coupons' && (
        <div className="grid gap-5 lg:grid-cols-5">
          {/* Create / Edit Form */}
          <form
            onSubmit={handleSaveCoupon}
            className="space-y-3.5 rounded-2xl border border-[#E2E8F0] bg-white p-5 lg:col-span-2 dark:border-[#232E66] dark:bg-[#0B1130]"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[16px] font-extrabold">
                {couponEditingCode ? `Edit Code: ${couponEditingCode}` : 'Create Discount Code'}
              </h3>
              {couponEditingCode && (
                <button
                  type="button"
                  onClick={resetCouponForm}
                  className="text-[12px] font-semibold text-[#2563EB] hover:underline"
                >
                  Cancel edit
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#F1F5F9] p-1 dark:bg-[#121A44]">
              <button
                type="button"
                onClick={() => setCouponType('percent')}
                className={`h-8 rounded-lg text-[12px] font-bold transition ${
                  couponType === 'percent' ? 'bg-[#2563EB] text-white' : 'text-[#64748B] dark:text-[#94A3B8]'
                }`}
              >
                % Percent Off
              </button>
              <button
                type="button"
                onClick={() => setCouponType('fixed')}
                className={`h-8 rounded-lg text-[12px] font-bold transition ${
                  couponType === 'fixed' ? 'bg-[#2563EB] text-white' : 'text-[#64748B] dark:text-[#94A3B8]'
                }`}
              >
                $ Fixed USD Off
              </button>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase text-[#64748B]">Promo Code</label>
              <input
                required
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                placeholder="e.g. SUMMER25 or VIP15"
                disabled={Boolean(couponEditingCode)}
                className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 font-mono-tabular text-[13.5px] font-bold uppercase disabled:opacity-60 dark:border-[#232E66] dark:bg-[#121A44]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              {couponType === 'percent' ? (
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-[#64748B]">Percent Off (1–90%)</label>
                  <input
                    required
                    type="number"
                    min="1"
                    max="90"
                    value={couponPercent}
                    onChange={(e) => setCouponPercent(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13px] font-bold dark:border-[#232E66] dark:bg-[#121A44]"
                  />
                </div>
              ) : (
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-[#64748B]">Dollar Amount ($)</label>
                  <input
                    required
                    type="number"
                    step="0.5"
                    min="0.5"
                    max="500"
                    value={couponFixedUsd}
                    onChange={(e) => setCouponFixedUsd(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13px] font-bold dark:border-[#232E66] dark:bg-[#121A44]"
                  />
                </div>
              )}
              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase text-[#64748B]">Min Subtotal ($)</label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={couponMinSub}
                  onChange={(e) => setCouponMinSub(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase text-[#64748B]">Expiry Date (optional)</label>
                <input
                  type="date"
                  value={couponExpiry}
                  onChange={(e) => setCouponExpiry(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[12.5px] dark:border-[#232E66] dark:bg-[#121A44]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase text-[#64748B]">Max Uses (optional)</label>
                <input
                  type="number"
                  min="1"
                  placeholder="Unlimited"
                  value={couponMaxUses}
                  onChange={(e) => setCouponMaxUses(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase text-[#64748B]">Display Label</label>
              <input
                value={couponLabel}
                onChange={(e) => setCouponLabel(e.target.value)}
                placeholder="e.g. Weekend Drop 20% Off"
                className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]"
              />
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-[12.5px] font-semibold">
              <input
                type="checkbox"
                checked={couponActive}
                onChange={(e) => setCouponActive(e.target.checked)}
                className="h-4 w-4 rounded accent-[#2563EB]"
              />
              Code is immediately active for shoppers
            </label>

            <button
              type="submit"
              disabled={savingCoupon}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#2563EB] text-[13.5px] font-bold text-white hover:bg-[#1D4ED8] disabled:opacity-60"
            >
              <Plus className="h-4 w-4" />
              {savingCoupon ? 'Saving…' : couponEditingCode ? 'Update Discount Code' : 'Create Discount Code'}
            </button>
          </form>

          {/* Existing Coupons List */}
          <div className="space-y-3 lg:col-span-3">
            <h3 className="text-[16px] font-extrabold">All Discount Codes ({overview?.coupons.length ?? 0})</h3>
            {!overview || overview.coupons.length === 0 ? (
              <div className="rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center text-[13px] text-[#64748B] dark:border-[#232E66] dark:bg-[#0B1130]">
                No custom discount codes yet. Create your first code using the form.
              </div>
            ) : (
              overview.coupons.map((c) => {
                const status = getCouponStatusBadge(c);
                const valueLabel =
                  c.discountType === 'fixed' && typeof c.fixedAmountUsd === 'number'
                    ? `$${c.fixedAmountUsd.toFixed(2)} OFF`
                    : `${Math.round((c.discountRate || 0) * 100)}% OFF`;
                return (
                  <div
                    key={c.code}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 dark:border-[#232E66] dark:bg-[#0B1130]"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono-tabular rounded-lg bg-[#0B122E] px-2.5 py-1 text-[13px] font-extrabold tracking-wider text-white">
                          {c.code}
                        </span>
                        <span className="font-mono-tabular text-[13px] font-extrabold text-[#2563EB] dark:text-[#60A5FA]">
                          {valueLabel}
                        </span>
                        <span className={`rounded-md px-2 py-0.5 text-[10.5px] font-bold ${status.className}`}>
                          {status.label}
                        </span>
                      </div>
                      <div className="text-[12px] text-[#64748B] dark:text-[#94A3B8]">
                        {c.label}
                        {c.minSubtotalUsd > 0 ? ` · Min $${c.minSubtotalUsd}` : ' · No minimum'}
                        {c.expiresAt ? ` · Expires ${c.expiresAt}` : ' · No expiry'}
                        {` · Used ${c.usedCount ?? 0}${c.maxUses ? ` / ${c.maxUses}` : ''}`}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleEditCoupon(c)}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#CBD5E1] px-2.5 text-[11.5px] font-bold hover:bg-slate-50 dark:border-[#232E66] dark:hover:bg-[#121A44]"
                      >
                        <Edit3 className="h-3.5 w-3.5" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleToggleCouponActive(c)}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#CBD5E1] px-2.5 text-[11.5px] font-bold hover:bg-slate-50 dark:border-[#232E66] dark:hover:bg-[#121A44]"
                      >
                        {c.active ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                        {c.active ? 'Pause' : 'Activate'}
                      </button>
                      {confirmDeleteCoupon === c.code ? (
                        <button
                          type="button"
                          onClick={() => void handleDeleteCoupon(c.code)}
                          className="h-8 rounded-lg bg-red-600 px-2.5 text-[11.5px] font-bold text-white"
                        >
                          Confirm Delete
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteCoupon(c.code)}
                          aria-label={`Delete ${c.code}`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 text-red-600 hover:bg-red-50 dark:border-red-900/60 dark:hover:bg-red-950/40"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* TAB 4: ORDERS & FULFILLMENT */}
      {tab === 'orders' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <select
              value={orderStatusFilter}
              onChange={(e) => setOrderStatusFilter(e.target.value as typeof orderStatusFilter)}
              className="h-10 rounded-xl border border-[#CBD5E1] bg-white px-3 text-[12.5px] font-semibold dark:border-[#232E66] dark:bg-[#121A44]"
            >
              <option value="all">All Order Statuses ({orders.length})</option>
              <option value="pending_requests">
                Pending Cancel/Return Requests ({pendingReturnCount})
              </option>
              {ORDER_STATUS_SEQUENCE.map((st) => (
                <option key={st} value={st}>{st.replace(/_/g, ' ')}</option>
              ))}
              <option value="cancelled">cancelled</option>
              <option value="return_requested">return requested</option>
            </select>

            <button
              type="button"
              onClick={handleExportOrdersCsv}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-[12.5px] font-bold hover:bg-slate-50 dark:border-[#232E66] dark:bg-[#121A44]"
            >
              <Download className="h-4 w-4" />
              Export Orders CSV
            </button>
          </div>

          {/* Courier COD Cash Ledger Summary */}
          {codLedger.totalOrders > 0 && (
            <div className="space-y-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 dark:border-[#232E66] dark:bg-[#0B1130]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-[14.5px] font-extrabold text-[#0F172A] dark:text-white">
                    Cash Collected by Couriers (COD Ledger)
                  </h3>
                  <p className="text-[11.5px] text-[#64748B] dark:text-[#94A3B8]">
                    Tracks cash collected from customers on {codLedger.totalOrders} active COD order
                    {codLedger.totalOrders === 1 ? '' : 's'} and balances still owed to the shop.
                  </p>
                </div>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-4">
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 dark:border-[#232E66] dark:bg-[#121A44]">
                  <div className="text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                    Expected COD
                  </div>
                  <div className="mt-0.5 font-mono-tabular text-[15px] font-extrabold">
                    {showMoney(codLedger.totalExpectedUsd, codLedger.totalsIqd.expectedIqd)}
                  </div>
                  <div className="text-[10.5px] text-[#64748B] dark:text-[#94A3B8]">
                    Uncollected: {showMoney(codLedger.totalUncollectedUsd, codLedger.totalsIqd.uncollectedIqd)}
                  </div>
                </div>
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 dark:border-[#232E66] dark:bg-[#121A44]">
                  <div className="text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                    Collected by Couriers
                  </div>
                  <div className="mt-0.5 font-mono-tabular text-[15px] font-extrabold text-[#2563EB] dark:text-[#60A5FA]">
                    {showMoney(codLedger.totalCollectedUsd, codLedger.totalsIqd.collectedIqd)}
                  </div>
                </div>
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 dark:border-[#232E66] dark:bg-[#121A44]">
                  <div className="text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                    Settled to Shop
                  </div>
                  <div className="mt-0.5 font-mono-tabular text-[15px] font-extrabold text-emerald-600 dark:text-emerald-400">
                    {showMoney(codLedger.totalSettledUsd, codLedger.totalsIqd.settledIqd)}
                  </div>
                </div>
                <div className="rounded-xl border border-amber-300/80 bg-amber-50/70 p-3 dark:border-amber-800/70 dark:bg-amber-950/30">
                  <div className="text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                    Still Owed by Couriers
                  </div>
                  <div className="mt-0.5 font-mono-tabular text-[15px] font-extrabold text-amber-700 dark:text-amber-300">
                    {showMoney(codLedger.totalOwedToShopUsd, codLedger.totalsIqd.owedToShopIqd)}
                  </div>
                </div>
              </div>

              {codLedger.couriers.length > 0 && (
                <div className="overflow-x-auto rounded-xl border border-[#E2E8F0] dark:border-[#232E66]">
                  <table className="w-full min-w-[540px] text-left text-[12px]">
                    <thead className="bg-[#F8FAFC] text-[10.5px] font-bold uppercase text-[#64748B] dark:bg-[#121A44] dark:text-[#94A3B8]">
                      <tr>
                        <th className="px-3 py-2">Courier</th>
                        <th className="px-3 py-2">Orders</th>
                        <th className="px-3 py-2 text-right">Expected</th>
                        <th className="px-3 py-2 text-right">Collected</th>
                        <th className="px-3 py-2 text-right">Settled</th>
                        <th className="px-3 py-2 text-right">Still Owed</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#232E66]">
                      {codLedger.couriers.map((c) => (
                        <tr key={c.courierName}>
                          <td className="px-3 py-2 font-bold">{c.courierName}</td>
                          <td className="px-3 py-2 font-mono-tabular">{c.orderCount}</td>
                          <td className="px-3 py-2 text-right font-mono-tabular">
                            {showMoney(c.expectedUsd, c.expectedIqd)}
                          </td>
                          <td className="px-3 py-2 text-right font-mono-tabular text-[#2563EB] dark:text-[#60A5FA]">
                            {showMoney(c.collectedUsd, c.collectedIqd)}
                          </td>
                          <td className="px-3 py-2 text-right font-mono-tabular text-emerald-600 dark:text-emerald-400">
                            {showMoney(c.settledUsd, c.settledIqd)}
                          </td>
                          <td
                            className={`px-3 py-2 text-right font-mono-tabular font-extrabold ${
                              c.owedToShopUsd > 0
                                ? 'text-amber-700 dark:text-amber-300'
                                : 'text-[#64748B] dark:text-[#94A3B8]'
                            }`}
                          >
                            {showMoney(c.owedToShopUsd, c.owedToShopIqd)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {filteredOrders.length === 0 ? (
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center text-[13px] text-[#64748B] dark:border-[#232E66] dark:bg-[#0B1130]">
              No orders match this filter yet.
            </div>
          ) : (
            filteredOrders.map((o) => {
              const meta = orderMetaMap[o.id];
              const draft = orderDrafts[o.id] ?? {
                status: meta?.marketplaceStatus ?? 'order_placed',
                trackingNumber: meta?.trackingNumber ?? '',
                carrier: meta?.carrier ?? '',
                estimatedDelivery: meta?.estimatedDelivery ?? '',
                note: '',
              };
              const setDraft = (patch: Partial<typeof draft>) =>
                setOrderDrafts((prev) => ({
                  ...prev,
                  [o.id]: { ...draft, ...patch },
                }));

              const snapItems = o.customizationSnapshot?.items ?? [];
              const hasCustomDesign = snapItems.length > 0;
              const activeSubPanel = expandedOrderPanel[o.id] ?? null;
              const statusLabel = meta?.marketplaceStatus
                ? ORDER_STATUS_LABELS[meta.marketplaceStatus] ?? meta.marketplaceStatus.replace(/_/g, ' ')
                : o.status.replace(/_/g, ' ');

              return (
                <div
                  key={o.id}
                  className="space-y-3.5 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm dark:border-[#232E66] dark:bg-[#0B1130]"
                >
                  {/* Order Top Summary Header */}
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono-tabular text-[15px] font-extrabold text-[#2563EB] dark:text-[#60A5FA]">
                          {o.orderNumber}
                        </span>
                        <span className="rounded-md bg-[#2563EB]/15 px-2 py-0.5 text-[11px] font-bold text-[#2563EB] dark:bg-[#2563EB]/25 dark:text-[#93C5FD]">
                          {statusLabel}
                        </span>
                        {hasCustomDesign && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-[#7C3AED]/15 px-2 py-0.5 text-[11px] font-bold text-[#7C3AED] dark:bg-[#7C3AED]/25 dark:text-[#C084FC]">
                            <Box className="h-3 w-3" />
                            {snapItems.length} Customized {snapItems.length === 1 ? 'Item' : 'Items'}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12.5px] font-semibold text-[#0F172A] dark:text-white">
                        <span>{o.customerName}</span>
                        <span className="text-[#64748B] dark:text-[#94A3B8] font-normal">
                          {new Date(o.createdAt).toLocaleString()}
                        </span>
                        <span className="text-[#64748B] dark:text-[#94A3B8] font-normal">
                          {o.city}
                        </span>
                      </div>
                      <div className="text-[11.5px] text-[#64748B] dark:text-[#94A3B8]">
                        {o.itemsSummary}
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-2">
                      <div className="text-right">
                        <div className="font-mono-tabular text-[17px] font-extrabold text-[#0F172A] dark:text-white">
                          {showMoney(o.totalAmount, orderUsdToIqd(o, o.totalAmount, fxOpts))}
                        </div>
                        <div className="text-[11px] uppercase text-[#64748B] dark:text-[#94A3B8]">
                          {o.paymentMethod.replace(/_/g, ' ')}
                          {o.promoCode ? ` · Promo ${o.promoCode}` : ''}
                        </div>
                        {o.lockedUsdToIqdRate && (
                          <div className="mt-0.5 text-[10.5px] font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                            Locked: 1 USD = {Math.round(o.lockedUsdToIqdRate).toLocaleString()} IQD
                            {o.totalIqdAtOrder ? ` (${o.totalIqdAtOrder.toLocaleString()} IQD)` : ''}
                          </div>
                        )}
                      </div>

                      {hasCustomDesign && (
                        <button
                          type="button"
                          onClick={() =>
                            setViewerOrderState({
                              orderId: o.id,
                              itemIndex: 0,
                              initialTab: '3d',
                            })
                          }
                          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-4 py-2.5 text-[12.5px] font-extrabold tracking-wide text-white shadow-lg shadow-[#2563EB]/25 hover:opacity-95 transition-opacity"
                        >
                          <Box className="h-4 w-4" />
                          VIEW 3D DESIGN
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Customized Clothing Items Breakdown (shown separately for multi-item orders) */}
                  {hasCustomDesign && (
                    <div className="space-y-2 rounded-xl border border-[#CBD5E1]/80 bg-[#F8FAFC] p-3 dark:border-[#232E66] dark:bg-[#060A1F]">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#2563EB] dark:text-[#60A5FA]">
                          Customer’s Saved Customized Clothing ({snapItems.length})
                        </span>
                        <span className="text-[10.5px] text-[#64748B] dark:text-[#94A3B8]">
                          Immutable Order Snapshot · Read-Only
                        </span>
                      </div>
                      <div className="grid gap-2.5 md:grid-cols-2">
                        {snapItems.map((item, itemIdx) => {
                          const swatchHex =
                            item.fabricToneHex ||
                            (item.color === 'white' ? '#F3F2EC' : '#15161A');
                          const printSizes = Array.from(
                            new Set(
                              item.layers.map(
                                (l) =>
                                  l.printSizeCategory ??
                                  getPrintSizeCategory(
                                    resolveEffectiveLayerTier({
                                      kind: l.kind,
                                      sizeTier: l.sizeTier,
                                      scale: l.scale,
                                    }),
                                    l.scale,
                                  ),
                              ),
                            ),
                          );
                          const zones = Array.from(new Set(item.layers.map((l) => l.side)));
                          return (
                            <div
                              key={`${o.id}-${item.id}-${itemIdx}`}
                              className="rounded-xl border border-[#E2E8F0] bg-white p-3 dark:border-[#232E66] dark:bg-[#0B1130] flex flex-col justify-between gap-2.5"
                            >
                              <div className="space-y-1.5">
                                <div className="flex items-start justify-between gap-2">
                                  <div>
                                    <div className="text-[13px] font-extrabold text-[#0F172A] dark:text-white">
                                      {snapItems.length > 1 ? `Item #${itemIdx + 1} · ` : ''}
                                      {item.productTitle || item.garment.replace(/_/g, ' ')}
                                    </div>
                                    <div className="mt-1 flex flex-wrap items-center gap-2 text-[11.5px] text-[#475569] dark:text-[#CBD5E1]">
                                      <span className="inline-flex items-center gap-1.5 font-semibold">
                                        <span
                                          className="h-3 w-3 rounded-full border border-slate-400/60"
                                          style={{ backgroundColor: swatchHex }}
                                        />
                                        {item.colorLabel || item.color}
                                        {item.fabricToneHex ? ` (${item.fabricToneHex})` : ''}
                                      </span>
                                      <span>·</span>
                                      <span className="font-mono-tabular font-bold">
                                        Size {item.size}
                                      </span>
                                      <span>·</span>
                                      <span className="font-mono-tabular font-bold">
                                        Qty {item.quantity}
                                      </span>
                                    </div>
                                  </div>
                                  {typeof item.unitPrice === 'number' && (
                                    <span className="font-mono-tabular text-[12px] font-extrabold text-[#2563EB] dark:text-[#60A5FA]">
                                      ${(item.unitPrice * item.quantity).toFixed(2)}
                                    </span>
                                  )}
                                </div>

                                {/* Print Sizes & Layers Summary */}
                                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                                  {printSizes.map((ps) => (
                                    <span
                                      key={ps}
                                      className="rounded-md bg-[#7C3AED]/15 px-1.5 py-0.5 font-mono-tabular text-[10.5px] font-extrabold text-[#7C3AED] dark:bg-[#7C3AED]/25 dark:text-[#C084FC]"
                                    >
                                      Print {ps}
                                    </span>
                                  ))}
                                  <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10.5px] font-semibold text-slate-700 dark:bg-white/10 dark:text-slate-200">
                                    <Layers className="h-3 w-3" />
                                    {item.layers.length} {item.layers.length === 1 ? 'layer' : 'layers'} ({zones.map((z) => z.replace('_', ' ')).join(', ')})
                                  </span>
                                </div>

                                <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] line-clamp-2">
                                  Original design:{' '}
                                  {item.layers
                                    .map((l) => `${l.label} (${l.side.replace('_', ' ')})`)
                                    .join(' · ')}
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-2 pt-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setViewerOrderState({
                                      orderId: o.id,
                                      itemIndex: itemIdx,
                                      initialTab: '3d',
                                    })
                                  }
                                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#2563EB] px-3 py-1.5 text-[11.5px] font-extrabold text-white hover:bg-[#1D4ED8] transition-colors"
                                >
                                  <Box className="h-3.5 w-3.5" />
                                  View 3D Design
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setViewerOrderState({
                                      orderId: o.id,
                                      itemIndex: itemIdx,
                                      initialTab: 'printing',
                                    })
                                  }
                                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#7C3AED]/40 bg-[#7C3AED]/15 px-3 py-1.5 text-[11.5px] font-bold text-[#7C3AED] hover:bg-[#7C3AED]/25 dark:text-[#C084FC] transition-colors"
                                >
                                  <Printer className="h-3.5 w-3.5" />
                                  Print Files
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Order Actions Bar */}
                  <div className="flex flex-wrap items-center gap-2 border-t border-[#E2E8F0] pt-3 dark:border-[#232E66]">
                    {hasCustomDesign && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            setViewerOrderState({
                              orderId: o.id,
                              itemIndex: 0,
                              initialTab: '3d',
                            })
                          }
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#2563EB] px-3 text-[11.5px] font-bold text-white hover:bg-[#1D4ED8]"
                        >
                          <Box className="h-3.5 w-3.5" />
                          View 3D Design
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setViewerOrderState({
                              orderId: o.id,
                              itemIndex: 0,
                              initialTab: 'printing',
                            })
                          }
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#7C3AED] px-3 text-[11.5px] font-bold text-white hover:bg-[#6D28D9]"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          View Printing Details
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setViewerOrderState({
                              orderId: o.id,
                              itemIndex: 0,
                              initialTab: 'printing',
                            })
                          }
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 text-[11.5px] font-bold text-[#0F172A] hover:bg-slate-50 dark:border-[#232E66] dark:bg-[#121A44] dark:text-white"
                        >
                          <Download className="h-3.5 w-3.5 text-[#60A5FA]" />
                          Download Design Files
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedOrderPanel((prev) => ({
                          ...prev,
                          [o.id]: prev[o.id] === 'customer' ? null : 'customer',
                        }))
                      }
                      className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-[11.5px] font-bold transition-colors ${
                        activeSubPanel === 'customer'
                          ? 'border-[#2563EB] bg-[#2563EB]/15 text-[#2563EB] dark:text-[#60A5FA]'
                          : 'border-[#CBD5E1] bg-white text-[#0F172A] hover:bg-slate-50 dark:border-[#232E66] dark:bg-[#121A44] dark:text-white'
                      }`}
                    >
                      <User className="h-3.5 w-3.5" />
                      View Customer Details
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedOrderPanel((prev) => ({
                          ...prev,
                          [o.id]: prev[o.id] === 'history' ? null : 'history',
                        }))
                      }
                      className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-[11.5px] font-bold transition-colors ${
                        activeSubPanel === 'history'
                          ? 'border-[#7C3AED] bg-[#7C3AED]/15 text-[#7C3AED] dark:text-[#C084FC]'
                          : 'border-[#CBD5E1] bg-white text-[#0F172A] hover:bg-slate-50 dark:border-[#232E66] dark:bg-[#121A44] dark:text-white'
                      }`}
                    >
                      <History className="h-3.5 w-3.5" />
                      View Order History
                    </button>
                  </div>

                  {/* Inline Customer Details Drawer */}
                  {activeSubPanel === 'customer' && (
                    <div className="rounded-xl border border-[#2563EB]/30 bg-[#F8FAFC] p-3.5 text-[12px] grid gap-3 sm:grid-cols-3 dark:bg-[#080E27]">
                      <div>
                        <div className="text-[10.5px] font-bold uppercase text-[#64748B] dark:text-[#94A3B8]">
                          Customer Contact
                        </div>
                        <div className="mt-1 font-bold text-[#0F172A] dark:text-white">
                          {o.customerName}
                        </div>
                        <div className="text-[#475569] dark:text-[#CBD5E1] break-all">
                          {o.customerEmail}
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 text-[#475569] dark:text-[#CBD5E1] font-mono-tabular">
                          <Phone className="h-3 w-3 text-[#60A5FA]" />
                          {o.phone || 'Not provided'}
                          {o.phoneVerified && (
                            <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-400">
                              Verified
                            </span>
                          )}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10.5px] font-bold uppercase text-[#64748B] dark:text-[#94A3B8]">
                          Shipping Address
                        </div>
                        <div className="mt-1 flex items-start gap-1.5 text-[#0F172A] dark:text-white">
                          <MapPin className="h-3.5 w-3.5 text-[#60A5FA] shrink-0 mt-0.5" />
                          <div>
                            <div className="font-semibold">{o.shippingAddress}</div>
                            <div className="text-[#475569] dark:text-[#CBD5E1]">{o.city}</div>
                          </div>
                        </div>
                      </div>
                      <div>
                        <div className="text-[10.5px] font-bold uppercase text-[#64748B] dark:text-[#94A3B8]">
                          Pricing & Payment
                        </div>
                        <div className="mt-1 space-y-0.5 font-mono-tabular text-[#475569] dark:text-[#CBD5E1]">
                          <div>Method: {o.paymentMethod.replace(/_/g, ' ').toUpperCase()}</div>
                          {typeof o.basePriceTotal === 'number' && (
                            <div>Base: ${o.basePriceTotal.toFixed(2)}</div>
                          )}
                          {typeof o.customizationTotal === 'number' && o.customizationTotal > 0 && (
                            <div>Customization: +${o.customizationTotal.toFixed(2)}</div>
                          )}
                          {typeof o.shippingUsd === 'number' && (
                            <div>Shipping: ${o.shippingUsd.toFixed(2)}</div>
                          )}
                          <div className="font-extrabold text-[#0F172A] dark:text-white">
                            Total: ${o.totalAmount.toFixed(2)}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Inline Order History Timeline */}
                  {activeSubPanel === 'history' && (
                    <div className="rounded-xl border border-[#7C3AED]/30 bg-[#F8FAFC] p-3.5 text-[12px] space-y-2 dark:bg-[#080E27]">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#7C3AED] dark:text-[#C084FC] flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5" />
                          Order Timeline & Audit History
                        </span>
                        {meta?.trackingNumber && (
                          <span className="font-mono-tabular text-[11px] text-[#2563EB] dark:text-[#60A5FA]">
                            {meta.carrier ? `${meta.carrier} · ` : ''}Tracking: {meta.trackingNumber}
                          </span>
                        )}
                      </div>
                      {meta?.timeline && meta.timeline.length > 0 ? (
                        <div className="space-y-1.5">
                          {meta.timeline
                            .slice()
                            .sort((a, b) => b.timestamp - a.timestamp)
                            .map((ev, idx) => (
                              <div
                                key={`${o.id}-tl-${idx}`}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 border border-[#E2E8F0] dark:bg-[#0B1130] dark:border-[#232E66]"
                              >
                                <div>
                                  <span className="font-bold text-[#0F172A] dark:text-white">
                                    {ev.label}
                                  </span>
                                  {ev.note && (
                                    <span className="ml-2 text-[#64748B] dark:text-[#94A3B8]">
                                      — {ev.note}
                                    </span>
                                  )}
                                </div>
                                <span className="font-mono-tabular text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                                  {new Date(ev.timestamp).toLocaleString()}
                                </span>
                              </div>
                            ))}
                        </div>
                      ) : (
                        <div className="text-[11.5px] text-[#64748B] dark:text-[#94A3B8]">
                          Order placed on {new Date(o.createdAt).toLocaleString()}. No further status transitions recorded yet.
                        </div>
                      )}
                    </div>
                  )}

                  {/* Update Order Status & Fulfillment */}
                  <div className="grid gap-2 border-t border-[#E2E8F0] pt-3 sm:grid-cols-5 dark:border-[#232E66]">
                    <select
                      value={draft.status}
                      onChange={(e) => setDraft({ status: e.target.value as MarketplaceOrderStatus })}
                      className="h-9 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-[12px] font-semibold dark:border-[#232E66] dark:bg-[#121A44]"
                    >
                      {ORDER_STATUS_SEQUENCE.map((st) => (
                        <option key={st} value={st}>{st.replace(/_/g, ' ')}</option>
                      ))}
                      <option value="cancelled">cancelled</option>
                      <option value="return_requested">return requested</option>
                    </select>
                    <input
                      value={draft.trackingNumber}
                      onChange={(e) => setDraft({ trackingNumber: e.target.value })}
                      placeholder="Tracking number"
                      className="h-9 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-[12px] dark:border-[#232E66] dark:bg-[#121A44]"
                    />
                    <input
                      value={draft.carrier}
                      onChange={(e) => setDraft({ carrier: e.target.value })}
                      placeholder="Carrier (DHL, FedEx...)"
                      className="h-9 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-[12px] dark:border-[#232E66] dark:bg-[#121A44]"
                    />
                    <input
                      value={draft.estimatedDelivery}
                      onChange={(e) => setDraft({ estimatedDelivery: e.target.value })}
                      placeholder="ETA (e.g. 3–5 days)"
                      className="h-9 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-[12px] dark:border-[#232E66] dark:bg-[#121A44]"
                    />
                    <button
                      type="button"
                      disabled={savingOrderId === o.id}
                      onClick={() => void handleSaveOrderFulfillment(o)}
                      className="h-9 rounded-lg bg-[#2563EB] px-3 text-[12px] font-bold text-white hover:bg-[#1D4ED8] disabled:opacity-60"
                    >
                      {savingOrderId === o.id ? 'Saving…' : 'Save Update'}
                    </button>
                  </div>

                  {/* Production Steps: Artwork Approval & Quality Check before Packing */}
                  <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-[12px] space-y-2 dark:border-[#232E66] dark:bg-[#080E27]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="font-bold text-[#0F172A] dark:text-white">Production Steps</span>
                        <span
                          className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                            meta?.artworkReview?.status === 'approved'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : meta?.artworkReview?.status === 'rejected'
                                ? 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                                : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          Artwork: {meta?.artworkReview?.status ?? 'pending'}
                        </span>
                        <span
                          className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                            meta?.qualityCheck?.status === 'passed'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : meta?.qualityCheck?.status === 'failed'
                                ? 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                                : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          QC: {meta?.qualityCheck?.status ?? 'pending'}
                        </span>
                      </div>
                      <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                        Pass QC (and approve custom artwork) before marking Packed
                      </span>
                    </div>
                    {(meta?.artworkReview?.note || meta?.qualityCheck?.note) && (
                      <div className="text-[11.5px] text-[#475569] dark:text-[#CBD5E1] space-y-0.5">
                        {meta?.artworkReview?.note && (
                          <div>
                            <span className="font-semibold">Artwork note:</span> {meta.artworkReview.note}
                          </div>
                        )}
                        {meta?.qualityCheck?.note && (
                          <div>
                            <span className="font-semibold">QC note:</span> {meta.qualityCheck.note}
                          </div>
                        )}
                      </div>
                    )}
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={productionNoteDrafts[o.id] ?? ''}
                        onChange={(e) =>
                          setProductionNoteDrafts((prev) => ({ ...prev, [o.id]: e.target.value }))
                        }
                        placeholder="Production / artwork / QC note (required for reject or fail)..."
                        className="h-8 min-w-[200px] flex-1 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-[12px] dark:border-[#232E66] dark:bg-[#121A44]"
                      />
                      <button
                        type="button"
                        disabled={savingProductionOrderId === o.id}
                        onClick={() => void handleOrderProductionStep(o, { artworkStatus: 'approved' })}
                        className="h-8 rounded-lg border border-emerald-400 bg-white px-2.5 text-[11px] font-bold text-emerald-700 hover:bg-emerald-50 disabled:opacity-60 dark:border-emerald-800 dark:bg-transparent dark:text-emerald-300"
                      >
                        Approve Artwork
                      </button>
                      <button
                        type="button"
                        disabled={savingProductionOrderId === o.id}
                        onClick={() => void handleOrderProductionStep(o, { artworkStatus: 'rejected' })}
                        className="h-8 rounded-lg border border-red-300 bg-white px-2.5 text-[11px] font-bold text-red-600 hover:bg-red-50 disabled:opacity-60 dark:border-red-800 dark:bg-transparent dark:text-red-400"
                      >
                        Reject Artwork
                      </button>
                      <button
                        type="button"
                        disabled={savingProductionOrderId === o.id}
                        onClick={() => void handleOrderProductionStep(o, { qcStatus: 'passed' })}
                        className="h-8 rounded-lg bg-emerald-600 px-2.5 text-[11px] font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
                      >
                        QC Pass
                      </button>
                      <button
                        type="button"
                        disabled={savingProductionOrderId === o.id}
                        onClick={() => void handleOrderProductionStep(o, { qcStatus: 'failed' })}
                        className="h-8 rounded-lg bg-red-600 px-2.5 text-[11px] font-bold text-white hover:bg-red-700 disabled:opacity-60"
                      >
                        QC Fail
                      </button>
                    </div>
                  </div>

                  {/* Courier COD Cash Collection & Settlement */}
                  {isCodOrder(o) &&
                    (meta?.marketplaceStatus !== 'cancelled' || (meta.codCollection?.collectedUsd ?? 0) > 0) &&
                    (() => {
                    const effectiveCod = getEffectiveCodRecord(o, meta);
                    const codDraft = codDrafts[o.id] ?? {
                      courierName: effectiveCod.courierName,
                      collectedUsd: String(effectiveCod.collectedUsd),
                      settledUsd: String(effectiveCod.settledUsd),
                      note: effectiveCod.note ?? '',
                    };
                    const setCodDraft = (patch: Partial<typeof codDraft>) =>
                      setCodDrafts((prev) => ({
                        ...prev,
                        [o.id]: { ...codDraft, ...patch },
                      }));
                    const owedUsd = Math.max(
                      0,
                      Math.round((effectiveCod.collectedUsd - effectiveCod.settledUsd) * 100) / 100,
                    );
                    return (
                      <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-[12px] space-y-2 dark:border-[#232E66] dark:bg-[#080E27]">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-[#0F172A] dark:text-white">
                              Courier COD Cash
                            </span>
                            <span
                              className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                                effectiveCod.status === 'settled'
                                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                  : effectiveCod.status === 'partially_settled' ||
                                      effectiveCod.status === 'collected_by_courier'
                                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                    : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                              }`}
                            >
                              {effectiveCod.status.replace(/_/g, ' ')}
                            </span>
                            {owedUsd > 0 && (
                              <span className="rounded-md bg-amber-100 px-2 py-0.5 font-mono-tabular text-[11px] font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                                Still owed: {showMoney(
                                  owedUsd,
                                  orderUsdToIqd(o, effectiveCod.collectedUsd, fxOpts) -
                                    orderUsdToIqd(o, effectiveCod.settledUsd, fxOpts),
                                )}
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              disabled={savingCodOrderId === o.id}
                              onClick={() =>
                                void handleSaveOrderCod(o, {
                                  collectedUsd: effectiveCod.expectedUsd,
                                  settledUsd: effectiveCod.settledUsd,
                                })
                              }
                              className="h-7 rounded-md border border-[#CBD5E1] bg-white px-2 text-[11px] font-bold text-[#0F172A] hover:bg-slate-50 disabled:opacity-60 dark:border-[#232E66] dark:bg-[#121A44] dark:text-white"
                            >
                              Collected Full
                            </button>
                            <button
                              type="button"
                              disabled={savingCodOrderId === o.id}
                              onClick={() =>
                                void handleSaveOrderCod(o, {
                                  collectedUsd: Math.max(effectiveCod.expectedUsd, effectiveCod.collectedUsd),
                                  settledUsd: Math.max(effectiveCod.expectedUsd, effectiveCod.collectedUsd),
                                })
                              }
                              className="h-7 rounded-md bg-emerald-600 px-2 text-[11px] font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
                            >
                              Settled Full
                            </button>
                          </div>
                        </div>
                        <div className="grid gap-2 sm:grid-cols-5">
                          <input
                            type="text"
                            value={codDraft.courierName}
                            onChange={(e) => setCodDraft({ courierName: e.target.value })}
                            placeholder="Courier name"
                            aria-label="Courier name"
                            className="h-8 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-[12px] dark:border-[#232E66] dark:bg-[#121A44]"
                          />
                          <label className="flex items-center gap-1.5 text-[10.5px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                          Collected&nbsp;$
                          <input
                            type="number"
                            min={0}
                            max={meta?.marketplaceStatus === 'cancelled' ? effectiveCod.expectedUsd : o.totalAmount}
                            step="0.01"
                            value={codDraft.collectedUsd}
                            onChange={(e) => setCodDraft({ collectedUsd: e.target.value })}
                            placeholder="Collected ($)"
                            aria-label="Collected cash USD"
                            className="h-8 rounded-lg border border-[#CBD5E1] bg-white px-2.5 font-mono-tabular text-[12px] dark:border-[#232E66] dark:bg-[#121A44] w-full"
                          />
                          </label>
                          <label className="flex items-center gap-1.5 text-[10.5px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                          Settled&nbsp;$
                          <input
                            type="number"
                            min={0}
                            max={meta?.marketplaceStatus === 'cancelled' ? effectiveCod.expectedUsd : o.totalAmount}
                            step="0.01"
                            value={codDraft.settledUsd}
                            onChange={(e) => setCodDraft({ settledUsd: e.target.value })}
                            placeholder="Settled ($)"
                            aria-label="Settled cash USD"
                            className="h-8 rounded-lg border border-[#CBD5E1] bg-white px-2.5 font-mono-tabular text-[12px] dark:border-[#232E66] dark:bg-[#121A44] w-full"
                          />
                          </label>
                          <input
                            type="text"
                            value={codDraft.note}
                            onChange={(e) => setCodDraft({ note: e.target.value })}
                            placeholder="Receipt / settlement note"
                            aria-label="COD note"
                            className="h-8 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-[12px] dark:border-[#232E66] dark:bg-[#121A44]"
                          />
                          <button
                            type="button"
                            disabled={savingCodOrderId === o.id}
                            onClick={() => void handleSaveOrderCod(o)}
                            className="h-8 rounded-lg bg-[#2563EB] px-3 text-[11.5px] font-bold text-white hover:bg-[#1D4ED8] disabled:opacity-60"
                          >
                            {savingCodOrderId === o.id ? 'Saving…' : 'Save COD'}
                          </button>
                        </div>
                      </div>
                    );
                  })()}

                  {meta?.returnRequest && (
                    <div
                      className={`rounded-xl border p-3.5 text-[12px] space-y-2.5 ${
                        meta.returnRequest.status === 'pending'
                          ? 'border-amber-300 bg-amber-50/70 dark:border-amber-800/70 dark:bg-amber-950/30'
                          : meta.returnRequest.status === 'declined'
                            ? 'border-red-200 bg-red-50/60 dark:border-red-900/60 dark:bg-red-950/25'
                            : 'border-emerald-200 bg-emerald-50/60 dark:border-emerald-900/60 dark:bg-emerald-950/25'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="font-bold text-[#0F172A] dark:text-white">
                          {meta.returnRequest.type === 'cancel' ? 'Cancellation Request' : 'Return Request'} ·{' '}
                          <span className="uppercase">{meta.returnRequest.status}</span>
                        </div>
                        <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                          Requested {new Date(meta.returnRequest.requestedAt).toLocaleString()}
                          {meta.returnRequest.refundAmountUsd !== undefined
                            ? ` · Refunded $${meta.returnRequest.refundAmountUsd.toFixed(2)}`
                            : ''}
                        </div>
                      </div>
                      <div className="text-[#334155] dark:text-[#CBD5E1]">
                        <span className="font-semibold">Customer reason:</span> {meta.returnRequest.reason}
                      </div>
                      {meta.returnRequest.adminNote && (
                        <div className="text-[#334155] dark:text-[#CBD5E1]">
                          <span className="font-semibold">Owner note:</span> {meta.returnRequest.adminNote}
                        </div>
                      )}
                      {(meta.returnRequest.status === 'pending' || meta.returnRequest.status === 'approved') && (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <input
                            type="text"
                            value={returnNoteDrafts[o.id] ?? meta.returnRequest.adminNote ?? ''}
                            onChange={(e) =>
                              setReturnNoteDrafts((prev) => ({ ...prev, [o.id]: e.target.value }))
                            }
                            placeholder="Owner note for customer..."
                            className="h-8 min-w-[180px] flex-1 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-[12px] dark:border-[#232E66] dark:bg-[#121A44]"
                          />
                          <input
                            type="number"
                            min={0}
                            max={o.totalAmount}
                            step="0.01"
                            value={refundAmountDrafts[o.id] ?? o.totalAmount.toFixed(2)}
                            onChange={(e) =>
                              setRefundAmountDrafts((prev) => ({ ...prev, [o.id]: e.target.value }))
                            }
                            aria-label="Refund amount USD"
                            className="h-8 w-28 rounded-lg border border-[#CBD5E1] bg-white px-2 text-[12px] font-mono-tabular dark:border-[#232E66] dark:bg-[#121A44]"
                          />
                          {meta.returnRequest.status === 'pending' && (
                            <>
                              <button
                                type="button"
                                disabled={decidingOrderId === o.id}
                                onClick={() => void handleReturnDecision(o, 'approve')}
                                className="h-8 rounded-lg bg-emerald-600 px-3 text-[11.5px] font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                disabled={decidingOrderId === o.id}
                                onClick={() => void handleReturnDecision(o, 'decline')}
                                className="h-8 rounded-lg border border-red-300 bg-white px-3 text-[11.5px] font-bold text-red-600 hover:bg-red-50 disabled:opacity-60 dark:border-red-800 dark:bg-transparent dark:text-red-400"
                              >
                                Decline
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            disabled={decidingOrderId === o.id}
                            onClick={() => void handleReturnDecision(o, 'refund')}
                            className="h-8 rounded-lg bg-[#2563EB] px-3 text-[11.5px] font-bold text-white hover:bg-[#1D4ED8] disabled:opacity-60"
                          >
                            {meta.returnRequest.status === 'approved' ? 'Mark Refunded' : 'Approve & Refund'}
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 5: CUSTOMERS, REVIEWS & SUPPORT */}
      {tab === 'customers' && (
        <div className="space-y-6">
          {/* Customer Directory */}
          <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white dark:border-[#232E66] dark:bg-[#0B1130]">
            <div className="border-b border-[#E2E8F0] px-5 py-3.5 dark:border-[#232E66]">
              <h3 className="text-[15.5px] font-extrabold">Customer Directory ({customers.length})</h3>
            </div>
            {customers.length === 0 ? (
              <div className="p-6 text-center text-[13px] text-[#64748B]">
                Customers will appear here automatically after placing orders.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] text-left text-[12.5px]">
                  <thead className="bg-[#F8FAFC] text-[11px] font-bold uppercase text-[#64748B] dark:bg-[#121A44] dark:text-[#94A3B8]">
                    <tr>
                      <th className="px-4 py-2.5">Name</th>
                      <th className="px-3 py-2.5">Email</th>
                      <th className="px-3 py-2.5">Cities</th>
                      <th className="px-3 py-2.5">Orders</th>
                      <th className="px-4 py-2.5 text-right">Total Spent</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#232E66]">
                    {customers.map((c) => (
                      <tr key={c.email}>
                        <td className="px-4 py-3 font-bold">{c.name}</td>
                        <td className="px-3 py-3 text-[#64748B]">{c.email}</td>
                        <td className="px-3 py-3">{c.cities.join(', ') || '—'}</td>
                        <td className="px-3 py-3 font-mono-tabular font-bold">{c.ordersCount}</td>
                        <td className="px-4 py-3 text-right font-mono-tabular font-extrabold text-[#2563EB]">
                          {showMoney(c.totalSpentUsd, c.totalSpentIqd)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            {/* Reviews Moderation */}
            <div className="space-y-3 rounded-2xl border border-[#E2E8F0] bg-white p-5 dark:border-[#232E66] dark:bg-[#0B1130]">
              <h3 className="text-[15.5px] font-extrabold">Review Moderation ({localReviews.length})</h3>
              {localReviews.length === 0 ? (
                <p className="text-[12.5px] text-[#64748B]">No customer reviews to moderate yet.</p>
              ) : (
                localReviews.map((r) => (
                  <div key={r.id} className="rounded-xl border border-[#E2E8F0] p-3 text-[12.5px] dark:border-[#232E66]">
                    <div className="font-bold">
                      {r.title} · {r.rating}★ ({r.status}) · Reports: {r.reportedCount}
                    </div>
                    <p className="mt-1 text-[#64748B] dark:text-[#94A3B8]">{r.body}</p>
                    <div className="mt-2 flex gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          const updated = await moderateOrReportReviewApi(r.id, 'restore');
                          setLocalReviews((prev) => prev.map((x) => (x.id === r.id ? updated : x)));
                          onToast('Review approved.');
                        }}
                        className="h-7 rounded-lg border border-emerald-500 px-2.5 text-[11px] font-bold text-emerald-600"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const updated = await moderateOrReportReviewApi(r.id, 'remove');
                          setLocalReviews((prev) => prev.map((x) => (x.id === r.id ? updated : x)));
                          onToast('Review removed.');
                        }}
                        className="h-7 rounded-lg bg-red-600 px-2.5 text-[11px] font-bold text-white"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Support Tickets with custom admin reply */}
            <div className="space-y-3 rounded-2xl border border-[#E2E8F0] bg-white p-5 dark:border-[#232E66] dark:bg-[#0B1130]">
              <h3 className="text-[15.5px] font-extrabold">Support Tickets ({tickets.length})</h3>
              {tickets.length === 0 ? (
                <p className="text-[12.5px] text-[#64748B]">No support tickets open.</p>
              ) : (
                tickets.map((t) => (
                  <div key={t.id} className="space-y-2 rounded-xl border border-[#E2E8F0] p-3.5 text-[12.5px] dark:border-[#232E66]">
                    <div className="flex items-center justify-between gap-2">
                      <strong>{t.subject}</strong>
                      <span className="rounded bg-[#EFF6FF] px-2 py-0.5 text-[10.5px] font-bold uppercase text-[#2563EB] dark:bg-[#121A44]">
                        {t.status}
                      </span>
                    </div>
                    <p className="text-[#475569] dark:text-[#CBD5E1]">{t.message}</p>
                    <input
                      value={ticketReplies[t.id] ?? ''}
                      onChange={(e) => setTicketReplies((prev) => ({ ...prev, [t.id]: e.target.value }))}
                      placeholder="Write a custom reply to the customer..."
                      className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-[12px] dark:border-[#232E66] dark:bg-[#121A44]"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          const msg = (ticketReplies[t.id] || '').trim() || 'Our team is reviewing your request.';
                          const updated = await replyTicketApi(t.id, msg, 'in_progress');
                          setTickets((prev) => prev.map((x) => (x.id === t.id ? updated : x)));
                          setTicketReplies((prev) => ({ ...prev, [t.id]: '' }));
                          onToast('Reply sent.');
                        }}
                        className="h-8 rounded-lg bg-[#2563EB] px-3 text-[11.5px] font-bold text-white"
                      >
                        Send Reply
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const msg = (ticketReplies[t.id] || '').trim() || 'Resolved by Ascent Shop Support.';
                          const updated = await replyTicketApi(t.id, msg, 'resolved');
                          setTickets((prev) => prev.map((x) => (x.id === t.id ? updated : x)));
                          setTicketReplies((prev) => ({ ...prev, [t.id]: '' }));
                          onToast('Ticket resolved.');
                        }}
                        className="inline-flex h-8 items-center gap-1 rounded-lg bg-emerald-600 px-3 text-[11.5px] font-bold text-white"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Resolve
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: STORE SETTINGS & AUDIT LOGS */}
      {tab === 'settings' && (
        <div className="grid gap-5 lg:grid-cols-2">
          <form
            onSubmit={handleSaveSettings}
            className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-5 dark:border-[#232E66] dark:bg-[#0B1130]"
          >
            <h3 className="text-[16px] font-extrabold">Global Storefront Settings</h3>

            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase text-[#64748B]">
                Announcement Banner
              </label>
              <input
                value={bannerText}
                onChange={(e) => setBannerText(e.target.value)}
                placeholder="Optional top announcement bar message..."
                className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]"
              />
            </div>

            {/* Flash Sale Banner */}
            <div className="space-y-2.5 rounded-xl border border-[#7C3AED]/30 bg-[#F5F3FF]/60 p-3.5 dark:bg-[#1B1242]/50">
              <label className="flex cursor-pointer items-center gap-2 text-[13px] font-bold">
                <input
                  type="checkbox"
                  checked={flashSaleEnabled}
                  onChange={(e) => setFlashSaleEnabled(e.target.checked)}
                  className="h-4 w-4 accent-[#7C3AED]"
                />
                Show Live Flash Sale Banner at Top of Store
              </label>
              <input
                value={flashSaleHeadline}
                onChange={(e) => setFlashSaleHeadline(e.target.value)}
                placeholder="e.g. FLASH SALE — 25% OFF ALL 3D HOODIES & JACKETS"
                className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-[12.5px] dark:border-[#232E66] dark:bg-[#121A44]"
              />
              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase text-[#64748B]">
                  Sale End Date (optional)
                </label>
                <input
                  type="date"
                  value={flashSaleEndsAt}
                  onChange={(e) => setFlashSaleEndsAt(e.target.value)}
                  className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-[12.5px] dark:border-[#232E66] dark:bg-[#121A44]"
                />
              </div>
            </div>

            <div className="space-y-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-3.5 dark:border-[#232E66] dark:bg-[#121A44]/50">
              <div>
                <h4 className="text-[12.5px] font-extrabold text-[#0F172A] dark:text-white">
                  Default Store Country &amp; Currency
                </h4>
                <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                  Applied by default to new visitors (Iraq · IQD by default). Individual shoppers can still switch in the header globe menu.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-[#64748B]">
                    Default Country
                  </label>
                  <select
                    value={defaultCountry}
                    onChange={(e) => setDefaultCountry(e.target.value as CountryCode)}
                    className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]"
                  >
                    {COUNTRIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code} · {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-[#64748B]">
                    Default Currency
                  </label>
                  <select
                    value={defaultCurrency}
                    onChange={(e) => setDefaultCurrency(e.target.value as CurrencyCode)}
                    className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]"
                  >
                    {(['IQD', 'USD'] as CurrencyCode[]).map((code) => (
                      <option key={code} value={code}>
                        {CURRENCIES[code].nativeLabel} — {CURRENCIES[code].label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase text-[#64748B]">Shipping ($)</label>
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  value={shippingUsd}
                  onChange={(e) => setShippingUsd(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase text-[#64748B]">Free Over ($)</label>
                <input
                  type="number"
                  min="0"
                  step="5"
                  value={freeShipThreshold}
                  onChange={(e) => setFreeShipThreshold(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase text-[#64748B]">Tax (%)</label>
                <input
                  type="number"
                  min="0"
                  max="35"
                  step="0.5"
                  value={taxRatePct}
                  onChange={(e) => setTaxRatePct(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-[11px] font-bold uppercase text-[#64748B]">
                Cash on Delivery (COD) Enabled Countries
              </label>
              <div className="flex flex-wrap gap-1.5">
                {COD_COUNTRIES.map((c) => {
                  const active = codCountries.includes(c.code);
                  return (
                    <button
                      key={c.code}
                      type="button"
                      onClick={() =>
                        setCodCountries((prev) =>
                          active ? prev.filter((x) => x !== c.code) : [...prev, c.code],
                        )
                      }
                      className={`rounded-lg border px-2.5 py-1 text-[11.5px] font-bold transition ${
                        active
                          ? 'border-[#2563EB] bg-[#2563EB] text-white'
                          : 'border-[#CBD5E1] bg-white text-[#475569] dark:border-[#232E66] dark:bg-[#121A44] dark:text-[#CBD5E1]'
                      }`}
                    >
                      {c.code} · {c.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Design & Custom Name Tier Prices */}
            <div className="space-y-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-3.5 dark:border-[#232E66] dark:bg-[#121A44]/50">
              <div>
                <h4 className="text-[12.5px] font-extrabold text-[#0F172A] dark:text-white">
                  Design &amp; Name Print Prices (USD)
                </h4>
                <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                  Used by the 3D studio and server checkout for new orders. Past orders keep their saved prices.
                </p>
              </div>
              <div>
                <div className="mb-1 text-[10.5px] font-bold uppercase text-[#64748B]">
                  Design / Graphic Print Size ($)
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <label className="space-y-1 text-[11px]">
                    <span className="font-semibold text-[#475569] dark:text-[#CBD5E1]">Small</span>
                    <input
                      type="number"
                      min="0"
                      max="500"
                      step="0.5"
                      value={designPriceSmall}
                      onChange={(e) => setDesignPriceSmall(e.target.value)}
                      className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-[12.5px] dark:border-[#232E66] dark:bg-[#121A44]"
                    />
                  </label>
                  <label className="space-y-1 text-[11px]">
                    <span className="font-semibold text-[#475569] dark:text-[#CBD5E1]">Medium</span>
                    <input
                      type="number"
                      min="0"
                      max="500"
                      step="0.5"
                      value={designPriceMedium}
                      onChange={(e) => setDesignPriceMedium(e.target.value)}
                      className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-[12.5px] dark:border-[#232E66] dark:bg-[#121A44]"
                    />
                  </label>
                  <label className="space-y-1 text-[11px]">
                    <span className="font-semibold text-[#475569] dark:text-[#CBD5E1]">Large</span>
                    <input
                      type="number"
                      min="0"
                      max="500"
                      step="0.5"
                      value={designPriceLarge}
                      onChange={(e) => setDesignPriceLarge(e.target.value)}
                      className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-[12.5px] dark:border-[#232E66] dark:bg-[#121A44]"
                    />
                  </label>
                  <label className="space-y-1 text-[11px]">
                    <span className="font-semibold text-[#475569] dark:text-[#CBD5E1]">Extra Large</span>
                    <input
                      type="number"
                      min="0"
                      max="500"
                      step="0.5"
                      value={designPriceXlarge}
                      onChange={(e) => setDesignPriceXlarge(e.target.value)}
                      className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-[12.5px] dark:border-[#232E66] dark:bg-[#121A44]"
                    />
                  </label>
                </div>
              </div>
              <div>
                <div className="mb-1 text-[10.5px] font-bold uppercase text-[#64748B]">
                  Custom Name / Jersey Text Size ($)
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <label className="space-y-1 text-[11px]">
                    <span className="font-semibold text-[#475569] dark:text-[#CBD5E1]">Small</span>
                    <input
                      type="number"
                      min="0"
                      max="500"
                      step="0.5"
                      value={namePriceSmall}
                      onChange={(e) => setNamePriceSmall(e.target.value)}
                      className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-[12.5px] dark:border-[#232E66] dark:bg-[#121A44]"
                    />
                  </label>
                  <label className="space-y-1 text-[11px]">
                    <span className="font-semibold text-[#475569] dark:text-[#CBD5E1]">Medium</span>
                    <input
                      type="number"
                      min="0"
                      max="500"
                      step="0.5"
                      value={namePriceMedium}
                      onChange={(e) => setNamePriceMedium(e.target.value)}
                      className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-[12.5px] dark:border-[#232E66] dark:bg-[#121A44]"
                    />
                  </label>
                  <label className="space-y-1 text-[11px]">
                    <span className="font-semibold text-[#475569] dark:text-[#CBD5E1]">Large</span>
                    <input
                      type="number"
                      min="0"
                      max="500"
                      step="0.5"
                      value={namePriceLarge}
                      onChange={(e) => setNamePriceLarge(e.target.value)}
                      className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-[12.5px] dark:border-[#232E66] dark:bg-[#121A44]"
                    />
                  </label>
                </div>
              </div>
              <div>
                <div className="mb-1 text-[10.5px] font-bold uppercase text-[#64748B]">
                  Large Order Bulk Discounts (% off per line, up to 500 units)
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <label className="space-y-1 text-[11px]">
                    <span className="font-semibold text-[#475569] dark:text-[#CBD5E1]">25–99 pcs (%)</span>
                    <input
                      type="number"
                      min="0"
                      max="60"
                      step="1"
                      value={bulkPct25}
                      onChange={(e) => setBulkPct25(e.target.value)}
                      className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-[12.5px] dark:border-[#232E66] dark:bg-[#121A44]"
                    />
                  </label>
                  <label className="space-y-1 text-[11px]">
                    <span className="font-semibold text-[#475569] dark:text-[#CBD5E1]">100–249 pcs (%)</span>
                    <input
                      type="number"
                      min="0"
                      max="60"
                      step="1"
                      value={bulkPct100}
                      onChange={(e) => setBulkPct100(e.target.value)}
                      className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-[12.5px] dark:border-[#232E66] dark:bg-[#121A44]"
                    />
                  </label>
                  <label className="space-y-1 text-[11px]">
                    <span className="font-semibold text-[#475569] dark:text-[#CBD5E1]">250–500 pcs (%)</span>
                    <input
                      type="number"
                      min="0"
                      max="60"
                      step="1"
                      value={bulkPct250}
                      onChange={(e) => setBulkPct250(e.target.value)}
                      className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-[12.5px] dark:border-[#232E66] dark:bg-[#121A44]"
                    />
                  </label>
                </div>
              </div>
            </div>

            {/* Iraqi Governorate Delivery Zones (optional overrides; default stays globalShippingUsd) */}
            <div className="space-y-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-3.5 dark:border-[#232E66] dark:bg-[#121A44]/50">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h4 className="text-[12.5px] font-extrabold text-[#0F172A] dark:text-white">
                    Iraqi Governorate Delivery Zones
                  </h4>
                  <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                    Leave blank to use the default shipping fee (${shippingUsd || '0'}). Set a fee or delivery time per governorate when ready.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIraqZonesOpen((v) => !v)}
                  className="shrink-0 rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1 text-[11px] font-bold text-[#0F172A] hover:border-[#2563EB] dark:border-[#232E66] dark:bg-[#0B1130] dark:text-white"
                >
                  {iraqZonesOpen ? 'Hide 18 Zones' : 'Configure 18 Zones'}
                </button>
              </div>
              {iraqZonesOpen && (
                <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
                  {IRAQ_GOVERNORATES.map((gov) => {
                    const draft = iraqZoneDrafts[gov.id] ?? { feeUsd: '', estimatedDelivery: '' };
                    return (
                      <div
                        key={gov.id}
                        className="grid grid-cols-[1.2fr_0.8fr_1.4fr] items-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-[11.5px] dark:border-[#232E66] dark:bg-[#0B1130]"
                      >
                        <div className="min-w-0">
                          <div className="truncate font-bold">{gov.nameEn}</div>
                          <div className="truncate text-[10px] text-[#64748B]">{gov.nameAr} · {gov.nameCkb}</div>
                        </div>
                        <input
                          type="number"
                          min="0"
                          max="500"
                          step="0.5"
                          value={draft.feeUsd}
                          onChange={(e) =>
                            setIraqZoneDrafts((prev) => ({
                              ...prev,
                              [gov.id]: { ...draft, feeUsd: e.target.value },
                            }))
                          }
                          placeholder={`Default ($${shippingUsd || '0'})`}
                          aria-label={`${gov.nameEn} shipping fee USD`}
                          className="h-8 w-full rounded-md border border-[#CBD5E1] bg-white px-2 text-[11.5px] dark:border-[#232E66] dark:bg-[#121A44]"
                        />
                        <input
                          type="text"
                          maxLength={64}
                          value={draft.estimatedDelivery}
                          onChange={(e) =>
                            setIraqZoneDrafts((prev) => ({
                              ...prev,
                              [gov.id]: { ...draft, estimatedDelivery: e.target.value },
                            }))
                          }
                          placeholder="Delivery time (optional)"
                          aria-label={`${gov.nameEn} delivery time`}
                          className="h-8 w-full rounded-md border border-[#CBD5E1] bg-white px-2 text-[11.5px] dark:border-[#232E66] dark:bg-[#121A44]"
                        />
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={savingSettings}
              className="h-11 w-full rounded-xl bg-[#2563EB] text-[13.5px] font-bold text-white hover:bg-[#1D4ED8] disabled:opacity-60"
            >
              {savingSettings ? 'Saving…' : 'Save All Store Settings'}
            </button>
          </form>

          {/* Audit Logs */}
          <div className="space-y-3 rounded-2xl border border-[#E2E8F0] bg-white p-5 dark:border-[#232E66] dark:bg-[#0B1130]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[16px] font-extrabold">Admin Audit Logs</h3>
              <input
                value={auditSearch}
                onChange={(e) => setAuditSearch(e.target.value)}
                placeholder="Filter logs..."
                className="h-8 w-44 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-[12px] dark:border-[#232E66] dark:bg-[#121A44]"
              />
            </div>
            {filteredAuditLogs.length === 0 ? (
              <p className="text-[12.5px] text-[#64748B]">No admin actions recorded yet.</p>
            ) : (
              <div className="max-h-[440px] divide-y divide-[#E2E8F0] overflow-y-auto text-[12px] dark:divide-[#232E66]">
                {filteredAuditLogs.map((log) => (
                  <div key={log.id} className="py-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#0F172A] dark:text-white">{log.action}</span>
                      <span className="text-[10.5px] text-[#94A3B8]">
                        {new Date(log.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <div className="text-[#475569] dark:text-[#CBD5E1]">{log.summary}</div>
                    <div className="text-[11px] text-[#94A3B8]">{log.actorEmail}</div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Owner Security Controls (2FA, Devices, Session TTL, Login Activity) */}
          <OwnerSecurityPanel onToast={onToast} />
        </div>
      )}

      {/* NEW SECTIONS: PROMOTIONS, EVENTS, LANGUAGES, CURRENCIES, EXCHANGE RATES, NOTIFICATIONS, ANALYTICS, HELP */}
      {tab === 'promotions' && (
        <AdminPromotionsSection
          products={adminProducts}
          flashSaleEnabled={flashSaleEnabled}
          flashSaleHeadline={flashSaleHeadline}
          flashSaleEndsAt={flashSaleEndsAt}
          onChangeFlashSale={(patch) => {
            if (patch.enabled !== undefined) setFlashSaleEnabled(patch.enabled);
            if (patch.headline !== undefined) setFlashSaleHeadline(patch.headline);
            if (patch.endsAt !== undefined) setFlashSaleEndsAt(patch.endsAt);
          }}
          onSaveFlashSale={handleSaveSettings}
          savingSettings={savingSettings}
          onToast={onToast}
        />
      )}

      {tab === 'events' && (
        <AdminEventsManager
          onChanged={() => {
            onEventsChanged?.();
            if (overview?.settings) onSettingsUpdated(overview.settings);
          }}
          onToast={onToast}
        />
      )}

      {tab === 'customization' && (
        <AdminCustomizationPanel onToast={onToast} />
      )}

      {tab === 'languages' && (
        <AdminLanguagesSection
          onChanged={() => {
            if (overview?.settings) onSettingsUpdated(overview.settings);
          }}
          onToast={onToast}
        />
      )}

      {tab === 'currencies' && (
        <AdminCurrenciesSection
          fx={fxState}
          onJumpToRates={() => setTab('exchange_rates')}
        />
      )}

      {tab === 'exchange_rates' && (
        <AdminExchangeRatesSection
          onChanged={(nextFx) => {
            setFxState(nextFx);
            if (overview?.settings) onSettingsUpdated(overview.settings);
          }}
          onToast={onToast}
        />
      )}

      {tab === 'notifications' && (
        <AdminNotificationsSection onToast={onToast} />
      )}

      {tab === 'analytics' && (
        <AdminAnalyticsSection
          overview={overview}
          currency={currency}
          fx={fxState}
          onToast={onToast}
        />
      )}

      {tab === 'roadmap' && (
        <AdminRoadmapDashboard ownerLabel={ownerShortName} onToast={onToast} />
      )}

      {tab === 'help' && <AdminHelpSection />}

      {/* INLINE / MODAL PRODUCT PRICE & DISCOUNT EDITOR */}
      {editingProduct && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/70 p-3 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={`Edit ${editingProduct.title}`}
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingProduct(null);
          }}
        >
          <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-[#E2E8F0] bg-white p-5 shadow-2xl sm:p-6 dark:border-[#232E66] dark:bg-[#0B1130]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">
                  Price &amp; Direct Cloth Discount
                </p>
                <h2 className="text-[19px] font-extrabold">{editingProduct.title}</h2>
              </div>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                aria-label="Close editor"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#CBD5E1] text-[#64748B] hover:bg-slate-100 dark:border-[#232E66] dark:hover:bg-[#121A44]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-[#64748B]">Product Name</label>
                  <input
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-[#64748B]">Regular Price ($)</label>
                  <input
                    type="number"
                    min="0.5"
                    max="5000"
                    step="0.5"
                    value={editRegularPrice}
                    onChange={(e) => setEditRegularPrice(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 font-mono-tabular text-[14px] font-bold dark:border-[#232E66] dark:bg-[#121A44]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase text-[#64748B]">Subtitle</label>
                <input
                  value={editSubtitle}
                  onChange={(e) => setEditSubtitle(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]"
                />
              </div>

              {/* Direct Discount Mode */}
              <div className="space-y-3 rounded-2xl border border-[#2563EB]/25 bg-[#EFF6FF]/60 p-4 dark:border-[#3B82F6]/30 dark:bg-[#121A44]/70">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#2563EB] dark:text-[#60A5FA]">
                  Direct Item Discount (Automatic — No Code Required)
                </label>
                <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-white p-1 dark:bg-[#0B1130]">
                  {[
                    { id: 'none' as const, label: 'No Sale' },
                    { id: 'percent' as const, label: '% Off' },
                    { id: 'sale_price' as const, label: 'Sale Price ($)' },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setEditDiscountMode(m.id);
                        if (m.id === 'none') setEditDiscountValue('');
                      }}
                      className={`h-8 rounded-lg text-[11.5px] font-bold transition ${
                        editDiscountMode === m.id
                          ? 'bg-[#2563EB] text-white'
                          : 'text-[#64748B] hover:bg-slate-100 dark:hover:bg-[#121A44]'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                {editDiscountMode !== 'none' && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-bold uppercase text-[#64748B]">
                        {editDiscountMode === 'percent' ? 'Percentage Off (1–90%)' : 'Final Sale Price ($)'}
                      </label>
                      <input
                        type="number"
                        step={editDiscountMode === 'percent' ? '1' : '0.5'}
                        min={editDiscountMode === 'percent' ? '1' : '0.5'}
                        max={editDiscountMode === 'percent' ? '90' : editPreview.regularPrice}
                        value={editDiscountValue}
                        onChange={(e) => setEditDiscountValue(e.target.value)}
                        placeholder={editDiscountMode === 'percent' ? 'e.g. 25' : 'e.g. 29.99'}
                        className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 font-mono-tabular text-[13.5px] font-bold dark:border-[#232E66] dark:bg-[#0B1130]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-bold uppercase text-[#64748B]">
                        Deal Badge Label
                      </label>
                      <input
                        value={editDealLabel}
                        onChange={(e) => setEditDealLabel(e.target.value)}
                        placeholder="e.g. Flash Sale"
                        className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13px] dark:border-[#232E66] dark:bg-[#0B1130]"
                      />
                    </div>
                  </div>
                )}

                {/* Live price preview */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white px-3.5 py-2.5 dark:bg-[#0B1130]">
                  <span className="text-[12px] font-semibold text-[#64748B]">Customer Sees:</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono-tabular text-[18px] font-extrabold text-[#0F172A] dark:text-white">
                      ${editPreview.salePrice.toFixed(2)}
                    </span>
                    {editPreview.hasDiscount && (
                      <>
                        <span className="font-mono-tabular text-[13px] text-[#94A3B8] line-through">
                          ${editPreview.regularPrice.toFixed(2)}
                        </span>
                        <span className="rounded bg-[#2563EB] px-2 py-0.5 text-[11px] font-bold text-white">
                          −{editPreview.discountPercent}%
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-[#64748B]">Stock Quantity</label>
                  <input
                    type="number"
                    min="0"
                    value={editStockQty}
                    onChange={(e) => setEditStockQty(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-[#64748B]">Availability</label>
                  <select
                    value={editAvailability}
                    onChange={(e) => setEditAvailability(e.target.value as MarketplaceProduct['availability'])}
                    className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]"
                  >
                    <option value="in_stock">In Stock</option>
                    <option value="low_stock">Low Stock</option>
                    <option value="out_of_stock">Out of Stock</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap gap-4">
                <label className="flex cursor-pointer items-center gap-2 text-[12.5px] font-semibold">
                  <input
                    type="checkbox"
                    checked={editCustomizable}
                    onChange={(e) => setEditCustomizable(e.target.checked)}
                    className="h-4 w-4 accent-[#7C3AED]"
                  />
                  Customizable in 3D Studio
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-[12.5px] font-semibold">
                  <input
                    type="checkbox"
                    checked={editFeatured}
                    onChange={(e) => setEditFeatured(e.target.checked)}
                    className="h-4 w-4 accent-[#2563EB]"
                  />
                  Featured on Storefront
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-[12.5px] font-semibold">
                  <input
                    type="checkbox"
                    checked={editHidden}
                    onChange={(e) => setEditHidden(e.target.checked)}
                    className="h-4 w-4 accent-amber-500"
                  />
                  Hide from Storefront
                </label>
              </div>

              {/* Printable Zones */}
              {editCustomizable && (
                <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 dark:border-[#232E66] dark:bg-[#060A1F]">
                  <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                    Allowed Printable Zones
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {ALLOWED_PRINTABLE_ZONES.map((zone) => {
                      const active = editPrintableZones.includes(zone);
                      return (
                        <button
                          key={zone}
                          type="button"
                          onClick={() =>
                            setEditPrintableZones((prev) =>
                              prev.includes(zone)
                                ? prev.length > 1
                                  ? prev.filter((z) => z !== zone)
                                  : prev
                                : [...prev, zone],
                            )
                          }
                          className={`rounded-lg border px-2.5 py-1 text-[11.5px] font-semibold transition ${
                            active
                              ? 'border-[#2563EB] bg-[#2563EB] text-white'
                              : 'border-[#CBD5E1] bg-white text-[#475569] dark:border-[#232E66] dark:bg-[#0B1130] dark:text-[#CBD5E1]'
                          }`}
                        >
                          {PRINTABLE_ZONE_LABELS[zone]}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 3D Model (.glb/.gltf) & Photo Uploads */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 dark:border-[#232E66] dark:bg-[#060A1F]">
                  <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">
                    <Box className="h-3.5 w-3.5" />
                    3D Model (.GLB / .GLTF)
                  </p>
                  <p className="mt-1 text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                    {editModel3dUrl
                      ? 'Custom 3D model attached (max 9 MB).'
                      : 'Uses built-in procedural 3D garment.'}
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-[#2563EB] px-3 text-[11.5px] font-bold text-white hover:bg-[#1D4ED8]">
                      <Upload className="h-3 w-3" />
                      <span>{uploadingModel ? 'Uploading…' : 'Upload Model'}</span>
                      <input
                        type="file"
                        accept=".glb,.gltf"
                        className="hidden"
                        disabled={uploadingModel}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) void handleUploadModel(file);
                          e.target.value = '';
                        }}
                      />
                    </label>
                    {editModel3dUrl && (
                      <button
                        type="button"
                        onClick={() => setEditModel3dUrl(undefined)}
                        className="h-8 rounded-lg border border-[#CBD5E1] px-2.5 text-[11.5px] font-semibold text-red-500 hover:bg-red-50 dark:border-[#232E66] dark:hover:bg-red-950/30"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>

                <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 dark:border-[#232E66] dark:bg-[#060A1F]">
                  <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#7C3AED]">
                    <Upload className="h-3.5 w-3.5" />
                    Product Photo
                  </p>
                  <div className="mt-1.5 flex items-center gap-2.5">
                    {editCustomImageUrl && (
                      <img
                        src={editCustomImageUrl}
                        alt=""
                        className="h-10 w-10 rounded-lg border border-[#232E66] object-cover"
                      />
                    )}
                    <div className="flex flex-wrap gap-2">
                      <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-[#7C3AED] px-3 text-[11.5px] font-bold text-white hover:bg-[#6D28D9]">
                        <Upload className="h-3 w-3" />
                        <span>{uploadingImage ? 'Uploading…' : 'Upload Photo'}</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className="hidden"
                          disabled={uploadingImage}
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) void handleUploadProductImage(file);
                            e.target.value = '';
                          }}
                        />
                      </label>
                      {editCustomImageUrl && (
                        <button
                          type="button"
                          onClick={() => setEditCustomImageUrl(undefined)}
                          className="h-8 rounded-lg border border-[#CBD5E1] px-2.5 text-[11.5px] font-semibold text-red-500 hover:bg-red-50 dark:border-[#232E66] dark:hover:bg-red-950/30"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] pt-3 dark:border-[#232E66]">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={savingProduct}
                    onClick={() => void handleSaveProduct(true)}
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#CBD5E1] px-3 text-[12px] font-bold text-[#475569] hover:bg-slate-50 dark:border-[#232E66] dark:text-[#CBD5E1]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset Price
                  </button>
                  {!confirmDeleteProduct ? (
                    <button
                      type="button"
                      disabled={savingProduct}
                      onClick={() => setConfirmDeleteProduct(true)}
                      className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-red-500/40 px-3 text-[12px] font-bold text-red-500 hover:bg-red-500/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={savingProduct}
                      onClick={() => void handleDeleteProduct()}
                      className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-red-600 px-3 text-[12px] font-bold text-white hover:bg-red-700"
                    >
                      Confirm Delete
                    </button>
                  )}
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingProduct(null)}
                    className="h-10 rounded-xl border border-[#CBD5E1] px-4 text-[12.5px] font-bold dark:border-[#232E66]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={savingProduct}
                    onClick={() => void handleSaveProduct(false)}
                    className="h-10 rounded-xl bg-[#2563EB] px-5 text-[12.5px] font-bold text-white hover:bg-[#1D4ED8] disabled:opacity-60"
                  >
                    {savingProduct ? 'Saving…' : 'Save Changes'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create Product Modal */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCreateOpen(false);
          }}
        >
          <div className="w-full max-w-lg rounded-3xl border border-[#E2E8F0] bg-white p-6 shadow-2xl dark:border-[#232E66] dark:bg-[#0B1130]">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">
                  New Store Item
                </p>
                <h2 className="text-[19px] font-extrabold">Add Product</h2>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                aria-label="Close create product modal"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#CBD5E1] text-[#64748B] dark:border-[#232E66]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase text-[#64748B]">
                  Product Name
                </label>
                <input
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. Heavyweight Cyber Hoodie"
                  className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase text-[#64748B]">
                  Subtitle
                </label>
                <input
                  value={newSubtitle}
                  onChange={(e) => setNewSubtitle(e.target.value)}
                  placeholder="e.g. 420 GSM French Terry · Unisex Fit"
                  className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-[#64748B]">
                    Price ($)
                  </label>
                  <input
                    type="number"
                    min="0.5"
                    step="0.5"
                    value={newPrice}
                    onChange={(e) => setNewPrice(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 font-mono-tabular text-[13.5px] font-bold dark:border-[#232E66] dark:bg-[#121A44]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-[#64748B]">
                    Stock Qty
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={newStock}
                    onChange={(e) => setNewStock(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-[#64748B]">
                    Category
                  </label>
                  <select
                    value={newCategory}
                    onChange={(e) =>
                      setNewCategory(e.target.value as MarketplaceProduct['primaryCategory'])
                    }
                    className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]"
                  >
                    <option value="mens-clothing">Men&apos;s Clothing</option>
                    <option value="womens-clothing">Women&apos;s Clothing</option>
                    <option value="kids-clothing">Kids &amp; Baby</option>
                    <option value="sportswear">Sportswear</option>
                    <option value="football">Football / Soccer</option>
                    <option value="basketball">Basketball</option>
                    <option value="new-arrivals">New Arrivals</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-[#64748B]">
                    3D Garment Base
                  </label>
                  <select
                    value={newGarmentType}
                    onChange={(e) => setNewGarmentType(e.target.value as GarmentType)}
                    className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]"
                  >
                    {GARMENT_CATALOG.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <label className="flex cursor-pointer items-center gap-2 pt-1 text-[12.5px] font-semibold">
                <input
                  type="checkbox"
                  checked={newCustomizable}
                  onChange={(e) => setNewCustomizable(e.target.checked)}
                  className="h-4 w-4 accent-[#7C3AED]"
                />
                Enable 3D Studio Customization
              </label>
              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="h-10 rounded-xl border border-[#CBD5E1] px-4 text-[12.5px] font-bold dark:border-[#232E66]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={creatingProduct}
                  onClick={() => void handleCreateProduct()}
                  className="h-10 rounded-xl bg-[#2563EB] px-5 text-[12.5px] font-bold text-white hover:bg-[#1D4ED8] disabled:opacity-60"
                >
                  {creatingProduct ? 'Creating…' : 'Create Product'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Owner-Only Interactive 3D Order Design Viewer & Printing Details Modal */}
      {viewerOrderState && (
        <AdminOrder3DViewerModal
          orderId={viewerOrderState.orderId}
          initialItemIndex={viewerOrderState.itemIndex}
          initialTab={viewerOrderState.initialTab}
          onClose={() => setViewerOrderState(null)}
        />
      )}
          </div>
        </div>
      </div>
    </div>
  );
}
