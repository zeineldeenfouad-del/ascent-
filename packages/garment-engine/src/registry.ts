import type {
  CameraPresetId,
  CameraPresetPose,
  GarmentModelDefinition,
  GarmentSizeId,
  GarmentTypeId,
  PrintSideId,
  PrintZoneSpec,
} from './types.ts';

const APPAREL_SIZES: GarmentSizeId[] = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];

const TOP_ZONES: Record<PrintSideId, PrintZoneSpec | null> = {
  front: {
    side: 'front',
    widthCm: 28,
    heightCm: 36,
    uvBounds: { uMin: 0.08, uMax: 0.92, vMin: 0.12, vMax: 0.88 },
  },
  back: {
    side: 'back',
    widthCm: 30,
    heightCm: 38,
    uvBounds: { uMin: 0.08, uMax: 0.92, vMin: 0.12, vMax: 0.88 },
  },
  left_sleeve: {
    side: 'left_sleeve',
    widthCm: 10,
    heightCm: 10,
    uvBounds: { uMin: 0.12, uMax: 0.88, vMin: 0.25, vMax: 0.85 },
  },
  right_sleeve: {
    side: 'right_sleeve',
    widthCm: 10,
    heightCm: 10,
    uvBounds: { uMin: 0.12, uMax: 0.88, vMin: 0.25, vMax: 0.85 },
  },
};

const FRONT_BACK_ONLY_ZONES: Record<PrintSideId, PrintZoneSpec | null> = {
  front: TOP_ZONES.front,
  back: TOP_ZONES.back,
  left_sleeve: null,
  right_sleeve: null,
};

const STANDARD_TOP_CAMERAS: Record<CameraPresetId, CameraPresetPose> = {
  front: { azimuth: 0, polar: Math.PI * 0.48, distance: 3.15, targetY: 0 },
  back: { azimuth: Math.PI, polar: Math.PI * 0.48, distance: 3.15, targetY: 0 },
  left_sleeve: { azimuth: -Math.PI * 0.5, polar: Math.PI * 0.47, distance: 3.05, targetY: 0.08 },
  right_sleeve: { azimuth: Math.PI * 0.5, polar: Math.PI * 0.47, distance: 3.05, targetY: 0.08 },
  collar: { azimuth: 0.2, polar: Math.PI * 0.36, distance: 1.65, targetY: 0.62 },
};

export const SIZE_SCALE_FACTORS: Record<GarmentSizeId, number> = {
  XS: 0.94,
  S: 0.97,
  M: 1.0,
  L: 1.04,
  XL: 1.08,
  XXL: 1.12,
  OS: 1.0,
};

/**
 * Canonical 3D Garment Model & Print-Zone Registry (P8-02, P8-03, P8-04).
 */
export const GARMENT_MODEL_REGISTRY: Record<GarmentTypeId, GarmentModelDefinition> = {
  tshirt: {
    id: 'tshirt',
    modelFormat: 'procedural_loft_v1',
    surfaceMode: 'cotton',
    basePriceUsdCents: 1000,
    availableSizes: APPAREL_SIZES,
    printableZones: TOP_ZONES,
    cameraPresets: STANDARD_TOP_CAMERAS,
  },
  hoodie: {
    id: 'hoodie',
    modelFormat: 'procedural_loft_v1',
    surfaceMode: 'fleece',
    basePriceUsdCents: 2500,
    availableSizes: APPAREL_SIZES,
    printableZones: TOP_ZONES,
    cameraPresets: {
      ...STANDARD_TOP_CAMERAS,
      front: { azimuth: 0, polar: Math.PI * 0.48, distance: 3.35, targetY: 0.04 },
      back: { azimuth: Math.PI, polar: Math.PI * 0.48, distance: 3.35, targetY: 0.04 },
    },
  },
  polo: {
    id: 'polo',
    modelFormat: 'procedural_loft_v1',
    surfaceMode: 'pique',
    basePriceUsdCents: 1800,
    availableSizes: APPAREL_SIZES,
    printableZones: TOP_ZONES,
    cameraPresets: STANDARD_TOP_CAMERAS,
  },
  longsleeve: {
    id: 'longsleeve',
    modelFormat: 'procedural_loft_v1',
    surfaceMode: 'cotton',
    basePriceUsdCents: 2200,
    availableSizes: APPAREL_SIZES,
    printableZones: TOP_ZONES,
    cameraPresets: STANDARD_TOP_CAMERAS,
  },
  shirt: {
    id: 'shirt',
    modelFormat: 'procedural_loft_v1',
    surfaceMode: 'poplin',
    basePriceUsdCents: 2600,
    availableSizes: APPAREL_SIZES,
    printableZones: TOP_ZONES,
    cameraPresets: STANDARD_TOP_CAMERAS,
  },
  jacket: {
    id: 'jacket',
    modelFormat: 'procedural_loft_v1',
    surfaceMode: 'ripstop',
    basePriceUsdCents: 4800,
    availableSizes: APPAREL_SIZES,
    printableZones: TOP_ZONES,
    cameraPresets: STANDARD_TOP_CAMERAS,
  },
  cap: {
    id: 'cap',
    modelFormat: 'procedural_loft_v1',
    surfaceMode: 'cotton',
    basePriceUsdCents: 2200,
    availableSizes: ['OS'],
    printableZones: FRONT_BACK_ONLY_ZONES,
    cameraPresets: {
      ...STANDARD_TOP_CAMERAS,
      front: { azimuth: 0, polar: Math.PI * 0.44, distance: 2.4, targetY: 0 },
      back: { azimuth: Math.PI, polar: Math.PI * 0.44, distance: 2.4, targetY: 0 },
    },
  },
  tote: {
    id: 'tote',
    modelFormat: 'procedural_loft_v1',
    surfaceMode: 'cotton',
    basePriceUsdCents: 2400,
    availableSizes: ['OS'],
    printableZones: FRONT_BACK_ONLY_ZONES,
    cameraPresets: {
      ...STANDARD_TOP_CAMERAS,
      front: { azimuth: 0, polar: Math.PI * 0.48, distance: 2.9, targetY: -0.05 },
      back: { azimuth: Math.PI, polar: Math.PI * 0.48, distance: 2.9, targetY: -0.05 },
    },
  },
  mug: {
    id: 'mug',
    modelFormat: 'procedural_loft_v1',
    surfaceMode: 'ceramic',
    basePriceUsdCents: 1800,
    availableSizes: ['OS'],
    printableZones: FRONT_BACK_ONLY_ZONES,
    cameraPresets: {
      ...STANDARD_TOP_CAMERAS,
      front: { azimuth: 0.15, polar: Math.PI * 0.45, distance: 2.65, targetY: 0 },
      back: { azimuth: Math.PI - 0.15, polar: Math.PI * 0.45, distance: 2.65, targetY: 0 },
    },
  },
};

export function getSupportedPrintSides(garment: GarmentTypeId): PrintSideId[] {
  const def = GARMENT_MODEL_REGISTRY[garment];
  return (Object.keys(def.printableZones) as PrintSideId[]).filter(
    (side) => def.printableZones[side] !== null,
  );
}
