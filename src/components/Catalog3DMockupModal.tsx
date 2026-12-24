import { useEffect, useMemo, useState } from 'react';
import {
  Box,
  Check,
  Heart,
  RotateCcw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  APPAREL_SIZES,
  GARMENT_CATALOG,
  GARMENT_COLOR_PRESETS,
  resolveEditionForToneHex,
  type GarmentCategory,
  type GarmentColor,
  type GarmentMeta,
  type GarmentSize,
  type GarmentType,
} from '../types/studio';
import { hasFrontBackPhotoMockup } from '../data/frontBackMockupAssets';
import type { GarmentPriceOverrideEntry } from '../lib/adminPricing';
import { ClothProductThumbnail } from './ClothProductThumbnail';
import { localizeGarmentLabel, localizeSideLabel } from '../lib/catalogLocalization';
import { phrasesFor } from '../lib/uiPhrases';
import type { LocaleCode } from '../types/marketplace';

const FAVORITES_KEY = 'ascent_3d_catalog_favorites_v1';

interface Catalog3DMockupModalProps {
  locale?: LocaleCode;
  open: boolean;
  initialGarment?: GarmentType;
  initialColor?: GarmentColor;
  initialToneHex?: string;
  initialSize?: GarmentSize;
  priceOverrides?: Partial<Record<GarmentType, GarmentPriceOverrideEntry>>;
  onClose: () => void;
  onSelectForStudio: (selection: {
    garment: GarmentType;
    color: GarmentColor;
    fabricToneHex: string;
    size: GarmentSize;
    side: 'front' | 'back';
  }) => void;
}

const CATEGORY_TABS: Array<{ id: GarmentCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'tops', label: 'Tops' },
  { id: 'outerwear', label: 'Outerwear' },
  { id: 'bottoms', label: 'Bottoms' },
  { id: 'sportswear', label: 'Sportswear' },
  { id: 'accessories', label: 'Accessories' },
  { id: 'sleepwear', label: 'Sleepwear' },
  { id: 'dresses', label: 'Dresses' },
];

