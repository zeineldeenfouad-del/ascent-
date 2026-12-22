/**
 * Dresses the person in a camera picture: bends the studio's 3D garment to the body landmarks
 * MediaPipe finds and draws it on a transparent canvas laid over the picture.
 *
 * Every torso garment is modelled on the same body, so one set of joints fits them all:
 * shoulders near y 0.55, hem near -0.9. Bottoms have their own frame with the waist at 0.47.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { GarmentType } from '../types/studio';

export interface Landmark {
  x: number;
  y: number;
  z?: number;
  visibility?: number;
}

type Kind = 'top' | 'bottom' | 'skirt' | 'set' | 'hat' | 'scarf';

const HATS: readonly GarmentType[] = ['baseball_cap', 'bucket_hat', 'beanie'];
const SETS: readonly GarmentType[] = ['sports_tracksuit', 'pajama_set'];
const BOTTOMS: readonly GarmentType[] = [
  'jeans',
  'straight_jeans',
  'skinny_jeans',
  'baggy_jeans',
  'chinos',
  'pant',
  'cargo_pants',
  'joggers',
  'sweatpants',
  'track_pants',
  'leggings',
  'sports_leggings',
  'shorts',
  'basketball_shorts',
  'sports_shorts',
  'athletic_shorts',
  'underwear',
  'boxers',
];
/** Held or worn where the camera can't follow them. */
const UNSUPPORTED: readonly GarmentType[] = ['socks', 'gloves', 'backpack', 'gym_bag'];

export function canWearInAr(garment: GarmentType): boolean {
  return !UNSUPPORTED.includes(garment);
}

function kindOf(garment: GarmentType): Kind {
  if (HATS.includes(garment)) return 'hat';
  if (SETS.includes(garment)) return 'set';
  if (BOTTOMS.includes(garment)) return 'bottom';
  if (garment === 'skirt') return 'skirt';
  return garment === 'scarf' ? 'scarf' : 'top';
}

/** What the wearer has to show the camera. */
export function framingHint(garment: GarmentType): string {
  const kind = kindOf(garment);
  if (kind === 'hat') return 'Keep your whole head in the picture.';
  if (kind === 'top' || kind === 'scarf') return 'Step back until your shoulders and waist are in the picture.';
  return 'Step back until your whole body is in the picture.';
}

// Joints of the body the garments were modelled on. "Left" is the left of the picture.
const SHOULDER_X = 0.4;
const SHOULDER_Y = 0.55;
const HIP_Y = -0.62;
const LEG_HIP = new THREE.Vector3(0.22, 0.05, 0);
const LEG_KNEE_Y = -0.74;
const LEG_ANKLE_Y = -1.5;
/** Two-piece sets are one model: the trousers hang this far below their own frame. */
const SET_DROP = -1.22;
const UPPER_ARM = 0.68;
const FOREARM = 0.6;

const BONES = [
  'torso',
  'pelvis',
  'upperArmLeft',
  'forearmLeft',
  'upperArmRight',
  'forearmRight',
  'thighLeft',
  'shinLeft',
  'thighRight',
  'shinRight',
] as const;
type BoneName = (typeof BONES)[number];
const boneIndex = (name: BoneName) => BONES.indexOf(name);

export type BonePose = Record<BoneName, THREE.Matrix4>;

/** Rest position of a sleeve: where it leaves the shoulder and which way it points. */
export interface ArmRest {
  origin: THREE.Vector3;
  direction: THREE.Vector3;
}
export type ArmRests = { left: ArmRest; right: ArmRest };

const DEFAULT_ARMS: ArmRests = {
  left: { origin: new THREE.Vector3(-0.47, 0.5, 0), direction: new THREE.Vector3(-0.24, -0.97, 0).normalize() },
  right: { origin: new THREE.Vector3(0.47, 0.5, 0), direction: new THREE.Vector3(0.24, -0.97, 0).normalize() },
};

