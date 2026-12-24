import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  getDistinctSizes,
  getInitialProductDetailSize,
  requiresSizeSelection,
  resolveSelectedSize,
} from './cartSelection.ts';

describe('cart size selection rules (UX 1.1)', () => {
  it('blocks adding a multi-size product when no size was explicitly picked', () => {
    const hoodie = { sizes: ['XS', 'S', 'M', 'L', 'XL'] };
    assert.equal(requiresSizeSelection(hoodie), true);
    assert.deepEqual(resolveSelectedSize(hoodie, undefined), {
      ok: false,
      reason: 'size_required',
    });
    assert.deepEqual(resolveSelectedSize(hoodie, ''), {
      ok: false,
      reason: 'size_required',
    });
    assert.deepEqual(resolveSelectedSize(hoodie, 'INVALID'), {
      ok: false,
      reason: 'size_required',
    });
  });

  it('allows adding a multi-size product once the customer picks a valid size', () => {
    const hoodie = { sizes: ['XS', 'S', 'M', 'L', 'XL'] };
    assert.deepEqual(resolveSelectedSize(hoodie, 'L'), {
      ok: true,
      size: 'L',
    });
  });

  it('allows adding single-size and sizeless products directly without prompting', () => {
    const cap = { sizes: ['One Size'] };
    assert.equal(requiresSizeSelection(cap), false);
    assert.deepEqual(resolveSelectedSize(cap, undefined), {
      ok: true,
      size: 'One Size',
    });

    const dupSingle = { sizes: ['One Size', 'One Size', ''] };
    assert.deepEqual(getDistinctSizes(dupSingle), ['One Size']);
    assert.equal(requiresSizeSelection(dupSingle), false);
    assert.deepEqual(resolveSelectedSize(dupSingle), {
      ok: true,
      size: 'One Size',
    });

    const sizeless = { sizes: [] };
    assert.equal(requiresSizeSelection(sizeless), false);
    assert.deepEqual(resolveSelectedSize(sizeless), {
      ok: true,
      size: undefined,
    });
  });

  it('does not pre-select a size on product detail pages for multi-size items', () => {
    assert.equal(getInitialProductDetailSize({ sizes: ['XS', 'S', 'M', 'L'] }), '');
    assert.equal(getInitialProductDetailSize({ sizes: ['One Size'] }), 'One Size');
    assert.equal(getInitialProductDetailSize({ sizes: [] }), '');
  });
});
