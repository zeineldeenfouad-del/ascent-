import { ArrowRight, Box, ChevronRight, Clock, ShieldCheck, Sparkles, Truck, Wand2 } from 'lucide-react';
import { ClothProductThumbnail } from '../ClothProductThumbnail';
import { formatI18nTemplate, getTranslations } from '../../lib/i18n';
import { resolveDeliveryPromise } from '../../lib/deliveryPromise';
import { localizeCategory } from '../../lib/catalogLocalization';
import { computeTrendScore, MARKETPLACE_CATEGORIES } from '../../lib/marketplace';
import {
  getEventBannerUrl,
  getEventDiscountPercent,
  localizeEventBadge,
  localizeEventName,
  type EvaluatedActiveEvent,
} from '../../lib/events';
import { EventAnimationOverlay } from './EventAnimationOverlay';
import type {
  CountryCode,
  CurrencyCode,
  FxRateSnapshot,
  LocaleCode,
  MarketplaceCategoryId,
  MarketplaceProduct,
  MarketplaceTab,
  PlatformSettings,
} from '../../types/marketplace';
import { MARKETPLACE_MEDIA } from './marketplaceMedia';
import { ProductCard, ProductCardSkeleton } from './ProductCard';

interface HomePageProps {
  products: MarketplaceProduct[];
  loading: boolean;
  currency: CurrencyCode;
  locale: LocaleCode;
  country?: CountryCode;
  governorateOrCity?: string;
  settings?: PlatformSettings;
  fx?: FxRateSnapshot | null;
  activeEvent?: EvaluatedActiveEvent | null;
  wishlistIds: Set<string>;
  recentlyViewedIds: string[];
  recentSearches: string[];
  onViewProduct: (product: MarketplaceProduct) => void;
  onAddToCart: (product: MarketplaceProduct) => void;
  onToggleWishlist: (product: MarketplaceProduct) => void;
  onCustomize: (product: MarketplaceProduct) => void;
  onOpenCategory: (categoryId: MarketplaceCategoryId) => void;
  onSelectTab: (tab: MarketplaceTab) => void;
  onOpenStudio: () => void;
  onOpen3DCatalog?: () => void;
  onSubmitSearch: (q: string) => void;
}

