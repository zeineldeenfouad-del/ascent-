import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_USER_DESIGN_BYTES,
  MAX_USER_DESIGN_NAME_LEN,
  buildDesignGalleryIds,
  buildStorageKey,
  clampBgTolerance,
  createClientDesignId,
  deriveDesignNameFromFilename,
  formatFileSize,
  isSafeDesignId,
  normalizeBgMode,
  sanitizeDesignName,
  sanitizeOriginalFileName,
  validateUserDesignFile,
} from './userDesigns.ts';

test('validateUserDesignFile accepts PNG, JPEG, WebP, GIF up to 10 MB', () => {
  assert.deepEqual(
    validateUserDesignFile({ name: 'logo.png', type: 'image/png', size: 256_000 }),
    { ok: true, mimeType: 'image/png', ext: 'png' },
  );
  assert.deepEqual(
    validateUserDesignFile({ name: 'photo.jpg', type: 'image/jpeg', size: 1_500_000 }),
    { ok: true, mimeType: 'image/jpeg', ext: 'jpg' },
  );
  assert.deepEqual(
    validateUserDesignFile({ name: 'art.webp', type: 'image/webp', size: MAX_USER_DESIGN_BYTES }),
    { ok: true, mimeType: 'image/webp', ext: 'webp' },
  );
  assert.deepEqual(
    validateUserDesignFile({ name: 'anim.gif', type: 'image/gif', size: 12_345 }),
    { ok: true, mimeType: 'image/gif', ext: 'gif' },
  );
  // Tolerates image/jpg alias from some browsers
  assert.deepEqual(
    validateUserDesignFile({ name: 'photo.jpg', type: 'image/jpg', size: 42 }),
    { ok: true, mimeType: 'image/jpeg', ext: 'jpg' },
  );
});

test('validateUserDesignFile rejects unsupported types, empty files, and oversized files', () => {
  const svgRes = validateUserDesignFile({ name: 'x.svg', type: 'image/svg+xml', size: 100 });
  assert.equal(svgRes.ok, false);
  const htmlRes = validateUserDesignFile({ name: 'x.html', type: 'text/html', size: 100 });
  assert.equal(htmlRes.ok, false);
  const emptyRes = validateUserDesignFile({ name: 'empty.png', type: 'image/png', size: 0 });
  assert.equal(emptyRes.ok, false);
  const bigRes = validateUserDesignFile({
    name: 'huge.png',
    type: 'image/png',
    size: MAX_USER_DESIGN_BYTES + 1,
  });
  assert.equal(bigRes.ok, false);
  if (!bigRes.ok) {
    assert.match(bigRes.error, /10 MB/i);
  }
});

test('sanitizeDesignName and deriveDesignNameFromFilename trim, strip controls, and cap length', () => {
  assert.equal(sanitizeDesignName('  Summer\u0000 Drop  '), 'Summer Drop');
  assert.equal(sanitizeDesignName('   ', 'Fallback'), 'Fallback');
  assert.equal(sanitizeDesignName('a'.repeat(120)).length, MAX_USER_DESIGN_NAME_LEN);
  assert.equal(deriveDesignNameFromFilename('C:\\fakepath\\my_cool-logo.png'), 'my cool logo');
  assert.equal(sanitizeOriginalFileName('../../secret/logo.png', 'png'), 'logo.png');
});

test('storage key, safe IDs, gallery IDs, and bg helpers enforce safe invariants', () => {
  const id = createClientDesignId();
  assert.equal(isSafeDesignId(id), true);
  assert.equal(isSafeDesignId('../evil'), false);
  assert.equal(isSafeDesignId('a/b'), false);
  assert.equal(isSafeDesignId(''), false);

  assert.equal(buildStorageKey('ud_abc_123', 'webp'), 'ud_abc_123.webp');
  assert.deepEqual(buildDesignGalleryIds('ud_abc_123'), {
    blackDesignId: 'my-design-ud_abc_123-black',
    whiteDesignId: 'my-design-ud_abc_123-white',
  });

  assert.equal(clampBgTolerance(5), 10);
  assert.equal(clampBgTolerance(150), 95);
  assert.equal(clampBgTolerance(Number.NaN, 42), 42);
  assert.equal(normalizeBgMode('white'), 'white');
  assert.equal(normalizeBgMode('invalid'), 'edge');
  assert.equal(formatFileSize(512), '512 B');
  assert.equal(formatFileSize(2048), '2 KB');
  assert.equal(formatFileSize(2.5 * 1024 * 1024), '2.5 MB');
});
