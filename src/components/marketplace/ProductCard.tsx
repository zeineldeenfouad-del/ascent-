import { Heart, ShoppingBag, Sparkles, Star, TrendingUp } from 'lucide-react';
import { ClothProductThumbnail } from '../ClothProductThumbnail';
import { formatMoney, getTranslations } from '../../lib/i18n';
import { localizeProductSubtitle, localizeProductTitle } from '../../lib/catalogLocalization';
import { localizeDealLabel } from '../../lib/events';
import { computeTrendScore, getAverageRating } from '../../lib/marketplace';
import type { CurrencyCode, FxRateSnapshot, LocaleCode, MarketplaceProduct } from '../../types/marketplace';
import { MARKETPLACE_MEDIA } from './marketplaceMedia';

interface ProductCardProps {
  product: MarketplaceProduct;
  currency: CurrencyCode;
  locale?: LocaleCode;
  fx?: FxRateSnapshot | null;
  isWishlisted: boolean;
  onView: (product: MarketplaceProduct) => void;
  onAddToCart: (product: MarketplaceProduct) => void;
  onToggleWishlist: (product: MarketplaceProduct) => void;
  onCustomize?: (product: MarketplaceProduct) => void;
  showTrendSignal?: boolean;
  sponsoredText?: string;
}

