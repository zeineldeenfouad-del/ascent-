import type { BgRemovalMode, DesignSide, GarmentColor, PlacedDesign, StudioConfig } from '../types/studio.ts';

/**
 * Practical upper limit on layers per garment (across front, back & sleeves)
 * to keep 4-canvas WebGL texture compositing responsive on desktop and mobile.
 */
export const MAX_STUDIO_LAYERS = 8;

export const MY_DESIGNS_STORAGE_KEY = 'ascent_my_designs_v1';
export const STUDIO_DRAFT_STORAGE_KEY = 'ascent_studio_draft_v1';
export const MAX_SAVED_UPLOADS = 30;

export interface UploadedDesignRecord {
  id: string;
  blackDesignId: string;
  whiteDesignId: string;
  name: string;
  /** Original uploaded image data URL or cached private object URL — never overwritten by cutout filters. */
  originalDataUrl: string;
  /** Optional transparent or lightweight thumbnail URL for gallery rendering. */
  previewDataUrl?: string;
  removeBg: boolean;
  bgMode: BgRemovalMode;
  bgTolerance: number;
  createdAt: number;
  /** Present when stored permanently in the signed-in customer's account & database. */
  isCloud?: boolean;
  ownerUid?: string;
  storageKey?: string;
  originalFileName?: string;
  mimeType?: 'image/png' | 'image/jpeg' | 'image/webp' | 'image/gif';
  ext?: 'png' | 'jpg' | 'webp' | 'gif';
  fileSizeBytes?: number;
  width?: number;
  height?: number;
  hasThumb?: boolean;
  updatedAt?: number;
}

export interface StudioDraftRecord {
  config: StudioConfig;
  savedAt: number;
}

export function isLayerVisible(layer: PlacedDesign): boolean {
  return layer.visible !== false;
}

export function filterVisibleLayers(layers: PlacedDesign[]): PlacedDesign[] {
  return layers.filter(isLayerVisible);
}

export function canAddMoreLayers(
  layers: PlacedDesign[],
  maxLayers: number = MAX_STUDIO_LAYERS,
): boolean {
  return layers.length < maxLayers;
}

export function addLayerToList(
  layers: PlacedDesign[],
  newLayer: PlacedDesign,
  maxLayers: number = MAX_STUDIO_LAYERS,
): { layers: PlacedDesign[]; added: boolean; reason?: 'limit_reached' } {
  if (layers.length >= maxLayers) {
    return { layers, added: false, reason: 'limit_reached' };
  }
  return { layers: [...layers, newLayer], added: true };
}

export function replaceLayerDesign(
  layers: PlacedDesign[],
  layerId: string,
  patch: Partial<PlacedDesign>,
): PlacedDesign[] {
  return layers.map((layer) => (layer.id === layerId ? { ...layer, ...patch } : layer));
}

export function deleteLayerById(layers: PlacedDesign[], layerId: string): PlacedDesign[] {
  return layers.filter((layer) => layer.id !== layerId);
}

export function toggleLayerVisibility(
  layers: PlacedDesign[],
  layerId: string,
): PlacedDesign[] {
  return layers.map((layer) =>
    layer.id === layerId ? { ...layer, visible: layer.visible === false ? true : false } : layer,
  );
}

export function duplicateLayerById(
  layers: PlacedDesign[],
  layerId: string,
  newId: string,
  options?: { maxLayers?: number; offsetX?: number; offsetY?: number },
): { layers: PlacedDesign[]; duplicated: PlacedDesign | null; reason?: 'not_found' | 'limit_reached' } {
  const maxLayers = options?.maxLayers ?? MAX_STUDIO_LAYERS;
  if (layers.length >= maxLayers) {
    return { layers, duplicated: null, reason: 'limit_reached' };
  }
  const sourceIndex = layers.findIndex((layer) => layer.id === layerId);
  if (sourceIndex === -1) {
    return { layers, duplicated: null, reason: 'not_found' };
  }
  const source = layers[sourceIndex];
  const clampCoord = (v: number) => Math.max(-1.05, Math.min(1.05, Number(v.toFixed(3))));
  const duplicated: PlacedDesign = {
    ...source,
    id: newId,
    x: clampCoord(source.x + (options?.offsetX ?? 0.08)),
    y: clampCoord(source.y - (options?.offsetY ?? 0.08)),
    visible: true,
  };
  const next = [...layers];
  next.splice(sourceIndex + 1, 0, duplicated);
  return { layers: next, duplicated };
}

