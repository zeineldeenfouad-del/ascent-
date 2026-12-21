import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { StorefrontHeader } from '../../components/StorefrontHeader';
import { StorefrontProductGrid } from '../../components/StorefrontProductGrid';
import { Link } from '../../i18n/navigation';
import type { Locale } from '../../i18n/routing';

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const t = await getTranslations('home');
  const catalog = await getTranslations('catalog');

  return (
    <div className="min-h-screen bg-[#F7F5F0] text-stone-900">
      <StorefrontHeader locale={locale as Locale} />
      <main className="mx-auto max-w-7xl px-4 pb-20 sm:px-6">
        <section className="relative overflow-hidden border-b border-stone-200 py-16 sm:py-24 lg:py-28">
          <div className="absolute -end-16 -top-12 h-72 w-72 rounded-full bg-[#e6dcc6] blur-3xl" />
          <div className="relative max-w-3xl text-start">
            <p className="text-xs font-semibold uppercase tracking-[.22em] text-stone-500">{t('eyebrow')}</p>
            <h1 className="mt-5 font-display text-5xl font-medium leading-[.98] tracking-tight sm:text-7xl">{t('title')}</h1>
            <p className="mt-6 max-w-2xl text-base leading-7 text-stone-600 sm:text-lg">{t('description')}</p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link href="/products" className="inline-flex items-center gap-3 rounded-full bg-stone-900 px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-stone-700">{catalog('shopCollection')}<ArrowUpRight className="h-4 w-4" /></Link>
              <span className="inline-flex items-center gap-2 text-sm text-stone-500"><ArrowDownRight className="h-4 w-4" />{t('atelierNote')}</span>
            </div>
          </div>
        </section>
        <div className="flex flex-wrap items-end justify-between gap-4 pt-10 text-start">
          <div><p className="text-xs font-semibold uppercase tracking-[.2em] text-stone-500">{catalog('atelierCollection')}</p><h2 className="mt-2 font-display text-4xl font-medium">{catalog('title')}</h2></div>
          <Link href="/products" className="text-sm font-semibold text-stone-700 underline decoration-stone-300 underline-offset-4 hover:text-black">{catalog('viewAll')}</Link>
        </div>
        <StorefrontProductGrid />
      </main>
    </div>
  );
}
