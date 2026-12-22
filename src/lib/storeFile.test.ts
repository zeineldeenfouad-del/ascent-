import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test, { type TestContext } from 'node:test';
import { readStoreFile, writeStoreFile } from '../../server/storeFile.ts';

function tempStore(t: TestContext): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ascent-store-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  t.mock.method(console, 'error', () => {});
  return path.join(dir, 'data', 'store.json');
}

test('a shop that has never saved anything reads as null', (t) => {
  assert.equal(readStoreFile(tempStore(t)), null);
});

test('saved data reads back, the previous version is the backup, and no temporary file is left', (t) => {
  const file = tempStore(t);
  writeStoreFile(file, { orders: [1] });
  writeStoreFile(file, { orders: [2, 1] });
  assert.deepEqual(readStoreFile(file), { orders: [2, 1] });
  assert.deepEqual(JSON.parse(fs.readFileSync(`${file}.bak`, 'utf8')), { orders: [1] });
  assert.equal(fs.existsSync(`${file}.tmp`), false);
});

for (const [name, damage] of [
  ['cut short', (text: string) => text.slice(0, -5)],
  ['empty', () => ''],
  ['not a store', () => 'null'],
] as const) {
  test(`a ${name} store is restored from the backup and the damaged copy is kept`, (t) => {
    const file = tempStore(t);
    writeStoreFile(file, { orders: [1] });
    writeStoreFile(file, { orders: [2, 1] });
    const damaged = damage(fs.readFileSync(file, 'utf8'));
    fs.writeFileSync(file, damaged);

    assert.deepEqual(readStoreFile(file), { orders: [1] });
    const aside = fs.readdirSync(path.dirname(file)).find((f) => f.includes('.damaged-'));
    assert.equal(fs.readFileSync(path.join(path.dirname(file), aside!), 'utf8'), damaged);

    // The next save must not replace the good backup with the damaged file.
    writeStoreFile(file, { orders: [3, 1] });
    assert.deepEqual(JSON.parse(fs.readFileSync(`${file}.bak`, 'utf8')), { orders: [1] });
  });
}

test('a missing store is restored from the backup', (t) => {
  const file = tempStore(t);
  writeStoreFile(file, { orders: [1] });
  writeStoreFile(file, { orders: [2, 1] });
  fs.rmSync(file);
  assert.deepEqual(readStoreFile(file), { orders: [1] });
});

test('a damaged store without a usable backup throws and is left untouched', (t) => {
  const file = tempStore(t);
  writeStoreFile(file, { orders: [1] });
  fs.writeFileSync(file, '{"orders":[1');
  assert.throws(() => readStoreFile(file), /Nothing was overwritten/);
  assert.equal(fs.readFileSync(file, 'utf8'), '{"orders":[1');
});
