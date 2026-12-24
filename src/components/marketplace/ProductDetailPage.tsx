import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Box,
  CheckCircle2,
  Flag,
  Heart,
  RotateCcw,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Star,
  Store,
  Truck,
  Wand2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { ClothProductThumbnail } from '../ClothProductThumbnail';

const GarmentViewport3D = lazy(() =>
  import('../GarmentViewport3D').then((m) => ({ default: m.GarmentViewport3D })),
);
import { formatI18nTemplate, formatMoney, getTranslations } from '../../lib/i18n';
import {
  localizeColorName,
  localizeProductDescription,
  localizeProductSubtitle,
  localizeProductTitle,
  localizeReturnPolicy,
  localizeSideLabel,
  localizeSpecKey,
  localizeSpecValue,
} from '../../lib/catalogLocalization';
import { localizeProductSpecValue } from '../../lib/specLocalization';
import { getAverageRating } from '../../lib/marketplace';
import { getInitialProductDetailSize, resolveSelectedSize } from '../../lib/cartSelection';
import { moderateOrReportReviewApi, submitReviewApi } from '../../lib/marketplaceApi';
import {
  calculateBulkLinePricing,
  MAX_ITEM_QUANTITY,
  resolveBulkPricingTiers,
} from '../../lib/pricing';
import { resolveDeliveryPromise } from '../../lib/deliveryPromise';
import type {
  BulkPricingTier,
  CountryCode,
  CurrencyCode,
  FxRateSnapshot,
  LocaleCode,
  MarketplaceProduct,
  PlatformSettings,
  ReviewRecord,
  WishlistCollection,
} from '../../types/marketplace';
import {
  GARMENT_COLOR_PRESETS,
  resolveEditionForToneHex,
  type UserAccount,
} from '../../types/studio';
import { MARKETPLACE_MEDIA } from './marketplaceMedia';
import { ProductCard } from './ProductCard';

interface ProductDetailPageProps {
  product: MarketplaceProduct;
  allProducts: MarketplaceProduct[];
  reviews: ReviewRecord[];
  currency: CurrencyCode;
  locale?: LocaleCode;
  country?: CountryCode;
  governorateOrCity?: string;
  settings?: PlatformSettings;
  fx?: FxRateSnapshot | null;
  account: UserAccount | null;
  wishlistIds: Set<string>;
  wishlistCollections: WishlistCollection[];
  bulkPricingTiers?: BulkPricingTier[];
  onBack: () => void;
  onAddToCart: (p: MarketplaceProduct, options?: { size?: string; color?: string; quantity?: number }) => void;
  onBuyNow: (p: MarketplaceProduct, options?: { size?: string; color?: string; quantity?: number }) => void;
  onToggleWishlist: (p: MarketplaceProduct, collectionId?: string) => void;
  onCustomize: (p: MarketplaceProduct) => void;
  onViewProduct: (p: MarketplaceProduct) => void;
  onReviewCreated: (r: ReviewRecord) => void;
  onToast: (msg: string) => void;
}

