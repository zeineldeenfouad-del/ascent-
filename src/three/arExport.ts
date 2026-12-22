/**
 * Turns the garment on the studio stage into a GLB that phones can place in a room.
 * The live scene can't be exported as it is: its fabric textures are raw pixel data the
 * exporter can't draw, its materials use effects AR viewers ignore, and it is sized for
 * the stage rather than in metres.
 */
import * as THREE from 'three';
import type { GarmentType } from '../types/studio';

/** Approximate real height, in metres, of garments that aren't an ordinary top. */
const HEIGHT_M: Partial<Record<GarmentType, number>> = {
  crop_top: 0.45,
  jeans: 1.04,
  straight_jeans: 1.04,
  skinny_jeans: 1.02,
  baggy_jeans: 1.06,
  chinos: 1.04,
  pant: 1.04,
  cargo_pants: 1.04,
  joggers: 1.0,
  sweatpants: 1.02,
  track_pants: 1.02,
  leggings: 0.95,
  sports_leggings: 0.95,
  shorts: 0.48,
  basketball_shorts: 0.54,
  sports_shorts: 0.44,
  athletic_shorts: 0.44,
  skirt: 0.55,
  dress: 1.0,
  sleep_shirt: 0.95,
  overcoat: 1.1,
  raincoat: 1.05,
  bathrobe: 1.15,
  sports_tracksuit: 1.65,
  pajama_set: 1.65,
  underwear: 0.26,
  boxers: 0.38,
  baseball_cap: 0.16,
  bucket_hat: 0.17,
  beanie: 0.24,
  socks: 0.4,
  scarf: 0.9,
  gloves: 0.25,
  backpack: 0.48,
  gym_bag: 0.3,
};
const TOP_HEIGHT_M = 0.74;

const MAX_TEXTURE_SIZE = 1024;

type SurfaceMaterial = THREE.Material &
  Partial<
    Pick<
      THREE.MeshStandardMaterial,
      'color' | 'map' | 'normalMap' | 'normalScale' | 'roughness' | 'roughnessMap' | 'metalness'
    >
  >;

/** Copies a raw-pixel texture onto a canvas; textures that can already be drawn are returned as is. */
function drawable(texture: THREE.Texture): THREE.Texture {
  if (!(texture instanceof THREE.DataTexture)) return texture;
  const { data, width, height } = texture.image as { data: Uint8Array; width: number; height: number };
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('This browser could not prepare the fabric texture.');
  ctx.putImageData(new ImageData(new Uint8ClampedArray(data), width, height), 0, 0);
  const copy = new THREE.CanvasTexture(canvas);
  copy.flipY = texture.flipY;
  copy.colorSpace = texture.colorSpace;
  copy.channel = texture.channel;
  copy.wrapS = texture.wrapS;
  copy.wrapT = texture.wrapT;
  copy.repeat.copy(texture.repeat);
  copy.offset.copy(texture.offset);
  copy.center.copy(texture.center);
  copy.rotation = texture.rotation;
  return copy;
}

/** Plain float copy of a mesh's geometry, placed where the mesh sits. Stored data may be packed. */
function placedGeometry(source: THREE.BufferGeometry, matrix: THREE.Matrix4): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv']) {
    const from = source.getAttribute(name);
    if (!from) continue;
    const size = name === 'uv' ? 2 : 3;
    const values = new Float32Array(from.count * size);
    for (let i = 0; i < from.count; i += 1) {
      for (let c = 0; c < size; c += 1) values[i * size + c] = from.getComponent(i, c);
    }
    geometry.setAttribute(name, new THREE.BufferAttribute(values, size));
  }
  if (source.index) geometry.setIndex(source.index.clone());
  geometry.applyMatrix4(matrix);
  return geometry;
}

/** Plain copy of the garment, in the coordinates it was modelled in and with ordinary materials. */
export function copyGarment(group: THREE.Group, garment: GarmentType): THREE.Group {
  const textures = new Map<THREE.Texture, THREE.Texture>();
  const materials = new Map<THREE.Material, THREE.MeshStandardMaterial>();
  const texture = (source: THREE.Texture | null | undefined): THREE.Texture | null => {
    if (!source) return null;
    let copy = textures.get(source);
    if (!copy) textures.set(source, (copy = drawable(source)));
    return copy;
  };
  const material = (source: SurfaceMaterial): THREE.MeshStandardMaterial => {
    let copy = materials.get(source);
    if (!copy) {
      copy = new THREE.MeshStandardMaterial({
        color: source.color ?? new THREE.Color('#FFFFFF'),
        map: texture(source.map),
        normalMap: texture(source.normalMap),
        // the roughness map only varies the sheen of prints, and doubles the size of the file
        roughness: source.roughnessMap ? 0.88 : (source.roughness ?? 1),
        metalness: source.metalness ?? 0,
        side: source.side,
      });
      if (source.normalScale) copy.normalScale.copy(source.normalScale);
      materials.set(source, copy);
    }
    return copy;
  };

  // Placement within the garment only; the breeze and drag tilt of the stage are left out.
  const matrixInGarment = (object: THREE.Object3D): THREE.Matrix4 => {
    const matrix = new THREE.Matrix4();
    for (let node: THREE.Object3D | null = object; node && node !== group; node = node.parent) {
      if (node.parent === group) continue; // the pivot that sways
      node.updateMatrix();
      matrix.premultiply(node.matrix);
    }
    return matrix;
  };

  const model = new THREE.Group();
  model.name = garment;
  group.traverseVisible((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const source = Array.isArray(object.material) ? object.material[0] : object.material;
    const mesh = new THREE.Mesh(placedGeometry(object.geometry, matrixInGarment(object)), material(source));
    mesh.userData.part = object.userData.part;
    model.add(mesh);
  });
  return model;
}

/** The garment as a stand-alone model: upright, life-size, resting on the floor. */
export function buildArModel(group: THREE.Group, garment: GarmentType): THREE.Group {
  const model = copyGarment(group, garment);
  const box = new THREE.Box3().setFromObject(model);
  if (box.isEmpty()) throw new Error('The garment has no shape to export.');
  const size = box.getSize(new THREE.Vector3());
  const centre = box.getCenter(new THREE.Vector3());
  const scale = (HEIGHT_M[garment] ?? TOP_HEIGHT_M) / size.y;
  const settle = new THREE.Matrix4()
    .makeScale(scale, scale, scale)
    .multiply(new THREE.Matrix4().makeTranslation(-centre.x, -box.min.y, -centre.z));
  model.children.forEach((mesh) => (mesh as THREE.Mesh).geometry.applyMatrix4(settle));
  return model;
}

export async function exportGarmentGlb(group: THREE.Group, garment: GarmentType): Promise<Blob> {
  const { GLTFExporter } = await import('three/examples/jsm/exporters/GLTFExporter.js');
  const model = buildArModel(group, garment);
  try {
    const glb = await new GLTFExporter().parseAsync(model, {
      binary: true,
      maxTextureSize: MAX_TEXTURE_SIZE,
    });
    return new Blob([glb as ArrayBuffer], { type: 'model/gltf-binary' });
  } finally {
    model.children.forEach((mesh) => (mesh as THREE.Mesh).geometry.dispose());
  }
}
