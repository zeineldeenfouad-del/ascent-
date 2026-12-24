import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Flame,
  Heart,
  Loader2,
  Share2,
  Sparkles,
  Star,
  TrendingUp,
} from 'lucide-react';
import { ClothProductThumbnail } from '../ClothProductThumbnail';
import { getTranslations } from '../../lib/i18n';
import {
  localizeCategory,
  localizeProductTitle,
  localizeSubcategory,
} from '../../lib/catalogLocalization';
import {
  computeTrendScore,
  filterAndSortProducts,
  getAverageRating,
  MARKETPLACE_CATEGORIES,
} from '../../lib/marketplace';
import { runAiTrendDiscoveryApi } from '../../lib/marketplaceApi';
import type {
  CategoryFilterState,
  FavoritesSortBy,
  RisingFilterState,
  TrendingSegment,
} from '../../lib/navigationRestore';
import type {
  CurrencyCode,
  FxRateSnapshot,
  LocaleCode,
  MarketplaceCategoryId,
  MarketplaceProduct,
  ReviewRecord,
} from '../../types/marketplace';
import { MARKETPLACE_MEDIA } from './marketplaceMedia';
import { ProductCard } from './ProductCard';

interface SharedListProps {
  products: MarketplaceProduct[];
  currency: CurrencyCode;
  locale?: LocaleCode;
  fx?: FxRateSnapshot | null;
  wishlistIds: Set<string>;
  onViewProduct: (p: MarketplaceProduct) => void;
  onAddToCart: (p: MarketplaceProduct) => void;
  onToggleWishlist: (p: MarketplaceProduct) => void;
  onCustomize: (p: MarketplaceProduct) => void;
}

