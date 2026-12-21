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
  Box,
  CheckCircle2,
  ChevronDown,
  Columns2,
  Copy,
  CreditCard,
  Download,
  Eraser,
  ExternalLink,
  Eye,
  EyeOff,
  FlipHorizontal2,
  Grid2x2,
  Info,
  Maximize2,
  MessageCircle,
  Minimize2,
  Minus,
  Moon,
  Move,
  Palette,
  Plus,
  Printer,
  Redo2,
  Rotate3d,
  RotateCcw,
  RotateCw,
  Ruler,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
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
  formatDesignLabel,
  getDesignsForColor,
  padDesignNumber,
  registerCustomGalleryDesign,
  resolveDesignForColor,
  subscribeDesignImagesReady,
  type DesignCategory,
  type DesignCollection,
} from '../data/designs';
import { validatePromoCodeApi } from '../lib/backendApi';
import {
  buildWhatsAppOrderText,
  buildWhatsAppOrderUrl,
  cleanCardDigits,
  detectCardBrand,
  formatCardNumberDisplay,
  formatExpiryInput,
  openWhatsAppOrderSummary,
  processGalleryImageFile,
  renderCustomNameTypographyDataUrl,
  validateCreditCard,
} from '../lib/checkoutPayment';
import {
  applyPromoDiscount,
  calculateGarmentCustomizationPrice,
  DESIGN_TIER_LABELS,
  DESIGN_TIER_PRICES,
  getLayerPrice,
  getPresetScaleForTier,
  inferLayerKind,
  isKitTextKind,
  NAME_TIER_LABELS,
  NAME_TIER_PRICES,
  resolveEffectiveLayerTier,
  scaleToSizeTier,
  validateAndRecomputeCartOrder,
} from '../lib/pricing';
import {
  renderJerseyClubCountryDataUrl,
  renderJerseyNameDataUrl,
  renderJerseyNumberDataUrl,
} from '../lib/jerseyKit';
import { validatePhoneNumber } from '../lib/firebase';
import {
  APP_OWNER_EMAIL,
  formatSideLabel,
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
import { StudioDesignPicker } from './StudioDesignPicker';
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
  priceOverrides?: Partial<Record<StudioConfig['garment'], GarmentPriceOverrideEntry>>;
  onChangeConfig: (updater: (prev: StudioConfig) => StudioConfig) => void;
  onAddToCart: (thumbnailDataUrl: string) => void;
  onUpdateCartQuantity: (id: string, delta: number) => void;
  onRemoveCartItem: (id: string) => void;
  /** Shipping and tax the server will add to the studio cart's subtotal. */
  deliveryFor: (subtotalUsd: number) => { shippingUsd: number; taxUsd: number };
  onPlaceOrder: (shipping: {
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
    promoCode?: string;
  }) => Promise<OrderRecord>;
  onOpenCatalog: () => void;
  onOpen3DCatalog?: () => void;
  onOpenLooksModal: (thumbnailDataUrl: string) => void;
  onOpenSizeGuide: () => void;
  onOpenAccountModal: (tab?: 'inbox' | 'orders' | 'owner' | 'profile' | 'track') => void;
  onBackToWelcome: () => void;
}

type ActiveSheet = 'designs' | 'cloth' | 'adjust' | null;

