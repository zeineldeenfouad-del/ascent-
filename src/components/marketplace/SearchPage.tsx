import { useMemo, useState } from 'react';
import { ArrowLeft, Loader2, Search, Sparkles, X } from 'lucide-react';
import { formatI18nTemplate, getTranslations } from '../../lib/i18n';
import { localizeCategory, localizeColorName } from '../../lib/catalogLocalization';
import { filterAndSortProducts, MARKETPLACE_CATEGORIES } from '../../lib/marketplace';
import { runAiSearchApi } from '../../lib/marketplaceApi';
import type { SearchFilterState } from '../../lib/navigationRestore';
import type {
  CurrencyCode,
  FxRateSnapshot,
  LocaleCode,
  MarketplaceCategoryId,
  MarketplaceProduct,
} from '../../types/marketplace';
import { ProductCard } from './ProductCard';

interface SearchPageProps {
  query: string;
  products: MarketplaceProduct[];
  currency: CurrencyCode;
  locale?: LocaleCode;
  fx?: FxRateSnapshot | null;
  wishlistIds: Set<string>;
  recentSearches: string[];
  filterState?: SearchFilterState;
  onChangeFilterState?: (patch: Partial<SearchFilterState>) => void;
  onBack: () => void;
  onSubmitSearch: (q: string) => void;
  onViewProduct: (p: MarketplaceProduct) => void;
  onAddToCart: (p: MarketplaceProduct) => void;
  onToggleWishlist: (p: MarketplaceProduct) => void;
  onCustomize: (p: MarketplaceProduct) => void;
}