export function ProductCard({
  product,
  currency,
  locale = 'en',
  fx,
  isWishlisted,
  onView,
  onAddToCart,
  onToggleWishlist,
  onCustomize,
  showTrendSignal = false,
  sponsoredText,
}: ProductCardProps) {
  const t = getTranslations(locale);
  const localizedTitle = localizeProductTitle(product, locale);
  const localizedSubtitle = localizeProductSubtitle(product, locale);
  const fxOpts = fx ? { usdToIqdRate: fx.effectiveRate, iqdRoundingStep: fx.iqdRoundingStep } : undefined;
  const avgRating = getAverageRating(product.stats);
  const trendScore = computeTrendScore(product.stats);
  const hasDiscount =
    typeof product.previousPrice === 'number' && product.previousPrice > product.price;
  const discountPct = hasDiscount
    ? Math.round(((product.previousPrice! - product.price) / product.previousPrice!) * 100)
    : 0;

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white transition-all duration-200 hover:-translate-y-0.5 hover:border-[#2563EB]/40 hover:shadow-lg hover:shadow-[#0B122E]/8 dark:border-[#232E66] dark:bg-[#0B1130] dark:hover:border-[#3B82F6]/60 dark:hover:shadow-black/40">
      <div className="relative aspect-[4/4.1] w-full overflow-hidden bg-[#F4F5F7] dark:bg-[#0A0E1F]">
        <button
          type="button"
          onClick={() => onView(product)}
          className="block h-full w-full text-start focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
          aria-label={`${t.viewProduct}: ${localizedTitle}`}
        >
          {product.images[0] ? (
            <img
              src={product.images[0]}
              alt={localizedTitle}
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : product.garmentType ? (
            <ClothProductThumbnail
              garment={product.garmentType}
              color={product.garmentColor ?? 'black'}
              alt={localizedTitle}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <img
              src={MARKETPLACE_MEDIA.studio}
              alt={localizedTitle}
              loading="lazy"
              className="h-full w-full object-cover"
            />
          )}
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleWishlist(product);
          }}
          aria-label={isWishlisted ? `${t.wishlistSaved}: ${localizedTitle}` : `${t.wishlistAdd}: ${localizedTitle}`}
          className={`absolute top-2.5 right-2.5 flex h-9 w-9 items-center justify-center rounded-full border backdrop-blur-md transition-colors ${
            isWishlisted
              ? 'border-[#7C3AED] bg-[#7C3AED] text-white'
              : 'border-white/25 bg-[#0B122E]/65 text-white hover:bg-[#2563EB]'
          }`}
        >
          <Heart className="h-4 w-4" fill={isWishlisted ? 'currentColor' : 'none'} />
        </button>

        {product.isSponsored && (
          <span className="absolute top-2.5 left-2.5 rounded-md bg-[#0B122E]/90 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-[#93C5FD] uppercase">
            {sponsoredText ?? t.sponsored}
          </span>
        )}
        {!product.isSponsored && (hasDiscount || product.dealLabel) && (
          <div className="absolute top-2.5 left-2.5 flex items-center gap-1">
            {hasDiscount && (
              <span className="rounded-md bg-[#2563EB] px-2 py-0.5 text-[10px] font-bold tracking-wide text-white">
                −{discountPct}%
              </span>
            )}
            {product.dealLabel && (
              <span className="rounded-md bg-[#7C3AED] px-2 py-0.5 text-[10px] font-bold tracking-wide text-white">
                {localizeDealLabel(product.dealLabel, locale)}
              </span>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-3.5">
        <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-[#64748B] dark:text-[#A7B0D6]">
          <span className="truncate uppercase tracking-[0.06em]">{product.brand}</span>
          {product.isCustomizable && (
            <span className="shrink-0 text-[#7C3AED] dark:text-[#C084FC]">{t.customizableBadge}</span>
          )}
        </div>

        <button
          type="button"
          onClick={() => onView(product)}
          className="mt-1 text-start focus:outline-none"
        >
          <h3 className="line-clamp-1 text-[14px] font-semibold text-[#0F172A] transition-colors group-hover:text-[#2563EB] dark:text-white dark:group-hover:text-[#60A5FA]">
            {localizedTitle}
          </h3>
        </button>
        <p className="mt-0.5 line-clamp-1 text-[12px] text-[#64748B] dark:text-[#A7B0D6]">
          {localizedSubtitle}
        </p>

        {/* Honest activity & rating line (zero fabricated metrics) */}
        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] text-[#475569] dark:text-[#CBD5E1]">
          {product.stats.reviewCount > 0 ? (
            <span className="inline-flex items-center gap-1 font-medium">
              <Star className="h-3.5 w-3.5 fill-[#2563EB] text-[#2563EB] dark:fill-[#60A5FA] dark:text-[#60A5FA]" />
              {avgRating.toFixed(1)} · {product.stats.reviewCount}
            </span>
          ) : (
            <span className="text-[#64748B] dark:text-[#94A3B8]">
              {locale === 'ar' ? 'لا توجد تقييمات بعد' : locale === 'ckb' ? 'هێشتا هەڵسەنگاندن نییە' : 'No reviews yet'}
            </span>
          )}
          {showTrendSignal && (
            <>
              <span className="text-[#CBD5E1] dark:text-[#334155]">·</span>
              <span className="inline-flex items-center gap-1 text-[#2563EB] dark:text-[#60A5FA]">
                <TrendingUp className="h-3 w-3" />
                {trendScore > 0
                  ? `${trendScore} ${locale === 'ar' ? 'تفاعل' : locale === 'ckb' ? 'چالاکی' : 'activity'}`
                  : locale === 'ar'
                    ? 'بانتظار التفاعل'
                    : locale === 'ckb'
                      ? 'چاوەڕوانی چالاکی'
                      : 'Awaiting activity'}
              </span>
            </>
          )}
        </div>

        <div className="mt-auto pt-3">
          <div className="flex items-baseline gap-2">
            <span className="font-mono-tabular text-[16px] font-bold text-[#0F172A] dark:text-white">
              {formatMoney(product.price, currency, fxOpts)}
            </span>
            {hasDiscount && (
              <span className="font-mono-tabular text-[12px] text-[#94A3B8] line-through">
                {formatMoney(product.previousPrice!, currency, fxOpts)}
              </span>
            )}
          </div>

          <div className="mt-2.5 flex flex-col gap-1.5">
            {product.isCustomizable && onCustomize && (
              <button
                type="button"
                onClick={() => onCustomize(product)}
                aria-label={`${t.customize3D}: ${localizedTitle}`}
                className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-3 text-[12.5px] font-extrabold tracking-wide text-white shadow-md shadow-[#2563EB]/25 transition hover:from-[#1D4ED8] hover:to-[#6D28D9] active:scale-[0.99]"
              >
                <Sparkles className="h-3.5 w-3.5 shrink-0" />
                <span className="whitespace-nowrap">{t.customizeShort}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onAddToCart(product)}
              disabled={product.availability === 'out_of_stock' || product.stockQty === 0}
              className={`flex w-full items-center justify-center gap-1.5 rounded-xl px-3 font-semibold transition-colors disabled:cursor-not-allowed disabled:bg-[#CBD5E1] disabled:text-[#64748B] dark:disabled:bg-[#1E293B] dark:disabled:text-[#64748B] ${
                product.isCustomizable && onCustomize
                  ? 'h-9 border border-[#CBD5E1] bg-white text-[12px] text-[#0F172A] hover:border-[#2563EB] hover:text-[#2563EB] dark:border-[#232E66] dark:bg-[#060A1F] dark:text-[#E2E8F0] dark:hover:border-[#60A5FA]'
                  : 'h-10 bg-[#2563EB] text-[12.5px] text-white hover:bg-[#1D4ED8]'
              }`}
            >
              <ShoppingBag className="h-3.5 w-3.5 shrink-0" />
              <span className="whitespace-nowrap">
                {product.availability === 'out_of_stock' || product.stockQty === 0
                  ? t.outOfStock
                  : t.addToCart}
              </span>
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white dark:border-[#232E66] dark:bg-[#0B1130]">
      <div className="ascent-skeleton aspect-[4/4.1] w-full" />
      <div className="space-y-2.5 p-3.5">
        <div className="ascent-skeleton h-3 w-20 rounded" />
        <div className="ascent-skeleton h-4 w-3/4 rounded" />
        <div className="ascent-skeleton h-3 w-1/2 rounded" />
        <div className="ascent-skeleton mt-3 h-5 w-24 rounded" />
        <div className="ascent-skeleton h-10 w-full rounded-xl" />
      </div>
    </div>
  );
}
