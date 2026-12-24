import { useEffect, useRef, useState } from 'react';
import { Check, Copy, QrCode, Smartphone, X } from 'lucide-react';
import { ClothProductThumbnail } from './ClothProductThumbnail';
import type { GarmentColor, GarmentType } from '../types/studio';
import { phrasesFor } from '../lib/uiPhrases';
import type { LocaleCode } from '../types/marketplace';

interface StandardArModalProps {
  locale?: LocaleCode;
  open: boolean;
  garment: GarmentType;
  garmentLabel: string;
  color: GarmentColor;
  toneHex?: string;
  /** Uploaded model, used if the garment on the stage can't be exported. */
  glbUrl?: string;
  /** Object URL of a GLB of the garment as designed; this window revokes it. */
  onExportCustomizedGlb: () => Promise<string>;
  onClose: () => void;
  onOpenLiveBeta?: () => void;
}

type ModelViewer = HTMLElement & { canActivateAR: boolean };

// Google AI Studio's development preview, which only its signed-in developer can open
const isPrivatePreview = () => window.location.hostname.startsWith('ais-dev-');

export function StandardArModal({
  locale = 'en',
  open,
  garment,
  garmentLabel,
  color,
  toneHex,
  glbUrl,
  onExportCustomizedGlb,
  onClose,
  onOpenLiveBeta,
}: StandardArModalProps) {
  const tr = phrasesFor(locale);
  const [model, setModel] = useState<{ url: string; live: boolean } | null>(null);
  const [modelError, setModelError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [arSupported, setArSupported] = useState<boolean | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [qrError, setQrError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [isMobile] = useState(() => /Android|iPhone|iPad|iPod/i.test(navigator.userAgent));
  const viewerRef = useRef<ModelViewer | null>(null);

  // The studio passes a new function on every render, which must not restart the export
  const exportRef = useRef(onExportCustomizedGlb);
  exportRef.current = onExportCustomizedGlb;

  const shareUrl = `${window.location.origin}${window.location.pathname}?arGarment=${encodeURIComponent(garment)}&arColor=${encodeURIComponent(toneHex || color)}`;

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    let liveUrl: string | null = null;
    setModel(null);
    setModelError(null);
    setArSupported(null);

    const prepare = async () => {
      try {
        const [, exported] = await Promise.all([
          import('@google/model-viewer'),
          exportRef.current().catch((error: unknown) => {
            if (!glbUrl) throw error;
            console.warn('AR export failed, using the uploaded model.', error);
            return null;
          }),
        ]);
        if (cancelled) {
          if (exported) URL.revokeObjectURL(exported);
          return;
        }
        liveUrl = exported;
        setModel(exported ? { url: exported, live: true } : { url: glbUrl!, live: false });
      } catch (error) {
        console.error('AR model could not be prepared.', error);
        if (!cancelled) {
          setModelError(error instanceof Error ? error.message : tr('Something went wrong.'));
        }
      }
    };
    void prepare();

    return () => {
      cancelled = true;
      if (liveUrl) URL.revokeObjectURL(liveUrl);
    };
  }, [open, garment, color, toneHex, glbUrl, attempt]);

  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer || !model) return;
    const onLoad = () => setArSupported(viewer.canActivateAR);
    const onError = () => {
      setModel(null);
      setModelError(tr('The 3D viewer could not open the model.'));
    };
    viewer.addEventListener('load', onLoad);
    viewer.addEventListener('error', onError);
    return () => {
      viewer.removeEventListener('load', onLoad);
      viewer.removeEventListener('error', onError);
    };
  }, [model]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setQrDataUrl(null);
    setQrError(null);
    fetch('/api/ar/qr', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: shareUrl }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        if (data?.dataUrl) setQrDataUrl(data.dataUrl);
        else setQrError(data?.error || tr('Could not generate QR code.'));
      })
      .catch(() => {
        if (!cancelled) setQrError(tr('Could not generate QR code.'));
      });
    return () => {
      cancelled = true;
    };
  }, [open, shareUrl]);

  if (!open) return null;

  const ModelViewerTag = 'model-viewer' as unknown as React.ElementType;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#040713]/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={tr('View {v} in AR', { v: garmentLabel })}
    >
      <div className="relative max-h-full w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#232E66] bg-[#0B1130] text-[#F3F1FF] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#232E66] px-5 py-4">
          <div>
            <h2 className="font-display text-lg font-bold">{tr('View {v} in AR', { v: garmentLabel })}</h2>
            <p className="text-xs text-[#A7B0D6]">
              {tr('See it life-size in your room with your phone camera')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={tr('Close AR modal')}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#232E66] text-[#A7B0D6] hover:bg-[#121A44] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid gap-5 p-5 md:grid-cols-2">
          <div className="flex flex-col items-center justify-center overflow-hidden rounded-xl border border-[#232E66] bg-[#060A1F] p-3">
            {model ? (
              <div className="w-full space-y-2">
                <ModelViewerTag
                  ref={viewerRef}
                  src={model.url}
                  alt={`${garmentLabel} 3D model`}
                  ar
                  // Android's Scene Viewer is a separate app and can't open a model made in this page
                  ar-modes={model.live ? 'webxr quick-look' : 'webxr scene-viewer quick-look'}
                  loading="eager"
                  camera-controls
                  touch-action="pan-y"
                  shadow-intensity="0.8"
                  style={{ width: '100%', height: '260px', backgroundColor: 'transparent' }}
                >
                  <button
                    slot="ar-button"
                    type="button"
                    className="absolute inset-x-4 bottom-2 h-11 rounded-xl bg-[#2563EB] text-sm font-semibold text-white shadow-lg"
                  >
                    {tr('Place in your room')}
                  </button>
                </ModelViewerTag>
                <p className="text-center text-[11px] text-[#A7B0D6]" aria-live="polite">
                  {arSupported === null
                    ? tr('Opening the 3D model…')
                    : arSupported
                      ? tr('Tap the button, then point your camera at the floor.')
                      : isMobile
                        ? tr('You can turn the model here, but this browser cannot place it in your room. Try Safari on iPhone or Chrome on Android.')
                        : tr('Drag to turn it. Scan the code with your phone to place it in your room.')}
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
                <p className="max-w-xs text-[11.5px] leading-relaxed text-[#A7B0D6]" role="status">
                  {modelError ? `${tr('Could not prepare AR.')} ${modelError}` : tr('Preparing your garment for AR…')}
                </p>
                {modelError && (
                  <button
                    type="button"
                    onClick={() => setAttempt((n) => n + 1)}
                    className="h-10 rounded-xl border border-[#232E66] bg-[#121A44] px-4 text-xs font-semibold text-[#E2E8F0] hover:border-[#3B82F6]"
                  >
                    {tr('Try again')}
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.06em] text-[#93C5FD]">
                <QrCode className="h-4 w-4" />
                <span>{isMobile ? tr('Share this garment') : tr('Scan to open on phone')}</span>
              </div>
              {isMobile ? null : qrDataUrl ? (
                <div className="inline-flex rounded-xl bg-white p-2.5 shadow-sm">
                  <img
                    src={qrDataUrl}
                    alt={tr('QR code to open customized garment AR link on mobile')}
                    className="h-36 w-36"
                  />
                </div>
              ) : (
                <div className="flex h-36 w-36 items-center justify-center rounded-xl border border-[#232E66] bg-[#060A1F] text-xs text-[#A7B0D6]">
                  {qrError || tr('Generating QR…')}
                </div>
              )}
              <p className="text-[11px] leading-relaxed text-[#A7B0D6]">
                {tr('The link opens this garment and color, without your artwork.')}
              </p>
              {isPrivatePreview() && (
                <p className="text-[11px] leading-relaxed text-amber-300">
                  {tr('This is a private preview address. Phones may not be able to open it; use your published shop to share AR.')}
                </p>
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
                  <span>{copied ? tr('Link Copied') : tr('Copy AR Link')}</span>
                </button>
              </div>
            </div>

            {onOpenLiveBeta && (
              <div className="rounded-xl border border-[#232E66] bg-[#060A1F] p-3">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#C084FC]">
                  <Smartphone className="h-3.5 w-3.5" />
                  <span>{tr('Live Camera Torso Preview (Beta)')}</span>
                </div>
                <p className="mt-1 text-[11px] text-[#A7B0D6]">
                  {tr('Test real-time MediaPipe shoulder tracking in your browser camera.')}
                </p>
                <button
                  type="button"
                  onClick={onOpenLiveBeta}
                  className="mt-2.5 h-9 w-full rounded-lg bg-[#2563EB] text-xs font-semibold text-white hover:bg-[#1D4ED8]"
                >
                  {tr('Launch MediaPipe AR Beta')}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
