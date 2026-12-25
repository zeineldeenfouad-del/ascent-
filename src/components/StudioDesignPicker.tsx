import { memo, useMemo, useState, type ChangeEvent, type RefObject } from 'react';
import {
  AlertCircle,
  BookOpen,
  Check,
  Eraser,
  FolderHeart,
  Grid2X2,
  ImagePlus,
  Layers,
  Library,
  Loader2,
  Lock,
  LogIn,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Type,
} from 'lucide-react';
import {
  GRAPHIC_DESIGNS,
  getDesignPreviewUrl,
  padDesignNumber,
  type DesignCategory,
  type DesignCollection,
  type GraphicDesign,
} from '../data/designs';
import type { UploadedDesignRecord } from '../lib/studioEditor';
import { MAX_USER_DESIGN_NAME_LEN, formatFileSize } from '../lib/userDesigns';
import {
  getLayerPrice,
  inferLayerKind,
  NAME_TIER_LABELS,
  resolveCustomizationPricing,
  resolveEffectiveLayerTier,
} from '../lib/pricing';
import type { CustomizationPricingConfig } from '../types/marketplace';
import {
  formatSideLabel,
  type BgRemovalMode,
  type DesignSide,
  type GarmentColor,
  type GarmentType,
  type NameSizeTier,
  type PlacedDesign,
} from '../types/studio';
import { localizeSideLabel } from '../lib/catalogLocalization';
import { phrasesFor, type Translate } from '../lib/uiPhrases';
import type { LocaleCode } from '../types/marketplace';

export type DesignPickerTab = 'library' | 'my_designs';

const CATEGORY_DEFS: { id: DesignCategory; label: string }[] = [
  { id: 'all', label: 'All Styles' },
  { id: 'featured', label: 'Featured' },
  { id: 'street', label: 'Street' },
  { id: 'emblem', label: 'Emblem' },
  { id: 'geometric', label: 'Geometric' },
  { id: 'typography', label: 'Type' },
  { id: 'botanical', label: 'Flora' },
];

const COLLECTION_DEFS: { id: DesignCollection; label: string }[] = [
  { id: 'all', label: 'All 173' },
  { id: 'men', label: '01–20' },
  { id: 'women', label: '21–40' },
  { id: 'drop', label: 'Drop + Photo' },
  { id: 'street51', label: '51–75' },
  { id: 'cyber76', label: '76–100' },
  { id: 'botanical101', label: '101–125' },
  { id: 'heritage126', label: '126–150' },
  { id: 'chrome154', label: '154–173 Chrome' },
];

interface StudioDesignPickerProps {
  locale?: LocaleCode;
  activeTab: DesignPickerTab;
  onChangeTab: (tab: DesignPickerTab) => void;
  /** Shows a dollar amount in the shopper's currency. */
  money: (usd: number) => string;
  garment: GarmentType;
  color: GarmentColor;
  activeSide: DesignSide;
  printableSides?: DesignSide[];
  onSelectSide?: (side: DesignSide) => void;
  customizationPricing?: CustomizationPricingConfig;
  sideLayers: PlacedDesign[];
  selectedLayer: PlacedDesign | null;
  stackMode: 'replace' | 'add';
  searchQuery: string;
  colorEditionCount: number;
  filteredDesigns: GraphicDesign[];
  collectionFilter: DesignCollection;
  category: DesignCategory;
  expandDesigns: boolean;
  uploadedDesigns: UploadedDesignRecord[];
  isCloudSignedIn?: boolean;
  uploadProgress?: number | null;
  uploadPanelOpen: boolean;
  uploadBusy: boolean;
  uploadError: string | null;
  pendingUploadPreview: string | null;
  customDesignName: string;
  nameSizeTier: NameSizeTier;
  removeUploadBg: boolean;
  uploadBgMode: BgRemovalMode;
  uploadBgTolerance: number;
  uploadInputRef: RefObject<HTMLInputElement | null>;
  onSelectColor: (c: GarmentColor) => void;
  onSetCollectionFilter: (col: DesignCollection) => void;
  onSetCategory: (cat: DesignCategory) => void;
  onSetSearchQuery: (q: string) => void;
  onSetStackMode: (mode: 'replace' | 'add') => void;
  onSelectLayer: (layerId: string) => void;
  onDeleteLayer: (layerId: string) => void;
  onToggleUploadPanel: () => void;
  onOpenCatalog: () => void;
  onOpenSignIn?: () => void;
  onToggleExpand: () => void;
  onSelectDesign: (id: string) => void;
  onSelectUploadedDesign: (record: UploadedDesignRecord) => void;
  onRenameUploadedDesign: (recordId: string, nextName: string) => Promise<void> | void;
  onDeleteUploadedDesign: (recordId: string) => Promise<void> | void;
  onPickGalleryFile: (e: ChangeEvent<HTMLInputElement>) => void;
  onChangeCustomName: (name: string) => void;
  onChangeNameSizeTier: (tier: NameSizeTier) => void;
  onToggleRemoveUploadBg: (checked: boolean) => void;
  onChangeUploadBgMode: (mode: BgRemovalMode) => void;
  onChangeUploadBgTolerance: (tol: number) => void;
  onApplyNamePrintOnly: () => void;
  onApplyGalleryUpload: () => void;
  onToggleActiveRemoveBg: () => void;
}

