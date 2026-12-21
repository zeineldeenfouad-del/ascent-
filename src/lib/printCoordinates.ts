import type { DesignSide, GarmentSize } from '../types/studio.ts';

export interface PrintZoneMmSpec {
  side: DesignSide;
  label: string;
  widthMm: number;
  heightMm: number;
  bleedMm: number;
  safeMarginMm: number;
  minDpi: number;
  recommendedDpi: number;
  uvRect: { u0: number; v0: number; u1: number; v1: number };
}

export interface PhysicalLayerPlacement {
  side: DesignSide;
  centerXmm: number;
  centerYmm: number;
  widthMm: number;
  heightMm: number;
  rotationDeg: number;
  mirrored: boolean;
  areaMm2: number;
  withinSafeBounds: boolean;
  withinBleedBounds: boolean;
  clipped: boolean;
}

export interface DpiAuditResult {
  effectiveDpiX: number;
  effectiveDpiY: number;
  minEffectiveDpi: number;
  status: 'ok' | 'warning' | 'low';
  message: string;
}

export const SIZE_PRINT_SCALE_FACTOR: Record<GarmentSize, number> = {
  XS: 0.86,
  S: 0.93,
  M: 1.0,
  L: 1.06,
  XL: 1.12,
  XXL: 1.18,
};

export const MM_PER_INCH = 25.4;

export function mmToPixelsAtDpi(mm: number, dpi = 300): number {
  return Math.max(1, Math.round((mm / MM_PER_INCH) * dpi));
}

export function pixelsToMmAtDpi(px: number, dpi = 300): number {
  return Math.round((px / dpi) * MM_PER_INCH * 100) / 100;
}

export function scaleZoneForSize(zone: PrintZoneMmSpec, size: GarmentSize): PrintZoneMmSpec {
  const factor = SIZE_PRINT_SCALE_FACTOR[size] ?? 1.0;
  return {
    ...zone,
    widthMm: Math.round(zone.widthMm * factor),
    heightMm: Math.round(zone.heightMm * factor),
  };
}

/**
 * Deterministic mapping from studio normalized coordinates (x, y in [-1, 1], scale)
 * to physical print platen millimeters (center relative to platen center).
 */
export function normalizedToPhysicalPlacement(
  zone: PrintZoneMmSpec,
  layer: {
    x: number;
    y: number;
    scale: number;
    rotation: number;
    mirrored?: boolean;
  },
  size: GarmentSize = 'M',
  aspectRatio = 1,
): PhysicalLayerPlacement {
  const sized = scaleZoneForSize(zone, size);
  const clampedScale = Math.max(0.15, Math.min(2.0, Number.isFinite(layer.scale) ? layer.scale : 0.85));
  const baseWidthMm = sized.widthMm * 0.56 * clampedScale;
  const safeAspect = Number.isFinite(aspectRatio) && aspectRatio > 0.1 ? Math.min(5, aspectRatio) : 1;
  const widthMm = Math.round(baseWidthMm * 10) / 10;
  const heightMm = Math.round((baseWidthMm / safeAspect) * 10) / 10;

  // Match SidePrintCanvas coordinate convention (x: 0.28 span from center, y inverted)
  const centerXmm = Math.round(layer.x * sized.widthMm * 0.34 * 10) / 10;
  const centerYmm = Math.round(-layer.y * sized.heightMm * 0.34 * 10) / 10;

  const halfW = sized.widthMm / 2;
  const halfH = sized.heightMm / 2;
  const safeHalfW = Math.max(5, halfW - sized.safeMarginMm);
  const safeHalfH = Math.max(5, halfH - sized.safeMarginMm);
  const bleedHalfW = halfW + sized.bleedMm;
  const bleedHalfH = halfH + sized.bleedMm;

  const rad = (layer.rotation * Math.PI) / 180;
  const cos = Math.abs(Math.cos(rad));
  const sin = Math.abs(Math.sin(rad));
  const aabbHalfW = (widthMm * cos + heightMm * sin) / 2;
  const aabbHalfH = (widthMm * sin + heightMm * cos) / 2;

  const left = centerXmm - aabbHalfW;
  const right = centerXmm + aabbHalfW;
  const top = centerYmm - aabbHalfH;
  const bottom = centerYmm + aabbHalfH;

  const withinSafeBounds =
    left >= -safeHalfW && right <= safeHalfW && top >= -safeHalfH && bottom <= safeHalfH;
  const withinBleedBounds =
    left >= -bleedHalfW && right <= bleedHalfW && top >= -bleedHalfH && bottom <= bleedHalfH;
  const clipped = !withinBleedBounds;

  return {
    side: zone.side,
    centerXmm,
    centerYmm,
    widthMm,
    heightMm,
    rotationDeg: ((Math.round(layer.rotation) % 360) + 360) % 360,
    mirrored: Boolean(layer.mirrored),
    areaMm2: Math.round(widthMm * heightMm),
    withinSafeBounds,
    withinBleedBounds,
    clipped,
  };
}

