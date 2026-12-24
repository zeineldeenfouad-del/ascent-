import { useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Bell,
  Flame,
  Globe,
  Heart,
  HelpCircle,
  Home,
  LayoutGrid,
  Moon,
  Search,
  Shield,
  ShoppingCart,
  Sparkles,
  Sun,
  TrendingUp,
  User,
  Wand2,
  X,
} from 'lucide-react';
import {
  COUNTRIES,
  CURRENCIES,
  formatI18nTemplate,
  formatMoney,
  getLocaleDir,
  getTranslations,
  LOCALE_OPTIONS,
  localizeCountryName,
  localizeCurrencyLabel,
  localizeShippingDays,
} from '../../lib/i18n';
import { localizeCategory, localizeProductTitle } from '../../lib/catalogLocalization';
import { phrasesFor } from '../../lib/uiPhrases';
import {
  getEventDiscountPercent,
  localizeEventBadge,
  type EvaluatedActiveEvent,
} from '../../lib/events';
import { EventAnimationOverlay } from './EventAnimationOverlay';
import { getAutocompleteSuggestions } from '../../lib/marketplace';
import type {
  CountryCode,
  CurrencyCode,
  FxRateSnapshot,
  LanguageConfig,
  LocaleCode,
  MarketplaceCategoryId,
  MarketplaceProduct,
  MarketplaceTab,
  NotificationItem,
  SecondaryView,
  ThemeMode,
} from '../../types/marketplace';
import type { UserAccount } from '../../types/studio';
import { AscentLogo } from './AscentLogo';

interface MarketplaceShellProps {
  activeTab: MarketplaceTab;
  secondaryView: SecondaryView;
  onSelectTab: (tab: MarketplaceTab) => void;
  onOpenSecondary: (view: SecondaryView) => void;
  onOpenCategory: (categoryId: MarketplaceCategoryId) => void;
  onViewProduct: (product: MarketplaceProduct) => void;
  searchQuery: string;
  onChangeSearchQuery: (q: string) => void;
  onSubmitSearch: (q: string) => void;
  recentSearches: string[];
  products: MarketplaceProduct[];
  cartCount: number;
  onOpenCart: () => void;
  onOpenAiAssistant: () => void;
  notifications: NotificationItem[];
  onMarkNotificationRead: (id: string) => void;
  account: UserAccount | null;
  theme: ThemeMode;
  onToggleTheme: () => void;
  locale: LocaleCode;
  onChangeLocale: (l: LocaleCode) => void;
  currency: CurrencyCode;
  onChangeCurrency: (c: CurrencyCode) => void;
  country: CountryCode;
  onChangeCountry: (c: CountryCode) => void;
  maintenanceBanner?: string;
  isAdmin?: boolean;
  onOpenAdmin?: () => void;
  flashSaleEnabled?: boolean;
  flashSaleHeadline?: string;
  flashSaleEndsAt?: string;
  activeEvent?: EvaluatedActiveEvent | null;
  fx?: FxRateSnapshot | null;
  enabledLanguages?: LanguageConfig[];
  children: ReactNode;
}