export function Catalog3DMockupModal({
  locale = 'en',
  open,
  initialGarment,
  initialColor = 'black',
  initialToneHex,
  initialSize = 'M',
  priceOverrides,
  onClose,
  onSelectForStudio,
}: Catalog3DMockupModalProps) {
  const tr = phrasesFor(locale);
  const [category, setCategory] = useState<GarmentCategory>('all');
  const [search, setSearch] = useState('');
  const [selectedHex, setSelectedHex] = useState<string>(
    initialToneHex || (initialColor === 'white' ? '#F3F2EC' : '#15161A'),
  );
  const [selectedSize, setSelectedSize] = useState<GarmentSize>(initialSize);
  const [globalSide, setGlobalSide] = useState<'front' | 'back'>('front');
  const [cardSides, setCardSides] = useState<Partial<Record<GarmentType, 'front' | 'back'>>>({});
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [detailItem, setDetailItem] = useState<GarmentMeta | null>(null);
  const [favorites, setFavorites] = useState<Set<string>>(() => {
    try {
      const raw = localStorage.getItem(FAVORITES_KEY);
      if (!raw) return new Set();
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? new Set(parsed.filter((x) => typeof x === 'string')) : new Set();
    } catch {
      return new Set();
    }
  });

  useEffect(() => {
    if (!open) return;
    setSelectedHex(initialToneHex || (initialColor === 'white' ? '#F3F2EC' : '#15161A'));
    setSelectedSize(initialSize);
  }, [open, initialColor, initialToneHex, initialSize]);

  useEffect(() => {
    try {
      localStorage.setItem(FAVORITES_KEY, JSON.stringify([...favorites]));
    } catch {
      // ignore storage quota errors
    }
  }, [favorites]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: GARMENT_CATALOG.length };
    for (const item of GARMENT_CATALOG) {
      counts[item.category] = (counts[item.category] ?? 0) + 1;
    }
    return counts;
  }, []);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return GARMENT_CATALOG.filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      if (favoritesOnly && !favorites.has(item.id)) return false;
      if (!q) return true;
      return (
        item.label.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.fabricSpec.toLowerCase().includes(q)
      );
    });
  }, [category, search, favoritesOnly, favorites]);

  const activePreset = useMemo(
    () => GARMENT_COLOR_PRESETS.find((p) => p.hex.toLowerCase() === selectedHex.toLowerCase()),
    [selectedHex],
  );

  const toggleFavorite = (id: string) => {
    setFavorites((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleLaunch = (item: GarmentMeta, side: 'front' | 'back') => {
    const edition = resolveEditionForToneHex(selectedHex);
    onSelectForStudio({
      garment: item.id,
      color: edition,
      fabricToneHex: selectedHex,
      size: selectedSize,
      side,
    });
    onClose();
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-950/75 p-2 sm:p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label={tr('3D Clothing Mockup Collection')}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-[94vh] w-full max-w-[1380px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0B1130] px-4 py-3.5 text-white sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2563EB] shadow-lg shadow-blue-600/30">
              <Box className="h-5 w-5 text-white" />
            </div>
            <div>
              <h2 className="text-base font-bold tracking-tight sm:text-lg">
                {tr('3D Clothing Mockup Collection')}
              </h2>
              <p className="text-[11px] text-slate-300 sm:text-xs">
                {GARMENT_CATALOG.length} {tr('blank unbranded 3D models · Separate Front & Back views · Real-time color sync')}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {/* Global Front / Back toggle */}
            <div className="inline-flex rounded-xl border border-white/15 bg-white/10 p-0.5">
              <button
                type="button"
                onClick={() => {
                  setGlobalSide('front');
                  setCardSides({});
                }}
                className={`rounded-lg px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider transition ${
                  globalSide === 'front'
                    ? 'bg-[#2563EB] text-white shadow'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {tr('All Front')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setGlobalSide('back');
                  setCardSides({});
                }}
                className={`rounded-lg px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider transition ${
                  globalSide === 'back'
                    ? 'bg-[#2563EB] text-white shadow'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {tr('All Back')}
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={tr('Close 3D Catalog')}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white transition hover:bg-white/20"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Filters bar */}
        <div className="flex flex-col gap-3 border-b border-slate-200 bg-slate-50/90 px-4 py-3 sm:px-6">
          {/* Top row: Search + Favorites + Size */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={tr('Search hoodies, denim, jerseys, caps, backpacks, robes...')}
                className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
              />
            </div>

            <button
              type="button"
              onClick={() => setFavoritesOnly((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                favoritesOnly
                  ? 'border-rose-500 bg-rose-50 text-rose-700'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
              }`}
            >
              <Heart className={`h-3.5 w-3.5 ${favoritesOnly ? 'fill-rose-500 text-rose-500' : ''}`} />
              {tr('Saved')} ({favorites.size})
            </button>

            {/* Size selector */}
            <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1">
              <span className="pl-2 pr-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                {tr('Size')}
              </span>
              {APPAREL_SIZES.map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setSelectedSize(sz)}
                  className={`rounded-lg px-2 py-1 text-[11px] font-bold transition ${
                    selectedSize === sz
                      ? 'bg-[#0B1130] text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {sz}
                </button>
              ))}
            </div>
          </div>

          {/* Color swatches row (11 named colors + custom picker) */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              {tr('Color')}:
            </span>
            {GARMENT_COLOR_PRESETS.map((preset) => {
              const isActive = preset.hex.toLowerCase() === selectedHex.toLowerCase();
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setSelectedHex(preset.hex)}
                  title={tr(preset.label)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-1 text-[11px] font-semibold transition ${
                    isActive
                      ? 'border-[#2563EB] bg-blue-50 text-[#0B1130] ring-2 ring-[#2563EB]/25'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                  }`}
                >
                  <span
                    className="h-3.5 w-3.5 rounded-full border border-slate-300"
                    style={{ backgroundColor: preset.hex }}
                  />
                  <span className="hidden sm:inline">{tr(preset.label)}</span>
                </button>
              );
            })}
            <label
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-[#2563EB]"
              title={tr('Custom color')}
            >
              <input
                type="color"
                value={/^#[0-9a-fA-F]{6}$/.test(selectedHex) ? selectedHex : '#2563EB'}
                onChange={(e) => setSelectedHex(e.target.value)}
                className="h-4 w-4 cursor-pointer rounded border-0 bg-transparent p-0"
              />
              {tr('Custom')}
            </label>
            <span className="ml-auto text-[11px] font-semibold text-slate-500">
              {tr('Showing')} {filteredItems.length} · {activePreset?.label ?? selectedHex.toUpperCase()}
            </span>
          </div>

          {/* Category Tabs */}
          <div className="flex gap-1.5 overflow-x-auto pb-0.5">
            {CATEGORY_TABS.map((tab) => {
              const active = category === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategory(tab.id)}
                  className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                    active
                      ? 'bg-[#2563EB] text-white shadow-sm'
                      : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {tr(tab.label)} ({categoryCounts[tab.id] ?? 0})
                </button>
              );
            })}
          </div>
        </div>

        {/* Product Grid */}
        <div className="flex-1 overflow-y-auto bg-white p-4 sm:p-6">
          {filteredItems.length === 0 ? (
            <div className="flex h-64 flex-col items-center justify-center gap-3 text-center">
              <p className="text-sm font-semibold text-slate-700">
                {tr('No garments match your current filter.')}
              </p>
              <button
                type="button"
                onClick={() => {
                  setCategory('all');
                  setSearch('');
                  setFavoritesOnly(false);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B1130] px-4 py-2 text-xs font-bold text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" /> {tr('Reset Filters')}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {filteredItems.map((item) => {
                const side = cardSides[item.id] ?? globalSide;
                const isFav = favorites.has(item.id);
                const isCurrent = initialGarment === item.id;
                const hasPhoto = hasFrontBackPhotoMockup(item.id);
                const edition = resolveEditionForToneHex(selectedHex);
                return (
                  <article
                    key={item.id}
                    className={`group flex flex-col overflow-hidden rounded-2xl border bg-white transition hover:shadow-lg ${
                      isCurrent ? 'border-[#2563EB] ring-2 ring-[#2563EB]/20' : 'border-slate-200'
                    }`}
                  >
                    {/* Preview canvas */}
                    <div className="relative aspect-square overflow-hidden bg-white p-3">
                      <ClothProductThumbnail
                        garment={item.id}
                        color={edition}
                        toneHex={selectedHex}
                        side={side}
                        preferStudioWhite
                        alt={tr('{v} — {side} 3D view', { v: localizeGarmentLabel(item.id, locale, item.label), side: localizeSideLabel(side, locale) })}
                        className="h-full w-full rounded-xl object-contain transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                      {/* Top-left badges */}
                      <div className="absolute left-3 top-3 flex items-center gap-1.5">
                        <span className="rounded-lg bg-[#0B1130]/90 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                          {localizeSideLabel(side, locale)}
                        </span>
                        <span className="rounded-lg bg-slate-100/95 px-2 py-0.5 text-[10px] font-semibold text-slate-700 ring-1 ring-slate-200">
                          {hasPhoto ? tr('Studio + 3D') : tr('3D Model')}
                        </span>
                      </div>
                      {/* Favorite heart */}
                      <button
                        type="button"
                        onClick={() => toggleFavorite(item.id)}
                        aria-label={tr(isFav ? 'Remove {v} from saved' : 'Save {v}', {
                          v: localizeGarmentLabel(item.id, locale, item.label),
                        })}
                        className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-white/95 shadow-sm ring-1 ring-slate-200 transition hover:scale-105"
                      >
                        <Heart
                          className={`h-4 w-4 ${isFav ? 'fill-rose-500 text-rose-500' : 'text-slate-500'}`}
                        />
                      </button>
                      {/* Per-card Front / Back switch */}
                      <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 rounded-lg border border-slate-200 bg-white/95 p-0.5 shadow-sm">
                        <button
                          type="button"
                          onClick={() => setCardSides((prev) => ({ ...prev, [item.id]: 'front' }))}
                          className={`rounded-md px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider transition ${
                            side === 'front' ? 'bg-[#0B1130] text-white' : 'text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          {tr('Front')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setCardSides((prev) => ({ ...prev, [item.id]: 'back' }))}
                          className={`rounded-md px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider transition ${
                            side === 'back' ? 'bg-[#0B1130] text-white' : 'text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          {tr('Back')}
                        </button>
                      </div>
                    </div>

                    {/* Metadata */}
                    <div className="flex flex-1 flex-col border-t border-slate-100 p-3.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-wider text-[#2563EB]">
                            {tr(item.category.charAt(0).toUpperCase() + item.category.slice(1))}
                          </p>
                          <h3 className="text-sm font-bold text-slate-900">
                            {localizeGarmentLabel(item.id, locale, item.label)}
                          </h3>
                        </div>
                        <div className="shrink-0 text-right">
                          {(() => {
                            const ov = priceOverrides?.[item.id];
                            const livePrice = ov ? ov.price : item.price;
                            const prevPrice = ov?.previousPrice;
                            const hasDisc = typeof prevPrice === 'number' && prevPrice > livePrice;
                            const pct = hasDisc ? Math.round(((prevPrice - livePrice) / prevPrice) * 100) : 0;
                            return (
                              <div className="flex flex-col items-end">
                                <div className="flex items-baseline gap-1">
                                  <span className="text-sm font-extrabold text-[#0B1130]">
                                    ${livePrice.toFixed(livePrice % 1 === 0 ? 0 : 2)}
                                  </span>
                                  {hasDisc && (
                                    <span className="text-[11px] text-slate-400 line-through">
                                      ${prevPrice.toFixed(prevPrice % 1 === 0 ? 0 : 2)}
                                    </span>
                                  )}
                                </div>
                                {hasDisc && (
                                  <span className="rounded bg-[#2563EB] px-1.5 py-0.5 text-[9.5px] font-bold text-white">
                                    −{pct}%{ov?.dealLabel ? ` · ${ov.dealLabel}` : ''}
                                  </span>
                                )}
                              </div>
                            );
                          })()}
                        </div>
                      </div>
                      <p className="mt-1.5 line-clamp-2 text-xs text-slate-500">
                        {item.description}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px] font-medium text-slate-500">
                        <span className="rounded bg-slate-100 px-1.5 py-0.5">{item.fabricSpec}</span>
                        <span className="rounded bg-slate-100 px-1.5 py-0.5">{selectedSize}</span>
                      </div>
                      <div className="mt-auto flex gap-2 pt-3">
                        <button
                          type="button"
                          onClick={() => handleLaunch(item, side)}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#2563EB] px-3 py-2 text-xs font-bold text-white transition hover:bg-[#1D4ED8]"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          {tr('Customize in 3D')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDetailItem(item)}
                          className="rounded-xl border border-slate-200 px-2.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                        >
                          {tr('Views')}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Dedicated Front & Back Dual Spec Modal */}
      {detailItem && (
        <div
          className="fixed inset-0 z-[105] flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDetailItem(null);
          }}
        >
          <div className="w-full max-w-3xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between bg-[#0B1130] px-5 py-3.5 text-white">
              <div>
                <h3 className="text-base font-bold">{localizeGarmentLabel(detailItem.id, locale, detailItem.label)} — {tr('Front & Back')}</h3>
                <p className="text-xs text-slate-300">
                  {detailItem.fabricSpec} · {tr('Blank unbranded mockup')} · {activePreset ? tr(activePreset.label) : selectedHex.toUpperCase()}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailItem(null)}
                aria-label={tr('Close detail preview')}
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 hover:bg-white/20"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
              {(['front', 'back'] as const).map((viewSide) => (
                <div
                  key={viewSide}
                  className="overflow-hidden rounded-xl border border-slate-200 bg-white"
                >
                  <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-3 py-1.5">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#0B1130]">
                      {viewSide === 'front' ? tr('Front View') : tr('Back View')}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700">
                      <Check className="h-3 w-3" /> {tr('Blank Ready')}
                    </span>
                  </div>
                  <div className="aspect-square p-4">
                    <ClothProductThumbnail
                      garment={detailItem.id}
                      color={resolveEditionForToneHex(selectedHex)}
                      toneHex={selectedHex}
                      side={viewSide}
                      preferStudioWhite
                      className="h-full w-full rounded-lg object-contain"
                    />
                  </div>
                </div>
              ))}
            </div>
            <div className="space-y-2 border-t border-slate-100 bg-slate-50 px-5 py-4">
              <p className="text-sm text-slate-700">{detailItem.description}</p>
              <p className="text-xs text-slate-500">
                <strong className="text-slate-700">{tr('Fit')}:</strong> {detailItem.fitGuide}
              </p>
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                {(() => {
                  const ov = priceOverrides?.[detailItem.id];
                  const livePrice = ov ? ov.price : detailItem.price;
                  const prevPrice = ov?.previousPrice;
                  const hasDisc = typeof prevPrice === 'number' && prevPrice > livePrice;
                  return (
                    <div className="flex items-baseline gap-2">
                      <span className="text-lg font-extrabold text-[#0B1130]">
                        ${livePrice.toFixed(livePrice % 1 === 0 ? 0 : 2)} · {tr('Size')} {selectedSize}
                      </span>
                      {hasDisc && (
                        <span className="text-sm text-slate-400 line-through">
                          ${prevPrice.toFixed(prevPrice % 1 === 0 ? 0 : 2)}
                        </span>
                      )}
                    </div>
                  );
                })()}
                <button
                  type="button"
                  onClick={() => {
                    const chosen = detailItem;
                    setDetailItem(null);
                    handleLaunch(chosen, 'front');
                  }}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#2563EB] px-5 py-2.5 text-xs font-bold text-white shadow hover:bg-[#1D4ED8]"
                >
                  <Sparkles className="h-4 w-4" />
                  {tr('Open Interactive 3D Studio')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
