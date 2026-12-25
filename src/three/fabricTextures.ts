import * as THREE from 'three';
import { GRAPHIC_DESIGNS, subscribeDesignImagesReady } from '../data/designs';
import {
  getFrontBackPhotoFabricCanvas,
  subscribeFrontBackMockupsReady,
} from '../data/frontBackMockupAssets';
import { removeImageBackgroundOnCanvas } from '../lib/checkoutPayment';
import { getPrintTechnique, type PrintTechniqueId } from '../lib/printTechniques';
import type {
  DesignSide,
  FaceLandmarks,
  FaceSketchStyle,
  GarmentColor,
  GarmentType,
  PlacedDesign,
} from '../types/studio';

export interface SidePhotoContext {
  garment: GarmentType;
  side: DesignSide;
}

export const FABRIC_HEX: Record<GarmentColor, string> = {
  black: '#15161A',
  white: '#F3F2EC',
};

export const TRIM_HEX: Record<GarmentColor, string> = {
  black: '#111216',
  white: '#E9E8E0',
};

export const LINING_HEX: Record<GarmentColor, string> = {
  black: '#08090C',
  white: '#C5C4BA',
};

export type PrintSurfaceMode =
  | 'cotton'
  | 'poplin'
  | 'pique'
  | 'fleece'
  | 'denim'
  | 'twill_cargo'
  | 'knit_rib'
  | 'poly_drape'
  | 'ripstop'
  | 'wool'
  | 'leather'
  | 'metal'
  | 'ceramic'
  | 'glass'
  | 'polycarbonate';

function finalizeNormalDataTexture(
  data: Uint8Array,
  size: number,
  repeatX: number,
  repeatY: number,
): THREE.DataTexture {
  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  texture.colorSpace = THREE.NoColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.repeat.set(repeatX, repeatY);
  texture.needsUpdate = true;
  return texture;
}

/**
 * High-detail 512x512 ring-spun cotton jersey V-knit micro-normal map
 * with organic yarn twist, multi-harmonic slub, and zero tiling bands.
 */
export function createCottonNormalTexture(): THREE.DataTexture {
  const size = 512;
  const data = new Uint8Array(size * size * 4);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const col = (x / size) * Math.PI * 128;
      const row = (y / size) * Math.PI * 96;
      const chevron = Math.sin(col + Math.sin(row) * 0.58);
      const course = Math.cos(row * 1.5 + Math.cos(col * 0.5) * 0.34);
      const yarnTwist = Math.sin(col * 2.0 + row * 2.0) * 0.045;
      const slub = (Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;
      const slubY = (Math.sin((y / size) * Math.PI * 16 + (x / size) * Math.PI * 4) * 0.5 + 0.5) * 0.045;

      const nx = 0.5 + chevron * 0.165 + yarnTwist + (slub - 0.5) * 0.05;
      const ny = 0.5 + course * 0.15 + slubY + (slub - 0.5) * 0.05;

      data[idx] = Math.max(0, Math.min(255, Math.round(nx * 255)));
      data[idx + 1] = Math.max(0, Math.min(255, Math.round(ny * 255)));
      data[idx + 2] = 244;
      data[idx + 3] = 255;
    }
  }

  return finalizeNormalDataTexture(data, size, 16, 16);
}

/**
 * Crisp 512x512 Oxford / Poplin 1x1 basketweave normal map for tailored collared shirts.
 */
export function createPoplinNormalTexture(): THREE.DataTexture {
  const size = 512;
  const data = new Uint8Array(size * size * 4);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const u = (x / size) * Math.PI * 160;
      const v = (y / size) * Math.PI * 160;
      const checker = ((Math.floor(x / 4) + Math.floor(y / 4)) & 1) === 0 ? 1 : -1;
      const warp = Math.cos(u) * (checker > 0 ? 0.18 : 0.07);
      const weft = Math.cos(v) * (checker < 0 ? 0.18 : 0.07);
      const crispNoise = (Math.sin(x * 19.7 + y * 43.3) * 29123.7) % 1;

      const nx = 0.5 + warp + (crispNoise - 0.5) * 0.03;
      const ny = 0.5 + weft + (crispNoise - 0.5) * 0.03;

      data[idx] = Math.max(0, Math.min(255, Math.round(nx * 255)));
      data[idx + 1] = Math.max(0, Math.min(255, Math.round(ny * 255)));
      data[idx + 2] = 247;
      data[idx + 3] = 255;
    }
  }

  return finalizeNormalDataTexture(data, size, 18, 18);
}

/**
 * Heavyweight 512x512 brushed French terry / fleece nap normal map.
 */
export function createFleeceNormalTexture(): THREE.DataTexture {
  const size = 512;
  const data = new Uint8Array(size * size * 4);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const wale = Math.sin((x / size) * Math.PI * 76 + Math.cos((y / size) * Math.PI * 30) * 0.42);
      const loftA = Math.cos((y / size) * Math.PI * 66);
      const loftB = Math.sin(((x + y) / size) * Math.PI * 44);
      const nap = (Math.sin(x * 23.14 + y * 61.73) * 28411.9) % 1;

      const nx = 0.5 + wale * 0.175 + loftB * 0.075 + (nap - 0.5) * 0.08;
      const ny = 0.5 + loftA * 0.165 + loftB * 0.065 + (nap - 0.5) * 0.08;

      data[idx] = Math.max(0, Math.min(255, Math.round(nx * 255)));
      data[idx + 1] = Math.max(0, Math.min(255, Math.round(ny * 255)));
      data[idx + 2] = 240;
      data[idx + 3] = 255;
    }
  }

  return finalizeNormalDataTexture(data, size, 13, 13);
}

/**
 * Technical 256x256 micro-ripstop crosshatch shell normal map for jackets & puffers.
 */
export function createRipstopNormalTexture(): THREE.DataTexture {
  const size = 256;
  const data = new Uint8Array(size * size * 4);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const gx = x % 16;
      const gy = y % 16;
      const ribX = gx === 0 ? 0.22 : gx === 1 ? -0.22 : 0;
      const ribY = gy === 0 ? 0.22 : gy === 1 ? -0.22 : 0;
      const microX = Math.sin((x / size) * Math.PI * 128) * 0.04;
      const microY = Math.cos((y / size) * Math.PI * 128) * 0.04;

      const nx = 0.5 + ribX + microX;
      const ny = 0.5 + ribY + microY;

      data[idx] = Math.max(0, Math.min(255, Math.round(nx * 255)));
      data[idx + 1] = Math.max(0, Math.min(255, Math.round(ny * 255)));
      data[idx + 2] = 246;
      data[idx + 3] = 255;
    }
  }

  return finalizeNormalDataTexture(data, size, 16, 16);
}

/**
 * Brushed 256x256 45-degree melton wool twill weave normal map for overcoats & scarves.
 */
export function createWoolNormalTexture(): THREE.DataTexture {
  const size = 256;
  const data = new Uint8Array(size * size * 4);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const diag = ((x + y) / size) * Math.PI * 64;
      const counter = ((x - y) / size) * Math.PI * 24;
      const nap = (Math.sin(x * 31.7 + y * 71.1) * 31873.3) % 1;

      const nx = 0.5 + Math.cos(diag) * 0.16 + Math.sin(counter) * 0.05 + (nap - 0.5) * 0.08;
      const ny = 0.5 + Math.sin(diag) * 0.16 - Math.cos(counter) * 0.05 + (nap - 0.5) * 0.08;

      data[idx] = Math.max(0, Math.min(255, Math.round(nx * 255)));
      data[idx + 1] = Math.max(0, Math.min(255, Math.round(ny * 255)));
      data[idx + 2] = 238;
      data[idx + 3] = 255;
    }
  }

  return finalizeNormalDataTexture(data, size, 14, 14);
}

/**
 * 512x512 3x1 diagonal selvedge denim twill normal map with subtle cotton slub.
 */
export function createDenimTwillNormalTexture(): THREE.DataTexture {
  const size = 512;
  const data = new Uint8Array(size * size * 4);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const twillPhase = ((x + y * 1.15) / size) * Math.PI * 124;
      const step3x1 = Math.sin(twillPhase) + Math.sin(twillPhase * 2) * 0.32;
      const warpSlub = Math.sin((x / size) * Math.PI * 22 + Math.cos((y / size) * Math.PI * 8)) * 0.055;
      const weftGrain = Math.cos((y / size) * Math.PI * 96) * 0.045;
      const noise = (Math.sin(x * 17.13 + y * 59.71) * 37123.7) % 1;

      const nx = 0.5 + step3x1 * 0.175 + warpSlub + (noise - 0.5) * 0.045;
      const ny = 0.5 + step3x1 * 0.145 + weftGrain + (noise - 0.5) * 0.045;

      data[idx] = Math.max(0, Math.min(255, Math.round(nx * 255)));
      data[idx + 1] = Math.max(0, Math.min(255, Math.round(ny * 255)));
      data[idx + 2] = 240;
      data[idx + 3] = 255;
    }
  }

  return finalizeNormalDataTexture(data, size, 12, 14);
}

