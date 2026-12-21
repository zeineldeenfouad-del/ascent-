import { getTranslations, setRequestLocale } from 'next-intl/server';
import { StorefrontHeader } from '../../../components/StorefrontHeader';
import { StorefrontProductGrid } from '../../../components/StorefrontProductGrid';
import type { Locale } from '../../../i18n/routing';

export default async function ProductsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const t = await getTranslations('catalog');
  return <div className="min-h-screen bg-[#F7F5F0] text-stone-900"><StorefrontHeader locale={locale as Locale} /><main className="mx-auto max-w-7xl px-4 py-12 sm:px-6"><p className="text-xs font-semibold uppercase tracking-[.2em] text-stone-500">{t('atelierCollection')}</p><h1 className="mt-3 font-display text-5xl font-medium">{t('title')}</h1><p className="mt-4 max-w-2xl text-stone-600">{t('description')}</p><StorefrontProductGrid /></main></div>;
}
