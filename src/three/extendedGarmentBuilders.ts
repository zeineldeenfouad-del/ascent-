import * as THREE from 'three';
import type { DesignSide, GarmentType } from '../types/studio';

export const EXTENDED_3D_BUILDER_TYPES = new Set<GarmentType>([
  'baseball_cap',
  'bucket_hat',
  'beanie',
  'socks',
  'scarf',
  'gloves',
  'backpack',
  'gym_bag',
  'pajama_set',
  'sleep_shirt',
  'bathrobe',
  'underwear',
  'boxers',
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

function createCurvedPanelGeometry(
  width: number,
  height: number,
  radiusX: number,
  radiusZ: number,
  isFront: boolean,
  segsX = 28,
  segsY = 18,
  yCenter = 0,
  zOffset = 0,
  topTaper = 1,
): THREE.BufferGeometry {
  const positions = new Float32Array((segsX + 1) * (segsY + 1) * 3);
  const uvs = new Float32Array((segsX + 1) * (segsY + 1) * 2);
  const indices: number[] = [];

  for (let r = 0; r <= segsY; r++) {
    const v = r / segsY;
    const y = yCenter + (v - 0.5) * height;
    const taper = THREE.MathUtils.lerp(1, topTaper, v);
    for (let c = 0; c <= segsX; c++) {
      const u = c / segsX;
      const angle = isFront
        ? -Math.PI * 0.45 + u * Math.PI * 0.9
        : Math.PI * 0.55 + u * Math.PI * 0.9;
      const x = Math.sin(angle) * (width * 0.5) * taper;
      const z = Math.cos(angle) * radiusZ * taper + zOffset;
      const fold = Math.sin(u * Math.PI * 4) * 0.004 * (1 - Math.abs(v - 0.5));
      const idx = r * (segsX + 1) + c;
      positions[idx * 3] = x * (radiusX > 0 ? radiusX / Math.max(0.01, width * 0.5) : 1);
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = z + (isFront ? fold : -fold);

      uvs[idx * 2] = isFront ? u : 1 - u;
      uvs[idx * 2 + 1] = v;
    }
  }

  for (let r = 0; r < segsY; r++) {
    for (let c = 0; c < segsX; c++) {
      const a = r * (segsX + 1) + c;
      const b = a + 1;
      const d = (r + 1) * (segsX + 1) + c;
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
  const { garment, group, sizeScale, bodyTrimMat, contrastRibMat, innerLiningMat, metalHardwareMat, buttonMat, seamPipingMat } = ctx;

  // =========================================================================
  // 1. BASEBALL CAP (6-panel crown, stitched seams, curved visor, rear strap)
  // =========================================================================
  if (garment === 'baseball_cap') {
    const crownRadius = 0.62;
    const baseCapGeo = new THREE.SphereGeometry(crownRadius, 44, 28, 0, Math.PI * 2, 0, Math.PI * 0.54);
    addMesh(ctx, baseCapGeo, bodyTrimMat, [0, -0.05, 0], [0, 0, 0], [1.0, 0.92, 1.08]);

    // Separate Front & Back printable crown panels conforming strictly to the closed spherical dome
    const frontCrown = new THREE.SphereGeometry(
      crownRadius + 0.006,
      32,
      20,
      Math.PI * 0.12,
      Math.PI * 0.76,
      0.06,
      Math.PI * 0.46,
    );
    frontCrown.scale(1.0, 0.92, 1.08);
    frontCrown.translate(0, -0.05, 0);
    frontCrown.computeVertexNormals();

    const backCrown = new THREE.SphereGeometry(
      crownRadius + 0.006,
      32,
      20,
      Math.PI * 1.12,
      Math.PI * 0.76,
      0.06,
      Math.PI * 0.46,
    );
    backCrown.scale(1.0, 0.92, 1.08);
    backCrown.translate(0, -0.05, 0);
    backCrown.computeVertexNormals();

    addPrintableHemisphere(ctx, frontCrown, true, ctx.torsoRigPivot);
    addPrintableHemisphere(ctx, backCrown, false, ctx.torsoRigPivot);

    // 6-panel stitched seam ribs radiating smoothly from top button down the dome
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const pts: THREE.Vector3[] = [];
      for (let s = 0; s <= 14; s++) {
        const phi = 0.04 + (s / 14) * Math.PI * 0.49;
        pts.push(
          new THREE.Vector3(
            Math.sin(phi) * Math.sin(ang) * crownRadius * 1.012,
            -0.05 + Math.cos(phi) * crownRadius * 0.932,
            Math.sin(phi) * Math.cos(ang) * crownRadius * 1.092,
          ),
        );
      }
      const seamGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 18, 0.0055, 6, false);
      addMesh(ctx, seamGeo, seamPipingMat);
    }

    // Covered top button seated flush on apex
    addMesh(ctx, new THREE.CylinderGeometry(0.052, 0.058, 0.028, 20), contrastRibMat, [0, 0.518, 0]);

    // Sculpted inner dark lining
    const innerGeo = new THREE.SphereGeometry(crownRadius * 0.965, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.52);
    const inner = new THREE.Mesh(innerGeo, innerLiningMat);
    inner.position.set(0, -0.05, 0);
    inner.scale.set(1.0, 0.91, 1.06);
    ctx.torsoRigPivot.add(inner);
    ctx.geometriesToDispose.push(innerGeo);

    // Sweatband rim
    addMesh(ctx, new THREE.TorusGeometry(0.60, 0.024, 10, 48), contrastRibMat, [0, -0.085, 0], [Math.PI / 2, 0, 0], [1, 1.08, 1]);

    // Curved front visor brim integrated seamlessly into front brow seam
    const billShape = new THREE.Shape();
    billShape.moveTo(-0.56, 0);
    billShape.quadraticCurveTo(0, -0.22, 0.56, 0);
    billShape.quadraticCurveTo(0.46, 0.66, 0, 0.72);
    billShape.quadraticCurveTo(-0.46, 0.66, -0.56, 0);
    const billGeo = new THREE.ExtrudeGeometry(billShape, {
      depth: 0.032,
      bevelEnabled: true,
      bevelThickness: 0.011,
      bevelSize: 0.01,
      bevelSegments: 2,
      curveSegments: 24,
    });
    // Curve visor naturally downward across width and slope down slightly forward
    const pos = billGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      const pz = pos.getZ(i);
      const arch = -0.24 * (px * px) - 0.1 * py;
      pos.setZ(i, pz + arch);
    }
    billGeo.computeVertexNormals();
    addMesh(ctx, billGeo, bodyTrimMat, [0, -0.075, 0.41], [Math.PI * 0.52, 0, 0]);

    // Rear keyhole cutout trim + adjustable fabric strap & brushed metal buckle
    const strapGeo = new THREE.BoxGeometry(0.46, 0.095, 0.036);
    addMesh(ctx, strapGeo, contrastRibMat, [0, -0.06, -0.66]);
    addMesh(ctx, new THREE.BoxGeometry(0.08, 0.11, 0.052), metalHardwareMat, [0.12, -0.06, -0.67]);
    const backHoleGeo = new THREE.CircleGeometry(0.21, 24, 0, Math.PI);
    addMesh(ctx, backHoleGeo, innerLiningMat, [0, -0.05, -0.648], [0, Math.PI, 0]);

    group.scale.setScalar(1.05 * sizeScale);
    group.position.y = -0.1;
    return;
  }

  // =========================================================================
  // 2. BUCKET HAT (tapered crown, stitched mid-band, downward 360° brim)
  // =========================================================================
  if (garment === 'bucket_hat') {
    const crownProfiles = [
      { y: -0.16, rx: 0.56, rz: 0.60, fold: 0.008 },
      { y: 0.12, rx: 0.52, rz: 0.56, fold: 0.005 },
      { y: 0.40, rx: 0.48, rz: 0.52, fold: 0.003 },
      { y: 0.46, rx: 0.44, rz: 0.47, fold: 0 },
    ];
    const crownPair = createLoftedBody(crownProfiles, ctx.frontMaterial, ctx.backMaterial, 0.56, -0.16, 0.46, 40);
    addPrintableHemisphere(ctx, crownPair.frontMesh.geometry, true, ctx.torsoRigPivot);
    addPrintableHemisphere(ctx, crownPair.backMesh.geometry, false, ctx.torsoRigPivot);

    // Flat oval top cap
    addMesh(ctx, new THREE.CylinderGeometry(0.45, 0.46, 0.05, 40), bodyTrimMat, [0, 0.45, 0], [0, 0, 0], [1, 1, 1.07]);
    // Stitched band trim
    addMesh(ctx, new THREE.TorusGeometry(0.56, 0.018, 10, 48), seamPipingMat, [0, -0.13, 0], [Math.PI / 2, 0, 0], [1, 1.07, 1]);
    // Angled 360° circular brim
    const brimGeo = new THREE.CylinderGeometry(0.57, 0.94, 0.28, 48, 2, true);
    addMesh(ctx, brimGeo, bodyTrimMat, [0, -0.27, 0], [0, 0, 0], [1, 1, 1.06]);
    // Concentric stitch rings on brim
    [0.68, 0.78, 0.88].forEach((rad, i) => {
      addMesh(ctx, new THREE.TorusGeometry(rad, 0.007, 6, 48), seamPipingMat, [0, -0.22 - i * 0.075, 0], [Math.PI / 2, 0, 0], [1, 1.06, 1]);
    });
    // Dark inner lining
    const lining = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.90, 0.26, 36, 1, true), innerLiningMat);
    lining.position.set(0, -0.28, 0);
    lining.scale.set(1, 1, 1.06);
    ctx.torsoRigPivot.add(lining);
    ctx.geometriesToDispose.push(lining.geometry);

    group.scale.setScalar(1.0 * sizeScale);
    group.position.y = -0.04;
    return;
  }

  // =========================================================================
  // 3. BEANIE (ribbed knit dome + thick turned-up folded cuff)
  // =========================================================================
  if (garment === 'beanie') {
    const domeProfiles = [
      { y: -0.08, rx: 0.54, rz: 0.56, fold: 0.015 },
      { y: 0.16, rx: 0.53, rz: 0.55, fold: 0.014 },
      { y: 0.38, rx: 0.48, rz: 0.50, fold: 0.012 },
      { y: 0.56, rx: 0.34, rz: 0.36, fold: 0.008 },
      { y: 0.68, rx: 0.14, rz: 0.15, fold: 0.004 },
      { y: 0.72, rx: 0.03, rz: 0.03, fold: 0 },
    ];
    const domePair = createLoftedBody(domeProfiles, ctx.frontMaterial, ctx.backMaterial, 0.56, -0.08, 0.72, 44);
    addPrintableHemisphere(ctx, domePair.frontMesh.geometry, true, ctx.torsoRigPivot);
    addPrintableHemisphere(ctx, domePair.backMesh.geometry, false, ctx.torsoRigPivot);

    // Thick ribbed turned-up cuff
    const cuffProfiles = [
      { y: -0.44, rx: 0.56, rz: 0.58, fold: 0.02 },
      { y: -0.26, rx: 0.585, rz: 0.605, fold: 0.022 },
      { y: -0.05, rx: 0.57, rz: 0.59, fold: 0.018 },
    ];
    const cuffPair = createLoftedBody(cuffProfiles, contrastRibMat, contrastRibMat, 0.60, -0.44, -0.05, 48);
    ctx.torsoRigPivot.add(cuffPair.frontMesh, cuffPair.backMesh);
    ctx.geometriesToDispose.push(cuffPair.frontMesh.geometry, cuffPair.backMesh.geometry);

    // Top crown vertical rib gather ribs
    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2;
      const pts = [
        new THREE.Vector3(Math.sin(ang) * 0.52, -0.05, Math.cos(ang) * 0.54),
        new THREE.Vector3(Math.sin(ang) * 0.44, 0.42, Math.cos(ang) * 0.46),
        new THREE.Vector3(0, 0.72, 0),
      ];
      addMesh(ctx, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 14, 0.008, 6, false), seamPipingMat);
    }

    addMesh(ctx, new THREE.TorusGeometry(0.54, 0.04, 12, 48), innerLiningMat, [0, -0.42, 0], [Math.PI / 2, 0, 0], [1, 1.04, 1]);
    group.scale.setScalar(1.06 * sizeScale);
    group.position.y = -0.14;
    return;
  }

  // =========================================================================
  // 4. SOCKS (sculpted pair of crew socks with ribbed cuffs, heels & toes)
  // =========================================================================
  if (garment === 'socks') {
    ([-1, 1] as const).forEach((side) => {
      const sockGrp = new THREE.Group();
      sockGrp.position.set(side * 0.42, 0, 0);
      sockGrp.rotation.y = side * -0.14;
      ctx.torsoRigPivot.add(sockGrp);

      // Leg cylinder
      const legMat = side === -1 ? ctx.frontMaterial : ctx.backMaterial;
      const leg = addMesh(ctx, new THREE.CylinderGeometry(0.18, 0.165, 0.92, 28), legMat, [0, 0.22, 0], [0, 0, 0], [1, 1, 0.92], sockGrp);
      leg.userData.printableSide = (side === -1 ? 'front' : 'back') satisfies DesignSide;
      if (side === -1) ctx.frontPrintMeshes.push(leg);
      else ctx.backPrintMeshes.push(leg);

      // Ribbed ankle cuff band
      addMesh(ctx, new THREE.CylinderGeometry(0.188, 0.182, 0.24, 28), contrastRibMat, [0, 0.58, 0], [0, 0, 0], [1, 1, 0.94], sockGrp);
      // Heel cup
      addMesh(ctx, new THREE.SphereGeometry(0.168, 22, 16), contrastRibMat, [0, -0.24, -0.04], [0, 0, 0], [0.96, 0.95, 1.15], sockGrp);
      // Foot shaft extending forward
      addMesh(ctx, new THREE.CylinderGeometry(0.155, 0.145, 0.56, 24), bodyTrimMat, [0, -0.28, 0.24], [Math.PI / 2, 0, 0], [0.96, 1, 0.85], sockGrp);
      // Rounded reinforced toe cap
      addMesh(ctx, new THREE.SphereGeometry(0.146, 20, 14), contrastRibMat, [0, -0.28, 0.52], [0, 0, 0], [0.96, 0.85, 1.1], sockGrp);
      // Cuff inner dark opening
      addMesh(ctx, new THREE.CircleGeometry(0.162, 24), innerLiningMat, [0, 0.701, 0], [-Math.PI / 2, 0, 0], [1, 0.92, 1], sockGrp);
    });
    group.scale.setScalar(1.0 * sizeScale);
    group.position.y = -0.08;
    return;
  }

  // =========================================================================
  // 5. SCARF (draped collar loop + twin hanging tails + fringe tassels)
  // =========================================================================
  if (garment === 'scarf') {
    // Draped folded neck ring
    const neckLoop = new THREE.TorusGeometry(0.36, 0.14, 18, 48);
    addMesh(ctx, neckLoop, bodyTrimMat, [0, 0.52, 0], [Math.PI * 0.44, 0, 0], [1.05, 0.95, 1.35]);

    // Front draped tail panel
    const frontTail = new THREE.BoxGeometry(0.42, 1.32, 0.065, 8, 20, 2);
    const fPos = frontTail.attributes.position;
    for (let i = 0; i < fPos.count; i++) {
      const y = fPos.getY(i);
      const x = fPos.getX(i);
      fPos.setZ(i, fPos.getZ(i) + Math.sin(y * 3.8) * 0.032 + Math.cos(x * 7) * 0.012);
    }
    frontTail.computeVertexNormals();
    const fMesh = addMesh(ctx, frontTail, ctx.frontMaterial, [-0.14, -0.18, 0.24], [-0.06, 0.08, 0.04]);
    fMesh.userData.printableSide = 'front' satisfies DesignSide;
    ctx.frontPrintMeshes.push(fMesh);

    // Back draped tail panel
    const backTail = new THREE.BoxGeometry(0.42, 1.24, 0.065, 8, 20, 2);
    const bPos = backTail.attributes.position;
    for (let i = 0; i < bPos.count; i++) {
      const y = bPos.getY(i);
      bPos.setZ(i, bPos.getZ(i) - Math.sin(y * 3.6) * 0.03);
    }
    backTail.computeVertexNormals();
    const bMesh = addMesh(ctx, backTail, ctx.backMaterial, [0.16, -0.14, -0.22], [0.06, Math.PI - 0.06, -0.04]);
    bMesh.userData.printableSide = 'back' satisfies DesignSide;
    ctx.backPrintMeshes.push(bMesh);

    // Fringe tassels along bottom edges of both tails
    for (let t = 0; t < 9; t++) {
      const tx = -0.16 + (t / 8) * 0.32;
      addMesh(ctx, new THREE.CylinderGeometry(0.011, 0.008, 0.16, 6), contrastRibMat, [-0.14 + tx, -0.91, 0.27], [0, 0, (t - 4) * 0.03]);
      addMesh(ctx, new THREE.CylinderGeometry(0.011, 0.008, 0.16, 6), contrastRibMat, [0.16 + tx, -0.83, -0.25], [0, 0, (t - 4) * -0.03]);
    }
    group.scale.setScalar(1.0 * sizeScale);
    group.position.y = 0.04;
    return;
  }

  // =========================================================================
  // 6. GLOVES (pair of articulated 5-finger knit gloves with ribbed cuffs)
  // =========================================================================
  if (garment === 'gloves') {
    ([-1, 1] as const).forEach((side) => {
      const gloveGrp = new THREE.Group();
      gloveGrp.position.set(side * 0.44, 0, 0);
      gloveGrp.rotation.z = side * -0.08;
      ctx.torsoRigPivot.add(gloveGrp);

      // Ribbed wrist cuff
      addMesh(ctx, new THREE.CylinderGeometry(0.16, 0.175, 0.34, 24), contrastRibMat, [0, -0.46, 0], [0, 0, 0], [1.05, 1, 0.56], gloveGrp);
      // Palm shell (front & back printable)
      const palm = addMesh(ctx, new THREE.BoxGeometry(0.36, 0.48, 0.13, 6, 8, 4), side === -1 ? ctx.frontMaterial : ctx.backMaterial, [0, -0.06, 0], [0, 0, 0], [1, 1, 1], gloveGrp);
      palm.userData.printableSide = (side === -1 ? 'front' : 'back') satisfies DesignSide;
      if (side === -1) ctx.frontPrintMeshes.push(palm);
      else ctx.backPrintMeshes.push(palm);

      // Four tapered fingers
      const fingerSpecs = [
        { x: -0.135, len: 0.31, r: 0.044 },
        { x: -0.045, len: 0.38, r: 0.046 },
        { x: 0.045, len: 0.36, r: 0.045 },
        { x: 0.135, len: 0.28, r: 0.04 },
      ];
      fingerSpecs.forEach((f) => {
        addMesh(ctx, new THREE.CapsuleGeometry(f.r, f.len, 8, 12), bodyTrimMat, [f.x, 0.18 + f.len * 0.45, 0], [0, 0, f.x * -0.25], [1, 1, 0.9], gloveGrp);
      });

      // Articulated side thumb
      addMesh(ctx, new THREE.CapsuleGeometry(0.048, 0.24, 8, 12), bodyTrimMat, [side * -0.22, -0.02, 0.03], [0.1, 0, side * 0.62], [1, 1, 0.92], gloveGrp);
      // Inner cuff rim
      addMesh(ctx, new THREE.CircleGeometry(0.155, 20), innerLiningMat, [0, -0.631, 0], [Math.PI / 2, 0, 0], [1.05, 0.54, 1], gloveGrp);
    });
    group.scale.setScalar(1.06 * sizeScale);
    group.position.y = 0.0;
    return;
  }

  // =========================================================================
  // 7. BACKPACK (structured daypack, front zip pocket, twin back straps)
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
  // 8. GYM BAG (barrel duffel, side zip pockets, wrap handles & D-rings)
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
  // 9. UNDERWEAR (contoured athletic briefs with elastic waistband & pouch)
  // =========================================================================
  if (garment === 'underwear') {
    const bandProfiles = [
      { y: 0.30, rx: 0.62, rz: 0.32 },
      { y: 0.46, rx: 0.61, rz: 0.31 },
    ];
    const bandPair = createLoftedBody(bandProfiles, contrastRibMat, contrastRibMat, 0.64, 0.30, 0.46, 40);
    ctx.torsoRigPivot.add(bandPair.frontMesh, bandPair.backMesh);
    ctx.geometriesToDispose.push(bandPair.frontMesh.geometry, bandPair.backMesh.geometry);

    const briefProfiles = [
      { y: -0.42, rx: 0.16, rz: 0.20, fold: 0.008 },
      { y: -0.22, rx: 0.36, rz: 0.27, fold: 0.01 },
      { y: 0.04, rx: 0.54, rz: 0.31, fold: 0.008 },
      { y: 0.30, rx: 0.61, rz: 0.31, fold: 0.005 },
    ];
    const pair = createLoftedBody(briefProfiles, ctx.frontMaterial, ctx.backMaterial, 0.62, -0.42, 0.30, 42);
    addPrintableHemisphere(ctx, pair.frontMesh.geometry, true, ctx.torsoRigPivot);
    addPrintableHemisphere(ctx, pair.backMesh.geometry, false, ctx.torsoRigPivot);

    // Sculpted front pouch contour seam
    const pouchCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.16, 0.26, 0.29),
      new THREE.Vector3(-0.18, 0.0, 0.34),
      new THREE.Vector3(0, -0.22, 0.31),
      new THREE.Vector3(0.18, 0.0, 0.34),
      new THREE.Vector3(0.16, 0.26, 0.29),
    ]);
    addMesh(ctx, new THREE.TubeGeometry(pouchCurve, 24, 0.012, 8, false), seamPipingMat);
    // Curved leg opening bindings
    ([-1, 1] as const).forEach((side) => {
      const legRim = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.56, 0.04, 0.18),
        new THREE.Vector3(side * 0.38, -0.22, 0.20),
        new THREE.Vector3(side * 0.15, -0.42, 0.0),
        new THREE.Vector3(side * 0.42, -0.18, -0.22),
      ]);
      addMesh(ctx, new THREE.TubeGeometry(legRim, 24, 0.016, 8, false), contrastRibMat);
    });

    group.scale.setScalar(1.12 * sizeScale);
    group.position.y = -0.02;
    return;
  }

  // =========================================================================
  // 10. BOXERS (relaxed woven elastic-waist boxer shorts with front fly seam)
  // =========================================================================
  if (garment === 'boxers') {
    const bandProfiles = [
      { y: 0.40, rx: 0.60, rz: 0.30, fold: 0.012 },
      { y: 0.56, rx: 0.59, rz: 0.29, fold: 0.01 },
    ];
    const bandPair = createLoftedBody(bandProfiles, contrastRibMat, contrastRibMat, 0.62, 0.40, 0.56, 40);
    ctx.torsoRigPivot.add(bandPair.frontMesh, bandPair.backMesh);
    ctx.geometriesToDispose.push(bandPair.frontMesh.geometry, bandPair.backMesh.geometry);

    const hipProfiles = [
      { y: -0.08, rx: 0.64, rz: 0.32, fold: 0.018 },
      { y: 0.16, rx: 0.62, rz: 0.31, fold: 0.014 },
      { y: 0.40, rx: 0.59, rz: 0.30, fold: 0.01 },
    ];
    const hipPair = createLoftedBody(hipProfiles, ctx.frontMaterial, ctx.backMaterial, 0.64, -0.08, 0.40, 42);
    addPrintableHemisphere(ctx, hipPair.frontMesh.geometry, true, ctx.torsoRigPivot);
    addPrintableHemisphere(ctx, hipPair.backMesh.geometry, false, ctx.torsoRigPivot);

    // Legs
    ([-1, 1] as const).forEach((side) => {
      addMesh(ctx, new THREE.CylinderGeometry(0.30, 0.31, 0.56, 28), bodyTrimMat, [side * 0.30, -0.34, 0], [0, 0, side * 0.04], [1, 1, 0.94]);
      addMesh(ctx, new THREE.TorusGeometry(0.305, 0.016, 8, 28), seamPipingMat, [side * 0.31, -0.61, 0], [Math.PI / 2, 0, 0], [1, 0.94, 1]);
    });

    // Centered front fly placket & button
    addMesh(ctx, new THREE.BoxGeometry(0.06, 0.32, 0.02), seamPipingMat, [0, 0.18, 0.325]);
    addMesh(ctx, new THREE.CylinderGeometry(0.022, 0.022, 0.014, 14), buttonMat, [0, 0.30, 0.338], [Math.PI / 2, 0, 0]);

    group.scale.setScalar(1.06 * sizeScale);
    group.position.y = -0.02;
    return;
  }

  // =========================================================================
  // 11. SLEEP SHIRT (oversized long-line knee lounge nightshirt)
  // =========================================================================
  if (garment === 'sleep_shirt') {
    const profiles = [
      { y: -1.16, rx: 0.68, rz: 0.34, fold: 0.024 },
      { y: -0.78, rx: 0.64, rz: 0.32, fold: 0.018 },
      { y: -0.34, rx: 0.60, rz: 0.30, fold: 0.014 },
      { y: 0.10, rx: 0.60, rz: 0.31, fold: 0.008 },
      { y: 0.44, rx: 0.61, rz: 0.28, fold: 0.005 },
      { y: 0.66, rx: 0.46, rz: 0.21, fold: 0 },
      { y: 0.76, rx: 0.22, rz: 0.16, fold: 0 },
    ];
    const pair = createLoftedBody(profiles, ctx.frontMaterial, ctx.backMaterial, 0.68, -1.16, 0.76, 44);
    addPrintableHemisphere(ctx, pair.frontMesh.geometry, true, ctx.torsoRigPivot);
    addPrintableHemisphere(ctx, pair.backMesh.geometry, false, ctx.torsoRigPivot);

    addMesh(ctx, new THREE.TorusGeometry(0.22, 0.024, 10, 36), contrastRibMat, [0, 0.74, 0], [Math.PI / 2 + 0.12, 0, 0], [1, 0.72, 1]);
    ([-1, 1] as const).forEach((side) => {
      addMesh(ctx, new THREE.CylinderGeometry(0.20, 0.23, 0.54, 24), bodyTrimMat, [side * 0.69, 0.32, 0], [0, 0, side * 0.48]);
    });
    group.scale.setScalar(0.95 * sizeScale);
    group.position.y = 0.06;
    return;
  }

  // =========================================================================
  // 12. BATHROBE (plush shawl collar, wrap front, tied waist belt & pockets)
  // =========================================================================
  if (garment === 'bathrobe') {
    const profiles = [
      { y: -1.28, rx: 0.68, rz: 0.35, fold: 0.026 },
      { y: -0.84, rx: 0.63, rz: 0.33, fold: 0.02 },
      { y: -0.34, rx: 0.58, rz: 0.31, fold: 0.014 },
      { y: -0.06, rx: 0.52, rz: 0.29, fold: 0.012 },
      { y: 0.26, rx: 0.59, rz: 0.32, fold: 0.008 },
      { y: 0.54, rx: 0.60, rz: 0.28, fold: 0.004 },
      { y: 0.74, rx: 0.26, rz: 0.19, fold: 0 },
    ];
    const pair = createLoftedBody(profiles, ctx.frontMaterial, ctx.backMaterial, 0.68, -1.28, 0.74, 46);
    addPrintableHemisphere(ctx, pair.frontMesh.geometry, true, ctx.torsoRigPivot);
    addPrintableHemisphere(ctx, pair.backMesh.geometry, false, ctx.torsoRigPivot);

    // Rolled plush shawl collar wrapping back neck & crossing down chest
    const shawlPts = [
      new THREE.Vector3(-0.08, -0.05, 0.305),
      new THREE.Vector3(-0.18, 0.38, 0.26),
      new THREE.Vector3(-0.24, 0.75, 0.02),
      new THREE.Vector3(0, 0.80, -0.20),
      new THREE.Vector3(0.24, 0.75, 0.02),
      new THREE.Vector3(0.18, 0.38, 0.26),
      new THREE.Vector3(0.06, -0.05, 0.315),
    ];
    addMesh(ctx, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(shawlPts), 36, 0.068, 12, false), contrastRibMat);

    // Wide tied waist belt + hanging sash ends
    addMesh(ctx, new THREE.TorusGeometry(0.54, 0.048, 12, 48), contrastRibMat, [0, -0.08, 0], [Math.PI / 2, 0, 0], [1, 0.58, 1]);
    addMesh(ctx, new THREE.BoxGeometry(0.14, 0.10, 0.09), contrastRibMat, [0, -0.08, 0.32]);
    addMesh(ctx, new THREE.BoxGeometry(0.09, 0.48, 0.032), contrastRibMat, [-0.08, -0.34, 0.325], [0, 0, 0.12]);
    addMesh(ctx, new THREE.BoxGeometry(0.09, 0.44, 0.032), contrastRibMat, [0.08, -0.32, 0.325], [0, 0, -0.14]);

    // Twin deep patch pockets
    ([-1, 1] as const).forEach((side) => {
      addMesh(ctx, new THREE.BoxGeometry(0.26, 0.30, 0.04), contrastRibMat, [side * 0.32, -0.44, 0.325], [0, side * 0.22, 0]);
      // Full robe sleeves
      addMesh(ctx, new THREE.CylinderGeometry(0.19, 0.175, 1.02, 24), bodyTrimMat, [side * 0.72, 0.08, 0], [0, 0, side * 0.26]);
      addMesh(ctx, new THREE.TorusGeometry(0.18, 0.035, 10, 26), contrastRibMat, [side * 0.85, -0.40, 0], [Math.PI / 2, side * 0.26, 0]);
    });

    group.scale.setScalar(0.92 * sizeScale);
    group.position.y = 0.08;
    return;
  }

  // =========================================================================
  // 13. PAJAMA SET (notched-collar button sleep top + matching lounge pants)
  // =========================================================================
  if (garment === 'pajama_set') {
    const topProfiles = [
      { y: 0.06, rx: 0.56, rz: 0.29, fold: 0.012 },
      { y: 0.38, rx: 0.58, rz: 0.30, fold: 0.008 },
      { y: 0.76, rx: 0.58, rz: 0.27, fold: 0.005 },
      { y: 0.98, rx: 0.22, rz: 0.16, fold: 0 },
    ];
    const topPair = createLoftedBody(topProfiles, ctx.frontMaterial, ctx.backMaterial, 0.60, 0.06, 0.98, 42);
    addPrintableHemisphere(ctx, topPair.frontMesh.geometry, true, ctx.torsoRigPivot);
    addPrintableHemisphere(ctx, topPair.backMesh.geometry, false, ctx.torsoRigPivot);

    // Notched sleep collar + buttons + chest pocket
    addMesh(ctx, new THREE.TorusGeometry(0.22, 0.032, 10, 32), contrastRibMat, [0, 0.95, 0], [Math.PI / 2 + 0.18, 0, 0], [1, 0.76, 1]);
    [0.72, 0.52, 0.32, 0.14].forEach((by) => {
      addMesh(ctx, new THREE.CylinderGeometry(0.02, 0.02, 0.012, 12), buttonMat, [0, by, 0.31], [Math.PI / 2, 0, 0]);
    });
    addMesh(ctx, new THREE.BoxGeometry(0.20, 0.22, 0.024), contrastRibMat, [-0.26, 0.62, 0.295]);

    // Long sleep sleeves
    ([-1, 1] as const).forEach((side) => {
      addMesh(ctx, new THREE.CylinderGeometry(0.17, 0.14, 0.88, 22), bodyTrimMat, [side * 0.70, 0.42, 0], [0, 0, side * 0.24]);
      addMesh(ctx, new THREE.TorusGeometry(0.142, 0.02, 8, 24), contrastRibMat, [side * 0.80, 0.0, 0], [Math.PI / 2, side * 0.24, 0]);
    });

    // Matching lounge pants
    addMesh(ctx, new THREE.CylinderGeometry(0.51, 0.51, 0.12, 36), contrastRibMat, [0, -0.02, 0], [0, 0, 0], [1, 1, 0.56]);
    ([-1, 1] as const).forEach((side) => {
      addMesh(ctx, new THREE.CylinderGeometry(0.245, 0.21, 1.18, 26), bodyTrimMat, [side * 0.24, -0.66, 0]);
      addMesh(ctx, new THREE.TorusGeometry(0.212, 0.018, 8, 24), seamPipingMat, [side * 0.24, -1.24, 0], [Math.PI / 2, 0, 0]);
    });

    group.scale.setScalar(0.84 * sizeScale);
    group.position.y = 0.05;
    return;
  }

  // =========================================================================
  // 14. SPORTS TRACKSUIT (coordinated full-zip track jacket + striped pants)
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
