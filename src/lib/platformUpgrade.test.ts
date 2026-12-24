import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  CURRENCIES,
  DEFAULT_IQD_ROUNDING_STEP,
  DEFAULT_USD_TO_IQD_RATE,
  LOCALE_OPTIONS,
  convertUsdToIqd,
  formatMoney,
  getLocaleDir,
  getTranslations,
  roundIqd,
} from './i18n.ts';
import {
  DEFAULT_EVENT_BANNER_PATHS,
  DEFAULT_STORE_EVENTS,
  STORE_TIMEZONE,
  formatEventDateRange,
  getEventBannerUrl,
  isEventActiveNow,
  mergeEventConfigs,
  resolveActiveStoreEvent,
  type StoreEventConfig,
} from './events.ts';
import { buildKidsCatalog } from './marketplace.ts';
import {
  DEFAULT_FX_CACHE,
  DEFAULT_FX_CONFIG,
  computeFxSnapshot,
} from '../../server/fxService.ts';
import {
  generateBase32Secret,
  generateRecoveryCodes,
  generateTotpCode,
  hashOwnerPasscode,
  sanitizeDeviceId,
  verifyEnvPasscode,
  verifyOwnerPasscode,
  verifyRecoveryCode,
  verifyTotpCode,
} from '../../server/adminSecurity.ts';

test('strictly 3 languages (en, ar, ckb) with correct LTR/RTL direction and dictionaries', () => {
  const codes = LOCALE_OPTIONS.map((l) => l.code).sort();
  assert.deepEqual(codes, ['ar', 'ckb', 'en']);

  assert.equal(getLocaleDir('en'), 'ltr');
  assert.equal(getLocaleDir('ar'), 'rtl');
  assert.equal(getLocaleDir('ckb'), 'rtl');

  for (const code of ['en', 'ar', 'ckb'] as const) {
    const dict = getTranslations(code);
    assert.ok(dict.brandSlogan.length > 0, `${code} brandSlogan missing`);
    assert.ok(dict.navHomeShort.length > 0, `${code} navHomeShort missing`);
    assert.ok(dict.customize3D.length > 0, `${code} customize3D missing`);
    assert.ok(dict.customizeShort.length > 0, `${code} customizeShort missing`);
  }
});

test('strictly 2 currencies (USD, IQD) with rounding, conversion, and live FX formatting', () => {
  assert.deepEqual(Object.keys(CURRENCIES).sort(), ['IQD', 'USD']);
  assert.equal(DEFAULT_USD_TO_IQD_RATE, 1310);
  assert.equal(DEFAULT_IQD_ROUNDING_STEP, 250);

  assert.equal(roundIqd(1310, 250), 1250);
  assert.equal(roundIqd(1400, 250), 1500);
  assert.equal(roundIqd(131000, 250), 131000);

  assert.equal(convertUsdToIqd(10, 1500, 250), 15000);
  assert.equal(convertUsdToIqd(10, 1313, 250), 13250);

  assert.equal(formatMoney(49.5, 'USD'), '$49.50');
  assert.equal(formatMoney(100, 'IQD'), 'IQD 131,000');
  assert.equal(
    formatMoney(10, 'IQD', { usdToIqdRate: 1500, iqdRoundingStep: 250 }),
    'IQD 15,000',
  );
  assert.equal(formatMoney(10, 'IQD', 1500), 'IQD 15,000');
});

test('all 22 seasonal events exist and evaluate in Asia/Baghdad with manual overrides', () => {
  assert.equal(STORE_TIMEZONE, 'Asia/Baghdad');
  assert.equal(DEFAULT_STORE_EVENTS.length, 22);

  const ids = new Set(DEFAULT_STORE_EVENTS.map((e) => e.id));
  assert.equal(ids.size, 22);

  const newYear = DEFAULT_STORE_EVENTS.find((e) => e.id === 'new_year')!;
  assert.ok(newYear, 'new_year event must exist');

  // Year-wrap range check: Dec 30 and Jan 2 in Baghdad should activate new_year
  assert.equal(isEventActiveNow(newYear, new Date('2026-12-30T10:00:00Z')).active, true);
  assert.equal(isEventActiveNow(newYear, new Date('2027-01-02T10:00:00Z')).active, true);
  assert.equal(isEventActiveNow(newYear, new Date('2026-07-15T10:00:00Z')).active, false);

  // Manual force_on overrides schedule
  const forcedOn: StoreEventConfig = { ...newYear, overrideMode: 'force_on' };
  const onRes = isEventActiveNow(forcedOn, new Date('2026-07-15T10:00:00Z'));
  assert.equal(onRes.active, true);
  assert.equal(onRes.source, 'manual_on');

  // Manual force_off disables scheduled activation
  const forcedOff: StoreEventConfig = { ...newYear, overrideMode: 'force_off' };
  const offRes = isEventActiveNow(forcedOff, new Date('2026-12-30T10:00:00Z'));
  assert.equal(offRes.active, false);
  assert.equal(offRes.source, 'manual_off');

  // Resolver prefers manual_on over scheduled event
  const eventsWithOverride = DEFAULT_STORE_EVENTS.map((e) =>
    e.id === 'new_year' ? forcedOn : e,
  );
  const active = resolveActiveStoreEvent(eventsWithOverride, new Date('2026-07-15T10:00:00Z'));
  assert.ok(active);
  assert.equal(active.event.id, 'new_year');
  assert.equal(active.source, 'manual_on');
  assert.equal(active.timezone, 'Asia/Baghdad');
});

