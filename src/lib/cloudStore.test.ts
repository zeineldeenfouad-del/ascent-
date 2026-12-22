import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CloudStore,
  RevisionConflict,
  type CloudBackend,
  type StoreManifest,
} from '../../server/cloudStore.ts';
import { mergeChanges } from '../../server/storeMerge.ts';

interface TestStore {
  orders: Array<{ id: string; status?: string }>;
  looks: Array<{ id: string; picture: string }>;
  settings: { fee: number; banner?: string };
}

class FakeDatabase implements CloudBackend {
  manifest: StoreManifest | null = null;
  chunks = new Map<string, Buffer>();
  fail: 'no' | 'before' | 'after' = 'no';
  written: string[] = [];

  async readManifest() {
    if (this.fail !== 'no') throw new Error('offline');
    return this.manifest && structuredClone(this.manifest);
  }
  async readChunks(ids: string[]) {
    return ids.map((id) => this.chunks.get(id) ?? null);
  }
  async writeChunks(chunks: Map<string, Buffer>) {
    for (const [id, data] of chunks) this.chunks.set(id, Buffer.from(data));
  }
  async deleteChunks(ids: string[]) {
    for (const id of ids) this.chunks.delete(id);
  }
  async commit(expected: string | null, next: StoreManifest, chunks: Map<string, Buffer>, obsolete: string[]) {
    if (this.fail === 'before') throw new Error('offline');
    if ((this.manifest?.revision ?? null) !== expected) throw new RevisionConflict();
    this.written = [...chunks.keys()];
    await this.writeChunks(chunks);
    await this.deleteChunks(obsolete);
    this.manifest = structuredClone(next);
    if (this.fail === 'after') {
      this.fail = 'no';
      throw new Error('connection lost');
    }
  }
}

const initial = (): TestStore => ({ orders: [], looks: [], settings: { fee: 7 } });
const open = async (backend: CloudBackend) =>
  (await CloudStore.open({ backend, initial, retryDelaysMs: [1, 1], lazyDelayMs: 5 })).store;
const addOrder = (store: CloudStore, id: string) => {
  const data = store.read<TestStore>();
  data.orders = [{ id }, ...data.orders];
  store.write(data);
};
const orderIds = (store: CloudStore) => store.read<TestStore>().orders.map((o) => o.id);

test('saved data is still there after a restart, and only changed sections are sent', async () => {
  const db = new FakeDatabase();
  const store = await open(db);
  const data = store.read<TestStore>();
  data.looks = [{ id: 'l1', picture: 'x' }, { id: 'l2', picture: 'y' }];
  store.write(data);
  addOrder(store, 'a');
  await store.flush();
  addOrder(store, 'b');
  await store.flush();
  assert.equal(db.written.length, 1);
  assert.match(db.written[0], /^orders_/);

  const restarted = await open(db);
  assert.deepEqual(restarted.read(), store.read());
  assert.deepEqual(orderIds(restarted), ['b', 'a']);
  const used = new Set(Object.values(db.manifest!.sections).flat());
  assert.deepEqual([...db.chunks.keys()].filter((id) => !used.has(id)), []);
});

test('data too big for one document or one commit is saved whole', async () => {
  const db = new FakeDatabase();
  const store = await open(db);
  const data = store.read<TestStore>();
  const { randomBytes } = await import('node:crypto');
  data.looks = [{ id: 'big', picture: randomBytes(6_000_000).toString('base64') }];
  store.write(data);
  await store.flush();
  assert.ok([...db.chunks.values()].every((c) => c.length <= 900_000));
  assert.deepEqual((await open(db)).read(), data);
});

test('a failed save is reported and undone, and the next one works', async () => {
  const db = new FakeDatabase();
  const store = await open(db);
  db.fail = 'before';
  addOrder(store, 'lost');
  const first = store.flush();
  await new Promise((r) => setImmediate(r));
  addOrder(store, 'built-on-lost');
  const second = store.flush();
  await assert.rejects(first, /Nothing was changed/);
  await assert.rejects(second, /Nothing was changed/);
  assert.deepEqual(orderIds(store), []);
  db.fail = 'no';
  addOrder(store, 'ok');
  await store.flush();
  assert.deepEqual(orderIds(await open(db)), ['ok']);
});

test('a save that got through although the connection dropped is not repeated or reported as failed', async () => {
  const db = new FakeDatabase();
  const store = await open(db);
  db.fail = 'after';
  addOrder(store, 'a');
  await store.flush();
  assert.deepEqual(orderIds(await open(db)), ['a']);
});

test('it refuses to start, and leaves the data alone, when the database cannot be read', async () => {
  const db = new FakeDatabase();
  addOrder(await open(db), 'a');
  await new Promise((r) => setTimeout(r, 5));
  const before = structuredClone(db.manifest);
  db.fail = 'before';
  await assert.rejects(open(db), /offline/);
  db.fail = 'no';
  const [piece] = db.manifest!.sections.orders;
  const data = db.chunks.get(piece)!;
  db.chunks.delete(piece);
  await assert.rejects(open(db), /incomplete \(orders\)/);
  db.chunks.set(piece, data);
  assert.deepEqual(db.manifest, before);
  assert.deepEqual(orderIds(await open(db)), ['a']);
});

test('two servers running at once keep each other’s orders', async () => {
  const db = new FakeDatabase();
  const oldServer = await open(db);
  const newServer = await open(db);
  addOrder(oldServer, 'old');
  addOrder(newServer, 'new');
  await Promise.all([oldServer.flush(), newServer.flush()]);
  addOrder(oldServer, 'old2');
  await oldServer.flush();
  assert.deepEqual(orderIds(await open(db)).sort(), ['new', 'old', 'old2']);
});

test('a slow request does not undo what was saved while it was working', async () => {
  const store = await open(new FakeDatabase());
  const slow = store.read<TestStore>();
  addOrder(store, 'a');
  slow.settings.fee = 9;
  store.write(slow);
  await store.flush();
  assert.deepEqual(orderIds(store), ['a']);
  assert.equal(store.read<TestStore>().settings.fee, 9);
});

test('statistics are saved a little later', async () => {
  const db = new FakeDatabase();
  const store = await open(db);
  const before = db.manifest!.revision;
  const data = store.read<TestStore>();
  data.settings.banner = 'seen';
  store.write(data, { lazy: true });
  assert.equal(db.manifest!.revision, before);
  const keepAlive = setTimeout(() => {}, 1000);
  await new Promise((r) => setTimeout(r, 60));
  clearTimeout(keepAlive);
  assert.equal((await open(db)).read<TestStore>().settings.banner, 'seen');
});

test('merging keeps both sides, honours removals and lets a change beat a removal', () => {
  const base = { list: [{ id: '1', a: 1, b: 1 }, { id: '2', a: 1 }, { id: '3', a: 1 }], map: { x: 1, y: 1 } };
  const mine = { list: [{ id: '1', a: 2, b: 1 }, { id: '3', a: 5 }], map: { x: 1, y: 1, z: 1 } };
  const theirs = { list: [{ id: '4', a: 1 }, { id: '1', a: 1, b: 2 }, { id: '2', a: 1 }], map: { y: 1 } };
  assert.deepEqual(mergeChanges<unknown>(base, mine, theirs), {
    list: [{ id: '4', a: 1 }, { id: '1', a: 2, b: 2 }, { id: '3', a: 5 }],
    map: { y: 1, z: 1 },
  });
});
