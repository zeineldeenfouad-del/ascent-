import assert from 'node:assert/strict';
import test from 'node:test';
import type { ProductionJobRecord } from '../../server/marketplaceStore.ts';
import { ownsEmail } from '../../server/marketplaceRoutes.ts';
import { trimProductionJobs } from '../../server/productionQueue.ts';
import { COD_COUNTRIES, orderableCountry } from './i18n.ts';

test('an email only counts as the user’s own once it is verified', () => {
  const user = { uid: 'u1', email: 'a@example.com', emailVerified: true };
  assert.equal(ownsEmail(user, 'A@Example.com'), true);
  assert.equal(ownsEmail(user, 'b@example.com'), false);
  assert.equal(ownsEmail({ ...user, emailVerified: false }, 'a@example.com'), false);
  assert.equal(ownsEmail({ ...user, email: '' }, ''), false);
  assert.equal(ownsEmail(user, undefined), false);
});

test('print jobs of placed orders are never trimmed, previews are', () => {
  const job = (id: string, orderItemIndex?: number) => ({ id, orderItemIndex }) as ProductionJobRecord;
  const orders = Array.from({ length: 300 }, (_, i) => job(`o${i}`, 0));
  const previews = Array.from({ length: 300 }, (_, i) => job(`p${i}`));
  const kept = trimProductionJobs([...previews, ...orders]);
  assert.equal(kept.filter((j) => j.orderItemIndex !== undefined).length, 300);
  assert.equal(kept.filter((j) => j.orderItemIndex === undefined).length, 250);
  assert.equal(kept[0].id, 'p0');
});

test('checkout only offers countries where cash on delivery works', () => {
  assert.deepEqual(COD_COUNTRIES.map((c) => c.code), ['IQ', 'AE', 'SA', 'TR']);
  assert.equal(orderableCountry('TR'), 'TR');
  assert.equal(orderableCountry('US'), 'IQ');
});
