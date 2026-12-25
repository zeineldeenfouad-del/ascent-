import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bookmark,
  BookmarkPlus,
  BookOpen,
  Box,
  CheckCircle2,
  ChevronDown,
  Columns2,
  Copy,
  CreditCard,
  Crosshair,
  Download,
  Eraser,
  ExternalLink,
  Eye,
  EyeOff,
  FlipHorizontal2,
  FolderHeart,
  Grid2x2,
  Info,
  Layers,
  LayoutGrid,
  Library,
  Magnet,
  Maximize2,
  MessageCircle,
  Minimize2,
  Minus,
  Moon,
  Move,
  Palette,
  Pencil,
  Plus,
  Printer,
  Redo2,
  Rotate3d,
  RotateCcw,
  RotateCw,
  Ruler,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Store,
  Sun,
  Tag,
  Trash2,
  Undo2,
  User,
  Waves,
  Wind,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  GRAPHIC_DESIGNS,
  clearPrivateUploadedGalleryEntries,
  formatDesignLabel,
  getDesignsForColor,
  padDesignNumber,
  registerCustomGalleryDesign,
  removeUserDesignGalleryEntries,
  resolveDesignForColor,
  subscribeDesignImagesReady,
  upsertUserDesignGalleryEntries,
  type DesignCategory,
  type DesignCollection,
} from '../data/designs';
import { validatePromoCodeApi } from '../lib/backendApi';
import {
  buildWhatsAppOrderText,
  buildWhatsAppOrderUrl,
  openWhatsAppOrderSummary,
  processGalleryImageFile,
  renderCustomNameTypographyDataUrl,
} from '../lib/checkoutPayment';
import {
  applyPromoDiscount,
  calculateBulkLinePricing,
  priceStudioPiece,
  DESIGN_TIER_LABELS,
  DESIGN_TIER_PRICES,
  getLayerPrice,
  getPresetScaleForTier,
  inferLayerKind,
  isKitTextKind,
  MAX_ITEM_QUANTITY,
  NAME_TIER_LABELS,
  resolveCustomizationPricing,
  resolveEffectiveLayerTier,
  scaleToSizeTier,
  validateAndRecomputeCartOrder,
} from '../lib/pricing';
import {
  renderJerseyClubCountryDataUrl,
  renderJerseyNameDataUrl,
  renderJerseyNumberDataUrl,
} from '../lib/jerseyKit';
import {
  createUserDesignInFirestore,
  deleteUserDesignFromFirestore,
  fetchUserDesignsFromFirestore,
  getCurrentIdToken,
  updateUserDesignInFirestore,
  validatePhoneNumber,
} from '../lib/firebase';
import {
  MAX_STUDIO_LAYERS,
  clearStudioDraft,
  duplicateLayerById,
  loadStudioDraft,
  moveLayerOrder,
  saveStudioDraft,
  toggleLayerVisibility,
  type StudioDraftRecord,
  type UploadedDesignRecord,
} from '../lib/studioEditor';
import {
  MAX_USER_DESIGNS_PER_ACCOUNT,
  buildDesignGalleryIds,
  createClientDesignId,
  deriveDesignNameFromFilename,
  sanitizeDesignName,
  validateUserDesignFile,
} from '../lib/userDesigns';
import {
  clearPrivateDesignCache,
  deletePrivateDesignFile,
  fetchPrivateDesignDataUrl,
  fetchPrivateDesignObjectUrl,
  uploadPrivateDesignWithProgress,
} from '../lib/userDesignsApi';
import {
  COD_COUNTRIES,
  formatMoney,
  getLocaleDir,
  getTranslations,
  orderableCountry,
} from '../lib/i18n';
import { orderUsdToIqd } from '../lib/codLedger';
import { phrasesFor } from '../lib/uiPhrases';
import type { CurrencyCode, FxRateSnapshot } from '../types/marketplace';
import {
  localizeColorName,
  localizeGarmentCategoryLabel,
  localizeGarmentLabel,
  localizeSideLabel,
} from '../lib/catalogLocalization';
import { getIraqGovernorateLabel, IRAQ_GOVERNORATES } from '../lib/deliveryZones';
import type {
  BulkPricingTier,
  CountryCode,
  CustomizationPricingConfig,
  LocaleCode,
} from '../types/marketplace';
import {
  APP_OWNER_EMAIL,
  GARMENT_CATALOG,
  GARMENT_COLOR_PRESETS,
  getPrintableSidesForGarment,
  getToneLabel,
  getValidSizeForGarment,
  isJerseyOnlyGarment,
  OWNER_WHATSAPP_DISPLAY,
  resolveEditionForToneHex,
  sanitizeLayersForGarment,
  SIZE_SPECS,
  type BgRemovalMode,
  type CartItem,
  type DesignSide,
  type DesignSizeTier,
  type GarmentCategory,
  type GarmentColor,
  type GarmentSize,
  type InteractionMode,
  type LayerKind,
  type LayerSizeTier,
  type NameSizeTier,
  type OrderRecord,
  type PaymentMethod,
  type PlacedDesign,
  type StageLightingMood,
  type StudioConfig,
  type UserAccount,
  type WindMode,
} from '../types/studio';
import { useClothPhysics } from '../hooks/useClothPhysics';
import type { GarmentPriceOverrideEntry } from '../lib/adminPricing';
import { hasPhotoClothMockup } from '../data/photoClothAssets';
import { ClothProductThumbnail } from './ClothProductThumbnail';
import { GarmentSilhouetteIcon } from './GarmentSilhouetteIcon';
import { JerseyKitCustomizer } from './JerseyKitCustomizer';
import { QuickLookModal } from './QuickLookModal';
import { StandardArModal } from './StandardArModal';
import { LiveBodyArBeta } from './LiveBodyArBeta';
import { VirtualTryOnModal } from './VirtualTryOnModal';
import { PrintProofModal } from './PrintProofModal';
import { StudioDesignPicker, type DesignPickerTab } from './StudioDesignPicker';
import { StudioAddDesignModal } from './StudioAddDesignModal';
import { StudioLayersPanel } from './StudioLayersPanel';
import { clampPrintableCoord, DESIGN_ZONE_PRESETS } from '../lib/productAssets';
import { PRINT_TECHNIQUES, getPrintTechnique, type PrintTechniqueId } from '../lib/printTechniques';
import { defaultPrintZonesForGarment } from '../lib/garmentManifest';
import { normalizedToPhysicalPlacement } from '../lib/printCoordinates';
import {
  GarmentViewport3D,
  type GarmentViewportHandle,
} from './GarmentViewport3D';

interface StudioViewProps {
  config: StudioConfig;
  account: UserAccount | null;
  cart: CartItem[];
  savedLooksCount?: number;
  activeModel3dUrl?: string;
  /** Opened from an AR link: show the AR window straight away. */
  openArOnStart?: boolean;
  priceOverrides?: Partial<Record<StudioConfig['garment'], GarmentPriceOverrideEntry>>;
  customizationPricing?: CustomizationPricingConfig;
  bulkPricingTiers?: BulkPricingTier[];
  locale?: LocaleCode;
  currency?: CurrencyCode;
  fx?: FxRateSnapshot | null;
  onChangeConfig: (updater: (prev: StudioConfig) => StudioConfig) => void;
  onAddToCart: (thumbnailDataUrl: string) => void;
  onUpdateCartQuantity: (id: string, delta: number) => void;
  onRemoveCartItem: (id: string) => void;
  /** Shipping and tax the server will add to the studio cart's subtotal. */
  deliveryFor: (
    subtotalUsd: number,
    country: CountryCode,
    governorateOrCity?: string,
  ) => { shippingUsd: number; taxUsd: number; estimatedDelivery?: string };
  /** The visitor's country, used as the starting delivery country when we deliver there. */
  defaultCountry: CountryCode;
  onPlaceOrder: (shipping: {
    customerName: string;
    customerEmail: string;
    phone: string;
    phoneVerified: boolean;
    shippingAddress: string;
    city: string;
    country: CountryCode;
    paymentMethod: PaymentMethod;
    whatsappNotified?: boolean;
    promoCode?: string;
  }) => Promise<OrderRecord>;
  onOpenCatalog: () => void;
  onOpen3DCatalog?: () => void;
  onOpenLooksModal: (thumbnailDataUrl: string) => void;
  onOpenSizeGuide: () => void;
  onOpenAccountModal: (tab?: 'inbox' | 'orders' | 'owner' | 'profile' | 'track') => void;
  onOpenSignIn?: () => void;
  onBackToWelcome: () => void;
  unifiedCartCount?: number;
  onOpenUnifiedCart?: () => void;
}

type ActiveSheet = 'designs' | 'layers' | 'cloth' | 'adjust' | null;

const CLOTH_FILTER_TABS: { id: GarmentCategory; label: string }[] = [
  { id: 'all', label: 'All (45)' },
  { id: 'tops', label: 'Tops (14)' },
  { id: 'outerwear', label: 'Outerwear (9)' },
  { id: 'bottoms', label: 'Bottoms (13)' },
  { id: 'sportswear', label: 'Sportswear (7)' },
  { id: 'accessories', label: 'Bags (2)' },
];

