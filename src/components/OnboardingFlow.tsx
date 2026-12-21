import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Layers,
  Ruler,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import lookbookAtelierHeroImg from '../assets/images/atelier_cloth_hero_1796991615235.jpg';
import {
  GRAPHIC_DESIGNS,
  getDesignPreviewUrl,
  padDesignNumber,
  subscribeDesignImagesReady,
} from '../data/designs';
import { hasPhotoClothMockup } from '../data/photoClothAssets';
import {
  APP_OWNER_EMAIL,
  formatSideLabel,
  GARMENT_CATALOG,
  GARMENT_COLOR_PRESETS,
  getGarmentMeta,
  getToneLabel,
  isJerseyOnlyGarment,
  SIZE_SPECS,
  type GarmentCategory,
  type GarmentColor,
  type GarmentSize,
  type GarmentType,
  type UserAccount,
} from '../types/studio';
import { ClothProductThumbnail } from './ClothProductThumbnail';

export type OnboardingStep = 1 | 2;

interface OnboardingFlowProps {
  step: OnboardingStep;
  garment: GarmentType;
  color: GarmentColor;
  fabricToneHex?: string;
  size: GarmentSize;
  account: UserAccount | null;
  onSelectGarment: (g: GarmentType) => void;
  onSelectColor: (c: GarmentColor, fabricToneHex?: string) => void;
  onSelectSize: (s: GarmentSize) => void;
  onOpenSizeGuide: () => void;
  onSetStep: (s: OnboardingStep) => void;
  onEnterStudio: () => void;
  onOpenCatalog: () => void;
  onOpenAccountModal: (options?: {
    mode?: 'register' | 'login';
    prefillEmail?: string;
    tab?: 'inbox' | 'orders' | 'owner' | 'profile';
  }) => void;
}

const CLOTH_CATEGORY_TABS: { id: GarmentCategory; label: string }[] = [
  { id: 'all', label: 'All Clothes (65)' },
  { id: 'tops', label: 'Tops (16)' },
  { id: 'outerwear', label: 'Outerwear (11)' },
  { id: 'bottoms', label: 'Bottoms (15)' },
  { id: 'sportswear', label: 'Sportswear (9)' },
  { id: 'accessories', label: 'Accessories (8)' },
  { id: 'sleepwear', label: 'Sleepwear (5)' },
  { id: 'dresses', label: 'Dresses (1)' },
];

const CATEGORY_LABELS: Record<Exclude<GarmentCategory, 'all'>, string> = {
  tops: 'Tops',
  outerwear: 'Outerwear',
  bottoms: 'Bottoms',
  sportswear: 'Sportswear',
  accessories: 'Accessories',
  sleepwear: 'Sleepwear',
  dresses: 'Dresses',
};

const UNIFIED_ARTWORK_SAMPLES = [
  { num: 3, alt: '03 Crowned Lion Crest artwork' },
  { num: 55, alt: '55 Kinetic Tiger artwork' },
  { num: 82, alt: '82 Neural Lotus artwork' },
  { num: 132, alt: '132 Obsidian Sun Dial artwork' },
];

