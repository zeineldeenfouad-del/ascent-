import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { GARMENT_MODEL_REGISTRY, type GarmentTypeId } from '@ascent/garment-engine';
import { StorefrontHeader } from '../../../../components/StorefrontHeader';
import { TshirtPocStudio } from '../../../../components/TshirtPocStudio';
import { Link } from '../../../../i18n/navigation';
import type { Locale } from '../../../../i18n/routing';

export default async function CustomizePage({ params }: { params: Promise<{ locale: string; garment: string }> }) {
  const { locale, garment: rawGarment } = await params;
  setRequestLocale(locale as Locale);
  if (!Object.hasOwn(GARMENT_MODEL_REGISTRY, rawGarment)) notFound();
  const t = await getTranslations('catalog');
  return <div className="min-h-screen bg-[#F7F5F0] text-stone-900"><StorefrontHeader locale={locale as Locale} /><main className="mx-auto max-w-7xl px-4 py-7 pb-28 sm:px-6 lg:pb-7"><div className="mb-6 text-start"><Link href={`/products/${rawGarment}`} className="text-sm text-stone-500 underline underline-offset-4">{t('backToProduct')}</Link><h1 className="mt-3 font-display text-4xl font-medium">{t('customizerTitle')}</h1><p className="mt-2 text-sm text-stone-600">{t('customizerDescription')}</p></div><TshirtPocStudio initialGarment={rawGarment as GarmentTypeId} /></main></div>;
}
