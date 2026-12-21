'use client';

import { Minus, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '../i18n/navigation';
import { formatMinorMoney } from '@ascent/pricing';
import { requestCartQuote } from '../lib/cart';
import { useCart } from './CartProvider';

export function CartPage() {
  const t = useTranslations('checkout');
  const productNames = useTranslations('poc.garments');
  const { items, ready, removeItem, setQuantity } = useCart();
  const [currency, setCurrency] = useState<'USD' | 'IQD'>('USD');
  const [quote, setQuote] = useState<Awaited<ReturnType<typeof requestCartQuote>> | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!ready || items.length === 0) { setQuote(null); return; }
    let active = true;
    setLoading(true);
    setQuote(null);
    setQuoteError(null);
    requestCartQuote(items, currency, true)
      .then((result) => { if (active) setQuote(result); })
      .catch((error: unknown) => { if (active) setQuoteError(error instanceof Error ? error.message : t('quoteError')); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [ready, items, currency, t]);

  return <section className="grid gap-10 lg:grid-cols-[1fr_340px]">
    <div>
      {!ready ? <p className="rounded-2xl border border-stone-200 bg-white p-8 text-stone-500">{t('loadingCart')}</p> : items.length === 0 ? <div className="rounded-3xl border border-stone-200 bg-white p-10 text-center"><h2 className="font-display text-3xl">{t('emptyCart')}</h2><p className="mt-3 text-stone-600">{t('emptyCartHint')}</p><Link href="/products" className="mt-6 inline-flex rounded-full bg-stone-900 px-6 py-3 text-sm font-semibold text-white">{t('shopCollection')}</Link></div> : <ul className="space-y-4">{items.map((item) => <li key={item.id} className="grid gap-4 rounded-2xl border border-stone-200 bg-white p-4 sm:grid-cols-[110px_1fr_auto] sm:items-center"><div className="flex h-28 items-center justify-center rounded-xl bg-[#e9e5dc] text-stone-800"><span className="font-display text-3xl">{productNames(item.garment).slice(0, 1)}</span></div><div className="text-start"><h2 className="font-display text-2xl">{productNames(item.garment)}</h2><p className="mt-1 text-sm text-stone-500">{t('color')}: {t(item.color)} · {t('size')}: {item.size}</p><p className="mt-1 text-xs text-stone-500">{item.layers.map((layer) => layer.label).filter(Boolean).join(' · ')}</p><div className="mt-4 flex items-center gap-2"><button type="button" aria-label={t('decreaseQuantity')} onClick={() => setQuantity(item.id, item.quantity - 1)} className="rounded-full border border-stone-300 p-1.5"><Minus className="h-3.5 w-3.5" /></button><span className="min-w-7 text-center text-sm tabular-nums">{item.quantity}</span><button type="button" aria-label={t('increaseQuantity')} onClick={() => setQuantity(item.id, item.quantity + 1)} className="rounded-full border border-stone-300 p-1.5"><Plus className="h-3.5 w-3.5" /></button><button type="button" onClick={() => removeItem(item.id)} className="ms-3 inline-flex items-center gap-1.5 text-xs text-stone-500 hover:text-red-700"><Trash2 className="h-3.5 w-3.5" />{t('remove')}</button></div></div><p className="text-start text-sm font-semibold sm:text-end">{quote ? formatMinorMoney(quote.items.find((line) => line.lineId === item.id)?.lineSubtotalMinor ?? 0, currency) : '—'}</p></li>)}</ul>}
    </div>
    <aside className="h-fit rounded-2xl border border-stone-200 bg-white p-6 text-start lg:sticky lg:top-24"><h2 className="font-display text-2xl">{t('orderSummary')}</h2><div className="mt-5 flex items-center justify-between text-sm"><span className="text-stone-500">{t('currency')}</span><div className="flex rounded-full border border-stone-200 p-1">{(['USD', 'IQD'] as const).map((code) => <button key={code} type="button" aria-pressed={currency === code} onClick={() => setCurrency(code)} className={`rounded-full px-3 py-1 text-xs font-semibold ${currency === code ? 'bg-stone-900 text-white' : 'text-stone-600'}`}>{code}</button>)}</div></div><dl className="mt-6 space-y-3 text-sm"><div className="flex justify-between"><dt className="text-stone-500">{t('subtotal')}</dt><dd>{quote ? formatMinorMoney(quote.baseTotalMinor + quote.customizationTotalMinor, currency) : '—'}</dd></div><div className="flex justify-between"><dt className="text-stone-500">{t('delivery')}</dt><dd>{quote ? formatMinorMoney(quote.deliveryFeeMinor, currency) : '—'}</dd></div><div className="flex justify-between border-t border-stone-200 pt-4 text-base font-bold"><dt>{t('total')}</dt><dd>{loading ? '…' : quote ? formatMinorMoney(quote.totalMinor, currency) : '—'}</dd></div></dl>{quoteError && <p role="alert" className="mt-4 text-sm text-red-700">{quoteError}</p>}<p className="mt-4 text-xs leading-5 text-stone-500">{t('quoteNote')}</p><Link aria-disabled={items.length === 0 || loading || !quote} href="/checkout" className={`mt-6 inline-flex w-full justify-center rounded-full bg-stone-900 px-5 py-3.5 text-sm font-semibold text-white ${items.length === 0 || loading || !quote ? 'pointer-events-none opacity-50' : 'hover:bg-stone-700'}`}>{t('continueToCheckout')}</Link></aside>
  </section>;
}