const smoothstep = (from: number, to: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/* ------------------------------------------------------------------ pose */

/**
 * Landmarks in pixels of the mirrored picture: x to the right, y up, z towards the viewer.
 * Mirroring puts the wearer's left side on the left of the picture.
 */
function toPicture(landmarks: Landmark[], width: number, height: number): THREE.Vector3[] {
  return landmarks.map((l) => new THREE.Vector3((0.5 - l.x) * width, (0.5 - l.y) * height, -(l.z ?? 0) * width));
}

/** Moves `rest` onto `target`, stretching by `along` in the rest direction and `across` around it. */
function segment(
  rest: THREE.Vector3,
  direction: THREE.Vector3,
  target: THREE.Vector3,
  rotation: THREE.Quaternion,
  along: number,
  across: number,
): THREE.Matrix4 {
  const { x, y, z } = direction;
  const k = along - across;
  const stretch = new THREE.Matrix4().set(
    across + k * x * x, k * x * y, k * x * z, 0,
    k * x * y, across + k * y * y, k * y * z, 0,
    k * x * z, k * y * z, across + k * z * z, 0,
    0, 0, 0, 1,
  );
  return new THREE.Matrix4()
    .makeTranslation(target)
    .multiply(new THREE.Matrix4().makeRotationFromQuaternion(rotation))
    .multiply(stretch)
    .multiply(new THREE.Matrix4().makeTranslation(-rest.x, -rest.y, -rest.z));
}

/** Two bones, such as a thigh and a shin, reaching from `start` through `middle` to `end`. */
function limb(options: {
  rest: [THREE.Vector3, THREE.Vector3, THREE.Vector3];
  start: THREE.Vector3;
  middle: THREE.Vector3 | null;
  end: THREE.Vector3 | null;
  body: THREE.Quaternion;
  scale: number;
}): [THREE.Matrix4, THREE.Matrix4] {
  const { rest, start, body, scale } = options;
  const bones: THREE.Matrix4[] = [];
  let from = start;
  let turn = body;
  [options.middle, options.end].forEach((goal, i) => {
    const axis = rest[i + 1].clone().sub(rest[i]);
    const restLength = axis.length();
    axis.normalize();
    let along = scale;
    if (goal) {
      const aim = goal.clone().sub(from);
      along = clamp(aim.length() / restLength, scale * 0.6, scale * 1.45);
      const resting = axis.clone().applyQuaternion(body);
      if (aim.lengthSq() > 1) {
        turn = new THREE.Quaternion().setFromUnitVectors(resting, aim.normalize()).multiply(body);
      }
    }
    bones.push(segment(rest[i], axis, from, turn, along, scale));
    from = from.clone().add(axis.clone().applyQuaternion(turn).multiplyScalar(along * restLength));
  });
  return [bones[0], bones[1]];
}

const NEEDED: Record<Kind, readonly number[]> = {
  hat: [7, 8],
  top: [11, 12],
  scarf: [11, 12],
  bottom: [23, 24],
  skirt: [23, 24],
  set: [11, 12, 23, 24],
};

/** How surely the parts of the body this garment sits on are seen, 0 to 1. */
export function trackingConfidence(landmarks: Landmark[], garment: GarmentType): number {
  return Math.min(...NEEDED[kindOf(garment)].map((i) => landmarks[i]?.visibility ?? 0));
}

/** Where each bone goes for one frame. `fit` widens or narrows the garment. */
export function solveBodyPose(
  landmarks: Landmark[],
  width: number,
  height: number,
  fit = 1,
  arms: ArmRests = DEFAULT_ARMS,
  garment: GarmentType = 'tshirt',
): BonePose {
  const p = toPicture(landmarks, width, height);
  const seen = (i: number) => (landmarks[i]?.visibility ?? 0) > 0.4;
  const shoulders = p[11].clone().add(p[12]).multiplyScalar(0.5);
  const across = p[12].clone().sub(p[11]);
  const shoulderScale = across.length() / (2 * SHOULDER_X);

  const hipsSeen = seen(23) && seen(24);
  const spine = hipsSeen
    ? shoulders.clone().sub(p[23].clone().add(p[24]).multiplyScalar(0.5))
    : new THREE.Vector3(-across.y, Math.abs(across.x), 0).normalize().multiplyScalar(shoulderScale * (SHOULDER_Y - HIP_Y));
  spine.z *= 0.3; // the lean towards the camera is mostly guesswork
  const spineScale = spine.length() / (SHOULDER_Y - HIP_Y);

  // seen from the side the shoulders say little about size, so the length of the body steps in
  const scale = Math.max(shoulderScale, spineScale * 0.82) * fit;
  const along = clamp(spineScale, scale * 0.85, scale * 1.2);

  const up = spine.clone().normalize();
  const right = across.clone().addScaledVector(up, -across.dot(up));
  if (right.lengthSq() < 1) right.set(1, 0, 0);
  right.normalize();
  const body = new THREE.Quaternion().setFromRotationMatrix(
    new THREE.Matrix4().makeBasis(right, up, right.clone().cross(up)),
  );

  const yAxis = new THREE.Vector3(0, 1, 0);
  const torso = segment(new THREE.Vector3(0, SHOULDER_Y, 0), yAxis, shoulders, body, along, scale);

  const hips = shoulders.clone().sub(spine);
  const drop = SETS.includes(garment) ? SET_DROP : 0;
  const pelvis = segment(new THREE.Vector3(0, LEG_HIP.y + drop, 0), yAxis, hips, body, scale, scale);

  const front = new THREE.Vector3(0, 0, 0.36).applyQuaternion(body).z * scale;
  const arm = (rest: ArmRest, shoulder: number, elbow: number, wrist: number) => {
    const joint = (length: number) => rest.origin.clone().addScaledVector(rest.direction, length);
    const reach = (i: number) => {
      if (!seen(i)) return null;
      const goal = p[i].clone();
      goal.z = goal.z * 0.6 + p[shoulder].z * 0.4;
      // a hand over the chest is in front of it, whatever the depth estimate says
      const inside = goal.x > Math.min(p[11].x, p[12].x) && goal.x < Math.max(p[11].x, p[12].x);
      if (i === wrist && inside && goal.y > hips.y) goal.z = Math.max(goal.z, shoulders.z + Math.abs(front));
      return goal;
    };
    return limb({
      rest: [rest.origin, joint(UPPER_ARM), joint(UPPER_ARM + FOREARM)],
      start: rest.origin.clone().applyMatrix4(torso),
      middle: reach(elbow),
      end: seen(elbow) ? reach(wrist) : null,
      body,
      scale,
    });
  };
  const leg = (side: 1 | -1, hip: number, knee: number, ankle: number) => {
    const at = (y: number) => new THREE.Vector3(side * LEG_HIP.x, y + drop, 0);
    const reach = (i: number) => {
      if (!seen(i)) return null;
      const goal = p[i].clone();
      goal.z *= 0.4;
      return goal;
    };
    const rest: [THREE.Vector3, THREE.Vector3, THREE.Vector3] = [at(LEG_HIP.y), at(LEG_KNEE_Y), at(LEG_ANKLE_Y)];
    const thighLength = seen(hip) && seen(knee) ? null : scale * 1.15;
    const start = rest[0].clone().applyMatrix4(pelvis);
    const down = up.clone().multiplyScalar(-1);
    const middle =
      thighLength === null
        ? reach(knee)
        : start.clone().addScaledVector(down, thighLength * (LEG_HIP.y - LEG_KNEE_Y));
    return limb({ rest, start, middle, end: thighLength === null ? reach(ankle) : null, body, scale });
  };

  const [upperArmLeft, forearmLeft] = arm(arms.left, 11, 13, 15);
  const [upperArmRight, forearmRight] = arm(arms.right, 12, 14, 16);
  const [thighLeft, shinLeft] = leg(-1, 23, 25, 27);
  const [thighRight, shinRight] = leg(1, 24, 26, 28);
  // the jacket of a set hangs over its trousers
  if (drop) [pelvis, thighLeft, shinLeft, thighRight, shinRight].forEach((bone) => (bone.elements[14] -= 0.2 * scale));
  return {
    torso,
    pelvis,
    upperArmLeft,
    forearmLeft,
    upperArmRight,
    forearmRight,
    thighLeft,
    shinLeft,
    thighRight,
    shinRight,
  };
}

/** How each hat sits: its width against the ears, and the height of its rim above the eyes. */
const HAT_FIT: Partial<Record<GarmentType, { width: number; rim: number; lift: number }>> = {
  baseball_cap: { width: 1.2, rim: -0.3, lift: 0.3 },
  bucket_hat: { width: 1.2, rim: -0.22, lift: 0.3 },
  beanie: { width: 1.2, rim: -0.45, lift: 0.16 },
};

export function solveHeadPose(
  landmarks: Landmark[],
  width: number,
  height: number,
  fit: number,
  garment: GarmentType,
): THREE.Matrix4 {
  const p = toPicture(landmarks, width, height);
  const across = p[8].clone().sub(p[7]);
  const ears = p[7].clone().add(p[8]).multiplyScalar(0.5);
  const eyes = p[2].clone().add(p[5]).multiplyScalar(0.5);
  const right = across.clone().normalize();
  const forward = eyes.clone().sub(ears);
  // the face points at the camera far more often than the depth estimate suggests
  forward.y *= 0.5;
  forward.z = Math.max(forward.z, across.length() * 0.35);
  forward.addScaledVector(right, -forward.dot(right)).normalize();
  const up = forward.clone().cross(right);
  const { width: ease, rim, lift } = HAT_FIT[garment] ?? HAT_FIT.beanie!;
  const scale = across.length() * ease * fit;
  const turn = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, forward));
  const seat = ears.clone();
  seat.y = eyes.y;
  seat.addScaledVector(up, across.length() * lift);
  return segment(new THREE.Vector3(0, rim, 0), new THREE.Vector3(0, 1, 0), seat, turn, scale, scale);
}

