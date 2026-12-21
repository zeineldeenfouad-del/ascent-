import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_ICC_BYTES,
  resolveSafeIccPath,
  validateIccProfileBuffer,
} from '../../server/iccProfiles.ts';

test('validateIccProfileBuffer enforces acsp signature and size bounds', () => {
  const tooSmall = new Uint8Array(64);
  assert.equal(validateIccProfileBuffer(tooSmall).ok, false);

  const wrongSig = new Uint8Array(128);
  assert.equal(validateIccProfileBuffer(wrongSig).ok, false);

  const valid = new Uint8Array(128);
  valid[36] = 'a'.charCodeAt(0);
  valid[37] = 'c'.charCodeAt(0);
  valid[38] = 's'.charCodeAt(0);
  valid[39] = 'p'.charCodeAt(0);
  const okRes = validateIccProfileBuffer(valid);
  assert.equal(okRes.ok, true);

  const tooLarge = new Uint8Array(MAX_ICC_BYTES + 1);
  tooLarge[36] = 'a'.charCodeAt(0);
  tooLarge[37] = 'c'.charCodeAt(0);
  tooLarge[38] = 's'.charCodeAt(0);
  tooLarge[39] = 'p'.charCodeAt(0);
  assert.equal(validateIccProfileBuffer(tooLarge).ok, false);
});

test('resolveSafeIccPath allows only .icc/.icm filenames inside profile directory', () => {
  assert.ok(resolveSafeIccPath('fogra39_shop.icc'));
  assert.ok(resolveSafeIccPath('coated_v2.icm'));
  assert.equal(resolveSafeIccPath('evil.exe'), null);
  assert.equal(resolveSafeIccPath('../../etc/passwd'), null);
});
