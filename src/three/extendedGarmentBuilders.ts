import * as THREE from 'three';
import type { DesignSide, GarmentType } from '../types/studio';

export const EXTENDED_3D_BUILDER_TYPES = new Set<GarmentType>([
  'backpack',
  'gym_bag',
  'sports_tracksuit',
]);

export function hasExtended3DBuilder(garment: GarmentType): boolean {
  return EXTENDED_3D_BUILDER_TYPES.has(garment);
}

interface ExtendedBuildContext {
  garment: GarmentType;
  group: THREE.Group;
  bodyPivot: THREE.Group;
  torsoRigPivot: THREE.Group;
  sizeScale: number;
  frontMaterial: THREE.MeshPhysicalMaterial;
  backMaterial: THREE.MeshPhysicalMaterial;
  bodyTrimMat: THREE.MeshPhysicalMaterial;
  contrastRibMat: THREE.MeshPhysicalMaterial;
  innerLiningMat: THREE.MeshStandardMaterial;
  metalHardwareMat: THREE.MeshStandardMaterial;
  buttonMat: THREE.MeshStandardMaterial;
  seamPipingMat: THREE.MeshStandardMaterial;
  isDarkTone: boolean;
  frontPrintMeshes: THREE.Mesh[];
  backPrintMeshes: THREE.Mesh[];
  geometriesToDispose: THREE.BufferGeometry[];
  materialsToDispose: THREE.Material[];
}

function addPrintableHemisphere(
  ctx: ExtendedBuildContext,
  geometry: THREE.BufferGeometry,
  isFront: boolean,
  parent: THREE.Object3D,
): THREE.Mesh {
  const mat = isFront ? ctx.frontMaterial : ctx.backMaterial;
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.userData.printableSide = (isFront ? 'front' : 'back') satisfies DesignSide;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  ctx.geometriesToDispose.push(geometry);
  if (isFront) ctx.frontPrintMeshes.push(mesh);
  else ctx.backPrintMeshes.push(mesh);
  return mesh;
}