/* --------------------------------------------------------------- weights */

interface ClothPoint {
  point: THREE.Vector3;
  normal: THREE.Vector3;
  tag: number;
}

/** Finds the nearest of a cloud of points, for points no further than a cell away. */
class NearbyPoints {
  private cells = new Map<string, ClothPoint[]>();
  constructor(private size: number) {}
  private key = (x: number, y: number, z: number) => `${x},${y},${z}`;
  add(entry: ClothPoint) {
    const { point } = entry;
    const key = this.key(...(point.toArray().map((v) => Math.floor(v / this.size)) as [number, number, number]));
    const cell = this.cells.get(key);
    if (cell) cell.push(entry);
    else this.cells.set(key, [entry]);
  }
  /** Beyond a cell away the distance is infinite. With `normal`, cloth facing the other way counts as further off. */
  nearest(point: THREE.Vector3, normal?: THREE.Vector3): { distance: number; tag: number } {
    const [cx, cy, cz] = point.toArray().map((v) => Math.floor(v / this.size));
    let distance = Infinity;
    let tag = 0;
    for (let x = cx - 1; x <= cx + 1; x += 1) {
      for (let y = cy - 1; y <= cy + 1; y += 1) {
        for (let z = cz - 1; z <= cz + 1; z += 1) {
          for (const entry of this.cells.get(this.key(x, y, z)) ?? []) {
            const d =
              entry.point.distanceToSquared(point) + (normal ? 0.004 * (1 - entry.normal.dot(normal)) : 0);
            if (d < distance) {
              distance = d;
              tag = entry.tag;
            }
          }
        }
      }
    }
    return { distance: Math.sqrt(distance), tag };
  }
}

