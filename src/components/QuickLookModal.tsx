import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  Moon,
  Pause,
  Play,
  RotateCcw,
  Sun,
  X,
  ZoomIn,
} from 'lucide-react';
import { formatDesignLabel, GRAPHIC_DESIGNS } from '../data/designs';
import {
  type calculateGarmentCustomizationPrice,
  DESIGN_TIER_LABELS,
  getLayerPrice,
  inferLayerKind,
  isKitTextKind,
  NAME_TIER_LABELS,
  resolveEffectiveLayerTier,
} from '../lib/pricing';
import type { CustomizationPricingConfig } from '../types/marketplace';
import {
  formatSideLabel,
  getGarmentMeta,
  getPrintableSidesForGarment,
  getToneLabel,
  SIZE_SPECS,
  type DesignSide,
  type StageLightingMood,
  type StudioConfig,
  type WindMode,
} from '../types/studio';
import {
  GarmentViewport3D,
  type GarmentCameraPreset,
  type GarmentViewportHandle,
} from './GarmentViewport3D';
import { localizeGarmentLabel, localizeSideLabel } from '../lib/catalogLocalization';
import { phrasesFor } from '../lib/uiPhrases';
import type { LocaleCode } from '../types/marketplace';

interface QuickLookModalProps {
  locale?: LocaleCode;
  /** Shows a dollar amount in the shopper's currency. */
  money: (usd: number) => string;
  open: boolean;
  config: StudioConfig;
  initialLightingMood: StageLightingMood;
  windMode: WindMode;
  customizationPricing?: CustomizationPricingConfig;
  /** The Studio's own price, so both windows always show the same amount. */
  pricingBreakdown: ReturnType<typeof calculateGarmentCustomizationPrice>;
  onClose: () => void;
}

type AnglePreset = '360' | GarmentCameraPreset;

