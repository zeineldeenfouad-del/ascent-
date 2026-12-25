import {
  ArrowDown,
  ArrowUp,
  Copy,
  Eye,
  EyeOff,
  Layers,
  Minus,
  Move,
  Plus,
  RotateCw,
  Trash2,
} from 'lucide-react';
import {
  GRAPHIC_DESIGNS,
  getDesignPreviewUrl,
  padDesignNumber,
} from '../data/designs';
import { MAX_STUDIO_LAYERS, isLayerVisible } from '../lib/studioEditor';
import { localizeSideLabel } from '../lib/catalogLocalization';
import { phrasesFor } from '../lib/uiPhrases';
import type { LocaleCode } from '../types/marketplace';
import type { DesignSide, GarmentColor, PlacedDesign } from '../types/studio';

interface StudioLayersPanelProps {
  locale?: LocaleCode;
  color: GarmentColor;
  layers: PlacedDesign[];
  selectedLayerId: string | null;
  activeSide: DesignSide;
  onSelectLayer: (layer: PlacedDesign) => void;
  onAdjustLayer: (layer: PlacedDesign) => void;
  onTransformLayer: (layerId: string, patch: Partial<PlacedDesign>) => void;
  onDuplicateLayer: (layerId: string) => void;
  onToggleVisibility: (layerId: string) => void;
  onMoveOrder: (layerId: string, direction: 'up' | 'down') => void;
  onDeleteLayer: (layerId: string) => void;
  onOpenAddDesign: () => void;
}