function pointsOf(mesh: THREE.Mesh, most: number, tag: number): ClothPoint[] {
  const position = mesh.geometry.getAttribute('position');
  const normal = mesh.geometry.getAttribute('normal');
  const step = Math.max(1, Math.floor(position.count / most));
  const points: ClothPoint[] = [];
  for (let i = 0; i < position.count; i += step) {
    points.push({
      point: new THREE.Vector3().fromBufferAttribute(position, i),
      normal: new THREE.Vector3().fromBufferAttribute(normal, i).normalize(),
      tag,
    });
  }
  return points;
}

/** For each vertex, the lowest and highest point of the connected piece it belongs to. */
function pieceHeights(mesh: THREE.Mesh): (i: number) => { low: number; high: number } {
  const position = mesh.geometry.getAttribute('position');
  const index = mesh.geometry.index!;
  const parent = Int32Array.from({ length: position.count }, (_, i) => i);
  const find = (i: number) => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]];
    return i;
  };
  const places = new Map<string, number>();
  for (let i = 0; i < position.count; i += 1) {
    const key = [position.getX(i), position.getY(i), position.getZ(i)].map((v) => Math.round(v * 2000)).join();
    const first = places.get(key);
    if (first === undefined) places.set(key, i);
    else parent[find(i)] = find(first);
  }
  for (let i = 0; i < index.count; i += 3) {
    const a = find(index.getX(i));
    parent[find(index.getX(i + 1))] = a;
    parent[find(index.getX(i + 2))] = a;
  }
  const heights = new Map<number, { low: number; high: number }>();
  for (let i = 0; i < position.count; i += 1) {
    const y = position.getY(i);
    const piece = heights.get(find(i));
    if (!piece) heights.set(find(i), { low: y, high: y });
    else {
      piece.low = Math.min(piece.low, y);
      piece.high = Math.max(piece.high, y);
    }
  }
  return (i) => heights.get(find(i))!;
}

