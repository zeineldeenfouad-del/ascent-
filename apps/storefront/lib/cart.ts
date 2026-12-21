import type { GarmentTypeId } from '@ascent/garment-engine';
import type { PricedLayerInput } from '@ascent/pricing';

export interface CartItem {
  id: string;
  garment: GarmentTypeId;
  color: 'black' | 'white';
  size: string;
  quantity: number;
  layers: PricedLayerInput[];
}

export interface QuoteResponse {
  ok: true;
  quote: {
    currency: 'USD' | 'IQD';
    totalMinor: number;
    baseTotalMinor: number;
    customizationTotalMinor: number;
    deliveryFeeMinor: number;
    items: Array<{ lineId: string; unitMinor: number; lineSubtotalMinor: number; quantity: number }>;
  };
}

export async function requestCartQuote(
  items: CartItem[],
  currency: 'USD' | 'IQD',
  includeDelivery = false,
): Promise<QuoteResponse['quote']> {
  const response = await fetch('/api/ascent/pricing/quote', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items, currency, includeDelivery }),
    cache: 'no-store',
  });
  const data = (await response.json().catch(() => ({}))) as Partial<QuoteResponse> & { error?: string };
  if (!response.ok || !data.ok || !data.quote) {
    throw new Error(data.error || 'Unable to get a current price.');
  }
  return data.quote;
}
