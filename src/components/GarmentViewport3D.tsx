import {
  Component,
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
  type ErrorInfo,
  type MutableRefObject,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { ClothProductThumbnail } from './ClothProductThumbnail';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import {
  Environment,
  Lightformer,
  OrbitControls,
} from '@react-three/drei';
import { Eraser, Minus, Plus, RotateCw, Trash2 } from 'lucide-react';
import {
  getFabricStiffness,
  useClothPhysics,
  type ClothPhysicsController,
} from '../hooks/useClothPhysics';
import {
  isJerseyOnlyGarment,
  type DesignSide,
  type GarmentColor,
  type GarmentSize,
  type GarmentType,
  type InteractionMode,
  type PlacedDesign,
  type StageLightingMood,
  type WindMode,
} from '../types/studio';
import { isKitTextKind } from '../lib/pricing';
import { getPrintTechnique, type PrintTechniqueId } from '../lib/printTechniques';
import {
  attachClothSwayShader,
  createClothSwayUniforms,
} from '../three/clothShader';
import {
  createBrushedMetalNormalTexture,
  createContactShadowTexture,
  createCottonNormalTexture,
  createDenimTwillNormalTexture,
  createFleeceNormalTexture,
  createLeatherNormalTexture,
  createPiqueNormalTexture,
  createPoplinNormalTexture,
  createRibKnitNormalTexture,
  createRipstopNormalTexture,
  createWoolNormalTexture,
  hitTestLayerAtUv,
  SidePrintCanvas,
  type PrintSurfaceMode,
} from '../three/fabricTextures';
import { buildGarmentModel, type BuiltGarment } from '../three/garmentBuilder';
import { phrasesFor } from '../lib/uiPhrases';
import type { LocaleCode } from '../types/marketplace';
import { copyGarment, exportGarmentGlb } from '../three/arExport';
import { isModelReady, isModelled, loadModel, sleeveTone } from '../three/modelledGarments';

export type GarmentCameraPreset = DesignSide | 'collar';

export interface GarmentViewportHandle {
  focusSide: (side: DesignSide) => void;
  focusPreset: (preset: GarmentCameraPreset) => void;
  resetCamera: () => void;
  zoomIn: () => void;
  zoomOut: () => void;
  triggerShake: (strength?: number) => void;
  captureSnapshot: () => string | null;
  captureDualViews: () => { front: string | null; back: string | null };
  /** Object URL of a GLB of the garment as shown; the caller revokes it. Rejects on failure. */
  exportCustomizedGlb: () => Promise<string>;
  /** Copy of the garment as shown, for drawing it on a camera picture. Rejects on failure. */
  copyCustomizedGarment: () => Promise<THREE.Group>;
}

export type StageTheme = 'studio' | 'obsidian';

interface GarmentViewport3DProps {
  locale?: LocaleCode;
  garment: GarmentType;
  color: GarmentColor;
  size: GarmentSize;
  activeSide: DesignSide;
  layers: PlacedDesign[];
  selectedLayerId: string | null;
  fabricToneHex?: string;
  model3dUrl?: string;
  printTechnique?: PrintTechniqueId;
  interactionMode: InteractionMode;
  autoSpin: boolean;
  autoSpinSpeed?: number;
  readOnlyPreview?: boolean;
  showHandles?: boolean;
  stageTheme?: StageTheme;
  lightingMood?: StageLightingMood;
  windMode?: WindMode;
  clothPhysics?: ClothPhysicsController;
  onSelectLayer: (layerId: string | null) => void;
  onDesignMove: (layerId: string, x: number, y: number) => void;
  onDesignTransform?: (layerId: string, patch: Partial<PlacedDesign>) => void;
  onDeleteLayer?: (layerId: string) => void;
  onActiveSideAutoSelect?: (side: DesignSide) => void;
  onStageTap?: () => void;
}

interface SceneApi {
  focusSide: (side: DesignSide) => void;
  focusPreset: (preset: GarmentCameraPreset) => void;
  resetCamera: () => void;
  zoomIn: () => void;
  zoomOut: () => void;
  triggerShake: (strength?: number) => void;
  captureSnapshot: () => string | null;
  captureDualViews: () => { front: string | null; back: string | null };
  exportCustomizedGlb: () => Promise<string>;
  copyCustomizedGarment: () => Promise<THREE.Group>;
}

interface ProjectedFrameState {
  visible: boolean;
  layerId: string | null;
  cx: number;
  cy: number;
  nw: [number, number];
  ne: [number, number];
  se: [number, number];
  sw: [number, number];
  rotKnob: [number, number];
  topMid: [number, number];
  side: DesignSide;
}

interface HandleDomRefs {
  container: HTMLDivElement | null;
  svgPolygon: SVGPolygonElement | null;
  svgRotLine: SVGLineElement | null;
  nw: HTMLButtonElement | null;
  ne: HTMLButtonElement | null;
  se: HTMLButtonElement | null;
  sw: HTMLButtonElement | null;
  rotKnob: HTMLButtonElement | null;
  actionBar: HTMLDivElement | null;
}

interface UvTriangle {
  u0: number;
  v0: number;
  u1: number;
  v1: number;
  u2: number;
  v2: number;
  p0: THREE.Vector3;
  p1: THREE.Vector3;
  p2: THREE.Vector3;
  normal: THREE.Vector3;
}

interface CachedDesignAnchors {
  layerId: string;
  mesh: THREE.Mesh;
  side: DesignSide;
  center: THREE.Vector3;
  nw: THREE.Vector3;
  ne: THREE.Vector3;
  se: THREE.Vector3;
  sw: THREE.Vector3;
  normal: THREE.Vector3;
}

const _vec2 = new THREE.Vector2();
const _spherical = new THREE.Spherical();
const _offsetVec = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _projVec = new THREE.Vector3();
const _worldNorm = new THREE.Vector3();
const _camDir = new THREE.Vector3();
const _worldCenter = new THREE.Vector3();
const _mat3 = new THREE.Matrix3();
const _identityQuat = new THREE.Quaternion();

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

async function until(ready: () => boolean, timeoutMessage: string, timeoutMs = 15_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (!ready()) {
    if (Date.now() > deadline) throw new Error(timeoutMessage);
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

function isWebGLAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

interface ViewportErrorBoundaryProps {
  onError: () => void;
  children: ReactNode;
}

class ViewportErrorBoundary extends Component<
  ViewportErrorBoundaryProps,
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    this.props.onError();
  }

  render(): ReactNode {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

function isDenimGarment(garment: GarmentType): boolean {
  return (
    garment === 'jeans' ||
    garment === 'baggy_jeans' ||
    garment === 'skinny_jeans' ||
    garment === 'straight_jeans' ||
    garment === 'denim_jacket'
  );
}

function getSurfaceModeForGarment(garment: GarmentType): PrintSurfaceMode {
  if (garment === 'leather_jacket') return 'leather';
  if (
    garment === 'shirt' ||
    garment === 'dress_shirt' ||
    garment === 'flannel_shirt'
  ) {
    return 'poplin';
  }
  if (
    garment === 'polo' ||
    garment === 'football_jersey' ||
    garment === 'basketball_jersey' ||
    garment === 'training_shirt' ||
    garment === 'compression_shirt'
  ) {
    return 'pique';
  }
  if (garment === 'tank_top') {
    return 'knit_rib';
  }
  if (isDenimGarment(garment)) return 'denim';
  if (garment === 'cargo_pants' || garment === 'chinos') return 'twill_cargo';
  if (garment === 'skirt') {
    return 'poly_drape';
  }
  if (
    garment === 'jacket' ||
    garment === 'puffer_jacket' ||
    garment === 'bomber_jacket' ||
    garment === 'windbreaker' ||
    garment === 'vest' ||
    garment === 'track_pants' ||
    garment === 'sports_tracksuit' ||
    garment === 'athletic_shorts' ||
    garment === 'basketball_shorts' ||
    garment === 'backpack' ||
    garment === 'gym_bag'
  ) {
    return 'ripstop';
  }
  if (garment === 'varsity_jacket' || garment === 'blazer') {
    return 'wool';
  }
  if (
    garment === 'hoodie' ||
    garment === 'oversized_hoodie' ||
    garment === 'zip_hoodie' ||
    garment === 'sweatshirt' ||
    garment === 'fleece' ||
    garment === 'pant' ||
    garment === 'shorts' ||
    garment === 'joggers' ||
    garment === 'sweatpants'
  ) {
    return 'fleece';
  }
  return 'cotton';
}

function getCameraDistanceForGarment(
  garment: GarmentType,
  aspect = 1.4,
): number {
  let base = 3.35;
  switch (garment) {
    case 'backpack':
    case 'gym_bag':
      base = 3.15;
      break;
    case 'pant':
    case 'shorts':
    case 'basketball_shorts':
    case 'athletic_shorts':
    case 'jeans':
    case 'baggy_jeans':
    case 'skinny_jeans':
    case 'straight_jeans':
    case 'cargo_pants':
    case 'chinos':
    case 'joggers':
    case 'track_pants':
    case 'sweatpants':
    case 'skirt':
      base = 3.95;
      break;
    case 'sports_tracksuit':
      base = 4.35;
      break;
    default:
      base = 3.35;
      break;
  }
  if (aspect < 0.85) {
    return base / Math.max(0.64, aspect * 1.15);
  }
  return base;
}

function getShadowPlaneY(garment: GarmentType): number {
  if (garment === 'sports_tracksuit') {
    return -1.48;
  }
  if (garment === 'backpack' || garment === 'gym_bag') {
    return -0.96;
  }
  return -1.25;
}

function getOrbitTargetY(): number {
  return -0.04;
}

function getAzimuthForSide(side: DesignSide): number {
  switch (side) {
    case 'front':
      return 0;
    case 'back':
      return Math.PI;
    case 'left_sleeve':
      return -Math.PI * 0.5;
    case 'right_sleeve':
      return Math.PI * 0.5;
  }
}

function getCollarFocusPose(garment: GarmentType): {
  targetY: number;
  radius: number;
  polar: number;
  azimuth: number;
} {
  switch (garment) {
    case 'backpack':
    case 'gym_bag':
      return { targetY: 0.14, radius: 1.48, polar: Math.PI * 0.42, azimuth: 0.34 };
    case 'pant':
    case 'shorts':
    case 'basketball_shorts':
    case 'athletic_shorts':
    case 'jeans':
    case 'baggy_jeans':
    case 'skinny_jeans':
    case 'straight_jeans':
    case 'cargo_pants':
    case 'chinos':
    case 'joggers':
    case 'track_pants':
    case 'sweatpants':
    case 'skirt':
      return { targetY: 0.62, radius: 1.85, polar: Math.PI * 0.39, azimuth: 0.2 };
    case 'hoodie':
    case 'oversized_hoodie':
    case 'zip_hoodie':
    case 'sweatshirt':
    case 'jacket':
    case 'denim_jacket':
    case 'leather_jacket':
    case 'bomber_jacket':
    case 'windbreaker':
    case 'varsity_jacket':
    case 'puffer_jacket':
    case 'blazer':
    case 'vest':
    case 'fleece':
      return { targetY: 0.68, radius: 1.65, polar: Math.PI * 0.36, azimuth: 0.22 };
    default:
      return { targetY: 0.72, radius: 1.52, polar: Math.PI * 0.35, azimuth: 0.18 };
  }
}

function buildUvTriangles(mesh: THREE.Mesh): UvTriangle[] {
  const geo = mesh.geometry;
  const posAttr = geo.attributes.position;
  const uvAttr = geo.attributes.uv;
  if (!posAttr || !uvAttr) return [];

  const index = geo.getIndex();
  const tris: UvTriangle[] = [];
  const count = index ? index.count : posAttr.count;
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();

  for (let i = 0; i < count; i += 3) {
    const a = index ? index.getX(i) : i;
    const b = index ? index.getX(i + 1) : i + 1;
    const c = index ? index.getX(i + 2) : i + 2;

    const p0 = new THREE.Vector3().fromBufferAttribute(posAttr, a);
    const p1 = new THREE.Vector3().fromBufferAttribute(posAttr, b);
    const p2 = new THREE.Vector3().fromBufferAttribute(posAttr, c);

    e1.subVectors(p1, p0);
    e2.subVectors(p2, p0);
    const normal = new THREE.Vector3().crossVectors(e1, e2).normalize();

    tris.push({
      u0: uvAttr.getX(a),
      v0: uvAttr.getY(a),
      u1: uvAttr.getX(b),
      v1: uvAttr.getY(b),
      u2: uvAttr.getX(c),
      v2: uvAttr.getY(c),
      p0,
      p1,
      p2,
      normal,
    });
  }
  return tris;
}

function sampleMeshAtUv(
  tris: UvTriangle[],
  u: number,
  v: number,
  outPos: THREE.Vector3,
  outNorm?: THREE.Vector3,
): boolean {
  if (tris.length === 0) return false;

  let bestTri: UvTriangle | null = null;
  let bestDistSq = Infinity;
  let bestL0 = 0.33;
  let bestL1 = 0.33;
  let bestL2 = 0.34;

  for (let i = 0; i < tris.length; i++) {
    const t = tris[i];
    const det = (t.v1 - t.v2) * (t.u0 - t.u2) + (t.u2 - t.u1) * (t.v0 - t.v2);
    if (Math.abs(det) < 1e-8) continue;

    const l0 = ((t.v1 - t.v2) * (u - t.u2) + (t.u2 - t.u1) * (v - t.v2)) / det;
    const l1 = ((t.v2 - t.v0) * (u - t.u2) + (t.u0 - t.u2) * (v - t.v2)) / det;
    const l2 = 1 - l0 - l1;

    if (l0 >= -0.02 && l1 >= -0.02 && l2 >= -0.02) {
      outPos
        .set(0, 0, 0)
        .addScaledVector(t.p0, l0)
        .addScaledVector(t.p1, l1)
        .addScaledVector(t.p2, l2);
      if (outNorm) outNorm.copy(t.normal);
      return true;
    }

    const cu = (t.u0 + t.u1 + t.u2) / 3;
    const cv = (t.v0 + t.v1 + t.v2) / 3;
    const dSq = (cu - u) * (cu - u) + (cv - v) * (cv - v);
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestTri = t;
      bestL0 = Math.max(0, Math.min(1, l0));
      bestL1 = Math.max(0, Math.min(1, l1));
      bestL2 = 1 - bestL0 - bestL1;
    }
  }

  if (!bestTri) return false;
  outPos
    .set(0, 0, 0)
    .addScaledVector(bestTri.p0, bestL0)
    .addScaledVector(bestTri.p1, bestL1)
    .addScaledVector(bestTri.p2, bestL2);
  if (outNorm) outNorm.copy(bestTri.normal);
  return true;
}

function wrapDegrees(deg: number): number {
  let d = ((deg + 180) % 360 + 360) % 360 - 180;
  if (Math.abs(d) < 3) d = 0;
  else if (Math.abs(d - 90) < 3) d = 90;
  else if (Math.abs(d + 90) < 3) d = -90;
  else if (Math.abs(Math.abs(d) - 180) < 3) d = 180;
  return Math.round(d);
}

function disposeObjectTree(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry?.dispose();
      const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of materials) {
        if (!mat) continue;
        for (const value of Object.values(mat)) {
          if (value instanceof THREE.Texture) {
            value.dispose();
          }
        }
        mat.dispose();
      }
    }
  });
}