test('FX service computes live, stale, market override, and manual fallback snapshots', () => {
  const now = Date.UTC(2026, 11, 19, 12, 0, 0);

  // live_api with no cached live rate falls back to manual and flags isStale=true
  const emptyLive = computeFxSnapshot(
    { ...DEFAULT_FX_CONFIG, mode: 'live_api', manualFallbackUsdToIqdRate: 1320 },
    DEFAULT_FX_CACHE,
    now,
  );
  assert.equal(emptyLive.source, 'manual_fallback');
  assert.equal(emptyLive.effectiveRate, 1320);
  assert.equal(emptyLive.isStale, true);

  // live_api fresh cache
  const freshLive = computeFxSnapshot(
    { ...DEFAULT_FX_CONFIG, mode: 'live_api', staleAfterHours: 24 },
    { ...DEFAULT_FX_CACHE, liveOfficialRate: 1310, lastUpdatedAt: now - 2 * 3600_000 },
    now,
  );
  assert.equal(freshLive.source, 'live_api');
  assert.equal(freshLive.effectiveRate, 1310);
  assert.equal(freshLive.isStale, false);

  // live_api stale cache
  const staleLive = computeFxSnapshot(
    { ...DEFAULT_FX_CONFIG, mode: 'live_api', staleAfterHours: 24 },
    { ...DEFAULT_FX_CACHE, liveOfficialRate: 1310, lastUpdatedAt: now - 30 * 3600_000 },
    now,
  );
  assert.equal(staleLive.source, 'live_api');
  assert.equal(staleLive.isStale, true);

  // market_override wins and is not stale
  const market = computeFxSnapshot(
    { ...DEFAULT_FX_CONFIG, mode: 'market_override', marketUsdToIqdRate: 1510 },
    DEFAULT_FX_CACHE,
    now,
  );
  assert.equal(market.source, 'market_override');
  assert.equal(market.effectiveRate, 1510);
  assert.equal(market.isStale, false);

  // manual_fallback wins and is not stale
  const manual = computeFxSnapshot(
    { ...DEFAULT_FX_CONFIG, mode: 'manual_fallback', manualFallbackUsdToIqdRate: 1350 },
    DEFAULT_FX_CACHE,
    now,
  );
  assert.equal(manual.source, 'manual_fallback');
  assert.equal(manual.effectiveRate, 1350);
  assert.equal(manual.isStale, false);
});

test('owner TOTP 2FA, recovery codes, and device sanitization work accurately', () => {
  const secret = generateBase32Secret(20);
  assert.ok(secret.length >= 24);

  const ts = Date.UTC(2026, 11, 19, 12, 0, 0);
  const code = generateTotpCode(secret, ts);
  assert.match(code, /^\d{6}$/);
  assert.equal(verifyTotpCode(secret, code, ts), true);
  assert.equal(verifyTotpCode(secret, code, ts + 29_000), true);
  assert.equal(verifyTotpCode(secret, code, ts + 180_000), false);
  assert.equal(verifyTotpCode(secret, '000000', ts), code === '000000');

  const { plainCodes, hashes } = generateRecoveryCodes(4);
  assert.equal(plainCodes.length, 4);
  assert.equal(hashes.length, 4);
  assert.equal(verifyRecoveryCode(plainCodes[0], hashes[0]), true);
  assert.equal(verifyRecoveryCode(plainCodes[0].toLowerCase().replace('-', ''), hashes[0]), true);
  assert.equal(verifyRecoveryCode('FFFF-FFFF', hashes[0]), false);

  assert.equal(sanitizeDeviceId('dev_abc-123!@#'), 'dev_abc-123');
  assert.equal(sanitizeDeviceId(''), 'dev_browser_default');
});

test('kids catalog keeps 7 customizable official apparel items and excludes removed kids items', () => {
  const kids = buildKidsCatalog();
  assert.equal(kids.length, 7);

  const ids = new Set(kids.map((k) => k.id));
  assert.equal(ids.size, 7);

  const customizable = kids.filter((k) => k.isCustomizable);
  assert.equal(customizable.length, 7);
  for (const item of customizable) {
    assert.ok(item.garmentType, `${item.id} must have a mapped garmentType`);
  }

  for (const removed of [
    'kids_beanie_mittens',
    'kids_running_sneakers',
    'kids_school_backpack',
  ]) {
    assert.equal(ids.has(removed), false, `Removed kids item ${removed} still present`);
  }
});