export function QuickLookModal({
  locale = 'en',
  money,
  open,
  config,
  initialLightingMood,
  windMode,
  customizationPricing,
  pricingBreakdown,
  onClose,
}: QuickLookModalProps) {
  const tr = phrasesFor(locale);
  const sideName = (side: DesignSide) =>
    locale === 'en' ? formatSideLabel(side, config.garment) : localizeSideLabel(side, locale);
  const previewViewportRef = useRef<GarmentViewportHandle | null>(null);

  const [spinActive, setSpinActive] = useState(true);
  const [spinSpeed, setSpinSpeed] = useState<1.8 | 3.6>(1.8);
  const [activeAngle, setActiveAngle] = useState<AnglePreset>('360');
  const [previewLighting, setPreviewLighting] =
    useState<StageLightingMood>(initialLightingMood);
  const [exportSuccess, setExportSuccess] = useState(false);

  useEffect(() => {
    if (!open) return;
    setSpinActive(true);
    setSpinSpeed(1.8);
    setActiveAngle('360');
    setPreviewLighting(initialLightingMood);
    setExportSuccess(false);
  }, [open, initialLightingMood]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open, onClose]);

  const garmentMeta = useMemo(
    () => getGarmentMeta(config.garment),
    [config.garment],
  );

  const printableSides = useMemo(
    () => getPrintableSidesForGarment(config.garment),
    [config.garment],
  );

  const layerSummaries = useMemo(
    () =>
      config.layers.map((layer) => {
        const meta = GRAPHIC_DESIGNS.find((d) => d.id === layer.designId) ?? null;
        const kind = inferLayerKind(layer);
        const tier = resolveEffectiveLayerTier(layer);
        const tierLabel = isKitTextKind(kind)
          ? NAME_TIER_LABELS[tier === 'xlarge' ? 'large' : tier]
          : DESIGN_TIER_LABELS[tier];
        const price = getLayerPrice(kind, tier, customizationPricing);
        const designLabel =
          kind === 'jersey_number'
            ? `${tr('Number')}: #${layer.customText || layer.label || '10'}`
            : kind === 'jersey_club_country'
              ? `${tr('Club / Country')}: ${layer.customText || layer.label || tr('Club')}`
              : kind === 'custom_name'
                ? `${tr('Name')}: "${layer.customText || layer.label || tr('Custom')}"`
                : meta
                  ? formatDesignLabel(meta)
                  : layer.designId;
        return {
          id: layer.id,
          kind,
          tierLabel,
          price,
          sideLabel: layer.side,
          designLabel,
          scalePct: Math.round(layer.scale * 100),
          cutoutActive: layer.removeBg !== false,
        };
      }),
    [config.layers, config.garment, customizationPricing],
  );

  if (!open) return null;

  const unitPrice = pricingBreakdown.unitPrice;
  const editionSummary = tr(getToneLabel(config.fabricToneHex, config.color));

  const handleSelectAngle = (preset: GarmentCameraPreset) => {
    setSpinActive(false);
    setActiveAngle(preset);
    previewViewportRef.current?.focusPreset(preset);
  };

  const handleEnableTurntable = () => {
    setActiveAngle('360');
    setSpinActive(true);
  };

  const handleExportSnapshot = () => {
    const dataUrl = previewViewportRef.current?.captureSnapshot();
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `ascent-quick-look-${config.garment}-${config.color}.png`;
    link.click();
    setExportSuccess(true);
    window.setTimeout(() => setExportSuccess(false), 1800);
  };

  const stageBgClass =
    previewLighting === 'gallery_daylight'
      ? 'bg-[#ECEAF5]'
      : previewLighting === 'warm_editorial'
        ? 'bg-[#0E0926]'
        : 'bg-[#060A1E]';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-look-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#060A1F]/85 p-2 sm:p-4 lg:p-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[1160px] h-[min(92dvh,760px)] bg-[#0B1130] border border-[#232E66] rounded-2xl shadow-2xl overflow-hidden flex flex-col lg:grid lg:grid-cols-[1.45fr_1fr] text-[#F3F1FF]"
      >
        {/* Left: 360-Degree Rotating 3D Preview Stage */}
        <div className={`relative flex-1 min-h-[320px] lg:min-h-0 ${stageBgClass}`}>
          <GarmentViewport3D
            ref={previewViewportRef}
            garment={config.garment}
            color={config.color}
            size={config.size}
            activeSide={config.activeSide}
            layers={config.layers}
            selectedLayerId={null}
            fabricToneHex={config.fabricToneHex}
            interactionMode="rotate"
            autoSpin={spinActive}
            autoSpinSpeed={spinSpeed}
            readOnlyPreview
            showHandles={false}
            lightingMood={previewLighting}
            windMode={windMode}
            onSelectLayer={() => {}}
            onDesignMove={() => {}}
          />

          {/* Top-Left Stage Caption */}
          <div className="pointer-events-none absolute top-3.5 left-4 right-14 z-10 flex flex-wrap items-center gap-2 text-xs">
            <span
              className={`font-semibold ${
                previewLighting === 'gallery_daylight'
                  ? 'text-[#0B1130]'
                  : 'text-[#F3F1FF]'
              }`}
            >
              {tr('360° Quick Look')}
            </span>
            <span
              aria-hidden="true"
              className={
                previewLighting === 'gallery_daylight'
                  ? 'text-[#312E81]'
                  : 'text-[#A7B0D6]'
              }
            >
              ·
            </span>
            <span
              className={
                previewLighting === 'gallery_daylight'
                  ? 'text-[#312E81]'
                  : 'text-[#A7B0D6]'
              }
            >
              {tr('Drag to orbit · Scroll to zoom')}
            </span>
          </div>

          {/* Mobile Close Button */}
          <button
            type="button"
            onClick={onClose}
            aria-label={tr('Close Quick Look')}
            className="lg:hidden absolute top-3 right-3 z-20 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-[#0B1130]/95 border border-[#232E66] text-[#F3F1FF] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          {/* Bottom-Center Turntable Controls Dock (solid surface) */}
          <div className="absolute bottom-3 left-2 right-2 z-20 flex justify-center pointer-events-none">
            <div className="pointer-events-auto max-w-full overflow-x-auto no-scrollbar bg-[#060A1F]/95 border border-[#232E66] rounded-xl p-1 shadow-2xl flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  if (spinActive) {
                    setSpinActive(false);
                  } else {
                    handleEnableTurntable();
                  }
                }}
                className={`px-3 min-h-[36px] text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  spinActive
                    ? 'bg-[#9333EA] text-white'
                    : 'bg-[#0B1130] text-[#F3F1FF] hover:bg-[#121A44]'
                }`}
              >
                {spinActive ? (
                  <Pause className="w-3.5 h-3.5" />
                ) : (
                  <Play className="w-3.5 h-3.5" />
                )}
                <span>{spinActive ? tr('Pause 360°') : tr('Spin 360°')}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSpinSpeed((prev) => (prev === 1.8 ? 3.6 : 1.8));
                  if (!spinActive) handleEnableTurntable();
                }}
                aria-label={tr('Toggle turntable speed')}
                className="px-2.5 min-h-[36px] text-xs font-mono-tabular font-semibold rounded-lg bg-[#0B1130] text-[#C084FC] border border-[#232E66] hover:border-[#A855F7] whitespace-nowrap shrink-0 cursor-pointer"
              >
                {spinSpeed === 3.6 ? '2x' : '1x'}
              </button>

              <span className="w-px h-5 bg-[#232E66] mx-0.5 shrink-0" />

              {printableSides.map((side) => (
                <button
                  key={side}
                  type="button"
                  onClick={() => handleSelectAngle(side)}
                  className={`px-2.5 min-h-[36px] text-xs font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    !spinActive && activeAngle === side
                      ? 'bg-[#C084FC] text-[#060A1F] font-semibold'
                      : 'text-[#A7B0D6] hover:bg-[#121A44] hover:text-[#F3F1FF]'
                  }`}
                >
                  {sideName(side)}
                </button>
              ))}

              <button
                type="button"
                onClick={() => handleSelectAngle('collar')}
                className={`px-2.5 min-h-[36px] text-xs font-medium rounded-lg inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  !spinActive && activeAngle === 'collar'
                    ? 'bg-[#C084FC] text-[#060A1F] font-semibold'
                    : 'text-[#A7B0D6] hover:bg-[#121A44] hover:text-[#F3F1FF]'
                }`}
              >
                <ZoomIn className="w-3.5 h-3.5" />
                <span>{tr('Detail')}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  previewViewportRef.current?.resetCamera();
                  handleEnableTurntable();
                }}
                aria-label={tr('Reset camera and resume spin')}
                title={tr('Reset angle & resume 360° spin')}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#A7B0D6] hover:text-[#F3F1FF] hover:bg-[#121A44] shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Right: Cloth Description & Configured Spec Panel */}
        <div className="flex flex-col bg-[#0B1130] border-t lg:border-t-0 lg:border-l border-[#232E66] min-h-0 max-h-[44dvh] lg:max-h-none">
          <div className="px-5 py-4 border-b border-[#232E66] flex items-start justify-between gap-4 shrink-0">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#A7B0D6]">
                <span className="text-[#C084FC] font-medium">{tr('Quick Look')}</span>
                {garmentMeta.badge && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{garmentMeta.badge}</span>
                  </>
                )}
              </div>

              <h2
                id="quick-look-title"
                className="font-display text-xl font-bold tracking-tight text-[#F3F1FF] text-balance"
              >
                {localizeGarmentLabel(config.garment, locale, garmentMeta.label)}
              </h2>

              <div className="flex flex-wrap items-center gap-2 text-xs text-[#A7B0D6]">
                <span className="font-mono-tabular text-sm font-bold text-[#F3F1FF]">
                  {money(unitPrice)}
                </span>
                <span aria-hidden="true">·</span>
                <span>{editionSummary}</span>
                <span aria-hidden="true">·</span>
                <span>{SIZE_SPECS[config.size].label}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label={tr('Close Quick Look')}
              className="hidden lg:flex min-w-[40px] min-h-[40px] items-center justify-center rounded-xl text-[#A7B0D6] hover:text-[#F3F1FF] hover:bg-[#121A44] shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
            {/* Cloth Description & Fit Spec */}
            <div className="p-3.5 rounded-xl bg-[#060A1F] border border-[#232E66] space-y-2 text-xs">
              <h3 className="font-mono-tabular uppercase tracking-wider text-[11px] text-[#C084FC]">
                {tr('Cloth Description')}
              </h3>
              <p className="text-[#F3F1FF] leading-relaxed">{garmentMeta.description}</p>
              <div className="pt-2 border-t border-[#232E66] space-y-1 text-[#A7B0D6]">
                <p>
                  <span className="text-[#C084FC] font-medium">{tr('Fabric')}: </span>
                  {garmentMeta.fabricSpec}
                </p>
                <p>
                  <span className="text-[#C084FC] font-medium">{tr('Fit')}: </span>
                  {garmentMeta.fitGuide}
                </p>
              </div>
            </div>

            {/* Stage Lighting */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#F3F1FF]">{tr('Stage Lighting')}</span>
                <span className="text-[#A7B0D6]">{tr('Non-destructive preview')}</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#060A1F] border border-[#232E66] rounded-xl">
                {(
                  [
                    { id: 'obsidian_rim', label: 'Navy Neon', icon: 'moon' },
                    { id: 'gallery_daylight', label: 'Daylight', icon: 'sun' },
                    { id: 'warm_editorial', label: 'Deep Violet', icon: 'moon' },
                  ] as { id: StageLightingMood; label: string; icon: 'sun' | 'moon' }[]
                ).map((mood) => {
                  const active = previewLighting === mood.id;
                  return (
                    <button
                      key={mood.id}
                      type="button"
                      onClick={() => setPreviewLighting(mood.id)}
                      className={`min-h-[38px] px-2 text-xs font-medium rounded-lg inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#9333EA] text-white'
                          : 'text-[#A7B0D6] hover:text-[#F3F1FF]'
                      }`}
                    >
                      {mood.icon === 'sun' ? (
                        <Sun className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <Moon className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span>{tr(mood.label)}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Configuration Summary */}
            <div className="pt-4 border-t border-[#232E66] space-y-2 text-xs">
              <h3 className="font-semibold text-[#F3F1FF]">{tr('Configuration Summary')}</h3>
              <div className="space-y-1.5 text-[#A7B0D6]">
                <div className="flex items-center justify-between gap-3">
                  <span>{tr('Garment')}</span>
                  <span className="text-[#F3F1FF] font-medium text-right">
                    {localizeGarmentLabel(config.garment, locale, garmentMeta.label)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span>{tr('Surface & Finish')}</span>
                  <span className="text-[#F3F1FF] font-medium text-right">
                    {editionSummary}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span>{tr('Size & Fit')}</span>
                  <span className="text-[#F3F1FF] font-medium text-right">
                    {SIZE_SPECS[config.size].fitNote}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span>{tr('Base Garment')}</span>
                  <span className="font-mono-tabular text-[#F3F1FF] font-medium">
                    {money(pricingBreakdown.basePrice)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span>{tr('Print Layers')} ({config.layers.length})</span>
                  <span className="font-mono-tabular text-[#C084FC] font-semibold">
                    +{money(pricingBreakdown.customizationTotal)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 pt-1 border-t border-[#232E66]">
                  <span className="font-semibold text-[#F3F1FF]">{tr('Total Configured Price')}</span>
                  <span className="font-mono-tabular text-[#C084FC] font-bold">
                    {money(pricingBreakdown.unitPrice)}
                  </span>
                </div>
              </div>
            </div>

            {/* Placed Graphics Breakdown */}
            <div className="pt-4 border-t border-[#232E66] space-y-2.5">
              <h3 className="text-xs font-semibold text-[#F3F1FF]">
                {tr('Placed Customizations')} ({layerSummaries.length})
              </h3>
              {layerSummaries.length === 0 ? (
                <p className="text-xs text-[#A7B0D6] leading-relaxed">
                  {tr('Clean blank finish at base price ({price}). Add designs or custom names in the studio toolbar.', {
                    price: money(pricingBreakdown.basePrice),
                  })}
                </p>
              ) : (
                <div className="divide-y divide-[#232E66] border-y border-[#232E66]">
                  {layerSummaries.map((item) => (
                    <div
                      key={item.id}
                      className="py-2 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-[#F3F1FF] truncate">
                          {item.designLabel}
                        </p>
                        <p className="text-[11px] text-[#A7B0D6]">
                          {sideName(item.sideLabel)}
                          <span aria-hidden="true"> · </span>
                          {tr(item.tierLabel)}
                          <span aria-hidden="true"> · </span>
                          {item.cutoutActive ? tr('Cutout') : tr('Full Frame')}
                        </p>
                      </div>
                      <span className="font-mono-tabular text-[11px] text-[#C084FC] font-semibold shrink-0">
                        +{money(item.price)} · {item.scalePct}%
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Modal Footer Actions */}
          <div className="px-5 py-3.5 border-t border-[#232E66] bg-[#060A1F] flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleExportSnapshot}
              className="flex-1 min-h-[42px] px-3.5 text-xs font-semibold bg-[#121A44] hover:bg-[#192358] text-[#F3F1FF] border border-[#232E66] rounded-xl inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-[#C084FC]" />
              <span>{exportSuccess ? tr('Snapshot Saved') : tr('Export PNG')}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="flex-1 min-h-[42px] px-4 text-xs font-semibold bg-[#9333EA] hover:bg-[#A855F7] text-white rounded-xl inline-flex items-center justify-center whitespace-nowrap cursor-pointer transition-colors"
            >
              {tr('Continue Editing')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
