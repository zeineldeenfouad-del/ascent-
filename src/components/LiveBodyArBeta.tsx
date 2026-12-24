import { useEffect, useRef, useState } from 'react';
import { Camera, CameraOff, X } from 'lucide-react';
import type { Group } from 'three';
import { BodyArRenderer, canWearInAr, framingHint, trackingConfidence, type Landmark } from '../three/bodyAr';
import type { GarmentType } from '../types/studio';
import { phrasesFor } from '../lib/uiPhrases';
import type { LocaleCode } from '../types/marketplace';

interface LiveBodyArBetaProps {
  locale?: LocaleCode;
  open: boolean;
  garment: GarmentType;
  garmentLabel: string;
  /** Copy of the garment as designed in the studio. */
  getGarment: () => Promise<Group>;
  onClose: () => void;
}

interface PoseLandmarkerLike {
  detectForVideo: (video: HTMLVideoElement, timestampMs: number) => { landmarks?: Landmark[][] };
  close: () => void;
}

const POSE_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

const MEDIAPIPE_WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3/wasm';

async function loadPoseLandmarker(): Promise<PoseLandmarkerLike> {
  const vision = await import('@mediapipe/tasks-vision');
  const wasmBase = import.meta.env.DEV ? '/mediapipe-wasm' : MEDIAPIPE_WASM_URL;
  const fileset = await vision.FilesetResolver.forVisionTasks(wasmBase);
  return vision.PoseLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: POSE_MODEL_URL },
    runningMode: 'VIDEO',
    numPoses: 1,
  });
}