/**
 * 512x512 honeycomb diamond cotton pique knit normal map for structured polo shirts.
 */
export function createPiqueNormalTexture(): THREE.DataTexture {
  const size = 512;
  const data = new Uint8Array(size * size * 4);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const u = (x / size) * Math.PI * 104;
      const v = (y / size) * Math.PI * 104;
      const honeycomb = Math.sin(u + v) * Math.cos(u - v);
      const pitX = Math.cos(u + v) * Math.cos(u - v) - Math.sin(u + v) * Math.sin(u - v);
      const pitY = Math.cos(u + v) * Math.cos(u - v) + Math.sin(u + v) * Math.sin(u - v);
      const cottonLint = (Math.sin(x * 13.7 + y * 47.3) * 29831.1) % 1;

      const nx = 0.5 + pitX * 0.17 + honeycomb * 0.04 + (cottonLint - 0.5) * 0.035;
      const ny = 0.5 + pitY * 0.17 + (cottonLint - 0.5) * 0.035;

      data[idx] = Math.max(0, Math.min(255, Math.round(nx * 255)));
      data[idx + 1] = Math.max(0, Math.min(255, Math.round(ny * 255)));
      data[idx + 2] = 242;
      data[idx + 3] = 255;
    }
  }

  return finalizeNormalDataTexture(data, size, 14, 14);
}

/**
 * Striped 2x2 rib-knit canvas texture for varsity jacket collar, cuffs, and waistband.
 */
export function createVarsityRibTexture(
  baseHex: string,
  stripeHex: string,
): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, w, h);

    // Classic double athletic stripe bands
    ctx.fillStyle = stripeHex;
    ctx.fillRect(0, h * 0.28, w, h * 0.12);
    ctx.fillRect(0, h * 0.60, w, h * 0.12);

    // Vertical 2x2 knit rib micro-shading
    for (let x = 0; x < w; x += 4) {
      ctx.fillStyle = x % 8 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.10)';
      ctx.fillRect(x, 0, 2, h);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Organic 256x256 human dermal micro-pore and fine crease normal map for realistic skin.
 */
export function createDermalSkinNormalTexture(): THREE.DataTexture {
  const size = 256;
  const data = new Uint8Array(size * size * 4);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const poreA = Math.sin((x / size) * Math.PI * 52 + Math.cos((y / size) * Math.PI * 46) * 0.8);
      const poreB = Math.cos((y / size) * Math.PI * 48 + Math.sin((x / size) * Math.PI * 50) * 0.8);
      const crease = Math.sin(((x * 0.6 + y * 0.8) / size) * Math.PI * 24) * 0.045;
      const grain = (Math.sin(x * 41.3 + y * 87.9) * 39211.7) % 1;

      const nx = 0.5 + poreA * 0.075 + crease + (grain - 0.5) * 0.045;
      const ny = 0.5 + poreB * 0.075 - crease + (grain - 0.5) * 0.045;

      data[idx] = Math.max(0, Math.min(255, Math.round(nx * 255)));
      data[idx + 1] = Math.max(0, Math.min(255, Math.round(ny * 255)));
      data[idx + 2] = 249;
      data[idx + 3] = 255;
    }
  }

  return finalizeNormalDataTexture(data, size, 10, 10);
}

/**
 * Fine 256x256 keratin hair strand micro-groove normal map for directional anisotropic specular.
 */
export function createHairStrandNormalTexture(): THREE.DataTexture {
  const size = 256;
  const data = new Uint8Array(size * size * 4);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const strand = Math.sin((x / size) * Math.PI * 144 + Math.sin((y / size) * Math.PI * 6) * 1.4);
      const clump = Math.sin((x / size) * Math.PI * 24) * 0.07;
      const flyaway = (Math.sin(x * 29.3 + y * 13.7) * 19421.9) % 1;

      const nx = 0.5 + strand * 0.19 + clump + (flyaway - 0.5) * 0.03;
      const ny = 0.5 + Math.cos((y / size) * Math.PI * 8) * 0.025 + (flyaway - 0.5) * 0.02;

      data[idx] = Math.max(0, Math.min(255, Math.round(nx * 255)));
      data[idx + 1] = Math.max(0, Math.min(255, Math.round(ny * 255)));
      data[idx + 2] = 242;
      data[idx + 3] = 255;
    }
  }

  return finalizeNormalDataTexture(data, size, 6, 3);
}

/**
 * 128x128 2x1 vertical ribbed knit normal map for collars & cuffs.
 */
export function createRibKnitNormalTexture(): THREE.DataTexture {
  const size = 128;
  const data = new Uint8Array(size * size * 4);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const ribCycle = (x / size) * Math.PI * 24;
      const ribSlope = Math.cos(ribCycle) * 0.28 + Math.cos(ribCycle * 2) * 0.08;
      const stitchCourse = Math.sin((y / size) * Math.PI * 32) * 0.1;
      const fuzz = (Math.sin(x * 19.3 + y * 53.7) * 19842.3) % 1;

      const nx = 0.5 + ribSlope + (fuzz - 0.5) * 0.04;
      const ny = 0.5 + stitchCourse + (fuzz - 0.5) * 0.04;

      data[idx] = Math.max(0, Math.min(255, Math.round(nx * 255)));
      data[idx + 1] = Math.max(0, Math.min(255, Math.round(ny * 255)));
      data[idx + 2] = 240;
      data[idx + 3] = 255;
    }
  }

  return finalizeNormalDataTexture(data, size, 10, 4);
}

export function createLeatherNormalTexture(): THREE.DataTexture {
  const size = 128;
  const data = new Uint8Array(size * size * 4);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const pebbleA = Math.sin(x * 0.65) * Math.cos(y * 0.65);
      const pebbleB = Math.cos((x + y) * 0.48) * Math.sin((x - y) * 0.48);
      const noise = (Math.sin(x * 37.2 + y * 91.7) * 19432.11) % 1;
      const nx = 0.5 + (pebbleA * 0.18 + pebbleB * 0.12 + (noise - 0.5) * 0.08);
      const ny = 0.5 + (pebbleB * 0.18 - pebbleA * 0.12 + (noise - 0.5) * 0.08);

      data[idx] = Math.max(0, Math.min(255, Math.round(nx * 255)));
      data[idx + 1] = Math.max(0, Math.min(255, Math.round(ny * 255)));
      data[idx + 2] = 238;
      data[idx + 3] = 255;
    }
  }

  return finalizeNormalDataTexture(data, size, 9, 9);
}

/**
 * Brushed metal anisotropic micro-grain normal map for lighter chassis and hardware.
 */
export function createBrushedMetalNormalTexture(): THREE.DataTexture {
  const size = 128;
  const data = new Uint8Array(size * size * 4);

  for (let y = 0; y < size; y++) {
    const streak = ((Math.sin(y * 91.7) * 43758.5) % 1) - 0.5;
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const fine = ((Math.sin(x * 11.3 + y * 57.1) * 18421.7) % 1) - 0.5;
      const nx = 0.5 + fine * 0.04;
      const ny = 0.5 + streak * 0.14 + fine * 0.03;

      data[idx] = Math.max(0, Math.min(255, Math.round(nx * 255)));
      data[idx + 1] = Math.max(0, Math.min(255, Math.round(ny * 255)));
      data[idx + 2] = 248;
      data[idx + 3] = 255;
    }
  }

  return finalizeNormalDataTexture(data, size, 3, 5);
}

/**
 * Fine matte ceramic glaze normal map for the stoneware mug.
 */
export function createCeramicNormalTexture(): THREE.DataTexture {
  const size = 128;
  const data = new Uint8Array(size * size * 4);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const speck = ((Math.sin(x * 41.2 + y * 83.4) * 29311.4) % 1) - 0.5;
      const wave = Math.sin((y / size) * Math.PI * 10) * 0.035;
      data[idx] = Math.max(0, Math.min(255, Math.round((0.5 + speck * 0.04) * 255)));
      data[idx + 1] = Math.max(0, Math.min(255, Math.round((0.5 + wave + speck * 0.04) * 255)));
      data[idx + 2] = 250;
      data[idx + 3] = 255;
    }
  }

  return finalizeNormalDataTexture(data, size, 4, 4);
}

