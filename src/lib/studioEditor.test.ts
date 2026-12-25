import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_STUDIO_LAYERS,
  addLayerToList,
  canAddMoreLayers,
  clearStudioDraft,
  deleteLayerById,
  duplicateLayerById,
  filterVisibleLayers,
  getNextSelectedLayerId,
  isLayerVisible,
  loadStudioDraft,
  moveLayerOrder,
  removeUploadedDesignRecord,
  reorderLayerToIndex,
  replaceLayerDesign,
  saveStudioDraft,
  toggleLayerVisibility,
  type UploadedDesignRecord,
} from './studioEditor.ts';
import type { PlacedDesign, StudioConfig } from '../types/studio.ts';

function makeLayer(id: string, overrides: Partial<PlacedDesign> = {}): PlacedDesign {
  return {
    id,
    designId: `ascent-001-black`,
    side: 'front',
    x: 0,
    y: 0,
    scale: 0.85,
    rotation: 0,
    removeBg: true,
    ...overrides,
  };
}

test('allows multiple designs beyond two layers up to the practical cap', () => {
  let layers: PlacedDesign[] = [];
  for (let i = 0; i < 5; i++) {
    const res = addLayerToList(layers, makeLayer(`l${i}`, { side: i % 2 === 0 ? 'front' : 'back' }));
    assert.equal(res.added, true);
    layers = res.layers;
  }
  assert.equal(layers.length, 5);
  assert.equal(canAddMoreLayers(layers), true);

  while (layers.length < MAX_STUDIO_LAYERS) {
    const res = addLayerToList(layers, makeLayer(`cap_${layers.length}`));
    assert.equal(res.added, true);
    layers = res.layers;
  }
  assert.equal(canAddMoreLayers(layers), false);
  const overflow = addLayerToList(layers, makeLayer('overflow'));
  assert.equal(overflow.added, false);
  assert.equal(overflow.reason, 'limit_reached');
  assert.equal(overflow.layers.length, MAX_STUDIO_LAYERS);
});

test('toggleLayerVisibility hides and shows without removing the layer', () => {
  const initial = [makeLayer('a'), makeLayer('b', { side: 'back' })];
  assert.equal(isLayerVisible(initial[0]), true);

  const hidden = toggleLayerVisibility(initial, 'a');
  assert.equal(hidden.length, 2);
  assert.equal(hidden[0].visible, false);
  assert.deepEqual(
    filterVisibleLayers(hidden).map((l) => l.id),
    ['b'],
  );

  const shown = toggleLayerVisibility(hidden, 'a');
  assert.equal(shown[0].visible, true);
  assert.deepEqual(
    filterVisibleLayers(shown).map((l) => l.id),
    ['a', 'b'],
  );
});

test('duplicateLayerById clones next to source with offset and respects cap', () => {
  const initial = [makeLayer('a', { x: 0.1, y: 0.2, visible: false }), makeLayer('b')];
  const res = duplicateLayerById(initial, 'a', 'a_copy');
  assert.equal(res.duplicated?.id, 'a_copy');
  assert.equal(res.duplicated?.visible, true);
  assert.equal(res.layers.length, 3);
  assert.deepEqual(
    res.layers.map((l) => l.id),
    ['a', 'a_copy', 'b'],
  );
  assert.equal(res.duplicated?.x, 0.18);
  assert.equal(res.duplicated?.y, 0.12);

  const missing = duplicateLayerById(initial, 'nope', 'x');
  assert.equal(missing.duplicated, null);
  assert.equal(missing.reason, 'not_found');

  const capped = duplicateLayerById(initial, 'a', 'c', { maxLayers: 2 });
  assert.equal(capped.duplicated, null);
  assert.equal(capped.reason, 'limit_reached');
});

