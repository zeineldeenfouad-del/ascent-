import type { MarketplaceProduct } from '../types/marketplace.ts';

export function getDistinctSizes(product: Pick<MarketplaceProduct, 'sizes'>): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of product.sizes ?? []) {
    const cleaned = typeof raw === 'string' ? raw.trim() : '';
    if (cleaned && !seen.has(cleaned)) {
      seen.add(cleaned);
      result.push(cleaned);
    }
  }
  return result;
}

export function requiresSizeSelection(product: Pick<MarketplaceProduct, 'sizes'>): boolean {
  return getDistinctSizes(product).length > 1;
}

export function getInitialProductDetailSize(product: Pick<MarketplaceProduct, 'sizes'>): string {
  const sizes = getDistinctSizes(product);
  return sizes.length === 1 ? sizes[0] : '';
}

export function resolveSelectedSize(
  product: Pick<MarketplaceProduct, 'sizes'>,
  requestedSize?: string,
): { ok: true; size: string | undefined } | { ok: false; reason: 'size_required' } {
  const sizes = getDistinctSizes(product);
  if (sizes.length === 0) {
    return { ok: true, size: undefined };
  }
  if (sizes.length === 1) {
    return { ok: true, size: sizes[0] };
  }
  const normalized = typeof requestedSize === 'string' ? requestedSize.trim() : '';
  if (normalized && sizes.includes(normalized)) {
    return { ok: true, size: normalized };
  }
  return { ok: false, reason: 'size_required' };
}