const DesignCardGrid = memo(function DesignCardGrid({
  tr,
  designs,
  selectedId,
  clothColor,
  expandDesigns,
  onSelect,
}: {
  tr: Translate;
  designs: GraphicDesign[];
  selectedId: string | null;
  clothColor: GarmentColor;
  expandDesigns: boolean;
  onSelect: (id: string) => void;
}) {
  return (
    <div
      className={
        expandDesigns
          ? 'grid grid-cols-4 sm:grid-cols-7 gap-2 pr-0.5'
          : 'flex items-center gap-2 overflow-x-auto pb-1'
      }
    >
      {designs.map((design) => {
        const isSelected = selectedId === design.id;
        const previewUrl = design.imageSrc
          ? design.imageSrc
          : getDesignPreviewUrl(design, clothColor, 180);
        const tagLabel = design.isAiGenerated ? 'AI' : `#${padDesignNumber(design.index)}`;
        return (
          <button
            key={design.id}
            type="button"
            onClick={() => onSelect(design.id)}
            title={`${tagLabel} · ${design.name}`}
            className={`shrink-0 rounded-xl border p-1.5 text-left transition-colors cursor-pointer ${
              expandDesigns ? 'w-full' : 'w-[84px] sm:w-[92px]'
            } ${
              isSelected
                ? 'border-[#A855F7] ring-1 ring-[#A855F7]/50 bg-[#060A1F]'
                : 'border-[#232E66] bg-[#060A1F] hover:border-[#A855F7]'
            }`}
          >
            <div className="flex items-center justify-between px-0.5 pb-1">
              <span className="font-mono-tabular text-xs font-bold leading-none text-[#C084FC]">
                {tagLabel}
              </span>
              {design.collection && (
                <span className="text-[9px] uppercase tracking-wider text-[#A7B0D6]">
                  {design.collection === 'drop'
                    ? tr('Drop')
                    : design.collection === 'street51'
                      ? 'Str'
                      : design.collection === 'cyber76'
                        ? 'Cyb'
                        : design.collection === 'botanical101'
                          ? 'Flr'
                          : design.collection === 'heritage126'
                            ? 'Hrt'
                            : design.collection === 'chrome154'
                              ? 'Chr'
                              : design.collection === 'men'
                                ? 'Arc'
                                : 'Atl'}
                </span>
              )}
            </div>
            <div
              className={`aspect-square w-full rounded-lg overflow-hidden ${
                clothColor === 'black' ? 'bg-[#121A44]' : 'bg-[#F3F1FF]'
              }`}
            >
              <img
                src={previewUrl}
                alt={`${tagLabel} ${design.name}`}
                referrerPolicy="no-referrer"
                loading="lazy"
                className="w-full h-full object-contain p-1"
              />
            </div>
            <p className="mt-1 text-[10px] font-medium text-[#F3F1FF] truncate">
              {design.name}
            </p>
          </button>
        );
      })}
    </div>
  );
});

