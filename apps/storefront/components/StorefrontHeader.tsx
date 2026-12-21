'use client';

import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '../i18n/navigation';
import { routing, type Locale } from '../i18n/routing';
import { useCart } from './CartProvider';

export function StorefrontHeader({ locale }: { locale: Locale }) {
  const t = useTranslations('nav');
  const [mobileOpen, setMobileOpen] = useState(false);
  const { items } = useCart();
  const cartCount = items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <header className="sticky top-0 z-40 border-b border-stone-200 bg-[#FBFAF7]/95 text-stone-900 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-6">
          <Link
            href="/"
            className="font-display text-2xl font-bold tracking-tight text-stone-900 whitespace-nowrap"
          >
            {t('brand')}
          </Link>

          <nav aria-label="Primary" className="hidden md:flex items-center gap-5 text-sm text-stone-600">
            <Link href="/products" className="hover:text-stone-950 transition-colors">
              {t('catalog')}
            </Link>
            <Link href="/customize/tshirt" className="hover:text-stone-950 transition-colors">{t('studio')}</Link>
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <nav aria-label="Language" className="hidden sm:flex items-center gap-1.5">
            {routing.locales.map((supportedLocale) => (
              <Link
                key={supportedLocale}
                href="/"
                locale={supportedLocale}
                aria-current={supportedLocale === locale ? 'page' : undefined}
                className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                  supportedLocale === locale
                    ? 'border-stone-900 bg-stone-900 text-white'
                    : 'border-stone-300 text-stone-600 hover:text-stone-950'
                }`}
              >
                {supportedLocale.toUpperCase()}
              </Link>
            ))}
          </nav>

          <Link href="/cart" aria-label={`${t('cart')} (${cartCount})`} className="relative rounded-full border border-stone-300 px-3.5 py-2 text-sm font-semibold text-stone-800 hover:border-stone-900">
            {t('cart')}<span className="ms-2 inline-flex min-w-5 justify-center rounded-full bg-stone-900 px-1.5 text-xs text-white">{cartCount}</span>
          </Link>

          <a
            href="/api/health/commerce"
            className="hidden md:inline-flex px-3 py-1.5 text-xs rounded-lg border border-stone-300 text-stone-600 hover:border-stone-600"
          >
            {t('commerceStatus')}
          </a>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? t('closeMenu') : t('menu')}
            className="md:hidden p-2 rounded-lg border border-stone-300 text-stone-700 hover:border-stone-900 cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-stone-200 bg-[#FBFAF7] px-4 py-4 space-y-4 text-start">
          <nav aria-label="Mobile" className="flex flex-col gap-3 text-sm font-medium text-stone-700">
            <Link
              href="/products"
              onClick={() => setMobileOpen(false)}
              className="py-1.5 hover:text-stone-950"
            >
              {t('catalog')}
            </Link>
            <Link
              href="/customize/tshirt"
              onClick={() => setMobileOpen(false)}
              className="py-1.5 hover:text-stone-950"
            >
              {t('studio')}
            </Link>
            <Link href="/cart" onClick={() => setMobileOpen(false)} className="py-1.5 hover:text-stone-950">{t('cart')} ({cartCount})</Link>
            <a
              href="/api/health/commerce"
              className="py-1.5 text-xs text-stone-500 hover:text-stone-900"
            >
              {t('commerceStatus')}
            </a>
          </nav>

          <div className="pt-3 border-t border-stone-200 flex items-center gap-2">
            {routing.locales.map((supportedLocale) => (
              <Link
                key={supportedLocale}
                href="/"
                locale={supportedLocale}
                onClick={() => setMobileOpen(false)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${
                  supportedLocale === locale
                    ? 'border-stone-900 bg-stone-900 text-white'
                    : 'border-stone-300 text-stone-600'
                }`}
              >
                {supportedLocale.toUpperCase()}
              </Link>
            ))}
          </div>
        </div>
      )}
    </header>
  );
}
