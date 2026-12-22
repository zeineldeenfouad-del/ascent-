import type { GarmentTypeId } from '@ascent/garment-engine';

// Includes artwork for garments that are not in the garment engine yet.
const SVG_GARMENTS = new Set<string>([
  'basketball_jersey',
  'snapback_cap',
  'lighter',
  'glass',
]);

export function getGarmentImageSrc(garmentId: GarmentTypeId): string {
  const ext = SVG_GARMENTS.has(garmentId) ? 'svg' : 'jpg';
  return `/images/garments/${garmentId}.${ext}`;
}
