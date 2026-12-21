import { ArrowUpRight, Shirt } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { GARMENT_MODEL_REGISTRY, type GarmentTypeId } from '@ascent/garment-engine';
import { Link } from '../i18n/navigation';

export async function StorefrontProductGrid() {
  const t = await getTranslations('catalog');
  const garmentNames = await getTranslations('poc.garments');
  const garmentIds = Object.keys(GARMENT_MODEL_REGISTRY) as GarmentTypeId[];

  return (
    <section aria-label={t('title')} className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {garmentIds.map((garment, index) => (
        <article key={garment} className="group overflow-hidden rounded-[1.6rem] border border-stone-200 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-lg">
          <Link href={`/products/${garment}`} className="block focus-visible:outline-offset-[-4px]">
            <div className={`relative flex h-64 items-center justify-center overflow-hidden ${index % 3 === 1 ? 'bg-[#e8e4db]' : index % 3 === 2 ? 'bg-[#dfe4df]' : 'bg-[#e9e5dc]'}`}>
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_45%,rgba(255,255,255,.88),transparent_58%)]" />
              <div className="relative flex h-44 w-44 items-center justify-center rounded-full border border-white/70 bg-white/55 text-stone-800 shadow-[0_20px_55px_rgba(38,34,27,.12)] transition duration-500 group-hover:scale-105">
                <Shirt aria-hidden="true" className="h-28 w-28 stroke-[1.15]" />
              </div>
              <span className="absolute start-5 top-5 rounded-full bg-white/80 px-3 py-1 text-[10px] font-semibold uppercase tracking-[.18em] text-stone-600">{t('madeForYou')}</span>
              <ArrowUpRight aria-hidden="true" className="absolute end-5 top-5 h-5 w-5 text-stone-600 transition group-hover:-translate-y-1 group-hover:translate-x-1" />
            </div>
            <div className="p-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-medium uppercase tracking-[.16em] text-stone-500">{t('atelierCollection')}</p>
                  <h2 className="mt-2 font-display text-2xl font-semibold text-stone-900">{garmentNames(garment)}</h2>
                </div>
                <span className="mt-1 text-xs text-stone-500">{t('from')} ${((GARMENT_MODEL_REGISTRY[garment].basePriceUsdCents) / 100).toFixed(0)}</span>
              </div>
              <p className="mt-3 text-sm leading-6 text-stone-600">{t('cardDescription')}</p>
              <span className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-stone-900">{t('viewPiece')}<ArrowUpRight aria-hidden="true" className="h-4 w-4" /></span>
            </div>
          </Link>
        </article>
      ))}
    </section>
  );
}