/** Points along the edges where a mesh stops, taking vertices that share a place as one. */
function openEdge(mesh: THREE.Mesh): THREE.Vector3[] {
  const position = mesh.geometry.getAttribute('position');
  const index = mesh.geometry.index!;
  const places = new Map<string, number>();
  const placeOf = Array.from({ length: position.count }, (_, i) => {
    const key = [position.getX(i), position.getY(i), position.getZ(i)].map((v) => Math.round(v * 2000)).join();
    if (!places.has(key)) places.set(key, i);
    return places.get(key)!;
  });
  const uses = new Map<number, number>();
  for (let i = 0; i < index.count; i += 3) {
    const corners = [0, 1, 2].map((c) => placeOf[index.getX(i + c)]);
    corners.forEach((a, c) => {
      const b = corners[(c + 1) % 3];
      if (a === b) return;
      const edge = Math.min(a, b) * position.count + Math.max(a, b);
      uses.set(edge, (uses.get(edge) ?? 0) + 1);
    });
  }
  const ends = new Set<number>();
  uses.forEach((count, edge) => {
    if (count === 1) ends.add(edge % position.count).add(Math.floor(edge / position.count));
  });
  return [...ends].map((i) => new THREE.Vector3().fromBufferAttribute(position, i));
}

/** Normals of the lining, turned if need be to face the way the cloth around it does. */
function liningNormal(mesh: THREE.Mesh, cloth: NearbyPoints): (i: number) => THREE.Vector3 {
  const normals = mesh.geometry.getAttribute('normal');
  const read = (i: number) => new THREE.Vector3().fromBufferAttribute(normals, i).normalize();
  const step = Math.max(1, Math.floor(normals.count / 300));
  const vertex = new THREE.Vector3();
  let same = 0;
  for (let i = 0; i < normals.count; i += step) {
    vertex.fromBufferAttribute(mesh.geometry.getAttribute('position'), i);
    const normal = read(i);
    const flipped = normal.clone().negate();
    same += Math.sign(cloth.nearest(vertex, flipped).distance - cloth.nearest(vertex, normal).distance) || 0;
  }
  return same >= 0 ? read : (i) => read(i).negate();
}

