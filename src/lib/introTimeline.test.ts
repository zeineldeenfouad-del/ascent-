import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  getEffectiveIntroDurationMs,
  getIntroAct,
  getIntroProgressPercent,
  getShowcaseSlideIndex,
  INTRO_ACTS,
  INTRO_TOTAL_DURATION_MS,
  isIntroAtOrPast,
  SHOWCASE_SLIDE_COUNT,
} from './introTimeline.ts';

describe('introTimeline', () => {
  it('stays cleanly inside the 8–12 second target window', () => {
    assert.ok(INTRO_TOTAL_DURATION_MS >= 8000, 'Intro must be at least 8 seconds');
    assert.ok(INTRO_TOTAL_DURATION_MS <= 12000, 'Intro must be at most 12 seconds');
    assert.equal(INTRO_ACTS[0].startMs, 0);
    assert.equal(INTRO_ACTS[INTRO_ACTS.length - 1].endMs, INTRO_TOTAL_DURATION_MS);

    for (let i = 1; i < INTRO_ACTS.length; i++) {
      assert.equal(
        INTRO_ACTS[i].startMs,
        INTRO_ACTS[i - 1].endMs,
        'Intro acts must form a contiguous timeline without gaps',
      );
    }
  });

  it('maps elapsed time to each cinematic act in order', () => {
    assert.equal(getIntroAct(-50), 'curtain');
    assert.equal(getIntroAct(0), 'curtain');
    assert.equal(getIntroAct(1200), 'lighting');
    assert.equal(getIntroAct(3000), 'logo');
    assert.equal(getIntroAct(5500), 'showcase');
    assert.equal(getIntroAct(8500), 'slogan');
    assert.equal(getIntroAct(10000), 'exit');
    assert.equal(getIntroAct(20000), 'exit');
  });

  it('advances progress monotonically from 0 to 100', () => {
    assert.equal(getIntroProgressPercent(-100), 0);
    assert.equal(getIntroProgressPercent(0), 0);
    let prev = 0;
    for (let ms = 250; ms <= INTRO_TOTAL_DURATION_MS; ms += 250) {
      const next = getIntroProgressPercent(ms);
      assert.ok(next >= prev, `Progress went backwards at ${ms}ms`);
      prev = next;
    }
    assert.equal(getIntroProgressPercent(INTRO_TOTAL_DURATION_MS), 100);
    assert.equal(getIntroProgressPercent(99999), 100);
  });

  it('cycles through every original streetwear campaign plate during showcase only', () => {
    assert.equal(getShowcaseSlideIndex(1000), -1);
    assert.equal(getShowcaseSlideIndex(4000), -1);
    const seen = new Set<number>();
    for (let ms = 4900; ms < 8000; ms += 200) {
      const idx = getShowcaseSlideIndex(ms);
      assert.ok(idx >= 0 && idx < SHOWCASE_SLIDE_COUNT);
      seen.add(idx);
    }
    assert.equal(seen.size, SHOWCASE_SLIDE_COUNT);
    assert.equal(getShowcaseSlideIndex(8200), -1);
  });

  it('supports cumulative act visibility checks and shortened reduced-motion playback', () => {
    assert.equal(isIntroAtOrPast('curtain', 'lighting'), false);
    assert.equal(isIntroAtOrPast('logo', 'lighting'), true);
    assert.equal(isIntroAtOrPast('logo', 'logo'), true);
    assert.equal(isIntroAtOrPast('slogan', 'showcase'), true);
    assert.ok(getEffectiveIntroDurationMs(true) < getEffectiveIntroDurationMs(false));
  });
});
