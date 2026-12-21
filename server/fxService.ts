import type { FxRateConfig, FxRateSnapshot } from '../src/types/marketplace.ts';
import { DEFAULT_IQD_ROUNDING_STEP, DEFAULT_USD_TO_IQD_RATE } from '../src/lib/i18n.ts';

export const DEFAULT_FX_CONFIG: FxRateConfig = {
  mode: 'live_api',
  marketUsdToIqdRate: 1500,
  manualFallbackUsdToIqdRate: DEFAULT_USD_TO_IQD_RATE,
  iqdRoundingStep: DEFAULT_IQD_ROUNDING_STEP,
  refreshIntervalHours: 6,
  staleAfterHours: 24,
};

export interface FxCacheState {
  liveOfficialRate: number | null;
  provider: string;
  lastUpdatedAt: number | null;
  lastAttemptAt: number | null;
  lastError?: string;
}

export const DEFAULT_FX_CACHE: FxCacheState = {
  liveOfficialRate: null,
  provider: 'open.er-api.com',
  lastUpdatedAt: null,
  lastAttemptAt: null,
};

// Fixed HTTPS endpoint (no user-controlled URLs — safe from SSRF)
const LIVE_FX_ENDPOINT = 'https://open.er-api.com/v6/latest/USD';

export async function fetchLiveUsdToIqdRate(timeoutMs = 6000): Promise<{
  ok: boolean;
  rate?: number;
  provider: string;
  error?: string;
}> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(LIVE_FX_ENDPOINT, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!res.ok) {
      return { ok: false, provider: 'open.er-api.com', error: `FX API HTTP ${res.status}` };
    }
    const data = (await res.json()) as { result?: string; rates?: Record<string, number> };
    const iqd = Number(data?.rates?.IQD);
    if (!Number.isFinite(iqd) || iqd < 500 || iqd > 5000) {
      return { ok: false, provider: 'open.er-api.com', error: 'Invalid IQD rate returned by provider' };
    }
    return {
      ok: true,
      rate: Math.round(iqd * 100) / 100,
      provider: 'open.er-api.com',
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Network error fetching live FX rate';
    return { ok: false, provider: 'open.er-api.com', error: msg };
  } finally {
    clearTimeout(timer);
  }
}

export function computeFxSnapshot(
  config: FxRateConfig,
  cache: FxCacheState,
  now: number = Date.now(),
): FxRateSnapshot {
  const staleThresholdMs = Math.max(1, config.staleAfterHours || 24) * 3600_000;
  const ageMs = cache.lastUpdatedAt ? now - cache.lastUpdatedAt : Infinity;
  const liveIsFresh = typeof cache.liveOfficialRate === 'number' && cache.liveOfficialRate > 0 && ageMs <= staleThresholdMs;

  let effectiveRate: number;
  let source: FxRateSnapshot['source'];
  let isStale = false;

  if (config.mode === 'market_override') {
    effectiveRate = config.marketUsdToIqdRate > 0 ? config.marketUsdToIqdRate : DEFAULT_USD_TO_IQD_RATE;
    source = 'market_override';
    isStale = false;
  } else if (config.mode === 'manual_fallback') {
    effectiveRate = config.manualFallbackUsdToIqdRate > 0 ? config.manualFallbackUsdToIqdRate : DEFAULT_USD_TO_IQD_RATE;
    source = 'manual_fallback';
    isStale = false;
  } else {
    // live_api mode
    if (typeof cache.liveOfficialRate === 'number' && cache.liveOfficialRate > 0) {
      effectiveRate = cache.liveOfficialRate;
      source = 'live_api';
      isStale = !liveIsFresh;
    } else {
      effectiveRate = config.manualFallbackUsdToIqdRate > 0 ? config.manualFallbackUsdToIqdRate : DEFAULT_USD_TO_IQD_RATE;
      source = 'manual_fallback';
      isStale = true;
    }
  }

  return {
    baseCurrency: 'USD',
    quoteCurrency: 'IQD',
    liveOfficialRate: cache.liveOfficialRate,
    effectiveRate,
    source,
    provider: cache.provider || 'open.er-api.com',
    iqdRoundingStep: Math.max(1, Math.round(config.iqdRoundingStep || DEFAULT_IQD_ROUNDING_STEP)),
    lastUpdatedAt: cache.lastUpdatedAt,
    lastAttemptAt: cache.lastAttemptAt,
    ...(cache.lastError ? { lastError: cache.lastError } : {}),
    isStale,
  };
}