export function OnboardingFlow({
  step,
  garment,
  color,
  fabricToneHex,
  size,
  account,
  onSelectGarment,
  onSelectColor,
  onSelectSize,
  onOpenSizeGuide,
  onSetStep,
  onEnterStudio,
  onOpenCatalog,
  onOpenAccountModal,
}: OnboardingFlowProps) {
  const [activeCategory, setActiveCategory] = useState<GarmentCategory>('all');
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [, setLookbookTick] = useState(0);

  useEffect(() => {
    const unsub = subscribeDesignImagesReady(() => setLookbookTick((n) => n + 1));
    return unsub;
  }, []);

  const selectedMeta = getGarmentMeta(garment);
  const isAppOwner = account?.email.toLowerCase() === APP_OWNER_EMAIL;

  const visibleGarments =
    activeCategory === 'all'
      ? GARMENT_CATALOG
      : GARMENT_CATALOG.filter((item) => item.category === activeCategory);

  const handleOpenGarment = (id: GarmentType) => {
    onSelectGarment(id);
    onSetStep(2);
  };

  return (
    <div className="min-h-screen w-full bg-[#060A1F] text-[#F3F1FF] flex flex-col">
      {/* 3-Zone Architectural Header */}
      <header className="w-full border-b border-[#232E66] bg-[#060A1F]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4">
          <span className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#F3F1FF] whitespace-nowrap shrink-0">
            Ascent Shop
          </span>

          <nav
            aria-label="Catalog navigation"
            className="hidden md:flex items-center gap-6 text-sm text-[#A7B0D6]"
          >
            <button
              type="button"
              onClick={() => onSetStep(1)}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                step === 1 ? 'text-[#C084FC] font-semibold' : 'hover:text-[#F3F1FF]'
              }`}
            >
              01. Clothes Catalog
            </button>
            <button
              type="button"
              onClick={() => onSetStep(2)}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                step === 2 ? 'text-[#C084FC] font-semibold' : 'hover:text-[#F3F1FF]'
              }`}
            >
              02. {selectedMeta.label} Details
            </button>
            <button
              type="button"
              onClick={onOpenCatalog}
              className="whitespace-nowrap shrink-0 hover:text-[#C084FC] transition-colors cursor-pointer"
            >
              01–173 Prints
            </button>
            <button
              type="button"
              onClick={() =>
                onOpenAccountModal({
                  mode: account ? undefined : 'register',
                  tab: isAppOwner ? 'owner' : 'orders',
                })
              }
              className="whitespace-nowrap shrink-0 hover:text-[#F3F1FF] transition-colors cursor-pointer inline-flex items-center gap-1.5"
            >
              <UserCheck className="w-3.5 h-3.5 text-[#A855F7]" />
              {account
                ? isAppOwner
                  ? 'Owner Orders'
                  : account.displayName
                : 'Account'}
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                onOpenAccountModal({
                  mode: account ? undefined : 'register',
                  tab: isAppOwner ? 'owner' : 'orders',
                })
              }
              className="md:hidden px-3 py-2 min-h-[40px] text-xs font-semibold text-[#F3F1FF] bg-[#0B1130] border border-[#232E66] hover:border-[#A855F7] rounded-lg inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <UserCheck className="w-3.5 h-3.5 text-[#C084FC]" />
              {account ? (isAppOwner ? 'Owner' : 'Account') : 'Account'}
            </button>

            <button
              type="button"
              onClick={onEnterStudio}
              className="px-4 py-2 min-h-[40px] text-xs font-semibold bg-[#9333EA] hover:bg-[#A855F7] text-white border border-[#C084FC]/40 shadow-[0_0_20px_rgba(168,85,247,0.35)] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Open 3D Studio
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {step === 1 ? (
          <div className="space-y-8">
            {/* Editorial Navy & Purple Neon Banner */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-7 space-y-4">
                <p className="text-xs font-mono-tabular tracking-[0.18em] uppercase text-[#C084FC]">
                  Ascent Clothing Atelier · 25 Silhouettes · 173 Graphics
                </p>
                <h1
                  className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[#F3F1FF] leading-[1.05]"
                  style={{ textWrap: 'balance' }}
                >
                  Open Any Cloth. Customize It in Neon 3D.
                </h1>
                <p className="text-sm sm:text-base text-[#A7B0D6] max-w-2xl leading-relaxed">
                  Explore twenty-five tailored apparel silhouettes across tops, outerwear, bottoms,
                  and dresses. Select any garment below to read its fabric construction and fit guide,
                  then sculpt graphics or custom team kits in real-time WebGL.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={onEnterStudio}
                    className="px-5 py-3 min-h-[44px] text-sm font-semibold bg-[#9333EA] hover:bg-[#A855F7] text-white border border-[#C084FC]/40 shadow-[0_0_24px_rgba(168,85,247,0.35)] rounded-xl inline-flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <span>Launch 3D Studio</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={onOpenCatalog}
                    className="px-5 py-3 min-h-[44px] text-sm font-semibold bg-[#0B1130] hover:border-[#A855F7] text-[#F3F1FF] border border-[#232E66] rounded-xl transition-colors cursor-pointer"
                  >
                    Browse 173 Prints
                  </button>
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className="relative rounded-2xl overflow-hidden border border-[#232E66] bg-[#0B1130] h-48 sm:h-56 shadow-[0_0_32px_rgba(126,34,206,0.18)]">
                  {!heroImgFailed ? (
                    <img
                      src={lookbookAtelierHeroImg}
                      alt="Ascent Shop luxury apparel showcase"
                      referrerPolicy="no-referrer"
                      onError={() => setHeroImgFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-[#121A44] via-[#0B1130] to-[#060A1F]" />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#060A1F]/90 via-transparent to-transparent" />
                  <div className="absolute bottom-3 left-4 right-4 flex items-baseline justify-between text-xs border-t border-[#C084FC]/20 pt-2.5">
                    <span className="font-editorial italic text-base text-[#F3F1FF]">
                      25 Custom Garments · Direct Press Editor
                    </span>
                    <span className="font-mono-tabular text-[#C084FC]">#01–#173</span>
                  </div>
                </div>
              </div>
            </section>

            {/* Clothes-Only Category Tabs + Grid */}
            <section aria-labelledby="clothes-catalog-heading" className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-[#232E66]">
                <div>
                  <h2
                    id="clothes-catalog-heading"
                    className="font-display text-lg sm:text-xl font-semibold text-[#F3F1FF]"
                  >
                    Select a Garment to Inspect &amp; Customize
                  </h2>
                  <p className="text-xs text-[#A7B0D6]">
                    Click any piece to open its description, fabric weight, and fit specification
                  </p>
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  {CLOTH_CATEGORY_TABS.map((tab) => {
                    const active = activeCategory === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveCategory(tab.id)}
                        className={`px-3 min-h-[38px] text-xs font-semibold rounded-xl border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#9333EA] text-white border-[#C084FC]/60 shadow-[0_0_16px_rgba(168,85,247,0.3)]'
                            : 'bg-[#0B1130] text-[#A7B0D6] border-[#232E66] hover:text-[#F3F1FF] hover:border-[#A855F7]/60'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {visibleGarments.map((item) => {
                  const isSelected = garment === item.id;
                  const hasPhoto = hasPhotoClothMockup(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleOpenGarment(item.id)}
                      className={`group text-left rounded-2xl border p-4 flex flex-col justify-between gap-3 transition-all cursor-pointer hover:-translate-y-0.5 ${
                        isSelected
                          ? 'bg-[#121A44] border-[#A855F7] shadow-[0_0_24px_rgba(168,85,247,0.25)]'
                          : 'bg-[#0B1130] border-[#232E66] hover:border-[#A855F7]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div
                          className={`w-16 h-16 rounded-xl border border-[#232E66] flex items-center justify-center overflow-hidden shrink-0 ${
                            hasPhoto ? 'bg-[#192358]' : 'bg-[#060A1F] text-[#C084FC]'
                          }`}
                        >
                          <ClothProductThumbnail
                            garment={item.id}
                            color={color}
                            className="w-full h-full object-cover"
                            iconClassName="w-9 h-9 text-[#C084FC]"
                          />
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-baseline justify-between gap-2">
                            <h3 className="font-display text-base font-bold text-[#F3F1FF] truncate">
                              {item.label}
                            </h3>
                            <span className="font-mono-tabular text-sm font-bold text-[#C084FC] shrink-0">
                              ${item.price}
                            </span>
                          </div>
                          <p className="text-xs text-[#A7B0D6] truncate mt-0.5">
                            {item.subtitle}
                          </p>
                          <p className="text-[11px] font-mono-tabular text-[#8D98C8] mt-1">
                            {CATEGORY_LABELS[item.category]} · {item.printableSides.length} Zones
                          </p>
                          {isJerseyOnlyGarment(item.id) && (
                            <span className="inline-block mt-1.5 px-2 py-0.5 text-[10px] font-mono-tabular uppercase tracking-wide rounded border border-[#A855F7]/50 bg-[#121A44] text-[#E9D5FF]">
                              Name · Number · Club/Country Only
                            </span>
                          )}
                        </div>
                      </div>

                      <p className="text-xs text-[#A7B0D6] leading-relaxed line-clamp-2">
                        {item.description}
                      </p>

                      <div className="pt-2 border-t border-[#232E66] flex items-center justify-between text-xs font-semibold">
                        <span className="text-[#C084FC] group-hover:text-[#F3F1FF] transition-colors">
                          Open Description &amp; Customize
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 text-[#C084FC] transition-transform group-hover:translate-x-0.5" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        ) : (
          /* STEP 02: OPENED CLOTH DESCRIPTION + EDITION FINISH */
          <section aria-labelledby="step-color-heading" className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 sm:gap-4">
                <button
                  type="button"
                  onClick={() => onSetStep(1)}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-lg bg-[#0B1130] border border-[#232E66] hover:border-[#A855F7] text-xs font-semibold text-[#F3F1FF] cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5 text-[#C084FC]" />
                  Back to Clothes
                </button>
                <h2
                  id="step-color-heading"
                  className="font-display text-xl sm:text-2xl font-semibold text-[#F3F1FF]"
                >
                  {selectedMeta.label} · Description &amp; Fit Specifications
                </h2>
              </div>
              <span className="text-xs font-mono-tabular text-[#C084FC]">
                {CATEGORY_LABELS[selectedMeta.category]} · ${selectedMeta.price} Base
              </span>
            </div>

            {/* Opened Garment Description Card */}
            <div
              data-testid="opened-cloth-description"
              className="rounded-2xl border border-[#232E66] bg-[#0B1130] p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center shadow-[0_0_32px_rgba(126,34,206,0.16)]"
            >
              <div className="lg:col-span-4 flex items-center gap-4">
                <div
                  className={`w-24 h-24 sm:w-28 sm:h-28 rounded-2xl border border-[#A855F7]/50 flex items-center justify-center overflow-hidden shrink-0 ${
                    hasPhotoClothMockup(selectedMeta.id)
                      ? 'bg-[#192358]'
                      : 'bg-[#060A1F] text-[#C084FC]'
                  }`}
                >
                  <ClothProductThumbnail
                    garment={selectedMeta.id}
                    color={color}
                    className="w-full h-full object-cover"
                    iconClassName="w-14 h-14 text-[#C084FC]"
                  />
                </div>
                <div className="min-w-0 space-y-1">
                  <p className="text-[11px] font-mono-tabular uppercase tracking-wider text-[#C084FC]">
                    {CATEGORY_LABELS[selectedMeta.category]}
                  </p>
                  <h3 className="font-display text-2xl font-bold text-[#F3F1FF]">
                    {selectedMeta.label}
                  </h3>
                  <p className="text-xs text-[#A7B0D6]">{selectedMeta.subtitle}</p>
                  <p className="font-mono-tabular text-sm font-bold text-[#F3F1FF] pt-1">
                    ${selectedMeta.price.toFixed(2)} USD Base
                  </p>
                </div>
              </div>

              <div className="lg:col-span-8 space-y-4">
                <div className="space-y-1">
                  <h4 className="text-xs font-mono-tabular uppercase tracking-wider text-[#C084FC]">
                    Garment Description
                  </h4>
                  <p className="text-sm text-[#F3F1FF] leading-relaxed">
                    {selectedMeta.description}
                  </p>
                  {isJerseyOnlyGarment(selectedMeta.id) && (
                    <div className="pt-1.5">
                      <span className="inline-flex items-center px-2.5 py-1 rounded-lg border border-[#A855F7]/50 bg-[#121A44] text-[11px] font-mono-tabular text-[#E9D5FF]">
                        Kit Rule: Name · Number · Club/Country Only (No Graphic Vault Prints)
                      </span>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[#232E66] text-xs">
                  <div className="p-3 rounded-xl bg-[#060A1F] border border-[#232E66] space-y-1">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#C084FC]">
                      <Sparkles className="w-3.5 h-3.5" />
                      Fabric &amp; Construction
                    </span>
                    <p className="text-[#F3F1FF] leading-snug">{selectedMeta.fabricSpec}</p>
                  </div>

                  <div className="p-3 rounded-xl bg-[#060A1F] border border-[#232E66] space-y-1">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#C084FC]">
                      <Ruler className="w-3.5 h-3.5" />
                      Fit Guide
                    </span>
                    <p className="text-[#F3F1FF] leading-snug">{selectedMeta.fitGuide}</p>
                  </div>

                  <div className="p-3 rounded-xl bg-[#060A1F] border border-[#232E66] space-y-1">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#C084FC]">
                      <Layers className="w-3.5 h-3.5" />
                      Printable Zones
                    </span>
                    <p className="text-[#F3F1FF] leading-snug">
                      {selectedMeta.printableSides
                        .map((s) => formatSideLabel(s, selectedMeta.id))
                        .join(' · ')}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Unified Fabric Dye, Size & Studio Launch Panel (No Black/White Split) */}
            <div className="p-5 sm:p-6 rounded-2xl bg-[#0B1130] border border-[#232E66] space-y-5">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
                <div className="lg:col-span-7 space-y-4">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-xs font-mono-tabular uppercase tracking-wider text-[#C084FC]">
                        Fabric Color · {getToneLabel(fabricToneHex, color)}
                      </span>
                      <span className="text-[11px] text-[#A7B0D6]">
                        Auto-contrast print inks enabled
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {GARMENT_COLOR_PRESETS.map((preset) => {
                        const active =
                          (fabricToneHex ?? (color === 'white' ? '#F3F2EC' : '#15161A')).toLowerCase() ===
                          preset.hex.toLowerCase();
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => onSelectColor(preset.edition, preset.hex)}
                            aria-label={`Select color ${preset.label}`}
                            className={`px-2.5 py-1.5 rounded-xl border text-xs font-medium inline-flex items-center gap-2 cursor-pointer transition-all ${
                              active
                                ? 'bg-[#121A44] text-[#F3F1FF] border-[#A855F7] ring-1 ring-[#A855F7]/60'
                                : 'bg-[#060A1F] text-[#A7B0D6] border-[#232E66] hover:border-[#A855F7] hover:text-[#F3F1FF]'
                            }`}
                          >
                            <span
                              className="w-4 h-4 rounded-full border border-white/25 shrink-0"
                              style={{ backgroundColor: preset.hex }}
                            />
                            <span>{preset.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-xs font-mono-tabular uppercase tracking-wider text-[#C084FC]">
                        Select Size · {SIZE_SPECS[size].fitNote}
                      </span>
                      <button
                        type="button"
                        onClick={onOpenSizeGuide}
                        className="text-xs font-semibold text-[#C084FC] hover:text-[#F3F1FF] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Ruler className="w-3.5 h-3.5" />
                        <span>Size Chart (in / cm)</span>
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {selectedMeta.availableSizes.map((sz) => (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => onSelectSize(sz)}
                          className={`px-4 min-h-[38px] text-xs font-semibold rounded-xl border cursor-pointer transition-colors ${
                            size === sz
                              ? 'bg-[#C084FC] text-[#060A1F] border-[#C084FC]'
                              : 'bg-[#060A1F] text-[#E2DDFF] border-[#232E66] hover:border-[#A855F7]'
                          }`}
                        >
                          {sz}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-5 flex flex-col justify-between gap-4 p-4 rounded-2xl bg-[#060A1F] border border-[#232E66]">
                  {isJerseyOnlyGarment(selectedMeta.id) ? (
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { label: 'PLAYER', sub: 'Name' },
                        { label: '10', sub: 'Number' },
                        { label: 'CLUB', sub: 'Country' },
                      ].map((kitTile) => (
                        <div
                          key={kitTile.label}
                          className="aspect-square rounded-xl border border-[#232E66] bg-[#0B1130] text-[#F3F1FF] p-2 flex flex-col items-center justify-center text-center"
                        >
                          <span className="font-display text-lg font-extrabold tracking-tight leading-none">
                            {kitTile.label}
                          </span>
                          <span className="text-[10px] font-mono-tabular mt-1 text-[#C084FC]">
                            {kitTile.sub}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="grid grid-cols-4 gap-2">
                      {UNIFIED_ARTWORK_SAMPLES.map((tile) => {
                        const numStr = padDesignNumber(tile.num);
                        const designEntry = GRAPHIC_DESIGNS.find(
                          (d) => d.id === `ascent-${numStr}-${color}`,
                        );
                        const previewSrc = designEntry
                          ? getDesignPreviewUrl(designEntry, color, 160)
                          : '';
                        return (
                          <div
                            key={tile.alt}
                            className="aspect-square rounded-xl overflow-hidden border border-[#232E66] p-1.5 flex items-center justify-center"
                            style={{
                              backgroundColor:
                                fabricToneHex || (color === 'white' ? '#ECEAF5' : '#0B1130'),
                            }}
                          >
                            {previewSrc && (
                              <img
                                src={previewSrc}
                                alt={tile.alt}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-contain"
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <button
                    type="button"
                    data-testid="launch-3d-studio-btn"
                    onClick={onEnterStudio}
                    className="w-full min-h-[46px] px-5 py-3 text-sm font-semibold bg-[#9333EA] hover:bg-[#A855F7] text-white rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer shadow-[0_0_24px_rgba(168,85,247,0.35)] transition-colors"
                  >
                    <span>Customize {selectedMeta.label} in 3D Studio</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </section>
        )}

        <footer className="mt-10 pt-5 border-t border-[#232E66] flex flex-wrap items-center justify-between gap-3 text-xs text-[#A7B0D6]">
          <span className="font-editorial italic text-sm text-[#F3F1FF]">
            Ascent Shop Atelier · Crafted in Navy &amp; Purple Neon
          </span>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-tabular">
            <span>25 Clothes</span>
            <span aria-hidden="true">·</span>
            <span>173 Graphics</span>
            <span aria-hidden="true">·</span>
            <span>Real-Time 3D Studio</span>
          </div>
        </footer>
      </main>
    </div>
  );
}
