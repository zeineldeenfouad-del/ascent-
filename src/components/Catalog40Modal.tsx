import { useEffect, useMemo, useState } from 'react';
import { Download, Search, Sparkles, X } from 'lucide-react';
import {
  ALL_CATALOG_SPECS,
  GRAPHIC_DESIGNS,
  exportCatalogPngDataUrl,
  getDesignPreviewUrl,
  padDesignNumber,
  subscribeDesignImagesReady,
  type DesignCollection,
  type UnifiedCatalogSpec,
} from '../data/designs';
import type { GarmentColor } from '../types/studio';
import { phrasesFor } from '../lib/uiPhrases';
import type { LocaleCode } from '../types/marketplace';

interface Catalog40ModalProps {
  locale?: LocaleCode;
  open: boolean;
  currentColor: GarmentColor;
  activeDesignId?: string | null;
  onClose: () => void;
  onApplyDesign: (spec: UnifiedCatalogSpec, editionColor: GarmentColor) => void;
}

type BackdropMode = 'white' | 'transparent' | 'black';

const COLLECTION_TABS: { id: DesignCollection; label: string }[] = [
  { id: 'all', label: 'All 173 Prints' },
  { id: 'men', label: 'Archive 01–20' },
  { id: 'women', label: 'Atelier 21–40' },
  { id: 'drop', label: 'Drop + Photo (#41–50, #151–153)' },
  { id: 'street51', label: 'Street 51–75' },
  { id: 'cyber76', label: 'Cyber 76–100' },
  { id: 'botanical101', label: 'Flora 101–125' },
  { id: 'heritage126', label: 'Heritage 126–150' },
  { id: 'chrome154', label: 'Chrome & Crests 154–173' },
];