export function MarketplaceShell({
  activeTab,
  secondaryView,
  onSelectTab,
  onOpenSecondary,
  onOpenCategory,
  onViewProduct,
  searchQuery,
  onChangeSearchQuery,
  onSubmitSearch,
  recentSearches,
  products,
  cartCount,
  onOpenCart,
  onOpenAiAssistant,
  notifications,
  onMarkNotificationRead,
  account,
  theme,
  onToggleTheme,
  locale,
  onChangeLocale,
  currency,
  onChangeCurrency,
  country,
  onChangeCountry,
  maintenanceBanner,
  isAdmin = false,
  onOpenAdmin,
  flashSaleEnabled = false,
  flashSaleHeadline,
  flashSaleEndsAt,
  activeEvent,
  fx,
  enabledLanguages,
  children,
}: MarketplaceShellProps) {
  const t = getTranslations(locale);
  const dir = getLocaleDir(locale);
  const fxOpts = fx ? { usdToIqdRate: fx.effectiveRate, iqdRoundingStep: fx.iqdRoundingStep } : undefined;
  const visibleLocales = useMemo(() => {
    if (!enabledLanguages || enabledLanguages.length === 0) return LOCALE_OPTIONS;
    const enabledCodes = new Set(enabledLanguages.filter((l) => l.enabled).map((l) => l.code));
    const filtered = LOCALE_OPTIONS.filter((opt) => enabledCodes.has(opt.code));
    return filtered.length > 0 ? filtered : LOCALE_OPTIONS;
  }, [enabledLanguages]);
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [regionOpen, setRegionOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications],
  );

  const suggestions = useMemo(
    () => getAutocompleteSuggestions(products, searchQuery, 5),
    [products, searchQuery],
  );

  const navItems: Array<{
    id: MarketplaceTab;
    label: string;
    mobileLabel: string;
    icon: typeof Home;
  }> = [
    { id: 'home', label: t.navHome, mobileLabel: t.navHomeShort, icon: Home },
    { id: 'rising', label: t.navRising, mobileLabel: t.navRisingShort, icon: TrendingUp },
    { id: 'trending', label: t.navTrending, mobileLabel: t.navTrendingShort, icon: Flame },
    { id: 'favorites', label: t.navFavorites, mobileLabel: t.navFavoritesShort, icon: Heart },
    { id: 'categories', label: t.navCategories, mobileLabel: t.navCategoriesShort, icon: LayoutGrid },
    { id: 'account', label: t.navAccount, mobileLabel: t.navAccountShort, icon: User },
  ];

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchFocused(false);
    inputRef.current?.blur();
    onSubmitSearch(searchQuery.trim());
  };

  const tr = phrasesFor(locale);

  /** Country, language and currency: the same choices in the desktop menu and the phone one. */
  const regionPanel = (
    <div className="space-y-3">
      <div>
        <label className="block text-[11px] font-semibold text-[#64748B] uppercase dark:text-[#94A3B8]">
          {tr('Shipping Country')}
        </label>
        <select
          value={country}
          onChange={(e) => onChangeCountry(e.target.value as CountryCode)}
          className="mt-1 h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]"
        >
          {COUNTRIES.map((c) => (
            <option key={c.code} value={c.code}>
              {localizeCountryName(c.code, locale)} ({localizeShippingDays(c.shippingDays, locale)})
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="block text-[11px] font-semibold text-[#64748B] uppercase dark:text-[#94A3B8]">
          {tr('Language')}
        </label>
        <select
          value={locale}
          onChange={(e) => onChangeLocale(e.target.value as LocaleCode)}
          className="mt-1 h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]"
        >
          {visibleLocales.map((l) => (
            <option key={l.code} value={l.code}>
              {l.label} ({l.dir.toUpperCase()})
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="block text-[11px] font-semibold text-[#64748B] uppercase dark:text-[#94A3B8]">
          {tr('Currency')}
        </label>
        <select
          value={currency}
          onChange={(e) => onChangeCurrency(e.target.value as CurrencyCode)}
          className="mt-1 h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]"
        >
          {Object.values(CURRENCIES).map((c) => (
            <option key={c.code} value={c.code}>
              {c.code} — {localizeCurrencyLabel(c.code, locale)}
            </option>
          ))}
        </select>
        {currency === 'IQD' && fx && (
          <div className="mt-2 rounded-lg bg-[#F1F5F9] p-2 text-[11px] text-[#334155] dark:bg-[#121A44] dark:text-[#CBD5E1]">
            <div className="flex items-center justify-between font-semibold">
              <span>
                {fx.source === 'live_api'
                  ? t.liveRateLabel
                  : fx.source === 'market_override'
                    ? t.marketRateLabel
                    : t.manualRateLabel}
              </span>
              <span dir="ltr" className="font-mono-tabular">1 USD = {Math.round(fx.effectiveRate).toLocaleString()} IQD</span>
            </div>
            {fx.isStale && (
              <p className="mt-1 font-semibold text-amber-600 dark:text-amber-400">
                {t.staleRateWarning}
              </p>
            )}
          </div>
        )}
      </div>
      <button
        type="button"
        onClick={() => setRegionOpen(false)}
        className="h-9 w-full rounded-lg bg-[#2563EB] text-[12.5px] font-semibold text-white hover:bg-[#1D4ED8]"
      >
        {tr('Done')}
      </button>
    </div>
  );

  return (
    <div
      dir={dir}
      className="min-h-screen bg-[#F8FAFC] text-[#0F172A] transition-colors dark:bg-[#060A1F] dark:text-[#F3F1FF]"
    >
      {activeEvent && (
        <>
          <EventAnimationOverlay
            eventId={activeEvent.event.id}
            accentHex={activeEvent.event.theme.accentHex}
            secondaryHex={activeEvent.event.theme.secondaryHex}
            variant="ambient"
          />
          <div
            className="relative z-40 px-4 py-1.5 text-center text-[12px] font-bold tracking-wide text-white"
            style={{ background: activeEvent.event.theme.bannerGradient }}
          >
            <span className={`me-2 rounded px-1.5 py-0.5 text-[10px] font-extrabold uppercase ${activeEvent.event.theme.badgeBgClass}`}>
              {localizeEventBadge(activeEvent.event, locale)}
            </span>
            {getEventDiscountPercent(activeEvent.event) > 0 && (
              <span className="me-2 rounded bg-[#16A34A] px-1.5 py-0.5 text-[10px] font-extrabold uppercase text-white">
                {tr('{n}% OFF ALL ITEMS', { n: getEventDiscountPercent(activeEvent.event) })}
              </span>
            )}
            <span>{activeEvent.event.customHeadline?.trim() || activeEvent.event.titles[locale]}</span>
            <span className="ms-2 hidden text-[11px] font-medium text-white/85 sm:inline">
              {activeEvent.event.subtitles[locale]}
            </span>
          </div>
        </>
      )}
      {flashSaleEnabled && flashSaleHeadline && (
        <div className="bg-gradient-to-r from-[#7C3AED] via-[#2563EB] to-[#7C3AED] px-4 py-1.5 text-center text-[12px] font-bold tracking-wide text-white">
          <span>{flashSaleHeadline}</span>
          {flashSaleEndsAt && (
            <span className="ms-2 rounded bg-white/20 px-1.5 py-0.5 text-[10.5px] font-semibold">
              {formatI18nTemplate(t.endsLabel, { v: flashSaleEndsAt })}
            </span>
          )}
        </div>
      )}
      {maintenanceBanner && (
        <div className="bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-4 py-1.5 text-center text-[12px] font-medium text-white">
          {maintenanceBanner}
        </div>
      )}

      {/* Midnight Navy Marketplace Header */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0B122E] text-white shadow-md shadow-[#060A1F]/15">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-2 px-3 py-2.5 sm:px-5 md:flex-row md:items-center md:gap-3">
          {/* Logo */}
          <div className="flex items-center justify-between gap-2 md:contents">
            <button
              type="button"
              onClick={() => onSelectTab('home')}
              className="shrink-0 focus:outline-none"
              aria-label="Ascent Shop Home"
            >
              <span className="hidden sm:inline-flex">
                <AscentLogo slogan={t.brandSlogan} sizeClass="h-12" />
              </span>
              <span className="inline-flex sm:hidden">
                <AscentLogo compact sizeClass="h-10" />
              </span>
            </button>

            {/* Compact mobile utility slot — duplicated desktop controls remain at right via CSS order */}
            <div className="flex items-center gap-1 md:hidden">
              {isAdmin && onOpenAdmin && (
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  data-testid="mobile-header-admin-btn"
                  aria-label="Open Admin Panel"
                  className="flex h-8.5 w-8.5 items-center justify-center rounded-xl border border-amber-400/60 bg-amber-500/20 text-amber-200"
                >
                  <Shield className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setRegionOpen((v) => !v);
                  setNotifOpen(false);
                }}
                aria-label={tr('Language and currency')}
                aria-expanded={regionOpen}
                data-testid="mobile-header-language-btn"
                className="flex h-8.5 w-8.5 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-white"
              >
                <Globe className="h-4 w-4 text-[#60A5FA]" />
              </button>
              <button
                type="button"
                onClick={onOpenAiAssistant}
                aria-label={t.aiAssistant}
                className="flex h-8.5 w-8.5 items-center justify-center rounded-xl border border-[#7C3AED]/50 bg-[#7C3AED]/20 text-[#E9D5FF]"
              >
                <Sparkles className="h-4 w-4 text-[#C084FC]" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setRegionOpen(false);
                }}
                aria-label="Notifications"
                className="relative flex h-8.5 w-8.5 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-white"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#7C3AED] px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>
              {regionOpen && (
                <div className="absolute left-3 right-3 top-14 z-50 rounded-2xl border border-[#E2E8F0] bg-white p-4 text-[#0F172A] shadow-2xl md:hidden dark:border-[#232E66] dark:bg-[#0B1130] dark:text-white">
                  {/* The phone header has no room for a separate theme button. */}
                  <button
                    type="button"
                    onClick={onToggleTheme}
                    className="mb-3 flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-[#CBD5E1] text-[13px] font-semibold dark:border-[#232E66]"
                  >
                    {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                    {theme === 'dark' ? tr('Switch to light mode') : tr('Switch to dark mode')}
                  </button>
                  {regionPanel}
                </div>
              )}
              {notifOpen && (
                <div className="absolute left-3 right-3 top-14 z-50 overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white text-[#0F172A] shadow-2xl md:hidden dark:border-[#232E66] dark:bg-[#0B1130] dark:text-white">
                  <div className="flex items-center justify-between border-b border-[#E2E8F0] px-4 py-3 dark:border-[#232E66]">
                    <span className="text-[13px] font-bold">{tr('Notifications')}</span>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-[#64748B] hover:text-[#0F172A] dark:hover:text-white"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-[#F1F5F9] dark:divide-[#1E2952]">
                    {notifications.length === 0 ? (
                      <div className="p-5 text-center text-[12.5px] text-[#64748B] dark:text-[#94A3B8]">
                        {tr(
                          'No notifications yet. Order updates, shipping alerts, and price alerts appear here.',
                        )}
                      </div>
                    ) : (
                      notifications.slice(0, 12).map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            onMarkNotificationRead(n.id);
                            setNotifOpen(false);
                          }}
                          className={`block w-full px-4 py-3 text-left transition-colors hover:bg-[#F8FAFC] dark:hover:bg-[#121A44] ${
                            !n.read ? 'bg-[#EFF6FF]/60 dark:bg-[#1E2952]/50' : ''
                          }`}
                        >
                          <div className="text-[12.5px] font-semibold">{n.title}</div>
                          <div className="mt-0.5 text-[11.5px] text-[#64748B] dark:text-[#A7B0D6]">
                            {n.body}
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
              <button
                type="button"
                onClick={onOpenCart}
                aria-label="Open shopping cart"
                className="flex h-8.5 items-center gap-1 rounded-xl bg-[#2563EB] px-2 text-[12px] font-semibold text-white"
              >
                <ShoppingCart className="h-3.5 w-3.5" />
                <span className="font-mono-tabular flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-white px-1 text-[10px] font-bold text-[#0B122E]">
                  {cartCount}
                </span>
              </button>
            </div>
          </div>

          {/* Search Bar with Autocomplete & Suggestions — full width second row on mobile */}
          <div className="relative w-full md:flex-1 md:max-w-3xl">
            <form onSubmit={handleFormSubmit} className="relative flex items-center">
              <input
                ref={inputRef}
                type="search"
                value={searchQuery}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                onChange={(e) => onChangeSearchQuery(e.target.value)}
                placeholder={t.searchPlaceholder}
                aria-label="Search marketplace"
                className="h-10 w-full rounded-xl border border-white/15 bg-white ps-3.5 pe-20 text-[13.5px] text-[#0F172A] placeholder:text-[#64748B] focus:border-[#3B82F6] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/40 dark:bg-[#121A44] dark:text-white dark:placeholder:text-[#94A3B8]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onChangeSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute end-11 flex h-7 w-7 items-center justify-center rounded-full text-[#64748B] hover:bg-[#E2E8F0] dark:text-[#94A3B8] dark:hover:bg-white/10"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                type="submit"
                aria-label="Run search"
                className="absolute end-1 flex h-8 w-9 items-center justify-center rounded-lg bg-[#2563EB] text-white transition-colors hover:bg-[#1D4ED8]"
              >
                <Search className="h-4 w-4" />
              </button>
            </form>

            {searchFocused && (
              <div className="absolute top-12 left-0 right-0 z-50 overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white text-[#0F172A] shadow-2xl dark:border-[#232E66] dark:bg-[#0B1130] dark:text-white">
                {recentSearches.length > 0 && !searchQuery.trim() && (
                  <div className="border-b border-[#E2E8F0] p-3 dark:border-[#232E66]">
                    <p className="mb-1.5 text-[10.5px] font-bold tracking-[0.12em] text-[#64748B] uppercase dark:text-[#94A3B8]">
                      {t.recentSearches}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {recentSearches.slice(0, 6).map((q) => (
                        <button
                          key={q}
                          type="button"
                          onMouseDown={() => onSubmitSearch(q)}
                          className="rounded-lg bg-[#F1F5F9] px-2.5 py-1 text-[12px] font-medium hover:bg-[#2563EB] hover:text-white dark:bg-[#121A44]"
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid gap-1 p-2 sm:grid-cols-2">
                  <div>
                    <p className="px-2 py-1 text-[10.5px] font-bold tracking-[0.12em] text-[#64748B] uppercase dark:text-[#94A3B8]">
                      {t.popularCategories}
                    </p>
                    {suggestions.queries.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onMouseDown={() => onSubmitSearch(q)}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-start text-[13px] hover:bg-[#F1F5F9] dark:hover:bg-[#121A44]"
                      >
                        <Search className="h-3.5 w-3.5 shrink-0 text-[#2563EB]" />
                        <span className="truncate">{q}</span>
                      </button>
                    ))}
                    {suggestions.categories.length > 0 && (
                      <div className="mt-1 border-t border-[#E2E8F0] pt-1 dark:border-[#232E66]">
                        {suggestions.categories.map((cat) => (
                          <button
                            key={cat.id}
                            type="button"
                            onMouseDown={() => onOpenCategory(cat.id)}
                            className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-start text-[12.5px] text-[#2563EB] hover:bg-[#EFF6FF] dark:text-[#60A5FA] dark:hover:bg-[#121A44]"
                          >
                            <span>{localizeCategory(cat, locale).label}</span>
                            <span className="text-[11px] opacity-75">{t.navCategoriesShort}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <div>
                    <p className="px-2 py-1 text-[10.5px] font-bold tracking-[0.12em] text-[#64748B] uppercase dark:text-[#94A3B8]">
                      {t.recommendedForYou}
                    </p>
                    {suggestions.products.slice(0, 4).map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onMouseDown={() => onViewProduct(p)}
                        className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-start hover:bg-[#F1F5F9] dark:hover:bg-[#121A44]"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-[13px] font-medium">{localizeProductTitle(p, locale)}</div>
                          <div className="truncate text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                            {p.brand}
                          </div>
                        </div>
                        <span className="font-mono-tabular shrink-0 text-[12.5px] font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                          {formatMoney(p.price, currency, fxOpts)}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Right Header Utilities (Desktop / Tablet) */}
          <div className="hidden md:flex items-center gap-1.5 shrink-0">
            {/* Region / Language / Currency */}
            <div className="relative hidden md:block">
              <button
                type="button"
                onClick={() => {
                  setRegionOpen((v) => !v);
                  setNotifOpen(false);
                }}
                className="flex h-10 items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-2.5 text-[12px] font-medium text-white transition-colors hover:bg-white/15 whitespace-nowrap shrink-0"
                aria-label={tr('Language and currency')}
              >
                <Globe className="h-4 w-4 text-[#60A5FA]" />
                <span>{country}</span>
                <span className="text-white/40">·</span>
                <span>{currency}</span>
              </button>

              {regionOpen && (
                <div className="absolute end-0 top-12 z-50 w-72 rounded-2xl border border-[#E2E8F0] bg-white p-4 text-[#0F172A] shadow-2xl dark:border-[#232E66] dark:bg-[#0B1130] dark:text-white">
                  {regionPanel}
                </div>
              )}
            </div>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? t.lightMode : t.darkMode}
              className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-white transition-colors hover:bg-white/15 shrink-0"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 text-[#93C5FD]" />
              ) : (
                <Moon className="h-4 w-4 text-[#C084FC]" />
              )}
            </button>

            {/* AI Shopping Assistant */}
            <button
              type="button"
              onClick={onOpenAiAssistant}
              aria-label={t.aiAssistant}
              title={t.aiAssistant}
              className="flex h-9 w-9 sm:h-10 sm:w-auto items-center justify-center gap-1.5 rounded-xl border border-[#7C3AED]/50 bg-[#7C3AED]/20 sm:px-3 text-[12px] font-semibold text-[#E9D5FF] transition-colors hover:bg-[#7C3AED]/35 whitespace-nowrap shrink-0"
            >
              <Sparkles className="h-4 w-4 text-[#C084FC]" />
              <span className="hidden lg:inline">{t.aiAssistant}</span>
            </button>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setRegionOpen(false);
                }}
                aria-label="Notifications"
                className="relative flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-white transition-colors hover:bg-white/15 shrink-0"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#7C3AED] px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 top-12 z-50 w-80 overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white text-[#0F172A] shadow-2xl dark:border-[#232E66] dark:bg-[#0B1130] dark:text-white">
                  <div className="flex items-center justify-between border-b border-[#E2E8F0] px-4 py-3 dark:border-[#232E66]">
                    <span className="text-[13px] font-bold">{tr('Notifications')}</span>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-[#64748B] hover:text-[#0F172A] dark:hover:text-white"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-[#F1F5F9] dark:divide-[#1E2952]">
                    {notifications.length === 0 ? (
                      <div className="p-5 text-center text-[12.5px] text-[#64748B] dark:text-[#94A3B8]">
                        {t.noNotificationsYet}
                      </div>
                    ) : (
                      notifications.slice(0, 12).map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            onMarkNotificationRead(n.id);
                            setNotifOpen(false);
                          }}
                          className={`block w-full px-4 py-3 text-left transition-colors hover:bg-[#F8FAFC] dark:hover:bg-[#121A44] ${
                            !n.read ? 'bg-[#EFF6FF]/60 dark:bg-[#1E2952]/50' : ''
                          }`}
                        >
                          <div className="text-[12.5px] font-semibold">{n.title}</div>
                          <div className="mt-0.5 text-[11.5px] text-[#64748B] dark:text-[#A7B0D6]">
                            {n.body}
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Profile shortcut (desktop) */}
            <button
              type="button"
              onClick={() => (account ? onSelectTab('account') : onOpenSecondary('welcome_auth'))}
              className="hidden md:flex h-10 items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 text-[12px] font-medium text-white transition-colors hover:bg-white/15 whitespace-nowrap shrink-0"
            >
              <User className="h-4 w-4 text-[#93C5FD]" />
              <span className="max-w-[96px] truncate">
                {account ? account.displayName.split(' ')[0] : t.signIn}
              </span>
            </button>

            {/* Cart Button */}
            <button
              type="button"
              onClick={onOpenCart}
              aria-label="Open shopping cart"
              className="relative flex h-9 sm:h-10 items-center gap-1.5 rounded-xl bg-[#2563EB] px-2.5 sm:px-3 text-[13px] font-semibold text-white transition-colors hover:bg-[#1D4ED8] whitespace-nowrap shrink-0"
            >
              <ShoppingCart className="h-4 w-4" />
              <span className="hidden sm:inline">{t.cartLabel}</span>
              <span className="font-mono-tabular flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1 text-[11px] font-bold text-[#0B122E]">
                {cartCount}
              </span>
            </button>
          </div>
        </div>

        {/* Desktop Secondary Navigation Strip */}
        <nav
          aria-label="Primary marketplace navigation"
          className="hidden border-t border-white/10 bg-[#080E26] md:block"
        >
          <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-5 py-1.5">
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = secondaryView === 'none' && activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectTab(item.id)}
                    className={`flex h-9 items-center gap-1.5 rounded-lg px-3 text-[12px] font-semibold tracking-[0.04em] transition-colors whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'bg-[#2563EB] text-white'
                        : 'text-[#CBD5E1] hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {isAdmin && onOpenAdmin && (
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  data-testid="header-admin-btn"
                  className={`flex h-9 items-center gap-1.5 rounded-lg border px-3 text-[12px] font-bold transition-colors whitespace-nowrap shrink-0 ${
                    secondaryView === 'admin'
                      ? 'border-amber-400 bg-amber-500 text-white'
                      : 'border-amber-400/50 bg-amber-500/15 text-amber-200 hover:bg-amber-500/30'
                  }`}
                >
                  <Shield className="h-3.5 w-3.5" />
                  <span>{t.adminPanelLabel}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onOpenSecondary('studio')}
                className="flex h-9 items-center gap-1.5 rounded-lg border border-[#7C3AED]/50 bg-[#7C3AED]/20 px-3 text-[12px] font-semibold text-[#E9D5FF] transition-colors hover:bg-[#7C3AED]/35 whitespace-nowrap shrink-0"
              >
                <Wand2 className="h-3.5 w-3.5" />
                <span>{t.navStudio}</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenSecondary('help')}
                className={`flex h-9 items-center gap-1.5 rounded-lg px-3 text-[12px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  secondaryView === 'help'
                    ? 'bg-white/15 text-white'
                    : 'text-[#CBD5E1] hover:bg-white/10 hover:text-white'
                }`}
              >
                <HelpCircle className="h-3.5 w-3.5" />
                <span>{t.navHelp}</span>
              </button>
            </div>
          </div>
        </nav>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-[1440px] px-3 pb-24 pt-4 sm:px-5 md:pb-12 md:pt-5">
        {children}
      </main>

      {/* Professional Global Footer (Desktop / Tablet) */}
      <footer className="hidden border-t border-[#E2E8F0] bg-[#0B122E] text-[#CBD5E1] md:block dark:border-[#232E66]">
        <div className="mx-auto grid max-w-[1440px] gap-8 px-5 py-10 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <AscentLogo slogan={t.brandSlogan} sizeClass="h-24" />
            <p className="mt-2 text-[12.5px] leading-relaxed text-[#94A3B8]">
              {t.brandSlogan}
            </p>
          </div>
          <div>
            <h4 className="text-[12px] font-bold tracking-[0.12em] text-white uppercase">{t.navHome}</h4>
            <ul className="mt-3 space-y-2 text-[12.5px]">
              <li><button type="button" onClick={() => onSelectTab('rising')} className="hover:text-white">{t.navRising}</button></li>
              <li><button type="button" onClick={() => onSelectTab('trending')} className="hover:text-white">{t.navTrending}</button></li>
              <li><button type="button" onClick={() => onSelectTab('favorites')} className="hover:text-white">{t.navFavorites}</button></li>
              <li><button type="button" onClick={() => onSelectTab('categories')} className="hover:text-white">{t.allCategories}</button></li>
            </ul>
          </div>
          <div>
            <h4 className="text-[12px] font-bold tracking-[0.12em] text-white uppercase">{t.navStudio}</h4>
            <ul className="mt-3 space-y-2 text-[12.5px]">
              <li><button type="button" onClick={() => onOpenSecondary('studio')} className="hover:text-white">{t.studioTitle}</button></li>
              <li><button type="button" onClick={onOpenAiAssistant} className="hover:text-white">{t.aiAssistant}</button></li>
              <li><button type="button" onClick={() => onOpenSecondary('help')} className="hover:text-white">{t.helpCenterTitle}</button></li>
            </ul>
          </div>
          <div>
            <h4 className="text-[12px] font-bold tracking-[0.12em] text-white uppercase">{t.navAccount}</h4>
            <ul className="mt-3 space-y-2 text-[12.5px]">
              <li><button type="button" onClick={() => onSelectTab('account')} className="hover:text-white">{t.myOrders}</button></li>
              <li><button type="button" onClick={() => onSelectTab('account')} className="hover:text-white">{t.rewards}</button></li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen(false);
                    setRegionOpen(true);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="inline-flex items-center gap-1.5 text-[#94A3B8] transition-colors hover:text-white"
                  title={tr('Language and currency')}
                >
                  <Globe className="h-3.5 w-3.5" />
                  <span>{country} · {currency}</span>
                </button>
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10 px-5 py-3 text-center text-[11.5px] text-[#64748B]">
          © {new Date().getFullYear()} Ascent Shop — {t.brandSlogan}
        </div>
      </footer>

      {/* Fixed Mobile Bottom Navigation Bar — EXACTLY 6 Sections */}
      <nav
        aria-label="Mobile navigation"
        className="safe-pb fixed right-0 bottom-0 left-0 z-40 grid grid-cols-6 border-t border-[#E2E8F0] bg-white/95 backdrop-blur-lg md:hidden dark:border-[#232E66] dark:bg-[#0B122E]/95"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = secondaryView === 'none' && activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-label={item.label}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex min-h-[58px] flex-col items-center justify-center gap-0.5 px-0.5 transition-colors ${
                isActive
                  ? 'text-[#2563EB] dark:text-[#60A5FA]'
                  : 'text-[#64748B] dark:text-[#94A3B8]'
              }`}
            >
              {isActive && (
                <span className="absolute top-0 left-2 right-2 h-0.5 rounded-full bg-[#2563EB] dark:bg-[#60A5FA]" />
              )}
              <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={isActive ? 2.4 : 1.9} />
              <span className="whitespace-nowrap text-[8px] font-bold leading-tight tracking-tight min-[375px]:text-[8.5px]">
                {item.mobileLabel}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