export function ProductDetailPage({
  product,
  allProducts,
  reviews,
  currency,
  locale = 'en',
  country = 'IQ',
  governorateOrCity,
  settings,
  fx,
  account,
  wishlistIds,
  wishlistCollections,
  bulkPricingTiers,
  onBack,
  onAddToCart,
  onBuyNow,
  onToggleWishlist,
  onCustomize,
  onViewProduct,
  onReviewCreated,
  onToast,
}: ProductDetailPageProps) {
  const t = getTranslations(locale);
  const fxOpts = fx ? { usdToIqdRate: fx.effectiveRate, iqdRoundingStep: fx.iqdRoundingStep } : undefined;
  const [selectedSize, setSelectedSize] = useState<string>(() => getInitialProductDetailSize(product));
  const [selectedColor, setSelectedColor] = useState<string>(product.colors[0] ?? '');
  const [sizePromptError, setSizePromptError] = useState(false);
  const sizeSectionRef = useRef<HTMLDivElement | null>(null);
  const [quantity, setQuantity] = useState<number>(1);
  const [activeView, setActiveView] = useState<'front' | 'back' | '3d'>('front');
  const [zoomActive, setZoomActive] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState({ x: 50, y: 50 });

  useEffect(() => {
    setSelectedSize(getInitialProductDetailSize(product));
    setSelectedColor(product.colors[0] ?? '');
    setSizePromptError(false);
    setQuantity(1);
    setActiveView('front');
  }, [product.id]);

  const maxAllowedQty =
    typeof product.stockQty === 'number' && Number.isFinite(product.stockQty) && product.stockQty > 0
      ? Math.min(MAX_ITEM_QUANTITY, Math.floor(product.stockQty))
      : MAX_ITEM_QUANTITY;
  const resolvedBulkTiers = resolveBulkPricingTiers(bulkPricingTiers);
  const bulkQuote = calculateBulkLinePricing(product.price, quantity, resolvedBulkTiers);
  const [collectionMenu, setCollectionMenu] = useState(false);

  const matchedTonePreset = (() => {
    const raw = selectedColor.trim().toLowerCase();
    if (!raw) return undefined;
    return GARMENT_COLOR_PRESETS.find(
      (preset) =>
        raw === preset.id ||
        raw === preset.label.toLowerCase() ||
        raw.includes(preset.id) ||
        raw.includes(preset.label.toLowerCase()),
    );
  })();
  const resolvedToneHex = matchedTonePreset?.hex;
  const resolvedGarmentColor = resolvedToneHex
    ? resolveEditionForToneHex(resolvedToneHex, product.garmentColor ?? 'black')
    : selectedColor.toLowerCase().includes('white')
      ? 'white'
      : (product.garmentColor ?? 'black');

  const [revRating, setRevRating] = useState(5);
  const [revTitle, setRevTitle] = useState('');
  const [revBody, setRevBody] = useState('');
  const [revPhoto, setRevPhoto] = useState<string | undefined>(undefined);
  const [submittingRev, setSubmittingRev] = useState(false);

  const avgRating = getAverageRating(product.stats);
  const productReviews = reviews.filter(
    (r) => r.productId === product.id && r.status !== 'removed',
  );
  const related = allProducts
    .filter((p) => p.id !== product.id && p.primaryCategory === product.primaryCategory)
    .slice(0, 4);
  const frequentlyBought = allProducts
    .filter((p) => p.id !== product.id && p.primaryCategory !== product.primaryCategory)
    .slice(0, 3);
  const hasDiscount =
    typeof product.previousPrice === 'number' && product.previousPrice > product.price;

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || file.size > 900_000) {
      onToast(t.reviewPhotoTooLargeToast);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setRevPhoto(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!revBody.trim()) {
      onToast(t.reviewBodyRequiredToast);
      return;
    }
    setSubmittingRev(true);
    try {
      const created = await submitReviewApi({
        productId: product.id,
        rating: revRating,
        title: revTitle.trim() || localizeProductTitle(product, locale),
        body: revBody.trim(),
        photoDataUrl: revPhoto,
        authorName: account?.displayName,
        authorEmail: account?.email,
      });
      onReviewCreated(created);
      setRevTitle('');
      setRevBody('');
      setRevPhoto(undefined);
      onToast(
        created.verifiedPurchase
          ? t.verifiedReviewPublishedToast
          : t.reviewPublishedToast,
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : t.reviewSubmitFailedToast);
    } finally {
      setSubmittingRev(false);
    }
  };

  const handleShare = async () => {
    const locTitle = localizeProductTitle(product, locale);
    const shareText = `${locTitle} — ${formatMoney(product.price, currency, fxOpts)} · Ascent Shop`;
    try {
      if (navigator.share) {
        await navigator.share({ title: locTitle, text: shareText, url: window.location.href });
      } else {
        await navigator.clipboard.writeText(`${shareText} · ${window.location.href}`);
        onToast(t.productLinkCopiedToast);
      }
    } catch {
      // cancelled
    }
  };

  return (
    <div className="space-y-8">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#2563EB] hover:underline dark:text-[#60A5FA]"
      >
        <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
        <span>{t.backToStore}</span>
      </button>

      {/* Main Product Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Gallery */}
        <div className="lg:col-span-6 space-y-3">
          <div
            className={`relative aspect-[4/4.2] w-full overflow-hidden rounded-3xl border border-[#E2E8F0] dark:border-[#232E66] ${
              activeView === '3d'
                ? 'bg-[radial-gradient(ellipse_at_50%_40%,#16214D_0%,#080E27_68%,#040713_100%)]'
                : 'bg-[#F4F5F7] dark:bg-[#0B1130]'
            }`}
            onMouseMove={(e) => {
              if (!zoomActive || activeView === '3d') return;
              const rect = e.currentTarget.getBoundingClientRect();
              const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
              const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
              setZoomOrigin({ x, y });
            }}
            onMouseLeave={() => setZoomOrigin({ x: 50, y: 50 })}
          >
            {activeView === '3d' && product.garmentType ? (
              <Suspense
                fallback={
                  <div className="flex h-full w-full items-center justify-center text-[13px] font-semibold text-white/80">
                    3D…
                  </div>
                }
              >
                <GarmentViewport3D
                  garment={product.garmentType}
                  color={resolvedGarmentColor}
                  fabricToneHex={resolvedToneHex}
                  model3dUrl={product.model3dUrl}
                  size="M"
                  activeSide="front"
                  layers={[]}
                  selectedLayerId={null}
                  interactionMode="rotate"
                  autoSpin
                  readOnlyPreview
                  showHandles={false}
                  onSelectLayer={() => {}}
                  onDesignMove={() => {}}
                />
              </Suspense>
            ) : (
              <div
                className="h-full w-full transition-transform duration-150 ease-out"
                style={
                  zoomActive
                    ? {
                        transform: 'scale(1.85)',
                        transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%`,
                      }
                    : undefined
                }
              >
                {product.images[0] ? (
                  <img
                    src={product.images[0]}
                    alt={product.title}
                    className="h-full w-full object-cover"
                  />
                ) : product.garmentType ? (
                  <ClothProductThumbnail
                    garment={product.garmentType}
                    color={resolvedGarmentColor}
                    toneHex={resolvedToneHex}
                    side={activeView === 'back' ? 'back' : 'front'}
                    preferStudioWhite
                    alt={product.title}
                    className="h-full w-full object-contain p-3"
                  />
                ) : (
                  <img
                    src={MARKETPLACE_MEDIA.studio}
                    alt={product.title}
                    className="h-full w-full object-cover"
                  />
                )}
              </div>
            )}

            {activeView !== '3d' && (
              <button
                type="button"
                onClick={() => setZoomActive((z) => !z)}
                aria-label={zoomActive ? 'Exit texture zoom' : 'Inspect fabric texture'}
                className="absolute right-3 bottom-3 z-10 inline-flex items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white/95 px-2.5 py-1.5 text-[11.5px] font-semibold text-[#0F172A] shadow-sm transition-colors hover:border-[#2563EB] hover:text-[#2563EB] dark:border-[#334155] dark:bg-[#0B1130]/95 dark:text-white"
              >
                {zoomActive ? (
                  <ZoomOut className="h-3.5 w-3.5" />
                ) : (
                  <ZoomIn className="h-3.5 w-3.5" />
                )}
                <span>{zoomActive ? t.resetZoom : t.zoomTexture}</span>
              </button>
            )}

            {product.isSponsored && (
              <span className="absolute top-3 left-3 rounded-lg bg-[#0B122E]/90 px-2.5 py-1 text-[11px] font-bold text-[#93C5FD] uppercase">
                {t.sponsored}
              </span>
            )}
          </div>

          {product.garmentType && (
            <div className="flex gap-2">
              {(['front', 'back', '3d'] as const).map((view) => (
                <button
                  key={view}
                  type="button"
                  onClick={() => {
                    setActiveView(view);
                    if (view === '3d') setZoomActive(false);
                  }}
                  className={`inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border text-[12.5px] font-semibold transition-colors ${
                    activeView === view
                      ? 'border-[#2563EB] bg-[#EFF6FF] text-[#2563EB] dark:bg-[#121A44] dark:text-[#60A5FA]'
                      : 'border-[#E2E8F0] bg-white text-[#334155] hover:border-[#93C5FD] dark:border-[#232E66] dark:bg-[#0B1130] dark:text-[#CBD5E1]'
                  }`}
                >
                  {view === '3d' && <Box className="h-3.5 w-3.5" />}
                  <span>
                    {view === 'front'
                      ? localizeSideLabel('front', locale)
                      : view === 'back'
                        ? localizeSideLabel('back', locale)
                        : '3D'}
                  </span>
                </button>
              ))}
            </div>
          )}

          {product.videoUrl && (
            <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-black dark:border-[#232E66]">
              <video controls src={product.videoUrl} className="aspect-video w-full" />
            </div>
          )}
        </div>

        {/* Info & Purchase Panel */}
        <div className="lg:col-span-6 space-y-5">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-[12px] font-semibold text-[#2563EB] dark:text-[#60A5FA]">
              <span className="uppercase tracking-[0.08em]">{product.brand}</span>
              <span className="text-[#CBD5E1] dark:text-[#334155]">·</span>
              <span className="text-[#64748B] dark:text-[#94A3B8]">{product.sku}</span>
            </div>
            <h1 className="mt-1.5 text-[28px] font-extrabold leading-tight tracking-tight text-[#0F172A] sm:text-[34px] dark:text-white">
              {localizeProductTitle(product, locale)}
            </h1>
            <p className="mt-1 text-[14.5px] text-[#475569] dark:text-[#CBD5E1]">
              {localizeProductSubtitle(product, locale)}
            </p>

            <div className="mt-3 flex flex-wrap items-center gap-3 text-[13px]">
              {product.stats.reviewCount > 0 ? (
                <span className="inline-flex items-center gap-1 font-semibold">
                  <Star className="h-4 w-4 fill-[#2563EB] text-[#2563EB]" />
                  {avgRating.toFixed(1)} ({product.stats.reviewCount} {t.reviews})
                </span>
              ) : (
                <span className="text-[#64748B] dark:text-[#94A3B8]">{t.noReviewsYet}</span>
              )}
              <span className="text-[#CBD5E1] dark:text-[#334155]">·</span>
              <span className={product.availability === 'in_stock' ? 'font-semibold text-emerald-600 dark:text-emerald-400' : 'font-semibold text-amber-600'}>
                {product.availability === 'in_stock'
                  ? t.inStock
                  : product.availability === 'low_stock'
                    ? `${t.lowStock} (${product.stockQty})`
                    : t.outOfStock}
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 dark:border-[#232E66] dark:bg-[#0B1130]">
            <div className="flex items-baseline gap-3">
              <span className="font-mono-tabular text-[30px] font-extrabold text-[#0F172A] dark:text-white">
                {formatMoney(product.price, currency, fxOpts)}
              </span>
              {hasDiscount && (
                <>
                  <span className="font-mono-tabular text-[16px] text-[#94A3B8] line-through">
                    {formatMoney(product.previousPrice!, currency, fxOpts)}
                  </span>
                  <span className="text-[12.5px] font-bold text-[#2563EB] dark:text-[#60A5FA]">
                    {formatI18nTemplate(t.saveAmountLabel, {
                      v: formatMoney(product.previousPrice! - product.price, currency, fxOpts),
                    })}
                  </span>
                </>
              )}
            </div>

            {/* Color selector */}
            {product.colors.length > 0 && (
              <div className="mt-4">
                <div className="text-[12px] font-semibold text-[#475569] dark:text-[#A7B0D6]">
                  {t.selectColor}: <span className="text-[#0F172A] dark:text-white">{localizeColorName(selectedColor, locale)}</span>
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {product.colors.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setSelectedColor(c)}
                      className={`h-9 rounded-lg border px-3 text-[12px] font-semibold transition-colors ${
                        selectedColor === c
                          ? 'border-[#2563EB] bg-[#EFF6FF] text-[#2563EB] dark:bg-[#121A44] dark:text-[#60A5FA]'
                          : 'border-[#E2E8F0] bg-[#F8FAFC] dark:border-[#232E66] dark:bg-[#060A1F]'
                      }`}
                    >
                      {localizeColorName(c, locale)}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Size selector */}
            {product.sizes.length > 0 && (
              <div ref={sizeSectionRef} className="mt-4">
                <div className="text-[12px] font-semibold text-[#475569] dark:text-[#A7B0D6]">
                  {t.selectSize}
                  {selectedSize ? (
                    <>
                      : <span className="text-[#0F172A] dark:text-white">{selectedSize}</span>
                    </>
                  ) : null}
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {product.sizes.map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => {
                        setSelectedSize(sz);
                        setSizePromptError(false);
                      }}
                      aria-pressed={selectedSize === sz}
                      className={`h-10 min-w-[48px] rounded-lg border px-3 text-[13px] font-bold transition-colors ${
                        selectedSize === sz
                          ? 'border-[#2563EB] bg-[#2563EB] text-white'
                          : 'border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#2563EB] dark:border-[#232E66] dark:bg-[#060A1F]'
                      }`}
                    >
                      {sz}
                    </button>
                  ))}
                </div>
                {sizePromptError && (
                  <p
                    role="alert"
                    className="mt-2 text-[12.5px] font-semibold text-[#DC2626] dark:text-[#F87171]"
                  >
                    {t.pleaseSelectSize}
                  </p>
                )}
              </div>
            )}

            {/* Quantity & Bulk Order Pricing (up to 500 per item) */}
            <div className="mt-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-2.5 dark:border-[#232E66] dark:bg-[#060A1F]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[12px] font-bold text-[#0F172A] dark:text-white">
                  {t.quantity} (≤ {maxAllowedQty})
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label={t.decreaseQuantity}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#CBD5E1] bg-white text-[14px] font-bold dark:border-[#232E66] dark:bg-[#0B1130]"
                  >
                    −
                  </button>
                  <input
                    type="number"
                    min={1}
                    max={maxAllowedQty}
                    value={quantity}
                    onChange={(e) => {
                      const next = Math.round(Number(e.target.value) || 1);
                      setQuantity(Math.min(maxAllowedQty, Math.max(1, next)));
                    }}
                    aria-label={t.itemQuantityLabel}
                    className="h-8 w-20 rounded-lg border border-[#CBD5E1] bg-white px-2 text-center font-mono-tabular text-[13px] font-bold dark:border-[#232E66] dark:bg-[#0B1130]"
                  />
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(maxAllowedQty, q + 1))}
                    aria-label={t.increaseQuantity}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#CBD5E1] bg-white text-[14px] font-bold dark:border-[#232E66] dark:bg-[#0B1130]"
                  >
                    +
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="font-semibold text-[#64748B] dark:text-[#94A3B8]">{t.bulkTiersLabel}</span>
                {resolvedBulkTiers.map((tier) => {
                  const disabled = tier.minQty > maxAllowedQty;
                  const active = quantity >= tier.minQty;
                  return (
                    <button
                      key={tier.minQty}
                      type="button"
                      disabled={disabled}
                      onClick={() => setQuantity(Math.min(maxAllowedQty, tier.minQty))}
                      className={`rounded-md border px-2 py-0.5 font-mono-tabular font-semibold transition ${
                        active
                          ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                          : 'border-[#CBD5E1] bg-white text-[#475569] hover:border-[#2563EB] disabled:opacity-40 dark:border-[#232E66] dark:bg-[#0B1130] dark:text-[#CBD5E1]'
                      }`}
                    >
                      {tier.minQty}+ (−{tier.discountPercent}%)
                    </button>
                  );
                })}
                {maxAllowedQty >= 500 && (
                  <button
                    type="button"
                    onClick={() => setQuantity(500)}
                    className={`rounded-md border px-2 py-0.5 font-mono-tabular font-semibold transition ${
                      quantity === 500
                        ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                        : 'border-[#CBD5E1] bg-white text-[#475569] hover:border-[#2563EB] dark:border-[#232E66] dark:bg-[#0B1130] dark:text-[#CBD5E1]'
                    }`}
                  >
                    500
                  </button>
                )}
              </div>
              {bulkQuote.discountPercent > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-1 text-[11.5px] font-semibold text-emerald-700 dark:text-emerald-400">
                  <span>
                    {formatI18nTemplate(t.bulkPriceEach, {
                      price: formatMoney(bulkQuote.effectiveUnitPrice, currency, fxOpts),
                      pct: bulkQuote.discountPercent,
                    })}
                  </span>
                  <span className="font-mono-tabular">
                    {formatI18nTemplate(t.lineTotalLabel, {
                      total: formatMoney(bulkQuote.lineSubtotal, currency, fxOpts),
                      save: formatMoney(bulkQuote.bulkSavingsUsd, currency, fxOpts),
                    })}
                  </span>
                </div>
              )}
            </div>

            {/* CTAs — LARGE electric-blue CUSTOMIZE button near top, compact secondary Add to Cart */}
            <div className="mt-5 space-y-2.5">
              {product.isCustomizable && (
                <button
                  type="button"
                  onClick={() => onCustomize(product)}
                  className="flex h-14 w-full items-center justify-center gap-2.5 rounded-2xl bg-[#2563EB] px-5 text-[16px] font-extrabold tracking-wide text-white shadow-lg shadow-[#2563EB]/30 transition hover:bg-[#1D4ED8] active:scale-[0.99]"
                >
                  <Wand2 className="h-5 w-5" />
                  <span>
                    {product.isJerseyKitOnly
                      ? t.customizeJersey
                      : t.customize3D}
                  </span>
                </button>
              )}

              <div className="flex flex-wrap items-center gap-2">
                {(() => {
                  const isOutOfStock =
                    product.availability === 'out_of_stock' || product.stockQty === 0;
                  const attemptPurchaseAction = (mode: 'cart' | 'buy_now') => {
                    const resolved = resolveSelectedSize(product, selectedSize);
                    if (!resolved.ok) {
                      setSizePromptError(true);
                      sizeSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                      return;
                    }
                    const payload = { size: resolved.size, color: selectedColor, quantity };
                    if (mode === 'buy_now') {
                      onBuyNow(product, payload);
                    } else {
                      onAddToCart(product, payload);
                    }
                  };
                  return (
                    <>
                      <button
                        type="button"
                        disabled={isOutOfStock}
                        onClick={() => attemptPurchaseAction('cart')}
                        className={`flex items-center justify-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-[12.5px] font-semibold text-[#0F172A] transition-colors hover:border-[#2563EB] hover:text-[#2563EB] disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#232E66] dark:bg-[#060A1F] dark:text-[#E2E8F0] dark:hover:border-[#60A5FA] ${
                          product.isCustomizable
                            ? 'h-9'
                            : 'h-12 flex-1 bg-[#2563EB] text-white border-[#2563EB] hover:bg-[#1D4ED8] hover:text-white'
                        }`}
                      >
                        <ShoppingBag className={product.isCustomizable ? 'h-3.5 w-3.5' : 'h-4 w-4'} />
                        <span>{isOutOfStock ? t.outOfStock : t.addToCart}</span>
                      </button>
                      <button
                        type="button"
                        disabled={isOutOfStock}
                        onClick={() => attemptPurchaseAction('buy_now')}
                        className={`flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#0B122E] px-4 font-bold text-white transition-colors hover:bg-[#1E2952] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-white dark:text-[#0B122E] dark:hover:bg-[#E2E8F0] ${
                          product.isCustomizable ? 'h-9 text-[12.5px]' : 'h-12 text-[14px]'
                        }`}
                      >
                        <span>{isOutOfStock ? t.outOfStock : t.buyNow}</span>
                      </button>
                    </>
                  );
                })()}
              </div>
            </div>

            <div className="mt-3 flex items-center gap-2">
              <div className="relative flex-1">
                <button
                  type="button"
                  onClick={() =>
                    wishlistCollections.length > 0
                      ? setCollectionMenu((v) => !v)
                      : onToggleWishlist(product)
                  }
                  className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] text-[12.5px] font-semibold hover:border-[#7C3AED] dark:border-[#232E66]"
                >
                  <Heart
                    className={`h-4 w-4 ${wishlistIds.has(product.id) ? 'fill-[#7C3AED] text-[#7C3AED]' : ''}`}
                  />
                  <span>{wishlistIds.has(product.id) ? t.wishlistSaved : t.wishlistAdd}</span>
                </button>
                {collectionMenu && wishlistCollections.length > 0 && (
                  <div className="absolute left-0 right-0 top-11 z-20 rounded-xl border border-[#E2E8F0] bg-white p-2 shadow-xl dark:border-[#232E66] dark:bg-[#0B1130]">
                    <button
                      type="button"
                      onClick={() => {
                        onToggleWishlist(product);
                        setCollectionMenu(false);
                      }}
                      className="block w-full rounded-lg px-3 py-2 text-start text-[12.5px] hover:bg-[#F1F5F9] dark:hover:bg-[#121A44]"
                    >
                      {t.quickFavorites}
                    </button>
                    {wishlistCollections.map((col) => (
                      <button
                        key={col.id}
                        type="button"
                        onClick={() => {
                          onToggleWishlist(product, col.id);
                          setCollectionMenu(false);
                        }}
                        className="block w-full rounded-lg px-3 py-2 text-left text-[12.5px] hover:bg-[#F1F5F9] dark:hover:bg-[#121A44]"
                      >
                        {col.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={handleShare}
                className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] px-4 text-[12.5px] font-semibold hover:border-[#2563EB] dark:border-[#232E66]"
              >
                <Share2 className="h-4 w-4" />
                <span>{t.share}</span>
              </button>
            </div>
          </div>

          {/* Fulfillment & Official Store */}
          <div className="grid gap-2.5 sm:grid-cols-3 text-[12px]">
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-3 dark:border-[#232E66] dark:bg-[#0B1130]">
              <Truck className="h-4 w-4 text-[#2563EB]" />
              <div className="mt-1 font-semibold">{t.estimatedDelivery}</div>
              <div className="text-[#64748B] dark:text-[#94A3B8]">
                {
                  resolveDeliveryPromise({
                    country,
                    governorateOrCity,
                    settings,
                    locale,
                  }).estimateWithDestination
                }
              </div>
            </div>
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-3 dark:border-[#232E66] dark:bg-[#0B1130]">
              <RotateCcw className="h-4 w-4 text-[#7C3AED]" />
              <div className="mt-1 font-semibold">{t.shippingReturns}</div>
              <div className="line-clamp-2 text-[#64748B] dark:text-[#94A3B8]">
                {localizeReturnPolicy(product.returnPolicy, locale)}
              </div>
            </div>
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-3 dark:border-[#232E66] dark:bg-[#0B1130]">
              <Store className="h-4 w-4 text-[#2563EB]" />
              <div className="mt-1 font-semibold flex items-center gap-1">
                <span>{product.sellerName}</span>
                {product.sellerVerified && <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />}
              </div>
              <div className="text-[#64748B] dark:text-[#94A3B8]">{t.officialStoreOnly}</div>
            </div>
          </div>

          {/* Description & Specs */}
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 dark:border-[#232E66] dark:bg-[#0B1130]">
            <h2 className="text-[16px] font-bold">{t.description} &amp; {t.specifications}</h2>
            <p className="mt-2 text-[13.5px] leading-relaxed text-[#475569] dark:text-[#CBD5E1]">
              {localizeProductDescription(product, locale)}
            </p>
            <dl className="mt-4 divide-y divide-[#F1F5F9] text-[13px] dark:divide-[#1E2952]">
              <div className="grid grid-cols-3 gap-2 py-2">
                <dt className="font-semibold text-[#64748B] dark:text-[#94A3B8]">{t.materialsLabel}</dt>
                <dd className="col-span-2">{localizeProductSpecValue(product.materials, locale)}</dd>
              </div>
              {Object.entries(product.specs).map(([k, v]) => {
                const baseVal = localizeSpecValue(k, v, locale);
                const localizedVal =
                  baseVal === v && k.toLowerCase() !== 'sizes'
                    ? localizeProductSpecValue(v, locale)
                    : baseVal;
                return (
                  <div key={k} className="grid grid-cols-3 gap-2 py-2">
                    <dt className="font-semibold text-[#64748B] dark:text-[#94A3B8]">
                      {localizeSpecKey(k, locale)}
                    </dt>
                    <dd className="col-span-2">{localizedVal}</dd>
                  </div>
                );
              })}
            </dl>
          </div>
        </div>
      </div>

      {/* Reviews Section */}
      <section className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5 rounded-2xl border border-[#E2E8F0] bg-white p-5 dark:border-[#232E66] dark:bg-[#0B1130]">
          <h2 className="text-[17px] font-bold">{t.writeReview}</h2>
          <p className="mt-1 text-[12px] text-[#64748B] dark:text-[#94A3B8]">
            {t.verifiedReviewHint}
          </p>
          <form onSubmit={handleSubmitReview} className="mt-4 space-y-3">
            <div>
              <label className="text-[12px] font-semibold">{t.ratingLabel}</label>
              <div className="mt-1 flex gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setRevRating(n)}
                    aria-label={`${t.ratingLabel} ${n}`}
                    className="p-1"
                  >
                    <Star
                      className={`h-6 w-6 ${n <= revRating ? 'fill-[#2563EB] text-[#2563EB]' : 'text-[#CBD5E1]'}`}
                    />
                  </button>
                ))}
              </div>
            </div>
            <input
              type="text"
              value={revTitle}
              onChange={(e) => setRevTitle(e.target.value)}
              placeholder={t.reviewHeadlinePlaceholder}
              className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]"
            />
            <textarea
              rows={3}
              value={revBody}
              onChange={(e) => setRevBody(e.target.value)}
              placeholder={t.reviewBodyPlaceholder}
              className="w-full rounded-xl border border-[#CBD5E1] bg-white p-3 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]"
            />
            <div>
              <label className="text-[12px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                {t.optionalPhotoHint}
              </label>
              <input
                type="file"
                accept="image/*"
                onChange={handlePhotoUpload}
                className="mt-1 block w-full text-[12px]"
              />
            </div>
            <button
              type="submit"
              disabled={submittingRev}
              className="h-10 w-full rounded-xl bg-[#2563EB] text-[13px] font-bold text-white hover:bg-[#1D4ED8] disabled:opacity-60"
            >
              {submittingRev ? '...' : t.submitReview}
            </button>
          </form>
        </div>

        <div className="lg:col-span-7 space-y-3">
          <h2 className="text-[17px] font-bold">
            {t.reviews} ({productReviews.length})
          </h2>
          {productReviews.length === 0 ? (
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center text-[13px] text-[#64748B] dark:border-[#232E66] dark:bg-[#0B1130] dark:text-[#94A3B8]">
              {t.noReviewsYet}
            </div>
          ) : (
            productReviews.map((rev) => (
              <article
                key={rev.id}
                className="rounded-2xl border border-[#E2E8F0] bg-white p-4 dark:border-[#232E66] dark:bg-[#0B1130]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <div className="flex gap-0.5 text-[#2563EB]">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star key={i} className={`h-3.5 w-3.5 ${i < rev.rating ? 'fill-current' : 'opacity-25'}`} />
                        ))}
                      </div>
                      {rev.verifiedPurchase && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {t.verifiedPurchase}
                        </span>
                      )}
                    </div>
                    <h3 className="mt-1 text-[14px] font-bold">{rev.title}</h3>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await moderateOrReportReviewApi(rev.id, 'report');
                      onToast(t.reviewReportedToast);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] text-[#64748B] hover:text-red-500"
                  >
                    <Flag className="h-3 w-3" />
                    {t.reportLabel}
                  </button>
                </div>
                <p className="mt-1.5 text-[13px] text-[#475569] dark:text-[#CBD5E1]">{rev.body}</p>
                {rev.photoDataUrl && (
                  <img
                    src={rev.photoDataUrl}
                    alt="Customer review photo"
                    className="mt-2.5 h-24 w-24 rounded-xl object-cover border border-[#E2E8F0]"
                  />
                )}
                <div className="mt-2 text-[11.5px] text-[#64748B] dark:text-[#94A3B8]">
                  {rev.authorName} · {new Date(rev.createdAt).toLocaleDateString()}
                </div>
              </article>
            ))
          )}
        </div>
      </section>

      {/* Frequently Bought Together */}
      {frequentlyBought.length > 0 && (
        <section>
          <h2 className="mb-3 text-[18px] font-bold">{t.recommendedForYou}</h2>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
            {frequentlyBought.map((p) => (
              <ProductCard
                key={p.id}
                product={p}
                currency={currency}
                locale={locale}
                fx={fx}
                isWishlisted={wishlistIds.has(p.id)}
                onView={onViewProduct}
                onAddToCart={(prod) => onAddToCart(prod)}
                onToggleWishlist={(prod) => onToggleWishlist(prod)}
                onCustomize={onCustomize}
              />
            ))}
          </div>
        </section>
      )}

      {/* Related Products */}
      {related.length > 0 && (
        <section>
          <h2 className="mb-3 text-[18px] font-bold">{t.relatedProducts}</h2>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {related.map((p) => (
              <ProductCard
                key={p.id}
                product={p}
                currency={currency}
                locale={locale}
                fx={fx}
                isWishlisted={wishlistIds.has(p.id)}
                onView={onViewProduct}
                onAddToCart={(prod) => onAddToCart(prod)}
                onToggleWishlist={(prod) => onToggleWishlist(prod)}
                onCustomize={onCustomize}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
