import * as THREE from 'three';
import { attachClothSwayShader, type ClothSwayUniforms } from './cloth-shader.ts';
import { FABRIC_TRIM_HEX } from './pbr-textures.ts';
import { GARMENT_MODEL_REGISTRY, SIZE_SCALE_FACTORS } from './registry.ts';
import type {
  GarmentColorId,
  GarmentSizeId,
  GarmentTypeId,
  PrintSideId,
} from './types.ts';

export interface BuiltStudioGarment {
  group: THREE.Group;
  bodyPivot: THREE.Group;
  frontMesh: THREE.Mesh;
  backMesh: THREE.Mesh;
  leftSleeveMesh: THREE.Mesh | null;
  rightSleeveMesh: THREE.Mesh | null;
  dispose: () => void;
}

interface LoftRow {
  y: number;
  rx: number;
  rz: number;
  frontDip?: number;
  backRise?: number;
}

function interpolateRows(controlRows: LoftRow[], sampleCount = 40): LoftRow[] {
  const rows: LoftRow[] = [];
  const interpolate = (a: number, b: number, c: number, d: number, t: number) =>
    0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);

  for (let sample = 0; sample <= sampleCount; sample++) {
    const position = (sample / sampleCount) * (controlRows.length - 1);
    const index = Math.min(controlRows.length - 2, Math.floor(position));
    const t = position - index;
    const prev = controlRows[Math.max(0, index - 1)]!;
    const current = controlRows[index]!;
    const next = controlRows[index + 1]!;
    const after = controlRows[Math.min(controlRows.length - 1, index + 2)]!;
    const fields = ['y', 'rx', 'rz', 'frontDip', 'backRise'] as const;
    const row: LoftRow = { y: current.y, rx: current.rx, rz: current.rz };
    for (const field of fields) {
      const values = [prev[field], current[field], next[field], after[field]];
      if (values.some((value) => value !== undefined)) {
        const [a, b, c, d] = values.map((value) => value ?? 0);
        row[field] = interpolate(a!, b!, c!, d!, t);
      }
    }
    rows.push(row);
  }
  return rows;
}