function createLayerId(): string {
  return `layer_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function StudioView({
  config,
  account,
  cart,
  savedLooksCount = 0,
  activeModel3dUrl,
  openArOnStart = false,
  priceOverrides,
  customizationPricing,
  bulkPricingTiers,
  locale = 'en',
  currency = 'USD',
  fx = null,
  onChangeConfig,
  onAddToCart,
  onUpdateCartQuantity,
  onRemoveCartItem,
  onPlaceOrder,
  deliveryFor,
  defaultCountry,
  onOpenCatalog,
  onOpen3DCatalog,
  onOpenLooksModal,
  onOpenSizeGuide,
  onOpenAccountModal,
  onOpenSignIn,
  onBackToWelcome,
  unifiedCartCount,
  onOpenUnifiedCart,
}: StudioViewProps) {
  const t = getTranslations(locale);
  const tr = phrasesFor(locale);
  const fxOpts = fx
    ? { usdToIqdRate: fx.effectiveRate, iqdRoundingStep: fx.iqdRoundingStep }
    : undefined;
  const money = (usd: number) => formatMoney(usd, currency, fxOpts);
  /** Whole dollars for the small phone buttons; dinars have no decimals anyway. */
  const compactMoney = (usd: number) => (currency === 'USD' ? `$${Math.round(usd)}` : money(usd));
  const garmentName = localizeGarmentLabel(config.garment, locale);
  const toneName = tr(getToneLabel(config.fabricToneHex, config.color));
  const studioDir = getLocaleDir(locale);
  const studioRootRef = useRef<HTMLDivElement | null>(null);
  const viewportRef = useRef<GarmentViewportHandle | null>(null);
  const [stripHidden, setStripHidden] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [popularShelfOpen, setPopularShelfOpen] = useState(false);
  const [undoStack, setUndoStack] = useState<PlacedDesign[][]>([]);
  const [redoStack, setRedoStack] = useState<PlacedDesign[][]>([]);
  const [activeSheet, setActiveSheet] = useState<ActiveSheet>(null);
  const [clothInfoOpen, setClothInfoOpen] = useState(false);
  const [expandDesigns, setExpandDesigns] = useState(false);
  const [collectionFilter, setCollectionFilter] = useState<DesignCollection>('all');
  const [category, setCategory] = useState<DesignCategory>('all');
  const [designSearchQuery, setDesignSearchQuery] = useState('');
  const [stackMode, setStackMode] = useState<'replace' | 'add'>('replace');
  const [garmentCategoryFilter, setGarmentCategoryFilter] =
    useState<GarmentCategory>('all');
  const [interactionMode, setInteractionMode] = useState<InteractionMode>('rotate');
  const [showHandles, setShowHandles] = useState(true);
  const [autoSpin, setAutoSpin] = useState(false);
  const [lightingMood, setLightingMood] = useState<StageLightingMood>('obsidian_rim');
  const [windMode, setWindMode] = useState<WindMode>('breeze');
  const [clothPhysicsEnabled, setClothPhysicsEnabled] = useState(true);
  const [garmentMenuOpen, setGarmentMenuOpen] = useState(false);
  const [quickLookOpen, setQuickLookOpen] = useState(false);
  const [arModalOpen, setArModalOpen] = useState(openArOnStart);
  const [liveArBetaOpen, setLiveArBetaOpen] = useState(false);
  const [tryOnOpen, setTryOnOpen] = useState(false);
  const [printProofOpen, setPrintProofOpen] = useState(false);
  const [snapToGrid, setSnapToGrid] = useState(false);
  const [showGuides, setShowGuides] = useState(false);
  const [dualViewOpen, setDualViewOpen] = useState(false);
  const [dualViews, setDualViews] = useState<{ front: string | null; back: string | null }>({
    front: null,
    back: null,
  });

  const clothPhysics = useClothPhysics({
    garment: config.garment,
    enabled: clothPhysicsEnabled,
    windMode,
  });

  const [aiCatalogBump, setAiCatalogBump] = useState(0);

  const [designPickerTab, setDesignPickerTab] = useState<DesignPickerTab>('library');
  const [addDesignModalOpen, setAddDesignModalOpen] = useState(false);
  const [addDesignModalTab, setAddDesignModalTab] = useState<DesignPickerTab>('library');
  const [studioNotice, setStudioNotice] = useState<string | null>(null);
  const [resumableDraft, setResumableDraft] = useState<StudioDraftRecord | null>(null);
  const hasEditedDraftRef = useRef(false);
  const latestLayersRef = useRef<PlacedDesign[]>(config.layers);
  latestLayersRef.current = config.layers;

  // User gallery upload, permanent My Designs library & live background removal state
  const isCloudSignedIn = Boolean(account && !account.isLocalFallback);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadedDesigns, setUploadedDesigns] = useState<UploadedDesignRecord[]>([]);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadPanelOpen, setUploadPanelOpen] = useState(false);
  const [customDesignName, setCustomDesignName] = useState('');
  const [nameSizeTier, setNameSizeTier] = useState<NameSizeTier>('medium');
  const [pendingUploadFile, setPendingUploadFile] = useState<File | null>(null);
  const [rawUploadPreview, setRawUploadPreview] = useState<string | null>(null);
  const [pendingUploadPreview, setPendingUploadPreview] = useState<string | null>(null);
  const [removeUploadBg, setRemoveUploadBg] = useState(true);
  const [uploadBgMode, setUploadBgMode] = useState<BgRemovalMode>('edge');
  const [uploadBgTolerance, setUploadBgTolerance] = useState(42);
  const [uploadBusy, setUploadBusy] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [pricePopoverOpen, setPricePopoverOpen] = useState(false);
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [checkoutMode, setCheckoutMode] = useState(false);
  const [addFeedback, setAddFeedback] = useState(false);

  // Dual checkout state
  const [country, setCountry] = useState<CountryCode>(() => orderableCountry(defaultCountry));

  const [customerName, setCustomerName] = useState(account?.displayName || '');
  const [customerEmail, setCustomerEmail] = useState(account?.email || '');
  const [phone, setPhone] = useState(account?.phone || '');
  const [phoneVerified, setPhoneVerified] = useState(Boolean(account?.phoneVerified));
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [phoneFeedback, setPhoneFeedback] = useState<string | null>(null);
  const [shippingAddress, setShippingAddress] = useState('');
  const [city, setCity] = useState('');
  const [placingOrder, setPlacingOrder] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);
  /** The placed order's amounts, at the rate saved with it. */
  const orderMoney = (usd: number) =>
    currency === 'IQD' && confirmedOrder
      ? `IQD ${orderUsdToIqd(confirmedOrder, usd, fxOpts).toLocaleString('en-US')}`
      : money(usd);
  const [copiedWhatsappMsg, setCopiedWhatsappMsg] = useState(false);
  const [whatsappOrderNote, setWhatsappOrderNote] = useState('');

  const [promoCodeInput, setPromoCodeInput] = useState('');
  const [appliedPromoCode, setAppliedPromoCode] = useState('');
  const [promoValidating, setPromoValidating] = useState(false);
  const [promoFeedback, setPromoFeedback] = useState<string | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);

  const isAppOwner = account?.email.toLowerCase() === APP_OWNER_EMAIL;
  useEffect(() => {
    const unsub = subscribeDesignImagesReady(() => setAiCatalogBump((n) => n + 1));
    return unsub;
  }, []);

  useEffect(() => {
    if (account) {
      if (!customerName) setCustomerName(account.displayName);
      if (!customerEmail) setCustomerEmail(account.email);
      if (!phone && account.phone) {
        setPhone(account.phone);
        setPhoneVerified(Boolean(account.phoneVerified));
      }
    }
  }, [account, customerName, customerEmail, phone]);

  // Clear inline studio notice automatically
  useEffect(() => {
    if (!studioNotice) return;
    const t = window.setTimeout(() => setStudioNotice(null), 3400);
    return () => window.clearTimeout(t);
  }, [studioNotice]);

  const showLayerLimitNotice = useCallback(() => {
    setStudioNotice(
      tr('Maximum {n} layers reached on this clothing item. Delete a layer first.', {
        n: MAX_STUDIO_LAYERS,
      }),
    );
  }, [tr]);

  // Check if a UID-scoped studio draft can be offered when studio opens blank
  useEffect(() => {
    const savedDraft = loadStudioDraft(account?.uid);
    if (savedDraft && savedDraft.config.layers.length > 0 && latestLayersRef.current.length === 0) {
      setResumableDraft(savedDraft);
    } else {
      setResumableDraft(null);
    }
  }, [account?.uid]);

  // Debounced UID-scoped draft autosave once user edits layers
  useEffect(() => {
    if (config.layers.length > 0) {
      hasEditedDraftRef.current = true;
      setResumableDraft(null);
    } else if (!hasEditedDraftRef.current) {
      return;
    }
    const timer = window.setTimeout(() => {
      if (config.layers.length > 0) {
        saveStudioDraft(config, account?.uid);
      } else {
        clearStudioDraft(account?.uid);
      }
    }, 1100);
    return () => window.clearTimeout(timer);
  }, [config, account?.uid]);

  // Hydrate private My Designs library exclusively for the signed-in Firebase account
  useEffect(() => {
    let active = true;
    clearPrivateDesignCache();
    clearPrivateUploadedGalleryEntries();
    if (!isCloudSignedIn || !account?.uid) {
      setUploadedDesigns([]);
      return;
    }
    const uid = account.uid;
    void (async () => {
      try {
        const [metaList, idToken] = await Promise.all([
          fetchUserDesignsFromFirestore(uid),
          getCurrentIdToken(),
        ]);
        if (!active) return;
        if (metaList.length === 0 || !idToken) {
          setUploadedDesigns([]);
          return;
        }
        const hydrated = await Promise.all(
          metaList.map(async (meta): Promise<UploadedDesignRecord | null> => {
            const ids = buildDesignGalleryIds(meta.id);
            let thumbUrl = '';
            let fullDataUrl = '';
            try {
              if (meta.hasThumb) {
                thumbUrl = await fetchPrivateDesignObjectUrl({
                  uid,
                  designId: meta.id,
                  ext: meta.ext,
                  kind: 'thumb',
                  idToken,
                });
              }
            } catch {
              thumbUrl = '';
            }
            try {
              fullDataUrl = await fetchPrivateDesignDataUrl({
                uid,
                designId: meta.id,
                ext: meta.ext,
                idToken,
              });
            } catch {
              fullDataUrl = thumbUrl;
            }
            if (!fullDataUrl && !thumbUrl) return null;
            const renderUrl = fullDataUrl || thumbUrl;
            upsertUserDesignGalleryEntries({
              designId: meta.id,
              blackDesignId: ids.blackDesignId,
              whiteDesignId: ids.whiteDesignId,
              name: meta.name,
              imageUrl: renderUrl,
            });
            return {
              id: meta.id,
              blackDesignId: ids.blackDesignId,
              whiteDesignId: ids.whiteDesignId,
              name: meta.name,
              originalDataUrl: renderUrl,
              previewDataUrl: thumbUrl || renderUrl,
              removeBg: meta.removeBg,
              bgMode: meta.bgMode,
              bgTolerance: meta.bgTolerance,
              createdAt: meta.createdAt,
              updatedAt: meta.updatedAt,
              isCloud: true,
              ownerUid: uid,
              storageKey: meta.storageKey,
              originalFileName: meta.originalFileName,
              mimeType: meta.mimeType,
              ext: meta.ext,
              fileSizeBytes: meta.fileSizeBytes,
              width: meta.width,
              height: meta.height,
              hasThumb: meta.hasThumb,
            };
          }),
        );
        if (!active) return;
        const valid = hydrated.filter((item): item is UploadedDesignRecord => item !== null);
        setUploadedDesigns(valid);
        setAiCatalogBump((n) => n + 1);
      } catch {
        if (active) {
          setUploadedDesigns([]);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [account?.uid, isCloudSignedIn]);

  const printableSides = useMemo(
    () => getPrintableSidesForGarment(config.garment),
    [config.garment],
  );

  const sideLayers = useMemo(
    () => config.layers.filter((l) => l.side === config.activeSide),
    [config.layers, config.activeSide],
  );

  const selectedLayer: PlacedDesign | null = useMemo(() => {
    if (config.selectedLayerId) {
      const found = config.layers.find((l) => l.id === config.selectedLayerId);
      if (found) return found;
    }
    return sideLayers[sideLayers.length - 1] ?? null;
  }, [config.selectedLayerId, config.layers, sideLayers]);

  const activeDesignMeta = useMemo(
    () =>
      selectedLayer
        ? GRAPHIC_DESIGNS.find((d) => d.id === selectedLayer.designId) ?? null
        : null,
    [selectedLayer, aiCatalogBump],
  );

  const activeGarmentMeta = useMemo(
    () =>
      GARMENT_CATALOG.find((g) => g.id === config.garment) ?? GARMENT_CATALOG[0],
    [config.garment],
  );
  const isJerseyKitOnly = isJerseyOnlyGarment(config.garment);

  const visibleProductCatalog = useMemo(
    () =>
      garmentCategoryFilter === 'all'
        ? GARMENT_CATALOG
        : GARMENT_CATALOG.filter((item) => item.category === garmentCategoryFilter),
    [garmentCategoryFilter],
  );

  const colorEditionDesigns = useMemo(
    () => getDesignsForColor(config.color),
    [config.color, aiCatalogBump],
  );

  const filteredDesigns = useMemo(() => {
    const q = designSearchQuery.trim().toLowerCase().replace(/^#/, '');
    return colorEditionDesigns.filter((d) => {
      if (
        collectionFilter !== 'all' &&
        !d.isAiGenerated &&
        !d.isCustomUpload &&
        d.collection !== collectionFilter
      ) {
        return false;
      }
      if (category !== 'all' && d.category !== category) return false;
      if (q) {
        const numStr = d.index > 0 ? padDesignNumber(d.index) : '';
        return (
          d.name.toLowerCase().includes(q) ||
          (d.styleTitle?.toLowerCase().includes(q) ?? false) ||
          numStr.includes(q) ||
          String(d.index) === q
        );
      }
      return true;
    });
  }, [category, collectionFilter, colorEditionDesigns, designSearchQuery]);

  const getLiveGarmentPrice = useCallback(
    (garmentId: StudioConfig['garment'], fallbackPrice: number) => {
      const ov = priceOverrides?.[garmentId];
      return ov && Number.isFinite(ov.price) && ov.price > 0 ? ov.price : fallbackPrice;
    },
    [priceOverrides],
  );

  const activeLivePrice = getLiveGarmentPrice(activeGarmentMeta.id, activeGarmentMeta.price);

  const resolvedCustomPricing = useMemo(
    () => resolveCustomizationPricing(customizationPricing),
    [customizationPricing],
  );

  const pricingBreakdown = useMemo(
    () => priceStudioPiece(config, { priceOverrides, customizationPricing: resolvedCustomPricing }),
    [config, priceOverrides, resolvedCustomPricing],
  );

  const baseOrderSummary = useMemo(
    () =>
      validateAndRecomputeCartOrder(cart, undefined, {
        priceOverrides,
        customizationPricing: resolvedCustomPricing,
        bulkPricingTiers,
      }),
    [cart, priceOverrides, resolvedCustomPricing, bulkPricingTiers],
  );

  const cartOrderSummary = useMemo(
    () =>
      validateAndRecomputeCartOrder(cart, appliedPromoCode || undefined, {
        priceOverrides,
        customizationPricing: resolvedCustomPricing,
        bulkPricingTiers,
      }),
    [cart, appliedPromoCode, priceOverrides, resolvedCustomPricing, bulkPricingTiers],
  );

  const cartCount = typeof unifiedCartCount === 'number' ? unifiedCartCount : cartOrderSummary.itemsCount;
  const delivery = deliveryFor(cartOrderSummary.subtotalAmount, country, city);
  const deliveryUsd = cartOrderSummary.itemsCount > 0 ? delivery.shippingUsd + delivery.taxUsd : 0;
  // What the customer pays: items after promo, plus shipping and tax.
  const cartSubtotal = Math.round((cartOrderSummary.totalAmount + deliveryUsd) * 100) / 100;

  const handleApplyPromoCode = async (overrideCode?: string) => {
    const raw = (overrideCode ?? promoCodeInput).trim().toUpperCase();
    setPromoError(null);
    setPromoFeedback(null);
    if (!raw) {
      setAppliedPromoCode('');
      return;
    }
    setPromoValidating(true);
    try {
      const serverCheck = await validatePromoCodeApi(raw, baseOrderSummary.subtotalAmount);
      if (serverCheck.valid) {
        setAppliedPromoCode(serverCheck.code);
        setPromoCodeInput(serverCheck.code);
        setPromoFeedback(serverCheck.message || tr('{code} applied', { code: serverCheck.code }));
      } else {
        setAppliedPromoCode('');
        setPromoError(serverCheck.message || tr('Invalid promo code.'));
      }
    } catch {
      const localCheck = applyPromoDiscount(baseOrderSummary.subtotalAmount, raw);
      if (localCheck.valid) {
        setAppliedPromoCode(localCheck.code);
        setPromoCodeInput(localCheck.code);
        setPromoFeedback(localCheck.message || tr('{code} applied', { code: localCheck.code }));
      } else {
        setAppliedPromoCode('');
        setPromoError(localCheck.message || tr('Invalid promo code.'));
      }
    } finally {
      setPromoValidating(false);
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (quickLookOpen) {
        return;
      }
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        setStripHidden((v) => !v);
      } else if (e.key === 'Escape') {
        setActiveSheet(null);
        setGarmentMenuOpen(false);
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedLayer) {
        onChangeConfig((prev) => ({
          ...prev,
          layers: prev.layers.filter((l) => l.id !== selectedLayer.id),
          selectedLayerId: null,
        }));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onChangeConfig, quickLookOpen, selectedLayer]);

  const handleSelectColor = (nextColor: GarmentColor) => {
    setCategory('all');
    onChangeConfig((prev) => ({
      ...prev,
      color: nextColor,
      layers: prev.layers.map((layer) => ({
        ...layer,
        designId: resolveDesignForColor(layer.designId, nextColor),
      })),
    }));
  };

  const handleSelectProduct = (productId: StudioConfig['garment']) => {
    const validSides = getPrintableSidesForGarment(productId);
    onChangeConfig((prev) => {
      if (prev.garment === productId) {
        return prev;
      }
      // Switching to a different clothing product starts clean/blank while keeping saved My Designs safe.
      hasEditedDraftRef.current = false;
      return {
        ...prev,
        garment: productId,
        size: getValidSizeForGarment(productId, prev.size),
        activeSide: validSides.includes(prev.activeSide) ? prev.activeSide : 'front',
        layers: [],
        selectedLayerId: null,
      };
    });
    setUndoStack([]);
    setRedoStack([]);
    setClothInfoOpen(false);
  };

  const handleApplyPhotoPackDesigns = (
    targetGarment?: 'tshirt' | 'shirt' | 'hoodie',
  ) => {
    setAutoSpin(false);
    onChangeConfig((prev) => {
      const nextGarment =
        targetGarment ??
        (prev.garment === 'tshirt' || prev.garment === 'shirt' || prev.garment === 'hoodie'
          ? prev.garment
          : 'hoodie');
      const edition = prev.color;
      const frontId = `ascent-151-${edition}`;
      const sleeveId = `ascent-152-${edition}`;
      const frontLayer: PlacedDesign = {
        id: createLayerId(),
        designId: frontId,
        side: 'front',
        x: 0,
        y: 0.16,
        scale: 0.96,
        rotation: 0,
        removeBg: true,
        bgMode: 'edge',
        bgTolerance: 42,
      };
      const sleeveLayer: PlacedDesign = {
        id: createLayerId(),
        designId: sleeveId,
        side: 'right_sleeve',
        x: 0,
        y: 0.08,
        scale: 0.88,
        rotation: 0,
        removeBg: true,
        bgMode: 'edge',
        bgTolerance: 42,
      };
      return {
        ...prev,
        garment: nextGarment,
        size: getValidSizeForGarment(nextGarment, prev.size),
        activeSide: 'front',
        layers: [frontLayer, sleeveLayer],
        selectedLayerId: frontLayer.id,
      };
    });
    clothPhysics.triggerShake(0.65);
    viewportRef.current?.focusSide('front');
  };

  const handleSelectSide = (side: DesignSide) => {
    setAutoSpin(false);
    onChangeConfig((prev) => {
      const sideHits = prev.layers.filter((l) => l.side === side);
      const nextSelected =
        sideHits.find((l) => l.id === prev.selectedLayerId)?.id ??
        sideHits[sideHits.length - 1]?.id ??
        null;
      return { ...prev, activeSide: side, selectedLayerId: nextSelected };
    });
    viewportRef.current?.focusSide(side);
  };

  const handleCycleSide = () => {
    const idx = printableSides.indexOf(config.activeSide);
    const nextSide = printableSides[(idx + 1) % printableSides.length] ?? 'front';
    handleSelectSide(nextSide);
  };

  const getDefaultPlacementForGarment = (
    garment: StudioConfig['garment'],
    countOnSide: number,
    targetSide: DesignSide = config.activeSide,
  ) => {
    const isSleeve =
      targetSide === 'left_sleeve' || targetSide === 'right_sleeve';
    const baseY =
      isSleeve
        ? 0.05
        : garment === 'pant' ||
            garment === 'jeans' ||
            garment === 'cargo_pants' ||
            garment === 'joggers' ||
            garment === 'sweatpants' ||
            garment === 'skirt' ||
            garment === 'shorts'
          ? 0.08
          : 0.14;
    const baseScale = isSleeve ? 0.72 : 0.85;
    const staggerX = countOnSide === 0 ? 0 : ((countOnSide % 3) - 1) * 0.24;
    const staggerY = countOnSide === 0 ? baseY : baseY - Math.min(2, countOnSide) * 0.18;
    return { x: staggerX, y: staggerY, scale: baseScale };
  };

  const pushUndoSnapshot = useCallback((layersSnapshot: PlacedDesign[]) => {
    setUndoStack((prev) => [...prev.slice(-24), layersSnapshot]);
    setRedoStack([]);
  }, []);

  const handleSelectDesign = useCallback(
    (designId: string, overrideSide?: DesignSide, forceAdd?: boolean) => {
      const designMeta = GRAPHIC_DESIGNS.find((d) => d.id === designId);
      const designLabel = formatDesignLabel(designMeta);
      const currentLayers = latestLayersRef.current;
      const targetSide = overrideSide ?? config.activeSide;
      const onSide = currentLayers.filter((l) => l.side === targetSide);
      const existingTarget =
        !forceAdd && stackMode === 'replace'
          ? (currentLayers.find(
              (l) => l.id === config.selectedLayerId && l.side === targetSide,
            ) ?? onSide[onSide.length - 1])
          : undefined;

      if (!existingTarget && currentLayers.length >= MAX_STUDIO_LAYERS) {
        showLayerLimitNotice();
        return;
      }

      pushUndoSnapshot(currentLayers);
      onChangeConfig((prev) => {
        const curSide = overrideSide ?? prev.activeSide;
        const sideItems = prev.layers.filter((l) => l.side === curSide);
        const replaceTarget =
          !forceAdd && stackMode === 'replace'
            ? (prev.layers.find(
                (l) => l.id === prev.selectedLayerId && l.side === curSide,
              ) ?? sideItems[sideItems.length - 1])
            : undefined;

        if (replaceTarget) {
          return {
            ...prev,
            activeSide: curSide,
            layers: prev.layers.map((l) =>
              l.id === replaceTarget.id
                ? {
                    ...l,
                    designId,
                    kind: 'design' as const,
                    label: designLabel,
                    sizeTier:
                      l.sizeTier ?? scaleToSizeTier(l.scale, 'design'),
                    removeBg: l.removeBg !== false,
                    visible: true,
                  }
                : l,
            ),
            selectedLayerId: replaceTarget.id,
          };
        }

        if (prev.layers.length >= MAX_STUDIO_LAYERS) return prev;
        const def = getDefaultPlacementForGarment(prev.garment, sideItems.length, curSide);
        const created: PlacedDesign = {
          id: createLayerId(),
          designId,
          side: curSide,
          kind: 'design',
          sizeTier: scaleToSizeTier(def.scale, 'design'),
          label: designLabel,
          x: def.x,
          y: def.y,
          scale: def.scale,
          rotation: 0,
          visible: true,
          removeBg: true,
          bgMode: 'edge',
          bgTolerance: 42,
        };
        return {
          ...prev,
          activeSide: curSide,
          layers: [...prev.layers, created],
          selectedLayerId: created.id,
        };
      });
      if (stackMode === 'add') setStackMode('replace');
      if (overrideSide) {
        viewportRef.current?.focusSide(overrideSide);
      }
      clothPhysics.triggerShake(0.42);
    },
    [
      clothPhysics,
      config.activeSide,
      config.selectedLayerId,
      onChangeConfig,
      pushUndoSnapshot,
      showLayerLimitNotice,
      stackMode,
    ],
  );

  const handleMoveLayer = useCallback(
    (layerId: string, x: number, y: number) => {
      const snapCoord = (v: number) => {
        if (!snapToGrid) return v;
        if (Math.abs(v) < 0.04) return 0;
        return Math.round(v * 20) / 20;
      };
      const nextX = snapCoord(x);
      const nextY = snapCoord(y);
      onChangeConfig((prev) => ({
        ...prev,
        layers: prev.layers.map((l) => (l.id === layerId ? { ...l, x: nextX, y: nextY } : l)),
      }));
    },
    [onChangeConfig, snapToGrid],
  );

  const handleTransformLayer = useCallback(
    (layerId: string, patch: Partial<PlacedDesign>) => {
      onChangeConfig((prev) => ({
        ...prev,
        layers: prev.layers.map((l) => {
          if (l.id !== layerId) return l;
          const nextPatch: Partial<PlacedDesign> = { ...patch };
          if (patch.scale !== undefined && patch.sizeTier === undefined) {
            nextPatch.sizeTier = scaleToSizeTier(patch.scale, inferLayerKind(l));
          }
          return { ...l, ...nextPatch };
        }),
      }));
    },
    [onChangeConfig],
  );

  const handleDeleteLayer = useCallback(
    (layerId: string) => {
      pushUndoSnapshot(latestLayersRef.current);
      onChangeConfig((prev) => {
        const nextLayers = prev.layers.filter((l) => l.id !== layerId);
        const remainingOnSide = nextLayers.filter((l) => l.side === prev.activeSide);
        return {
          ...prev,
          layers: nextLayers,
          selectedLayerId: remainingOnSide[remainingOnSide.length - 1]?.id ?? nextLayers[nextLayers.length - 1]?.id ?? null,
        };
      });
    },
    [onChangeConfig, pushUndoSnapshot],
  );

  const handleToggleLayerVisibility = useCallback(
    (layerId: string) => {
      pushUndoSnapshot(latestLayersRef.current);
      onChangeConfig((prev) => ({
        ...prev,
        layers: toggleLayerVisibility(prev.layers, layerId),
      }));
    },
    [onChangeConfig, pushUndoSnapshot],
  );

  const handleMoveLayerOrder = useCallback(
    (layerId: string, direction: 'up' | 'down') => {
      pushUndoSnapshot(latestLayersRef.current);
      onChangeConfig((prev) => ({
        ...prev,
        layers: moveLayerOrder(prev.layers, layerId, direction),
      }));
    },
    [onChangeConfig, pushUndoSnapshot],
  );

  const updateSelectedLayer = useCallback(
    (patch: Partial<PlacedDesign>) => {
      if (!selectedLayer) return;
      handleTransformLayer(selectedLayer.id, patch);
    },
    [handleTransformLayer, selectedLayer],
  );

  const handleUndo = useCallback(() => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const previous = prev[prev.length - 1];
      setRedoStack((r) => [...r.slice(-24), config.layers]);
      onChangeConfig((curr) => ({
        ...curr,
        layers: previous,
        selectedLayerId: previous[previous.length - 1]?.id ?? null,
      }));
      return prev.slice(0, -1);
    });
  }, [config.layers, onChangeConfig]);

  const handleRedo = useCallback(() => {
    setRedoStack((prev) => {
      if (prev.length === 0) return prev;
      const next = prev[prev.length - 1];
      setUndoStack((u) => [...u.slice(-24), config.layers]);
      onChangeConfig((curr) => ({
        ...curr,
        layers: next,
        selectedLayerId: next[next.length - 1]?.id ?? null,
      }));
      return prev.slice(0, -1);
    });
  }, [config.layers, onChangeConfig]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleToggleFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (studioRootRef.current?.requestFullscreen) {
        await studioRootRef.current.requestFullscreen();
      } else {
        setIsFullscreen((v) => !v);
      }
    } catch {
      setIsFullscreen((v) => !v);
    }
  }, []);

  const handleDuplicateLayer = useCallback(
    (targetLayerId?: string) => {
      const idToDuplicate = targetLayerId ?? selectedLayer?.id;
      if (!idToDuplicate) return;
      const result = duplicateLayerById(
        latestLayersRef.current,
        idToDuplicate,
        createLayerId(),
        { maxLayers: MAX_STUDIO_LAYERS },
      );
      if (result.reason === 'limit_reached') {
        showLayerLimitNotice();
        return;
      }
      if (!result.duplicated) return;
      pushUndoSnapshot(latestLayersRef.current);
      onChangeConfig((prev) => ({
        ...prev,
        layers: result.layers,
        selectedLayerId: result.duplicated?.id ?? prev.selectedLayerId,
      }));
    },
    [onChangeConfig, pushUndoSnapshot, selectedLayer?.id, showLayerLimitNotice],
  );

  const handleNudgeLayer = useCallback(
    (dx: number, dy: number) => {
      if (!selectedLayer) return;
      pushUndoSnapshot(config.layers);
      handleTransformLayer(selectedLayer.id, {
        x: clampPrintableCoord(selectedLayer.x + dx),
        y: clampPrintableCoord(selectedLayer.y + dy),
      });
    },
    [config.layers, handleTransformLayer, pushUndoSnapshot, selectedLayer],
  );

  const handleApplyZonePreset = useCallback(
    (preset: (typeof DESIGN_ZONE_PRESETS)[number]) => {
      const targetSide: DesignSide = printableSides.includes(preset.side)
        ? preset.side
        : printableSides[0];
      if (selectedLayer) {
        pushUndoSnapshot(config.layers);
        handleTransformLayer(selectedLayer.id, {
          side: targetSide,
          x: preset.x,
          y: preset.y,
          scale: preset.scale,
        });
      }
      setAutoSpin(false);
      onChangeConfig((prev) => ({ ...prev, activeSide: targetSide }));
      viewportRef.current?.focusSide(targetSide);
    },
    [config.layers, handleTransformLayer, onChangeConfig, printableSides, pushUndoSnapshot, selectedLayer],
  );

  const handleMirrorToOppositeSide = () => {
    if (!selectedLayer) return;
    if (latestLayersRef.current.length >= MAX_STUDIO_LAYERS) {
      showLayerLimitNotice();
      return;
    }
    pushUndoSnapshot(latestLayersRef.current);
    const dstSide: DesignSide =
      config.activeSide === 'front'
        ? 'back'
        : config.activeSide === 'back'
          ? 'front'
          : config.activeSide === 'left_sleeve'
            ? 'right_sleeve'
            : 'left_sleeve';
    const cloned: PlacedDesign = {
      ...selectedLayer,
      id: createLayerId(),
      side: dstSide,
      visible: true,
    };
    onChangeConfig((prev) => ({
      ...prev,
      layers: [...prev.layers, cloned],
      selectedLayerId: cloned.id,
    }));
  };

  const handleAddToCartClick = () => {
    const dataUrl = viewportRef.current?.captureSnapshot() ?? '';
    onAddToCart(dataUrl);
    setAddFeedback(true);
    window.setTimeout(() => setAddFeedback(false), 1600);
  };

  const handleExportPng = () => {
    const dataUrl = viewportRef.current?.captureSnapshot();
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `ascent-${config.garment}-${config.color}.png`;
    link.click();
  };

  const refreshPendingUploadPreview = async (
    file: File,
    removeBg: boolean,
    mode: BgRemovalMode,
    tolerance: number,
  ) => {
    setUploadBusy(true);
    try {
      const reprocessed = await processGalleryImageFile(file, {
        removeWhiteBackground: removeBg,
        mode,
        tolerance,
      });
      setPendingUploadPreview(reprocessed);
    } catch {
      // ignore preview reprocess errors
    } finally {
      setUploadBusy(false);
    }
  };

  const handlePickGalleryFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadError(null);
    if (!isCloudSignedIn || !account?.uid) {
      setUploadError(tr('Sign in required for private My Designs'));
      return;
    }
    if (uploadedDesigns.length >= MAX_USER_DESIGNS_PER_ACCOUNT) {
      setUploadError(tr('Your My Designs library has reached the account limit. Delete an unused design first.'));
      return;
    }
    const validation = validateUserDesignFile(file);
    if (!validation.ok) {
      setUploadError(validation.error);
      return;
    }
    setUploadBusy(true);
    try {
      const [rawUrl, previewUrl] = await Promise.all([
        processGalleryImageFile(file, { removeWhiteBackground: false }),
        processGalleryImageFile(file, {
          removeWhiteBackground: removeUploadBg,
          mode: uploadBgMode,
          tolerance: uploadBgTolerance,
        }),
      ]);
      setPendingUploadFile(file);
      setRawUploadPreview(rawUrl);
      setPendingUploadPreview(previewUrl);
      setCustomDesignName(deriveDesignNameFromFilename(file.name, tr('My Custom Upload')));
      setUploadPanelOpen(true);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : tr('Could not load image.'));
    } finally {
      setUploadBusy(false);
    }
  };

  const handleClearPendingUpload = () => {
    setPendingUploadFile(null);
    setRawUploadPreview(null);
    setPendingUploadPreview(null);
    setUploadError(null);
  };

  const handleToggleRemoveUploadBg = (checked: boolean) => {
    setRemoveUploadBg(checked);
    if (pendingUploadFile) {
      void refreshPendingUploadPreview(
        pendingUploadFile,
        checked,
        uploadBgMode,
        uploadBgTolerance,
      );
    }
  };

  const handleChangeUploadBgMode = (mode: BgRemovalMode) => {
    setUploadBgMode(mode);
    if (pendingUploadFile && removeUploadBg) {
      void refreshPendingUploadPreview(pendingUploadFile, true, mode, uploadBgTolerance);
    }
  };

  const handleChangeUploadBgTolerance = (tolerance: number) => {
    setUploadBgTolerance(tolerance);
    if (pendingUploadFile && removeUploadBg) {
      void refreshPendingUploadPreview(pendingUploadFile, true, uploadBgMode, tolerance);
    }
  };

  const appendCustomDataUrlLayer = (
    dataUrl: string,
    name: string,
    styleTitle: string,
    options?: {
      removeBg: boolean;
      bgMode: BgRemovalMode;
      bgTolerance: number;
      kind?: 'design' | 'custom_name';
      customText?: string;
      sizeTier?: LayerSizeTier;
      scale?: number;
      side?: DesignSide;
      overrideDesignId?: string;
    },
  ) => {
    if (latestLayersRef.current.length >= MAX_STUDIO_LAYERS) {
      showLayerLimitNotice();
      return;
    }
    pushUndoSnapshot(latestLayersRef.current);
    const designId =
      options?.overrideDesignId ??
      registerCustomGalleryDesign({
        name,
        dataUrl,
        activeColor: config.color,
        finish: 'satin',
        styleTitle,
      }).id;
    setAiCatalogBump((n) => n + 1);
    onChangeConfig((prev) => {
      if (prev.layers.length >= MAX_STUDIO_LAYERS) return prev;
      const curSide = options?.side ?? prev.activeSide;
      const onSide = prev.layers.filter((l) => l.side === curSide);
      const def = getDefaultPlacementForGarment(prev.garment, onSide.length, curSide);
      const kind = options?.kind ?? 'design';
      const scale = options?.scale ?? def.scale;
      const sizeTier = options?.sizeTier ?? scaleToSizeTier(scale, kind);
      const layer: PlacedDesign = {
        id: createLayerId(),
        designId,
        side: curSide,
        kind,
        sizeTier,
        label: name,
        ...(options?.customText ? { customText: options.customText } : {}),
        x: def.x,
        y: def.y,
        scale,
        rotation: 0,
        visible: true,
        removeBg: options ? options.removeBg : true,
        bgMode: options?.bgMode ?? 'edge',
        bgTolerance: options?.bgTolerance ?? 42,
      };
      return {
        ...prev,
        activeSide: curSide,
        layers: [...prev.layers, layer],
        selectedLayerId: layer.id,
      };
    });
    if (options?.side) {
      viewportRef.current?.focusSide(options.side);
    }
    clothPhysics.triggerShake(0.85);
  };

  const savePendingUploadToAccount = async (): Promise<UploadedDesignRecord | null> => {
    setUploadError(null);
    if (!isCloudSignedIn || !account?.uid) {
      setUploadError(tr('Sign in required for private My Designs'));
      return null;
    }
    if (!pendingUploadFile || (!rawUploadPreview && !pendingUploadPreview)) {
      setUploadError(tr('Choose a photo from your gallery or click Add Name Layer.'));
      return null;
    }
    const cleanName = sanitizeDesignName(customDesignName, tr('My Custom Upload'));
    const designId = createClientDesignId();
    const ids = buildDesignGalleryIds(designId);

    setUploadBusy(true);
    setUploadProgress(5);
    try {
      const idToken = await getCurrentIdToken(true);
      if (!idToken) {
        throw new Error(tr('Could not save to your account. Please sign in and try again.'));
      }
      const serverRes = await uploadPrivateDesignWithProgress({
        file: pendingUploadFile,
        designId,
        idToken,
        onProgress: (pct) => setUploadProgress(pct),
      });

      await createUserDesignInFirestore(
        account.uid,
        {
          id: designId,
          uid: account.uid,
          name: cleanName,
          originalFileName: serverRes.originalFileName,
          mimeType: serverRes.mimeType,
          ext: serverRes.ext,
          fileSizeBytes: serverRes.fileSizeBytes,
          width: serverRes.width,
          height: serverRes.height,
          storageKey: serverRes.storageKey,
          hasThumb: serverRes.hasThumb,
          removeBg: removeUploadBg,
          bgMode: uploadBgMode,
          bgTolerance: uploadBgTolerance,
        },
        {
          email: account.email,
          displayName: account.displayName,
          gender: account.gender,
        },
      );

      const originalUrl = rawUploadPreview || pendingUploadPreview || '';
      const previewUrl = pendingUploadPreview || originalUrl;
      upsertUserDesignGalleryEntries({
        designId,
        blackDesignId: ids.blackDesignId,
        whiteDesignId: ids.whiteDesignId,
        name: cleanName,
        imageUrl: originalUrl,
      });

      const savedRecord: UploadedDesignRecord = {
        id: designId,
        blackDesignId: ids.blackDesignId,
        whiteDesignId: ids.whiteDesignId,
        name: cleanName,
        originalDataUrl: originalUrl,
        previewDataUrl: previewUrl,
        removeBg: removeUploadBg,
        bgMode: uploadBgMode,
        bgTolerance: uploadBgTolerance,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        isCloud: true,
        ownerUid: account.uid,
        storageKey: serverRes.storageKey,
        originalFileName: serverRes.originalFileName,
        mimeType: serverRes.mimeType,
        ext: serverRes.ext,
        fileSizeBytes: serverRes.fileSizeBytes,
        width: serverRes.width,
        height: serverRes.height,
        hasThumb: serverRes.hasThumb,
      };
      setUploadedDesigns((prev) => [savedRecord, ...prev]);
      setAiCatalogBump((n) => n + 1);
      handleClearPendingUpload();
      setCustomDesignName('');
      setUploadPanelOpen(false);
      return savedRecord;
    } catch (err) {
      setUploadError(
        err instanceof Error
          ? err.message
          : tr('Could not save to your account. Please sign in and try again.'),
      );
      return null;
    } finally {
      setUploadBusy(false);
      setUploadProgress(null);
    }
  };

  const handleSelectUploadedDesign = (
    record: UploadedDesignRecord,
    targetSide: DesignSide = config.activeSide,
  ) => {
    const designId = config.color === 'black' ? record.blackDesignId : record.whiteDesignId;
    upsertUserDesignGalleryEntries({
      designId: record.id,
      blackDesignId: record.blackDesignId,
      whiteDesignId: record.whiteDesignId,
      name: record.name,
      imageUrl: record.originalDataUrl || record.previewDataUrl || '',
    });
    appendCustomDataUrlLayer(
      record.originalDataUrl || record.previewDataUrl || '',
      record.name,
      'My Designs Library',
      {
        removeBg: record.removeBg,
        bgMode: record.bgMode,
        bgTolerance: record.bgTolerance,
        kind: 'design',
        side: targetSide,
        overrideDesignId: designId,
      },
    );
  };

  const handleRenameUploadedDesign = async (recordId: string, nextName: string) => {
    if (!isCloudSignedIn || !account?.uid) return;
    const clean = sanitizeDesignName(nextName);
    setUploadError(null);
    try {
      await updateUserDesignInFirestore(account.uid, recordId, { name: clean });
      setUploadedDesigns((prev) =>
        prev.map((rec) => {
          if (rec.id !== recordId) return rec;
          upsertUserDesignGalleryEntries({
            designId: rec.id,
            blackDesignId: rec.blackDesignId,
            whiteDesignId: rec.whiteDesignId,
            name: clean,
            imageUrl: rec.originalDataUrl || rec.previewDataUrl || '',
          });
          return { ...rec, name: clean, updatedAt: Date.now() };
        }),
      );
      setAiCatalogBump((n) => n + 1);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : tr('Could not rename saved design.'),
      );
    }
  };

  const handleDeleteUploadedDesign = async (recordId: string) => {
    if (!isCloudSignedIn || !account?.uid) return;
    setUploadError(null);
    try {
      const idToken = await getCurrentIdToken();
      if (idToken) {
        await deletePrivateDesignFile({ uid: account.uid, designId: recordId, idToken }).catch(
          () => {},
        );
      }
      await deleteUserDesignFromFirestore(account.uid, recordId);
      const ids = buildDesignGalleryIds(recordId);
      removeUserDesignGalleryEntries([ids.blackDesignId, ids.whiteDesignId]);
      setUploadedDesigns((prev) => prev.filter((rec) => rec.id !== recordId));
      setAiCatalogBump((n) => n + 1);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : tr('Could not delete from your account.'),
      );
    }
  };

  const handleApplyGalleryUpload = async (side: DesignSide = config.activeSide): Promise<boolean> => {
    if (!customDesignName.trim()) {
      setUploadError(tr('Please enter your custom design name.'));
      return false;
    }
    const saved = await savePendingUploadToAccount();
    if (!saved) return false;
    handleSelectUploadedDesign(saved, side);
    return true;
  };

  const handleApplyNamePrintOnly = () => {
    setUploadError(null);
    const trimmedName = customDesignName.trim();
    if (!trimmedName) {
      setUploadError(tr('Type your custom name first.'));
      return;
    }
    const nameDataUrl = renderCustomNameTypographyDataUrl(trimmedName, config.color);
    const nameScale = getPresetScaleForTier(nameSizeTier, 'custom_name');
    appendCustomDataUrlLayer(nameDataUrl, trimmedName, 'Custom Name Print', {
      removeBg: true,
      bgMode: 'edge',
      bgTolerance: 40,
      kind: 'custom_name',
      customText: trimmedName,
      sizeTier: nameSizeTier,
      scale: nameScale,
    });
    handleClearPendingUpload();
    setCustomDesignName('');
    setUploadPanelOpen(false);
  };

  const buildJerseyKitLayer = (params: {
    kind: Extract<LayerKind, 'custom_name' | 'jersey_number' | 'jersey_club_country'>;
    text: string;
    tier: NameSizeTier;
    side: DesignSide;
    x: number;
    y: number;
    sport: 'football' | 'basketball';
  }): PlacedDesign => {
    const opposite: GarmentColor = config.color === 'black' ? 'white' : 'black';
    const dataUrl =
      params.kind === 'custom_name'
        ? renderJerseyNameDataUrl(params.text, config.color)
        : params.kind === 'jersey_number'
          ? renderJerseyNumberDataUrl(params.text, config.color)
          : renderJerseyClubCountryDataUrl(params.text, config.color, params.sport);
    const pairedDataUrl =
      params.kind === 'custom_name'
        ? renderJerseyNameDataUrl(params.text, opposite)
        : params.kind === 'jersey_number'
          ? renderJerseyNumberDataUrl(params.text, opposite)
          : renderJerseyClubCountryDataUrl(params.text, opposite, params.sport);

    const styleTitle =
      params.kind === 'custom_name'
        ? 'Jersey Player Name'
        : params.kind === 'jersey_number'
          ? 'Jersey Number'
          : 'Club / Country Crest';
    const created = registerCustomGalleryDesign({
      name: params.text,
      dataUrl,
      pairedDataUrl,
      activeColor: config.color,
      finish: 'satin',
      styleTitle,
    });

    const scale = getPresetScaleForTier(params.tier, params.kind);
    return {
      id: createLayerId(),
      designId: created.id,
      side: params.side,
      kind: params.kind,
      sizeTier: params.tier,
      label: params.text,
      customText: params.text,
      x: params.x,
      y: params.y,
      scale,
      rotation: 0,
      removeBg: false,
      bgMode: 'edge',
      bgTolerance: 40,
    };
  };

  const upsertSingleJerseyKitLayer = (layer: PlacedDesign) => {
    setAiCatalogBump((n) => n + 1);
    onChangeConfig((prev) => {
      const sanitized = sanitizeLayersForGarment(prev.garment, prev.layers).filter(
        (l) => !(l.kind === layer.kind && l.side === layer.side),
      );
      return {
        ...prev,
        activeSide: layer.side,
        layers: [...sanitized, layer],
        selectedLayerId: layer.id,
      };
    });
    viewportRef.current?.focusSide(layer.side);
    clothPhysics.triggerShake(0.6);
  };

  const handleApplyJerseyName = (
    name: string,
    tier: NameSizeTier,
    side: DesignSide,
  ) => {
    const sport = config.garment === 'basketball_jersey' ? 'basketball' : 'football';
    const layer = buildJerseyKitLayer({
      kind: 'custom_name',
      text: name,
      tier,
      side,
      x: 0,
      y: 0.42,
      sport,
    });
    upsertSingleJerseyKitLayer(layer);
  };

  const handleApplyJerseyNumber = (
    num: string,
    tier: NameSizeTier,
    side: DesignSide,
  ) => {
    const sport = config.garment === 'basketball_jersey' ? 'basketball' : 'football';
    const layer = buildJerseyKitLayer({
      kind: 'jersey_number',
      text: num,
      tier,
      side,
      x: 0,
      y: side === 'back' ? -0.05 : -0.15,
      sport,
    });
    upsertSingleJerseyKitLayer(layer);
  };

  const handleApplyJerseyClub = (
    clubOrCountry: string,
    tier: NameSizeTier,
    side: DesignSide,
  ) => {
    const sport = config.garment === 'basketball_jersey' ? 'basketball' : 'football';
    const layer = buildJerseyKitLayer({
      kind: 'jersey_club_country',
      text: clubOrCountry,
      tier,
      side,
      x: 0,
      y: 0.34,
      sport,
    });
    upsertSingleJerseyKitLayer(layer);
  };

  const handleApplyCompleteJerseyKit = (params: {
    playerName: string;
    jerseyNumber: string;
    clubCountry: string;
  }) => {
    const sport = config.garment === 'basketball_jersey' ? 'basketball' : 'football';
    const clubLayer = buildJerseyKitLayer({
      kind: 'jersey_club_country',
      text: params.clubCountry,
      tier: 'medium',
      side: 'front',
      x: 0,
      y: 0.34,
      sport,
    });
    const frontNumLayer = buildJerseyKitLayer({
      kind: 'jersey_number',
      text: params.jerseyNumber,
      tier: 'small',
      side: 'front',
      x: 0,
      y: -0.15,
      sport,
    });
    const backNameLayer = buildJerseyKitLayer({
      kind: 'custom_name',
      text: params.playerName,
      tier: 'medium',
      side: 'back',
      x: 0,
      y: 0.42,
      sport,
    });
    const backNumLayer = buildJerseyKitLayer({
      kind: 'jersey_number',
      text: params.jerseyNumber,
      tier: 'large',
      side: 'back',
      x: 0,
      y: -0.05,
      sport,
    });

    setAiCatalogBump((n) => n + 1);
    onChangeConfig((prev) => ({
      ...prev,
      activeSide: 'back',
      layers: [clubLayer, frontNumLayer, backNameLayer, backNumLayer],
      selectedLayerId: backNumLayer.id,
    }));
    viewportRef.current?.focusSide('back');
    clothPhysics.triggerShake(0.75);
  };

  const handleCheckoutSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setCheckoutError(null);
    setPhoneError(null);
    if (
      !customerName.trim() ||
      !customerEmail.trim() ||
      !phone.trim() ||
      !shippingAddress.trim() ||
      !city.trim()
    ) {
      setCheckoutError(tr('Please fill in your name, email, phone, address, and city.'));
      return;
    }
    const phoneCheck = validatePhoneNumber(phone);
    if (!phoneCheck.valid) {
      const msg = phoneCheck.error || tr('The phone number does not exist.');
      setPhoneVerified(false);
      setPhoneError(msg);
      setCheckoutError(msg);
      return;
    }
    setPhoneVerified(true);

    setPlacingOrder(true);
    try {
      const ord = await onPlaceOrder({
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim(),
        phone: phoneCheck.normalized,
        phoneVerified: true,
        shippingAddress: shippingAddress.trim(),
        city: city.trim(),
        country,
        paymentMethod: 'cash_whatsapp',
        whatsappNotified: true,
        promoCode: appliedPromoCode || undefined,
      });
      setAppliedPromoCode('');
      setPromoCodeInput('');
      setPromoFeedback(null);
      setPromoError(null);

      openWhatsAppOrderSummary(ord);

      setWhatsappOrderNote('');
      setConfirmedOrder(ord);
      setCheckoutMode(false);
    } catch (err) {
      setCheckoutError(err instanceof Error ? err.message : tr('Could not complete order.'));
    } finally {
      setPlacingOrder(false);
    }
  };

  const toggleSheet = (sheet: Exclude<ActiveSheet, null>) => {
    setStripHidden(false);
    setActiveSheet((prev) => (prev === sheet ? null : sheet));
  };

  const stageSurfaceClass =
    lightingMood === 'gallery_daylight'
      ? 'bg-[#ECEAF5]'
      : lightingMood === 'warm_editorial'
        ? 'bg-[#0E0926]'
        : 'bg-[#060A1E]';

  const cycleLightingMood = () => {
    setLightingMood((prev) =>
      prev === 'obsidian_rim'
        ? 'warm_editorial'
        : prev === 'warm_editorial'
          ? 'gallery_daylight'
          : 'obsidian_rim',
    );
  };

  const cycleWindMode = () => {
    setWindMode((prev) => {
      const next: WindMode =
        prev === 'breeze' ? 'runway' : prev === 'runway' ? 'still' : 'breeze';
      if (next !== 'still' && !clothPhysicsEnabled) {
        setClothPhysicsEnabled(true);
      }
      return next;
    });
  };

  const lightingLabel =
    lightingMood === 'gallery_daylight'
      ? tr('Daylight')
      : lightingMood === 'warm_editorial'
        ? tr('Deep Violet')
        : tr('Navy Neon');

  const windLabel =
    windMode === 'runway' ? tr('Runway') : windMode === 'breeze' ? tr('Breeze') : tr('Still');

  return (
    <div
      ref={studioRootRef}
      dir={studioDir}
      className={`h-[100dvh] w-screen overflow-hidden flex flex-col text-[#F3F1FF] transition-colors duration-200 ${stageSurfaceClass}`}
    >
      {/* Top Studio Header */}
      <header className="relative z-30 bg-[#060A1F] border-b border-[#232E66] px-2.5 sm:px-6 py-2 sm:py-2.5 flex items-center justify-between gap-1.5 sm:gap-6 shrink-0">
        <button
          type="button"
          onClick={onBackToWelcome}
          className="font-display text-base sm:text-xl font-bold tracking-tight text-[#F3F1FF] whitespace-nowrap shrink-0 cursor-pointer hover:text-[#C084FC] transition-colors min-h-[36px] sm:min-h-[40px] flex items-center"
        >
          Ascent Shop
        </button>

        <nav className="hidden md:flex items-center gap-3 lg:gap-4 text-sm font-medium text-[#A7B0D6]">
          {!isJerseyKitOnly && (
            <button
              type="button"
              onClick={onOpenCatalog}
              className="hover:text-[#C084FC] transition-colors whitespace-nowrap shrink-0 cursor-pointer text-[#F3F1FF] inline-flex items-center gap-1.5 min-h-[38px] px-2.5 rounded-lg hover:bg-[#121A44]"
            >
              <Store className="w-4 h-4 text-[#C084FC] shrink-0" />
              <span>{t.studioOpenCatalog}</span>
            </button>
          )}

          <div className="relative">
            <button
              type="button"
              onClick={() => setGarmentMenuOpen((v) => !v)}
              className="hover:text-[#F3F1FF] transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5 min-h-[38px] px-2.5 rounded-lg hover:bg-[#121A44]"
            >
              <GarmentSilhouetteIcon
                garment={config.garment}
                className="w-4 h-4 text-[#60A5FA] shrink-0"
              />
              <span>
                {localizeGarmentLabel(config.garment, locale, activeGarmentMeta.label)} ({money(activeLivePrice)})
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-[#A7B0D6] shrink-0" />
            </button>
            {garmentMenuOpen && (
              <div className="absolute start-0 top-full mt-2 w-64 max-h-[65vh] overflow-y-auto bg-[#0B1130] border border-[#232E66] rounded-xl shadow-2xl p-1.5 z-50">
                {GARMENT_CATALOG.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      handleSelectProduct(item.id);
                      setGarmentMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2 text-sm rounded-lg cursor-pointer ${
                      config.garment === item.id
                        ? 'bg-[#9333EA] text-white font-medium'
                        : 'text-[#F3F1FF] hover:bg-[#121A44]'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <ClothProductThumbnail
                        garment={item.id}
                        color={config.color}
                        className="w-5 h-5 rounded object-cover shrink-0"
                        iconClassName="w-4 h-4 shrink-0"
                      />
                      {localizeGarmentLabel(item.id, locale, item.label)}
                    </span>
                    <span
                      className={`text-xs font-mono-tabular ${
                        config.garment === item.id ? 'text-white' : 'text-[#C084FC]'
                      }`}
                    >
                      {money(getLiveGarmentPrice(item.id, item.price))}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onOpenLooksModal(viewportRef.current?.captureSnapshot() || '')}
            className="hover:text-[#C084FC] transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5 min-h-[38px] px-2.5 rounded-lg hover:bg-[#121A44]"
          >
            <Bookmark className="w-4 h-4 text-[#C084FC] shrink-0" />
            <span>{t.studioSavedLooks} ({savedLooksCount})</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenAccountModal(isAppOwner ? 'owner' : 'orders')}
            className="hover:text-[#F3F1FF] transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5 min-h-[38px] px-2.5 rounded-lg hover:bg-[#121A44]"
          >
            <User className="w-4 h-4 text-[#C084FC] shrink-0" />
            <span>
              {account
                ? isAppOwner
                  ? tr('Owner Orders')
                  : account.displayName
                : t.navAccountShort}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (onOpenUnifiedCart) {
                onOpenUnifiedCart();
                return;
              }
              setConfirmedOrder(null);
              setCartDrawerOpen(true);
            }}
            className="hover:text-[#F3F1FF] transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5 min-h-[38px] px-2.5 rounded-lg hover:bg-[#121A44]"
          >
            <ShoppingCart className="w-4 h-4 text-[#60A5FA] shrink-0" />
            <span>{t.cartLabel} ({cartCount})</span>
          </button>
        </nav>

        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          {/* Live Customization Pricing Trigger + Breakdown Popover */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setPricePopoverOpen((v) => !v)}
              aria-expanded={pricePopoverOpen}
              aria-label={tr('Toggle live customization price breakdown')}
              className={`px-2 sm:px-3 min-h-[36px] sm:min-h-[40px] text-xs font-semibold rounded-lg border inline-flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors ${
                pricePopoverOpen
                  ? 'bg-[#121A44] border-[#A855F7] text-[#F3F1FF]'
                  : 'bg-[#0B1130] border-[#232E66] hover:border-[#A855F7] text-[#F3F1FF]'
              }`}
            >
              <span className="text-[11px] text-[#A7B0D6] hidden sm:inline">{tr('Total')}</span>
              <span className="font-mono-tabular font-bold text-[#C084FC]">
                <span className="sm:hidden">{compactMoney(pricingBreakdown.unitPrice)}</span>
                <span className="hidden sm:inline">{money(pricingBreakdown.unitPrice)}</span>
              </span>
              {(pricingBreakdown.designCount > 0 || pricingBreakdown.nameCount > 0) && (
                <span className="hidden sm:inline text-[10px] font-mono-tabular text-[#A7B0D6]">
                  ({pricingBreakdown.designCount + pricingBreakdown.nameCount})
                </span>
              )}
              <ChevronDown
                className={`w-3.5 h-3.5 text-[#A7B0D6] transition-transform ${
                  pricePopoverOpen ? 'rotate-180 text-[#C084FC]' : ''
                }`}
              />
            </button>

            {pricePopoverOpen && (
              <div
                role="dialog"
                aria-label={tr('Live price breakdown')}
                className="fixed sm:absolute right-2 sm:right-0 top-14 sm:top-full sm:mt-2 w-[min(340px,92vw)] bg-[#0B1130] border border-[#232E66] rounded-2xl shadow-2xl p-3.5 z-50 space-y-2.5 text-xs text-[#F3F1FF]"
              >
                <div className="flex items-center justify-between border-b border-[#232E66] pb-2">
                  <div>
                    <p className="font-display font-bold text-sm text-[#F3F1FF]">
                      {tr('Live Price Breakdown')}
                    </p>
                    <p className="text-[10px] text-[#A7B0D6]">
                      {garmentName} · {tr('Size')} {config.size}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPricePopoverOpen(false)}
                    aria-label={tr('Close breakdown')}
                    className="p-1 text-[#A7B0D6] hover:text-[#F3F1FF] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="space-y-1.5 font-mono-tabular text-[11px]">
                  <div className="flex items-center justify-between">
                    <span className="text-[#E2DDFF] font-sans">
                      {tr('Base')} {garmentName}
                    </span>
                    <span className="font-semibold text-[#F3F1FF]">
                      {money(pricingBreakdown.basePrice)}
                    </span>
                  </div>

                  {!isJerseyKitOnly && (
                    <>
                      <div className="flex items-center justify-between text-[#A7B0D6]">
                        <span className="font-sans">
                          {tr('Added Designs')} ({pricingBreakdown.designCount})
                        </span>
                        <span className="text-[#F3F1FF]">
                          +{money(pricingBreakdown.designsTotal - pricingBreakdown.printSurchargeUsd)}
                        </span>
                      </div>

                      <div className="pl-2.5 space-y-1 border-l border-[#232E66] text-[10px] text-[#A7B0D6]">
                        <div className="flex items-center justify-between">
                          <span>{tr('Small Designs')} ({money(resolvedCustomPricing.designTierPrices.small)}) × {pricingBreakdown.smallDesignCount}</span>
                          <span>+{money(pricingBreakdown.smallDesignTotal)}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span>{tr('Medium Designs')} ({money(resolvedCustomPricing.designTierPrices.medium)}) × {pricingBreakdown.mediumDesignCount}</span>
                          <span>+{money(pricingBreakdown.mediumDesignTotal)}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span>{tr('Large Designs')} ({money(resolvedCustomPricing.designTierPrices.large)}) × {pricingBreakdown.largeDesignCount}</span>
                          <span>+{money(pricingBreakdown.largeDesignTotal)}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span>{tr('Extra-Large Designs')} ({money(resolvedCustomPricing.designTierPrices.xlarge)}) × {pricingBreakdown.xlargeDesignCount}</span>
                          <span>+{money(pricingBreakdown.xlargeDesignTotal)}</span>
                        </div>
                      </div>
                    </>
                  )}

                  <div className="flex items-center justify-between text-[#A7B0D6]">
                    <span className="font-sans">
                      {isJerseyKitOnly ? tr('Kit Name, No. & Club') : tr('Custom Names')} ({pricingBreakdown.nameCount})
                    </span>
                    <span className="text-[#F3F1FF]">
                      +{money(pricingBreakdown.namesTotal)}
                    </span>
                  </div>

                  {pricingBreakdown.printSurchargeUsd > 0 && (
                    <div className="flex items-center justify-between text-[#A7B0D6]">
                      <span className="font-sans">
                        {tr('Print technique')} ({getPrintTechnique(config.printTechnique).shortLabel})
                      </span>
                      <span className="text-[#F3F1FF]">
                        +{money(pricingBreakdown.printSurchargeUsd)}
                      </span>
                    </div>
                  )}

                  {pricingBreakdown.nameCount > 0 && (
                    <div className="pl-2.5 space-y-1 border-l border-[#232E66] text-[10px] text-[#A7B0D6]">
                      <div className="flex items-center justify-between">
                        <span>{tr('Small')} ({money(resolvedCustomPricing.nameTierPrices.small)}) × {pricingBreakdown.smallNameCount}</span>
                        <span>+{money(pricingBreakdown.smallNameTotal)}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>{tr('Medium')} ({money(resolvedCustomPricing.nameTierPrices.medium)}) × {pricingBreakdown.mediumNameCount}</span>
                        <span>+{money(pricingBreakdown.mediumNameTotal)}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>{tr('Large')} ({money(resolvedCustomPricing.nameTierPrices.large)}) × {pricingBreakdown.largeNameCount}</span>
                        <span>+{money(pricingBreakdown.largeNameTotal)}</span>
                      </div>
                    </div>
                  )}

                  {pricingBreakdown.lineItems.length > 0 && (
                    <div className="pt-1.5 border-t border-[#232E66] space-y-1 max-h-28 overflow-y-auto">
                      {pricingBreakdown.lineItems.map((line) => (
                        <div
                          key={line.id}
                          className="flex items-center justify-between gap-2 text-[10px] text-[#E2DDFF]"
                        >
                          <span className="truncate font-sans">
                            {line.kind === 'jersey_number'
                              ? `${tr('Number')} ${line.label}`
                              : line.kind === 'jersey_club_country'
                                ? `${tr('Club')} ${line.label}`
                                : line.kind === 'custom_name'
                                  ? `${tr('Name')} "${line.label}"`
                                  : line.label}{' '}
                            <span className="text-[#A7B0D6]">
                              ({tr(DESIGN_TIER_LABELS[line.sizeTier])} · {localizeSideLabel(line.side, locale)})
                            </span>
                          </span>
                          <span className="text-[#C084FC] shrink-0">
                            +{money(line.price)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center justify-between text-[10px] text-emerald-400/90 pt-0.5">
                    <span className="font-sans">{tr('Move / Reposition / Rotate')}</span>
                    <span>{money(0)}</span>
                  </div>
                </div>

                <div className="pt-2 border-t border-[#232E66] flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#F3F1FF]">{tr('Final Total')}</span>
                  <span className="font-mono-tabular text-base font-bold text-[#C084FC]">
                    {money(pricingBreakdown.unitPrice)}
                  </span>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onOpenAccountModal(isAppOwner ? 'owner' : 'orders')}
            aria-label={tr('Account and orders')}
            className="md:hidden px-2 min-h-[36px] text-xs font-medium text-[#E2DDFF] hover:text-[#F3F1FF] bg-[#0B1130] border border-[#232E66] rounded-lg inline-flex items-center justify-center cursor-pointer"
          >
            <User className="w-3.5 h-3.5 text-[#C084FC]" />
          </button>

          <button
            type="button"
            onClick={() => {
              if (onOpenUnifiedCart) {
                onOpenUnifiedCart();
                return;
              }
              setConfirmedOrder(null);
              setCartDrawerOpen(true);
            }}
            aria-label={`${t.cartLabel} (${cartCount})`}
            className="md:hidden px-2 min-h-[36px] text-xs font-mono-tabular font-semibold text-[#F3F1FF] bg-[#0B1130] border border-[#232E66] rounded-lg inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <ShoppingCart className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="text-[#C084FC]">({cartCount})</span>
          </button>

          <button
            type="button"
            onClick={handleAddToCartClick}
            aria-label={addFeedback ? t.studioAddedToCart : `${t.addToCart} · ${money(pricingBreakdown.unitPrice)}`}
            className="px-3.5 sm:px-5 min-h-[42px] sm:min-h-[46px] text-xs sm:text-sm font-bold bg-[#2563EB] text-white rounded-xl hover:bg-[#1D4ED8] transition-all whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5 sm:gap-2 shadow-[0_0_28px_rgba(37,99,235,0.55)]"
          >
            <ShoppingBag className="w-4 h-4 sm:w-[18px] sm:h-[18px] shrink-0" />
            <span className="sm:hidden">
              {addFeedback ? '✓' : currency === 'USD' ? compactMoney(pricingBreakdown.unitPrice) : '+'}
            </span>
            <span className="hidden sm:inline">
              {addFeedback
                ? t.studioAddedToCart
                : `${t.addToCart} · ${money(pricingBreakdown.unitPrice)}`}
            </span>
          </button>
        </div>
      </header>

      {/* Main 3D Stage */}
      <div
        className="relative flex-1 min-h-0"
        onClick={() => {
          if (garmentMenuOpen) setGarmentMenuOpen(false);
          if (pricePopoverOpen) setPricePopoverOpen(false);
        }}
      >
        <GarmentViewport3D
          ref={viewportRef}
          locale={locale}
          garment={config.garment}
          color={config.color}
          fabricToneHex={config.fabricToneHex}
          model3dUrl={activeModel3dUrl}
          printTechnique={(config.printTechnique as PrintTechniqueId) || 'dtg'}
          size={config.size}
          activeSide={config.activeSide}
          layers={config.layers}
          selectedLayerId={selectedLayer?.id ?? null}
          interactionMode={interactionMode}
          autoSpin={autoSpin}
          showHandles={showHandles}
          lightingMood={lightingMood}
          windMode={windMode}
          clothPhysics={clothPhysics}
          onSelectLayer={(id) =>
            onChangeConfig((prev) => ({ ...prev, selectedLayerId: id }))
          }
          onDesignMove={handleMoveLayer}
          onDesignTransform={handleTransformLayer}
          onDeleteLayer={handleDeleteLayer}
          onActiveSideAutoSelect={(side) =>
            onChangeConfig((prev) => ({ ...prev, activeSide: side }))
          }
          onStageTap={() => {
            setGarmentMenuOpen(false);
            setPricePopoverOpen(false);
            setActiveSheet(null);
          }}
        />
        {showGuides && (
          <div className="pointer-events-none absolute inset-0 z-[5] flex items-center justify-center">
            <div className="relative h-[52%] w-[42%] max-w-[340px] max-h-[420px] rounded-sm border border-dashed border-[#60A5FA]/70">
              <div className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-[#60A5FA]/50" />
              <div className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-[#60A5FA]/50" />
              <span className="absolute -top-5 left-0 text-[10px] font-medium text-[#93C5FD] tabular-nums">
                {tr('Print-Safe Guide')} · {config.size}
              </span>
            </div>
          </div>
        )}

        {/* Top Overlay: 2 clean non-overlapping rows */}
        <div className="pointer-events-none absolute top-2.5 inset-x-3 sm:top-3.5 sm:inset-x-6 z-10 flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              className={`flex flex-wrap items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs ${
                lightingMood === 'gallery_daylight' ? 'text-[#312E81]' : 'text-[#A7B0D6]'
              }`}
            >
              <span
                className={`font-semibold ${
                  lightingMood === 'gallery_daylight' ? 'text-[#0B1130]' : 'text-[#F3F1FF]'
                }`}
              >
                {garmentName}
              </span>
              <span aria-hidden="true">·</span>
              <span className="capitalize">
                {isJerseyKitOnly
                  ? `${toneName} · ${tr('Name · No. · Club/Country Only')}`
                  : `${toneName} (${tr('{n} Prints', { n: colorEditionDesigns.length })})`}
              </span>
              <span aria-hidden="true" className="hidden md:inline">
                ·
              </span>
              <span className="hidden md:inline">{SIZE_SPECS[config.size].label}</span>
              <span aria-hidden="true">·</span>
              <span
                className={`font-semibold ${
                  lightingMood === 'gallery_daylight' ? 'text-[#7E22CE]' : 'text-[#C084FC]'
                }`}
              >
                {localizeSideLabel(config.activeSide, locale)} (
                {tr('{n} layers', { n: config.layers.length })})
              </span>
            </div>

            <div className="pointer-events-auto inline-flex items-center gap-0.5 rounded-xl border border-[#232E66] bg-[#0B1130]/92 p-0.5 shadow-md shrink-0">
              {(
                [
                  { id: 'front', label: 'Front' },
                  { id: 'back', label: 'Back' },
                  {
                    id: 'left_sleeve',
                    label: printableSides.includes('left_sleeve') ? 'L Sleeve' : 'L Side',
                  },
                  {
                    id: 'right_sleeve',
                    label: printableSides.includes('right_sleeve') ? 'R Sleeve' : 'R Side',
                  },
                ] as const
              ).map((view) => {
                const isActive = config.activeSide === view.id;
                return (
                  <button
                    key={view.id}
                    type="button"
                    data-testid={`studio-view-${view.id}`}
                    onClick={() => {
                      setAutoSpin(false);
                      if (printableSides.includes(view.id)) {
                        handleSelectSide(view.id);
                      } else {
                        viewportRef.current?.focusPreset(view.id);
                      }
                    }}
                    className={`rounded-lg px-2.5 sm:px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider whitespace-nowrap shrink-0 transition cursor-pointer ${
                      isActive
                        ? 'bg-[#2563EB] text-white'
                        : 'text-[#CBD5E1] hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {tr(view.label)}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pointer-events-auto flex items-center justify-start sm:justify-end gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {onOpen3DCatalog && (
              <button
                type="button"
                data-testid="open-3d-catalog-studio"
                onClick={() => {
                  setActiveSheet(null);
                  setGarmentMenuOpen(false);
                  onOpen3DCatalog();
                }}
                title={tr('Browse all 45 blank 3D garments with Front & Back views')}
                className="px-3.5 min-h-[40px] text-xs font-bold bg-[#2563EB] text-white border border-[#60A5FA]/60 hover:bg-[#1D4ED8] rounded-xl inline-flex items-center gap-2 cursor-pointer shadow-lg whitespace-nowrap"
              >
                <Box className="w-4 h-4 shrink-0" />
                <span>{tr('Catalog')} (45)</span>
              </button>
            )}

            <button
              type="button"
              data-testid="open-dual-front-back"
              onClick={() => {
                setAutoSpin(false);
                const captured = viewportRef.current?.captureDualViews() ?? {
                  front: null,
                  back: null,
                };
                setDualViews(captured);
                setDualViewOpen(true);
              }}
              title={tr('Preview Front & Back of your customized 3D garment side by side')}
              className="px-2.5 min-h-[34px] text-[11px] font-semibold bg-[#0B1130] text-[#F3F1FF] border border-[#232E66] hover:border-[#60A5FA] rounded-lg inline-flex items-center gap-1.5 cursor-pointer shadow-md whitespace-nowrap"
            >
              <Columns2 className="w-3 h-3 text-[#60A5FA]" />
              <span className="hidden sm:inline">{tr('Front & Back')}</span>
            </button>

            <button
              type="button"
              data-testid="toggle-cloth-info"
              onClick={() => {
                setActiveSheet(null);
                setClothInfoOpen((v) => !v);
              }}
              aria-label={tr('Cloth Info')}
              title={tr('Show or hide opened cloth description')}
              className={`px-2.5 min-h-[34px] text-[11px] font-semibold border rounded-lg inline-flex items-center gap-1.5 cursor-pointer shadow-md whitespace-nowrap ${
                clothInfoOpen
                  ? 'bg-[#9333EA] text-white border-[#A855F7]'
                  : 'bg-[#0B1130] text-[#F3F1FF] border-[#232E66] hover:border-[#A855F7]'
              }`}
            >
              <Info className={`w-3 h-3 ${clothInfoOpen ? 'text-white' : 'text-[#C084FC]'}`} />
              <span className="hidden sm:inline">{tr('Cloth Info')}</span>
            </button>

            <button
              type="button"
              data-testid="top-garment-picker"
              onClick={() => toggleSheet('cloth')}
              title={tr('Change clothing product, fabric color, or size')}
              className={`px-2.5 min-h-[34px] text-[11px] font-semibold border rounded-lg inline-flex items-center gap-1.5 cursor-pointer shadow-md whitespace-nowrap ${
                activeSheet === 'cloth'
                  ? 'bg-[#9333EA] text-white border-[#A855F7]'
                  : 'bg-[#0B1130] text-[#F3F1FF] border-[#232E66] hover:border-[#A855F7]'
              }`}
            >
              <GarmentSilhouetteIcon garment={config.garment} className="w-3.5 h-3.5 text-[#60A5FA]" />
              <span>{tr('Garment')}</span>
            </button>

            <button
              type="button"
              data-testid="top-adjust-picker"
              onClick={() => toggleSheet('adjust')}
              title={tr('Fine-tune size, rotation, print technique, and guides')}
              className={`px-2.5 min-h-[34px] text-[11px] font-semibold border rounded-lg inline-flex items-center gap-1.5 cursor-pointer shadow-md whitespace-nowrap ${
                activeSheet === 'adjust'
                  ? 'bg-[#2563EB] text-white border-[#60A5FA]'
                  : 'bg-[#0B1130] text-[#F3F1FF] border-[#232E66] hover:border-[#60A5FA]'
              }`}
            >
              <SlidersHorizontal className="w-3 h-3 text-[#60A5FA]" />
              <span className="hidden sm:inline">{tr('Fine-Tune')}</span>
            </button>

            <button
              type="button"
              data-testid="open-saved-looks"
              onClick={() => {
                setActiveSheet(null);
                onOpenLooksModal(viewportRef.current?.captureSnapshot() || '');
              }}
              title={tr('Save or load custom 3D looks')}
              className="px-2.5 min-h-[34px] text-[11px] font-semibold bg-[#0B1130] text-[#F3F1FF] border border-[#232E66] hover:border-[#A855F7] rounded-lg inline-flex items-center gap-1.5 cursor-pointer shadow-md whitespace-nowrap"
            >
              <Bookmark className="w-3 h-3 text-[#C084FC]" />
              <span className="hidden sm:inline">{tr('Looks')} ({savedLooksCount})</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveSheet(null);
                setGarmentMenuOpen(false);
                setQuickLookOpen(true);
              }}
              title={tr('Open 360-degree Quick Look preview')}
              className="px-2.5 min-h-[34px] text-[11px] font-semibold bg-[#0B1130] text-[#F3F1FF] border border-[#232E66] hover:border-[#A855F7] rounded-lg inline-flex items-center gap-1.5 cursor-pointer shadow-md whitespace-nowrap"
            >
              <Eye className="w-3 h-3 text-[#C084FC]" />
              <span>{t.studioQuickLook}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveSheet(null);
                setArModalOpen(true);
              }}
              title={tr('View in Standard WebAR or Live MediaPipe Beta')}
              className="px-2.5 min-h-[34px] text-[11px] font-semibold bg-[#0B1130] text-[#F3F1FF] border border-[#232E66] hover:border-[#3B82F6] rounded-lg inline-flex items-center gap-1.5 cursor-pointer shadow-md whitespace-nowrap"
            >
              <Smartphone className="w-3 h-3 text-[#60A5FA]" />
              <span>AR</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveSheet(null);
                setTryOnOpen(true);
              }}
              title={tr('AI Virtual Try-On (consent & private photo queue)')}
              className="px-2.5 min-h-[34px] text-[11px] font-semibold bg-[#0B1130] text-[#F3F1FF] border border-[#232E66] hover:border-[#3B82F6] rounded-lg inline-flex items-center gap-1.5 cursor-pointer shadow-md whitespace-nowrap"
            >
              <Sparkles className="w-3 h-3 text-[#C084FC]" />
              <span className="hidden sm:inline">{tr('Try-On')}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveSheet(null);
                setPrintProofOpen(true);
              }}
              title={tr('Choose printing technique & export 300 DPI PNG, PDF, SVG & CMYK TIFF')}
              className="px-2.5 min-h-[34px] text-[11px] font-semibold bg-[#0B1130] text-[#F3F1FF] border border-[#232E66] hover:border-[#3B82F6] rounded-lg inline-flex items-center gap-1.5 cursor-pointer shadow-md whitespace-nowrap"
            >
              <Printer className="w-3 h-3 text-[#60A5FA]" />
              <span className="hidden sm:inline">{tr('Print Proof')}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setAutoSpin(false);
                viewportRef.current?.focusPreset('collar');
              }}
              aria-label={tr('Inspect detail')}
              title={tr('Inspect fine stitch & collar detail')}
              className="px-2.5 min-h-[34px] text-[11px] font-semibold bg-[#0B1130] text-[#F3F1FF] border border-[#232E66] hover:border-[#A855F7] rounded-lg inline-flex items-center gap-1.5 cursor-pointer shadow-md"
            >
              <ZoomIn className="w-3 h-3 text-[#C084FC]" />
              <span className="hidden sm:inline">{tr('Detail')}</span>
            </button>

            <button
              type="button"
              onClick={cycleWindMode}
              aria-label={tr('Wind mode: {v}', { v: windLabel })}
              title={tr('Cycle live cloth wind speed')}
              className="px-2.5 min-h-[34px] text-[11px] font-semibold bg-[#0B1130] text-[#F3F1FF] border border-[#232E66] hover:border-[#A855F7] rounded-lg inline-flex items-center gap-1.5 cursor-pointer shadow-md"
            >
              <Wind className={`w-3 h-3 ${windMode === 'still' ? 'text-[#A7B0D6]' : 'text-[#C084FC]'}`} />
              <span className="hidden sm:inline">{windLabel}</span>
            </button>

            <button
              type="button"
              onClick={cycleLightingMood}
              aria-label={tr('Stage lighting: {v}', { v: lightingLabel })}
              title={tr('Switch stage lighting mood')}
              className="px-2.5 min-h-[34px] text-[11px] font-semibold bg-[#0B1130] text-[#F3F1FF] border border-[#232E66] hover:border-[#A855F7] rounded-lg inline-flex items-center gap-1.5 cursor-pointer shadow-md"
            >
              {lightingMood === 'gallery_daylight' ? (
                <Sun className="w-3 h-3 text-[#C084FC]" />
              ) : (
                <Moon className="w-3 h-3 text-[#C084FC]" />
              )}
              <span className="hidden md:inline">{lightingLabel}</span>
            </button>

            <button
              type="button"
              data-testid="studio-spin-360"
              onClick={() => setAutoSpin((v) => !v)}
              title={tr('Toggle 360-degree rotation')}
              className={`px-2.5 min-h-[34px] text-[11px] font-semibold border rounded-lg inline-flex items-center gap-1.5 cursor-pointer shadow-md whitespace-nowrap ${
                autoSpin
                  ? 'bg-[#2563EB] text-white border-[#60A5FA]'
                  : 'bg-[#0B1130] text-[#F3F1FF] border-[#232E66] hover:border-[#60A5FA]'
              }`}
            >
              <Rotate3d className="w-3 h-3" />
              <span className="hidden sm:inline">360°</span>
            </button>

            <button
              type="button"
              data-testid="studio-fullscreen"
              onClick={handleToggleFullscreen}
              title={isFullscreen ? tr('Exit Full Screen') : tr('Enter Full Screen')}
              className="px-2.5 min-h-[34px] text-[11px] font-semibold bg-[#0B1130] text-[#F3F1FF] border border-[#232E66] hover:border-[#60A5FA] rounded-lg inline-flex items-center gap-1.5 cursor-pointer shadow-md whitespace-nowrap"
            >
              {isFullscreen ? (
                <Minimize2 className="w-3 h-3 text-[#60A5FA]" />
              ) : (
                <Maximize2 className="w-3 h-3 text-[#60A5FA]" />
              )}
              <span className="hidden sm:inline">
                {isFullscreen ? tr('Exit Full') : tr('Full Screen')}
              </span>
            </button>
          </div>
        </div>

        {/* Floating Cloth Description Card (opened garment details, zero backdrop-blur) */}
        {clothInfoOpen && activeSheet === null && !stripHidden && (
          <aside
            data-testid="studio-cloth-description"
            onClick={(e) => e.stopPropagation()}
            className="absolute top-[118px] sm:top-[104px] left-3 right-3 sm:right-auto sm:left-6 z-20 sm:w-[340px] bg-[#0B1130] border border-[#232E66] rounded-2xl shadow-2xl p-3.5 text-xs text-[#F3F1FF] space-y-2"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[10px] font-mono-tabular uppercase tracking-wider text-[#C084FC]">
                  <span>{localizeGarmentCategoryLabel(activeGarmentMeta.category, locale)}</span>
                  <span aria-hidden="true">·</span>
                  <span>{tr('Base')} {money(activeLivePrice)}</span>
                </div>
                <h2 className="font-display text-sm font-bold leading-snug text-[#F3F1FF]">
                  {garmentName} — {activeGarmentMeta.subtitle}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setClothInfoOpen(false)}
                aria-label={tr('Hide cloth description')}
                className="p-1 text-[#A7B0D6] hover:text-[#F3F1FF] rounded-lg cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <p className="text-[11px] leading-relaxed text-[#E2DDFF]">
              {activeGarmentMeta.description}
            </p>

            <div className="pt-2 border-t border-[#232E66] space-y-1 text-[11px] text-[#A7B0D6]">
              <p>
                <span className="text-[#C084FC] font-medium">{tr('Fabric')}: </span>
                {activeGarmentMeta.fabricSpec}
              </p>
              <p>
                <span className="text-[#C084FC] font-medium">{tr('Fit')}: </span>
                {activeGarmentMeta.fitGuide}
              </p>
            </div>
          </aside>
        )}

        {/* Inline Studio Feedback & Optional Draft Restore Pill */}
        {(studioNotice || (resumableDraft && config.layers.length === 0)) && !stripHidden && (
          <div className="pointer-events-none absolute top-[104px] sm:top-[92px] inset-x-3 z-20 flex flex-col items-center gap-1.5">
            {studioNotice && (
              <div
                role="status"
                className="pointer-events-auto px-3.5 py-2 rounded-xl bg-amber-950/95 border border-amber-500/60 text-amber-200 text-xs font-semibold shadow-xl"
              >
                {studioNotice}
              </div>
            )}
            {resumableDraft && config.layers.length === 0 && (
              <div className="pointer-events-auto inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#0B1130]/95 border border-[#60A5FA]/60 shadow-xl">
                <button
                  type="button"
                  data-testid="resume-draft-btn"
                  onClick={() => {
                    onChangeConfig(() => resumableDraft.config);
                    setResumableDraft(null);
                  }}
                  className="text-xs font-semibold text-[#93C5FD] hover:text-white inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>
                    {tr('Resume Draft ({n})', { n: resumableDraft.config.layers.length })}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setResumableDraft(null)}
                  aria-label={tr('Dismiss draft prompt')}
                  className="p-0.5 text-[#A7B0D6] hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* COMPACT TAP-TO-EXPAND DRAWER SHEET ANCHORED CLEANLY ABOVE BOTTOM TOOLBAR */}
        {!stripHidden && activeSheet !== null && (
          <div
            role="dialog"
            aria-label={tr('Studio controls')}
            className="ascent-sheet-in fixed md:absolute left-2 right-2 md:left-1/2 md:right-auto md:-translate-x-1/2 md:w-[min(840px,94vw)] bottom-[136px] lg:bottom-[86px] z-20 bg-[#0B1130] border border-[#232E66] rounded-2xl shadow-2xl overflow-hidden text-[#F3F1FF]"
          >
            <div className="px-3.5 py-2 border-b border-[#232E66] flex items-center justify-between gap-2 bg-[#060A1F]">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-xs font-semibold tracking-wide text-[#C084FC] uppercase">
                  {activeSheet === 'designs'
                    ? isJerseyKitOnly
                      ? tr('Jersey Kit · Name, Number & Club/Country Only')
                      : designPickerTab === 'my_designs'
                        ? tr('My Designs')
                        : tr('Design Library')
                    : activeSheet === 'layers'
                      ? tr('Layers & Placement')
                      : activeSheet === 'cloth'
                        ? tr('Clothing Catalog · Description · Dye · Size')
                        : tr('Placement · Zones · Export')}
                </span>
                {activeSheet === 'designs' && !isJerseyKitOnly && activeDesignMeta && (
                  <span className="hidden sm:inline text-[11px] text-[#A7B0D6] truncate">
                    · {formatDesignLabel(activeDesignMeta)}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setActiveSheet(null)}
                aria-label={tr('Collapse controls')}
                className="p-1.5 min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg text-[#A7B0D6] hover:text-[#F3F1FF] hover:bg-[#121A44] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div
              className={`p-3 overflow-y-auto space-y-2.5 ${
                activeSheet === 'designs' && isJerseyKitOnly
                  ? 'max-h-[45dvh]'
                  : 'max-h-[40dvh]'
              }`}
            >
              {/* SHEET: LAYERS PANEL */}
              {activeSheet === 'layers' && (
                <StudioLayersPanel
                  locale={locale}
                  color={config.color}
                  layers={config.layers}
                  selectedLayerId={selectedLayer?.id ?? null}
                  activeSide={config.activeSide}
                  onSelectLayer={(layer) => {
                    onChangeConfig((prev) => ({
                      ...prev,
                      activeSide: layer.side,
                      selectedLayerId: layer.id,
                    }));
                    viewportRef.current?.focusSide(layer.side);
                  }}
                  onAdjustLayer={(layer) => {
                    onChangeConfig((prev) => ({
                      ...prev,
                      activeSide: layer.side,
                      selectedLayerId: layer.id,
                    }));
                    viewportRef.current?.focusSide(layer.side);
                    setActiveSheet('adjust');
                  }}
                  onTransformLayer={(layerId, patch) => handleTransformLayer(layerId, patch)}
                  onDuplicateLayer={(layerId) => handleDuplicateLayer(layerId)}
                  onToggleVisibility={handleToggleLayerVisibility}
                  onMoveOrder={handleMoveLayerOrder}
                  onDeleteLayer={handleDeleteLayer}
                  onOpenAddDesign={() => {
                    setAddDesignModalTab('library');
                    setAddDesignModalOpen(true);
                  }}
                />
              )}

              {/* SHEET 1: DESIGNS (TWO TABS: DESIGN LIBRARY | MY DESIGNS) OR JERSEY KIT */}
              {activeSheet === 'designs' &&
                (isJerseyKitOnly ? (
                  <JerseyKitCustomizer
                    locale={locale}
                    money={money}
                    garment={
                      config.garment as 'football_jersey' | 'basketball_jersey'
                    }
                    color={config.color}
                    fabricToneHex={config.fabricToneHex}
                    activeSide={config.activeSide}
                    layers={config.layers}
                    selectedLayerId={selectedLayer?.id ?? null}
                    onSelectColor={handleSelectColor}
                    onSelectDye={(hex, edition) =>
                      onChangeConfig((prev) => {
                        const nextColor = edition ?? prev.color;
                        return {
                          ...prev,
                          color: nextColor,
                          fabricToneHex: hex,
                          layers: prev.layers.map((layer) => ({
                            ...layer,
                            designId: resolveDesignForColor(
                              layer.designId,
                              nextColor,
                            ),
                          })),
                        };
                      })
                    }
                    onSelectSide={handleSelectSide}
                    onSelectLayer={(id) =>
                      onChangeConfig((prev) => ({ ...prev, selectedLayerId: id }))
                    }
                    onDeleteLayer={handleDeleteLayer}
                    onApplyPlayerName={handleApplyJerseyName}
                    onApplyJerseyNumber={handleApplyJerseyNumber}
                    onApplyClubCountry={handleApplyJerseyClub}
                    onApplyCompleteKit={handleApplyCompleteJerseyKit}
                    customizationPricing={resolvedCustomPricing}
                  />
                ) : (
                  <StudioDesignPicker
                    locale={locale}
                    activeTab={designPickerTab}
                    onChangeTab={setDesignPickerTab}
                    money={money}
                    garment={config.garment}
                    color={config.color}
                    activeSide={config.activeSide}
                    printableSides={printableSides}
                    onSelectSide={handleSelectSide}
                    customizationPricing={resolvedCustomPricing}
                    sideLayers={sideLayers}
                    selectedLayer={selectedLayer}
                    stackMode={stackMode}
                    searchQuery={designSearchQuery}
                    colorEditionCount={colorEditionDesigns.length}
                    filteredDesigns={filteredDesigns}
                    collectionFilter={collectionFilter}
                    category={category}
                    expandDesigns={expandDesigns}
                    uploadedDesigns={uploadedDesigns}
                    isCloudSignedIn={isCloudSignedIn}
                    uploadProgress={uploadProgress}
                    uploadPanelOpen={uploadPanelOpen}
                    uploadBusy={uploadBusy}
                    uploadError={uploadError}
                    pendingUploadPreview={pendingUploadPreview}
                    customDesignName={customDesignName}
                    nameSizeTier={nameSizeTier}
                    removeUploadBg={removeUploadBg}
                    uploadBgMode={uploadBgMode}
                    uploadBgTolerance={uploadBgTolerance}
                    uploadInputRef={uploadInputRef}
                    onSelectColor={handleSelectColor}
                    onSetCollectionFilter={setCollectionFilter}
                    onSetCategory={setCategory}
                    onSetSearchQuery={setDesignSearchQuery}
                    onSetStackMode={setStackMode}
                    onSelectLayer={(id) =>
                      onChangeConfig((prev) => ({ ...prev, selectedLayerId: id }))
                    }
                    onDeleteLayer={handleDeleteLayer}
                    onToggleUploadPanel={() => setUploadPanelOpen((v) => !v)}
                    onOpenCatalog={onOpenCatalog}
                    onOpenSignIn={onOpenSignIn ?? (() => onOpenAccountModal('profile'))}
                    onToggleExpand={() => setExpandDesigns((v) => !v)}
                    onSelectDesign={(id) => handleSelectDesign(id)}
                    onSelectUploadedDesign={(rec) => handleSelectUploadedDesign(rec)}
                    onRenameUploadedDesign={handleRenameUploadedDesign}
                    onDeleteUploadedDesign={handleDeleteUploadedDesign}
                    onPickGalleryFile={handlePickGalleryFile}
                    onChangeCustomName={setCustomDesignName}
                    onChangeNameSizeTier={setNameSizeTier}
                    onToggleRemoveUploadBg={handleToggleRemoveUploadBg}
                    onChangeUploadBgMode={handleChangeUploadBgMode}
                    onChangeUploadBgTolerance={handleChangeUploadBgTolerance}
                    onApplyNamePrintOnly={handleApplyNamePrintOnly}
                    onApplyGalleryUpload={() => void handleApplyGalleryUpload()}
                    onToggleActiveRemoveBg={() =>
                      selectedLayer &&
                      updateSelectedLayer({
                        removeBg: selectedLayer.removeBg === false,
                      })
                    }
                  />
                ))}

              {/* SHEET 2: 25 CLOTHES · DESCRIPTION · FINISH · SIZE */}
              {activeSheet === 'cloth' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                      {CLOTH_FILTER_TABS.map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setGarmentCategoryFilter(tab.id)}
                          className={`px-2.5 min-h-[34px] text-xs font-semibold rounded-lg border shrink-0 cursor-pointer ${
                            garmentCategoryFilter === tab.id
                              ? 'bg-[#9333EA] text-white border-[#A855F7]'
                              : 'bg-[#060A1F] text-[#A7B0D6] border-[#232E66] hover:text-[#F3F1FF]'
                          }`}
                        >
                          {locale === 'en' ? tab.label : localizeGarmentCategoryLabel(tab.id, locale)}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="px-2.5 min-h-[34px] inline-flex items-center gap-1.5 text-[11px] font-medium rounded-lg border border-[#232E66] bg-[#060A1F] text-[#E2DDFF]">
                        <span
                          className="w-2.5 h-2.5 rounded-full border border-white/30"
                          style={{
                            backgroundColor:
                              config.fabricToneHex ??
                              (config.color === 'white' ? '#F3F2EC' : '#15161A'),
                          }}
                        />
                        {toneName}
                      </span>
                      <button
                        type="button"
                        onClick={onOpenSizeGuide}
                        className="px-2.5 min-h-[34px] text-[11px] font-semibold rounded-lg border border-[#232E66] bg-[#060A1F] hover:border-[#A855F7] text-[#C084FC] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Ruler className="w-3.5 h-3.5" />
                        <span>{t.studioSizeGuide}</span>
                      </button>
                    </div>
                  </div>

                  {/* Photo Cloth Pack: Same Design Across Hoodie, T-Shirt & Shirt */}
                  <div className="p-2.5 rounded-xl bg-[#060A1F] border border-[#232E66] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2 overflow-x-auto">
                      {(['tshirt', 'shirt', 'hoodie'] as const).map((gId) => {
                        const isSelected = config.garment === gId;
                        const label =
                          gId === 'tshirt' ? tr('T-Shirt') : gId === 'shirt' ? tr('Shirt') : tr('Hoodie');
                        return (
                          <button
                            key={gId}
                            type="button"
                            onClick={() => handleSelectProduct(gId)}
                            className={`shrink-0 flex items-center gap-2 pr-2.5 pl-1 py-1 rounded-xl border cursor-pointer transition-colors ${
                              isSelected
                                ? 'bg-[#9333EA]/25 border-[#A855F7] text-[#F3F1FF]'
                                : 'bg-[#0B1130] border-[#232E66] text-[#E2DDFF] hover:border-[#A855F7]'
                            }`}
                          >
                            <div
                              className={`w-9 h-9 rounded-lg overflow-hidden shrink-0 flex items-center justify-center ${
                                hasPhotoClothMockup(gId)
                                  ? 'bg-[#1A2456]'
                                  : 'bg-[#121A44] border border-[#232E66]'
                              }`}
                            >
                              <ClothProductThumbnail
                                garment={gId}
                                color={config.color}
                                side={config.activeSide === 'back' ? 'back' : 'front'}
                                className="w-full h-full object-cover"
                                iconClassName="w-5 h-5 text-[#F3F1FF]"
                              />
                            </div>
                            <div className="text-left leading-tight">
                              <span className="block text-[11px] font-semibold">{label}</span>
                              <span className="block text-[9px] text-[#A7B0D6]">{tr('Same Print')}</span>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleApplyPhotoPackDesigns()}
                      className="px-3 min-h-[36px] text-[11px] font-semibold bg-[#9333EA] text-white hover:bg-[#A855F7] rounded-lg inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{tr('Apply Atelier + Sleeve Print')}</span>
                    </button>
                  </div>

                  {/* Garment Grid */}
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                    {visibleProductCatalog.map((item) => {
                      const active = config.garment === item.id;
                      const hasPhoto = hasPhotoClothMockup(item.id);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleSelectProduct(item.id)}
                          className={`p-2 min-h-[72px] rounded-xl border flex flex-col items-center justify-between gap-1 text-center cursor-pointer transition-colors ${
                            active
                              ? 'bg-[#9333EA] text-white border-[#C084FC]'
                              : 'bg-[#060A1F] text-[#E2DDFF] border-[#232E66] hover:border-[#A855F7]'
                          }`}
                        >
                          {hasPhoto ? (
                            <div className="w-10 h-10 rounded-lg overflow-hidden bg-[#1A2456] border border-white/10 shrink-0">
                              <ClothProductThumbnail
                                garment={item.id}
                                color={config.color}
                                side={config.activeSide === 'back' ? 'back' : 'front'}
                                className="w-full h-full object-cover"
                              />
                            </div>
                          ) : (
                            <GarmentSilhouetteIcon
                              garment={item.id}
                              className="w-5 h-5 shrink-0"
                            />
                          )}
                          <div className="w-full leading-tight">
                            <span className="block text-[10px] font-semibold truncate">
                              {localizeGarmentLabel(item.id, locale, item.label)}
                            </span>
                            <span
                              className={`block text-[10px] font-mono-tabular font-bold ${
                                active ? 'text-white' : 'text-[#C084FC]'
                              }`}
                            >
                              {money(getLiveGarmentPrice(item.id, item.price))}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Selected Cloth Description Block */}
                  <div className="p-3 rounded-xl bg-[#060A1F] border border-[#232E66] space-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display font-bold text-[#F3F1FF]">
                        {garmentName} · {activeGarmentMeta.subtitle}
                      </span>
                      <span className="font-mono-tabular text-[11px] font-semibold text-[#C084FC]">
                        {money(activeLivePrice)}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#E2DDFF] leading-relaxed">
                      {activeGarmentMeta.description}
                    </p>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-[#A7B0D6] pt-1 border-t border-[#232E66]">
                      <span>
                        <strong className="text-[#C084FC]">{tr('Fabric')}:</strong> {activeGarmentMeta.fabricSpec}
                      </span>
                      <span>
                        <strong className="text-[#C084FC]">{tr('Fit')}:</strong> {activeGarmentMeta.fitGuide}
                      </span>
                    </div>
                  </div>

                  {/* Fabric Dye Swatches */}
                  <div className="flex items-center gap-1.5 overflow-x-auto pt-0.5">
                    <span className="text-xs text-[#A7B0D6] shrink-0 mr-1">{tr('Fabric Dye')}</span>
                    {GARMENT_COLOR_PRESETS.map((preset) => {
                      const active =
                        (config.fabricToneHex ?? '').toLowerCase() ===
                        preset.hex.toLowerCase();
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          title={tr(preset.label)}
                          onClick={() =>
                            onChangeConfig((prev) => ({
                              ...prev,
                              color: preset.edition,
                              fabricToneHex: preset.hex,
                              layers: prev.layers.map((layer) => ({
                                ...layer,
                                designId: resolveDesignForColor(
                                  layer.designId,
                                  preset.edition,
                                ),
                              })),
                            }))
                          }
                          className={`w-7 h-7 rounded-full border-2 shrink-0 cursor-pointer transition-transform ${
                            active
                              ? 'border-[#C084FC] scale-110 ring-2 ring-[#A855F7]/50'
                              : 'border-[#232E66] hover:scale-105'
                          }`}
                          style={{ backgroundColor: preset.hex }}
                          aria-label={tr('Dye garment {v}', { v: tr(preset.label) })}
                        />
                      );
                    })}
                    <label
                      title={tr('Custom fabric color')}
                      className="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-full border border-[#232E66] bg-[#060A1F] px-2 text-[10px] font-semibold text-[#E2DDFF] hover:border-[#60A5FA]"
                    >
                      <input
                        type="color"
                        value={
                          config.fabricToneHex && /^#[0-9a-fA-F]{6}$/.test(config.fabricToneHex)
                            ? config.fabricToneHex
                            : config.color === 'white'
                              ? '#F3F2EC'
                              : '#15161A'
                        }
                        onChange={(e) => {
                          const hex = e.target.value;
                          const edition = resolveEditionForToneHex(hex);
                          onChangeConfig((prev) => ({
                            ...prev,
                            color: edition,
                            fabricToneHex: hex,
                            layers: prev.layers.map((layer) => ({
                              ...layer,
                              designId: resolveDesignForColor(layer.designId, edition),
                            })),
                          }));
                        }}
                        aria-label={tr('Pick custom fabric color')}
                        className="h-4 w-4 cursor-pointer rounded border-0 bg-transparent p-0"
                      />
                      {tr('Custom')}
                    </label>
                    {config.fabricToneHex && (
                      <button
                        type="button"
                        onClick={() =>
                          onChangeConfig((prev) => ({
                            ...prev,
                            fabricToneHex: undefined,
                          }))
                        }
                        className="px-2 min-h-[28px] text-[10px] font-medium bg-[#060A1F] text-[#A7B0D6] border border-[#232E66] rounded-lg shrink-0 cursor-pointer hover:text-[#F3F1FF]"
                      >
                        {tr('Reset')}
                      </button>
                    )}
                  </div>

                  {/* Size Selector */}
                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <div className="flex items-center gap-1.5 overflow-x-auto">
                      <span className="text-xs text-[#A7B0D6] shrink-0 mr-1">{tr('Size')}</span>
                      {activeGarmentMeta.availableSizes.map((sz: GarmentSize) => (
                        <button
                          key={sz}
                          type="button"
                          title={SIZE_SPECS[sz].fitNote}
                          onClick={() => onChangeConfig((prev) => ({ ...prev, size: sz }))}
                          className={`px-3.5 min-h-[36px] text-xs font-semibold rounded-lg border shrink-0 cursor-pointer ${
                            config.size === sz
                              ? 'bg-[#C084FC] text-[#060A1F] border-[#C084FC]'
                              : 'bg-[#060A1F] text-[#A7B0D6] border-[#232E66] hover:text-[#F3F1FF]'
                          }`}
                        >
                          {sz}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={onOpenSizeGuide}
                      className="px-2.5 min-h-[36px] text-[11px] font-semibold text-[#C084FC] bg-[#060A1F] border border-[#232E66] hover:border-[#A855F7] rounded-lg inline-flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      <Ruler className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">{tr('Fit Chart')}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* SHEET 3: PLACEMENT, PRINT ZONES & EXPORT */}
              {activeSheet === 'adjust' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 overflow-x-auto">
                      <span className="text-xs text-[#A7B0D6] mr-1">{tr('Zone')}:</span>
                      {printableSides.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => handleSelectSide(s)}
                          className={`px-2.5 min-h-[34px] text-xs font-semibold rounded-lg border shrink-0 cursor-pointer ${
                            config.activeSide === s
                              ? 'bg-[#C084FC] text-[#060A1F] border-[#C084FC]'
                              : 'bg-[#060A1F] text-[#E2DDFF] border-[#232E66] hover:border-[#A855F7]'
                          }`}
                        >
                          {localizeSideLabel(s, locale)}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Quick Printable Zone Presets + Nudge Controls + Undo/Redo */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#232E66]">
                    <div className="flex flex-wrap items-center gap-1">
                      <span className="text-[11px] font-semibold text-[#A7B0D6] mr-1">
                        {tr('Preset')}:
                      </span>
                      {DESIGN_ZONE_PRESETS.filter((p) =>
                        printableSides.includes(p.side),
                      ).map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => handleApplyZonePreset(preset)}
                          className="px-2 min-h-[28px] text-[10.5px] font-medium rounded-md border border-[#232E66] bg-[#060A1F] text-[#E2DDFF] hover:border-[#2563EB] hover:text-white cursor-pointer transition-colors"
                        >
                          {tr(preset.label)}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleUndo}
                        disabled={undoStack.length === 0}
                        title={tr('Undo layer change')}
                        aria-label={tr('Undo')}
                        className="h-9 px-2.5 flex items-center justify-center gap-1 rounded-lg border border-[#232E66] bg-[#060A1F] text-xs font-semibold text-[#E2DDFF] disabled:opacity-35 hover:border-[#60A5FA] cursor-pointer disabled:cursor-not-allowed"
                      >
                        <Undo2 className="w-4 h-4" />
                        <span className="hidden sm:inline">{tr('Undo')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleRedo}
                        disabled={redoStack.length === 0}
                        title={tr('Redo layer change')}
                        aria-label={tr('Redo')}
                        className="h-9 px-2.5 flex items-center justify-center gap-1 rounded-lg border border-[#232E66] bg-[#060A1F] text-xs font-semibold text-[#E2DDFF] disabled:opacity-35 hover:border-[#60A5FA] cursor-pointer disabled:cursor-not-allowed"
                      >
                        <Redo2 className="w-4 h-4" />
                        <span className="hidden sm:inline">{tr('Redo')}</span>
                      </button>
                      {selectedLayer && (
                        <div className="flex items-center gap-0.5 ml-1 pl-1.5 border-l border-[#232E66]">
                          <button
                            type="button"
                            onClick={() => handleNudgeLayer(-0.04, 0)}
                            aria-label={tr('Nudge left')}
                            className="h-7 w-7 flex items-center justify-center rounded-md border border-[#232E66] bg-[#060A1F] hover:border-[#2563EB] cursor-pointer"
                          >
                            <ArrowLeft className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleNudgeLayer(0, 0.04)}
                            aria-label={tr('Nudge up')}
                            className="h-7 w-7 flex items-center justify-center rounded-md border border-[#232E66] bg-[#060A1F] hover:border-[#2563EB] cursor-pointer"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleNudgeLayer(0, -0.04)}
                            aria-label={tr('Nudge down')}
                            className="h-7 w-7 flex items-center justify-center rounded-md border border-[#232E66] bg-[#060A1F] hover:border-[#2563EB] cursor-pointer"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleNudgeLayer(0.04, 0)}
                            aria-label={tr('Nudge right')}
                            className="h-7 w-7 flex items-center justify-center rounded-md border border-[#232E66] bg-[#060A1F] hover:border-[#2563EB] cursor-pointer"
                          >
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center p-0.5 bg-[#060A1F] border border-[#232E66] rounded-xl">
                      <button
                        type="button"
                        onClick={() => setInteractionMode('rotate')}
                        className={`px-3.5 min-h-[40px] text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer ${
                          interactionMode === 'rotate'
                            ? 'bg-[#121A44] text-white'
                            : 'text-[#A7B0D6] hover:text-[#F3F1FF]'
                        }`}
                      >
                        <RotateCw className="w-4 h-4" />
                        {tr('Rotate 3D')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setInteractionMode('move')}
                        className={`px-3.5 min-h-[40px] text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer ${
                          interactionMode === 'move'
                            ? 'bg-[#9333EA] text-white'
                            : 'text-[#A7B0D6] hover:text-[#F3F1FF]'
                        }`}
                      >
                        <Move className="w-4 h-4" />
                        {tr('Drag Art')}
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setShowHandles((v) => !v)}
                        className={`px-3 min-h-[38px] text-xs font-semibold rounded-lg border inline-flex items-center gap-1.5 cursor-pointer ${
                          showHandles
                            ? 'bg-[#121A44] text-[#F3F1FF] border-[#A855F7]/70'
                            : 'bg-[#060A1F] text-[#A7B0D6] border-[#232E66]'
                        }`}
                      >
                        {showHandles ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                        {showHandles ? tr('Box On') : tr('Box Off')}
                      </button>

                      <button
                        type="button"
                        onClick={() => setAutoSpin((v) => !v)}
                        className={`px-3 min-h-[38px] text-xs font-semibold rounded-lg border inline-flex items-center gap-1.5 cursor-pointer ${
                          autoSpin
                            ? 'bg-[#9333EA] text-white border-[#A855F7]'
                            : 'bg-[#060A1F] text-[#E2DDFF] border-[#232E66]'
                        }`}
                      >
                        <Rotate3d className="w-4 h-4" />
                        {autoSpin ? tr('Spinning') : tr('Spin')}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (!clothPhysicsEnabled) setClothPhysicsEnabled(true);
                          clothPhysics.triggerShake(1.3);
                        }}
                        className="px-3 min-h-[38px] text-xs font-semibold text-[#C084FC] bg-[#060A1F] border border-[#232E66] hover:border-[#A855F7] rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Waves className="w-4 h-4" />
                        {tr('Shake')}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setAutoSpin(false);
                          viewportRef.current?.resetCamera();
                        }}
                        aria-label={tr('Reset 3D view')}
                        className="p-2 min-h-[38px] min-w-[38px] flex items-center justify-center text-[#E2DDFF] bg-[#060A1F] border border-[#232E66] rounded-lg cursor-pointer hover:border-[#A855F7]"
                      >
                        <RotateCcw className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={handleExportPng}
                        aria-label={tr('Download PNG')}
                        className="p-2 min-h-[38px] min-w-[38px] flex items-center justify-center text-[#E2DDFF] bg-[#060A1F] border border-[#232E66] rounded-lg cursor-pointer hover:border-[#A855F7]"
                      >
                        <Download className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {selectedLayer ? (
                    <div className="space-y-2.5 pt-1 border-t border-[#232E66]">
                      {(() => {
                        const layerKind = inferLayerKind(selectedLayer);
                        const isKit = isKitTextKind(layerKind);
                        const activeTier = resolveEffectiveLayerTier(selectedLayer);
                        const tiers: LayerSizeTier[] = isKit
                          ? ['small', 'medium', 'large']
                          : ['small', 'medium', 'large', 'xlarge'];
                        return (
                          <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-[11px] font-semibold text-[#A7B0D6]">
                                {layerKind === 'jersey_number'
                                  ? tr('Number Size')
                                  : layerKind === 'jersey_club_country'
                                    ? tr('Club Crest Size')
                                    : isKit
                                      ? tr('Name Size')
                                      : tr('Design Size')}
                                :
                              </span>
                              {tiers.map((tier) => {
                                const isActive = activeTier === tier;
                                const tierLabel = isKit
                                  ? NAME_TIER_LABELS[tier as NameSizeTier]
                                  : DESIGN_TIER_LABELS[tier as DesignSizeTier];
                                const tierPrice = isKit
                                  ? resolvedCustomPricing.nameTierPrices[tier as NameSizeTier]
                                  : resolvedCustomPricing.designTierPrices[tier as DesignSizeTier];
                                return (
                                  <button
                                    key={tier}
                                    type="button"
                                    onClick={() =>
                                      updateSelectedLayer({
                                        sizeTier: tier,
                                        scale: getPresetScaleForTier(tier, layerKind),
                                      })
                                    }
                                    className={`px-2.5 min-h-[30px] text-[11px] font-semibold rounded-lg border cursor-pointer transition-colors ${
                                      isActive
                                        ? 'bg-[#C084FC] text-[#060A1F] border-[#C084FC]'
                                        : 'bg-[#060A1F] text-[#E2DDFF] border-[#232E66] hover:border-[#A855F7]'
                                    }`}
                                  >
                                    {tr(tierLabel)} (+{money(tierPrice)})
                                  </button>
                                );
                              })}
                            </div>
                            <span className="text-[10px] font-mono-tabular text-emerald-400">
                              {tr('Move / Rotate')}: {money(0)}
                            </span>
                          </div>
                        );
                      })()}

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-3 gap-y-2">
                        <label className="flex items-center gap-2 text-xs text-[#A7B0D6]">
                          <span className="w-7">X</span>
                          <input
                            type="range"
                            min={-1.05}
                            max={1.05}
                            step={0.01}
                            value={selectedLayer.x}
                            onChange={(e) =>
                              updateSelectedLayer({ x: parseFloat(e.target.value) })
                            }
                            className="ascent-slider flex-1"
                          />
                        </label>
                        <label className="flex items-center gap-2 text-xs text-[#A7B0D6]">
                          <span className="w-7">Y</span>
                          <input
                            type="range"
                            min={-1.05}
                            max={1.05}
                            step={0.01}
                            value={selectedLayer.y}
                            onChange={(e) =>
                              updateSelectedLayer({ y: parseFloat(e.target.value) })
                            }
                            className="ascent-slider flex-1"
                          />
                        </label>
                        <label className="flex items-center gap-2 text-xs text-[#A7B0D6]">
                          <span className="w-7">{tr('Size')}</span>
                          <input
                            type="range"
                            min={0.25}
                            max={1.65}
                            step={0.02}
                            value={selectedLayer.scale}
                            onChange={(e) =>
                              updateSelectedLayer({ scale: parseFloat(e.target.value) })
                            }
                            className="ascent-slider flex-1"
                          />
                        </label>
                        <label className="flex items-center gap-2 text-xs text-[#A7B0D6]">
                          <span className="w-7">{tr('Rot')}</span>
                          <input
                            type="range"
                            min={-180}
                            max={180}
                            step={1}
                            value={selectedLayer.rotation}
                            onChange={(e) =>
                              updateSelectedLayer({
                                rotation: parseInt(e.target.value, 10),
                              })
                            }
                            className="ascent-slider flex-1"
                          />
                        </label>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] text-[#A7B0D6] truncate">
                          {selectedLayer.kind === 'jersey_number'
                            ? `${tr('Number')} #${selectedLayer.customText || selectedLayer.label || '10'}`
                            : selectedLayer.kind === 'jersey_club_country'
                              ? `${tr('Club / Country')} "${selectedLayer.customText || selectedLayer.label || tr('Club')}"`
                              : selectedLayer.kind === 'custom_name'
                                ? `${tr('Name')} "${selectedLayer.customText || selectedLayer.label || tr('Text')}"`
                                : selectedLayer.label || formatDesignLabel(activeDesignMeta)}{' '}
                          ({Math.round(selectedLayer.scale * 100)}% ·{' '}
                          {Math.round(selectedLayer.rotation)}° · +
                          {money(
                            getLayerPrice(
                              inferLayerKind(selectedLayer),
                              resolveEffectiveLayerTier(selectedLayer),
                              resolvedCustomPricing,
                            ),
                          )}
                          )
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          {!isJerseyKitOnly && (
                            <button
                              type="button"
                              onClick={() =>
                                updateSelectedLayer({
                                  removeBg: selectedLayer.removeBg === false,
                                  bgMode: selectedLayer.bgMode ?? 'edge',
                                  bgTolerance: selectedLayer.bgTolerance ?? 42,
                                })
                              }
                              className={`px-2.5 min-h-[34px] text-xs font-semibold rounded-lg border inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                                selectedLayer.removeBg !== false
                                  ? 'bg-[#9333EA] text-white border-[#A855F7]'
                                  : 'bg-[#060A1F] text-[#C084FC] border-[#A855F7]/50 hover:border-[#A855F7]'
                              }`}
                            >
                              <Eraser className="w-3.5 h-3.5" />
                              {selectedLayer.removeBg !== false ? tr('BG Cutout ✓') : tr('Remove BG')}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => updateSelectedLayer({ x: 0, y: 0.1, rotation: 0 })}
                            className="px-3 min-h-[38px] text-xs font-semibold bg-[#060A1F] border border-[#232E66] rounded-lg inline-flex items-center gap-1.5 cursor-pointer hover:border-[#A855F7]"
                          >
                            <Crosshair className="w-3.5 h-3.5 text-[#C084FC]" />
                            {tr('Center')}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDuplicateLayer()}
                            disabled={config.layers.length >= MAX_STUDIO_LAYERS}
                            className="px-3 min-h-[38px] text-xs font-semibold bg-[#060A1F] border border-[#232E66] rounded-lg inline-flex items-center gap-1.5 cursor-pointer hover:border-[#60A5FA] disabled:opacity-40"
                          >
                            <Copy className="w-3.5 h-3.5 text-[#60A5FA]" />
                            {tr('Duplicate')}
                          </button>
                          <button
                            type="button"
                            onClick={handleMirrorToOppositeSide}
                            className="px-3 min-h-[38px] text-xs font-semibold bg-[#060A1F] border border-[#232E66] rounded-lg inline-flex items-center gap-1.5 cursor-pointer hover:border-[#A855F7]"
                          >
                            <FlipHorizontal2 className="w-3.5 h-3.5 text-[#C084FC]" />
                            {tr('Mirror Side')}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteLayer(selectedLayer.id)}
                            aria-label={tr('Delete selected design')}
                            className="px-3 min-h-[38px] text-xs font-semibold text-red-400 bg-[#060A1F] border border-[#232E66] rounded-lg cursor-pointer hover:border-red-500 inline-flex items-center gap-1.5"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            {tr('Delete')}
                          </button>
                        </div>
                      </div>

                      {/* Print Technique, Opacity, Grid Snap, Guides & Live Physical mm / DPI Readout */}
                      <div className="mt-2 pt-2 border-t border-[#232E66]/70 grid gap-2 sm:grid-cols-2 lg:grid-cols-4 items-center">
                        <label className="text-[11px] text-[#A7B0D6] flex items-center gap-1.5 min-w-0">
                          <span className="shrink-0">{tr('Print')}:</span>
                          <select
                            value={(config.printTechnique as PrintTechniqueId) || 'dtg'}
                            onChange={(e) =>
                              onChangeConfig((prev) => ({
                                ...prev,
                                printTechnique: e.target.value as PrintTechniqueId,
                              }))
                            }
                            aria-label={tr('Print technique')}
                            className="h-8 flex-1 min-w-0 rounded-lg border border-[#232E66] bg-[#060A1F] px-2 text-[11px] text-[#F3F1FF] focus:border-[#60A5FA] focus:outline-none"
                          >
                            {PRINT_TECHNIQUES.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.shortLabel}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="text-[11px] text-[#A7B0D6] flex items-center gap-2 min-w-0">
                          <span className="shrink-0">{tr('Opacity')}</span>
                          <input
                            type="range"
                            min={10}
                            max={100}
                            step={5}
                            value={Math.round(((selectedLayer.opacity ?? 1) * 100))}
                            onChange={(e) =>
                              updateSelectedLayer({ opacity: Number(e.target.value) / 100 })
                            }
                            aria-label={tr('Layer opacity')}
                            className="flex-1 min-w-[60px] accent-[#60A5FA]"
                          />
                          <span className="tabular-nums text-[10px] text-[#E2DDFF] w-8 text-end">
                            {Math.round(((selectedLayer.opacity ?? 1) * 100))}%
                          </span>
                        </label>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSnapToGrid((v) => !v)}
                            className={`h-9 px-3 rounded-lg border text-xs font-semibold whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                              snapToGrid
                                ? 'bg-[#2563EB] text-white border-[#60A5FA]'
                                : 'bg-[#060A1F] text-[#A7B0D6] border-[#232E66] hover:border-[#60A5FA]'
                            }`}
                          >
                            <Magnet className="w-3.5 h-3.5" />
                            <span>{tr('Snap')} {snapToGrid ? 'On' : 'Off'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowGuides((v) => !v)}
                            className={`h-9 px-3 rounded-lg border text-xs font-semibold whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                              showGuides
                                ? 'bg-[#9333EA] text-white border-[#C084FC]'
                                : 'bg-[#060A1F] text-[#A7B0D6] border-[#232E66] hover:border-[#A855F7]'
                            }`}
                          >
                            <LayoutGrid className="w-3.5 h-3.5" />
                            <span>{tr('Guides')}</span>
                          </button>
                        </div>
                        <div className="text-[10.5px] text-[#94A3B8] tabular-nums truncate">
                          {(() => {
                            const zones = defaultPrintZonesForGarment(config.garment);
                            const zone = zones.find((z) => z.side === selectedLayer.side) ?? zones[0];
                            const phys = normalizedToPhysicalPlacement(
                              zone,
                              {
                                x: selectedLayer.x,
                                y: selectedLayer.y,
                                scale: selectedLayer.scale,
                                rotation: selectedLayer.rotation,
                              },
                              config.size,
                            );
                            const tech = getPrintTechnique(config.printTechnique);
                            const warn = phys.widthMm > zone.widthMm * 0.98 || phys.heightMm > zone.heightMm * 0.98;
                            return (
                              <span className={warn ? 'text-amber-300' : 'text-[#94A3B8]'}>
                                {Math.round(phys.widthMm)}×{Math.round(phys.heightMm)} {tr('mm')} · {tech.shortLabel}
                                {warn ? ` · ${tr('Edge Alert')}` : ''}
                              </span>
                            );
                          })()}
                        </div>
                      </div>

                      {!isJerseyKitOnly && selectedLayer.removeBg !== false && (
                        <div className="p-2.5 rounded-xl bg-[#060A1F] border border-[#232E66] flex flex-wrap items-center justify-between gap-2.5">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[11px] font-semibold text-[#C084FC]">
                              {tr('BG Cut Mode')}:
                            </span>
                            {(
                              [
                                { id: 'edge', label: 'Smart Edge' },
                                { id: 'white', label: 'White' },
                                { id: 'dark', label: 'Dark' },
                              ] as { id: BgRemovalMode; label: string }[]
                            ).map((m) => (
                              <button
                                key={m.id}
                                type="button"
                                onClick={() => updateSelectedLayer({ bgMode: m.id })}
                                className={`px-2 min-h-[28px] text-[11px] font-semibold rounded-md cursor-pointer ${
                                  (selectedLayer.bgMode ?? 'edge') === m.id
                                    ? 'bg-[#9333EA] text-white'
                                    : 'text-[#A7B0D6] hover:text-[#F3F1FF] bg-[#121A44]'
                                }`}
                              >
                                {tr(m.label)}
                              </button>
                            ))}
                          </div>

                          <label className="flex items-center gap-2 text-[11px] text-[#A7B0D6]">
                            <span>{tr('Edge Trim')}</span>
                            <input
                              type="range"
                              min={15}
                              max={85}
                              step={1}
                              value={selectedLayer.bgTolerance ?? 42}
                              onChange={(e) =>
                                updateSelectedLayer({
                                  bgTolerance: parseInt(e.target.value, 10),
                                })
                              }
                              className="ascent-slider w-24"
                            />
                            <span className="font-mono-tabular w-6 text-right text-[#F3F1FF]">
                              {selectedLayer.bgTolerance ?? 42}
                            </span>
                          </label>
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="text-xs text-[#A7B0D6]">
                      {isJerseyKitOnly
                        ? tr('Open Kit Setup to add Player Name, Jersey Number, or Club / Country on {side}.', {
                            side: localizeSideLabel(config.activeSide, locale),
                          })
                        : tr('Tap any design on the 3D surface or open Designs to add graphics or photos on {side}.', {
                            side: localizeSideLabel(config.activeSide, locale),
                          })}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Optional Compact Popular Items Quick-Switch Shelf */}
        {!stripHidden && popularShelfOpen && (
          <div className="fixed md:absolute left-2 right-2 bottom-[136px] lg:bottom-[86px] z-20 rounded-2xl border border-[#232E66] bg-[#080F2B]/96 p-2.5 shadow-2xl">
            <div className="flex items-center justify-between mb-2 px-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#93C5FD]">
                {tr('Popular 3D Items — Quick Switch')}
              </span>
              <button
                type="button"
                onClick={() => setPopularShelfOpen(false)}
                aria-label={tr('Close popular items shelf')}
                className="p-1 text-[#A7B0D6] hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {GARMENT_CATALOG.slice(0, 18).map((item) => {
                const active = config.garment === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectProduct(item.id)}
                    className={`shrink-0 w-[86px] rounded-xl border p-1.5 text-center transition cursor-pointer ${
                      active
                        ? 'border-[#3B82F6] bg-[#121E52] shadow-[0_0_16px_rgba(37,99,235,0.35)]'
                        : 'border-[#232E66] bg-[#060A1F] hover:border-[#3B82F6]/60'
                    }`}
                  >
                    <ClothProductThumbnail
                      garment={item.id}
                      color={config.color}
                      className="w-full h-14 rounded-lg object-cover bg-[#0B1130]"
                    />
                    <span className="mt-1 block truncate text-[10px] font-semibold text-[#E2E8F0]">
                      {localizeGarmentLabel(item.id, locale, item.label)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* UNIFIED 9-ACTION BOTTOM TOOLBAR */}
        {!stripHidden ? (
          <nav
            aria-label={tr('Studio dock')}
            data-testid="studio-unified-toolbar"
            className="fixed md:absolute left-2 right-2 lg:left-1/2 lg:right-auto lg:-translate-x-1/2 lg:w-auto bottom-2.5 z-20 flex justify-center pointer-events-none"
          >
            <div className="pointer-events-auto w-full lg:w-auto bg-[#060A1F]/96 border border-[#232E66] rounded-2xl shadow-2xl p-1.5 grid grid-cols-5 lg:flex lg:items-center gap-1 sm:gap-1.5">
              {/* 1. Add Design (primary, bigger) */}
              <button
                type="button"
                data-testid="dock-add-design"
                onClick={() => {
                  setPopularShelfOpen(false);
                  setActiveSheet(null);
                  setAddDesignModalTab('library');
                  setAddDesignModalOpen(true);
                }}
                className="col-span-2 lg:col-span-1 px-3 sm:px-4 min-h-[48px] sm:min-h-[52px] text-xs font-bold rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer shadow-[0_0_22px_rgba(37,99,235,0.45)] transition-all"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span>{tr('Add Design')}</span>
              </button>

              {/* 2. My Designs */}
              <button
                type="button"
                data-testid="dock-my-designs"
                onClick={() => {
                  setPopularShelfOpen(false);
                  if (activeSheet === 'designs' && designPickerTab === 'my_designs') {
                    setActiveSheet(null);
                  } else {
                    setDesignPickerTab('my_designs');
                    setActiveSheet('designs');
                  }
                }}
                className={`col-span-1 px-1.5 sm:px-3.5 min-h-[48px] sm:min-h-[50px] text-[10px] sm:text-xs font-semibold rounded-xl flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 leading-tight whitespace-nowrap cursor-pointer transition-colors ${
                  activeSheet === 'designs' && designPickerTab === 'my_designs'
                    ? 'bg-[#9333EA] text-white shadow-[0_0_18px_rgba(147,51,234,0.4)]'
                    : 'bg-[#10183D] text-[#F3F1FF] border border-[#232E66] hover:border-[#A855F7]'
                }`}
              >
                <FolderHeart className="w-4 h-4 text-[#C084FC] shrink-0" />
                <span className="truncate max-w-full">{tr('My Designs')}</span>
              </button>

              {/* 3. Design Library */}
              <button
                type="button"
                data-testid="dock-design-library"
                onClick={() => {
                  setPopularShelfOpen(false);
                  if (activeSheet === 'designs' && designPickerTab === 'library') {
                    setActiveSheet(null);
                  } else {
                    setDesignPickerTab('library');
                    setActiveSheet('designs');
                  }
                }}
                className={`col-span-1 px-1.5 sm:px-3.5 min-h-[48px] sm:min-h-[50px] text-[10px] sm:text-xs font-semibold rounded-xl flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 leading-tight whitespace-nowrap cursor-pointer transition-colors ${
                  activeSheet === 'designs' && designPickerTab === 'library'
                    ? 'bg-[#2563EB] text-white'
                    : 'bg-[#10183D] text-[#F3F1FF] border border-[#232E66] hover:border-[#60A5FA]'
                }`}
              >
                <Library className="w-4 h-4 text-[#60A5FA] shrink-0" />
                <span className="truncate max-w-full">
                  {isJerseyKitOnly ? t.studioTabJersey : tr('Design Library')}
                </span>
              </button>

              {/* 4. Layers */}
              <button
                type="button"
                data-testid="dock-layers"
                onClick={() => {
                  setPopularShelfOpen(false);
                  toggleSheet('layers');
                }}
                className={`col-span-1 px-1.5 sm:px-3.5 min-h-[48px] sm:min-h-[50px] text-[10px] sm:text-xs font-semibold rounded-xl flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 leading-tight whitespace-nowrap cursor-pointer transition-colors ${
                  activeSheet === 'layers'
                    ? 'bg-[#2563EB] text-white'
                    : 'bg-[#10183D] text-[#F3F1FF] border border-[#232E66] hover:border-[#60A5FA]'
                }`}
              >
                <div className="inline-flex items-center gap-1">
                  <Layers className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#93C5FD] shrink-0" />
                  <span className="font-mono-tabular text-[9.5px] sm:text-[10px] px-1 rounded bg-[#060A1F] text-[#C084FC]">
                    {config.layers.length}/{MAX_STUDIO_LAYERS}
                  </span>
                </div>
                <span className="sm:order-first">{tr('Layers')}</span>
              </button>

              {/* 5. Undo */}
              <button
                type="button"
                data-testid="dock-undo"
                disabled={undoStack.length === 0}
                onClick={handleUndo}
                className="col-span-1 px-1.5 sm:px-3 min-h-[46px] sm:min-h-[48px] text-[10px] sm:text-xs font-semibold rounded-xl bg-[#0B1130] border border-[#232E66] text-[#F3F1FF] hover:border-[#60A5FA] disabled:opacity-35 flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 leading-tight whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
              >
                <Undo2 className="w-4 h-4 shrink-0" />
                <span>{tr('Undo')}</span>
              </button>

              {/* 6. Redo */}
              <button
                type="button"
                data-testid="dock-redo"
                disabled={redoStack.length === 0}
                onClick={handleRedo}
                className="col-span-1 px-1.5 sm:px-3 min-h-[46px] sm:min-h-[48px] text-[10px] sm:text-xs font-semibold rounded-xl bg-[#0B1130] border border-[#232E66] text-[#F3F1FF] hover:border-[#60A5FA] disabled:opacity-35 flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 leading-tight whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
              >
                <Redo2 className="w-4 h-4 shrink-0" />
                <span>{tr('Redo')}</span>
              </button>

              {/* 7. Delete Selected */}
              <button
                type="button"
                data-testid="dock-delete-selected"
                disabled={!selectedLayer}
                onClick={() => selectedLayer && handleDeleteLayer(selectedLayer.id)}
                className="col-span-1 px-1.5 sm:px-3 min-h-[46px] sm:min-h-[48px] text-[10px] sm:text-xs font-semibold rounded-xl bg-[#0B1130] border border-[#232E66] text-red-300 hover:border-red-500 disabled:opacity-35 flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 leading-tight whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
              >
                <Trash2 className="w-4 h-4 shrink-0" />
                <span className="hidden xl:inline">{tr('Delete Selected')}</span>
                <span className="xl:hidden">{tr('Delete')}</span>
              </button>

              {/* 8. Save Design */}
              <button
                type="button"
                data-testid="dock-save-design"
                onClick={() => {
                  setActiveSheet(null);
                  onOpenLooksModal(viewportRef.current?.captureSnapshot() || '');
                }}
                className="col-span-1 px-2 sm:px-4 min-h-[46px] sm:min-h-[50px] text-[10px] sm:text-xs font-bold rounded-xl bg-[#7C3AED] hover:bg-[#9333EA] text-white flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 leading-tight whitespace-nowrap cursor-pointer shadow-[0_0_16px_rgba(124,58,237,0.35)]"
              >
                <BookmarkPlus className="w-4 h-4 shrink-0" />
                <span className="truncate max-w-full">{tr('Save Design')}</span>
              </button>

              {/* 9. Preview */}
              <button
                type="button"
                data-testid="dock-preview"
                onClick={() => {
                  setActiveSheet(null);
                  setPopularShelfOpen(false);
                  setShowHandles(false);
                  setStripHidden(true);
                }}
                className="col-span-1 px-1.5 sm:px-3.5 min-h-[46px] sm:min-h-[50px] text-[10px] sm:text-xs font-semibold rounded-xl bg-[#10183D] border border-[#232E66] hover:border-[#60A5FA] text-[#F3F1FF] flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 leading-tight whitespace-nowrap cursor-pointer"
              >
                <Eye className="w-4 h-4 text-[#60A5FA] shrink-0" />
                <span>{tr('Preview')}</span>
              </button>
            </div>
          </nav>
        ) : (
          <button
            type="button"
            data-testid="exit-preview-btn"
            onClick={() => {
              setStripHidden(false);
              setShowHandles(true);
            }}
            className="fixed md:absolute left-1/2 -translate-x-1/2 bottom-3 z-20 px-5 min-h-[48px] bg-[#0B1130] border border-[#3B82F6]/60 hover:bg-[#121A44] rounded-xl text-sm font-bold text-[#F3F1FF] shadow-xl inline-flex items-center gap-2 cursor-pointer"
          >
            <EyeOff className="w-4 h-4 text-[#60A5FA]" />
            <span>{tr('Exit Preview')}</span>
          </button>
        )}
      </div>

      {/* Guided Add Design Selection + Preview Modal */}
      {addDesignModalOpen && (
        <StudioAddDesignModal
          open={addDesignModalOpen}
          initialTab={addDesignModalTab}
          locale={locale}
          color={config.color}
          activeSide={config.activeSide}
          printableSides={printableSides}
          currentLayerCount={config.layers.length}
          libraryDesigns={colorEditionDesigns}
          uploadedDesigns={uploadedDesigns}
          isCloudSignedIn={isCloudSignedIn}
          uploadProgress={uploadProgress}
          uploadBusy={uploadBusy}
          uploadError={uploadError}
          pendingUploadPreview={pendingUploadPreview}
          rawUploadPreview={rawUploadPreview}
          customDesignName={customDesignName}
          removeUploadBg={removeUploadBg}
          uploadBgMode={uploadBgMode}
          uploadBgTolerance={uploadBgTolerance}
          onClose={() => setAddDesignModalOpen(false)}
          onOpenSignIn={onOpenSignIn ?? (() => onOpenAccountModal('profile'))}
          onPickGalleryFile={handlePickGalleryFile}
          onClearPendingUpload={handleClearPendingUpload}
          onChangeCustomName={setCustomDesignName}
          onToggleRemoveUploadBg={handleToggleRemoveUploadBg}
          onChangeUploadBgMode={handleChangeUploadBgMode}
          onChangeUploadBgTolerance={handleChangeUploadBgTolerance}
          onConfirmAddLibrary={(designId, side) => {
            handleSelectDesign(designId, side, true);
          }}
          onConfirmAddUploaded={(rec, side) => {
            handleSelectUploadedDesign(rec, side);
          }}
          onConfirmAddNewUpload={(side) => handleApplyGalleryUpload(side)}
          onRenameUploaded={handleRenameUploadedDesign}
          onDeleteUploaded={handleDeleteUploadedDesign}
        />
      )}

      {/* 360-Degree Quick Look Modal */}
      <QuickLookModal
        locale={locale}
        money={money}
        open={quickLookOpen}
        config={config}
        initialLightingMood={lightingMood}
        windMode={windMode}
        customizationPricing={resolvedCustomPricing}
        pricingBreakdown={pricingBreakdown}
        onClose={() => setQuickLookOpen(false)}
      />

      <StandardArModal
        open={arModalOpen}
        garment={config.garment}
        garmentLabel={garmentName}
        locale={locale}
        color={config.color}
        toneHex={config.fabricToneHex}
        glbUrl={activeModel3dUrl}
        onExportCustomizedGlb={async () => {
          if (!viewportRef.current) throw new Error('The 3D studio is not open.');
          return viewportRef.current.exportCustomizedGlb();
        }}
        onClose={() => setArModalOpen(false)}
        onOpenLiveBeta={() => {
          setArModalOpen(false);
          setLiveArBetaOpen(true);
        }}
      />

      <LiveBodyArBeta
        open={liveArBetaOpen}
        garment={config.garment}
        garmentLabel={garmentName}
        locale={locale}
        getGarment={async () => {
          if (!viewportRef.current) throw new Error('The 3D studio is not open.');
          return viewportRef.current.copyCustomizedGarment();
        }}
        onClose={() => setLiveArBetaOpen(false)}
      />

      <VirtualTryOnModal
        open={tryOnOpen}
        garment={config.garment}
        garmentLabel={garmentName}
        locale={locale}
        color={config.color}
        toneHex={config.fabricToneHex}
        getGarmentReferenceDataUrl={() => viewportRef.current?.captureSnapshot() ?? null}
        onClose={() => setTryOnOpen(false)}
      />

      <PrintProofModal
        money={money}
        open={printProofOpen}
        garment={config.garment}
        garmentLabel={garmentName}
        locale={locale}
        garmentColorHex={config.fabricToneHex || (config.color === 'white' ? '#F3F2EC' : '#15161A')}
        size={config.size}
        activeSide={config.activeSide}
        layers={config.layers}
        printTechnique={config.printTechnique as PrintTechniqueId | undefined}
        onTechniqueChange={(nextTech) =>
          onChangeConfig((prev) => ({ ...prev, printTechnique: nextTech }))
        }
        onClose={() => setPrintProofOpen(false)}
      />

      {/* Shopping Cart & Dual Checkout Drawer */}
      {cartDrawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-[#060A1F]/80">
          <div className="ascent-drawer-in w-full max-w-md bg-[#0B1130] text-[#F3F1FF] h-full border-l border-[#232E66] flex flex-col">
            <div className="px-4 sm:px-6 py-4 border-b border-[#232E66] flex items-center justify-between">
              <div>
                <h2 className="font-display text-lg font-bold">
                  {confirmedOrder
                    ? tr('Order Confirmed')
                    : checkoutMode
                      ? tr('Checkout · Cash on Delivery')
                      : tr('Your Shopping Cart')}
                </h2>
                <p className="text-xs text-[#A7B0D6]">
                  {confirmedOrder
                    ? `${confirmedOrder.orderNumber} · ${tr('Receipt & confirmation saved')}`
                    : `${cartCount === 1 && locale === 'en' ? '1 item' : tr('{n} items', { n: cartCount })} · ${tr('Total')} ${money(cartSubtotal)}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCartDrawerOpen(false);
                  setCheckoutMode(false);
                  if (confirmedOrder) {
                    setConfirmedOrder(null);
                    setWhatsappOrderNote('');
                  }
                }}
                className="p-2.5 min-w-[40px] min-h-[40px] flex items-center justify-center text-[#A7B0D6] hover:text-[#F3F1FF] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-6">
              {confirmedOrder ? (
                <div className="space-y-4 py-4">
                  <div className="p-4 bg-emerald-950/60 border border-emerald-700/70 rounded-xl text-emerald-100 space-y-1.5">
                    <div className="flex items-center gap-2 font-display font-bold text-base">
                      <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                      {tr('Cash Order Verified — WhatsApp Summary Ready')}
                    </div>
                    <p className="text-xs">
                      {tr('Order Number')}:{' '}
                      <strong className="font-mono-tabular">{confirmedOrder.orderNumber}</strong>
                    </p>
                    <p className="text-xs text-emerald-200/90">
                      {tr('Confirmation saved for {email} and the shop owner.', {
                        email: confirmedOrder.customerEmail,
                      })}
                    </p>
                  </div>

                  <div className="p-4 bg-[#060A1F] border border-[#232E66] rounded-xl space-y-3">
                    <p className="text-xs text-[#E2DDFF] leading-relaxed">
                      {tr('Your numbered order summary has been prepared for')}{' '}
                      <strong dir="ltr" className="inline-block font-mono-tabular text-[#C084FC]">
                        {OWNER_WHATSAPP_DISPLAY}
                      </strong>
                      .
                    </p>

                    <div>
                      <label
                        htmlFor="whatsapp-order-note"
                        className="block text-[11px] font-semibold text-[#C084FC] mb-1.5"
                      >
                        {tr('Custom Notes or Special Requests (included in WhatsApp summary)')}
                      </label>
                      <textarea
                        id="whatsapp-order-note"
                        rows={2}
                        maxLength={280}
                        value={whatsappOrderNote}
                        onChange={(e) => setWhatsappOrderNote(e.target.value)}
                        placeholder={tr('Add sizing preference, gift note, or delivery instructions...')}
                        className="w-full px-3 py-2 text-base sm:text-xs bg-[#0B1130] text-[#F3F1FF] placeholder:text-[#A7B0D6]/60 border border-[#232E66] rounded-lg focus:outline-none focus:border-[#A855F7] resize-none"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <a
                        href={buildWhatsAppOrderUrl(confirmedOrder, whatsappOrderNote)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[42px] px-3 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg inline-flex items-center justify-center gap-1.5"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span className="truncate">
                          {tr('Open WhatsApp')}
                        </span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>

                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(
                            buildWhatsAppOrderText(confirmedOrder, whatsappOrderNote),
                          );
                          setCopiedWhatsappMsg(true);
                          window.setTimeout(() => setCopiedWhatsappMsg(false), 1800);
                        }}
                        className="min-h-[42px] px-3 py-2 text-xs font-medium text-[#E2DDFF] bg-[#0B1130] border border-[#232E66] hover:border-[#A855F7] rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        {copiedWhatsappMsg ? tr('Order Text Copied ✓') : tr('Copy Order Text')}
                      </button>
                    </div>
                  </div>

                  <div className="bg-[#060A1F] border border-[#232E66] rounded-xl p-4 space-y-2 text-xs">
                    <div className="flex justify-between">
                      <span className="text-[#A7B0D6]">{tr('Recipient')}</span>
                      <span className="font-semibold">{confirmedOrder.customerName}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#A7B0D6]">{tr('Phone')}</span>
                      <span className="font-semibold font-mono-tabular">
                        <bdi dir="ltr">{confirmedOrder.phone}</bdi>
                        {confirmedOrder.phoneVerified ? ` (${tr('Verified ✓')})` : ''}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#A7B0D6]">{tr('Delivery Address')}</span>
                      <span className="font-semibold text-right">
                        {confirmedOrder.shippingAddress}, {confirmedOrder.city}
                      </span>
                    </div>
                    {confirmedOrder.basePriceTotal !== undefined && (
                      <div className="pt-2 border-t border-[#232E66] space-y-1 font-mono-tabular text-[11px]">
                        <div className="flex justify-between text-[#A7B0D6]">
                          <span className="font-sans">{tr('Base Clothing Total')}</span>
                          <span>{orderMoney(confirmedOrder.basePriceTotal)}</span>
                        </div>
                        <div className="flex justify-between text-[#A7B0D6]">
                          <span className="font-sans">{tr('Design Charges')}</span>
                          <span>+{orderMoney(confirmedOrder.designsTotal ?? 0)}</span>
                        </div>
                        <div className="flex justify-between text-[#A7B0D6]">
                          <span className="font-sans">{tr('Custom Name Charges')}</span>
                          <span>+{orderMoney(confirmedOrder.namesTotal ?? 0)}</span>
                        </div>
                        {confirmedOrder.promoCode && confirmedOrder.discountAmount ? (
                          <div className="flex justify-between text-emerald-400">
                            <span className="font-sans">{tr('Promo')} ({confirmedOrder.promoCode})</span>
                            <span>-{orderMoney(confirmedOrder.discountAmount)}</span>
                          </div>
                        ) : null}
                      </div>
                    )}
                    <div className="flex justify-between text-[11px] text-[#A7B0D6]">
                      <span>{tr('Shipping & tax')}</span>
                      <span className="font-mono-tabular">
                        +{orderMoney((confirmedOrder.shippingUsd ?? 0) + (confirmedOrder.taxUsd ?? 0))}
                      </span>
                    </div>
                    <div className="flex justify-between pt-2 border-t border-[#232E66] text-sm font-bold">
                      <span>{tr('Total Due on Delivery')}</span>
                      <span className="font-mono-tabular text-[#C084FC]">
                        {orderMoney(confirmedOrder.totalAmount)}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setConfirmedOrder(null);
                      setWhatsappOrderNote('');
                      setCartDrawerOpen(false);
                    }}
                    className="w-full py-3 text-sm font-semibold bg-[#9333EA] text-white rounded-lg hover:bg-[#A855F7] cursor-pointer"
                  >
                    {tr('Continue Designing')}
                  </button>
                </div>
              ) : checkoutMode ? (
                <form onSubmit={handleCheckoutSubmit} className="space-y-4">
                  {checkoutError && (
                    <div className="p-3 bg-red-950/60 border border-red-800/70 text-red-300 text-xs rounded-lg">
                      {checkoutError}
                    </div>
                  )}

                  <div className="p-3 bg-[#060A1F] border border-[#232E66] rounded-xl text-xs text-[#E2DDFF] leading-relaxed">
                    {tr(
                      'Pay cash when your order arrives. Enter your real phone number below. Once confirmed, WhatsApp ({phone}) opens with your order details ready to send.',
                      { phone: `\u2066${OWNER_WHATSAPP_DISPLAY}\u2069` },
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#E2DDFF] mb-1">
                      {tr('Full Name')}
                    </label>
                    <input
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Alex Mercer"
                      className="w-full px-3.5 py-2.5 text-base sm:text-sm bg-[#060A1F] text-[#F3F1FF] border border-[#232E66] rounded-lg focus:outline-none focus:border-[#A855F7]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#E2DDFF] mb-1">
                      {tr('Email (for order receipt)')}
                    </label>
                    <input
                      type="email"
                      required
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full px-3.5 py-2.5 text-base sm:text-sm bg-[#060A1F] text-[#F3F1FF] border border-[#232E66] rounded-lg focus:outline-none focus:border-[#A855F7]"
                    />
                  </div>

                  <div className="p-3.5 bg-[#060A1F] border border-[#232E66] rounded-lg space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold text-[#E2DDFF]">
                        {tr('Real Phone Number (Required)')}
                      </label>
                      {phoneVerified && !phoneError && (
                        <span className="text-[11px] font-semibold text-emerald-400 inline-flex items-center gap-1">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          {tr('Valid Number')}
                        </span>
                      )}
                    </div>

                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => {
                        setPhone(e.target.value);
                        setPhoneVerified(false);
                        setPhoneError(null);
                        setPhoneFeedback(null);
                        setCheckoutError(null);
                      }}
                      onBlur={() => {
                        if (!phone.trim()) return;
                        const check = validatePhoneNumber(phone);
                        if (!check.valid) {
                          setPhoneVerified(false);
                          setPhoneFeedback(null);
                          setPhoneError(check.error || tr('The phone number does not exist.'));
                        } else {
                          setPhoneVerified(true);
                          setPhoneError(null);
                          setPhone(check.formatted || check.normalized);
                          setPhoneFeedback(tr('Real phone confirmed: {v}', { v: `\u2066${check.formatted || check.normalized}\u2069` }));
                        }
                      }}
                      placeholder="+964 750 829 2450"
                      className="w-full px-3 py-2 text-base sm:text-sm bg-[#0B1130] text-[#F3F1FF] border border-[#232E66] rounded-lg focus:outline-none focus:border-[#A855F7]"
                    />

                    {phoneError && (
                      <p className="text-xs text-red-400 font-medium">{phoneError}</p>
                    )}

                    {phoneFeedback && !phoneError && (
                      <p className="text-xs text-emerald-400">{phoneFeedback}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#E2DDFF] mb-1">
                      {t.shippingAddress}
                    </label>
                    <input
                      type="text"
                      required
                      value={shippingAddress}
                      onChange={(e) => setShippingAddress(e.target.value)}
                      placeholder={t.shippingAddress}
                      className="w-full px-3.5 py-2.5 text-base sm:text-sm bg-[#060A1F] text-[#F3F1FF] border border-[#232E66] rounded-lg focus:outline-none focus:border-[#A855F7]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#E2DDFF] mb-1">
                      {country === 'IQ' ? t.governorateLabel : t.cityLabel}
                    </label>
                    {country === 'IQ' ? (
                      <select
                        required
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-base sm:text-sm bg-[#060A1F] text-[#F3F1FF] border border-[#232E66] rounded-lg focus:outline-none focus:border-[#A855F7]"
                      >
                        <option value="">{t.selectGovernorate}</option>
                        {IRAQ_GOVERNORATES.map((gov) => (
                          <option key={gov.id} value={gov.nameEn}>
                            {getIraqGovernorateLabel(gov, locale)}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="text"
                        required
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder={t.cityLabel}
                        className="w-full px-3.5 py-2.5 text-base sm:text-sm bg-[#060A1F] text-[#F3F1FF] border border-[#232E66] rounded-lg focus:outline-none focus:border-[#A855F7]"
                      />
                    )}
                    {delivery.estimatedDelivery && (
                      <p className="mt-1 text-[11px] text-[#A7B0D6]">
                        {t.estimatedDelivery}: {delivery.estimatedDelivery}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="studio-delivery-country"
                      className="block text-xs font-semibold text-[#E2DDFF] mb-1"
                    >
                      {t.countryLabel}
                    </label>
                    <select
                      id="studio-delivery-country"
                      value={country}
                      onChange={(e) => setCountry(e.target.value as CountryCode)}
                      className="w-full px-3.5 py-2.5 text-base sm:text-sm bg-[#060A1F] text-[#F3F1FF] border border-[#232E66] rounded-lg focus:outline-none focus:border-[#A855F7]"
                    >
                      {COD_COUNTRIES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Pre-Payment Itemized Order Price Breakdown */}
                  <div className="p-3.5 bg-[#060A1F] border border-[#232E66] rounded-xl space-y-2 text-xs">
                    <div className="flex items-center justify-between border-b border-[#232E66] pb-1.5">
                      <span className="font-semibold text-[#F3F1FF]">
                        {tr('Complete Order Price Breakdown')}
                      </span>
                      <span className="text-[10px] font-mono-tabular text-emerald-400">
                        {tr('Server Verified')}
                      </span>
                    </div>
                    <div className="space-y-1 font-mono-tabular text-[11px]">
                      <div className="flex justify-between text-[#E2DDFF]">
                        <span className="font-sans">
                          {cartOrderSummary.itemsCount === 1 && locale === 'en'
                            ? 'Base Clothing (1 item)'
                            : tr('Base Clothing ({n} items)', { n: cartOrderSummary.itemsCount })}
                        </span>
                        <span>{money(cartOrderSummary.basePriceTotal)}</span>
                      </div>
                      <div className="flex justify-between text-[#E2DDFF]">
                        <span className="font-sans">{tr('Additional Designs')}</span>
                        <span>+{money(cartOrderSummary.designsTotal)}</span>
                      </div>
                      <div className="flex justify-between text-[#E2DDFF]">
                        <span className="font-sans">{tr('Custom Names')}</span>
                        <span>+{money(cartOrderSummary.namesTotal)}</span>
                      </div>
                      {cartOrderSummary.promoCode && cartOrderSummary.discountAmount > 0 && (
                        <div className="flex justify-between text-emerald-400">
                          <span className="font-sans">
                            {tr('Promo')} ({cartOrderSummary.promoCode})
                          </span>
                          <span>-{money(cartOrderSummary.discountAmount)}</span>
                        </div>
                      )}
                    </div>
                    {cartOrderSummary.customizations.length > 0 && (
                      <div className="pt-1.5 border-t border-[#232E66] space-y-1 max-h-32 overflow-y-auto">
                        {cartOrderSummary.customizations.map((cust, i) => (
                          <div
                            key={`${cust.label}_${i}`}
                            className="flex items-center justify-between gap-2 text-[10px] text-[#A7B0D6]"
                          >
                            <span className="truncate">
                              {cust.kind === 'custom_name'
                                ? `${tr('Name')} "${cust.label}"`
                                : cust.label}{' '}
                              [{cust.sizeTier} · {cust.side}]
                            </span>
                            <span className="font-mono-tabular text-[#C084FC] shrink-0">
                              +{money(cust.price)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="flex justify-between text-[11px] text-[#E2DDFF]">
                      <span>{tr('Shipping & tax')}</span>
                      <span className="font-mono-tabular">+{money(deliveryUsd)}</span>
                    </div>
                    <div className="pt-2 border-t border-[#232E66] flex items-center justify-between font-bold text-sm">
                      <span>{tr('Final Order Total')}</span>
                      <span className="font-mono-tabular text-[#C084FC]">
                        {money(cartSubtotal)}
                      </span>
                    </div>
                  </div>

                  <div className="pt-2 flex gap-2">
                    <button
                      type="button"
                      onClick={() => setCheckoutMode(false)}
                      className="px-4 py-2.5 text-sm font-medium bg-[#060A1F] text-[#F3F1FF] border border-[#232E66] rounded-lg cursor-pointer"
                    >
                      {tr('Back')}
                    </button>
                    <button
                      type="submit"
                      disabled={placingOrder}
                      className="flex-1 py-2.5 text-sm font-semibold text-white rounded-lg disabled:opacity-60 cursor-pointer bg-emerald-600 hover:bg-emerald-500"
                    >
                      {placingOrder
                        ? tr('Verifying & Processing...')
                        : `${tr('Confirm Cash & Open WhatsApp')} · ${money(cartSubtotal)}`}
                    </button>
                  </div>
                </form>
              ) : cart.length === 0 ? (
                <div className="py-14 text-center space-y-2">
                  <p className="font-display text-base font-semibold">{tr('Your cart is empty')}</p>
                  <p className="text-sm text-[#A7B0D6]">
                    {tr('Design your Hoodie, T-Shirt, Shirt, Jacket, Jeans, Dress, or Skirt in 3D and click Add to Cart.')}
                  </p>
                </div>
              ) : (
                <div className="space-y-3.5">
                  {cart.map((item) => {
                    const gMeta = GARMENT_CATALOG.find((g) => g.id === item.config.garment);
                    const itemBreakdown =
                      item.pricingBreakdown ??
                      priceStudioPiece(item.config, {
                        priceOverrides,
                        customizationPricing: resolvedCustomPricing,
                      });
                    return (
                      <div
                        key={item.id}
                        className="bg-[#060A1F] border border-[#232E66] rounded-xl p-3.5 flex gap-3.5 items-start"
                      >
                        <div className="w-20 h-20 rounded-lg bg-[#121A44] overflow-hidden shrink-0">
                          {item.thumbnailDataUrl ? (
                            <img
                              src={item.thumbnailDataUrl}
                              alt={gMeta ? localizeGarmentLabel(gMeta.id, locale, gMeta.label) : tr('Custom Garment')}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center">
                              <GarmentSilhouetteIcon
                                garment={item.config.garment}
                                className="w-8 h-8 text-[#A7B0D6]"
                              />
                            </div>
                          )}
                        </div>

                        <div className="flex-1 min-w-0">
                          {(() => {
                            const bulk = calculateBulkLinePricing(
                              itemBreakdown.unitPrice,
                              item.quantity,
                              bulkPricingTiers,
                            );
                            return (
                              <div className="flex items-start justify-between gap-2">
                                <h3 className="font-display text-sm font-bold truncate">
                                  {gMeta ? localizeGarmentLabel(gMeta.id, locale, gMeta.label) : tr('Custom Garment')}
                                </h3>
                                <div className="text-right shrink-0">
                                  <span className="font-mono-tabular text-sm font-bold text-[#C084FC]">
                                    {money(bulk.lineSubtotal)}
                                  </span>
                                  {bulk.discountPercent > 0 && (
                                    <div className="text-[10px] font-mono-tabular font-semibold text-emerald-400">
                                      −{bulk.discountPercent}{tr('% bulk')}
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          })()}
                          <p className="text-xs text-[#A7B0D6] capitalize mt-0.5">
                            {localizeColorName(item.config.color, locale)} · {SIZE_SPECS[item.config.size]?.label || item.config.size}
                          </p>
                          <p className="text-[11px] font-mono-tabular text-[#A7B0D6] mt-0.5">
                            {tr('Base')} {money(itemBreakdown.basePrice)}
                            {itemBreakdown.designsTotal > 0
                              ? ` · ${tr('Designs')} +${money(itemBreakdown.designsTotal)}`
                              : ''}
                            {itemBreakdown.namesTotal > 0
                              ? ` · ${tr('Names')} +${money(itemBreakdown.namesTotal)}`
                              : ''}
                          </p>
                          <p className="text-[11px] text-[#A7B0D6] mt-0.5 line-clamp-2">
                            {tr('Front')}: {tr(item.frontDesignName)} · {tr('Back/Sleeves')}:{' '}
                            {tr(item.backDesignName)}
                          </p>

                          {itemBreakdown.lineItems.length > 0 && (
                            <div className="mt-1.5 flex flex-wrap gap-1">
                              {itemBreakdown.lineItems.map((line) => (
                                <span
                                  key={line.id}
                                  className="px-1.5 py-0.5 rounded bg-[#121A44] border border-[#232E66] text-[10px] font-mono-tabular text-[#E2DDFF]"
                                >
                                  {line.kind === 'custom_name' ? `"${line.label}"` : line.label} [
                                  {tr(DESIGN_TIER_LABELS[line.sizeTier])}] +{money(line.price)}
                                </span>
                              ))}
                            </div>
                          )}

                          <div className="flex items-center justify-between mt-2.5">
                            <div className="inline-flex items-center border border-[#232E66] rounded-md bg-[#0B1130]">
                              <button
                                type="button"
                                onClick={() => onUpdateCartQuantity(item.id, -1)}
                                className="p-2 text-[#E2DDFF] hover:text-[#F3F1FF] cursor-pointer"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <input
                                type="number"
                                min={1}
                                max={MAX_ITEM_QUANTITY}
                                value={item.quantity}
                                onChange={(e) => {
                                  const next = Math.min(
                                    MAX_ITEM_QUANTITY,
                                    Math.max(1, Math.round(Number(e.target.value) || 1)),
                                  );
                                  const delta = next - item.quantity;
                                  if (delta !== 0) onUpdateCartQuantity(item.id, delta);
                                }}
                                aria-label={tr('Studio item quantity')}
                                className="w-12 bg-transparent text-center text-xs font-mono-tabular font-semibold text-[#F3F1FF] focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => onUpdateCartQuantity(item.id, 1)}
                                disabled={item.quantity >= MAX_ITEM_QUANTITY}
                                className="p-2 text-[#E2DDFF] hover:text-[#F3F1FF] disabled:opacity-40 cursor-pointer"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={() => onRemoveCartItem(item.id)}
                              className="text-xs font-medium text-red-400 hover:text-red-300 inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>{tr('Remove')}</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {!confirmedOrder && !checkoutMode && cart.length > 0 && (
              <div className="p-4 sm:p-5 border-t border-[#232E66] bg-[#060A1F] space-y-3">
                {/* Promo Code Input */}
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5">
                    <div className="relative flex-1">
                      <Tag className="w-3.5 h-3.5 text-[#C084FC] absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={promoCodeInput}
                        onChange={(e) => setPromoCodeInput(e.target.value.toUpperCase())}
                        placeholder={tr('Promo code (ASCENT10, NEON15)')}
                        data-testid="promo-code-input"
                        className="w-full pl-8 pr-2.5 py-2 text-xs font-mono-tabular bg-[#0B1130] text-[#F3F1FF] border border-[#232E66] rounded-lg focus:outline-none focus:border-[#A855F7]"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={promoValidating}
                      onClick={() => void handleApplyPromoCode()}
                      data-testid="apply-promo-btn"
                      className="px-3.5 py-2 text-xs font-semibold bg-[#121A44] border border-[#A855F7]/60 text-[#F3F1FF] hover:bg-[#9333EA] rounded-lg inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      <Tag className="w-3.5 h-3.5 text-[#C084FC]" />
                      <span>{promoValidating ? '...' : tr('Apply')}</span>
                    </button>
                  </div>
                  {promoFeedback && (
                    <p className="text-[11px] text-emerald-400 font-medium">{promoFeedback}</p>
                  )}
                  {promoError && (
                    <p className="text-[11px] text-red-400 font-medium">{promoError}</p>
                  )}
                </div>

                <div className="space-y-1">
                  {cartOrderSummary.discountAmount > 0 && (
                    <div className="flex items-center justify-between text-xs text-emerald-400">
                      <span>{tr('Discount')} ({cartOrderSummary.promoCode})</span>
                      <span className="font-mono-tabular font-semibold">
                        -{money(cartOrderSummary.discountAmount)}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center justify-between text-xs text-[#A7B0D6]">
                    <span>{t.shipping}</span>
                    <span className="font-mono-tabular">+{money(deliveryUsd)}</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-[#A7B0D6]">{t.total} ({cartCount})</span>
                    <span className="font-mono-tabular text-lg font-bold text-[#C084FC]">
                      {money(cartSubtotal)}
                    </span>
                  </div>
                </div>
                <p className="text-[11px] text-[#A7B0D6]">
                  {t.cashOnDelivery} (<bdi dir="ltr">{OWNER_WHATSAPP_DISPLAY}</bdi>)
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setCheckoutError(null);
                    setCheckoutMode(true);
                  }}
                  className="w-full py-3.5 min-h-[48px] text-sm sm:text-base font-bold bg-[#9333EA] text-white rounded-xl hover:bg-[#A855F7] inline-flex items-center justify-center gap-2 shadow-[0_0_24px_rgba(147,51,234,0.45)] cursor-pointer"
                >
                  <CreditCard className="w-5 h-5" />
                  <span>{t.proceedToCheckout}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Dual Front & Back 3D View Modal */}
      {dualViewOpen && (
        <div
          className="fixed inset-0 z-[98] flex items-center justify-center bg-black/75 p-3 sm:p-6 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label={tr('Front and Back 3D View')}
          onClick={(e) => {
            if (e.target === e.currentTarget) setDualViewOpen(false);
          }}
        >
          <div className="w-full max-w-4xl overflow-hidden rounded-2xl border border-[#232E66] bg-[#0B1130] text-[#F3F1FF] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#232E66] px-5 py-3.5">
              <div>
                <h3 className="text-base font-bold">{garmentName} — {tr('Front & Back 3D Views')}</h3>
                <p className="text-xs text-[#A7B0D6]">
                  {toneName} · {SIZE_SPECS[config.size].label} · {tr('Synchronized color & independent artwork')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDualViewOpen(false)}
                aria-label={tr('Close Front and Back preview')}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#232E66] bg-[#060A1F] text-[#E2DDFF] hover:border-[#60A5FA] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
              {(['front', 'back'] as const).map((viewSide) => {
                const imgUrl = dualViews[viewSide];
                const layerCount = config.layers.filter((l) => l.side === viewSide).length;
                return (
                  <div
                    key={viewSide}
                    className="overflow-hidden rounded-xl border border-[#232E66] bg-[#060A1F]"
                  >
                    <div className="flex items-center justify-between border-b border-[#232E66] px-3.5 py-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-white">
                        {viewSide === 'front' ? tr('Front View') : tr('Back View')}
                      </span>
                      <span className="text-[11px] font-medium text-[#60A5FA]">
                        {tr(layerCount === 1 ? '{n} layer' : '{n} layers', { n: layerCount })}
                      </span>
                    </div>
                    <div className="aspect-[4/3] flex items-center justify-center bg-[#060A1F] p-2">
                      {imgUrl ? (
                        <img
                          src={imgUrl}
                          alt={`${activeGarmentMeta.label} ${viewSide} 3D render`}
                          className="h-full w-full rounded-lg object-contain"
                        />
                      ) : (
                        <ClothProductThumbnail
                          garment={config.garment}
                          color={config.color}
                          toneHex={config.fabricToneHex}
                          side={viewSide}
                          className="h-full w-full rounded-lg object-contain"
                        />
                      )}
                    </div>
                    <div className="flex justify-end border-t border-[#232E66] px-3 py-2">
                      <button
                        type="button"
                        onClick={() => {
                          setDualViewOpen(false);
                          handleSelectSide(viewSide);
                        }}
                        className="rounded-xl bg-[#2563EB] px-4 py-2 min-h-[38px] text-xs font-bold text-white hover:bg-[#1D4ED8] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>{tr('Edit')} {viewSide === 'front' ? tr('Front') : tr('Back')}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