interface GarmentStageSceneProps extends GarmentViewport3DProps {
  isSoftwareGl: boolean;
  sceneApiRef: MutableRefObject<SceneApi | null>;
  handleDomRefs: MutableRefObject<HandleDomRefs>;
  projectedFrameRef: MutableRefObject<ProjectedFrameState>;
  controlsLockRef: MutableRefObject<(locked: boolean) => void>;
  onHoverChange: (hovering: boolean) => void;
  onGestureStatus: (status: string | null) => void;
}

function GarmentStageScene({
  garment,
  color,
  size,
  activeSide,
  layers,
  selectedLayerId,
  fabricToneHex,
  model3dUrl,
  printTechnique,
  interactionMode,
  autoSpin,
  autoSpinSpeed = 1.15,
  readOnlyPreview = false,
  showHandles = true,
  stageTheme = 'obsidian',
  lightingMood,
  windMode = 'breeze',
  clothPhysics,
  onSelectLayer,
  onDesignMove,
  onDesignTransform,
  onActiveSideAutoSelect,
  onStageTap,
  isSoftwareGl,
  sceneApiRef,
  handleDomRefs,
  projectedFrameRef,
  controlsLockRef,
  onHoverChange,
  onGestureStatus,
  onModelStatus,
}: GarmentStageSceneProps & {
  onModelStatus?: (status: 'idle' | 'loading' | 'loaded' | 'error') => void;
}) {
  const { camera, gl, scene, size: viewportSize, invalidate } = useThree();
  const controlsRef = useRef<ComponentRef<typeof OrbitControls> | null>(null);
  const clothPivotRef = useRef<THREE.Group | null>(null);
  const [builtGarment, setBuiltGarment] = useState<BuiltGarment | null>(null);
  const [customGltfRoot, setCustomGltfRoot] = useState<THREE.Group | null>(null);
  const builtRef = useRef<BuiltGarment | null>(null);
  // which garment builtRef holds, once built from its loaded model rather than the stand-in shape
  const builtModelRef = useRef<GarmentType | null>(null);

  // Rebuild once this garment's model has arrived
  const [, setLoadedModels] = useState(0);
  useEffect(() => {
    if (isModelled(garment)) void loadModel(garment).then(() => setLoadedModels((n) => n + 1));
  }, [garment]);
  const modelReady = isModelReady(garment);
  const prewarmedRef = useRef(false);
  const isDraggingGraphicRef = useRef(false);
  const isOrbitingRef = useRef(false);
  const uvCacheRef = useRef<
    Record<DesignSide, { mesh: THREE.Mesh; tris: UvTriangle[] } | null>
  >({
    front: null,
    back: null,
    left_sleeve: null,
    right_sleeve: null,
  });
  const anchorsRef = useRef<CachedDesignAnchors | null>(null);

  const resolvedMood: StageLightingMood =
    lightingMood ?? (stageTheme === 'studio' ? 'gallery_daylight' : 'obsidian_rim');

  const fallbackPhysics = useClothPhysics({
    garment,
    enabled: !clothPhysics,
    windMode,
  });
  const activePhysics = clothPhysics ?? fallbackPhysics;
  const activePhysicsRef = useRef(activePhysics);
  activePhysicsRef.current = activePhysics;

  const propsRef = useRef({
    garment,
    color,
    size,
    activeSide,
    layers,
    selectedLayerId,
    fabricToneHex,
    printTechnique,
    interactionMode,
    autoSpin,
    readOnlyPreview,
    showHandles,
    onSelectLayer,
    onDesignMove,
    onDesignTransform,
    onActiveSideAutoSelect,
    onStageTap,
  });
  propsRef.current = {
    garment,
    color,
    size,
    activeSide,
    layers,
    selectedLayerId,
    fabricToneHex,
    printTechnique,
    interactionMode,
    autoSpin,
    readOnlyPreview,
    showHandles,
    onSelectLayer,
    onDesignMove,
    onDesignTransform,
    onActiveSideAutoSelect,
    onStageTap,
  };

  useEffect(() => {
    controlsLockRef.current = (locked: boolean) => {
      if (controlsRef.current) {
        controlsRef.current.enabled = !locked;
      }
      if (locked) {
        camAnimRef.current.active = false;
      }
    };
  }, [controlsLockRef]);

  const stageResources = useMemo(() => {
    const maxAniso = gl.capabilities.getMaxAnisotropy();
    const cottonNormalMap = createCottonNormalTexture();
    const poplinNormalMap = createPoplinNormalTexture();
    const fleeceNormalMap = createFleeceNormalTexture();
    const ripstopNormalMap = createRipstopNormalTexture();
    const woolNormalMap = createWoolNormalTexture();
    const ribNormalMap = createRibKnitNormalTexture();
    const denimNormalMap = createDenimTwillNormalTexture();
    const piqueNormalMap = createPiqueNormalTexture();
    const leatherNormalMap = createLeatherNormalTexture();
    const metalNormalMap = createBrushedMetalNormalTexture();
    const groundShadowTex = createContactShadowTexture();
    const clothUniforms = createClothSwayUniforms();

    // Seamless curved photographic infinity cyclorama sweep geometry
    const cycPoints: THREE.Vector2[] = [];
    cycPoints.push(new THREE.Vector2(6.5, 0));
    cycPoints.push(new THREE.Vector2(1.2, 0));
    const coveSteps = 16;
    for (let i = 0; i <= coveSteps; i++) {
      const a = (i / coveSteps) * (Math.PI * 0.5);
      const z = -2.4 - Math.sin(a) * 3.1;
      const y = (1 - Math.cos(a)) * 3.1;
      cycPoints.push(new THREE.Vector2(-z, y));
    }
    cycPoints.push(new THREE.Vector2(5.5, 8.6));

    const cycWidth = 22;
    const cycSegs = 28;
    const cycCols = cycSegs + 1;
    const cycRows = cycPoints.length;
    const cycPos = new Float32Array(cycRows * cycCols * 3);
    const cycIdx: number[] = [];
    for (let r = 0; r < cycRows; r++) {
      const pt = cycPoints[r];
      const zPos = r <= 1 ? 6.5 - r * 7.7 : -pt.x;
      for (let c = 0; c < cycCols; c++) {
        const u = c / cycSegs - 0.5;
        const x = u * cycWidth;
        const backCurveZ = r > 1 ? Math.pow(Math.abs(u) * 2, 2) * 2.2 : 0;
        const vIdx = r * cycCols + c;
        cycPos[vIdx * 3] = x;
        cycPos[vIdx * 3 + 1] = pt.y;
        cycPos[vIdx * 3 + 2] = zPos + backCurveZ;
      }
    }
    for (let r = 0; r < cycRows - 1; r++) {
      for (let c = 0; c < cycCols - 1; c++) {
        const a = r * cycCols + c;
        const b = a + 1;
        const d = (r + 1) * cycCols + c;
        const e = d + 1;
        cycIdx.push(a, d, b, b, d, e);
      }
    }
    const cycloramaGeo = new THREE.BufferGeometry();
    cycloramaGeo.setAttribute('position', new THREE.BufferAttribute(cycPos, 3));
    cycloramaGeo.setIndex(cycIdx);
    cycloramaGeo.computeVertexNormals();

    const frontCanvas = new SidePrintCanvas(maxAniso, () => invalidate());
    const backCanvas = new SidePrintCanvas(maxAniso, () => invalidate());
    const leftSleeveCanvas = new SidePrintCanvas(maxAniso, () => invalidate());
    const rightSleeveCanvas = new SidePrintCanvas(maxAniso, () => invalidate());

    const createPrintMaterial = (canvas: SidePrintCanvas) => {
      const mat = new THREE.MeshPhysicalMaterial({
        map: canvas.texture,
        roughnessMap: canvas.roughnessTexture,
        bumpMap: canvas.bumpTexture,
        bumpScale: 0.032,
        normalMap: cottonNormalMap,
        normalScale: new THREE.Vector2(0.64, 0.64),
        roughness: 1.0,
        metalness: 0.01,
        sheen: 0.72,
        sheenRoughness: 0.74,
        sheenColor: new THREE.Color(0xffffff),
        clearcoat: 0,
        clearcoatRoughness: 0.34,
        side: THREE.FrontSide,
      });
      attachClothSwayShader(mat, clothUniforms);
      return mat;
    };

    const frontMaterial = createPrintMaterial(frontCanvas);
    const backMaterial = createPrintMaterial(backCanvas);
    const leftSleeveMaterial = createPrintMaterial(leftSleeveCanvas);
    const rightSleeveMaterial = createPrintMaterial(rightSleeveCanvas);

    return {
      cottonNormalMap,
      poplinNormalMap,
      fleeceNormalMap,
      ripstopNormalMap,
      woolNormalMap,
      ribNormalMap,
      denimNormalMap,
      piqueNormalMap,
      leatherNormalMap,
      metalNormalMap,
      groundShadowTex,
      cycloramaGeo,
      clothUniforms,
      frontCanvas,
      backCanvas,
      leftSleeveCanvas,
      rightSleeveCanvas,
      frontMaterial,
      backMaterial,
      leftSleeveMaterial,
      rightSleeveMaterial,
    };
  }, [gl, invalidate]);

  useEffect(() => {
    return () => {
      builtRef.current?.dispose();
      builtRef.current = null;
      stageResources.frontCanvas.dispose();
      stageResources.backCanvas.dispose();
      stageResources.leftSleeveCanvas.dispose();
      stageResources.rightSleeveCanvas.dispose();
      stageResources.frontMaterial.dispose();
      stageResources.backMaterial.dispose();
      stageResources.leftSleeveMaterial.dispose();
      stageResources.rightSleeveMaterial.dispose();
      stageResources.cottonNormalMap.dispose();
      stageResources.poplinNormalMap.dispose();
      stageResources.fleeceNormalMap.dispose();
      stageResources.ripstopNormalMap.dispose();
      stageResources.woolNormalMap.dispose();
      stageResources.ribNormalMap.dispose();
      stageResources.denimNormalMap.dispose();
      stageResources.piqueNormalMap.dispose();
      stageResources.leatherNormalMap.dispose();
      stageResources.metalNormalMap.dispose();
      stageResources.groundShadowTex.dispose();
      stageResources.cycloramaGeo.dispose();
    };
  }, [stageResources]);

  const camAnimRef = useRef({
    active: false,
    targetAzimuth: 0,
    targetPolar: Math.PI * 0.47,
    targetRadius: 3.35,
    targetY: -0.04,
  });

  // Rebuild cloth mesh whenever garment, colorway, size, or fabric dye changes
  useEffect(() => {
    if (builtRef.current) {
      builtRef.current.dispose();
      builtRef.current = null;
    }

    const surfaceMode = getSurfaceModeForGarment(garment);
    const isLeather = surfaceMode === 'leather';
    const isPoplin = surfaceMode === 'poplin';
    const isPique = surfaceMode === 'pique';
    const isDenim = surfaceMode === 'denim';
    const isCargoTwill = surfaceMode === 'twill_cargo';
    const isPolyDrape = surfaceMode === 'poly_drape';
    const isRipstop = surfaceMode === 'ripstop';
    const isWool = surfaceMode === 'wool';
    const isFleece = surfaceMode === 'fleece';
    const isKnitRib = surfaceMode === 'knit_rib';

    const activeNormal = isLeather
      ? stageResources.leatherNormalMap
      : isDenim
        ? stageResources.denimNormalMap
        : isKnitRib
          ? stageResources.ribNormalMap
          : isPique
            ? stageResources.piqueNormalMap
            : isPoplin
              ? stageResources.poplinNormalMap
              : isRipstop || isCargoTwill
                ? stageResources.ripstopNormalMap
                : isWool
                  ? stageResources.woolNormalMap
                  : isFleece
                    ? stageResources.fleeceNormalMap
                    : stageResources.cottonNormalMap;

    const normalStrength = isLeather
      ? 0.78
      : isDenim || isCargoTwill
        ? 0.82
        : isKnitRib
          ? 0.84
          : isPique
            ? 0.76
            : isPoplin || isPolyDrape
              ? 0.62
              : isRipstop
                ? 0.64
                : isWool || isFleece
                  ? 0.86
                  : 0.7;
    const clearcoat = isLeather ? 0.14 : isRipstop ? 0.18 : 0;
    const clearcoatRoughness = isLeather ? 0.42 : isRipstop ? 0.46 : 0.7;
    const sheen = isLeather
      ? 0.18
      : isRipstop
        ? 0.34
        : isDenim || isCargoTwill
          ? 0.36
          : isWool
            ? 0.84
            : isFleece || isKnitRib
              ? 0.76
              : isPolyDrape
                ? 0.54
                : isPique
                  ? 0.52
                  : isPoplin
                    ? 0.42
                    : 0.58;
    const metalness = isLeather ? 0.04 : isRipstop ? 0.04 : 0.0;

    const effectiveClothHex =
      fabricToneHex || (color === 'black' ? '#15161A' : '#F3F2EC');
    const cleanClothHex = effectiveClothHex.replace('#', '');
    const clothNum = parseInt(cleanClothHex.length === 6 ? cleanClothHex : '15161a', 16);
    const clothLum =
      (((clothNum >> 16) & 255) * 0.299 +
        ((clothNum >> 8) & 255) * 0.587 +
        (clothNum & 255) * 0.114) /
      255;
    const isDarkCloth = clothLum < 0.45;

    const allPrintCanvases = [
      { mat: stageResources.frontMaterial, canvas: stageResources.frontCanvas },
      { mat: stageResources.backMaterial, canvas: stageResources.backCanvas },
      { mat: stageResources.leftSleeveMaterial, canvas: stageResources.leftSleeveCanvas },
      { mat: stageResources.rightSleeveMaterial, canvas: stageResources.rightSleeveCanvas },
    ];
    allPrintCanvases.forEach(({ mat, canvas }) => {
      mat.normalMap = activeNormal;
      mat.normalScale.set(normalStrength, normalStrength);
      mat.bumpScale = 0.03;
      mat.clearcoat = clearcoat;
      mat.clearcoatRoughness = clearcoatRoughness;
      mat.sheen = sheen * (isDarkCloth ? 0.24 : 0.68);
      mat.sheenColor.set(isDarkCloth ? '#3E3663' : '#FFFFFF');
      mat.sheenRoughness = isLeather
        ? 0.55
        : isWool || isFleece || isKnitRib
          ? 0.92
          : isDenim || isCargoTwill || isPique
            ? 0.86
            : isPolyDrape
              ? 0.66
              : isPoplin
                ? 0.72
                : 0.84;
      mat.envMapIntensity = isLeather
        ? isDarkCloth
          ? 0.44
          : 0.58
        : isRipstop
          ? isDarkCloth
            ? 0.42
            : 0.68
          : isDarkCloth
            ? 0.22
            : 0.46;
      mat.metalness = metalness;
      mat.side = THREE.FrontSide;
      mat.transparent = false;
      mat.alphaTest = 0;
      mat.depthWrite = true;
      mat.polygonOffset = true;
      mat.polygonOffsetFactor = -2;
      mat.polygonOffsetUnits = -2;
      mat.roughnessMap = canvas.roughnessTexture;
      mat.roughness = 1.0;
      mat.needsUpdate = true;
    });

    stageResources.clothUniforms.uFabricStiffness.value = getFabricStiffness(garment);
    stageResources.clothUniforms.uClothFlex.value = 1.0;
    const baseFuzz =
      isRipstop || isPolyDrape
        ? 0.28
        : isWool || isFleece || isKnitRib
          ? 0.74
          : isPoplin || isPique || isDenim || isCargoTwill
            ? 0.42
            : 0.58;
    stageResources.clothUniforms.uFuzzStrength.value =
      baseFuzz * (isDarkCloth ? 0.42 : 0.76);
    stageResources.clothUniforms.uFuzzColor.value.set(
      isDarkCloth ? '#5B3FA6' : '#F3F1FF',
    );

    const built = buildGarmentModel(
      garment,
      color,
      size,
      stageResources.frontMaterial,
      stageResources.backMaterial,
      stageResources.cottonNormalMap,
      stageResources.leatherNormalMap,
      stageResources.clothUniforms,
      {
        leftSleeveMat: stageResources.leftSleeveMaterial,
        rightSleeveMat: stageResources.rightSleeveMaterial,
        fleeceNormalMap: stageResources.fleeceNormalMap,
        poplinNormalMap: stageResources.poplinNormalMap,
        ripstopNormalMap: stageResources.ripstopNormalMap,
        woolNormalMap: stageResources.woolNormalMap,
        ribNormalMap: stageResources.ribNormalMap,
        denimNormalMap: stageResources.denimNormalMap,
        piqueNormalMap: stageResources.piqueNormalMap,
        metalNormalMap: stageResources.metalNormalMap,
        fabricToneHex,
      },
    );

    builtRef.current = built;
    builtModelRef.current = modelReady ? garment : null;
    uvCacheRef.current = {
      front: built.frontPrintMeshes[0]
        ? { mesh: built.frontPrintMeshes[0], tris: buildUvTriangles(built.frontPrintMeshes[0]) }
        : null,
      back: built.backPrintMeshes[0]
        ? { mesh: built.backPrintMeshes[0], tris: buildUvTriangles(built.backPrintMeshes[0]) }
        : null,
      left_sleeve: built.leftSleevePrintMeshes[0]
        ? {
            mesh: built.leftSleevePrintMeshes[0],
            tris: buildUvTriangles(built.leftSleevePrintMeshes[0]),
          }
        : null,
      right_sleeve: built.rightSleevePrintMeshes[0]
        ? {
            mesh: built.rightSleevePrintMeshes[0],
            tris: buildUvTriangles(built.rightSleevePrintMeshes[0]),
          }
        : null,
    };
    setBuiltGarment(built);

    const aspect =
      viewportSize.height > 0 ? viewportSize.width / viewportSize.height : 1.4;
    const dist = getCameraDistanceForGarment(garment, aspect);
    const targetY = getOrbitTargetY();

    if (controlsRef.current) {
      controlsRef.current.target.set(0, targetY, 0);
      controlsRef.current.update();
    }

    camAnimRef.current.targetRadius = dist;
    camAnimRef.current.targetY = targetY;
    if (aspect < 0.85) {
      camAnimRef.current.active = true;
    }

    activePhysicsRef.current.triggerSettle();
  }, [
    garment,
    color,
    size,
    fabricToneHex,
    stageResources,
    viewportSize.width,
    viewportSize.height,
    modelReady,
  ]);

  // Load optional owner-uploaded GLB/GLTF model and gracefully fall back to built-in PBR garment
  useEffect(() => {
    const trimmed = model3dUrl?.trim();
    if (!trimmed) {
      setCustomGltfRoot((prev) => {
        if (prev) disposeObjectTree(prev);
        return null;
      });
      onModelStatus?.('idle');
      return;
    }

    let cancelled = false;
    onModelStatus?.('loading');
    const loader = new GLTFLoader();
    loader.load(
      trimmed,
      (gltf) => {
        if (cancelled) {
          disposeObjectTree(gltf.scene);
          return;
        }
        const root = new THREE.Group();
        const model = gltf.scene;
        const box = new THREE.Box3().setFromObject(model);
        const boxSize = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(boxSize);
        box.getCenter(center);

        const maxDim = Math.max(boxSize.x, boxSize.y, boxSize.z, 0.001);
        const targetHeight = 2.02;
        const scale = targetHeight / maxDim;
        model.scale.setScalar(scale);
        model.position.set(
          -center.x * scale,
          -center.y * scale + 0.08,
          -center.z * scale,
        );

        const tint = fabricToneHex ? new THREE.Color(fabricToneHex) : null;
        model.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.castShadow = !isSoftwareGl;
            obj.receiveShadow = true;
            if (tint && obj.material && obj.material instanceof THREE.MeshStandardMaterial) {
              const cloned = obj.material.clone();
              if (!cloned.map) {
                cloned.color.lerp(tint, 0.45);
              }
              obj.material = cloned;
            }
          }
        });

        root.add(model);
        setCustomGltfRoot((prev) => {
          if (prev) disposeObjectTree(prev);
          return root;
        });
        onModelStatus?.('loaded');
        invalidate();
      },
      undefined,
      () => {
        if (cancelled) return;
        setCustomGltfRoot((prev) => {
          if (prev) disposeObjectTree(prev);
          return null;
        });
        onModelStatus?.('error');
        invalidate();
      },
    );

    return () => {
      cancelled = true;
    };
  }, [model3dUrl, fabricToneHex, isSoftwareGl, invalidate, onModelStatus]);

  // Pre-compile WebGL shaders once on GPU-accelerated devices
  useEffect(() => {
    if (!builtGarment || prewarmedRef.current || isSoftwareGl) return;
    prewarmedRef.current = true;
    try {
      gl.compile(scene, camera);
    } catch {
      // Ignore prewarm compile errors
    }
  }, [builtGarment, camera, gl, isSoftwareGl, scene]);

  // Refresh all 4 multi-layer PBR canvas textures & compute projected box anchors for selectedLayer
  useEffect(() => {
    const surfaceMode = getSurfaceModeForGarment(garment);
    const frontLayers = layers.filter((l) => l.side === 'front');
    const backLayers = layers.filter((l) => l.side === 'back');
    const leftLayers = layers.filter((l) => l.side === 'left_sleeve');
    const rightLayers = layers.filter((l) => l.side === 'right_sleeve');
    const toneOverride =
      fabricToneHex || (isDenimGarment(garment) ? (color === 'black' ? '#1E2D45' : '#A9BDD8') : undefined);

    // Modelled garments have real folds; fold detail cut from the flat mockup photo
    // would sit in the wrong places on it (and drags the photo's edge onto the sleeves).
    const photo = (side: DesignSide) => (modelReady ? undefined : { garment, side });
    stageResources.frontCanvas.update(color, frontLayers, surfaceMode, toneOverride, printTechnique, photo('front'));
    stageResources.backCanvas.update(color, backLayers, surfaceMode, toneOverride, printTechnique, photo('back'));
    stageResources.leftSleeveCanvas.update(color, leftLayers, surfaceMode, sleeveTone(garment, color, toneOverride), printTechnique, photo('left_sleeve'));
    stageResources.rightSleeveCanvas.update(color, rightLayers, surfaceMode, sleeveTone(garment, color, toneOverride), printTechnique, photo('right_sleeve'));

    // Dynamically modulate PBR physical surface response per print technique without mesh rebuilds
    const tech = getPrintTechnique(printTechnique);
    const zonePairs: Array<[THREE.MeshPhysicalMaterial, boolean]> = [
      [stageResources.frontMaterial, frontLayers.some((l) => l.visible !== false)],
      [stageResources.backMaterial, backLayers.some((l) => l.visible !== false)],
      [stageResources.leftSleeveMaterial, leftLayers.some((l) => l.visible !== false)],
      [stageResources.rightSleeveMaterial, rightLayers.some((l) => l.visible !== false)],
    ];
    for (const [mat, hasLayers] of zonePairs) {
      if (hasLayers && printTechnique && printTechnique !== 'dtg') {
        mat.bumpScale = 0.032 + tech.surface.thicknessMm * 0.028;
        mat.clearcoat = Math.max(mat.clearcoat, tech.surface.clearcoat);
        mat.clearcoatRoughness = Math.min(mat.clearcoatRoughness, tech.surface.clearcoatRoughness);
        mat.metalness = Math.max(0.01, tech.surface.metalness * 0.65);
        mat.sheen = Math.max(0.32, tech.surface.sheen);
      } else {
        mat.bumpScale = 0.032;
      }
    }
    invalidate();

    const rawSelected =
      (selectedLayerId ? layers.find((l) => l.id === selectedLayerId) : null) ??
      layers.find((l) => l.side === activeSide && l.visible !== false) ??
      null;
    const selected = rawSelected && rawSelected.visible !== false ? rawSelected : null;
    const cache = selected ? uvCacheRef.current[selected.side] : null;
    if (!selected || !cache) {
      anchorsRef.current = null;
      return;
    }

    const cu = 0.5 + selected.x * 0.28;
    const cv = 0.5 + selected.y * 0.28;
    const half = 0.185 * selected.scale;
    const rad = (-selected.rotation * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);

    const uvPt = (lx: number, ly: number): [number, number] => [
      THREE.MathUtils.clamp(cu + lx * cos - ly * sin, 0.02, 0.98),
      THREE.MathUtils.clamp(cv + lx * sin + ly * cos, 0.02, 0.98),
    ];

    const center = new THREE.Vector3();
    const defaultNormalX =
      selected.side === 'left_sleeve' ? -1 : selected.side === 'right_sleeve' ? 1 : 0;
    const defaultNormalZ =
      selected.side === 'front' ? 1 : selected.side === 'back' ? -1 : 0;
    const normal = new THREE.Vector3(defaultNormalX, 0, defaultNormalZ);
    const nw = new THREE.Vector3();
    const ne = new THREE.Vector3();
    const se = new THREE.Vector3();
    const sw = new THREE.Vector3();

    const okCenter = sampleMeshAtUv(cache.tris, cu, cv, center, normal);
    if (!okCenter) {
      anchorsRef.current = null;
      return;
    }

    const [nwu, nwv] = uvPt(-half, half);
    const [neu, nev] = uvPt(half, half);
    const [seu, sev] = uvPt(half, -half);
    const [swu, swv] = uvPt(-half, -half);

    sampleMeshAtUv(cache.tris, nwu, nwv, nw);
    sampleMeshAtUv(cache.tris, neu, nev, ne);
    sampleMeshAtUv(cache.tris, seu, sev, se);
    sampleMeshAtUv(cache.tris, swu, swv, sw);

    anchorsRef.current = {
      layerId: selected.id,
      mesh: cache.mesh,
      side: selected.side,
      center,
      nw,
      ne,
      se,
      sw,
      normal,
    };
  }, [
    color,
    garment,
    fabricToneHex,
    printTechnique,
    layers,
    selectedLayerId,
    activeSide,
    builtGarment,
    stageResources,
    invalidate,
    modelReady,
  ]);

  // Expose focusSide / focusPreset / resetCamera / triggerShake / captureSnapshot
  useEffect(() => {
    const refreshTextures = () => {
      const p = propsRef.current;
      const surfaceMode = getSurfaceModeForGarment(p.garment);
      const toneOverride =
        p.fabricToneHex || (isDenimGarment(p.garment) ? (p.color === 'black' ? '#1E2D45' : '#A9BDD8') : undefined);
      stageResources.frontCanvas.update(
        p.color,
        p.layers.filter((l) => l.side === 'front'),
        surfaceMode,
        toneOverride,
        p.printTechnique,
      );
      stageResources.backCanvas.update(
        p.color,
        p.layers.filter((l) => l.side === 'back'),
        surfaceMode,
        toneOverride,
        p.printTechnique,
      );
      stageResources.leftSleeveCanvas.update(
        p.color,
        p.layers.filter((l) => l.side === 'left_sleeve'),
        surfaceMode,
        sleeveTone(p.garment, p.color, toneOverride),
        p.printTechnique,
      );
      stageResources.rightSleeveCanvas.update(
        p.color,
        p.layers.filter((l) => l.side === 'right_sleeve'),
        surfaceMode,
        sleeveTone(p.garment, p.color, toneOverride),
        p.printTechnique,
      );
    };

    const focusPresetImpl = (preset: GarmentCameraPreset) => {
      const p = propsRef.current;
      const aspect =
        viewportSize.height > 0 ? viewportSize.width / viewportSize.height : 1.4;
      if (preset === 'collar') {
        const pose = getCollarFocusPose(p.garment);
        camAnimRef.current = {
          active: true,
          targetAzimuth: pose.azimuth,
          targetPolar: pose.polar,
          targetRadius: aspect < 0.85 ? pose.radius * 1.15 : pose.radius,
          targetY: pose.targetY,
        };
        activePhysicsRef.current.triggerShake(0.45, 1);
        return;
      }

      camAnimRef.current = {
        active: true,
        targetAzimuth: getAzimuthForSide(preset),
        targetPolar: Math.PI * 0.47,
        targetRadius: getCameraDistanceForGarment(p.garment, aspect),
        targetY: getOrbitTargetY(),
      };
      activePhysicsRef.current.triggerShake(0.85, preset === 'back' ? 1 : -1);
    };

    const readyGarment = async (): Promise<THREE.Group> => {
      const { garment: wanted } = propsRef.current;
      // A phone opening an AR link gets here before the garment's model has arrived
      if (!(await loadModel(wanted))) throw new Error('The 3D model could not be downloaded.');
      setLoadedModels((n) => n + 1); // a retry can be the first time the model arrives
      await until(() => builtModelRef.current === wanted, 'The garment took too long to load.');
      refreshTextures();
      const built = builtRef.current;
      if (!built) throw new Error('The garment is not ready yet.');
      return built.group;
    };

    sceneApiRef.current = {
      focusSide: (side: DesignSide) => focusPresetImpl(side),
      focusPreset: focusPresetImpl,
      resetCamera: () => {
        const p = propsRef.current;
        const aspect =
          viewportSize.height > 0 ? viewportSize.width / viewportSize.height : 1.4;
        camAnimRef.current = {
          active: true,
          targetAzimuth: getAzimuthForSide(p.activeSide) + 0.18,
          targetPolar: Math.PI * 0.47,
          targetRadius: getCameraDistanceForGarment(p.garment, aspect),
          targetY: getOrbitTargetY(),
        };
        activePhysicsRef.current.triggerShake(0.7, 1);
      },
      zoomIn: () => {
        const target = controlsRef.current?.target ?? new THREE.Vector3(0, getOrbitTargetY(), 0);
        const offset = camera.position.clone().sub(target);
        const spherical = new THREE.Spherical().setFromVector3(offset);
        const baseRadius = camAnimRef.current.active ? camAnimRef.current.targetRadius : spherical.radius;
        camAnimRef.current = {
          active: true,
          targetAzimuth: camAnimRef.current.active ? camAnimRef.current.targetAzimuth : spherical.theta,
          targetPolar: camAnimRef.current.active ? camAnimRef.current.targetPolar : spherical.phi,
          targetRadius: Math.max(1.45, Math.min(5.8, baseRadius - 0.55)),
          targetY: target.y,
        };
      },
      zoomOut: () => {
        const target = controlsRef.current?.target ?? new THREE.Vector3(0, getOrbitTargetY(), 0);
        const offset = camera.position.clone().sub(target);
        const spherical = new THREE.Spherical().setFromVector3(offset);
        const baseRadius = camAnimRef.current.active ? camAnimRef.current.targetRadius : spherical.radius;
        camAnimRef.current = {
          active: true,
          targetAzimuth: camAnimRef.current.active ? camAnimRef.current.targetAzimuth : spherical.theta,
          targetPolar: camAnimRef.current.active ? camAnimRef.current.targetPolar : spherical.phi,
          targetRadius: Math.max(1.45, Math.min(5.8, baseRadius + 0.55)),
          targetY: target.y,
        };
      },
      triggerShake: (strength = 1.2) => {
        activePhysicsRef.current.triggerShake(strength, 1);
      },
      captureSnapshot: () => {
        refreshTextures();
        gl.render(scene, camera);
        try {
          return gl.domElement.toDataURL('image/png');
        } catch {
          return null;
        }
      },
      copyCustomizedGarment: async () => copyGarment(await readyGarment(), propsRef.current.garment),
      exportCustomizedGlb: async () =>
        URL.createObjectURL(await exportGarmentGlb(await readyGarment(), propsRef.current.garment)),
      captureDualViews: () => {
        refreshTextures();
        const prevPos = camera.position.clone();
        const prevQuat = camera.quaternion.clone();
        const built = builtRef.current;
        const prevGroupRot = built ? built.group.rotation.clone() : null;
        const prevPivotRot = built?.torsoRigPivot ? built.torsoRigPivot.rotation.clone() : null;
        const aspect =
          viewportSize.height > 0 ? viewportSize.width / viewportSize.height : 1.4;
        const dist = getCameraDistanceForGarment(propsRef.current.garment, aspect);
        const targetY = getOrbitTargetY();
        let front: string | null = null;
        let back: string | null = null;
        try {
          // Freeze sway/breeze tilt so Front & Back captures are perfectly level & centered
          if (built) {
            built.group.rotation.set(0, 0, 0);
            built.torsoRigPivot?.rotation.set(0, 0, 0);
          }
          camera.position.set(0, targetY + 0.14, dist);
          camera.lookAt(0, targetY, 0);
          gl.render(scene, camera);
          front = gl.domElement.toDataURL('image/png');

          camera.position.set(0, targetY + 0.14, -dist);
          camera.lookAt(0, targetY, 0);
          gl.render(scene, camera);
          back = gl.domElement.toDataURL('image/png');
        } catch {
          // ignore readback errors
        } finally {
          if (built && prevGroupRot) {
            built.group.rotation.copy(prevGroupRot);
          }
          if (built?.torsoRigPivot && prevPivotRot) {
            built.torsoRigPivot.rotation.copy(prevPivotRot);
          }
          camera.position.copy(prevPos);
          camera.quaternion.copy(prevQuat);
          gl.render(scene, camera);
        }
        return { front, back };
      },
    };

    return () => {
      sceneApiRef.current = null;
    };
  }, [
    camera,
    gl,
    scene,
    sceneApiRef,
    stageResources,
    viewportSize.width,
    viewportSize.height,
  ]);

  // Direct 3D Surface Drag + Two-Finger Pinch/Twist + Shift+Wheel
  useEffect(() => {
    if (readOnlyPreview) {
      onHoverChange(false);
      return;
    }
    const dom = gl.domElement;
    let dragLayerId: string | null = null;
    let dragSide: DesignSide = 'front';
    let dragOffsetX = 0;
    let dragOffsetY = 0;
    let lastHoverCheck = 0;
    let downX = 0;
    let downY = 0;

    const activePointers = new Map<number, { x: number; y: number }>();
    let pinchSession: {
      layerId: string;
      startDist: number;
      startAngle: number;
      startScale: number;
      startRot: number;
    } | null = null;

    const updateNDC = (clientX: number, clientY: number) => {
      const rect = dom.getBoundingClientRect();
      _vec2.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _vec2.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    const raycastPrintable = (sideFilter?: DesignSide) => {
      const built = builtRef.current;
      if (!built) return null;
      _raycaster.setFromCamera(_vec2, camera);
      const targets =
        sideFilter === 'front'
          ? built.frontPrintMeshes
          : sideFilter === 'back'
            ? built.backPrintMeshes
            : sideFilter === 'left_sleeve'
              ? built.leftSleevePrintMeshes
              : sideFilter === 'right_sleeve'
                ? built.rightSleevePrintMeshes
                : [
                    ...built.frontPrintMeshes,
                    ...built.backPrintMeshes,
                    ...built.leftSleevePrintMeshes,
                    ...built.rightSleevePrintMeshes,
                  ];
      if (targets.length === 0) return null;
      const hits = _raycaster.intersectObjects(targets, false);
      return hits.length > 0 ? hits[0] : null;
    };

    const getSelectedLayer = () => {
      const p = propsRef.current;
      if (p.selectedLayerId) {
        const found = p.layers.find((l) => l.id === p.selectedLayerId);
        if (found) return found;
      }
      return p.layers.find((l) => l.side === p.activeSide) ?? null;
    };

    const beginPinchIfReady = () => {
      if (activePointers.size !== 2) return;
      const placed = getSelectedLayer();
      if (!placed) return;

      const pts = Array.from(activePointers.values());
      const dx = pts[1].x - pts[0].x;
      const dy = pts[1].y - pts[0].y;
      const dist = Math.hypot(dx, dy);
      if (dist < 10) return;

      isDraggingGraphicRef.current = false;
      pinchSession = {
        layerId: placed.id,
        startDist: dist,
        startAngle: Math.atan2(dy, dx),
        startScale: placed.scale,
        startRot: placed.rotation,
      };
      if (controlsRef.current) {
        controlsRef.current.enabled = false;
      }
      camAnimRef.current.active = false;
      onGestureStatus(`${Math.round(placed.scale * 100)}% · ${Math.round(placed.rotation)}°`);
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (!builtRef.current) return;

      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      downX = e.clientX;
      downY = e.clientY;

      if (activePointers.size === 2) {
        beginPinchIfReady();
        return;
      }

      if (activePointers.size > 1) return;

      updateNDC(e.clientX, e.clientY);
      const hit = raycastPrintable();
      if (!hit || !hit.uv) return;

      const hitSide = (hit.object.userData.printableSide as DesignSide) || 'front';
      const p = propsRef.current;
      const sideLayers = p.layers.filter((l) => l.side === hitSide && l.visible !== false);
      const directHitLayer = hitTestLayerAtUv(sideLayers, hit.uv.x, hit.uv.y);

      const isMoveMode = p.interactionMode === 'move';
      const targetLayer =
        directHitLayer ??
        (isMoveMode
          ? (sideLayers.find((l) => l.id === p.selectedLayerId) ??
            sideLayers[sideLayers.length - 1] ??
            null)
          : null);

      if (targetLayer) {
        p.onSelectLayer(targetLayer.id);
        isDraggingGraphicRef.current = true;
        dragLayerId = targetLayer.id;
        dragSide = hitSide;
        if (controlsRef.current) {
          controlsRef.current.enabled = false;
        }
        camAnimRef.current.active = false;

        if (hitSide !== p.activeSide) {
          p.onActiveSideAutoSelect?.(hitSide);
        }

        const hitX = (hit.uv.x - 0.5) / 0.28;
        const hitY = (hit.uv.y - 0.5) / 0.28;
        dragOffsetX = targetLayer.x - hitX;
        dragOffsetY = targetLayer.y - hitY;

        dom.setPointerCapture(e.pointerId);
        onGestureStatus('Drag to position');
      }
    };

    let pendingDragRaf: number | null = null;
    let queuedDragUpdate: { layerId: string; x: number; y: number } | null = null;
    let queuedPinchUpdate: { layerId: string; scale: number; rotation: number } | null = null;

    const flushQueuedDrag = () => {
      pendingDragRaf = null;
      if (queuedPinchUpdate) {
        const q = queuedPinchUpdate;
        queuedPinchUpdate = null;
        propsRef.current.onDesignTransform?.(q.layerId, {
          scale: q.scale,
          rotation: q.rotation,
        });
        onGestureStatus(`${Math.round(q.scale * 100)}% · ${q.rotation}°`);
      }
      if (queuedDragUpdate) {
        const d = queuedDragUpdate;
        queuedDragUpdate = null;
        propsRef.current.onDesignMove(d.layerId, d.x, d.y);
      }
    };

    const scheduleDragFlush = () => {
      if (pendingDragRaf === null) {
        pendingDragRaf = window.requestAnimationFrame(flushQueuedDrag);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (activePointers.has(e.pointerId)) {
        activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }

      if (pinchSession && activePointers.size === 2) {
        const pts = Array.from(activePointers.values());
        const dx = pts[1].x - pts[0].x;
        const dy = pts[1].y - pts[0].y;
        const curDist = Math.hypot(dx, dy);
        const curAngle = Math.atan2(dy, dx);

        const nextScale = Number(
          THREE.MathUtils.clamp(
            pinchSession.startScale * (curDist / Math.max(10, pinchSession.startDist)),
            0.25,
            1.65,
          ).toFixed(2),
        );
        const deltaDeg = ((curAngle - pinchSession.startAngle) * 180) / Math.PI;
        const nextRot = wrapDegrees(pinchSession.startRot + deltaDeg);

        queuedPinchUpdate = {
          layerId: pinchSession.layerId,
          scale: nextScale,
          rotation: nextRot,
        };
        scheduleDragFlush();
        return;
      }

      updateNDC(e.clientX, e.clientY);

      if (isDraggingGraphicRef.current && dragLayerId) {
        const hit = raycastPrintable(dragSide);
        if (hit && hit.uv) {
          const rawX = (hit.uv.x - 0.5) / 0.28 + dragOffsetX;
          const rawY = (hit.uv.y - 0.5) / 0.28 + dragOffsetY;
          const clampedX = Number(THREE.MathUtils.clamp(rawX, -1.05, 1.05).toFixed(3));
          const clampedY = Number(THREE.MathUtils.clamp(rawY, -1.05, 1.05).toFixed(3));
          queuedDragUpdate = { layerId: dragLayerId, x: clampedX, y: clampedY };
          scheduleDragFlush();
        }
        return;
      }

      const now = performance.now();
      if (now - lastHoverCheck < 50) return;
      lastHoverCheck = now;

      const hit = raycastPrintable();
      if (hit && hit.uv) {
        const hitSide = (hit.object.userData.printableSide as DesignSide) || 'front';
        const p = propsRef.current;
        const sideLayers = p.layers.filter((l) => l.side === hitSide);
        const hitLayer = hitTestLayerAtUv(sideLayers, hit.uv.x, hit.uv.y);
        const canMove =
          Boolean(hitLayer) || (p.interactionMode === 'move' && sideLayers.length > 0);
        onHoverChange(canMove);
      } else {
        onHoverChange(false);
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      activePointers.delete(e.pointerId);
      if (pendingDragRaf !== null) {
        window.cancelAnimationFrame(pendingDragRaf);
        flushQueuedDrag();
      }

      const movedDist = Math.hypot(e.clientX - downX, e.clientY - downY);
      const wasTap = !isDraggingGraphicRef.current && !pinchSession && movedDist < 7;

      if (pinchSession && activePointers.size < 2) {
        pinchSession = null;
        if (controlsRef.current) {
          controlsRef.current.enabled = true;
        }
        onGestureStatus(null);
      }

      if (isDraggingGraphicRef.current) {
        isDraggingGraphicRef.current = false;
        dragLayerId = null;
        if (controlsRef.current) {
          controlsRef.current.enabled = true;
        }
        try {
          dom.releasePointerCapture(e.pointerId);
        } catch {
          // ignore
        }
        onGestureStatus(null);
      } else if (wasTap) {
        propsRef.current.onStageTap?.();
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (!e.shiftKey) return;
      const placed = getSelectedLayer();
      const p = propsRef.current;
      if (!placed || !p.onDesignTransform) return;

      e.preventDefault();
      e.stopPropagation();
      const delta = e.deltaY < 0 ? 0.05 : -0.05;
      const nextScale = Number(
        THREE.MathUtils.clamp(placed.scale + delta, 0.25, 1.65).toFixed(2),
      );
      p.onDesignTransform(placed.id, { scale: nextScale });
      onGestureStatus(`${Math.round(nextScale * 100)}%`);
      window.setTimeout(() => onGestureStatus(null), 650);
    };

    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('pointercancel', onPointerUp);
    dom.addEventListener('wheel', onWheel, { passive: false, capture: true });

    return () => {
      if (pendingDragRaf !== null) {
        window.cancelAnimationFrame(pendingDragRaf);
      }
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('pointercancel', onPointerUp);
      dom.removeEventListener('wheel', onWheel, { capture: true });
    };
  }, [camera, gl, invalidate, onGestureStatus, onHoverChange, readOnlyPreview, stageResources]);

  // Per-frame camera damping + cloth physics + 2D selection frame projection
  useFrame((state, rawDelta) => {
    const dt = Math.min(0.05, Math.max(0.001, rawDelta));
    const controls = controlsRef.current;

    if (controls) {
      const anim = camAnimRef.current;
      if (anim.active) {
        const lambda = 9.0;
        controls.target.y = THREE.MathUtils.damp(
          controls.target.y,
          anim.targetY,
          lambda,
          dt,
        );

        _offsetVec.copy(camera.position).sub(controls.target);
        _spherical.setFromVector3(_offsetVec);

        let deltaTheta = anim.targetAzimuth - _spherical.theta;
        while (deltaTheta > Math.PI) deltaTheta -= Math.PI * 2;
        while (deltaTheta < -Math.PI) deltaTheta += Math.PI * 2;

        const nextTheta = THREE.MathUtils.damp(
          _spherical.theta,
          _spherical.theta + deltaTheta,
          lambda,
          dt,
        );
        const nextPhi = THREE.MathUtils.damp(_spherical.phi, anim.targetPolar, lambda, dt);
        const nextR = THREE.MathUtils.damp(_spherical.radius, anim.targetRadius, lambda, dt);

        _spherical.theta = nextTheta;
        _spherical.phi = nextPhi;
        _spherical.radius = nextR;
        _offsetVec.setFromSpherical(_spherical);
        camera.position.copy(controls.target).add(_offsetVec);
        camera.lookAt(controls.target);
        controls.update();

        const done =
          Math.abs(deltaTheta) < 0.004 &&
          Math.abs(anim.targetPolar - nextPhi) < 0.004 &&
          Math.abs(anim.targetRadius - nextR) < 0.01 &&
          Math.abs(anim.targetY - controls.target.y) < 0.004;
        if (done) anim.active = false;
      }
    }

    const built = builtRef.current;
    if (built) {
      if (built.torsoRigPivot) {
        built.torsoRigPivot.position.y = THREE.MathUtils.damp(
          built.torsoRigPivot.position.y,
          0,
          8,
          dt,
        );
        built.torsoRigPivot.rotation.set(
          THREE.MathUtils.damp(built.torsoRigPivot.rotation.x, 0, 8, dt),
          THREE.MathUtils.damp(built.torsoRigPivot.rotation.y, 0, 8, dt),
          THREE.MathUtils.damp(built.torsoRigPivot.rotation.z, 0, 8, dt),
        );
      }
      if (built.leftSleevePivot) {
        built.leftSleevePivot.quaternion.slerp(_identityQuat, 1 - Math.exp(-8 * dt));
      }
      if (built.rightSleevePivot) {
        built.rightSleevePivot.quaternion.slerp(_identityQuat, 1 - Math.exp(-8 * dt));
      }
      if (built.leftLegPivot) {
        built.leftLegPivot.rotation.set(
          THREE.MathUtils.damp(built.leftLegPivot.rotation.x, 0, 8, dt),
          0,
          THREE.MathUtils.damp(built.leftLegPivot.rotation.z, 0, 8, dt),
        );
      }
      if (built.rightLegPivot) {
        built.rightLegPivot.rotation.set(
          THREE.MathUtils.damp(built.rightLegPivot.rotation.x, 0, 8, dt),
          0,
          THREE.MathUtils.damp(built.rightLegPivot.rotation.z, 0, 8, dt),
        );
      }
    }

    activePhysicsRef.current.step({
      dt,
      elapsedTime: state.clock.elapsedTime,
      azimuth: controls ? controls.getAzimuthalAngle() : undefined,
      polar: controls ? controls.getPolarAngle() : undefined,
      poseMode: 'stand',
      clothUniforms: stageResources.clothUniforms,
      targetGroup: clothPivotRef.current,
    });

    clothPivotRef.current?.updateMatrixWorld();

    // Project 3D artwork corners & floating action bar directly into DOM
    const domRefs = handleDomRefs.current;
    const anchors = anchorsRef.current;
    const containerEl = domRefs.container;

    if (!containerEl) return;

    const shouldShow =
      !propsRef.current.readOnlyPreview &&
      propsRef.current.showHandles &&
      anchors !== null &&
      !isOrbitingRef.current &&
      !propsRef.current.autoSpin;

    if (!shouldShow || !anchors) {
      containerEl.style.opacity = '0';
      containerEl.style.pointerEvents = 'none';
      if (domRefs.actionBar) domRefs.actionBar.style.pointerEvents = 'none';
      projectedFrameRef.current.visible = false;
      return;
    }

    anchors.mesh.updateWorldMatrix(true, false);
    _worldCenter.copy(anchors.center).applyMatrix4(anchors.mesh.matrixWorld);
    _mat3.getNormalMatrix(anchors.mesh.matrixWorld);
    _worldNorm.copy(anchors.normal).applyMatrix3(_mat3).normalize();
    _camDir.subVectors(camera.position, _worldCenter).normalize();

    if (_worldNorm.dot(_camDir) < 0.14) {
      containerEl.style.opacity = '0';
      containerEl.style.pointerEvents = 'none';
      if (domRefs.actionBar) domRefs.actionBar.style.pointerEvents = 'none';
      projectedFrameRef.current.visible = false;
      return;
    }

    const w = viewportSize.width;
    const h = viewportSize.height;

    const projectPt = (localPt: THREE.Vector3): [number, number] => {
      _projVec.copy(localPt).applyMatrix4(anchors.mesh.matrixWorld).project(camera);
      return [((_projVec.x + 1) * 0.5) * w, ((1 - _projVec.y) * 0.5) * h];
    };

    const [cx, cy] = projectPt(anchors.center);
    const nw = projectPt(anchors.nw);
    const ne = projectPt(anchors.ne);
    const se = projectPt(anchors.se);
    const sw = projectPt(anchors.sw);

    const topMidX = (nw[0] + ne[0]) * 0.5;
    const topMidY = (nw[1] + ne[1]) * 0.5;
    let ux = topMidX - cx;
    let uy = topMidY - cy;
    const uLen = Math.hypot(ux, uy) || 1;
    ux /= uLen;
    uy /= uLen;
    const rotKnob: [number, number] = [topMidX + ux * 26, topMidY + uy * 26];

    projectedFrameRef.current = {
      visible: true,
      layerId: anchors.layerId,
      cx,
      cy,
      nw,
      ne,
      se,
      sw,
      rotKnob,
      topMid: [topMidX, topMidY],
      side: anchors.side,
    };

    containerEl.style.opacity = '1';
    containerEl.style.pointerEvents = 'none';

    if (domRefs.svgPolygon) {
      domRefs.svgPolygon.setAttribute(
        'points',
        `${nw[0].toFixed(1)},${nw[1].toFixed(1)} ${ne[0].toFixed(1)},${ne[1].toFixed(1)} ${se[0].toFixed(1)},${se[1].toFixed(1)} ${sw[0].toFixed(1)},${sw[1].toFixed(1)}`,
      );
    }
    if (domRefs.svgRotLine) {
      domRefs.svgRotLine.setAttribute('x1', topMidX.toFixed(1));
      domRefs.svgRotLine.setAttribute('y1', topMidY.toFixed(1));
      domRefs.svgRotLine.setAttribute('x2', rotKnob[0].toFixed(1));
      domRefs.svgRotLine.setAttribute('y2', rotKnob[1].toFixed(1));
    }

    const posHandle = (el: HTMLButtonElement | null, pt: [number, number]) => {
      if (!el) return;
      el.style.transform = `translate3d(${pt[0].toFixed(1)}px, ${pt[1].toFixed(1)}px, 0) translate(-50%, -50%)`;
      el.style.pointerEvents = 'auto';
    };

    posHandle(domRefs.nw, nw);
    posHandle(domRefs.ne, ne);
    posHandle(domRefs.se, se);
    posHandle(domRefs.sw, sw);
    posHandle(domRefs.rotKnob, rotKnob);

    if (domRefs.actionBar) {
      const maxY = Math.max(nw[1], ne[1], se[1], sw[1]);
      const barY = Math.min(h - 92, Math.max(66, maxY + 18));
      const barX = Math.min(Math.max(125, cx), Math.max(125, w - 125));
      domRefs.actionBar.style.transform = `translate3d(${barX.toFixed(1)}px, ${barY.toFixed(1)}px, 0) translate(-50%, 0)`;
      domRefs.actionBar.style.pointerEvents = 'auto';
    }
  });

  const shadowY = getShadowPlaneY(garment);
  const bgColor =
    resolvedMood === 'gallery_daylight'
      ? '#ECEAF5'
      : resolvedMood === 'warm_editorial'
        ? '#0E0926'
        : '#060A1E';
  const cycloramaColor =
    resolvedMood === 'gallery_daylight'
      ? '#E6E4F0'
      : resolvedMood === 'warm_editorial'
        ? '#160E38'
        : '#0B1133';
  const plinthFill =
    resolvedMood === 'gallery_daylight'
      ? '#D7D4E6'
      : resolvedMood === 'warm_editorial'
        ? '#1E144D'
        : '#101845';
  const plinthRing =
    resolvedMood === 'gallery_daylight'
      ? '#2563EB'
      : resolvedMood === 'warm_editorial'
        ? '#A855F7'
        : '#3B82F6';
  const plinthOuterRing =
    resolvedMood === 'gallery_daylight'
      ? '#60A5FA'
      : resolvedMood === 'warm_editorial'
        ? '#C084FC'
        : '#2563EB';

  useEffect(() => {
    gl.setClearColor(new THREE.Color(bgColor), 1);
    invalidate();
  }, [bgColor, gl, invalidate]);

  return (
    <>
      <color attach="background" args={[bgColor]} />
      <fogExp2 attach="fog" args={[bgColor, 0.032]} />

      {/* Navy Neon Studio Key + Cool Fill + Purple Neon Rim Kickers */}
      <hemisphereLight
        args={[
          resolvedMood === 'gallery_daylight'
            ? 0xf8f7ff
            : resolvedMood === 'warm_editorial'
              ? 0xe9d5ff
              : 0xdbe5ff,
          resolvedMood === 'gallery_daylight'
            ? 0xc8c3dd
            : resolvedMood === 'warm_editorial'
              ? 0x160d33
              : 0x090f2b,
          resolvedMood === 'gallery_daylight' ? 0.68 : 0.48,
        ]}
      />
      <directionalLight
        color={resolvedMood === 'warm_editorial' ? 0xf5ebff : 0xffffff}
        intensity={resolvedMood === 'gallery_daylight' ? 1.85 : 2.05}
        position={[3.1, 4.1, 3.6]}
        castShadow={!isSoftwareGl}
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={0.6}
        shadow-camera-far={14}
        shadow-camera-left={-2.2}
        shadow-camera-right={2.2}
        shadow-camera-top={2.3}
        shadow-camera-bottom={-2.2}
        shadow-bias={-0.00035}
        shadow-normalBias={0.018}
      />
      <directionalLight
        color={resolvedMood === 'warm_editorial' ? 0xd8b4fe : 0xdde5ff}
        intensity={resolvedMood === 'gallery_daylight' ? 0.78 : 0.72}
        position={[-3.4, 1.8, 2.4]}
      />
      <directionalLight
        color={resolvedMood === 'gallery_daylight' ? 0xf8fafc : 0xe2e8f0}
        intensity={resolvedMood === 'gallery_daylight' ? 1.15 : 1.75}
        position={[-2.7, 2.6, -3.5]}
      />
      <directionalLight
        color={resolvedMood === 'warm_editorial' ? 0xf5d0fe : 0xdbeafe}
        intensity={resolvedMood === 'gallery_daylight' ? 1.0 : 1.45}
        position={[2.7, 2.2, -3.6]}
      />

      {/* Photoreal Softbox Studio HDRI Rig */}
      <Environment resolution={isSoftwareGl ? 64 : 256} frames={1}>
        <Lightformer
          form="ring"
          intensity={2.15}
          color={resolvedMood === 'warm_editorial' ? '#f5ebff' : '#ffffff'}
          position={[3.4, 2.4, 2.8]}
          rotation={[0, -Math.PI * 0.28, 0]}
          scale={[3.2, 3.2, 1]}
        />
        <Lightformer
          form="rect"
          intensity={1.15}
          color={resolvedMood === 'warm_editorial' ? '#e9d5ff' : '#e6efff'}
          position={[-3.8, 1.4, 2.2]}
          rotation={[0, Math.PI * 0.36, 0]}
          scale={[3.8, 4.4, 1]}
        />
        <Lightformer
          form="rect"
          intensity={1.45}
          color="#f8f7ff"
          position={[0, 4.6, 0.2]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[5.6, 2.2, 1]}
        />
        <Lightformer
          form="rect"
          intensity={1.9}
          color={resolvedMood === 'gallery_daylight' ? '#f3e8ff' : '#c084fc'}
          position={[2.9, 1.5, -3.1]}
          rotation={[0, -Math.PI * 0.74, 0]}
          scale={[1.8, 3.8, 1]}
        />
        <Lightformer
          form="rect"
          intensity={1.4}
          color={resolvedMood === 'warm_editorial' ? '#e9d5ff' : '#dbe5ff'}
          position={[-2.9, 1.5, -3.1]}
          rotation={[0, Math.PI * 0.74, 0]}
          scale={[1.8, 3.8, 1]}
        />
        <Lightformer
          form="rect"
          intensity={resolvedMood === 'gallery_daylight' ? 0.65 : 0.3}
          color="#ede9fe"
          position={[0, -2.8, 1.2]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[6.0, 4.0, 1]}
        />
      </Environment>

      {/* Seamless Curved Studio Infinity Cyclorama Sweep */}
      <mesh
        geometry={stageResources.cycloramaGeo}
        position={[0, shadowY - 0.048, 0]}
        receiveShadow
      >
        <meshStandardMaterial
          color={cycloramaColor}
          roughness={0.94}
          metalness={0.0}
        />
      </mesh>

      <group ref={clothPivotRef}>
        {customGltfRoot ? (
          <primitive object={customGltfRoot} />
        ) : (
          builtGarment && <primitive object={builtGarment.group} />
        )}
      </group>

      {/* Navy Editorial Studio Plinth + Electric Blue Glow Ring + Contact Shadow */}
      <group position={[0, shadowY - 0.024, 0]}>
        <mesh receiveShadow>
          <cylinderGeometry args={[1.32, 1.38, 0.052, 64]} />
          <meshPhysicalMaterial
            color={plinthFill}
            roughness={0.55}
            metalness={0.28}
            clearcoat={0.22}
            clearcoatRoughness={0.35}
          />
        </mesh>
        <mesh position={[0, 0.027, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.22, 1.258, 72]} />
          <meshStandardMaterial
            color={plinthRing}
            emissive={plinthRing}
            emissiveIntensity={resolvedMood === 'gallery_daylight' ? 0.25 : 1.15}
            roughness={0.2}
            metalness={0.75}
            transparent
            opacity={0.95}
          />
        </mesh>
        <mesh position={[0, -0.024, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.35, 1.41, 72]} />
          <meshStandardMaterial
            color={plinthOuterRing}
            emissive={plinthOuterRing}
            emissiveIntensity={resolvedMood === 'gallery_daylight' ? 0.16 : 0.85}
            roughness={0.28}
            metalness={0.5}
            transparent
            opacity={resolvedMood === 'gallery_daylight' ? 0.3 : 0.72}
          />
        </mesh>
        <mesh position={[0, 0.028, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[2.1, 2.1]} />
          <meshBasicMaterial
            map={stageResources.groundShadowTex}
            transparent
            opacity={resolvedMood === 'gallery_daylight' ? 0.56 : 0.8}
            depthWrite={false}
          />
        </mesh>
      </group>

      <OrbitControls
        ref={controlsRef}
        makeDefault
        enableDamping
        dampingFactor={0.08}
        enablePan={false}
        minDistance={1.25}
        maxDistance={6.6}
        minPolarAngle={readOnlyPreview ? Math.PI * 0.1 : Math.PI * 0.14}
        maxPolarAngle={readOnlyPreview ? Math.PI * 0.85 : Math.PI * 0.76}
        autoRotate={autoSpin}
        autoRotateSpeed={autoSpinSpeed}
        onStart={() => {
          isOrbitingRef.current = true;
          camAnimRef.current.active = false;
        }}
        onEnd={() => {
          isOrbitingRef.current = false;
        }}
      />
    </>
  );
}

export const GarmentViewport3D = forwardRef<GarmentViewportHandle, GarmentViewport3DProps>(
  function GarmentViewport3D(props, ref) {
    const webglAvailable = useMemo(() => isWebGLAvailable(), []);
    const isSoftwareGl = useMemo(() => detectSoftwareWebGL(), []);
    const tr = phrasesFor(props.locale ?? 'en');
    const [glError, setGlError] = useState(false);
    const sceneApiRef = useRef<SceneApi | null>(null);
    const controlsLockRef = useRef<(locked: boolean) => void>(() => {});
    const wrapperRef = useRef<HTMLDivElement | null>(null);
    const canvasElRef = useRef<HTMLCanvasElement | null>(null);

    const handleDomRefs = useRef<HandleDomRefs>({
      container: null,
      svgPolygon: null,
      svgRotLine: null,
      nw: null,
      ne: null,
      se: null,
      sw: null,
      rotKnob: null,
      actionBar: null,
    });
    const projectedFrameRef = useRef<ProjectedFrameState>({
      visible: false,
      layerId: null,
      cx: 0,
      cy: 0,
      nw: [0, 0],
      ne: [0, 0],
      se: [0, 0],
      sw: [0, 0],
      rotKnob: [0, 0],
      topMid: [0, 0],
      side: 'front',
    });

    const activeHandleDragRef = useRef<{
      kind: 'scale' | 'rotate';
      layerId: string;
      startDist: number;
      startScale: number;
      startAngle: number;
      startRot: number;
    } | null>(null);

    const [hoveringDesign, setHoveringDesign] = useState(false);
    const [gestureStatus, setGestureStatus] = useState<string | null>(null);
    const [contextLost, setContextLost] = useState(false);
    const [modelStatus, setModelStatus] = useState<'idle' | 'loading' | 'loaded' | 'error'>('idle');

    const selectedLayer = useMemo(() => {
      const candidate =
        (props.selectedLayerId
          ? props.layers.find((l) => l.id === props.selectedLayerId)
          : null) ??
        props.layers.find((l) => l.side === props.activeSide && l.visible !== false) ??
        null;
      return candidate && candidate.visible !== false ? candidate : null;
    }, [props.selectedLayerId, props.layers, props.activeSide]);

    const startCornerDrag = useCallback(
      (kind: 'scale' | 'rotate', e: ReactPointerEvent<HTMLButtonElement>) => {
        e.stopPropagation();
        e.preventDefault();
        const rect = wrapperRef.current?.getBoundingClientRect();
        if (!rect) return;
        const pf = projectedFrameRef.current;
        const placed =
          (pf.layerId ? props.layers.find((l) => l.id === pf.layerId) : null) ??
          selectedLayer;
        if (!placed) return;

        const px = e.clientX - rect.left;
        const py = e.clientY - rect.top;
        const dx = px - pf.cx;
        const dy = py - pf.cy;

        activeHandleDragRef.current = {
          kind,
          layerId: placed.id,
          startDist: Math.max(12, Math.hypot(dx, dy)),
          startScale: placed.scale,
          startAngle: Math.atan2(dy, dx),
          startRot: placed.rotation,
        };
        controlsLockRef.current(true);
        e.currentTarget.setPointerCapture(e.pointerId);
        setGestureStatus(
          kind === 'scale'
            ? `${Math.round(placed.scale * 100)}%`
            : `${Math.round(placed.rotation)}°`,
        );
      },
      [props.layers, selectedLayer],
    );

    const handleDragRafRef = useRef<number | null>(null);
    const pendingHandleUpdateRef = useRef<{
      layerId: string;
      patch: Partial<PlacedDesign>;
      status: string;
    } | null>(null);

    const moveCornerDrag = useCallback(
      (e: ReactPointerEvent<HTMLButtonElement>) => {
        const drag = activeHandleDragRef.current;
        if (!drag) return;
        e.stopPropagation();
        const rect = wrapperRef.current?.getBoundingClientRect();
        if (!rect) return;
        const pf = projectedFrameRef.current;

        const px = e.clientX - rect.left;
        const py = e.clientY - rect.top;
        const dx = px - pf.cx;
        const dy = py - pf.cy;

        if (drag.kind === 'scale') {
          const curDist = Math.hypot(dx, dy);
          const nextScale = Number(
            THREE.MathUtils.clamp(
              drag.startScale * (curDist / drag.startDist),
              0.25,
              1.65,
            ).toFixed(2),
          );
          pendingHandleUpdateRef.current = {
            layerId: drag.layerId,
            patch: { scale: nextScale },
            status: `${Math.round(nextScale * 100)}%`,
          };
        } else {
          const curAngle = Math.atan2(dy, dx);
          const deltaDeg = ((curAngle - drag.startAngle) * 180) / Math.PI;
          const nextRot = wrapDegrees(drag.startRot + deltaDeg);
          pendingHandleUpdateRef.current = {
            layerId: drag.layerId,
            patch: { rotation: nextRot },
            status: `${nextRot}°`,
          };
        }

        if (handleDragRafRef.current === null) {
          handleDragRafRef.current = window.requestAnimationFrame(() => {
            handleDragRafRef.current = null;
            const pending = pendingHandleUpdateRef.current;
            if (!pending) return;
            pendingHandleUpdateRef.current = null;
            props.onDesignTransform?.(pending.layerId, pending.patch);
            setGestureStatus(pending.status);
          });
        }
      },
      [props],
    );

    const endCornerDrag = useCallback(
      (e: ReactPointerEvent<HTMLButtonElement>) => {
        if (handleDragRafRef.current !== null) {
          window.cancelAnimationFrame(handleDragRafRef.current);
          handleDragRafRef.current = null;
        }
        if (pendingHandleUpdateRef.current) {
          const pending = pendingHandleUpdateRef.current;
          pendingHandleUpdateRef.current = null;
          props.onDesignTransform?.(pending.layerId, pending.patch);
        }
        if (!activeHandleDragRef.current) return;
        e.stopPropagation();
        activeHandleDragRef.current = null;
        controlsLockRef.current(false);
        try {
          e.currentTarget.releasePointerCapture(e.pointerId);
        } catch {
          // ignore
        }
        setGestureStatus(null);
      },
      [props],
    );

    useImperativeHandle(
      ref,
      () => ({
        focusSide: (side) => sceneApiRef.current?.focusSide(side),
        focusPreset: (preset) => sceneApiRef.current?.focusPreset(preset),
        resetCamera: () => sceneApiRef.current?.resetCamera(),
        zoomIn: () => sceneApiRef.current?.zoomIn(),
        zoomOut: () => sceneApiRef.current?.zoomOut(),
        triggerShake: (strength) => sceneApiRef.current?.triggerShake(strength),
        captureSnapshot: () => sceneApiRef.current?.captureSnapshot() ?? null,
        captureDualViews: () =>
          sceneApiRef.current?.captureDualViews() ?? { front: null, back: null },
        exportCustomizedGlb: async () => {
          if (!isWebGLAvailable()) throw new Error('This browser cannot show 3D models.');
          await until(() => sceneApiRef.current !== null, 'The 3D studio took too long to start.');
          return sceneApiRef.current!.exportCustomizedGlb();
        },
        copyCustomizedGarment: async () => {
          if (!isWebGLAvailable()) throw new Error('This browser cannot show 3D models.');
          await until(() => sceneApiRef.current !== null, 'The 3D studio took too long to start.');
          return sceneApiRef.current!.copyCustomizedGarment();
        },
      }),
      [],
    );

    useEffect(() => {
      const el = canvasElRef.current;
      if (!el) return;
      const handleContextLost = (e: Event) => {
        e.preventDefault();
        setContextLost(true);
      };
      const handleContextRestored = () => {
        setContextLost(false);
      };
      el.addEventListener('webglcontextlost', handleContextLost);
      el.addEventListener('webglcontextrestored', handleContextRestored);
      return () => {
        el.removeEventListener('webglcontextlost', handleContextLost);
        el.removeEventListener('webglcontextrestored', handleContextRestored);
      };
    }, []);

    if (!webglAvailable || glError) {
      return (
        <div
          ref={wrapperRef}
          className="relative flex h-full w-full flex-col items-center justify-center gap-4 overflow-hidden bg-[#F4F5F7] p-4 sm:p-6 dark:bg-[#080E27]"
        >
          <div className="grid w-full max-w-2xl grid-cols-2 gap-3 sm:gap-5">
            {(['front', 'back'] as const).map((side) => (
              <div
                key={side}
                className="flex flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-sm dark:border-[#232E66] dark:bg-[#0B1130]"
              >
                <div className="aspect-[4/4.4] w-full overflow-hidden bg-[#F4F5F7]">
                  <ClothProductThumbnail
                    garment={props.garment}
                    color={props.color}
                    toneHex={props.fabricToneHex}
                    side={side}
                    preferStudioWhite
                    alt={`${props.color} ${props.garment} ${side} studio photo`}
                    className="h-full w-full object-contain p-2"
                  />
                </div>
                <span className="border-t border-[#E2E8F0] py-2 text-center text-[11px] font-semibold uppercase tracking-[0.08em] text-[#475569] dark:border-[#232E66] dark:text-[#A7B0D6]">
                  {side} Photo
                </span>
              </div>
            ))}
          </div>
          <p className="max-w-md text-center text-xs font-medium text-[#475569] dark:text-[#A7B0D6]">
            Showing studio front &amp; back photography because interactive 3D graphics are unavailable on this device.
          </p>
        </div>
      );
    }

    return (
      <div
        ref={wrapperRef}
        className={`relative w-full h-full select-none touch-none overflow-hidden ${
          hoveringDesign || props.interactionMode === 'move'
            ? 'cursor-grab active:cursor-grabbing'
            : 'cursor-move'
        }`}
      >
        <ViewportErrorBoundary onError={() => setGlError(true)}>
          <Canvas
            className="relative z-[1]"
            shadows={!isSoftwareGl}
            dpr={isSoftwareGl ? 1 : [1, typeof window !== 'undefined' && window.innerWidth < 768 ? 1.5 : 2]}
            camera={{ fov: 36, position: [0, 0.24, 3.6], near: 0.1, far: 40 }}
            gl={{
              alpha: true,
              antialias: !isSoftwareGl,
              preserveDrawingBuffer: true,
              powerPreference: 'high-performance',
              toneMapping: THREE.ACESFilmicToneMapping,
              toneMappingExposure: 1.14,
            }}
            onCreated={({ gl }) => {
              gl.outputColorSpace = THREE.SRGBColorSpace;
              canvasElRef.current = gl.domElement;
            }}
          >
            <GarmentStageScene
              {...props}
              isSoftwareGl={isSoftwareGl}
              sceneApiRef={sceneApiRef}
              handleDomRefs={handleDomRefs}
              projectedFrameRef={projectedFrameRef}
              controlsLockRef={controlsLockRef}
              onHoverChange={setHoveringDesign}
              onGestureStatus={setGestureStatus}
              onModelStatus={setModelStatus}
            />
          </Canvas>
        </ViewportErrorBoundary>

        {/* Direct On-Cloth Projected Resize/Rotate Box + Floating Layer Toolbar */}
        <div
          ref={(el) => {
            handleDomRefs.current.container = el;
          }}
          className="absolute inset-0 z-10 pointer-events-none transition-opacity duration-150"
          style={{ opacity: 0 }}
        >
          <svg className="w-full h-full overflow-visible">
            <polygon
              ref={(el) => {
                handleDomRefs.current.svgPolygon = el;
              }}
              fill="none"
              stroke="rgba(168, 85, 247, 0.85)"
              strokeWidth="1.5"
              strokeDasharray="4 4"
            />
            <line
              ref={(el) => {
                handleDomRefs.current.svgRotLine = el;
              }}
              stroke="rgba(192, 132, 252, 0.9)"
              strokeWidth="1.5"
            />
          </svg>

          {(['nw', 'ne', 'se', 'sw'] as const).map((corner) => (
            <button
              key={corner}
              ref={(el) => {
                handleDomRefs.current[corner] = el;
              }}
              type="button"
              aria-label={`${tr('Drag corner to resize graphic')} (${corner})`}
              onPointerDown={(e) => startCornerDrag('scale', e)}
              onPointerMove={moveCornerDrag}
              onPointerUp={endCornerDrag}
              onPointerCancel={endCornerDrag}
              className="absolute top-0 left-0 w-9 h-9 flex items-center justify-center cursor-nwse-resize touch-none group"
            >
              <span className="w-3 h-3 rounded-full bg-white border-2 border-[#A855F7] shadow-md group-hover:scale-125 group-active:scale-125 transition-transform" />
            </button>
          ))}

          <button
            ref={(el) => {
              handleDomRefs.current.rotKnob = el;
            }}
            type="button"
            aria-label={tr('Drag handle to rotate graphic')}
            onPointerDown={(e) => startCornerDrag('rotate', e)}
            onPointerMove={moveCornerDrag}
            onPointerUp={endCornerDrag}
            onPointerCancel={endCornerDrag}
            className="absolute top-0 left-0 w-9 h-9 flex items-center justify-center cursor-grab active:cursor-grabbing touch-none group"
          >
            <span className="w-3.5 h-3.5 rounded-full bg-[#C084FC] border-2 border-[#060A1F] shadow-md group-hover:scale-125 group-active:scale-125 transition-transform" />
          </button>

          {/* Inline Layer Action Bar */}
          {selectedLayer && (
            <div
              ref={(el) => {
                handleDomRefs.current.actionBar = el;
              }}
              onPointerDown={(e) => e.stopPropagation()}
              className="absolute top-0 left-0 flex items-center gap-1 p-1 rounded-xl bg-[#060A1F] border border-[#232E66] shadow-2xl pointer-events-auto"
            >
              <button
                type="button"
                aria-label={tr('Shrink selected design')}
                onClick={() =>
                  props.onDesignTransform?.(selectedLayer.id, {
                    scale: Number(Math.max(0.25, selectedLayer.scale - 0.1).toFixed(2)),
                  })
                }
                className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg text-[#A7B0D6] hover:text-[#F3F1FF] hover:bg-[#121A44] cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label={tr('Enlarge selected design')}
                onClick={() =>
                  props.onDesignTransform?.(selectedLayer.id, {
                    scale: Number(Math.min(1.65, selectedLayer.scale + 0.1).toFixed(2)),
                  })
                }
                className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg text-[#A7B0D6] hover:text-[#F3F1FF] hover:bg-[#121A44] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label={tr('Rotate selected design 15 degrees')}
                onClick={() =>
                  props.onDesignTransform?.(selectedLayer.id, {
                    rotation: wrapDegrees(selectedLayer.rotation + 15),
                  })
                }
                className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg text-[#A7B0D6] hover:text-[#F3F1FF] hover:bg-[#121A44] cursor-pointer"
              >
                <RotateCw className="w-3.5 h-3.5" />
              </button>
              {!isJerseyOnlyGarment(props.garment) &&
                !(selectedLayer.kind && isKitTextKind(selectedLayer.kind)) && (
                  <button
                    type="button"
                    aria-label={tr('Toggle cutout background removal')}
                    title={selectedLayer.removeBg !== false ? tr('BG Cutout ✓') : tr('Remove BG')}
                    onClick={() =>
                      props.onDesignTransform?.(selectedLayer.id, {
                        removeBg: selectedLayer.removeBg === false,
                      })
                    }
                    className={`px-2 min-h-[32px] text-[11px] font-semibold rounded-lg inline-flex items-center gap-1 cursor-pointer ${
                      selectedLayer.removeBg !== false
                        ? 'bg-[#9333EA] text-white'
                        : 'text-[#C084FC] hover:bg-[#121A44]'
                    }`}
                  >
                    <Eraser className="w-3.5 h-3.5" />
                    <span>{props.locale && props.locale !== 'en' ? tr('Background') : 'BG'}</span>
                  </button>
                )}
              {props.onDeleteLayer && (
                <button
                  type="button"
                  aria-label={tr('Delete selected design')}
                  onClick={() => props.onDeleteLayer?.(selectedLayer.id)}
                  className="px-2 min-h-[32px] text-[11px] font-semibold rounded-lg bg-red-600/90 hover:bg-red-500 text-white inline-flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{tr('Delete')}</span>
                </button>
              )}
            </div>
          )}
        </div>

        {gestureStatus && (
          <div className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 z-20 px-3 py-1 bg-[#0B1130] text-[#F3F1FF] border border-[#232E66] rounded-lg shadow-lg text-xs font-mono-tabular">
            {gestureStatus}
          </div>
        )}

        {modelStatus === 'loading' && (
          <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 z-20 px-3 py-1.5 rounded-lg bg-[#080F2B]/90 border border-[#2563EB]/60 text-[11px] font-semibold text-[#93C5FD] shadow-lg">
            {tr('Loading custom 3D model…')}
          </div>
        )}

        {modelStatus === 'error' && (
          <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 z-20 px-3 py-1.5 rounded-lg bg-[#080F2B]/90 border border-amber-500/60 text-[11px] font-semibold text-amber-200 shadow-lg">
            {tr('Custom GLB unavailable — showing built-in 3D garment')}
          </div>
        )}

        {contextLost && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#060A1F] text-[#F3F1FF] p-6">
            <div className="max-w-sm text-center space-y-2">
              <p className="font-display text-lg font-semibold">{tr('3D Graphics Context Paused')}</p>
              <p className="text-sm text-[#A7B0D6]">
                {tr('Restoring the garment studio viewport. Please reload if the display stays paused.')}
              </p>
            </div>
          </div>
        )}
      </div>
    );
  },
);
