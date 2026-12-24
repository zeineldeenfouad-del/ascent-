import { useState } from 'react';
import { sendEmailVerification, sendPasswordResetEmail } from 'firebase/auth';
import {
  Award,
  Bell,
  Clock,
  CreditCard,
  Globe,
  Heart,
  HelpCircle,
  Lock,
  LogOut,
  MapPin,
  Package,
  Play,
  Plus,
  Shield,
  Trash2,
  User,
} from 'lucide-react';
import { auth } from '../../lib/firebase';
import {
  COUNTRIES,
  CURRENCIES,
  formatI18nTemplate,
  formatMoney,
  getTranslations,
  LOCALE_OPTIONS,
  localizeCountryName,
  localizeCurrencyLabel,
} from '../../lib/i18n';
import {
  localizeNotificationPrefKey,
  localizeOrderStatus,
  localizeProductTitle,
  localizeRewardTier,
} from '../../lib/catalogLocalization';
import {
  canCustomerCancelOrder,
  canCustomerRequestReturn,
  computeRewardTier,
  getStatusIndex,
  ORDER_STATUS_SEQUENCE,
  REWARD_TIERS,
} from '../../lib/marketplace';
import {
  createWishlistApi,
  deleteAccountDataApi,
  deleteWishlistApi,
  requestOrderCancelOrReturnApi,
  updateWishlistApi,
} from '../../lib/marketplaceApi';
import {
  isAuthorizedAdminEmail,
  type CountryCode,
  type CouponSpec,
  type CurrencyCode,
  type FxRateSnapshot,
  type LocaleCode,
  type MarketplaceProduct,
  type MarketplaceUserProfile,
  type NotificationItem,
  type ReviewRecord,
  type RewardTransaction,
  type ThemeMode,
  type UserAddress,
  type WishlistCollection,
} from '../../types/marketplace';
import type { OrderRecord, UserAccount } from '../../types/studio';
import type { MarketplaceOrderMeta } from '../../../server/marketplaceStore';

type AccountSection =
  | 'profile'
  | 'orders'
  | 'wishlist'
  | 'addresses'
  | 'payments'
  | 'rewards'
  | 'reviews'
  | 'notifications'
  | 'preferences'
  | 'security';

interface AccountDashboardProps {
  account: UserAccount | null;
  profile: MarketplaceUserProfile;
  orders: OrderRecord[];
  orderMetaMap: Record<string, MarketplaceOrderMeta>;
  products: MarketplaceProduct[];
  reviews: ReviewRecord[];
  notifications: NotificationItem[];
  wishlistCollections: WishlistCollection[];
  quickWishlistIds: string[];
  recentlyViewedIds: string[];
  coupons?: CouponSpec[];
  fx?: FxRateSnapshot | null;
  rewards: { balance: number; lifetimeEarned: number; transactions: RewardTransaction[] };
  onUpdateProfile: (patch: Partial<MarketplaceUserProfile>) => void;
  onUpdateTheme: (t: ThemeMode) => void;
  onUpdateLocale: (l: LocaleCode) => void;
  onUpdateCurrency: (c: CurrencyCode) => void;
  onUpdateCountry: (c: CountryCode) => void;
  onSignOut: () => void;
  onOpenAuth: () => void;
  onOpenAdmin: () => void;
  onOpenHelp: () => void;
  onReplayIntro?: () => void;
  onViewProduct: (p: MarketplaceProduct) => void;
  onAddToCart: (p: MarketplaceProduct) => void;
  onWishlistChange: (cols: WishlistCollection[]) => void;
  onOrderMetaUpdated: (meta: MarketplaceOrderMeta) => void;
  onToast: (msg: string) => void;
}

