import type { PrintFinish } from '../data/designs';
import type {
  GarmentColor,
  GarmentSize,
  GarmentType,
  StudioConfig,
} from '../types/studio';

export interface AiGeneratedPrintResponse {
  title: string;
  finish: PrintFinish;
  suggestedScale: number;
  suggestedRotation: number;
  styleNotes: string;
  svgMarkup: string;
  edition: GarmentColor;
}

export interface AiStylistLookResponse {
  headline: string;
  reply: string;
  recommendedLook: {
    garment: GarmentType;
    color: GarmentColor;
    size: GarmentSize;
    frontDesignId: string;
    backDesignId: string;
    frontScale: number;
    backScale: number;
  };
}

export async function generateAiPrint(params: {
  prompt: string;
  color: GarmentColor;
  garment: GarmentType;
  finish: PrintFinish;
}): Promise<AiGeneratedPrintResponse> {
  const res = await fetch('/api/ai/generate-print', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  const data = (await res.json().catch(() => ({}))) as Partial<AiGeneratedPrintResponse> & {
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || `AI print generation failed (${res.status})`);
  }
  if (!data.svgMarkup || !data.title) {
    throw new Error('Incomplete AI graphic returned by server.');
  }
  return data as AiGeneratedPrintResponse;
}

export async function askAiStylist(params: {
  prompt: string;
  currentConfig: StudioConfig;
  availableDesigns: Array<{
    id: string;
    name: string;
    edition: GarmentColor;
    category: string;
  }>;
}): Promise<AiStylistLookResponse> {
  const res = await fetch('/api/ai/stylist', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      prompt: params.prompt,
      currentConfig: {
        garment: params.currentConfig.garment,
        color: params.currentConfig.color,
        size: params.currentConfig.size,
      },
      availableDesigns: params.availableDesigns,
    }),
  });

  const data = (await res.json().catch(() => ({}))) as Partial<AiStylistLookResponse> & {
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || `AI stylist failed (${res.status})`);
  }
  if (!data.recommendedLook || !data.reply) {
    throw new Error('Incomplete AI styling response returned by server.');
  }
  return data as AiStylistLookResponse;
}
