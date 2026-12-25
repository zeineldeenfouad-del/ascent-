import { GRAPHIC_DESIGNS } from '../data/designs';
import type { OrderLineInput } from './orderPricing';
import type { GarmentColor, PlacedDesign, StudioConfig } from '../types/studio';

export interface EnrichedOrderLayerPayload extends PlacedDesign {
  dataUrl?: string;
  svgText?: string;
  textColor?: string;
  artworkSourceType?: 'library' | 'uploaded' | 'ai_svg' | 'custom_text' | 'jersey_kit';
  userDesignId?: string;
  originalFileName?: string;
}

export interface EnrichedOrderLineInput extends OrderLineInput {
  productTitle?: string;
  model3dUrl?: string;
  config?: Partial<StudioConfig> & {
    layers?: EnrichedOrderLayerPayload[];
  };
}

function extractUserDesignId(designId: string | undefined): string | undefined {
  if (!designId || !designId.startsWith('my-design-')) return undefined;
  const trimmed = designId.replace(/^my-design-/, '').replace(/-(black|white)$/, '');
  return /^[a-zA-Z0-9_-]{3,80}$/.test(trimmed) ? trimmed : undefined;
}

async function blobUrlToDataUrl(blobUrl: string): Promise<string | null> {
  try {
    const resp = await fetch(blobUrl);
    if (!resp.ok) return null;
    const blob = await resp.blob();
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

function renderDesignEntryToPngDataUrl(
  designId: string,
  clothColor: GarmentColor,
  size = 1024,
): string | null {
  const entry = GRAPHIC_DESIGNS.find((d) => d.id === designId);
  if (!entry) return null;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.clearRect(0, 0, size, size);
    entry.render(ctx, size, clothColor);
    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
}

function decodeSvgDataUrl(dataUrl: string): string | null {
  if (!dataUrl.startsWith('data:image/svg+xml')) return null;
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return null;
  try {
    const header = dataUrl.slice(0, commaIdx).toLowerCase();
    const payload = dataUrl.slice(commaIdx + 1);
    return header.includes(';base64')
      ? atob(payload)
      : decodeURIComponent(payload);
  } catch {
    return null;
  }
}

/**
 * Enriches customized cart items right before order submission so the backend
 * saves an immutable, exact 3D design snapshot AND generates real 300 DPI
 * printer-ready files (PNG/PDF/SVG/TIFF) + untouched original uploaded artwork.
 * Never mutates the customer's Studio state or My Designs library.
 */
export async function prepareOrderLinesWithArtwork(
  lines: EnrichedOrderLineInput[],
): Promise<EnrichedOrderLineInput[]> {
  return Promise.all(
    lines.map(async (line) => {
      if (!line.config || !Array.isArray(line.config.layers) || line.config.layers.length === 0) {
        return line;
      }
      const clothColor: GarmentColor = line.config.color === 'white' ? 'white' : 'black';
      const enrichedLayers: EnrichedOrderLayerPayload[] = await Promise.all(
        line.config.layers.map(async (layer) => {
          const base: EnrichedOrderLayerPayload = { ...layer };
          const design = GRAPHIC_DESIGNS.find((d) => d.id === layer.designId);
          const userDesignId = extractUserDesignId(layer.designId);

          // Classify artwork source type accurately
          if (layer.kind === 'jersey_number' || layer.kind === 'jersey_club_country') {
            base.artworkSourceType = 'jersey_kit';
          } else if (layer.kind === 'custom_name') {
            base.artworkSourceType = 'custom_text';
            base.textColor = base.textColor || (clothColor === 'white' ? '#111116' : '#F8FAFC');
          } else if (design?.isAiGenerated) {
            base.artworkSourceType = 'ai_svg';
          } else if (userDesignId || design?.isCustomUpload) {
            base.artworkSourceType = 'uploaded';
          } else {
            base.artworkSourceType = 'library';
          }

          if (userDesignId) {
            base.userDesignId = userDesignId;
          }

          if (design?.name && !base.originalFileName) {
            const safeBase = design.name.replace(/[^a-zA-Z0-9._-]+/g, '_').slice(0, 60) || 'design';
            base.originalFileName = design.isAiGenerated ? `${safeBase}.svg` : `${safeBase}.png`;
          }

          // Attach artwork payload so backend freezes immutable original files & renders crisp print files
          if (design?.imageSrc) {
            if (design.imageSrc.startsWith('data:image/svg+xml')) {
              const svg = decodeSvgDataUrl(design.imageSrc);
              if (svg) base.svgText = svg;
              base.dataUrl = design.imageSrc;
            } else if (design.imageSrc.startsWith('data:image/')) {
              base.dataUrl = design.imageSrc;
            } else if (design.imageSrc.startsWith('blob:')) {
              // Convert authenticated blob URL (e.g., My Designs loaded in session) as fallback;
              // backend still prefers copying the untouched original file from private-user-designs/{uid}
              const converted = await blobUrlToDataUrl(design.imageSrc);
              if (converted) base.dataUrl = converted;
            }
          }

          // For built-in Design Library templates (procedural / sprite canvas designs) or custom text
          // without a direct dataUrl, export a crisp 1024x1024 transparent PNG so productionEngine
          // outputs real 300 DPI print files instead of blank sheets.
          if (!base.dataUrl && !base.svgText && layer.designId) {
            const rendered = renderDesignEntryToPngDataUrl(layer.designId, clothColor, 1024);
            if (rendered) {
              base.dataUrl = rendered;
            }
          }

          return base;
        }),
      );

      return {
        ...line,
        config: {
          ...line.config,
          layers: enrichedLayers,
        },
      };
    }),
  );
}