/** Ties every vertex to the bones it follows. Returns how the sleeves point at rest. */
export function rigGarment(model: THREE.Group, garment: GarmentType): ArmRests {
  const kind = kindOf(garment);
  const meshes = model.children as THREE.Mesh[];
  const part = (mesh: THREE.Mesh) => String(mesh.userData.part ?? '');
  const isSleeve = (mesh: THREE.Mesh) => part(mesh).startsWith('sleeve_');
  const isBody = (mesh: THREE.Mesh) => /^(front|back)/.test(part(mesh));

  const isTrousers = (mesh: THREE.Mesh) => kind === 'set' && part(mesh).endsWith('_rest');
  const [TORSO, SLEEVE, TROUSERS] = [0, 1, 2];

  // Ribbing, stitching and lining run through body and sleeves alike, so each of their
  // vertices goes with whichever cloth is closest.
  const cloth = new NearbyPoints(0.09);
  const seams = new NearbyPoints(0.3);
  const arms: ArmRests = { ...DEFAULT_ARMS };
  const sleeves = meshes.filter(isSleeve);
  if (sleeves.length) {
    const sleevePoints = sleeves.flatMap((mesh) => pointsOf(mesh, 1500, SLEEVE));
    sleevePoints.forEach((entry) => cloth.add(entry));
    const bodyCloth = new NearbyPoints(0.05);
    meshes.filter(isBody).forEach((mesh) =>
      pointsOf(mesh, 5000, isTrousers(mesh) ? TROUSERS : TORSO).forEach((entry) => {
        cloth.add(entry);
        bodyCloth.add(entry);
      }),
    );
    // a sleeve has two open edges: the cuff, and the armhole sewn to the body
    sleeves
      .flatMap(openEdge)
      .filter((point) => bodyCloth.nearest(point).distance < 0.045)
      .forEach((point) => seams.add({ point, normal: point, tag: SLEEVE }));
    for (const side of ['left', 'right'] as const) {
      const sign = side === 'left' ? -1 : 1;
      const points = sleevePoints.map((entry) => entry.point).filter((point) => point.x * sign > 0);
      if (!points.length) continue;
      const lowest = Math.min(...points.map((point) => point.y));
      const cuff = points.filter((point) => point.y < lowest + 0.12);
      const end = cuff.reduce((sum, point) => sum.add(point), new THREE.Vector3()).divideScalar(cuff.length);
      const origin = DEFAULT_ARMS[side].origin.clone();
      end.z = 0;
      arms[side] = { origin, direction: end.sub(origin).normalize() };
    }
  }

  const vertex = new THREE.Vector3();
  for (const mesh of meshes) {
    const position = mesh.geometry.getAttribute('position');
    const indices = new Uint8Array(position.count * 4);
    const weights = new Float32Array(position.count * 4);
    // the lining faces inwards, which tells the sleeve's from the body's where they touch
    const inward = part(mesh) === 'lining' ? liningNormal(mesh, cloth) : null;
    const heights = kind === 'set' && !isBody(mesh) && !isSleeve(mesh) ? pieceHeights(mesh) : null;
    const clothAt = (i: number) => {
      if (!sleeves.length) return TORSO;
      if (isSleeve(mesh)) return SLEEVE;
      if (isBody(mesh)) return isTrousers(mesh) ? TROUSERS : TORSO;
      if (heights) {
        // the waistband sits inside the jacket, whose hem is at -0.9
        const { low, high } = heights(i);
        if (low < -1 || (low > -0.84 && high < -0.7)) return TROUSERS;
      }
      return cloth.nearest(vertex, inward?.(i)).tag === SLEEVE ? SLEEVE : TORSO;
    };
    for (let i = 0; i < position.count; i += 1) {
      vertex.fromBufferAttribute(position, i);
      let slot = i * 4;
      const tie = (bone: BoneName, weight: number) => {
        if (weight <= 0) return;
        indices[slot] = boneIndex(bone);
        weights[slot] = weight;
        slot += 1;
      };
      const right = vertex.x > 0;
      const piece = Math.abs(vertex.x) > 0.35 || kind === 'set' ? clothAt(i) : TORSO;

      if (kind === 'skirt') {
        tie('pelvis', 1);
      } else if (kind === 'bottom' || piece === TROUSERS) {
        const y = vertex.y - (kind === 'set' ? SET_DROP : 0);
        const legs = 1 - smoothstep(-0.35, 0.12, y);
        const shin = 1 - smoothstep(LEG_KNEE_Y - 0.14, LEG_KNEE_Y + 0.14, y);
        const toRight = y > -0.3 ? smoothstep(-0.09, 0.09, vertex.x) : Number(right);
        tie('pelvis', 1 - legs);
        if (shin > 0) {
          tie(right ? 'thighRight' : 'thighLeft', legs * (1 - shin));
          tie(right ? 'shinRight' : 'shinLeft', legs * shin);
        } else {
          tie('thighRight', legs * toRight);
          tie('thighLeft', legs * (1 - toRight));
        }
      } else if (piece === SLEEVE) {
        const rest = right ? arms.right : arms.left;
        const reach = vertex.clone().sub(rest.origin).dot(rest.direction);
        const free = smoothstep(0, 0.2, seams.nearest(vertex).distance);
        const fore = smoothstep(UPPER_ARM - 0.13, UPPER_ARM + 0.13, reach);
        tie('torso', 1 - free);
        tie(right ? 'upperArmRight' : 'upperArmLeft', free * (1 - fore));
        tie(right ? 'forearmRight' : 'forearmLeft', free * fore);
      } else {
        tie('torso', 1);
      }
    }
    mesh.geometry.setAttribute('skinIndex', new THREE.BufferAttribute(indices, 4));
    mesh.geometry.setAttribute('skinWeight', new THREE.BufferAttribute(weights, 4));
  }
  return arms;
}