export function AccountDashboard({
  account,
  profile,
  orders,
  orderMetaMap,
  products,
  reviews,
  notifications,
  wishlistCollections,
  quickWishlistIds,
  recentlyViewedIds,
  coupons = [],
  fx,
  rewards,
  onUpdateProfile,
  onUpdateTheme,
  onUpdateLocale,
  onUpdateCurrency,
  onUpdateCountry,
  onSignOut,
  onOpenAuth,
  onOpenAdmin,
  onOpenHelp,
  onReplayIntro,
  onViewProduct,
  onAddToCart,
  onWishlistChange,
  onOrderMetaUpdated,
  onToast,
}: AccountDashboardProps) {
  const locale = profile.language;
  const t = getTranslations(locale);
  const fxOpts = fx ? { usdToIqdRate: fx.effectiveRate, iqdRoundingStep: fx.iqdRoundingStep } : undefined;
  const [section, setSection] = useState<AccountSection>('profile');
  const [newCollectionName, setNewCollectionName] = useState('');
  const [reasonDrafts, setReasonDrafts] = useState<Record<string, string>>({});
  const [addrLabel, setAddrLabel] = useState('Home');
  const [addrStreet, setAddrStreet] = useState('');
  const [addrCity, setAddrCity] = useState('');
  const [addrPhone, setAddrPhone] = useState('');

  if (!account) {
    return (
      <div className="mx-auto max-w-xl rounded-3xl border border-[#E2E8F0] bg-white p-8 text-center shadow-sm dark:border-[#232E66] dark:bg-[#0B1130]">
        <User className="mx-auto h-12 w-12 text-[#2563EB]" />
        <h1 className="mt-3 text-[24px] font-extrabold">{t.navAccount}</h1>
        <p className="mt-2 text-[13.5px] text-[#64748B] dark:text-[#A7B0D6]">
          {t.signInPrompt}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={onOpenAuth}
            className="h-11 rounded-xl bg-[#2563EB] px-6 text-[14px] font-bold text-white hover:bg-[#1D4ED8]"
          >
            {t.signIn} / {t.createAccount}
          </button>
          <button
            type="button"
            onClick={onOpenAdmin}
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-50 px-5 text-[14px] font-bold text-amber-800 hover:bg-amber-100 dark:border-amber-400/35 dark:bg-amber-500/15 dark:text-amber-200 dark:hover:bg-amber-500/25"
          >
            <Shield className="h-4 w-4" />
            {t.ownerAdminSignIn}
          </button>
          <button
            type="button"
            onClick={onOpenHelp}
            className="h-11 rounded-xl border border-[#CBD5E1] px-5 text-[14px] font-semibold dark:border-[#232E66]"
          >
            {t.helpCenterTitle}
          </button>
          {onReplayIntro && (
            <button
              type="button"
              onClick={onReplayIntro}
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-[#2563EB]/40 bg-[#EFF6FF] px-5 text-[14px] font-semibold text-[#1D4ED8] hover:bg-[#DBEAFE] dark:border-[#60A5FA]/35 dark:bg-[#121A44] dark:text-[#93C5FD] dark:hover:bg-[#1A255C]"
            >
              <Play className="h-4 w-4" />
              {t.replayIntroLabel}
            </button>
          )}
        </div>
      </div>
    );
  }

  const isAdmin = isAuthorizedAdminEmail(account.email);
  const tierInfo = computeRewardTier(rewards.lifetimeEarned);
  const myReviews = reviews.filter(
    (r) => r.authorEmail.toLowerCase() === account.email.toLowerCase(),
  );
  const recentlyViewed = recentlyViewedIds
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is MarketplaceProduct => Boolean(p));

  const menu: Array<{ id: AccountSection; label: string; icon: typeof User }> = [
    { id: 'profile', label: t.accountOverview, icon: User },
    { id: 'orders', label: t.myOrders, icon: Package },
    { id: 'wishlist', label: t.wishlist, icon: Heart },
    { id: 'addresses', label: t.addresses, icon: MapPin },
    { id: 'payments', label: t.stepPayment, icon: CreditCard },
    { id: 'rewards', label: t.rewards, icon: Award },
    { id: 'reviews', label: t.reviews, icon: Clock },
    { id: 'notifications', label: t.notifications, icon: Bell },
    { id: 'preferences', label: t.settingsLabel, icon: Globe },
    { id: 'security', label: t.securityPrivacy, icon: Lock },
  ];

  const handleAddAddress = (e: React.FormEvent) => {
    e.preventDefault();
    if (!addrStreet.trim() || !addrCity.trim()) return;
    const next: UserAddress = {
      id: `addr_${Date.now()}`,
      label: addrLabel || t.addresses,
      recipientName: account.displayName,
      phone: addrPhone || account.phone || '',
      street: addrStreet.trim(),
      city: addrCity.trim(),
      stateOrRegion: '',
      postalCode: '',
      country: profile.country,
      isDefault: profile.addresses.length === 0,
    };
    onUpdateProfile({ addresses: [next, ...profile.addresses] });
    setAddrStreet('');
    setAddrCity('');
    setAddrPhone('');
    onToast(t.addressSavedToast);
  };

  const handleOrderAction = async (orderId: string, type: 'cancel' | 'return') => {
    const reason = (reasonDrafts[orderId] ?? '').trim();
    if (!reason) {
      onToast(t.enterReasonFirstToast);
      return;
    }
    try {
      const meta = await requestOrderCancelOrReturnApi(orderId, type, reason);
      onOrderMetaUpdated(meta);
      setReasonDrafts((d) => ({ ...d, [orderId]: '' }));
      onToast(type === 'cancel' ? t.cancelRequestedToast : t.returnRequestedToast);
    } catch (err) {
      onToast(err instanceof Error ? err.message : t.requestFailedToast);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Sidebar Menu */}
      <aside className="lg:col-span-3 space-y-3">
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 dark:border-[#232E66] dark:bg-[#0B1130]">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#2563EB] to-[#7C3AED] text-[16px] font-extrabold text-white">
              {profile.photoDataUrl ? (
                <img src={profile.photoDataUrl} alt={account.displayName} className="h-full w-full rounded-full object-cover" />
              ) : (
                account.displayName.slice(0, 1).toUpperCase()
              )}
            </div>
            <div className="min-w-0">
              <div className="truncate text-[14.5px] font-bold">{account.displayName}</div>
              <div className="truncate text-[12px] text-[#64748B] dark:text-[#94A3B8]">{account.email}</div>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={onOpenHelp}
              className="flex h-8 w-full items-center justify-center gap-1 rounded-lg border border-[#E2E8F0] px-2 text-[11.5px] font-semibold dark:border-[#232E66]"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              {t.navHelp}
            </button>
          </div>
          {/* Admin Dashboard link strictly hidden from non-admins */}
          {isAdmin && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="mt-2 flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-[#0B122E] text-[12px] font-bold text-[#93C5FD] hover:bg-[#1E2952] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#7C3AED] dark:text-white"
            >
              <Shield className="h-3.5 w-3.5" />
              {t.administratorDashboard}
            </button>
          )}
        </div>

        <nav className="rounded-2xl border border-[#E2E8F0] bg-white p-2 dark:border-[#232E66] dark:bg-[#0B1130]">
          {menu.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-start text-[13px] font-semibold transition-colors ${
                  section === item.id
                    ? 'bg-[#2563EB] text-white'
                    : 'text-[#334155] hover:bg-[#F1F5F9] dark:text-[#CBD5E1] dark:hover:bg-[#121A44]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={onSignOut}
            className="mt-1 flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-start text-[13px] font-semibold text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            <span>{t.signOut}</span>
          </button>
        </nav>
      </aside>

      {/* Main Content Panel */}
      <div className="lg:col-span-9 space-y-5">
        {section === 'profile' && (
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-4 dark:border-[#232E66] dark:bg-[#0B1130]">
            <h2 className="text-[20px] font-extrabold">{t.accountOverview}</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-[12px] font-semibold text-[#64748B]">{t.firstNameLabel}</label>
                <input
                  type="text"
                  value={profile.firstName}
                  onChange={(e) => onUpdateProfile({ firstName: e.target.value })}
                  className="mt-1 h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13.5px] dark:border-[#232E66] dark:bg-[#121A44]"
                />
              </div>
              <div>
                <label className="text-[12px] font-semibold text-[#64748B]">{t.lastNameLabel}</label>
                <input
                  type="text"
                  value={profile.lastName}
                  onChange={(e) => onUpdateProfile({ lastName: e.target.value })}
                  className="mt-1 h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13.5px] dark:border-[#232E66] dark:bg-[#121A44]"
                />
              </div>
              <div>
                <label className="text-[12px] font-semibold text-[#64748B]">{t.usernameLabel}</label>
                <input
                  type="text"
                  value={profile.username}
                  onChange={(e) => onUpdateProfile({ username: e.target.value })}
                  className="mt-1 h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13.5px] dark:border-[#232E66] dark:bg-[#121A44]"
                />
              </div>
              <div>
                <label className="text-[12px] font-semibold text-[#64748B]">{t.emailVerificationLabel}</label>
                <div className="mt-1 flex h-10 items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-[12.5px] dark:border-[#232E66] dark:bg-[#121A44]">
                  <span>{account.emailVerified ? t.verifiedLabel : t.unverifiedLabel}</span>
                  {!account.emailVerified && auth.currentUser && (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await sendEmailVerification(auth.currentUser!);
                          onToast(t.verificationSentToast);
                        } catch {
                          onToast(t.verificationFailedToast);
                        }
                      }}
                      className="font-semibold text-[#2563EB]"
                    >
                      {t.verifyLabel}
                    </button>
                  )}
                </div>
              </div>
            </div>
            <div>
              <label className="text-[12px] font-semibold text-[#64748B]">{t.profilePhotoLabel}</label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file || file.size > 700_000) return;
                  const reader = new FileReader();
                  reader.onload = () => {
                    if (typeof reader.result === 'string') {
                      onUpdateProfile({ photoDataUrl: reader.result });
                      onToast(t.profilePhotoUpdatedToast);
                    }
                  };
                  reader.readAsDataURL(file);
                }}
                className="mt-1 block text-[12.5px]"
              />
            </div>

            {recentlyViewed.length > 0 && (
              <div className="pt-4 border-t border-[#E2E8F0] dark:border-[#232E66]">
                <h3 className="text-[14px] font-bold">{t.recentlyViewed} ({recentlyViewed.length})</h3>
                <div className="mt-2 flex flex-wrap gap-2">
                  {recentlyViewed.slice(0, 6).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onViewProduct(p)}
                      className="rounded-xl border border-[#E2E8F0] px-3 py-1.5 text-[12.5px] font-semibold hover:border-[#2563EB] dark:border-[#232E66]"
                    >
                      {localizeProductTitle(p, locale)}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {section === 'orders' && (
          <div className="space-y-4">
            <h2 className="text-[20px] font-extrabold">{t.myOrders}</h2>
            {orders.length === 0 ? (
              <div className="rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center text-[13px] text-[#64748B] dark:border-[#232E66] dark:bg-[#0B1130]">
                {t.noOrdersYet}
              </div>
            ) : (
              orders.map((ord) => {
                const meta = orderMetaMap[ord.id];
                const mpStatus = meta?.marketplaceStatus ?? 'order_placed';
                const currentIdx = getStatusIndex(mpStatus);
                return (
                  <div
                    key={ord.id}
                    className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4 dark:border-[#232E66] dark:bg-[#0B1130]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="font-mono-tabular text-[14px] font-bold text-[#2563EB] dark:text-[#60A5FA]">
                          {ord.orderNumber}
                        </div>
                        <div className="text-[12px] text-[#64748B] dark:text-[#94A3B8]">
                          {new Date(ord.createdAt).toLocaleDateString()} · {ord.itemsCount} {t.itemsCountLabel} · {formatMoney(ord.totalAmount, profile.currency, ord.lockedUsdToIqdRate ? { usdToIqdRate: ord.lockedUsdToIqdRate, iqdRoundingStep: fx?.iqdRoundingStep } : fxOpts)}
                        </div>
                        {ord.lockedUsdToIqdRate && (
                          <div className="mt-0.5 text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                            {t.lockedFxLabel} 1 USD = {Math.round(ord.lockedUsdToIqdRate).toLocaleString()} IQD
                            {ord.totalIqdAtOrder ? ` · ${ord.totalIqdAtOrder.toLocaleString()} IQD` : ''}
                          </div>
                        )}
                      </div>
                      <div className="text-end">
                        <div className="text-[12.5px] font-bold uppercase text-[#0F172A] dark:text-white">
                          {localizeOrderStatus(mpStatus, locale)}
                        </div>
                        {meta?.carrier && (
                          <div className="text-[11px] text-[#64748B]">
                            {meta.carrier} {meta.trackingNumber ? `· ${meta.trackingNumber}` : ''}
                          </div>
                        )}
                      </div>
                    </div>

                    <p className="text-[12.5px] text-[#475569] dark:text-[#CBD5E1]">{ord.itemsSummary}</p>

                    {/* 7-Step Progress Tracker */}
                    <div className="grid grid-cols-7 gap-1 pt-1">
                      {ORDER_STATUS_SEQUENCE.map((st, idx) => (
                        <div key={st} className="text-center">
                          <div
                            className={`h-1.5 rounded-full ${
                              mpStatus === 'cancelled'
                                ? 'bg-red-400/50'
                                : idx <= currentIdx
                                  ? 'bg-[#2563EB]'
                                  : 'bg-[#E2E8F0] dark:bg-[#1E2952]'
                            }`}
                          />
                          <div className="mt-1 hidden text-[9.5px] leading-tight text-[#64748B] sm:block dark:text-[#94A3B8]">
                            {localizeOrderStatus(st, locale)}
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Artwork review notice for customer */}
                    {meta?.artworkReview?.status === 'rejected' && (
                      <div className="rounded-xl bg-red-50 px-3.5 py-2.5 text-[12px] text-red-800 dark:bg-red-950/40 dark:text-red-200">
                        <span className="font-semibold">{t.artworkUpdateNeeded}</span>{' '}
                        {meta.artworkReview.note || t.artworkUpdateFallback}
                      </div>
                    )}

                    {/* Eligible Cancellation / Return Request */}
                    {(canCustomerCancelOrder(mpStatus) || canCustomerRequestReturn(mpStatus)) && !meta?.returnRequest && (
                      <div className="flex flex-wrap gap-2 border-t border-[#E2E8F0] pt-3 dark:border-[#232E66]">
                        <input
                          type="text"
                          value={reasonDrafts[ord.id] ?? ''}
                          onChange={(e) => setReasonDrafts((d) => ({ ...d, [ord.id]: e.target.value }))}
                          placeholder={t.cancelReasonPlaceholder}
                          className="h-9 flex-1 rounded-lg border border-[#CBD5E1] bg-white px-3 text-[12.5px] dark:border-[#232E66] dark:bg-[#121A44]"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            handleOrderAction(
                              ord.id,
                              canCustomerCancelOrder(mpStatus) ? 'cancel' : 'return',
                            )
                          }
                          className="h-9 rounded-lg border border-red-300 px-3 text-[12px] font-semibold text-red-600 hover:bg-red-50 dark:border-red-900 dark:text-red-400"
                        >
                          {canCustomerCancelOrder(mpStatus) ? t.requestCancel : t.requestReturn}
                        </button>
                      </div>
                    )}
                    {meta?.returnRequest && (
                      <div
                        className={`rounded-xl px-3.5 py-2.5 text-[12px] space-y-1 ${
                          meta.returnRequest.status === 'declined'
                            ? 'bg-red-50 text-red-800 dark:bg-red-950/40 dark:text-red-200'
                            : meta.returnRequest.status === 'approved' || meta.returnRequest.status === 'refunded'
                              ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
                              : 'bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-200'
                        }`}
                      >
                        <div className="font-semibold">
                          {meta.returnRequest.type === 'cancel' ? t.requestCancel : t.requestReturn} —{' '}
                          {meta.returnRequest.status === 'pending'
                            ? t.requestPending
                            : meta.returnRequest.status === 'approved'
                              ? t.requestApproved
                              : meta.returnRequest.status === 'declined'
                                ? t.requestDeclined
                                : t.requestRefunded}
                          {meta.returnRequest.status === 'refunded' &&
                          typeof meta.returnRequest.refundAmountUsd === 'number'
                            ? ` (${formatMoney(meta.returnRequest.refundAmountUsd, profile.currency, ord.lockedUsdToIqdRate ? { usdToIqdRate: ord.lockedUsdToIqdRate, iqdRoundingStep: fx?.iqdRoundingStep } : fxOpts)})`
                            : ''}
                        </div>
                        <div>{meta.returnRequest.reason}</div>
                        {meta.returnRequest.adminNote && (
                          <div className="font-medium">{meta.returnRequest.adminNote}</div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {section === 'wishlist' && (
          <div className="space-y-5">
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 dark:border-[#232E66] dark:bg-[#0B1130]">
              <h2 className="text-[19px] font-extrabold">{t.wishlistCollectionsTitle}</h2>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!newCollectionName.trim()) return;
                  try {
                    const col = await createWishlistApi(newCollectionName.trim());
                    onWishlistChange([col, ...wishlistCollections]);
                    setNewCollectionName('');
                    onToast(t.collectionCreatedToast);
                  } catch (err) {
                    onToast(err instanceof Error ? err.message : t.collectionSyncError);
                  }
                }}
                className="mt-3 flex gap-2"
              >
                <input
                  type="text"
                  value={newCollectionName}
                  onChange={(e) => setNewCollectionName(e.target.value)}
                  placeholder={t.newCollectionPlaceholder}
                  className="h-10 flex-1 rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]"
                />
                <button
                  type="submit"
                  className="inline-flex h-10 items-center gap-1 rounded-xl bg-[#2563EB] px-4 text-[13px] font-bold text-white"
                >
                  <Plus className="h-4 w-4" />
                  {t.createLabel}
                </button>
              </form>
            </div>

            {/* Quick Saved Favorites */}
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 dark:border-[#232E66] dark:bg-[#0B1130]">
              <h3 className="text-[15px] font-bold">{t.savedFavoritesTitle} ({quickWishlistIds.length})</h3>
              {quickWishlistIds.length === 0 ? (
                <p className="mt-2 text-[12.5px] text-[#64748B]">{t.savedFavoritesHint}</p>
              ) : (
                <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                  {quickWishlistIds
                    .map((id) => products.find((p) => p.id === id))
                    .filter((p): p is MarketplaceProduct => Boolean(p))
                    .map((p) => (
                      <div key={p.id} className="flex items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] p-3 dark:border-[#232E66]">
                        <button type="button" onClick={() => onViewProduct(p)} className="min-w-0 text-start">
                          <div className="truncate text-[13px] font-bold">{localizeProductTitle(p, locale)}</div>
                          <div className="font-mono-tabular text-[12px] text-[#2563EB]">{formatMoney(p.price, profile.currency, fxOpts)}</div>
                        </button>
                        <button
                          type="button"
                          onClick={() => onAddToCart(p)}
                          className="shrink-0 rounded-lg bg-[#2563EB] px-3 py-1.5 text-[11.5px] font-bold text-white"
                        >
                          {t.moveToCart}
                        </button>
                      </div>
                    ))}
                </div>
              )}
            </div>

            {wishlistCollections.map((col) => (
              <div key={col.id} className="rounded-2xl border border-[#E2E8F0] bg-white p-5 dark:border-[#232E66] dark:bg-[#0B1130]">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[15px] font-bold">{col.name} ({col.productIds.length})</h3>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        await navigator.clipboard.writeText(`${window.location.origin}/?collection=${col.shareToken}`);
                        onToast(t.shareLinkCopiedToast);
                      }}
                      className="text-[12px] font-semibold text-[#2563EB]"
                    >
                      {t.share}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteWishlistApi(col.id);
                        onWishlistChange(wishlistCollections.filter((c) => c.id !== col.id));
                        onToast(t.collectionDeletedToast);
                      }}
                      className="text-red-500"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                {col.productIds.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {col.productIds
                      .map((id) => products.find((p) => p.id === id))
                      .filter((p): p is MarketplaceProduct => Boolean(p))
                      .map((p) => (
                        <div key={p.id} className="flex items-center gap-2 rounded-lg border border-[#E2E8F0] px-2.5 py-1.5 text-[12px] dark:border-[#232E66]">
                          <button type="button" onClick={() => onViewProduct(p)} className="font-semibold hover:text-[#2563EB]">
                            {localizeProductTitle(p, locale)}
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              const updated = await updateWishlistApi(col.id, {
                                productIds: col.productIds.filter((id) => id !== p.id),
                              });
                              onWishlistChange(wishlistCollections.map((c) => (c.id === col.id ? updated : c)));
                            }}
                            className="text-[#94A3B8] hover:text-red-500"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {section === 'addresses' && (
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-4 dark:border-[#232E66] dark:bg-[#0B1130]">
            <h2 className="text-[20px] font-extrabold">{t.addresses}</h2>
            <form onSubmit={handleAddAddress} className="grid gap-2.5 sm:grid-cols-2">
              <input value={addrLabel} onChange={(e) => setAddrLabel(e.target.value)} placeholder={t.addressLabelPlaceholder} className="h-10 rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]" />
              <input value={addrPhone} onChange={(e) => setAddrPhone(e.target.value)} placeholder={t.phoneNumber} className="h-10 rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]" />
              <input value={addrStreet} onChange={(e) => setAddrStreet(e.target.value)} placeholder={t.shippingAddress} className="h-10 rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13px] sm:col-span-2 dark:border-[#232E66] dark:bg-[#121A44]" />
              <input value={addrCity} onChange={(e) => setAddrCity(e.target.value)} placeholder={t.cityLabel} className="h-10 rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]" />
              <button type="submit" className="h-10 rounded-xl bg-[#2563EB] text-[13px] font-bold text-white">{t.addAddress}</button>
            </form>
            <div className="space-y-2">
              {profile.addresses.map((a) => (
                <div key={a.id} className="flex items-center justify-between rounded-xl border border-[#E2E8F0] p-3 text-[13px] dark:border-[#232E66]">
                  <div>
                    <strong>{a.label}</strong> — {a.street}, {a.city} ({localizeCountryName(a.country, locale)})
                  </div>
                  <button
                    type="button"
                    onClick={() => onUpdateProfile({ addresses: profile.addresses.filter((x) => x.id !== a.id) })}
                    className="text-red-500"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {section === 'payments' && (
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-3 dark:border-[#232E66] dark:bg-[#0B1130]">
            <h2 className="text-[20px] font-extrabold">{t.paymentMethodsTitle}</h2>
            <p className="text-[13px] text-[#64748B] dark:text-[#A7B0D6]">
              {t.paymentMethodsCodDesc}
            </p>
          </div>
        )}

        {section === 'rewards' && (() => {
          const currentTierLoc = localizeRewardTier(tierInfo.current.id, tierInfo.current.name, tierInfo.current.perk, locale);
          const nextTierLoc = tierInfo.next
            ? localizeRewardTier(tierInfo.next.id, tierInfo.next.name, tierInfo.next.perk, locale)
            : null;
          return (
          <div className="space-y-4">
            <div className="rounded-3xl bg-gradient-to-br from-[#070C24] via-[#0B122E] to-[#4C1D95] p-6 text-white">
              <div className="text-[11px] font-bold tracking-[0.2em] text-[#93C5FD] uppercase">
                {t.rewards}
              </div>
              <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <div className="font-mono-tabular text-[38px] font-extrabold">{rewards.balance}</div>
                  <div className="text-[13px] text-[#CBD5E1]">{t.availablePointsLabel} · {currentTierLoc.name}</div>
                </div>
                <div className="text-end text-[12px] text-[#E2E8F0]">
                  <div>{t.referralCodeLabel} <strong className="font-mono-tabular">{profile.referralCode}</strong></div>
                  <div>
                    {tierInfo.next && nextTierLoc
                      ? formatI18nTemplate(t.ptsToNextTier, {
                          pts: tierInfo.next.minPoints - rewards.lifetimeEarned,
                          tier: nextTierLoc.name,
                        })
                      : t.highestTierUnlocked}
                  </div>
                </div>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {REWARD_TIERS.map((tier) => {
                const locTier = localizeRewardTier(tier.id, tier.name, tier.perk, locale);
                return (
                <div key={tier.id} className="rounded-2xl border border-[#E2E8F0] bg-white p-4 dark:border-[#232E66] dark:bg-[#0B1130]">
                  <div className="text-[13.5px] font-bold">{locTier.name}</div>
                  <div className="font-mono-tabular text-[12px] text-[#2563EB]">{tier.minPoints}+ {t.ptsShort}</div>
                  <p className="mt-1 text-[11.5px] text-[#64748B] dark:text-[#A7B0D6]">{locTier.perk}</p>
                </div>
                );
              })}
            </div>

            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 dark:border-[#232E66] dark:bg-[#0B1130]">
              <h3 className="text-[15px] font-bold">{t.availableCouponsTitle}</h3>
              {coupons.filter((c) => c.active).length === 0 ? (
                <p className="mt-2 text-[12.5px] text-[#64748B] dark:text-[#94A3B8]">
                  {t.noCouponsNotice}
                </p>
              ) : (
                <div className="mt-2.5 grid gap-2 sm:grid-cols-3">
                  {coupons
                    .filter((c) => c.active)
                    .map((c) => (
                      <div key={c.code} className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 dark:border-[#232E66] dark:bg-[#121A44]">
                        <div className="font-mono-tabular text-[14px] font-extrabold text-[#2563EB] dark:text-[#60A5FA]">{c.code}</div>
                        <div className="text-[12px] font-medium">{c.label}</div>
                      </div>
                    ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 dark:border-[#232E66] dark:bg-[#0B1130]">
              <h3 className="text-[15px] font-bold">{t.pointsHistoryTitle}</h3>
              {rewards.transactions.length === 0 ? (
                <p className="mt-2 text-[12.5px] text-[#64748B]">{t.pointsHistoryEmpty}</p>
              ) : (
                <div className="mt-2 divide-y divide-[#E2E8F0] text-[13px] dark:divide-[#232E66]">
                  {rewards.transactions.map((tx) => (
                    <div key={tx.id} className="flex justify-between py-2">
                      <span>{tx.description}</span>
                      <span className="font-mono-tabular font-bold text-[#2563EB]">
                        {tx.points > 0 ? `+${tx.points}` : tx.points} {t.ptsShort}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
          );
        })()}

        {section === 'reviews' && (
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-3 dark:border-[#232E66] dark:bg-[#0B1130]">
            <h2 className="text-[20px] font-extrabold">{t.myReviewsTitle} ({myReviews.length})</h2>
            {myReviews.length === 0 ? (
              <p className="text-[13px] text-[#64748B]">{t.noMyReviewsYet}</p>
            ) : (
              myReviews.map((r) => (
                <div key={r.id} className="rounded-xl border border-[#E2E8F0] p-3.5 dark:border-[#232E66]">
                  <div className="font-bold text-[13.5px]">{r.title} — {r.rating}/5</div>
                  <p className="mt-1 text-[12.5px] text-[#475569] dark:text-[#CBD5E1]">{r.body}</p>
                </div>
              ))
            )}
          </div>
        )}

        {section === 'notifications' && (
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-4 dark:border-[#232E66] dark:bg-[#0B1130]">
            <h2 className="text-[20px] font-extrabold">{t.notificationsPrefsTitle}</h2>
            <div className="grid gap-2 sm:grid-cols-2">
              {Object.entries(profile.notificationPrefs).map(([key, val]) => (
                <label key={key} className="flex items-center justify-between rounded-xl border border-[#E2E8F0] px-3.5 py-2.5 text-[13px] dark:border-[#232E66]">
                  <span>{localizeNotificationPrefKey(key, locale)}</span>
                  <input
                    type="checkbox"
                    checked={val}
                    onChange={(e) =>
                      onUpdateProfile({
                        notificationPrefs: { ...profile.notificationPrefs, [key]: e.target.checked },
                      })
                    }
                    className="h-4 w-4 accent-[#2563EB]"
                  />
                </label>
              ))}
            </div>
            <div className="space-y-2">
              {notifications.length === 0 ? (
                <p className="text-[12.5px] text-[#64748B]">{t.noAlertsYet}</p>
              ) : (
                notifications.map((n) => (
                  <div key={n.id} className="rounded-xl bg-[#F8FAFC] p-3 text-[12.5px] dark:bg-[#121A44]">
                    <strong>{n.title}</strong>
                    <p className="text-[#64748B] dark:text-[#A7B0D6]">{n.body}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {section === 'preferences' && (
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-4 dark:border-[#232E66] dark:bg-[#0B1130]">
            <h2 className="text-[20px] font-extrabold">{t.settingsLabel}</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-[12px] font-semibold text-[#64748B]">{t.countryLabel}</label>
                <select value={profile.country} onChange={(e) => onUpdateCountry(e.target.value as CountryCode)} className="mt-1 h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]">
                  {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{localizeCountryName(c.code, locale)}</option>)}
                </select>
              </div>
              <div>
                <label className="text-[12px] font-semibold text-[#64748B]">Language / اللغة / زمان</label>
                <select value={profile.language} onChange={(e) => onUpdateLocale(e.target.value as LocaleCode)} className="mt-1 h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]">
                  {LOCALE_OPTIONS.map((l) => <option key={l.code} value={l.code}>{l.label} ({l.dir.toUpperCase()})</option>)}
                </select>
              </div>
              <div>
                <label className="text-[12px] font-semibold text-[#64748B]">USD / IQD</label>
                <select value={profile.currency} onChange={(e) => onUpdateCurrency(e.target.value as CurrencyCode)} className="mt-1 h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]">
                  {Object.values(CURRENCIES).map((c) => <option key={c.code} value={c.code}>{c.code} — {localizeCurrencyLabel(c.code, locale)}</option>)}
                </select>
                {profile.currency === 'IQD' && fx && (
                  <p className="mt-1 text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                    1 USD = {Math.round(fx.effectiveRate).toLocaleString()} IQD (
                    {fx.source === 'live_api'
                      ? t.liveRateLabel
                      : fx.source === 'market_override'
                        ? t.marketRateLabel
                        : t.manualRateLabel}
                    )
                  </p>
                )}
              </div>
              <div>
                <label className="text-[12px] font-semibold text-[#64748B]">{t.lightMode} / {t.darkMode}</label>
                <div className="mt-1 flex gap-2">
                  {(['light', 'dark'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => onUpdateTheme(mode)}
                      className={`h-10 flex-1 rounded-xl border text-[13px] font-bold ${
                        profile.theme === mode
                          ? 'border-[#2563EB] bg-[#2563EB] text-white'
                          : 'border-[#CBD5E1] dark:border-[#232E66]'
                      }`}
                    >
                      {mode === 'light' ? t.lightMode : t.darkMode}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            {onReplayIntro && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] p-4 dark:border-[#232E66]">
                <div>
                  <div className="text-[14px] font-bold">{t.replayIntroLabel}</div>
                  <div className="text-[12px] text-[#64748B] dark:text-[#94A3B8]">
                    {t.replayIntroDesc}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onReplayIntro}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#2563EB]/45 bg-[#EFF6FF] px-5 text-[13px] font-bold text-[#1D4ED8] transition-colors hover:bg-[#DBEAFE] dark:border-[#60A5FA]/40 dark:bg-[#121A44] dark:text-[#93C5FD] dark:hover:bg-[#1A255C] whitespace-nowrap cursor-pointer"
                >
                  <Play className="h-4 w-4" />
                  <span>{t.replayIntroLabel}</span>
                </button>
              </div>
            )}
          </div>
        )}

        {section === 'security' && (
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-4 dark:border-[#232E66] dark:bg-[#0B1130]">
            <h2 className="text-[20px] font-extrabold">{t.loginSecurityTitle}</h2>
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] p-4 dark:border-[#232E66]">
              <div>
                <div className="text-[14px] font-bold">{t.passwordResetTitle}</div>
                <div className="text-[12px] text-[#64748B]">
                  {formatI18nTemplate(t.passwordResetHint, { email: account.email })}
                </div>
              </div>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await sendPasswordResetEmail(auth, account.email);
                    onToast(t.passwordResetSentToast);
                  } catch {
                    onToast(t.passwordResetFailedToast);
                  }
                }}
                className="h-9 rounded-lg bg-[#2563EB] px-4 text-[12.5px] font-bold text-white"
              >
                {t.sendLinkLabel}
              </button>
            </div>
            <label className="flex items-center justify-between rounded-xl border border-[#E2E8F0] p-4 text-[13px] dark:border-[#232E66]">
              <div>
                <div className="font-bold">{t.twoFactorTitle}</div>
                <div className="text-[12px] text-[#64748B]">{t.twoFactorHint}</div>
              </div>
              <input
                type="checkbox"
                checked={profile.twoFactorEnabled}
                onChange={(e) => onUpdateProfile({ twoFactorEnabled: e.target.checked })}
                className="h-4 w-4 accent-[#2563EB]"
              />
            </label>
            <label className="flex items-center justify-between rounded-xl border border-[#E2E8F0] p-4 text-[13px] dark:border-[#232E66]">
              <span>{t.marketingEmailsLabel}</span>
              <input
                type="checkbox"
                checked={profile.marketingOptIn}
                onChange={(e) => onUpdateProfile({ marketingOptIn: e.target.checked })}
                className="h-4 w-4 accent-[#2563EB]"
              />
            </label>
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 dark:border-red-900/50 dark:bg-red-950/30">
              <div className="text-[14px] font-bold text-red-700 dark:text-red-300">{t.deleteAccountTitle}</div>
              <p className="mt-1 text-[12px] text-red-600 dark:text-red-400">
                {t.deleteAccountDesc}
              </p>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await deleteAccountDataApi();
                    onSignOut();
                    onToast(t.accountDeletedToast);
                  } catch (err) {
                    onToast(err instanceof Error ? err.message : t.accountDeleteFailedToast);
                  }
                }}
                className="mt-3 h-9 rounded-lg bg-red-600 px-4 text-[12.5px] font-bold text-white hover:bg-red-700"
              >
                {t.deleteAccountBtn}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