function createLoftHalf(
  rows: LoftRow[],
  isFront: boolean,
  halfW: number,
  yMin: number,
  yMax: number,
): THREE.BufferGeometry {
  const segs = 64;
  const smoothRows = interpolateRows(rows);
  const cols = segs + 1;
  const positions = new Float32Array(smoothRows.length * cols * 3);
  const uvs = new Float32Array(smoothRows.length * cols * 2);
  const indices: number[] = [];

  for (let r = 0; r < smoothRows.length; r++) {
    const row = smoothRows[r]!;
    for (let c = 0; c < cols; c++) {
      const t = c / segs;
      const angle = isFront
        ? -Math.PI * 0.5 + t * Math.PI
        : Math.PI * 0.5 + t * Math.PI;
      const sinA = Math.sin(angle);
      const cosA = Math.cos(angle);
      const centerWeight = Math.abs(cosA);

      const x = sinA * row.rx;
      const z = cosA * row.rz * (isFront ? 1 : 0.92)
        + (isFront ? 1 : -1) * Math.sin(t * Math.PI * 3.2 + row.y * 7) * 0.0035;
      let y = row.y;
      if (isFront && row.frontDip) y -= row.frontDip * Math.pow(centerWeight, 1.5);
      if (!isFront && row.backRise) y += row.backRise * Math.pow(centerWeight, 1.4);

      const idx = r * cols + c;
      positions[idx * 3] = x;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = z;

      const u = isFront ? x / (2 * halfW) + 0.5 : -x / (2 * halfW) + 0.5;
      const v = (y - yMin) / (yMax - yMin);
      uvs[idx * 2] = THREE.MathUtils.clamp(u, 0.01, 0.99);
      uvs[idx * 2 + 1] = THREE.MathUtils.clamp(v, 0.01, 0.99);
    }
  }

  for (let r = 0; r < smoothRows.length - 1; r++) {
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
}

function createTailoredSleeveMesh(
  side: -1 | 1,
  isLong: boolean,
  mat: THREE.Material,
  printSide: PrintSideId,
): THREE.Mesh {
  const start = new THREE.Vector3(side * 0.43, 0.47, 0);
  const end = new THREE.Vector3(side * (isLong ? 0.94 : 0.81), isLong ? -0.55 : 0.27, 0);
  const axis = end.clone().sub(start);
  const perpendicular = new THREE.Vector3(0, 0, 1);
  const widthAxis = perpendicular.clone().cross(axis).normalize();
  const rings = 32;
  const segments = 40;
  const positions = new Float32Array((rings + 1) * (segments + 1) * 3);
  const uvs = new Float32Array((rings + 1) * (segments + 1) * 2);
  const indices: number[] = [];

  for (let ring = 0; ring <= rings; ring++) {
    const t = ring / rings;
    const center = start.clone().lerp(end, t);
    const ease = THREE.MathUtils.smoothstep(t, 0, 1);
    const widthRadius = THREE.MathUtils.lerp(0.205, isLong ? 0.105 : 0.125, ease);
    const depthRadius = THREE.MathUtils.lerp(0.17, isLong ? 0.105 : 0.12, ease);
    for (let segment = 0; segment <= segments; segment++) {
      const angle = (segment / segments) * Math.PI * 2;
      const point = center.clone()
        .addScaledVector(widthAxis, Math.cos(angle) * widthRadius)
        .addScaledVector(perpendicular, Math.sin(angle) * depthRadius);
      const index = ring * (segments + 1) + segment;
      positions.set([point.x, point.y, point.z], index * 3);
      uvs.set([segment / segments, t], index * 2);
    }
  }
  for (let ring = 0; ring < rings; ring++) {
    for (let segment = 0; segment < segments; segment++) {
      const a = ring * (segments + 1) + segment;
      const b = a + 1;
      const c = a + segments + 1;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.userData.printableSide = printSide;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function createSeam(points: THREE.Vector3[], radius: number, material: THREE.Material): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(points);
  const geometry = new THREE.TubeGeometry(curve, Math.max(32, points.length * 6), radius, 6, false);
  const seam = new THREE.Mesh(geometry, material);
  seam.castShadow = false;
  seam.receiveShadow = true;
  return seam;
}

function roundedPanel(width: number, height: number, depth: number): THREE.ExtrudeGeometry {
  const radius = Math.min(width, height) * 0.12;
  const shape = new THREE.Shape();
  shape.moveTo(-width / 2 + radius, -height / 2);
  shape.lineTo(width / 2 - radius, -height / 2);
  shape.quadraticCurveTo(width / 2, -height / 2, width / 2, -height / 2 + radius);
  shape.lineTo(width / 2, height / 2 - radius);
  shape.quadraticCurveTo(width / 2, height / 2, width / 2 - radius, height / 2);
  shape.lineTo(-width / 2 + radius, height / 2);
  shape.quadraticCurveTo(-width / 2, height / 2, -width / 2, height / 2 - radius);
  shape.lineTo(-width / 2, -height / 2 + radius);
  shape.quadraticCurveTo(-width / 2, -height / 2, -width / 2 + radius, -height / 2);
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSegments: 2, bevelSize: 0.003, bevelThickness: 0.003, curveSegments: 6 });
}

export function buildStudioGarment3D(params: {
  garment: GarmentTypeId;
  color: GarmentColorId;
  size: GarmentSizeId;
  textures: Record<PrintSideId, THREE.Texture>;
  normalMap: THREE.Texture;
  clothUniforms: ClothSwayUniforms;
  enableClothShader: boolean;
}): BuiltStudioGarment {
  const { garment, color, size, textures, normalMap, clothUniforms, enableClothShader } =
    params;

  const def = GARMENT_MODEL_REGISTRY[garment];
  const group = new THREE.Group();
  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  const isHeavy = garment === 'hoodie' || garment === 'jacket';
  const roughness =
    garment === 'mug' ? 0.2 : garment === 'jacket' ? 0.62 : isHeavy ? 0.94 : 0.88;

  const makeMat = (map: THREE.Texture, attachSway: boolean) => {
    const mat = new THREE.MeshPhysicalMaterial({
      map,
      color: color === 'black' ? '#D0D0D0' : '#FFFFFF',
      normalMap,
      normalScale: new THREE.Vector2(0.18, 0.18),
      roughness,
      metalness: garment === 'mug' ? 0.08 : 0.02,
      envMapIntensity: color === 'black' ? 0.55 : 0.85,
      sheen: garment === 'mug' ? 0 : 0.32,
      sheenRoughness: 0.92,
      side: THREE.DoubleSide,
    });
    if (attachSway && enableClothShader) {
      attachClothSwayShader(mat, clothUniforms);
    }
    return mat;
  };

  const frontMat = makeMat(textures.front, garment !== 'mug' && garment !== 'cap');
  const backMat = makeMat(textures.back, garment !== 'mug' && garment !== 'cap');
  const trimMat = new THREE.MeshStandardMaterial({
    color: FABRIC_TRIM_HEX[color],
    normalMap,
    normalScale: new THREE.Vector2(0.2, 0.2),
    roughness: 0.85,
  });

  const disposables: Array<{ dispose: () => void }> = [frontMat, backMat, trimMat];

  let frontMesh: THREE.Mesh;
  let backMesh: THREE.Mesh;
  let leftSleeveMesh: THREE.Mesh | null = null;
  let rightSleeveMesh: THREE.Mesh | null = null;

  if (garment === 'mug') {
    const cylFront = new THREE.CylinderGeometry(0.42, 0.4, 0.96, 36, 1, true, -Math.PI * 0.5, Math.PI);
    const cylBack = new THREE.CylinderGeometry(0.42, 0.4, 0.96, 36, 1, true, Math.PI * 0.5, Math.PI);
    frontMesh = new THREE.Mesh(cylFront, frontMat);
    backMesh = new THREE.Mesh(cylBack, backMat);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.045, 18, 48), trimMat);
    handle.position.set(0.42, 0, 0);
    handle.rotation.z = -Math.PI * 0.5;
    const top = new THREE.Mesh(new THREE.CircleGeometry(0.415, 48), trimMat);
    top.rotation.x = -Math.PI * 0.5;
    top.position.y = 0.48;
    const bottom = new THREE.Mesh(new THREE.CircleGeometry(0.395, 48), trimMat);
    bottom.rotation.x = -Math.PI * 0.5;
    bottom.position.y = -0.48;
    bodyPivot.add(frontMesh, backMesh, handle, top, bottom);
    disposables.push(cylFront, cylBack, handle.geometry, top.geometry, bottom.geometry);
  } else if (garment === 'cap') {
    const domeFront = new THREE.SphereGeometry(0.46, 32, 18, -Math.PI * 0.5, Math.PI, 0, Math.PI * 0.52);
    const domeBack = new THREE.SphereGeometry(0.46, 32, 18, Math.PI * 0.5, Math.PI, 0, Math.PI * 0.52);
    frontMesh = new THREE.Mesh(domeFront, frontMat);
    backMesh = new THREE.Mesh(domeBack, backMat);
    const visorGeo = new THREE.SphereGeometry(0.48, 40, 20);
    visorGeo.scale(1.08, 0.12, 0.68);
    const visor = new THREE.Mesh(visorGeo, trimMat);
    visor.position.set(0, -0.055, 0.31);
    bodyPivot.add(frontMesh, backMesh, visor);
    disposables.push(domeFront, domeBack, visorGeo);
  } else if (garment === 'tote') {
    const boxGeo = roundedPanel(0.95, 1.05, 0.22);
    const frontPlane = new THREE.PlaneGeometry(0.88, 0.96, 12, 12);
    frontPlane.translate(0, -0.02, 0.125);
    const backPlane = new THREE.PlaneGeometry(0.88, 0.96, 12, 12);
    backPlane.rotateY(Math.PI);
    backPlane.translate(0, -0.02, -0.125);
    const bagBody = new THREE.Mesh(boxGeo, trimMat);
    bagBody.position.z = -0.11;
    frontMesh = new THREE.Mesh(frontPlane, frontMat);
    backMesh = new THREE.Mesh(backPlane, backMat);
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.025, 10, 28, Math.PI), trimMat);
    strap.position.set(0, 0.52, 0);
    bodyPivot.add(bagBody, frontMesh, backMesh, strap);
    disposables.push(boxGeo, frontPlane, backPlane, strap.geometry);
  } else {
    const wBoost = garment === 'hoodie' ? 1.08 : garment === 'jacket' ? 1.04 : 1;
    const rows: LoftRow[] = [
      { y: -0.72, rx: 0.47 * wBoost, rz: 0.235 * wBoost },
      { y: -0.68, rx: 0.49 * wBoost, rz: 0.245 * wBoost },
      { y: -0.57, rx: 0.485 * wBoost, rz: 0.25 * wBoost },
      { y: -0.34, rx: 0.465 * wBoost, rz: 0.255 * wBoost },
      { y: -0.08, rx: 0.48 * wBoost, rz: 0.265 * wBoost },
      { y: 0.16, rx: 0.51 * wBoost, rz: 0.27 * wBoost },
      { y: 0.34, rx: 0.535 * wBoost, rz: 0.265 * wBoost },
      { y: 0.45, rx: 0.49 * wBoost, rz: 0.235 * wBoost },
      { y: 0.53, rx: 0.365 * wBoost, rz: 0.19 * wBoost },
      { y: 0.63, rx: 0.19 * wBoost, rz: 0.155 * wBoost, frontDip: 0.12, backRise: 0.025 },
    ];
    const fGeo = createLoftHalf(rows, true, 0.52 * wBoost, -0.72, 0.62);
    const bGeo = createLoftHalf(rows, false, 0.52 * wBoost, -0.72, 0.62);
    frontMesh = new THREE.Mesh(fGeo, frontMat);
    backMesh = new THREE.Mesh(bGeo, backMat);
    bodyPivot.add(frontMesh, backMesh);
    disposables.push(fGeo, bGeo);

    // Sewn neckline follows the curved front scoop and raised back neck.
    const collar = createSeam([
      new THREE.Vector3(-0.17 * wBoost, 0.59, 0.105),
      new THREE.Vector3(-0.105 * wBoost, 0.55, 0.154),
      new THREE.Vector3(0, 0.515, 0.19),
      new THREE.Vector3(0.105 * wBoost, 0.55, 0.154),
      new THREE.Vector3(0.17 * wBoost, 0.59, 0.105),
      new THREE.Vector3(0.11 * wBoost, 0.632, -0.105),
      new THREE.Vector3(0, 0.655, -0.155),
      new THREE.Vector3(-0.11 * wBoost, 0.632, -0.105),
      new THREE.Vector3(-0.17 * wBoost, 0.59, 0.105),
    ], 0.022, trimMat);
    bodyPivot.add(collar);
    disposables.push(collar.geometry);

    const seamColor = color === 'black' ? '#48494D' : '#C9C7BE';
    const stitchMat = new THREE.MeshStandardMaterial({ color: seamColor, roughness: 0.92 });
    const hemFront = Array.from({ length: 17 }, (_, index) => {
      const x = -0.45 * wBoost + (index / 16) * 0.9 * wBoost;
      const curve = Math.sqrt(Math.max(0, 1 - (x / (0.49 * wBoost)) ** 2));
      return new THREE.Vector3(x, -0.675, curve * 0.245 * wBoost + 0.002);
    });
    const hemBack = hemFront.map((point) => new THREE.Vector3(point.x, point.y, -point.z * 0.92));
    const hemSeamFront = createSeam(hemFront, 0.0025, stitchMat);
    const hemSeamBack = createSeam(hemBack.reverse(), 0.0025, stitchMat);
    bodyPivot.add(hemSeamFront, hemSeamBack);
    disposables.push(stitchMat, hemSeamFront.geometry, hemSeamBack.geometry);

    if (garment === 'hoodie') {
      const pocketGeo = roundedPanel(0.46, 0.22, 0.018);
      const pocketMat = new THREE.MeshPhysicalMaterial({ color: FABRIC_TRIM_HEX[color], roughness: 0.96, sheen: 0.32 });
      const pocket = new THREE.Mesh(pocketGeo, pocketMat);
      pocket.position.set(0, -0.38, 0.255);
      bodyPivot.add(pocket);
      disposables.push(pocketGeo, pocketMat);

      const hoodShape = new THREE.Shape();
      hoodShape.moveTo(-0.25, -0.07);
      hoodShape.lineTo(0.25, -0.07);
      hoodShape.quadraticCurveTo(0.31, 0.1, 0.22, 0.18);
      hoodShape.quadraticCurveTo(0, 0.32, -0.22, 0.18);
      hoodShape.quadraticCurveTo(-0.31, 0.1, -0.25, -0.07);
      const hoodOpening = new THREE.Path();
      hoodOpening.moveTo(-0.16, -0.055);
      hoodOpening.quadraticCurveTo(-0.2, 0.08, 0, 0.22);
      hoodOpening.quadraticCurveTo(0.2, 0.08, 0.16, -0.055);
      hoodOpening.lineTo(-0.16, -0.055);
      hoodShape.holes.push(hoodOpening);
      const hoodGeo = new THREE.ShapeGeometry(hoodShape, 24);
      const hood = new THREE.Mesh(hoodGeo, trimMat);
      hood.position.set(0, 0.65, -0.16);
      bodyPivot.add(hood);
      const openingShape = new THREE.Shape();
      openingShape.moveTo(-0.155, -0.045);
      openingShape.quadraticCurveTo(-0.19, 0.08, 0, 0.225);
      openingShape.quadraticCurveTo(0.19, 0.08, 0.155, -0.045);
      openingShape.quadraticCurveTo(0, 0.005, -0.155, -0.045);
      const openingGeo = new THREE.ShapeGeometry(openingShape, 24);
      const openingMat = new THREE.MeshStandardMaterial({ color: '#17191C', roughness: 0.98, side: THREE.DoubleSide });
      const opening = new THREE.Mesh(openingGeo, openingMat);
      opening.position.set(0, 0.65, -0.145);
      bodyPivot.add(opening);
      disposables.push(hoodGeo, openingGeo, openingMat);
    }

    if (garment === 'polo' || garment === 'shirt' || garment === 'jacket') {
      const placketGeo = roundedPanel(0.055, 0.26, 0.014);
      const placket = new THREE.Mesh(placketGeo, trimMat);
      placket.position.set(0, 0.33, 0.268);
      bodyPivot.add(placket);
      disposables.push(placketGeo);
      const buttonMat = new THREE.MeshStandardMaterial({ color: color === 'black' ? '#D8D4C8' : '#403B33', roughness: 0.42 });
      for (let index = 0; index < 3; index++) {
        const button = new THREE.Mesh(new THREE.SphereGeometry(0.012, 12, 8), buttonMat);
        button.position.set(0, 0.42 - index * 0.075, 0.286);
        bodyPivot.add(button);
        disposables.push(button.geometry);
      }
      disposables.push(buttonMat);
    }

    if (def.printableZones.left_sleeve && def.printableZones.right_sleeve) {
      const isLong =
        garment === 'hoodie' ||
        garment === 'longsleeve' ||
        garment === 'shirt' ||
        garment === 'jacket';
      const lMat = makeMat(textures.left_sleeve, true);
      const rMat = makeMat(textures.right_sleeve, true);
      leftSleeveMesh = createTailoredSleeveMesh(-1, isLong, lMat, 'left_sleeve');
      rightSleeveMesh = createTailoredSleeveMesh(1, isLong, rMat, 'right_sleeve');
      bodyPivot.add(leftSleeveMesh, rightSleeveMesh);
      disposables.push(lMat, rMat, leftSleeveMesh.geometry, rightSleeveMesh.geometry);
    }
  }

  frontMesh.userData.printableSide = 'front';
  backMesh.userData.printableSide = 'back';

  const scale = SIZE_SCALE_FACTORS[size] ?? 1.0;
  bodyPivot.scale.setScalar(scale);

  return {
    group,
    bodyPivot,
    frontMesh,
    backMesh,
    leftSleeveMesh,
    rightSleeveMesh,
    dispose: () => {
      for (const item of disposables) {
        item.dispose();
      }
    },
  };
}