export function Catalog40Modal({
  locale = 'en',
  open,
  currentColor,
  activeDesignId,
  onClose,
  onApplyDesign,
}: Catalog40ModalProps) {
  const tr = phrasesFor(locale);
  const [collectionTab, setCollectionTab] = useState<DesignCollection>('all');
  const [backdrop, setBackdrop] = useState<BackdropMode>('transparent');
  const [searchQuery, setSearchQuery] = useState('');
  const [imgVersion, setImgVersion] = useState(0);

  useEffect(() => {
    if (!open) return;
    return subscribeDesignImagesReady(() => setImgVersion((v) => v + 1));
  }, [open]);

  const inkEdition: GarmentColor = backdrop === 'black' ? 'black' : 'white';

  const visibleSpecs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase().replace(/^#/, '');
    return ALL_CATALOG_SPECS.filter((spec) => {
      if (collectionTab !== 'all' && spec.collection !== collectionTab) return false;
      if (!q) return true;
      const numStr = padDesignNumber(spec.number);
      return (
        spec.name.toLowerCase().includes(q) ||
        spec.styleTitle.toLowerCase().includes(q) ||
        spec.category.toLowerCase().includes(q) ||
        numStr.includes(q) ||
        String(spec.number) === q
      );
    });
  }, [collectionTab, searchQuery]);

  if (!open) return null;

  const handleDownloadPng = (spec: UnifiedCatalogSpec) => {
    const pngUrl = exportCatalogPngDataUrl(spec, inkEdition);
    if (!pngUrl) return;
    const link = document.createElement('a');
    link.href = pngUrl;
    link.download = `ascent-${padDesignNumber(spec.number)}-${spec.slug}-${inkEdition}.png`;
    link.click();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={tr('ASCENT 173 Studio Illustration Catalog')}
      className="fixed inset-0 z-50 bg-[#060A1F]/97 flex flex-col"
    >
      {/* Top Editorial Gallery Bar */}
      <header className="shrink-0 border-b border-[#232E66] bg-[#060A1F] px-4 sm:px-8 py-4">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-[#C084FC] font-mono-tabular">
              <span>{tr('ASCENT 173 STUDIO ARTWORK VAULT')}</span>
              <span aria-hidden="true">·</span>
              <span>{tr('#01–#173 ZERO-BACKGROUND CUTOUTS')}</span>
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#F3F1FF] mt-0.5">
              {tr('173 Original Apparel Graphics')}
            </h2>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden md:inline text-xs text-[#A7B0D6]">
              {tr('Auto-isolated DTF plates · Transparent PNG ready')}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label={tr('Close catalog')}
              className="min-h-[42px] px-3.5 rounded-xl border border-[#232E66] bg-[#0B1130] text-[#F3F1FF] hover:border-[#A855F7] inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span>{tr('Close')}</span>
            </button>
          </div>
        </div>

        {/* Filter Controls Row */}
        <div className="max-w-7xl mx-auto mt-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Collection Filter Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {COLLECTION_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCollectionTab(tab.id)}
                className={`px-3 min-h-[40px] text-xs font-semibold rounded-xl border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  collectionTab === tab.id
                    ? 'bg-[#9333EA] text-white border-[#C084FC]/60'
                    : 'bg-[#0B1130] text-[#A7B0D6] border-[#232E66] hover:text-[#F3F1FF] hover:border-[#A855F7]'
                }`}
              >
                {tr(tab.label)}
              </button>
            ))}
          </div>

          {/* Search & Sheet Backdrop Selector */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 sm:w-56 min-w-[180px]">
              <Search className="w-3.5 h-3.5 text-[#A7B0D6] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={tr('Search #number, name or theme...')}
                className="w-full min-h-[40px] pl-8 pr-3 text-xs bg-[#0B1130] text-[#F3F1FF] border border-[#232E66] rounded-xl focus:outline-none focus:border-[#A855F7]"
              />
            </div>

            <div
              className="flex items-center p-1 bg-[#0B1130] border border-[#232E66] rounded-xl"
              role="group"
              aria-label={tr('Artwork sheet backdrop')}
            >
              {(
                [
                  { id: 'transparent', label: 'Cutout Alpha' },
                  { id: 'white', label: 'Light Cloth' },
                  { id: 'black', label: 'Dark Cloth' },
                ] as { id: BackdropMode; label: string }[]
              ).map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setBackdrop(mode.id)}
                  className={`px-2.5 min-h-[32px] text-[11px] font-semibold rounded-lg whitespace-nowrap cursor-pointer transition-colors ${
                    backdrop === mode.id
                      ? 'bg-[#C084FC] text-[#060A1F]'
                      : 'text-[#A7B0D6] hover:text-[#F3F1FF]'
                  }`}
                >
                  {tr(mode.label)}
                </button>
              ))}
            </div>
          </div>
        </div>
      </header>

      {/* Gallery Grid */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-6 sm:py-8">
        <div className="max-w-7xl mx-auto">
          {visibleSpecs.length === 0 ? (
            <div className="py-20 text-center text-sm text-[#A7B0D6]">
              {tr('No designs match “{q}”. Clear search to view all 173 graphics.', { q: searchQuery })}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {visibleSpecs.map((spec) => {
                const numStr = padDesignNumber(spec.number);
                const designEntry = GRAPHIC_DESIGNS.find(
                  (d) => d.id === `ascent-${numStr}-${inkEdition}`,
                );
                const previewUrl = designEntry
                  ? getDesignPreviewUrl(designEntry, inkEdition, 240)
                  : '';
                void imgVersion;

                const isActive =
                  activeDesignId === `ascent-${numStr}-black` ||
                  activeDesignId === `ascent-${numStr}-white`;

                const plateBgClass =
                  backdrop === 'black'
                    ? 'bg-[#090F2D]'
                    : backdrop === 'white'
                      ? 'bg-[#F7F6F1]'
                      : 'checkerboard-alpha';

                return (
                  <article
                    key={spec.number}
                    className={`rounded-2xl border bg-[#0B1130] overflow-hidden flex flex-col transition-transform duration-150 hover:-translate-y-0.5 ${
                      isActive ? 'border-[#A855F7] ring-1 ring-[#A855F7]/45' : 'border-[#232E66]'
                    }`}
                  >
                    <div className={`aspect-square w-full p-4 flex items-center justify-center ${plateBgClass}`}>
                      {previewUrl ? (
                        <img
                          src={previewUrl}
                          alt={tr('Design {n}: {v}', { n: numStr, v: `${spec.name} — ${spec.styleTitle}` })}
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          className="w-full h-full object-contain"
                        />
                      ) : (
                        <div className="w-full h-full rounded-xl bg-gradient-to-br from-[#121A44] to-[#060A1F]" />
                      )}
                    </div>

                    <div className="p-4 flex-1 flex flex-col justify-between gap-3 border-t border-[#232E66]">
                      <div>
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-mono-tabular text-lg font-bold leading-none text-[#C084FC]">
                            #{numStr}
                          </span>
                          <div className="flex items-center gap-1.5 text-[11px] font-mono-tabular text-[#A7B0D6]">
                            <span className="capitalize">{tr(spec.category.charAt(0).toUpperCase() + spec.category.slice(1))}</span>
                            <span aria-hidden="true">·</span>
                            <span className="capitalize">{spec.finish}</span>
                          </div>
                        </div>
                        <h3 className="font-display text-base font-semibold text-[#F3F1FF] mt-1.5">
                          {spec.name}
                        </h3>
                        <p className="text-xs text-[#A7B0D6] mt-0.5">{spec.styleTitle}</p>
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() =>
                            onApplyDesign(
                              spec,
                              backdrop === 'transparent' ? currentColor : inkEdition,
                            )
                          }
                          className="flex-1 min-h-[40px] px-3 text-xs font-semibold bg-[#9333EA] text-white rounded-lg hover:bg-[#A855F7] transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>{tr('Apply to 3D')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadPng(spec)}
                          title={tr('Download #{n} {v} transparent PNG', { n: numStr, v: spec.name })}
                          aria-label={tr('Download #{n} {v} transparent PNG', { n: numStr, v: spec.name })}
                          className="min-h-[40px] min-w-[40px] px-2.5 text-xs font-medium text-[#F3F1FF] bg-[#060A1F] border border-[#232E66] rounded-lg hover:border-[#A855F7] inline-flex items-center justify-center cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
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
    </div>
  );
}