export function HomePage({
  products,
  loading,
  currency,
  locale,
  country = 'IQ',
  governorateOrCity,
  settings,
  fx,
  activeEvent,
  wishlistIds,
  recentlyViewedIds,
  recentSearches,
  onViewProduct,
  onAddToCart,
  onToggleWishlist,
  onCustomize,
  onOpenCategory,
  onSelectTab,
  onOpenStudio,
  onOpen3DCatalog,
  onSubmitSearch,
}: HomePageProps) {
  const t = getTranslations(locale);
  const deliveryPromise = resolveDeliveryPromise({
    country,
    governorateOrCity,
    settings,
    locale,
  });
  const deals = products.filter((p) => p.isDeal).slice(0, 4);
  const newArrivals = products.filter((p) => p.isNewArrival).slice(0, 8);
  const bestSellers = [...products]
    .sort((a, b) => b.stats.purchases - a.stats.purchases || computeTrendScore(b.stats) - computeTrendScore(a.stats))
    .slice(0, 4);
  const recentlyViewed = recentlyViewedIds
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is MarketplaceProduct => Boolean(p))
    .slice(0, 4);
  const featuredBrands = Array.from(new Set(products.map((p) => p.brand))).slice(0, 6);
  const hasRealPurchases = products.some((p) => p.stats.purchases > 0);

  return (
    <div className="space-y-8 md:space-y-10">
      {/* Seasonal Event Theme Hero Banner (Storefront Only) */}
      {activeEvent && (
        <section
          data-testid="active-event-banner"
          className="relative overflow-hidden rounded-3xl text-white shadow-xl"
          style={{ background: activeEvent.event.theme.bannerGradient }}
        >
          <img
            src={getEventBannerUrl(activeEvent.event)}
            alt={localizeEventName(activeEvent.event, locale)}
            referrerPolicy="no-referrer"
            className="absolute inset-0 h-full w-full object-cover object-center"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#060A1F]/92 via-[#060A1F]/68 to-[#060A1F]/35" />
          <EventAnimationOverlay
            eventId={activeEvent.event.id}
            accentHex={activeEvent.event.theme.accentHex}
            secondaryHex={activeEvent.event.theme.secondaryHex}
            variant="banner"
          />
          <div className="relative z-[2] flex min-h-[168px] flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center sm:p-8">
            <div className="max-w-2xl">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="inline-block rounded-lg px-2.5 py-0.5 text-[10.5px] font-extrabold tracking-widest text-white uppercase shadow-sm"
                  style={{ backgroundColor: activeEvent.event.theme.accentHex }}
                >
                  {localizeEventBadge(activeEvent.event, locale)}
                </span>
                {getEventDiscountPercent(activeEvent.event) > 0 && (
                  <span className="inline-block rounded-lg bg-[#16A34A] px-2.5 py-0.5 text-[10.5px] font-extrabold tracking-wider text-white uppercase shadow-sm">
                    {formatI18nTemplate(t.offAllItems, { n: getEventDiscountPercent(activeEvent.event) })}
                  </span>
                )}
                <span className="text-[11px] font-semibold tracking-wider text-white/85 uppercase">
                  {t.seasonalEventLabel} · {localizeEventName(activeEvent.event, locale)}
                </span>
              </div>
              <h2 className="mt-2.5 text-[22px] font-extrabold leading-tight sm:text-[30px]">
                {activeEvent.event.customHeadline?.trim() || activeEvent.event.titles[locale]}
              </h2>
              <p className="mt-1.5 text-[13.5px] text-white/90 sm:text-[14.5px]">
                {activeEvent.event.description?.trim() || activeEvent.event.subtitles[locale]}
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2.5">
              {deals.length > 0 && (
                <button
                  type="button"
                  onClick={() => onSubmitSearch('sale')}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-white/30 bg-white/15 px-4 text-[13px] font-bold text-white backdrop-blur-sm transition hover:bg-white/25"
                >
                  <span>{formatI18nTemplate(t.shopEventDeals, { n: deals.length })}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onSelectTab('categories')}
                className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-5 text-[13.5px] font-extrabold text-[#0B122E] shadow-lg transition hover:bg-white/90"
              >
                <span>{activeEvent.event.ctaLabels[locale]}</span>
                <ArrowRight className="h-4 w-4 rtl:rotate-180" />
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Primary Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-[#070C24] text-white shadow-xl shadow-[#060A1F]/15">
        <img
          src={MARKETPLACE_MEDIA.hero}
          alt="Ascent Shop official global store collection"
          className="absolute inset-0 h-full w-full object-cover object-right opacity-90"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#060A1F]/92 via-[#060A1F]/78 to-[#060A1F]/62 md:bg-gradient-to-r md:from-[#060A1F] md:via-[#060A1F]/85 md:to-transparent" />
        <div className="relative flex min-h-[280px] max-w-2xl flex-col justify-center p-6 sm:min-h-[340px] sm:p-10 md:min-h-[380px] md:p-12">
          <div className="text-[11px] font-bold tracking-[0.22em] text-[#60A5FA] uppercase">
            {t.brandSlogan}
          </div>
          <h1 className="mt-2.5 text-[28px] font-extrabold leading-[1.08] tracking-tight sm:text-[40px] md:text-[48px]">
            {locale === 'ar'
              ? 'المتجر الرسمي.'
              : locale === 'ckb'
                ? 'فرۆشگای فەرمی.'
                : 'Official Store.'}
            <span className="block bg-gradient-to-r from-[#60A5FA] to-[#C084FC] bg-clip-text text-transparent">
              {locale === 'ar'
                ? 'مصمّم لأسلوبك.'
                : locale === 'ckb'
                  ? 'دروستکراو بۆ ستایلی تۆ.'
                  : 'Built For Your Style.'}
            </span>
          </h1>
          <p className="mt-3 max-w-lg text-[13.5px] leading-relaxed text-[#CBD5E1] sm:text-[15px]">
            {locale === 'ar'
              ? 'تسوّق مباشرة من Ascent Shop. خصّص 45 قطعة ملابس ثلاثية الأبعاد وملابس أطفال مع معاينة منفصلة للأمام والخلف مباشرة في الاستوديو.'
              : locale === 'ckb'
                ? 'ڕاستەوخۆ لە Ascent Shop بکڕە. ٤٥ جۆر جلوبەرگی 3D و جلی منداڵان بە پێشەوە و پشتەوەی جیاواز لە ستۆدیۆکەماندا دیزاین بکە.'
                : 'Shop directly from Ascent Shop — zero third-party sellers. Customize 45 blank 3D garments plus kids apparel with separate Front & Back views live in our Studio.'}
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onSelectTab('categories')}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#2563EB] px-5 text-[13.5px] font-semibold text-white shadow-lg shadow-[#2563EB]/30 transition-colors hover:bg-[#1D4ED8]"
            >
              <span>{t.browseCategories}</span>
              <ArrowRight className="h-4 w-4 rtl:rotate-180" />
            </button>
            <button
              type="button"
              onClick={onOpenStudio}
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 text-[13.5px] font-semibold text-white backdrop-blur-md transition-colors hover:bg-white/20"
            >
              <Wand2 className="h-4 w-4 text-[#C084FC]" />
              <span>{t.navStudio}</span>
            </button>
            {onOpen3DCatalog && (
              <button
                type="button"
                onClick={onOpen3DCatalog}
                data-testid="open-3d-catalog-home"
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-[#60A5FA]/40 bg-[#0B1130]/70 px-4 text-[13.5px] font-semibold text-[#E2E8F0] backdrop-blur-md transition-colors hover:bg-[#2563EB]/25"
              >
                <Box className="h-4 w-4 text-[#60A5FA]" />
                <span>{t.studioOpen3DCatalog} (45)</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Concise Value Strip */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[
          {
            icon: Truck,
            title: formatI18nTemplate(t.homeDeliveryPromiseTitle, {
              n: deliveryPromise.codCountries.count,
            }),
            desc: formatI18nTemplate(t.homeDeliveryPromiseDesc, {
              estimate: deliveryPromise.estimate,
              destination: deliveryPromise.destinationLabel,
              countries: deliveryPromise.codCountries.formattedList,
            }),
          },
          {
            icon: ShieldCheck,
            title:
              locale === 'ar'
                ? 'متجر رسمي وأسعار معتمدة'
                : locale === 'ckb'
                  ? 'فرۆشگای فەرمی و نرخی دڵنیا'
                  : 'Official Store & Verified Pricing',
            desc:
              locale === 'ar'
                ? 'احتساب دقيق من الخادم وسياسة إرجاع واضحة'
                : locale === 'ckb'
                  ? 'هەژمارکردنی دروست لە سێرڤەر و سیاسەتی ڕوونی گەڕاندنەوە'
                  : 'Server-verified totals with transparent return rules',
          },
          {
            icon: Sparkles,
            title:
              locale === 'ar'
                ? 'استوديو ملابس 3D مباشر'
                : locale === 'ckb'
                  ? 'ستۆدیۆی جلوبەرگی 3D ڕاستەوخۆ'
                  : 'Live 3D Apparel Studio',
            desc:
              locale === 'ar'
                ? '173 تصميماً جاهزاً بالإضافة إلى أطقم كرة القدم والسلة'
                : locale === 'ckb'
                  ? '١٧٣ دیزاینی ئامادە لەگەڵ سێتی تۆپی پێ و باسکە'
                  : '173 cutout graphics plus custom football & basketball kits',
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.title}
              className="flex items-center gap-3 rounded-2xl border border-[#E2E8F0] bg-white px-4 py-3.5 dark:border-[#232E66] dark:bg-[#0B1130]"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#2563EB] dark:bg-[#121A44] dark:text-[#60A5FA]">
                <Icon className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="text-[13.5px] font-semibold text-[#0F172A] dark:text-white">
                  {item.title}
                </div>
                <div className="text-[12px] text-[#64748B] dark:text-[#A7B0D6]">{item.desc}</div>
              </div>
            </div>
          );
        })}
      </section>

      {/* Popular Categories Horizontal Strip */}
      <section>
        <div className="mb-3.5 flex items-center justify-between gap-2">
          <h2 className="text-[19px] font-bold tracking-tight text-[#0F172A] sm:text-[21px] dark:text-white">
            {t.popularCategories}
          </h2>
          <button
            type="button"
            onClick={() => onSelectTab('categories')}
            className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#2563EB] hover:underline dark:text-[#60A5FA]"
          >
            <span>
              {t.viewAll} (
              {
                MARKETPLACE_CATEGORIES.filter((cat) =>
                  products.some((p) => p.status === 'active' && p.categories.includes(cat.id)),
                ).length
              }
              )
            </span>
            <ChevronRight className="h-4 w-4 rtl:rotate-180" />
          </button>
        </div>

        <div className="flex gap-3 overflow-x-auto pb-2 no-scrollbar">
          {MARKETPLACE_CATEGORIES.filter((cat) =>
            products.some((p) => p.status === 'active' && p.categories.includes(cat.id)),
          )
            .slice(0, 10)
            .map((cat) => {
            const locCat = localizeCategory(cat, locale);
            return (
            <button
              key={cat.id}
              type="button"
              onClick={() => onOpenCategory(cat.id)}
              className="group flex w-[132px] shrink-0 flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white text-start transition-all hover:border-[#2563EB] hover:shadow-md dark:border-[#232E66] dark:bg-[#0B1130] sm:w-[152px]"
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
                    className="flex h-full w-full items-center justify-center p-3 text-center text-[13px] font-extrabold tracking-wide text-white"
                    style={{
                      background: `linear-gradient(135deg, #0B122E 0%, ${cat.accentHex} 100%)`,
                    }}
                  >
                    {locCat.shortLabel}
                  </div>
                )}
              </div>
              <div className="px-3 py-2.5">
                <div className="truncate text-[12.5px] font-semibold text-[#0F172A] group-hover:text-[#2563EB] dark:text-white dark:group-hover:text-[#60A5FA]">
                  {locCat.label}
                </div>
              </div>
            </button>
          );
          })}
        </div>
      </section>

      {/* Today's Deals & Limited-Time Offers */}
      {deals.length > 0 && (
        <section>
          <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <h2 className="text-[19px] font-bold tracking-tight text-[#0F172A] sm:text-[21px] dark:text-white">
                {t.todaysDeals}
              </h2>
              <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                <Clock className="h-3.5 w-3.5" />
                {locale === 'ar'
                  ? 'عروض لفترة محدودة'
                  : locale === 'ckb'
                    ? 'ئۆفەری کاتی سنووردار'
                    : 'Limited-Time Offers'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onSelectTab('rising')}
              className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#2563EB] hover:underline dark:text-[#60A5FA]"
            >
              <span>{t.navRising}</span>
              <ChevronRight className="h-4 w-4 rtl:rotate-180" />
            </button>
          </div>
          <div
            className={`grid gap-3 sm:gap-4 ${
              deals.length === 3
                ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
                : 'grid-cols-2 lg:grid-cols-4'
            }`}
          >
            {deals.map((p) => (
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
        </section>
      )}

      {/* 3D Clothing Studio Promotional Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-[#070C24] text-white">
        <img
          src={MARKETPLACE_MEDIA.studio}
          alt={t.studioTitle}
          className="absolute inset-0 h-full w-full object-cover object-right"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#060A1F] via-[#0B122E]/88 to-transparent" />
        <div className="relative flex flex-col justify-center p-6 sm:p-10 md:max-w-xl">
          <div className="text-[11px] font-bold tracking-[0.2em] text-[#C084FC] uppercase">
            Ascent Shop Atelier
          </div>
          <h2 className="mt-2 text-[24px] font-extrabold leading-tight sm:text-[32px]">
            {locale === 'ar'
              ? 'صمّم ملابسك وقمصان المباريات ثلاثية الأبعاد'
              : locale === 'ckb'
                ? 'جلوبەرگ و تی‌شێرتی وەرزشیت بە 3D دیزاین بکە'
                : 'Design Custom Apparel & Matchday Jerseys in 3D'}
          </h2>
          <p className="mt-2 text-[13.5px] leading-relaxed text-[#CBD5E1]">
            {locale === 'ar'
              ? 'لفّ القطعة ثلاثية الأبعاد، أضف من 173 تصميماً أو ارفع تصميمك الخاص، وخصّص قمصان كرة القدم والسلة بالاسم والرقم والنادي.'
              : locale === 'ckb'
                ? 'پارچەکە بە 3D بسووڕێنە، لە ١٧٣ دیزاین هەڵبژێرە یان دیزاینی خۆت بار بکە و تی‌شێرتی تۆپی پێ و باسکە بە ناو و ژمارە دیزاین بکە.'
                : 'Spin realistic garments, apply 173 transparent-cutout designs or your own artwork, and personalize football & basketball kits with player name, number, and club or country.'}
          </p>
          <div className="mt-5 flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={onOpenStudio}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-4 text-[13px] font-semibold text-white transition-opacity hover:opacity-95"
            >
              <Wand2 className="h-4 w-4" />
              <span>{t.navStudio}</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenCategory('football')}
              className="inline-flex h-10 items-center rounded-xl border border-white/25 bg-white/10 px-4 text-[13px] font-semibold text-white hover:bg-white/20"
            >
              {t.customizeJersey}
            </button>
          </div>
        </div>
      </section>

      {/* New Arrivals / Recommended Grid */}
      <section>
        <div className="mb-3.5 flex items-center justify-between gap-2">
          <h2 className="text-[19px] font-bold tracking-tight text-[#0F172A] sm:text-[21px] dark:text-white">
            {t.newArrivals} &amp; {t.recommendedForYou}
          </h2>
          <button
            type="button"
            onClick={() => onOpenCategory('new-arrivals')}
            className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#2563EB] hover:underline dark:text-[#60A5FA]"
          >
            <span>{t.viewAll}</span>
            <ChevronRight className="h-4 w-4 rtl:rotate-180" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {loading
            ? Array.from({ length: 8 }).map((_, i) => <ProductCardSkeleton key={i} />)
            : newArrivals.map((p) => (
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
      </section>

      {/* Best Sellers (Honest Data Label) */}
      <section>
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-[19px] font-bold tracking-tight text-[#0F172A] sm:text-[21px] dark:text-white">
              {t.bestSellers}
            </h2>
            {!hasRealPurchases && (
              <p className="text-[12px] text-[#64748B] dark:text-[#94A3B8]">
                {t.emptyStateNoActivity}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => onSelectTab('favorites')}
            className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#2563EB] hover:underline dark:text-[#60A5FA]"
          >
            <span>{t.navFavorites}</span>
            <ChevronRight className="h-4 w-4 rtl:rotate-180" />
          </button>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {bestSellers.map((p) => (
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
      </section>

      {/* Recently Viewed & Continue Shopping */}
      {(recentlyViewed.length > 0 || recentSearches.length > 0) && (
        <section className="space-y-4 rounded-3xl border border-[#E2E8F0] bg-white p-5 dark:border-[#232E66] dark:bg-[#0B1130]">
          {recentSearches.length > 0 && (
            <div>
              <h3 className="text-[13px] font-bold tracking-[0.08em] text-[#475569] uppercase dark:text-[#A7B0D6]">
                {t.recentSearches}
              </h3>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {recentSearches.slice(0, 8).map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => onSubmitSearch(q)}
                    className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-[12.5px] font-medium text-[#0F172A] hover:border-[#2563EB] hover:text-[#2563EB] dark:border-[#232E66] dark:bg-[#121A44] dark:text-white"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          )}

          {recentlyViewed.length > 0 && (
            <div>
              <h3 className="mb-3 text-[17px] font-bold text-[#0F172A] dark:text-white">
                {t.continueShopping} · {t.recentlyViewed}
              </h3>
              <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
                {recentlyViewed.map((p) => (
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
            </div>
          )}
        </section>
      )}

      {/* Featured Brands */}
      <section>
        <h2 className="mb-3 text-[19px] font-bold tracking-tight text-[#0F172A] sm:text-[21px] dark:text-white">
          {t.featuredBrands}
        </h2>
        <div className="flex flex-wrap gap-2.5">
          {featuredBrands.map((brand) => (
            <button
              key={brand}
              type="button"
              onClick={() => onSubmitSearch(brand)}
              className="rounded-2xl border border-[#E2E8F0] bg-white px-5 py-3 text-[13px] font-bold tracking-[0.08em] text-[#0F172A] transition-colors hover:border-[#2563EB] hover:text-[#2563EB] dark:border-[#232E66] dark:bg-[#0B1130] dark:text-white dark:hover:border-[#60A5FA]"
            >
              {brand}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
