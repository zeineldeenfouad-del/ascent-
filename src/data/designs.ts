import type { GarmentColor } from '../types/studio';
import {
  ASCENT_40_SPECS,
  getLookbookSpriteDataUrl,
  getOrLoadCustomImage,
  renderLookbookDesign,
  subscribeLookbookSpritesReady,
  type Ascent40Spec,
} from './ascentLookbookExtractor';
import {
  ATELIER_100_SPECS,
  renderAtelier100Design,
  type Atelier100Spec,
} from './atelierDesigns100';
import {
  PHOTO_DROP_SPECS,
  renderPhotoDropDesign,
  type PhotoDropDesignSpec,
} from './photoDropDesigns';
import {
  LUXURY_CREST_SPECS,
  renderLuxuryCrestDesign,
  type LuxuryCrestSpec,
} from './luxuryCrestsDesigns';

export type { Ascent40Spec, Atelier100Spec, LuxuryCrestSpec, PhotoDropDesignSpec };
export {
  ASCENT_40_SPECS,
  ATELIER_100_SPECS,
  LUXURY_CREST_SPECS,
  PHOTO_DROP_SPECS,
};

export type DesignCategory =
  | 'all'
  | 'featured'
  | 'street'
  | 'emblem'
  | 'geometric'
  | 'typography'
  | 'botanical';

export type PrintFinish = 'metallic' | 'embossed' | 'satin';

export type DesignCollection =
  | 'all'
  | 'men'
  | 'women'
  | 'drop'
  | 'street51'
  | 'cyber76'
  | 'botanical101'
  | 'heritage126'
  | 'chrome154';

export interface UnifiedCatalogSpec {
  number: number;
  name: string;
  styleTitle: string;
  collection: Exclude<DesignCollection, 'all'>;
  category: Exclude<DesignCategory, 'all'>;
  finish: PrintFinish;
  slug: string;
  sourceSpec?: Ascent40Spec;
  atelierSpec?: Atelier100Spec;
  photoDropSpec?: PhotoDropDesignSpec;
  luxuryCrestSpec?: LuxuryCrestSpec;
}

export interface GraphicDesign {
  id: string;
  index: number;
  name: string;
  styleTitle?: string;
  collection?: Exclude<DesignCollection, 'all'>;
  category: Exclude<DesignCategory, 'all'>;
  edition: GarmentColor;
  pairedDesignId: string;
  finish?: PrintFinish;
  imageSrc?: string;
  isAiGenerated?: boolean;
  isCustomUpload?: boolean;
  render: (ctx: CanvasRenderingContext2D, size: number, clothColor: GarmentColor) => void;
}

// Bounded preview cache so 150+ cards stay silky fast without unbounded memory growth
const MAX_PREVIEW_CACHE = 320;
const previewCache = new Map<string, string>();
const imageReadyListeners = new Set<() => void>();

subscribeLookbookSpritesReady(() => {
  previewCache.clear();
  imageReadyListeners.forEach((cb) => cb());
});

export function subscribeDesignImagesReady(cb: () => void): () => void {
  imageReadyListeners.add(cb);
  return () => {
    imageReadyListeners.delete(cb);
  };
}

function drawCustomImagePrint(
  ctx: CanvasRenderingContext2D,
  s: number,
  src: string,
  clothColor: GarmentColor,
) {
  const img = getOrLoadCustomImage(src);
  if (!img) {
    const grad = ctx.createRadialGradient(s / 2, s / 2, s * 0.04, s / 2, s / 2, s * 0.42);
    grad.addColorStop(
      0,
      clothColor === 'black' ? 'rgba(212,175,55,0.42)' : 'rgba(20,21,25,0.22)',
    );
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, s, s);
    return;
  }
  const pad = s * 0.04;
  ctx.drawImage(img, pad, pad, s - pad * 2, s - pad * 2);
}

export function padDesignNumber(n: number): string {
  return n >= 100 ? String(n) : String(n).padStart(2, '0');
}

export const ALL_CATALOG_SPECS: UnifiedCatalogSpec[] = [
  ...ASCENT_40_SPECS.map((spec) => ({
    number: spec.number,
    name: spec.name,
    styleTitle: spec.styleTitle,
    collection: spec.collection as Exclude<DesignCollection, 'all'>,
    category: spec.category,
    finish: spec.finish,
    slug: spec.slug,
    sourceSpec: spec,
  })),
  ...ATELIER_100_SPECS.map((spec) => ({
    number: spec.number,
    name: spec.name,
    styleTitle: spec.styleTitle,
    collection: spec.collection as Exclude<DesignCollection, 'all'>,
    category: spec.category,
    finish: spec.finish,
    slug: spec.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    atelierSpec: spec,
  })),
  ...PHOTO_DROP_SPECS.map((spec) => ({
    number: spec.number,
    name: spec.name,
    styleTitle: spec.styleTitle,
    collection: spec.collection,
    category: spec.category,
    finish: spec.finish,
    slug: spec.slug,
    photoDropSpec: spec,
  })),
  ...LUXURY_CREST_SPECS.map((spec) => ({
    number: spec.number,
    name: spec.name,
    styleTitle: spec.styleTitle,
    collection: 'chrome154' as const,
    category: spec.category,
    finish: spec.finish,
    slug: spec.slug,
    luxuryCrestSpec: spec,
  })),
];

