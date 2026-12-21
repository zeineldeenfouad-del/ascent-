import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { PHOTO_MOCKUP_GRID_URL } from '../data/photoClothAssets';
import { GARMENT_CATALOG } from '../types/studio';

interface AnimatedIntroProps {
  onComplete: () => void;
}

export function AnimatedIntro({ onComplete }: AnimatedIntroProps) {
  const [exiting, setExiting] = useState(false);
  const [paused, setPaused] = useState(false);
  const [progress, setProgress] = useState(14);
  const [statusLabel, setStatusLabel] = useState('Hydrating 25 garments...');
  const [catalogLoadedCount, setCatalogLoadedCount] = useState<number>(GARMENT_CATALOG.length);
  const readyToExitRef = useRef(false);

  const handleContinue = useCallback(() => {
    if (exiting) return;
    setExiting(true);
    window.setTimeout(() => {
      onComplete();
    }, 220);
  }, [exiting, onComplete]);

  useEffect(() => {
    let active = true;
    const minBrandDelayMs = 1050;
    const startTs = performance.now();

    const preloadMockup = (): Promise<void> =>
      new Promise((resolve) => {
        if (typeof Image === 'undefined') {
          resolve();
          return;
        }
        const img = new Image();
        img.onload = () => resolve();
        img.onerror = () => resolve();
        img.src = PHOTO_MOCKUP_GRID_URL;
      });

    const hydrateAll = async () => {
      try {
        setProgress(28);
        setStatusLabel('Syncing catalog & studio specs...');
        const [catalogRes] = await Promise.all([
          fetch('/api/catalog').catch(() => null),
          fetch('/api/health').catch(() => null),
          preloadMockup(),
        ]);
        if (!active) return;
        if (catalogRes && catalogRes.ok) {
          const payload = (await catalogRes.json().catch(() => null)) as {
            garments?: unknown[];
          } | null;
          if (Array.isArray(payload?.garments) && payload.garments.length > 0) {
            setCatalogLoadedCount(payload.garments.length);
          }
        }
        setProgress(78);
        setStatusLabel('Preparing 3D fabric shaders...');
      } catch {
        // Silent graceful local catalog fallback
      }

      const elapsed = performance.now() - startTs;
      const remaining = Math.max(120, minBrandDelayMs - elapsed);
      window.setTimeout(() => {
        if (!active) return;
        setProgress(100);
        setStatusLabel('Atelier Ready');
        readyToExitRef.current = true;
      }, remaining);
    };

    void hydrateAll();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (paused || exiting) return;
    if (progress >= 100 && readyToExitRef.current) {
      const exitTimer = window.setTimeout(() => {
        handleContinue();
      }, 280);
      return () => window.clearTimeout(exitTimer);
    }
    const safetyTimer = window.setTimeout(() => {
      handleContinue();
    }, 2100);
    return () => window.clearTimeout(safetyTimer);
  }, [paused, exiting, progress, handleContinue]);

  return (
    <div
      data-testid="animated-intro"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
      className={`fixed inset-0 z-50 bg-[#060A1F] text-[#F3F1FF] flex flex-col justify-between overflow-hidden transition-opacity duration-200 ${
        exiting ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Navy & Purple Neon Ambient Depth */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 42%, rgba(168, 85, 247, 0.24) 0%, rgba(126, 34, 206, 0.11) 36%, rgba(6, 10, 31, 0) 72%)',
        }}
      />
      <div
        aria-hidden="true"
        className="ascent-intro-glow pointer-events-none absolute left-1/2 top-[42%] -translate-x-1/2 -translate-y-1/2 w-[360px] h-[360px] sm:w-[500px] sm:h-[500px] rounded-full blur-3xl"
        style={{
          background:
            'radial-gradient(circle, rgba(192, 132, 252, 0.3) 0%, rgba(147, 51, 234, 0.12) 48%, rgba(6, 10, 31, 0) 76%)',
        }}
      />

      {/* Top Bar */}
      <div className="relative z-10 flex items-center justify-between px-5 sm:px-10 pt-6">
        <span className="font-mono-tabular text-[11px] tracking-[0.26em] uppercase text-[#C084FC]">
          Ascent Atelier · 3D Lab
        </span>
        <button
          type="button"
          onClick={handleContinue}
          className="px-3.5 py-2 text-xs font-medium text-[#A7B0D6] hover:text-[#F3F1FF] border border-[#232E66] hover:border-[#A855F7] bg-[#0B1130] rounded-lg transition-colors cursor-pointer"
        >
          Skip Intro
        </button>
      </div>

      {/* Centered Orbital Crest, Animated Stitch-Draw SVG & Fast Loader */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 text-center max-w-2xl mx-auto">
        <div className="ascent-intro-crest relative mb-7 flex items-center justify-center">
          {/* Spinning Orbital Accent Halo */}
          <div
            aria-hidden="true"
            className="ascent-orbital-ring absolute w-32 h-32 sm:w-36 sm:h-36 rounded-full"
            style={{
              background:
                'conic-gradient(from 0deg, rgba(192, 132, 252, 0.85), rgba(147, 51, 234, 0.15) 35%, rgba(168, 85, 247, 0.05) 75%, rgba(192, 132, 252, 0.85))',
              WebkitMask:
                'radial-gradient(farthest-side, transparent calc(100% - 2px), #000 calc(100% - 1px))',
              mask: 'radial-gradient(farthest-side, transparent calc(100% - 2px), #000 calc(100% - 1px))',
            }}
          />
          <div className="ascent-pulse-ring relative w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-[#0B1130] border border-[#A855F7]/65 shadow-[0_0_40px_rgba(168,85,247,0.34)] flex items-center justify-center">
            <svg
              viewBox="0 0 64 64"
              className="w-14 h-14 text-[#C084FC]"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path
                className="ascent-stitch-draw"
                d="M22 12 L27 17 C29.8 19.5 34.2 19.5 37 17 L42 12"
              />
              <path
                className="ascent-stitch-draw"
                d="M22 12 L10 18 L7 29 L16 32 L18 24 L18 52 L46 52 L46 24 L48 32 L57 29 L54 18 L42 12"
              />
              <path
                className="ascent-stitch-draw"
                d="M24 31 L32 25 L40 31 L32 39 Z"
                stroke="#F3F1FF"
                strokeWidth="1.6"
              />
            </svg>
          </div>
        </div>

        <h1 className="ascent-intro-title font-display text-5xl sm:text-7xl font-semibold tracking-tight text-[#F3F1FF]">
          Ascent Shop
        </h1>

        <p className="ascent-intro-subtitle mt-3.5 text-sm sm:text-base text-[#A7B0D6] max-w-md leading-relaxed">
          {catalogLoadedCount} tailored silhouettes in deep navy &amp; purple neon. Custom dyes, live
          graphics, and custom kits rendered in real-time 3D.
        </p>

        {/* Live Data Hydration Progress Bar */}
        <div
          data-testid="intro-loader-bar"
          className="ascent-intro-subtitle mt-6 w-full max-w-xs space-y-2"
        >
          <div className="flex items-center justify-between text-[11px] font-mono-tabular text-[#C084FC]">
            <span>{statusLabel}</span>
            <span>{progress}%</span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-[#121A44] overflow-hidden border border-[#232E66]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#7E22CE] via-[#A855F7] to-[#E9D5FF] transition-all duration-300 ease-out"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        <div className="ascent-intro-cta mt-7 flex items-center justify-center">
          <button
            type="button"
            onClick={handleContinue}
            className="px-7 py-3 text-sm font-semibold rounded-xl bg-[#9333EA] hover:bg-[#A855F7] text-white border border-[#C084FC]/50 shadow-[0_0_28px_rgba(168,85,247,0.45)] inline-flex items-center gap-2.5 transition-all cursor-pointer"
          >
            <span>Enter Atelier</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </main>

      {/* Bottom Telemetry Line */}
      <footer className="relative z-10 px-5 sm:px-10 pb-7 flex items-center justify-between text-[11px] font-mono-tabular text-[#A7B0D6]">
        <span>{catalogLoadedCount} Clothes · 173 Graphics</span>
        <span>Navy &amp; Purple Neon Studio</span>
      </footer>
    </div>
  );
}
