import { useEffect, useState } from 'react';
import { Download, Printer, ShieldCheck, X } from 'lucide-react';
import { auth } from '../lib/firebase';
import { GRAPHIC_DESIGNS, getDesignPreviewUrl } from '../data/designs';
import {
  PRINT_TECHNIQUES,
  calculateTechniqueSurchargeUsd,
  getPrintTechnique,
  type PrintTechniqueId,
} from '../lib/printTechniques';
import {
  buildDefaultPrintZones,
} from '../lib/garmentManifest';
import { normalizedToPhysicalPlacement } from '../lib/printCoordinates';
import type { DesignSide, GarmentSize, GarmentType, PlacedDesign } from '../types/studio';
import { localizeSideLabel } from '../lib/catalogLocalization';
import { phrasesFor } from '../lib/uiPhrases';
import type { LocaleCode } from '../types/marketplace';

interface PrintProofModalProps {
  locale?: LocaleCode;
  /** Shows a dollar amount in the shopper's currency. */
  money: (usd: number) => string;
  open: boolean;
  garment: GarmentType;
  garmentLabel: string;
  garmentColorHex: string;
  size: GarmentSize;
  activeSide: DesignSide;
  layers: PlacedDesign[];
  printTechnique?: PrintTechniqueId;
  onTechniqueChange?: (technique: PrintTechniqueId) => void;
  onClose: () => void;
}

interface GeneratedJob {
  id: string;
  dpiWarnings: string[];
  accessToken?: string;
  artifacts: Array<{ id: string; format: string; filename: string; colorSpace: string; byteLength: number }>;
}

async function getOptionalAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  try {
    const token = await auth.currentUser?.getIdToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  } catch {
    // Guest session uses per-job accessToken
  }
  return headers;
}