function createDesignsForEdition(edition: GarmentColor): GraphicDesign[] {
  const opposite: GarmentColor = edition === 'black' ? 'white' : 'black';

  const first50: GraphicDesign[] = ASCENT_40_SPECS.map((spec) => {
    const numStr = padDesignNumber(spec.number);
    return {
      id: `ascent-${numStr}-${edition}`,
      index: spec.number,
      name: spec.name,
      styleTitle: spec.styleTitle,
      collection: spec.collection,
      category: spec.category,
      edition,
      pairedDesignId: `ascent-${numStr}-${opposite}`,
      finish: spec.finish,
      render: (ctx, s, cloth) => renderLookbookDesign(ctx, s, spec, cloth),
    };
  });

  const next100: GraphicDesign[] = ATELIER_100_SPECS.map((spec) => {
    const numStr = padDesignNumber(spec.number);
    return {
      id: `ascent-${numStr}-${edition}`,
      index: spec.number,
      name: spec.name,
      styleTitle: spec.styleTitle,
      collection: spec.collection,
      category: spec.category,
      edition,
      pairedDesignId: `ascent-${numStr}-${opposite}`,
      finish: spec.finish,
      render: (ctx, s, cloth) => renderAtelier100Design(ctx, s, spec, cloth),
    };
  });

  const photoDrops: GraphicDesign[] = PHOTO_DROP_SPECS.map((spec) => {
    const numStr = padDesignNumber(spec.number);
    return {
      id: `ascent-${numStr}-${edition}`,
      index: spec.number,
      name: spec.name,
      styleTitle: spec.styleTitle,
      collection: spec.collection,
      category: spec.category,
      edition,
      pairedDesignId: `ascent-${numStr}-${opposite}`,
      finish: spec.finish,
      render: (ctx, s, cloth) => renderPhotoDropDesign(ctx, s, spec, cloth),
    };
  });

  const chromeCrests: GraphicDesign[] = LUXURY_CREST_SPECS.map((spec) => {
    const numStr = padDesignNumber(spec.number);
    return {
      id: `ascent-${numStr}-${edition}`,
      index: spec.number,
      name: spec.name,
      styleTitle: spec.styleTitle,
      collection: 'chrome154',
      category: spec.category,
      edition,
      pairedDesignId: `ascent-${numStr}-${opposite}`,
      finish: spec.finish,
      render: (ctx, s, cloth) => renderLuxuryCrestDesign(ctx, s, spec, cloth),
    };
  });

  return [...first50, ...next100, ...photoDrops, ...chromeCrests];
}

export const GRAPHIC_DESIGNS: GraphicDesign[] = [
  ...createDesignsForEdition('black'),
  ...createDesignsForEdition('white'),
];

let aiPrintCounter = 0;
let customUploadCounter = 0;