export function StudioLayersPanel({
  locale = 'en',
  color,
  layers,
  selectedLayerId,
  activeSide,
  onSelectLayer,
  onAdjustLayer,
  onTransformLayer,
  onDuplicateLayer,
  onToggleVisibility,
  onMoveOrder,
  onDeleteLayer,
  onOpenAddDesign,
}: StudioLayersPanelProps) {
  const tr = phrasesFor(locale);
  // Display top-most layer first so users intuitively read front-to-back order.
  const reversedLayers = [...layers].reverse();
  const atLimit = layers.length >= MAX_STUDIO_LAYERS;

  return (
    <div className="space-y-2.5" data-testid="studio-layers-panel">
      <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#232E66]">
        <div className="flex items-center gap-2 min-w-0">
          <Layers className="w-4 h-4 text-[#60A5FA] shrink-0" />
          <span className="text-xs font-semibold text-[#F3F1FF]">
            {tr('Layers')} ({layers.length}/{MAX_STUDIO_LAYERS})
          </span>
          <span className="text-[11px] text-[#A7B0D6] truncate hidden sm:inline">
            · {tr('Top layers appear in front')}
          </span>
        </div>

        <button
          type="button"
          onClick={onOpenAddDesign}
          disabled={atLimit}
          className="px-2.5 min-h-[32px] rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-45 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{tr('Add Design')}</span>
        </button>
      </div>

      {atLimit && (
        <p className="text-[11px] text-amber-300 bg-amber-950/35 border border-amber-500/40 rounded-lg px-2.5 py-1.5">
          {tr('Maximum {n} layers reached for smooth 3D preview. Delete or hide unused layers to add more.', {
            n: MAX_STUDIO_LAYERS,
          })}
        </p>
      )}

      {layers.length === 0 ? (
        <div className="py-7 text-center space-y-2 rounded-xl border border-dashed border-[#232E66] bg-[#060A1F]/70">
          <Layers className="w-6 h-6 text-[#60A5FA] mx-auto" />
          <p className="text-xs font-semibold text-[#F3F1FF]">
            {tr('Blank clothing ready to customize')}
          </p>
          <p className="text-[11px] text-[#A7B0D6] max-w-xs mx-auto">
            {tr('Add designs from the Design Library or upload your own images to place them on the front, back, or sleeves.')}
          </p>
          <button
            type="button"
            onClick={onOpenAddDesign}
            className="mt-1 px-3.5 min-h-[34px] rounded-lg bg-[#9333EA] hover:bg-[#A855F7] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{tr('Add Design')}</span>
          </button>
        </div>
      ) : (
        <div className="space-y-1.5 max-h-[260px] overflow-y-auto pr-0.5">
          {reversedLayers.map((layer, revIdx) => {
            const actualIndex = layers.length - 1 - revIdx;
            const isTop = actualIndex === layers.length - 1;
            const isBottom = actualIndex === 0;
            const visible = isLayerVisible(layer);
            const isSelected = layer.id === selectedLayerId;
            const designMeta = GRAPHIC_DESIGNS.find((d) => d.id === layer.designId);
            const thumbUrl = designMeta
              ? designMeta.imageSrc || getDesignPreviewUrl(designMeta, color, 96)
              : '';
            const displayName =
              layer.label ||
              (designMeta
                ? designMeta.isCustomUpload
                  ? designMeta.name
                  : `#${padDesignNumber(designMeta.index)} ${designMeta.name}`
                : tr('Layer {n}', { n: actualIndex + 1 }));
            const sideText = localizeSideLabel(layer.side, locale);
            const isCurrentSide = layer.side === activeSide;

            return (
              <div
                key={layer.id}
                data-testid={`layer-row-${layer.id}`}
                className={`rounded-xl border p-2 transition-colors space-y-1.5 ${
                  isSelected
                    ? 'bg-[#121C4A] border-[#60A5FA]'
                    : 'bg-[#060A1F] border-[#232E66] hover:border-[#A855F7]/60'
                } ${visible ? '' : 'opacity-60'}`}
              >
                <div className="flex items-center gap-2">
                  {/* Select layer button (thumbnail + name + metadata) */}
                  <button
                    type="button"
                    onClick={() => onSelectLayer(layer)}
                    className="flex items-center gap-2.5 flex-1 min-w-0 text-left cursor-pointer"
                  >
                    <div
                      className={`w-11 h-11 rounded-lg border border-[#232E66] overflow-hidden shrink-0 flex items-center justify-center ${
                        color === 'black' ? 'bg-[#121A44]' : 'bg-[#F3F1FF]'
                      }`}
                    >
                      {thumbUrl ? (
                        <img
                          src={thumbUrl}
                          alt={displayName}
                          className="w-full h-full object-contain p-0.5"
                        />
                      ) : (
                        <Layers className="w-4 h-4 text-[#A7B0D6]" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-[#F3F1FF] truncate">
                        {displayName}
                      </p>
                      <p className="text-[10.5px] text-[#A7B0D6] flex items-center gap-1.5 mt-0.5">
                        <span
                          className={
                            isCurrentSide ? 'text-[#93C5FD] font-semibold' : 'text-[#A7B0D6]'
                          }
                        >
                          {sideText}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{Math.round(layer.scale * 100)}%</span>
                        <span aria-hidden="true">·</span>
                        <span>{Math.round(layer.rotation)}°</span>
                        {!visible && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-amber-300 font-semibold">{tr('Hidden')}</span>
                          </>
                        )}
                      </p>
                    </div>
                  </button>

                  {/* Layer Controls */}
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onAdjustLayer(layer)}
                      title={tr('Move, resize, or rotate')}
                      aria-label={tr('Move, resize, or rotate')}
                      className="h-8 w-8 rounded-lg border border-[#232E66] bg-[#0B1130] text-[#E2DDFF] hover:border-[#60A5FA] hover:text-white flex items-center justify-center cursor-pointer"
                    >
                      <Move className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onMoveOrder(layer.id, 'up')}
                      disabled={isTop}
                      title={tr('Bring forward')}
                      aria-label={tr('Bring forward')}
                      className="h-8 w-7 rounded-lg border border-[#232E66] bg-[#0B1130] text-[#E2DDFF] hover:border-[#60A5FA] disabled:opacity-30 flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onMoveOrder(layer.id, 'down')}
                      disabled={isBottom}
                      title={tr('Send backward')}
                      aria-label={tr('Send backward')}
                      className="h-8 w-7 rounded-lg border border-[#232E66] bg-[#0B1130] text-[#E2DDFF] hover:border-[#60A5FA] disabled:opacity-30 flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleVisibility(layer.id)}
                      title={visible ? tr('Hide layer') : tr('Show layer')}
                      aria-label={visible ? tr('Hide layer') : tr('Show layer')}
                      className={`h-8 w-8 rounded-lg border flex items-center justify-center cursor-pointer ${
                        visible
                          ? 'border-[#232E66] bg-[#0B1130] text-[#E2DDFF] hover:border-[#A855F7]'
                          : 'border-amber-500/60 bg-amber-950/40 text-amber-300'
                      }`}
                    >
                      {visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDuplicateLayer(layer.id)}
                      disabled={atLimit}
                      title={tr('Duplicate')}
                      aria-label={tr('Duplicate')}
                      className="h-8 w-8 rounded-lg border border-[#232E66] bg-[#0B1130] text-[#60A5FA] hover:border-[#60A5FA] disabled:opacity-30 flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteLayer(layer.id)}
                      title={tr('Delete layer {v}', { v: displayName })}
                      aria-label={tr('Delete layer {v}', { v: displayName })}
                      className="h-8 w-8 rounded-lg border border-[#232E66] bg-[#0B1130] text-red-400 hover:border-red-500 hover:bg-red-950/40 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {isSelected && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-[#232E66]/70">
                    <button
                      type="button"
                      onClick={() =>
                        onTransformLayer(layer.id, {
                          scale: Number(Math.max(0.25, layer.scale - 0.1).toFixed(2)),
                        })
                      }
                      className="px-2 min-h-[26px] rounded-md bg-[#060A1F] border border-[#232E66] text-[10.5px] font-semibold text-[#E2DDFF] hover:border-[#60A5FA] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Minus className="w-3 h-3" />
                      <span>{tr('Smaller')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onTransformLayer(layer.id, {
                          scale: Number(Math.min(1.65, layer.scale + 0.1).toFixed(2)),
                        })
                      }
                      className="px-2 min-h-[26px] rounded-md bg-[#060A1F] border border-[#232E66] text-[10.5px] font-semibold text-[#E2DDFF] hover:border-[#60A5FA] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>{tr('Larger')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onTransformLayer(layer.id, {
                          rotation: ((Math.round(layer.rotation) + 15 + 180) % 360) - 180,
                        })
                      }
                      className="px-2 min-h-[26px] rounded-md bg-[#060A1F] border border-[#232E66] text-[10.5px] font-semibold text-[#E2DDFF] hover:border-[#A855F7] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCw className="w-3 h-3" />
                      <span>+15°</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onAdjustLayer(layer)}
                      className="ml-auto px-2.5 min-h-[26px] rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] text-[10.5px] font-semibold text-white inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Move className="w-3 h-3" />
                      <span>{tr('Move & Fine-Tune')}</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