test('moveLayerOrder and reorderLayerToIndex change layer z-order cleanly', () => {
  const initial = [makeLayer('first'), makeLayer('second'), makeLayer('third')];

  const movedUp = moveLayerOrder(initial, 'first', 'up');
  assert.deepEqual(
    movedUp.map((l) => l.id),
    ['second', 'first', 'third'],
  );

  const movedDown = moveLayerOrder(movedUp, 'third', 'down');
  assert.deepEqual(
    movedDown.map((l) => l.id),
    ['second', 'third', 'first'],
  );

  const unchanged = moveLayerOrder(initial, 'third', 'up');
  assert.equal(unchanged, initial);

  const dragged = reorderLayerToIndex(initial, 0, 2);
  assert.deepEqual(
    dragged.map((l) => l.id),
    ['second', 'third', 'first'],
  );
});

test('replaceLayerDesign, deleteLayerById, and getNextSelectedLayerId update selection safely', () => {
  const initial = [
    makeLayer('front1', { side: 'front' }),
    makeLayer('sleeve1', { side: 'left_sleeve' }),
    makeLayer('back1', { side: 'back' }),
  ];

  const replaced = replaceLayerDesign(initial, 'front1', { designId: 'ascent-002-black', label: 'New' });
  assert.equal(replaced[0].designId, 'ascent-002-black');
  assert.equal(replaced[0].label, 'New');
  assert.equal(replaced[1].designId, 'ascent-001-black');

  const afterDelete = deleteLayerById(replaced, 'front1');
  assert.equal(afterDelete.length, 2);
  assert.equal(getNextSelectedLayerId(afterDelete, 'front'), 'back1');
  assert.equal(getNextSelectedLayerId(afterDelete, 'left_sleeve'), 'sleeve1');
  assert.equal(getNextSelectedLayerId([], 'front'), null);
});

test('removeUploadedDesignRecord preserves other uploads and leaves originals untouched', () => {
  const records: UploadedDesignRecord[] = [
    {
      id: 'u1',
      blackDesignId: 'custom-black-1',
      whiteDesignId: 'custom-white-1',
      name: 'First',
      originalDataUrl: 'data:image/png;base64,AAA',
      removeBg: true,
      bgMode: 'edge',
      bgTolerance: 42,
      createdAt: 1,
    },
    {
      id: 'u2',
      blackDesignId: 'custom-black-2',
      whiteDesignId: 'custom-white-2',
      name: 'Second',
      originalDataUrl: 'data:image/png;base64,BBB',
      removeBg: false,
      bgMode: 'edge',
      bgTolerance: 42,
      createdAt: 2,
    },
  ];
  const remaining = removeUploadedDesignRecord(records, 'u1');
  assert.equal(remaining.length, 1);
  assert.equal(remaining[0].originalDataUrl, 'data:image/png;base64,BBB');
});

test('studio draft autosave isolates drafts per account UID and guest cleanly', () => {
  const store = new Map<string, string>();
  const prevWindow = (globalThis as { window?: unknown }).window;
  (globalThis as { window?: unknown }).window = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
    },
  };
  try {
    const cfgA: StudioConfig = {
      garment: 'hoodie',
      color: 'black',
      size: 'L',
      activeSide: 'front',
      layers: [makeLayer('uidA_layer')],
      selectedLayerId: 'uidA_layer',
    };
    const cfgB: StudioConfig = {
      garment: 'tshirt',
      color: 'white',
      size: 'M',
      activeSide: 'back',
      layers: [makeLayer('uidB_layer', { side: 'back' })],
      selectedLayerId: 'uidB_layer',
    };

    saveStudioDraft(cfgA, 'user_A');
    saveStudioDraft(cfgB, 'user_B');

    assert.equal(loadStudioDraft('user_A')?.config.garment, 'hoodie');
    assert.equal(loadStudioDraft('user_B')?.config.garment, 'tshirt');
    assert.equal(loadStudioDraft(undefined), null);

    clearStudioDraft('user_A');
    assert.equal(loadStudioDraft('user_A'), null);
    assert.equal(loadStudioDraft('user_B')?.config.layers[0].id, 'uidB_layer');
  } finally {
    (globalThis as { window?: unknown }).window = prevWindow;
  }
});
