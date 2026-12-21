import * as THREE from 'three';
import {
  SIZE_SPECS,
  type DesignSide,
  type GarmentColor,
  type GarmentSize,
  type GarmentType,
} from '../types/studio';
import {
  createInnerLiningTexture,
  createVarsityRibTexture,
  TRIM_HEX,
} from './fabricTextures';
import { attachClothSwayShader, type ClothSwayUniforms } from './clothShader';
import { buildModelledGarment } from './modelledGarments';
import {
  buildExtendedGarmentModel,
  hasExtended3DBuilder,
} from './extendedGarmentBuilders';

export interface BuiltGarment {
  group: THREE.Group;
  torsoRigPivot?: THREE.Group;
  leftSleevePivot?: THREE.Group;
  rightSleevePivot?: THREE.Group;
  leftLegPivot?: THREE.Group;
  rightLegPivot?: THREE.Group;
  frontPrintMeshes: THREE.Mesh[];
  backPrintMeshes: THREE.Mesh[];
  leftSleevePrintMeshes: THREE.Mesh[];
  rightSleevePrintMeshes: THREE.Mesh[];
  dispose: () => void;
}

interface LoftProfile {
  y: number;
  rx: number;
  rz: number;
  zOffset?: number;
  foldAmp?: number;
  frontNeckDip?: number;
  backNeckRise?: number;
  shoulderDrop?: number;
  hemCurve?: number;
  bafflePuff?: number;
}