export function StudioDesignPicker({
  locale = 'en',
  activeTab,
  onChangeTab,
  money,
  garment,
  color,
  activeSide,
  printableSides = ['front', 'back'],
  onSelectSide,
  customizationPricing,
  sideLayers,
  selectedLayer,
  stackMode,
  searchQuery,
  colorEditionCount,
  filteredDesigns,
  collectionFilter,
  category,
  expandDesigns,
  uploadedDesigns,
  isCloudSignedIn = false,
  uploadProgress = null,
  uploadPanelOpen,
  uploadBusy,
  uploadError,
  pendingUploadPreview,
  customDesignName,
  nameSizeTier,
  removeUploadBg,
  uploadBgMode,
  uploadBgTolerance,
  uploadInputRef,
  onSelectColor,
  onSetCollectionFilter,
  onSetCategory,
  onSetSearchQuery,
  onSetStackMode,
  onSelectLayer,
  onDeleteLayer,
  onToggleUploadPanel,
  onOpenCatalog,
  onOpenSignIn,
  onToggleExpand,
  onSelectDesign,
  onSelectUploadedDesign,
  onRenameUploadedDesign,
  onDeleteUploadedDesign,
  onPickGalleryFile,
  onChangeCustomName,
  onChangeNameSizeTier,
  onToggleRemoveUploadBg,
  onChangeUploadBgMode,
  onChangeUploadBgTolerance,
  onApplyNamePrintOnly,
  onApplyGalleryUpload,
  onToggleActiveRemoveBg,
}: StudioDesignPickerProps) {
  const tr = phrasesFor(locale);
  const zoneName =
    locale === 'en' ? formatSideLabel(activeSide, garment) : localizeSideLabel(activeSide, locale);
  const resolvedPricing = resolveCustomizationPricing(customizationPricing);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Strict separation: official Design Library excludes custom uploaded records
  const officialLibraryDesigns = useMemo(
    () => filteredDesigns.filter((d) => !d.isCustomUpload),
    [filteredDesigns],
  );

  const handleSaveRename = async (recordId: string) => {
    const clean = renameDraft.trim().slice(0, MAX_USER_DESIGN_NAME_LEN);
    if (clean) {
      await onRenameUploadedDesign(recordId, clean);
    }
    setRenamingId(null);
  };

  return (
    <>
      <input
        ref={uploadInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        onChange={onPickGalleryFile}
        className="hidden"
      />

      {/* TOP TWO-TAB SWITCHER: DESIGN LIBRARY | MY DESIGNS */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#232E66]">
        <div role="tablist" aria-label={tr('Design tabs')} className="flex items-center gap-1.5">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'library'}
            data-testid="tab-design-library"
            onClick={() => onChangeTab('library')}
            className={`px-3.5 min-h-[38px] text-xs font-bold rounded-xl inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              activeTab === 'library'
                ? 'bg-[#2563EB] text-white shadow-[0_0_16px_rgba(37,99,235,0.4)]'
                : 'bg-[#060A1F] text-[#A7B0D6] border border-[#232E66] hover:text-white'
            }`}
          >
            <Library className="w-4 h-4" />
            <span>{tr('Design Library')}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'my_designs'}
            data-testid="tab-my-designs"
            onClick={() => onChangeTab('my_designs')}
            className={`px-3.5 min-h-[38px] text-xs font-bold rounded-xl inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              activeTab === 'my_designs'
                ? 'bg-[#9333EA] text-white shadow-[0_0_16px_rgba(147,51,234,0.4)]'
                : 'bg-[#060A1F] text-[#A7B0D6] border border-[#232E66] hover:text-white'
            }`}
          >
            <FolderHeart className="w-4 h-4" />
            <span>
              {tr('My Designs')} ({uploadedDesigns.length})
            </span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => onSetStackMode(stackMode === 'add' ? 'replace' : 'add')}
          title={tr('Add extra graphics or uploaded photos without replacing the current layer')}
          className={`px-3 min-h-[36px] text-xs font-bold rounded-xl border inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors ${
            stackMode === 'add'
              ? 'bg-[#9333EA] text-white border-[#C084FC]'
              : 'bg-[#060A1F] text-[#C084FC] border-[#A855F7]/60 hover:border-[#A855F7] hover:bg-[#121A44]'
          }`}
        >
          <Plus className="w-4 h-4" />
          <span>{stackMode === 'add' ? tr('Stacking Next') : tr('Add Layer')}</span>
        </button>
      </div>

      {/* Placement Zone Switcher (Front, Back, Left Sleeve, Right Sleeve) */}
      {onSelectSide && printableSides.length > 1 && (
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1.5 border-b border-[#232E66]/70">
          <span className="text-[11px] font-semibold text-[#93C5FD] shrink-0">
            {tr('Place on')}:
          </span>
          {printableSides.map((s) => {
            const isZone = activeSide === s;
            return (
              <button
                key={s}
                type="button"
                data-testid={`picker-zone-${s}`}
                onClick={() => onSelectSide(s)}
                className={`px-2.5 min-h-[30px] rounded-lg text-[11px] font-semibold shrink-0 cursor-pointer transition-colors ${
                  isZone
                    ? 'bg-[#C084FC] text-[#060A1F] shadow-[0_0_12px_rgba(192,132,252,0.35)]'
                    : 'bg-[#060A1F] text-[#E2DDFF] border border-[#232E66] hover:border-[#A855F7]'
                }`}
              >
                {localizeSideLabel(s, locale)}
              </button>
            );
          })}
        </div>
      )}

      {/* Zone Layers Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1.5 border-b border-[#232E66]/70">
        <span className="text-[11px] font-semibold text-[#A7B0D6] inline-flex items-center gap-1 shrink-0">
          <Layers className="w-3.5 h-3.5 text-[#C084FC]" />
          {zoneName}:
        </span>
        {sideLayers.length === 0 ? (
          <span className="text-[11px] text-[#8D98C8]">{tr('No layers yet')}</span>
        ) : (
          sideLayers.map((layer, idx) => {
            const meta = GRAPHIC_DESIGNS.find((d) => d.id === layer.designId);
            const isSelected = selectedLayer?.id === layer.id;
            const layerKind = inferLayerKind(layer);
            const layerTier = resolveEffectiveLayerTier(layer);
            const layerPrice = getLayerPrice(layerKind, layerTier, resolvedPricing);
            const tierCode =
              layerTier === 'small'
                ? 'S'
                : layerTier === 'medium'
                  ? 'M'
                  : layerTier === 'large'
                    ? 'L'
                    : 'XL';
            const shortTag =
              layerKind === 'custom_name'
                ? `${tr('Name')}·${(layer.customText || layer.label || tr('Custom')).slice(0, 8)}`
                : meta
                  ? meta.isCustomUpload
                    ? meta.name.slice(0, 10)
                    : meta.isAiGenerated
                      ? `AI·${meta.name.slice(0, 8)}`
                      : `#${padDesignNumber(meta.index)}`
                  : tr('Layer {n}', { n: idx + 1 });
            return (
              <div
                key={layer.id}
                className={`inline-flex items-center rounded-lg border shrink-0 ${
                  isSelected
                    ? 'bg-[#192358] border-[#A855F7] text-[#F3F1FF]'
                    : 'bg-[#060A1F] border-[#232E66] text-[#A7B0D6]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    onSelectLayer(layer.id);
                    onSetStackMode('replace');
                  }}
                  className="px-2 min-h-[28px] text-[11px] font-mono-tabular font-semibold cursor-pointer inline-flex items-center gap-1"
                >
                  <span>{shortTag}</span>
                  <span className="text-[10px] text-[#C084FC]">
                    {tierCode} ${layerPrice}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteLayer(layer.id)}
                  aria-label={tr('Delete layer {v}', { v: shortTag })}
                  className="px-1.5 min-h-[28px] text-red-400 hover:text-red-300 border-l border-[#232E66] cursor-pointer flex items-center"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            );
          })
        )}
      </div>

      {/* TAB 1: DESIGN LIBRARY */}
      {activeTab === 'library' && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 flex-1 min-w-[200px]">
              <button
                type="button"
                onClick={() => onSelectColor(color === 'black' ? 'white' : 'black')}
                title={tr('Switch print ink contrast between light and dark')}
                className="px-2.5 min-h-[34px] text-xs font-semibold rounded-lg border border-[#232E66] bg-[#060A1F] text-[#E2DDFF] hover:border-[#A855F7] inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <span
                  className={`w-2.5 h-2.5 rounded-full border ${
                    color === 'black'
                      ? 'bg-[#F3F1FF] border-[#A855F7]'
                      : 'bg-[#060A1F] border-[#C4B5FD]'
                  }`}
                />
                <span>{color === 'black' ? tr('Light Ink') : tr('Dark Ink')}</span>
              </button>

              <span className="text-[#232E66]" aria-hidden="true">|</span>

              {COLLECTION_DEFS.map((col) => (
                <button
                  key={col.id}
                  type="button"
                  onClick={() => onSetCollectionFilter(col.id)}
                  className={`px-2 min-h-[34px] text-[11px] font-semibold rounded-lg shrink-0 cursor-pointer transition-colors ${
                    collectionFilter === col.id
                      ? 'bg-[#C084FC] text-[#060A1F]'
                      : 'text-[#A7B0D6] hover:text-[#F3F1FF] hover:bg-[#121A44]'
                  }`}
                >
                  {col.id === 'all' ? `${tr('All')} (${colorEditionCount})` : tr(col.label)}
                </button>
              ))}

              <span className="text-[#232E66]" aria-hidden="true">|</span>

              {CATEGORY_DEFS.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onSetCategory(cat.id)}
                  className={`px-2 min-h-[34px] text-[11px] font-medium rounded-lg shrink-0 cursor-pointer transition-colors ${
                    category === cat.id
                      ? 'bg-[#9333EA] text-white'
                      : 'text-[#A7B0D6] hover:text-[#F3F1FF] hover:bg-[#121A44]'
                  }`}
                >
                  {tr(cat.label)}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <div className="relative w-28 sm:w-36">
                <Search className="w-3 h-3 text-[#A7B0D6] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => onSetSearchQuery(e.target.value)}
                  placeholder={tr('# or name')}
                  className="w-full min-h-[34px] pl-7 pr-2 text-[11px] bg-[#060A1F] text-[#F3F1FF] border border-[#232E66] rounded-lg focus:outline-none focus:border-[#A855F7]"
                />
              </div>

              {selectedLayer && (
                <button
                  type="button"
                  onClick={onToggleActiveRemoveBg}
                  title={tr('Toggle removing placed artwork background on 3D surface')}
                  className={`px-3 min-h-[36px] text-xs font-semibold rounded-lg border shrink-0 inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    selectedLayer.removeBg !== false
                      ? 'bg-emerald-600 text-white border-emerald-500'
                      : 'text-[#F3F1FF] bg-[#060A1F] border-[#232E66] hover:border-[#A855F7]'
                  }`}
                >
                  <Eraser className="w-4 h-4" />
                  <span className="hidden sm:inline">
                    {selectedLayer.removeBg !== false ? tr('Cutout On') : tr('Cut BG')}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={onOpenCatalog}
                className="px-3 min-h-[36px] text-xs font-semibold text-[#F3F1FF] bg-[#060A1F] border border-[#232E66] hover:border-[#A855F7] rounded-lg shrink-0 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5 text-[#C084FC]" />
                <span>{tr('173 Vault')}</span>
              </button>
              <button
                type="button"
                onClick={onToggleExpand}
                className="px-3 min-h-[36px] text-xs font-semibold text-[#C084FC] bg-[#060A1F] border border-[#232E66] hover:border-[#A855F7] rounded-lg shrink-0 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Grid2X2 className="w-4 h-4" />
                <span className="hidden sm:inline">{expandDesigns ? tr('Strip') : tr('Grid')}</span>
              </button>
            </div>
          </div>

          <DesignCardGrid
            tr={tr}
            designs={officialLibraryDesigns}
            selectedId={selectedLayer?.designId ?? null}
            clothColor={color}
            expandDesigns={expandDesigns}
            onSelect={onSelectDesign}
          />
        </>
      )}

      {/* TAB 2: MY DESIGNS (Private Account Library + Custom Upload & Name) */}
      {activeTab === 'my_designs' && (
        <div className="space-y-3" data-testid="my-designs-panel">
          {!isCloudSignedIn ? (
            <div
              data-testid="picker-my-designs-signin-gate"
              className="p-5 text-center rounded-xl border border-dashed border-[#A855F7]/50 bg-[#060A1F]/80 space-y-2.5"
            >
              <Lock className="w-6 h-6 text-[#C084FC] mx-auto" />
              <p className="text-xs sm:text-sm font-bold text-[#F3F1FF]">
                {tr('Sign in to access your private My Designs library')}
              </p>
              <p className="text-[11px] text-[#A7B0D6] max-w-md mx-auto">
                {tr('Uploaded images are stored privately in your account so you can reuse them across shirts, hoodies, jackets, and devices.')}
              </p>
              {onOpenSignIn && (
                <button
                  type="button"
                  onClick={onOpenSignIn}
                  className="px-4 min-h-[38px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  <span>{tr('Sign In to Upload')}</span>
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-[#A7B0D6] inline-flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>{tr('Private to your account · Originals preserved')}</span>
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={uploadBusy}
                    onClick={() => uploadInputRef.current?.click()}
                    className="px-3.5 min-h-[38px] text-xs font-bold rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <ImagePlus className="w-4 h-4" />
                    <span>{tr('Upload Image')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onToggleUploadPanel}
                    className={`px-3 min-h-[38px] text-xs font-semibold rounded-xl border inline-flex items-center gap-1.5 cursor-pointer ${
                      uploadPanelOpen
                        ? 'bg-[#9333EA] text-white border-[#C084FC]'
                        : 'bg-[#060A1F] text-[#E2DDFF] border-[#232E66] hover:border-[#A855F7]'
                    }`}
                  >
                    <Type className="w-3.5 h-3.5" />
                    <span>{tr('Custom Name')}</span>
                  </button>
                </div>
              </div>

              {uploadProgress !== null && (
                <div className="p-2.5 rounded-xl bg-[#060A1F] border border-[#2563EB]/60 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-semibold">
                    <span className="text-[#93C5FD] inline-flex items-center gap-1.5">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      {uploadProgress >= 100
                        ? tr('Saving to account...')
                        : tr('Uploading...')}
                    </span>
                    <span className="font-mono-tabular text-[#F3F1FF]">{uploadProgress}%</span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-[#121A44] overflow-hidden">
                    <div
                      className="h-full bg-[#2563EB] transition-all duration-150"
                      style={{ width: `${Math.max(4, Math.min(100, uploadProgress))}%` }}
                    />
                  </div>
                </div>
              )}

              {uploadError && (
                <div
                  role="alert"
                  className="px-3 py-2 rounded-xl bg-red-950/60 border border-red-500/50 text-xs text-red-200 flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                  <span>{uploadError}</span>
                </div>
              )}

              {(uploadPanelOpen || pendingUploadPreview) && (
                <div className="p-3 rounded-xl bg-[#060A1F] border border-[#232E66] space-y-2.5">
                  <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
                    {pendingUploadPreview && (
                      <div className="w-20 h-20 rounded-xl border border-[#232E66] shrink-0 p-1.5 flex items-center justify-center checkerboard-alpha">
                        <img
                          src={pendingUploadPreview}
                          alt={tr('Uploaded custom graphic preview')}
                          className="w-full h-full object-contain"
                        />
                      </div>
                    )}

                    <div className="flex-1 min-w-0 space-y-2">
                      <input
                        type="text"
                        maxLength={MAX_USER_DESIGN_NAME_LEN}
                        value={customDesignName}
                        onChange={(e) => onChangeCustomName(e.target.value)}
                        placeholder={tr('Enter your custom design name (e.g. Hussam, Custom Drop)...')}
                        className="w-full px-3 py-2 text-base sm:text-xs bg-[#0B1130] text-[#F3F1FF] border border-[#232E66] rounded-lg focus:outline-none focus:border-[#A855F7]"
                      />

                      {pendingUploadPreview && (
                        <div className="flex flex-wrap items-center gap-2 pt-0.5">
                          <button
                            type="button"
                            onClick={() => onToggleRemoveUploadBg(!removeUploadBg)}
                            className={`px-2.5 min-h-[32px] text-[11px] font-semibold rounded-lg border inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                              removeUploadBg
                                ? 'bg-emerald-600 text-white border-emerald-500'
                                : 'bg-[#0B1130] text-[#F3F1FF] border-[#232E66] hover:border-[#A855F7]'
                            }`}
                          >
                            <Eraser className="w-3 h-3" />
                            {removeUploadBg ? tr('Background Stripped ✓') : tr('Untouched Pixels Locked')}
                          </button>

                          {removeUploadBg && (
                            <>
                              <div className="flex items-center p-0.5 bg-[#0B1130] border border-[#232E66] rounded-lg">
                                {(
                                  [
                                    { id: 'edge', label: 'Smart Edge' },
                                    { id: 'white', label: 'White' },
                                    { id: 'dark', label: 'Dark' },
                                  ] as { id: BgRemovalMode; label: string }[]
                                ).map((m) => (
                                  <button
                                    key={m.id}
                                    type="button"
                                    onClick={() => onChangeUploadBgMode(m.id)}
                                    className={`px-2 min-h-[26px] text-[10px] font-semibold rounded cursor-pointer ${
                                      uploadBgMode === m.id
                                        ? 'bg-[#9333EA] text-white'
                                        : 'text-[#A7B0D6] hover:text-[#F3F1FF]'
                                    }`}
                                  >
                                    {m.label}
                                  </button>
                                ))}
                              </div>

                              <label className="flex items-center gap-1.5 text-[11px] text-[#A7B0D6]">
                                <span>{tr('Trim')}</span>
                                <input
                                  type="range"
                                  min={15}
                                  max={85}
                                  step={1}
                                  value={uploadBgTolerance}
                                  onChange={(e) => onChangeUploadBgTolerance(Number(e.target.value))}
                                  className="ascent-slider w-20"
                                />
                              </label>
                            </>
                          )}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        {!pendingUploadPreview && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[11px] text-[#A7B0D6]">{tr('Name Size')}:</span>
                            {(['small', 'medium', 'large'] as NameSizeTier[]).map((tier) => (
                              <button
                                key={tier}
                                type="button"
                                onClick={() => onChangeNameSizeTier(tier)}
                                className={`px-2 min-h-[30px] text-[11px] font-semibold rounded-lg border capitalize cursor-pointer ${
                                  nameSizeTier === tier
                                    ? 'bg-[#C084FC] text-[#060A1F] border-[#C084FC]'
                                    : 'bg-[#0B1130] text-[#F3F1FF] border-[#232E66] hover:border-[#A855F7]'
                                }`}
                              >
                                {tr(NAME_TIER_LABELS[tier])} ({money(resolvedPricing.nameTierPrices[tier])})
                              </button>
                            ))}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-2 ml-auto">
                          {!pendingUploadPreview && (
                            <button
                              type="button"
                              onClick={onApplyNamePrintOnly}
                              className="px-4 min-h-[38px] text-xs font-bold bg-[#121A44] text-[#F3F1FF] border border-[#3B82F6]/60 hover:border-[#60A5FA] rounded-xl inline-flex items-center gap-2 cursor-pointer"
                            >
                              <Type className="w-4 h-4 text-[#C084FC]" />
                              {tr('Add Name')} ({money(resolvedPricing.nameTierPrices[nameSizeTier])})
                            </button>
                          )}
                          {pendingUploadPreview && (
                            <button
                              type="button"
                              disabled={uploadBusy}
                              onClick={onApplyGalleryUpload}
                              className="px-4 min-h-[40px] text-xs sm:text-sm font-bold bg-[#9333EA] text-white hover:bg-[#A855F7] rounded-xl inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                            >
                              <Sparkles className="w-4 h-4" />
                              {tr('Save & Add to')} {zoneName}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Saved My Designs Cards */}
              {uploadedDesigns.length === 0 ? (
                <div className="py-7 text-center rounded-xl border border-dashed border-[#232E66] bg-[#060A1F]/70 space-y-1.5">
                  <FolderHeart className="w-6 h-6 text-[#C084FC] mx-auto" />
                  <p className="text-xs font-semibold text-[#F3F1FF]">
                    {tr('No saved uploaded designs yet')}
                  </p>
                  <p className="text-[11px] text-[#A7B0D6]">
                    {tr('Upload PNG, JPG, WebP, or GIF images (max 10 MB) to save and reuse on any product.')}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {uploadedDesigns.map((rec) => {
                    const isPicked =
                      selectedLayer?.designId === rec.blackDesignId ||
                      selectedLayer?.designId === rec.whiteDesignId;
                    const isRenaming = renamingId === rec.id;
                    const isConfirming = confirmDeleteId === rec.id;
                    const sizeText = formatFileSize(rec.fileSizeBytes);
                    return (
                      <div
                        key={rec.id}
                        data-testid={`my-design-card-${rec.id}`}
                        className={`rounded-xl border p-2 bg-[#060A1F] flex flex-col gap-1.5 ${
                          isPicked ? 'border-[#A855F7] ring-1 ring-[#A855F7]/60' : 'border-[#232E66]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onSelectUploadedDesign(rec)}
                          className="aspect-square w-full rounded-lg overflow-hidden checkerboard-alpha p-1 cursor-pointer"
                          title={tr('Add {v} to {side}', { v: rec.name, side: zoneName })}
                        >
                          <img
                            src={rec.previewDataUrl || rec.originalDataUrl}
                            alt={rec.name}
                            className="w-full h-full object-contain"
                          />
                        </button>

                        {isRenaming ? (
                          <div className="flex items-center gap-1">
                            <input
                              type="text"
                              maxLength={MAX_USER_DESIGN_NAME_LEN}
                              value={renameDraft}
                              onChange={(e) => setRenameDraft(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') void handleSaveRename(rec.id);
                                if (e.key === 'Escape') setRenamingId(null);
                              }}
                              className="flex-1 min-w-0 px-2 py-1 text-[11px] bg-[#0B1130] border border-[#60A5FA] rounded text-[#F3F1FF] focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => void handleSaveRename(rec.id)}
                              aria-label={tr('Save name')}
                              className="p-1 text-emerald-400 cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div>
                            <p className="text-[11px] font-semibold text-[#F3F1FF] truncate">
                              {rec.name}
                            </p>
                            {sizeText && (
                              <p className="text-[9.5px] font-mono-tabular text-[#A7B0D6]">
                                {sizeText}
                              </p>
                            )}
                          </div>
                        )}

                        {isConfirming ? (
                          <div className="flex items-center justify-between gap-1 pt-0.5">
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 text-[10px] rounded bg-[#121A44] text-[#E2DDFF] cursor-pointer"
                            >
                              {tr('Cancel')}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmDeleteId(null);
                                void onDeleteUploadedDesign(rec.id);
                              }}
                              className="px-2 py-1 text-[10px] rounded bg-red-600 text-white font-semibold cursor-pointer"
                            >
                              {tr('Delete')}
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1 pt-0.5">
                            <button
                              type="button"
                              onClick={() => onSelectUploadedDesign(rec)}
                              className="flex-1 py-1 text-[10.5px] font-semibold bg-[#9333EA] hover:bg-[#A855F7] text-white rounded-lg cursor-pointer"
                            >
                              {tr('Use Design')}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRenamingId(rec.id);
                                setRenameDraft(rec.name);
                              }}
                              aria-label={tr('Rename {v}', { v: rec.name })}
                              className="p-1.5 text-[#A7B0D6] hover:text-white rounded-lg border border-[#232E66] cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(rec.id)}
                              aria-label={tr('Delete uploaded design {v}', { v: rec.name })}
                              className="p-1.5 text-red-400 hover:bg-red-950/50 rounded-lg border border-[#232E66] cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </>
  );
}
