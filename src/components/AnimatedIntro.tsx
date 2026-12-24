import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronsRight } from 'lucide-react';
import stageAtelier from '../assets/images/intro_campaign_atelier.webp';
import lookHoodie from '../assets/images/intro_look_hoodie.webp';
import lookTailored from '../assets/images/intro_look_tailored.webp';
import lookSilhouette from '../assets/images/intro_look_silhouette.webp';
import {
  getEffectiveIntroDurationMs,
  getIntroAct,
  getIntroProgressPercent,
  getShowcaseSlideIndex,
  INTRO_EXIT_DURATION_MS,
  INTRO_TOTAL_DURATION_MS,
  isIntroAtOrPast,
  type IntroAct,
} from '../lib/introTimeline';
import { getTranslations } from '../lib/i18n';
import type { LocaleCode } from '../types/marketplace';
import { AscentMonolithMark } from './intro/AscentMonolithMark';
import { IntroAtmosphereCanvas } from './intro/IntroAtmosphereCanvas';

interface AnimatedIntroProps {
  onComplete: () => void;
  locale?: LocaleCode;
}

const CAMPAIGN_LOOKS = [
  {
    src: lookHoodie,
    alt: 'Heavyweight matte black streetwear hoodie lit by electric blue and violet light',
    objectClass: 'object-[72%_center] md:object-[68%_center]',
  },
  {
    src: lookTailored,
    alt: 'Tailored dark technical bomber jacket striding across a reflective midnight runway',
    objectClass: 'object-[32%_center] md:object-[34%_center]',
  },
  {
    src: lookSilhouette,
    alt: 'Close-up detail of brushed silver zipper and matte technical outerwear fabric',
    objectClass: 'object-center',
  },
] as const;

