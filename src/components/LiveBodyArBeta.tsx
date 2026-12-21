import { useEffect, useRef, useState } from 'react';
import { Camera, CameraOff, X } from 'lucide-react';
import { getFrontBackPhotoSliceUrl, hasFrontBackPhotoMockup } from '../data/frontBackMockupAssets';
import { GRAPHIC_DESIGNS, getDesignPreviewUrl } from '../data/designs';
import type { GarmentColor, GarmentType, PlacedDesign } from '../types/studio';

interface LiveBodyArBetaProps {
  open: boolean;
  garment: GarmentType;
  garmentLabel: string;
  color: GarmentColor;
  toneHex?: string;
  layers?: PlacedDesign[];
  onClose: () => void;
}

interface SmoothPose {
  cx: number;
  cy: number;
  width: number;
  angle: number;
  confidence: number;
}

interface PoseLandmarkerLike {
  detectForVideo: (
    video: HTMLVideoElement,
    timestampMs: number,
  ) => { landmarks?: Array<Array<{ x: number; y: number; visibility?: number }>> };
  close?: () => void;
}

export function LiveBodyArBeta({
  open,
  garment,
  garmentLabel,
  color,
  toneHex,
  layers = [],
  onClose,
}: LiveBodyArBetaProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const poseRef = useRef<PoseLandmarkerLike | null>(null);
  const smoothRef = useRef<SmoothPose | null>(null);
  const artworkMapRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const [status, setStatus] = useState<'idle' | 'starting' | 'active' | 'denied' | 'error'>('idle');
  const [statusNote, setStatusNote] = useState('Click Start Camera to enable MediaPipe torso tracking.');
  const [trackingConfidence, setTrackingConfidence] = useState(0);

  const stopCamera = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (poseRef.current) {
      try {
        poseRef.current.close?.();
      } catch {
        // ignore close error
      }
      poseRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    smoothRef.current = null;
    setTrackingConfidence(0);
    setStatus('idle');
  };

  useEffect(() => {
    if (!open) {
      stopCamera();
      return;
    }
    const frontLayers = layers.filter((l) => l.side === 'front');
    const nextMap = new Map<string, HTMLImageElement>();
    for (const l of frontLayers) {
      const designMeta = GRAPHIC_DESIGNS.find((d) => d.id === l.designId);
      const resolvedUrl = designMeta ? getDesignPreviewUrl(designMeta, color, 512) : '';
      if (!resolvedUrl) continue;
      const img = new Image();
      img.src = resolvedUrl;
      nextMap.set(l.id, img);
    }
    artworkMapRef.current = nextMap;
    return () => {
      stopCamera();
    };
  }, [open, layers, color]);

  const startTracking = async () => {
    stopCamera();
    setStatus('starting');
    setStatusNote('Requesting camera permission and loading MediaPipe WASM…');
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        setStatus('error');
        setStatusNote('Camera API is unavailable in this browser.');
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      const video = videoRef.current;
      if (video) {
        video.srcObject = stream;
        await video.play();
      }

      const garmentImg = new Image();
      const sliceUrl = hasFrontBackPhotoMockup(garment)
        ? getFrontBackPhotoSliceUrl(garment, 'front', toneHex, 360)
        : null;
      if (sliceUrl) garmentImg.src = sliceUrl;

      let poseLandmarker: PoseLandmarkerLike | null = null;

      try {
        const vision = await import('@mediapipe/tasks-vision');
        const fileset = await vision.FilesetResolver.forVisionTasks('/mediapipe-wasm');
        poseLandmarker = await vision.PoseLandmarker.createFromOptions(fileset, {
          baseOptions: {
            modelAssetPath:
              'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
          },
          runningMode: 'VIDEO',
          numPoses: 1,
        });
        poseRef.current = poseLandmarker;
      } catch {
        setStatusNote('Camera active. MediaPipe pose model could not load offline — showing guide frame.');
      }

      setStatus('active');
      if (poseLandmarker) {
        setStatusNote('Live tracking active. Stand shoulders visible to camera.');
      }

      let lastTs = 0;
      const renderLoop = (now: number) => {
        const c = canvasRef.current;
        const v = videoRef.current;
        if (!c || !v || v.readyState < 2) {
          rafRef.current = requestAnimationFrame(renderLoop);
          return;
        }
        // Throttle to ~30 FPS for mobile thermal hygiene
        if (now - lastTs < 32) {
          rafRef.current = requestAnimationFrame(renderLoop);
          return;
        }
        lastTs = now;

        const w = (c.width = v.videoWidth || 640);
        const h = (c.height = v.videoHeight || 480);
        const ctx = c.getContext('2d');
        if (!ctx) return;

        ctx.save();
        ctx.scale(-1, 1);
        ctx.drawImage(v, -w, 0, w, h);
        ctx.restore();

        if (poseLandmarker) {
          try {
            const res = poseLandmarker.detectForVideo(v, now);
            const lm = res.landmarks?.[0];
            if (lm && lm[11] && lm[12] && lm[23] && lm[24]) {
              const ls = lm[11];
              const rs = lm[12];
              const lh = lm[23];
              const rh = lm[24];
              const conf = Math.min(
                ls.visibility ?? 0.7,
                rs.visibility ?? 0.7,
                lh.visibility ?? 0.7,
                rh.visibility ?? 0.7,
              );
              setTrackingConfidence(Math.round(conf * 100));

              if (conf >= 0.55) {
                const lx = (1 - ls.x) * w;
                const ly = ls.y * h;
                const rx = (1 - rs.x) * w;
                const ry = rs.y * h;
                const hx = ((1 - lh.x) * w + (1 - rh.x) * w) / 2;
                const hy = (lh.y * h + rh.y * h) / 2;
                const shoulderDist = Math.hypot(rx - lx, ry - ly);
                const target: SmoothPose = {
                  cx: ((lx + rx) / 2 + hx) / 2,
                  cy: ((ly + ry) / 2 + hy) / 2,
                  width: shoulderDist * 1.48,
                  angle: Math.atan2(ry - ly, rx - lx),
                  confidence: conf,
                };
                const prev = smoothRef.current;
                const a = 0.25;
                smoothRef.current = prev
                  ? {
                      cx: prev.cx + (target.cx - prev.cx) * a,
                      cy: prev.cy + (target.cy - prev.cy) * a,
                      width: prev.width + (target.width - prev.width) * a,
                      angle: prev.angle + (target.angle - prev.angle) * a,
                      confidence: target.confidence,
                    }
                  : target;

                const sp = smoothRef.current;
                const drawH = sp.width * 1.18;
                ctx.save();
                ctx.translate(sp.cx, sp.cy);
                ctx.rotate(sp.angle);
                ctx.globalAlpha = 0.88;
                if (sliceUrl && garmentImg.complete && garmentImg.naturalWidth > 0) {
                  ctx.drawImage(garmentImg, -sp.width / 2, -drawH / 2, sp.width, drawH);
                } else {
                  ctx.fillStyle = toneHex || (color === 'white' ? '#F3F2EC' : '#15161A');
                  ctx.fillRect(-sp.width * 0.42, -drawH * 0.42, sp.width * 0.84, drawH * 0.84);
                }
                // Composite placed front artwork layers onto the tracked garment torso
                const frontArtwork = layers.filter((l) => l.side === 'front');
                for (const l of frontArtwork) {
                  const artW = sp.width * 0.34 * Math.max(0.3, Math.min(1.6, l.scale || 0.85));
                  const artH = artW;
                  const ax = (l.x || 0) * sp.width * 0.28;
                  const ay = -(l.y || 0) * drawH * 0.24 - drawH * 0.04;
                  const artImg = artworkMapRef.current.get(l.id);
                  ctx.save();
                  ctx.translate(ax, ay);
                  ctx.rotate(((l.rotation || 0) * Math.PI) / 180);
                  ctx.globalAlpha = 0.92 * (typeof l.opacity === 'number' ? l.opacity : 1);
                  if (artImg && artImg.complete && artImg.naturalWidth > 0) {
                    const ratio = artImg.naturalHeight > 0 ? artImg.naturalWidth / artImg.naturalHeight : 1;
                    const dw = ratio >= 1 ? artW : artH * ratio;
                    const dh = ratio >= 1 ? artW / ratio : artH;
                    ctx.drawImage(artImg, -dw / 2, -dh / 2, dw, dh);
                  } else if (l.customText) {
                    ctx.fillStyle = color === 'white' ? '#0F172A' : '#FFFFFF';
                    ctx.font = `700 ${Math.max(12, Math.round(sp.width * 0.07))}px sans-serif`;
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillText(l.customText.slice(0, 18), 0, 0);
                  }
                  ctx.restore();
                }
                ctx.restore();
              }
            }
          } catch {
            // keep frame alive
          }
        }

        rafRef.current = requestAnimationFrame(renderLoop);
      };
      rafRef.current = requestAnimationFrame(renderLoop);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (/denied|permission/i.test(msg)) {
        setStatus('denied');
        setStatusNote('Camera permission denied. Allow camera access in browser settings.');
      } else {
        setStatus('error');
        setStatusNote('Could not start live AR camera.');
      }
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#040713]/85 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Live Body Tracking AR Beta"
    >
      <div className="relative w-full max-w-2xl overflow-hidden rounded-2xl border border-[#232E66] bg-[#0B1130] text-[#F3F1FF] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#232E66] px-5 py-4">
          <div>
            <h2 className="font-display text-lg font-bold">
              Live Body-Tracking AR Beta — {garmentLabel}
            </h2>
            <p className="text-xs text-[#A7B0D6]">
              Preview beta only · Not a calibrated sizing or tailoring fit measurement
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            aria-label="Close live AR beta"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#232E66] text-[#A7B0D6] hover:bg-[#121A44] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-[#232E66] bg-[#060A1F]">
            <video ref={videoRef} playsInline muted className="hidden" />
            <canvas ref={canvasRef} className="h-full w-full object-cover" />
            {status !== 'active' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
                <Camera className="h-10 w-10 text-[#60A5FA]" />
                <p className="max-w-sm text-sm text-[#CBD5E1]">{statusNote}</p>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-[#A7B0D6]">
              {status === 'active'
                ? `Tracking confidence: ${trackingConfidence}% · Target ~30 FPS`
                : statusNote}
            </div>
            <div className="flex gap-2">
              {status === 'active' ? (
                <button
                  type="button"
                  onClick={stopCamera}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-red-600 px-4 text-xs font-semibold text-white hover:bg-red-500"
                >
                  <CameraOff className="h-4 w-4" />
                  <span>Stop Camera</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={startTracking}
                  disabled={status === 'starting'}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#2563EB] px-4 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-60"
                >
                  <Camera className="h-4 w-4" />
                  <span>{status === 'starting' ? 'Starting…' : 'Start Camera'}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