/**
 * Reorder a layer in the overall z-order stack (`up` moves forward/on top,
 * `down` moves backward/behind).
 */
export function moveLayerOrder(
  layers: PlacedDesign[],
  layerId: string,
  direction: 'up' | 'down',
): PlacedDesign[] {
  const index = layers.findIndex((layer) => layer.id === layerId);
  if (index === -1) return layers;
  const targetIndex = direction === 'up' ? index + 1 : index - 1;
  if (targetIndex < 0 || targetIndex >= layers.length) return layers;
  const next = [...layers];
  const [item] = next.splice(index, 1);
  next.splice(targetIndex, 0, item);
  return next;
}

export function reorderLayerToIndex(
  layers: PlacedDesign[],
  fromIndex: number,
  toIndex: number,
): PlacedDesign[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= layers.length ||
    toIndex >= layers.length ||
    fromIndex === toIndex
  ) {
    return layers;
  }
  const next = [...layers];
  const [item] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, item);
  return next;
}

export function getNextSelectedLayerId(
  layers: PlacedDesign[],
  activeSide: DesignSide,
): string | null {
  const onSide = layers.filter((layer) => layer.side === activeSide);
  if (onSide.length > 0) return onSide[onSide.length - 1].id;
  return layers[layers.length - 1]?.id ?? null;
}

export function getUploadedDesignIdForColor(
  record: UploadedDesignRecord,
  color: GarmentColor,
): string {
  return color === 'black' ? record.blackDesignId : record.whiteDesignId;
}

function getSafeStorage(): Storage | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  return window.localStorage;
}

export function loadUploadedDesigns(): UploadedDesignRecord[] {
  const storage = getSafeStorage();
  if (!storage) return [];
  try {
    const raw = storage.getItem(MY_DESIGNS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is UploadedDesignRecord =>
        Boolean(
          item &&
            typeof item.id === 'string' &&
            typeof item.blackDesignId === 'string' &&
            typeof item.whiteDesignId === 'string' &&
            typeof item.name === 'string' &&
            typeof item.originalDataUrl === 'string',
        ),
    );
  } catch {
    return [];
  }
}

export function saveUploadedDesigns(
  records: UploadedDesignRecord[],
): { ok: boolean; quotaExceeded?: boolean } {
  const storage = getSafeStorage();
  if (!storage) return { ok: false };
  const trimmed = records.slice(0, MAX_SAVED_UPLOADS);
  try {
    storage.setItem(MY_DESIGNS_STORAGE_KEY, JSON.stringify(trimmed));
    return { ok: true };
  } catch {
    // Retry without redundant previewDataUrl copies to save space while preserving originals.
    try {
      const compact = trimmed.map(({ previewDataUrl: _drop, ...rest }) => rest);
      storage.setItem(MY_DESIGNS_STORAGE_KEY, JSON.stringify(compact));
      return { ok: true };
    } catch {
      return { ok: false, quotaExceeded: true };
    }
  }
}

export function removeUploadedDesignRecord(
  records: UploadedDesignRecord[],
  recordId: string,
): UploadedDesignRecord[] {
  return records.filter((item) => item.id !== recordId);
}

function getDraftStorageKey(uid?: string): string {
  const clean = uid ? uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) : '';
  return clean ? `${STUDIO_DRAFT_STORAGE_KEY}_${clean}` : `${STUDIO_DRAFT_STORAGE_KEY}_guest`;
}

export function loadStudioDraft(uid?: string): StudioDraftRecord | null {
  const storage = getSafeStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(getDraftStorageKey(uid));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StudioDraftRecord;
    if (!parsed?.config || !Array.isArray(parsed.config.layers)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveStudioDraft(config: StudioConfig, uid?: string): StudioDraftRecord | null {
  const storage = getSafeStorage();
  if (!storage) return null;
  const draft: StudioDraftRecord = {
    config,
    savedAt: Date.now(),
  };
  try {
    storage.setItem(getDraftStorageKey(uid), JSON.stringify(draft));
    return draft;
  } catch {
    return null;
  }
}

export function clearStudioDraft(uid?: string): void {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    storage.removeItem(getDraftStorageKey(uid));
  } catch {
    // Ignore storage errors
  }
}
