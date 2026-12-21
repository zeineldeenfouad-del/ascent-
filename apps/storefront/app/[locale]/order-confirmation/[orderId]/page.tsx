import { Check } from 'lucide-react';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { StorefrontHeader } from '../../../../components/StorefrontHeader';
import { Link } from '../../../../i18n/navigation';
import type { Locale } from '../../../../i18n/routing';

export default async function OrderConfirmationPage({ params, searchParams }: { params: Promise<{ locale: string; orderId: string }>; searchParams: Promise<{ currency?: string; total?: string }> }) {
  const [{ locale, orderId }, query] = await Promise.all([params, searchParams]);
  setRequestLocale(locale as Locale);
  const t = await getTranslations('checkout');
  const currency = query.currency === 'IQD' ? 'IQD' : 'USD';
  const minor = Number(query.total);
  const total = Number.isFinite(minor) ? new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: currency === 'IQD' ? 0 : 2 }).format(minor / (currency === 'IQD' ? 1 : 100)) : null;
  return <div className="min-h-screen bg-[#F7F5F0] text-stone-900"><StorefrontHeader locale={locale as Locale} /><main className="mx-auto max-w-3xl px-4 py-20 text-center sm:px-6"><span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-800"><Check className="h-8 w-8" /></span><p className="mt-7 text-xs font-semibold uppercase tracking-[.2em] text-stone-500">{t('orderReceived')}</p><h1 className="mt-3 font-display text-5xl font-medium">{t('thankYou')}</h1><p className="mx-auto mt-4 max-w-xl text-stone-600">{t('confirmationMessage')}</p><div className="mx-auto mt-8 max-w-lg rounded-2xl border border-stone-200 bg-white p-6 text-start"><p className="text-sm text-stone-500">{t('orderReference')}</p><p className="mt-1 break-all font-mono text-sm">{orderId}</p>{total && <p className="mt-4 flex justify-between border-t border-stone-200 pt-4 font-semibold"><span>{t('total')}</span><span>{total}</span></p>}</div><Link href="/products" className="mt-8 inline-flex rounded-full bg-stone-900 px-6 py-3.5 text-sm font-semibold text-white hover:bg-stone-700">{t('continueShopping')}</Link></main></div>;
}
