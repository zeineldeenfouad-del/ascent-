import { useState } from 'react';
import { deliveryCharges } from '../../lib/orderPricing';
import {
  ArrowLeft,
  Bookmark,
  CheckCircle2,
  Loader2,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { ClothProductThumbnail } from '../ClothProductThumbnail';
import { validatePromoCodeApi } from '../../lib/backendApi';
import {
  COD_COUNTRIES,
  formatI18nTemplate,
  formatMoney,
  getCountryConfig,
  getTranslations,
  localizeCountryName,
  localizeCountryRegion,
  localizeShippingDays,
  orderableCountry,
} from '../../lib/i18n';
import { localizeColorName, localizeProductTitle } from '../../lib/catalogLocalization';
import { resolveDeliveryPromise } from '../../lib/deliveryPromise';
import { getIraqGovernorateLabel, IRAQ_GOVERNORATES } from '../../lib/deliveryZones';
import { calculateBulkLinePricing, MAX_ITEM_QUANTITY } from '../../lib/pricing';
import type {
  CountryCode,
  CurrencyCode,
  FxRateSnapshot,
  LocaleCode,
  MarketplaceCartItem,
  PlatformSettings,
} from '../../types/marketplace';
import type { OrderRecord, PaymentMethod, UserAccount } from '../../types/studio';

interface CartDrawerProps {
  open: boolean;
  items: MarketplaceCartItem[];
  savedForLater: MarketplaceCartItem[];
  currency: CurrencyCode;
  locale?: LocaleCode;
  fx?: FxRateSnapshot | null;
  country: CountryCode;
  governorateOrCity?: string;
  settings: PlatformSettings;
  onClose: () => void;
  onUpdateQty: (id: string, delta: number) => void;
  onRemove: (id: string) => void;
  onSaveForLater: (item: MarketplaceCartItem) => void;
  onMoveToCart: (item: MarketplaceCartItem) => void;
  onProceedCheckout: (promoCode?: string, discountAmount?: number) => void;
}

export function CartDrawer({
  open,
  items,
  savedForLater,
  currency,
  locale = 'en',
  fx,
  country,
  governorateOrCity,
  settings,
  onClose,
  onUpdateQty,
  onRemove,
  onSaveForLater,
  onMoveToCart,
  onProceedCheckout,
}: CartDrawerProps) {
  const t = getTranslations(locale);
  const fxOpts = fx ? { usdToIqdRate: fx.effectiveRate, iqdRoundingStep: fx.iqdRoundingStep } : undefined;
  const [promoInput, setPromoInput] = useState('');
  const [promoResult, setPromoResult] = useState<{
    valid: boolean;
    code: string;
    discountAmount: number;
    message?: string;
  } | null>(null);
  const [checkingPromo, setCheckingPromo] = useState(false);

  if (!open) return null;

  const lineQuotes = items.map((it) => ({
    item: it,
    bulk: calculateBulkLinePricing(it.price, it.quantity, settings.bulkPricingTiers),
  }));
  const bulkSavings = Math.round(lineQuotes.reduce((s, q) => s + q.bulk.bulkSavingsUsd, 0) * 100) / 100;
  const subtotal = Math.round(lineQuotes.reduce((s, q) => s + q.bulk.lineSubtotal, 0) * 100) / 100;
  const deliveryPromise = resolveDeliveryPromise({
    country,
    governorateOrCity,
    settings,
    locale,
  });
  const shipping =
    items.length === 0 ? 0 : deliveryCharges(subtotal, country, 'standard', settings).shippingUsd;
  const discount = promoResult?.valid ? promoResult.discountAmount : 0;
  const total = Math.max(0, subtotal - discount + shipping);

  const handleApplyPromo = async () => {
    if (!promoInput.trim()) return;
    setCheckingPromo(true);
    try {
      const res = await validatePromoCodeApi(promoInput.trim(), subtotal);
      setPromoResult({
        valid: res.valid,
        code: res.code,
        discountAmount: res.discountAmount,
        message: res.message,
      });
    } finally {
      setCheckingPromo(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#060A1F]/65 backdrop-blur-sm">
      <div className="ascent-drawer-in flex h-full w-full max-w-md flex-col bg-white shadow-2xl dark:bg-[#0B1130] dark:text-white">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-4 dark:border-[#232E66]">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-5 w-5 text-[#2563EB]" />
            <h2 className="text-[17px] font-extrabold">
              {t.yourCart} ({items.reduce((s, i) => s + i.quantity, 0)})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeCartLabel}
            className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-[#F1F5F9] dark:hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {items.length === 0 ? (
            <div className="py-12 text-center">
              <ShoppingBag className="mx-auto h-10 w-10 text-[#94A3B8]" />
              <p className="mt-3 text-[15px] font-bold">{t.cartEmpty}</p>
              <p className="mt-1 text-[12.5px] text-[#64748B] dark:text-[#94A3B8]">
                {t.cartEmptyHint}
              </p>
            </div>
          ) : (
            lineQuotes.map(({ item, bulk }) => {
              const displayTitle = localizeProductTitle(
                { id: item.productId, title: item.title, garmentType: item.garmentType },
                locale,
              );
              return (
              <div
                key={item.id}
                className="flex gap-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 dark:border-[#232E66] dark:bg-[#121A44]"
              >
                <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-[#F4F6F9]">
                  {item.imageUrl ? (
                    <img src={item.imageUrl} alt={displayTitle} className="h-full w-full object-cover" />
                  ) : item.garmentType ? (
                    <ClothProductThumbnail
                      garment={item.garmentType}
                      color={item.customizationMeta?.color ?? (item.selectedColor?.toLowerCase().includes('white') ? 'white' : 'black')}
                      toneHex={item.customizationMeta?.fabricToneHex}
                      alt={displayTitle}
                      className="h-full w-full object-contain"
                    />
                  ) : null}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13.5px] font-bold">{displayTitle}</div>
                  <div className="mt-0.5 text-[11.5px] text-[#64748B] dark:text-[#A7B0D6]">
                    {[item.selectedSize, item.selectedColor ? localizeColorName(item.selectedColor, locale) : undefined]
                      .filter(Boolean)
                      .join(' · ')}
                  </div>
                  {item.customizationSummary && (
                    <div className="mt-0.5 line-clamp-1 text-[11px] text-[#7C3AED] dark:text-[#C084FC]">
                      {item.customizationSummary}
                    </div>
                  )}
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <div className="flex flex-col">
                      <span className="font-mono-tabular text-[13.5px] font-bold">
                        {formatMoney(bulk.lineSubtotal, currency, fxOpts)}
                      </span>
                      {bulk.discountPercent > 0 && (
                        <span className="text-[10.5px] font-semibold text-emerald-600 dark:text-emerald-400">
                          {formatI18nTemplate(t.bulkLineTag, {
                            pct: bulk.discountPercent,
                            price: formatMoney(bulk.effectiveUnitPrice, currency, fxOpts),
                          })}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.id, -1)}
                        aria-label={t.decreaseQuantity}
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#CBD5E1] bg-white dark:border-[#232E66] dark:bg-[#0B1130]"
                      >
                        <Minus className="h-3 w-3" />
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
                          if (delta !== 0) onUpdateQty(item.id, delta);
                        }}
                        aria-label={t.itemQuantityLabel}
                        className="h-7 w-12 rounded-lg border border-[#CBD5E1] bg-white text-center font-mono-tabular text-[12px] font-semibold dark:border-[#232E66] dark:bg-[#0B1130]"
                      />
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.id, 1)}
                        disabled={item.quantity >= MAX_ITEM_QUANTITY}
                        aria-label={t.increaseQuantity}
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#CBD5E1] bg-white disabled:opacity-40 dark:border-[#232E66] dark:bg-[#0B1130]"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onSaveForLater(item)}
                        title={t.saveForLater}
                        aria-label={t.saveForLater}
                        className="ml-1 flex h-7 w-7 items-center justify-center rounded-lg text-[#64748B] hover:text-[#2563EB]"
                      >
                        <Bookmark className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemove(item.id)}
                        title={t.remove}
                        aria-label={t.remove}
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-[#64748B] hover:text-red-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
              );
            })
          )}

          {savedForLater.length > 0 && (
            <div className="pt-4">
              <h3 className="mb-2 text-[12px] font-bold tracking-wider text-[#64748B] uppercase dark:text-[#94A3B8]">
                {t.savedForLater} ({savedForLater.length})
              </h3>
              <div className="space-y-2">
                {savedForLater.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] p-2.5 text-[12.5px] dark:border-[#232E66]"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-semibold">
                        {localizeProductTitle({ id: item.productId, title: item.title, garmentType: item.garmentType }, locale)}
                      </div>
                      <div className="text-[11px] text-[#64748B]">
                        {formatMoney(item.price, currency, fxOpts)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onMoveToCart(item)}
                      className="shrink-0 rounded-lg bg-[#EFF6FF] px-2.5 py-1 text-[11.5px] font-semibold text-[#2563EB] dark:bg-[#121A44] dark:text-[#60A5FA]"
                    >
                      {t.moveToCart}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t border-[#E2E8F0] bg-white p-4 space-y-3 dark:border-[#232E66] dark:bg-[#0B1130]">
            <div className="flex gap-2">
              <input
                type="text"
                value={promoInput}
                onChange={(e) => setPromoInput(e.target.value)}
                placeholder={t.promoPlaceholder}
                className="h-9 flex-1 rounded-lg border border-[#CBD5E1] bg-white px-3 text-[12.5px] uppercase dark:border-[#232E66] dark:bg-[#121A44]"
              />
              <button
                type="button"
                onClick={handleApplyPromo}
                disabled={checkingPromo}
                className="h-9 rounded-lg bg-[#0B122E] px-3.5 text-[12px] font-bold text-white dark:bg-[#2563EB]"
              >
                {checkingPromo ? '...' : t.applyCode}
              </button>
            </div>
            {promoResult?.message && (
              <p className={`text-[11.5px] font-medium ${promoResult.valid ? 'text-emerald-600' : 'text-red-500'}`}>
                {promoResult.message}
              </p>
            )}

            <div className="space-y-1 text-[13px]">
              {bulkSavings > 0 && (
                <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                  <span>{t.bulkSavingsLabel}</span>
                  <span className="font-mono-tabular font-semibold">−{formatMoney(bulkSavings, currency, fxOpts)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-[#64748B] dark:text-[#A7B0D6]">{t.subtotal}</span>
                <span className="font-mono-tabular font-semibold">{formatMoney(subtotal, currency, fxOpts)}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                  <span>{t.discount} ({promoResult?.code})</span>
                  <span className="font-mono-tabular font-semibold">−{formatMoney(discount, currency, fxOpts)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-[#64748B] dark:text-[#A7B0D6]">
                  {t.shipping} ({deliveryPromise.destinationLabel})
                </span>
                <span className="font-mono-tabular font-semibold">
                  {shipping === 0 ? t.freeLabel : formatMoney(shipping, currency, fxOpts)}
                </span>
              </div>
              <div className="flex justify-between border-t border-[#E2E8F0] pt-2 text-[15px] font-extrabold dark:border-[#232E66]">
                <span>{t.total}</span>
                <span className="font-mono-tabular">{formatMoney(total, currency, fxOpts)}</span>
              </div>
              {currency === 'IQD' && fx && (
                <div className="rounded-lg bg-[#F1F5F9] p-2 text-[11px] text-[#475569] dark:bg-[#121A44] dark:text-[#CBD5E1]">
                  1 USD = {Math.round(fx.effectiveRate).toLocaleString()} IQD (
                  {fx.source === 'live_api'
                    ? t.liveRateLabel
                    : fx.source === 'market_override'
                      ? t.marketRateLabel
                      : t.manualRateLabel}
                  )
                  {fx.isStale && (
                    <span className="block font-semibold text-amber-600 dark:text-amber-400">
                      {t.staleRateWarning}
                    </span>
                  )}
                </div>
              )}
              <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                {t.estimatedDelivery}: {deliveryPromise.estimateWithDestination}
              </p>
            </div>

            <button
              type="button"
              onClick={() => onProceedCheckout(promoResult?.valid ? promoResult.code : undefined, discount)}
              className="h-11 w-full rounded-xl bg-[#2563EB] text-[14px] font-bold text-white hover:bg-[#1D4ED8]"
            >
              {t.checkout}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

interface CheckoutFlowProps {
  items: MarketplaceCartItem[];
  currency: CurrencyCode;
  locale?: LocaleCode;
  fx?: FxRateSnapshot | null;
  defaultCountry: CountryCode;
  defaultCity?: string;
  account: UserAccount | null;
  promoCode?: string;
  discountAmount?: number;
  settings: PlatformSettings;
  onCancel: () => void;
  onSubmitOrder: (payload: {
    customerName: string;
    customerEmail: string;
    phone: string;
    shippingAddress: string;
    city: string;
    country: CountryCode;
    shippingMethod: 'standard' | 'express';
    paymentMethod: PaymentMethod;
    promoCode?: string;
    totalUsd: number;
  }) => Promise<OrderRecord>;
  onDone: (order: OrderRecord) => void;
}

const STEPS = [
  'Info',
  'Address',
  'Shipping',
  'Payment',
  'Review',
  'Confirmed',
] as const;

export function CheckoutFlow({
  items,
  currency,
  locale = 'en',
  fx,
  defaultCountry,
  defaultCity,
  account,
  promoCode,
  discountAmount = 0,
  settings,
  onCancel,
  onSubmitOrder,
  onDone,
}: CheckoutFlowProps) {
  const t = getTranslations(locale);
  const fxOpts = fx ? { usdToIqdRate: fx.effectiveRate, iqdRoundingStep: fx.iqdRoundingStep } : undefined;
  const [step, setStep] = useState(0);
  const [customerName, setCustomerName] = useState(account?.displayName ?? '');
  const [customerEmail, setCustomerEmail] = useState(account?.email ?? '');
  const [phone, setPhone] = useState(account?.phone ?? '');
  const [street, setStreet] = useState('');
  const [city, setCity] = useState(defaultCity ?? '');
  const [country, setCountry] = useState<CountryCode>(orderableCountry(defaultCountry));
  const [shippingMethod, setShippingMethod] = useState<'standard' | 'express'>('standard');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [placedOrder, setPlacedOrder] = useState<OrderRecord | null>(null);

  const countryCfg = getCountryConfig(country);
  const deliveryPromise = resolveDeliveryPromise({
    country,
    governorateOrCity: city,
    settings,
    locale,
  });
  const checkoutLineQuotes = items.map((it) => ({
    item: it,
    bulk: calculateBulkLinePricing(it.price, it.quantity, settings.bulkPricingTiers),
  }));
  const bulkSavingsUsd =
    Math.round(checkoutLineQuotes.reduce((s, q) => s + q.bulk.bulkSavingsUsd, 0) * 100) / 100;
  const subtotal =
    Math.round(checkoutLineQuotes.reduce((s, q) => s + q.bulk.lineSubtotal, 0) * 100) / 100;
  const { shippingUsd, taxUsd } = deliveryCharges(
    subtotal,
    country,
    shippingMethod,
    settings,
    city,
  );
  const totalUsd = Math.max(0, subtotal - discountAmount + shippingUsd + taxUsd);

  const handleConfirmOrder = async () => {
    setError(null);
    setSubmitting(true);
    try {
      const order = await onSubmitOrder({
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim().toLowerCase(),
        phone: phone.trim(),
        shippingAddress: street.trim(),
        city: city.trim(),
        country,
        shippingMethod,
        paymentMethod: 'cash_whatsapp',
        promoCode,
        totalUsd,
      });
      setPlacedOrder(order);
      setStep(5);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.checkoutOrderFailed);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {step < 5 && (
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#2563EB] hover:underline dark:text-[#60A5FA]"
        >
          <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
          <span>{t.continueShopping}</span>
        </button>
      )}

      {/* 6-Step Progress Bar */}
      <div className="grid grid-cols-6 gap-1.5 rounded-2xl border border-[#E2E8F0] bg-white p-3 dark:border-[#232E66] dark:bg-[#0B1130]">
        {[
          t.fullName,
          t.stepShipping,
          t.stepDelivery,
          t.stepPayment,
          t.stepReview,
          t.orderConfirmed,
        ].map((label, i) => (
          <div key={STEPS[i]} className="text-center">
            <div
              className={`mx-auto flex h-7 w-7 items-center justify-center rounded-full text-[11.5px] font-bold ${
                i < step
                  ? 'bg-emerald-500 text-white'
                  : i === step
                    ? 'bg-[#2563EB] text-white'
                    : 'bg-[#F1F5F9] text-[#64748B] dark:bg-[#121A44]'
              }`}
            >
              {i < step ? '✓' : i + 1}
            </div>
            <div className="mt-1 truncate text-[10px] font-semibold text-[#475569] dark:text-[#A7B0D6]">
              {label}
            </div>
          </div>
        ))}
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[13px] text-red-700 dark:border-red-900/50 dark:bg-red-950/50 dark:text-red-300">
          {error}
        </div>
      )}

      <div className="rounded-3xl border border-[#E2E8F0] bg-white p-6 shadow-sm dark:border-[#232E66] dark:bg-[#0B1130]">
        {step === 0 && (
          <div className="space-y-4">
            <h2 className="text-[20px] font-extrabold">1. {t.checkoutTitle}</h2>
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder={t.fullName}
              className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-[14px] dark:border-[#232E66] dark:bg-[#121A44]"
            />
            <input
              type="email"
              value={customerEmail}
              onChange={(e) => setCustomerEmail(e.target.value)}
              placeholder={t.emailAddress}
              className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-[14px] dark:border-[#232E66] dark:bg-[#121A44]"
            />
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder={`${t.phoneNumber} (+9647501234567)`}
              className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-[14px] dark:border-[#232E66] dark:bg-[#121A44]"
            />
            <button
              type="button"
              onClick={() => {
                if (!customerName.trim() || !customerEmail.includes('@') || phone.replace(/\D/g, '').length < 7) {
                  setError(t.checkoutContactError);
                  return;
                }
                setError(null);
                setStep(1);
              }}
              className="h-11 w-full rounded-xl bg-[#2563EB] text-[14px] font-bold text-white hover:bg-[#1D4ED8]"
            >
              {t.nextStep}
            </button>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <h2 className="text-[20px] font-extrabold">2. {t.stepShipping}</h2>
            <select
              value={country}
              onChange={(e) => setCountry(e.target.value as CountryCode)}
              className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-[14px] dark:border-[#232E66] dark:bg-[#121A44]"
            >
              {COD_COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {localizeCountryName(c.code, locale)} ({localizeCountryRegion(c.code, locale)})
                </option>
              ))}
            </select>
            {country === 'IQ' ? (
              <div className="space-y-2">
                <select
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  aria-label={t.governorateLabel}
                  className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-[14px] dark:border-[#232E66] dark:bg-[#121A44]"
                >
                  <option value="">{t.selectGovernorate}</option>
                  {IRAQ_GOVERNORATES.map((gov) => {
                    const zoneCfg = settings.iraqDeliveryZones?.find((z) => z.id === gov.id);
                    const feeNote =
                      zoneCfg && typeof zoneCfg.feeUsd === 'number'
                        ? ` · ${formatMoney(zoneCfg.feeUsd, currency, fxOpts)}`
                        : '';
                    const etaNote = zoneCfg?.estimatedDelivery
                      ? ` · ${localizeShippingDays(zoneCfg.estimatedDelivery, locale)}`
                      : '';
                    return (
                      <option key={gov.id} value={gov.nameEn}>
                        {getIraqGovernorateLabel(gov, locale)}
                        {feeNote}
                        {etaNote}
                      </option>
                    );
                  })}
                </select>
                <p className="text-[12px] font-medium text-[#475569] dark:text-[#A7B0D6]">
                  {t.estimatedDelivery}: {deliveryPromise.estimateWithDestination}
                </p>
              </div>
            ) : (
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder={t.cityLabel}
                className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-[14px] dark:border-[#232E66] dark:bg-[#121A44]"
              />
            )}
            <input
              type="text"
              value={street}
              onChange={(e) => setStreet(e.target.value)}
              placeholder={t.shippingAddress}
              className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-[14px] dark:border-[#232E66] dark:bg-[#121A44]"
            />
            <div className="flex gap-3">
              <button type="button" onClick={() => setStep(0)} className="h-11 rounded-xl border border-[#CBD5E1] px-5 font-semibold dark:border-[#232E66]">{t.previousStep}</button>
              <button
                type="button"
                onClick={() => {
                  if (city.trim().length < 2 || street.trim().length < 4) {
                    setError(t.checkoutAddressError);
                    return;
                  }
                  setError(null);
                  setStep(2);
                }}
                className="h-11 flex-1 rounded-xl bg-[#2563EB] font-bold text-white hover:bg-[#1D4ED8]"
              >
                {t.nextStep}
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <h2 className="text-[20px] font-extrabold">3. {t.stepDelivery}</h2>
            <div className="space-y-2.5">
              {(() => {
                const localizedCountry = localizeCountryName(countryCfg.code, locale);
                const matchedGov =
                  country === 'IQ'
                    ? IRAQ_GOVERNORATES.find((g) => g.nameEn.toLowerCase() === city.trim().toLowerCase())
                    : undefined;
                const displayCity = matchedGov ? getIraqGovernorateLabel(matchedGov, locale) : city;
                return [
                  {
                    id: 'standard' as const,
                    title: t.standardDelivery,
                    desc: deliveryPromise.estimateWithDestination,
                    cost: deliveryCharges(subtotal, country, 'standard', settings, city).shippingUsd,
                  },
                  {
                    id: 'express' as const,
                    title: t.expressDelivery,
                    desc: `${displayCity ? `${displayCity} · ` : ''}${localizedCountry}`,
                    cost: deliveryCharges(subtotal, country, 'express', settings, city).shippingUsd,
                  },
                ];
              })().map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setShippingMethod(opt.id)}
                  className={`flex w-full items-center justify-between rounded-2xl border p-4 text-start transition-colors ${
                    shippingMethod === opt.id
                      ? 'border-[#2563EB] bg-[#EFF6FF] dark:bg-[#121A44]'
                      : 'border-[#E2E8F0] dark:border-[#232E66]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Truck className="h-5 w-5 text-[#2563EB]" />
                    <div>
                      <div className="text-[14px] font-bold">{opt.title}</div>
                      <div className="text-[12px] text-[#64748B] dark:text-[#A7B0D6]">{opt.desc}</div>
                    </div>
                  </div>
                  <span className="font-mono-tabular text-[14px] font-bold">
                    {opt.cost === 0 ? t.freeLabel : formatMoney(opt.cost, currency, fxOpts)}
                  </span>
                </button>
              ))}
            </div>
            <div className="flex gap-3">
              <button type="button" onClick={() => setStep(1)} className="h-11 rounded-xl border border-[#CBD5E1] px-5 font-semibold dark:border-[#232E66]">{t.previousStep}</button>
              <button type="button" onClick={() => setStep(3)} className="h-11 flex-1 rounded-xl bg-[#2563EB] font-bold text-white hover:bg-[#1D4ED8]">
                {t.nextStep}
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <h2 className="text-[20px] font-extrabold">4. {t.stepPayment}</h2>
            <div className="space-y-2.5">
              <div className="w-full rounded-2xl border border-[#2563EB] bg-[#EFF6FF] p-4 text-start dark:bg-[#121A44]">
                <div className="text-[14px] font-bold">{t.cashOnDelivery}</div>
                <div className="text-[12px] text-[#64748B] dark:text-[#A7B0D6]">
                  {t.codNote}
                </div>
              </div>
            </div>
            <div className="flex gap-3">
              <button type="button" onClick={() => setStep(2)} className="h-11 rounded-xl border border-[#CBD5E1] px-5 font-semibold dark:border-[#232E66]">{t.previousStep}</button>
              <button type="button" onClick={() => setStep(4)} className="h-11 flex-1 rounded-xl bg-[#2563EB] font-bold text-white hover:bg-[#1D4ED8]">
                {t.stepReview}
              </button>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4">
            <h2 className="text-[20px] font-extrabold">5. {t.stepReview}</h2>
            <div className="rounded-xl bg-[#F8FAFC] p-4 text-[13px] space-y-1 dark:bg-[#121A44]">
              <div><span className="text-[#64748B]">{t.fullName}:</span> <strong>{customerName}</strong> ({phone})</div>
              <div><span className="text-[#64748B]">{t.shippingAddress}:</span> {street}, {city}, {localizeCountryName(countryCfg.code, locale)}</div>
              <div><span className="text-[#64748B]">{t.stepPayment}:</span> {t.cashOnDelivery}</div>
            </div>
            <div className="divide-y divide-[#E2E8F0] dark:divide-[#232E66]">
              {checkoutLineQuotes.map(({ item: it, bulk }) => (
                <div key={it.id} className="flex justify-between py-2.5 text-[13px]">
                  <span>
                    {it.quantity}× {localizeProductTitle({ id: it.productId, title: it.title, garmentType: it.garmentType }, locale)} ({it.selectedSize || t.standardSizeLabel})
                    {bulk.discountPercent > 0 && (
                      <span className="ms-1.5 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                        −{bulk.discountPercent}% {t.offBulk}
                      </span>
                    )}
                  </span>
                  <span className="font-mono-tabular font-semibold">
                    {formatMoney(bulk.lineSubtotal, currency, fxOpts)}
                  </span>
                </div>
              ))}
            </div>
            <div className="space-y-1 border-t border-[#E2E8F0] pt-3 text-[13.5px] dark:border-[#232E66]">
              {bulkSavingsUsd > 0 && (
                <div className="flex justify-between text-emerald-600">
                  <span>{t.bulkSavingsLabel}</span>
                  <span className="font-mono-tabular">−{formatMoney(bulkSavingsUsd, currency, fxOpts)}</span>
                </div>
              )}
              <div className="flex justify-between"><span>{t.subtotal}</span><span className="font-mono-tabular">{formatMoney(subtotal, currency, fxOpts)}</span></div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-emerald-600"><span>{t.discount} ({promoCode})</span><span className="font-mono-tabular">−{formatMoney(discountAmount, currency, fxOpts)}</span></div>
              )}
              <div className="flex justify-between"><span>{t.shipping}</span><span className="font-mono-tabular">{shippingUsd === 0 ? t.freeLabel : formatMoney(shippingUsd, currency, fxOpts)}</span></div>
              <div className="flex justify-between pt-2 text-[17px] font-extrabold"><span>{t.total}</span><span className="font-mono-tabular">{formatMoney(totalUsd, currency, fxOpts)}</span></div>
            </div>
            {currency === 'IQD' && fx && (
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-[12px] dark:border-[#232E66] dark:bg-[#121A44]">
                <div className="flex items-center justify-between font-semibold">
                  <span>
                    {fx.source === 'live_api'
                      ? t.liveRateLabel
                      : fx.source === 'market_override'
                        ? t.marketRateLabel
                        : t.manualRateLabel}
                  </span>
                  <span className="font-mono-tabular">1 USD = {Math.round(fx.effectiveRate).toLocaleString()} IQD</span>
                </div>
                {fx.lastUpdatedAt && (
                  <div className="mt-0.5 text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                    {t.updatedLabel} {new Date(fx.lastUpdatedAt).toLocaleString()}
                  </div>
                )}
                {fx.isStale && (
                  <p className="mt-1 font-semibold text-amber-600 dark:text-amber-400">
                    {t.staleRateWarning}
                  </p>
                )}
              </div>
            )}
            <div className="inline-flex items-center gap-1.5 text-[12px] text-[#64748B] dark:text-[#A7B0D6]">
              <ShieldCheck className="h-4 w-4 text-emerald-500" />
              <span>{t.serverVerifiedTotalsNote}</span>
            </div>
            <div className="flex gap-3">
              <button type="button" onClick={() => setStep(3)} className="h-11 rounded-xl border border-[#CBD5E1] px-5 font-semibold dark:border-[#232E66]">{t.previousStep}</button>
              <button
                type="button"
                onClick={handleConfirmOrder}
                disabled={submitting}
                className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#2563EB] font-bold text-white hover:bg-[#1D4ED8] disabled:opacity-60"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{submitting ? t.placingOrder : t.placeOrder}</span>
              </button>
            </div>
          </div>
        )}

        {step === 5 && placedOrder && (
          <div className="space-y-4 py-4 text-center">
            <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-500" />
            <h2 className="text-[24px] font-extrabold">{t.orderConfirmed}</h2>
            <p className="font-mono-tabular text-[14px] font-bold text-[#2563EB] dark:text-[#60A5FA]">
              {t.orderNumber} #{placedOrder.orderNumber}
            </p>
            <p className="mx-auto max-w-md text-[13.5px] text-[#475569] dark:text-[#CBD5E1]">
              {t.codNote}
            </p>
            <div className="mx-auto max-w-sm rounded-2xl bg-[#F8FAFC] p-4 text-start text-[12.5px] dark:bg-[#121A44]">
              <div className="flex justify-between"><span>{t.total}</span><strong className="font-mono-tabular">{formatMoney(placedOrder.totalAmount, currency, placedOrder.lockedUsdToIqdRate ? { usdToIqdRate: placedOrder.lockedUsdToIqdRate, iqdRoundingStep: fx?.iqdRoundingStep } : fxOpts)}</strong></div>
              {placedOrder.lockedUsdToIqdRate && (
                <div className="mt-1 flex justify-between text-[11.5px] text-[#64748B] dark:text-[#94A3B8]">
                  <span>{t.lockedRateLabel}</span>
                  <strong className="font-mono-tabular">
                    1 USD = {Math.round(placedOrder.lockedUsdToIqdRate).toLocaleString()} IQD
                    {placedOrder.totalIqdAtOrder ? ` (${placedOrder.totalIqdAtOrder.toLocaleString()} IQD)` : ''}
                  </strong>
                </div>
              )}
              <div className="mt-1 flex justify-between"><span>{t.itemsCountLabel}</span><strong>{placedOrder.itemsCount}</strong></div>
              <div className="mt-1 flex justify-between"><span>{t.cityLabel}</span><strong>{placedOrder.city}</strong></div>
            </div>
            <button
              type="button"
              onClick={() => onDone(placedOrder)}
              className="h-11 rounded-xl bg-[#2563EB] px-6 text-[14px] font-bold text-white hover:bg-[#1D4ED8]"
            >
              {t.myOrders}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