export function AnimatedIntro({ onComplete, locale = 'en' }: AnimatedIntroProps) {
  const t = useMemo(() => getTranslations(locale), [locale]);
  const [reducedMotion, setReducedMotion] = useState<boolean>(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false,
  );
  const [elapsedMs, setElapsedMs] = useState(0);
  const [exiting, setExiting] = useState(false);
  const exitingRef = useRef(false);
  const completedRef = useRef(false);
  const skipBtnRef = useRef<HTMLButtonElement | null>(null);

  const finishIntro = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    onComplete();
  }, [onComplete]);

  const handleSkip = useCallback(() => {
    if (exitingRef.current) return;
    exitingRef.current = true;
    setExiting(true);
    window.setTimeout(finishIntro, 260);
  }, [finishIntro]);

  // Listen to OS reduced-motion preference changes
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Preload lightweight campaign WebPs quietly in background without delaying frame 0
  useEffect(() => {
    if (typeof Image === 'undefined') return;
    for (const src of [stageAtelier, ...CAMPAIGN_LOOKS.map((l) => l.src)]) {
      const img = new Image();
      img.decoding = 'async';
      img.src = src;
    }
    // Warm up public catalog silently in the background
    void fetch('/api/health').catch(() => {});
  }, []);

  // Keyboard Escape skips the intro immediately for accessibility
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleSkip();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSkip]);

  // Smooth deterministic playback timer (~10.4s full film, 2.2s reduced motion)
  useEffect(() => {
    const duration = getEffectiveIntroDurationMs(reducedMotion);
    const startTs = performance.now();

    // Update at ~12Hz for React timeline states; all visual motion runs on CSS/canvas 60fps
    const interval = window.setInterval(() => {
      if (exitingRef.current) return;
      const raw = performance.now() - startTs;
      const mapped = reducedMotion
        ? INTRO_TOTAL_DURATION_MS * Math.min(1, raw / duration)
        : Math.min(INTRO_TOTAL_DURATION_MS, raw);

      setElapsedMs(mapped);

      if (raw >= duration) {
        exitingRef.current = true;
        setExiting(true);
        window.clearInterval(interval);
        window.setTimeout(finishIntro, reducedMotion ? 220 : INTRO_EXIT_DURATION_MS);
      }
    }, 80);

    return () => {
      window.clearInterval(interval);
    };
  }, [reducedMotion, finishIntro]);

  // Keep body from scrolling behind the fullscreen cinematic veil
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  const act: IntroAct = reducedMotion && elapsedMs < 400 ? 'slogan' : getIntroAct(elapsedMs);
  const progress = getIntroProgressPercent(elapsedMs);
  const activeLookIndex = getShowcaseSlideIndex(elapsedMs);

  const lightsOn = isIntroAtOrPast(act, 'lighting');
  const logoVisible = isIntroAtOrPast(act, 'logo');
  const showcaseActive = act === 'showcase';
  const sloganVisible = isIntroAtOrPast(act, 'slogan');
  const fogIntensity = act === 'curtain' ? 0.12 : act === 'lighting' ? 0.65 : 1;

  return (
    <div
      data-testid="animated-intro"
      data-act={act}
      role="dialog"
      aria-modal="true"
      aria-label="ASCENT SHOP"
      dir="ltr"
      className={`fixed inset-0 z-[100] flex flex-col justify-between overflow-hidden bg-[#03050F] text-[#F8FAFC] select-none transition-all ease-[cubic-bezier(0.22,1,0.36,1)] ${
        exiting
          ? 'opacity-0 scale-[1.035] pointer-events-none duration-[650ms]'
          : 'opacity-100 scale-100 duration-500'
      }`}
    >
      {/* Layer 1: Deep architectural midnight runway backdrop */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 transition-opacity duration-[1600ms] ease-out ${
          lightsOn ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <img
          src={stageAtelier}
          alt=""
          referrerPolicy="no-referrer"
          className={`h-full w-full object-cover object-center ${
            reducedMotion ? 'scale-100' : 'ascent-stage-drift'
          }`}
          style={{
            opacity: showcaseActive ? 0.14 : sloganVisible ? 0.56 : 0.48,
            transition: 'opacity 950ms cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        />
      </div>

      {/* Layer 2: Original luxury streetwear editorial campaign crossfades */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {CAMPAIGN_LOOKS.map((look, idx) => {
          const isActive = showcaseActive && activeLookIndex === idx;
          return (
            <div
              key={look.src}
              className={`absolute inset-0 transition-opacity duration-[900ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                isActive ? 'opacity-100' : 'opacity-0'
              }`}
            >
              <img
                src={look.src}
                alt=""
                referrerPolicy="no-referrer"
                className={`h-full w-full object-cover ${look.objectClass} ${
                  isActive && !reducedMotion ? 'ascent-campaign-pan' : 'scale-105'
                }`}
              />
            </div>
          );
        })}
      </div>

      {/* Layer 3: Measured cinematic scrims & dual-key blue/violet lighting */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 80% 72% at 50% 44%, rgba(3, 5, 15, 0.18) 0%, rgba(3, 5, 15, 0.72) 68%, rgba(2, 4, 10, 0.94) 100%)',
        }}
      />
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 transition-opacity duration-[1500ms] ${
          lightsOn ? 'opacity-100' : 'opacity-0'
        }`}
        style={{
          background:
            'radial-gradient(circle at 12% 48%, rgba(37, 99, 235, 0.34) 0%, rgba(29, 78, 216, 0.1) 34%, transparent 62%), radial-gradient(circle at 88% 48%, rgba(124, 58, 237, 0.32) 0%, rgba(109, 40, 217, 0.1) 34%, transparent 62%)',
        }}
      />

      {/* Wet obsidian reflective horizon floor band */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 bottom-0 h-[28vh] transition-opacity duration-[1400ms] ${
          lightsOn ? 'opacity-100' : 'opacity-0'
        }`}
        style={{
          background:
            'linear-gradient(to top, rgba(2, 4, 12, 0.96) 0%, rgba(6, 11, 32, 0.72) 42%, transparent 100%)',
        }}
      />

      {/* Horizon ignition beam (Act 1 -> Act 2) */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute left-1/2 top-[50%] -translate-x-1/2 -translate-y-1/2 h-px transition-all duration-[1100ms] ease-[cubic-bezier(0.16,1,0.3,1)] ${
          act === 'curtain'
            ? 'w-24 opacity-80'
            : act === 'lighting'
              ? 'w-[78vw] opacity-70'
              : 'w-[96vw] opacity-0'
        }`}
        style={{
          background:
            'linear-gradient(90deg, transparent 0%, #3B82F6 28%, #F8FAFC 50%, #A855F7 72%, transparent 100%)',
          boxShadow: '0 0 24px 2px rgba(96, 165, 250, 0.55)',
        }}
      />

      {/* Layer 4: Live volumetric smoke & glowing particles canvas */}
      <IntroAtmosphereCanvas
        active={!exiting}
        intensity={fogIntensity}
        reducedMotion={reducedMotion}
      />

      {/* Top subtle specular light bar */}
      <div
        aria-hidden="true"
        className={`relative z-10 h-[2px] w-full transition-opacity duration-1000 ${
          lightsOn ? 'opacity-70' : 'opacity-0'
        }`}
        style={{
          background:
            'linear-gradient(90deg, transparent 0%, #2563EB 25%, #E2E8F0 50%, #7C3AED 75%, transparent 100%)',
        }}
      />

      {/* Center Stage: Exact Official ASCENT SHOP Logo */}
      <main className="relative z-10 flex flex-1 flex-col items-center justify-center px-6 text-center">
        <div
          className={`flex flex-col items-center transition-all duration-[950ms] ease-[cubic-bezier(0.16,1,0.3,1)] ${
            showcaseActive ? 'translate-y-[20vh] sm:translate-y-[22vh]' : 'translate-y-0'
          }`}
        >
          <div className={showcaseActive ? 'opacity-90 transition-opacity duration-700' : 'opacity-100'}>
            <AscentMonolithMark revealed={logoVisible} compact={showcaseActive} />
          </div>
          <h1 className="sr-only">ASCENT SHOP — WEAR YOUR STYLE.</h1>
        </div>
      </main>

      {/* Bottom Cinematic Bar: Progress rail + Skip Intro */}
      <footer className="relative z-10 flex flex-col-reverse sm:flex-row items-center justify-between gap-4 px-5 sm:px-10 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        {/* Spacer on desktop so progress rail sits centered */}
        <div className="hidden sm:block w-36 shrink-0" aria-hidden="true" />

        {/* Sleek Metallic Progress Bar */}
        <div
          data-testid="intro-loader-bar"
          className="flex w-full max-w-sm flex-col items-center gap-2"
        >
          <div className="flex w-full items-center gap-3">
            <div className="relative h-[4px] flex-1 overflow-hidden rounded-full bg-[#111938]/90 ring-1 ring-white/10">
              <div
                className="h-full rounded-full transition-[width] duration-150 ease-linear"
                style={{
                  width: `${progress}%`,
                  background:
                    'linear-gradient(90deg, #2563EB 0%, #60A5FA 48%, #F8FAFC 78%, #A855F7 100%)',
                  boxShadow: '0 0 12px rgba(96, 165, 250, 0.75)',
                }}
              />
            </div>
            <span className="font-mono-tabular w-9 text-right text-[12px] font-medium text-[#CBD5E1]">
              {progress}%
            </span>
          </div>
          <span
            dir={locale === 'en' ? 'ltr' : 'rtl'}
            className="text-[11px] tracking-[0.22em] text-[#94A3B8]"
          >
            {t.introPreparingLabel}
          </span>
        </div>

        {/* Accessible Skip Intro Button */}
        <div className="flex w-full sm:w-36 justify-end shrink-0">
          <button
            ref={skipBtnRef}
            type="button"
            data-testid="intro-skip-btn"
            onClick={handleSkip}
            dir={locale === 'en' ? 'ltr' : 'rtl'}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#60A5FA]/55 bg-[#060B24]/80 px-5 py-2.5 text-[12px] font-semibold tracking-[0.12em] text-[#F8FAFC] backdrop-blur-md transition-all duration-200 hover:border-[#C084FC] hover:bg-[#0E163B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#60A5FA] whitespace-nowrap cursor-pointer"
            style={{
              boxShadow: '0 0 22px rgba(37, 99, 235, 0.25), inset 0 0 14px rgba(124, 58, 237, 0.14)',
            }}
          >
            <ChevronsRight className={`h-4 w-4 text-[#93C5FD] ${locale !== 'en' ? 'rotate-180' : ''}`} />
            <span>{t.skipIntroLabel}</span>
          </button>
        </div>
      </footer>
    </div>
  );
}
