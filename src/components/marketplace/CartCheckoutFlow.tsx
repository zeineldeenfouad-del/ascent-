import { useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  CheckCircle2,
  CreditCard,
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
import { COUNTRIES, formatMoney, getCountryConfig, getTranslations } from '../../lib/i18n';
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

  const subtotal = items.reduce((s, it) => s + it.price * it.quantity, 0);
  const countryCfg = getCountryConfig(country);
  const shipping =
    items.length === 0
      ? 0
      : subtotal >= settings.freeShippingThresholdUsd
        ? 0
        : countryCfg.baseShippingUsd;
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
              Shopping Cart ({items.reduce((s, i) => s + i.quantity, 0)})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close cart"
            className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-[#F1F5F9] dark:hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {items.length === 0 ? (
            <div className="py-12 text-center">
              <ShoppingBag className="mx-auto h-10 w-10 text-[#94A3B8]" />
              <p className="mt-3 text-[15px] font-bold">Your cart is empty</p>
              <p className="mt-1 text-[12.5px] text-[#64748B] dark:text-[#94A3B8]">
                Add marketplace items or custom 3D garments to begin checkout.
              </p>
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.id}
                className="flex gap-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 dark:border-[#232E66] dark:bg-[#121A44]"
              >
                <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-[#070C24]">
                  {item.imageUrl ? (
                    <img src={item.imageUrl} alt={item.title} className="h-full w-full object-cover" />
                  ) : item.garmentType ? (
                    <ClothProductThumbnail
                      garment={item.garmentType}
                      color={item.customizationMeta?.color ?? 'black'}
                      className="h-full w-full object-cover"
                    />
                  ) : null}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13.5px] font-bold">{item.title}</div>
                  <div className="mt-0.5 text-[11.5px] text-[#64748B] dark:text-[#A7B0D6]">
                    {[item.selectedSize, item.selectedColor].filter(Boolean).join(' · ')}
                  </div>
                  {item.customizationSummary && (
                    <div className="mt-0.5 line-clamp-1 text-[11px] text-[#7C3AED] dark:text-[#C084FC]">
                      {item.customizationSummary}
                    </div>
                  )}
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <span className="font-mono-tabular text-[13.5px] font-bold">
                      {formatMoney(item.price * item.quantity, currency, fxOpts)}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.id, -1)}
                        aria-label="Decrease quantity"
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#CBD5E1] bg-white dark:border-[#232E66] dark:bg-[#0B1130]"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-6 text-center font-mono-tabular text-[12.5px] font-semibold">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.id, 1)}
                        aria-label="Increase quantity"
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#CBD5E1] bg-white dark:border-[#232E66] dark:bg-[#0B1130]"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onSaveForLater(item)}
                        title="Save for later"
                        aria-label="Save for later"
                        className="ml-1 flex h-7 w-7 items-center justify-center rounded-lg text-[#64748B] hover:text-[#2563EB]"
                      >
                        <Bookmark className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemove(item.id)}
                        title="Remove"
                        aria-label="Remove item"
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-[#64748B] hover:text-red-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}

          {savedForLater.length > 0 && (
            <div className="pt-4">
              <h3 className="mb-2 text-[12px] font-bold tracking-wider text-[#64748B] uppercase dark:text-[#94A3B8]">
                Saved for Later ({savedForLater.length})
              </h3>
              <div className="space-y-2">
                {savedForLater.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] p-2.5 text-[12.5px] dark:border-[#232E66]"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-semibold">{item.title}</div>
                      <div className="text-[11px] text-[#64748B]">
                        {formatMoney(item.price, currency, fxOpts)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onMoveToCart(item)}
                      className="shrink-0 rounded-lg bg-[#EFF6FF] px-2.5 py-1 text-[11.5px] font-semibold text-[#2563EB] dark:bg-[#121A44] dark:text-[#60A5FA]"
                    >
                      Move to Cart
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
                placeholder="Discount code (e.g. ASCENT10)"
                className="h-9 flex-1 rounded-lg border border-[#CBD5E1] bg-white px-3 text-[12.5px] uppercase dark:border-[#232E66] dark:bg-[#121A44]"
              />
              <button
                type="button"
                onClick={handleApplyPromo}
                disabled={checkingPromo}
                className="h-9 rounded-lg bg-[#0B122E] px-3.5 text-[12px] font-bold text-white dark:bg-[#2563EB]"
              >
                {checkingPromo ? '...' : 'Apply'}
              </button>
            </div>
            {promoResult?.message && (
              <p className={`text-[11.5px] font-medium ${promoResult.valid ? 'text-emerald-600' : 'text-red-500'}`}>
                {promoResult.message}
              </p>
            )}

            <div className="space-y-1 text-[13px]">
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
                  {t.shipping} ({countryCfg.name})
                </span>
                <span className="font-mono-tabular font-semibold">
                  {shipping === 0 ? 'Free' : formatMoney(shipping, currency, fxOpts)}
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
                Estimated delivery: {countryCfg.shippingDays}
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
  const [city, setCity] = useState('');
  const [country, setCountry] = useState<CountryCode>(defaultCountry);
  const [shippingMethod, setShippingMethod] = useState<'standard' | 'express'>('standard');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    getCountryConfig(defaultCountry).supportsCod ? 'cash_whatsapp' : 'credit_card',
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [placedOrder, setPlacedOrder] = useState<OrderRecord | null>(null);

  const countryCfg = getCountryConfig(country);
  const subtotal = items.reduce((s, it) => s + it.price * it.quantity, 0);
  const baseShipping =
    subtotal >= settings.freeShippingThresholdUsd ? 0 : countryCfg.baseShippingUsd;
  const shippingUsd = shippingMethod === 'express' ? baseShipping + 12 : baseShipping;
  const taxUsd = Math.round(subtotal * (settings.taxRatePercent / 100) * 100) / 100;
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
        paymentMethod,
        promoCode,
        totalUsd,
      });
      setPlacedOrder(order);
      setStep(5);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Order could not be placed. Please retry.');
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
          <ArrowLeft className="h-4 w-4" />
          <span>Back to shopping</span>
        </button>
      )}

      {/* 6-Step Progress Bar */}
      <div className="grid grid-cols-6 gap-1.5 rounded-2xl border border-[#E2E8F0] bg-white p-3 dark:border-[#232E66] dark:bg-[#0B1130]">
        {STEPS.map((label, i) => (
          <div key={label} className="text-center">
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
            <h2 className="text-[20px] font-extrabold">1. Customer Information</h2>
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Full name"
              className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-[14px] dark:border-[#232E66] dark:bg-[#121A44]"
            />
            <input
              type="email"
              value={customerEmail}
              onChange={(e) => setCustomerEmail(e.target.value)}
              placeholder="Email address"
              className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-[14px] dark:border-[#232E66] dark:bg-[#121A44]"
            />
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Phone number (e.g. +9647501234567)"
              className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-[14px] dark:border-[#232E66] dark:bg-[#121A44]"
            />
            <button
              type="button"
              onClick={() => {
                if (!customerName.trim() || !customerEmail.includes('@') || phone.replace(/\D/g, '').length < 7) {
                  setError('Please enter your name, a valid email, and a valid phone number.');
                  return;
                }
                setError(null);
                setStep(1);
              }}
              className="h-11 w-full rounded-xl bg-[#2563EB] text-[14px] font-bold text-white hover:bg-[#1D4ED8]"
            >
              Continue to Delivery Address
            </button>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <h2 className="text-[20px] font-extrabold">2. Delivery Address</h2>
            <select
              value={country}
              onChange={(e) => setCountry(e.target.value as CountryCode)}
              className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-[14px] dark:border-[#232E66] dark:bg-[#121A44]"
            >
              {COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>{c.name} ({c.region})</option>
              ))}
            </select>
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="City / Province"
              className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-[14px] dark:border-[#232E66] dark:bg-[#121A44]"
            />
            <input
              type="text"
              value={street}
              onChange={(e) => setStreet(e.target.value)}
              placeholder="Street address, building, apartment"
              className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-[14px] dark:border-[#232E66] dark:bg-[#121A44]"
            />
            <div className="flex gap-3">
              <button type="button" onClick={() => setStep(0)} className="h-11 rounded-xl border border-[#CBD5E1] px-5 font-semibold dark:border-[#232E66]">Back</button>
              <button
                type="button"
                onClick={() => {
                  if (city.trim().length < 2 || street.trim().length < 4) {
                    setError('Please enter a complete city and street address.');
                    return;
                  }
                  setError(null);
                  setStep(2);
                }}
                className="h-11 flex-1 rounded-xl bg-[#2563EB] font-bold text-white hover:bg-[#1D4ED8]"
              >
                Continue to Shipping
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <h2 className="text-[20px] font-extrabold">3. Shipping Method</h2>
            <div className="space-y-2.5">
              {[
                {
                  id: 'standard' as const,
                  title: 'Standard International Tracked',
                  desc: `${countryCfg.shippingDays} · ${countryCfg.name}`,
                  cost: baseShipping,
                },
                {
                  id: 'express' as const,
                  title: 'Priority Express Courier',
                  desc: 'Faster dispatch & priority customs handling',
                  cost: baseShipping + 12,
                },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setShippingMethod(opt.id)}
                  className={`flex w-full items-center justify-between rounded-2xl border p-4 text-left transition-colors ${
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
                    {opt.cost === 0 ? 'Free' : formatMoney(opt.cost, currency, fxOpts)}
                  </span>
                </button>
              ))}
            </div>
            <div className="flex gap-3">
              <button type="button" onClick={() => setStep(1)} className="h-11 rounded-xl border border-[#CBD5E1] px-5 font-semibold dark:border-[#232E66]">Back</button>
              <button type="button" onClick={() => setStep(3)} className="h-11 flex-1 rounded-xl bg-[#2563EB] font-bold text-white hover:bg-[#1D4ED8]">
                Continue to Payment
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <h2 className="text-[20px] font-extrabold">4. Payment Method</h2>
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => setPaymentMethod('cash_whatsapp')}
                disabled={!countryCfg.supportsCod}
                className={`flex w-full items-center justify-between rounded-2xl border p-4 text-left disabled:opacity-50 ${
                  paymentMethod === 'cash_whatsapp'
                    ? 'border-[#2563EB] bg-[#EFF6FF] dark:bg-[#121A44]'
                    : 'border-[#E2E8F0] dark:border-[#232E66]'
                }`}
              >
                <div>
                  <div className="text-[14px] font-bold">Cash on Delivery</div>
                  <div className="text-[12px] text-[#64748B] dark:text-[#A7B0D6]">
                    {countryCfg.supportsCod
                      ? `Available in ${countryCfg.name}. Pay cash when your parcel arrives.`
                      : `Not currently available in ${countryCfg.name}.`}
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('credit_card')}
                className={`flex w-full items-start gap-3 rounded-2xl border p-4 text-left ${
                  paymentMethod === 'credit_card'
                    ? 'border-[#2563EB] bg-[#EFF6FF] dark:bg-[#121A44]'
                    : 'border-[#E2E8F0] dark:border-[#232E66]'
                }`}
              >
                <CreditCard className="mt-0.5 h-5 w-5 text-[#2563EB]" />
                <div>
                  <div className="text-[14px] font-bold">Online Payment (Pending Provider Confirmation)</div>
                  <div className="mt-1 text-[12px] text-[#64748B] dark:text-[#A7B0D6]">
                    No live card processor is connected yet, so orders placed with this option are recorded as <strong className="text-[#0F172A] dark:text-white">Awaiting Payment Verification</strong> — we never falsely mark an unpaid charge as succeeded.
                  </div>
                </div>
              </button>
            </div>
            <div className="flex gap-3">
              <button type="button" onClick={() => setStep(2)} className="h-11 rounded-xl border border-[#CBD5E1] px-5 font-semibold dark:border-[#232E66]">Back</button>
              <button type="button" onClick={() => setStep(4)} className="h-11 flex-1 rounded-xl bg-[#2563EB] font-bold text-white hover:bg-[#1D4ED8]">
                Review Order
              </button>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4">
            <h2 className="text-[20px] font-extrabold">5. Order Review</h2>
            <div className="rounded-xl bg-[#F8FAFC] p-4 text-[13px] space-y-1 dark:bg-[#121A44]">
              <div><span className="text-[#64748B]">Recipient:</span> <strong>{customerName}</strong> ({phone})</div>
              <div><span className="text-[#64748B]">Ship to:</span> {street}, {city}, {countryCfg.name}</div>
              <div><span className="text-[#64748B]">Payment:</span> {paymentMethod === 'cash_whatsapp' ? 'Cash on Delivery' : 'Online Payment (Pending Provider Verification)'}</div>
            </div>
            <div className="divide-y divide-[#E2E8F0] dark:divide-[#232E66]">
              {items.map((it) => (
                <div key={it.id} className="flex justify-between py-2.5 text-[13px]">
                  <span>{it.quantity}× {it.title} ({it.selectedSize || 'Standard'})</span>
                  <span className="font-mono-tabular font-semibold">{formatMoney(it.price * it.quantity, currency, fxOpts)}</span>
                </div>
              ))}
            </div>
            <div className="space-y-1 border-t border-[#E2E8F0] pt-3 text-[13.5px] dark:border-[#232E66]">
              <div className="flex justify-between"><span>{t.subtotal}</span><span className="font-mono-tabular">{formatMoney(subtotal, currency, fxOpts)}</span></div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-emerald-600"><span>{t.discount} ({promoCode})</span><span className="font-mono-tabular">−{formatMoney(discountAmount, currency, fxOpts)}</span></div>
              )}
              <div className="flex justify-between"><span>{t.shipping}</span><span className="font-mono-tabular">{shippingUsd === 0 ? 'Free' : formatMoney(shippingUsd, currency, fxOpts)}</span></div>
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
                    Updated: {new Date(fx.lastUpdatedAt).toLocaleString()}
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
              <span>Totals are recomputed and HMAC-verified on the Ascent Shop server.</span>
            </div>
            <div className="flex gap-3">
              <button type="button" onClick={() => setStep(3)} className="h-11 rounded-xl border border-[#CBD5E1] px-5 font-semibold dark:border-[#232E66]">Back</button>
              <button
                type="button"
                onClick={handleConfirmOrder}
                disabled={submitting}
                className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#2563EB] font-bold text-white hover:bg-[#1D4ED8] disabled:opacity-60"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{t.placeOrder}</span>
              </button>
            </div>
          </div>
        )}

        {step === 5 && placedOrder && (
          <div className="space-y-4 py-4 text-center">
            <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-500" />
            <h2 className="text-[24px] font-extrabold">Order Received</h2>
            <p className="font-mono-tabular text-[14px] font-bold text-[#2563EB] dark:text-[#60A5FA]">
              Order #{placedOrder.orderNumber}
            </p>
            <p className="mx-auto max-w-md text-[13.5px] text-[#475569] dark:text-[#CBD5E1]">
              {placedOrder.paymentMethod === 'cash_whatsapp'
                ? 'Your Cash on Delivery order has been saved and queued for dispatch confirmation.'
                : 'Your order is saved with status Pending Payment Verification. Payment will only show as confirmed once verified by a live payment provider.'}
            </p>
            <div className="mx-auto max-w-sm rounded-2xl bg-[#F8FAFC] p-4 text-left text-[12.5px] dark:bg-[#121A44]">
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
              <div className="mt-1 flex justify-between"><span>Items</span><strong>{placedOrder.itemsCount}</strong></div>
              <div className="mt-1 flex justify-between"><span>Destination</span><strong>{placedOrder.city}</strong></div>
            </div>
            <button
              type="button"
              onClick={() => onDone(placedOrder)}
              className="h-11 rounded-xl bg-[#2563EB] px-6 text-[14px] font-bold text-white hover:bg-[#1D4ED8]"
            >
              Track Order in Account
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