const CLOTH_FILTER_TABS: { id: GarmentCategory; label: string }[] = [
  { id: 'all', label: 'All (65)' },
  { id: 'tops', label: 'Tops (16)' },
  { id: 'outerwear', label: 'Outerwear (11)' },
  { id: 'bottoms', label: 'Bottoms (15)' },
  { id: 'sportswear', label: 'Sportswear (9)' },
  { id: 'accessories', label: 'Accessories (8)' },
  { id: 'sleepwear', label: 'Sleepwear (5)' },
  { id: 'dresses', label: 'Dresses (1)' },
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
  priceOverrides,
  onChangeConfig,
  onAddToCart,
  onUpdateCartQuantity,
  onRemoveCartItem,
  onPlaceOrder,
  deliveryFor,
  onOpenCatalog,
  onOpen3DCatalog,
  onOpenLooksModal,
  onOpenSizeGuide,
  onOpenAccountModal,
  onBackToWelcome,
}: StudioViewProps) {
  const studioRootRef = useRef<HTMLDivElement | null>(null);
  const viewportRef = useRef<GarmentViewportHandle | null>(null);
  const [stripHidden, setStripHidden] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [popularShelfOpen, setPopularShelfOpen] = useState(false);
  const [undoStack, setUndoStack] = useState<PlacedDesign[][]>([]);
  const [redoStack, setRedoStack] = useState<PlacedDesign[][]>([]);
  const [activeSheet, setActiveSheet] = useState<ActiveSheet>(null);
  const [clothInfoOpen, setClothInfoOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 640 : true,
  );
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
  const [arModalOpen, setArModalOpen] = useState(false);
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

  // User gallery upload, custom design name & live background removal state
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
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
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('credit_card');
  const [cardHolderName, setCardHolderName] = useState(account?.displayName || '');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvc, setCardCvc] = useState('');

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
  const [copiedWhatsappMsg, setCopiedWhatsappMsg] = useState(false);
  const [whatsappOrderNote, setWhatsappOrderNote] = useState('');

  const [promoCodeInput, setPromoCodeInput] = useState('');
  const [appliedPromoCode, setAppliedPromoCode] = useState('');
  const [promoValidating, setPromoValidating] = useState(false);
  const [promoFeedback, setPromoFeedback] = useState<string | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);

  const isAppOwner = account?.email.toLowerCase() === APP_OWNER_EMAIL;
  const detectedCardBrand = useMemo(
    () => detectCardBrand(cleanCardDigits(cardNumber)),
    [cardNumber],
  );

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

  const pricingBreakdown = useMemo(() => {
    const raw = calculateGarmentCustomizationPrice({
      garment: config.garment,
      color: config.color,
      size: config.size,
      layers: config.layers,
    });
    const ov = priceOverrides?.[config.garment];
    if (ov && Number.isFinite(ov.price) && ov.price > 0 && ov.price !== raw.basePrice) {
      const basePrice = Math.round(ov.price * 100) / 100;
      return {
        ...raw,
        basePrice,
        unitPrice: Math.round((basePrice + raw.customizationTotal) * 100) / 100,
      };
    }
    return raw;
  }, [config.garment, config.color, config.size, config.layers, priceOverrides]);

  const baseOrderSummary = useMemo(
    () => validateAndRecomputeCartOrder(cart, undefined, { priceOverrides }),
    [cart, priceOverrides],
  );

  const cartOrderSummary = useMemo(
    () =>
      validateAndRecomputeCartOrder(cart, appliedPromoCode || undefined, {
        priceOverrides,
      }),
    [cart, appliedPromoCode, priceOverrides],
  );

  const cartCount = cartOrderSummary.itemsCount;
  const delivery = deliveryFor(cartOrderSummary.subtotalAmount);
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
        setPromoFeedback(serverCheck.message || `${serverCheck.code} applied`);
      } else {
        setAppliedPromoCode('');
        setPromoError(serverCheck.message || 'Invalid promo code.');
      }
    } catch {
      const localCheck = applyPromoDiscount(baseOrderSummary.subtotalAmount, raw);
      if (localCheck.valid) {
        setAppliedPromoCode(localCheck.code);
        setPromoCodeInput(localCheck.code);
        setPromoFeedback(localCheck.message || `${localCheck.code} applied`);
      } else {
        setAppliedPromoCode('');
        setPromoError(localCheck.message || 'Invalid promo code.');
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
      const sanitizedLayers = sanitizeLayersForGarment(productId, prev.layers);
      const nextSelected =
        prev.selectedLayerId && sanitizedLayers.some((l) => l.id === prev.selectedLayerId)
          ? prev.selectedLayerId
          : sanitizedLayers[sanitizedLayers.length - 1]?.id ?? null;
      return {
        ...prev,
        garment: productId,
        size: getValidSizeForGarment(productId, prev.size),
        activeSide: validSides.includes(prev.activeSide) ? prev.activeSide : 'front',
        layers: sanitizedLayers,
        selectedLayerId: nextSelected,
      };
    });
    setClothInfoOpen(true);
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

  const getDefaultPlacementForGarment = (garment: StudioConfig['garment'], countOnSide: number) => {
    const isSleeve =
      config.activeSide === 'left_sleeve' || config.activeSide === 'right_sleeve';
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
          : garment === 'overcoat'
            ? 0.12
            : 0.14;
    const baseScale = isSleeve ? 0.72 : 0.85;
    const staggerX = countOnSide === 0 ? 0 : ((countOnSide % 3) - 1) * 0.24;
    const staggerY = countOnSide === 0 ? baseY : baseY - Math.min(2, countOnSide) * 0.18;
    return { x: staggerX, y: staggerY, scale: baseScale };
  };

  const handleSelectDesign = useCallback(
    (designId: string) => {
      const designMeta = GRAPHIC_DESIGNS.find((d) => d.id === designId);
      const designLabel = formatDesignLabel(designMeta);
      onChangeConfig((prev) => {
        const curSide = prev.activeSide;
        const onSide = prev.layers.filter((l) => l.side === curSide);
        const existingTarget =
          stackMode === 'replace'
            ? (prev.layers.find(
                (l) => l.id === prev.selectedLayerId && l.side === curSide,
              ) ?? onSide[onSide.length - 1])
            : undefined;

        if (existingTarget) {
          return {
            ...prev,
            layers: prev.layers.map((l) =>
              l.id === existingTarget.id
                ? {
                    ...l,
                    designId,
                    kind: 'design' as const,
                    label: designLabel,
                    sizeTier:
                      l.sizeTier ?? scaleToSizeTier(l.scale, 'design'),
                    removeBg: l.removeBg !== false,
                  }
                : l,
            ),
            selectedLayerId: existingTarget.id,
          };
        }

        const def = getDefaultPlacementForGarment(prev.garment, onSide.length);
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
          removeBg: true,
          bgMode: 'edge',
          bgTolerance: 42,
        };
        return {
          ...prev,
          layers: [...prev.layers, created],
          selectedLayerId: created.id,
        };
      });
      if (stackMode === 'add') setStackMode('replace');
      clothPhysics.triggerShake(0.42);
    },
    [clothPhysics, onChangeConfig, stackMode, config.activeSide],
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
      onChangeConfig((prev) => {
        const nextLayers = prev.layers.filter((l) => l.id !== layerId);
        const remainingOnSide = nextLayers.filter((l) => l.side === prev.activeSide);
        return {
          ...prev,
          layers: nextLayers,
          selectedLayerId: remainingOnSide[remainingOnSide.length - 1]?.id ?? null,
        };
      });
    },
    [onChangeConfig],
  );

  const updateSelectedLayer = useCallback(
    (patch: Partial<PlacedDesign>) => {
      if (!selectedLayer) return;
      handleTransformLayer(selectedLayer.id, patch);
    },
    [handleTransformLayer, selectedLayer],
  );

  const pushUndoSnapshot = useCallback((layersSnapshot: PlacedDesign[]) => {
    setUndoStack((prev) => [...prev.slice(-24), layersSnapshot]);
    setRedoStack([]);
  }, []);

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

  const handleDuplicateLayer = useCallback(() => {
    if (!selectedLayer) return;
    pushUndoSnapshot(config.layers);
    const cloned: PlacedDesign = {
      ...selectedLayer,
      id: createLayerId(),
      x: clampPrintableCoord(selectedLayer.x + 0.08),
      y: clampPrintableCoord(selectedLayer.y - 0.08),
    };
    onChangeConfig((prev) => ({
      ...prev,
      layers: [...prev.layers, cloned],
      selectedLayerId: cloned.id,
    }));
  }, [config.layers, onChangeConfig, pushUndoSnapshot, selectedLayer]);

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
    pushUndoSnapshot(config.layers);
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
    };
    onChangeConfig((prev) => ({
      ...prev,
      layers: [...prev.layers, cloned],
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
      if (!customDesignName.trim()) {
        const base = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
        setCustomDesignName(base.slice(0, 36) || 'My Custom Upload');
      }
      setUploadPanelOpen(true);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Could not load image.');
    } finally {
      setUploadBusy(false);
    }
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
    },
  ) => {
    const created = registerCustomGalleryDesign({
      name,
      dataUrl,
      activeColor: config.color,
      finish: 'satin',
      styleTitle,
    });
    setAiCatalogBump((n) => n + 1);
    onChangeConfig((prev) => {
      const curSide = prev.activeSide;
      const onSide = prev.layers.filter((l) => l.side === curSide);
      const def = getDefaultPlacementForGarment(prev.garment, onSide.length);
      const kind = options?.kind ?? 'design';
      const scale = options?.scale ?? def.scale;
      const sizeTier = options?.sizeTier ?? scaleToSizeTier(scale, kind);
      const layer: PlacedDesign = {
        id: createLayerId(),
        designId: created.id,
        side: curSide,
        kind,
        sizeTier,
        label: name,
        ...(options?.customText ? { customText: options.customText } : {}),
        x: def.x,
        y: def.y,
        scale,
        rotation: 0,
        removeBg: options ? options.removeBg : true,
        bgMode: options?.bgMode ?? 'edge',
        bgTolerance: options?.bgTolerance ?? 42,
      };
      return {
        ...prev,
        layers: [...prev.layers, layer],
        selectedLayerId: layer.id,
      };
    });
    clothPhysics.triggerShake(0.85);
  };

  const handleApplyGalleryUpload = () => {
    setUploadError(null);
    const trimmedName = customDesignName.trim();
    if (!trimmedName) {
      setUploadError('Please enter your custom design name.');
      return;
    }
    if (!rawUploadPreview && !pendingUploadPreview) {
      setUploadError('Choose a photo from your gallery or click Add Name Layer.');
      return;
    }
    appendCustomDataUrlLayer(
      rawUploadPreview || pendingUploadPreview || '',
      trimmedName,
      'Custom Gallery Upload',
      {
        removeBg: removeUploadBg,
        bgMode: uploadBgMode,
        bgTolerance: uploadBgTolerance,
        kind: 'design',
      },
    );
    setPendingUploadFile(null);
    setRawUploadPreview(null);
    setPendingUploadPreview(null);
    setCustomDesignName('');
    setUploadPanelOpen(false);
  };

  const handleApplyNamePrintOnly = () => {
    setUploadError(null);
    const trimmedName = customDesignName.trim();
    if (!trimmedName) {
      setUploadError('Type your custom name first.');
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
    setPendingUploadFile(null);
    setRawUploadPreview(null);
    setPendingUploadPreview(null);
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
      setCheckoutError('Please fill in your name, email, phone, address, and city.');
      return;
    }
    const phoneCheck = validatePhoneNumber(phone);
    if (!phoneCheck.valid) {
      const msg = phoneCheck.error || 'The phone number does not exist.';
      setPhoneVerified(false);
      setPhoneError(msg);
      setCheckoutError(msg);
      return;
    }
    setPhoneVerified(true);

    let sanitizedCardBrand: string | undefined;
    let sanitizedCardLast4: string | undefined;

    if (paymentMethod === 'credit_card') {
      const cardRes = validateCreditCard({
        holderName: cardHolderName || customerName,
        cardNumber,
        expiry: cardExpiry,
        cvc: cardCvc,
      });
      if (!cardRes.valid) {
        setCheckoutError(cardRes.error || 'Please check your credit card details.');
        return;
      }
      sanitizedCardBrand = cardRes.brand;
      sanitizedCardLast4 = cardRes.last4;
    }

    setPlacingOrder(true);
    try {
      const ord = await onPlaceOrder({
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim(),
        phone: phoneCheck.normalized,
        phoneVerified: true,
        shippingAddress: shippingAddress.trim(),
        city: city.trim(),
        paymentMethod,
        cardBrand: sanitizedCardBrand,
        cardLast4: sanitizedCardLast4,
        whatsappNotified: paymentMethod === 'cash_whatsapp',
        promoCode: appliedPromoCode || undefined,
      });
      setCardNumber('');
      setCardExpiry('');
      setCardCvc('');
      setAppliedPromoCode('');
      setPromoCodeInput('');
      setPromoFeedback(null);
      setPromoError(null);

      if (ord.paymentMethod === 'cash_whatsapp') {
        openWhatsAppOrderSummary(ord);
      }

      setWhatsappOrderNote('');
      setConfirmedOrder(ord);
      setCheckoutMode(false);
    } catch (err) {
      setCheckoutError(err instanceof Error ? err.message : 'Could not complete order.');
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
      ? 'Daylight'
      : lightingMood === 'warm_editorial'
        ? 'Deep Violet'
        : 'Navy Neon';

  const windLabel =
    windMode === 'runway' ? 'Runway' : windMode === 'breeze' ? 'Breeze' : 'Still';

  return (
    <div
      ref={studioRootRef}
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

        <nav className="hidden md:flex items-center gap-5 text-sm font-medium text-[#A7B0D6]">
          {!isJerseyKitOnly && (
            <button
              type="button"
              onClick={onOpenCatalog}
              className="hover:text-[#C084FC] transition-colors whitespace-nowrap shrink-0 cursor-pointer text-[#F3F1FF]"
            >
              Clothing Collection
            </button>
          )}

          <div className="relative">
            <button
              type="button"
              onClick={() => setGarmentMenuOpen((v) => !v)}
              className="hover:text-[#F3F1FF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {activeGarmentMeta.label} (${activeLivePrice})
            </button>
            {garmentMenuOpen && (
              <div className="absolute left-0 top-full mt-2 w-64 max-h-[65vh] overflow-y-auto bg-[#0B1130] border border-[#232E66] rounded-xl shadow-2xl p-1.5 z-50">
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
                      {item.label}
                    </span>
                    <span
                      className={`text-xs font-mono-tabular ${
                        config.garment === item.id ? 'text-white' : 'text-[#C084FC]'
                      }`}
                    >
                      ${getLiveGarmentPrice(item.id, item.price)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onOpenLooksModal(viewportRef.current?.captureSnapshot() || '')}
            className="hover:text-[#C084FC] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Saved Looks ({savedLooksCount})
          </button>

          <button
            type="button"
            onClick={() => onOpenAccountModal(isAppOwner ? 'owner' : 'orders')}
            className="hover:text-[#F3F1FF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {account
              ? isAppOwner
                ? 'Owner Orders'
                : account.displayName
              : 'Account'}
          </button>

          <button
            type="button"
            onClick={() => {
              setConfirmedOrder(null);
              setCartDrawerOpen(true);
            }}
            className="hover:text-[#F3F1FF] transition-colors whitespace-nowrap shrink-0 cursor-pointer font-mono-tabular"
          >
            Cart ({cartCount})
          </button>
        </nav>

        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          {/* Live Customization Pricing Trigger + Breakdown Popover */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setPricePopoverOpen((v) => !v)}
              aria-expanded={pricePopoverOpen}
              aria-label="Toggle live customization price breakdown"
              className={`px-2 sm:px-3 min-h-[36px] sm:min-h-[40px] text-xs font-semibold rounded-lg border inline-flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors ${
                pricePopoverOpen
                  ? 'bg-[#121A44] border-[#A855F7] text-[#F3F1FF]'
                  : 'bg-[#0B1130] border-[#232E66] hover:border-[#A855F7] text-[#F3F1FF]'
              }`}
            >
              <span className="text-[11px] text-[#A7B0D6] hidden sm:inline">Total</span>
              <span className="font-mono-tabular font-bold text-[#C084FC]">
                <span className="sm:hidden">${Math.round(pricingBreakdown.unitPrice)}</span>
                <span className="hidden sm:inline">${pricingBreakdown.unitPrice.toFixed(2)}</span>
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
                aria-label="Live price breakdown"
                className="fixed sm:absolute right-2 sm:right-0 top-14 sm:top-full sm:mt-2 w-[min(340px,92vw)] bg-[#0B1130] border border-[#232E66] rounded-2xl shadow-2xl p-3.5 z-50 space-y-2.5 text-xs text-[#F3F1FF]"
              >
                <div className="flex items-center justify-between border-b border-[#232E66] pb-2">
                  <div>
                    <p className="font-display font-bold text-sm text-[#F3F1FF]">
                      Live Price Breakdown
                    </p>
                    <p className="text-[10px] text-[#A7B0D6]">
                      {pricingBreakdown.garmentLabel} · Size {config.size}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPricePopoverOpen(false)}
                    aria-label="Close breakdown"
                    className="p-1 text-[#A7B0D6] hover:text-[#F3F1FF] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="space-y-1.5 font-mono-tabular text-[11px]">
                  <div className="flex items-center justify-between">
                    <span className="text-[#E2DDFF] font-sans">
                      Base {pricingBreakdown.garmentLabel}
                    </span>
                    <span className="font-semibold text-[#F3F1FF]">
                      ${pricingBreakdown.basePrice.toFixed(2)}
                    </span>
                  </div>

                  {!isJerseyKitOnly && (
                    <>
                      <div className="flex items-center justify-between text-[#A7B0D6]">
                        <span className="font-sans">
                          Added Designs ({pricingBreakdown.designCount})
                        </span>
                        <span className="text-[#F3F1FF]">
                          +${pricingBreakdown.designsTotal.toFixed(2)}
                        </span>
                      </div>

                      <div className="pl-2.5 space-y-1 border-l border-[#232E66] text-[10px] text-[#A7B0D6]">
                        <div className="flex items-center justify-between">
                          <span>Small Designs ($2) × {pricingBreakdown.smallDesignCount}</span>
                          <span>+${pricingBreakdown.smallDesignTotal.toFixed(2)}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span>Medium Designs ($4) × {pricingBreakdown.mediumDesignCount}</span>
                          <span>+${pricingBreakdown.mediumDesignTotal.toFixed(2)}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span>Large Designs ($6) × {pricingBreakdown.largeDesignCount}</span>
                          <span>+${pricingBreakdown.largeDesignTotal.toFixed(2)}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span>Extra-Large Designs ($10) × {pricingBreakdown.xlargeDesignCount}</span>
                          <span>+${pricingBreakdown.xlargeDesignTotal.toFixed(2)}</span>
                        </div>
                      </div>
                    </>
                  )}

                  <div className="flex items-center justify-between text-[#A7B0D6]">
                    <span className="font-sans">
                      {isJerseyKitOnly ? 'Kit Name, No. & Club' : 'Custom Names'} ({pricingBreakdown.nameCount})
                    </span>
                    <span className="text-[#F3F1FF]">
                      +${pricingBreakdown.namesTotal.toFixed(2)}
                    </span>
                  </div>

                  {pricingBreakdown.nameCount > 0 && (
                    <div className="pl-2.5 space-y-1 border-l border-[#232E66] text-[10px] text-[#A7B0D6]">
                      <div className="flex items-center justify-between">
                        <span>Small ($2) × {pricingBreakdown.smallNameCount}</span>
                        <span>+${pricingBreakdown.smallNameTotal.toFixed(2)}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Medium ($4) × {pricingBreakdown.mediumNameCount}</span>
                        <span>+${pricingBreakdown.mediumNameTotal.toFixed(2)}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Large ($8) × {pricingBreakdown.largeNameCount}</span>
                        <span>+${pricingBreakdown.largeNameTotal.toFixed(2)}</span>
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
                              ? `Number ${line.label}`
                              : line.kind === 'jersey_club_country'
                                ? `Club ${line.label}`
                                : line.kind === 'custom_name'
                                  ? `Name "${line.label}"`
                                  : line.label}{' '}
                            <span className="text-[#A7B0D6]">
                              ({line.sizeTier} · {formatSideLabel(line.side, config.garment)})
                            </span>
                          </span>
                          <span className="text-[#C084FC] shrink-0">
                            +${line.price.toFixed(2)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center justify-between text-[10px] text-emerald-400/90 pt-0.5">
                    <span className="font-sans">Move / Reposition / Rotate</span>
                    <span>$0.00</span>
                  </div>
                </div>

                <div className="pt-2 border-t border-[#232E66] flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#F3F1FF]">Final Total</span>
                  <span className="font-mono-tabular text-base font-bold text-[#C084FC]">
                    ${pricingBreakdown.unitPrice.toFixed(2)}
                  </span>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onOpenAccountModal(isAppOwner ? 'owner' : 'orders')}
            aria-label="Account and orders"
            className="md:hidden px-2 min-h-[36px] text-xs font-medium text-[#E2DDFF] hover:text-[#F3F1FF] bg-[#0B1130] border border-[#232E66] rounded-lg inline-flex items-center justify-center cursor-pointer"
          >
            <User className="w-3.5 h-3.5 text-[#C084FC]" />
          </button>

          <button
            type="button"
            onClick={() => {
              setConfirmedOrder(null);
              setCartDrawerOpen(true);
            }}
            aria-label={`Cart (${cartCount})`}
            className="md:hidden px-2 min-h-[36px] text-xs font-mono-tabular font-semibold text-[#F3F1FF] bg-[#0B1130] border border-[#232E66] rounded-lg inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <span>Cart</span>
            <span className="text-[#C084FC]">({cartCount})</span>
          </button>

          <button
            type="button"
            onClick={handleAddToCartClick}
            className="px-2.5 sm:px-4 min-h-[36px] sm:min-h-[40px] text-xs font-semibold bg-[#2563EB] text-white rounded-lg hover:bg-[#1D4ED8] transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1 sm:gap-1.5 shadow-[0_0_24px_rgba(37,99,235,0.45)]"
          >
            <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
            <span className="sm:hidden">
              {addFeedback ? 'Added ✓' : `Add · $${Math.round(pricingBreakdown.unitPrice)}`}
            </span>
            <span className="hidden sm:inline">
              {addFeedback
                ? 'Added to Cart'
                : `Add to Cart · $${pricingBreakdown.unitPrice.toFixed(2)}`}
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
                Print-Safe Guide · {config.size}
              </span>
            </div>
          </div>
        )}

        {/* Top Overlay Row: Metadata Left + Studio Utilities Right (zero mobile overlap) */}
        <div className="pointer-events-none absolute top-2.5 inset-x-3 sm:top-4 sm:inset-x-6 z-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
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
              {activeGarmentMeta.label}
            </span>
            <span aria-hidden="true">·</span>
            <span className="capitalize">
              {isJerseyKitOnly
                ? `${getToneLabel(config.fabricToneHex, config.color)} · Name · No. · Club/Country Only`
                : `${getToneLabel(config.fabricToneHex, config.color)} (${colorEditionDesigns.length} Prints)`}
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
              {formatSideLabel(config.activeSide, config.garment)} ({config.layers.length} layers)
            </span>
            <div className="pointer-events-auto inline-flex items-center gap-0.5 rounded-lg border border-[#232E66] bg-[#0B1130]/90 p-0.5 shadow-md ml-1">
              {(
                [
                  { id: 'front', label: 'Front' },
                  { id: 'back', label: 'Back' },
                  { id: 'left_sleeve', label: 'L Side' },
                  { id: 'right_sleeve', label: 'R Side' },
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
                    className={`rounded-md px-2 py-1 text-[10px] font-bold uppercase tracking-wider transition cursor-pointer ${
                      isActive
                        ? 'bg-[#2563EB] text-white'
                        : 'text-[#CBD5E1] hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {view.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-1.5 sm:gap-2 shrink-0">
            {onOpen3DCatalog && (
              <button
                type="button"
                data-testid="open-3d-catalog-studio"
                onClick={() => {
                  setActiveSheet(null);
                  setGarmentMenuOpen(false);
                  onOpen3DCatalog();
                }}
                title="Browse all 65 blank 3D garments with Front & Back views"
                className="px-2.5 min-h-[34px] text-[11px] font-semibold bg-[#2563EB] text-white border border-[#60A5FA]/50 hover:bg-[#1D4ED8] rounded-lg inline-flex items-center gap-1.5 cursor-pointer shadow-md whitespace-nowrap"
              >
                <Box className="w-3 h-3" />
                <span>Catalog (65)</span>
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
              title="Preview Front & Back of your customized 3D garment side by side"
              className="px-2.5 min-h-[34px] text-[11px] font-semibold bg-[#0B1130] text-[#F3F1FF] border border-[#232E66] hover:border-[#60A5FA] rounded-lg inline-flex items-center gap-1.5 cursor-pointer shadow-md whitespace-nowrap"
            >
              <Columns2 className="w-3 h-3 text-[#60A5FA]" />
              <span className="hidden sm:inline">Front &amp; Back</span>
            </button>

            <button
              type="button"
              data-testid="toggle-cloth-info"
              onClick={() => {
                setActiveSheet(null);
                setClothInfoOpen((v) => !v);
              }}
              aria-label="Cloth Info"
              title="Show or hide opened cloth description"
              className={`px-2.5 min-h-[34px] text-[11px] font-semibold border rounded-lg inline-flex items-center gap-1.5 cursor-pointer shadow-md whitespace-nowrap ${
                clothInfoOpen
                  ? 'bg-[#9333EA] text-white border-[#A855F7]'
                  : 'bg-[#0B1130] text-[#F3F1FF] border-[#232E66] hover:border-[#A855F7]'
              }`}
            >
              <Info className={`w-3 h-3 ${clothInfoOpen ? 'text-white' : 'text-[#C084FC]'}`} />
              <span className="hidden sm:inline">Cloth Info</span>
            </button>

            <button
              type="button"
              data-testid="open-saved-looks"
              onClick={() => {
                setActiveSheet(null);
                onOpenLooksModal(viewportRef.current?.captureSnapshot() || '');
              }}
              title="Save or load custom 3D looks"
              className="px-2.5 min-h-[34px] text-[11px] font-semibold bg-[#0B1130] text-[#F3F1FF] border border-[#232E66] hover:border-[#A855F7] rounded-lg inline-flex items-center gap-1.5 cursor-pointer shadow-md whitespace-nowrap"
            >
              <Bookmark className="w-3 h-3 text-[#C084FC]" />
              <span className="hidden sm:inline">Looks ({savedLooksCount})</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveSheet(null);
                setGarmentMenuOpen(false);
                setQuickLookOpen(true);
              }}
              title="Open 360-degree Quick Look preview"
              className="px-2.5 min-h-[34px] text-[11px] font-semibold bg-[#0B1130] text-[#F3F1FF] border border-[#232E66] hover:border-[#A855F7] rounded-lg inline-flex items-center gap-1.5 cursor-pointer shadow-md whitespace-nowrap"
            >
              <Eye className="w-3 h-3 text-[#C084FC]" />
              <span>Quick Look</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveSheet(null);
                setArModalOpen(true);
              }}
              title="View in Standard WebAR or Live MediaPipe Beta"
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
              title="AI Virtual Try-On (consent & private photo queue)"
              className="px-2.5 min-h-[34px] text-[11px] font-semibold bg-[#0B1130] text-[#F3F1FF] border border-[#232E66] hover:border-[#3B82F6] rounded-lg inline-flex items-center gap-1.5 cursor-pointer shadow-md whitespace-nowrap"
            >
              <Sparkles className="w-3 h-3 text-[#C084FC]" />
              <span className="hidden sm:inline">Try-On</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveSheet(null);
                setPrintProofOpen(true);
              }}
              title="Choose printing technique & export 300 DPI PNG, PDF, SVG & CMYK TIFF"
              className="px-2.5 min-h-[34px] text-[11px] font-semibold bg-[#0B1130] text-[#F3F1FF] border border-[#232E66] hover:border-[#3B82F6] rounded-lg inline-flex items-center gap-1.5 cursor-pointer shadow-md whitespace-nowrap"
            >
              <Printer className="w-3 h-3 text-[#60A5FA]" />
              <span className="hidden sm:inline">Print Proof</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setAutoSpin(false);
                viewportRef.current?.focusPreset('collar');
              }}
              aria-label="Inspect detail"
              title="Inspect fine stitch & collar detail"
              className="px-2.5 min-h-[34px] text-[11px] font-semibold bg-[#0B1130] text-[#F3F1FF] border border-[#232E66] hover:border-[#A855F7] rounded-lg inline-flex items-center gap-1.5 cursor-pointer shadow-md"
            >
              <ZoomIn className="w-3 h-3 text-[#C084FC]" />
              <span className="hidden sm:inline">Detail</span>
            </button>

            <button
              type="button"
              onClick={cycleWindMode}
              aria-label={`Wind mode: ${windLabel}`}
              title="Cycle live cloth wind speed"
              className="px-2.5 min-h-[34px] text-[11px] font-semibold bg-[#0B1130] text-[#F3F1FF] border border-[#232E66] hover:border-[#A855F7] rounded-lg inline-flex items-center gap-1.5 cursor-pointer shadow-md"
            >
              <Wind className={`w-3 h-3 ${windMode === 'still' ? 'text-[#A7B0D6]' : 'text-[#C084FC]'}`} />
              <span className="hidden sm:inline">{windLabel}</span>
            </button>

            <button
              type="button"
              onClick={cycleLightingMood}
              aria-label={`Stage lighting: ${lightingLabel}`}
              title="Switch stage lighting mood"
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
              title="Toggle 360-degree rotation"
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
              title={isFullscreen ? 'Exit Full Screen' : 'Enter Full Screen'}
              className="px-2.5 min-h-[34px] text-[11px] font-semibold bg-[#0B1130] text-[#F3F1FF] border border-[#232E66] hover:border-[#60A5FA] rounded-lg inline-flex items-center gap-1.5 cursor-pointer shadow-md whitespace-nowrap"
            >
              {isFullscreen ? (
                <Minimize2 className="w-3 h-3 text-[#60A5FA]" />
              ) : (
                <Maximize2 className="w-3 h-3 text-[#60A5FA]" />
              )}
              <span className="hidden sm:inline">
                {isFullscreen ? 'Exit Full' : 'Full Screen'}
              </span>
            </button>
          </div>
        </div>

        {/* Floating Cloth Description Card (opened garment details, zero backdrop-blur) */}
        {clothInfoOpen && activeSheet === null && !stripHidden && (
          <aside
            data-testid="studio-cloth-description"
            onClick={(e) => e.stopPropagation()}
            className="absolute top-[74px] sm:top-14 left-3 right-3 sm:right-auto sm:left-6 z-20 sm:w-[340px] bg-[#0B1130] border border-[#232E66] rounded-2xl shadow-2xl p-3.5 text-xs text-[#F3F1FF] space-y-2"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[10px] font-mono-tabular uppercase tracking-wider text-[#C084FC]">
                  <span>{activeGarmentMeta.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>${activeLivePrice} Base</span>
                </div>
                <h2 className="font-display text-sm font-bold leading-snug text-[#F3F1FF]">
                  {activeGarmentMeta.label} — {activeGarmentMeta.subtitle}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setClothInfoOpen(false)}
                aria-label="Hide cloth description"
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
                <span className="text-[#C084FC] font-medium">Fabric: </span>
                {activeGarmentMeta.fabricSpec}
              </p>
              <p>
                <span className="text-[#C084FC] font-medium">Fit: </span>
                {activeGarmentMeta.fitGuide}
              </p>
            </div>
          </aside>
        )}

        {/* COMPACT TAP-TO-EXPAND DRAWER SHEET */}
        {!stripHidden && activeSheet !== null && (
          <div
            role="dialog"
            aria-label={`${activeSheet} studio controls`}
            className="ascent-sheet-in fixed md:absolute left-2 right-2 md:left-1/2 md:-translate-x-1/2 md:w-[min(800px,94vw)] bottom-[66px] sm:bottom-[70px] z-20 bg-[#0B1130] border border-[#232E66] rounded-2xl shadow-2xl overflow-hidden text-[#F3F1FF]"
          >
            <div className="px-3.5 py-2 border-b border-[#232E66] flex items-center justify-between gap-2 bg-[#060A1F]">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-xs font-semibold tracking-wide text-[#C084FC] uppercase">
                  {activeSheet === 'designs'
                    ? isJerseyKitOnly
                      ? 'Jersey Kit · Name, Number & Club/Country Only'
                      : 'Artwork Library · Direct Press'
                    : activeSheet === 'cloth'
                      ? 'Clothing Catalog · Description · Dye · Size'
                      : 'Placement · Zones · Export'}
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
                aria-label="Collapse controls"
                className="p-1.5 min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg text-[#A7B0D6] hover:text-[#F3F1FF] hover:bg-[#121A44] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div
              className={`p-3 overflow-y-auto space-y-2.5 ${
                activeSheet === 'designs' && isJerseyKitOnly
                  ? 'max-h-[45dvh]'
                  : 'max-h-[38dvh]'
              }`}
            >
              {/* SHEET 1: DESIGNS OR JERSEY KIT ONLY */}
              {activeSheet === 'designs' &&
                (isJerseyKitOnly ? (
                  <JerseyKitCustomizer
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
                  />
                ) : (
                  <StudioDesignPicker
                    garment={config.garment}
                    color={config.color}
                    activeSide={config.activeSide}
                    sideLayers={sideLayers}
                    selectedLayer={selectedLayer}
                    stackMode={stackMode}
                    searchQuery={designSearchQuery}
                    colorEditionCount={colorEditionDesigns.length}
                    filteredDesigns={filteredDesigns}
                    collectionFilter={collectionFilter}
                    category={category}
                    expandDesigns={expandDesigns}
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
                    onToggleExpand={() => setExpandDesigns((v) => !v)}
                    onSelectDesign={handleSelectDesign}
                    onPickGalleryFile={handlePickGalleryFile}
                    onChangeCustomName={setCustomDesignName}
                    onChangeNameSizeTier={setNameSizeTier}
                    onToggleRemoveUploadBg={handleToggleRemoveUploadBg}
                    onChangeUploadBgMode={handleChangeUploadBgMode}
                    onChangeUploadBgTolerance={handleChangeUploadBgTolerance}
                    onApplyNamePrintOnly={handleApplyNamePrintOnly}
                    onApplyGalleryUpload={handleApplyGalleryUpload}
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
                          {tab.label}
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
                        {getToneLabel(config.fabricToneHex, config.color)}
                      </span>
                      <button
                        type="button"
                        onClick={onOpenSizeGuide}
                        className="px-2.5 min-h-[34px] text-[11px] font-semibold rounded-lg border border-[#232E66] bg-[#060A1F] hover:border-[#A855F7] text-[#C084FC] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Ruler className="w-3.5 h-3.5" />
                        <span>Size Guide</span>
                      </button>
                    </div>
                  </div>

                  {/* Photo Cloth Pack: Same Design Across Hoodie, T-Shirt & Shirt */}
                  <div className="p-2.5 rounded-xl bg-[#060A1F] border border-[#232E66] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2 overflow-x-auto">
                      {(['tshirt', 'shirt', 'hoodie'] as const).map((gId) => {
                        const isSelected = config.garment === gId;
                        const label =
                          gId === 'tshirt' ? 'T-Shirt' : gId === 'shirt' ? 'Shirt' : 'Hoodie';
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
                              <span className="block text-[9px] text-[#A7B0D6]">Same Print</span>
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
                      <span>Apply Atelier + Sleeve Print</span>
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
                              {item.label}
                            </span>
                            <span
                              className={`block text-[10px] font-mono-tabular font-bold ${
                                active ? 'text-white' : 'text-[#C084FC]'
                              }`}
                            >
                              ${getLiveGarmentPrice(item.id, item.price)}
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
                        {activeGarmentMeta.label} · {activeGarmentMeta.subtitle}
                      </span>
                      <span className="font-mono-tabular text-[11px] font-semibold text-[#C084FC]">
                        ${activeLivePrice}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#E2DDFF] leading-relaxed">
                      {activeGarmentMeta.description}
                    </p>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-[#A7B0D6] pt-1 border-t border-[#232E66]">
                      <span>
                        <strong className="text-[#C084FC]">Fabric:</strong> {activeGarmentMeta.fabricSpec}
                      </span>
                      <span>
                        <strong className="text-[#C084FC]">Fit:</strong> {activeGarmentMeta.fitGuide}
                      </span>
                    </div>
                  </div>

                  {/* Fabric Dye Swatches */}
                  <div className="flex items-center gap-1.5 overflow-x-auto pt-0.5">
                    <span className="text-xs text-[#A7B0D6] shrink-0 mr-1">Fabric Dye</span>
                    {GARMENT_COLOR_PRESETS.map((preset) => {
                      const active =
                        (config.fabricToneHex ?? '').toLowerCase() ===
                        preset.hex.toLowerCase();
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          title={preset.label}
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
                          aria-label={`Dye garment ${preset.label}`}
                        />
                      );
                    })}
                    <label
                      title="Custom fabric color"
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
                        aria-label="Pick custom fabric color"
                        className="h-4 w-4 cursor-pointer rounded border-0 bg-transparent p-0"
                      />
                      Custom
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
                        Reset
                      </button>
                    )}
                  </div>

                  {/* Size Selector */}
                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <div className="flex items-center gap-1.5 overflow-x-auto">
                      <span className="text-xs text-[#A7B0D6] shrink-0 mr-1">Size</span>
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
                      <span className="hidden sm:inline">Fit Chart</span>
                    </button>
                  </div>
                </div>
              )}

              {/* SHEET 3: PLACEMENT, PRINT ZONES & EXPORT */}
              {activeSheet === 'adjust' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 overflow-x-auto">
                      <span className="text-xs text-[#A7B0D6] mr-1">Zone:</span>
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
                          {formatSideLabel(s, config.garment)}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Quick Printable Zone Presets + Nudge Controls + Undo/Redo */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#232E66]">
                    <div className="flex flex-wrap items-center gap-1">
                      <span className="text-[11px] font-semibold text-[#A7B0D6] mr-1">
                        Preset:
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
                          {preset.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={handleUndo}
                        disabled={undoStack.length === 0}
                        title="Undo layer change"
                        aria-label="Undo"
                        className="h-7 w-7 flex items-center justify-center rounded-md border border-[#232E66] bg-[#060A1F] text-[#E2DDFF] disabled:opacity-35 hover:border-[#60A5FA] cursor-pointer disabled:cursor-not-allowed"
                      >
                        <Undo2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={handleRedo}
                        disabled={redoStack.length === 0}
                        title="Redo layer change"
                        aria-label="Redo"
                        className="h-7 w-7 flex items-center justify-center rounded-md border border-[#232E66] bg-[#060A1F] text-[#E2DDFF] disabled:opacity-35 hover:border-[#60A5FA] cursor-pointer disabled:cursor-not-allowed"
                      >
                        <Redo2 className="w-3.5 h-3.5" />
                      </button>
                      {selectedLayer && (
                        <div className="flex items-center gap-0.5 ml-1 pl-1.5 border-l border-[#232E66]">
                          <button
                            type="button"
                            onClick={() => handleNudgeLayer(-0.04, 0)}
                            aria-label="Nudge left"
                            className="h-7 w-7 flex items-center justify-center rounded-md border border-[#232E66] bg-[#060A1F] hover:border-[#2563EB] cursor-pointer"
                          >
                            <ArrowLeft className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleNudgeLayer(0, 0.04)}
                            aria-label="Nudge up"
                            className="h-7 w-7 flex items-center justify-center rounded-md border border-[#232E66] bg-[#060A1F] hover:border-[#2563EB] cursor-pointer"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleNudgeLayer(0, -0.04)}
                            aria-label="Nudge down"
                            className="h-7 w-7 flex items-center justify-center rounded-md border border-[#232E66] bg-[#060A1F] hover:border-[#2563EB] cursor-pointer"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleNudgeLayer(0.04, 0)}
                            aria-label="Nudge right"
                            className="h-7 w-7 flex items-center justify-center rounded-md border border-[#232E66] bg-[#060A1F] hover:border-[#2563EB] cursor-pointer"
                          >
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center p-0.5 bg-[#060A1F] border border-[#232E66] rounded-lg">
                      <button
                        type="button"
                        onClick={() => setInteractionMode('rotate')}
                        className={`px-3 min-h-[36px] text-xs font-medium rounded-md inline-flex items-center gap-1.5 cursor-pointer ${
                          interactionMode === 'rotate'
                            ? 'bg-[#121A44] text-white'
                            : 'text-[#A7B0D6] hover:text-[#F3F1FF]'
                        }`}
                      >
                        <RotateCw className="w-3.5 h-3.5" />
                        Rotate 3D
                      </button>
                      <button
                        type="button"
                        onClick={() => setInteractionMode('move')}
                        className={`px-3 min-h-[36px] text-xs font-medium rounded-md inline-flex items-center gap-1.5 cursor-pointer ${
                          interactionMode === 'move'
                            ? 'bg-[#9333EA] text-white'
                            : 'text-[#A7B0D6] hover:text-[#F3F1FF]'
                        }`}
                      >
                        <Move className="w-3.5 h-3.5" />
                        Drag Art
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setShowHandles((v) => !v)}
                        className={`px-2.5 min-h-[36px] text-xs font-medium rounded-lg border inline-flex items-center gap-1.5 cursor-pointer ${
                          showHandles
                            ? 'bg-[#121A44] text-[#F3F1FF] border-[#A855F7]/70'
                            : 'bg-[#060A1F] text-[#A7B0D6] border-[#232E66]'
                        }`}
                      >
                        {showHandles ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        {showHandles ? 'Box On' : 'Box Off'}
                      </button>

                      <button
                        type="button"
                        onClick={() => setAutoSpin((v) => !v)}
                        className={`px-2.5 min-h-[36px] text-xs font-medium rounded-lg border cursor-pointer ${
                          autoSpin
                            ? 'bg-[#9333EA] text-white border-[#A855F7]'
                            : 'bg-[#060A1F] text-[#E2DDFF] border-[#232E66]'
                        }`}
                      >
                        {autoSpin ? 'Spinning' : 'Spin'}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (!clothPhysicsEnabled) setClothPhysicsEnabled(true);
                          clothPhysics.triggerShake(1.3);
                        }}
                        className="px-2.5 min-h-[36px] text-xs font-medium text-[#C084FC] bg-[#060A1F] border border-[#232E66] hover:border-[#A855F7] rounded-lg inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Waves className="w-3.5 h-3.5" />
                        Shake
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setAutoSpin(false);
                          viewportRef.current?.resetCamera();
                        }}
                        aria-label="Reset 3D view"
                        className="p-2 min-h-[36px] min-w-[36px] flex items-center justify-center text-[#E2DDFF] bg-[#060A1F] border border-[#232E66] rounded-lg cursor-pointer hover:border-[#A855F7]"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={handleExportPng}
                        aria-label="Download PNG"
                        className="p-2 min-h-[36px] min-w-[36px] flex items-center justify-center text-[#E2DDFF] bg-[#060A1F] border border-[#232E66] rounded-lg cursor-pointer hover:border-[#A855F7]"
                      >
                        <Download className="w-3.5 h-3.5" />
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
                                  ? 'Number Size:'
                                  : layerKind === 'jersey_club_country'
                                    ? 'Club Crest Size:'
                                    : isKit
                                      ? 'Name Size:'
                                      : 'Design Size:'}
                              </span>
                              {tiers.map((tier) => {
                                const isActive = activeTier === tier;
                                const tierLabel = isKit
                                  ? NAME_TIER_LABELS[tier as NameSizeTier]
                                  : DESIGN_TIER_LABELS[tier as DesignSizeTier];
                                const tierPrice = isKit
                                  ? NAME_TIER_PRICES[tier as NameSizeTier]
                                  : DESIGN_TIER_PRICES[tier as DesignSizeTier];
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
                                    {tierLabel} (+${tierPrice})
                                  </button>
                                );
                              })}
                            </div>
                            <span className="text-[10px] font-mono-tabular text-emerald-400">
                              Move / Rotate: $0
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
                          <span className="w-7">Size</span>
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
                          <span className="w-7">Rot</span>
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
                            ? `Number #${selectedLayer.customText || selectedLayer.label || '10'}`
                            : selectedLayer.kind === 'jersey_club_country'
                              ? `Club / Country "${selectedLayer.customText || selectedLayer.label || 'Club'}"`
                              : selectedLayer.kind === 'custom_name'
                                ? `Name "${selectedLayer.customText || selectedLayer.label || 'Text'}"`
                                : selectedLayer.label || formatDesignLabel(activeDesignMeta)}{' '}
                          ({Math.round(selectedLayer.scale * 100)}% ·{' '}
                          {Math.round(selectedLayer.rotation)}° · +$
                          {getLayerPrice(
                            inferLayerKind(selectedLayer),
                            resolveEffectiveLayerTier(selectedLayer),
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
                              {selectedLayer.removeBg !== false ? 'BG Cutout ✓' : 'Remove BG'}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => updateSelectedLayer({ x: 0, y: 0.1, rotation: 0 })}
                            className="px-2.5 min-h-[34px] text-xs bg-[#060A1F] border border-[#232E66] rounded-lg cursor-pointer hover:border-[#A855F7]"
                          >
                            Center
                          </button>
                          <button
                            type="button"
                            onClick={handleDuplicateLayer}
                            className="px-2.5 min-h-[34px] text-xs bg-[#060A1F] border border-[#232E66] rounded-lg inline-flex items-center gap-1 cursor-pointer hover:border-[#60A5FA]"
                          >
                            <Copy className="w-3 h-3 text-[#60A5FA]" />
                            Duplicate
                          </button>
                          <button
                            type="button"
                            onClick={handleMirrorToOppositeSide}
                            className="px-2.5 min-h-[34px] text-xs bg-[#060A1F] border border-[#232E66] rounded-lg inline-flex items-center gap-1 cursor-pointer hover:border-[#A855F7]"
                          >
                            <FlipHorizontal2 className="w-3 h-3" />
                            Mirror Side
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteLayer(selectedLayer.id)}
                            aria-label="Delete selected design"
                            className="px-2.5 min-h-[34px] text-xs font-semibold text-red-400 bg-[#060A1F] border border-[#232E66] rounded-lg cursor-pointer hover:border-red-500 inline-flex items-center gap-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Delete
                          </button>
                        </div>
                      </div>

                      {/* Print Technique, Opacity, Grid Snap, Guides & Live Physical mm / DPI Readout */}
                      <div className="mt-2 pt-2 border-t border-[#232E66]/70 grid gap-2 sm:grid-cols-2 lg:grid-cols-4 items-center">
                        <label className="text-[11px] text-[#A7B0D6] flex items-center gap-1.5 min-w-0">
                          <span className="shrink-0">Print:</span>
                          <select
                            value={(config.printTechnique as PrintTechniqueId) || 'dtg'}
                            onChange={(e) =>
                              onChangeConfig((prev) => ({
                                ...prev,
                                printTechnique: e.target.value as PrintTechniqueId,
                              }))
                            }
                            aria-label="Print technique"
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
                          <span className="shrink-0">Opacity</span>
                          <input
                            type="range"
                            min={10}
                            max={100}
                            step={5}
                            value={Math.round(((selectedLayer.opacity ?? 1) * 100))}
                            onChange={(e) =>
                              updateSelectedLayer({ opacity: Number(e.target.value) / 100 })
                            }
                            aria-label="Layer opacity"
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
                            className={`h-8 px-2.5 rounded-lg border text-[11px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                              snapToGrid
                                ? 'bg-[#2563EB] text-white border-[#60A5FA]'
                                : 'bg-[#060A1F] text-[#A7B0D6] border-[#232E66] hover:border-[#60A5FA]'
                            }`}
                          >
                            Snap {snapToGrid ? 'On' : 'Off'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowGuides((v) => !v)}
                            className={`h-8 px-2.5 rounded-lg border text-[11px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                              showGuides
                                ? 'bg-[#9333EA] text-white border-[#C084FC]'
                                : 'bg-[#060A1F] text-[#A7B0D6] border-[#232E66] hover:border-[#A855F7]'
                            }`}
                          >
                            Guides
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
                                {Math.round(phys.widthMm)}×{Math.round(phys.heightMm)} mm · {tech.shortLabel}
                                {warn ? ' · Edge Alert' : ''}
                              </span>
                            );
                          })()}
                        </div>
                      </div>

                      {!isJerseyKitOnly && selectedLayer.removeBg !== false && (
                        <div className="p-2.5 rounded-xl bg-[#060A1F] border border-[#232E66] flex flex-wrap items-center justify-between gap-2.5">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[11px] font-semibold text-[#C084FC]">
                              BG Cut Mode:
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
                                {m.label}
                              </button>
                            ))}
                          </div>

                          <label className="flex items-center gap-2 text-[11px] text-[#A7B0D6]">
                            <span>Edge Trim</span>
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
                        ? `Open Kit Setup to add Player Name, Jersey Number, or Club / Country on ${formatSideLabel(config.activeSide, config.garment)}.`
                        : `Tap any design on the 3D surface or open Designs to add graphics or photos on ${formatSideLabel(config.activeSide, config.garment)}.`}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Optional Compact Popular Items Quick-Switch Shelf */}
        {!stripHidden && popularShelfOpen && (
          <div className="fixed md:absolute left-2 right-2 bottom-[66px] sm:bottom-[68px] z-20 rounded-2xl border border-[#232E66] bg-[#080F2B]/96 p-2.5 shadow-2xl">
            <div className="flex items-center justify-between mb-2 px-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#93C5FD]">
                Popular 3D Items — Quick Switch
              </span>
              <button
                type="button"
                onClick={() => setPopularShelfOpen(false)}
                aria-label="Close popular items shelf"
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
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* CLEAN BOTTOM STUDIO DOCK */}
        {!stripHidden ? (
          <div className="fixed md:absolute left-2 right-2 md:left-1/2 md:-translate-x-1/2 md:w-auto bottom-2.5 z-20 flex justify-center pointer-events-none">
            <div className="pointer-events-auto w-full md:w-auto bg-[#060A1F] border border-[#232E66] rounded-2xl shadow-2xl p-1 flex items-center justify-between md:justify-center gap-1">
              <button
                type="button"
                data-testid="dock-designs-or-kit"
                onClick={() => {
                  setPopularShelfOpen(false);
                  toggleSheet('designs');
                }}
                className={`flex-1 md:flex-initial px-2 sm:px-3.5 min-h-[44px] md:min-h-[38px] text-[11px] sm:text-xs font-semibold rounded-xl inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  activeSheet === 'designs'
                    ? 'bg-[#2563EB] text-white'
                    : 'text-[#F3F1FF] hover:bg-[#121A44]'
                }`}
              >
                <Palette
                  className={`w-3.5 h-3.5 shrink-0 ${
                    activeSheet === 'designs' ? 'text-white' : 'text-[#60A5FA]'
                  }`}
                />
                <span>{isJerseyKitOnly ? 'Kit Setup' : 'Designs'}</span>
              </button>

              <button
                type="button"
                data-testid="dock-cloth"
                onClick={() => {
                  setPopularShelfOpen(false);
                  toggleSheet('cloth');
                }}
                className={`flex-1 md:flex-initial px-2 sm:px-3.5 min-h-[44px] md:min-h-[38px] text-[11px] sm:text-xs font-semibold rounded-xl inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  activeSheet === 'cloth'
                    ? 'bg-[#2563EB] text-white'
                    : 'text-[#F3F1FF] hover:bg-[#121A44]'
                }`}
              >
                <GarmentSilhouetteIcon
                  garment={config.garment}
                  className="w-3.5 h-3.5 shrink-0"
                />
                <span className="truncate max-w-[74px] sm:max-w-none">
                  {activeGarmentMeta.label}
                </span>
              </button>

              <button
                type="button"
                onClick={handleCycleSide}
                title="Cycle printable zone"
                className="flex-1 md:flex-initial px-2 sm:px-3.5 min-h-[44px] md:min-h-[38px] text-[11px] sm:text-xs font-semibold rounded-xl inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer text-[#F3F1FF] hover:bg-[#121A44] transition-colors"
              >
                <FlipHorizontal2 className="w-3.5 h-3.5 text-[#C084FC] shrink-0" />
                <span className="truncate max-w-[68px] sm:max-w-none">
                  {formatSideLabel(config.activeSide, config.garment)}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setPopularShelfOpen(false);
                  toggleSheet('adjust');
                }}
                className={`flex-1 md:flex-initial px-2 sm:px-3.5 min-h-[44px] md:min-h-[38px] text-[11px] sm:text-xs font-semibold rounded-xl inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  activeSheet === 'adjust'
                    ? 'bg-[#2563EB] text-white'
                    : 'text-[#F3F1FF] hover:bg-[#121A44]'
                }`}
              >
                <SlidersHorizontal
                  className={`w-3.5 h-3.5 shrink-0 ${
                    activeSheet === 'adjust' ? 'text-white' : 'text-[#60A5FA]'
                  }`}
                />
                <span>Adjust</span>
              </button>

              <button
                type="button"
                data-testid="dock-popular-shelf"
                onClick={() => {
                  setActiveSheet(null);
                  setPopularShelfOpen((v) => !v);
                }}
                title="Toggle Popular Items shelf"
                className={`hidden sm:inline-flex px-3 min-h-[38px] text-xs font-semibold rounded-xl items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  popularShelfOpen
                    ? 'bg-[#7C3AED] text-white'
                    : 'text-[#F3F1FF] hover:bg-[#121A44]'
                }`}
              >
                <Grid2x2 className={`w-3.5 h-3.5 ${popularShelfOpen ? 'text-white' : 'text-[#C084FC]'}`} />
                <span>Popular</span>
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setStripHidden(false)}
            className="fixed md:absolute left-1/2 -translate-x-1/2 bottom-2.5 z-20 px-4 min-h-[40px] bg-[#0B1130] border border-[#232E66] rounded-xl text-xs font-semibold text-[#F3F1FF] shadow-xl cursor-pointer"
          >
            Show Controls
          </button>
        )}
      </div>

      {/* 360-Degree Quick Look Modal */}
      <QuickLookModal
        open={quickLookOpen}
        config={config}
        initialLightingMood={lightingMood}
        windMode={windMode}
        onClose={() => setQuickLookOpen(false)}
      />

      <StandardArModal
        open={arModalOpen}
        garment={config.garment}
        garmentLabel={activeGarmentMeta.label}
        color={config.color}
        toneHex={config.fabricToneHex}
        glbUrl={activeModel3dUrl}
        onExportCustomizedGlb={() => viewportRef.current?.exportCustomizedGlb() ?? Promise.resolve(null)}
        onExportCustomizedUsdz={() => viewportRef.current?.exportCustomizedUsdz() ?? Promise.resolve(null)}
        onClose={() => setArModalOpen(false)}
        onOpenLiveBeta={() => {
          setArModalOpen(false);
          setLiveArBetaOpen(true);
        }}
      />

      <LiveBodyArBeta
        open={liveArBetaOpen}
        garment={config.garment}
        garmentLabel={activeGarmentMeta.label}
        color={config.color}
        toneHex={config.fabricToneHex}
        layers={config.layers}
        onClose={() => setLiveArBetaOpen(false)}
      />

      <VirtualTryOnModal
        open={tryOnOpen}
        garment={config.garment}
        garmentLabel={activeGarmentMeta.label}
        color={config.color}
        toneHex={config.fabricToneHex}
        getGarmentReferenceDataUrl={() => viewportRef.current?.captureSnapshot() ?? null}
        onClose={() => setTryOnOpen(false)}
      />

      <PrintProofModal
        open={printProofOpen}
        garment={config.garment}
        garmentLabel={activeGarmentMeta.label}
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
                    ? 'Order Confirmed'
                    : checkoutMode
                      ? 'Checkout · Card or Cash'
                      : 'Your Shopping Cart'}
                </h2>
                <p className="text-xs text-[#A7B0D6]">
                  {confirmedOrder
                    ? `${confirmedOrder.orderNumber} · Receipt & confirmation saved`
                    : `${cartCount} ${cartCount === 1 ? 'item' : 'items'} · Total $${cartSubtotal.toFixed(2)}`}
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
                      {confirmedOrder.paymentMethod === 'credit_card'
                        ? `Paid via ${confirmedOrder.cardBrand || 'Card'} •••• ${confirmedOrder.cardLast4 || '0000'}`
                        : 'Cash Order Verified — WhatsApp Summary Ready'}
                    </div>
                    <p className="text-xs">
                      Order Number:{' '}
                      <strong className="font-mono-tabular">{confirmedOrder.orderNumber}</strong>
                    </p>
                    <p className="text-xs text-emerald-200/90">
                      Confirmation saved for <strong>{confirmedOrder.customerEmail}</strong> &amp; Owner Dashboard.
                    </p>
                  </div>

                  <div className="p-4 bg-[#060A1F] border border-[#232E66] rounded-xl space-y-3">
                    <p className="text-xs text-[#E2DDFF] leading-relaxed">
                      {confirmedOrder.paymentMethod === 'cash_whatsapp'
                        ? 'Your numbered order summary has been prepared for '
                        : 'Send your numbered order summary & custom requests to '}
                      <strong className="font-mono-tabular text-[#C084FC]">
                        {OWNER_WHATSAPP_DISPLAY}
                      </strong>
                      .
                    </p>

                    <div>
                      <label
                        htmlFor="whatsapp-order-note"
                        className="block text-[11px] font-semibold text-[#C084FC] mb-1.5"
                      >
                        Custom Notes or Special Requests (included in WhatsApp summary)
                      </label>
                      <textarea
                        id="whatsapp-order-note"
                        rows={2}
                        maxLength={280}
                        value={whatsappOrderNote}
                        onChange={(e) => setWhatsappOrderNote(e.target.value)}
                        placeholder="Add sizing preference, gift note, or delivery instructions..."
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
                          {confirmedOrder.paymentMethod === 'cash_whatsapp'
                            ? 'Open WhatsApp'
                            : 'Send via WhatsApp'}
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
                        {copiedWhatsappMsg ? 'Order Text Copied ✓' : 'Copy Order Text'}
                      </button>
                    </div>
                  </div>

                  <div className="bg-[#060A1F] border border-[#232E66] rounded-xl p-4 space-y-2 text-xs">
                    <div className="flex justify-between">
                      <span className="text-[#A7B0D6]">Recipient</span>
                      <span className="font-semibold">{confirmedOrder.customerName}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#A7B0D6]">Phone</span>
                      <span className="font-semibold font-mono-tabular">
                        {confirmedOrder.phone}
                        {confirmedOrder.phoneVerified ? ' (Verified ✓)' : ''}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#A7B0D6]">Delivery Address</span>
                      <span className="font-semibold text-right">
                        {confirmedOrder.shippingAddress}, {confirmedOrder.city}
                      </span>
                    </div>
                    {confirmedOrder.basePriceTotal !== undefined && (
                      <div className="pt-2 border-t border-[#232E66] space-y-1 font-mono-tabular text-[11px]">
                        <div className="flex justify-between text-[#A7B0D6]">
                          <span className="font-sans">Base Clothing Total</span>
                          <span>${confirmedOrder.basePriceTotal.toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between text-[#A7B0D6]">
                          <span className="font-sans">Design Charges</span>
                          <span>+${(confirmedOrder.designsTotal ?? 0).toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between text-[#A7B0D6]">
                          <span className="font-sans">Custom Name Charges</span>
                          <span>+${(confirmedOrder.namesTotal ?? 0).toFixed(2)}</span>
                        </div>
                        {confirmedOrder.promoCode && confirmedOrder.discountAmount ? (
                          <div className="flex justify-between text-emerald-400">
                            <span className="font-sans">Promo ({confirmedOrder.promoCode})</span>
                            <span>-${confirmedOrder.discountAmount.toFixed(2)}</span>
                          </div>
                        ) : null}
                      </div>
                    )}
                    <div className="flex justify-between text-[11px] text-[#A7B0D6]">
                      <span>Shipping &amp; tax</span>
                      <span className="font-mono-tabular">
                        +${((confirmedOrder.shippingUsd ?? 0) + (confirmedOrder.taxUsd ?? 0)).toFixed(2)}
                      </span>
                    </div>
                    <div className="flex justify-between pt-2 border-t border-[#232E66] text-sm font-bold">
                      <span>
                        {confirmedOrder.paymentMethod === 'credit_card'
                          ? 'Total Paid'
                          : 'Total Due on Delivery'}
                      </span>
                      <span className="font-mono-tabular text-[#C084FC]">
                        ${confirmedOrder.totalAmount.toFixed(2)}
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
                    Continue Designing
                  </button>
                </div>
              ) : checkoutMode ? (
                <form onSubmit={handleCheckoutSubmit} className="space-y-4">
                  <div className="space-y-2">
                    <span className="block text-xs font-semibold text-[#E2DDFF]">
                      Choose Payment Method
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setPaymentMethod('credit_card');
                          setCheckoutError(null);
                        }}
                        className={`p-3 rounded-xl border text-left cursor-pointer transition-colors ${
                          paymentMethod === 'credit_card'
                            ? 'bg-[#9333EA] border-[#A855F7] text-white'
                            : 'bg-[#060A1F] border-[#232E66] text-[#E2DDFF] hover:border-[#A855F7]'
                        }`}
                      >
                        <CreditCard className="w-4 h-4 mb-1.5" />
                        <span className="block text-xs font-bold">Credit Card</span>
                        <span
                          className={`block text-[10px] ${
                            paymentMethod === 'credit_card' ? 'text-purple-100' : 'text-[#A7B0D6]'
                          }`}
                        >
                          Instant paid receipt
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setPaymentMethod('cash_whatsapp');
                          setCheckoutError(null);
                        }}
                        className={`p-3 rounded-xl border text-left cursor-pointer transition-colors ${
                          paymentMethod === 'cash_whatsapp'
                            ? 'bg-emerald-700 border-emerald-600 text-white'
                            : 'bg-[#060A1F] border-[#232E66] text-[#E2DDFF] hover:border-[#A855F7]'
                        }`}
                      >
                        <MessageCircle className="w-4 h-4 mb-1.5" />
                        <span className="block text-xs font-bold">Pay by Cash</span>
                        <span
                          className={`block text-[10px] ${
                            paymentMethod === 'cash_whatsapp' ? 'text-emerald-100' : 'text-[#A7B0D6]'
                          }`}
                        >
                          WhatsApp +964 750 829 2450
                        </span>
                      </button>
                    </div>
                  </div>

                  {checkoutError && (
                    <div className="p-3 bg-red-950/60 border border-red-800/70 text-red-300 text-xs rounded-lg">
                      {checkoutError}
                    </div>
                  )}

                  {paymentMethod === 'credit_card' ? (
                    <div className="p-3.5 bg-[#060A1F] border border-[#232E66] rounded-xl space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-[#F3F1FF] inline-flex items-center gap-1.5">
                          <CreditCard className="w-3.5 h-3.5 text-[#C084FC]" />
                          Card Details
                        </span>
                        <span className="text-[11px] font-mono-tabular font-semibold text-[#C084FC]">
                          {detectedCardBrand}
                        </span>
                      </div>

                      <div>
                        <label className="block text-[11px] text-[#A7B0D6] mb-1">
                          Cardholder Name
                        </label>
                        <input
                          type="text"
                          required
                          value={cardHolderName}
                          onChange={(e) => setCardHolderName(e.target.value)}
                          placeholder="Name on card"
                          className="w-full px-3 py-2 text-base sm:text-sm bg-[#0B1130] text-[#F3F1FF] border border-[#232E66] rounded-lg focus:outline-none focus:border-[#A855F7]"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] text-[#A7B0D6] mb-1">
                          Card Number
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          autoComplete="cc-number"
                          required
                          value={cardNumber}
                          onChange={(e) =>
                            setCardNumber(formatCardNumberDisplay(e.target.value))
                          }
                          placeholder="1234 5678 9012 3456"
                          className="w-full px-3 py-2 text-base sm:text-sm font-mono-tabular bg-[#0B1130] text-[#F3F1FF] border border-[#232E66] rounded-lg focus:outline-none focus:border-[#A855F7]"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[11px] text-[#A7B0D6] mb-1">
                            Expiry (MM/YY)
                          </label>
                          <input
                            type="text"
                            inputMode="numeric"
                            autoComplete="cc-exp"
                            maxLength={5}
                            required
                            value={cardExpiry}
                            onChange={(e) => setCardExpiry(formatExpiryInput(e.target.value))}
                            placeholder="MM/YY"
                            className="w-full px-3 py-2 text-base sm:text-sm font-mono-tabular bg-[#0B1130] text-[#F3F1FF] border border-[#232E66] rounded-lg focus:outline-none focus:border-[#A855F7]"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-[#A7B0D6] mb-1">
                            CVC
                          </label>
                          <input
                            type="password"
                            inputMode="numeric"
                            autoComplete="cc-csc"
                            maxLength={4}
                            required
                            value={cardCvc}
                            onChange={(e) =>
                              setCardCvc(e.target.value.replace(/\D/g, '').slice(0, 4))
                            }
                            placeholder={detectedCardBrand === 'Amex' ? '4 digits' : '3 digits'}
                            className="w-full px-3 py-2 text-base sm:text-sm font-mono-tabular bg-[#0B1130] text-[#F3F1FF] border border-[#232E66] rounded-lg focus:outline-none focus:border-[#A855F7]"
                          />
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="p-3 bg-[#060A1F] border border-[#232E66] rounded-xl text-xs text-[#E2DDFF] leading-relaxed">
                      Enter your real phone number below. Once confirmed, you will enter our WhatsApp (
                      <strong className="font-mono-tabular text-[#C084FC]">{OWNER_WHATSAPP_DISPLAY}</strong>
                      ) with your order details ready to send.
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-[#E2DDFF] mb-1">
                      Full Name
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
                      Email (for order receipt)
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
                        Real Phone Number (Required)
                      </label>
                      {phoneVerified && !phoneError && (
                        <span className="text-[11px] font-semibold text-emerald-400 inline-flex items-center gap-1">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          Valid Number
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
                          setPhoneError(check.error || 'The phone number does not exist.');
                        } else {
                          setPhoneVerified(true);
                          setPhoneError(null);
                          setPhone(check.formatted || check.normalized);
                          setPhoneFeedback(`Real phone confirmed: ${check.formatted || check.normalized}`);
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
                      Street Address
                    </label>
                    <input
                      type="text"
                      required
                      value={shippingAddress}
                      onChange={(e) => setShippingAddress(e.target.value)}
                      placeholder="420 Atelier Blvd, Apt 4B"
                      className="w-full px-3.5 py-2.5 text-base sm:text-sm bg-[#060A1F] text-[#F3F1FF] border border-[#232E66] rounded-lg focus:outline-none focus:border-[#A855F7]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#E2DDFF] mb-1">
                      City
                    </label>
                    <input
                      type="text"
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="Erbil / Baghdad / Miami"
                      className="w-full px-3.5 py-2.5 text-base sm:text-sm bg-[#060A1F] text-[#F3F1FF] border border-[#232E66] rounded-lg focus:outline-none focus:border-[#A855F7]"
                    />
                  </div>

                  {/* Pre-Payment Itemized Order Price Breakdown */}
                  <div className="p-3.5 bg-[#060A1F] border border-[#232E66] rounded-xl space-y-2 text-xs">
                    <div className="flex items-center justify-between border-b border-[#232E66] pb-1.5">
                      <span className="font-semibold text-[#F3F1FF]">
                        Complete Order Price Breakdown
                      </span>
                      <span className="text-[10px] font-mono-tabular text-emerald-400">
                        Server Verified
                      </span>
                    </div>
                    <div className="space-y-1 font-mono-tabular text-[11px]">
                      <div className="flex justify-between text-[#E2DDFF]">
                        <span className="font-sans">
                          Base Clothing ({cartOrderSummary.itemsCount} item
                          {cartOrderSummary.itemsCount === 1 ? '' : 's'})
                        </span>
                        <span>${cartOrderSummary.basePriceTotal.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between text-[#E2DDFF]">
                        <span className="font-sans">Additional Designs</span>
                        <span>+${cartOrderSummary.designsTotal.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between text-[#E2DDFF]">
                        <span className="font-sans">Custom Names</span>
                        <span>+${cartOrderSummary.namesTotal.toFixed(2)}</span>
                      </div>
                      {cartOrderSummary.promoCode && cartOrderSummary.discountAmount > 0 && (
                        <div className="flex justify-between text-emerald-400">
                          <span className="font-sans">
                            Promo ({cartOrderSummary.promoCode})
                          </span>
                          <span>-${cartOrderSummary.discountAmount.toFixed(2)}</span>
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
                                ? `Name "${cust.label}"`
                                : cust.label}{' '}
                              [{cust.sizeTier} · {cust.side}]
                            </span>
                            <span className="font-mono-tabular text-[#C084FC] shrink-0">
                              +${cust.price.toFixed(2)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="flex justify-between text-[11px] text-[#E2DDFF]">
                      <span>Shipping &amp; tax</span>
                      <span className="font-mono-tabular">+${deliveryUsd.toFixed(2)}</span>
                    </div>
                    <div className="pt-2 border-t border-[#232E66] flex items-center justify-between font-bold text-sm">
                      <span>Final Order Total</span>
                      <span className="font-mono-tabular text-[#C084FC]">
                        ${cartSubtotal.toFixed(2)}
                      </span>
                    </div>
                  </div>

                  <div className="pt-2 flex gap-2">
                    <button
                      type="button"
                      onClick={() => setCheckoutMode(false)}
                      className="px-4 py-2.5 text-sm font-medium bg-[#060A1F] text-[#F3F1FF] border border-[#232E66] rounded-lg cursor-pointer"
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      disabled={placingOrder}
                      className={`flex-1 py-2.5 text-sm font-semibold text-white rounded-lg disabled:opacity-60 cursor-pointer ${
                        paymentMethod === 'credit_card'
                          ? 'bg-[#9333EA] hover:bg-[#A855F7]'
                          : 'bg-emerald-600 hover:bg-emerald-500'
                      }`}
                    >
                      {placingOrder
                        ? 'Verifying & Processing...'
                        : paymentMethod === 'credit_card'
                          ? `Pay by Card · $${cartSubtotal.toFixed(2)}`
                          : `Confirm Cash & Open WhatsApp · $${cartSubtotal.toFixed(2)}`}
                    </button>
                  </div>
                </form>
              ) : cart.length === 0 ? (
                <div className="py-14 text-center space-y-2">
                  <p className="font-display text-base font-semibold">Your cart is empty</p>
                  <p className="text-sm text-[#A7B0D6]">
                    Design your Hoodie, T-Shirt, Shirt, Jacket, Jeans, Dress, or Skirt in 3D and click Add to Cart.
                  </p>
                </div>
              ) : (
                <div className="space-y-3.5">
                  {cart.map((item) => {
                    const gMeta = GARMENT_CATALOG.find((g) => g.id === item.config.garment);
                    const itemBreakdown =
                      item.pricingBreakdown ??
                      calculateGarmentCustomizationPrice({
                        garment: item.config.garment,
                        color: item.config.color,
                        size: item.config.size,
                        layers: item.config.layers,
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
                              alt={gMeta?.label || 'Custom Garment'}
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
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="font-display text-sm font-bold truncate">
                              {gMeta?.label || 'Custom Garment'}
                            </h3>
                            <span className="font-mono-tabular text-sm font-bold text-[#C084FC]">
                              ${(itemBreakdown.unitPrice * item.quantity).toFixed(2)}
                            </span>
                          </div>
                          <p className="text-xs text-[#A7B0D6] capitalize mt-0.5">
                            {item.config.color} · {SIZE_SPECS[item.config.size]?.label || item.config.size}
                          </p>
                          <p className="text-[11px] font-mono-tabular text-[#A7B0D6] mt-0.5">
                            Base ${itemBreakdown.basePrice.toFixed(2)}
                            {itemBreakdown.designsTotal > 0
                              ? ` · Designs +$${itemBreakdown.designsTotal.toFixed(2)}`
                              : ''}
                            {itemBreakdown.namesTotal > 0
                              ? ` · Names +$${itemBreakdown.namesTotal.toFixed(2)}`
                              : ''}
                          </p>
                          <p className="text-[11px] text-[#A7B0D6] mt-0.5 line-clamp-2">
                            Front: {item.frontDesignName} · Back/Sleeves: {item.backDesignName}
                          </p>

                          {itemBreakdown.lineItems.length > 0 && (
                            <div className="mt-1.5 flex flex-wrap gap-1">
                              {itemBreakdown.lineItems.map((line) => (
                                <span
                                  key={line.id}
                                  className="px-1.5 py-0.5 rounded bg-[#121A44] border border-[#232E66] text-[10px] font-mono-tabular text-[#E2DDFF]"
                                >
                                  {line.kind === 'custom_name' ? `"${line.label}"` : line.label} [
                                  {line.sizeTier}] +${line.price}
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
                              <span className="px-2.5 text-xs font-mono-tabular font-semibold">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => onUpdateCartQuantity(item.id, 1)}
                                className="p-2 text-[#E2DDFF] hover:text-[#F3F1FF] cursor-pointer"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={() => onRemoveCartItem(item.id)}
                              className="text-xs text-red-400 hover:underline cursor-pointer"
                            >
                              Remove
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
                        placeholder="Promo code (ASCENT10, NEON15)"
                        data-testid="promo-code-input"
                        className="w-full pl-8 pr-2.5 py-2 text-xs font-mono-tabular bg-[#0B1130] text-[#F3F1FF] border border-[#232E66] rounded-lg focus:outline-none focus:border-[#A855F7]"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={promoValidating}
                      onClick={() => void handleApplyPromoCode()}
                      data-testid="apply-promo-btn"
                      className="px-3 py-2 text-xs font-semibold bg-[#121A44] border border-[#A855F7]/60 text-[#F3F1FF] hover:bg-[#9333EA] rounded-lg cursor-pointer disabled:opacity-60"
                    >
                      {promoValidating ? '...' : 'Apply'}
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
                      <span>Discount ({cartOrderSummary.promoCode})</span>
                      <span className="font-mono-tabular font-semibold">
                        -${cartOrderSummary.discountAmount.toFixed(2)}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center justify-between text-xs text-[#A7B0D6]">
                    <span>Shipping &amp; tax</span>
                    <span className="font-mono-tabular">+${deliveryUsd.toFixed(2)}</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-[#A7B0D6]">Total ({cartCount} items)</span>
                    <span className="font-mono-tabular text-lg font-bold text-[#C084FC]">
                      ${cartSubtotal.toFixed(2)}
                    </span>
                  </div>
                </div>
                <p className="text-[11px] text-[#A7B0D6]">
                  Pay by Credit Card or Cash via WhatsApp ({OWNER_WHATSAPP_DISPLAY})
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setCheckoutError(null);
                    setCheckoutMode(true);
                  }}
                  className="w-full py-3 text-sm font-semibold bg-[#9333EA] text-white rounded-lg hover:bg-[#A855F7] cursor-pointer"
                >
                  Proceed to Checkout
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
          aria-label="Front and Back 3D View"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDualViewOpen(false);
          }}
        >
          <div className="w-full max-w-4xl overflow-hidden rounded-2xl border border-[#232E66] bg-[#0B1130] text-[#F3F1FF] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#232E66] px-5 py-3.5">
              <div>
                <h3 className="text-base font-bold">{activeGarmentMeta.label} — Front &amp; Back 3D Views</h3>
                <p className="text-xs text-[#A7B0D6]">
                  {getToneLabel(config.fabricToneHex, config.color)} · {SIZE_SPECS[config.size].label} · Synchronized color &amp; independent artwork
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDualViewOpen(false)}
                aria-label="Close Front and Back preview"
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
                        {viewSide === 'front' ? 'Front View' : 'Back View'}
                      </span>
                      <span className="text-[11px] font-medium text-[#60A5FA]">
                        {layerCount} {layerCount === 1 ? 'layer' : 'layers'}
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
                        className="rounded-lg bg-[#2563EB] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#1D4ED8] cursor-pointer"
                      >
                        Edit {viewSide === 'front' ? 'Front' : 'Back'}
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