/* -------------------------------------------------------------- renderer */

/** Unseen stand-ins for a bare forearm and hand, which hide the cloth they are held in front of. */
function armShape(): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.1, 0.8, 6, 12),
    new THREE.MeshBasicMaterial({ colorWrite: false }),
  );
  mesh.renderOrder = -1;
  mesh.frustumCulled = false;
  return mesh;
}

/** Unseen shapes standing in for the body, so cloth behind the neck or head stays hidden. */
function bodyShapes(garment: GarmentType): THREE.Mesh {
  const kind = kindOf(garment);
  let geometry: THREE.BufferGeometry;
  if (kind === 'hat') {
    geometry = new THREE.SphereGeometry(0.46, 24, 16).scale(1, 1.4, 1.05).translate(0, -0.35, 0);
  } else if (kind === 'bottom' || kind === 'skirt') {
    geometry = new THREE.PlaneGeometry(1, 0.8).translate(0, 0.72, 0);
  } else {
    const hooded = /hoodie|windbreaker|raincoat|scarf/.test(garment);
    const neck = new THREE.CylinderGeometry(1, 1, 1, 24)
      .scale(hooded ? 0.17 : 0.22, 1, 0.09)
      .translate(0, 1, -0.02);
    // seen through the armhole of a sleeveless garment
    const shoulders = [-0.36, 0.36].map((x) => new THREE.CapsuleGeometry(0.11, 0.2, 6, 12).translate(x, 0.34, 0));
    geometry = mergeGeometries([neck, ...shoulders])!;
  }
  const material = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = -1;
  mesh.matrixAutoUpdate = false;
  mesh.frustumCulled = false;
  return mesh;
}

const LOST_AFTER_MS = 600;

