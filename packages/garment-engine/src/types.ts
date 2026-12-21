export type GarmentTypeId =
  | 'tshirt'
  | 'hoodie'
  | 'polo'
  | 'longsleeve'
  | 'shirt'
  | 'jacket'
  | 'cap'
  | 'tote'
  | 'mug';

export type GarmentColorId = 'black' | 'white';
export type GarmentSizeId = 'XS' | 'S' | 'M' | 'L' | 'XL' | 'XXL' | 'OS';
export type PrintSideId = 'front' | 'back' | 'left_sleeve' | 'right_sleeve';
export type CameraPresetId = PrintSideId | 'collar';
export type StageLightingMood = 'obsidian_rim' | 'gallery_daylight' | 'warm_editorial';
export type WindMode = 'still' | 'breeze' | 'runway';

export type PrintSurfaceMode =
  | 'cotton'
  | 'fleece'
  | 'pique'
  | 'poplin'
  | 'ripstop'
  | 'ceramic';

export type GarmentModelFormat = 'procedural_loft_v1' | 'glb_v1';

export interface PrintZoneSpec {
  side: PrintSideId;
  widthCm: number;
  heightCm: number;
  uvBounds: {
    uMin: number;
    uMax: number;
    vMin: number;
    vMax: number;
  };
}

export interface CameraPresetPose {
  azimuth: number;
  polar: number;
  distance: number;
  targetY: number;
}

export interface GarmentModelDefinition {
  id: GarmentTypeId;
  modelFormat: GarmentModelFormat;
  glbUrl?: string;
  surfaceMode: PrintSurfaceMode;
  basePriceUsdCents: number;
  availableSizes: GarmentSizeId[];
  printableZones: Record<PrintSideId, PrintZoneSpec | null>;
  cameraPresets: Record<CameraPresetId, CameraPresetPose>;
}

export interface MobileRenderProfile {
  tier: 'mobile' | 'desktop' | 'software_fallback';
  maxDpr: number;
  textureSize: 512 | 1024;
  shadowMapSize: 512 | 1024 | 2048;
  anisotropy: 1 | 2 | 4;
  enableShadows: boolean;
  enableClothShader: boolean;
}

export interface GarmentLayerVisual {
  id: string;
  side: PrintSideId;
  kind: 'design' | 'custom_name' | 'text';
  label: string;
  /** Artwork SVG/PNG data URL or CDN URL; null renders procedural emblem */
  artworkSrc?: string | null;
  customText?: string;
  /** Normalized -1..1 */
  x: number;
  /** Normalized -1..1 */
  y: number;
  scale: number;
  rotationDeg: number;
  finish?: 'metallic' | 'embossed' | 'satin';
}