test('all 22 events have unique existing banner files and mergeEventConfigs keeps owner edits and custom events', () => {
  const seenPaths = new Set<string>();
  for (const ev of DEFAULT_STORE_EVENTS) {
    const bannerUrl = DEFAULT_EVENT_BANNER_PATHS[ev.id];
    assert.ok(bannerUrl, `Missing banner mapping for ${ev.id}`);
    assert.equal(seenPaths.has(bannerUrl), false, `Duplicate banner path ${bannerUrl} for ${ev.id}`);
    seenPaths.add(bannerUrl);

    const diskPath = path.resolve(process.cwd(), 'public', bannerUrl.replace(/^\//, ''));
    assert.equal(fs.existsSync(diskPath), true, `Missing banner file on disk: ${diskPath}`);
    assert.equal(getEventBannerUrl(ev), bannerUrl);
  }
  assert.equal(seenPaths.size, 22);

  assert.equal(
    formatEventDateRange({
      startMonthDay: '12-20',
      endMonthDay: '12-26',
    }),
    'Dec 20 – Dec 26',
  );
  assert.equal(
    formatEventDateRange({
      startMonthDay: '12-20',
      endMonthDay: '12-26',
      customStartDate: '2026-12-18',
      customEndDate: '2026-12-31',
    }),
    'Dec 18, 2026 – Dec 31, 2026',
  );

  const customEvent: StoreEventConfig = {
    id: 'custom_spring_drop',
    name: 'Spring Drop',
    category: 'shopping',
    priority: 90,
    startMonthDay: '03-01',
    endMonthDay: '03-15',
    titles: { en: 'Spring Drop', ar: 'Spring Drop', ckb: 'Spring Drop' },
    subtitles: { en: 'New season pieces.', ar: 'New season pieces.', ckb: 'New season pieces.' },
    ctaLabels: { en: 'Shop Now', ar: 'Shop Now', ckb: 'Shop Now' },
    promoBadge: 'NEW',
    theme: {
      bannerGradient: 'linear-gradient(120deg, #060C24, #2563EB)',
      accentHex: '#2563EB',
      secondaryHex: '#7C3AED',
      badgeBgClass: 'bg-blue-600 text-white',
      textColorHex: '#FFFFFF',
      motifLabel: 'Spring Drop',
    },
    overrideMode: 'force_on',
    description: 'Limited spring capsule.',
    imageUrl: '/api/event-banners/custom_spring_drop.png',
    isCustom: true,
    customStartDate: '2027-03-01',
    customEndDate: '2027-03-15',
  };

  const merged = mergeEventConfigs([
    {
      id: 'christmas',
      name: 'Christmas 2026',
      description: 'Holiday specials.',
      imageUrl: '/api/event-banners/christmas.jpg',
      overrideMode: 'force_on',
      customHeadline: 'Holiday Drop Now Live',
      customStartDate: '2026-12-15',
      customEndDate: '2026-12-31',
    },
    customEvent,
  ]);

  assert.equal(merged.length, 23);
  const christmas = merged.find((e) => e.id === 'christmas')!;
  assert.equal(christmas.name, 'Christmas 2026');
  assert.equal(christmas.description, 'Holiday specials.');
  assert.equal(christmas.imageUrl, '/api/event-banners/christmas.jpg');
  assert.equal(christmas.overrideMode, 'force_on');
  assert.equal(christmas.customHeadline, 'Holiday Drop Now Live');
  assert.equal(christmas.customStartDate, '2026-12-15');
  assert.equal(christmas.customEndDate, '2026-12-31');

  const mergedCustom = merged.find((e) => e.id === 'custom_spring_drop')!;
  assert.ok(mergedCustom);
  assert.equal(mergedCustom.isCustom, true);
  assert.equal(mergedCustom.imageUrl, '/api/event-banners/custom_spring_drop.png');
  assert.equal(mergedCustom.overrideMode, 'force_on');
});

test('owner panel passcode hashing and timing-safe verification work accurately', () => {
  const { salt, hash } = hashOwnerPasscode('example-passcode-123');
  assert.ok(salt.length >= 16);
  assert.ok(hash.length >= 64);
  assert.equal(verifyOwnerPasscode('example-passcode-123', salt, hash), true);
  assert.equal(verifyOwnerPasscode('wrong-passcode-456', salt, hash), false);
  assert.equal(verifyOwnerPasscode('', salt, hash), false);

  assert.equal(verifyEnvPasscode('sample-env-code', 'sample-env-code'), true);
  assert.equal(verifyEnvPasscode('other-env-code', 'sample-env-code'), false);
});