function createLoftedBody(
  profiles: Array<{ y: number; rx: number; rz: number; fold?: number }>,
  frontMat: THREE.Material,
  backMat: THREE.Material,
  uvHalfW: number,
  uvYMin: number,
  uvYMax: number,
  segs = 36,
): { frontMesh: THREE.Mesh; backMesh: THREE.Mesh } {
  const buildHalf = (isFront: boolean): THREE.BufferGeometry => {
    const rows = profiles.length;
    const cols = segs + 1;
    const positions = new Float32Array(rows * cols * 3);
    const uvs = new Float32Array(rows * cols * 2);
    const indices: number[] = [];

    for (let r = 0; r < rows; r++) {
      const p = profiles[r];
      const f = p.fold ?? 0;
      for (let c = 0; c < cols; c++) {
        const t = c / segs;
        const a = isFront ? -Math.PI * 0.5 + t * Math.PI : Math.PI * 0.5 + t * Math.PI;
        const sinA = Math.sin(a);
        const cosA = Math.cos(a);
        const ripple = f * Math.sin(a * 6 + r * 0.4) * Math.abs(cosA);
        const x = sinA * (p.rx + ripple);
        const z = cosA * (p.rz + ripple);
        const idx = r * cols + c;
        positions[idx * 3] = x;
        positions[idx * 3 + 1] = p.y;
        positions[idx * 3 + 2] = z;

        const u = isFront ? x / (2 * uvHalfW) + 0.5 : -x / (2 * uvHalfW) + 0.5;
        const v = (p.y - uvYMin) / Math.max(0.01, uvYMax - uvYMin);
        uvs[idx * 2] = THREE.MathUtils.clamp(u, 0.01, 0.99);
        uvs[idx * 2 + 1] = THREE.MathUtils.clamp(v, 0.01, 0.99);
      }
    }

    for (let r = 0; r < rows - 1; r++) {
      for (let c = 0; c < cols - 1; c++) {
        const a = r * cols + c;
        const b = a + 1;
        const d = (r + 1) * cols + c;
        const e = d + 1;
        indices.push(a, b, d, b, e, d);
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

function addMesh(
  ctx: ExtendedBuildContext,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  pos: [number, number, number] = [0, 0, 0],
  rot: [number, number, number] = [0, 0, 0],
  scale: [number, number, number] = [1, 1, 1],
  parent: THREE.Object3D = ctx.torsoRigPivot,
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(pos[0], pos[1], pos[2]);
  m.rotation.set(rot[0], rot[1], rot[2]);
  m.scale.set(scale[0], scale[1], scale[2]);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  ctx.geometriesToDispose.push(geo);
  return m;
}

export function buildExtendedGarmentModel(ctx: ExtendedBuildContext): void {
  const { garment, group, sizeScale, bodyTrimMat, contrastRibMat, innerLiningMat, metalHardwareMat, seamPipingMat } = ctx;

  // =========================================================================
  // 1. BACKPACK (structured daypack, front zip pocket, twin back straps)
  // =========================================================================
  if (garment === 'backpack') {
    // Main structured compartment body
    const mainShape = new THREE.Shape();
    mainShape.moveTo(-0.56, -0.78);
    mainShape.lineTo(0.56, -0.78);
    mainShape.quadraticCurveTo(0.64, -0.78, 0.64, -0.66);
    mainShape.lineTo(0.60, 0.48);
    mainShape.quadraticCurveTo(0.56, 0.84, 0, 0.86);
    mainShape.quadraticCurveTo(-0.56, 0.84, -0.60, 0.48);
    mainShape.lineTo(-0.64, -0.66);
    mainShape.quadraticCurveTo(-0.64, -0.78, -0.56, -0.78);

    const mainGeo = new THREE.ExtrudeGeometry(mainShape, {
      depth: 0.48,
      bevelEnabled: true,
      bevelThickness: 0.055,
      bevelSize: 0.045,
      bevelSegments: 4,
    });
    mainGeo.center();
    addMesh(ctx, mainGeo, bodyTrimMat, [0, 0, 0]);

    // Dedicated Front & Back printable flat-contoured surfaces
    const frontFace = addMesh(ctx, new THREE.PlaneGeometry(0.96, 1.05), ctx.frontMaterial, [0, 0.08, 0.298]);
    frontFace.userData.printableSide = 'front' satisfies DesignSide;
    ctx.frontPrintMeshes.push(frontFace);

    const backFace = addMesh(ctx, new THREE.PlaneGeometry(0.96, 1.25), ctx.backMaterial, [0, 0.0, -0.298], [0, Math.PI, 0]);
    backFace.userData.printableSide = 'back' satisfies DesignSide;
    ctx.backPrintMeshes.push(backFace);

    // Front lower zip organizer pocket
    addMesh(ctx, new THREE.BoxGeometry(0.96, 0.62, 0.16), contrastRibMat, [0, -0.34, 0.34]);
    // Main top zipper + front pocket zipper tracks
    addMesh(ctx, new THREE.BoxGeometry(0.96, 0.028, 0.03), metalHardwareMat, [0, 0.56, 0.28]);
    addMesh(ctx, new THREE.BoxGeometry(0.84, 0.025, 0.03), metalHardwareMat, [0, -0.06, 0.42]);
    // Zipper pullers
    addMesh(ctx, new THREE.BoxGeometry(0.036, 0.08, 0.028), metalHardwareMat, [0.12, 0.52, 0.30]);
    addMesh(ctx, new THREE.BoxGeometry(0.036, 0.08, 0.028), metalHardwareMat, [-0.1, -0.10, 0.44]);

    // Side bottle sleeves
    ([-1, 1] as const).forEach((side) => {
      addMesh(ctx, new THREE.BoxGeometry(0.11, 0.56, 0.34), contrastRibMat, [side * 0.66, -0.36, 0.0]);
    });

    // Top padded grab handle loop
    const handleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.22, 0.86, -0.05),
      new THREE.Vector3(-0.14, 1.08, -0.05),
      new THREE.Vector3(0.14, 1.08, -0.05),
      new THREE.Vector3(0.22, 0.86, -0.05),
    ]);
    addMesh(ctx, new THREE.TubeGeometry(handleCurve, 20, 0.038, 10, false), contrastRibMat);

    // BACK VIEW: Twin ergonomic padded curved shoulder straps + adjusters
    ([-1, 1] as const).forEach((side) => {
      const strapPts = [
        new THREE.Vector3(side * 0.16, 0.66, -0.31),
        new THREE.Vector3(side * 0.32, 0.42, -0.44),
        new THREE.Vector3(side * 0.36, -0.16, -0.44),
        new THREE.Vector3(side * 0.42, -0.68, -0.30),
      ];
      addMesh(ctx, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(strapPts), 24, 0.068, 10, false), contrastRibMat, [0, 0, 0], [0, 0, 0], [1.45, 1, 0.42]);
      addMesh(ctx, new THREE.BoxGeometry(0.11, 0.065, 0.045), metalHardwareMat, [side * 0.38, -0.42, -0.42]);
    });

    // Padded lumbar mesh cushions on back panel
    addMesh(ctx, new THREE.BoxGeometry(0.86, 0.42, 0.05), seamPipingMat, [0, 0.25, -0.315]);
    addMesh(ctx, new THREE.BoxGeometry(0.86, 0.38, 0.05), seamPipingMat, [0, -0.32, -0.315]);

    group.scale.setScalar(0.92 * sizeScale);
    group.position.y = -0.05;
    return;
  }

  // =========================================================================
  // 2. GYM BAG (barrel duffel, side zip pockets, wrap handles & D-rings)
  // =========================================================================
  if (garment === 'gym_bag') {
    const barrelGeo = new THREE.CylinderGeometry(0.46, 0.46, 1.56, 36);
    addMesh(ctx, barrelGeo, bodyTrimMat, [0, -0.05, 0], [0, 0, Math.PI / 2], [0.95, 1, 1.0]);

    // Dedicated Front & Back print areas along sides
    const frontDuffel = addMesh(ctx, new THREE.PlaneGeometry(1.18, 0.56), ctx.frontMaterial, [0, -0.05, 0.468]);
    frontDuffel.userData.printableSide = 'front' satisfies DesignSide;
    ctx.frontPrintMeshes.push(frontDuffel);

    const backDuffel = addMesh(ctx, new THREE.PlaneGeometry(1.18, 0.56), ctx.backMaterial, [0, -0.05, -0.468], [0, Math.PI, 0]);
    backDuffel.userData.printableSide = 'back' satisfies DesignSide;
    ctx.backPrintMeshes.push(backDuffel);

    // End circular zip pockets + piping rims
    ([-1, 1] as const).forEach((side) => {
      addMesh(ctx, new THREE.CylinderGeometry(0.445, 0.445, 0.14, 32), contrastRibMat, [side * 0.80, -0.05, 0], [0, 0, Math.PI / 2]);
      addMesh(ctx, new THREE.TorusGeometry(0.45, 0.018, 10, 36), seamPipingMat, [side * 0.74, -0.05, 0], [0, Math.PI / 2, 0]);
      // Side D-ring strap anchors
      addMesh(ctx, new THREE.TorusGeometry(0.06, 0.015, 8, 16), metalHardwareMat, [side * 0.88, 0.16, 0], [0, Math.PI / 2, 0]);
    });

    // Top main zipper track + dual pulls
    addMesh(ctx, new THREE.BoxGeometry(1.36, 0.03, 0.05), metalHardwareMat, [0, 0.39, 0]);
    addMesh(ctx, new THREE.BoxGeometry(0.05, 0.06, 0.035), metalHardwareMat, [-0.08, 0.42, 0]);
    addMesh(ctx, new THREE.BoxGeometry(0.05, 0.06, 0.035), metalHardwareMat, [0.08, 0.42, 0]);

    // Twin wraparound stitched carry handles (front + back)
    ([-1, 1] as const).forEach((zSide) => {
      const hPts = [
        new THREE.Vector3(-0.34, -0.35, zSide * 0.38),
        new THREE.Vector3(-0.34, 0.25, zSide * 0.38),
        new THREE.Vector3(-0.22, 0.74, zSide * 0.14),
        new THREE.Vector3(0.22, 0.74, zSide * 0.14),
        new THREE.Vector3(0.34, 0.25, zSide * 0.38),
        new THREE.Vector3(0.34, -0.35, zSide * 0.38),
      ];
      addMesh(ctx, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hPts), 28, 0.034, 8, false), contrastRibMat);
    });
    // Handle wrap grip
    addMesh(ctx, new THREE.CylinderGeometry(0.058, 0.058, 0.24, 16), seamPipingMat, [0, 0.74, 0], [0, 0, Math.PI / 2]);

    // 4 rubber base studs
    ([-0.48, 0.48] as const).forEach((bx) => {
      ([-0.24, 0.24] as const).forEach((bz) => {
        addMesh(ctx, new THREE.CylinderGeometry(0.045, 0.052, 0.045, 14), innerLiningMat, [bx, -0.49, bz]);
      });
    });

    group.scale.setScalar(0.95 * sizeScale);
    group.position.y = -0.02;
    return;
  }

  // =========================================================================
  // 3. SPORTS TRACKSUIT (coordinated full-zip track jacket + striped pants)
  // =========================================================================
  if (garment === 'sports_tracksuit') {
    const topProfiles = [
      { y: 0.04, rx: 0.54, rz: 0.29, fold: 0.008 },
      { y: 0.40, rx: 0.59, rz: 0.31, fold: 0.006 },
      { y: 0.78, rx: 0.60, rz: 0.27, fold: 0.004 },
      { y: 0.98, rx: 0.22, rz: 0.16, fold: 0 },
    ];
    const topPair = createLoftedBody(topProfiles, ctx.frontMaterial, ctx.backMaterial, 0.60, 0.04, 0.98, 42);
    addPrintableHemisphere(ctx, topPair.frontMesh.geometry, true, ctx.torsoRigPivot);
    addPrintableHemisphere(ctx, topPair.backMesh.geometry, false, ctx.torsoRigPivot);

    // Stand collar + full metal zip + hem rib
    addMesh(ctx, new THREE.CylinderGeometry(0.22, 0.23, 0.16, 32, 1, true), contrastRibMat, [0, 1.04, 0], [0, 0, 0], [1, 1, 0.74]);
    addMesh(ctx, new THREE.BoxGeometry(0.028, 0.98, 0.022), metalHardwareMat, [0, 0.53, 0.315]);
    addMesh(ctx, new THREE.TorusGeometry(0.53, 0.036, 10, 44), contrastRibMat, [0, 0.06, 0], [Math.PI / 2, 0, 0], [1, 0.56, 1]);

    const stripeColor = new THREE.MeshStandardMaterial({
      color: new THREE.Color(ctx.isDarkTone ? '#E2E8F0' : '#0F172A'),
      roughness: 0.6,
    });
    ctx.materialsToDispose.push(stripeColor);

    // Sleeves + twin stripes
    ([-1, 1] as const).forEach((side) => {
      addMesh(ctx, new THREE.CylinderGeometry(0.175, 0.125, 0.94, 24), bodyTrimMat, [side * 0.71, 0.42, 0], [0, 0, side * 0.24]);
      [-0.02, 0.02].forEach((zOff) => {
        const sCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.58, 0.84, zOff),
          new THREE.Vector3(side * 0.78, 0.42, zOff),
          new THREE.Vector3(side * 0.88, -0.02, zOff),
        ]);
        addMesh(ctx, new THREE.TubeGeometry(sCurve, 14, 0.011, 6, false), stripeColor);
      });
    });

    // Matching tapered striped track pants
    addMesh(ctx, new THREE.CylinderGeometry(0.51, 0.52, 0.14, 36), contrastRibMat, [0, -0.08, 0], [0, 0, 0], [1, 1, 0.56]);
    ([-1, 1] as const).forEach((side) => {
      addMesh(ctx, new THREE.CylinderGeometry(0.245, 0.135, 1.18, 26), bodyTrimMat, [side * 0.24, -0.70, 0]);
      addMesh(ctx, new THREE.TorusGeometry(0.135, 0.026, 8, 24), contrastRibMat, [side * 0.24, -1.28, 0], [Math.PI / 2, 0, 0]);
      [-0.02, 0.02].forEach((zOff) => {
        const pCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.49, -0.10, zOff),
          new THREE.Vector3(side * 0.44, -0.70, zOff),
          new THREE.Vector3(side * 0.38, -1.26, zOff),
        ]);
        addMesh(ctx, new THREE.TubeGeometry(pCurve, 14, 0.011, 6, false), stripeColor);
      });
    });

    group.scale.setScalar(0.84 * sizeScale);
    group.position.y = 0.06;
    return;
  }
}
