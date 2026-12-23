import assert from 'node:assert/strict';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import test, { type TestContext } from 'node:test';
import express from 'express';
import { AI_LIMITS, createAiLimiter } from '../../server/aiLimits.ts';
import { createDefaultStore, hydrateStore, type AscentStoreData } from '../../server/marketplaceStore.ts';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

/** Saved data and a clock that outlive a server restart. */
function makeShop(limits: Partial<typeof AI_LIMITS>) {
  let saved = JSON.stringify(createDefaultStore());
  const shop = {
    // 20:00 UTC is 23:00 in Baghdad.
    time: Date.parse('2026-12-23T20:00:00Z'),
    aiCalls: 0,
    usage: () => (JSON.parse(saved) as AscentStoreData).aiUsage,
    async start(t: TestContext) {
      const app = express();
      app.set('trust proxy', 1);
      app.use(express.json());
      app.use(
        '/api/ai',
        createAiLimiter({
          readStore: () => hydrateStore(JSON.parse(saved)),
          writeStore: (data) => { saved = JSON.stringify(data); },
          limits: { visitorPerMinute: 100, visitorPerDay: 100, shopPerDay: 100, ...limits },
          now: () => shop.time,
        }),
      );
      for (const path of ['/api/ai/generate-print', '/api/ai/stylist']) {
        app.post(path, (req, res) => {
          if (!req.body.prompt) return void res.status(400).json({ error: 'empty' });
          shop.aiCalls += 1;
          res.json({ ok: true });
        });
      }
      const server = app.listen(0, '127.0.0.1');
      await once(server, 'listening');
      t.after(() => { server.closeAllConnections(); server.close(); });
      const { port } = server.address() as AddressInfo;
      return async (visitor: string, path = 'stylist', prompt = 'hi') => {
        const res = await fetch(`http://127.0.0.1:${port}/api/ai/${path}`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-forwarded-for': visitor },
          body: JSON.stringify({ prompt }),
        });
        const text = await res.text();
        return { status: res.status, text, retryAfter: res.headers.get('retry-after') };
      };
    },
  };
  return shop;
}

test('a visitor is slowed down across all AI features, others are not', async (t) => {
  const shop = makeShop({ visitorPerMinute: 2 });
  const ask = await shop.start(t);
  assert.equal((await ask('1.1.1.1', 'stylist')).status, 200);
  assert.equal((await ask('1.1.1.1', 'generate-print')).status, 200);
  const refused = await ask('1.1.1.1', 'stylist');
  assert.equal(refused.status, 429);
  assert.match(refused.text, /wait a minute/);
  assert.equal(refused.retryAfter, '60');
  assert.equal((await ask('2.2.2.2')).status, 200);
  shop.time += MINUTE;
  assert.equal((await ask('1.1.1.1')).status, 200);
});

test('a visitor has a daily limit that ends at midnight in Baghdad', async (t) => {
  const shop = makeShop({ visitorPerDay: 2 });
  const ask = await shop.start(t);
  await ask('1.1.1.1');
  await ask('1.1.1.1');
  const refused = await ask('1.1.1.1');
  assert.equal(refused.status, 429);
  assert.match(refused.text, /tomorrow/);
  assert.equal((await ask('2.2.2.2')).status, 200);
  shop.time += 59 * MINUTE;
  assert.equal((await ask('1.1.1.1')).status, 429);
  shop.time += MINUTE;
  assert.equal((await ask('1.1.1.1')).status, 200);
});

test('the shop’s daily limit covers all visitors and survives a restart', async (t) => {
  const shop = makeShop({ shopPerDay: 3 });
  const ask = await shop.start(t);
  const results = await Promise.all(['1.1.1.1', '2.2.2.2', '3.3.3.3', '4.4.4.4', '5.5.5.5'].map((v) => ask(v)));
  assert.equal(results.filter((r) => r.status === 200).length, 3);
  assert.equal(shop.aiCalls, 3);
  const askAfterRestart = await shop.start(t);
  assert.equal((await askAfterRestart('6.6.6.6')).status, 429);
  assert.deepEqual(shop.usage(), { day: '2026-12-23', count: 3 });
  shop.time += DAY;
  assert.equal((await askAfterRestart('6.6.6.6')).status, 200);
  assert.deepEqual(shop.usage(), { day: '2026-12-24', count: 1 });
});

test('invalid requests do not use up the daily limits', async (t) => {
  const shop = makeShop({ visitorPerDay: 1, shopPerDay: 1 });
  const ask = await shop.start(t);
  assert.equal((await ask('1.1.1.1', 'stylist', '')).status, 400);
  assert.equal((await ask('1.1.1.1', 'unknown')).status, 404);
  assert.equal(shop.usage().count, 0);
  assert.equal((await ask('1.1.1.1')).status, 200);
  assert.equal((await ask('1.1.1.1')).status, 429);
});
