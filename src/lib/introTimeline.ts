export type IntroAct = 'curtain' | 'lighting' | 'logo' | 'showcase' | 'slogan' | 'exit';

export interface IntroActWindow {
  id: IntroAct;
  startMs: number;
  endMs: number;
}

/**
 * Total cinematic intro duration in milliseconds (10.4 seconds),
 * centered cleanly inside the requested 8–12 second range.
 */
export const INTRO_TOTAL_DURATION_MS = 10400;

/** Smooth exit veil duration before unmounting the intro layer. */
export const INTRO_EXIT_DURATION_MS = 650;

export const INTRO_ACTS: ReadonlyArray<IntroActWindow> = [
  { id: 'curtain', startMs: 0, endMs: 1100 },
  { id: 'lighting', startMs: 1100, endMs: 2700 },
  { id: 'logo', startMs: 2700, endMs: 4900 },
  { id: 'showcase', startMs: 4900, endMs: 8000 },
  { id: 'slogan', startMs: 8000, endMs: 9750 },
  { id: 'exit', startMs: 9750, endMs: INTRO_TOTAL_DURATION_MS },
];

export const SHOWCASE_SLIDE_COUNT = 3;

export function getIntroAct(elapsedMs: number): IntroAct {
  const t = Math.max(0, elapsedMs);
  for (const act of INTRO_ACTS) {
    if (t < act.endMs) return act.id;
  }
  return 'exit';
}

export function getIntroProgressPercent(elapsedMs: number): number {
  const clamped = Math.max(0, Math.min(INTRO_TOTAL_DURATION_MS, elapsedMs));
  return Math.round((clamped / INTRO_TOTAL_DURATION_MS) * 100);
}

/**
 * Resolves which original streetwear editorial plate should be active.
 * Returns -1 when the architectural stage backdrop is active (acts 1–3).
 * Cycles smoothly across the 3 lookbook plates during the showcase act,
 * and settles softly onto the closing architectural plate for the slogan finale.
 */
export function getShowcaseSlideIndex(elapsedMs: number): number {
  const showcase = INTRO_ACTS.find((a) => a.id === 'showcase')!;
  if (elapsedMs < showcase.startMs || elapsedMs >= showcase.endMs) {
    return -1;
  }
  const span = showcase.endMs - showcase.startMs;
  const rel = elapsedMs - showcase.startMs;
  const idx = Math.floor((rel / span) * SHOWCASE_SLIDE_COUNT);
  return Math.max(0, Math.min(SHOWCASE_SLIDE_COUNT - 1, idx));
}

export function getIntroActIndex(act: IntroAct): number {
  return Math.max(0, INTRO_ACTS.findIndex((a) => a.id === act));
}

export function isIntroAtOrPast(current: IntroAct, target: IntroAct): boolean {
  return getIntroActIndex(current) >= getIntroActIndex(target);
}

export function getEffectiveIntroDurationMs(reducedMotion: boolean): number {
  return reducedMotion ? 2200 : INTRO_TOTAL_DURATION_MS;
}