export function LiveBodyArBeta({
  locale = 'en',
  open,
  garment,
  garmentLabel,
  getGarment,
  onClose,
}: LiveBodyArBetaProps) {
  const tr = phrasesFor(locale);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const pictureRef = useRef<HTMLCanvasElement | null>(null);
  const overlayHostRef = useRef<HTMLDivElement | null>(null);
  /** Undoes everything the running session started. */
  const endSessionRef = useRef<(() => void) | null>(null);
  const fitRef = useRef(1);
  const [fit, setFit] = useState(1);
  const [aspect, setAspect] = useState(4 / 3);
  const [status, setStatus] = useState<'idle' | 'starting' | 'active' | 'error'>('idle');
  const [statusNote, setStatusNote] = useState('');
  const [confidence, setConfidence] = useState(0);
  const [following, setFollowing] = useState(false);

  const supported = canWearInAr(garment);

  const stopCamera = () => {
    endSessionRef.current?.();
    endSessionRef.current = null;
    setStatus('idle');
    setStatusNote('');
  };

  // closing the window, or picking another garment, ends the session
  useEffect(() => stopCamera, [open, garment]);

  const startTracking = async () => {
    stopCamera();
    let ended = false;
    let frame = 0;
    const cleanups: (() => void)[] = [];
    const end = () => {
      if (ended) return;
      ended = true;
      cancelAnimationFrame(frame);
      cleanups.reverse().forEach((cleanup) => cleanup());
    };
    endSessionRef.current = end;
    const fail = (note: string) => {
      if (ended) return;
      end();
      setStatus('error');
      setStatusNote(note);
    };

    setStatus('starting');
    setFollowing(false);
    setConfidence(0);
    setStatusNote(tr('Allow the camera when your browser asks.'));

    if (!navigator.mediaDevices?.getUserMedia) return fail('This browser cannot use the camera here.');
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 720 } },
        audio: false,
      });
    } catch (error) {
      const denied = error instanceof DOMException && error.name === 'NotAllowedError';
      return fail(
        denied
          ? tr('The camera is blocked. Allow it for this site in your browser settings, then try again.')
          : tr('The camera could not be started. Check that no other app is using it.'),
      );
    }
    const stopStream = () => stream.getTracks().forEach((track) => track.stop());
    if (ended) return stopStream();
    cleanups.push(stopStream);

    const video = videoRef.current!;
    const picture = pictureRef.current!;
    let pose: PoseLandmarkerLike;
    let overlay: BodyArRenderer;
    try {
      video.srcObject = stream;
      cleanups.push(() => (video.srcObject = null));
      await video.play();
      setStatusNote(tr('Preparing your garment and body tracking…'));
      const [model, landmarker] = await Promise.all([
        getGarment(),
        loadPoseLandmarker().then((loaded) => {
          if (ended) loaded.close();
          else cleanups.push(() => loaded.close());
          return loaded;
        }),
      ]);
      if (ended) return;
      pose = landmarker;
      // a canvas can't be reused once its renderer is gone, so each session brings its own
      const canvas = document.createElement('canvas');
      canvas.className = 'absolute inset-0 h-full w-full object-cover';
      overlayHostRef.current!.append(canvas);
      cleanups.push(() => canvas.remove());
      overlay = new BodyArRenderer(canvas, model, garment);
      cleanups.push(() => overlay.dispose());
    } catch (error) {
      console.warn('Live AR could not start.', error);
      return fail('Body tracking could not be loaded. Check your connection and try again.');
    }
    setStatus('active');

    let lastFrame = 0;
    let lastReport = 0;
    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      if (video.readyState < 2 || now - lastFrame < 30) return; // about 30 pictures a second
      lastFrame = now;
      const { videoWidth: width, videoHeight: height } = video;
      if (picture.width !== width || picture.height !== height) {
        picture.width = width;
        picture.height = height;
        setAspect(width / height);
      }
      let landmarks: Landmark[] | undefined;
      try {
        landmarks = pose.detectForVideo(video, now).landmarks?.[0];
      } catch {
        // one unreadable picture; the next will do
      }
      const ctx = picture.getContext('2d')!;
      ctx.setTransform(-1, 0, 0, 1, width, 0);
      ctx.drawImage(video, 0, 0, width, height);
      const found = overlay.update(landmarks, width, height, now, fitRef.current);
      if (now - lastReport > 250) {
        lastReport = now;
        setFollowing(found);
        setConfidence(landmarks ? Math.round(trackingConfidence(landmarks, garment) * 100) : 0);
      }
    };
    frame = requestAnimationFrame(draw);
  };

  if (!open) return null;

  const startNote = supported
    ? locale === 'en'
      ? `See it on yourself. ${framingHint(garment)}`
      : tr('See it on yourself.')
    : tr('Live try-on works with clothes and hats. This item can still be placed in your room with AR.');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#040713]/85 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={tr('Live Body Tracking AR Beta')}
    >
      <div className="relative w-full max-w-2xl overflow-hidden rounded-2xl border border-[#232E66] bg-[#0B1130] text-[#F3F1FF] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#232E66] px-5 py-4">
          <div>
            <h2 className="font-display text-lg font-bold">
              {tr('Live Body-Tracking AR Beta')} — {garmentLabel}
            </h2>
            <p className="text-xs text-[#A7B0D6]">
              {tr('Preview beta only · Not a calibrated sizing or tailoring fit measurement')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            aria-label={tr('Close live AR beta')}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#232E66] text-[#A7B0D6] hover:bg-[#121A44] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <div
            className="relative mx-auto max-h-[62vh] max-w-full overflow-hidden rounded-xl border border-[#232E66] bg-[#060A1F]"
            style={{ aspectRatio: aspect, width: `min(100%, calc(62vh * ${aspect}))` }}
          >
            {/* kept in the page, unseen: phones pause a video that isn't displayed */}
            <video ref={videoRef} playsInline muted className="pointer-events-none absolute h-px w-px opacity-0" />
            <canvas ref={pictureRef} className="h-full w-full object-cover" />
            <div ref={overlayHostRef} className="pointer-events-none absolute inset-0" />
            {status === 'active' && !following && (
              <p className="absolute inset-x-4 bottom-4 rounded-lg bg-[#040713]/80 px-3 py-2 text-center text-sm">
                {framingHint(garment)}
              </p>
            )}
            {status !== 'active' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#060A1F] p-6 text-center">
                <Camera className="h-10 w-10 text-[#60A5FA]" />
                <p className="max-w-sm text-sm text-[#CBD5E1]">{statusNote || startNote}</p>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            {status === 'active' ? (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#A7B0D6]">
                <span>{tr('Tracking confidence')}: {confidence}%</span>
                <label className="flex items-center gap-2">
                  <span>{tr('Fit')}</span>
                  <input
                    type="range"
                    min={0.85}
                    max={1.35}
                    step={0.01}
                    value={fit}
                    onChange={(event) => {
                      fitRef.current = Number(event.target.value);
                      setFit(fitRef.current);
                    }}
                    aria-label={tr('Garment fit')}
                    className="w-28 accent-[#2563EB]"
                  />
                </label>
              </div>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              {status === 'active' ? (
                <button
                  type="button"
                  onClick={stopCamera}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-red-600 px-4 text-xs font-semibold text-white hover:bg-red-500"
                >
                  <CameraOff className="h-4 w-4" />
                  <span>{tr('Stop Camera')}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={startTracking}
                  disabled={status === 'starting' || !supported}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#2563EB] px-4 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-60"
                >
                  <Camera className="h-4 w-4" />
                  <span>{status === 'starting' ? tr('Starting…') : tr('Start Camera')}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
