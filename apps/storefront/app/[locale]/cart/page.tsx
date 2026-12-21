import { getTranslations, setRequestLocale } from 'next-intl/server';
import { StorefrontHeader } from '../../../components/StorefrontHeader';
import { CartPage } from '../../../components/CartPage';
import type { Locale } from '../../../i18n/routing';

export default async function CartRoute({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const t = await getTranslations('checkout');
  return <div className="min-h-screen bg-[#F7F5F0] text-stone-900"><StorefrontHeader locale={locale as Locale} /><main className="mx-auto max-w-7xl px-4 py-10 sm:px-6"><p className="text-xs font-semibold uppercase tracking-[.2em] text-stone-500">{t('yourBag')}</p><h1 className="mt-2 font-display text-5xl font-medium">{t('cartTitle')}</h1><CartPage /></main></div>;
}