export function PrintProofModal({
  locale = 'en',
  money,
  open,
  garment,
  garmentLabel,
  garmentColorHex,
  size,
  activeSide,
  layers,
  printTechnique,
  onTechniqueChange,
  onClose,
}: PrintProofModalProps) {
  const tr = phrasesFor(locale);
  const [technique, setTechnique] = useState<PrintTechniqueId>(printTechnique ?? 'dtg');
  const [quantity, setQuantity] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [generated, setGenerated] = useState<GeneratedJob | null>(null);
  const [serverPrice, setServerPrice] = useState<{
    unitPriceUsd: number;
    totalUsd: number;
  } | null>(null);

  useEffect(() => {
    if (open && printTechnique) {
      setTechnique(printTechnique);
    }
  }, [open, printTechnique]);

  const sideLayers = layers.filter((l) => l.side === activeSide);
  const zone = buildDefaultPrintZones([activeSide], garment)[0];
  const tech = getPrintTechnique(technique);

  useEffect(() => {
    if (!open) return;
    let stale = false;
    fetch('/api/customization/price', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        garmentType: garment,
        size,
        technique,
        quantity,
        layers: layers.map((l) => ({
          id: l.id,
          kind: l.kind,
          sizeTier: l.sizeTier,
          customText: l.customText,
          side: l.side,
          x: l.x,
          y: l.y,
          scale: l.scale,
          rotation: l.rotation,
        })),
      }),
    })
      .then((r) => r.json())
      .then((d) => {
        if (!stale) setServerPrice(typeof d?.unitPriceUsd === 'number' ? d : null);
      })
      .catch(() => {
        if (!stale) setServerPrice(null);
      });
    return () => {
      stale = true;
    };
  }, [open, garment, size, technique, quantity, layers]);

  if (!open) return null;

  const handleGenerate = async () => {
    setBusy(true);
    setError(null);
    try {
      const headers = await getOptionalAuthHeaders();
      const res = await fetch('/api/production/generate', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          garmentType: garment,
          garmentLabel,
          garmentColorHex,
          size,
          technique,
          zoneSide: activeSide,
          layers: sideLayers.map((l) => {
            const raw = l as unknown as Record<string, unknown>;
            const designMeta = GRAPHIC_DESIGNS.find((d) => d.id === l.designId);
            const isLightCloth = garmentColorHex.toLowerCase().startsWith('#f');
            const resolvedDataUrl = designMeta
              ? getDesignPreviewUrl(designMeta, isLightCloth ? 'white' : 'black', 1024)
              : undefined;
            const rawSvgData =
              designMeta?.isAiGenerated && designMeta.imageSrc?.startsWith('data:image/svg+xml')
                ? (() => {
                    try {
                      const idx = designMeta.imageSrc.indexOf(',');
                      return idx >= 0
                        ? decodeURIComponent(designMeta.imageSrc.slice(idx + 1))
                        : undefined;
                    } catch {
                      return undefined;
                    }
                  })()
                : undefined;
            const effectiveDataUrl =
              typeof raw.dataUrl === 'string' && raw.dataUrl.startsWith('data:image/')
                ? raw.dataUrl
                : resolvedDataUrl && resolvedDataUrl.startsWith('data:image/')
                  ? resolvedDataUrl
                  : undefined;
            return {
              id: l.id,
              label: l.label || l.customText || l.designId,
              side: l.side,
              x: l.x,
              y: l.y,
              scale: l.scale,
              rotation: l.rotation,
              mirrored: Boolean(raw.mirrored),
              opacity: typeof l.opacity === 'number' ? l.opacity : 1,
              ...(effectiveDataUrl ? { dataUrl: effectiveDataUrl } : {}),
              ...(rawSvgData ? { svgText: rawSvgData } : {}),
              customText: l.customText,
              textColor:
                typeof raw.textColor === 'string'
                  ? raw.textColor
                  : isLightCloth
                    ? '#0F172A'
                    : '#FFFFFF',
            };
          }),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) throw new Error(data?.error || tr('Export failed.'));
      setGenerated({ ...data.job, accessToken: data.accessToken });
    } catch (err) {
      setError(err instanceof Error ? err.message : tr('Unable to export production files.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#040713]/85 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={tr('Print Technique & Production Files')}
    >
      <div className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#232E66] bg-[#0B1130] text-[#F3F1FF] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#232E66] px-5 py-4">
          <div>
            <h2 className="font-display text-lg font-bold">
              {tr('Print Technique & Production Proof')}
            </h2>
            <p className="text-xs text-[#A7B0D6]">
              {garmentLabel} ({size}) · {tr(zone.label)}: {zone.widthMm}×{zone.heightMm} {tr('mm')} · {tr('Bleed')} {zone.bleedMm} {tr('mm')} · {tr('Safe')} {zone.safeMarginMm} {tr('mm')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={tr('Close print proof modal')}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#232E66] text-[#A7B0D6] hover:bg-[#121A44] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <div>
            <label className="text-xs font-semibold uppercase tracking-[0.06em] text-[#93C5FD]">
              {tr('Select Printing Technique')}
            </label>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {PRINT_TECHNIQUES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTechnique(item.id);
                    onTechniqueChange?.(item.id);
                  }}
                  className={`rounded-xl border px-2.5 py-2 text-left text-xs transition-colors ${
                    technique === item.id
                      ? 'border-[#3B82F6] bg-[#172554] text-white'
                      : 'border-[#232E66] bg-[#060A1F] text-[#CBD5E1] hover:border-[#3B82F6]/60'
                  }`}
                >
                  <div className="font-semibold">{item.shortLabel}</div>
                  <div className="font-mono-tabular text-[10px] text-[#94A3B8]">
                    {item.surface.thicknessMm} mm relief
                  </div>
                </button>
              ))}
            </div>
            <div className="mt-2 flex items-start gap-1.5 rounded-lg border border-[#232E66] bg-[#060A1F] p-2.5 text-[11px] text-[#A7B0D6]">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#60A5FA]" />
              <span>{tech.constraints.manufacturingNote}</span>
            </div>
          </div>

          {/* Physical mm layer placement preview */}
          <div className="rounded-xl border border-[#232E66] bg-[#060A1F] p-3 text-xs">
            <div className="font-semibold text-[#F3F1FF]">
              {tr('Physical Coordinates')} ({localizeSideLabel(activeSide, locale)}, {tr('Size')} {size})
            </div>
            {sideLayers.length === 0 ? (
              <p className="mt-1 text-[11px] text-[#94A3B8]">
                {tr('No layers placed on this side yet. You can still generate a template production sheet.')}
              </p>
            ) : (
              <div className="mt-2 space-y-1">
                {sideLayers.map((l) => {
                  const p = normalizedToPhysicalPlacement(zone, l, size);
                  const surcharge = calculateTechniqueSurchargeUsd(technique, p.areaMm2, quantity);
                  return (
                    <div key={l.id} className="flex flex-wrap justify-between gap-2 font-mono-tabular text-[11px] text-[#CBD5E1]">
                      <span>{l.label || l.customText || l.designId}</span>
                      <span>
                        ({p.centerXmm}, {p.centerYmm}) {tr('mm')} · {p.widthMm}×{p.heightMm} {tr('mm')} ·{' '}
                        {p.withinSafeBounds ? tr('Safe OK') : tr('Outside Safe')}
                        {technique !== 'dtg' && ` · +${money(surcharge)}`}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Quantity & server-verified total */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#232E66] bg-[#060A1F] px-4 py-3">
            <label className="flex items-center gap-2 text-xs">
              <span className="text-[#94A3B8]">{tr('Run Qty')}:</span>
              <input
                type="number"
                min={1}
                max={500}
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, Math.min(500, Number(e.target.value) || 1)))}
                className="h-8 w-20 rounded-lg border border-[#253268] bg-[#0B1130] px-2 font-mono-tabular text-xs text-white"
              />
            </label>
            {serverPrice && (
              <div className="text-right">
                <div className="font-mono-tabular text-lg font-extrabold text-white">
                  {money(serverPrice.totalUsd)}
                </div>
                <div className="text-[10.5px] text-[#94A3B8]">
                  {tr('Server-verified')} · {money(serverPrice.unitPriceUsd)} / {tr('unit')}
                </div>
              </div>
            )}
          </div>

          {error && <p className="text-xs font-semibold text-red-400">{error}</p>}

          <button
            type="button"
            onClick={() => void handleGenerate()}
            disabled={busy}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#2563EB] text-sm font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-60"
          >
            <Printer className="h-4 w-4" />
            <span>
              {busy
                ? tr('Generating PNG, PDF, SVG & CMYK TIFF…')
                : tr('Generate Production Files (PNG · PDF · SVG · CMYK TIFF)')}
            </span>
          </button>

          {generated && (
            <div className="space-y-2 rounded-xl border border-emerald-500/40 bg-emerald-950/20 p-4">
              <div className="text-xs font-semibold text-emerald-300">
                {tr('Production Bundle Ready')} ({generated.id})
              </div>
              {generated.dpiWarnings.length > 0 && (
                <div className="text-[11px] text-amber-300">
                  {generated.dpiWarnings.join(' · ')}
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                {generated.artifacts.map((art) => (
                  <a
                    key={art.id}
                    href={`/api/production/artifacts/${encodeURIComponent(art.id)}/download${generated.accessToken ? `?token=${encodeURIComponent(generated.accessToken)}` : ''}`}
                    download={art.filename}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#3B82F6]/50 bg-[#121E4C] px-3 text-[11.5px] font-semibold text-[#93C5FD] hover:bg-[#1D2D70]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>
                      {art.format === 'png_300dpi'
                        ? 'PNG 300 DPI'
                        : art.format === 'tiff_cmyk_icc'
                          ? 'CMYK TIFF'
                          : art.format === 'svg_sanitized'
                            ? 'Sanitized SVG'
                            : 'PDF Sheet'}
                    </span>
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