export function SearchPage({
  query,
  products,
  currency,
  locale = 'en',
  fx,
  wishlistIds,
  recentSearches,
  filterState,
  onChangeFilterState,
  onBack,
  onSubmitSearch,
  onViewProduct,
  onAddToCart,
  onToggleWishlist,
  onCustomize,
}: SearchPageProps) {
  const t = getTranslations(locale);
  const [localCategory, setLocalCategory] = useState<MarketplaceCategoryId | 'all'>('all');
  const [localSize, setLocalSize] = useState<string>('all');
  const [localColor, setLocalColor] = useState<string>('all');
  const [localMinRating, setLocalMinRating] = useState<number>(0);
  const [localMaxPrice, setLocalMaxPrice] = useState<number>(500);
  const [localInStockOnly, setLocalInStockOnly] = useState(false);
  const [localSortBy, setLocalSortBy] = useState<SearchFilterState['sortBy']>('relevance');

  const category = filterState ? filterState.category : localCategory;
  const size = filterState ? filterState.size : localSize;
  const color = filterState ? filterState.color : localColor;
  const minRating = filterState ? filterState.minRating : localMinRating;
  const maxPrice = filterState ? filterState.maxPrice : localMaxPrice;
  const inStockOnly = filterState ? filterState.inStockOnly : localInStockOnly;
  const sortBy = filterState ? filterState.sortBy : localSortBy;

  const setCategory = (next: MarketplaceCategoryId | 'all') =>
    onChangeFilterState ? onChangeFilterState({ category: next }) : setLocalCategory(next);
  const setSize = (next: string) =>
    onChangeFilterState ? onChangeFilterState({ size: next }) : setLocalSize(next);
  const setColor = (next: string) =>
    onChangeFilterState ? onChangeFilterState({ color: next }) : setLocalColor(next);
  const setMinRating = (next: number) =>
    onChangeFilterState ? onChangeFilterState({ minRating: next }) : setLocalMinRating(next);
  const setMaxPrice = (next: number) =>
    onChangeFilterState ? onChangeFilterState({ maxPrice: next }) : setLocalMaxPrice(next);
  const setInStockOnly = (next: boolean) =>
    onChangeFilterState ? onChangeFilterState({ inStockOnly: next }) : setLocalInStockOnly(next);
  const setSortBy = (next: SearchFilterState['sortBy']) =>
    onChangeFilterState ? onChangeFilterState({ sortBy: next }) : setLocalSortBy(next);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<{ summary: string; productIds: string[]; queryUsed: string } | null>(null);

  const handleRunAiSearch = async () => {
    const q = query.trim();
    if (!q) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await runAiSearchApi(q);
      setAiResult({ ...res, queryUsed: q });
    } catch (err) {
      setAiError(err instanceof Error ? err.message : t.aiSearchUnavailable);
    } finally {
      setAiLoading(false);
    }
  };

  const baseResults = useMemo(
    () =>
      filterAndSortProducts(products, {
        query,
        category,
        size,
        color,
        minRating,
        maxPrice,
        inStockOnly,
        sortBy,
      }),
    [products, query, category, size, color, minRating, maxPrice, inStockOnly, sortBy],
  );

  const results = useMemo(() => {
    if (!aiResult || aiResult.queryUsed !== query.trim() || aiResult.productIds.length === 0) {
      return baseResults;
    }
    const order = new Map(aiResult.productIds.map((id, i) => [id, i]));
    const matched = products.filter((p) => order.has(p.id));
    if (matched.length === 0) return baseResults;
    return matched.sort((a, b) => (order.get(a.id) ?? 999) - (order.get(b.id) ?? 999));
  }, [aiResult, baseResults, products, query]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#2563EB] hover:underline dark:text-[#60A5FA]"
          >
            <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
            <span>{t.navHome}</span>
          </button>
          <h1 className="mt-1 text-[22px] font-extrabold sm:text-[26px]">
            {query ? `${t.searchResultsFor} “${query}”` : t.navHome}
            <span className="ms-2 font-mono-tabular text-[14px] font-medium text-[#64748B] dark:text-[#94A3B8]">
              ({results.length})
            </span>
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {query.trim() && (
            <button
              type="button"
              onClick={handleRunAiSearch}
              disabled={aiLoading}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-4 text-[12.5px] font-bold text-white shadow-sm hover:opacity-95 disabled:opacity-60"
            >
              {aiLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              <span>{t.aiSearch}</span>
            </button>
          )}
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            aria-label={t.sortBy}
            className="h-10 rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13px] font-semibold dark:border-[#232E66] dark:bg-[#0B1130]"
          >
            <option value="relevance">{t.sortFeatured}</option>
            <option value="popularity">{t.sortPopular}</option>
            <option value="newest">{t.sortNewest}</option>
            <option value="price_asc">{t.sortPriceLow}</option>
            <option value="price_desc">{t.sortPriceHigh}</option>
          </select>
        </div>
      </div>

      {aiError && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-[12.5px] text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          {aiError}
        </div>
      )}

      {aiResult && aiResult.queryUsed === query.trim() && (
        <div className="flex items-start justify-between gap-3 rounded-2xl border border-[#7C3AED]/30 bg-[#F5F3FF] px-4 py-3 text-[13px] dark:border-[#7C3AED]/50 dark:bg-[#1B1242]">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-[#7C3AED] uppercase dark:text-[#C084FC]">
              <Sparkles className="h-3.5 w-3.5" />
              {t.aiSearch}
            </div>
            <p className="mt-1 text-[#0F172A] dark:text-white">{aiResult.summary}</p>
          </div>
          <button
            type="button"
            onClick={() => setAiResult(null)}
            aria-label="Clear AI search ranking"
            className="text-[#64748B] hover:text-[#0F172A] dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Filters Toolbar */}
      <div className="grid grid-cols-2 gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:grid-cols-3 lg:grid-cols-6 dark:border-[#232E66] dark:bg-[#0B1130]">
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as MarketplaceCategoryId | 'all')}
          aria-label={t.filters}
          className="h-9 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-[12.5px] dark:border-[#232E66] dark:bg-[#121A44]"
        >
          <option value="all">{t.allCategories}</option>
          {MARKETPLACE_CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>{localizeCategory(c, locale).label}</option>
          ))}
        </select>
        <select
          value={size}
          onChange={(e) => setSize(e.target.value)}
          aria-label={t.selectSize}
          className="h-9 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-[12.5px] dark:border-[#232E66] dark:bg-[#121A44]"
        >
          <option value="all">{t.selectSize}</option>
          {['XS', 'S', 'M', 'L', 'XL', 'XXL'].map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <select
          value={color}
          onChange={(e) => setColor(e.target.value)}
          aria-label={t.selectColor}
          className="h-9 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-[12.5px] dark:border-[#232E66] dark:bg-[#121A44]"
        >
          <option value="all">{t.selectColor}</option>
          <option value="black">{localizeColorName('Black', locale)}</option>
          <option value="white">{localizeColorName('White', locale)}</option>
          <option value="navy">{localizeColorName('Navy', locale)}</option>
          <option value="plum">{localizeColorName('Plum', locale)}</option>
          <option value="grey">{localizeColorName('Grey', locale)}</option>
        </select>
        <select
          value={minRating}
          onChange={(e) => setMinRating(Number(e.target.value))}
          aria-label={t.reviews}
          className="h-9 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-[12.5px] dark:border-[#232E66] dark:bg-[#121A44]"
        >
          <option value={0}>★ {t.reviews}</option>
          <option value={3}>3+ ★</option>
          <option value={4}>4+ ★</option>
        </select>
        <div className="flex flex-col justify-center">
          <span className="text-[10.5px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
            {formatI18nTemplate(t.maxPriceLabel, { price: `$${maxPrice}` })}
          </span>
          <input
            type="range"
            min={10}
            max={500}
            step={5}
            value={maxPrice}
            onChange={(e) => setMaxPrice(Number(e.target.value))}
            className="w-full accent-[#2563EB]"
          />
        </div>
        <label className="flex items-center gap-2 text-[12.5px] font-medium">
          <input
            type="checkbox"
            checked={inStockOnly}
            onChange={(e) => setInStockOnly(e.target.checked)}
            className="h-4 w-4 rounded accent-[#2563EB]"
          />
          {t.inStock}
        </label>
      </div>

      {results.length === 0 ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-10 text-center dark:border-[#232E66] dark:bg-[#0B1130]">
          <Search className="mx-auto h-8 w-8 text-[#94A3B8]" />
          <h3 className="mt-3 text-[16px] font-bold">{t.noProductsFound}</h3>
          <p className="mt-1 text-[13px] text-[#64748B] dark:text-[#94A3B8]">
            {t.recentSearches}
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {(recentSearches.length > 0
              ? recentSearches.slice(0, 5)
              : ['Hoodie', 'Football Jersey', 'Basketball Jersey', 'Track Jacket', 'T-Shirt']
            ).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => onSubmitSearch(s)}
                className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-1.5 text-[12.5px] font-semibold hover:border-[#2563EB] dark:border-[#232E66] dark:bg-[#121A44]"
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {results.map((p) => (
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
