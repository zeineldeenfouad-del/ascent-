import { GARMENT_CATALOG, type DesignSide, type GarmentSize, type GarmentType } from '../types/studio.ts';
import type { PrintZoneMmSpec } from './printCoordinates.ts';
import type { PrintTechniqueId } from './printTechniques.ts';

export type GarmentAssetSource = 'procedural' | 'studio_photo' | 'licensed_glb';
export type ManifestPublishStatus = 'draft' | 'published' | 'deprecated';

export interface GarmentLodLevel {
  level: 0 | 1 | 2;
  url: string;
  maxTriangles: number;
}

export interface GarmentMaterialSlot {
  slot: string;
  fabric: string;
  colorable: boolean;
  maps: {
    normal?: string;
    roughness?: string;
    ao?: string;
    height?: string;
  };
}

export interface GarmentAssetManifest {
  id: string;
  garmentType: GarmentType;
  label: string;
  version: string;
  status: ManifestPublishStatus;
  assetSource: GarmentAssetSource;
  units: 'mm';
  productIds: string[];
  glbUrl?: string;
  usdzUrl?: string;
  lodLevels: GarmentLodLevel[];
  rigged: boolean;
  animations: string[];
  dimensionsMm: { width: number; height: number; depth: number };
  sizeMeasurementsMm: Record<GarmentSize, { chest: number; length: number; sleeve: number }>;
  materialSlots: GarmentMaterialSlot[];
  supportedPrintTechniques: PrintTechniqueId[];
  printZones: PrintZoneMmSpec[];
  license: {
    spdx: string;
    attribution: string;
    commercialAllowed: boolean;
  };
  updatedAt: number;
  updatedBy?: string;
}

const DEFAULT_SIZE_MEAS: Record<GarmentSize, { chest: number; length: number; sleeve: number }> = {
  XS: { chest: 480, length: 650, sleeve: 200 },
  S: { chest: 510, length: 680, sleeve: 210 },
  M: { chest: 540, length: 710, sleeve: 220 },
  L: { chest: 575, length: 740, sleeve: 232 },
  XL: { chest: 610, length: 765, sleeve: 244 },
  XXL: { chest: 650, length: 790, sleeve: 256 },
};

export function buildDefaultPrintZones(sides: DesignSide[], garmentType: GarmentType): PrintZoneMmSpec[] {
  const isCap = garmentType === 'baseball_cap' || garmentType === 'beanie';
  const isBag = garmentType === 'backpack';
  const isPants =
    garmentType === 'pant' ||
    garmentType === 'jeans' ||
    garmentType === 'cargo_pants' ||
    garmentType === 'joggers' ||
    garmentType === 'sweatpants' ||
    garmentType === 'shorts';

  return sides.map((side) => {
    if (side === 'left_sleeve' || side === 'right_sleeve') {
      return {
        side,
        label: side === 'left_sleeve' ? 'Left Sleeve' : 'Right Sleeve',
        widthMm: 100,
        heightMm: 120,
        bleedMm: 2,
        safeMarginMm: 6,
        minDpi: 150,
        recommendedDpi: 300,
        uvRect: { u0: 0.1, v0: 0.15, u1: 0.9, v1: 0.85 },
      };
    }
    if (isCap) {
      return {
        side,
        label: side === 'front' ? 'Front Crown' : 'Back Panel',
        widthMm: 110,
        heightMm: 60,
        bleedMm: 2,
        safeMarginMm: 5,
        minDpi: 180,
        recommendedDpi: 300,
        uvRect: { u0: 0.12, v0: 0.2, u1: 0.88, v1: 0.8 },
      };
    }
    if (isBag) {
      return {
        side,
        label: side === 'front' ? 'Front Panel' : 'Back Panel',
        widthMm: 260,
        heightMm: 300,
        bleedMm: 3,
        safeMarginMm: 12,
        minDpi: 150,
        recommendedDpi: 300,
        uvRect: { u0: 0.1, v0: 0.1, u1: 0.9, v1: 0.9 },
      };
    }
    if (isPants) {
      return {
        side,
        label: side === 'front' ? 'Front Thigh' : 'Back Pocket Area',
        widthMm: 160,
        heightMm: 240,
        bleedMm: 3,
        safeMarginMm: 10,
        minDpi: 150,
        recommendedDpi: 300,
        uvRect: { u0: 0.15, v0: 0.15, u1: 0.85, v1: 0.85 },
      };
    }
    return {
      side,
      label: side === 'front' ? 'Front Chest' : 'Back Panel',
      widthMm: garmentType === 'hoodie' || garmentType === 'zip_hoodie' ? 300 : 280,
      heightMm: garmentType === 'hoodie' || garmentType === 'zip_hoodie' ? 340 : 360,
      bleedMm: 3,
      safeMarginMm: 10,
      minDpi: 150,
      recommendedDpi: 300,
      uvRect: { u0: 0.1, v0: 0.08, u1: 0.9, v1: 0.92 },
    };
  });
}

function inferFabricForGarment(garmentType: GarmentType): string {
  if (garmentType === 'leather_jacket') return 'leather';
  if (garmentType === 'denim_jacket' || garmentType.includes('jeans')) return 'denim';
  if (garmentType === 'hoodie' || garmentType === 'zip_hoodie' || garmentType === 'sweatshirt' || garmentType === 'fleece') return 'fleece';
  if (garmentType === 'sweater' || garmentType === 'cardigan' || garmentType === 'beanie' || garmentType === 'overcoat') return 'wool';
  if (garmentType === 'puffer_jacket' || garmentType === 'bomber_jacket' || garmentType === 'windbreaker') return 'ripstop';
  if (garmentType.includes('jersey')) return 'poly_drape';
  if (garmentType === 'polo') return 'pique';
  if (garmentType === 'shirt' || garmentType === 'dress_shirt') return 'poplin';
  return 'cotton';
}