export class BodyArRenderer {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -8000, 8000);
  private bones = BONES.map(() => new THREE.Bone());
  private root = new THREE.Group();
  private body: THREE.Mesh;
  private arms: ArmRests;
  private bareArms: THREE.Mesh[] = [];
  private longSleeves = false;
  private smooth: Landmark[] | null = null;
  private lastSeen = 0;
  private lastTime = 0;
  private width = 0;
  private height = 0;

  constructor(
    canvas: HTMLCanvasElement,
    private model: THREE.Group,
    private garment: GarmentType,
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    this.renderer.setClearColor(0x000000, 0);
    this.scene.add(new THREE.HemisphereLight('#FFFFFF', '#8A8580', 2.1));
    const key = new THREE.DirectionalLight('#FFFFFF', 1.9);
    key.position.set(-0.5, 0.9, 1);
    this.scene.add(key);

    this.body = bodyShapes(garment);
    this.scene.add(this.root, this.body);
    this.root.matrixAutoUpdate = false;

    const hat = kindOf(garment) === 'hat';
    this.arms = hat ? DEFAULT_ARMS : rigGarment(model, garment);
    if (!hat) {
      this.bareArms = [0, 1, 2, 3].map(armShape);
      this.scene.add(...this.bareArms);
      this.longSleeves = (model.children as THREE.Mesh[]).some((mesh) => {
        if (!String(mesh.userData.part).startsWith('sleeve_')) return false;
        mesh.geometry.computeBoundingBox();
        return mesh.geometry.boundingBox!.min.y < -0.4;
      });
    }
    // bones are placed directly in the picture, so their inverse rest pose is the identity
    const skeleton = new THREE.Skeleton(this.bones, this.bones.map(() => new THREE.Matrix4()));
    for (const source of model.children as THREE.Mesh[]) {
      let mesh: THREE.Mesh;
      if (hat) {
        mesh = new THREE.Mesh(source.geometry, source.material);
      } else {
        const skinned = new THREE.SkinnedMesh(source.geometry, source.material);
        skinned.bind(skeleton, new THREE.Matrix4());
        mesh = skinned;
      }
      mesh.frustumCulled = false;
      this.root.add(mesh);
    }
    this.root.visible = false;
  }

  /** Moves the garment to the body in this frame. Returns whether the body is being followed. */
  update(landmarks: Landmark[] | undefined, width: number, height: number, now: number, fit: number): boolean {
    if (width !== this.width || height !== this.height) {
      this.width = width;
      this.height = height;
      this.renderer.setSize(width, height, false);
      Object.assign(this.camera, { left: -width / 2, right: width / 2, top: height / 2, bottom: -height / 2 });
      this.camera.updateProjectionMatrix();
      this.smooth = null;
    }

    if (landmarks && trackingConfidence(landmarks, this.garment) >= 0.5) {
      if (now - this.lastSeen > LOST_AFTER_MS) this.smooth = null;
      this.lastSeen = now;
      this.follow(landmarks, now);
      this.place(fit);
      this.root.visible = true;
    } else if (now - this.lastSeen > LOST_AFTER_MS) {
      this.root.visible = false;
    }
    this.lastTime = now;
    this.renderer.render(this.scene, this.camera);
    return this.root.visible;
  }

  /** Steadies the landmarks: still points hardly move, quick ones are followed at once. */
  private follow(landmarks: Landmark[], now: number) {
    const elapsed = clamp((now - this.lastTime) / 33, 0.5, 4);
    if (!this.smooth) {
      this.smooth = landmarks.map((l) => ({ ...l }));
      return;
    }
    this.smooth.forEach((old, i) => {
      const next = landmarks[i];
      const moved = Math.hypot(next.x - old.x, next.y - old.y);
      const pull = 1 - (1 - clamp(0.18 + moved * 14, 0, 0.85)) ** elapsed;
      const slow = 1 - 0.86 ** elapsed;
      old.x += (next.x - old.x) * pull;
      old.y += (next.y - old.y) * pull;
      old.z = (old.z ?? 0) + ((next.z ?? 0) - (old.z ?? 0)) * slow;
      old.visibility = (old.visibility ?? 0) + ((next.visibility ?? 0) - (old.visibility ?? 0)) * slow;
    });
  }

  private place(fit: number) {
    const landmarks = this.smooth!;
    const kind = kindOf(this.garment);
    if (kind === 'hat') {
      this.root.matrix.copy(solveHeadPose(landmarks, this.width, this.height, fit, this.garment));
      this.root.matrixWorldNeedsUpdate = true;
      this.body.matrix.copy(this.root.matrix);
    } else {
      const pose = solveBodyPose(landmarks, this.width, this.height, fit, this.arms, this.garment);
      BONES.forEach((name, i) => this.bones[i].matrixWorld.copy(pose[name]));
      this.body.matrix.copy(kind === 'bottom' || kind === 'skirt' ? pose.pelvis : pose.torso);
      this.placeArms(pose.torso);
    }
    this.body.matrixWorldNeedsUpdate = true;
  }

  private placeArms(torso: THREE.Matrix4) {
    const landmarks = this.smooth!;
    const points = toPicture(landmarks, this.width, this.height);
    const scale = new THREE.Vector3().setFromMatrixColumn(torso, 0).length();
    const front = new THREE.Vector3(0, 0, 0.4).applyMatrix4(torso).z;
    const [low, high] = [Math.min(points[11].x, points[12].x), Math.max(points[11].x, points[12].x)];
    [
      [13, 15],
      [15, 19],
      [14, 16],
      [16, 20],
    ].forEach(([from, to], i) => {
      const mesh = this.bareArms[i];
      const wrist = i < 2 ? 15 : 16;
      const crossing = points[wrist].x > low && points[wrist].x < high;
      const covered = this.longSleeves && to === wrist;
      mesh.visible = crossing && !covered && (landmarks[wrist].visibility ?? 0) > 0.6;
      if (!mesh.visible) return;
      const [a, b] = [points[from].clone().setZ(front), points[to].clone().setZ(front)];
      const reach = b.clone().sub(a);
      mesh.position.copy(a).add(b).multiplyScalar(0.5);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), reach.clone().normalize());
      // landmarks stop at the knuckles; the rounded end reaches the fingers
      mesh.scale.set(scale, Math.max(reach.length() * 1.15, scale * 0.2), scale);
    });
  }

  dispose() {
    for (const mesh of [...(this.model.children as THREE.Mesh[]), this.body, ...this.bareArms]) {
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    }
    this.renderer.dispose();
  }
}
