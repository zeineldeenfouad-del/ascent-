import assert from 'node:assert/strict';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import test, { after, before } from 'node:test';
import { GoogleGenAI } from '@google/genai';
import express, { type Express } from 'express';
import { registerMarketplaceRoutes } from '../../server/marketplaceRoutes.ts';
import { createDefaultStore } from '../../server/marketplaceStore.ts';

// The real Gemini library talks to a stand-in server, so these tests notice if the library
// changes where it puts the answer.
let geminiAnswer = '';
const servers: ReturnType<Express['listen']>[] = [];
let shopUrl = '';

async function listen(app: Express): Promise<string> {
  const server = app.listen(0, '127.0.0.1');
  servers.push(server);
  await once(server, 'listening');
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

before(async () => {
  const gemini = express();
  gemini.use((_req, res) => {
    res.json({
      id: 'i1',
      status: 'completed',
      steps: [
        { type: 'thought' },
        { type: 'model_output', content: geminiAnswer ? [{ type: 'text', text: geminiAnswer }] : [] },
      ],
    });
  });
  const baseUrl = await listen(gemini);

  const store = createDefaultStore();
  const shop = express();
  shop.use(express.json());
  registerMarketplaceRoutes({
    app: shop,
    readStore: () => store,
    writeStore: () => {},
    verifyBearer: async () => null,
    createGeminiClient: () => new GoogleGenAI({ apiKey: 'test', httpOptions: { baseUrl } }),
    extractErrorDetails: (err) => ({ status: 500, message: (err as Error).message }),
  });
  shopUrl = await listen(shop);
});

after(() => {
  for (const server of servers) {
    server.closeAllConnections();
    server.close();
  }
});

async function ask(feature: string, answer: string) {
  geminiAnswer = answer;
  const res = await fetch(`${shopUrl}/api/ai/${feature}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ prompt: 'warm hoodie', query: 'warm hoodie' }),
  });
  return { status: res.status, body: await res.json() };
}

const productId = createDefaultStore().products.find((p) => p.status === 'active' && !p.hiddenFromStore)!.id;

test('AI search and the shopping assistant return the products Gemini picked', async () => {
  const search = await ask('search', JSON.stringify({ summary: 'Warm picks', productIds: [productId, 'made-up'] }));
  assert.deepEqual(search.body, { ok: true, summary: 'Warm picks', productIds: [productId] });
  const assistant = await ask('assistant', JSON.stringify({ reply: 'Try this', recommendedProductIds: [productId] }));
  assert.deepEqual(assistant.body, { ok: true, reply: 'Try this', recommendedProductIds: [productId] });
});

test('AI support and trends return what Gemini wrote', async () => {
  assert.equal((await ask('support', 'You can return it.')).body.reply, 'You can return it.');
  const trends = await ask('trends', JSON.stringify({ summary: 'Quiet start', signals: [{ productTitle: 'Hoodie' }] }));
  assert.equal(trends.body.summary, 'Quiet start');
  assert.equal(trends.body.signals[0].productTitle, 'Hoodie');
});

test('an empty answer is reported as a failure', async () => {
  for (const feature of ['search', 'assistant', 'support', 'trends']) {
    const { status, body } = await ask(feature, '');
    assert.equal(status, 500, feature);
    assert.match(body.error, /no answer/);
  }
});