export function createInnerLiningTexture(clothColor: GarmentColor): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    if (clothColor === 'black') {
      grad.addColorStop(0, '#171920');
      grad.addColorStop(0.35, '#0D0E13');
      grad.addColorStop(1, '#040507');
    } else {
      grad.addColorStop(0, '#DEDCD2');
      grad.addColorStop(0.38, '#BDBCB0');
      grad.addColorStop(1, '#85857B');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      size * 0.04,
      size / 2,
      size / 2,
      size * 0.48,
    );
    grad.addColorStop(0, 'rgba(10, 11, 16, 0.56)');
    grad.addColorStop(0.38, 'rgba(10, 11, 16, 0.24)');
    grad.addColorStop(0.75, 'rgba(10, 11, 16, 0.06)');
    grad.addColorStop(1, 'rgba(10, 11, 16, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * UV hit-testing across ordered PlacedDesign layers (topmost layer first).
 * Uses a generous minimum hit radius so smaller emblems remain effortless to tap by hand.
 */
export function hitTestLayerAtUv(
  layers: PlacedDesign[],
  u: number,
  v: number,
): PlacedDesign | null {
  for (let i = layers.length - 1; i >= 0; i--) {
    const placed = layers[i];
    if (placed.visible === false) continue;
    const centerU = 0.5 + placed.x * 0.28;
    const centerV = 0.5 + placed.y * 0.28;
    const halfSpan = Math.max(0.155, 0.205 * placed.scale);
    const dx = u - centerU;
    const dy = v - centerV;
    const rad = (-placed.rotation * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const lx = dx * cos - dy * sin;
    const ly = dx * sin + dy * cos;
    if (Math.abs(lx) <= halfSpan && Math.abs(ly) <= halfSpan) {
      return placed;
    }
  }
  return null;
}

interface CachedLayerSprite {
  designCanvas: HTMLCanvasElement;
  roughMask: HTMLCanvasElement;
  bumpMask: HTMLCanvasElement;
  isMetallic: boolean;
}

const MAX_SPRITE_CACHE = 32;

/**
 * Multi-layer 2D PBR print synthesizer generating:
 * 1) Albedo surface + multi-layer transparent artwork `texture` (sRGB)
 * 2) Embossed ink relief & foil roughness `roughnessTexture` / `bumpTexture`
 * Caches background-removed layer sprites so dragging/resizing multiple layers runs at 90+ FPS.
 */
export class SidePrintCanvas {
  public readonly canvas: HTMLCanvasElement;
  public readonly texture: THREE.CanvasTexture;
  public readonly roughnessCanvas: HTMLCanvasElement;
  public readonly roughnessTexture: THREE.CanvasTexture;
  public readonly bumpCanvas: HTMLCanvasElement;
  public readonly bumpTexture: THREE.CanvasTexture;

  private readonly ctx: CanvasRenderingContext2D;
  private readonly rCtx: CanvasRenderingContext2D;
  private readonly bCtx: CanvasRenderingContext2D;

  private readonly baseFabricCanvas: HTMLCanvasElement;
  private readonly baseFabricCtx: CanvasRenderingContext2D;
  private readonly weaveTileCanvas: HTMLCanvasElement;
  private cachedBaseKey = '';

  private readonly spriteCache = new Map<string, CachedLayerSprite>();
  private lastRenderSignature = '';
  private lastArgs: {
    clothColor: GarmentColor;
    layers: PlacedDesign[];
    surfaceMode: PrintSurfaceMode;
    baseHexOverride?: string;
    printTechniqueId?: PrintTechniqueId;
    photoContext?: SidePhotoContext;
  } | null = null;
  private unsubscribeImg: () => void;
  private unsubscribePhotos: () => void;

  constructor(maxAnisotropy: number, onAsyncRedraw?: () => void) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 1024;
    this.canvas.height = 1024;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas unavailable');
    this.ctx = ctx;

    this.baseFabricCanvas = document.createElement('canvas');
    this.baseFabricCanvas.width = 1024;
    this.baseFabricCanvas.height = 1024;
    const bfCtx = this.baseFabricCanvas.getContext('2d');
    if (!bfCtx) throw new Error('Base fabric canvas unavailable');
    this.baseFabricCtx = bfCtx;

    this.weaveTileCanvas = document.createElement('canvas');
    this.weaveTileCanvas.width = 64;
    this.weaveTileCanvas.height = 64;

    this.roughnessCanvas = document.createElement('canvas');
    this.roughnessCanvas.width = 512;
    this.roughnessCanvas.height = 512;
    const rCtx = this.roughnessCanvas.getContext('2d');
    if (!rCtx) throw new Error('Roughness 2D canvas unavailable');
    this.rCtx = rCtx;

    this.bumpCanvas = document.createElement('canvas');
    this.bumpCanvas.width = 512;
    this.bumpCanvas.height = 512;
    const bCtx = this.bumpCanvas.getContext('2d');
    if (!bCtx) throw new Error('Bump 2D canvas unavailable');
    this.bCtx = bCtx;

    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = Math.min(8, maxAnisotropy);

    this.roughnessTexture = new THREE.CanvasTexture(this.roughnessCanvas);
    this.roughnessTexture.anisotropy = Math.min(4, maxAnisotropy);

    this.bumpTexture = new THREE.CanvasTexture(this.bumpCanvas);
    this.bumpTexture.anisotropy = Math.min(4, maxAnisotropy);

    this.unsubscribeImg = subscribeDesignImagesReady(() => {
      this.spriteCache.clear();
      this.lastRenderSignature = '';
      if (this.lastArgs) {
        this.update(
          this.lastArgs.clothColor,
          this.lastArgs.layers,
          this.lastArgs.surfaceMode,
          this.lastArgs.baseHexOverride,
          this.lastArgs.printTechniqueId,
          this.lastArgs.photoContext,
        );
        onAsyncRedraw?.();
      }
    });

    this.unsubscribePhotos = subscribeFrontBackMockupsReady(() => {
      this.cachedBaseKey = '';
      this.lastRenderSignature = '';
      if (this.lastArgs) {
        this.update(
          this.lastArgs.clothColor,
          this.lastArgs.layers,
          this.lastArgs.surfaceMode,
          this.lastArgs.baseHexOverride,
          this.lastArgs.printTechniqueId,
          this.lastArgs.photoContext,
        );
        onAsyncRedraw?.();
      }
    });
  }

  private buildWeavePattern(
    isDarkTone: boolean,
    surfaceMode: PrintSurfaceMode,
  ): CanvasPattern | null {
    const tCtx = this.weaveTileCanvas.getContext('2d');
    if (!tCtx) return null;
    const ts = 64;
    const img = tCtx.createImageData(ts, ts);
    const d = img.data;

    for (let y = 0; y < ts; y++) {
      for (let x = 0; x < ts; x++) {
        const idx = (y * ts + x) * 4;
        const hash = Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;
        let mod = 0;

        if (surfaceMode === 'poplin') {
          const check = ((Math.floor(x / 2) + Math.floor(y / 2)) & 1) === 0 ? 1 : -1;
          mod = check * 0.45 + (hash - 0.5) * 0.25;
        } else if (surfaceMode === 'pique') {
          const cell = Math.sin((x / ts) * Math.PI * 16) * Math.sin((y / ts) * Math.PI * 16);
          mod = cell * 0.62 + (hash - 0.5) * 0.24;
        } else if (surfaceMode === 'denim') {
          const twill = Math.sin(((x + y * 1.15) / ts) * Math.PI * 20) * 0.68;
          const slub = Math.sin((x / ts) * Math.PI * 4) * 0.16;
          mod = twill + slub + (hash - 0.5) * 0.34;
        } else if (surfaceMode === 'twill_cargo') {
          const rip = x % 8 === 0 || y % 8 === 0 ? 0.45 : 0;
          const twill = Math.sin(((x + y) / ts) * Math.PI * 16) * 0.38;
          mod = rip + twill + (hash - 0.5) * 0.3;
        } else if (surfaceMode === 'knit_rib') {
          const rib = Math.sin((x / ts) * Math.PI * 16) * 0.58;
          const course = Math.cos((y / ts) * Math.PI * 24) * 0.18;
          mod = rib + course + (hash - 0.5) * 0.36;
        } else if (surfaceMode === 'poly_drape') {
          const crepe = Math.sin((x / ts) * Math.PI * 24 + Math.cos((y / ts) * Math.PI * 24) * 0.7) * 0.28;
          mod = crepe + (hash - 0.5) * 0.26;
        } else if (surfaceMode === 'ripstop') {
          const grid = x % 8 === 0 || y % 8 === 0 ? 0.6 : 0;
          mod = grid + (hash - 0.5) * 0.18;
        } else if (surfaceMode === 'wool') {
          const twill = Math.sin(((x + y) / ts) * Math.PI * 16) * 0.55;
          mod = twill + (hash - 0.5) * 0.45;
        } else if (surfaceMode === 'fleece') {
          const wale = Math.sin((x / ts) * Math.PI * 16) * 0.38;
          mod = wale + (hash - 0.5) * 0.52;
        } else {
          const vKnit = Math.sin((x / ts) * Math.PI * 16 + Math.sin((y / ts) * Math.PI * 8) * 0.5);
          mod = vKnit * 0.34 + (hash - 0.5) * 0.35;
        }

        const bright = mod > 0;
        if (isDarkTone) {
          d[idx] = bright ? 255 : 0;
          d[idx + 1] = bright ? 255 : 0;
          d[idx + 2] = bright ? 255 : 0;
          d[idx + 3] = Math.min(38, Math.round(Math.abs(mod) * 30));
        } else {
          d[idx] = 28;
          d[idx + 1] = 26;
          d[idx + 2] = 22;
          d[idx + 3] = Math.min(28, Math.round(Math.abs(mod) * 22));
        }
      }
    }
    tCtx.putImageData(img, 0, 0);
    return this.baseFabricCtx.createPattern(this.weaveTileCanvas, 'repeat');
  }

  private ensureBaseSurface(
    clothColor: GarmentColor,
    surfaceMode: PrintSurfaceMode,
    baseHexOverride?: string,
    photoContext?: SidePhotoContext,
  ): void {
    const photoPatch = photoContext
      ? getFrontBackPhotoFabricCanvas(photoContext.garment, photoContext.side, surfaceMode, 512)
      : null;
    const key = `${clothColor}|${surfaceMode}|${baseHexOverride || ''}|${photoContext ? `${photoContext.garment}:${photoContext.side}:${photoPatch ? 1 : 0}` : 'nophoto'}`;
    if (this.cachedBaseKey === key) return;
    this.cachedBaseKey = key;

    const bf = this.baseFabricCtx;
    const w = this.baseFabricCanvas.width;
    const h = this.baseFabricCanvas.height;

    if (surfaceMode === 'glass') {
      bf.clearRect(0, 0, w, h);
      return;
    }

    if (surfaceMode === 'metal') {
      const mGrad = bf.createLinearGradient(0, 0, w, 0);
      if (baseHexOverride) {
        const [mr, mg, mb] = hexToRgb(baseHexOverride);
        const hi = (c: number, amt: number) => Math.min(255, Math.round(c + amt));
        const lo = (c: number, amt: number) => Math.max(0, Math.round(c - amt));
        mGrad.addColorStop(0, `rgb(${lo(mr, 26)},${lo(mg, 26)},${lo(mb, 26)})`);
        mGrad.addColorStop(0.3, `rgb(${hi(mr, 18)},${hi(mg, 18)},${hi(mb, 18)})`);
        mGrad.addColorStop(0.52, `rgb(${hi(mr, 42)},${hi(mg, 42)},${hi(mb, 42)})`);
        mGrad.addColorStop(0.76, `rgb(${mr},${mg},${mb})`);
        mGrad.addColorStop(1, `rgb(${lo(mr, 30)},${lo(mg, 30)},${lo(mb, 30)})`);
      } else if (clothColor === 'black') {
        mGrad.addColorStop(0, '#181A20');
        mGrad.addColorStop(0.28, '#282C36');
        mGrad.addColorStop(0.52, '#343947');
        mGrad.addColorStop(0.75, '#242731');
        mGrad.addColorStop(1, '#16181E');
      } else {
        mGrad.addColorStop(0, '#C7CAD2');
        mGrad.addColorStop(0.32, '#ECEDF0');
        mGrad.addColorStop(0.52, '#F7F7FA');
        mGrad.addColorStop(0.76, '#D6D8DF');
        mGrad.addColorStop(1, '#B8BCC6');
      }
      bf.fillStyle = mGrad;
      bf.fillRect(0, 0, w, h);

      bf.fillStyle = clothColor === 'black' ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.025)';
      for (let y = 0; y < h; y += 3) {
        if ((y * 7) % 11 > 5) bf.fillRect(0, y, w, 1);
      }
      return;
    }

    if (surfaceMode === 'leather') {
      const leatherHex = baseHexOverride || (clothColor === 'black' ? '#16171B' : '#EAEAE2');
      bf.fillStyle = leatherHex;
      bf.fillRect(0, 0, w, h);

      const leatherShade = bf.createLinearGradient(0, 0, w, h);
      leatherShade.addColorStop(0, 'rgba(255,255,255,0.045)');
      leatherShade.addColorStop(0.5, 'rgba(0,0,0,0)');
      leatherShade.addColorStop(1, 'rgba(0,0,0,0.14)');
      bf.fillStyle = leatherShade;
      bf.fillRect(0, 0, w, h);

      if (photoPatch) {
        bf.save();
        bf.globalCompositeOperation = 'soft-light';
        bf.globalAlpha = 0.62;
        bf.drawImage(photoPatch, 0, 0, w, h);
        bf.restore();

        bf.save();
        bf.globalCompositeOperation = 'overlay';
        bf.globalAlpha = 0.28;
        bf.drawImage(photoPatch, 0, 0, w, h);
        bf.restore();
      }
      return;
    }

    if (surfaceMode === 'polycarbonate' || surfaceMode === 'ceramic') {
      bf.fillStyle =
        baseHexOverride ||
        (surfaceMode === 'ceramic'
          ? clothColor === 'black'
            ? '#16171C'
            : '#F5F3EC'
          : clothColor === 'black'
            ? '#13151B'
            : '#EFEFE8');
      bf.fillRect(0, 0, w, h);

      const sheen = bf.createLinearGradient(0, 0, w, h);
      sheen.addColorStop(0, 'rgba(255,255,255,0.06)');
      sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
      sheen.addColorStop(1, 'rgba(0,0,0,0.09)');
      bf.fillStyle = sheen;
      bf.fillRect(0, 0, w, h);
      return;
    }

    // Textile base tone (supports dyed custom hex OR crisp poplin/obsidian/ivory defaults)
    const effectiveHex =
      baseHexOverride ||
      (surfaceMode === 'poplin' && clothColor === 'white'
        ? '#F6F5F0'
        : surfaceMode === 'denim' && clothColor === 'white'
          ? '#D8E0E8'
          : surfaceMode === 'denim' && clothColor === 'black'
            ? '#1D222B'
            : FABRIC_HEX[clothColor]);
    const [er, eg, eb] = hexToRgb(effectiveHex);
    const effectiveLum = (er * 0.299 + eg * 0.587 + eb * 0.114) / 255;
    const isDarkTone = effectiveLum < 0.45;

    bf.fillStyle = effectiveHex;
    bf.fillRect(0, 0, w, h);

    // Authentic wash & thigh whiskering depth for denim
    if (surfaceMode === 'denim') {
      const washGrad = bf.createRadialGradient(w * 0.5, h * 0.45, w * 0.04, w * 0.5, h * 0.45, w * 0.44);
      washGrad.addColorStop(0, isDarkTone ? 'rgba(180,205,235,0.10)' : 'rgba(255,255,255,0.14)');
      washGrad.addColorStop(0.65, 'rgba(0,0,0,0)');
      washGrad.addColorStop(1, 'rgba(8,10,16,0.22)');
      bf.fillStyle = washGrad;
      bf.fillRect(0, 0, w, h);
    }

    // Sculpted side-seam wrap ambient occlusion + chest/back drape luminance
    const shadeGrad = bf.createLinearGradient(0, 0, w, 0);
    if (isDarkTone) {
      shadeGrad.addColorStop(0, 'rgba(0,0,0,0.34)');
      shadeGrad.addColorStop(0.2, 'rgba(0,0,0,0.08)');
      shadeGrad.addColorStop(0.5, 'rgba(255,255,255,0.05)');
      shadeGrad.addColorStop(0.8, 'rgba(0,0,0,0.08)');
      shadeGrad.addColorStop(1, 'rgba(0,0,0,0.34)');
    } else {
      shadeGrad.addColorStop(0, 'rgba(22,20,16,0.12)');
      shadeGrad.addColorStop(0.2, 'rgba(22,20,16,0.03)');
      shadeGrad.addColorStop(0.5, 'rgba(255,255,255,0.05)');
      shadeGrad.addColorStop(0.8, 'rgba(22,20,16,0.03)');
      shadeGrad.addColorStop(1, 'rgba(22,20,16,0.12)');
    }
    bf.fillStyle = shadeGrad;
    bf.fillRect(0, 0, w, h);

    // Natural gravity hem folds
    for (let i = -2; i <= 2; i++) {
      const px = w * (0.5 + i * 0.16);
      const foldGrad = bf.createRadialGradient(px, h * 0.96, 8, px, h * 0.85, w * 0.14);
      const foldTint = isDarkTone ? 'rgba(0,0,0,0.14)' : 'rgba(22,20,16,0.055)';
      foldGrad.addColorStop(0, foldTint);
      foldGrad.addColorStop(1, 'rgba(0,0,0,0)');
      bf.fillStyle = foldGrad;
      bf.fillRect(0, h * 0.55, w, h * 0.45);
    }

    // Subtle mid-drape crease & shoulder-drop shading
    const vertGrad = bf.createLinearGradient(0, 0, 0, h);
    vertGrad.addColorStop(
      0,
      isDarkTone ? 'rgba(255,255,255,0.035)' : 'rgba(255,255,255,0.04)',
    );
    vertGrad.addColorStop(0.72, 'rgba(0,0,0,0)');
    vertGrad.addColorStop(
      1,
      isDarkTone ? 'rgba(0,0,0,0.24)' : 'rgba(24,22,18,0.08)',
    );
    bf.fillStyle = vertGrad;
    bf.fillRect(0, 0, w, h);

    // Composite real ghost-mannequin studio photograph folds, weave, and shadow relief
    if (photoPatch) {
      bf.save();
      bf.globalCompositeOperation = 'soft-light';
      bf.globalAlpha = isDarkTone ? 0.62 : 0.48;
      bf.drawImage(photoPatch, 0, 0, w, h);
      bf.restore();

      bf.save();
      bf.globalCompositeOperation = 'overlay';
      bf.globalAlpha =
        surfaceMode === 'ripstop'
          ? 0.28
          : isDarkTone
            ? 0.22
            : 0.16;
      bf.drawImage(photoPatch, 0, 0, w, h);
      bf.restore();
    }

    // Tile fine high-frequency textile micro-grain weave across the fabric surface
    const weavePattern = this.buildWeavePattern(isDarkTone, surfaceMode);
    if (weavePattern) {
      bf.save();
      bf.fillStyle = weavePattern;
      bf.fillRect(0, 0, w, h);
      bf.restore();
    }
  }

  private getOrBuildLayerSprite(
    clothColor: GarmentColor,
    placed: PlacedDesign,
    isDarkSurface: boolean,
  ): CachedLayerSprite | null {
    const design = GRAPHIC_DESIGNS.find((d) => d.id === placed.designId);
    if (!design) return null;

    // Default removeBg to true everywhere so zero square boxes appear on garments/items
    const removeBg = placed.removeBg !== false;
    const bgMode = placed.bgMode ?? 'edge';
    const bgTolerance = placed.bgTolerance ?? 42;
    const finish = design.finish ?? 'embossed';
    const spriteKey = `${design.id}|${clothColor}|${isDarkSurface ? 'd' : 'l'}|${finish}|${removeBg ? 1 : 0}|${bgMode}|${bgTolerance}|${design.imageSrc ? design.imageSrc.length : 0}`;

    const cached = this.spriteCache.get(spriteKey);
    if (cached) {
      return cached;
    }

    if (this.spriteCache.size >= MAX_SPRITE_CACHE) {
      const oldestKey = this.spriteCache.keys().next().value;
      if (oldestKey) this.spriteCache.delete(oldestKey);
    }

    const ds = 640;
    const designCanvas = document.createElement('canvas');
    designCanvas.width = ds;
    designCanvas.height = ds;
    const octx = designCanvas.getContext('2d');
    if (!octx) return null;

    octx.clearRect(0, 0, ds, ds);
    design.render(octx, ds, clothColor);

    if (removeBg) {
      removeImageBackgroundOnCanvas(octx, ds, {
        mode: bgMode,
        tolerance: bgTolerance,
      });
    }

    if (finish === 'satin') {
      octx.save();
      octx.globalCompositeOperation = 'destination-out';
      octx.fillStyle = 'rgba(0, 0, 0, 0.08)';
      for (let y = 0; y < ds; y += 4) {
        octx.fillRect(0, y, ds, 1);
      }
      octx.restore();
    } else if (finish !== 'metallic') {
      // Subtle screenprint textile thread integration (0.045 alpha micro-tooth)
      octx.save();
      octx.globalCompositeOperation = 'destination-out';
      octx.fillStyle = 'rgba(0, 0, 0, 0.045)';
      for (let y = 0; y < ds; y += 6) {
        for (let x = 0; x < ds; x += 6) {
          if (((x * 13 + y * 29) & 7) === 0) {
            octx.fillRect(x, y, 2, 2);
          }
        }
      }
      octx.restore();
    }

    const ms = 320;
    const roughMask = document.createElement('canvas');
    roughMask.width = ms;
    roughMask.height = ms;
    const rmCtx = roughMask.getContext('2d');

    const bumpMask = document.createElement('canvas');
    bumpMask.width = ms;
    bumpMask.height = ms;
    const bmCtx = bumpMask.getContext('2d');

    if (!rmCtx || !bmCtx) return null;

    const inkRoughByte = finish === 'metallic' ? 42 : finish === 'embossed' ? 92 : 144;
    const inkBumpByte = finish === 'embossed' ? 242 : finish === 'metallic' ? 222 : 186;

    rmCtx.clearRect(0, 0, ms, ms);
    rmCtx.drawImage(designCanvas, 0, 0, ms, ms);

    const imgData = rmCtx.getImageData(0, 0, ms, ms);
    const d = imgData.data;

    for (let i = 0; i < d.length; i += 4) {
      const a = d[i + 3] / 255;
      if (a < 0.05) {
        d[i + 3] = 0;
        continue;
      }
      const lum = (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) / 255;
      const inkStrength = isDarkSurface
        ? Math.min(1, Math.max(0, (lum - 0.12) * 1.45) * a)
        : Math.min(1, Math.max(0, (0.91 - lum) * 1.65) * a);

      d[i] = 255;
      d[i + 1] = 255;
      d[i + 2] = 255;
      d[i + 3] = Math.round(inkStrength * 255);
    }

    rmCtx.putImageData(imgData, 0, 0);
    bmCtx.clearRect(0, 0, ms, ms);
    bmCtx.drawImage(roughMask, 0, 0);

    rmCtx.globalCompositeOperation = 'source-in';
    rmCtx.fillStyle = `rgb(${inkRoughByte},${inkRoughByte},${inkRoughByte})`;
    rmCtx.fillRect(0, 0, ms, ms);
    rmCtx.globalCompositeOperation = 'source-over';

    bmCtx.globalCompositeOperation = 'source-in';
    bmCtx.fillStyle = `rgb(${inkBumpByte},${inkBumpByte},${inkBumpByte})`;
    bmCtx.fillRect(0, 0, ms, ms);
    bmCtx.globalCompositeOperation = 'source-over';

    const sprite = {
      designCanvas,
      roughMask,
      bumpMask,
      isMetallic: finish === 'metallic',
    };
    this.spriteCache.set(spriteKey, sprite);
    return sprite;
  }

  public update(
    clothColor: GarmentColor,
    placedOrLayers: PlacedDesign | PlacedDesign[] | null,
    surfaceOrLeather: boolean | PrintSurfaceMode = 'cotton',
    baseHexOverride?: string,
    printTechniqueId?: PrintTechniqueId,
    photoContext?: SidePhotoContext,
  ): void {
    const layers = Array.isArray(placedOrLayers)
      ? placedOrLayers
      : placedOrLayers
        ? [placedOrLayers]
        : [];
    const surfaceMode: PrintSurfaceMode =
      typeof surfaceOrLeather === 'boolean'
        ? surfaceOrLeather
          ? 'leather'
          : 'cotton'
        : surfaceOrLeather;
    const technique = printTechniqueId ? getPrintTechnique(printTechniqueId) : undefined;
    const photoPatch =
      photoContext && surfaceMode !== 'glass' && surfaceMode !== 'metal' && surfaceMode !== 'ceramic'
        ? getFrontBackPhotoFabricCanvas(photoContext.garment, photoContext.side, surfaceMode, 512)
        : null;

    this.lastArgs = { clothColor, layers, surfaceMode, baseHexOverride, printTechniqueId, photoContext };

    const sig =
      `${clothColor}|${surfaceMode}|${baseHexOverride || ''}|${technique?.id || 'dtg'}|${photoContext ? `${photoContext.garment}:${photoContext.side}:${photoPatch ? 1 : 0}` : 'np'}|` +
      (layers.length === 0
        ? 'none'
        : layers
            .map(
              (l) =>
                `${l.id}:${l.designId}:${l.x}:${l.y}:${l.scale}:${l.rotation}:${typeof l.opacity === 'number' ? l.opacity.toFixed(2) : '1'}:${l.removeBg !== false ? 1 : 0}:${l.bgMode ?? 'edge'}:${l.bgTolerance ?? 42}:${l.visible !== false ? 1 : 0}`,
            )
            .join(';'));

    if (sig === this.lastRenderSignature) return;
    this.lastRenderSignature = sig;

    const { ctx, canvas, rCtx, bCtx, roughnessCanvas, bumpCanvas } = this;
    const w = canvas.width;
    const h = canvas.height;
    const rw = roughnessCanvas.width;
    const rh = roughnessCanvas.height;

    if (surfaceMode === 'glass') {
      ctx.clearRect(0, 0, w, h);
    } else {
      this.ensureBaseSurface(clothColor, surfaceMode, baseHexOverride, photoContext);
      ctx.drawImage(this.baseFabricCanvas, 0, 0);
    }

    const baseRoughByte =
      surfaceMode === 'glass'
        ? 22
        : surfaceMode === 'metal'
          ? 56
          : surfaceMode === 'ceramic'
            ? 74
            : surfaceMode === 'polycarbonate'
              ? 144
              : surfaceMode === 'leather'
                ? 122
                : surfaceMode === 'ripstop'
                  ? 146
                  : surfaceMode === 'poly_drape'
                    ? 188
                    : surfaceMode === 'poplin'
                      ? 198
                      : surfaceMode === 'pique'
                        ? 218
                        : surfaceMode === 'denim' || surfaceMode === 'twill_cargo'
                          ? 226
                          : surfaceMode === 'wool' || surfaceMode === 'fleece' || surfaceMode === 'knit_rib'
                            ? 244
                            : 228;

    rCtx.fillStyle = `rgb(${baseRoughByte},${baseRoughByte},${baseRoughByte})`;
    rCtx.fillRect(0, 0, rw, rh);

    bCtx.fillStyle = 'rgb(96,96,96)';
    bCtx.fillRect(0, 0, bumpCanvas.width, bumpCanvas.height);
    if (photoPatch) {
      bCtx.save();
      bCtx.globalAlpha = surfaceMode === 'leather' || surfaceMode === 'ripstop' ? 0.5 : 0.34;
      bCtx.drawImage(photoPatch, 0, 0, bumpCanvas.width, bumpCanvas.height);
      bCtx.restore();
    }

    let isDarkSurface = clothColor === 'black';
    if (baseHexOverride) {
      const hexNorm = baseHexOverride.replace('#', '');
      if (hexNorm.length === 6) {
        const rr = parseInt(hexNorm.slice(0, 2), 16);
        const gg = parseInt(hexNorm.slice(2, 4), 16);
        const bb = parseInt(hexNorm.slice(4, 6), 16);
        isDarkSurface = (0.299 * rr + 0.587 * gg + 0.114 * bb) < 145;
      }
    }

    let renderedLayerCount = 0;
    for (let i = 0; i < layers.length; i++) {
      const placed = layers[i];
      if (placed.visible === false) continue;
      const sprite = this.getOrBuildLayerSprite(clothColor, placed, isDarkSurface);
      if (!sprite) continue;
      renderedLayerCount += 1;

      const cx = w * 0.5 + placed.x * (w * 0.28);
      const cy = h * 0.5 - placed.y * (h * 0.28);
      const drawSize = w * 0.36 * placed.scale;
      const rad = (placed.rotation * Math.PI) / 180;
      const layerOpacity =
        typeof placed.opacity === 'number'
          ? Math.max(0.1, Math.min(1, placed.opacity))
          : 1;

      ctx.save();
      ctx.globalAlpha = layerOpacity;
      ctx.translate(cx, cy);
      ctx.rotate(rad);
      if (technique?.surface.raisedEdge || technique?.surface.domedRelief) {
        ctx.shadowColor = 'rgba(0,0,0,0.42)';
        ctx.shadowBlur = technique.surface.domedRelief ? 9 : 4;
        ctx.shadowOffsetY = technique.surface.domedRelief ? 3 : 1.5;
      }
      ctx.drawImage(sprite.designCanvas, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
      if (technique?.surface.stitchHatch) {
        // Subtle directional satin-stitch sheen hatching over embroidery graphics
        ctx.shadowColor = 'transparent';
        ctx.globalCompositeOperation = 'source-atop';
        ctx.strokeStyle = isDarkSurface ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.14)';
        ctx.lineWidth = Math.max(1, drawSize * 0.006);
        const step = Math.max(5, drawSize * 0.022);
        for (let sx = -drawSize; sx < drawSize; sx += step) {
          ctx.beginPath();
          ctx.moveTo(sx, -drawSize * 0.5);
          ctx.lineTo(sx + drawSize * 0.35, drawSize * 0.5);
          ctx.stroke();
        }
      }
      ctx.restore();

      const rx = (cx / w) * rw;
      const ry = (cy / h) * rh;
      const rDraw = (drawSize / w) * rw;

      rCtx.save();
      rCtx.globalAlpha = layerOpacity;
      rCtx.translate(rx, ry);
      rCtx.rotate(rad);
      rCtx.drawImage(sprite.roughMask, -rDraw / 2, -rDraw / 2, rDraw, rDraw);
      if (technique) {
        rCtx.globalCompositeOperation = 'source-atop';
        const rb = Math.max(16, Math.min(250, technique.surface.roughnessByte));
        rCtx.fillStyle = `rgb(${rb},${rb},${rb})`;
        rCtx.fillRect(-rDraw / 2, -rDraw / 2, rDraw, rDraw);
      }
      rCtx.restore();

      bCtx.save();
      bCtx.globalAlpha = layerOpacity;
      bCtx.translate(rx, ry);
      bCtx.rotate(rad);
      bCtx.drawImage(sprite.bumpMask, -rDraw / 2, -rDraw / 2, rDraw, rDraw);
      if (technique && technique.surface.bumpByte > 140) {
        bCtx.globalCompositeOperation = 'source-atop';
        const bb = Math.max(120, Math.min(255, technique.surface.bumpByte));
        bCtx.fillStyle = `rgb(${bb},${bb},${bb})`;
        bCtx.fillRect(-rDraw / 2, -rDraw / 2, rDraw, rDraw);
      }
      bCtx.restore();
    }

    // Softly conform printed artwork into fabric weave & fold shading without washing out dark-garment inks
    if (renderedLayerCount > 0 && surfaceMode !== 'glass' && surfaceMode !== 'metal') {
      const weaveBlendScale = technique ? technique.surface.fiberBlendAlpha / 0.24 : 1;
      const weavePattern = this.buildWeavePattern(isDarkSurface, surfaceMode);
      if (weavePattern && weaveBlendScale > 0.05) {
        ctx.save();
        ctx.globalCompositeOperation = 'multiply';
        ctx.globalAlpha =
          Math.min(
            0.34,
            (surfaceMode === 'ripstop' || surfaceMode === 'leather'
              ? 0.08
              : surfaceMode === 'poplin' || surfaceMode === 'poly_drape'
                ? 0.14
                : isDarkSurface
                  ? 0.14
                  : 0.24) * weaveBlendScale,
          );
        ctx.fillStyle = weavePattern;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      }

      if (weaveBlendScale > 0.05) {
        ctx.save();
        ctx.globalCompositeOperation = 'multiply';
        ctx.globalAlpha = Math.min(
          0.26,
          (surfaceMode === 'ripstop' || surfaceMode === 'leather'
            ? 0.06
            : isDarkSurface
              ? 0.1
              : surfaceMode === 'poplin' || surfaceMode === 'poly_drape'
                ? 0.12
                : 0.2) * weaveBlendScale,
        );
        ctx.drawImage(this.baseFabricCanvas, 0, 0);
        ctx.restore();
      }
    }

    this.texture.needsUpdate = true;
    this.roughnessTexture.needsUpdate = true;
    this.bumpTexture.needsUpdate = true;
  }

  public dispose(): void {
    this.unsubscribeImg();
    this.unsubscribePhotos();
    this.spriteCache.clear();
    this.texture.dispose();
    this.roughnessTexture.dispose();
    this.bumpTexture.dispose();
  }
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [198, 146, 108];
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/**
 * Generates an equirectangular 1024x512 skin/hair UV map + bump relief map for the 3D human head.
 * Adds sub-dermal cheek/nose/ear warmth, micro-pore texture, anatomical eye iris & eyelid shading,
 * vermilion lip tone, and tapered hairline feathering. Uploaded photos still convert cleanly into
 * pure architectural sketch strokes drawn directly onto skinToneHex.
 */
export class SculptedHeadTextureController {
  public readonly canvas: HTMLCanvasElement;
  public readonly texture: THREE.CanvasTexture;
  public readonly bumpCanvas: HTMLCanvasElement;
  public readonly bumpTexture: THREE.CanvasTexture;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly bCtx: CanvasRenderingContext2D;
  private loadedPhotoSrc: string | null = null;
  private loadedPhotoImg: HTMLImageElement | null = null;
  private onUpdated?: () => void;

  constructor(onUpdated?: () => void) {
    this.onUpdated = onUpdated;
    this.canvas = document.createElement('canvas');
    this.canvas.width = 1024;
    this.canvas.height = 512;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('Head 2D canvas unavailable');
    this.ctx = ctx;

    this.bumpCanvas = document.createElement('canvas');
    this.bumpCanvas.width = 1024;
    this.bumpCanvas.height = 512;
    const bCtx = this.bumpCanvas.getContext('2d');
    if (!bCtx) throw new Error('Head bump canvas unavailable');
    this.bCtx = bCtx;

    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 4;

    this.bumpTexture = new THREE.CanvasTexture(this.bumpCanvas);
    this.bumpTexture.anisotropy = 4;
  }

  public update(
    skinToneHex: string,
    facePhotoDataUrl: string | null,
    landmarks: FaceLandmarks | null,
    sketchStyle: FaceSketchStyle = 'pencil',
  ): void {
    const { ctx, canvas, bCtx, bumpCanvas } = this;
    const w = canvas.width;
    const h = canvas.height;
    const [sr, sg, sb] = hexToRgb(skinToneHex);

    // 1) Base skin tone + sculpted plane luminance & sub-dermal blood flow zones
    ctx.fillStyle = skinToneHex;
    ctx.fillRect(0, 0, w, h);

    bCtx.fillStyle = 'rgb(128,128,128)';
    bCtx.fillRect(0, 0, bumpCanvas.width, bumpCanvas.height);

    // Soft specular T-zone highlight (forehead, nasal bridge, chin)
    const faceGlow = ctx.createRadialGradient(w * 0.5, h * 0.49, 18, w * 0.5, h * 0.49, w * 0.21);
    faceGlow.addColorStop(
      0,
      `rgba(${Math.min(255, sr + 16)}, ${Math.min(255, sg + 13)}, ${Math.min(255, sb + 10)}, 0.44)`,
    );
    faceGlow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = faceGlow;
    ctx.fillRect(0, 0, w, h);

    // Warm sub-dermal hemoglobin blush across cheeks & nasal bridge
    const blushR = Math.min(255, Math.round(sr + 28));
    const blushG = Math.max(0, Math.round(sg - 6));
    const blushB = Math.max(0, Math.round(sb - 10));
    [
      { x: 0.415, y: 0.545, r: 0.055, a: 0.24 },
      { x: 0.585, y: 0.545, r: 0.055, a: 0.24 },
      { x: 0.5, y: 0.54, r: 0.028, a: 0.16 },
    ].forEach((zone) => {
      const g = ctx.createRadialGradient(w * zone.x, h * zone.y, 2, w * zone.x, h * zone.y, w * zone.r);
      g.addColorStop(0, `rgba(${blushR}, ${blushG}, ${blushB}, ${zone.a})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    });

    // Subtle orbital eye-socket & temple contouring
    [0.448, 0.552].forEach((ex) => {
      const socket = ctx.createRadialGradient(w * ex, h * 0.468, 4, w * ex, h * 0.468, 36);
      socket.addColorStop(0, 'rgba(24, 14, 10, 0.16)');
      socket.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = socket;
      ctx.fillRect(0, 0, w, h);
    });

    // Under-chin & jawline sculpted ambient occlusion
    const chinAo = ctx.createLinearGradient(0, h * 0.71, 0, h);
    chinAo.addColorStop(0, 'rgba(0,0,0,0)');
    chinAo.addColorStop(1, 'rgba(18, 9, 7, 0.32)');
    ctx.fillStyle = chinAo;
    ctx.fillRect(0, h * 0.71, w, h * 0.29);

    // Subtle organic dermal pore stipple across skin UV so surface reads lifelike
    ctx.save();
    for (let i = 0; i < 650; i++) {
      const px = ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1;
      const py = ((Math.sin(i * 78.233) * 29421.17) % 1 + 1) % 1;
      if (py < 0.22 || py > 0.85) continue;
      const x = px * w;
      const y = py * h;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(20, 10, 8, 0.032)' : 'rgba(255, 244, 234, 0.025)';
      ctx.fillRect(x, y, 2, 2);
      bCtx.fillStyle = i % 2 === 0 ? 'rgba(116,116,116,0.45)' : 'rgba(138,138,138,0.45)';
      bCtx.fillRect(x, y, 2, 2);
    }
    ctx.restore();

    // Stroke pigment harmonizes naturally with light or deep skin tones
    const skinLum = (sr * 0.299 + sg * 0.587 + sb * 0.114) / 255;
    const strokeR = Math.max(12, Math.round(sr * (skinLum > 0.45 ? 0.18 : 0.08)));
    const strokeG = Math.max(10, Math.round(sg * (skinLum > 0.45 ? 0.16 : 0.08)));
    const strokeB = Math.max(10, Math.round(sb * (skinLum > 0.45 ? 0.16 : 0.08)));

    const hairColor = landmarks?.hairToneHex || '#1B1918';
    const [hr, hg, hb] = hexToRgb(hairColor);

    // Realistic default sculpted face features when no face scan photo is loaded
    if (!facePhotoDataUrl) {
      // Feathered natural eyebrows with individual angled hair strokes
      ctx.save();
      ([-1, 1] as const).forEach((side) => {
        const cx = w * (0.5 + side * 0.05);
        for (let s = 0; s < 22; s++) {
          const t = s / 21;
          const bx = cx + side * (-24 + t * 48);
          const arch = Math.sin(t * Math.PI) * 5.5;
          const by = h * 0.422 - arch;
          ctx.strokeStyle = `rgba(${hr}, ${hg}, ${hb}, ${0.52 + Math.sin(t * Math.PI) * 0.22})`;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(bx, by + 2.5);
          ctx.lineTo(bx + side * 4.5, by - 3.5);
          ctx.stroke();
        }
      });
      ctx.restore();

      // Lifelike multi-layered eyes (soft sclera, radial iris, limbal ring, pupil, octabox catchlight, upper lid crease)
      [0.45, 0.55].forEach((ex, eyeIdx) => {
        const cx = w * ex;
        const cy = h * 0.466;
        const side = eyeIdx === 0 ? -1 : 1;

        // Sclera almond shape with soft corner shading
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(cx - 14, cy + 0.5);
        ctx.quadraticCurveTo(cx, cy - 8.5, cx + 14, cy + 0.5);
        ctx.quadraticCurveTo(cx, cy + 6.5, cx - 14, cy + 0.5);
        ctx.closePath();
        const scleraGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, 15);
        scleraGrad.addColorStop(0, '#EFECE6');
        scleraGrad.addColorStop(0.75, '#DED8CE');
        scleraGrad.addColorStop(1, '#B3A499');
        ctx.fillStyle = scleraGrad;
        ctx.fill();
        ctx.clip();

        // Iris + dark limbal outer ring
        const irisR = 5.4;
        const irisGrad = ctx.createRadialGradient(cx, cy, 1.5, cx, cy, irisR);
        irisGrad.addColorStop(0, '#1D1815');
        irisGrad.addColorStop(0.45, '#594233');
        irisGrad.addColorStop(0.84, '#3A2A21');
        irisGrad.addColorStop(1, '#1A1310');
        ctx.fillStyle = irisGrad;
        ctx.beginPath();
        ctx.arc(cx, cy, irisR, 0, Math.PI * 2);
        ctx.fill();

        // Pupil + softbox catchlight
        ctx.fillStyle = '#0D0C0C';
        ctx.beginPath();
        ctx.arc(cx, cy, 2.3, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
        ctx.beginPath();
        ctx.arc(cx - 1.5, cy - 1.6, 1.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Upper lash line & soft eyelid crease
        ctx.strokeStyle = `rgba(${strokeR}, ${strokeG}, ${strokeB}, 0.78)`;
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - 14.5, cy + 0.6);
        ctx.quadraticCurveTo(cx, cy - 8.8, cx + 14.5, cy + 0.6);
        ctx.stroke();

        ctx.strokeStyle = `rgba(${strokeR}, ${strokeG}, ${strokeB}, 0.36)`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(cx - 13, cy - 5.2);
        ctx.quadraticCurveTo(cx + side * 1, cy - 11.5, cx + 13, cy - 4.8);
        ctx.stroke();

        // Subtle sculpted eyelid relief in bump map
        bCtx.strokeStyle = 'rgba(164,164,164,0.6)';
        bCtx.lineWidth = 3;
        bCtx.beginPath();
        bCtx.moveTo(cx - 14, cy - 4);
        bCtx.quadraticCurveTo(cx, cy - 10, cx + 14, cy - 4);
        bCtx.stroke();
      });

      // Nose bridge highlight, subtle nostrils, and philtrum
      ctx.fillStyle = 'rgba(255, 248, 242, 0.14)';
      ctx.beginPath();
      ctx.ellipse(w * 0.5, h * 0.525, 4.5, 22, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `rgba(${strokeR}, ${strokeG}, ${strokeB}, 0.34)`;
      ctx.beginPath();
      ctx.ellipse(w * 0.489, h * 0.578, 4.2, 2.2, -0.25, 0, Math.PI * 2);
      ctx.ellipse(w * 0.511, h * 0.578, 4.2, 2.2, 0.25, 0, Math.PI * 2);
      ctx.fill();

      // Natural sculpted lips (upper Cupid's bow + warm vermilion tint + lower lip specular highlight)
      const lipR = Math.round(sr * 0.72 + 54);
      const lipG = Math.round(sg * 0.54 + 28);
      const lipB = Math.round(sb * 0.56 + 28);

      ctx.fillStyle = `rgba(${lipR}, ${lipG}, ${lipB}, 0.76)`;
      ctx.beginPath();
      ctx.moveTo(w * 0.474, h * 0.634);
      ctx.quadraticCurveTo(w * 0.491, h * 0.622, w * 0.5, h * 0.626);
      ctx.quadraticCurveTo(w * 0.509, h * 0.622, w * 0.526, h * 0.634);
      ctx.quadraticCurveTo(w * 0.5, h * 0.654, w * 0.474, h * 0.634);
      ctx.fill();

      ctx.strokeStyle = `rgba(${strokeR}, ${strokeG}, ${strokeB}, 0.58)`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(w * 0.475, h * 0.634);
      ctx.quadraticCurveTo(w * 0.5, h * 0.639, w * 0.525, h * 0.634);
      ctx.stroke();

      ctx.fillStyle = 'rgba(255, 236, 232, 0.22)';
      ctx.beginPath();
      ctx.ellipse(w * 0.5, h * 0.642, 9, 2.4, 0, 0, Math.PI * 2);
      ctx.fill();

      bCtx.fillStyle = 'rgba(156,156,156,0.55)';
      bCtx.beginPath();
      bCtx.ellipse(w * 0.5, h * 0.636, 26, 9, 0, 0, Math.PI * 2);
      bCtx.fill();
    }

    // 2) Pure Edge/Contour Sketch Extraction onto 3D Head Skin (NEVER pastes raw photo!)
    if (facePhotoDataUrl) {
      if (this.loadedPhotoSrc !== facePhotoDataUrl) {
        this.loadedPhotoSrc = facePhotoDataUrl;
        this.loadedPhotoImg = null;
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          this.loadedPhotoImg = img;
          this.update(skinToneHex, facePhotoDataUrl, landmarks, sketchStyle);
          this.onUpdated?.();
        };
        img.src = facePhotoDataUrl;
      }

      if (this.loadedPhotoImg) {
        const img = this.loadedPhotoImg;
        const iw = Math.max(1, img.naturalWidth);
        const ih = Math.max(1, img.naturalHeight);

        const lEye = landmarks?.leftEye ?? [0.4, 0.42];
        const rEye = landmarks?.rightEye ?? [0.6, 0.42];
        const mouth = landmarks?.mouthCenter ?? [0.5, 0.66];
        const eyeDist = Math.max(0.12, Math.hypot(rEye[0] - lEye[0], rEye[1] - lEye[1]));
        const eyeTilt = Math.atan2(rEye[1] - lEye[1], rEye[0] - lEye[0]);
        const faceCenterX = ((lEye[0] + rEye[0]) * 0.5) * iw;
        const faceCenterY = ((lEye[1] + rEye[1]) * 0.36 + mouth[1] * 0.64 - 0.04) * ih;

        const cropSide = Math.max(64, eyeDist * iw * 3.05);
        const sw = 256;
        const sh = 256;
        const workCanvas = document.createElement('canvas');
        workCanvas.width = sw;
        workCanvas.height = sh;
        const wCtx = workCanvas.getContext('2d');

        if (wCtx) {
          wCtx.fillStyle = '#808080';
          wCtx.fillRect(0, 0, sw, sh);
          wCtx.save();
          wCtx.translate(sw * 0.5, sh * 0.5);
          wCtx.rotate(-eyeTilt);
          const scale = sw / cropSide;
          wCtx.scale(scale, scale);
          wCtx.drawImage(img, -faceCenterX, -faceCenterY);
          wCtx.restore();

          const srcData = wCtx.getImageData(0, 0, sw, sh);
          const sd = srcData.data;
          const lum = new Float32Array(sw * sh);
          for (let i = 0; i < sw * sh; i++) {
            lum[i] =
              0.299 * sd[i * 4] +
              0.587 * sd[i * 4 + 1] +
              0.114 * sd[i * 4 + 2];
          }

          const blurSmall = new Float32Array(sw * sh);
          const blurWide = new Float32Array(sw * sh);
          for (let y = 1; y < sh - 1; y++) {
            for (let x = 1; x < sw - 1; x++) {
              const idx = y * sw + x;
              blurSmall[idx] =
                (lum[idx - sw - 1] +
                  lum[idx - sw] * 2 +
                  lum[idx - sw + 1] +
                  lum[idx - 1] * 2 +
                  lum[idx] * 4 +
                  lum[idx + 1] * 2 +
                  lum[idx + sw - 1] +
                  lum[idx + sw] * 2 +
                  lum[idx + sw + 1]) /
                16;
            }
          }

          for (let y = 2; y < sh - 2; y++) {
            for (let x = 2; x < sw - 2; x++) {
              const idx = y * sw + x;
              let acc = 0;
              for (let ky = -2; ky <= 2; ky++) {
                for (let kx = -2; kx <= 2; kx++) {
                  acc += blurSmall[(y + ky) * sw + (x + kx)];
                }
              }
              blurWide[idx] = acc / 25;
            }
          }

          const sketchCanvas = document.createElement('canvas');
          sketchCanvas.width = sw;
          sketchCanvas.height = sh;
          const sCtx = sketchCanvas.getContext('2d');

          const bumpSubCanvas = document.createElement('canvas');
          bumpSubCanvas.width = sw;
          bumpSubCanvas.height = sh;
          const bsCtx = bumpSubCanvas.getContext('2d');

          if (sCtx && bsCtx) {
            const outImg = sCtx.createImageData(sw, sh);
            const od = outImg.data;
            const bumpImg = bsCtx.createImageData(sw, sh);
            const bd = bumpImg.data;

            const isInk = sketchStyle === 'ink';
            const isCharcoal = sketchStyle === 'charcoal';
            const threshold = isInk ? 36 : isCharcoal ? 22 : 26;
            const contrastGain = isInk ? 2.4 : isCharcoal ? 1.85 : 1.55;

            for (let y = 2; y < sh - 2; y++) {
              for (let x = 2; x < sw - 2; x++) {
                const idx = y * sw + x;
                const nx = (x / sw - 0.5) * 2;
                const ny = (y / sh - 0.5) * 2;
                const ellipDist = Math.hypot(nx / 0.82, ny / 0.92);

                const p = idx * 4;
                if (ellipDist >= 1.0) {
                  od[p + 3] = 0;
                  bd[p] = 128;
                  bd[p + 1] = 128;
                  bd[p + 2] = 128;
                  bd[p + 3] = 0;
                  continue;
                }

                const gx =
                  -blurSmall[idx - sw - 1] +
                  blurSmall[idx - sw + 1] -
                  2 * blurSmall[idx - 1] +
                  2 * blurSmall[idx + 1] -
                  blurSmall[idx + sw - 1] +
                  blurSmall[idx + sw + 1];
                const gy =
                  -blurSmall[idx - sw - 1] -
                  2 * blurSmall[idx - sw] -
                  blurSmall[idx - sw + 1] +
                  blurSmall[idx + sw - 1] +
                  2 * blurSmall[idx + sw] +
                  blurSmall[idx + sw + 1];

                const gradMag = Math.hypot(gx, gy) * 0.25;
                const valley = Math.max(0, blurWide[idx] - blurSmall[idx]) * 3.1;
                const combinedEdge = Math.max(gradMag, valley);

                const shadowHatch =
                  isCharcoal && blurWide[idx] < 105
                    ? ((105 - blurWide[idx]) / 105) *
                      (0.24 + 0.1 * Math.sin((x + y) * 0.9))
                    : 0;

                const radialFade = THREE.MathUtils.clamp((1 - ellipDist) / 0.34, 0, 1);
                const lineStrength = THREE.MathUtils.clamp(
                  (combinedEdge - threshold * 0.45) / 55,
                  0,
                  1,
                );
                const inkAlpha = THREE.MathUtils.clamp(
                  (Math.pow(lineStrength, 1.05) * contrastGain * 0.72 + shadowHatch) *
                    radialFade,
                  0,
                  isInk ? 0.92 : 0.86,
                );

                od[p] = strokeR;
                od[p + 1] = strokeG;
                od[p + 2] = strokeB;
                od[p + 3] = Math.round(inkAlpha * 255);

                const relief = Math.max(48, Math.round(128 - inkAlpha * 74));
                bd[p] = relief;
                bd[p + 1] = relief;
                bd[p + 2] = relief;
                bd[p + 3] = Math.round(radialFade * 255);
              }
            }

            sCtx.putImageData(outImg, 0, 0);
            bsCtx.putImageData(bumpImg, 0, 0);

            ctx.drawImage(sketchCanvas, w * 0.345, h * 0.235, w * 0.31, h * 0.53);
            bCtx.drawImage(bumpSubCanvas, w * 0.345, h * 0.235, w * 0.31, h * 0.53);
          }
        }
      }
    }

    // 3) Hairline & back scalp shading with feathered individual hair strands
    const crownGrad = ctx.createLinearGradient(0, 0, 0, h * 0.28);
    crownGrad.addColorStop(0, hairColor);
    crownGrad.addColorStop(0.66, `rgba(${hr}, ${hg}, ${hb}, 0.95)`);
    crownGrad.addColorStop(1, `rgba(${hr}, ${hg}, ${hb}, 0)`);
    ctx.fillStyle = crownGrad;
    ctx.fillRect(0, 0, w, h * 0.28);

    const leftHair = ctx.createLinearGradient(0, 0, w * 0.29, 0);
    leftHair.addColorStop(0, hairColor);
    leftHair.addColorStop(0.65, `rgba(${hr}, ${hg}, ${hb}, 0.88)`);
    leftHair.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = leftHair;
    ctx.fillRect(0, 0, w * 0.29, h * 0.68);

    const rightHair = ctx.createLinearGradient(w, 0, w * 0.71, 0);
    rightHair.addColorStop(0, hairColor);
    rightHair.addColorStop(0.65, `rgba(${hr}, ${hg}, ${hb}, 0.88)`);
    rightHair.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rightHair;
    ctx.fillRect(w * 0.71, 0, w * 0.29, h * 0.68);

    // Tapered temple & hairline hair-strand feathering
    ctx.save();
    for (let i = 0; i < 160; i++) {
      const fx = ((i / 159) * w);
      const jitter = Math.sin(i * 19.3) * 8;
      ctx.strokeStyle = `rgba(${hr}, ${hg}, ${hb}, 0.36)`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(fx, h * 0.20);
      ctx.lineTo(fx + jitter * 0.4, h * 0.29 + Math.abs(jitter));
      ctx.stroke();
    }
    ctx.restore();

    this.texture.needsUpdate = true;
    this.bumpTexture.needsUpdate = true;
  }

  public dispose(): void {
    this.texture.dispose();
    this.bumpTexture.dispose();
  }
}
