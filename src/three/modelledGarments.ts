/**
 * Every studio garment and accessory is modelled in Blender (scripts/blender/) rather than
 * generated in code. Each model's print zones arrive as named materials, which are swapped
 * here for the studio's live artwork materials.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { attachClothSwayShader, type ClothSwayUniforms } from './clothShader';
import type { BuiltGarment } from './garmentBuilder';
import type { GarmentType } from '../types/studio';

const MODELLED: readonly GarmentType[] = [
  'tshirt',
  'oversized_tshirt',
  'slim_tshirt',
  'crop_top',
  'polo',
  'tank_top',
  'football_jersey',
  'soccer_jersey',
  'basketball_jersey',
  'training_shirt',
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
  'skirt',
  'longsleeve',
  'compression_shirt',
  'sweatshirt',
  'sweater',
  'hoodie',
  'oversized_hoodie',
  'zip_hoodie',
  'fleece',
  'shirt',
  'dress_shirt',
  'flannel_shirt',
  'jacket',
  'varsity_jacket',
  'puffer_jacket',
  'cardigan',
  'denim_jacket',
  'leather_jacket',
  'bomber_jacket',
  'windbreaker',
  'blazer',
  'overcoat',
  'raincoat',
  'vest',
  'dress',
  'sleep_shirt',
  'bathrobe',
  'sports_tracksuit',
  'pajama_set',
  'underwear',
  'boxers',
  'baseball_cap',
  'bucket_hat',
  'beanie',
  'socks',
  'scarf',
  'gloves',
  'backpack',
  'gym_bag',
];

/** Dye of the sleeves where they differ from the body; artwork still prints on them. */
export function sleeveTone(garment: GarmentType, color: string, tone?: string): string | undefined {
  if (garment !== 'varsity_jacket') return tone;
  const dark = tone
    ? new THREE.Color(tone).getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace).l < 0.45
    : color === 'black';
  return dark ? '#ECE9DF' : '#181B22'; // the leather sleeves of a varsity jacket
}

const HOODED: readonly GarmentType[] = ['hoodie', 'oversized_hoodie', 'zip_hoodie', 'windbreaker'];
const DENIM: readonly GarmentType[] = ['jeans', 'straight_jeans', 'skinny_jeans', 'baggy_jeans'];
const SHORTS: readonly GarmentType[] = [
  'shorts',
  'basketball_shorts',
  'sports_shorts',
  'athletic_shorts',
];
const LONG_BOTTOMS: readonly GarmentType[] = [
  ...DENIM,
  'chinos',
  'pant',
  'cargo_pants',
  'joggers',
  'sweatpants',
  'track_pants',
  'leggings',
  'sports_leggings',
];

// models not built on the torso, each framed for its own camera distance and shadow plane
const FRAMING: Partial<Record<GarmentType, { scale: number; y: number }>> = {
  dress: { scale: 0.8, y: 0.2 },
  sleep_shirt: { scale: 0.76, y: 0.08 },
  bathrobe: { scale: 0.8, y: 0.16 },
  sports_tracksuit: { scale: 0.6, y: 0.52 },
  pajama_set: { scale: 0.6, y: 0.52 },
  underwear: { scale: 1.15, y: -0.04 },
  boxers: { scale: 1.1, y: 0.04 },
  baseball_cap: { scale: 0.95, y: -0.05 },
  bucket_hat: { scale: 0.85, y: -0.02 },
  beanie: { scale: 0.95, y: -0.04 },
  socks: { scale: 0.95, y: 0.04 },
  scarf: { scale: 0.86, y: 0 },
  gloves: { scale: 1.05, y: 0 },
  backpack: { scale: 1, y: -0.02 },
  gym_bag: { scale: 0.88, y: 0.1 },
};

/** Where each model sits on the stage, matching the camera framing of the studio. */
function placement(garment: GarmentType): { scale: number; y: number } {
  const framed = FRAMING[garment];
  if (framed) return framed;
  if (LONG_BOTTOMS.includes(garment)) return { scale: 0.83, y: 0.41 };
  if (SHORTS.includes(garment)) return { scale: 0.92, y: 0.2 };
  if (garment === 'skirt') return { scale: 1, y: 0.22 };
  // long coats are smaller and raised so the hem stays on the stage
  if (garment === 'overcoat') return { scale: 0.78, y: 0.17 };
  if (garment === 'raincoat') return { scale: 0.74, y: 0.05 };
  // the hood stands above the shoulders
  if (HOODED.includes(garment)) return { scale: 0.93, y: -0.08 };
  // the short cut is lowered so it sits in the middle of the stage
  return { scale: 1, y: garment === 'crop_top' ? -0.22 : -0.02 };
}

/** Garments trimmed in a colour that contrasts with the cloth. */
const CONTRAST_TRIM: readonly GarmentType[] = [
  'football_jersey',
  'soccer_jersey',
  'basketball_jersey',
  'training_shirt',
  'track_pants',
  'sports_leggings',
  'basketball_shorts',
  'sports_shorts',
  'athletic_shorts',
  'compression_shirt',
  'fleece',
  'jacket',
  'varsity_jacket',
  'sports_tracksuit',
  'underwear',
  'socks',
  'scarf',
  'gym_bag',
];

/** Sleeved items the catalogue only prints front and back. */
const PLAIN_SLEEVES: readonly GarmentType[] = ['sleep_shirt', 'bathrobe', 'sports_tracksuit', 'pajama_set'];

// every cut has these; sleeves, ribbing, stripes and hardware depend on the garment
const REQUIRED_PARTS = ['front', 'back', 'stitch', 'lining'] as const;