export function RisingProductsPage({
  products,
  currency,
  locale = 'en',
  fx,
  wishlistIds,
  onViewProduct,
  onAddToCart,
  onToggleWishlist,
  onCustomize,
  filterState,
  onChangeFilterState,
}: SharedListProps & {
  filterState?: RisingFilterState;
  onChangeFilterState?: (patch: Partial<RisingFilterState>) => void;
}) {
  const t = getTranslations(locale);
  const [localCategory, setLocalCategory] = useState<MarketplaceCategoryId | 'all'>('all');
  const [localMaxPrice, setLocalMaxPrice] = useState<number>(200);
  const [localMinRating, setLocalMinRating] = useState<number>(0);
  const [localSortBy, setLocalSortBy] = useState<'popularity' | 'price_asc' | 'price_desc' | 'rating'>('popularity');

  const category = filterState ? filterState.category : localCategory;
  const maxPrice = filterState ? filterState.maxPrice : localMaxPrice;
  const minRating = filterState ? filterState.minRating : localMinRating;
  const sortBy = filterState ? filterState.sortBy : localSortBy;

  const setCategory = (next: MarketplaceCategoryId | 'all') =>
    onChangeFilterState ? onChangeFilterState({ category: next }) : setLocalCategory(next);
  const setMaxPrice = (next: number) =>
    onChangeFilterState ? onChangeFilterState({ maxPrice: next }) : setLocalMaxPrice(next);
  const setMinRating = (next: number) =>
    onChangeFilterState ? onChangeFilterState({ minRating: next }) : setLocalMinRating(next);
  const setSortBy = (next: 'popularity' | 'price_asc' | 'price_desc' | 'rating') =>
    onChangeFilterState ? onChangeFilterState({ sortBy: next }) : setLocalSortBy(next);

  const hasAnyActivity = products.some((p) => computeTrendScore(p.stats) > 0);
  const filtered = useMemo(
    () =>
      filterAndSortProducts(products, {
        category,
        maxPrice,
        minRating,
        sortBy,
      }),
    [products, category, maxPrice, minRating, sortBy],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 rounded-3xl bg-[#0B122E] p-6 text-white sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.18em] text-[#60A5FA] uppercase">
            <TrendingUp className="h-3.5 w-3.5" />
            {t.liveActivitySignal}
          </div>
          <h1 className="mt-1.5 text-[26px] font-extrabold tracking-tight sm:text-[32px]">
            {t.navRising}
          </h1>
          <p className="mt-1 max-w-xl text-[13.5px] text-[#CBD5E1]">
            {hasAnyActivity ? t.risingSubtitle : t.emptyStateNoActivity}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-2 gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:grid-cols-4 dark:border-[#232E66] dark:bg-[#0B1130]">
        <div>
          <label className="text-[11px] font-semibold text-[#64748B] uppercase dark:text-[#94A3B8]">
            {t.navCategories}
          </label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as MarketplaceCategoryId | 'all')}
            className="mt-1 h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]"
          >
            <option value="all">{t.allCategories}</option>
            {MARKETPLACE_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {localizeCategory(c, locale).label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="text-[11px] font-semibold text-[#64748B] uppercase dark:text-[#94A3B8]">
            {locale === 'ar' ? `الحد الأقصى ($${maxPrice})` : locale === 'ckb' ? `زۆرترین نرخ ($${maxPrice})` : `Max Price ($${maxPrice})`}
          </label>
          <input
            type="range"
            min={10}
            max={500}
            step={5}
            value={maxPrice}
            onChange={(e) => setMaxPrice(Number(e.target.value))}
            className="mt-3 w-full accent-[#2563EB]"
          />
        </div>
        <div>
          <label className="text-[11px] font-semibold text-[#64748B] uppercase dark:text-[#94A3B8]">
            {locale === 'ar' ? 'أقل تقييم' : locale === 'ckb' ? 'کەمترین هەڵسەنگاندن' : 'Min Rating'}
          </label>
          <select
            value={minRating}
            onChange={(e) => setMinRating(Number(e.target.value))}
            className="mt-1 h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]"
          >
            <option value={0}>{locale === 'ar' ? 'أي تقييم' : locale === 'ckb' ? 'هەموو' : 'Any rating'}</option>
            <option value={3}>3+ ★</option>
            <option value={4}>4+ ★</option>
            <option value={5}>5 ★</option>
          </select>
        </div>
        <div>
          <label className="text-[11px] font-semibold text-[#64748B] uppercase dark:text-[#94A3B8]">
            {t.sortBy}
          </label>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="mt-1 h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]"
          >
            <option value="popularity">{t.sortPopular}</option>
            <option value="price_asc">{t.sortPriceLow}</option>
            <option value="price_desc">{t.sortPriceHigh}</option>
            <option value="rating">{t.sortFeatured}</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-10 text-center dark:border-[#232E66] dark:bg-[#0B1130]">
          <p className="text-[14px] font-semibold">{t.noProductsFound}</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {filtered.map((p) => (
            <ProductCard
              key={p.id}
              product={p}
              currency={currency}
              locale={locale}
              fx={fx}
              isWishlisted={wishlistIds.has(p.id)}
              onView={onViewProduct}
              onAddToCart={onAddToCart}
              onToggleWishlist={onToggleWishlist}
              onCustomize={onCustomize}
              showTrendSignal
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function TrendingNowPage({
  products,
  currency,
  locale = 'en',
  fx,
  wishlistIds,
  onViewProduct,
  onAddToCart,
  onToggleWishlist,
  onCustomize,
  onToast,
  segmentState,
  onChangeSegment,
}: SharedListProps & {
  onToast: (msg: string) => void;
  segmentState?: TrendingSegment;
  onChangeSegment?: (seg: TrendingSegment) => void;
}) {
  const t = getTranslations(locale);
  const [localSegment, setLocalSegment] = useState<TrendingSegment>('all');
  const segment = segmentState ?? localSegment;
  const setSegment = (next: TrendingSegment) =>
    onChangeSegment ? onChangeSegment(next) : setLocalSegment(next);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState<{
    summary: string;
    signals: Array<{ productTitle: string; reason: string; momentum: string }>;
    dataBasis: string;
  } | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  const segmentCategories: Record<typeof segment, MarketplaceCategoryId[]> = {
    all: [],
    clothing: ['mens-clothing', 'womens-clothing', 'kids-clothing'],
    electronics: ['electronics', 'gaming'],
    accessories: ['accessories', 'watches', 'bags'],
    sports: ['sportswear', 'basketball', 'football', 'shoes'],
    home: ['home-living', 'lifestyle', 'beauty'],
  };

  const filtered = useMemo(() => {
    const allowed = segmentCategories[segment];
    const base =
      allowed.length === 0
        ? products
        : products.filter((p) => p.categories.some((c) => allowed.includes(c)));
    return [...base].sort(
      (a, b) => computeTrendScore(b.stats) - computeTrendScore(a.stats) || b.createdAt - a.createdAt,
    );
  }, [products, segment]);

  const brands = Array.from(new Set(products.map((p) => p.brand))).slice(0, 6);

  const handleRunAiTrends = async () => {
    setAiLoading(true);
    setAiError(null);
    try {
      const data = await runAiTrendDiscoveryApi();
      setAiResult(data);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : t.aiTrendError);
    } finally {
      setAiLoading(false);
    }
  };

  const handleShare = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: `${t.navTrending} — Ascent Shop`, url });
      } else {
        await navigator.clipboard.writeText(url);
        onToast(t.trendingLinkCopiedToast);
      }
    } catch {
      onToast(t.shareCancelledToast);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-3xl bg-gradient-to-br from-[#070C24] via-[#0B122E] to-[#1E1B4B] p-6 text-white sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.18em] text-[#C084FC] uppercase">
            <Flame className="h-3.5 w-3.5" />
            {t.aiTrendDiscovery}
          </div>
          <h1 className="mt-1.5 text-[26px] font-extrabold tracking-tight sm:text-[32px]">
            {t.navTrending}
          </h1>
          <p className="mt-1 max-w-xl text-[13.5px] text-[#CBD5E1]">
            {t.trendingSubtitle}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleRunAiTrends}
            disabled={aiLoading}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#2563EB] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#1D4ED8] disabled:opacity-60"
          >
            {aiLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            <span>{locale === 'ar' ? 'تحليل الرائج بالذكاء الاصطناعي' : locale === 'ckb' ? 'شیکردنەوەی باوەکان بە AI' : 'Analyze Live Trends'}</span>
          </button>
          <button
            type="button"
            onClick={handleShare}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3.5 text-[13px] font-semibold text-white hover:bg-white/20"
          >
            <Share2 className="h-4 w-4" />
            <span>{t.share}</span>
          </button>
        </div>
      </div>

      {/* AI Trend Discovery Panel */}
      {(aiResult || aiError) && (
        <div className="rounded-2xl border border-[#7C3AED]/30 bg-white p-5 dark:border-[#7C3AED]/50 dark:bg-[#0B1130]">
          {aiError ? (
            <p className="text-[13px] font-medium text-red-600 dark:text-red-400">{aiError}</p>
          ) : aiResult ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-[15px] font-bold text-[#0F172A] dark:text-white">
                  {t.liveAiTrendReport}
                </h3>
                <span className="text-[11.5px] text-[#64748B] dark:text-[#94A3B8]">
                  {t.basisLabel} {aiResult.dataBasis}
                </span>
              </div>
              <p className="text-[13.5px] leading-relaxed text-[#334155] dark:text-[#CBD5E1]">
                {aiResult.summary}
              </p>
              {aiResult.signals.length > 0 && (
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {aiResult.signals.map((sig, i) => (
                    <div
                      key={`${sig.productTitle}-${i}`}
                      className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 dark:border-[#232E66] dark:bg-[#121A44]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-[13px] font-bold">{sig.productTitle}</span>
                        <span className="text-[11px] font-semibold text-[#7C3AED] dark:text-[#C084FC]">
                          {sig.momentum}
                        </span>
                      </div>
                      <p className="mt-1 text-[12px] text-[#64748B] dark:text-[#A7B0D6]">
                        {sig.reason}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : null}
        </div>
      )}

      {/* Segment Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
        {[
          { id: 'all', label: t.allCategories },
          { id: 'clothing', label: locale === 'ar' ? 'ملابس رائجة' : locale === 'ckb' ? 'جلوبەرگ' : 'Trending Clothing' },
          { id: 'sports', label: locale === 'ar' ? 'رياضة وأطقم' : locale === 'ckb' ? 'وەرزشی' : 'Trending Sports' },
          { id: 'accessories', label: locale === 'ar' ? 'إكسسوارات وحقائب' : locale === 'ckb' ? 'ئیکسسوارات' : 'Accessories & Watches' },
          { id: 'electronics', label: locale === 'ar' ? 'إلكترونيات' : locale === 'ckb' ? 'ئەلیکترۆنیات' : 'Electronics & Gaming' },
          { id: 'home', label: locale === 'ar' ? 'المنزل ولايف ستايل' : locale === 'ckb' ? 'ماڵ و ژیان' : 'Home & Lifestyle' },
        ].map((seg) => (
          <button
            key={seg.id}
            type="button"
            onClick={() => setSegment(seg.id as typeof segment)}
            className={`h-9 shrink-0 rounded-xl px-3.5 text-[12.5px] font-semibold transition-colors whitespace-nowrap ${
              segment === seg.id
                ? 'bg-[#2563EB] text-white'
                : 'border border-[#E2E8F0] bg-white text-[#475569] hover:border-[#2563EB] dark:border-[#232E66] dark:bg-[#0B1130] dark:text-[#CBD5E1]'
            }`}
          >
            {seg.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-10 text-center dark:border-[#232E66] dark:bg-[#0B1130]">
          <p className="text-[14px] font-semibold">{t.noProductsFound}</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {filtered.map((p) => (
            <ProductCard
              key={p.id}
              product={p}
              currency={currency}
              locale={locale}
              fx={fx}
              isWishlisted={wishlistIds.has(p.id)}
              onView={onViewProduct}
              onAddToCart={onAddToCart}
              onToggleWishlist={onToggleWishlist}
              onCustomize={onCustomize}
              showTrendSignal
            />
          ))}
        </div>
      )}

      {/* Popular Brands */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 dark:border-[#232E66] dark:bg-[#0B1130]">
        <h2 className="text-[16px] font-bold">{t.featuredBrands}</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {brands.map((brand) => (
            <span
              key={brand}
              className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2 text-[12.5px] font-bold tracking-wider dark:border-[#232E66] dark:bg-[#121A44]"
            >
              {brand}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

export function CustomerFavoritesPage({
  products,
  reviews,
  currency,
  locale = 'en',
  fx,
  wishlistIds,
  onViewProduct,
  onAddToCart,
  onToggleWishlist,
  onCustomize,
  sortState,
  onChangeSort,
}: SharedListProps & {
  reviews: ReviewRecord[];
  sortState?: FavoritesSortBy;
  onChangeSort?: (next: FavoritesSortBy) => void;
}) {
  const t = getTranslations(locale);
  const [localSortBy, setLocalSortBy] = useState<FavoritesSortBy>('rating');
  const sortBy = sortState ?? localSortBy;
  const setSortBy = (next: FavoritesSortBy) =>
    onChangeSort ? onChangeSort(next) : setLocalSortBy(next);

  const sorted = useMemo(
    () => filterAndSortProducts(products, { sortBy }),
    [products, sortBy],
  );
  const verifiedReviews = reviews.filter((r) => r.verifiedPurchase && r.status === 'published');

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 rounded-3xl bg-[#0B122E] p-6 text-white sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.18em] text-[#60A5FA] uppercase">
            <Heart className="h-3.5 w-3.5" />
            {t.reviews}
          </div>
          <h1 className="mt-1.5 text-[26px] font-extrabold tracking-tight sm:text-[32px]">
            {t.navFavorites}
          </h1>
          <p className="mt-1 max-w-xl text-[13.5px] text-[#CBD5E1]">
            {t.favoritesSubtitle}
          </p>
        </div>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
          aria-label={t.sortBy}
          className="h-10 rounded-xl border border-white/20 bg-white/10 px-3 text-[13px] font-semibold text-white"
        >
          <option value="rating" className="text-[#0F172A]">{t.sortFeatured}</option>
          <option value="purchases" className="text-[#0F172A]">{t.sortPopular}</option>
          <option value="price_asc" className="text-[#0F172A]">{t.sortPriceLow}</option>
          <option value="price_desc" className="text-[#0F172A]">{t.sortPriceHigh}</option>
        </select>
      </div>

      {/* Verified Customer Reviews Preview */}
      <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 dark:border-[#232E66] dark:bg-[#0B1130]">
        <h2 className="text-[16px] font-bold">{t.reviews}</h2>
        {verifiedReviews.length === 0 ? (
          <p className="mt-2 text-[13px] text-[#64748B] dark:text-[#94A3B8]">
            {t.noReviewsYet}
          </p>
        ) : (
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {verifiedReviews.slice(0, 6).map((rev) => {
              const prod = products.find((p) => p.id === rev.productId);
              return (
                <div
                  key={rev.id}
                  className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 dark:border-[#232E66] dark:bg-[#121A44]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-0.5 text-[#2563EB] dark:text-[#60A5FA]">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className={`h-3.5 w-3.5 ${i < rev.rating ? 'fill-current' : 'opacity-25'}`}
                        />
                      ))}
                    </div>
                    <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                      {locale === 'ar' ? 'مشتري موثّق' : locale === 'ckb' ? 'کڕیاری پشتڕاستکراو' : 'Verified Purchase'}
                    </span>
                  </div>
                  <div className="mt-2 text-[13.5px] font-bold">{rev.title}</div>
                  <p className="mt-1 text-[12.5px] text-[#475569] dark:text-[#CBD5E1]">{rev.body}</p>
                  <div className="mt-2 text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                    {rev.authorName} {prod ? `· ${localizeProductTitle(prod, locale)}` : ''}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {sorted.map((p) => (
          <ProductCard
            key={p.id}
            product={p}
            currency={currency}
            locale={locale}
            fx={fx}
            isWishlisted={wishlistIds.has(p.id)}
            onView={onViewProduct}
            onAddToCart={onAddToCart}
            onToggleWishlist={onToggleWishlist}
            onCustomize={onCustomize}
          />
        ))}
      </div>
      {products.every((p) => getAverageRating(p.stats) === 0) && (
        <p className="text-center text-[12px] text-[#64748B] dark:text-[#94A3B8]">
          {t.emptyStateNoActivity}
        </p>
      )}
    </div>
  );
}

export function CategoriesPage({
  products,
  locale = 'en',
  onOpenCategory,
}: {
  products: MarketplaceProduct[];
  locale?: LocaleCode;
  onOpenCategory: (id: MarketplaceCategoryId) => void;
}) {
  const t = getTranslations(locale);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[26px] font-extrabold tracking-tight text-[#0F172A] sm:text-[32px] dark:text-white">
          {t.browseCategories}
        </h1>
        <p className="mt-1 text-[13.5px] text-[#64748B] dark:text-[#A7B0D6]">
          {locale === 'ar'
            ? 'تصفح جميع الأقسام الـ 16 من الملابس والأطقم الرياضية والأحذية والإكسسوارات.'
            : locale === 'ckb'
              ? 'هەموو ١٦ بەشەکە ببینە لە جلوبەرگ، سێتی وەرزشی، پێڵاو و ئیکسسوارات.'
              : 'Browse all 16 international departments across fashion, sports kits, electronics, home, and lifestyle.'}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
        {MARKETPLACE_CATEGORIES.map((cat) => {
          const locCat = localizeCategory(cat, locale);
          const count = products.filter(
            (p) => p.status === 'active' && p.categories.includes(cat.id),
          ).length;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => onOpenCategory(cat.id)}
              className="group overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white text-start transition-all hover:-translate-y-0.5 hover:border-[#2563EB] hover:shadow-lg dark:border-[#232E66] dark:bg-[#0B1130]"
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#0B122E]">
                {cat.imageKey ? (
                  <img
                    src={MARKETPLACE_MEDIA[cat.imageKey]}
                    alt={locCat.label}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                ) : cat.previewGarment ? (
                  <ClothProductThumbnail
                    garment={cat.previewGarment}
                    color="black"
                    alt={locCat.label}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  <div
                    className="flex h-full w-full items-end p-4 text-[18px] font-extrabold tracking-tight text-white"
                    style={{
                      background: `linear-gradient(135deg, #060A1F 0%, ${cat.accentHex} 100%)`,
                    }}
                  >
                    {locCat.label}
                  </div>
                )}
              </div>
              <div className="p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="truncate text-[14.5px] font-bold text-[#0F172A] group-hover:text-[#2563EB] dark:text-white dark:group-hover:text-[#60A5FA]">
                    {locCat.label}
                  </h2>
                  <span className="font-mono-tabular shrink-0 text-[11.5px] text-[#64748B] dark:text-[#94A3B8]">
                    {count}
                  </span>
                </div>
                <p className="mt-1 line-clamp-2 text-[12px] text-[#64748B] dark:text-[#A7B0D6]">
                  {locCat.description}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function CategoryDetailView({
  categoryId,
  products,
  currency,
  locale = 'en',
  fx,
  wishlistIds,
  onBack,
  onViewProduct,
  onAddToCart,
  onToggleWishlist,
  onCustomize,
  filterState,
  onChangeFilterState,
}: SharedListProps & {
  categoryId: MarketplaceCategoryId;
  onBack: () => void;
  filterState?: CategoryFilterState;
  onChangeFilterState?: (patch: Partial<CategoryFilterState>) => void;
}) {
  const t = getTranslations(locale);
  const meta = MARKETPLACE_CATEGORIES.find((c) => c.id === categoryId) ?? MARKETPLACE_CATEGORIES[0];
  const locMeta = localizeCategory(meta, locale);
  const [localSub, setLocalSub] = useState<string>('all');
  const [localSortBy, setLocalSortBy] = useState<CategoryFilterState['sortBy']>('relevance');

  const sub = filterState ? filterState.sub : localSub;
  const sortBy = filterState ? filterState.sortBy : localSortBy;
  const setSub = (next: string) =>
    onChangeFilterState ? onChangeFilterState({ sub: next }) : setLocalSub(next);
  const setSortBy = (next: CategoryFilterState['sortBy']) =>
    onChangeFilterState ? onChangeFilterState({ sortBy: next }) : setLocalSortBy(next);

  const items = useMemo(() => {
    const base = filterAndSortProducts(products, { category: categoryId, sortBy });
    if (sub === 'all') return base;
    return base.filter((p) => p.subcategory.toLowerCase() === sub.toLowerCase());
  }, [products, categoryId, sub, sortBy]);

  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#2563EB] hover:underline dark:text-[#60A5FA]"
      >
        <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
        <span>{t.allCategories}</span>
      </button>

      <div className="flex flex-col gap-3 rounded-3xl bg-[#0B122E] p-6 text-white sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[26px] font-extrabold tracking-tight sm:text-[32px]">
            {locMeta.label}
          </h1>
          <p className="mt-1 max-w-xl text-[13.5px] text-[#CBD5E1]">{locMeta.description}</p>
        </div>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
          aria-label={t.sortBy}
          className="h-10 rounded-xl border border-white/20 bg-white/10 px-3 text-[13px] font-semibold text-white"
        >
          <option value="relevance" className="text-[#0F172A]">{t.sortFeatured}</option>
          <option value="newest" className="text-[#0F172A]">{t.sortNewest}</option>
          <option value="price_asc" className="text-[#0F172A]">{t.sortPriceLow}</option>
          <option value="price_desc" className="text-[#0F172A]">{t.sortPriceHigh}</option>
          <option value="rating" className="text-[#0F172A]">{t.sortPopular}</option>
        </select>
      </div>

      {/* Subcategories */}
      <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
        <button
          type="button"
          onClick={() => setSub('all')}
          className={`h-9 shrink-0 rounded-xl px-3.5 text-[12.5px] font-semibold whitespace-nowrap ${
            sub === 'all'
              ? 'bg-[#2563EB] text-white'
              : 'border border-[#E2E8F0] bg-white dark:border-[#232E66] dark:bg-[#0B1130]'
          }`}
        >
          {locMeta.shortLabel}
        </button>
        {meta.subcategories.map((sc) => (
          <button
            key={sc}
            type="button"
            onClick={() => setSub(sc)}
            className={`h-9 shrink-0 rounded-xl px-3.5 text-[12.5px] font-semibold whitespace-nowrap ${
              sub === sc
                ? 'bg-[#2563EB] text-white'
                : 'border border-[#E2E8F0] bg-white dark:border-[#232E66] dark:bg-[#0B1130]'
            }`}
          >
            {localizeSubcategory(sc, locale)}
          </button>
        ))}
      </div>

      {items.length === 0 ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-10 text-center dark:border-[#232E66] dark:bg-[#0B1130]">
          <h3 className="text-[16px] font-bold">{t.noProductsFound}</h3>
          <button
            type="button"
            onClick={onBack}
            className="mt-4 inline-flex h-10 items-center rounded-xl bg-[#2563EB] px-5 text-[13px] font-semibold text-white hover:bg-[#1D4ED8]"
          >
            {t.browseCategories}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {items.map((p) => (
            <ProductCard
              key={p.id}
              product={p}
              currency={currency}
              locale={locale}
              fx={fx}
              isWishlisted={wishlistIds.has(p.id)}
              onView={onViewProduct}
              onAddToCart={onAddToCart}
              onToggleWishlist={onToggleWishlist}
              onCustomize={onCustomize}
            />
          ))}
        </div>
      )}
    </div>
  );
}
