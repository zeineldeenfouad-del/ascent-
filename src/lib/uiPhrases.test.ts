import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { phrase, UI_PHRASES } from './uiPhrases.ts';

test('phrases fill in their values and fall back to English', () => {
  assert.equal(phrase('en', '{n} layers', { n: 3 }), '3 layers');
  assert.equal(phrase('ar', '{code} applied', { code: 'NEON15' }), 'تم تطبيق NEON15');
  assert.equal(phrase('ckb', 'Undo'), 'گەڕانەوە');
  assert.equal(phrase('ar', 'Galaxy Wolf'), 'Galaxy Wolf');
  assert.equal(phrase('ar', 'constructor'), 'constructor');
});

test('every translation keeps the same {values} as the English', () => {
  const slots = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();
  for (const [english, translations] of Object.entries(UI_PHRASES)) {
    for (const text of translations) {
      assert.ok(text.trim(), `empty translation for "${english}"`);
      assert.deepEqual(slots(text), slots(english), english);
    }
  }
});

test('every fixed text shown through tr() has Arabic and Kurdish', () => {
  const missing: string[] = [];
  for (const file of globSync('src/**/*.tsx')) {
    for (const m of readFileSync(file, 'utf8').matchAll(/\btr\(\s*'((?:[^'\\]|\\.)*)'/g)) {
      const english = m[1].replace(/\\(.)/g, '$1');
      if (!Object.hasOwn(UI_PHRASES, english)) missing.push(`${file}: ${english}`);
    }
  }
  assert.deepEqual(missing, []);
});