type Parts = Map<string, THREE.BufferGeometry>;

const assets = new Map<GarmentType, Parts>();
const pending = new Map<GarmentType, Promise<boolean>>();

export function isModelled(garment: GarmentType): boolean {
  return MODELLED.includes(garment);
}

export function isModelReady(garment: GarmentType): boolean {
  return assets.has(garment);
}

/** Loads a mesh once; resolves false if unavailable so the generated garment stays. */
export function loadModel(garment: GarmentType): Promise<boolean> {
  if (!isModelled(garment)) return Promise.resolve(false);
  let request = pending.get(garment);
  if (!request) {
    const url = `/models/${garment}.glb`;
    request = new GLTFLoader()
      .setMeshoptDecoder(MeshoptDecoder) // see scripts/compress-models.mjs
      .loadAsync(url)
      .then((gltf) => {
        const found: Parts = new Map();
        gltf.scene.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            found.set((obj.material as THREE.Material).name, obj.geometry);
          }
        });
        if (!REQUIRED_PARTS.every((part) => found.has(part))) {
          throw new Error(`${url} is missing one of: ${REQUIRED_PARTS.join(', ')}`);
        }
        assets.set(garment, found);
        return true;
      })
      .catch((error) => {
        console.warn(`Model for ${garment} unavailable, using the generated shape.`, error);
        pending.delete(garment);
        return false;
      });
    pending.set(garment, request);
  }
  return request;
}

export function buildModelledGarment(options: {
  garment: GarmentType;
  scale: number;
  clothHex: string;
  frontMaterial: THREE.Material;
  backMaterial: THREE.Material;
  leftSleeveMaterial: THREE.Material;
  rightSleeveMaterial: THREE.Material;
  normalMap: THREE.Texture;
  clothUniforms?: ClothSwayUniforms;
}): BuiltGarment | null {
  const parts = assets.get(options.garment);
  if (!parts) return null;

  const cloth = new THREE.Color(options.clothHex);
  const trimMaterials: THREE.Material[] = [];
  const trim = (color: THREE.Color, offset: number) => {
    const material = new THREE.MeshPhysicalMaterial({
      color,
      roughness: 0.92,
      normalMap: options.normalMap,
      envMapIntensity: 0.3,
      polygonOffset: true,
      polygonOffsetFactor: offset,
      polygonOffsetUnits: offset,
    });
    if (options.clothUniforms) attachClothSwayShader(material, options.clothUniforms);
    trimMaterials.push(material);
    return material;
  };

  const hsl = { h: 0, s: 0, l: 0 };
  const isDark = cloth.getHSL(hsl, THREE.SRGBColorSpace).l < 0.45;
  const accent = CONTRAST_TRIM.includes(options.garment)
    ? new THREE.Color(isDark ? '#E9E9EE' : '#1B2136')
    : cloth.clone().lerp(new THREE.Color('#808080'), 0.45);

  const group = new THREE.Group();
  const torsoRigPivot = new THREE.Group();
  group.add(torsoRigPivot);

  // the shadow pass has to sway with the cloth, or the moving surface shades itself in patches
  const depth = new THREE.MeshDepthMaterial();
  if (options.clothUniforms) attachClothSwayShader(depth, options.clothUniforms);
  trimMaterials.push(depth);

  const add = (part: string, material: THREE.Material, side?: string): THREE.Mesh[] => {
    const geometry = parts.get(part);
    if (!geometry) return [];
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.customDepthMaterial = depth;
    mesh.userData.part = part;
    if (side) mesh.userData.printableSide = side;
    torsoRigPivot.add(mesh);
    return [mesh];
  };

  const frontPrintMeshes = add('front', options.frontMaterial, 'front');
  const backPrintMeshes = add('back', options.backMaterial, 'back');
  const plainSleeves = PLAIN_SLEEVES.includes(options.garment);
  const sleeve = (part: string, material: THREE.Material, side: string) =>
    add(part, material, plainSleeves ? undefined : side);
  const leftSleevePrintMeshes = sleeve('sleeve_left', options.leftSleeveMaterial, 'left_sleeve');
  const rightSleevePrintMeshes = sleeve('sleeve_right', options.rightSleeveMaterial, 'right_sleeve');
  // cloth outside the artwork window, and pockets cut from it, wear the same dye
  add('front_rest', options.frontMaterial);
  add('back_rest', options.backMaterial);
  add('collar', trim(cloth.clone(), -3));
  add(
    'stitch',
    trim(
      DENIM.includes(options.garment)
        ? new THREE.Color('#B8863B') // contrast saddle stitching
        : cloth.clone().lerp(new THREE.Color('#808080'), 0.16),
      -3,
    ),
  );
  add('lining', trim(cloth.clone().multiplyScalar(0.72), 0));
  add('accent', trim(accent, -4));
  const hardware = new THREE.MeshStandardMaterial({
    color: DENIM.includes(options.garment) ? '#B07A45' : '#C9CCD3',
    metalness: 0.85,
    roughness: 0.35,
  });
  trimMaterials.push(hardware);
  add('metal', hardware);

  const { scale, y } = placement(options.garment);
  group.scale.setScalar(options.scale * scale);
  group.position.y = y;

  return {
    group,
    torsoRigPivot,
    frontPrintMeshes,
    backPrintMeshes,
    leftSleevePrintMeshes,
    rightSleevePrintMeshes,
    // geometry is cached and shared between rebuilds; only the materials are ours
    dispose: () => trimMaterials.forEach((material) => material.dispose()),
  };
}
