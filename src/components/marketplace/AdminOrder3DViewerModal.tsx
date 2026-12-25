import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Box,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  FileCode2,
  FileImage,
  FileText,
  Image as ImageIcon,
  Layers,
  Lock,
  Printer,
  RefreshCw,
  RotateCcw,
  Ruler,
  ShieldCheck,
  Sparkles,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  downloadAdminOrderArtifactFile,
  downloadAdminOrderAssetFile,
  fetchAdminOrderArtifactBlobUrl,
  fetchAdminOrderAssetBlobUrl,
  fetchAdminOrderDesignBundleApi,
  type AdminOrderDesignBundleResponse,
  type AdminOrderItemDetail,
  type AdminOrderLayerDetail,
  type AdminOrderProductionArtifact,
} from '../../lib/marketplaceApi';
import {
  GRAPHIC_DESIGNS,
  removeReadOnlyOrderDesignEntries,
  upsertReadOnlyOrderDesignEntry,
} from '../../data/designs';
import {
  GarmentViewport3D,
  type GarmentViewportHandle,
} from '../GarmentViewport3D';
import type { DesignSide, GarmentColor, PlacedDesign } from '../../types/studio';
import { getPrintTechnique, type PrintTechniqueId } from '../../lib/printTechniques';
import { ORDER_STATUS_LABELS } from '../../lib/marketplace';

interface AdminOrder3DViewerModalProps {
  orderId: string;
  initialItemIndex?: number;
  initialTab?: '3d' | 'printing';
  onClose: () => void;
}

const SIDE_LABELS: Record<DesignSide, string> = {
  front: 'Front',
  back: 'Back',
  left_sleeve: 'Left Sleeve',
  right_sleeve: 'Right Sleeve',
};

