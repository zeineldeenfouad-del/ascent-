'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from '../i18n/navigation';
import { formatMinorMoney } from '@ascent/pricing';
import { requestCartQuote } from '../lib/cart';
import { useCart } from './CartProvider';

const GOVERNORATES = ['Baghdad', 'Basra', 'Duhok', 'Erbil', 'Karbala', 'Kirkuk', 'Najaf', 'Nineveh', 'Sulaymaniyah', 'Other'] as const;

export function CheckoutForm() {
  const t = useTranslations('checkout');
  const productNames = useTranslations('poc.garments');
  const router = useRouter();
  const { items, ready, clearCart } = useCart();
  const [currency, setCurrency] = useState<'USD' | 'IQD'>('USD');
  const [quote, setQuote] = useState<Awaited<ReturnType<typeof requestCartQuote>> | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [loadingQuote, setLoadingQuote] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [governorate, setGovernorate] = useState('Erbil');
  const [city, setCity] = useState('Erbil');
  const [streetAddress, setStreetAddress] = useState('');

  useEffect(() => {
    if (!ready || items.length === 0) { setQuote(null); return; }
    let active = true;
    setLoadingQuote(true);
    setQuote(null);
    setQuoteError(null);
    requestCartQuote(items, currency, true)
      .then((result) => { if (active) setQuote(result); })
      .catch((reason: unknown) => { if (active) setQuoteError(reason instanceof Error ? reason.message : t('quoteError')); })
      .finally(() => { if (active) setLoadingQuote(false); });
    return () => { active = false; };
  }, [ready, items, currency, t]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (items.length === 0) return;
    if (!/^\+?964[\d\s()-]{7,12}$/.test(phone.trim())) {
      setError(t('phoneError'));
      return;
    }
    setSubmitting(true);
    try {
      const response = await fetch('/api/ascent/poc-orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currency, items, customerName: name, customerEmail: email, phone, governorate, city, streetAddress }),
      });
      const data = await response.json().catch(() => ({})) as { ok?: boolean; error?: string; order?: { medusaOrderId: string; pricing: { totalMinor: number; currency: 'USD' | 'IQD' } } };
      if (!response.ok || !data.ok || !data.order) throw new Error(data.error || t('orderError'));
      clearCart();
      router.push(`/order-confirmation/${data.order.medusaOrderId}?currency=${data.order.pricing.currency}&total=${data.order.pricing.totalMinor}`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : t('orderError'));
    } finally {
      setSubmitting(false);
    }
  };

  if (!ready) return <p className="mt-8 rounded-2xl border border-stone-200 bg-white p-8 text-stone-500">{t('loadingCart')}</p>;
  if (items.length === 0) return <div className="mt-8 rounded-2xl border border-stone-200 bg-white p-8 text-start"><p>{t('emptyCheckout')}</p><a href="/products" className="mt-4 inline-block font-semibold underline">{t('shopCollection')}</a></div>;

  return <form onSubmit={submit} className="mt-8 grid gap-8 lg:grid-cols-[1fr_340px]">
    <div className="space-y-7 rounded-2xl border border-stone-200 bg-white p-5 sm:p-8 text-start">
      <section><h2 className="font-display text-2xl">{t('contactDetails')}</h2><div className="mt-5 grid gap-4 sm:grid-cols-2"><label className="block sm:col-span-2"><span className="mb-1.5 block text-sm">{t('nameLabel')}</span><input autoComplete="name" required value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-xl border border-stone-300 px-3.5 py-3" /></label><label className="block"><span className="mb-1.5 block text-sm">{t('emailLabel')}</span><input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-xl border border-stone-300 px-3.5 py-3" /></label><label className="block"><span className="mb-1.5 block text-sm">{t('phoneLabel')}</span><input type="tel" autoComplete="tel" inputMode="tel" placeholder="+964 750 000 0000" required value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full rounded-xl border border-stone-300 px-3.5 py-3" /></label></div></section>
      <section className="border-t border-stone-200 pt-6"><h2 className="font-display text-2xl">{t('deliveryAddress')}</h2><div className="mt-5 grid gap-4 sm:grid-cols-2"><label className="block"><span className="mb-1.5 block text-sm">{t('governorateLabel')}</span><select required value={governorate} onChange={(e) => setGovernorate(e.target.value)} className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-3">{GOVERNORATES.map((value) => <option key={value} value={value}>{t(`governorates.${value}`)}</option>)}</select></label><label className="block"><span className="mb-1.5 block text-sm">{t('cityLabel')}</span><input autoComplete="address-level2" required value={city} onChange={(e) => setCity(e.target.value)} className="w-full rounded-xl border border-stone-300 px-3.5 py-3" /></label><label className="block sm:col-span-2"><span className="mb-1.5 block text-sm">{t('addressLabel')}</span><input autoComplete="street-address" required value={streetAddress} onChange={(e) => setStreetAddress(e.target.value)} className="w-full rounded-xl border border-stone-300 px-3.5 py-3" /></label></div></section>
      <section className="border-t border-stone-200 pt-6"><h2 className="font-display text-2xl">{t('paymentMethod')}</h2><div className="mt-4 rounded-xl border border-stone-300 bg-[#f9f8f4] p-4"><p className="font-semibold">{t('codTitle')}</p><p className="mt-1 text-sm text-stone-600">{t('codDescription')}</p></div></section>
      {(error || quoteError) && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error || quoteError}</p>}
    </div>
    <aside className="h-fit rounded-2xl border border-stone-200 bg-white p-6 text-start lg:sticky lg:top-24"><h2 className="font-display text-2xl">{t('orderSummary')}</h2><ul className="mt-5 space-y-3 border-b border-stone-200 pb-5">{items.map((item) => <li key={item.id} className="flex justify-between gap-3 text-sm"><span className="text-stone-600">{productNames(item.garment)} · {item.size} × {item.quantity}</span><span>{t(item.color)}</span></li>)}</ul><div className="mt-5 flex justify-between text-sm"><span className="text-stone-500">{t('currency')}</span><select value={currency} onChange={(e) => setCurrency(e.target.value as 'USD' | 'IQD')} className="rounded-lg border border-stone-300 bg-white px-2 py-1"><option value="USD">USD</option><option value="IQD">IQD</option></select></div><dl className="mt-5 space-y-3 text-sm"><div className="flex justify-between"><dt className="text-stone-500">{t('subtotal')}</dt><dd>{quote ? formatMinorMoney(quote.baseTotalMinor + quote.customizationTotalMinor, currency) : '—'}</dd></div><div className="flex justify-between"><dt className="text-stone-500">{t('delivery')}</dt><dd>{quote ? formatMinorMoney(quote.deliveryFeeMinor, currency) : '—'}</dd></div><div className="flex justify-between border-t border-stone-200 pt-4 text-base font-bold"><dt>{t('total')}</dt><dd>{loadingQuote ? '…' : quote ? formatMinorMoney(quote.totalMinor, currency) : '—'}</dd></div></dl><button type="submit" disabled={submitting || loadingQuote || !quote} className="mt-6 w-full rounded-full bg-stone-900 px-5 py-3.5 text-sm font-semibold text-white hover:bg-stone-700 disabled:cursor-not-allowed disabled:opacity-50">{submitting ? t('placingOrder') : t('placeOrder')}</button><p className="mt-3 text-center text-xs leading-5 text-stone-500">{t('quoteNote')}</p></aside>
  </form>;
}