function defaultTechniquesForFabric(fabric: string): PrintTechniqueId[] {
  if (fabric === 'leather') return ['embroidery', 'dtf'];
  if (fabric === 'poly_drape') return ['sublimation', 'dtf', 'htv', 'screen_print', 'reflective'];
  if (fabric === 'ripstop') return ['dtf', 'htv', 'reflective', 'sublimation'];
  if (fabric === 'wool') return ['embroidery'];
  if (fabric === 'denim') return ['embroidery', 'dtf', 'screen_print', 'htv', 'puff', 'reflective'];
  return ['dtg', 'dtf', 'screen_print', 'htv', 'embroidery', 'puff', 'metallic_foil', 'reflective'];
}

export const CORE_MANIFEST_GARMENT_TYPES: GarmentType[] = [
  'tshirt',
  'oversized_tshirt',
  'hoodie',
  'sweatshirt',
  'polo',
  'soccer_jersey',
  'jacket',
  'baseball_cap',
  'pant',
  'backpack',
];

export function buildDefaultGarmentManifests(): GarmentAssetManifest[] {
  const now = Date.now();
  return GARMENT_CATALOG.map((item) => {
    const fabric = inferFabricForGarment(item.id);
    const sides = item.printableSides ?? ['front', 'back'];
    return {
      id: `manifest_${item.id}_v1`,
      garmentType: item.id,
      label: item.label,
      version: '1.0.0',
      status: 'published',
      assetSource: 'procedural',
      units: 'mm',
      productIds: [`ascent_${item.id}`],
      lodLevels: [],
      rigged: false,
      animations: [],
      dimensionsMm: {
        width: item.id === 'baseball_cap' ? 210 : item.id === 'backpack' ? 320 : 540,
        height: item.id === 'baseball_cap' ? 160 : item.id === 'backpack' ? 440 : 710,
        depth: item.id === 'puffer_jacket' ? 180 : item.id === 'backpack' ? 160 : 60,
      },
      sizeMeasurementsMm: { ...DEFAULT_SIZE_MEAS },
      materialSlots: [
        { slot: 'body', fabric, colorable: true, maps: {} },
        { slot: 'trim', fabric, colorable: true, maps: {} },
      ],
      supportedPrintTechniques: defaultTechniquesForFabric(fabric),
      printZones: buildDefaultPrintZones(sides, item.id),
      license: {
        spdx: 'MIT',
        attribution: 'ASCENT SHOP Procedural Geometry & Studio Photos',
        commercialAllowed: true,
      },
      updatedAt: now,
    };
  });
}

export function validateGarmentManifest(input: Partial<GarmentAssetManifest>): {
  ok: boolean;
  errors: string[];
} {
  const errors: string[] = [];
  if (!input.id || !/^[a-zA-Z0-9_-]{3,80}$/.test(input.id)) {
    errors.push('Manifest ID must be 3–80 alphanumeric, underscore, or hyphen characters.');
  }
  if (!input.version || !/^\d+\.\d+\.\d+$/.test(input.version)) {
    errors.push('Version must follow semantic versioning (e.g., 1.0.0).');
  }
  if (!input.label || input.label.trim().length < 2) {
    errors.push('Manifest label is required.');
  }
  if (!input.garmentType) {
    errors.push('Linked garmentType is required.');
  }
  if (input.status === 'published' && input.license && input.license.commercialAllowed === false) {
    errors.push('Cannot publish an asset whose license forbids commercial use.');
  }
  if (Array.isArray(input.printZones)) {
    for (const z of input.printZones) {
      if (!Number.isFinite(z.widthMm) || z.widthMm < 20 || z.widthMm > 1000) {
        errors.push(`Print zone "${z.side}" width must be between 20 mm and 1000 mm.`);
      }
      if (!Number.isFinite(z.heightMm) || z.heightMm < 20 || z.heightMm > 1200) {
        errors.push(`Print zone "${z.side}" height must be between 20 mm and 1200 mm.`);
      }
      if (z.minDpi < 72 || z.minDpi > 600) {
        errors.push(`Print zone "${z.side}" min DPI must be between 72 and 600.`);
      }
    }
  }
  return { ok: errors.length === 0, errors };
}

export function getPrintZoneForGarment(
  manifests: GarmentAssetManifest[],
  garmentType: GarmentType,
  side: DesignSide,
): PrintZoneMmSpec {
  const found =
    manifests.find((m) => m.garmentType === garmentType && m.status === 'published') ??
    manifests.find((m) => m.garmentType === garmentType);
  const zone = found?.printZones.find((z) => z.side === side);
  if (zone) return zone;
  return buildDefaultPrintZones([side], garmentType)[0];
}

export function defaultPrintZonesForGarment(garmentType: GarmentType): PrintZoneMmSpec[] {
  const meta = GARMENT_CATALOG.find((g) => g.id === garmentType);
  const sides = meta?.printableSides ?? ['front', 'back'];
  return buildDefaultPrintZones(sides, garmentType);
}