export function registerAiSvgDesign(params: {
  title: string;
  edition: GarmentColor;
  finish: PrintFinish;
  svgMarkup: string;
}): GraphicDesign {
  aiPrintCounter += 1;
  const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(params.svgMarkup)}`;
  getOrLoadCustomImage(dataUrl);

  const fallbackPair =
    GRAPHIC_DESIGNS.find((d) => d.edition !== params.edition)?.id ??
    GRAPHIC_DESIGNS[0].id;

  const newDesign: GraphicDesign = {
    id: `ai-${params.edition}-${Date.now().toString(36)}-${aiPrintCounter}`,
    index: -aiPrintCounter,
    name: params.title,
    styleTitle: 'AI-Forged Original Graphic',
    category: 'featured',
    edition: params.edition,
    pairedDesignId: fallbackPair,
    finish: params.finish,
    imageSrc: dataUrl,
    isAiGenerated: true,
    render: (ctx, s, cloth) => drawCustomImagePrint(ctx, s, dataUrl, cloth),
  };

  GRAPHIC_DESIGNS.unshift(newDesign);
  previewCache.clear();
  return newDesign;
}

/**
 * Registers a user-uploaded gallery graphic (or custom name print) across BOTH Black & White
 * fabric editions so switching color preserves the customer's uploaded artwork.
 */
export function registerCustomGalleryDesign(params: {
  name: string;
  dataUrl: string;
  pairedDataUrl?: string;
  activeColor: GarmentColor;
  finish?: PrintFinish;
  styleTitle?: string;
}): GraphicDesign {
  customUploadCounter += 1;
  const stamp = `${Date.now().toString(36)}-${customUploadCounter}`;
  const cleanName = params.name.trim().slice(0, 48) || `Custom Design ${customUploadCounter}`;
  const finish: PrintFinish = params.finish ?? 'satin';

  const blackUrl =
    params.activeColor === 'black'
      ? params.dataUrl
      : params.pairedDataUrl || params.dataUrl;
  const whiteUrl =
    params.activeColor === 'white'
      ? params.dataUrl
      : params.pairedDataUrl || params.dataUrl;

  getOrLoadCustomImage(blackUrl);
  if (whiteUrl !== blackUrl) {
    getOrLoadCustomImage(whiteUrl);
  }

  const blackId = `custom-black-${stamp}`;
  const whiteId = `custom-white-${stamp}`;

  const blackEntry: GraphicDesign = {
    id: blackId,
    index: -100 - customUploadCounter,
    name: cleanName,
    styleTitle: params.styleTitle || 'Your Gallery Upload',
    category: 'featured',
    edition: 'black',
    pairedDesignId: whiteId,
    finish,
    imageSrc: blackUrl,
    isCustomUpload: true,
    render: (ctx, s, cloth) => drawCustomImagePrint(ctx, s, blackUrl, cloth),
  };

  const whiteEntry: GraphicDesign = {
    id: whiteId,
    index: -100 - customUploadCounter,
    name: cleanName,
    styleTitle: params.styleTitle || 'Your Gallery Upload',
    category: 'featured',
    edition: 'white',
    pairedDesignId: blackId,
    finish,
    imageSrc: whiteUrl,
    isCustomUpload: true,
    render: (ctx, s, cloth) => drawCustomImagePrint(ctx, s, whiteUrl, cloth),
  };

  GRAPHIC_DESIGNS.unshift(whiteEntry, blackEntry);
  previewCache.clear();
  return params.activeColor === 'black' ? blackEntry : whiteEntry;
}

/**
 * Registers or updates a permanent account My Designs item in GRAPHIC_DESIGNS under
 * deterministic IDs (`my-design-<id>-black` / `-white`) so saved layers and cross-device hydration
 * map directly to the 3D print canvas.
 */
export function upsertUserDesignGalleryEntries(params: {
  designId: string;
  blackDesignId: string;
  whiteDesignId: string;
  name: string;
  imageUrl: string;
  styleTitle?: string;
}): { blackEntry: GraphicDesign; whiteEntry: GraphicDesign } {
  getOrLoadCustomImage(params.imageUrl);
  const cleanName = params.name.trim().slice(0, 60) || 'My Custom Design';
  const styleTitle = params.styleTitle || 'My Designs Library';

  const buildEntry = (
    id: string,
    pairedId: string,
    edition: GarmentColor,
  ): GraphicDesign => ({
    id,
    index: -2000,
    name: cleanName,
    styleTitle,
    category: 'featured',
    edition,
    pairedDesignId: pairedId,
    finish: 'satin',
    imageSrc: params.imageUrl,
    isCustomUpload: true,
    render: (ctx, s, cloth) => drawCustomImagePrint(ctx, s, params.imageUrl, cloth),
  });

  const blackEntry = buildEntry(params.blackDesignId, params.whiteDesignId, 'black');
  const whiteEntry = buildEntry(params.whiteDesignId, params.blackDesignId, 'white');

  for (const entry of [whiteEntry, blackEntry]) {
    const existingIdx = GRAPHIC_DESIGNS.findIndex((d) => d.id === entry.id);
    if (existingIdx !== -1) {
      GRAPHIC_DESIGNS[existingIdx] = entry;
    } else {
      GRAPHIC_DESIGNS.unshift(entry);
    }
  }
  previewCache.clear();
  return { blackEntry, whiteEntry };
}

export function removeUserDesignGalleryEntries(designIds: string[]): void {
  const idSet = new Set(designIds);
  for (let i = GRAPHIC_DESIGNS.length - 1; i >= 0; i--) {
    if (idSet.has(GRAPHIC_DESIGNS[i].id)) {
      GRAPHIC_DESIGNS.splice(i, 1);
    }
  }
  previewCache.clear();
}

export function clearPrivateUploadedGalleryEntries(): void {
  for (let i = GRAPHIC_DESIGNS.length - 1; i >= 0; i--) {
    const entry = GRAPHIC_DESIGNS[i];
    if (entry.id.startsWith('my-design-')) {
      GRAPHIC_DESIGNS.splice(i, 1);
    }
  }
  previewCache.clear();
}

/**
 * Registers a temporary read-only design entry exclusively for the Admin 3D Order Viewer
 * so immutable order artwork renders identically on the 3D garment without altering My Designs.
 */
export function upsertReadOnlyOrderDesignEntry(params: {
  id: string;
  name: string;
  imageUrl: string;
  edition: GarmentColor;
}): GraphicDesign {
  getOrLoadCustomImage(params.imageUrl);
  const entry: GraphicDesign = {
    id: params.id,
    index: -5000,
    name: params.name.trim().slice(0, 64) || 'Order Design Asset',
    styleTitle: 'Immutable Order Snapshot',
    category: 'featured',
    edition: params.edition,
    pairedDesignId: params.id,
    finish: 'satin',
    imageSrc: params.imageUrl,
    isCustomUpload: true,
    render: (ctx, s, cloth) => drawCustomImagePrint(ctx, s, params.imageUrl, cloth),
  };
  const idx = GRAPHIC_DESIGNS.findIndex((d) => d.id === params.id);
  if (idx !== -1) {
    GRAPHIC_DESIGNS[idx] = entry;
  } else {
    GRAPHIC_DESIGNS.push(entry);
  }
  return entry;
}

export function removeReadOnlyOrderDesignEntries(prefix: string): void {
  for (let i = GRAPHIC_DESIGNS.length - 1; i >= 0; i--) {
    if (GRAPHIC_DESIGNS[i].id.startsWith(prefix)) {
      GRAPHIC_DESIGNS.splice(i, 1);
    }
  }
}

export function getDesignsForColor(color: GarmentColor): GraphicDesign[] {
  return GRAPHIC_DESIGNS.filter((d) => d.edition === color).sort((a, b) => a.index - b.index);
}

export function resolveDesignForColor(
  currentDesignId: string,
  targetColor: GarmentColor,
): string {
  const current = GRAPHIC_DESIGNS.find((d) => d.id === currentDesignId);
  if (current) {
    if (current.edition === targetColor) return current.id;
    const paired = GRAPHIC_DESIGNS.find(
      (d) => d.id === current.pairedDesignId && d.edition === targetColor,
    );
    if (paired) return paired.id;
  }
  const fallback = GRAPHIC_DESIGNS.find((d) => d.edition === targetColor);
  return fallback ? fallback.id : currentDesignId;
}

/**
 * Generates a cached transparent RGBA PNG plate for gallery and drawer thumbnails.
 */
export function getDesignPreviewUrl(
  design: GraphicDesign,
  clothColor: GarmentColor,
  size = 240,
): string {
  if (design.imageSrc && (design.isAiGenerated || design.isCustomUpload)) {
    return design.imageSrc;
  }

  const key = `${design.id}-${clothColor}-${size}`;
  const cached = previewCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    design.render(ctx, size, clothColor);
  }
  const url = canvas.toDataURL('image/png');
  if (previewCache.size >= MAX_PREVIEW_CACHE) {
    const firstKey = previewCache.keys().next().value;
    if (firstKey) previewCache.delete(firstKey);
  }
  previewCache.set(key, url);
  return url;
}

/**
 * Exports a full-resolution 512x512 transparent printable PNG for any catalog artwork (#01–#150).
 */
export function exportCatalogPngDataUrl(
  spec: UnifiedCatalogSpec,
  clothColor: GarmentColor,
): string {
  if (spec.sourceSpec) {
    return getLookbookSpriteDataUrl(spec.sourceSpec, clothColor, 512);
  }
  if (spec.atelierSpec) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      renderAtelier100Design(ctx, 512, spec.atelierSpec, clothColor);
    }
    return canvas.toDataURL('image/png');
  }
  if (spec.photoDropSpec) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      renderPhotoDropDesign(ctx, 512, spec.photoDropSpec, clothColor);
    }
    return canvas.toDataURL('image/png');
  }
  if (spec.luxuryCrestSpec) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      renderLuxuryCrestDesign(ctx, 512, spec.luxuryCrestSpec, clothColor);
    }
    return canvas.toDataURL('image/png');
  }
  return '';
}

export function exportAscent40PngDataUrl(
  spec: Ascent40Spec,
  clothColor: GarmentColor,
): string {
  return getLookbookSpriteDataUrl(spec, clothColor, 512);
}

/**
 * Formats a design label with its catalog number (e.g. "#01 Monochrome Marble David", "#104 Crane Horizon")
 * so cart rows, Firestore orders, and WhatsApp summaries clearly identify each graphic.
 */
export function formatDesignLabel(
  design: GraphicDesign | null | undefined,
): string {
  if (!design) return 'None';
  if (design.isCustomUpload) return `Custom · ${design.name}`;
  if (design.isAiGenerated) return `AI · ${design.name}`;
  return `#${padDesignNumber(design.index)} ${design.name}`;
}
