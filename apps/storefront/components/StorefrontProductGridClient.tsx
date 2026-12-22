'use client';

import { ArrowUpRight } from 'lucide-react';
import { useState } from 'react';
import type { GarmentTypeId } from '@ascent/garment-engine';
import { getGarmentImageSrc } from '../lib/garment-images';
import { Link } from '../i18n/navigation';

/** The garment engine has no categories yet, so whoever renders the grid chooses the ids. */
export type GarmentCategoryId = string;

export interface ProductGridItem {
  id: GarmentTypeId;
  category: GarmentCategoryId;
  name: string;
  basePriceUsd: string;
}

export interface ProductCategoryTab {
  id: 'all' | GarmentCategoryId;
  label: string;
}

interface StorefrontProductGridClientProps {
  items: ProductGridItem[];
  categories: ProductCategoryTab[];
  labels: {
    ariaLabel: string;
    madeForYou: string;
    atelierCollection: string;
    from: string;
    cardDescription: string;
    viewPiece: string;
  };
}

export function StorefrontProductGridClient({
  items,
  categories,
  labels,
}: StorefrontProductGridClientProps) {
  const [activeCategory, setActiveCategory] = useState<'all' | GarmentCategoryId>('all');

  const visibleItems =
    activeCategory === 'all'
      ? items
      : items.filter((item) => item.category === activeCategory);

  return (
    <section aria-label={labels.ariaLabel} className="mt-8">
      <div className="flex flex-wrap gap-2">
        {categories.map((cat) => {
          const active = activeCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveCategory(cat.id)}
              aria-pressed={active}
              className={`rounded-full border px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] transition ${
                active
                  ? 'border-sky-400 bg-gradient-to-r from-violet-600 to-sky-500 text-white shadow-[0_0_20px_rgba(56,189,248,0.35)]'
                  : 'border-purple-500/25 bg-[#0E1122] text-slate-300 hover:border-sky-400/50 hover:text-white'
              }`}
            >
              {cat.label}
            </button>
          );
        })}
      </div>

      <div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {visibleItems.map((garment, index) => (
          <article
            key={garment.id}
            className="group overflow-hidden rounded-[1.6rem] border border-purple-500/20 bg-[#0E1122] shadow-[0_12px_35px_rgba(15,23,42,0.45)] transition hover:-translate-y-1 hover:border-sky-400/60 hover:shadow-[0_0_28px_rgba(56,189,248,0.22)]"
          >
            <Link href={`/products/${garment.id}`} className="block focus-visible:outline-offset-[-4px]">
              <div className="relative h-64 overflow-hidden bg-[#14172B]">
                <img
                  src={getGarmentImageSrc(garment.id)}
                  alt={garment.name}
                  loading={index < 3 ? 'eager' : 'lazy'}
                  className="h-full w-full object-cover object-center transition duration-500 group-hover:scale-105"
                />
                <span className="absolute start-5 top-5 rounded-full border border-purple-400/35 bg-[#070812]/80 px-3 py-1 text-[10px] font-semibold uppercase tracking-[.18em] text-sky-300 backdrop-blur-sm">
                  {labels.madeForYou}
                </span>
                <ArrowUpRight
                  aria-hidden="true"
                  className="absolute end-5 top-5 h-5 w-5 text-sky-300/80 transition group-hover:-translate-y-1 group-hover:translate-x-1"
                />
              </div>
              <div className="p-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-[.16em] text-violet-400">
                      {labels.atelierCollection}
                    </p>
                    <h2 className="mt-2 font-display text-2xl font-semibold text-white">
                      {garment.name}
                    </h2>
                  </div>
                  <span className="mt-1 text-xs font-medium text-sky-300">
                    {labels.from} ${garment.basePriceUsd}
                  </span>
                </div>
                <p className="mt-3 text-sm leading-6 text-slate-300">{labels.cardDescription}</p>
                <span className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-sky-300 group-hover:text-violet-300">
                  {labels.viewPiece}
                  <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
                </span>
              </div>
            </Link>
          </article>
        ))}
      </div>
    </section>
  );
}