function renderFallbackTextLayerDataUrl(
  text: string,
  color: GarmentColor,
  textColor?: string,
  kind?: string,
): string {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.clearRect(0, 0, 512, 512);
  const fill = textColor || (color === 'white' ? '#111116' : '#F8FAFC');
  ctx.fillStyle = fill;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const clean = text.trim() || 'CUSTOM';
  const fontSize =
    kind === 'jersey_number'
      ? 230
      : clean.length <= 6
        ? 110
        : clean.length <= 12
          ? 76
          : 54;
  ctx.font = `900 ${fontSize}px Inter, system-ui, -apple-system, sans-serif`;
  ctx.fillText(clean.toUpperCase(), 256, 256, 460);
  return canvas.toDataURL('image/png');
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function artifactButtonLabel(kind: AdminOrderProductionArtifact['kind']): {
  label: string;
  short: string;
} {
  switch (kind) {
    case 'png_300dpi':
      return { label: 'Download PNG (300 DPI)', short: 'PNG 300 DPI' };
    case 'pdf_sheet':
      return { label: 'Download PDF Production Sheet', short: 'PDF Sheet' };
    case 'svg_sanitized':
      return { label: 'Download SVG Vector', short: 'SVG' };
    case 'tiff_cmyk_icc':
      return { label: 'Download CMYK TIFF', short: 'CMYK TIFF' };
    default:
      return { label: 'Download Print File', short: 'File' };
  }
}

export const AdminOrder3DViewerModal: React.FC<AdminOrder3DViewerModalProps> = ({
  orderId,
  initialItemIndex = 0,
  initialTab = '3d',
  onClose,
}) => {
  const viewportRef = useRef<GarmentViewportHandle | null>(null);
  const createdBlobUrlsRef = useRef<string[]>([]);

  const [bundle, setBundle] = useState<AdminOrderDesignBundleResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'3d' | 'printing'>(initialTab);
  const [selectedItemIndex, setSelectedItemIndex] = useState(initialItemIndex);
  const [activeSide, setActiveSide] = useState<DesignSide>('front');
  const [assetUrlsById, setAssetUrlsById] = useState<Record<string, string>>({});
  const [artifactPreviewById, setArtifactPreviewById] = useState<Record<string, string>>({});
  const [hydratedDesignVersion, setHydratedDesignVersion] = useState(0);
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);
  const [downloadFeedback, setDownloadFeedback] = useState<string | null>(null);

  const registerBlobUrl = useCallback((url: string) => {
    createdBlobUrlsRef.current.push(url);
    return url;
  }, []);

  const designPrefix = useMemo(
    () => `admin-order-view-${orderId.replace(/[^a-zA-Z0-9_-]/g, '')}-`,
    [orderId],
  );

  // Close on Escape key
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  // Clean up temporary read-only design entries & blob object URLs on unmount
  useEffect(() => {
    return () => {
      removeReadOnlyOrderDesignEntries(designPrefix);
      for (const url of createdBlobUrlsRef.current) {
        URL.revokeObjectURL(url);
      }
      createdBlobUrlsRef.current = [];
    };
  }, [designPrefix]);

  const loadBundle = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAdminOrderDesignBundleApi(orderId);
      setBundle(data);
      const safeIdx =
        initialItemIndex >= 0 && initialItemIndex < data.itemDetails.length
          ? initialItemIndex
          : 0;
      setSelectedItemIndex(safeIdx);
      const firstSide = data.itemDetails[safeIdx]?.layers[0]?.side ?? 'front';
      setActiveSide(firstSide);

      // Hydrate immutable original uploaded assets into protected blob URLs
      const assetMap: Record<string, string> = {};
      await Promise.all(
        (data.originalAssets ?? []).map(async (asset) => {
          try {
            const url = await fetchAdminOrderAssetBlobUrl(data.order.id, asset.assetId);
            assetMap[asset.assetId] = registerBlobUrl(url);
          } catch {
            // Skip failed preview without breaking viewer
          }
        }),
      );
      setAssetUrlsById(assetMap);

      // Hydrate 300 DPI PNG print-ready previews for every zone job
      const previewMap: Record<string, string> = {};
      const pngArtifacts = data.itemDetails.flatMap((it) =>
        it.productionJobs.flatMap((j) =>
          j.artifacts.filter((a) => a.kind === 'png_300dpi'),
        ),
      );
      await Promise.all(
        pngArtifacts.map(async (art) => {
          try {
            const url = await fetchAdminOrderArtifactBlobUrl(data.order.id, art.id);
            previewMap[art.id] = registerBlobUrl(url);
          } catch {
            // Preview optional; direct download still available
          }
        }),
      );
      setArtifactPreviewById(previewMap);

      // Register read-only design entries in GRAPHIC_DESIGNS for any asset-backed or custom text layers
      removeReadOnlyOrderDesignEntries(designPrefix);
      for (const detail of data.itemDetails) {
        for (const layer of detail.layers) {
          const tempId = `${designPrefix}${detail.itemIndex}-${layer.id}`;
          if (layer.assetId && assetMap[layer.assetId]) {
            upsertReadOnlyOrderDesignEntry({
              id: tempId,
              name: layer.label,
              imageUrl: assetMap[layer.assetId],
              edition: detail.item.color,
            });
          } else if (
            (!layer.designId || !GRAPHIC_DESIGNS.some((d) => d.id === layer.designId)) &&
            layer.customText
          ) {
            const fallbackUrl = renderFallbackTextLayerDataUrl(
              layer.customText,
              detail.item.color,
              layer.textColor,
              layer.kind,
            );
            if (fallbackUrl) {
              upsertReadOnlyOrderDesignEntry({
                id: tempId,
                name: layer.label,
                imageUrl: fallbackUrl,
                edition: detail.item.color,
              });
            }
          }
        }
      }
      setHydratedDesignVersion((v) => v + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load 3D order design.');
    } finally {
      setLoading(false);
    }
  }, [orderId, initialItemIndex, designPrefix, registerBlobUrl]);

  useEffect(() => {
    void loadBundle();
  }, [loadBundle]);

  const activeItemDetail: AdminOrderItemDetail | null = useMemo(() => {
    if (!bundle || bundle.itemDetails.length === 0) return null;
    return bundle.itemDetails[selectedItemIndex] ?? bundle.itemDetails[0] ?? null;
  }, [bundle, selectedItemIndex]);

  // Convert immutable OrderSnapshotLayer[] -> PlacedDesign[] for GarmentViewport3D
  const viewportLayers: PlacedDesign[] = useMemo(() => {
    if (!activeItemDetail) return [];
    // Depend on hydratedDesignVersion so SidePrintCanvas re-renders after read-only designs register
    void hydratedDesignVersion;
    return activeItemDetail.layers
      .slice()
      .sort((a, b) => (a.layerOrder ?? 0) - (b.layerOrder ?? 0))
      .map((layer: AdminOrderLayerDetail) => {
        const tempId = `${designPrefix}${activeItemDetail.itemIndex}-${layer.id}`;
        const hasTempEntry = GRAPHIC_DESIGNS.some((d) => d.id === tempId);
        const hasCatalogEntry =
          Boolean(layer.designId) && GRAPHIC_DESIGNS.some((d) => d.id === layer.designId);
        const resolvedDesignId = hasTempEntry
          ? tempId
          : hasCatalogEntry && layer.designId
            ? layer.designId
            : GRAPHIC_DESIGNS[0]?.id ?? 'ascent-01-black';

        return {
          id: layer.id,
          designId: resolvedDesignId,
          side: layer.side,
          kind: layer.kind,
          sizeTier: layer.sizeTier,
          label: layer.label,
          customText: layer.customText,
          x: layer.x,
          y: layer.y,
          scale: layer.scale,
          rotation: layer.rotation,
          opacity: layer.opacity,
          visible: layer.visible !== false,
          removeBg: layer.removeBg ?? true,
          bgMode: layer.bgMode ?? 'edge',
          bgTolerance: layer.bgTolerance ?? 42,
        };
      });
  }, [activeItemDetail, designPrefix, hydratedDesignVersion]);

  const handleFocusAngle = (side: DesignSide) => {
    setActiveSide(side);
    viewportRef.current?.focusSide(side);
  };

  const handleDownloadArtifact = async (art: AdminOrderProductionArtifact) => {
    if (!bundle) return;
    setDownloadingKey(art.id);
    setDownloadFeedback(null);
    try {
      await downloadAdminOrderArtifactFile(bundle.order.id, art.id, art.filename);
      setDownloadFeedback(`Downloaded ${art.filename}`);
    } catch (err) {
      setDownloadFeedback(
        err instanceof Error ? err.message : 'Download failed. Please retry.',
      );
    } finally {
      setDownloadingKey(null);
    }
  };

  const handleDownloadOriginalAsset = async (
    assetId: string,
    originalFileName: string,
  ) => {
    if (!bundle) return;
    setDownloadingKey(assetId);
    setDownloadFeedback(null);
    try {
      await downloadAdminOrderAssetFile(bundle.order.id, assetId, originalFileName);
      setDownloadFeedback(`Downloaded original file ${originalFileName}`);
    } catch (err) {
      setDownloadFeedback(
        err instanceof Error ? err.message : 'Download failed. Please retry.',
      );
    } finally {
      setDownloadingKey(null);
    }
  };

  const statusText = bundle?.orderMeta?.marketplaceStatus
    ? ORDER_STATUS_LABELS[bundle.orderMeta.marketplaceStatus] ??
      bundle.orderMeta.marketplaceStatus
    : bundle?.order.status ?? 'confirmed';

  return (
    <div
      className="fixed inset-0 z-[120] bg-[#040716]/90 backdrop-blur-md flex items-center justify-center p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Admin 3D Order Design Viewer"
    >
      <div className="w-full max-w-[1440px] h-[94vh] rounded-2xl border border-[#2563EB]/30 bg-[#060A1F] text-white shadow-[0_24px_90px_rgba(0,0,0,0.75)] flex flex-col overflow-hidden">
        {/* Top Modal Header */}
        <header className="shrink-0 px-4 sm:px-6 py-3.5 bg-[#080E29] border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#2563EB] to-[#7C3AED] flex items-center justify-center shadow-lg shadow-[#2563EB]/30 shrink-0">
              <Box className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base sm:text-lg font-extrabold tracking-tight text-white truncate">
                  {bundle ? `Order ${bundle.order.orderNumber}` : 'Loading Order Design…'}
                </h2>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-[#7C3AED]/20 text-[#C084FC] border border-[#A855F7]/35">
                  <Lock className="w-3 h-3" /> Read-Only Snapshot
                </span>
                {bundle && (
                  <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-[#2563EB]/20 text-[#60A5FA] border border-[#2563EB]/35">
                    {statusText}
                  </span>
                )}
              </div>
              {bundle && (
                <p className="text-xs text-slate-300 mt-0.5 truncate">
                  {bundle.order.customerName} · {new Date(bundle.order.createdAt).toLocaleString()} ·{' '}
                  <span className="font-mono-tabular font-semibold text-white">
                    ${bundle.order.totalAmount.toFixed(2)}
                  </span>
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Mode Switcher */}
            <div className="inline-flex rounded-xl bg-black/50 p-1 border border-white/10">
              <button
                type="button"
                onClick={() => setActiveTab('3d')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  activeTab === '3d'
                    ? 'bg-[#2563EB] text-white shadow'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Box className="w-3.5 h-3.5" />
                3D Design Viewer
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('printing')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  activeTab === 'printing'
                    ? 'bg-[#7C3AED] text-white shadow'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Printer className="w-3.5 h-3.5" />
                Printing Details
              </button>
            </div>

            <button
              type="button"
              onClick={() => void loadBundle()}
              title="Refresh saved snapshot"
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close 3D Order Viewer"
              className="p-2 rounded-xl bg-white/5 hover:bg-rose-500/20 hover:text-rose-200 border border-white/10 text-slate-200 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Multiple Customized Items Switcher */}
        {bundle && bundle.itemDetails.length > 1 && (
          <div className="shrink-0 px-4 sm:px-6 py-2.5 bg-[#050819] border-b border-white/10 flex items-center gap-2 overflow-x-auto">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 shrink-0 mr-1">
              Customized Items ({bundle.itemDetails.length}):
            </span>
            {bundle.itemDetails.map((det) => {
              const isSelected = det.itemIndex === selectedItemIndex;
              const swatch =
                det.item.fabricToneHex ||
                (det.item.color === 'white' ? '#F3F2EC' : '#15161A');
              return (
                <button
                  key={det.item.id}
                  type="button"
                  onClick={() => {
                    setSelectedItemIndex(det.itemIndex);
                    const nextSide = det.layers[0]?.side ?? 'front';
                    setActiveSide(nextSide);
                  }}
                  className={`shrink-0 inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                    isSelected
                      ? 'bg-[#2563EB]/25 border-[#60A5FA] text-white'
                      : 'bg-white/[0.04] border-white/10 text-slate-300 hover:bg-white/[0.08]'
                  }`}
                >
                  <span
                    className="w-3 h-3 rounded-full border border-white/40"
                    style={{ backgroundColor: swatch }}
                  />
                  <span>
                    #{det.itemIndex + 1} {det.item.productTitle || det.item.garment}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {det.item.size} · Qty {det.item.quantity} · {det.layers.length} layers
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Download Status Banner */}
        {downloadFeedback && (
          <div className="shrink-0 px-6 py-2 bg-[#2563EB]/15 border-b border-[#2563EB]/30 flex items-center justify-between text-xs text-blue-100">
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#60A5FA]" />
              {downloadFeedback}
            </span>
            <button
              type="button"
              onClick={() => setDownloadFeedback(null)}
              className="text-slate-300 hover:text-white"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Main Content Body */}
        {loading ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-3 p-8 text-center">
            <RefreshCw className="w-8 h-8 text-[#60A5FA] animate-spin" />
            <p className="text-sm font-semibold text-white">
              Loading customer’s immutable 3D garment snapshot & production assets…
            </p>
            <p className="text-xs text-slate-400">
              Verified admin session · Private encrypted order assets
            </p>
          </div>
        ) : error ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-3 p-8 text-center">
            <AlertTriangle className="w-9 h-9 text-amber-400" />
            <p className="text-sm font-bold text-white">{error}</p>
            <button
              type="button"
              onClick={() => void loadBundle()}
              className="px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-xs font-bold text-white"
            >
              Retry Loading Design
            </button>
          </div>
        ) : !bundle || !activeItemDetail ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-3 p-8 text-center">
            <Box className="w-10 h-10 text-slate-500" />
            <p className="text-base font-bold text-white">
              No custom 3D design snapshot attached to this order.
            </p>
            <p className="text-xs text-slate-400 max-w-md">
              This order contains standard catalog items without custom printed layers.
            </p>
          </div>
        ) : activeTab === '3d' ? (
          /* ===================== TAB 1: INTERACTIVE 3D VIEWER ===================== */
          <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
            {/* 3D Interactive Stage */}
            <div className="lg:col-span-8 relative bg-[#030510] flex flex-col min-h-[380px] border-b lg:border-b-0 lg:border-r border-white/10">
              {/* Top Floating Spec Pill */}
              <div className="absolute top-3 left-3 right-3 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
                <div className="pointer-events-auto inline-flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-xl bg-[#060A1F]/85 backdrop-blur-md border border-white/15 text-xs">
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-white/40"
                    style={{
                      backgroundColor:
                        activeItemDetail.item.fabricToneHex ||
                        (activeItemDetail.item.color === 'white' ? '#F3F2EC' : '#15161A'),
                    }}
                  />
                  <span className="font-bold text-white">
                    {activeItemDetail.item.productTitle || activeItemDetail.item.garment}
                  </span>
                  <span className="text-slate-400">·</span>
                  <span className="text-slate-200">
                    {activeItemDetail.item.colorLabel || activeItemDetail.item.color}
                  </span>
                  <span className="text-slate-400">·</span>
                  <span className="font-mono-tabular font-bold text-[#60A5FA]">
                    Size {activeItemDetail.item.size}
                  </span>
                  <span className="text-slate-400">·</span>
                  <span className="font-mono-tabular text-slate-200">
                    Qty {activeItemDetail.item.quantity}
                  </span>
                </div>

                <div className="pointer-events-auto inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#060A1F]/85 backdrop-blur-md border border-[#A855F7]/30 text-[11px] font-semibold text-[#C084FC]">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Drag to orbit 360° · Scroll to zoom
                </div>
              </div>

              {/* Three.js Canvas */}
              <div className="flex-1 min-h-0 relative">
                <GarmentViewport3D
                  key={`${bundle.order.id}-${activeItemDetail.itemIndex}-${hydratedDesignVersion}`}
                  ref={viewportRef}
                  garment={activeItemDetail.item.garment}
                  color={activeItemDetail.item.color}
                  fabricToneHex={activeItemDetail.item.fabricToneHex}
                  size={activeItemDetail.item.size}
                  model3dUrl={activeItemDetail.item.model3dUrl}
                  printTechnique={
                    (activeItemDetail.item.printTechnique || 'dtg') as PrintTechniqueId
                  }
                  activeSide={activeSide}
                  layers={viewportLayers}
                  selectedLayerId={null}
                  interactionMode="rotate"
                  autoSpin={false}
                  readOnlyPreview={true}
                  showHandles={false}
                  stageTheme="obsidian"
                  onSelectLayer={() => {}}
                  onDesignMove={() => {}}
                />
              </div>

              {/* Simple Camera Controls Bar: Front, Back, Left, Right, Reset View, Zoom In, Zoom Out */}
              <div className="shrink-0 px-3 sm:px-4 py-3 bg-[#080E29]/95 border-t border-white/10 flex flex-wrap items-center justify-center gap-2">
                {(
                  [
                    { id: 'front', label: 'Front' },
                    { id: 'back', label: 'Back' },
                    { id: 'left_sleeve', label: 'Left' },
                    { id: 'right_sleeve', label: 'Right' },
                  ] as Array<{ id: DesignSide; label: string }>
                ).map((angle) => {
                  const isActive = activeSide === angle.id;
                  const countOnSide = activeItemDetail.layers.filter(
                    (l) => l.side === angle.id && l.visible !== false,
                  ).length;
                  return (
                    <button
                      key={angle.id}
                      type="button"
                      onClick={() => handleFocusAngle(angle.id)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
                        isActive
                          ? 'bg-[#2563EB] border-[#60A5FA] text-white shadow-md shadow-[#2563EB]/30'
                          : 'bg-white/[0.05] border-white/10 text-slate-200 hover:bg-white/10'
                      }`}
                    >
                      <span>{angle.label}</span>
                      {countOnSide > 0 && (
                        <span
                          className={`px-1.5 py-0.2 rounded-md text-[10px] font-mono-tabular ${
                            isActive ? 'bg-white/20 text-white' : 'bg-[#7C3AED]/30 text-[#C084FC]'
                          }`}
                        >
                          {countOnSide}
                        </span>
                      )}
                    </button>
                  );
                })}

                <div className="w-px h-6 bg-white/15 mx-1 hidden sm:block" />

                <button
                  type="button"
                  onClick={() => viewportRef.current?.resetCamera()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-white/[0.05] hover:bg-white/10 border border-white/10 text-slate-100 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-[#60A5FA]" />
                  Reset View
                </button>
                <button
                  type="button"
                  onClick={() => viewportRef.current?.zoomIn()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-white/[0.05] hover:bg-white/10 border border-white/10 text-slate-100 transition-colors"
                >
                  <ZoomIn className="w-3.5 h-3.5 text-[#60A5FA]" />
                  Zoom In
                </button>
                <button
                  type="button"
                  onClick={() => viewportRef.current?.zoomOut()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-white/[0.05] hover:bg-white/10 border border-white/10 text-slate-100 transition-colors"
                >
                  <ZoomOut className="w-3.5 h-3.5 text-[#60A5FA]" />
                  Zoom Out
                </button>
              </div>
            </div>

            {/* Right Sidebar: Item Specs + Exact Layer Stack */}
            <aside className="lg:col-span-4 bg-[#070C24] flex flex-col min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4">
              {/* Garment & Print Specification Summary */}
              <div className="rounded-2xl bg-[#0B1130] border border-white/10 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#60A5FA]">
                    Submitted Garment Configuration
                  </span>
                  <span className="text-[11px] font-mono-tabular text-slate-400">
                    v{activeItemDetail.item.manifestVersion}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="rounded-xl bg-black/35 border border-white/5 p-2.5">
                    <div className="text-[10px] uppercase tracking-wider text-slate-400">Product</div>
                    <div className="font-bold text-white mt-0.5 truncate">
                      {activeItemDetail.item.productTitle || activeItemDetail.item.garment}
                    </div>
                  </div>
                  <div className="rounded-xl bg-black/35 border border-white/5 p-2.5">
                    <div className="text-[10px] uppercase tracking-wider text-slate-400">Size & Qty</div>
                    <div className="font-bold text-white mt-0.5 font-mono-tabular">
                      {activeItemDetail.item.size} × {activeItemDetail.item.quantity}
                    </div>
                  </div>
                  <div className="rounded-xl bg-black/35 border border-white/5 p-2.5">
                    <div className="text-[10px] uppercase tracking-wider text-slate-400">Clothing Color</div>
                    <div className="font-bold text-white mt-0.5 flex items-center gap-1.5">
                      <span
                        className="w-3 h-3 rounded-full border border-white/40 shrink-0"
                        style={{
                          backgroundColor:
                            activeItemDetail.item.fabricToneHex ||
                            (activeItemDetail.item.color === 'white' ? '#F3F2EC' : '#15161A'),
                        }}
                      />
                      <span className="truncate">
                        {activeItemDetail.item.colorLabel || activeItemDetail.item.color}
                      </span>
                    </div>
                    {activeItemDetail.item.fabricToneHex && (
                      <div className="text-[10px] font-mono-tabular text-slate-400 mt-0.5">
                        {activeItemDetail.item.fabricToneHex}
                      </div>
                    )}
                  </div>
                  <div className="rounded-xl bg-black/35 border border-white/5 p-2.5">
                    <div className="text-[10px] uppercase tracking-wider text-slate-400">Print Method</div>
                    <div className="font-bold text-white mt-0.5 truncate">
                      {getPrintTechnique(activeItemDetail.item.printTechnique).shortLabel}
                    </div>
                  </div>
                </div>

                {/* Selected Print Sizes */}
                <div className="pt-1">
                  <div className="text-[10px] uppercase tracking-wider text-slate-400 mb-1.5">
                    Selected Print Sizes
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {activeItemDetail.printSizeCategories.map((sz) => (
                      <span
                        key={sz}
                        className="px-2.5 py-1 rounded-lg text-xs font-extrabold font-mono-tabular bg-[#7C3AED]/20 text-[#C084FC] border border-[#A855F7]/35"
                      >
                        Print {sz}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Exact Layer Stack */}
              <div className="rounded-2xl bg-[#0B1130] border border-white/10 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-white flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-[#A855F7]" />
                    Customer Design Layers ({activeItemDetail.layers.length})
                  </h3>
                  <span className="text-[10px] text-slate-400">Click layer to focus</span>
                </div>

                <div className="space-y-2">
                  {activeItemDetail.layers.map((layer, i) => {
                    const thumbUrl = layer.assetId ? assetUrlsById[layer.assetId] : undefined;
                    const isHidden = layer.visible === false;
                    return (
                      <button
                        key={layer.id}
                        type="button"
                        onClick={() => handleFocusAngle(layer.side)}
                        className={`w-full text-left rounded-xl p-3 border transition-all ${
                          activeSide === layer.side
                            ? 'bg-[#2563EB]/15 border-[#2563EB]/50'
                            : 'bg-black/35 border-white/10 hover:border-white/25'
                        } ${isHidden ? 'opacity-60' : ''}`}
                      >
                        <div className="flex items-start gap-2.5">
                          <div className="w-11 h-11 rounded-lg bg-[#060A1F] border border-white/10 flex items-center justify-center overflow-hidden shrink-0">
                            {thumbUrl ? (
                              <img
                                src={thumbUrl}
                                alt={layer.label}
                                className="w-full h-full object-contain p-1"
                              />
                            ) : (
                              <Sparkles className="w-4 h-4 text-[#60A5FA]" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-white truncate">
                                #{i + 1} {layer.label}
                              </span>
                              <span className="shrink-0 px-1.5 py-0.5 rounded text-[10px] font-extrabold font-mono-tabular bg-[#7C3AED]/25 text-[#C084FC] border border-[#A855F7]/30">
                                {layer.printSizeCategory}
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[10px]">
                              <span className="px-1.5 py-0.5 rounded bg-[#2563EB]/20 text-[#60A5FA] font-semibold">
                                {SIDE_LABELS[layer.side]}
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-white/10 text-slate-300 font-medium capitalize">
                                {(layer.artworkSourceType || 'library').replace('_', ' ')}
                              </span>
                              {isHidden ? (
                                <span className="inline-flex items-center gap-0.5 text-amber-300">
                                  <EyeOff className="w-3 h-3" /> Hidden
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-0.5 text-emerald-300">
                                  <Eye className="w-3 h-3" /> Visible
                                </span>
                              )}
                            </div>
                            <div className="mt-1.5 grid grid-cols-3 gap-1 text-[10px] font-mono-tabular text-slate-400">
                              <span>
                                {layer.metrics.widthCm}×{layer.metrics.heightCm} cm
                              </span>
                              <span>
                                X:{layer.metrics.centerXmm} Y:{layer.metrics.centerYmm} mm
                              </span>
                              <span>Rot: {layer.rotation}°</span>
                            </div>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Jump to Printing Details CTA */}
              <button
                type="button"
                onClick={() => setActiveTab('printing')}
                className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#7C3AED] hover:opacity-95 text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-lg shadow-[#2563EB]/25 transition-opacity"
              >
                <Printer className="w-4 h-4" />
                Open Printing Details & Production Files
              </button>
            </aside>
          </div>
        ) : (
          /* ===================== TAB 2: PRINTING DETAILS & FILES ===================== */
          <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-6 bg-[#060A1F]">
            {/* Section 1: Print-Ready Zone Artwork & Real Production File Downloads */}
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm sm:text-base font-extrabold text-white flex items-center gap-2">
                    <Printer className="w-4 h-4 text-[#60A5FA]" />
                    Print-Ready Artwork by Print Area
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Server-rendered 300 DPI production files generated directly from the customer’s saved design layers (not low-resolution screenshots).
                  </p>
                </div>
                <span className="text-xs font-mono-tabular px-2.5 py-1 rounded-lg bg-[#0B1130] border border-white/10 text-slate-200">
                  {activeItemDetail.item.productTitle || activeItemDetail.item.garment} · Size {activeItemDetail.item.size} · {activeItemDetail.item.colorLabel || activeItemDetail.item.color}
                </span>
              </div>

              {activeItemDetail.productionJobs.length === 0 ? (
                <div className="rounded-2xl bg-[#0B1130] border border-white/10 p-6 text-center text-xs text-slate-400">
                  No printable production sheets queued for this item.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {activeItemDetail.productionJobs.map((job) => {
                    const pngArt = job.artifacts.find((a) => a.kind === 'png_300dpi');
                    const previewUrl = pngArt ? artifactPreviewById[pngArt.id] : undefined;
                    const zoneLayers = activeItemDetail.layers.filter(
                      (l) => l.side === job.zoneSide,
                    );
                    const zoneSizeLabel =
                      zoneLayers[0]?.metrics
                        ? `${zoneLayers[0].metrics.zoneWidthMm} × ${zoneLayers[0].metrics.zoneHeightMm} mm`
                        : 'Standard Platen';

                    return (
                      <div
                        key={job.id}
                        className="rounded-2xl bg-[#0B1130] border border-white/10 overflow-hidden flex flex-col"
                      >
                        <div className="px-4 py-3 bg-[#080E29] border-b border-white/10 flex items-center justify-between gap-2">
                          <div>
                            <div className="text-xs font-extrabold text-white uppercase tracking-wide">
                              Print-Ready {SIDE_LABELS[job.zoneSide]} Artwork
                            </div>
                            <div className="text-[11px] text-slate-400 font-mono-tabular mt-0.5">
                              Platen: {zoneSizeLabel} · {getPrintTechnique(job.technique).shortLabel} · {zoneLayers.length}{' '}
                              {zoneLayers.length === 1 ? 'layer' : 'layers'}
                            </div>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                              job.status === 'completed'
                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                                : job.status === 'failed'
                                  ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                                  : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                            }`}
                          >
                            {job.status}
                          </span>
                        </div>

                        {/* Print-Ready Artwork Preview */}
                        <div className="p-4 flex flex-col sm:flex-row gap-4 items-center">
                          <div
                            className="w-44 h-48 rounded-xl border border-white/15 shrink-0 flex items-center justify-center overflow-hidden p-2"
                            style={{
                              backgroundImage:
                                'linear-gradient(45deg, #0F172A 25%, #1E293B 25%, #1E293B 50%, #0F172A 50%, #0F172A 75%, #1E293B 75%, #1E293B 100%)',
                              backgroundSize: '16px 16px',
                            }}
                          >
                            {previewUrl ? (
                              <img
                                src={previewUrl}
                                alt={`Print-ready ${SIDE_LABELS[job.zoneSide]} artwork`}
                                className="max-w-full max-h-full object-contain"
                              />
                            ) : (
                              <div className="text-center text-[11px] text-slate-400 px-2">
                                <FileImage className="w-6 h-6 mx-auto mb-1 text-slate-500" />
                                Print sheet ready for download
                              </div>
                            )}
                          </div>

                          <div className="flex-1 w-full space-y-2">
                            {pngArt && (
                              <div className="text-[11px] font-mono-tabular text-slate-300 bg-black/35 rounded-lg px-3 py-2 border border-white/5">
                                Resolution:{' '}
                                <span className="text-white font-bold">
                                  {pngArt.widthPx ?? '—'} × {pngArt.heightPx ?? '—'} px @ {pngArt.dpi ?? 300} DPI
                                </span>
                              </div>
                            )}

                            {job.dpiWarnings.length > 0 && (
                              <div className="text-[11px] text-amber-200 bg-amber-500/10 border border-amber-500/30 rounded-lg px-3 py-2 flex items-start gap-1.5">
                                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-400" />
                                <span>{job.dpiWarnings[0]}</span>
                              </div>
                            )}

                            {/* Real Production File Download Buttons */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                              {job.artifacts.map((art) => {
                                const meta = artifactButtonLabel(art.kind);
                                const isBusy = downloadingKey === art.id;
                                const Icon =
                                  art.kind === 'pdf_sheet'
                                    ? FileText
                                    : art.kind === 'svg_sanitized'
                                      ? FileCode2
                                      : FileImage;
                                return (
                                  <button
                                    key={art.id}
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => void handleDownloadArtifact(art)}
                                    className={`inline-flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-bold border transition-colors ${
                                      art.kind === 'png_300dpi'
                                        ? 'bg-[#2563EB] hover:bg-[#1D4ED8] border-[#60A5FA]/50 text-white'
                                        : art.kind === 'pdf_sheet'
                                          ? 'bg-[#7C3AED] hover:bg-[#6D28D9] border-[#C084FC]/40 text-white'
                                          : 'bg-white/[0.06] hover:bg-white/12 border-white/15 text-slate-100'
                                    }`}
                                  >
                                    <span className="inline-flex items-center gap-1.5 truncate">
                                      <Icon className="w-3.5 h-3.5 shrink-0" />
                                      <span className="truncate">{meta.short}</span>
                                    </span>
                                    <span className="inline-flex items-center gap-1 text-[10px] opacity-85 shrink-0 font-mono-tabular">
                                      {formatBytes(art.byteLength)}
                                      <Download className="w-3 h-3" />
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Section 2: Immutable Original Uploaded Images */}
            <section className="space-y-3">
              <h3 className="text-sm sm:text-base font-extrabold text-white flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-[#C084FC]" />
                Original Uploaded Images & Order Assets ({bundle.originalAssets.length})
              </h3>
              {bundle.originalAssets.length === 0 ? (
                <div className="rounded-2xl bg-[#0B1130] border border-white/10 p-4 text-xs text-slate-400">
                  No custom uploaded images attached to this order (uses official Design Library templates).
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {bundle.originalAssets.map((asset) => {
                    const url = assetUrlsById[asset.assetId];
                    const isBusy = downloadingKey === asset.assetId;
                    return (
                      <div
                        key={asset.assetId}
                        className="rounded-2xl bg-[#0B1130] border border-white/10 p-3.5 flex items-center gap-3"
                      >
                        <div className="w-16 h-16 rounded-xl bg-black/50 border border-white/10 flex items-center justify-center overflow-hidden shrink-0 p-1">
                          {url ? (
                            <img
                              src={url}
                              alt={asset.originalFileName}
                              className="max-w-full max-h-full object-contain"
                            />
                          ) : (
                            <ImageIcon className="w-5 h-5 text-slate-500" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold text-white truncate">
                            {asset.originalFileName}
                          </div>
                          <div className="text-[11px] font-mono-tabular text-slate-400 mt-0.5">
                            {asset.width && asset.height ? `${asset.width}×${asset.height}px · ` : ''}
                            {formatBytes(asset.sizeBytes)}
                          </div>
                          <div className="mt-2">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                void handleDownloadOriginalAsset(
                                  asset.assetId,
                                  asset.originalFileName,
                                )
                              }
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#2563EB]/20 hover:bg-[#2563EB]/35 border border-[#60A5FA]/40 text-[#93C5FD] text-[11px] font-bold transition-colors"
                            >
                              <Download className="w-3 h-3" />
                              {isBusy ? 'Downloading…' : 'Download Original'}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Section 3: Physical Print Dimensions, Positions & Print Size Categories Table */}
            <section className="space-y-3">
              <h3 className="text-sm sm:text-base font-extrabold text-white flex items-center gap-2">
                <Ruler className="w-4 h-4 text-[#60A5FA]" />
                Exact Print Dimensions, Placement & Print Size Categories
              </h3>
              <div className="rounded-2xl bg-[#0B1130] border border-white/10 overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#080E29] text-[11px] uppercase tracking-wider text-slate-400 border-b border-white/10">
                      <th className="py-3 px-4">Order</th>
                      <th className="py-3 px-4">Design / Layer</th>
                      <th className="py-3 px-4">Print Area</th>
                      <th className="py-3 px-4">Print Size</th>
                      <th className="py-3 px-4">Dimensions (mm / cm)</th>
                      <th className="py-3 px-4">300 DPI Pixels</th>
                      <th className="py-3 px-4">Print Position (X, Y)</th>
                      <th className="py-3 px-4">Rotation</th>
                      <th className="py-3 px-4">Bounds</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {activeItemDetail.layers.map((layer, idx) => (
                      <tr key={layer.id} className="hover:bg-white/[0.02]">
                        <td className="py-3 px-4 font-mono-tabular text-slate-400">#{idx + 1}</td>
                        <td className="py-3 px-4">
                          <div className="font-bold text-white">{layer.label}</div>
                          <div className="text-[10px] text-slate-400 capitalize">
                            {(layer.artworkSourceType || 'library').replace('_', ' ')}
                            {layer.customText ? ` · "${layer.customText}"` : ''}
                          </div>
                        </td>
                        <td className="py-3 px-4 font-semibold text-[#60A5FA]">
                          {SIDE_LABELS[layer.side]}
                        </td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded-md font-mono-tabular font-extrabold bg-[#7C3AED]/25 text-[#C084FC] border border-[#A855F7]/35">
                            {layer.printSizeCategory}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono-tabular text-slate-200">
                          {layer.metrics.widthMm} × {layer.metrics.heightMm} mm
                          <div className="text-[10px] text-slate-400">
                            ({layer.metrics.widthCm} × {layer.metrics.heightCm} cm)
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono-tabular text-slate-300">
                          {layer.metrics.pixelWidthAt300Dpi} × {layer.metrics.pixelHeightAt300Dpi} px
                        </td>
                        <td className="py-3 px-4 font-mono-tabular text-slate-200">
                          X: {layer.metrics.centerXmm >= 0 ? '+' : ''}
                          {layer.metrics.centerXmm} mm, Y: {layer.metrics.centerYmm >= 0 ? '+' : ''}
                          {layer.metrics.centerYmm} mm
                        </td>
                        <td className="py-3 px-4 font-mono-tabular text-slate-300">
                          {layer.rotation}°
                        </td>
                        <td className="py-3 px-4">
                          {layer.metrics.withinSafeBounds ? (
                            <span className="text-emerald-300 font-semibold">Safe</span>
                          ) : layer.metrics.withinBleedBounds ? (
                            <span className="text-amber-300 font-semibold">Near Edge</span>
                          ) : (
                            <span className="text-rose-300 font-semibold">Clipped</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
};