/**
 * Inverse mapping from physical millimeter coordinates back to normalized studio coordinates.
 */
export function physicalToNormalizedCoords(
  zone: PrintZoneMmSpec,
  centerXmm: number,
  centerYmm: number,
  widthMm: number,
  size: GarmentSize = 'M',
): { x: number; y: number; scale: number } {
  const sized = scaleZoneForSize(zone, size);
  const x = Math.round((centerXmm / (sized.widthMm * 0.34)) * 1000) / 1000;
  const y = Math.round((-centerYmm / (sized.heightMm * 0.34)) * 1000) / 1000;
  const scale = Math.round((widthMm / (sized.widthMm * 0.56)) * 1000) / 1000;
  return {
    x: Math.max(-1.5, Math.min(1.5, x)),
    y: Math.max(-1.5, Math.min(1.5, y)),
    scale: Math.max(0.15, Math.min(2.0, scale)),
  };
}

/**
 * Map a normalized canvas point (u, v in [0, 1]) directly to the zone's UV rect.
 */
export function mapCanvasPointToZoneUv(
  zone: PrintZoneMmSpec,
  nx: number,
  ny: number,
): { u: number; v: number } {
  const clampedX = Math.max(0, Math.min(1, nx));
  const clampedY = Math.max(0, Math.min(1, ny));
  return {
    u: zone.uvRect.u0 + (zone.uvRect.u1 - zone.uvRect.u0) * clampedX,
    v: zone.uvRect.v0 + (zone.uvRect.v1 - zone.uvRect.v0) * clampedY,
  };
}

export function auditArtworkDpi(
  sourceWidthPx: number,
  sourceHeightPx: number,
  widthMm: number,
  heightMm: number,
  minDpi = 150,
  recommendedDpi = 300,
): DpiAuditResult {
  if (widthMm <= 0 || heightMm <= 0 || sourceWidthPx <= 0 || sourceHeightPx <= 0) {
    return {
      effectiveDpiX: 0,
      effectiveDpiY: 0,
      minEffectiveDpi: 0,
      status: 'low',
      message: 'Missing image dimensions for print resolution check.',
    };
  }
  const effectiveDpiX = Math.round(sourceWidthPx / (widthMm / MM_PER_INCH));
  const effectiveDpiY = Math.round(sourceHeightPx / (heightMm / MM_PER_INCH));
  const minEffectiveDpi = Math.min(effectiveDpiX, effectiveDpiY);

  if (minEffectiveDpi >= recommendedDpi) {
    return {
      effectiveDpiX,
      effectiveDpiY,
      minEffectiveDpi,
      status: 'ok',
      message: `${minEffectiveDpi} DPI — Print-ready quality.`,
    };
  }
  if (minEffectiveDpi >= minDpi) {
    return {
      effectiveDpiX,
      effectiveDpiY,
      minEffectiveDpi,
      status: 'warning',
      message: `${minEffectiveDpi} DPI — Acceptable; ${recommendedDpi} DPI recommended for sharpest print.`,
    };
  }
  return {
    effectiveDpiX,
    effectiveDpiY,
    minEffectiveDpi,
    status: 'low',
    message: `${minEffectiveDpi} DPI — Low resolution. Upload a larger image or reduce print size.`,
  };
}
