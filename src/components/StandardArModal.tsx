import { useEffect, useState } from 'react';
import { Check, Copy, QrCode, Smartphone, X } from 'lucide-react';
import { ClothProductThumbnail } from './ClothProductThumbnail';
import type { GarmentColor, GarmentType } from '../types/studio';

interface StandardArModalProps {
  open: boolean;
  garment: GarmentType;
  garmentLabel: string;
  color: GarmentColor;
  toneHex?: string;
  glbUrl?: string;
  usdzUrl?: string;
  onExportCustomizedGlb?: () => Promise<string | null>;
  onExportCustomizedUsdz?: () => Promise<string | null>;
  onClose: () => void;
  onOpenLiveBeta?: () => void;
}

export function StandardArModal({
  open,
  garment,
  garmentLabel,
  color,
  toneHex,
  glbUrl,
  usdzUrl,
  onExportCustomizedGlb,
  onExportCustomizedUsdz,
  onClose,
  onOpenLiveBeta,
}: StandardArModalProps) {
  const [viewerReady, setViewerReady] = useState(false);
  const [liveGlbUrl, setLiveGlbUrl] = useState<string | null>(null);
  const [liveUsdzUrl, setLiveUsdzUrl] = useState<string | null>(null);
  const [exportingAr, setExportingAr] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [qrError, setQrError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  const shareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}?arGarment=${encodeURIComponent(garment)}&arColor=${encodeURIComponent(toneHex || color)}`
      : '';

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    let createdGlb: string | null = null;
    let createdUsdz: string | null = null;
    setIsMobile(/Android|iPhone|iPad|iPod/i.test(navigator.userAgent));
    setLiveGlbUrl(null);
    setLiveUsdzUrl(null);

    const prepareArAssets = async () => {
      setExportingAr(true);
      try {
        // Prefer real-time exported GLB/USDZ carrying the customer's exact artwork and fabric color
        const [exportedGlb, exportedUsdz] = await Promise.all([
          onExportCustomizedGlb ? onExportCustomizedGlb().catch(() => null) : Promise.resolve(null),
          onExportCustomizedUsdz ? onExportCustomizedUsdz().catch(() => null) : Promise.resolve(null),
        ]);
        if (cancelled) {
          if (exportedGlb) URL.revokeObjectURL(exportedGlb);
          if (exportedUsdz) URL.revokeObjectURL(exportedUsdz);
          return;
        }
        if (exportedGlb) {
          createdGlb = exportedGlb;
          setLiveGlbUrl(exportedGlb);
        }
        if (exportedUsdz) {
          createdUsdz = exportedUsdz;
          setLiveUsdzUrl(exportedUsdz);
        }
        const effectiveGlb = exportedGlb || glbUrl;
        if (effectiveGlb) {
          await import('@google/model-viewer');
          if (!cancelled) setViewerReady(true);
        } else {
          if (!cancelled) setViewerReady(false);
        }
      } catch {
        if (!cancelled) setViewerReady(false);
      } finally {
        if (!cancelled) setExportingAr(false);
      }
    };

    void prepareArAssets();

    if (shareUrl) {
      setQrError(null);
      fetch('/api/ar/qr', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: shareUrl }),
      })
        .then((r) => r.json())
        .then((data) => {
          if (!cancelled) {
            if (data?.dataUrl) setQrDataUrl(data.dataUrl);
            else setQrError(data?.error || 'Could not generate QR code.');
          }
        })
        .catch(() => {
          if (!cancelled) setQrError('Could not generate QR code.');
        });
    }

    return () => {
      cancelled = true;
      if (createdGlb) URL.revokeObjectURL(createdGlb);
      if (createdUsdz) URL.revokeObjectURL(createdUsdz);
    };
  }, [open, glbUrl, shareUrl, onExportCustomizedGlb, onExportCustomizedUsdz]);

  if (!open) return null;

  const activeGlbSrc = liveGlbUrl || glbUrl;
  const activeUsdzSrc = liveUsdzUrl || usdzUrl;
  const ModelViewerTag = 'model-viewer' as unknown as React.ElementType;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#040713]/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Standard WebAR Preview"
    >
      <div className="relative w-full max-w-2xl overflow-hidden rounded-2xl border border-[#232E66] bg-[#0B1130] text-[#F3F1FF] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#232E66] px-5 py-4">
          <div>
            <h2 className="font-display text-lg font-bold">View {garmentLabel} in AR</h2>
            <p className="text-xs text-[#A7B0D6]">
              Level A Standard WebAR · WebXR, Android Scene Viewer &amp; iOS Quick Look
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AR modal"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#232E66] text-[#A7B0D6] hover:bg-[#121A44] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid gap-5 p-5 md:grid-cols-2">
          <div className="flex flex-col items-center justify-center overflow-hidden rounded-xl border border-[#232E66] bg-[#060A1F] p-3">
            {activeGlbSrc && viewerReady ? (
              <div className="w-full space-y-2">
                <ModelViewerTag
                  src={activeGlbSrc}
                  ios-src={activeUsdzSrc || undefined}
                  alt={`${garmentLabel} customized AR 3D Model`}
                  ar
                  ar-modes="webxr scene-viewer quick-look"
                  camera-controls
                  shadow-intensity="0.8"
                  style={{ width: '100%', height: '260px', backgroundColor: 'transparent' }}
                />
                <p className="text-center text-[10.5px] text-emerald-300">
                  {liveGlbUrl
                    ? 'Customized garment exported live for AR placement.'
                    : 'Using licensed production GLB/USDZ model.'}
                </p>
              </div>
            ) : (
              <div className="flex w-full flex-col items-center gap-3 py-4 text-center">
                <div className="h-44 w-40 overflow-hidden rounded-xl bg-white p-2">
                  <ClothProductThumbnail
                    garment={garment}
                    color={color}
                    toneHex={toneHex}
                    side="front"
                    preferStudioWhite
                    className="h-full w-full object-contain"
                  />
                </div>
                <p className="max-w-xs text-[11.5px] leading-relaxed text-[#A7B0D6]">
                  {exportingAr
                    ? 'Exporting customized garment into GLB/USDZ for AR…'
                    : 'No GLB/USDZ model is ready for this garment yet. Upload a licensed GLB/USDZ asset in Admin to enable native room-scale placement.'}
                </p>
              </div>
            )}
          </div>

          <div className="flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.06em] text-[#93C5FD]">
                <QrCode className="h-4 w-4" />
                <span>{isMobile ? 'Mobile AR Handoff Ready' : 'Scan to Open on Phone'}</span>
              </div>
              {qrDataUrl ? (
                <div className="inline-flex rounded-xl bg-white p-2.5 shadow-sm">
                  <img
                    src={qrDataUrl}
                    alt="QR code to open customized garment AR link on mobile"
                    className="h-36 w-36"
                  />
                </div>
              ) : (
                <div className="flex h-36 w-36 items-center justify-center rounded-xl border border-[#232E66] bg-[#060A1F] text-xs text-[#A7B0D6]">
                  {qrError || 'Generating QR…'}
                </div>
              )}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(shareUrl).then(() => {
                      setCopied(true);
                      setTimeout(() => setCopied(false), 1800);
                    });
                  }}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#232E66] bg-[#121A44] px-3.5 text-xs font-semibold text-[#E2E8F0] hover:border-[#3B82F6]"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copied ? 'Link Copied' : 'Copy AR Link'}</span>
                </button>
              </div>
            </div>

            {onOpenLiveBeta && (
              <div className="rounded-xl border border-[#232E66] bg-[#060A1F] p-3">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#C084FC]">
                  <Smartphone className="h-3.5 w-3.5" />
                  <span>Live Camera Torso Preview (Beta)</span>
                </div>
                <p className="mt-1 text-[11px] text-[#A7B0D6]">
                  Test real-time MediaPipe shoulder tracking in your browser camera.
                </p>
                <button
                  type="button"
                  onClick={onOpenLiveBeta}
                  className="mt-2.5 h-9 w-full rounded-lg bg-[#2563EB] text-xs font-semibold text-white hover:bg-[#1D4ED8]"
                >
                  Launch MediaPipe AR Beta
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