function createNeckLabelTexture(clothColor: GarmentColor): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Completely blank tonal woven neck tab (no brand logos or text)
    ctx.fillStyle = clothColor === 'black' ? '#181A20' : '#ECEAE4';
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = clothColor === 'black' ? '#2B2F3A' : '#D2CFC7';
    ctx.lineWidth = 4;
    ctx.setLineDash([10, 6]);
    ctx.strokeRect(12, 12, 232, 104);
    ctx.setLineDash([]);
    ctx.fillStyle = clothColor === 'black' ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.025)';
    for (let y = 20; y < 108; y += 6) {
      ctx.fillRect(20, y, 216, 2);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createFrontBackLoftPair(
  profiles: LoftProfile[],
  uvBounds: { halfW: number; yMin: number; yMax: number },
  frontMat: THREE.Material,
  backMat: THREE.Material,
  radialSegmentsPerSide = 44,
  pleatFrequency = 5,
  backDepthScale = 0.9,
  frontNeckExp = 1.55,
): { frontMesh: THREE.Mesh; backMesh: THREE.Mesh } {
  const buildHalf = (isFront: boolean): THREE.BufferGeometry => {
    const rows = profiles.length;
    const cols = radialSegmentsPerSide + 1;
    const positions = new Float32Array(rows * cols * 3);
    const uvs = new Float32Array(rows * cols * 2);
    const indices: number[] = [];

    for (let r = 0; r < rows; r++) {
      const prof = profiles[r];
      const fold = prof.foldAmp ?? 0;
      const zOff = prof.zOffset ?? 0;
      const frontDip = prof.frontNeckDip ?? 0;
      const backRise = prof.backNeckRise ?? 0;
      const shoulderDrop = prof.shoulderDrop ?? 0;
      const hemCurve = prof.hemCurve ?? 0;

      for (let c = 0; c < cols; c++) {
        const t = c / radialSegmentsPerSide;
        const angle = isFront
          ? -Math.PI * 0.5 + t * Math.PI
          : Math.PI * 0.5 + t * Math.PI;

        const sinA = Math.sin(angle);
        const cosA = Math.cos(angle);
        const centerFactor = Math.max(0, Math.abs(cosA));
        const sideFactor = Math.abs(sinA);

        const ripple =
          fold *
          (Math.sin(angle * pleatFrequency + r * 0.35) * 0.62 +
            Math.cos(angle * (pleatFrequency + 3) - r * 0.2) * 0.38) *
          (0.3 + 0.7 * centerFactor);

        const puffMod = prof.bafflePuff ?? 0;
        const depthScale = isFront ? 1.0 : backDepthScale;
        const x = sinA * (prof.rx + ripple + puffMod * 0.45);
        const z = cosA * (prof.rz * depthScale + ripple + puffMod) + zOff;

        let yOffset = 0;
        if (isFront && frontDip > 0) {
          yOffset -= frontDip * Math.pow(centerFactor, frontNeckExp);
        }
        if (!isFront && backRise > 0) {
          yOffset += backRise * Math.pow(centerFactor, 1.4);
        }
        if (shoulderDrop > 0) {
          yOffset -= shoulderDrop * Math.pow(sideFactor, 1.8);
        }
        if (hemCurve !== 0) {
          yOffset += hemCurve * (1 - Math.pow(centerFactor, 1.6));
        }

        const y = prof.y + yOffset;

        const vIdx = r * cols + c;
        positions[vIdx * 3] = x;
        positions[vIdx * 3 + 1] = y;
        positions[vIdx * 3 + 2] = z;

        const u = isFront
          ? x / (2 * uvBounds.halfW) + 0.5
          : -x / (2 * uvBounds.halfW) + 0.5;
        const v = (y - uvBounds.yMin) / (uvBounds.yMax - uvBounds.yMin);
        uvs[vIdx * 2] = THREE.MathUtils.clamp(u, 0.01, 0.99);
        uvs[vIdx * 2 + 1] = THREE.MathUtils.clamp(v, 0.01, 0.99);
      }
    }

    for (let r = 0; r < rows - 1; r++) {
      for (let c = 0; c < cols - 1; c++) {
        const a = r * cols + c;
        const b = a + 1;
        const d = (r + 1) * cols + c;
        const e = d + 1;
        indices.push(a, b, d);
        indices.push(b, e, d);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  };

  const frontMesh = new THREE.Mesh(buildHalf(true), frontMat);
  frontMesh.userData.printableSide = 'front' satisfies DesignSide;
  frontMesh.castShadow = true;
  frontMesh.receiveShadow = true;

  const backMesh = new THREE.Mesh(buildHalf(false), backMat);
  backMesh.userData.printableSide = 'back' satisfies DesignSide;
  backMesh.castShadow = true;
  backMesh.receiveShadow = true;

  return { frontMesh, backMesh };
}

function createSculptedTube(
  curvePoints: THREE.Vector3[],
  radii: { startRx: number; startRz: number; endRx: number; endRz: number },
  material: THREE.Material,
  tubularSegments = 20,
  radialSegments = 26,
  creaseAmp = 0.008,
  sleeveOutwardSide?: -1 | 1,
  baffleCount = 0,
): {
  mesh: THREE.Mesh;
  endFrame: {
    pos: THREE.Vector3;
    tangent: THREE.Vector3;
    normal: THREE.Vector3;
    binormal: THREE.Vector3;
  };
} {
  const curve = new THREE.CatmullRomCurve3(curvePoints);
  const frames = curve.computeFrenetFrames(tubularSegments, false);

  const rows = tubularSegments + 1;
  const cols = radialSegments + 1;
  const positions = new Float32Array(rows * cols * 3);
  const uvs = new Float32Array(rows * cols * 2);
  const indices: number[] = [];

  const P = new THREE.Vector3();
  const N = new THREE.Vector3();
  const B = new THREE.Vector3();
  const vPos = new THREE.Vector3();
  const radialOffset = new THREE.Vector3();

  for (let r = 0; r < rows; r++) {
    const t = r / tubularSegments;
    curve.getPointAt(t, P);
    N.copy(frames.normals[r]);
    B.copy(frames.binormals[r]);

    const baffleFade = Math.min(1, t * 4.2) * Math.min(1, (1 - t) * 5.0);
    const baffleBump =
      baffleCount > 0 ? Math.abs(Math.sin(t * Math.PI * baffleCount)) * 0.02 * baffleFade : 0;
    const rx = THREE.MathUtils.lerp(radii.startRx, radii.endRx, t) + baffleBump;
    const rz = THREE.MathUtils.lerp(radii.startRz, radii.endRz, t) + baffleBump;

    for (let c = 0; c < cols; c++) {
      const a = (c / radialSegments) * Math.PI * 2;
      const cosA = Math.cos(a);
      const sinA = Math.sin(a);
      const crease =
        Math.sin(t * Math.PI * 3.2) * Math.cos(a * 4) * creaseAmp * (0.35 + 0.65 * t);

      vPos
        .copy(P)
        .addScaledVector(N, cosA * (rx + crease))
        .addScaledVector(B, sinA * (rz + crease));

      const idx = r * cols + c;
      positions[idx * 3] = vPos.x;
      positions[idx * 3 + 1] = vPos.y;
      positions[idx * 3 + 2] = vPos.z;

      if (sleeveOutwardSide !== undefined) {
        // Align outer sleeve surface directly to planar canvas u=0.5, v=0.5..0.95 upright
        radialOffset.subVectors(vPos, P);
        const angleOut = Math.atan2(
          sleeveOutwardSide * radialOffset.z,
          sleeveOutwardSide * radialOffset.x,
        );
        // For outer hemisphere |angleOut| < PI/2, map linearly onto u = 0.05..0.95
        const rawU = 0.5 - (angleOut / (Math.PI * 0.65)) * 0.48;
        uvs[idx * 2] = THREE.MathUtils.clamp(rawU, 0.02, 0.98);
        uvs[idx * 2 + 1] = THREE.MathUtils.clamp(1 - t, 0.04, 0.96);
      } else {
        uvs[idx * 2] = c / radialSegments;
        uvs[idx * 2 + 1] = t;
      }
    }
  }

  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c;
      const b = a + 1;
      const d = (r + 1) * cols + c;
      const e = d + 1;
      indices.push(a, b, d);
      indices.push(b, e, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  const endPos = curve.getPointAt(1);
  const endTangent = curve.getTangentAt(1).normalize();
  return {
    mesh,
    endFrame: {
      pos: endPos,
      tangent: endTangent,
      normal: frames.normals[tubularSegments].clone(),
      binormal: frames.binormals[tubularSegments].clone(),
    },
  };
}

type TorsoGarmentType =
  | 'tshirt'
  | 'oversized_tshirt'
  | 'slim_tshirt'
  | 'crop_top'
  | 'tank_top'
  | 'football_jersey'
  | 'basketball_jersey'
  | 'soccer_jersey'
  | 'training_shirt'
  | 'compression_shirt'
  | 'polo'
  | 'longsleeve'
  | 'shirt'
  | 'dress_shirt'
  | 'flannel_shirt'
  | 'sweatshirt'
  | 'hoodie'
  | 'oversized_hoodie'
  | 'zip_hoodie'
  | 'jacket'
  | 'denim_jacket'
  | 'leather_jacket'
  | 'bomber_jacket'
  | 'windbreaker'
  | 'varsity_jacket'
  | 'puffer_jacket'
  | 'blazer'
  | 'raincoat'
  | 'vest'
  | 'sweater'
  | 'fleece'
  | 'cardigan'
  | 'overcoat';

function getTopTorsoProfiles(garment: TorsoGarmentType): LoftProfile[] {
  const scaleProfiles = (list: LoftProfile[]): LoftProfile[] => list;

  if (garment === 'crop_top') {
    return scaleProfiles([
      { y: -0.34, rx: 0.495, rz: 0.24, foldAmp: 0.012, hemCurve: 0.008 },
      { y: -0.14, rx: 0.505, rz: 0.25, foldAmp: 0.008 },
      { y: 0.08, rx: 0.53, rz: 0.265, zOffset: 0.01, foldAmp: 0.005 },
      { y: 0.32, rx: 0.545, rz: 0.265, zOffset: 0.012, foldAmp: 0.003 },
      { y: 0.52, rx: 0.53, rz: 0.23, foldAmp: 0.002, shoulderDrop: 0.036 },
      {
        y: 0.67,
        rx: 0.425,
        rz: 0.188,
        foldAmp: 0.001,
        frontNeckDip: 0.072,
        backNeckRise: 0.016,
        shoulderDrop: 0.046,
      },
      {
        y: 0.77,
        rx: 0.215,
        rz: 0.155,
        foldAmp: 0,
        frontNeckDip: 0.145,
        backNeckRise: 0.032,
        shoulderDrop: 0.022,
      },
    ]);
  }

  if (
    garment === 'shirt' ||
    garment === 'dress_shirt' ||
    garment === 'flannel_shirt'
  ) {
    // Crisp tailored dress/flannel shirt silhouette with subtle waist suppression & curved shirt-tail hem
    const flanMul = garment === 'flannel_shirt' ? 1.04 : 1.0;
    return scaleProfiles([
      { y: -0.92, rx: 0.565 * flanMul, rz: 0.275 * flanMul, foldAmp: 0.014, hemCurve: 0.042 },
      { y: -0.72, rx: 0.54 * flanMul, rz: 0.265 * flanMul, foldAmp: 0.012 },
      { y: -0.46, rx: 0.515 * flanMul, rz: 0.255 * flanMul, foldAmp: 0.009 },
      { y: -0.18, rx: 0.535 * flanMul, rz: 0.265 * flanMul, zOffset: 0.006, foldAmp: 0.006 },
      { y: 0.08, rx: 0.565 * flanMul, rz: 0.285 * flanMul, zOffset: 0.012, foldAmp: 0.004 },
      { y: 0.32, rx: 0.585 * flanMul, rz: 0.285 * flanMul, zOffset: 0.014, foldAmp: 0.003 },
      { y: 0.52, rx: 0.575 * flanMul, rz: 0.245 * flanMul, foldAmp: 0.002, shoulderDrop: 0.038 },
      {
        y: 0.67,
        rx: 0.455 * flanMul,
        rz: 0.198 * flanMul,
        foldAmp: 0.001,
        frontNeckDip: 0.068,
        backNeckRise: 0.018,
        shoulderDrop: 0.048,
      },
      {
        y: 0.77,
        rx: 0.215,
        rz: 0.158,
        foldAmp: 0,
        frontNeckDip: 0.135,
        backNeckRise: 0.036,
        shoulderDrop: 0.022,
      },
    ]);
  }

  if (garment === 'polo') {
    return scaleProfiles([
      { y: -0.89, rx: 0.555, rz: 0.27, foldAmp: 0.015, hemCurve: 0.01 },
      { y: -0.68, rx: 0.54, rz: 0.265, foldAmp: 0.012 },
      { y: -0.44, rx: 0.525, rz: 0.258, foldAmp: 0.009 },
      { y: -0.18, rx: 0.545, rz: 0.27, zOffset: 0.006, foldAmp: 0.006 },
      { y: 0.08, rx: 0.575, rz: 0.286, zOffset: 0.012, foldAmp: 0.004 },
      { y: 0.32, rx: 0.59, rz: 0.285, zOffset: 0.014, foldAmp: 0.003 },
      { y: 0.52, rx: 0.575, rz: 0.245, foldAmp: 0.002, shoulderDrop: 0.04 },
      {
        y: 0.67,
        rx: 0.458,
        rz: 0.198,
        foldAmp: 0.001,
        frontNeckDip: 0.078,
        backNeckRise: 0.018,
        shoulderDrop: 0.048,
      },
      {
        y: 0.77,
        rx: 0.215,
        rz: 0.158,
        foldAmp: 0,
        frontNeckDip: 0.145,
        backNeckRise: 0.034,
        shoulderDrop: 0.022,
      },
    ]);
  }

  const isPufferBaffle = garment === 'puffer_jacket' || garment === 'vest';
  if (isPufferBaffle) {
    const vestMul = garment === 'vest' ? 0.94 : 1.0;
    const vestYMin = garment === 'vest' ? -0.84 : -0.92;
    return scaleProfiles([
      { y: vestYMin, rx: 0.635 * vestMul, rz: 0.34 * vestMul, foldAmp: 0.012, hemCurve: 0.01, bafflePuff: 0.012 },
      { y: -0.78, rx: 0.652 * vestMul, rz: 0.365 * vestMul, foldAmp: 0.008, bafflePuff: 0.036 },
      { y: -0.63, rx: 0.625 * vestMul, rz: 0.33 * vestMul, foldAmp: 0.005, bafflePuff: -0.008 },
      { y: -0.48, rx: 0.658 * vestMul, rz: 0.372 * vestMul, foldAmp: 0.006, bafflePuff: 0.038 },
      { y: -0.33, rx: 0.628 * vestMul, rz: 0.334 * vestMul, foldAmp: 0.004, bafflePuff: -0.008 },
      { y: -0.17, rx: 0.668 * vestMul, rz: 0.378 * vestMul, zOffset: 0.006, foldAmp: 0.005, bafflePuff: 0.04 },
      { y: -0.01, rx: 0.642 * vestMul, rz: 0.342 * vestMul, zOffset: 0.008, foldAmp: 0.004, bafflePuff: -0.006 },
      { y: 0.15, rx: 0.688 * vestMul, rz: 0.388 * vestMul, zOffset: 0.012, foldAmp: 0.004, bafflePuff: 0.04 },
      { y: 0.31, rx: 0.665 * vestMul, rz: 0.354 * vestMul, zOffset: 0.014, foldAmp: 0.003, bafflePuff: -0.005 },
      {
        y: 0.46,
        rx: (garment === 'vest' ? 0.56 : 0.685) * vestMul,
        rz: 0.348 * vestMul,
        foldAmp: 0.002,
        shoulderDrop: 0.034,
        bafflePuff: 0.032,
      },
      {
        y: 0.62,
        rx: (garment === 'vest' ? 0.44 : 0.56) * vestMul,
        rz: 0.265 * vestMul,
        foldAmp: 0.001,
        frontNeckDip: 0.055,
        backNeckRise: 0.018,
        shoulderDrop: 0.048,
        bafflePuff: 0.014,
      },
      {
        y: 0.76,
        rx: 0.245,
        rz: 0.175,
        foldAmp: 0,
        frontNeckDip: 0.068,
        backNeckRise: 0.036,
        shoulderDrop: 0.024,
      },
    ]);
  }

  const isHeavyOuter =
    garment === 'hoodie' ||
    garment === 'oversized_hoodie' ||
    garment === 'zip_hoodie' ||
    garment === 'sweatshirt' ||
    garment === 'jacket' ||
    garment === 'denim_jacket' ||
    garment === 'leather_jacket' ||
    garment === 'bomber_jacket' ||
    garment === 'windbreaker' ||
    garment === 'varsity_jacket' ||
    garment === 'blazer' ||
    garment === 'raincoat' ||
    garment === 'fleece' ||
    garment === 'cardigan' ||
    garment === 'overcoat';
  const isBoxy =
    garment === 'tshirt' ||
    garment === 'oversized_tshirt' ||
    isHeavyOuter ||
    garment === 'sweater';
  const widthMul =
    garment === 'oversized_hoodie'
      ? 1.2
      : garment === 'oversized_tshirt'
        ? 1.15
        : garment === 'overcoat' || garment === 'raincoat'
          ? 1.13
          : garment === 'varsity_jacket' || garment === 'bomber_jacket'
            ? 1.13
            : garment === 'jacket' ||
                garment === 'denim_jacket' ||
                garment === 'leather_jacket' ||
                garment === 'windbreaker' ||
                garment === 'blazer'
              ? 1.11
              : garment === 'hoodie' || garment === 'zip_hoodie' || garment === 'fleece'
                ? 1.1
                : garment === 'sweatshirt'
                  ? 1.08
                  : garment === 'cardigan'
                    ? 1.07
                    : garment === 'sweater'
                      ? 1.06
                      : garment === 'tshirt'
                        ? 1.05
                        : garment === 'football_jersey' || garment === 'soccer_jersey'
                          ? 1.04
                          : garment === 'training_shirt'
                            ? 1.02
                            : garment === 'basketball_jersey'
                              ? 0.96
                              : garment === 'tank_top'
                                ? 0.94
                                : garment === 'slim_tshirt'
                                  ? 0.95
                                  : garment === 'compression_shirt'
                                    ? 0.91
                                    : 1.0;
  const shTaper =
    garment === 'tank_top'
      ? 0.58
      : garment === 'basketball_jersey'
        ? 0.68
        : 1.0;
  const depthMul =
    garment === 'oversized_hoodie'
      ? 1.22
      : garment === 'bomber_jacket'
        ? 1.18
        : garment === 'jacket' ||
            garment === 'denim_jacket' ||
            garment === 'leather_jacket' ||
            garment === 'windbreaker' ||
            garment === 'varsity_jacket' ||
            garment === 'hoodie' ||
            garment === 'zip_hoodie' ||
            garment === 'blazer' ||
            garment === 'raincoat' ||
            garment === 'overcoat'
          ? 1.14
          : garment === 'oversized_tshirt'
            ? 1.12
            : garment === 'sweatshirt'
              ? 1.11
              : garment === 'cardigan'
                ? 1.1
                : garment === 'fleece' || garment === 'sweater'
                  ? 1.09
                  : garment === 'compression_shirt'
                    ? 0.94
                    : garment === 'slim_tshirt'
                      ? 0.96
                      : 1.0;
  const hemCurve = isBoxy ? 0.01 : 0.015;

  if (garment === 'overcoat' || garment === 'raincoat') {
    return scaleProfiles([
      { y: -1.34, rx: 0.63 * widthMul, rz: 0.31 * depthMul, foldAmp: 0.024, hemCurve: 0.01 },
      { y: -1.08, rx: 0.6 * widthMul, rz: 0.29 * depthMul, foldAmp: 0.02 },
      { y: -0.78, rx: 0.57 * widthMul, rz: 0.28 * depthMul, foldAmp: 0.016 },
      { y: -0.45, rx: 0.55 * widthMul, rz: 0.27 * depthMul, foldAmp: 0.011 },
      { y: -0.15, rx: 0.56 * widthMul, rz: 0.27 * depthMul, zOffset: 0.008, foldAmp: 0.008 },
      { y: 0.12, rx: 0.59 * widthMul, rz: 0.29 * depthMul, zOffset: 0.012, foldAmp: 0.005 },
      { y: 0.36, rx: 0.62 * widthMul, rz: 0.29 * depthMul, zOffset: 0.014, foldAmp: 0.003 },
      { y: 0.54, rx: 0.6 * widthMul, rz: 0.25 * depthMul, foldAmp: 0.002, shoulderDrop: 0.04 },
      {
        y: 0.68,
        rx: 0.48 * widthMul,
        rz: 0.21 * depthMul,
        foldAmp: 0.001,
        frontNeckDip: 0.072,
        backNeckRise: 0.02,
        shoulderDrop: 0.052,
      },
      {
        y: 0.78,
        rx: 0.23,
        rz: 0.165,
        foldAmp: 0,
        frontNeckDip: 0.095,
        backNeckRise: 0.038,
        shoulderDrop: 0.024,
      },
    ]);
  }

  const isCroppedJacket =
    garment === 'denim_jacket' || garment === 'leather_jacket' || garment === 'bomber_jacket';
  const yBot = isCroppedJacket ? -0.78 : garment === 'blazer' ? -1.04 : -0.92;
  const waistCinch =
    garment === 'slim_tshirt' || garment === 'compression_shirt' || garment === 'blazer'
      ? 0.92
      : 1.0;

  return scaleProfiles([
    { y: yBot, rx: 0.56 * widthMul * (garment === 'bomber_jacket' ? 0.94 : 1), rz: 0.28 * depthMul, foldAmp: 0.02, hemCurve },
    { y: THREE.MathUtils.lerp(yBot, -0.5, 0.45), rx: 0.55 * widthMul * waistCinch, rz: 0.27 * depthMul, foldAmp: 0.017 },
    { y: -0.5, rx: 0.54 * widthMul * waistCinch, rz: 0.26 * depthMul, foldAmp: 0.013 },
    { y: -0.24, rx: 0.55 * widthMul * waistCinch, rz: 0.27 * depthMul, zOffset: 0.006, foldAmp: 0.009 },
    { y: 0.04, rx: 0.58 * widthMul, rz: 0.29 * depthMul, zOffset: 0.012, foldAmp: 0.006 },
    {
      y: 0.3,
      rx:
        0.61 *
        widthMul *
        (garment === 'tank_top'
          ? 0.84
          : garment === 'basketball_jersey'
            ? 0.88
            : 1),
      rz: 0.29 * depthMul,
      zOffset: 0.014,
      foldAmp: 0.004,
      frontNeckDip: garment === 'cardigan' || garment === 'blazer' ? 0.02 : 0,
    },
    {
      y: 0.52,
      rx: 0.595 * widthMul * shTaper,
      rz: 0.25 * depthMul,
      foldAmp: 0.002,
      frontNeckDip:
        garment === 'cardigan' || garment === 'blazer'
          ? 0.16
          : garment === 'basketball_jersey' || garment === 'tank_top'
            ? 0.035
            : 0,
      shoulderDrop: garment === 'tank_top' ? 0.024 : 0.042,
    },
    {
      y: 0.67,
      rx:
        0.47 *
        widthMul *
        (garment === 'tank_top' ? 0.72 : garment === 'basketball_jersey' ? 0.78 : shTaper),
      rz: 0.2 * depthMul,
      foldAmp: 0.001,
      frontNeckDip:
        garment === 'cardigan' || garment === 'blazer'
          ? 0.27
          : garment === 'tank_top'
            ? 0.14
            : garment === 'basketball_jersey'
              ? 0.13
              : 0.062,
      backNeckRise: 0.016,
      shoulderDrop:
        garment === 'tank_top' || garment === 'basketball_jersey' ? 0.024 : 0.056,
    },
    {
      y: 0.77,
      rx: garment === 'tank_top' ? 0.215 : 0.225,
      rz: 0.16,
      foldAmp: 0,
      frontNeckDip:
        garment === 'cardigan' || garment === 'blazer'
          ? 0.355
          : garment === 'tank_top'
            ? 0.245
            : garment === 'basketball_jersey'
              ? 0.22
              : garment === 'football_jersey' || garment === 'soccer_jersey'
                ? 0.155
                : garment === 'jacket' ||
                    garment === 'denim_jacket' ||
                    garment === 'leather_jacket' ||
                    garment === 'bomber_jacket' ||
                    garment === 'windbreaker' ||
                    garment === 'varsity_jacket' ||
                    garment === 'fleece'
                  ? 0.075
                  : 0.125,
      backNeckRise: 0.034,
      shoulderDrop: 0.025,
    },
  ]);
}

export function buildGarmentModel(
  garment: GarmentType,
  color: GarmentColor,
  size: GarmentSize,
  frontMaterial: THREE.MeshPhysicalMaterial,
  backMaterial: THREE.MeshPhysicalMaterial,
  cottonNormalMap: THREE.Texture,
  leatherNormalMap: THREE.Texture,
  clothUniforms?: ClothSwayUniforms,
  extraAssets?: {
    leftSleeveMat?: THREE.MeshPhysicalMaterial;
    rightSleeveMat?: THREE.MeshPhysicalMaterial;
    fleeceNormalMap?: THREE.Texture;
    poplinNormalMap?: THREE.Texture;
    ripstopNormalMap?: THREE.Texture;
    woolNormalMap?: THREE.Texture;
    ribNormalMap?: THREE.Texture;
    denimNormalMap?: THREE.Texture;
    piqueNormalMap?: THREE.Texture;
    metalNormalMap?: THREE.Texture;
    fabricToneHex?: string;
  },
): BuiltGarment {
  const group = new THREE.Group();
  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);
  const torsoRigPivot = new THREE.Group();
  bodyPivot.add(torsoRigPivot);

  const geometriesToDispose: THREE.BufferGeometry[] = [];
  const materialsToDispose: THREE.Material[] = [];
  const texturesToDispose: THREE.Texture[] = [];

  const isLeatherBody = garment === 'leather_jacket';
  const isPoplin =
    garment === 'shirt' || garment === 'dress_shirt' || garment === 'flannel_shirt';
  const isPique =
    garment === 'polo' ||
    garment === 'football_jersey' ||
    garment === 'basketball_jersey' ||
    garment === 'soccer_jersey' ||
    garment === 'training_shirt' ||
    garment === 'compression_shirt';
  const isDenim =
    garment === 'jeans' ||
    garment === 'baggy_jeans' ||
    garment === 'skinny_jeans' ||
    garment === 'straight_jeans' ||
    garment === 'denim_jacket';
  const isCargoTwill = garment === 'cargo_pants' || garment === 'chinos';
  const isPolyDrape =
    garment === 'dress' ||
    garment === 'skirt' ||
    garment === 'leggings' ||
    garment === 'sports_leggings' ||
    garment === 'sleep_shirt';
  const isShellCoat =
    garment === 'puffer_jacket' ||
    garment === 'bomber_jacket' ||
    garment === 'windbreaker' ||
    garment === 'raincoat' ||
    garment === 'vest' ||
    garment === 'backpack' ||
    garment === 'gym_bag';
  const isTrackTricot =
    garment === 'jacket' ||
    garment === 'track_pants' ||
    garment === 'sports_tracksuit' ||
    garment === 'athletic_shorts' ||
    garment === 'basketball_shorts' ||
    garment === 'sports_shorts';
  const isMeltonWool =
    garment === 'overcoat' ||
    garment === 'varsity_jacket' ||
    garment === 'blazer' ||
    garment === 'scarf';
  const isRibbedKnit =
    garment === 'tank_top' ||
    garment === 'cardigan' ||
    garment === 'beanie' ||
    garment === 'socks' ||
    garment === 'gloves';
  const isHeavyKnit =
    garment === 'hoodie' ||
    garment === 'oversized_hoodie' ||
    garment === 'zip_hoodie' ||
    garment === 'sweatshirt' ||
    garment === 'pant' ||
    garment === 'shorts' ||
    garment === 'joggers' ||
    garment === 'sweatpants' ||
    garment === 'sweater' ||
    garment === 'cardigan' ||
    garment === 'fleece' ||
    garment === 'bathrobe' ||
    garment === 'pajama_set';

  const bodyTrimNormal = isLeatherBody
    ? leatherNormalMap
    : isDenim && extraAssets?.denimNormalMap
      ? extraAssets.denimNormalMap
      : isRibbedKnit && extraAssets?.ribNormalMap
        ? extraAssets.ribNormalMap
        : isPique && extraAssets?.piqueNormalMap
          ? extraAssets.piqueNormalMap
          : isPoplin && extraAssets?.poplinNormalMap
            ? extraAssets.poplinNormalMap
            : (isShellCoat || isTrackTricot || isCargoTwill) && extraAssets?.ripstopNormalMap
              ? extraAssets.ripstopNormalMap
              : isMeltonWool && extraAssets?.woolNormalMap
                ? extraAssets.woolNormalMap
                : isHeavyKnit && extraAssets?.fleeceNormalMap
                  ? extraAssets.fleeceNormalMap
                  : cottonNormalMap;
  const ribNormal = extraAssets?.ribNormalMap ?? cottonNormalMap;

  const baseToneHex =
    extraAssets?.fabricToneHex ||
    (isDenim ? (color === 'black' ? '#1E2D45' : '#A9BDD8') : TRIM_HEX[color]);
  const toneColor = new THREE.Color(baseToneHex);
  const toneHsl = { h: 0, s: 0, l: 0 };
  toneColor.getHSL(toneHsl);
  const isDarkTone = toneHsl.l < 0.45;

  const stitchColor = isDenim
    ? new THREE.Color(isDarkTone ? '#C58B42' : '#7A5428')
    : toneColor
        .clone()
        .offsetHSL(0, 0, isDarkTone ? 0.05 : -0.07);
  const ribColor = toneColor
    .clone()
    .offsetHSL(0, 0, isDarkTone ? 0.045 : -0.06);

  const bodyTrimMat = new THREE.MeshPhysicalMaterial({
    color: toneColor.clone(),
    roughness: isLeatherBody
      ? 0.42
      : isShellCoat
        ? 0.48
        : isTrackTricot
          ? 0.72
          : isPolyDrape
            ? 0.68
            : isPoplin
              ? 0.78
              : isPique
                ? 0.84
                : isDenim || isCargoTwill
                  ? 0.88
                  : isMeltonWool
                    ? 0.94
                    : isHeavyKnit
                      ? 0.92
                      : 0.88,
    metalness: isLeatherBody ? 0.03 : isShellCoat ? 0.04 : 0.0,
    sheen: isLeatherBody
      ? 0.0
      : (isShellCoat
          ? 0.34
          : isTrackTricot
            ? 0.48
            : isMeltonWool
              ? 0.86
              : isHeavyKnit
                ? 0.8
                : isPolyDrape
                  ? 0.68
                  : isPique
                    ? 0.56
                    : isPoplin
                      ? 0.44
                      : isDenim || isCargoTwill
                        ? 0.38
                        : 0.62) * (isDarkTone ? 0.28 : 0.78),
    sheenRoughness:
      isHeavyKnit || isMeltonWool
        ? 0.85
        : isPolyDrape
          ? 0.56
          : isPoplin
            ? 0.65
            : 0.75,
    sheenColor: new THREE.Color(isDarkTone ? '#3E3663' : '#FFFFFF'),
    envMapIntensity: isLeatherBody ? (isDarkTone ? 0.62 : 0.78) : isDarkTone ? 0.34 : 0.68,
    clearcoat: isLeatherBody ? 0.24 : isShellCoat ? 0.12 : 0,
    clearcoatRoughness: isLeatherBody ? 0.36 : 0.45,
    normalMap: bodyTrimNormal,
    normalScale: new THREE.Vector2(
      isLeatherBody
        ? 0.62
        : isHeavyKnit || isMeltonWool
          ? 0.72
          : isDenim || isCargoTwill
            ? 0.68
            : isPique
              ? 0.64
              : isPoplin || isPolyDrape
                ? 0.5
                : 0.58,
      isLeatherBody
        ? 0.62
        : isHeavyKnit || isMeltonWool
          ? 0.72
          : isDenim || isCargoTwill
            ? 0.68
            : isPique
              ? 0.64
              : isPoplin || isPolyDrape
                ? 0.5
                : 0.58,
    ),
    side: THREE.DoubleSide,
  });
  if (clothUniforms) attachClothSwayShader(bodyTrimMat, clothUniforms);
  materialsToDispose.push(bodyTrimMat);

  const seamPipingMat = new THREE.MeshStandardMaterial({
    color: stitchColor,
    roughness: 0.78,
    metalness: 0.02,
    envMapIntensity: isDarkTone ? 0.35 : 0.65,
    normalMap: bodyTrimNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
  });
  if (clothUniforms) attachClothSwayShader(seamPipingMat, clothUniforms);
  materialsToDispose.push(seamPipingMat);

  const varsitySleeveHex = isDarkTone ? '#ECE9DF' : '#181B22';
  const leatherMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(
      garment === 'varsity_jacket'
        ? varsitySleeveHex
        : color === 'black'
          ? '#16171B'
          : '#EAEAE2',
    ),
    roughness: 0.44,
    metalness: 0.03,
    clearcoat: 0.22,
    clearcoatRoughness: 0.38,
    envMapIntensity: isDarkTone ? 0.55 : 0.75,
    normalMap: leatherNormalMap,
    normalScale: new THREE.Vector2(0.62, 0.62),
    side: THREE.DoubleSide,
  });
  if (clothUniforms) attachClothSwayShader(leatherMat, clothUniforms);
  materialsToDispose.push(leatherMat);

  const innerLiningTex = createInnerLiningTexture(color);
  texturesToDispose.push(innerLiningTex);
  const innerLiningMat = new THREE.MeshStandardMaterial({
    map: innerLiningTex,
    color: new THREE.Color('#FFFFFF'),
    roughness: 0.98,
    metalness: 0.0,
    envMapIntensity: isDarkTone ? 0.3 : 0.6,
    normalMap: cottonNormalMap,
    normalScale: new THREE.Vector2(0.32, 0.32),
    side: THREE.DoubleSide,
  });
  if (clothUniforms) attachClothSwayShader(innerLiningMat, clothUniforms);
  materialsToDispose.push(innerLiningMat);

  const deepShadowMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(isDarkTone ? '#040507' : '#85857B'),
    side: THREE.DoubleSide,
  });
  materialsToDispose.push(deepShadowMat);

  const varsityStripeTex =
    garment === 'varsity_jacket' ||
    garment === 'football_jersey' ||
    garment === 'basketball_jersey'
      ? createVarsityRibTexture(baseToneHex, isDarkTone ? '#F2EFE6' : '#15171D')
      : null;
  if (varsityStripeTex) texturesToDispose.push(varsityStripeTex);

  const contrastRibMat = new THREE.MeshPhysicalMaterial({
    ...(varsityStripeTex ? { map: varsityStripeTex } : {}),
    color: varsityStripeTex ? new THREE.Color('#FFFFFF') : ribColor,
    roughness: 0.9,
    metalness: 0.0,
    sheen: isDarkTone ? 0.24 : 0.74,
    sheenRoughness: 0.78,
    sheenColor: new THREE.Color(isDarkTone ? '#3E3663' : '#FFFFFF'),
    envMapIntensity: isDarkTone ? 0.34 : 0.68,
    normalMap: ribNormal,
    normalScale: new THREE.Vector2(0.92, 0.92),
    side: THREE.DoubleSide,
  });
  if (clothUniforms) attachClothSwayShader(contrastRibMat, clothUniforms);
  materialsToDispose.push(contrastRibMat);

  const footballShoulderMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(isDarkTone ? '#272B36' : '#6B7280'),
    roughness: 0.84,
    metalness: 0.02,
    sheen: isDarkTone ? 0.25 : 0.52,
    sheenRoughness: 0.72,
    sheenColor: new THREE.Color(isDarkTone ? '#3E3663' : '#FFFFFF'),
    envMapIntensity: isDarkTone ? 0.38 : 0.68,
    normalMap: bodyTrimNormal,
    normalScale: new THREE.Vector2(0.64, 0.64),
    side: THREE.DoubleSide,
  });
  if (clothUniforms) attachClothSwayShader(footballShoulderMat, clothUniforms);
  materialsToDispose.push(footballShoulderMat);

  const metalHardwareMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(
      isDenim ? '#C5834B' : isDarkTone ? '#4E5566' : '#9AA0AC',
    ),
    roughness: 0.24,
    metalness: 0.78,
    ...(extraAssets?.metalNormalMap
      ? {
          normalMap: extraAssets.metalNormalMap,
          normalScale: new THREE.Vector2(0.28, 0.28),
        }
      : {}),
  });
  materialsToDispose.push(metalHardwareMat);

  const buttonMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(
      garment === 'cardigan'
        ? color === 'black'
          ? '#4D5263'
          : '#DFD9CE'
        : color === 'black'
          ? '#303440'
          : '#F4F1EA',
    ),
    roughness: 0.22,
    metalness: 0.12,
    clearcoat: 0.72,
    clearcoatRoughness: 0.18,
    iridescence: 0.4,
    iridescenceIOR: 1.38,
  });
  materialsToDispose.push(buttonMat);

  const neckTagTex = createNeckLabelTexture(color);
  texturesToDispose.push(neckTagTex);
  const neckTagMat = new THREE.MeshStandardMaterial({
    map: neckTagTex,
    roughness: 0.72,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  materialsToDispose.push(neckTagMat);

  const frontPrintMeshes: THREE.Mesh[] = [];
  const backPrintMeshes: THREE.Mesh[] = [];
  const leftSleevePrintMeshes: THREE.Mesh[] = [];
  const rightSleevePrintMeshes: THREE.Mesh[] = [];
  let leftSleevePivot: THREE.Group | undefined;
  let rightSleevePivot: THREE.Group | undefined;
  let leftLegPivot: THREE.Group | undefined;
  let rightLegPivot: THREE.Group | undefined;

  const sizeScale = SIZE_SPECS[size]?.scale ?? 1.0;
  const armLenScale = 1.0;

  {
    // the tee family is modelled; null until its file has loaded, or for other garments
    const modelled = buildModelledGarment({
      garment,
      scale: sizeScale,
      clothHex: extraAssets?.fabricToneHex || (color === 'black' ? '#15161A' : '#F3F2EC'),
      frontMaterial,
      backMaterial,
      leftSleeveMaterial: extraAssets?.leftSleeveMat ?? frontMaterial,
      rightSleeveMaterial: extraAssets?.rightSleeveMat ?? frontMaterial,
      normalMap: cottonNormalMap,
      clothUniforms,
    });
    if (modelled) return modelled;
  }

  if (hasExtended3DBuilder(garment)) {
    buildExtendedGarmentModel({
      garment,
      group,
      bodyPivot,
      torsoRigPivot,
      sizeScale,
      frontMaterial,
      backMaterial,
      bodyTrimMat,
      contrastRibMat,
      innerLiningMat,
      metalHardwareMat,
      buttonMat,
      seamPipingMat,
      isDarkTone,
      frontPrintMeshes,
      backPrintMeshes,
      geometriesToDispose,
      materialsToDispose,
    });
    return {
      group,
      torsoRigPivot,
      leftSleevePivot,
      rightSleevePivot,
      leftLegPivot,
      rightLegPivot,
      frontPrintMeshes,
      backPrintMeshes,
      leftSleevePrintMeshes,
      rightSleevePrintMeshes,
      dispose: () => {
        geometriesToDispose.forEach((g) => g.dispose());
        materialsToDispose.forEach((m) => m.dispose());
        texturesToDispose.forEach((t) => t.dispose());
      },
    };
  }

  const addTailoredSleeves = (
    shoulderX: number,
    shoulderY: number,
    mode: 'short' | 'boxy_short' | 'long',
    bulk: number,
    ribCuff = false,
    printableSleeves = false,
    tailoredBarrelCuff = false,
    overrideSleeveMat?: THREE.Material,
  ) => {
    ([-1, 1] as const).forEach((side) => {
      const sleeveMat =
        overrideSleeveMat ??
        (printableSleeves
          ? side === -1
            ? extraAssets?.leftSleeveMat ?? bodyTrimMat
            : extraAssets?.rightSleeveMat ?? bodyTrimMat
          : bodyTrimMat);

      const pivotOrigin = new THREE.Vector3(
        side * (shoulderX * 0.79),
        shoulderY - 0.068,
        0.0,
      );
      const sleevePivot = new THREE.Group();
      sleevePivot.position.copy(pivotOrigin);
      torsoRigPivot.add(sleevePivot);
      if (side === -1) leftSleevePivot = sleevePivot;
      else rightSleevePivot = sleevePivot;

      const worldPts =
        mode === 'boxy_short'
          ? [
              new THREE.Vector3(side * (shoulderX * 0.79), shoulderY - 0.068, 0.0),
              new THREE.Vector3(side * (shoulderX + 0.05), shoulderY - 0.088, 0.008),
              new THREE.Vector3(side * (shoulderX + 0.18), shoulderY - 0.21, 0.014),
              new THREE.Vector3(side * (shoulderX + 0.28), shoulderY - 0.42, 0.028),
            ]
          : mode === 'short'
            ? [
                new THREE.Vector3(side * (shoulderX * 0.79), shoulderY - 0.068, 0.0),
                new THREE.Vector3(side * (shoulderX + 0.04), shoulderY - 0.086, 0.006),
                new THREE.Vector3(side * (shoulderX + 0.14), shoulderY - 0.19 * armLenScale, 0.012),
                new THREE.Vector3(side * (shoulderX + 0.24), shoulderY - 0.34 * armLenScale, 0.025),
              ]
            : [
                new THREE.Vector3(side * (shoulderX * 0.79), shoulderY - 0.068, 0.0),
                new THREE.Vector3(side * (shoulderX + 0.05), shoulderY - 0.095, 0.008),
                new THREE.Vector3(side * (shoulderX + 0.16), shoulderY - 0.27 * armLenScale, 0.018),
                new THREE.Vector3(side * (shoulderX + 0.21), shoulderY - 0.58 * armLenScale, 0.035),
                new THREE.Vector3(side * (shoulderX + 0.24), shoulderY - 0.90 * armLenScale, 0.055),
              ];
      const pts = worldPts.map((pt) => pt.clone().sub(pivotOrigin));

      const endRx = (mode === 'boxy_short' ? 0.182 : mode === 'short' ? 0.152 : 0.106) * bulk;
      const endRz = (mode === 'boxy_short' ? 0.162 : mode === 'short' ? 0.136 : 0.098) * bulk;

      const { mesh: sleeve, endFrame } = createSculptedTube(
        pts,
        {
          startRx: (mode === 'boxy_short' ? 0.182 : 0.156) * bulk,
          startRz: (mode === 'boxy_short' ? 0.162 : 0.142) * bulk,
          endRx,
          endRz,
        },
        sleeveMat,
        mode === 'long' ? 26 : 18,
        28,
        tailoredBarrelCuff ? 0.0055 : 0.008,
        printableSleeves ? side : undefined,
        garment === 'puffer_jacket' ? 5 : 0,
      );

      if (printableSleeves) {
        const sSide: DesignSide = side === -1 ? 'left_sleeve' : 'right_sleeve';
        sleeve.userData.printableSide = sSide;
        if (side === -1) leftSleevePrintMeshes.push(sleeve);
        else rightSleevePrintMeshes.push(sleeve);
      }

      sleevePivot.add(sleeve);
      geometriesToDispose.push(sleeve.geometry);

      if (garment === 'jacket') {
        // Athletic twin parallel sleeve track stripes echoing mockup grid [1,0]
        const stripeMat = new THREE.MeshStandardMaterial({
          color: new THREE.Color(isDarkTone ? '#F3F1FF' : '#151822'),
          roughness: 0.65,
          metalness: 0.04,
        });
        materialsToDispose.push(stripeMat);
        [-0.017, 0.017].forEach((zShift) => {
          const stripePts = pts.map((pt, idx) => {
            const frac = idx / (pts.length - 1);
            const rTop = THREE.MathUtils.lerp(0.156 * bulk, endRx, frac) + 0.004;
            return new THREE.Vector3(pt.x + side * rTop * 0.92, pt.y + (idx === 0 ? 0.09 : 0.032), pt.z + zShift);
          });
          const sGeo = new THREE.TubeGeometry(
            new THREE.CatmullRomCurve3(stripePts),
            20,
            0.008,
            6,
            false,
          );
          const sMesh = new THREE.Mesh(sGeo, stripeMat);
          sleevePivot.add(sMesh);
          geometriesToDispose.push(sGeo);
        });
      }

      const armscyePts: THREE.Vector3[] = [];
      for (let i = 0; i <= 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        armscyePts.push(
          new THREE.Vector3(
            side * (shoulderX * 0.87) - side * Math.cos(a) * 0.048,
            shoulderY - 0.065 + Math.cos(a) * 0.135 * bulk,
            Math.sin(a) * 0.14 * bulk,
          ),
        );
      }
      const armscyeGeo = new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(armscyePts, true),
        28,
        0.0065,
        8,
        true,
      );
      const armscyeSeam = new THREE.Mesh(armscyeGeo, seamPipingMat);
      torsoRigPivot.add(armscyeSeam);
      geometriesToDispose.push(armscyeGeo);

      const upVec = new THREE.Vector3(0, 1, 0);
      const cuffQuat = new THREE.Quaternion().setFromUnitVectors(
        upVec,
        endFrame.tangent.clone().negate(),
      );

      const cuffGroup = new THREE.Group();
      cuffGroup.position.copy(endFrame.pos);
      cuffGroup.quaternion.copy(cuffQuat);
      cuffGroup.scale.set(1, 1, endRz / endRx);

      if (tailoredBarrelCuff) {
        // Structured tailored dress-shirt buttoned barrel cuff + cuff sleeve placket gauntlet + dual buttons
        const barrelGeo = new THREE.CylinderGeometry(
          endRx * 1.045,
          endRx * 1.075,
          0.125,
          30,
          1,
          true,
        );
        const barrel = new THREE.Mesh(barrelGeo, bodyTrimMat);
        barrel.position.y = 0.052;
        barrel.castShadow = true;
        cuffGroup.add(barrel);
        geometriesToDispose.push(barrelGeo);

        // Twin topstitch lines along barrel cuff band
        const cuffTopStitchGeo = new THREE.TorusGeometry(endRx * 1.052, 0.0038, 6, 30);
        const cuffTopStitch = new THREE.Mesh(cuffTopStitchGeo, seamPipingMat);
        cuffTopStitch.rotation.x = Math.PI / 2;
        cuffTopStitch.position.y = 0.112;
        cuffGroup.add(cuffTopStitch);
        geometriesToDispose.push(cuffTopStitchGeo);

        const cuffLowerStitch = new THREE.Mesh(cuffTopStitchGeo, seamPipingMat);
        cuffLowerStitch.rotation.x = Math.PI / 2;
        cuffLowerStitch.position.y = 0.006;
        cuffGroup.add(cuffLowerStitch);

        const cuffEdgeGeo = new THREE.TorusGeometry(endRx * 1.06, 0.0085, 10, 30);
        const cuffEdge = new THREE.Mesh(cuffEdgeGeo, bodyTrimMat);
        cuffEdge.rotation.x = Math.PI / 2;
        cuffEdge.position.y = -0.006;
        cuffGroup.add(cuffEdge);
        geometriesToDispose.push(cuffEdgeGeo);

        // Tailored sleeve placket gauntlet extending above cuff with pointed cap + small gauntlet button
        const gauntletGeo = new THREE.BoxGeometry(0.012, 0.14, 0.032);
        const gauntlet = new THREE.Mesh(gauntletGeo, bodyTrimMat);
        gauntlet.position.set(side * (endRx * 1.03), 0.18, -0.022);
        gauntlet.castShadow = true;
        cuffGroup.add(gauntlet);
        geometriesToDispose.push(gauntletGeo);

        const cuffBtnGeo = new THREE.CylinderGeometry(0.013, 0.013, 0.008, 16);
        const cuffBtn = new THREE.Mesh(cuffBtnGeo, buttonMat);
        cuffBtn.position.set(side * endRx * 1.065, 0.055, 0.016);
        cuffBtn.rotation.z = Math.PI / 2;
        cuffGroup.add(cuffBtn);
        geometriesToDispose.push(cuffBtnGeo);

        const gauntletBtnGeo = new THREE.CylinderGeometry(0.0095, 0.0095, 0.007, 14);
        const gauntletBtn = new THREE.Mesh(gauntletBtnGeo, buttonMat);
        gauntletBtn.position.set(side * (endRx * 1.045), 0.17, -0.022);
        gauntletBtn.rotation.z = Math.PI / 2;
        cuffGroup.add(gauntletBtn);
        geometriesToDispose.push(gauntletBtnGeo);
      } else {
        const cuffRingGeo = new THREE.TorusGeometry(
          endRx * 0.97,
          ribCuff ? 0.025 : 0.012,
          14,
          30,
        );
        const cuffRing = new THREE.Mesh(cuffRingGeo, ribCuff ? contrastRibMat : bodyTrimMat);
        cuffRing.rotation.x = Math.PI / 2;
        cuffRing.castShadow = true;
        cuffGroup.add(cuffRing);
        geometriesToDispose.push(cuffRingGeo);

        const cuffStitchGeo = new THREE.TorusGeometry(endRx * 0.995, 0.0042, 6, 28);
        const cuffStitch = new THREE.Mesh(cuffStitchGeo, seamPipingMat);
        cuffStitch.rotation.x = Math.PI / 2;
        cuffStitch.position.y = ribCuff ? 0.045 : 0.028;
        cuffGroup.add(cuffStitch);
        geometriesToDispose.push(cuffStitchGeo);

        if (!ribCuff && mode === 'short') {
          const twinStitch = new THREE.Mesh(cuffStitchGeo, seamPipingMat);
          twinStitch.rotation.x = Math.PI / 2;
          twinStitch.position.y = 0.042;
          cuffGroup.add(twinStitch);
        }
      }

      const innerTubeLen = mode === 'long' ? 0.36 : 0.28;
      const innerTubeGeo = new THREE.CylinderGeometry(
        endRx * 0.95,
        endRx * 0.88,
        innerTubeLen,
        24,
        1,
        true,
      );
      const innerTube = new THREE.Mesh(innerTubeGeo, innerLiningMat);
      innerTube.position.y = innerTubeLen * 0.48;
      cuffGroup.add(innerTube);
      geometriesToDispose.push(innerTubeGeo);

      const deepCapGeo = new THREE.CircleGeometry(endRx * 0.87, 20);
      const deepCap = new THREE.Mesh(deepCapGeo, deepShadowMat);
      deepCap.position.y = innerTubeLen * 0.95;
      deepCap.rotation.x = Math.PI / 2;
      cuffGroup.add(deepCap);
      geometriesToDispose.push(deepCapGeo);

      sleevePivot.add(cuffGroup);
    });
  };

  const addHollowNeckInterior = (
    neckY: number,
    neckRx: number,
    neckRz: number,
    frontDip: number,
    backRise: number,
    skipCollarRing = false,
    collarStyle: 'round' | 'v_neck' = 'round',
  ) => {
    const cavityTopDrop = Math.max(0.02, frontDip + 0.015);
    const innerCavityGeo = new THREE.CylinderGeometry(
      neckRx * 0.93,
      neckRx * 1.44,
      0.32,
      36,
      1,
      true,
    );
    const innerCavity = new THREE.Mesh(innerCavityGeo, innerLiningMat);
    innerCavity.position.set(0, neckY - cavityTopDrop - 0.16, 0);
    innerCavity.scale.set(1, 1, neckRz / neckRx);
    torsoRigPivot.add(innerCavity);
    geometriesToDispose.push(innerCavityGeo);

    const backYokeInnerGeo = new THREE.CylinderGeometry(
      neckRx * 0.98,
      neckRx * 1.48,
      0.34,
      28,
      1,
      true,
      Math.PI * 0.62,
      Math.PI * 0.76,
    );
    const backYokeInner = new THREE.Mesh(backYokeInnerGeo, innerLiningMat);
    backYokeInner.position.set(0, neckY - 0.13, -0.008);
    backYokeInner.scale.set(1, 1, neckRz / neckRx);
    torsoRigPivot.add(backYokeInner);
    geometriesToDispose.push(backYokeInnerGeo);

    const floorShadowGeo = new THREE.CircleGeometry(neckRx * 1.5, 24);
    const floorShadow = new THREE.Mesh(floorShadowGeo, deepShadowMat);
    floorShadow.position.set(0, neckY - 0.39, 0);
    floorShadow.rotation.x = -Math.PI / 2;
    floorShadow.scale.set(1, neckRz / neckRx, 1);
    torsoRigPivot.add(floorShadow);
    geometriesToDispose.push(floorShadowGeo);

    const tagGeo = new THREE.BoxGeometry(0.14, 0.074, 0.008);
    const tag = new THREE.Mesh(tagGeo, neckTagMat);
    tag.position.set(0, neckY + backRise - 0.072, -neckRz * 0.9);
    tag.rotation.x = 0.08;
    torsoRigPivot.add(tag);
    geometriesToDispose.push(tagGeo);

    if (skipCollarRing) return;

    const collarPts: THREE.Vector3[] = [];
    const collarStitchPts: THREE.Vector3[] = [];
    const segs = 40;
    const frontExp = collarStyle === 'v_neck' ? 0.85 : 1.55;
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const cosA = Math.cos(a);
      const sinA = Math.sin(a);
      let y = neckY;
      if (cosA > 0) {
        y -= frontDip * Math.pow(cosA, frontExp);
      } else {
        y += backRise * Math.pow(Math.abs(cosA), 1.4);
      }
      collarPts.push(new THREE.Vector3(sinA * neckRx, y, cosA * neckRz));
      collarStitchPts.push(
        new THREE.Vector3(sinA * (neckRx * 1.07), y - 0.022, cosA * (neckRz * 1.07)),
      );
    }
    const collarGeo = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(collarPts, true),
      48,
      0.025,
      14,
      true,
    );
    const collar = new THREE.Mesh(collarGeo, contrastRibMat);
    collar.castShadow = true;
    torsoRigPivot.add(collar);
    geometriesToDispose.push(collarGeo);

    const collarStitchGeo = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(collarStitchPts, true),
      44,
      0.0046,
      6,
      true,
    );
    const collarStitch = new THREE.Mesh(collarStitchGeo, seamPipingMat);
    torsoRigPivot.add(collarStitch);
    geometriesToDispose.push(collarStitchGeo);
  };

  if (
    garment === 'tshirt' ||
    garment === 'oversized_tshirt' ||
    garment === 'slim_tshirt' ||
    garment === 'crop_top' ||
    garment === 'tank_top' ||
    garment === 'football_jersey' ||
    garment === 'basketball_jersey' ||
    garment === 'soccer_jersey' ||
    garment === 'training_shirt' ||
    garment === 'compression_shirt' ||
    garment === 'polo' ||
    garment === 'longsleeve' ||
    garment === 'shirt' ||
    garment === 'dress_shirt' ||
    garment === 'flannel_shirt' ||
    garment === 'sweatshirt' ||
    garment === 'hoodie' ||
    garment === 'oversized_hoodie' ||
    garment === 'zip_hoodie' ||
    garment === 'jacket' ||
    garment === 'denim_jacket' ||
    garment === 'leather_jacket' ||
    garment === 'bomber_jacket' ||
    garment === 'windbreaker' ||
    garment === 'varsity_jacket' ||
    garment === 'puffer_jacket' ||
    garment === 'blazer' ||
    garment === 'raincoat' ||
    garment === 'vest' ||
    garment === 'sweater' ||
    garment === 'fleece' ||
    garment === 'cardigan' ||
    garment === 'overcoat'
  ) {
    const shScale = 1.0;
    const yScale = 1.0;
    const neckScale = 1.0;

    const profiles = getTopTorsoProfiles(garment);
    const halfW =
      (garment === 'puffer_jacket' || garment === 'oversized_hoodie'
        ? 0.65
        : garment === 'overcoat' ||
            garment === 'raincoat' ||
            garment === 'jacket' ||
            garment === 'denim_jacket' ||
            garment === 'leather_jacket' ||
            garment === 'bomber_jacket' ||
            garment === 'windbreaker' ||
            garment === 'varsity_jacket' ||
            garment === 'blazer' ||
            garment === 'hoodie' ||
            garment === 'zip_hoodie' ||
            garment === 'oversized_tshirt'
          ? 0.62
          : garment === 'sweatshirt' || garment === 'cardigan'
            ? 0.6
            : garment === 'shirt' ||
                garment === 'dress_shirt' ||
                garment === 'flannel_shirt' ||
                garment === 'polo'
              ? 0.59
              : garment === 'basketball_jersey' || garment === 'tank_top' || garment === 'vest'
                ? 0.53
                : 0.56) * shScale;
    const yMin =
      (garment === 'overcoat' || garment === 'raincoat'
        ? -1.24
        : garment === 'crop_top'
          ? -0.32
          : garment === 'blazer'
            ? -0.94
            : garment === 'hoodie' ||
                garment === 'oversized_hoodie' ||
                garment === 'zip_hoodie' ||
                garment === 'sweatshirt' ||
                garment === 'jacket' ||
                garment === 'denim_jacket' ||
                garment === 'leather_jacket' ||
                garment === 'bomber_jacket' ||
                garment === 'windbreaker' ||
                garment === 'varsity_jacket' ||
                garment === 'puffer_jacket' ||
                garment === 'vest' ||
                garment === 'cardigan' ||
                garment === 'fleece'
              ? -0.78
              : -0.75) * yScale;
    const yMax = 0.64 * yScale;

    const collarStyle: 'round' | 'v_neck' =
      garment === 'basketball_jersey' ||
      garment === 'football_jersey' ||
      garment === 'soccer_jersey' ||
      garment === 'cardigan' ||
      garment === 'blazer'
        ? 'v_neck'
        : 'round';

    const { frontMesh, backMesh } = createFrontBackLoftPair(
      profiles,
      { halfW, yMin, yMax },
      frontMaterial,
      backMaterial,
      46,
      garment === 'shirt' || garment === 'polo' ? 4 : 5,
      0.9,
      collarStyle === 'v_neck' ? 0.85 : 1.55,
    );
    torsoRigPivot.add(frontMesh, backMesh);
    frontPrintMeshes.push(frontMesh);
    backPrintMeshes.push(backMesh);
    geometriesToDispose.push(frontMesh.geometry, backMesh.geometry);

    const bottomProfile = profiles[0];
    const topProfile = profiles[profiles.length - 1];
    const hemCurve = bottomProfile.hemCurve ?? 0;

    const isSleeveless =
      garment === 'tank_top' ||
      garment === 'basketball_jersey' ||
      garment === 'vest';
    const shoulderOutX =
      (garment === 'shirt' || garment === 'dress_shirt' || garment === 'flannel_shirt' || garment === 'polo'
        ? 0.56
        : garment === 'tank_top'
          ? 0.295
          : garment === 'basketball_jersey'
            ? 0.34
            : garment === 'vest'
              ? 0.44
              : 0.52) * shScale;
    ([-1, 1] as const).forEach((side) => {
      const sideSeamEnd = isSleeveless ? profiles.length - 3 : profiles.length - 2;
      const sideSeamPts = profiles.slice(0, sideSeamEnd).map(
        (p) =>
          new THREE.Vector3(
            side * p.rx,
            p.y - (p.shoulderDrop ?? 0) + (p.hemCurve ?? 0),
            p.zOffset ?? 0,
          ),
      );
      const sideSeamGeo = new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(sideSeamPts),
        22,
        0.007,
        6,
        false,
      );
      const sideSeam = new THREE.Mesh(sideSeamGeo, seamPipingMat);
      torsoRigPivot.add(sideSeam);
      geometriesToDispose.push(sideSeamGeo);

      const shoulderSeamMidY = isSleeveless ? 0.70 : 0.62;
      const shoulderSeamEndY = isSleeveless ? 0.655 : 0.53;
      const shoulderSeamGeo = new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * (topProfile.rx * 0.92), topProfile.y - 0.01, -0.01),
          new THREE.Vector3(side * (shoulderOutX * 0.88), shoulderSeamMidY * yScale, 0.0),
          new THREE.Vector3(side * shoulderOutX, shoulderSeamEndY * yScale, 0.0),
        ]),
        12,
        0.007,
        6,
        false,
      );
      const shoulderSeam = new THREE.Mesh(shoulderSeamGeo, seamPipingMat);
      torsoRigPivot.add(shoulderSeam);
      geometriesToDispose.push(shoulderSeamGeo);
    });

    const hemSkirtGeo = new THREE.CylinderGeometry(
      bottomProfile.rx * 0.85,
      bottomProfile.rx * 0.90,
      0.26,
      36,
      1,
      true,
    );
    const hemSkirt = new THREE.Mesh(hemSkirtGeo, innerLiningMat);
    hemSkirt.position.set(0, bottomProfile.y + 0.135, 0);
    hemSkirt.scale.set(1, 1, bottomProfile.rz / bottomProfile.rx);
    torsoRigPivot.add(hemSkirt);
    geometriesToDispose.push(hemSkirtGeo);

    const hemShadowCapGeo = new THREE.CircleGeometry(bottomProfile.rx * 0.84, 32);
    const hemShadowCap = new THREE.Mesh(hemShadowCapGeo, deepShadowMat);
    hemShadowCap.position.set(0, bottomProfile.y + 0.255, 0);
    hemShadowCap.rotation.x = Math.PI / 2;
    hemShadowCap.scale.set(1, bottomProfile.rz / bottomProfile.rx, 1);
    torsoRigPivot.add(hemShadowCap);
    geometriesToDispose.push(hemShadowCapGeo);

    const hasRibWaist =
      garment === 'hoodie' ||
      garment === 'oversized_hoodie' ||
      garment === 'zip_hoodie' ||
      garment === 'sweatshirt' ||
      garment === 'jacket' ||
      garment === 'bomber_jacket' ||
      garment === 'varsity_jacket' ||
      garment === 'sweater' ||
      garment === 'cardigan' ||
      garment === 'fleece';
    const hemPts: THREE.Vector3[] = [];
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      const cosA = Math.cos(a);
      const sinA = Math.sin(a);
      const y = bottomProfile.y + hemCurve * (1 - Math.pow(Math.abs(cosA), 1.6));
      hemPts.push(
        new THREE.Vector3(
          sinA * bottomProfile.rx * 0.99,
          y,
          cosA * bottomProfile.rz * (cosA > 0 ? 0.99 : 0.9),
        ),
      );
    }
    const isShirtStyle =
      garment === 'shirt' || garment === 'dress_shirt' || garment === 'flannel_shirt';
    const hemGeo = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(hemPts, true),
      44,
      hasRibWaist ? 0.039 : isShirtStyle ? 0.011 : 0.014,
      10,
      true,
    );
    const hem = new THREE.Mesh(hemGeo, hasRibWaist ? contrastRibMat : bodyTrimMat);
    hem.castShadow = true;
    torsoRigPivot.add(hem);
    geometriesToDispose.push(hemGeo);

    const topStitchPts = hemPts.map(
      (pt) => new THREE.Vector3(pt.x * 0.996, pt.y + (hasRibWaist ? 0.048 : 0.024), pt.z * 0.996),
    );
    const topStitchGeo = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(topStitchPts, true),
      40,
      0.0028,
      6,
      true,
    );
    const topStitch = new THREE.Mesh(topStitchGeo, seamPipingMat);
    torsoRigPivot.add(topStitch);
    geometriesToDispose.push(topStitchGeo);

    addHollowNeckInterior(
      topProfile.y,
      topProfile.rx,
      topProfile.rz,
      topProfile.frontNeckDip ?? 0.11,
      topProfile.backNeckRise ?? 0.03,
      isShirtStyle ||
        garment === 'polo' ||
        garment === 'cardigan' ||
        garment === 'denim_jacket' ||
        garment === 'leather_jacket' ||
        garment === 'blazer',
      collarStyle,
    );

    const shoulderX =
      (garment === 'puffer_jacket'
        ? 0.565
        : garment === 'oversized_hoodie'
          ? 0.62
          : garment === 'oversized_tshirt'
            ? 0.60
            : garment === 'overcoat' || garment === 'raincoat'
              ? 0.60
              : garment === 'varsity_jacket' || garment === 'bomber_jacket'
                ? 0.59
                : garment === 'jacket' ||
                    garment === 'denim_jacket' ||
                    garment === 'leather_jacket' ||
                    garment === 'windbreaker' ||
                    garment === 'blazer' ||
                    garment === 'hoodie' ||
                    garment === 'zip_hoodie'
                  ? 0.58
                  : garment === 'sweatshirt' || garment === 'cardigan'
                    ? 0.57
                    : isShirtStyle || garment === 'polo'
                      ? 0.555
                      : garment === 'compression_shirt'
                        ? 0.51
                        : garment === 'slim_tshirt'
                          ? 0.525
                          : 0.55) * shScale;
    const shoulderY = 0.52 * yScale;
    const sleeveMode: 'short' | 'boxy_short' | 'long' =
      garment === 'oversized_tshirt'
        ? 'boxy_short'
        : garment === 'tshirt' ||
            garment === 'slim_tshirt' ||
            garment === 'crop_top' ||
            garment === 'polo' ||
            garment === 'football_jersey' ||
            garment === 'soccer_jersey' ||
            garment === 'training_shirt'
          ? 'short'
          : 'long';
    const sleeveBulk =
      garment === 'puffer_jacket'
        ? 1.24
        : garment === 'oversized_hoodie' || garment === 'bomber_jacket'
          ? 1.18
          : garment === 'overcoat' ||
              garment === 'raincoat' ||
              garment === 'jacket' ||
              garment === 'denim_jacket' ||
              garment === 'leather_jacket' ||
              garment === 'windbreaker' ||
              garment === 'varsity_jacket' ||
              garment === 'blazer' ||
              garment === 'hoodie' ||
              garment === 'zip_hoodie'
            ? 1.12
            : garment === 'sweatshirt' || garment === 'oversized_tshirt'
              ? 1.1
              : garment === 'fleece' || garment === 'sweater' || garment === 'cardigan'
                ? 1.08
                : garment === 'compression_shirt'
                  ? 0.88
                  : garment === 'slim_tshirt' || garment === 'crop_top'
                    ? 0.92
                    : isShirtStyle ||
                        garment === 'polo' ||
                        garment === 'football_jersey' ||
                        garment === 'soccer_jersey' ||
                        garment === 'training_shirt'
                      ? 0.96
                      : 1.0;
    const printableSleeves =
      garment === 'tshirt' ||
      garment === 'oversized_tshirt' ||
      garment === 'slim_tshirt' ||
      garment === 'crop_top' ||
      garment === 'polo' ||
      garment === 'shirt' ||
      garment === 'dress_shirt' ||
      garment === 'flannel_shirt' ||
      garment === 'sweatshirt' ||
      garment === 'hoodie' ||
      garment === 'oversized_hoodie' ||
      garment === 'zip_hoodie' ||
      garment === 'longsleeve' ||
      garment === 'jacket' ||
      garment === 'bomber_jacket' ||
      garment === 'windbreaker' ||
      garment === 'raincoat' ||
      garment === 'puffer_jacket' ||
      garment === 'sweater' ||
      garment === 'cardigan' ||
      garment === 'fleece' ||
      garment === 'training_shirt' ||
      garment === 'compression_shirt';

    if (!isSleeveless) {
      addTailoredSleeves(
        shoulderX,
        shoulderY,
        sleeveMode,
        sleeveBulk,
        garment === 'polo' ||
          garment === 'football_jersey' ||
          garment === 'soccer_jersey' ||
          garment === 'hoodie' ||
          garment === 'oversized_hoodie' ||
          garment === 'zip_hoodie' ||
          garment === 'sweatshirt' ||
          garment === 'longsleeve' ||
          garment === 'jacket' ||
          garment === 'bomber_jacket' ||
          garment === 'windbreaker' ||
          garment === 'varsity_jacket' ||
          garment === 'puffer_jacket' ||
          garment === 'sweater' ||
          garment === 'cardigan' ||
          garment === 'fleece',
        printableSleeves,
        isShirtStyle || garment === 'denim_jacket' || garment === 'leather_jacket' || garment === 'blazer',
        garment === 'varsity_jacket' ? leatherMat : undefined,
      );
    }

    if (isShirtStyle) {
      // --- ULTRA-TAILORED COLLARED BUTTON-DOWN SHIRT ARCHITECTURE ---
      const collarRx = 0.195 * neckScale;
      const collarBaseRx = 0.222 * neckScale;
      const collarY = topProfile.y;

      // 1. Structured two-piece collar stand + interior contrast band lining
      const standGeo = new THREE.CylinderGeometry(collarRx, collarBaseRx, 0.108, 42, 1, true);
      const collarStand = new THREE.Mesh(standGeo, bodyTrimMat);
      collarStand.position.set(0, collarY + 0.015, 0.0);
      collarStand.scale.set(1, 1, 0.76);
      collarStand.castShadow = true;
      torsoRigPivot.add(collarStand);
      geometriesToDispose.push(standGeo);

      const standInnerGeo = new THREE.CylinderGeometry(
        collarRx * 0.975,
        collarBaseRx * 0.975,
        0.102,
        38,
        1,
        true,
      );
      const standInner = new THREE.Mesh(standInnerGeo, innerLiningMat);
      standInner.position.set(0, collarY + 0.015, 0.0);
      standInner.scale.set(1, 1, 0.76);
      torsoRigPivot.add(standInner);
      geometriesToDispose.push(standInnerGeo);

      const standTopGeo = new THREE.TorusGeometry(collarRx + 0.002, 0.0085, 10, 40);
      const standTop = new THREE.Mesh(standTopGeo, bodyTrimMat);
      standTop.position.set(0, collarY + 0.068, 0);
      standTop.rotation.x = Math.PI / 2;
      standTop.scale.set(1, 0.76, 1);
      torsoRigPivot.add(standTop);
      geometriesToDispose.push(standTopGeo);

      const standStitchGeo = new THREE.TorusGeometry(collarBaseRx * 1.005, 0.004, 6, 40);
      const standStitch = new THREE.Mesh(standStitchGeo, seamPipingMat);
      standStitch.position.set(0, collarY - 0.036, 0);
      standStitch.rotation.x = Math.PI / 2;
      standStitch.scale.set(1, 0.76, 1);
      torsoRigPivot.add(standStitch);
      geometriesToDispose.push(standStitchGeo);

      // 2. Sculpted spread collar wings with crisp perimeter topstitching
      ([-1, 1] as const).forEach((side) => {
        const wingShape = new THREE.Shape();
        wingShape.moveTo(0, 0.048);
        wingShape.lineTo(side * 0.168, 0.026);
        wingShape.lineTo(side * 0.194, -0.102);
        wingShape.lineTo(side * 0.038, -0.068);
        wingShape.closePath();

        const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
          depth: 0.015,
          bevelEnabled: true,
          bevelThickness: 0.0055,
          bevelSize: 0.0055,
          bevelSegments: 2,
        });
        const wing = new THREE.Mesh(wingGeo, bodyTrimMat);
        wing.position.set(side * 0.032 * neckScale, collarY + 0.01, 0.145 * neckScale);
        wing.rotation.y = side * -0.44;
        wing.rotation.x = -0.28;
        wing.rotation.z = side * 0.06;
        wing.castShadow = true;
        torsoRigPivot.add(wing);
        geometriesToDispose.push(wingGeo);

        // Delicate collar wing edge topstitching
        const wingStitchCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.042, -0.06, 0.022),
          new THREE.Vector3(side * 0.184, -0.094, 0.022),
          new THREE.Vector3(side * 0.158, 0.02, 0.022),
        ]);
        const wingStitchGeo = new THREE.TubeGeometry(wingStitchCurve, 14, 0.0028, 6, false);
        const wingStitch = new THREE.Mesh(wingStitchGeo, seamPipingMat);
        wing.add(wingStitch);
        geometriesToDispose.push(wingStitchGeo);
      });

      const backFoldCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.205 * neckScale, collarY + 0.01, 0.035),
        new THREE.Vector3(-0.155 * neckScale, collarY + 0.045, -0.14),
        new THREE.Vector3(0, collarY + 0.058, -0.172 * neckScale),
        new THREE.Vector3(0.155 * neckScale, collarY + 0.045, -0.14),
        new THREE.Vector3(0.205 * neckScale, collarY + 0.01, 0.035),
      ]);
      const backFoldGeo = new THREE.TubeGeometry(backFoldCurve, 30, 0.022, 10, false);
      const backFold = new THREE.Mesh(backFoldGeo, bodyTrimMat);
      backFold.castShadow = true;
      torsoRigPivot.add(backFold);
      geometriesToDispose.push(backFoldGeo);

      // 3. Contoured Center Front Button Placket with stitched buttonholes & X-stitched pearl buttons
      const sampleShirtChestZ = (targetY: number): number => {
        for (let idx = 0; idx < profiles.length - 1; idx++) {
          const p0 = profiles[idx];
          const p1 = profiles[idx + 1];
          if (targetY <= p1.y || idx === profiles.length - 2) {
            const t = THREE.MathUtils.clamp((targetY - p0.y) / (p1.y - p0.y || 1), 0, 1);
            const rz = THREE.MathUtils.lerp(p0.rz, p1.rz, t);
            const zOff = THREE.MathUtils.lerp(p0.zOffset ?? 0, p1.zOffset ?? 0, t);
            return rz + zOff;
          }
        }
        return 0.27;
      };

      const placketSegs = 22;
      const placketPts: THREE.Vector3[] = [];
      const placketLeftStitch: THREE.Vector3[] = [];
      const placketRightStitch: THREE.Vector3[] = [];
      for (let i = 0; i <= placketSegs; i++) {
        const py = THREE.MathUtils.lerp(-0.88 * yScale, 0.635 * yScale, i / placketSegs);
        const pz = sampleShirtChestZ(py) + 0.008;
        placketPts.push(new THREE.Vector3(0, py, pz));
        placketLeftStitch.push(new THREE.Vector3(-0.029, py, pz + 0.002));
        placketRightStitch.push(new THREE.Vector3(0.029, py, pz + 0.002));
      }

      const placketGeo = new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(placketPts),
        24,
        0.023,
        10,
        false,
      );
      const placket = new THREE.Mesh(placketGeo, bodyTrimMat);
      placket.scale.set(1.38, 1, 0.34);
      placket.castShadow = true;
      torsoRigPivot.add(placket);
      geometriesToDispose.push(placketGeo);

      [placketLeftStitch, placketRightStitch].forEach((stitchPts) => {
        const stGeo = new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3(stitchPts),
          22,
          0.0036,
          6,
          false,
        );
        const stMesh = new THREE.Mesh(stGeo, seamPipingMat);
        torsoRigPivot.add(stMesh);
        geometriesToDispose.push(stGeo);
      });

      // 4. Sculpted Mother-of-Pearl Dress Buttons + X-Thread Stitch + Buttonhole Bar-Tacks
      const shirtBtnGeo = new THREE.CylinderGeometry(0.017, 0.017, 0.0085, 20);
      const threadGeo = new THREE.BoxGeometry(0.014, 0.0024, 0.0028);
      const buttonholeGeo = new THREE.BoxGeometry(0.006, 0.028, 0.004);
      geometriesToDispose.push(shirtBtnGeo, threadGeo, buttonholeGeo);

      const addStitchedButton = (px: number, py: number, pz: number, rotX = Math.PI / 2) => {
        const btnWrap = new THREE.Group();
        btnWrap.position.set(px, py, pz);
        btnWrap.rotation.x = rotX;
        const btn = new THREE.Mesh(shirtBtnGeo, buttonMat);
        btn.castShadow = true;
        btnWrap.add(btn);

        const t1 = new THREE.Mesh(threadGeo, seamPipingMat);
        t1.position.y = 0.0048;
        t1.rotation.y = Math.PI / 4;
        const t2 = new THREE.Mesh(threadGeo, seamPipingMat);
        t2.position.y = 0.0048;
        t2.rotation.y = -Math.PI / 4;
        btnWrap.add(t1, t2);
        torsoRigPivot.add(btnWrap);
      };

      addStitchedButton(0, collarY - 0.042, 0.168 * neckScale, Math.PI / 2 - 0.16);

      [-0.64, -0.38, -0.12, 0.14, 0.40, 0.58].forEach((baseY) => {
        const by = baseY * yScale;
        const bz = sampleShirtChestZ(by) + 0.015;
        const hole = new THREE.Mesh(buttonholeGeo, seamPipingMat);
        hole.position.set(0, by - 0.002, bz - 0.003);
        torsoRigPivot.add(hole);
        addStitchedButton(0, by, bz, Math.PI / 2);
      });

      // 5. Beveled Tailored Left Chest Patch Pocket + Welt Top Band + Perimeter Seam
      const pocketShape = new THREE.Shape();
      pocketShape.moveTo(-0.088, 0.105);
      pocketShape.lineTo(0.088, 0.105);
      pocketShape.lineTo(0.086, -0.075);
      pocketShape.lineTo(0.056, -0.108);
      pocketShape.lineTo(-0.056, -0.108);
      pocketShape.lineTo(-0.086, -0.075);
      pocketShape.closePath();

      const chestPocketGeo = new THREE.ExtrudeGeometry(pocketShape, {
        depth: 0.012,
        bevelEnabled: true,
        bevelThickness: 0.004,
        bevelSize: 0.004,
        bevelSegments: 2,
      });
      const pocketCenterX = 0.255 * shScale;
      const pocketCenterY = 0.215 * yScale;
      const pocketZ = sampleShirtChestZ(pocketCenterY) * 0.875;
      const chestPocket = new THREE.Mesh(chestPocketGeo, bodyTrimMat);
      chestPocket.position.set(pocketCenterX, pocketCenterY, pocketZ);
      chestPocket.rotation.y = 0.36;
      chestPocket.rotation.x = -0.04;
      chestPocket.castShadow = true;
      chestPocket.receiveShadow = true;
      torsoRigPivot.add(chestPocket);
      geometriesToDispose.push(chestPocketGeo);

      // Pocket perimeter topstitch + folded top cuff trim
      const pocketPerimeter = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.082, 0.082, 0.016),
        new THREE.Vector3(-0.081, -0.071, 0.016),
        new THREE.Vector3(-0.053, -0.102, 0.016),
        new THREE.Vector3(0.053, -0.102, 0.016),
        new THREE.Vector3(0.081, -0.071, 0.016),
        new THREE.Vector3(0.082, 0.082, 0.016),
      ]);
      const pocketStitchGeo = new THREE.TubeGeometry(pocketPerimeter, 22, 0.0028, 6, false);
      const pocketStitch = new THREE.Mesh(pocketStitchGeo, seamPipingMat);
      chestPocket.add(pocketStitch);
      geometriesToDispose.push(pocketStitchGeo);

      const pocketWeltGeo = new THREE.BoxGeometry(0.172, 0.022, 0.004);
      const pocketWelt = new THREE.Mesh(pocketWeltGeo, seamPipingMat);
      pocketWelt.position.set(0, 0.088, 0.014);
      chestPocket.add(pocketWelt);
      geometriesToDispose.push(pocketWeltGeo);

      // 6. Tailored Back Horizontal Yoke Seam + Center Locker Loop + Vertical Box-Pleat Folds
      const yokePts: THREE.Vector3[] = [];
      for (let i = 0; i <= 20; i++) {
        const t = i / 20;
        const x = THREE.MathUtils.lerp(-0.54 * shScale, 0.54 * shScale, t);
        const z = -Math.sqrt(Math.max(0.02, 1 - (x / (0.57 * shScale)) ** 2)) * 0.22 - 0.004;
        yokePts.push(new THREE.Vector3(x, (0.55 - Math.abs(x) * 0.04) * yScale, z));
      }
      const yokeGeo = new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(yokePts),
        24,
        0.005,
        6,
        false,
      );
      const yokeSeam = new THREE.Mesh(yokeGeo, seamPipingMat);
      torsoRigPivot.add(yokeSeam);
      geometriesToDispose.push(yokeGeo);

      // Center-back woven locker hang loop
      const lockerLoopGeo = new THREE.TorusGeometry(0.022, 0.0045, 8, 16, Math.PI);
      const lockerLoop = new THREE.Mesh(lockerLoopGeo, seamPipingMat);
      lockerLoop.position.set(0, 0.555 * yScale, -0.224);
      lockerLoop.rotation.x = Math.PI * 0.5;
      torsoRigPivot.add(lockerLoop);
      geometriesToDispose.push(lockerLoopGeo);

      // Crisp twin back box-pleat folds descending from shoulder yoke
      ([-1, 1] as const).forEach((pSide) => {
        const pleatCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(pSide * 0.055, 0.53 * yScale, -0.226),
          new THREE.Vector3(pSide * 0.052, 0.24 * yScale, -0.268),
          new THREE.Vector3(pSide * 0.046, -0.18 * yScale, -0.248),
        ]);
        const pleatGeo = new THREE.TubeGeometry(pleatCurve, 14, 0.0048, 6, false);
        const pleatFold = new THREE.Mesh(pleatGeo, seamPipingMat);
        torsoRigPivot.add(pleatFold);
        geometriesToDispose.push(pleatGeo);
      });

      // 7. Side-Seam Curved Hem Triangle Gussets
      const gussetShape = new THREE.Shape();
      gussetShape.moveTo(0, 0.055);
      gussetShape.lineTo(0.036, 0);
      gussetShape.lineTo(-0.036, 0);
      gussetShape.closePath();
      const gussetGeo = new THREE.ExtrudeGeometry(gussetShape, {
        depth: 0.006,
        bevelEnabled: false,
      });
      geometriesToDispose.push(gussetGeo);
      ([-1, 1] as const).forEach((gSide) => {
        const gusset = new THREE.Mesh(gussetGeo, bodyTrimMat);
        gusset.position.set(gSide * (bottomProfile.rx * 0.995), bottomProfile.y + 0.015, 0);
        gusset.rotation.y = gSide * Math.PI * 0.5;
        torsoRigPivot.add(gusset);
      });
    }

    if (garment === 'polo') {
      // Rib-knit two-piece polo collar + 2-button center placket + side vent slits
      const collarRx = 0.195 * neckScale;
      const collarBaseRx = 0.22 * neckScale;
      const collarY = topProfile.y;

      const standGeo = new THREE.CylinderGeometry(collarRx, collarBaseRx, 0.088, 38, 1, true);
      const collarStand = new THREE.Mesh(standGeo, contrastRibMat);
      collarStand.position.set(0, collarY + 0.012, 0);
      collarStand.scale.set(1, 1, 0.78);
      collarStand.castShadow = true;
      torsoRigPivot.add(collarStand);
      geometriesToDispose.push(standGeo);

      ([-1, 1] as const).forEach((side) => {
        const wingShape = new THREE.Shape();
        wingShape.moveTo(0, 0.04);
        wingShape.lineTo(side * 0.155, 0.02);
        wingShape.lineTo(side * 0.18, -0.092);
        wingShape.lineTo(side * 0.036, -0.064);
        wingShape.closePath();

        const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
          depth: 0.016,
          bevelEnabled: true,
          bevelThickness: 0.005,
          bevelSize: 0.005,
          bevelSegments: 2,
        });
        const wing = new THREE.Mesh(wingGeo, contrastRibMat);
        wing.position.set(side * 0.032 * neckScale, collarY + 0.008, 0.142 * neckScale);
        wing.rotation.y = side * -0.42;
        wing.rotation.x = -0.26;
        wing.rotation.z = side * 0.06;
        wing.castShadow = true;
        torsoRigPivot.add(wing);
        geometriesToDispose.push(wingGeo);
      });

      const backFoldCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.2 * neckScale, collarY + 0.01, 0.03),
        new THREE.Vector3(-0.15 * neckScale, collarY + 0.04, -0.135),
        new THREE.Vector3(0, collarY + 0.052, -0.168 * neckScale),
        new THREE.Vector3(0.15 * neckScale, collarY + 0.04, -0.135),
        new THREE.Vector3(0.2 * neckScale, collarY + 0.01, 0.03),
      ]);
      const backFoldGeo = new THREE.TubeGeometry(backFoldCurve, 26, 0.022, 10, false);
      const backFold = new THREE.Mesh(backFoldGeo, contrastRibMat);
      torsoRigPivot.add(backFold);
      geometriesToDispose.push(backFoldGeo);

      // 2-Button Upper Chest Polo Placket + Box Bar-Tack Stitch
      const placketGeo = new THREE.BoxGeometry(0.064, 0.34 * yScale, 0.016);
      const placket = new THREE.Mesh(placketGeo, bodyTrimMat);
      placket.position.set(0, 0.44 * yScale, 0.258);
      placket.rotation.x = -0.26;
      placket.castShadow = true;
      torsoRigPivot.add(placket);
      geometriesToDispose.push(placketGeo);

      const placketStitchGeo = new THREE.BoxGeometry(0.068, 0.344 * yScale, 0.004);
      const placketStitch = new THREE.Mesh(placketStitchGeo, seamPipingMat);
      placketStitch.position.set(0, 0.44 * yScale, 0.254);
      placketStitch.rotation.x = -0.26;
      torsoRigPivot.add(placketStitch);
      geometriesToDispose.push(placketStitchGeo);

      const poloBtnGeo = new THREE.CylinderGeometry(0.017, 0.017, 0.0085, 18);
      geometriesToDispose.push(poloBtnGeo);
      [0.52, 0.37].forEach((by, idx) => {
        const btn = new THREE.Mesh(poloBtnGeo, buttonMat);
        btn.position.set(0, by * yScale, idx === 0 ? 0.244 : 0.282);
        btn.rotation.x = Math.PI / 2 - 0.26;
        torsoRigPivot.add(btn);
      });
    }

    if (garment === 'basketball_jersey' || garment === 'tank_top') {
      // Sleeveless deep curved armhole bindings hugging torso contour; court side racing stripes on basketball jersey
      const isBball = garment === 'basketball_jersey';
      ([-1, 1] as const).forEach((side) => {
        const armholePts: THREE.Vector3[] = [];
        const armCenterX = isBball ? 0.388 : 0.335;
        const armRadiusY = isBball ? 0.215 : 0.205;
        for (let i = 0; i <= 24; i++) {
          const a = (i / 24) * Math.PI * 2;
          const xCurve = armCenterX - Math.cos(a) * 0.085;
          armholePts.push(
            new THREE.Vector3(
              side * xCurve,
              0.46 + Math.cos(a) * armRadiusY,
              Math.sin(a) * (isBball ? 0.155 : 0.145),
            ),
          );
        }
        const armholeRingGeo = new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3(armholePts, true),
          32,
          isBball ? 0.021 : 0.018,
          10,
          true,
        );
        const armholeRing = new THREE.Mesh(
          armholeRingGeo,
          isBball ? contrastRibMat : bodyTrimMat,
        );
        armholeRing.castShadow = true;
        torsoRigPivot.add(armholeRing);
        geometriesToDispose.push(armholeRingGeo);

        const armShadowGeo = new THREE.CircleGeometry(isBball ? 0.135 : 0.125, 24);
        const armShadow = new THREE.Mesh(armShadowGeo, deepShadowMat);
        armShadow.position.set(side * (isBball ? 0.39 : 0.34), 0.45, 0);
        armShadow.rotation.y = side * Math.PI * 0.5;
        armShadow.scale.set(1.0, 1.48, 1);
        torsoRigPivot.add(armShadow);
        geometriesToDispose.push(armShadowGeo);

        if (isBball) {
          // Vertical contrast side racing trim running down each court flank
          const sideStripePts = profiles.slice(0, 6).map(
            (p) =>
              new THREE.Vector3(
                side * (p.rx * 1.012),
                p.y + (p.hemCurve ?? 0),
                0.015,
              ),
          );
          const sideStripeGeo = new THREE.TubeGeometry(
            new THREE.CatmullRomCurve3(sideStripePts),
            20,
            0.022,
            8,
            false,
          );
          const sideStripe = new THREE.Mesh(sideStripeGeo, contrastRibMat);
          sideStripe.scale.set(1, 1, 2.3);
          torsoRigPivot.add(sideStripe);
          geometriesToDispose.push(sideStripeGeo);
        }
      });
    }

    if (garment === 'football_jersey' || garment === 'soccer_jersey' || garment === 'training_shirt') {
      // Sculpted athletic raglan shoulder panels (blank, zero branding)
      ([-1, 1] as const).forEach((side) => {
        const panelCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.23, 0.755, 0.012),
          new THREE.Vector3(side * 0.40, 0.655, 0.01),
          new THREE.Vector3(side * 0.56, 0.51, 0.004),
          new THREE.Vector3(side * 0.69, 0.37, 0.006),
        ]);
        const panelGeo = new THREE.TubeGeometry(panelCurve, 18, garment === 'football_jersey' ? 0.028 : 0.012, 10, false);
        const panelMesh = new THREE.Mesh(panelGeo, garment === 'football_jersey' ? footballShoulderMat : seamPipingMat);
        panelMesh.scale.set(1, 0.55, 1.35);
        panelMesh.castShadow = true;
        torsoRigPivot.add(panelMesh);
        geometriesToDispose.push(panelGeo);
      });
    }

    if (garment === 'flannel_shirt') {
      // Twin buttoned chest flap pockets on flannel shirt (front) + back box pleat seam
      ([-1, 1] as const).forEach((side) => {
        const pGeo = new THREE.BoxGeometry(0.19, 0.2, 0.022);
        const pocket = new THREE.Mesh(pGeo, bodyTrimMat);
        pocket.position.set(side * 0.22, 0.24, 0.285);
        pocket.rotation.y = side * 0.16;
        pocket.castShadow = true;
        torsoRigPivot.add(pocket);
        geometriesToDispose.push(pGeo);

        const fGeo = new THREE.BoxGeometry(0.198, 0.068, 0.028);
        const flap = new THREE.Mesh(fGeo, contrastRibMat);
        flap.position.set(side * 0.22, 0.32, 0.292);
        flap.rotation.y = side * 0.16;
        torsoRigPivot.add(flap);
        geometriesToDispose.push(fGeo);

        const bGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.01, 14);
        const btn = new THREE.Mesh(bGeo, buttonMat);
        btn.position.set(side * 0.22, 0.305, 0.312);
        btn.rotation.x = Math.PI / 2;
        torsoRigPivot.add(btn);
        geometriesToDispose.push(bGeo);
      });
    }

    if (garment === 'compression_shirt') {
      // Sculpted ergonomic flatlock athletic seam lines (front + back)
      ([-1, 1] as const).forEach((side) => {
        const frontSeam = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.34, 0.56, 0.14),
          new THREE.Vector3(side * 0.26, 0.12, 0.26),
          new THREE.Vector3(side * 0.28, -0.46, 0.24),
          new THREE.Vector3(side * 0.33, -0.88, 0.21),
        ]);
        const fsGeo = new THREE.TubeGeometry(frontSeam, 18, 0.0055, 6, false);
        const fs = new THREE.Mesh(fsGeo, seamPipingMat);
        torsoRigPivot.add(fs);
        geometriesToDispose.push(fsGeo);

        const backSeam = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.32, 0.56, -0.14),
          new THREE.Vector3(side * 0.24, 0.12, -0.24),
          new THREE.Vector3(side * 0.25, -0.46, -0.22),
          new THREE.Vector3(side * 0.3, -0.88, -0.2),
        ]);
        const bsGeo = new THREE.TubeGeometry(backSeam, 18, 0.0055, 6, false);
        const bs = new THREE.Mesh(bsGeo, seamPipingMat);
        torsoRigPivot.add(bs);
        geometriesToDispose.push(bsGeo);
      });
    }

    if (garment === 'sweatshirt') {
      // Stitched athletic crewneck V-gusset inset directly beneath collar
      const vShape = new THREE.Shape();
      vShape.moveTo(-0.088, 0);
      vShape.lineTo(0.088, 0);
      vShape.lineTo(0, -0.105);
      vShape.closePath();
      const vGeo = new THREE.ExtrudeGeometry(vShape, {
        depth: 0.012,
        bevelEnabled: true,
        bevelThickness: 0.004,
        bevelSize: 0.004,
        bevelSegments: 2,
      });
      const vGusset = new THREE.Mesh(vGeo, contrastRibMat);
      vGusset.position.set(0, 0.625 * yScale, 0.205);
      vGusset.rotation.x = -0.28;
      torsoRigPivot.add(vGusset);
      geometriesToDispose.push(vGeo);

      const vStitchCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.088, 0.625 * yScale, 0.218),
        new THREE.Vector3(0, 0.515 * yScale, 0.252),
        new THREE.Vector3(0.088, 0.625 * yScale, 0.218),
      ]);
      const vStitchGeo = new THREE.TubeGeometry(vStitchCurve, 12, 0.0042, 6, false);
      const vStitch = new THREE.Mesh(vStitchGeo, seamPipingMat);
      torsoRigPivot.add(vStitch);
      geometriesToDispose.push(vStitchGeo);
    }

    if (garment === 'hoodie' || garment === 'oversized_hoodie' || garment === 'zip_hoodie') {
      const hoodGeo = new THREE.SphereGeometry(
        0.31,
        28,
        20,
        Math.PI * 0.1,
        Math.PI * 0.8,
        0,
        Math.PI * 0.78,
      );
      const hood = new THREE.Mesh(hoodGeo, bodyTrimMat);
      hood.position.set(0, 0.77, -0.18);
      hood.rotation.x = -0.62;
      hood.rotation.y = Math.PI;
      hood.scale.set(1.06, 1.12, 1.18);
      hood.castShadow = true;
      torsoRigPivot.add(hood);
      geometriesToDispose.push(hoodGeo);

      const innerHoodGeo = new THREE.SphereGeometry(
        0.285,
        24,
        16,
        Math.PI * 0.14,
        Math.PI * 0.72,
        0,
        Math.PI * 0.72,
      );
      const innerHood = new THREE.Mesh(innerHoodGeo, innerLiningMat);
      innerHood.position.set(0, 0.77, -0.175);
      innerHood.rotation.x = -0.62;
      innerHood.rotation.y = Math.PI;
      innerHood.scale.set(1.04, 1.1, 1.16);
      torsoRigPivot.add(innerHood);
      geometriesToDispose.push(innerHoodGeo);

      // Draped double-layer hood throat cowl bridging collar overlap cleanly with zero void
      const hoodCowlGeo = new THREE.TorusGeometry(0.21, 0.048, 14, 34);
      const hoodCowl = new THREE.Mesh(hoodCowlGeo, bodyTrimMat);
      hoodCowl.position.set(0, 0.745, 0.015);
      hoodCowl.rotation.x = Math.PI * 0.44;
      hoodCowl.scale.set(1.06, 0.84, 1.15);
      hoodCowl.castShadow = true;
      torsoRigPivot.add(hoodCowl);
      geometriesToDispose.push(hoodCowlGeo);

      ([-1, 1] as const).forEach((side) => {
        // Metallic drawstring grommet at hood throat
        const grommetGeo = new THREE.TorusGeometry(0.015, 0.004, 8, 16);
        const grommet = new THREE.Mesh(grommetGeo, metalHardwareMat);
        grommet.position.set(side * 0.068, 0.672, 0.214);
        grommet.rotation.x = -0.2;
        torsoRigPivot.add(grommet);
        geometriesToDispose.push(grommetGeo);

        // Chest-contouring drawstrings resting tightly along hood throat -> chest fabric
        const stringCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.068, 0.67, 0.215),
          new THREE.Vector3(side * 0.074, 0.49, 0.286),
          new THREE.Vector3(side * 0.068, 0.29, 0.312),
        ]);
        const stringGeo = new THREE.TubeGeometry(stringCurve, 16, 0.0095, 8, false);
        const stringMesh = new THREE.Mesh(stringGeo, contrastRibMat);
        stringMesh.castShadow = true;
        torsoRigPivot.add(stringMesh);
        geometriesToDispose.push(stringGeo);

        const agletGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.04, 12);
        const aglet = new THREE.Mesh(agletGeo, metalHardwareMat);
        aglet.position.set(side * 0.068, 0.27, 0.312);
        torsoRigPivot.add(aglet);
        geometriesToDispose.push(agletGeo);
      });

      const buildCurvedPocketMesh = (
        xMin: number,
        xMax: number,
        yBot: number,
        yTop: number,
        angleTopSlope = false,
        mirrorSide = 1,
      ) => {
        const cols = 18;
        const rows = 8;
        const positions: number[] = [];
        const uvs: number[] = [];
        const indices: number[] = [];
        const torsoRx = 0.615;
        const torsoRz = 0.308;

        // Build front face + thick wrap-back border (2 layers: front surface + inner flush layer)
        for (let layer = 0; layer < 2; layer++) {
          const zLift = layer === 0 ? 0.036 : -0.004;
          for (let r = 0; r <= rows; r++) {
            const v = r / rows;
            const y = THREE.MathUtils.lerp(yBot, yTop, v);
            for (let c = 0; c <= cols; c++) {
              const u = c / cols;
              // Taper top shoulder edge inward for kangaroo hand entry slant
              const edgeTaper = angleTopSlope
                ? 0
                : v > 0.38
                  ? ((v - 0.38) / 0.62) * 0.115
                  : 0;
              const rowXMin =
                xMin < 0
                  ? xMin + edgeTaper
                  : xMin;
              const rowXMax =
                xMax > 0
                  ? xMax - (angleTopSlope && mirrorSide < 0 ? 0 : edgeTaper)
                  : xMax;
              const x = THREE.MathUtils.lerp(rowXMin, rowXMax, u);
              const xRatio = Math.min(0.92, Math.abs(x) / torsoRx);
              const torsoSurfaceZ = Math.sqrt(Math.max(0.08, 1 - xRatio * xRatio)) * torsoRz;
              // Soft beveled pillow puff in center of pocket front
              const puff =
                layer === 0
                  ? Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * 0.012
                  : 0;
              const z = torsoSurfaceZ + zLift + puff;
              positions.push(x, y, z);
              uvs.push(u, v);
            }
          }
        }

        const stride = cols + 1;
        const layerSize = (rows + 1) * stride;
        // Front face triangles
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const a = r * stride + c;
            const b = a + 1;
            const d = (r + 1) * stride + c;
            const e = d + 1;
            indices.push(a, b, d, b, e, d);
          }
        }
        // Perimeter bevel skirts bridging front layer to back layer cleanly
        for (let c = 0; c < cols; c++) {
          // Bottom edge
          const fb0 = c;
          const fb1 = c + 1;
          const bb0 = layerSize + c;
          const bb1 = layerSize + c + 1;
          indices.push(fb0, bb0, fb1, fb1, bb0, bb1);
          // Top edge
          const ft0 = rows * stride + c;
          const ft1 = rows * stride + c + 1;
          const bt0 = layerSize + rows * stride + c;
          const bt1 = layerSize + rows * stride + c + 1;
          indices.push(ft0, ft1, bt0, ft1, bt1, bt0);
        }
        for (let r = 0; r < rows; r++) {
          // Left edge
          const fl0 = r * stride;
          const fl1 = (r + 1) * stride;
          const bl0 = layerSize + r * stride;
          const bl1 = layerSize + (r + 1) * stride;
          indices.push(fl0, fl1, bl0, fl1, bl1, bl0);
          // Right edge
          const fr0 = r * stride + cols;
          const fr1 = (r + 1) * stride + cols;
          const br0 = layerSize + r * stride + cols;
          const br1 = layerSize + (r + 1) * stride + cols;
          indices.push(fr0, br0, fr1, fr1, br0, br1);
        }

        const pGeo = new THREE.BufferGeometry();
        pGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        pGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
        pGeo.setIndex(indices);
        pGeo.computeVertexNormals();
        const pMesh = new THREE.Mesh(pGeo, bodyTrimMat);
        pMesh.castShadow = true;
        pMesh.receiveShadow = true;
        torsoRigPivot.add(pMesh);
        geometriesToDispose.push(pGeo);
      };

      if (garment === 'zip_hoodie') {
        // Full-length metallic center zipper track + engraved metal puller + split contoured kangaroo pockets
        const zipTrackGeo = new THREE.BoxGeometry(0.028, 1.52, 0.02);
        const zipTrack = new THREE.Mesh(zipTrackGeo, metalHardwareMat);
        zipTrack.position.set(0, -0.09, 0.348);
        torsoRigPivot.add(zipTrack);
        geometriesToDispose.push(zipTrackGeo);

        const pullerGeo = new THREE.BoxGeometry(0.026, 0.068, 0.024);
        const puller = new THREE.Mesh(pullerGeo, metalHardwareMat);
        puller.position.set(0, 0.48, 0.362);
        puller.rotation.x = 0.22;
        torsoRigPivot.add(puller);
        geometriesToDispose.push(pullerGeo);

        buildCurvedPocketMesh(-0.34, -0.036, -0.78, -0.45, false, -1);
        buildCurvedPocketMesh(0.036, 0.34, -0.78, -0.45, false, 1);
      } else {
        buildCurvedPocketMesh(-0.35, 0.35, -0.78, -0.45, false, 1);
      }
    }

    if (garment === 'varsity_jacket') {
      // Striped athletic stand collar + contrast leather pocket welts + metallic front snaps
      const varsityCollarGeo = new THREE.CylinderGeometry(
        topProfile.rx * 0.99,
        topProfile.rx * 1.09,
        0.135,
        38,
        1,
        true,
      );
      const varsityCollar = new THREE.Mesh(varsityCollarGeo, contrastRibMat);
      varsityCollar.position.set(0, topProfile.y + 0.04, 0);
      varsityCollar.scale.set(1, 1, topProfile.rz / topProfile.rx);
      torsoRigPivot.add(varsityCollar);
      geometriesToDispose.push(varsityCollarGeo);

      // Center placket & 6 brushed metallic snap buttons
      const snapPlacketGeo = new THREE.BoxGeometry(0.055, 1.5, 0.014);
      const snapPlacket = new THREE.Mesh(snapPlacketGeo, bodyTrimMat);
      snapPlacket.position.set(0, -0.1, 0.34);
      torsoRigPivot.add(snapPlacket);
      geometriesToDispose.push(snapPlacketGeo);

      const snapGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.014, 18);
      geometriesToDispose.push(snapGeo);
      [0.52, 0.28, 0.04, -0.2, -0.44, -0.68].forEach((sy) => {
        const snap = new THREE.Mesh(snapGeo, metalHardwareMat);
        snap.position.set(0, sy * yScale, 0.352);
        snap.rotation.x = Math.PI / 2;
        torsoRigPivot.add(snap);
      });

      // Diagonal contrast pebbled leather pocket welts
      ([-1, 1] as const).forEach((side) => {
        const weltGeo = new THREE.BoxGeometry(0.052, 0.29, 0.028);
        const welt = new THREE.Mesh(weltGeo, leatherMat);
        welt.position.set(side * 0.34, -0.49, 0.314);
        welt.rotation.z = side * 0.38;
        welt.rotation.y = side * 0.42;
        welt.castShadow = true;
        torsoRigPivot.add(welt);
        geometriesToDispose.push(weltGeo);
      });
    }

    if (
      garment === 'jacket' ||
      garment === 'puffer_jacket' ||
      garment === 'bomber_jacket' ||
      garment === 'windbreaker' ||
      garment === 'raincoat' ||
      garment === 'vest'
    ) {
      const isBaffle = garment === 'puffer_jacket' || garment === 'vest';
      const isLongShell = garment === 'raincoat';
      const collarH = isBaffle ? 0.16 : garment === 'windbreaker' || isLongShell ? 0.14 : 0.11;
      const bomberCollarGeo = new THREE.CylinderGeometry(
        topProfile.rx * 0.98,
        topProfile.rx * 1.07,
        collarH,
        36,
        1,
        true,
      );
      const bomberCollar = new THREE.Mesh(
        bomberCollarGeo,
        isBaffle || isLongShell || garment === 'windbreaker' ? bodyTrimMat : contrastRibMat,
      );
      bomberCollar.position.set(0, topProfile.y + (isBaffle ? 0.055 : 0.03), 0);
      bomberCollar.scale.set(1, 1, topProfile.rz / topProfile.rx);
      torsoRigPivot.add(bomberCollar);
      geometriesToDispose.push(bomberCollarGeo);

      const zipZ = isBaffle ? 0.415 : isLongShell ? 0.352 : 0.348;
      const zipH = isLongShell ? 1.98 : 1.54;
      const zipY = isLongShell ? -0.31 : -0.09;

      if (isBaffle || isLongShell || garment === 'windbreaker') {
        const placketGeo = new THREE.BoxGeometry(0.068, zipH, 0.022);
        const placket = new THREE.Mesh(placketGeo, bodyTrimMat);
        placket.position.set(0, zipY, zipZ - 0.014);
        torsoRigPivot.add(placket);
        geometriesToDispose.push(placketGeo);
      }

      const zipTrackGeo = new THREE.BoxGeometry(0.032, zipH, 0.022);
      const zipTrack = new THREE.Mesh(zipTrackGeo, metalHardwareMat);
      zipTrack.position.set(0, zipY, zipZ);
      torsoRigPivot.add(zipTrack);
      geometriesToDispose.push(zipTrackGeo);

      const pullerGeo = new THREE.BoxGeometry(0.026, 0.068, 0.026);
      const puller = new THREE.Mesh(pullerGeo, metalHardwareMat);
      puller.position.set(0, 0.52, zipZ + 0.015);
      puller.rotation.x = 0.25;
      torsoRigPivot.add(puller);
      geometriesToDispose.push(pullerGeo);

      if (garment === 'bomber_jacket') {
        // MA-1 left sleeve utility zip pocket
        const utilPocketGeo = new THREE.BoxGeometry(0.03, 0.2, 0.14);
        const utilPocket = new THREE.Mesh(utilPocketGeo, bodyTrimMat);
        utilPocket.position.set(-0.78, 0.14, 0.04);
        utilPocket.rotation.z = -0.18;
        torsoRigPivot.add(utilPocket);
        geometriesToDispose.push(utilPocketGeo);

        const utilZipGeo = new THREE.BoxGeometry(0.012, 0.16, 0.016);
        const utilZip = new THREE.Mesh(utilZipGeo, metalHardwareMat);
        utilZip.position.set(-0.798, 0.14, 0.04);
        utilZip.rotation.z = -0.18;
        torsoRigPivot.add(utilZip);
        geometriesToDispose.push(utilZipGeo);
      }

      if (garment === 'puffer_jacket' || garment === 'windbreaker' || garment === 'raincoat') {
        // Structured sculpted hood framing behind & above stand collar
        const pufferHoodGeo = new THREE.SphereGeometry(
          0.34,
          28,
          20,
          Math.PI * 0.08,
          Math.PI * 0.84,
          0,
          Math.PI * 0.78,
        );
        const pufferHood = new THREE.Mesh(pufferHoodGeo, bodyTrimMat);
        pufferHood.position.set(0, 0.86, -0.14);
        pufferHood.rotation.x = -0.34;
        pufferHood.rotation.y = Math.PI;
        pufferHood.scale.set(1.06, 1.08, 1.15);
        pufferHood.castShadow = true;
        torsoRigPivot.add(pufferHood);
        geometriesToDispose.push(pufferHoodGeo);
      }

      if (garment === 'puffer_jacket' || garment === 'vest') {
        const vScale = garment === 'vest' ? 0.94 : 1.0;
        const valleySpecs = [
          { y: -0.63, rx: 0.622 * vScale, rz: 0.326 * vScale },
          { y: -0.33, rx: 0.626 * vScale, rz: 0.33 * vScale },
          { y: -0.01, rx: 0.642 * vScale, rz: 0.342 * vScale },
          { y: 0.31, rx: 0.662 * vScale, rz: 0.354 * vScale },
        ];
        valleySpecs.forEach(({ y, rx, rz }) => {
          const seamPts: THREE.Vector3[] = [];
          const count = 44;
          for (let i = 0; i < count; i++) {
            const a = (i / count) * Math.PI * 2;
            const zScale = Math.cos(a) >= 0 ? 1.0 : 0.9;
            seamPts.push(
              new THREE.Vector3(
                Math.sin(a) * rx,
                y,
                Math.cos(a) * rz * zScale + (y > -0.1 ? 0.01 : 0),
              ),
            );
          }
          const baffleGeo = new THREE.TubeGeometry(
            new THREE.CatmullRomCurve3(seamPts, true),
            44,
            0.006,
            6,
            true,
          );
          const baffle = new THREE.Mesh(baffleGeo, deepShadowMat);
          torsoRigPivot.add(baffle);
          geometriesToDispose.push(baffleGeo);
        });
      }

      ([-1, 1] as const).forEach((side) => {
        const weltGeo = new THREE.BoxGeometry(0.044, 0.28, 0.024);
        const welt = new THREE.Mesh(weltGeo, contrastRibMat);
        welt.position.set(
          side * (isBaffle ? 0.32 : 0.34),
          -0.52,
          isBaffle ? 0.368 : 0.312,
        );
        welt.rotation.z = side * 0.38;
        welt.rotation.y = side * 0.42;
        torsoRigPivot.add(welt);
        geometriesToDispose.push(weltGeo);
      });

      if (garment === 'jacket') {
        // Extend twin track stripes smoothly from stand collar across both shoulders to sleeves ([1,0])
        const shoulderStripeMat = new THREE.MeshStandardMaterial({
          color: new THREE.Color(isDarkTone ? '#F3F1FF' : '#151822'),
          roughness: 0.65,
          metalness: 0.04,
        });
        materialsToDispose.push(shoulderStripeMat);
        ([-1, 1] as const).forEach((side) => {
          [-0.017, 0.017].forEach((zShift) => {
            const shoulderCurve = new THREE.CatmullRomCurve3([
              new THREE.Vector3(side * 0.225, 0.76, zShift),
              new THREE.Vector3(side * 0.41, 0.635, zShift),
              new THREE.Vector3(side * 0.585, 0.535, zShift),
            ]);
            const shStripeGeo = new THREE.TubeGeometry(shoulderCurve, 12, 0.0085, 6, false);
            const shStripe = new THREE.Mesh(shStripeGeo, shoulderStripeMat);
            torsoRigPivot.add(shStripe);
            geometriesToDispose.push(shStripeGeo);
          });
        });
      }
    }

    if (garment === 'cardigan') {
      // Sculpted V-neck ribbed shawl trims (wrapping cleanly over back collar + down to placket), vertical front placket, and 4 horn buttons matching [3,3]
      const sampleCardiChestZ = (targetY: number): number => {
        for (let idx = 0; idx < profiles.length - 1; idx++) {
          const p0 = profiles[idx];
          const p1 = profiles[idx + 1];
          if (targetY <= p1.y || idx === profiles.length - 2) {
            const t = THREE.MathUtils.clamp((targetY - p0.y) / (p1.y - p0.y || 1), 0, 1);
            return THREE.MathUtils.lerp(p0.rz, p1.rz, t) + THREE.MathUtils.lerp(p0.zOffset ?? 0, p1.zOffset ?? 0, t);
          }
        }
        return 0.31;
      };

      const vJoinY = 0.39;
      const vJoinZ = sampleCardiChestZ(vJoinY) + 0.016;
      const shawlBackCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.22, topProfile.y - 0.01, 0.01),
        new THREE.Vector3(-0.16, topProfile.y + 0.025, -0.145),
        new THREE.Vector3(0, topProfile.y + 0.036, -0.178),
        new THREE.Vector3(0.16, topProfile.y + 0.025, -0.145),
        new THREE.Vector3(0.22, topProfile.y - 0.01, 0.01),
      ]);
      const shawlBackGeo = new THREE.TubeGeometry(shawlBackCurve, 28, 0.024, 10, false);
      const shawlBack = new THREE.Mesh(shawlBackGeo, contrastRibMat);
      torsoRigPivot.add(shawlBack);
      geometriesToDispose.push(shawlBackGeo);

      ([-1, 1] as const).forEach((side) => {
        const vTrimCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.22, topProfile.y - 0.01, 0.01),
          new THREE.Vector3(side * 0.145, 0.61, 0.21),
          new THREE.Vector3(side * 0.055, vJoinY + 0.09, vJoinZ - 0.008),
          new THREE.Vector3(0, vJoinY, vJoinZ),
        ]);
        const vTrimGeo = new THREE.TubeGeometry(vTrimCurve, 18, 0.024, 10, false);
        const vTrim = new THREE.Mesh(vTrimGeo, contrastRibMat);
        vTrim.castShadow = true;
        torsoRigPivot.add(vTrim);
        geometriesToDispose.push(vTrimGeo);
      });

      const cardiPlacketPts: THREE.Vector3[] = [];
      for (let i = 0; i <= 18; i++) {
        const py = THREE.MathUtils.lerp(-0.90, vJoinY, i / 18);
        cardiPlacketPts.push(new THREE.Vector3(0, py, sampleCardiChestZ(py) + 0.012));
      }
      const cardiPlacketGeo = new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(cardiPlacketPts),
        20,
        0.027,
        10,
        false,
      );
      const cardiPlacket = new THREE.Mesh(cardiPlacketGeo, contrastRibMat);
      cardiPlacket.scale.set(1.42, 1, 0.42);
      cardiPlacket.castShadow = true;
      torsoRigPivot.add(cardiPlacket);
      geometriesToDispose.push(cardiPlacketGeo);

      const cardiBtnGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.012, 18);
      geometriesToDispose.push(cardiBtnGeo);
      [0.27, -0.02, -0.32, -0.62].forEach((by) => {
        const btn = new THREE.Mesh(cardiBtnGeo, buttonMat);
        btn.position.set(0, by, sampleCardiChestZ(by) + 0.027);
        btn.rotation.x = Math.PI / 2;
        btn.castShadow = true;
        torsoRigPivot.add(btn);
      });
    }

    if (garment === 'fleece') {
      const standCollarGeo = new THREE.CylinderGeometry(
        topProfile.rx * 0.99,
        topProfile.rx * 1.07,
        0.16,
        36,
        1,
        true,
      );
      const standCollar = new THREE.Mesh(standCollarGeo, contrastRibMat);
      standCollar.position.set(0, topProfile.y + 0.055, 0);
      standCollar.scale.set(1, 1, topProfile.rz / topProfile.rx);
      torsoRigPivot.add(standCollar);
      geometriesToDispose.push(standCollarGeo);

      const quarterZipGeo = new THREE.BoxGeometry(0.028, 0.48, 0.02);
      const quarterZip = new THREE.Mesh(quarterZipGeo, metalHardwareMat);
      quarterZip.position.set(0, 0.46, 0.308);
      quarterZip.rotation.x = -0.18;
      torsoRigPivot.add(quarterZip);
      geometriesToDispose.push(quarterZipGeo);
    }

    if (garment === 'denim_jacket') {
      // Structured trucker denim jacket: pointed collar, metal shank button placket, twin chest flap pockets, vertical panel seams, back yoke & waist tabs
      const collarStandGeo = new THREE.CylinderGeometry(0.205, 0.232, 0.09, 36, 1, true);
      const collarStand = new THREE.Mesh(collarStandGeo, bodyTrimMat);
      collarStand.position.set(0, topProfile.y + 0.028, -0.01);
      collarStand.scale.set(1, 1, 0.78);
      torsoRigPivot.add(collarStand);
      geometriesToDispose.push(collarStandGeo);

      ([-1, 1] as const).forEach((side) => {
        const ptShape = new THREE.Shape();
        ptShape.moveTo(0, 0);
        ptShape.lineTo(side * 0.22, -0.04);
        ptShape.lineTo(side * 0.14, -0.18);
        ptShape.lineTo(0, -0.11);
        ptShape.closePath();
        const ptGeo = new THREE.ExtrudeGeometry(ptShape, { depth: 0.016, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2 });
        const ptMesh = new THREE.Mesh(ptGeo, bodyTrimMat);
        ptMesh.position.set(side * 0.03, topProfile.y + 0.04, 0.195);
        ptMesh.rotation.y = side * -0.22;
        ptMesh.rotation.x = 0.28;
        torsoRigPivot.add(ptMesh);
        geometriesToDispose.push(ptGeo);

        // Chest flap pocket with shank button
        const pGeo = new THREE.BoxGeometry(0.2, 0.19, 0.026);
        const pocket = new THREE.Mesh(pGeo, bodyTrimMat);
        pocket.position.set(side * 0.25, 0.22, 0.305);
        pocket.rotation.y = side * 0.18;
        torsoRigPivot.add(pocket);
        geometriesToDispose.push(pGeo);

        const fGeo = new THREE.BoxGeometry(0.208, 0.072, 0.032);
        const flap = new THREE.Mesh(fGeo, bodyTrimMat);
        flap.position.set(side * 0.25, 0.3, 0.312);
        flap.rotation.y = side * 0.18;
        torsoRigPivot.add(flap);
        geometriesToDispose.push(fGeo);

        const btnGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.014, 16);
        const pBtn = new THREE.Mesh(btnGeo, metalHardwareMat);
        pBtn.position.set(side * 0.25, 0.285, 0.335);
        pBtn.rotation.x = Math.PI / 2;
        torsoRigPivot.add(pBtn);
        geometriesToDispose.push(btnGeo);

        // Vertical front trucker seams
        const vSeamGeo = new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3([
            new THREE.Vector3(side * 0.16, 0.38, 0.315),
            new THREE.Vector3(side * 0.16, -0.2, 0.318),
            new THREE.Vector3(side * 0.16, -0.76, 0.315),
          ]),
          14,
          0.0055,
          6,
          false,
        );
        const vSeam = new THREE.Mesh(vSeamGeo, seamPipingMat);
        torsoRigPivot.add(vSeam);
        geometriesToDispose.push(vSeamGeo);

        // Back vertical seam + side waist adjuster tab
        const backSeamGeo = new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3([
            new THREE.Vector3(side * 0.24, 0.38, -0.275),
            new THREE.Vector3(side * 0.22, -0.76, -0.275),
          ]),
          12,
          0.0055,
          6,
          false,
        );
        const backSeam = new THREE.Mesh(backSeamGeo, seamPipingMat);
        torsoRigPivot.add(backSeam);
        geometriesToDispose.push(backSeamGeo);

        const tabGeo = new THREE.BoxGeometry(0.09, 0.044, 0.02);
        const tab = new THREE.Mesh(tabGeo, bodyTrimMat);
        tab.position.set(side * 0.42, -0.73, -0.23);
        tab.rotation.y = side * -0.45;
        torsoRigPivot.add(tab);
        geometriesToDispose.push(tabGeo);
      });

      // Back yoke seam
      const yokeGeo = new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(-0.56, 0.44, -0.17),
          new THREE.Vector3(0, 0.36, -0.295),
          new THREE.Vector3(0.56, 0.44, -0.17),
        ]),
        20,
        0.006,
        6,
        false,
      );
      const yoke = new THREE.Mesh(yokeGeo, seamPipingMat);
      torsoRigPivot.add(yoke);
      geometriesToDispose.push(yokeGeo);

      // Center shank button placket
      const placketGeo = new THREE.BoxGeometry(0.062, 1.48, 0.018);
      const placket = new THREE.Mesh(placketGeo, bodyTrimMat);
      placket.position.set(0, -0.04, 0.338);
      torsoRigPivot.add(placket);
      geometriesToDispose.push(placketGeo);

      const shankGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.014, 16);
      geometriesToDispose.push(shankGeo);
      [0.48, 0.24, 0.0, -0.24, -0.48, -0.7].forEach((sy) => {
        const sBtn = new THREE.Mesh(shankGeo, metalHardwareMat);
        sBtn.position.set(0, sy, 0.352);
        sBtn.rotation.x = Math.PI / 2;
        torsoRigPivot.add(sBtn);
      });
    }

    if (garment === 'leather_jacket') {
      // Moto biker jacket: asymmetric lapel collars, diagonal metal front zip, shoulder epaulets & zip welt pockets
      ([-1, 1] as const).forEach((side) => {
        const lapelShape = new THREE.Shape();
        lapelShape.moveTo(0, 0);
        lapelShape.lineTo(side * 0.26, -0.08);
        lapelShape.lineTo(side * 0.19, -0.42);
        lapelShape.lineTo(0, -0.34);
        lapelShape.closePath();
        const lapelGeo = new THREE.ExtrudeGeometry(lapelShape, {
          depth: 0.02,
          bevelEnabled: true,
          bevelThickness: 0.006,
          bevelSize: 0.006,
          bevelSegments: 2,
        });
        const lapel = new THREE.Mesh(lapelGeo, bodyTrimMat);
        lapel.position.set(side * 0.04, topProfile.y - 0.01, 0.23);
        lapel.rotation.y = side * -0.24;
        lapel.rotation.x = 0.2;
        torsoRigPivot.add(lapel);
        geometriesToDispose.push(lapelGeo);

        const snapGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.012, 14);
        const snap = new THREE.Mesh(snapGeo, metalHardwareMat);
        snap.position.set(side * 0.2, topProfile.y - 0.12, 0.295);
        snap.rotation.x = Math.PI / 2;
        torsoRigPivot.add(snap);
        geometriesToDispose.push(snapGeo);

        // Shoulder epaulet strap + snap
        const epGeo = new THREE.BoxGeometry(0.24, 0.026, 0.075);
        const ep = new THREE.Mesh(epGeo, bodyTrimMat);
        ep.position.set(side * 0.42, 0.615, 0.0);
        ep.rotation.z = side * -0.28;
        torsoRigPivot.add(ep);
        geometriesToDispose.push(epGeo);

        // Side zip welt pockets
        const zpGeo = new THREE.BoxGeometry(0.022, 0.3, 0.024);
        const zp = new THREE.Mesh(zpGeo, metalHardwareMat);
        zp.position.set(side * 0.33, -0.38, 0.315);
        zp.rotation.z = side * 0.26;
        zp.rotation.y = side * 0.38;
        torsoRigPivot.add(zp);
        geometriesToDispose.push(zpGeo);
      });

      // Diagonal asymmetric metal front zipper (terminates cleanly above waist belt)
      const diagZipGeo = new THREE.BoxGeometry(0.03, 1.24, 0.024);
      const diagZip = new THREE.Mesh(diagZipGeo, metalHardwareMat);
      diagZip.position.set(0.07, -0.09, 0.344);
      diagZip.rotation.z = 0.085;
      torsoRigPivot.add(diagZip);
      geometriesToDispose.push(diagZipGeo);

      // Center waist buckle belt tab at hem
      const beltGeo = new THREE.BoxGeometry(0.56, 0.055, 0.024);
      const belt = new THREE.Mesh(beltGeo, bodyTrimMat);
      belt.position.set(0, -0.73, 0.318);
      torsoRigPivot.add(belt);
      geometriesToDispose.push(beltGeo);
      const buckleGeo = new THREE.BoxGeometry(0.09, 0.075, 0.034);
      const buckle = new THREE.Mesh(buckleGeo, metalHardwareMat);
      buckle.position.set(0, -0.73, 0.33);
      torsoRigPivot.add(buckle);
      geometriesToDispose.push(buckleGeo);
    }

    if (garment === 'overcoat' || garment === 'blazer') {
      // Wide tailored notched wool lapels + horn buttons + blazer flap hip pockets
      const isBlazer = garment === 'blazer';
      ([-1, 1] as const).forEach((side) => {
        const lapelShape = new THREE.Shape();
        lapelShape.moveTo(0, 0);
        lapelShape.lineTo(side * (isBlazer ? 0.19 : 0.22), -0.06);
        lapelShape.lineTo(side * 0.16, isBlazer ? -0.44 : -0.52);
        lapelShape.lineTo(side * 0.01, isBlazer ? -0.54 : -0.62);
        lapelShape.closePath();

        const lapelGeo = new THREE.ExtrudeGeometry(lapelShape, {
          depth: 0.022,
          bevelEnabled: true,
          bevelThickness: 0.008,
          bevelSize: 0.008,
          bevelSegments: 2,
        });
        const lapel = new THREE.Mesh(lapelGeo, contrastRibMat);
        lapel.position.set(side * 0.03, topProfile.y - 0.02, 0.208);
        lapel.rotation.y = side * -0.26;
        lapel.rotation.x = 0.2;
        lapel.castShadow = true;
        torsoRigPivot.add(lapel);
        geometriesToDispose.push(lapelGeo);

        if (isBlazer) {
          const flapGeo = new THREE.BoxGeometry(0.24, 0.058, 0.022);
          const flap = new THREE.Mesh(flapGeo, bodyTrimMat);
          flap.position.set(side * 0.28, -0.56, 0.312);
          flap.rotation.y = side * 0.22;
          torsoRigPivot.add(flap);
          geometriesToDispose.push(flapGeo);
        }
      });

      const coatBtnGeo = new THREE.CylinderGeometry(0.026, 0.026, 0.014, 18);
      geometriesToDispose.push(coatBtnGeo);
      if (isBlazer) {
        [-0.08, -0.34].forEach((by) => {
          const btn = new THREE.Mesh(coatBtnGeo, buttonMat);
          btn.position.set(0, by, 0.338);
          btn.rotation.x = Math.PI / 2;
          torsoRigPivot.add(btn);
        });
        // Tailored back center vent seam
        const ventGeo = new THREE.BoxGeometry(0.014, 0.34, 0.018);
        const vent = new THREE.Mesh(ventGeo, deepShadowMat);
        vent.position.set(0, -0.84, -0.3);
        torsoRigPivot.add(vent);
        geometriesToDispose.push(ventGeo);
      } else {
        [-0.1, 0.1].forEach((bx) => {
          ([
            [0.08, 0.348],
            [-0.24, 0.322],
            [-0.56, 0.324],
          ] as const).forEach(([by, bz]) => {
            const btn = new THREE.Mesh(coatBtnGeo, buttonMat);
            btn.position.set(bx, by, bz);
            btn.rotation.x = Math.PI / 2;
            torsoRigPivot.add(btn);
          });
        });
      }
    }

    group.scale.setScalar(sizeScale);
    group.position.y = garment === 'overcoat' || garment === 'raincoat' ? 0.14 : garment === 'crop_top' ? -0.1 : 0.02;
  } else if (garment === 'dress') {
    // --- SCULPTED PLEATED A-LINE DRESS ---
    const shScale = 1.0;
    const yScale = 1.0;

    const dressProfiles: LoftProfile[] = [
      { y: -1.36 * yScale, rx: 0.86, rz: 0.44, foldAmp: 0.044, hemCurve: 0.014 },
      { y: -1.04 * yScale, rx: 0.77, rz: 0.39, foldAmp: 0.038 },
      { y: -0.72 * yScale, rx: 0.67, rz: 0.34, foldAmp: 0.028 },
      { y: -0.40 * yScale, rx: 0.56, rz: 0.285, foldAmp: 0.018 },
      { y: -0.14 * yScale, rx: 0.44, rz: 0.225, foldAmp: 0.008 }, // Defined waist cinch
      { y: 0.12 * yScale, rx: 0.495 * shScale, rz: 0.265, zOffset: 0.012, foldAmp: 0.004 },
      { y: 0.36 * yScale, rx: 0.535 * shScale, rz: 0.265, zOffset: 0.014, foldAmp: 0.002 },
      { y: 0.52 * yScale, rx: 0.52 * shScale, rz: 0.23, foldAmp: 0.001, shoulderDrop: 0.042 },
      {
        y: 0.67 * yScale,
        rx: 0.415 * shScale,
        rz: 0.19,
        frontNeckDip: 0.088,
        backNeckRise: 0.016,
        shoulderDrop: 0.05,
      },
      {
        y: 0.76 * yScale,
        rx: 0.215,
        rz: 0.155,
        frontNeckDip: 0.145,
        backNeckRise: 0.032,
        shoulderDrop: 0.022,
      },
    ];

    const { frontMesh, backMesh } = createFrontBackLoftPair(
      dressProfiles,
      { halfW: 0.88, yMin: -1.34 * yScale, yMax: 0.64 * yScale },
      frontMaterial,
      backMaterial,
      54,
      10,
      0.94,
    );
    torsoRigPivot.add(frontMesh, backMesh);
    frontPrintMeshes.push(frontMesh);
    backPrintMeshes.push(backMesh);
    geometriesToDispose.push(frontMesh.geometry, backMesh.geometry);

    const topProfile = dressProfiles[dressProfiles.length - 1];
    addHollowNeckInterior(
      topProfile.y,
      topProfile.rx,
      topProfile.rz,
      topProfile.frontNeckDip ?? 0.14,
      topProfile.backNeckRise ?? 0.03,
      false,
    );

    // Waist seam belt piping
    const waistSeamGeo = new THREE.TorusGeometry(0.445, 0.014, 10, 44);
    const waistSeam = new THREE.Mesh(waistSeamGeo, seamPipingMat);
    waistSeam.position.set(0, -0.14 * yScale, 0);
    waistSeam.rotation.x = Math.PI / 2;
    waistSeam.scale.set(1, 0.51, 1);
    torsoRigPivot.add(waistSeam);
    geometriesToDispose.push(waistSeamGeo);

    // Skirt inner hem shadow lining
    const skirtInnerGeo = new THREE.CylinderGeometry(0.75, 0.84, 0.34, 40, 1, true);
    const skirtInner = new THREE.Mesh(skirtInnerGeo, innerLiningMat);
    skirtInner.position.set(0, -1.18 * yScale, 0);
    skirtInner.scale.set(1, 1, 0.51);
    torsoRigPivot.add(skirtInner);
    geometriesToDispose.push(skirtInnerGeo);

    const skirtCapGeo = new THREE.CircleGeometry(0.74, 34);
    const skirtCap = new THREE.Mesh(skirtCapGeo, deepShadowMat);
    skirtCap.position.set(0, -1.01 * yScale, 0);
    skirtCap.rotation.x = Math.PI / 2;
    skirtCap.scale.set(1, 0.51, 1);
    torsoRigPivot.add(skirtCap);
    geometriesToDispose.push(skirtCapGeo);

    addTailoredSleeves(
      0.51 * shScale,
      0.52 * yScale,
      'short',
      0.88,
      false,
      true,
      false,
    );

    group.scale.setScalar(sizeScale);
    group.position.y = 0.22;
  } else if (garment === 'skirt') {
    // --- HIGH-WAIST KNIFE-PLEATED A-LINE SKIRT ---
    const skirtProfiles: LoftProfile[] = [
      { y: -1.08, rx: 0.85, rz: 0.44, foldAmp: 0.045, hemCurve: 0.01 },
      { y: -0.78, rx: 0.76, rz: 0.39, foldAmp: 0.036 },
      { y: -0.44, rx: 0.66, rz: 0.34, foldAmp: 0.026 },
      { y: -0.10, rx: 0.56, rz: 0.29, foldAmp: 0.016 },
      { y: 0.22, rx: 0.48, rz: 0.255, foldAmp: 0.004 },
      { y: 0.44, rx: 0.46, rz: 0.245, foldAmp: 0.001 },
    ];

    const { frontMesh, backMesh } = createFrontBackLoftPair(
      skirtProfiles,
      { halfW: 0.86, yMin: -1.06, yMax: 0.44 },
      frontMaterial,
      backMaterial,
      56,
      12,
      0.95,
    );
    torsoRigPivot.add(frontMesh, backMesh);
    frontPrintMeshes.push(frontMesh);
    backPrintMeshes.push(backMesh);
    geometriesToDispose.push(frontMesh.geometry, backMesh.geometry);

    addHollowNeckInterior(0.44, 0.45, 0.24, 0.015, 0.01);

    const waistbandGeo = new THREE.TorusGeometry(0.455, 0.03, 12, 42);
    const waistband = new THREE.Mesh(waistbandGeo, contrastRibMat);
    waistband.position.y = 0.44;
    waistband.rotation.x = Math.PI / 2;
    waistband.scale.set(1, 0.54, 1);
    torsoRigPivot.add(waistband);
    geometriesToDispose.push(waistbandGeo);

    const yokeStitchGeo = new THREE.TorusGeometry(0.48, 0.005, 8, 44);
    const yokeStitch = new THREE.Mesh(yokeStitchGeo, seamPipingMat);
    yokeStitch.position.y = 0.22;
    yokeStitch.rotation.x = Math.PI / 2;
    yokeStitch.scale.set(1, 0.53, 1);
    torsoRigPivot.add(yokeStitch);
    geometriesToDispose.push(yokeStitchGeo);

    const skirtHemLiningGeo = new THREE.CylinderGeometry(0.74, 0.83, 0.34, 40, 1, true);
    const skirtHemLining = new THREE.Mesh(skirtHemLiningGeo, innerLiningMat);
    skirtHemLining.position.set(0, -0.90, 0);
    skirtHemLining.scale.set(1, 1, 0.51);
    torsoRigPivot.add(skirtHemLining);
    geometriesToDispose.push(skirtHemLiningGeo);

    const skirtCapGeo = new THREE.CircleGeometry(0.73, 32);
    const skirtCap = new THREE.Mesh(skirtCapGeo, deepShadowMat);
    skirtCap.position.set(0, -0.73, 0);
    skirtCap.rotation.x = Math.PI / 2;
    skirtCap.scale.set(1, 0.51, 1);
    torsoRigPivot.add(skirtCap);
    geometriesToDispose.push(skirtCapGeo);

    group.scale.setScalar(0.95 * sizeScale);
    group.position.y = 0.34;
  } else if (
    garment === 'pant' ||
    garment === 'shorts' ||
    garment === 'basketball_shorts' ||
    garment === 'sports_shorts' ||
    garment === 'athletic_shorts' ||
    garment === 'jeans' ||
    garment === 'baggy_jeans' ||
    garment === 'skinny_jeans' ||
    garment === 'straight_jeans' ||
    garment === 'cargo_pants' ||
    garment === 'chinos' ||
    garment === 'joggers' ||
    garment === 'track_pants' ||
    garment === 'sweatpants' ||
    garment === 'leggings' ||
    garment === 'sports_leggings'
  ) {
    const isShorts =
      garment === 'shorts' ||
      garment === 'basketball_shorts' ||
      garment === 'sports_shorts' ||
      garment === 'athletic_shorts';
    const isJeans =
      garment === 'jeans' ||
      garment === 'baggy_jeans' ||
      garment === 'skinny_jeans' ||
      garment === 'straight_jeans';
    const isCargo = garment === 'cargo_pants';
    const isJoggers = garment === 'joggers' || garment === 'track_pants';
    const isSweatpants = garment === 'sweatpants';
    const isLeggings = garment === 'leggings' || garment === 'sports_leggings';
    const isChinos = garment === 'chinos';
    const isBasketballShorts = garment === 'basketball_shorts';
    const isBaggy = garment === 'baggy_jeans';
    const isSkinny = garment === 'skinny_jeans' || isLeggings;
    const hipW = 0.5;
    const hipZ = 0.27;
    const legRx = isBasketballShorts
      ? 0.258
      : isShorts
        ? 0.235
        : isBaggy
          ? 0.268
          : isSkinny
            ? 0.195
            : isSweatpants || isCargo
              ? 0.238
              : isJoggers
                ? 0.215
                : 0.22;

    const waistProfiles: LoftProfile[] = [
      { y: -0.18, rx: isLeggings ? 0.45 : 0.5, rz: isLeggings ? 0.24 : 0.27, foldAmp: 0.01 },
      { y: 0.06, rx: isLeggings ? 0.46 : 0.51, rz: isLeggings ? 0.24 : 0.27, foldAmp: 0.008 },
      { y: 0.3, rx: isLeggings ? 0.43 : 0.49, rz: isLeggings ? 0.23 : 0.26, foldAmp: 0.005 },
      { y: isLeggings ? 0.52 : 0.44, rx: isLeggings ? 0.4 : 0.47, rz: isLeggings ? 0.215 : 0.25, foldAmp: 0.002 },
    ];

    const waistBuilder = createFrontBackLoftPair(
      waistProfiles,
      { halfW: hipW, yMin: -0.18, yMax: 0.45 },
      bodyTrimMat,
      bodyTrimMat,
      38,
    );
    torsoRigPivot.add(waistBuilder.frontMesh, waistBuilder.backMesh);
    geometriesToDispose.push(waistBuilder.frontMesh.geometry, waistBuilder.backMesh.geometry);

    const waistCavityGeo = new THREE.CylinderGeometry(0.435, 0.44, 0.28, 36, 1, true);
    const waistCavity = new THREE.Mesh(waistCavityGeo, innerLiningMat);
    waistCavity.position.set(0, 0.30, 0);
    waistCavity.scale.set(1, 1, 0.23 / 0.435);
    torsoRigPivot.add(waistCavity);
    geometriesToDispose.push(waistCavityGeo);

    const waistShadowCapGeo = new THREE.CircleGeometry(0.43, 30);
    const waistShadowCap = new THREE.Mesh(waistShadowCapGeo, deepShadowMat);
    waistShadowCap.position.set(0, 0.16, 0);
    waistShadowCap.rotation.x = -Math.PI / 2;
    waistShadowCap.scale.set(1, 0.23 / 0.43, 1);
    torsoRigPivot.add(waistShadowCap);
    geometriesToDispose.push(waistShadowCapGeo);

    const waistbandGeo = new THREE.TorusGeometry(0.46, isJoggers || isSweatpants ? 0.042 : 0.032, 12, 42);
    const waistband = new THREE.Mesh(
      waistbandGeo,
      isJoggers || isSweatpants ? contrastRibMat : bodyTrimMat,
    );
    waistband.position.y = 0.44;
    waistband.rotation.x = Math.PI / 2;
    waistband.scale.set(1, 0.55, 1);
    torsoRigPivot.add(waistband);
    geometriesToDispose.push(waistbandGeo);

    if (isJoggers || isSweatpants || isShorts || isCargo) {
      // Braided waist drawstrings + metal aglets (present across athletic bottoms in grid)
      ([-1, 1] as const).forEach((side) => {
        const cordCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.042, 0.42, 0.255),
          new THREE.Vector3(side * 0.068, 0.26, 0.278),
          new THREE.Vector3(side * 0.056, 0.11, 0.28),
        ]);
        const cordGeo = new THREE.TubeGeometry(cordCurve, 12, 0.0095, 8, false);
        const cord = new THREE.Mesh(cordGeo, buttonMat);
        torsoRigPivot.add(cord);
        geometriesToDispose.push(cordGeo);

        const agletGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.036, 10);
        const aglet = new THREE.Mesh(agletGeo, metalHardwareMat);
        aglet.position.set(side * 0.056, 0.092, 0.28);
        torsoRigPivot.add(aglet);
        geometriesToDispose.push(agletGeo);
      });
    }
    if (!isJoggers && !isSweatpants && !isShorts) {
      const loopGeo = new THREE.BoxGeometry(0.025, 0.095, 0.022);
      geometriesToDispose.push(loopGeo);
      [-0.36, -0.15, 0.15, 0.36].forEach((lx) => {
        const loop = new THREE.Mesh(loopGeo, bodyTrimMat);
        loop.position.set(lx, 0.42, 0.24);
        torsoRigPivot.add(loop);
      });

      const topBtnGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.015, 18);
      const topBtn = new THREE.Mesh(topBtnGeo, metalHardwareMat);
      topBtn.position.set(0, 0.42, 0.26);
      topBtn.rotation.x = Math.PI / 2;
      torsoRigPivot.add(topBtn);
      geometriesToDispose.push(topBtnGeo);
    }

    if (isJeans || isCargo) {
      // J-stitch front fly seam + jeans copper rivets & back pentagonal denim pockets
      const flyCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.02, 0.39, 0.26),
        new THREE.Vector3(0.02, 0.16, 0.276),
        new THREE.Vector3(-0.015, 0.10, 0.268),
      ]);
      const flyGeo = new THREE.TubeGeometry(flyCurve, 12, 0.0046, 6, false);
      const fly = new THREE.Mesh(flyGeo, seamPipingMat);
      torsoRigPivot.add(fly);
      geometriesToDispose.push(flyGeo);

      if (isJeans) {
        const rivetGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.01, 12);
        geometriesToDispose.push(rivetGeo);
        [-0.39, -0.22, 0.22, 0.39].forEach((rx) => {
          const rivet = new THREE.Mesh(rivetGeo, metalHardwareMat);
          rivet.position.set(rx, 0.28, 0.232);
          rivet.rotation.x = Math.PI / 2;
          torsoRigPivot.add(rivet);
        });

        // Twin rear pentagonal stitched denim patch pockets
        const backPocketShape = new THREE.Shape();
        backPocketShape.moveTo(-0.11, 0.10);
        backPocketShape.lineTo(0.11, 0.10);
        backPocketShape.lineTo(0.10, -0.08);
        backPocketShape.lineTo(0, -0.14);
        backPocketShape.lineTo(-0.10, -0.08);
        backPocketShape.closePath();
        const backPocketGeo = new THREE.ExtrudeGeometry(backPocketShape, {
          depth: 0.014,
          bevelEnabled: true,
          bevelThickness: 0.004,
          bevelSize: 0.004,
          bevelSegments: 2,
        });
        geometriesToDispose.push(backPocketGeo);
        ([-1, 1] as const).forEach((side) => {
          const bp = new THREE.Mesh(backPocketGeo, bodyTrimMat);
          bp.position.set(side * 0.22, 0.11, -0.252);
          bp.rotation.y = Math.PI - side * 0.22;
          torsoRigPivot.add(bp);
        });
      }
    }

    const hipY = -0.14;
    leftLegPivot = new THREE.Group();
    leftLegPivot.position.set(-0.23, hipY, 0);
    rightLegPivot = new THREE.Group();
    rightLegPivot.position.set(0.23, hipY, 0);
    bodyPivot.add(leftLegPivot, rightLegPivot);

    ([-1, 1] as const).forEach((side) => {
      const legPivot = side === -1 ? leftLegPivot! : rightLegPivot!;
      const hipOrigin = new THREE.Vector3(side * 0.23, hipY, 0);
      const legPts = (
        isShorts
          ? [
              new THREE.Vector3(side * 0.23, -0.14, 0),
              new THREE.Vector3(side * 0.24, -0.44, 0.008),
              new THREE.Vector3(side * 0.245, -0.76, 0.01),
            ]
          : [
              new THREE.Vector3(side * 0.23, -0.14, 0),
              new THREE.Vector3(side * 0.24, -0.62, 0.01),
              new THREE.Vector3(side * 0.25, -1.12, 0),
              new THREE.Vector3(side * 0.25, -1.56, 0.01),
            ]
      ).map((p) => p.sub(hipOrigin));

      const endRad = isBasketballShorts
        ? 0.242
        : garment === 'sports_shorts' || garment === 'athletic_shorts'
          ? 0.225
          : isShorts
            ? 0.215
            : isBaggy
              ? 0.248
              : isLeggings
                ? 0.095
                : garment === 'skinny_jeans'
                  ? 0.118
                  : garment === 'straight_jeans'
                    ? 0.19
                    : isJoggers
                      ? 0.122
                      : isSweatpants
                        ? 0.192
                        : isCargo
                          ? 0.184
                          : isChinos
                            ? 0.168
                            : 0.165;
      const { mesh: leg } = createSculptedTube(
        legPts,
        { startRx: legRx, startRz: hipZ * 0.82, endRx: endRad, endRz: endRad },
        bodyTrimMat,
        isShorts ? 14 : 24,
        26,
        isSweatpants || isJeans ? 0.012 : isLeggings ? 0.004 : 0.008,
      );
      legPivot.add(leg);
      geometriesToDispose.push(leg.geometry);

      if (garment === 'track_pants' || garment === 'joggers' || isBasketballShorts) {
        // Twin outer-leg athletic track stripes (blank, zero branding)
        const trackStripeMat = new THREE.MeshStandardMaterial({
          color: new THREE.Color(isDarkTone ? '#F3F1FF' : '#151822'),
          roughness: 0.68,
        });
        materialsToDispose.push(trackStripeMat);
        [-0.02, 0.02].forEach((zOff) => {
          const legStripePts = legPts.map((pt, idx) => {
            const t = idx / (legPts.length - 1);
            const rOut = THREE.MathUtils.lerp(legRx, endRad, t) + 0.003;
            return new THREE.Vector3(pt.x + side * rOut, pt.y, pt.z + zOff);
          });
          const lsGeo = new THREE.TubeGeometry(
            new THREE.CatmullRomCurve3(legStripePts),
            18,
            0.0085,
            6,
            false,
          );
          const lsMesh = new THREE.Mesh(lsGeo, trackStripeMat);
          legPivot.add(lsMesh);
          geometriesToDispose.push(lsGeo);
        });
      }

      if (isCargo) {
        // Dual thigh + lower calf 3D bellows utility pockets with snap studs matching grid [1,3]
        const pocketDefs = [
          { yPocket: -0.45, yFlap: -0.30, wPocket: 0.088, hPocket: 0.32, dPocket: 0.24 },
          { yPocket: -0.96, yFlap: -0.84, wPocket: 0.074, hPocket: 0.24, dPocket: 0.20 },
        ];
        pocketDefs.forEach((pd) => {
          const cargoPocketGeo = new THREE.BoxGeometry(pd.wPocket, pd.hPocket, pd.dPocket);
          const cargoPocket = new THREE.Mesh(cargoPocketGeo, bodyTrimMat);
          cargoPocket.position.set(side * (pd.yPocket < -0.7 ? 0.205 : 0.228), pd.yPocket, 0.015);
          cargoPocket.rotation.z = side * -0.022;
          cargoPocket.castShadow = true;
          legPivot.add(cargoPocket);
          geometriesToDispose.push(cargoPocketGeo);

          const flapGeo = new THREE.BoxGeometry(pd.wPocket + 0.01, 0.076, pd.dPocket + 0.012);
          const flap = new THREE.Mesh(flapGeo, contrastRibMat);
          flap.position.set(side * (pd.yPocket < -0.7 ? 0.212 : 0.234), pd.yFlap, 0.015);
          flap.rotation.z = side * -0.04;
          flap.castShadow = true;
          legPivot.add(flap);
          geometriesToDispose.push(flapGeo);

          const snapGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.012, 12);
          const snap = new THREE.Mesh(snapGeo, metalHardwareMat);
          snap.position.set(side * (pd.yPocket < -0.7 ? 0.252 : 0.278), pd.yFlap - 0.01, 0.015);
          snap.rotation.z = Math.PI / 2;
          legPivot.add(snap);
          geometriesToDispose.push(snapGeo);
        });
      }

      const cuffY = (isShorts ? -0.76 : -1.56) - hipY;
      const cuffX = (isShorts ? side * 0.245 : side * 0.25) - side * 0.23;
      const cuffGeo = new THREE.TorusGeometry(
        endRad,
        isJoggers ? 0.036 : 0.015,
        10,
        28,
      );
      const cuff = new THREE.Mesh(
        cuffGeo,
        isJoggers ? contrastRibMat : bodyTrimMat,
      );
      cuff.position.set(cuffX, cuffY, 0.01);
      cuff.rotation.x = Math.PI / 2;
      legPivot.add(cuff);
      geometriesToDispose.push(cuffGeo);

      const ankleTunnelGeo = new THREE.CylinderGeometry(endRad * 0.94, endRad * 0.92, 0.22, 24, 1, true);
      const ankleTunnel = new THREE.Mesh(ankleTunnelGeo, innerLiningMat);
      ankleTunnel.position.set(cuffX, cuffY + 0.11, 0.01);
      legPivot.add(ankleTunnel);
      geometriesToDispose.push(ankleTunnelGeo);
    });

    const thighProfiles: LoftProfile[] = isShorts
      ? [
          { y: -0.74 - hipY, rx: 0.244, rz: 0.244 },
          { y: -0.45 - hipY, rx: 0.252, rz: 0.252 },
          { y: -0.19 - hipY, rx: 0.262, rz: 0.262 },
        ]
      : [
          { y: -1.1 - hipY, rx: isSweatpants ? 0.222 : 0.208, rz: isSweatpants ? 0.222 : 0.208 },
          { y: -0.7 - hipY, rx: isSweatpants ? 0.238 : 0.228, rz: isSweatpants ? 0.238 : 0.228 },
          { y: -0.22 - hipY, rx: 0.248, rz: 0.248 },
        ];
    const thighPair = createFrontBackLoftPair(
      thighProfiles,
      { halfW: 0.24, yMin: (isShorts ? -0.72 : -1.06) - hipY, yMax: (isShorts ? -0.21 : -0.24) - hipY },
      frontMaterial,
      backMaterial,
      26,
      5,
      1.0,
    );
    thighPair.frontMesh.position.set(0.013, 0, 0.008);
    thighPair.backMesh.position.set(0.013, 0, 0.004);
    rightLegPivot.add(thighPair.frontMesh, thighPair.backMesh);
    frontPrintMeshes.push(thighPair.frontMesh);
    backPrintMeshes.push(thighPair.backMesh);
    geometriesToDispose.push(thighPair.frontMesh.geometry, thighPair.backMesh.geometry);

    group.scale.setScalar(0.92 * sizeScale);
    group.position.y = isShorts ? 0.32 : 0.48;
  }

  return {
    group,
    torsoRigPivot,
    leftSleevePivot,
    rightSleevePivot,
    leftLegPivot,
    rightLegPivot,
    frontPrintMeshes,
    backPrintMeshes,
    leftSleevePrintMeshes,
    rightSleevePrintMeshes,
    dispose: () => {
      geometriesToDispose.forEach((g) => g.dispose());
      materialsToDispose.forEach((m) => m.dispose());
      texturesToDispose.forEach((t) => t.dispose());
    },
  };
}
