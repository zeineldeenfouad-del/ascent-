import type { NextFunction, Request, Response } from 'express';
import { getBaghdadDateParts } from '../src/lib/events.ts';
import type { AscentStoreData } from './marketplaceStore.ts';

/** How often the AI features can be used. All of them together count towards these limits. */
export const AI_LIMITS = {
  visitorPerMinute: 6,
  visitorPerDay: 40,
  /** Protects the Gemini allowance. Saved in the store, so a restart doesn't reset it. */
  shopPerDay: 300,
};

interface AiLimiterOptions {
  readStore: () => AscentStoreData;
  writeStore: (data: AscentStoreData, options?: { lazy?: boolean }) => void;
  limits?: typeof AI_LIMITS;
  now?: () => number;
}

interface Visitor {
  today: number;
  minuteEndsAt: number;
  thisMinute: number;
}

/** Limits every AI route. Invalid requests (400, 404) don't use up a daily limit. */
export function createAiLimiter({ readStore, writeStore, limits = AI_LIMITS, now = Date.now }: AiLimiterOptions) {
  const visitors = new Map<string, Visitor>();
  let currentDay = '';

  const countForShop = (store: AscentStoreData, day: string, change: 1 | -1) => {
    const used = store.aiUsage.day === day ? store.aiUsage.count : 0;
    store.aiUsage = { day, count: Math.max(0, used + change) };
    writeStore(store, { lazy: true });
  };

  return (req: Request, res: Response, next: NextFunction) => {
    if (req.method !== 'POST') {
      next();
      return;
    }
    const time = now();
    const day = getBaghdadDateParts(new Date(time)).isoDate;
    if (day !== currentDay) {
      visitors.clear();
      currentDay = day;
    }

    const refuse = (error: string, retryAfterSeconds?: number) => {
      if (retryAfterSeconds) res.setHeader('Retry-After', String(retryAfterSeconds));
      res.status(429).json({ error });
    };

    const address = req.ip || req.socket.remoteAddress || 'unknown';
    const visitor = visitors.get(address) ?? { today: 0, minuteEndsAt: 0, thisMinute: 0 };
    visitors.set(address, visitor);
    if (time >= visitor.minuteEndsAt) {
      visitor.minuteEndsAt = time + 60_000;
      visitor.thisMinute = 0;
    }
    if (visitor.thisMinute >= limits.visitorPerMinute) {
      refuse(
        'You are using the AI features very quickly. Please wait a minute and try again.',
        Math.ceil((visitor.minuteEndsAt - time) / 1000),
      );
      return;
    }
    visitor.thisMinute += 1;

    if (visitor.today >= limits.visitorPerDay) {
      refuse('You have reached today’s limit for the AI features. Please try again tomorrow.');
      return;
    }
    const store = readStore();
    if (store.aiUsage.day === day && store.aiUsage.count >= limits.shopPerDay) {
      refuse('The AI features are resting for today. Please try again tomorrow. The rest of the shop works as usual.');
      return;
    }

    // Counted before the work starts, so that many requests at once can't slip past the limit.
    visitor.today += 1;
    countForShop(store, day, 1);
    res.once('finish', () => {
      if (res.statusCode !== 400 && res.statusCode !== 404) return;
      visitor.today -= 1;
      if (day === currentDay) countForShop(readStore(), day, -1);
    });
    next();
  };
}
