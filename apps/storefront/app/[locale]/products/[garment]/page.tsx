import { ArrowLeft, ArrowUpRight, Shirt } from 'lucide-react';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { GARMENT_MODEL_REGISTRY, type GarmentTypeId } from '@ascent/garment-engine';
import { StorefrontHeader } from '../../../../components/StorefrontHeader';
import { Link } from '../../../../i18n/navigation';
import type { Locale } from '../../../../i18n/routing';

export default async function ProductPage({ params }: { params: Promise<{ locale: string; garment: string }> }) {
  const { locale, garment: rawGarment } = await params;
  setRequestLocale(locale as Locale);
  if (!Object.hasOwn(GARMENT_MODEL_REGISTRY, rawGarment)) notFound();
  const garment = rawGarment as GarmentTypeId;
  const t = await getTranslations('catalog');
  const g = await getTranslations('poc.garments');
  const model = GARMENT_MODEL_REGISTRY[garment];
  return <div className="min-h-screen bg-[#F7F5F0] text-stone-900"><StorefrontHeader locale={locale as Locale} /><main className="mx-auto max-w-7xl px-4 py-8 sm:px-6"><Link href="/products" className="inline-flex items-center gap-2 text-sm text-stone-600 hover:text-stone-950"><ArrowLeft className="h-4 w-4" />{t('backToCollection')}</Link><div className="mt-7 grid gap-10 lg:grid-cols-[1.1fr_.9fr]"><div className="flex min-h-[420px] items-center justify-center overflow-hidden rounded-[2rem] bg-[#e8e4db]"><div className="flex h-72 w-72 items-center justify-center rounded-full border border-white/70 bg-white/50 text-stone-800 shadow-[0_25px_65px_rgba(38,34,27,.14)]"><Shirt className="h-48 w-48 stroke-[1.05]" /></div></div><section className="self-center text-start"><p className="text-xs font-semibold uppercase tracking-[.2em] text-stone-500">{t('atelierCollection')}</p><h1 className="mt-3 font-display text-5xl font-medium">{g(garment)}</h1><p className="mt-4 text-sm text-stone-500">{t('from')} ${Math.round(model.basePriceUsdCents / 100)}</p><p className="mt-6 max-w-xl leading-7 text-stone-600">{t('productDescription')}</p><ul className="mt-7 space-y-3 border-y border-stone-200 py-5 text-sm text-stone-700"><li>• {t('madeToOrder')}</li><li>• {t('customPrints')}</li><li>• {t('codAvailable')}</li></ul><p className="mt-6 text-sm text-stone-500">{t('sizeAvailable')}: {model.availableSizes.join(' · ')}</p><Link href={`/customize/${garment}`} className="mt-8 inline-flex items-center gap-3 rounded-full bg-stone-900 px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-stone-700">{t('customizePiece')}<ArrowUpRight className="h-4 w-4" /></Link></section></div></main></div>;
}
