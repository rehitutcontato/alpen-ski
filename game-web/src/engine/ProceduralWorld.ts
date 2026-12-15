import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  GraphicsPreset,
  MissionId,
  RunConfig,
  TimeOfDay,
  WeatherType,
} from '../types/game';
import { getSectorStartDist, GRAPHICS_PRESETS } from '../data/catalog';
import { AlpenTextureSuite, createAlpenTextureSuite } from './AlpenVfxAndPost';
import { getPinePartsForLod, PineLodLevel, sharedModelLoader } from './ModelLoader';

export type SurfaceType = 'groomed' | 'ice' | 'powder' | 'crevasse';
export type JibKind = 'down-rail' | 'funbox' | 'rainbow-rail' | 'log-jib';

export interface BiomeInfo {
  name: string;
  inResortZone: boolean;
}

export interface WorldGate {
  index: number;
  x: number;
  absZ: number;
  side: 'left' | 'right';
  color: 'red' | 'blue' | 'cone';
  passed: boolean;
  mesh: THREE.Group;
}

export interface WorldBear {
  id: number;
  baseX: number;
  absZ: number;
  patrolAmp: number;
  phase: number;
  speed: number;
  currentX: number;
  alerted: boolean;
  nearMissAwarded: boolean;
  mesh: THREE.Group;
}

export interface WorldKicker {
  x: number;
  absZ: number;
  width: number;
  length: number;
  height: number;
}

export interface WorldJibFeature {
  id: number;
  kind: JibKind;
  label: string;
  startX: number;
  endX: number;
  startAbsZ: number; // entry (less negative)
  endAbsZ: number; // exit (more negative)
  startRawY: number;
  endRawY: number;
  length: number;
  halfWidth: number;
  heightOffset: number;
  archHeight: number;
}

export interface WorldCrevasse {
  absZCenter: number;
  halfWidthZ: number;
  cleared: boolean;
}

export interface WorldStopZone {
  x: number;
  absZ: number;
  halfW: number;
  halfL: number;
}

export interface ObstacleCollisionResult {
  hit: boolean;
  reason: string;
  kind?: 'tree' | 'rock' | 'chalet' | 'pylon';
  rockSlot?: number;
}

interface TerrainChunk {
  cz: number;
  baseY: number;
  mesh: THREE.Mesh;
  geometry: THREE.BufferGeometry;
  treeIndices: number[];
  rockIndices: number[];
}

interface LiftCableTrack {
  towerAbsZs: number[];
  cableHalfSpanX: number;
  sheaveHeight: number;
}

interface GondolaInstance {
  mesh: THREE.Group;
  trackIdx: number;
  side: -1 | 1;
  t: number;
}

interface StaticBatchEntry {
  x: number;
  rawY: number;
  absZ: number;
  quat: THREE.Quaternion;
  scale: THREE.Vector3;
}

class StaticInstancedBatch {
  private entries: StaticBatchEntry[] = [];
  public mesh: THREE.InstancedMesh | null = null;
  private geo: THREE.BufferGeometry;
  private mat: THREE.Material;
  private castShadow: boolean;
  private receiveShadow: boolean;
  private ownsGeo: boolean;
  private ownsMat: boolean;
  private tmpMat = new THREE.Matrix4();
  private tmpPos = new THREE.Vector3();

  constructor(
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    options: {
      castShadow?: boolean;
      receiveShadow?: boolean;
      ownsGeo?: boolean;
      ownsMat?: boolean;
    } = {}
  ) {
    this.geo = geo;
    this.mat = mat;
    this.castShadow = options.castShadow ?? false;
    this.receiveShadow = options.receiveShadow ?? false;
    this.ownsGeo = options.ownsGeo ?? true;
    this.ownsMat = options.ownsMat ?? false;
  }

  add(
    x: number,
    rawY: number,
    absZ: number,
    quat: THREE.Quaternion = new THREE.Quaternion(),
    scale: THREE.Vector3 = new THREE.Vector3(1, 1, 1)
  ): void {
    this.entries.push({
      x,
      rawY,
      absZ,
      quat: quat.clone(),
      scale: scale.clone(),
    });
  }

  build(parent: THREE.Object3D, originY: number, originZ: number): void {
    if (this.entries.length === 0) return;
    if (this.mesh) {
      parent.remove(this.mesh);
      this.mesh.dispose();
    }
    const im = new THREE.InstancedMesh(this.geo, this.mat, this.entries.length);
    im.castShadow = this.castShadow;
    im.receiveShadow = this.receiveShadow;
    im.frustumCulled = false;
    this.mesh = im;
    this.rebase(originY, originZ);
    parent.add(im);
  }

  setCastShadow(cast: boolean): void {
    this.castShadow = cast;
    if (this.mesh) {
      this.mesh.castShadow = cast;
    }
  }

  setReceiveShadow(receive: boolean): void {
    this.receiveShadow = receive;
    if (this.mesh) {
      this.mesh.receiveShadow = receive;
    }
  }

  rebase(originY: number, originZ: number): void {
    if (!this.mesh) return;
    for (let i = 0; i < this.entries.length; i++) {
      const e = this.entries[i];
      this.tmpPos.set(e.x, e.rawY - originY, e.absZ - originZ);
      this.tmpMat.compose(this.tmpPos, e.quat, e.scale);
      this.mesh.setMatrixAt(i, this.tmpMat);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose(parent: THREE.Object3D): void {
    if (this.mesh) {
      parent.remove(this.mesh);
      this.mesh.dispose();
      this.mesh = null;
    }
    if (this.ownsGeo) {
      this.geo.dispose();
    }
    if (this.ownsMat) {
      this.mat.dispose();
    }
    this.entries = [];
  }
}

const CHUNK_W = 320;
const CHUNK_L = 64;
const REBASE_STEP = 1024;

function smoothstepVal(e0: number, e1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - e0) / Math.max(0.0001, e1 - e0)));
  return t * t * (3 - 2 * t);
}

function zoneBand(cycle: number, start: number, end: number, ramp: number): number {
  return smoothstepVal(start, start + ramp, cycle) * (1 - smoothstepVal(end - ramp, end, cycle));
}

function hash2(x: number, z: number): number {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function valueNoise2D(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function fbm(x: number, z: number): number {
  let v = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < 3; i++) {
    v += amp * (valueNoise2D(x * freq, z * freq) * 2 - 1);
    freq *= 2.05;
    amp *= 0.48;
  }
  return v;
}

function ridgedNoise(x: number, z: number): number {
  let v = 0;
  let amp = 0.55;
  let freq = 1;
  for (let i = 0; i < 3; i++) {
    const n = valueNoise2D(x * freq, z * freq) * 2 - 1;
    const r = 1 - Math.abs(n);
    v += r * r * amp;
    freq *= 2.08;
    amp *= 0.46;
  }
  return v;
}

function createFloodlightPoolTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
    grad.addColorStop(0.0, 'rgba(255, 226, 176, 0.95)');
    grad.addColorStop(0.35, 'rgba(255, 198, 130, 0.52)');
    grad.addColorStop(0.7, 'rgba(255, 178, 108, 0.16)');
    grad.addColorStop(1.0, 'rgba(255, 178, 108, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createChaletWindowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#ffbe5c';
    ctx.fillRect(0, 0, 128, 96);
    const g = ctx.createLinearGradient(0, 0, 0, 96);
    g.addColorStop(0, 'rgba(255, 240, 200, 0.45)');
    g.addColorStop(1, 'rgba(217, 119, 6, 0.35)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 96);

    ctx.fillStyle = '#29190e';
    ctx.fillRect(0, 0, 128, 7);
    ctx.fillRect(0, 89, 128, 7);
    ctx.fillRect(0, 0, 7, 96);
    ctx.fillRect(121, 0, 7, 96);
    ctx.fillRect(61, 0, 6, 96);
    ctx.fillRect(0, 45, 128, 6);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function bakeTransformedPart(
  geo: THREE.BufferGeometry,
  pos: [number, number, number] = [0, 0, 0],
  rot: [number, number, number] = [0, 0, 0],
  scale: [number, number, number] = [1, 1, 1]
): THREE.BufferGeometry {
  const nonIdx = geo.index ? geo.toNonIndexed() : geo.clone();
  geo.dispose();
  const mat = new THREE.Matrix4().compose(
    new THREE.Vector3(...pos),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)),
    new THREE.Vector3(...scale)
  );
  nonIdx.applyMatrix4(mat);
  if (!nonIdx.getAttribute('normal')) {
    nonIdx.computeVertexNormals();
  }
  if (!nonIdx.getAttribute('uv')) {
    const count = nonIdx.getAttribute('position').count;
    nonIdx.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  for (const key of Object.keys(nonIdx.attributes)) {
    if (key !== 'position' && key !== 'normal' && key !== 'uv') {
      nonIdx.deleteAttribute(key);
    }
  }
  return nonIdx;
}

function mergeBakedParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) return new THREE.BoxGeometry(0.5, 0.5, 0.5);
  merged.computeBoundingSphere();
  return merged;
}

function createGraniteBoulderGeometry(): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(1.65, 1);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const rn = ridgedNoise(vx * 0.65 + 4.2, vz * 0.65 + vy * 0.45);
    const scale = 0.66 + rn * 0.64;
    const flattenBottom = vy < -0.35 ? 0.65 : 1.0;
    pos.setXYZ(i, vx * scale, vy * (0.58 + rn * 0.44) * flattenBottom, vz * scale);
  }
  const faceted = geo.index ? geo.toNonIndexed() : geo;
  if (faceted !== geo) geo.dispose();
  faceted.computeVertexNormals();
  faceted.computeBoundingSphere();
  return faceted;
}

function createChaletPartTemplates(): {
  stoneGeo: THREE.BufferGeometry;
  woodGeo: THREE.BufferGeometry;
  roofGeo: THREE.BufferGeometry;
  windowGeo: THREE.BufferGeometry;
} {
  const stoneParts = [
    bakeTransformedPart(new THREE.BoxGeometry(10.4, 6.6, 8.6), [0, -0.9, 0]),
    bakeTransformedPart(new THREE.BoxGeometry(0.95, 2.4, 0.95), [-1.8, 7.7, -1.8]),
  ];

  const woodParts = [
    bakeTransformedPart(new THREE.BoxGeometry(10.0, 2.8, 8.2), [0, 3.8, 0]),
    bakeTransformedPart(new THREE.BoxGeometry(2.1, 0.22, 8.8), [5.6, 2.55, 0]),
    bakeTransformedPart(new THREE.BoxGeometry(0.14, 0.9, 8.7), [6.5, 3.05, 0]),
    bakeTransformedPart(
      new THREE.CylinderGeometry(0.1, 4.9, 2.6, 4),
      [0, 5.95, 0],
      [0, Math.PI / 4, 0],
      [1.05, 1.0, 0.84]
    ),
    bakeTransformedPart(new THREE.BoxGeometry(0.28, 0.34, 10.1), [0, 5.15, 4.12]),
    bakeTransformedPart(new THREE.BoxGeometry(0.28, 0.34, 10.1), [0, 5.15, -4.12]),
  ];

  const roofParts = [
    bakeTransformedPart(new THREE.BoxGeometry(7.2, 0.42, 10.4), [-2.9, 6.2, 0], [0, 0, 0.44]),
    bakeTransformedPart(new THREE.BoxGeometry(7.2, 0.42, 10.4), [2.9, 6.2, 0], [0, 0, -0.44]),
    bakeTransformedPart(new THREE.BoxGeometry(0.85, 0.48, 10.4), [0, 7.6, 0]),
  ];

  const windowParts = [
    bakeTransformedPart(new THREE.PlaneGeometry(4.4, 1.8), [5.04, 3.9, 0], [0, Math.PI / 2, 0]),
    bakeTransformedPart(new THREE.PlaneGeometry(4.0, 1.5), [5.24, 1.35, 0], [0, Math.PI / 2, 0]),
    bakeTransformedPart(new THREE.PlaneGeometry(2.6, 1.5), [0, 3.85, 4.14], [0, 0, 0]),
  ];

  return {
    stoneGeo: mergeBakedParts(stoneParts),
    woodGeo: mergeBakedParts(woodParts),
    roofGeo: mergeBakedParts(roofParts),
    windowGeo: mergeBakedParts(windowParts),
  };
}

function createSafetyFenceTemplate(): {
  poleGeo: THREE.BufferGeometry;
  netGeo: THREE.BufferGeometry;
} {
  const poleParts = [
    bakeTransformedPart(new THREE.CylinderGeometry(0.055, 0.065, 1.75, 6), [0, 0.88, -3.2]),
    bakeTransformedPart(new THREE.CylinderGeometry(0.055, 0.065, 1.75, 6), [0, 0.88, 0]),
    bakeTransformedPart(new THREE.CylinderGeometry(0.055, 0.065, 1.75, 6), [0, 0.88, 3.2]),
  ];
  const netGeo = bakeTransformedPart(new THREE.BoxGeometry(0.08, 1.15, 6.6), [0, 0.92, 0]);
  return {
    poleGeo: mergeBakedParts(poleParts),
    netGeo,
  };
}

function attachBearGallopShader(
  mat: THREE.MeshStandardMaterial,
  uTime: { value: number }
): THREE.MeshStandardMaterial {
  const cloned = mat.clone();
  cloned.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTime;
    shader.vertexShader =
      'uniform float uTime;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         float legZone = smoothstep(0.46, 0.08, position.y);
         float lrPhase = position.x >= 0.0 ? 0.0 : 3.14159265;
         float fbPhase = position.z >= 0.0 ? 0.0 : 3.14159265;
         float stride = uTime * 11.0 + lrPhase + fbPhase;
         transformed.z += sin(stride) * 0.22 * legZone;
         transformed.y += max(0.0, cos(stride)) * 0.07 * legZone;`
      );
  };
  cloned.customProgramCacheKey = () => 'alpen-bear-gallop-v2';
  return cloned;
}

export class ProceduralWorld {
  private scene: THREE.Scene;
  private worldRoot = new THREE.Group();
  private propsRoot = new THREE.Group();
  private chunksRoot = new THREE.Group();

  private startAbsZ = 0;
  private originZ = 0;
  private originY = 0;

  private texSuite: AlpenTextureSuite;
  private ownsTexSuite = false;

  private segX = 44;
  private segZ = 16;

  private chunks = new Map<number, TerrainChunk>();
  private chunkPool: TerrainChunk[] = [];
  private terrainMat: THREE.MeshStandardMaterial | THREE.MeshLambertMaterial;
  private terrainMaterials = new Map<
    string,
    THREE.MeshStandardMaterial | THREE.MeshLambertMaterial
  >();
  private sharedTerrainUniforms: {
    uSnowDetailTex: { value: THREE.Texture };
    uSnowNormalTex: { value: THREE.Texture };
    uSunDir: { value: THREE.Vector3 };
    uSparkleStrength: { value: number };
    uTime: { value: number };
    uNightDarkness: { value: number };
    uUseSSS: { value: number };
  };

  // 3-part synchronized instanced pine forest + grounded AO contact shadows
  private treeTrunkInstanced: THREE.InstancedMesh | null = null;
  private treeFoliageInstanced: THREE.InstancedMesh | null = null;
  private treeSnowInstanced: THREE.InstancedMesh | null = null;
  private treeShadowInstanced: THREE.InstancedMesh | null = null;
  private treeTrunkStdMat: THREE.MeshStandardMaterial | null = null;
  private treeTrunkLambMat: THREE.MeshLambertMaterial | null = null;
  private treeFoliageStdMat: THREE.MeshStandardMaterial | null = null;
  private treeFoliageLambMat: THREE.MeshLambertMaterial | null = null;
  private treeSnowStdMat: THREE.MeshStandardMaterial | null = null;
  private treeSnowLambMat: THREE.MeshLambertMaterial | null = null;
  private treeFoliageMat: THREE.MeshStandardMaterial | null = null;
  private treeShadowMat: THREE.MeshBasicMaterial | null = null;
  private treeCapacity = 960;
  private treeMatrices: THREE.Matrix4[] = [];
  private treeShadowMatrices: THREE.Matrix4[] = [];
  private treeSlotsUsed: boolean[] = [];
  private treeWorldCoords: Array<{ x: number; rawY: number; absZ: number }> = [];

  // Instanced snow-capped alpine granite boulders
  private rockInstanced: THREE.InstancedMesh | null = null;
  private rockStdMat: THREE.MeshStandardMaterial | null = null;
  private rockLambMat: THREE.MeshLambertMaterial | null = null;
  private rockCapacity = 260;
  private rockMatrices: THREE.Matrix4[] = [];
  private rockSlotsUsed: boolean[] = [];
  private rockWorldCoords: Array<{
    x: number;
    absZ: number;
    radX: number;
    radZ: number;
    topY: number;
  }> = [];

  // Additional static obstacle footprints (chalets & lift pylons)
  private chaletObstacles: Array<{ x: number; absZ: number; rawY: number }> = [];
  private pylonObstacles: Array<{ x: number; absZ: number; rawY: number }> = [];

  private currentPineLod: PineLodLevel = 'high';
  private currentTreeDensity = 0.8;
  private lastPlayerLocalZ = 0;
  private zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
  private tmpDummy = new THREE.Object3D();
  private tmpShDummy = new THREE.Object3D();
  private tmpUpVec = new THREE.Vector3(0, 1, 0);
  private tmpSlopeNorm = new THREE.Vector3();

  // Dynamic chunk grid scratch buffers
  private gridCols = 47;
  private gridRows = 19;
  private chunkGridX = new Float32Array(47 * 19);
  private chunkGridY = new Float32Array(47 * 19);
  private chunkGridZ = new Float32Array(47 * 19);
  private chunkGridCenterX = new Float32Array(19);

  private gates: WorldGate[] = [];
  private bears: WorldBear[] = [];
  private kickers: WorldKicker[] = [];
  private jibs: WorldJibFeature[] = [];
  private crevasses: WorldCrevasse[] = [];
  private stopZone: WorldStopZone | null = null;
  private finishAbsZ: number | null = null;

  private liftTracks: LiftCableTrack[] = [];
  private gondolas: GondolaInstance[] = [];
  private dynamicMarkers: THREE.Object3D[] = [];
  private staticBatches: StaticInstancedBatch[] = [];
  private gateBeaconGeo: THREE.RingGeometry | null = null;
  private extraDisposables: Array<{ dispose(): void }> = [];

  // Static batch collectors populated during buildStaticRunFeatures()
  private chaletStoneBatch!: StaticInstancedBatch;
  private chaletWoodBatch!: StaticInstancedBatch;
  private chaletRoofBatch!: StaticInstancedBatch;
  private chaletWinBatch!: StaticInstancedBatch;
  private floodPadBatch!: StaticInstancedBatch;
  private floodSteelBatch!: StaticInstancedBatch;
  private floodLampBatch!: StaticInstancedBatch;
  private floodPoolBatch!: StaticInstancedBatch;
  private blueBaliseBatch!: StaticInstancedBatch;
  private redBaliseBatch!: StaticInstancedBatch;
  private fencePoleBatch!: StaticInstancedBatch;
  private fenceNetBatch!: StaticInstancedBatch;
  private kickerStripeBatch!: StaticInstancedBatch;
  private kickerPoleBatch!: StaticInstancedBatch;
  private crevasseShardBatch!: StaticInstancedBatch;
  private crevassePostBatch!: StaticInstancedBatch;
  private pylonPlinthBatch: StaticInstancedBatch | null = null;
  private pylonSteelBatch: StaticInstancedBatch | null = null;

  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private ambientLight: THREE.AmbientLight;
  private sunDir = new THREE.Vector3(-0.74, 0.39, -0.55).normalize();

  // Shared material kit
  private floodPoolTex: THREE.CanvasTexture;
  private floodPoolMat: THREE.MeshBasicMaterial;
  private floodLampMat: THREE.MeshStandardMaterial;
  private chaletWindowTex: THREE.CanvasTexture;
  private chaletWindowMat: THREE.MeshStandardMaterial;
  private chaletWoodMat: THREE.MeshStandardMaterial;
  private chaletStoneMat: THREE.MeshStandardMaterial;
  private chaletRoofMat: THREE.MeshStandardMaterial;
  private sharedSteelMat: THREE.MeshStandardMaterial;
  private sharedCableMat: THREE.MeshStandardMaterial;
  private sharedOrangePadMat: THREE.MeshStandardMaterial;
  private sharedFenceNetMat: THREE.MeshStandardMaterial;
  private sharedBlueBaliseMat: THREE.MeshStandardMaterial;
  private sharedRedBaliseMat: THREE.MeshStandardMaterial;
  private sharedKickerStripeMat: THREE.MeshBasicMaterial;
  private sharedKickerPoleMat: THREE.MeshStandardMaterial;
  private sharedCrevasseIceMat: THREE.MeshStandardMaterial;
  private sharedCrevassePostMat: THREE.MeshStandardMaterial;
  private sharedJibRailMat: THREE.MeshStandardMaterial;
  private sharedJibBoxMat: THREE.MeshStandardMaterial;
  private sharedJibRainbowMat: THREE.MeshStandardMaterial;
  private sharedJibLogMat: THREE.MeshStandardMaterial;

  private gateBeaconMats = new Map<string, THREE.MeshBasicMaterial>();
  private sharedBlueGateMat: THREE.MeshStandardMaterial | null = null;

  // Noite Tenebrosa horror cues
  private nightHorror = false;
  private nightEyeCoreInst: THREE.InstancedMesh | null = null;
  private nightEyeHaloInst: THREE.InstancedMesh | null = null;
  private nightEyeDummy = new THREE.Object3D();
  private eyePairs: {
    timer: number;
    on: boolean;
    absZ: number;
    x: number;
    y: number;
    gap: number;
    colorIdx: number;
  }[] = [];
  private nightEyeMaterials: THREE.Material[] = [];
  private chaser: {
    mesh: THREE.Group;
    rimLight: THREE.PointLight;
    eyeLight: THREE.PointLight;
    absZ: number;
    x: number;
    speed: number;
    started: boolean;
    time: number;
  } | null = null;

  private runConfig: RunConfig;
  private graphicsPreset: GraphicsPreset;
  private drawChunks = 8;
  private forceNoShadows = false;

  constructor(
    scene: THREE.Scene,
    config: RunConfig,
    preset: GraphicsPreset,
    texSuite?: AlpenTextureSuite
  ) {
    this.scene = scene;
    this.runConfig = config;
    this.graphicsPreset = preset;
    const cfg = GRAPHICS_PRESETS[preset];
    this.drawChunks = cfg.drawDistanceChunks;
    this.currentPineLod = cfg.pineLod;
    this.currentTreeDensity = cfg.treeDensity;
    this.segX = cfg.terrainSegX;
    this.segZ = cfg.terrainSegZ;
    this.resizeChunkGridBuffers(this.segX, this.segZ);

    if (texSuite) {
      this.texSuite = texSuite;
    } else {
      this.texSuite = createAlpenTextureSuite(preset === 'baixo' || preset === 'potato');
      this.ownsTexSuite = true;
    }

    this.sharedTerrainUniforms = {
      uSnowDetailTex: { value: this.texSuite.snowDetailTex },
      uSnowNormalTex: { value: this.texSuite.snowNormalTex },
      uSunDir: { value: this.sunDir.clone() },
      uSparkleStrength: { value: 0.72 },
      uTime: { value: 0 },
      uNightDarkness: { value: 0 },
      uUseSSS: { value: cfg.enableSnowSSS ? 1.0 : 0.0 },
    };

    this.scene.add(this.worldRoot);
    this.worldRoot.add(this.chunksRoot);
    this.worldRoot.add(this.propsRoot);

    this.terrainMat = this.getOrCreateTerrainMaterial(cfg.shaderTier, cfg.enableSnowSSS);

    // Shared material kit
    this.floodPoolTex = createFloodlightPoolTexture();
    this.floodPoolMat = new THREE.MeshBasicMaterial({
      map: this.floodPoolTex,
      color: 0xffd296,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    this.floodLampMat = new THREE.MeshStandardMaterial({
      color: 0xfff7ed,
      emissive: 0xffbe6b,
      emissiveIntensity: 0.2,
      roughness: 0.2,
    });
    this.chaletWindowTex = createChaletWindowTexture();
    this.chaletWindowMat = new THREE.MeshStandardMaterial({
      map: this.chaletWindowTex,
      color: 0xffffff,
      emissive: 0xffa73b,
      emissiveMap: this.chaletWindowTex,
      emissiveIntensity: 0.9,
      roughness: 0.22,
      metalness: 0.1,
    });
    this.chaletWoodMat = new THREE.MeshStandardMaterial({
      map: this.texSuite.chaletWoodTex,
      color: 0xd6b59c,
      roughness: 0.82,
    });
    this.chaletStoneMat = new THREE.MeshStandardMaterial({
      map: this.texSuite.chaletStoneTex,
      color: 0xcbd5e1,
      roughness: 0.88,
    });
    this.chaletRoofMat = new THREE.MeshStandardMaterial({ color: 0xf4f8ff, roughness: 0.65 });
    this.sharedSteelMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      metalness: 0.82,
      roughness: 0.3,
    });
    this.sharedCableMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.88,
      roughness: 0.32,
    });
    this.sharedOrangePadMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.55 });
    this.sharedFenceNetMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0x7c2d12,
      emissiveIntensity: 0.28,
      roughness: 0.52,
      transparent: true,
      opacity: 0.78,
    });
    this.sharedBlueBaliseMat = new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: 0x0369a1,
      emissiveIntensity: 0.35,
      roughness: 0.35,
    });
    this.sharedRedBaliseMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0x991b1b,
      emissiveIntensity: 0.35,
      roughness: 0.35,
    });
    this.sharedKickerStripeMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
    });
    this.sharedKickerPoleMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.8,
    });
    this.sharedCrevasseIceMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.35,
      roughness: 0.14,
      metalness: 0.15,
      flatShading: true,
      transparent: true,
      opacity: 0.86,
    });
    this.sharedCrevassePostMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 1.85,
    });
    this.sharedJibRailMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xca8a04,
      emissiveIntensity: 0.35,
      metalness: 0.86,
      roughness: 0.18,
    });
    this.sharedJibBoxMat = new THREE.MeshStandardMaterial({
      map: this.texSuite.jibDeckTex,
      color: 0xffffff,
      roughness: 0.32,
      metalness: 0.25,
    });
    this.sharedJibRainbowMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.55,
      metalness: 0.84,
      roughness: 0.16,
    });
    this.sharedJibLogMat = new THREE.MeshStandardMaterial({
      map: this.texSuite.barkTex,
      color: 0x9a7b63,
      roughness: 0.88,
    });

    this.hemiLight = new THREE.HemisphereLight(0xd8ecff, 0x4d739e, 0.88);
    this.ambientLight = new THREE.AmbientLight(0xcbd5e1, 0.24);
    this.sunLight = new THREE.DirectionalLight(0xfff8eb, 2.35);
    this.sunLight.castShadow = cfg.shadows;
    this.sunLight.shadow.mapSize.set(cfg.shadowSize, cfg.shadowSize);
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.03;
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 230;
    const d = cfg.shadowFrustum;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;

    this.scene.add(this.hemiLight, this.ambientLight, this.sunLight, this.sunLight.target);

    const startDist = config.mode === 'free' ? getSectorStartDist(config.startSector) : 0;
    this.startAbsZ = -startDist;
    this.originZ = -startDist;
    this.originY = this.getRawHeight(0, this.originZ);

    this.initStaticBatches();
    this.applyAtmosphere(config.timeOfDay, config.weather);
    this.initTreeAndRockInstancing();
    this.buildStaticRunFeatures();
    this.initNightHorror(config.timeOfDay);
    this.updateChunks(0);
  }

  private resizeChunkGridBuffers(segX: number, segZ: number): void {
    this.gridCols = segX + 3;
    this.gridRows = segZ + 3;
    const total = this.gridCols * this.gridRows;
    this.chunkGridX = new Float32Array(total);
    this.chunkGridY = new Float32Array(total);
    this.chunkGridZ = new Float32Array(total);
    this.chunkGridCenterX = new Float32Array(this.gridRows);
  }

  applyTextures(texSuite: AlpenTextureSuite): void {
    this.texSuite = texSuite;
    this.sharedTerrainUniforms.uSnowDetailTex.value = texSuite.snowDetailTex;
    this.sharedTerrainUniforms.uSnowNormalTex.value = texSuite.snowNormalTex;
    this.chaletWoodMat.map = texSuite.chaletWoodTex;
    this.chaletWoodMat.needsUpdate = true;
    this.chaletStoneMat.map = texSuite.chaletStoneTex;
    this.chaletStoneMat.needsUpdate = true;
    this.sharedJibBoxMat.map = texSuite.jibDeckTex;
    this.sharedJibBoxMat.needsUpdate = true;
    this.sharedJibLogMat.map = texSuite.barkTex;
    this.sharedJibLogMat.needsUpdate = true;
    if (this.treeTrunkStdMat) {
      this.treeTrunkStdMat.map = texSuite.barkTex;
      this.treeTrunkStdMat.needsUpdate = true;
    }
    if (this.treeTrunkLambMat) {
      this.treeTrunkLambMat.map = texSuite.barkTex;
      this.treeTrunkLambMat.needsUpdate = true;
    }
    if (this.treeShadowMat) {
      this.treeShadowMat.map = texSuite.contactShadowTex;
      this.treeShadowMat.needsUpdate = true;
    }
  }

  private initStaticBatches(): void {
    const shadows = GRAPHICS_PRESETS[this.graphicsPreset].shadows;
    const chaletParts = createChaletPartTemplates();

    this.chaletStoneBatch = new StaticInstancedBatch(chaletParts.stoneGeo, this.chaletStoneMat, {
      castShadow: shadows,
      receiveShadow: shadows,
    });
    this.chaletWoodBatch = new StaticInstancedBatch(chaletParts.woodGeo, this.chaletWoodMat, {
      castShadow: shadows,
      receiveShadow: shadows,
    });
    this.chaletRoofBatch = new StaticInstancedBatch(chaletParts.roofGeo, this.chaletRoofMat, {
      castShadow: shadows,
      receiveShadow: shadows,
    });
    this.chaletWinBatch = new StaticInstancedBatch(chaletParts.windowGeo, this.chaletWindowMat);

    const padGeo = bakeTransformedPart(new THREE.CylinderGeometry(0.32, 0.34, 1.4, 8), [0, 0.7, 0]);
    const steelParts = [
      bakeTransformedPart(new THREE.CylinderGeometry(0.08, 0.14, 8.6, 8), [0, 4.3, 0]),
      bakeTransformedPart(new THREE.BoxGeometry(1.1, 0.12, 0.14), [-0.5, 8.5, 0]),
    ];
    const steelGeo = mergeBakedParts(steelParts);
    const lampGeo = bakeTransformedPart(
      new THREE.BoxGeometry(0.55, 0.22, 0.38),
      [-0.95, 8.42, 0],
      [0, 0, 0.35]
    );
    const poolGeo = new THREE.PlaneGeometry(34, 34);
    poolGeo.rotateX(-Math.PI / 2);

    this.floodPadBatch = new StaticInstancedBatch(padGeo, this.sharedOrangePadMat);
    this.floodSteelBatch = new StaticInstancedBatch(steelGeo, this.sharedSteelMat, {
      castShadow: shadows,
    });
    this.floodLampBatch = new StaticInstancedBatch(lampGeo, this.floodLampMat);
    this.floodPoolBatch = new StaticInstancedBatch(poolGeo, this.floodPoolMat);

    const baliseGeo = new THREE.CylinderGeometry(0.055, 0.055, 1.85, 6);
    this.blueBaliseBatch = new StaticInstancedBatch(baliseGeo, this.sharedBlueBaliseMat, {
      ownsGeo: false,
    });
    this.redBaliseBatch = new StaticInstancedBatch(baliseGeo, this.sharedRedBaliseMat, {
      ownsGeo: true,
    });

    const fenceTpl = createSafetyFenceTemplate();
    this.fencePoleBatch = new StaticInstancedBatch(fenceTpl.poleGeo, this.sharedOrangePadMat);
    this.fenceNetBatch = new StaticInstancedBatch(fenceTpl.netGeo, this.sharedFenceNetMat);

    const stripeGeo = new THREE.PlaneGeometry(10.0, 0.78);
    stripeGeo.rotateX(-Math.PI / 2);
    const kickerPoleGeo = new THREE.CylinderGeometry(0.07, 0.07, 2.4, 8);
    const shardGeo = new THREE.ConeGeometry(1.15, 3.2, 5).toNonIndexed();
    shardGeo.computeVertexNormals();
    const postGeo = new THREE.BoxGeometry(0.45, 2.8, 0.45);

    this.kickerStripeBatch = new StaticInstancedBatch(stripeGeo, this.sharedKickerStripeMat);
    this.kickerPoleBatch = new StaticInstancedBatch(kickerPoleGeo, this.sharedKickerPoleMat);
    this.crevasseShardBatch = new StaticInstancedBatch(shardGeo, this.sharedCrevasseIceMat);
    this.crevassePostBatch = new StaticInstancedBatch(postGeo, this.sharedCrevassePostMat);

    this.staticBatches.push(
      this.chaletStoneBatch,
      this.chaletWoodBatch,
      this.chaletRoofBatch,
      this.chaletWinBatch,
      this.floodPadBatch,
      this.floodSteelBatch,
      this.floodLampBatch,
      this.floodPoolBatch,
      this.blueBaliseBatch,
      this.redBaliseBatch,
      this.fencePoleBatch,
      this.fenceNetBatch,
      this.kickerStripeBatch,
      this.kickerPoleBatch,
      this.crevasseShardBatch,
      this.crevassePostBatch
    );
  }

  private getOrCreateTerrainMaterial(
    tier: GraphicsPreset,
    useSSS = true
  ): THREE.MeshStandardMaterial | THREE.MeshLambertMaterial {
    const key = `${tier}-${useSSS ? 'sss' : 'nosss'}`;
    const existing = this.terrainMaterials.get(key);
    if (existing) return existing;

    const u = this.sharedTerrainUniforms;

    if (tier === 'potato') {
      const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uSunDir = u.uSunDir;
        shader.uniforms.uNightDarkness = u.uNightDarkness;

        shader.vertexShader =
          'attribute vec4 aTerrainMeta;\nvarying vec4 vTerrainMeta;\nvarying vec3 vTerrainNorm;\n' +
          shader.vertexShader.replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
             vTerrainMeta = aTerrainMeta;
             vTerrainNorm = normalize(normal + vec3(1e-5));`
          );

        shader.fragmentShader =
          'uniform vec3 uSunDir;\nuniform float uNightDarkness;\nvarying vec4 vTerrainMeta;\nvarying vec3 vTerrainNorm;\n' +
          shader.fragmentShader.replace(
            '#include <color_fragment>',
            `#include <color_fragment>
             float absLat = abs(vTerrainMeta.x);
             float groomedZone = 1.0 - smoothstep(15.0, 20.5, absLat);
             float corduroy = sin(vTerrainMeta.x * 24.0) * groomedZone * (1.0 - vTerrainMeta.w);
             diffuseColor.rgb *= (0.985 + 0.015 * corduroy);

             float cliffSlope = 1.0 - smoothstep(0.46, 0.64, vTerrainNorm.y);
             float steepCliff = cliffSlope * smoothstep(48.0, 66.0, absLat);
             if (steepCliff > 0.01) {
               diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.32, 0.38, 0.46), steepCliff * 0.82);
             }
             float sunGraze = dot(normalize(vTerrainNorm + vec3(1e-5)), normalize(uSunDir + vec3(1e-5)));
             float coolTrough = clamp(-sunGraze, 0.0, 1.0) * (1.0 - uNightDarkness * 0.85);
             diffuseColor.rgb *= mix(vec3(1.0), vec3(0.87, 0.93, 1.0), coolTrough * 0.25);`
          );
      };
      mat.customProgramCacheKey = () => 'alpen-terrain-potato-v6';
      this.terrainMaterials.set(key, mat);
      return mat;
    }

    if (tier === 'baixo') {
      const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uSnowDetailTex = u.uSnowDetailTex;
        shader.uniforms.uSunDir = u.uSunDir;
        shader.uniforms.uNightDarkness = u.uNightDarkness;

        shader.vertexShader =
          'attribute vec4 aTerrainMeta;\nvarying vec4 vTerrainMeta;\nvarying vec3 vTerrainNorm;\n' +
          shader.vertexShader.replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
             vTerrainMeta = aTerrainMeta;
             vTerrainNorm = normalize(normal + vec3(1e-5));`
          );

        shader.fragmentShader =
          'uniform sampler2D uSnowDetailTex;\nuniform vec3 uSunDir;\nuniform float uNightDarkness;\nvarying vec4 vTerrainMeta;\nvarying vec3 vTerrainNorm;\n' +
          shader.fragmentShader.replace(
            '#include <color_fragment>',
            `#include <color_fragment>
             float pisteLat = vTerrainMeta.x;
             float absWorldZ = vTerrainMeta.y;
             float worldX = vTerrainMeta.z;
             float iceCrevMask = vTerrainMeta.w;
             vec2 wXZ = vec2(worldX, absWorldZ);

             float absLat = abs(pisteLat);
             float groomedZone = 1.0 - smoothstep(15.0, 20.5, absLat);
             float offPiste = smoothstep(15.5, 25.0, absLat);

             vec4 tDrift = texture2D(uSnowDetailTex, wXZ * 0.048);
             float corduroy = sin(pisteLat * 24.0) * groomedZone * (1.0 - iceCrevMask);
             diffuseColor.rgb *= (0.982 + 0.018 * corduroy + (tDrift.r - 0.5) * 0.02);

             float tX = sin(absWorldZ * 0.044) * 5.4;
             float trackIndent = (1.0 - smoothstep(0.08, 0.24, abs(pisteLat - tX))) * groomedZone * (1.0 - iceCrevMask);
             diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.84, 0.91, 0.99), trackIndent * 0.6);

             vec3 sastrugiTint = mix(vec3(0.85, 0.92, 1.0), vec3(1.0), tDrift.g);
             diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * sastrugiTint, offPiste * 0.42);

             float cliffSlope = 1.0 - smoothstep(0.46, 0.64, vTerrainNorm.y);
             float cliffBand = smoothstep(48.0, 66.0, absLat);
             float snowLedge = smoothstep(0.58, 0.72, vTerrainNorm.y + (tDrift.b - 0.5) * 0.16);
             float steepCliff = clamp(cliffSlope * cliffBand * (1.0 - snowLedge * 0.65), 0.0, 1.0);
             if (steepCliff > 0.01) {
               vec3 graniteCol = mix(vec3(0.24, 0.29, 0.37), vec3(0.46, 0.52, 0.60), tDrift.b);
               diffuseColor.rgb = mix(diffuseColor.rgb, graniteCol, steepCliff * 0.85);
             }

             float sunGraze = dot(normalize(vTerrainNorm + vec3(1e-5)), normalize(uSunDir + vec3(1e-5)));
             float coolTrough = clamp(-sunGraze, 0.0, 1.0) * (1.0 - uNightDarkness * 0.85);
             diffuseColor.rgb *= mix(vec3(1.0), vec3(0.86, 0.92, 1.0), coolTrough * 0.28);`
          );
      };
      mat.customProgramCacheKey = () => 'alpen-terrain-baixo-v6';
      this.terrainMaterials.set(key, mat);
      return mat;
    }

    const isMedio = tier === 'medio';
    const isUltraTier = tier === 'ultra' || tier === 'ultra4k';
    const isUltra4k = tier === 'ultra4k';

    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: isMedio ? 0.68 : isUltraTier ? 0.6 : 0.64,
      metalness: isMedio ? 0.02 : 0.04,
      envMapIntensity: isMedio ? 0.0 : isUltraTier ? 0.22 : 0.12,
      flatShading: false,
    });

    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uSnowDetailTex = u.uSnowDetailTex;
      shader.uniforms.uSnowNormalTex = u.uSnowNormalTex;
      shader.uniforms.uSunDir = u.uSunDir;
      shader.uniforms.uSparkleStrength = u.uSparkleStrength;
      shader.uniforms.uTime = u.uTime;
      shader.uniforms.uNightDarkness = u.uNightDarkness;
      shader.uniforms.uUseSSS = u.uUseSSS;

      shader.vertexShader =
        'attribute vec4 aTerrainMeta;\n' +
        'varying vec4 vTerrainMeta;\n' +
        'varying vec3 vTerrainNorm;\n' +
        (isMedio ? '' : 'varying vec3 vViewWorldX;\nvarying vec3 vViewWorldZ;\n') +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           vTerrainMeta = aTerrainMeta;
           vTerrainNorm = normalize(normal + vec3(1e-5));` +
            (isMedio
              ? ''
              : `\n           vViewWorldX = normalize((viewMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz + vec3(1e-5));
           vViewWorldZ = normalize((viewMatrix * vec4(0.0, 0.0, 1.0, 0.0)).xyz + vec3(1e-5));`)
        );

      let frag =
        'uniform sampler2D uSnowDetailTex;\n' +
        'uniform sampler2D uSnowNormalTex;\n' +
        'uniform vec3 uSunDir;\n' +
        'uniform float uSparkleStrength;\n' +
        'uniform float uTime;\n' +
        'uniform float uNightDarkness;\n' +
        'uniform float uUseSSS;\n' +
        'varying vec4 vTerrainMeta;\n' +
        'varying vec3 vTerrainNorm;\n' +
        (isMedio ? '' : 'varying vec3 vViewWorldX;\nvarying vec3 vViewWorldZ;\n') +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           float pisteLat = vTerrainMeta.x;
           float absWorldZ = vTerrainMeta.y;
           float worldX = vTerrainMeta.z;
           float iceCrevMask = vTerrainMeta.w;
           vec2 wXZ = vec2(worldX, absWorldZ);

           float absLat = abs(pisteLat);
           float groomedZone = 1.0 - smoothstep(15.0, 20.5, absLat);
           float offPiste = smoothstep(15.5, 25.0, absLat);

           vec4 fineSample = texture2D(uSnowDetailTex, wXZ * 0.42);
           vec4 driftSample = texture2D(uSnowDetailTex, wXZ * vec2(0.065, 0.042));

           float phase = pisteLat * 24.0;
           float corduroy = sin(phase) * groomedZone * (1.0 - iceCrevMask);
           diffuseColor.rgb *= (0.982 + 0.018 * corduroy + (fineSample.r - 0.5) * 0.025);

           float trackIndent = 0.0;
           for (int k = 0; k < 2; k++) {
             float fk = float(k);
             float tX = sin(absWorldZ * (0.044 + fk * 0.011) + fk * 1.9) * (5.2 + fk * 3.4);
             float dT = abs(pisteLat - tX);
             trackIndent += (1.0 - smoothstep(0.08, 0.24, dT)) * groomedZone;
           }
           trackIndent = clamp(trackIndent, 0.0, 1.0) * (1.0 - iceCrevMask);
           diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.84, 0.91, 0.99), trackIndent * 0.65);

           vec3 sastrugiShadowTint = mix(vec3(0.84, 0.91, 0.99), vec3(1.0), driftSample.g);
           diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * sastrugiShadowTint, offPiste * 0.45);

           float rockBlend = ${
             isMedio
               ? 'driftSample.b'
               : 'texture2D(uSnowDetailTex, wXZ * 0.019).b * 0.62 + driftSample.b * 0.38'
           };
           float cliffSlope = 1.0 - smoothstep(0.46, 0.64, vTerrainNorm.y);
           float cliffBand = smoothstep(48.0, 66.0, absLat);
           float snowLedge = smoothstep(0.58, 0.72, vTerrainNorm.y + (rockBlend - 0.5) * 0.18);
           float steepCliff = clamp(cliffSlope * cliffBand * (1.0 - snowLedge * 0.65), 0.0, 1.0);
           if (steepCliff > 0.01) {
             vec3 graniteCol = mix(vec3(0.24, 0.29, 0.37), vec3(0.46, 0.52, 0.60), rockBlend);
             diffuseColor.rgb = mix(diffuseColor.rgb, graniteCol, steepCliff * 0.85);
           }

           float sunGraze = dot(normalize(vTerrainNorm + vec3(1e-5)), normalize(uSunDir + vec3(1e-5)));
           float coolTrough = clamp(-sunGraze, 0.0, 1.0) * (1.0 - uNightDarkness * 0.85);
           diffuseColor.rgb *= mix(vec3(1.0), vec3(0.86, 0.92, 1.0), coolTrough * 0.28);`
        );

      if (!isMedio) {
        frag = frag
          .replace(
            '#include <normal_fragment_maps>',
            `#include <normal_fragment_maps>
             float nLat = vTerrainMeta.x;
             float nAbsZ = vTerrainMeta.y;
             float nWX = vTerrainMeta.z;
             vec2 nXZ = vec2(nWX, nAbsZ);
             float nAbsLat = abs(nLat);
             float nGroomed = 1.0 - smoothstep(15.0, 20.5, nAbsLat);
             float nOffPiste = smoothstep(15.5, 25.0, nAbsLat);
             float nCliff = (1.0 - smoothstep(0.46, 0.64, vTerrainNorm.y)) * smoothstep(48.0, 66.0, nAbsLat);
             float nIceMask = vTerrainMeta.w;
             float nightCalm = 1.0 - uNightDarkness * 0.45;

             float dHdx = cos(nLat * 24.0) * 0.085 * nGroomed * (1.0 - nIceMask) * nightCalm;
             float dHdz = 0.0;

             for (int k = 0; k < 2; k++) {
               float fk = float(k);
               float tX = sin(nAbsZ * (0.044 + fk * 0.011) + fk * 1.9) * (5.2 + fk * 3.4);
               float dLat = nLat - tX;
               float profile = exp(-(dLat * dLat) / 0.025);
               dHdx += (-dLat * 6.5) * profile * nGroomed * (1.0 - nIceMask) * nightCalm;
             }

             vec3 bakedN = texture2D(uSnowNormalTex, nXZ * ${isUltra4k ? '0.16' : '0.11'}).xyz * 2.0 - 1.0;
             float sWeight = (0.06 + nOffPiste * 0.48) * nightCalm;
             dHdx += bakedN.x * sWeight + (fineSample.b - driftSample.b) * 1.45 * nCliff;
             dHdz += bakedN.y * sWeight + (fineSample.r - driftSample.r) * 0.30;

             vec3 rawGeomNorm = normalize(normal + vec3(1e-5));
             vec3 worldBumpVec = vViewWorldX * (-dHdx) + vViewWorldZ * (-dHdz);
             worldBumpVec -= rawGeomNorm * dot(rawGeomNorm, worldBumpVec);
             float bumpFade = 1.0 - smoothstep(28.0, 155.0, length(vViewPosition));
             float maxBump = mix(0.22, 0.12, uNightDarkness);
             normal = normalize(rawGeomNorm + clamp(worldBumpVec * bumpFade, vec3(-maxBump), vec3(maxBump)) + vec3(1e-5));`
          )
          .replace(
            '#include <roughnessmap_fragment>',
            `#include <roughnessmap_fragment>
             float iceFactor = clamp(vTerrainMeta.w, 0.0, 1.0);
             float cordRough = (1.0 - smoothstep(15.0, 20.5, abs(vTerrainMeta.x))) * sin(vTerrainMeta.x * 24.0) * 0.05;
             float cliffRough = (1.0 - smoothstep(0.46, 0.64, vTerrainNorm.y)) * smoothstep(48.0, 66.0, abs(vTerrainMeta.x));
             float snowR = clamp(roughnessFactor + cordRough, 0.16, 0.94);
             roughnessFactor = clamp(mix(mix(snowR, 0.10, iceFactor), 0.92, cliffRough), 0.10, 0.96);`
          );
      }

      if (!isMedio && (useSSS || isUltraTier)) {
        frag = frag.replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
           vec3 viewDirSafe = normalize(vViewPosition + vec3(1e-5));
           vec3 normSafe = normalize(normal + vec3(1e-5));
           vec3 sunSafe = normalize(uSunDir + vec3(1e-5));
           if (uUseSSS > 0.5) {
             float snowBody = smoothstep(0.55, 0.85, vTerrainNorm.y) * (1.0 - clamp(vTerrainMeta.w, 0.0, 1.0));
             float wrapLight = clamp((dot(vTerrainNorm, sunSafe) + 0.42) / 1.42, 0.0, 1.0);
             float backScatter = pow(max(0.0001, clamp(dot(viewDirSafe, -sunSafe + normSafe * 0.42), 0.0, 1.0)), 2.4);
             float dayMask = 1.0 - uNightDarkness * 0.85;
             totalEmissiveRadiance += vec3(0.40, 0.72, 1.0) * snowBody * dayMask * (wrapLight * 0.085 + backScatter * 0.18);
           }
           ${
             isUltraTier
               ? `if (uSparkleStrength > 0.04) {
             vec2 spUv = vec2(vTerrainMeta.z, vTerrainMeta.y) * ${isUltra4k ? '1.15' : '0.95'};
             float spMask = texture2D(uSnowDetailTex, spUv).a;
             float spFine = texture2D(uSnowDetailTex, spUv * 2.7 + vec2(uTime * 0.01, 0.0)).a;
             float crystal = smoothstep(0.30, 0.86, max(spMask, spFine));
             float glint = pow(max(0.0001, dot(normSafe, viewDirSafe)), 4.0);
             float snowOnly = smoothstep(0.66, 0.88, vTerrainNorm.y);
             float distSpark = 1.0 - smoothstep(10.0, 68.0, length(vViewPosition));
             totalEmissiveRadiance += vec3(0.86, 0.95, 1.0) * crystal * glint * snowOnly * distSpark * uSparkleStrength * ${isUltra4k ? '0.82' : '0.72'};
           }`
               : ''
           }`
        );
      }

      shader.fragmentShader = frag;
    };

    mat.customProgramCacheKey = () => `alpen-terrain-${key}-v6`;
    this.terrainMaterials.set(key, mat);
    return mat;
  }

  getSunDirection(): THREE.Vector3 {
    return this.sunDir;
  }

  getStartAbsZ(): number {
    return this.startAbsZ;
  }

  getOriginZ(): number {
    return this.originZ;
  }

  getOriginY(): number {
    return this.originY;
  }

  /**
   * Varied alpine track centerline (smoothly C1 continuous across 2400m cycles):
   * - Resort: flowing wide curves
   * - Zigzag Forest: sharp technical alternating S-turns
   * - Freestyle Park: broad rhythmic boulevard
   * - Glacier Approach: high-speed straight + drop
   * - Bear Ridge: canyon couloir turns
   */
  getPisteCenterX(absZ: number): number {
    const dist = Math.max(0, -absZ);
    if (this.runConfig.mode === 'academy') {
      if (this.runConfig.missionId === 'M4' || this.runConfig.missionId === 'M6') {
        return Math.sin(dist * 0.004) * 6;
      }
      if (this.runConfig.missionId === 'M2' || this.runConfig.missionId === 'M5') {
        return Math.sin(dist * 0.007) * 14;
      }
      return Math.sin(dist * 0.0045) * 14;
    }

    const cycle = dist % 2400;
    const globalSweep = Math.sin(dist * 0.002618) * 18 + Math.sin(dist * 0.00085) * 10;

    const wResort = zoneBand(cycle, 30, 440, 70);
    const wZigzag = zoneBand(cycle, 460, 950, 75);
    const wPark = zoneBand(cycle, 970, 1430, 70);
    const wRidge = zoneBand(cycle, 1820, 2360, 75);

    const resortCurve = Math.sin(cycle * 0.015) * 16;
    const zigzagCurve = Math.sin((cycle - 460) * 0.036) * 24;
    const parkBoulevard = Math.sin((cycle - 970) * 0.011) * 9;
    const ridgeCouloir = Math.sin((cycle - 1820) * 0.028) * 20;

    return (
      globalSweep +
      resortCurve * wResort +
      zigzagCurve * wZigzag +
      parkBoulevard * wPark +
      ridgeCouloir * wRidge
    );
  }

  getBiomeAt(absZ: number): BiomeInfo {
    if (this.runConfig.mode === 'academy') {
      return { name: 'Ski Academy · Pista Técnica', inResortZone: true };
    }
    const dist = Math.max(0, -absZ);
    const cycle = dist % 2400;
    if (cycle < 480) return { name: 'Resort Piste · Vila Alpina', inResortZone: true };
    if (cycle < 960) return { name: 'Zigzag Forest · Curvas S', inResortZone: false };
    if (cycle < 1450) return { name: 'Freestyle Park · Rails & Big Air', inResortZone: true };
    if (cycle < 1820) return { name: 'Glacier Crevasse · Vala Enorme', inResortZone: false };
    return { name: 'Backcountry Bear Ridge · Couloir', inResortZone: false };
  }

  getCourseAheadHint(absZ: number): string | null {
    if (this.runConfig.mode === 'academy') {
      if (this.runConfig.missionId === 'M6') return 'PARK M6: RAILS & KICKERS À FRENTE';
      return null;
    }
    const dist = Math.max(0, -absZ);
    const cycle = dist % 2400;
    if (cycle >= 255 && cycle <= 325) return 'SUBIDA PANORÂMICA · EMBALE [W / SHIFT]';
    if (cycle >= 435 && cycle <= 540) return 'ZIGZAG TÉCNICO À FRENTE · CARVE FORTE';
    if (cycle >= 670 && cycle <= 735) return 'ROLLER DE SUBIDA NA FLORESTA';
    if (cycle >= 930 && cycle <= 1040) return 'FREESTYLE PARK: RAILS, FUNBOXES & RAINBOW';
    if (cycle >= 1490 && cycle <= 1555) return 'SUBIDA DA GELEIRA · MANTENHA EMBALO';
    if (cycle >= 1860 && cycle <= 1940) return 'TRONCOS & COULOIR DOS URSOS';
    return null;
  }

  private getCrevasseDepthAt(x: number, absZ: number): number {
    if (this.runConfig.mode === 'academy') return 0;
    const dist = Math.max(0, -absZ);
    const cycleIndex = Math.floor(dist / 2400);
    const crevasseCenterDist = cycleIndex * 2400 + 1620;
    const dz = Math.abs(dist - crevasseCenterDist);
    const centerX = this.getPisteCenterX(-crevasseCenterDist);
    if (dz < 7.4 && Math.abs(x - centerX) < 65) {
      const t = 1 - dz / 7.4;
      return 21.5 * Math.pow(t, 0.75);
    }
    return 0;
  }

  private getKickerBoostAt(x: number, absZ: number): number {
    let boost = 0;
    for (let i = 0; i < this.kickers.length; i++) {
      const k = this.kickers[i];
      const relZ = absZ - k.absZ;
      if (relZ < -2.0 || relZ > k.length) continue;
      const dx = Math.abs(x - k.x);
      if (dx >= k.width * 0.5) continue;
      if (relZ >= 0) {
        const t = 1 - relZ / k.length;
        const rampH = Math.pow(t, 1.55) * k.height;
        const sideTaper = 1 - Math.pow(dx / (k.width * 0.5), 3);
        boost = Math.max(boost, rampH * sideTaper);
      } else {
        const dropT = 1 + relZ / 2.0;
        boost = Math.max(boost, k.height * Math.max(0, dropT) * 0.25);
      }
    }

    // Subtle snow entry ramps right before rails/boxes/rainbow so players ride straight onto them cleanly!
    for (let i = 0; i < this.jibs.length; i++) {
      const j = this.jibs[i];
      const relZ = absZ - j.startAbsZ; // positive = before entry
      if (relZ < 0 || relZ > 5.0) continue;
      const dx = Math.abs(x - j.startX);
      const maxW = Math.max(1.25, j.halfWidth + 0.55);
      if (dx >= maxW) continue;
      const t = 1 - relZ / 5.0;
      const entryHeight = j.heightOffset * 0.88 * Math.pow(t, 1.35);
      const sideTaper = 1 - Math.pow(dx / maxW, 2.5);
      boost = Math.max(boost, entryHeight * sideTaper);
    }

    return boost;
  }

  private getClimbProfileOffset(dist: number): number {
    if (this.runConfig.mode === 'academy') return 0;
    const cycle = dist % 2400;
    // Real uphill camelback hills + launch rollers (net positive uphill climb on approach!)
    let offset = 0;
    const climbs: Array<[number, number, number]> = [
      [310, 17.0, 32],
      [720, 19.0, 32],
      [1540, 16.5, 30],
      [2060, 18.0, 32],
    ];
    for (let i = 0; i < climbs.length; i++) {
      const [peak, amp, w] = climbs[i];
      const d = (cycle - peak) / w;
      if (Math.abs(d) < 3.5) {
        offset += amp * Math.exp(-(d * d));
      }
    }
    return offset;
  }

  getRawHeight(x: number, absZ: number): number {
    const dist = Math.max(0, -absZ);
    const baseDrop = -dist * 0.34 - Math.sin(dist * 0.0052) * 8.5 + this.getClimbProfileOffset(dist);
    const centerX = this.getPisteCenterX(absZ);
    const pisteLat = x - centerX;
    const distFromPiste = Math.abs(pisteLat);

    // Banked berm walls proportional to local track curvature
    let bankedBerm = 0;
    if (this.runConfig.mode !== 'academy' && distFromPiste > 3.5 && distFromPiste < 26) {
      const cAhead = this.getPisteCenterX(absZ - 14);
      const cBehind = this.getPisteCenterX(absZ + 14);
      const curv = (cAhead - 2 * centerX + cBehind) / 196; // signed 2nd derivative
      const outerSign = -curv * pisteLat;
      if (outerSign > 0) {
        const latFactor = smoothstepVal(3.5, 17.5, distFromPiste) * (1 - smoothstepVal(20, 26, distFromPiste));
        bankedBerm = Math.min(2.8, outerSign * 42 * latFactor);
      }
    }

    // Halfpipe walls along Freestyle Park sides
    let parkBowl = 0;
    if (this.runConfig.mode !== 'academy') {
      const cycle = dist % 2400;
      const inPark = zoneBand(cycle, 980, 1420, 45);
      if (inPark > 0.01 && distFromPiste > 13 && distFromPiste < 24) {
        const pipeT = smoothstepVal(13, 21, distFromPiste) * (1 - smoothstepVal(21.5, 24, distFromPiste));
        parkBowl = inPark * pipeT * 2.9;
      }
    }

    const corridorMask = Math.min(1, Math.max(0, (distFromPiste - 16) / 26));
    const wallEx = Math.max(0, distFromPiste - 26);
    const bowlWalls = Math.pow(wallEx / 28, 1.58) * 9.5;
    const cliffButtresses =
      Math.max(0, Math.min(1, (distFromPiste - 42) / 55)) *
      ridgedNoise(x * 0.022, absZ * 0.022) *
      22;
    const macroUndulation = fbm(x * 0.014, absZ * 0.014) * (2.0 + corridorMask * 6.8);
    const moguls =
      corridorMask * Math.sin(x * 0.35 + absZ * 0.22) * Math.cos(absZ * 0.28) * 0.52;

    let h =
      baseDrop +
      bankedBerm +
      parkBowl +
      bowlWalls +
      cliffButtresses +
      macroUndulation +
      moguls;
    h += this.getKickerBoostAt(x, absZ);
    h -= this.getCrevasseDepthAt(x, absZ);
    return h;
  }

  getLocalHeight(x: number, localZ: number): number {
    return this.getRawHeight(x, localZ + this.originZ) - this.originY;
  }

  getSurfaceAt(x: number, localZ: number): SurfaceType {
    const absZ = localZ + this.originZ;
    if (this.getCrevasseDepthAt(x, absZ) > 2.2) return 'crevasse';
    const centerX = this.getPisteCenterX(absZ);
    const distFromPiste = Math.abs(x - centerX);
    if (distFromPiste > 21) return 'powder';
    const patch = valueNoise2D(x * 0.06, absZ * 0.06);
    if (this.runConfig.weather === 'neve-firme' && patch > 0.6) return 'ice';
    if (patch > 0.78) return 'ice';
    return 'groomed';
  }

  getSlopeNormal(x: number, localZ: number, out = new THREE.Vector3()): THREE.Vector3 {
    const eps = 0.65;
    const hL = this.getLocalHeight(x - eps, localZ);
    const hR = this.getLocalHeight(x + eps, localZ);
    const hF = this.getLocalHeight(x, localZ - eps);
    const hB = this.getLocalHeight(x, localZ + eps);
    out.set(hL - hR, 2 * eps, hF - hB).normalize();
    return out;
  }

  private getRawSlopeNormal(x: number, absZ: number, out = new THREE.Vector3()): THREE.Vector3 {
    const eps = 0.8;
    const hL = this.getRawHeight(x - eps, absZ);
    const hR = this.getRawHeight(x + eps, absZ);
    const hF = this.getRawHeight(x, absZ - eps);
    const hB = this.getRawHeight(x, absZ + eps);
    out.set(hL - hR, 2 * eps, hF - hB).normalize();
    return out;
  }

  sampleJibCenterAndHeight(
    jib: WorldJibFeature,
    absZ: number
  ): { x: number; rawY: number; localY: number; t: number } {
    const t = THREE.MathUtils.clamp((jib.startAbsZ - absZ) / Math.max(0.1, jib.length), 0, 1);
    const x = THREE.MathUtils.lerp(jib.startX, jib.endX, t);
    const chordY = THREE.MathUtils.lerp(jib.startRawY, jib.endRawY, t);
    const arch = jib.archHeight * Math.sin(t * Math.PI);
    const rawY = chordY + jib.heightOffset + arch;
    return { x, rawY, localY: rawY - this.originY, t };
  }

  getJibFeatures(): WorldJibFeature[] {
    return this.jibs;
  }

  applyAtmosphere(time: TimeOfDay, weather: WeatherType): void {
    let fogColor = 0xb8d7f2;
    let sunColor = 0xfff8eb;
    let sunIntensity = 2.35;
    let hemiSky = 0xd8ecff;
    let hemiGround = 0x4d739e;
    let hemiIntensity = 0.88;
    let ambientIntensity = 0.24;
    let fogDensity = 0.00142;
    let sparkle = 0.78;
    let nightDarkness = 0.0;

    if (time === 'dia') {
      this.sunDir.set(-0.74, 0.39, -0.55).normalize();
    } else if (time === 'entardecer') {
      this.sunDir.set(-0.78, 0.17, -0.6).normalize();
      fogColor = 0xe49b78;
      sunColor = 0xff9b54;
      sunIntensity = 2.25;
      hemiSky = 0x9488c2;
      hemiGround = 0x433959;
      hemiIntensity = 0.84;
      ambientIntensity = 0.28;
      fogDensity = 0.00155;
      sparkle = 0.65;
    } else if (time === 'noite-iluminada') {
      this.sunDir.set(0.55, 0.42, -0.72).normalize();
      fogColor = 0x162742;
      sunColor = 0x9ec5ff;
      sunIntensity = 1.25;
      hemiSky = 0x3b5c8a;
      hemiGround = 0x1a2c47;
      hemiIntensity = 0.68;
      ambientIntensity = 0.28;
      fogDensity = 0.00165;
      sparkle = 0.42;
    } else if (time === 'noite-tenebrosa') {
      this.sunDir.set(0.35, 0.38, -0.85).normalize();
      fogColor = 0x040913;
      sunColor = 0x628bc4;
      sunIntensity = 0.09;
      hemiSky = 0x192a46;
      hemiGround = 0x080f1c;
      hemiIntensity = 0.12;
      ambientIntensity = 0.05;
      fogDensity = 0.00235;
      sparkle = 0.24;
      nightDarkness = 1.0;
    }

    if (weather === 'nevasca') {
      fogDensity = time === 'noite-tenebrosa' ? 0.0052 : 0.0046;
      sparkle *= 0.25;
      if (time === 'dia') {
        fogColor = 0xc2d2e3;
        sunIntensity = 1.35;
      }
    } else if (weather === 'neve-firme') {
      fogDensity *= 0.9;
      sparkle *= 1.15;
    }

    this.scene.fog = new THREE.FogExp2(fogColor, fogDensity);
    this.sunLight.color.setHex(sunColor);
    this.sunLight.intensity = sunIntensity;
    this.hemiLight.color.setHex(hemiSky);
    this.hemiLight.groundColor.setHex(hemiGround);
    this.hemiLight.intensity = hemiIntensity;
    this.ambientLight.intensity = ambientIntensity;

    this.sharedTerrainUniforms.uSunDir.value.copy(this.sunDir);
    this.sharedTerrainUniforms.uSparkleStrength.value = sparkle;
    this.sharedTerrainUniforms.uNightDarkness.value = nightDarkness;

    if (time === 'entardecer') {
      this.floodPoolMat.opacity = 0.48;
      this.floodPoolMat.color.setHex(0xffb76b);
      this.floodLampMat.emissiveIntensity = 3.0;
      this.chaletWindowMat.emissiveIntensity = 2.05;
    } else if (time === 'noite-iluminada') {
      this.floodPoolMat.opacity = 0.68;
      this.floodPoolMat.color.setHex(0xffd89b);
      this.floodLampMat.emissiveIntensity = 3.4;
      this.chaletWindowMat.emissiveIntensity = 2.5;
    } else if (time === 'noite-tenebrosa') {
      this.floodPoolMat.opacity = 0.08;
      this.floodLampMat.emissiveIntensity = 0.35;
      this.chaletWindowMat.emissiveIntensity = 1.35;
    } else {
      this.floodPoolMat.opacity = 0.0;
      this.floodLampMat.emissiveIntensity = 0.15;
      this.chaletWindowMat.emissiveIntensity = 0.45;
    }
  }

  setForceShadowsDisabled(disabled: boolean): void {
    this.forceNoShadows = disabled;
    this.applyGraphics(this.graphicsPreset);
  }

  applyGraphics(preset: GraphicsPreset): void {
    const cfg = GRAPHICS_PRESETS[preset];
    const prevDensity = this.currentTreeDensity;
    const prevSegX = this.segX;
    const prevSegZ = this.segZ;
    this.graphicsPreset = preset;
    this.drawChunks = cfg.drawDistanceChunks;
    this.currentTreeDensity = cfg.treeDensity;
    this.segX = cfg.terrainSegX;
    this.segZ = cfg.terrainSegZ;
    this.sharedTerrainUniforms.uUseSSS.value = cfg.enableSnowSSS ? 1.0 : 0.0;

    const shadows = !this.forceNoShadows && cfg.shadows;
    this.sunLight.castShadow = shadows;
    if (
      this.sunLight.shadow.mapSize.x !== cfg.shadowSize ||
      this.sunLight.shadow.mapSize.y !== cfg.shadowSize
    ) {
      this.sunLight.shadow.mapSize.set(cfg.shadowSize, cfg.shadowSize);
      if (this.sunLight.shadow.map) {
        this.sunLight.shadow.map.dispose();
        this.sunLight.shadow.map = null;
      }
    }
    const d = cfg.shadowFrustum;
    if (this.sunLight.shadow.camera.right !== d) {
      this.sunLight.shadow.camera.left = -d;
      this.sunLight.shadow.camera.right = d;
      this.sunLight.shadow.camera.top = d;
      this.sunLight.shadow.camera.bottom = -d;
      this.sunLight.shadow.camera.updateProjectionMatrix();
    }

    // 1. Rebuild chunk geometries if mesh subdivision tier changed (e.g. Baixo <-> Ultra 4K)
    if (prevSegX !== this.segX || prevSegZ !== this.segZ) {
      for (const chunk of this.chunks.values()) {
        this.chunksRoot.remove(chunk.mesh);
        this.releaseTreeSlots(chunk.treeIndices);
        this.releaseRockSlots(chunk.rockIndices);
        chunk.geometry.dispose();
      }
      this.chunks.clear();
      for (const chunk of this.chunkPool) {
        chunk.geometry.dispose();
      }
      this.chunkPool = [];
      this.resizeChunkGridBuffers(this.segX, this.segZ);
    }

    // 2. Switch terrain material tier live
    const nextTerrainMat = this.getOrCreateTerrainMaterial(cfg.shaderTier, cfg.enableSnowSSS);
    if (this.terrainMat !== nextTerrainMat) {
      this.terrainMat = nextTerrainMat;
      for (const chunk of this.chunks.values()) {
        chunk.mesh.material = nextTerrainMat;
      }
      for (const chunk of this.chunkPool) {
        chunk.mesh.material = nextTerrainMat;
      }
    }
    for (const chunk of this.chunks.values()) {
      chunk.mesh.receiveShadow = shadows;
    }
    for (const chunk of this.chunkPool) {
      chunk.mesh.receiveShadow = shadows;
    }

    // 3. Swap pine geometry LOD if changed
    if (
      this.currentPineLod !== cfg.pineLod &&
      this.treeTrunkInstanced &&
      this.treeFoliageInstanced &&
      this.treeSnowInstanced
    ) {
      this.currentPineLod = cfg.pineLod;
      const parts = getPinePartsForLod(cfg.pineLod);
      this.treeTrunkInstanced.geometry.dispose();
      this.treeTrunkInstanced.geometry = parts.trunkGeo;
      this.treeFoliageInstanced.geometry.dispose();
      this.treeFoliageInstanced.geometry = parts.foliageGeo;
      this.treeSnowInstanced.geometry.dispose();
      this.treeSnowInstanced.geometry = parts.snowGeo;
    }

    // 4. Swap Standard vs Lambert materials for instanced forest & rocks
    const useLambert = cfg.shaderTier === 'baixo' || cfg.shaderTier === 'potato';
    if (this.treeTrunkInstanced && this.treeTrunkStdMat && this.treeTrunkLambMat) {
      this.treeTrunkInstanced.material = useLambert ? this.treeTrunkLambMat : this.treeTrunkStdMat;
      this.treeTrunkInstanced.castShadow = false;
      this.treeTrunkInstanced.receiveShadow = shadows;
    }
    if (this.treeFoliageInstanced && this.treeFoliageStdMat && this.treeFoliageLambMat) {
      this.treeFoliageInstanced.material = useLambert
        ? this.treeFoliageLambMat
        : this.treeFoliageStdMat;
      this.treeFoliageInstanced.castShadow = shadows && cfg.treeShadows;
      this.treeFoliageInstanced.receiveShadow = shadows;
    }
    if (this.treeSnowInstanced && this.treeSnowStdMat && this.treeSnowLambMat) {
      this.treeSnowInstanced.material = useLambert ? this.treeSnowLambMat : this.treeSnowStdMat;
      this.treeSnowInstanced.castShadow = false;
      this.treeSnowInstanced.receiveShadow = shadows;
    }
    if (this.treeShadowInstanced) {
      this.treeShadowInstanced.visible = cfg.contactShadows;
    }
    if (this.rockInstanced && this.rockStdMat && this.rockLambMat) {
      this.rockInstanced.material = useLambert ? this.rockLambMat : this.rockStdMat;
      this.rockInstanced.castShadow = shadows && (preset === 'ultra' || preset === 'ultra4k');
      this.rockInstanced.receiveShadow = shadows;
    }

    for (const batch of [
      this.chaletStoneBatch,
      this.chaletWoodBatch,
      this.chaletRoofBatch,
      this.floodSteelBatch,
      this.pylonSteelBatch,
    ]) {
      if (batch) batch.setCastShadow(shadows);
    }
    for (const batch of [
      this.chaletStoneBatch,
      this.chaletWoodBatch,
      this.chaletRoofBatch,
      this.pylonPlinthBatch,
      this.pylonSteelBatch,
    ]) {
      if (batch) batch.setReceiveShadow(shadows);
    }

    if (this.chaser) {
      this.chaser.rimLight.visible = cfg.enableExtraNightLights;
      this.chaser.eyeLight.visible = cfg.enableExtraNightLights;
    }

    // 5. Repopulate active chunks if density changed & refresh chunk window immediately
    if (Math.abs(prevDensity - cfg.treeDensity) > 0.001 && this.chunks.size > 0) {
      for (const chunk of this.chunks.values()) {
        this.releaseTreeSlots(chunk.treeIndices);
        this.releaseRockSlots(chunk.rockIndices);
        chunk.treeIndices = [];
        chunk.rockIndices = [];
      }
      for (const chunk of this.chunks.values()) {
        this.populateTreesAndRocksForChunk(chunk, chunk.cz);
      }
      this.syncInstanceCounts();
    }
    this.updateChunks(this.lastPlayerLocalZ);
  }

  private initTreeAndRockInstancing(): void {
    const cfg = GRAPHICS_PRESETS[this.graphicsPreset];
    const pineParts = getPinePartsForLod(cfg.pineLod);
    const shadows = !this.forceNoShadows && cfg.shadows;
    const useLambert = cfg.shaderTier === 'baixo' || cfg.shaderTier === 'potato';

    const trunkStd = new THREE.MeshStandardMaterial({
      map: this.texSuite.barkTex,
      color: 0x705139,
      roughness: 0.92,
      metalness: 0.02,
      envMapIntensity: 0.14,
    });
    const trunkLamb = new THREE.MeshLambertMaterial({
      map: this.texSuite.barkTex,
      color: 0x61442f,
    });
    this.treeTrunkStdMat = trunkStd;
    this.treeTrunkLambMat = trunkLamb;

    const foliageStd = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.82,
      metalness: 0.02,
      envMapIntensity: 0.18,
    });
    foliageStd.userData.uTime = { value: 0 };
    foliageStd.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = foliageStd.userData.uTime;
      shader.vertexShader =
        'uniform float uTime;\nvarying float vPineHeight;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           vPineHeight = clamp(position.y / 9.5, 0.0, 1.0);
           #ifdef USE_INSTANCING
             float swayPhase = instanceMatrix[3].x * 0.4 + instanceMatrix[3].z * 0.3;
           #else
             float swayPhase = 0.0;
           #endif
           float swayAmp = max(0.0, position.y) * 0.016;
           transformed.x += sin(uTime * 1.45 + swayPhase) * swayAmp;
           transformed.z += cos(uTime * 1.15 + swayPhase * 0.8) * swayAmp * 0.65;`
        );
      shader.fragmentShader =
        'varying float vPineHeight;\n' +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           diffuseColor.rgb *= mix(0.62, 1.08, vPineHeight);`
        );
    };
    foliageStd.customProgramCacheKey = () => 'alpen-pine-foliage-v1';
    this.treeFoliageStdMat = foliageStd;
    this.treeFoliageMat = foliageStd;

    const foliageLamb = new THREE.MeshLambertMaterial({ color: 0xffffff });
    this.treeFoliageLambMat = foliageLamb;

    const snowStd = new THREE.MeshStandardMaterial({
      color: 0xf4f8ff,
      roughness: 0.62,
      metalness: 0.04,
      envMapIntensity: 0.16,
    });
    const snowLamb = new THREE.MeshLambertMaterial({ color: 0xf4f8ff });
    this.treeSnowStdMat = snowStd;
    this.treeSnowLambMat = snowLamb;

    this.treeTrunkInstanced = new THREE.InstancedMesh(
      pineParts.trunkGeo,
      useLambert ? trunkLamb : trunkStd,
      this.treeCapacity
    );
    this.treeFoliageInstanced = new THREE.InstancedMesh(
      pineParts.foliageGeo,
      useLambert ? foliageLamb : foliageStd,
      this.treeCapacity
    );
    this.treeSnowInstanced = new THREE.InstancedMesh(
      pineParts.snowGeo,
      useLambert ? snowLamb : snowStd,
      this.treeCapacity
    );

    this.treeTrunkInstanced.castShadow = false;
    this.treeTrunkInstanced.receiveShadow = shadows;
    this.treeFoliageInstanced.castShadow = shadows && cfg.treeShadows;
    this.treeFoliageInstanced.receiveShadow = shadows;
    this.treeSnowInstanced.castShadow = false;
    this.treeSnowInstanced.receiveShadow = shadows;

    for (const im of [
      this.treeTrunkInstanced,
      this.treeFoliageInstanced,
      this.treeSnowInstanced,
    ]) {
      im.frustumCulled = false;
      im.count = 0;
    }

    // Contact AO shadow discs directly beneath pine trees
    const shadowGeo = new THREE.PlaneGeometry(4.6, 4.6);
    shadowGeo.rotateX(-Math.PI / 2);
    this.treeShadowMat = new THREE.MeshBasicMaterial({
      map: this.texSuite.contactShadowTex,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    this.treeShadowInstanced = new THREE.InstancedMesh(
      shadowGeo,
      this.treeShadowMat,
      this.treeCapacity
    );
    this.treeShadowInstanced.frustumCulled = false;
    this.treeShadowInstanced.visible = cfg.contactShadows;
    this.treeShadowInstanced.count = 0;

    const zeroMat = this.zeroMat;
    const baseBorealColors = [
      new THREE.Color(0x133825),
      new THREE.Color(0x18452d),
      new THREE.Color(0x1c4f35),
      new THREE.Color(0x0f2f20),
    ];

    for (let i = 0; i < this.treeCapacity; i++) {
      this.treeMatrices.push(zeroMat.clone());
      this.treeShadowMatrices.push(zeroMat.clone());
      this.treeSlotsUsed.push(false);
      this.treeWorldCoords.push({ x: 0, rawY: 0, absZ: 99999 });
      this.treeTrunkInstanced.setMatrixAt(i, zeroMat);
      this.treeFoliageInstanced.setMatrixAt(i, zeroMat);
      this.treeSnowInstanced.setMatrixAt(i, zeroMat);
      this.treeShadowInstanced.setMatrixAt(i, zeroMat);
      this.treeFoliageInstanced.setColorAt(i, baseBorealColors[i % baseBorealColors.length]);
    }
    this.treeTrunkInstanced.instanceMatrix.needsUpdate = true;
    this.treeFoliageInstanced.instanceMatrix.needsUpdate = true;
    if (this.treeFoliageInstanced.instanceColor) {
      this.treeFoliageInstanced.instanceColor.needsUpdate = true;
    }
    this.treeSnowInstanced.instanceMatrix.needsUpdate = true;
    this.treeShadowInstanced.instanceMatrix.needsUpdate = true;
    this.worldRoot.add(
      this.treeShadowInstanced,
      this.treeTrunkInstanced,
      this.treeFoliageInstanced,
      this.treeSnowInstanced
    );

    // Instanced faceted snow-capped granite alpine boulders
    const boulderGeo = createGraniteBoulderGeometry();
    const boulderStd = new THREE.MeshStandardMaterial({
      color: 0x455162,
      roughness: 0.9,
      metalness: 0.05,
      flatShading: true,
      envMapIntensity: 0.2,
    });
    boulderStd.onBeforeCompile = (shader) => {
      shader.vertexShader =
        'varying vec3 vBoulderWorldNorm;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           #ifdef USE_INSTANCING
             vBoulderWorldNorm = normalize(mat3(instanceMatrix) * normal + vec3(1e-5));
           #else
             vBoulderWorldNorm = normalize(normal + vec3(1e-5));
           #endif`
        );
      shader.fragmentShader =
        'varying vec3 vBoulderWorldNorm;\n' +
        shader.fragmentShader
          .replace(
            '#include <color_fragment>',
            `#include <color_fragment>
             float snowCapMask = smoothstep(0.42, 0.72, vBoulderWorldNorm.y);
             diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.96, 1.0), snowCapMask * 0.92);`
          )
          .replace(
            '#include <roughnessmap_fragment>',
            `#include <roughnessmap_fragment>
             float sMaskR = smoothstep(0.42, 0.72, vBoulderWorldNorm.y);
             roughnessFactor = mix(roughnessFactor, 0.64, sMaskR);`
          );
    };
    boulderStd.customProgramCacheKey = () => 'alpen-boulder-snow-v1';
    this.rockStdMat = boulderStd;

    const boulderLamb = new THREE.MeshLambertMaterial({
      color: 0x455162,
      flatShading: true,
    });
    boulderLamb.onBeforeCompile = (shader) => {
      shader.vertexShader =
        'varying vec3 vBoulderWorldNorm;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           #ifdef USE_INSTANCING
             vBoulderWorldNorm = normalize(mat3(instanceMatrix) * normal + vec3(1e-5));
           #else
             vBoulderWorldNorm = normalize(normal + vec3(1e-5));
           #endif`
        );
      shader.fragmentShader =
        'varying vec3 vBoulderWorldNorm;\n' +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           float snowCapMask = smoothstep(0.42, 0.72, vBoulderWorldNorm.y);
           diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.96, 1.0), snowCapMask * 0.92);`
        );
    };
    boulderLamb.customProgramCacheKey = () => 'alpen-boulder-lamb-v1';
    this.rockLambMat = boulderLamb;

    this.rockInstanced = new THREE.InstancedMesh(
      boulderGeo,
      useLambert ? boulderLamb : boulderStd,
      this.rockCapacity
    );
    this.rockInstanced.castShadow =
      shadows && (this.graphicsPreset === 'ultra' || this.graphicsPreset === 'ultra4k');
    this.rockInstanced.receiveShadow = shadows;
    this.rockInstanced.frustumCulled = false;
    this.rockInstanced.count = 0;
    for (let i = 0; i < this.rockCapacity; i++) {
      this.rockMatrices.push(zeroMat.clone());
      this.rockSlotsUsed.push(false);
      this.rockWorldCoords.push({ x: 0, absZ: 99999, radX: 1, radZ: 1, topY: -99999 });
      this.rockInstanced.setMatrixAt(i, zeroMat);
    }
    this.rockInstanced.instanceMatrix.needsUpdate = true;
    this.worldRoot.add(this.rockInstanced);
  }

  private buildStaticRunFeatures(): void {
    if (this.runConfig.mode === 'academy' && this.runConfig.missionId === 'M6') {
      this.addKicker(this.getPisteCenterX(-165), -165, 12, 18, 3.8);
      this.addJibFeature('funbox', this.getPisteCenterX(-250) - 5.5, -250, 12, 2.5, 0.95, 0);
      this.addJibFeature('down-rail', this.getPisteCenterX(-290) + 5.5, -290, 14, 0.75, 0.85, 0);
      this.addKicker(this.getPisteCenterX(-355), -355, 13, 20, 4.2);
    } else if (this.runConfig.mode !== 'academy') {
      for (let cycle = 0; cycle < 6; cycle++) {
        const base = cycle * 2400;
        // Resort warmup funbox near exit of Resort Piste
        this.addJibFeature('funbox', this.getPisteCenterX(-(base + 410)) + 4.0, -(base + 410), 12, 2.6, 0.9, 0);

        // Freestyle Jib Park (970..1430): Kickers + Down-Rails + Funboxes + Rainbow Rails!
        for (const offset of [1055, 1210, 1365]) {
          const absZ = -(base + offset);
          const cx = this.getPisteCenterX(absZ);
          this.addKicker(cx + (offset === 1210 ? -6.5 : 6.0), absZ, 10.5, 16, 3.4);
        }
        this.addJibFeature('down-rail', this.getPisteCenterX(-(base + 1005)) - 5.5, -(base + 1005), 14, 0.75, 0.85, 0);
        this.addJibFeature('funbox', this.getPisteCenterX(-(base + 1110)) + 5.5, -(base + 1110), 13, 2.7, 0.95, 0);
        this.addJibFeature('rainbow-rail', this.getPisteCenterX(-(base + 1245)) + 5.0, -(base + 1245), 15, 0.75, 0.85, 1.55);
        this.addJibFeature('down-rail', this.getPisteCenterX(-(base + 1315)) - 6.0, -(base + 1315), 14, 0.75, 0.85, 0);

        // Fallen Backcountry Logs in Bear Ridge (1900..2250)
        this.addJibFeature('log-jib', this.getPisteCenterX(-(base + 1930)) + 4.5, -(base + 1930), 13, 0.85, 0.72, 0);
        this.addJibFeature('log-jib', this.getPisteCenterX(-(base + 2160)) - 5.0, -(base + 2160), 13, 0.85, 0.72, 0);

        const crevZ = -(base + 1620);
        this.crevasses.push({
          absZCenter: crevZ,
          halfWidthZ: 7.4,
          cleared: false,
        });
        this.addCrevasseBeacons(crevZ);
      }
    }

    if (this.runConfig.mode === 'academy') {
      const mid: MissionId = this.runConfig.missionId ?? 'M1';
      if (mid === 'M2') {
        for (let i = 0; i < 10; i++) {
          const absZ = -(75 + i * 44);
          const cx = this.getPisteCenterX(absZ) + (i % 2 === 0 ? -7 : 7);
          this.spawnGate(i, cx, absZ, i % 2 === 0 ? 'left' : 'right', 'cone');
        }
      } else if (mid === 'M4') {
        const stopAbsZ = -340;
        const cx = this.getPisteCenterX(stopAbsZ);
        this.stopZone = { x: cx, absZ: stopAbsZ, halfW: 9, halfL: 12 };
        this.spawnStopZoneMarker(this.stopZone);
      } else if (mid === 'M5') {
        for (let i = 0; i < 14; i++) {
          const absZ = -(70 + i * 38);
          const cx = this.getPisteCenterX(absZ) + (i % 2 === 0 ? -6.5 : 6.5);
          this.spawnGate(i, cx, absZ, i % 2 === 0 ? 'left' : 'right', i % 2 === 0 ? 'red' : 'blue');
        }
        this.finishAbsZ = -(70 + 14 * 38 + 20);
        this.spawnFinishArch(this.finishAbsZ);
      }
    } else if (this.runConfig.mode === 'competition' && this.runConfig.subEvent === 'slalom-time') {
      for (let i = 0; i < 18; i++) {
        const absZ = -(75 + i * 40);
        const cx = this.getPisteCenterX(absZ) + (i % 2 === 0 ? -7.5 : 7.5);
        this.spawnGate(i, cx, absZ, i % 2 === 0 ? 'left' : 'right', i % 2 === 0 ? 'red' : 'blue');
      }
      this.finishAbsZ = -(75 + 18 * 40 + 25);
      this.spawnFinishArch(this.finishAbsZ);
    }

    if (this.runConfig.mode !== 'academy') {
      for (let cycle = 0; cycle < 4; cycle++) {
        const base = cycle * 2400;
        this.spawnResortProps(base, cycle);
        this.spawnPisteBalises(base + 30, base + 470);
        this.spawnZigzagFences(base + 500, base + 920);
        this.spawnPisteBalises(base + 980, base + 1410);
        this.spawnBearsForCycle(base);
      }
    } else {
      this.spawnResortProps(0, 0);
      this.spawnPisteBalises(30, 620);
    }

    for (const batch of this.staticBatches) {
      batch.build(this.propsRoot, this.originY, this.originZ);
    }
  }

  private addKicker(x: number, absZ: number, width: number, length: number, height: number): void {
    this.kickers.push({ x, absZ, width, length, height });
    const lipY = this.getRawHeight(x, absZ) + 0.08;
    const identityQuat = new THREE.Quaternion();
    this.kickerStripeBatch.add(
      x,
      lipY,
      absZ,
      identityQuat,
      new THREE.Vector3((width * 0.92) / 10, 1, 1)
    );

    for (const side of [-width * 0.48, width * 0.48]) {
      const wx = x + side;
      const wy = this.getRawHeight(wx, absZ) + 1.2;
      this.kickerPoleBatch.add(wx, wy, absZ, identityQuat, new THREE.Vector3(1, 1, 1));
    }
  }

  private addJibFeature(
    kind: JibKind,
    startX: number,
    startAbsZ: number,
    length: number,
    halfWidth: number,
    heightOffset: number,
    archHeight: number
  ): void {
    const endAbsZ = startAbsZ - length;
    const deltaCurve = this.getPisteCenterX(endAbsZ) - this.getPisteCenterX(startAbsZ);
    const endX = startX + deltaCurve;
    const startRawY = this.getRawHeight(startX, startAbsZ);
    const endRawY = this.getRawHeight(endX, endAbsZ);

    const label =
      kind === 'rainbow-rail'
        ? 'RAINBOW RAIL'
        : kind === 'funbox'
          ? 'FUNBOX'
          : kind === 'log-jib'
            ? 'TRONCO ALPINO'
            : 'DOWN RAIL';

    const jib: WorldJibFeature = {
      id: this.jibs.length,
      kind,
      label,
      startX,
      endX,
      startAbsZ,
      endAbsZ,
      startRawY,
      endRawY,
      length,
      halfWidth,
      heightOffset,
      archHeight,
    };
    this.jibs.push(jib);

    // Build 3D geometry anchored at (startX, startRawY, startAbsZ)
    const group = new THREE.Group();
    const dx = endX - startX;
    const dy = endRawY - startRawY;
    const dz = endAbsZ - startAbsZ;

    const segs = archHeight > 0.05 ? 16 : 2;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      pts.push(
        new THREE.Vector3(
          dx * t,
          dy * t + heightOffset + archHeight * Math.sin(t * Math.PI),
          dz * t
        )
      );
    }

    if (kind === 'funbox') {
      const boxParts: THREE.BufferGeometry[] = [];
      const deckLen = length * 0.96;
      const boxWidth = halfWidth * 2;
      const boxChord = Math.hypot(dx, dy, dz);
      const yaw = Math.atan2(-dx, -dz);
      const pitch = Math.atan2(dy, Math.hypot(dx, dz));
      const boxGeo = new THREE.BoxGeometry(boxWidth, 0.36, deckLen);
      const midPt = pts[Math.floor(segs / 2)];
      const m = new THREE.Matrix4().compose(
        new THREE.Vector3(midPt.x, midPt.y - 0.18, midPt.z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ')),
        new THREE.Vector3(1, 1, 1)
      );
      boxGeo.applyMatrix4(m);
      const mesh = new THREE.Mesh(boxGeo, this.sharedJibBoxMat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);

      // Coping rails along box edges + support legs
      for (const side of [-halfWidth + 0.08, halfWidth - 0.08]) {
        const nx = Math.cos(yaw) * side;
        const nz = -Math.sin(yaw) * side;
        const copingPts = pts.map((p) => new THREE.Vector3(p.x + nx, p.y + 0.02, p.z + nz));
        const copingGeo = new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3(copingPts),
          10,
          0.055,
          8,
          false
        );
        boxParts.push(copingGeo);
      }
      for (const tLeg of [0.18, 0.5, 0.82]) {
        const lp = new THREE.Vector3(dx * tLeg, dy * tLeg + heightOffset * 0.5, dz * tLeg);
        const leg = new THREE.BoxGeometry(boxWidth * 0.86, heightOffset + 0.6, 0.35);
        leg.translate(lp.x, lp.y - 0.3, lp.z);
        boxParts.push(leg);
      }
      const metalMesh = new THREE.Mesh(mergeBakedParts(boxParts), this.sharedSteelMat);
      group.add(metalMesh);
      void boxChord;
      this.extraDisposables.push(boxGeo, metalMesh.geometry);
    } else if (kind === 'log-jib') {
      const curve = new THREE.CatmullRomCurve3(pts);
      const logGeo = new THREE.TubeGeometry(curve, 12, 0.36, 10, false);
      const logMesh = new THREE.Mesh(logGeo, this.sharedJibLogMat);
      logMesh.castShadow = true;
      logMesh.receiveShadow = true;
      group.add(logMesh);
      this.extraDisposables.push(logGeo);
    } else {
      // down-rail or rainbow-rail: twin glossy rail bars + steel stanchion supports
      const railParts: THREE.BufferGeometry[] = [];
      const yaw = Math.atan2(-dx, -dz);
      for (const offset of [-0.11, 0.11]) {
        const nx = Math.cos(yaw) * offset;
        const nz = -Math.sin(yaw) * offset;
        const offsetPts = pts.map((p) => new THREE.Vector3(p.x + nx, p.y, p.z + nz));
        const barGeo = new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3(offsetPts),
          segs,
          0.055,
          8,
          false
        );
        railParts.push(barGeo);
      }
      const railMerged = mergeBakedParts(railParts);
      const railMesh = new THREE.Mesh(
        railMerged,
        kind === 'rainbow-rail' ? this.sharedJibRainbowMat : this.sharedJibRailMat
      );
      railMesh.castShadow = true;
      group.add(railMesh);

      const postParts: THREE.BufferGeometry[] = [];
      for (const tPost of [0.15, 0.5, 0.85]) {
        const py = dy * tPost;
        const topOff = heightOffset + archHeight * Math.sin(tPost * Math.PI);
        const postH = topOff + 0.55;
        const post = new THREE.CylinderGeometry(0.06, 0.08, postH, 8);
        post.translate(dx * tPost, py + topOff - postH * 0.5, dz * tPost);
        postParts.push(post);
      }
      const postMesh = new THREE.Mesh(mergeBakedParts(postParts), this.sharedSteelMat);
      group.add(postMesh);
      this.extraDisposables.push(railMerged, postMesh.geometry);
    }

    group.position.set(startX, startRawY - this.originY, startAbsZ - this.originZ);
    group.userData = { absZ: startAbsZ, rawY: startRawY };
    this.propsRoot.add(group);
    this.dynamicMarkers.push(group);
  }

  private addCrevasseBeacons(crevAbsZ: number): void {
    const cx = this.getPisteCenterX(crevAbsZ);
    for (let s = -24; s <= 24; s += 8) {
      const wx = cx + s;
      const az = crevAbsZ + 8.0;
      const wy = this.getRawHeight(wx, az);
      const q = new THREE.Quaternion().setFromEuler(
        new THREE.Euler(0.22, s * 0.4, (s % 2) * 0.15)
      );
      this.crevasseShardBatch.add(
        wx,
        wy + 0.9,
        az,
        q,
        new THREE.Vector3(1, 0.85 + Math.abs(s % 3) * 0.28, 1)
      );
    }

    const identityQuat = new THREE.Quaternion();
    for (const offsetZ of [44, 14]) {
      const az = crevAbsZ + offsetZ;
      for (const side of [-14, 14]) {
        const wx = cx + side;
        const wy = this.getRawHeight(wx, az) + 1.4;
        this.crevassePostBatch.add(wx, wy, az, identityQuat, new THREE.Vector3(1, 1, 1));
      }
    }
  }

  private spawnGate(
    index: number,
    x: number,
    absZ: number,
    side: 'left' | 'right',
    color: 'red' | 'blue' | 'cone'
  ): void {
    const modelName = color === 'cone' ? 'training-cone.glb' : 'slalom-gate.glb';
    const holder = new THREE.Group();
    const fallback = sharedModelLoader.getImmediateFallback(modelName);
    holder.add(fallback);

    const wy = this.getRawHeight(x, absZ);
    holder.position.set(x, wy - this.originY, absZ - this.originZ);
    holder.userData = { absZ, rawY: wy };
    this.propsRoot.add(holder);
    this.dynamicMarkers.push(holder);

    const tint = color === 'red' ? 0xef4444 : color === 'blue' ? 0x38bdf8 : 0xf97316;
    if (!this.gateBeaconGeo) {
      this.gateBeaconGeo = new THREE.RingGeometry(0.95, 1.2, 20);
    }
    let beaconMat = this.gateBeaconMats.get(color);
    if (!beaconMat) {
      beaconMat = new THREE.MeshBasicMaterial({
        color: tint,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.46,
      });
      this.gateBeaconMats.set(color, beaconMat);
    }
    const beacon = new THREE.Mesh(this.gateBeaconGeo, beaconMat);
    beacon.rotation.x = -Math.PI / 2;
    beacon.position.y = 0.14;
    holder.add(beacon);

    void sharedModelLoader.getInstance(modelName).then((loaded) => {
      holder.remove(fallback);
      if (color === 'blue') {
        loaded.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) {
            const mesh = o as THREE.Mesh;
            const n = mesh.name.toLowerCase();
            if (n.includes('flag_panel') || n.includes('pole_main')) {
              const m = mesh.material as THREE.MeshStandardMaterial;
              if (m && m.color) {
                if (!this.sharedBlueGateMat) {
                  this.sharedBlueGateMat = m.clone();
                  this.sharedBlueGateMat.color.setHex(0x2563eb);
                }
                mesh.material = this.sharedBlueGateMat;
              }
            }
          }
        });
      }
      holder.add(loaded);
    });

    this.gates.push({ index, x, absZ, side, color, passed: false, mesh: holder });
  }

  private spawnStopZoneMarker(zone: WorldStopZone): void {
    const wy = this.getRawHeight(zone.x, zone.absZ) + 0.18;
    const geo = new THREE.PlaneGeometry(zone.halfW * 2, zone.halfL * 2);
    const mat = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.36,
      side: THREE.DoubleSide,
    });
    this.extraDisposables.push(geo, mat);
    const plane = new THREE.Mesh(geo, mat);
    plane.rotation.x = -Math.PI / 2;
    plane.position.set(zone.x, wy - this.originY, zone.absZ - this.originZ);
    plane.userData = { absZ: zone.absZ, rawY: wy };
    this.propsRoot.add(plane);
    this.dynamicMarkers.push(plane);
  }

  private spawnFinishArch(absZ: number): void {
    const cx = this.getPisteCenterX(absZ);
    const wy = this.getRawHeight(cx, absZ);
    const arch = new THREE.Group();
    const banner = new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: 0x0284c7,
      emissiveIntensity: 1.1,
    });
    const postGeo = new THREE.BoxGeometry(0.6, 7.2, 0.6);
    const topGeo = new THREE.BoxGeometry(21, 1.5, 0.8);
    this.extraDisposables.push(banner, postGeo, topGeo);
    const pL = new THREE.Mesh(postGeo, this.sharedSteelMat);
    pL.position.set(-10, 3.6, 0);
    const pR = new THREE.Mesh(postGeo, this.sharedSteelMat);
    pR.position.set(10, 3.6, 0);
    const top = new THREE.Mesh(topGeo, banner);
    top.position.set(0, 6.9, 0);
    arch.add(pL, pR, top);
    arch.position.set(cx, wy - this.originY, absZ - this.originZ);
    arch.userData = { absZ, rawY: wy };
    this.propsRoot.add(arch);
    this.dynamicMarkers.push(arch);
  }

  private spawnPisteBalises(startDist: number, endDist: number): void {
    const unitScale = new THREE.Vector3(1, 1, 1);
    const leftQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0.06));
    const rightQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -0.06));
    for (let dist = startDist; dist <= endDist; dist += 38) {
      const absZ = -dist;
      const cx = this.getPisteCenterX(absZ);
      for (const side of [-1, 1] as const) {
        const wx = cx + side * 16.5;
        const wy = this.getRawHeight(wx, absZ);
        if (side < 0) {
          this.redBaliseBatch.add(wx, wy + 0.9, absZ, leftQuat, unitScale);
        } else {
          this.blueBaliseBatch.add(wx, wy + 0.9, absZ, rightQuat, unitScale);
        }
      }
    }
  }

  private spawnZigzagFences(startDist: number, endDist: number): void {
    const unitScale = new THREE.Vector3(1, 1, 1);
    for (let dist = startDist; dist <= endDist; dist += 26) {
      const absZ = -dist;
      const cx = this.getPisteCenterX(absZ);
      const cAhead = this.getPisteCenterX(absZ - 14);
      const cBehind = this.getPisteCenterX(absZ + 14);
      const curv = cAhead - 2 * cx + cBehind;
      if (Math.abs(curv) < 0.08) continue;

      const outerSide = curv > 0 ? -1 : 1;
      const fx = cx + outerSide * 19.5;
      const fy = this.getRawHeight(fx, absZ) - 0.1;
      const yaw = Math.atan2(-(cAhead - cx), 14);
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0));
      this.fencePoleBatch.add(fx, fy, absZ, q, unitScale);
      this.fenceNetBatch.add(fx, fy, absZ, q, unitScale);
    }
  }

  private spawnResortProps(cycleBaseDist: number, cycleIdx: number): void {
    const tmpNormal = new THREE.Vector3();
    const upVec = new THREE.Vector3(0, 1, 0);
    const unitScale = new THREE.Vector3(1, 1, 1);

    for (let i = 0; i < 5; i++) {
      const absZ = -(cycleBaseDist + 65 + i * 88);
      const cx = this.getPisteCenterX(absZ);
      const side = i % 2 === 0 ? -1 : 1;

      const chaletX = cx + side * (29 + (i % 2) * 2.5);
      const chaletY = this.getRawHeight(chaletX, absZ) - 0.35;
      this.chaletObstacles.push({ x: chaletX, absZ, rawY: chaletY });

      const baseYaw = side > 0 ? Math.PI : 0;
      const chaletQuat = new THREE.Quaternion().setFromEuler(
        new THREE.Euler(0, baseYaw + side * 0.12, 0)
      );
      this.chaletStoneBatch.add(chaletX, chaletY, absZ, chaletQuat, unitScale);
      this.chaletWoodBatch.add(chaletX, chaletY, absZ, chaletQuat, unitScale);
      this.chaletRoofBatch.add(chaletX, chaletY, absZ, chaletQuat, unitScale);
      this.chaletWinBatch.add(chaletX, chaletY, absZ, chaletQuat, unitScale);

      const poleSide = i % 2 === 0 ? -1 : 1;
      const poleX = cx + poleSide * 18.2;
      const poleY = this.getRawHeight(poleX, absZ);
      const poleQuat = new THREE.Quaternion().setFromEuler(
        new THREE.Euler(0, poleSide < 0 ? Math.PI : 0, 0)
      );
      this.floodPadBatch.add(poleX, poleY, absZ, poleQuat, unitScale);
      this.floodSteelBatch.add(poleX, poleY, absZ, poleQuat, unitScale);
      this.floodLampBatch.add(poleX, poleY, absZ, poleQuat, unitScale);

      const poolX = cx + poleSide * 9.5;
      const poolY = this.getRawHeight(poolX, absZ) + 0.12;
      this.getRawSlopeNormal(poolX, absZ, tmpNormal);
      const poolQuat = new THREE.Quaternion().setFromUnitVectors(upVec, tmpNormal);
      this.floodPoolBatch.add(poolX, poolY, absZ, poolQuat, unitScale);
    }

    const towerAbsZs: number[] = [];
    for (let t = 0; t < 5; t++) {
      towerAbsZs.push(-(cycleBaseDist + 48 + t * 98));
    }

    for (const az of towerAbsZs) {
      const tx = this.getPisteCenterX(az) + 25.5;
      const ty = this.getRawHeight(tx, az) - 0.15;
      this.pylonObstacles.push({ x: tx, absZ: az, rawY: ty });
    }

    const trackIdx = this.liftTracks.length;
    const trackRecord: LiftCableTrack = {
      towerAbsZs,
      cableHalfSpanX: 3.3,
      sheaveHeight: 12.45,
    };
    this.liftTracks.push(trackRecord);

    void sharedModelLoader.getChairliftParts().then((parts) => {
      if (this.propsRoot.parent !== this.worldRoot) return;
      trackRecord.cableHalfSpanX = parts.cableHalfSpanX;
      trackRecord.sheaveHeight = parts.sheaveHeight;

      if (!this.pylonPlinthBatch || !this.pylonSteelBatch) {
        const shadows = !this.forceNoShadows && GRAPHICS_PRESETS[this.graphicsPreset].shadows;
        this.pylonPlinthBatch = new StaticInstancedBatch(
          parts.pylonPlinthGeo,
          parts.pylonPlinthMat,
          {
            receiveShadow: shadows,
            ownsGeo: false,
          }
        );
        this.pylonSteelBatch = new StaticInstancedBatch(parts.pylonSteelGeo, parts.pylonSteelMat, {
          castShadow: shadows,
          receiveShadow: shadows,
          ownsGeo: false,
        });
        this.staticBatches.push(this.pylonPlinthBatch, this.pylonSteelBatch);
      }

      const idQuat = new THREE.Quaternion();
      for (const az of towerAbsZs) {
        const tx = this.getPisteCenterX(az) + 25.5;
        const ty = this.getRawHeight(tx, az) - 0.15;
        this.pylonPlinthBatch.add(tx, ty, az, idQuat, unitScale);
        this.pylonSteelBatch.add(tx, ty, az, idQuat, unitScale);
      }
      this.pylonPlinthBatch.build(this.propsRoot, this.originY, this.originZ);
      this.pylonSteelBatch.build(this.propsRoot, this.originY, this.originZ);

      for (const sideSign of [-1, 1] as const) {
        const pts: THREE.Vector3[] = [];
        for (let i = 0; i < towerAbsZs.length - 1; i++) {
          const az0 = towerAbsZs[i];
          const az1 = towerAbsZs[i + 1];
          const tx0 = this.getPisteCenterX(az0) + 25.5 + sideSign * parts.cableHalfSpanX;
          const ty0 =
            this.getRawHeight(this.getPisteCenterX(az0) + 25.5, az0) - 0.15 + parts.sheaveHeight;
          const tx1 = this.getPisteCenterX(az1) + 25.5 + sideSign * parts.cableHalfSpanX;
          const ty1 =
            this.getRawHeight(this.getPisteCenterX(az1) + 25.5, az1) - 0.15 + parts.sheaveHeight;

          const subSteps = 6;
          for (let s = 0; s < (i === towerAbsZs.length - 2 ? subSteps + 1 : subSteps); s++) {
            const u = s / subSteps;
            const px = THREE.MathUtils.lerp(tx0, tx1, u);
            const sag = Math.sin(u * Math.PI) * 1.15;
            const py = THREE.MathUtils.lerp(ty0, ty1, u) - sag;
            const pz = THREE.MathUtils.lerp(az0, az1, u);
            pts.push(new THREE.Vector3(px, py, pz));
          }
        }

        const anchorAz = towerAbsZs[0];
        const localCurvePts = pts.map((p) => new THREE.Vector3(p.x, p.y, p.z - anchorAz));
        const curve = new THREE.CatmullRomCurve3(localCurvePts);
        const cableGeo = new THREE.TubeGeometry(curve, 52, 0.045, 5, false);
        const cableMesh = new THREE.Mesh(cableGeo, this.sharedCableMat);
        cableMesh.position.set(0, -this.originY, anchorAz - this.originZ);
        cableMesh.userData = { absZ: anchorAz, rawY: 0 };
        this.propsRoot.add(cableMesh);
        this.dynamicMarkers.push(cableMesh);
      }

      if (cycleIdx < 2) {
        const gondolaCount = 6;
        for (let g = 0; g < gondolaCount; g++) {
          const gondola = parts.gondolaTemplate.clone(true);
          const sideSign: -1 | 1 = g % 2 === 0 ? 1 : -1;
          this.propsRoot.add(gondola);
          this.gondolas.push({
            mesh: gondola,
            trackIdx,
            side: sideSign,
            t: (g / gondolaCount + cycleIdx * 0.17) % 1,
          });
        }
      }
    });
  }

  private sampleCablePoint(
    track: LiftCableTrack,
    side: -1 | 1,
    t: number
  ): { x: number; rawY: number; absZ: number } {
    const spans = track.towerAbsZs.length - 1;
    const scaled = THREE.MathUtils.clamp(t, 0, 0.9999) * spans;
    const idx = Math.floor(scaled);
    const u = scaled - idx;

    const az0 = track.towerAbsZs[idx];
    const az1 = track.towerAbsZs[idx + 1];
    const cx0 = this.getPisteCenterX(az0) + 25.5;
    const cx1 = this.getPisteCenterX(az1) + 25.5;

    const x0 = cx0 + side * track.cableHalfSpanX;
    const x1 = cx1 + side * track.cableHalfSpanX;
    const y0 = this.getRawHeight(cx0, az0) - 0.15 + track.sheaveHeight;
    const y1 = this.getRawHeight(cx1, az1) - 0.15 + track.sheaveHeight;

    const sag = Math.sin(u * Math.PI) * 1.15;
    return {
      x: THREE.MathUtils.lerp(x0, x1, u),
      rawY: THREE.MathUtils.lerp(y0, y1, u) - sag,
      absZ: THREE.MathUtils.lerp(az0, az1, u),
    };
  }

  private applyBearGallop(group: THREE.Object3D): void {
    group.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const m = obj as THREE.Mesh;
      const mat = m.material as THREE.MeshStandardMaterial;
      if (mat && mat.isMeshStandardMaterial) {
        const animMat = attachBearGallopShader(mat, this.sharedTerrainUniforms.uTime);
        m.material = animMat;
        this.extraDisposables.push(animMat);
      }
    });
  }

  private spawnBearsForCycle(cycleBaseDist: number): void {
    const startDist = cycleBaseDist + 1880;
    for (let i = 0; i < 3; i++) {
      const absZ = -(startDist + i * 165);
      const cx = this.getPisteCenterX(absZ);
      const holder = new THREE.Group();
      const fb = sharedModelLoader.getImmediateFallback('alpine-bear.glb');
      this.applyBearGallop(fb);
      holder.add(fb);
      const wy = this.getRawHeight(cx, absZ);
      holder.position.set(cx, wy - this.originY, absZ - this.originZ);
      holder.userData = { absZ, rawY: wy };
      holder.visible = false;
      this.propsRoot.add(holder);
      this.dynamicMarkers.push(holder);

      void sharedModelLoader.getInstance('alpine-bear.glb').then((loaded) => {
        holder.remove(fb);
        this.applyBearGallop(loaded);
        holder.add(loaded);
      });

      this.bears.push({
        id: this.bears.length,
        baseX: cx,
        absZ,
        patrolAmp: 9 + i * 2,
        phase: i * 2.1,
        speed: 0.9 + i * 0.25,
        currentX: cx,
        alerted: false,
        nearMissAwarded: false,
        mesh: holder,
      });
    }
  }

  maybeRebaseOrigin(playerLocalZ: number): { deltaZ: number; deltaY: number } {
    if (playerLocalZ > -REBASE_STEP) {
      return { deltaZ: 0, deltaY: 0 };
    }
    const prevOriginY = this.originY;
    this.originZ -= REBASE_STEP;
    this.originY = this.getRawHeight(0, this.originZ);
    const deltaZ = REBASE_STEP;
    const deltaY = prevOriginY - this.originY;

    for (const chunk of this.chunks.values()) {
      const absZStart = -chunk.cz * CHUNK_L;
      chunk.mesh.position.set(0, chunk.baseY - this.originY, absZStart - this.originZ);
    }

    for (const batch of this.staticBatches) {
      batch.rebase(this.originY, this.originZ);
    }

    for (const obj of this.dynamicMarkers) {
      const absZ = obj.userData.absZ as number;
      const rawY = obj.userData.rawY as number;
      obj.position.z = absZ - this.originZ;
      obj.position.y = rawY - this.originY;
    }

    if (
      this.treeTrunkInstanced &&
      this.treeFoliageInstanced &&
      this.treeSnowInstanced &&
      this.treeShadowInstanced
    ) {
      for (let i = 0; i < this.treeCapacity; i++) {
        if (!this.treeSlotsUsed[i]) continue;
        const tm = this.treeMatrices[i];
        tm.elements[13] += deltaY;
        tm.elements[14] += deltaZ;
        this.treeTrunkInstanced.setMatrixAt(i, tm);
        this.treeFoliageInstanced.setMatrixAt(i, tm);
        this.treeSnowInstanced.setMatrixAt(i, tm);

        const sm = this.treeShadowMatrices[i];
        sm.elements[13] += deltaY;
        sm.elements[14] += deltaZ;
        this.treeShadowInstanced.setMatrixAt(i, sm);
      }
      this.treeTrunkInstanced.instanceMatrix.needsUpdate = true;
      this.treeFoliageInstanced.instanceMatrix.needsUpdate = true;
      this.treeSnowInstanced.instanceMatrix.needsUpdate = true;
      this.treeShadowInstanced.instanceMatrix.needsUpdate = true;
    }

    if (this.rockInstanced) {
      for (let i = 0; i < this.rockCapacity; i++) {
        if (!this.rockSlotsUsed[i]) continue;
        const rm = this.rockMatrices[i];
        rm.elements[13] += deltaY;
        rm.elements[14] += deltaZ;
        this.rockInstanced.setMatrixAt(i, rm);
      }
      this.rockInstanced.instanceMatrix.needsUpdate = true;
    }

    return { deltaZ, deltaY };
  }

  updateChunks(playerLocalZ: number): void {
    this.lastPlayerLocalZ = playerLocalZ;
    const playerAbsZ = playerLocalZ + this.originZ;
    const currentCz = Math.max(0, Math.floor(-playerAbsZ / CHUNK_L));
    const minCz = currentCz - 1;
    const maxCz = currentCz + this.drawChunks;
    let changed = false;

    for (const [cz, chunk] of this.chunks.entries()) {
      if (cz < minCz || cz > maxCz) {
        this.chunksRoot.remove(chunk.mesh);
        this.releaseTreeSlots(chunk.treeIndices);
        this.releaseRockSlots(chunk.rockIndices);
        chunk.treeIndices = [];
        chunk.rockIndices = [];
        this.chunks.delete(cz);
        this.chunkPool.push(chunk);
        changed = true;
      }
    }

    for (let cz = minCz; cz <= maxCz; cz++) {
      if (!this.chunks.has(cz)) {
        const chunk = this.chunkPool.pop() ?? this.createEmptyChunk();
        this.rebuildChunkGeometry(chunk, cz);
        this.populateTreesAndRocksForChunk(chunk, cz);
        this.chunks.set(cz, chunk);
        this.chunksRoot.add(chunk.mesh);
        changed = true;
      }
    }

    if (changed) {
      this.syncInstanceCounts();
    }
  }

  private createEmptyChunk(): TerrainChunk {
    const geo = new THREE.BufferGeometry();
    const cols = this.segX + 1;
    const rows = this.segZ + 1;
    const vertCount = cols * rows;
    const positions = new Float32Array(vertCount * 3);
    const normals = new Float32Array(vertCount * 3);
    const colors = new Float32Array(vertCount * 3);
    const meta = new Float32Array(vertCount * 4);
    const indices: number[] = [];

    for (let rz = 0; rz < this.segZ; rz++) {
      for (let rx = 0; rx < this.segX; rx++) {
        const a = rz * cols + rx;
        const b = a + 1;
        const c = (rz + 1) * cols + rx;
        const d = c + 1;
        indices.push(a, b, c, b, d, c);
      }
    }

    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('aTerrainMeta', new THREE.BufferAttribute(meta, 4));
    geo.setIndex(indices);

    const mesh = new THREE.Mesh(geo, this.terrainMat);
    mesh.receiveShadow = !this.forceNoShadows && GRAPHICS_PRESETS[this.graphicsPreset].shadows;
    mesh.frustumCulled = true;
    return { cz: -1, baseY: 0, mesh, geometry: geo, treeIndices: [], rockIndices: [] };
  }

  private rebuildChunkGeometry(chunk: TerrainChunk, cz: number): void {
    chunk.cz = cz;
    const absZStart = -cz * CHUNK_L;
    const cols = this.segX + 1;
    const gCols = this.gridCols;
    const posAttr = chunk.geometry.getAttribute('position') as THREE.BufferAttribute;
    const normAttr = chunk.geometry.getAttribute('normal') as THREE.BufferAttribute;
    const colAttr = chunk.geometry.getAttribute('color') as THREE.BufferAttribute;
    const metaAttr = chunk.geometry.getAttribute('aTerrainMeta') as THREE.BufferAttribute;

    for (let gz = 0; gz < this.gridRows; gz++) {
      const rz = gz - 1;
      const localStepZ = -(rz / this.segZ) * CHUNK_L;
      const absZ = absZStart + localStepZ;
      const centerX = this.getPisteCenterX(absZ);
      this.chunkGridCenterX[gz] = centerX;

      for (let gx = 0; gx < gCols; gx++) {
        const rx = gx - 1;
        const u = (rx / this.segX) * 2 - 1;
        const easedU = 0.62 * u + 0.38 * u * u * u;
        const wx = easedU * (CHUNK_W * 0.5) + centerX;
        const gIdx = gz * gCols + gx;
        this.chunkGridX[gIdx] = wx;
        this.chunkGridY[gIdx] = this.getRawHeight(wx, absZ);
        this.chunkGridZ[gIdx] = localStepZ;
      }
    }

    const baseY = this.chunkGridY[1 * gCols + 1 + (this.segX >> 1)];
    chunk.baseY = baseY;

    const cGroomed = new THREE.Color(0xf6faff);
    const cIce = new THREE.Color(0x93c5fd);
    const cPowder = new THREE.Color(0xeef5ff);
    const cCrevasse = new THREE.Color(0x0ea5e9);
    const cCrevDeep = new THREE.Color(0x082f49);
    const cShadowPowder = new THREE.Color(0xcbd5e1);
    const tmpCol = new THREE.Color();

    for (let rz = 0; rz <= this.segZ; rz++) {
      const gz = rz + 1;
      const localStepZ = -(rz / this.segZ) * CHUNK_L;
      const absZ = absZStart + localStepZ;
      const centerX = this.chunkGridCenterX[gz];

      for (let rx = 0; rx <= this.segX; rx++) {
        const gx = rx + 1;
        const gIdx = gz * gCols + gx;
        const wx = this.chunkGridX[gIdx];
        const rawY = this.chunkGridY[gIdx];
        const idx = rz * cols + rx;

        posAttr.setXYZ(idx, wx, rawY - baseY, localStepZ);

        const dxX = this.chunkGridX[gIdx + 1] - this.chunkGridX[gIdx - 1];
        const dxY = this.chunkGridY[gIdx + 1] - this.chunkGridY[gIdx - 1];
        const dzX = this.chunkGridX[gIdx + gCols] - this.chunkGridX[gIdx - gCols];
        const dzY = this.chunkGridY[gIdx + gCols] - this.chunkGridY[gIdx - gCols];
        const dzZ = this.chunkGridZ[gIdx + gCols] - this.chunkGridZ[gIdx - gCols];

        const nx = dxY * dzZ;
        const ny = -dxX * dzZ;
        const nz = dxX * dzY - dxY * dzX;
        const nLen = Math.hypot(nx, ny, nz) || 1;
        normAttr.setXYZ(idx, nx / nLen, ny / nLen, nz / nLen);

        const pisteLat = wx - centerX;
        const distFromPiste = Math.abs(pisteLat);
        const crev = this.getCrevasseDepthAt(wx, absZ);
        let iceCrevMask = 0.0;

        if (crev > 1.5) {
          const depthT = Math.min(1, crev / 14);
          tmpCol.copy(cCrevasse).lerp(cCrevDeep, depthT);
          iceCrevMask = 0.85;
        } else if (distFromPiste < 17.5) {
          tmpCol.copy(cGroomed);
          const iceNoise = valueNoise2D(wx * 0.06, absZ * 0.06);
          const iceThresh = this.runConfig.weather === 'neve-firme' ? 0.6 : 0.78;
          if (iceNoise > iceThresh) {
            const it = Math.min(1, (iceNoise - iceThresh) / 0.16);
            tmpCol.lerp(cIce, it * 0.62);
            iceCrevMask = it;
          }
        } else {
          tmpCol.copy(cPowder).lerp(cShadowPowder, Math.min(0.28, (distFromPiste - 17.5) * 0.003));
        }

        colAttr.setXYZ(idx, tmpCol.r, tmpCol.g, tmpCol.b);
        metaAttr.setXYZW(idx, pisteLat, absZ, wx, iceCrevMask);
      }
    }

    posAttr.needsUpdate = true;
    normAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
    metaAttr.needsUpdate = true;
    chunk.geometry.computeBoundingSphere();
    chunk.mesh.position.set(0, baseY - this.originY, absZStart - this.originZ);
  }

  private populateTreesAndRocksForChunk(chunk: TerrainChunk, cz: number): void {
    const absZStart = -cz * CHUNK_L;
    const densityMult = GRAPHICS_PRESETS[this.graphicsPreset].treeDensity;
    const biome = this.getBiomeAt(absZStart - CHUNK_L * 0.5);
    const isForest = biome.name.includes('Forest');
    const isBearRidge = biome.name.includes('Bear Ridge');
    const upVec = this.tmpUpVec;
    const slopeNorm = this.tmpSlopeNorm;

    if (
      this.treeTrunkInstanced &&
      this.treeFoliageInstanced &&
      this.treeSnowInstanced &&
      this.treeShadowInstanced
    ) {
      const baseTrees = isForest ? 32 : 14;
      const count = Math.max(3, Math.round(baseTrees * densityMult));
      const dummy = this.tmpDummy;
      const shDummy = this.tmpShDummy;

      for (let i = 0; i < count; i++) {
        const slot = this.allocTreeSlot();
        if (slot === -1) break;

        const r1 = hash2(cz * 19 + i, 3.1);
        const r2 = hash2(cz * 37 + i, 9.7);
        const r3 = hash2(cz * 53 + i, 17.3);

        const absZ = absZStart - r1 * CHUNK_L;
        const cx = this.getPisteCenterX(absZ);

        const side = r2 < 0.5 ? -1 : 1;
        const minOffset = isForest ? 17.5 : 22.0;
        const wx = cx + side * (minOffset + r3 * 68);

        if (this.getCrevasseDepthAt(wx, absZ) > 0.5) {
          this.treeSlotsUsed[slot] = false;
          continue;
        }

        this.getRawSlopeNormal(wx, absZ, slopeNorm);
        if (slopeNorm.y < 0.56) {
          this.treeSlotsUsed[slot] = false;
          continue;
        }

        const rawY = this.getRawHeight(wx, absZ);
        const scale = 0.72 + r3 * 0.72;
        const sink = 0.45 + (1 - slopeNorm.y) * 2.4 * scale;
        dummy.position.set(wx, rawY - this.originY - sink, absZ - this.originZ);
        dummy.rotation.set(0, r2 * Math.PI * 2, 0);
        dummy.scale.setScalar(scale);
        dummy.updateMatrix();

        this.treeWorldCoords[slot] = { x: wx, rawY, absZ };
        this.treeMatrices[slot].copy(dummy.matrix);
        this.treeTrunkInstanced.setMatrixAt(slot, dummy.matrix);
        this.treeFoliageInstanced.setMatrixAt(slot, dummy.matrix);
        this.treeSnowInstanced.setMatrixAt(slot, dummy.matrix);

        shDummy.position.set(wx, rawY - this.originY + 0.05, absZ - this.originZ);
        shDummy.quaternion.setFromUnitVectors(upVec, slopeNorm);
        shDummy.scale.setScalar(slopeNorm.y < 0.72 ? 0 : scale * 0.92);
        shDummy.updateMatrix();
        this.treeShadowMatrices[slot].copy(shDummy.matrix);
        this.treeShadowInstanced.setMatrixAt(slot, shDummy.matrix);

        chunk.treeIndices.push(slot);
      }

      this.treeTrunkInstanced.instanceMatrix.needsUpdate = true;
      this.treeFoliageInstanced.instanceMatrix.needsUpdate = true;
      this.treeSnowInstanced.instanceMatrix.needsUpdate = true;
      this.treeShadowInstanced.instanceMatrix.needsUpdate = true;
    }

    if (this.rockInstanced) {
      const rockBase = isBearRidge ? 8 : 5;
      const rockCount = Math.max(1, Math.round(rockBase * densityMult));
      const dummy = this.tmpDummy;

      for (let i = 0; i < rockCount; i++) {
        const slot = this.allocRockSlot();
        if (slot === -1) break;

        const r1 = hash2(cz * 71 + i, 5.3);
        const r2 = hash2(cz * 83 + i, 11.9);
        const r3 = hash2(cz * 97 + i, 23.1);

        const absZ = absZStart - r1 * CHUNK_L;
        const cx = this.getPisteCenterX(absZ);
        const side = r2 < 0.5 ? -1 : 1;
        const wx = cx + side * (23 + r3 * 80);

        this.getRawSlopeNormal(wx, absZ, slopeNorm);
        if (slopeNorm.y < 0.45) {
          this.rockSlotsUsed[slot] = false;
          continue;
        }

        const rawY = this.getRawHeight(wx, absZ);
        const sx = 1.2 + r3 * 2.8;
        const sy = 0.8 + r1 * 1.9;
        const sz = 1.1 + r2 * 2.4;
        const rockSink = 1.05 + (1 - slopeNorm.y) * 1.8 * sy;

        dummy.position.set(wx, rawY - this.originY - rockSink, absZ - this.originZ);
        dummy.rotation.set(r1 * 0.35, r2 * Math.PI * 2, r3 * 0.35);
        dummy.scale.set(sx, sy, sz);
        dummy.updateMatrix();

        this.rockWorldCoords[slot] = {
          x: wx,
          absZ,
          radX: Math.max(0.95, sx * 1.05),
          radZ: Math.max(0.95, sz * 1.05),
          topY: rawY - rockSink + sy * 1.65,
        };
        this.rockMatrices[slot].copy(dummy.matrix);
        this.rockInstanced.setMatrixAt(slot, dummy.matrix);
        chunk.rockIndices.push(slot);
      }
      this.rockInstanced.instanceMatrix.needsUpdate = true;
    }
  }

  private syncInstanceCounts(): void {
    let maxTree = -1;
    for (let i = this.treeCapacity - 1; i >= 0; i--) {
      if (this.treeSlotsUsed[i]) {
        maxTree = i;
        break;
      }
    }
    const treeCount = maxTree + 1;
    if (this.treeTrunkInstanced) this.treeTrunkInstanced.count = treeCount;
    if (this.treeFoliageInstanced) this.treeFoliageInstanced.count = treeCount;
    if (this.treeSnowInstanced) this.treeSnowInstanced.count = treeCount;
    if (this.treeShadowInstanced) this.treeShadowInstanced.count = treeCount;

    let maxRock = -1;
    for (let i = this.rockCapacity - 1; i >= 0; i--) {
      if (this.rockSlotsUsed[i]) {
        maxRock = i;
        break;
      }
    }
    if (this.rockInstanced) this.rockInstanced.count = maxRock + 1;
  }

  private allocTreeSlot(): number {
    for (let i = 0; i < this.treeCapacity; i++) {
      if (!this.treeSlotsUsed[i]) {
        this.treeSlotsUsed[i] = true;
        return i;
      }
    }
    return -1;
  }

  private releaseTreeSlots(indices: number[]): void {
    if (
      !this.treeTrunkInstanced ||
      !this.treeFoliageInstanced ||
      !this.treeSnowInstanced ||
      !this.treeShadowInstanced ||
      indices.length === 0
    ) {
      return;
    }
    const zero = this.zeroMat;
    for (const idx of indices) {
      this.treeSlotsUsed[idx] = false;
      this.treeTrunkInstanced.setMatrixAt(idx, zero);
      this.treeFoliageInstanced.setMatrixAt(idx, zero);
      this.treeSnowInstanced.setMatrixAt(idx, zero);
      this.treeShadowInstanced.setMatrixAt(idx, zero);
    }
    this.treeTrunkInstanced.instanceMatrix.needsUpdate = true;
    this.treeFoliageInstanced.instanceMatrix.needsUpdate = true;
    this.treeSnowInstanced.instanceMatrix.needsUpdate = true;
    this.treeShadowInstanced.instanceMatrix.needsUpdate = true;
  }

  private allocRockSlot(): number {
    for (let i = 0; i < this.rockCapacity; i++) {
      if (!this.rockSlotsUsed[i]) {
        this.rockSlotsUsed[i] = true;
        return i;
      }
    }
    return -1;
  }

  private releaseRockSlots(indices: number[]): void {
    if (!this.rockInstanced || indices.length === 0) return;
    const zero = this.zeroMat;
    for (const idx of indices) {
      this.rockSlotsUsed[idx] = false;
      this.rockInstanced.setMatrixAt(idx, zero);
    }
    this.rockInstanced.instanceMatrix.needsUpdate = true;
  }

  updateAnimatedWorld(
    dt: number,
    elapsedSec: number,
    playerX: number,
    playerLocalZ: number
  ): void {
    if (this.treeFoliageMat?.userData.uTime) {
      this.treeFoliageMat.userData.uTime.value = elapsedSec;
    }
    this.sharedTerrainUniforms.uTime.value = elapsedSec;

    this.sunLight.position.set(
      playerX + this.sunDir.x * 95,
      this.sunDir.y * 95 + 10,
      playerLocalZ + this.sunDir.z * 95
    );
    this.sunLight.target.position.set(playerX, -6, playerLocalZ - 26);
    this.sunLight.target.updateMatrixWorld();

    const playerAbsZ = playerLocalZ + this.originZ;

    for (const g of this.gondolas) {
      const track = this.liftTracks[g.trackIdx];
      if (!track) continue;
      const dir = g.side > 0 ? 1 : -1;
      g.t = (g.t + dir * dt * 0.032 + 1) % 1;
      const pt = this.sampleCablePoint(track, g.side, g.t);
      const inView = Math.abs(pt.absZ - playerAbsZ) < 185;
      g.mesh.visible = inView;
      if (!inView) continue;
      g.mesh.position.set(pt.x, pt.rawY - this.originY, pt.absZ - this.originZ);
      g.mesh.rotation.z = Math.sin(elapsedSec * 1.4 + g.t * 10) * 0.035;
    }

    for (const gate of this.gates) {
      gate.mesh.visible = Math.abs(gate.absZ - playerAbsZ) < 170;
    }

    for (const b of this.bears) {
      const distZ = Math.abs(b.absZ - playerAbsZ);
      b.mesh.visible = distZ < 185;
      if (!b.mesh.visible) continue;

      b.currentX = b.baseX + Math.sin(elapsedSec * b.speed + b.phase) * b.patrolAmp;
      const rawY = this.getRawHeight(b.currentX, b.absZ);
      b.mesh.position.set(b.currentX, rawY - this.originY, b.absZ - this.originZ);

      const dir = Math.cos(elapsedSec * b.speed + b.phase);
      b.mesh.rotation.y = dir >= 0 ? -Math.PI / 2 : Math.PI / 2;

      const distToPlayer = Math.hypot(b.currentX - playerX, b.absZ - playerAbsZ);
      if (distToPlayer < 24) {
        b.alerted = true;
        b.mesh.rotation.x = THREE.MathUtils.lerp(b.mesh.rotation.x, 0.2, 0.12);
      } else {
        b.alerted = false;
        b.mesh.rotation.x = THREE.MathUtils.lerp(b.mesh.rotation.x, 0, 0.08);
      }
    }
  }

  private initNightHorror(time: TimeOfDay): void {
    if (time !== 'noite-tenebrosa') return;
    this.nightHorror = true;

    const eyeGeo = new THREE.SphereGeometry(0.115, 8, 6);
    const haloGeo = new THREE.PlaneGeometry(0.92, 0.92);
    this.extraDisposables.push(eyeGeo, haloGeo);

    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      fog: false,
      toneMapped: false,
    });
    const haloMat = new THREE.MeshBasicMaterial({
      map: this.texSuite.iceGlintTex,
      color: 0xffffff,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    });
    this.nightEyeMaterials.push(coreMat, haloMat);

    const coreInst = new THREE.InstancedMesh(eyeGeo, coreMat, 20);
    const haloInst = new THREE.InstancedMesh(haloGeo, haloMat, 20);
    coreInst.frustumCulled = false;
    haloInst.frustumCulled = false;

    const colors = [0xff2a1a, 0xffaa1d, 0xfff07a, 0x7dff5a].map((hex) => new THREE.Color(hex));
    const zeroMat = this.zeroMat;

    for (let i = 0; i < 10; i++) {
      const colorIdx = i % colors.length;
      const c = colors[colorIdx];
      coreInst.setColorAt(i * 2, c);
      coreInst.setColorAt(i * 2 + 1, c);
      haloInst.setColorAt(i * 2, c);
      haloInst.setColorAt(i * 2 + 1, c);

      const gap = 0.16 + (i % 3) * 0.05;
      if (i < 4) {
        const side = i % 2 === 0 ? -1 : 1;
        const absZ = this.originZ - (34 + i * 28);
        const ex = this.getPisteCenterX(absZ) + side * (16.5 + (i % 2) * 3.5);
        const ey = this.getRawHeight(ex, absZ) + 1.6 + (i % 2) * 0.55;
        this.eyePairs.push({
          timer: 1.4 + i * 0.7,
          on: true,
          absZ,
          x: ex,
          y: ey,
          gap,
          colorIdx,
        });
      } else {
        coreInst.setMatrixAt(i * 2, zeroMat);
        coreInst.setMatrixAt(i * 2 + 1, zeroMat);
        haloInst.setMatrixAt(i * 2, zeroMat);
        haloInst.setMatrixAt(i * 2 + 1, zeroMat);
        this.eyePairs.push({
          timer: (i - 3) * 0.45,
          on: false,
          absZ: 0,
          x: 0,
          y: 0,
          gap,
          colorIdx,
        });
      }
    }

    if (coreInst.instanceColor) coreInst.instanceColor.needsUpdate = true;
    if (haloInst.instanceColor) haloInst.instanceColor.needsUpdate = true;
    coreInst.instanceMatrix.needsUpdate = true;
    haloInst.instanceMatrix.needsUpdate = true;

    this.nightEyeCoreInst = coreInst;
    this.nightEyeHaloInst = haloInst;
    this.propsRoot.add(coreInst, haloInst);

    const holder = new THREE.Group();
    holder.scale.setScalar(1.45);
    const fb = sharedModelLoader.getImmediateFallback('alpine-bear.glb');
    this.applyBearGallop(fb);
    holder.add(fb);

    const extraLights = GRAPHICS_PRESETS[this.graphicsPreset].enableExtraNightLights;

    const bearRimLight = new THREE.PointLight(0x9bc4ff, 5.5, 16, 1.25);
    bearRimLight.position.set(0, 2.0, 0.9);
    bearRimLight.visible = extraLights;
    holder.add(bearRimLight);

    const bearEyeGlow = new THREE.PointLight(0xff3828, 2.2, 7, 1.4);
    bearEyeGlow.position.set(0, 1.15, -1.35);
    bearEyeGlow.visible = extraLights;
    holder.add(bearEyeGlow);

    const bearEyeMat = new THREE.MeshBasicMaterial({
      color: 0xff1e1e,
      fog: false,
      toneMapped: false,
    });
    const bearHaloMat = new THREE.MeshBasicMaterial({
      map: this.texSuite.iceGlintTex,
      color: 0xff2828,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    });
    this.nightEyeMaterials.push(bearEyeMat, bearHaloMat);

    const bearEyeGroup = new THREE.Group();
    for (const ex of [-0.14, 0.14]) {
      const eyeMesh = new THREE.Mesh(eyeGeo, bearEyeMat);
      eyeMesh.position.set(ex, 1.08, -1.16);
      eyeMesh.scale.setScalar(0.55);
      const eyeHalo = new THREE.Mesh(haloGeo, bearHaloMat);
      eyeHalo.position.set(ex, 1.08, -1.16);
      eyeHalo.scale.setScalar(0.45);
      bearEyeGroup.add(eyeMesh, eyeHalo);
    }
    holder.add(bearEyeGroup);

    void sharedModelLoader.getInstance('alpine-bear.glb').then((loaded) => {
      holder.remove(fb);
      this.applyBearGallop(loaded);
      holder.add(loaded);
    });

    holder.visible = false;
    this.propsRoot.add(holder);
    this.chaser = {
      mesh: holder,
      rimLight: bearRimLight,
      eyeLight: bearEyeGlow,
      absZ: 0,
      x: 0,
      speed: 0,
      started: false,
      time: 0,
    };
  }

  updateNightHorror(
    dt: number,
    playerX: number,
    playerLocalZ: number,
    playerMs: number,
    halted: boolean
  ): void {
    if (!this.nightHorror) return;
    const playerAbsZ = playerLocalZ + this.originZ;
    const coreInst = this.nightEyeCoreInst;
    const haloInst = this.nightEyeHaloInst;

    if (coreInst && haloInst) {
      const dummy = this.nightEyeDummy;
      for (let i = 0; i < this.eyePairs.length; i++) {
        const e = this.eyePairs[i];
        e.timer -= dt;
        if (e.timer <= 0) {
          if (e.on) {
            e.on = false;
            e.timer = 0.65 + Math.random() * 2.4;
          } else {
            e.on = true;
            e.absZ = playerAbsZ - (24 + Math.random() * 82);
            const side = Math.random() < 0.5 ? -1 : 1;
            e.x = this.getPisteCenterX(e.absZ) + side * (16 + Math.random() * 14);
            e.y = this.getRawHeight(e.x, e.absZ) + 1.0 + Math.random() * 1.6;
            e.timer = 1.2 + Math.random() * 2.1;
          }
        }

        const blinkPulse = Math.sin((e.timer + e.absZ) * 18);
        const show = e.on && blinkPulse > -0.82;
        if (!show) {
          dummy.scale.setScalar(0);
          dummy.updateMatrix();
          coreInst.setMatrixAt(i * 2, dummy.matrix);
          coreInst.setMatrixAt(i * 2 + 1, dummy.matrix);
          haloInst.setMatrixAt(i * 2, dummy.matrix);
          haloInst.setMatrixAt(i * 2 + 1, dummy.matrix);
        } else {
          const localY = e.y - this.originY;
          const localZ = e.absZ - this.originZ;
          const toPlayerYaw = Math.atan2(playerX - e.x, playerLocalZ - localZ);
          const rightX = Math.cos(toPlayerYaw);
          const rightZ = -Math.sin(toPlayerYaw);
          const fwdX = Math.sin(toPlayerYaw);
          const fwdZ = Math.cos(toPlayerYaw);

          for (const side of [-1, 1] as const) {
            const slot = i * 2 + (side < 0 ? 0 : 1);
            const ex = e.x + rightX * (side * e.gap);
            const ez = localZ + rightZ * (side * e.gap);
            dummy.scale.setScalar(1);
            dummy.rotation.set(0, 0, 0);
            dummy.position.set(ex, localY, ez);
            dummy.updateMatrix();
            coreInst.setMatrixAt(slot, dummy.matrix);

            dummy.position.set(ex + fwdX * 0.05, localY, ez + fwdZ * 0.05);
            dummy.lookAt(playerX, localY, playerLocalZ);
            dummy.updateMatrix();
            haloInst.setMatrixAt(slot, dummy.matrix);
          }
        }
      }
      coreInst.instanceMatrix.needsUpdate = true;
      haloInst.instanceMatrix.needsUpdate = true;
    }

    const c = this.chaser;
    if (!c) return;
    c.time += dt;
    if (!c.started) {
      if (c.time < 0.75) return;
      c.started = true;
      c.absZ = playerAbsZ + 17;
      c.x = this.getPisteCenterX(c.absZ);
      c.speed = Math.max(13.5, playerMs * 0.9);
      c.mesh.visible = true;
    }

    if (!halted) {
      const playerSpeed = Math.max(playerMs, 0);
      const targetSpeed = Math.max(12.5 + c.time * 0.14, playerSpeed * 0.9);
      c.speed += (Math.min(targetSpeed, 32) - c.speed) * Math.min(1, dt * 0.9);
      const gap = c.absZ - playerAbsZ;
      if (gap > 85) {
        c.speed = Math.max(c.speed, playerSpeed * 1.12);
      }
      c.absZ -= c.speed * dt;
      const targetX = playerX + Math.sin(c.time * 2.3) * 1.45;
      c.x += (targetX - c.x) * Math.min(1, dt * 2.2);
    }

    const wy = this.getRawHeight(c.x, c.absZ);
    const bob = halted ? 0 : Math.abs(Math.sin(c.time * 9.5)) * 0.24;
    c.mesh.position.set(c.x, wy - this.originY + bob, c.absZ - this.originZ);
    const dx = playerX - c.x;
    const dz = playerAbsZ - c.absZ;
    c.mesh.rotation.y = Math.atan2(-dx, -dz);
    c.mesh.rotation.x = halted ? 0 : Math.sin(c.time * 9.5) * 0.08 - 0.14;
  }

  getChaser(): { x: number; absZ: number } | null {
    const c = this.chaser;
    return c && c.started ? { x: c.x, absZ: c.absZ } : null;
  }

  getChaserDistance(playerX: number, playerLocalZ: number): number | null {
    const c = this.chaser;
    if (!c || !c.started) return null;
    const playerAbsZ = playerLocalZ + this.originZ;
    return Math.hypot(playerX - c.x, playerAbsZ - c.absZ);
  }

  getGates(): WorldGate[] {
    return this.gates;
  }

  getBears(): WorldBear[] {
    return this.bears;
  }

  getCrevasses(): WorldCrevasse[] {
    return this.crevasses;
  }

  getStopZone(): WorldStopZone | null {
    return this.stopZone;
  }

  getFinishAbsZ(): number | null {
    return this.finishAbsZ;
  }

  checkObstacleCollision(
    playerX: number,
    playerLocalY: number,
    playerLocalZ: number
  ): ObstacleCollisionResult {
    const playerAbsZ = playerLocalZ + this.originZ;
    const playerRawY = playerLocalY + this.originY;
    const currentCz = Math.max(0, Math.floor(-playerAbsZ / CHUNK_L));

    for (let cz = currentCz - 1; cz <= currentCz + 1; cz++) {
      const chunk = this.chunks.get(cz);
      if (!chunk) continue;

      const tIdx = chunk.treeIndices;
      for (let j = 0; j < tIdx.length; j++) {
        const slot = tIdx[j];
        if (!this.treeSlotsUsed[slot]) continue;
        const c = this.treeWorldCoords[slot];
        if (
          Math.abs(c.absZ - playerAbsZ) < 1.25 &&
          Math.abs(c.x - playerX) < 1.1 &&
          playerRawY < c.rawY + 7.5
        ) {
          return { hit: true, reason: 'Impacto com Pinheiro Alpino fora da pista!', kind: 'tree' };
        }
      }

      const rIdx = chunk.rockIndices;
      for (let j = 0; j < rIdx.length; j++) {
        const slot = rIdx[j];
        if (!this.rockSlotsUsed[slot]) continue;
        const r = this.rockWorldCoords[slot];
        if (
          Math.abs(r.absZ - playerAbsZ) < r.radZ &&
          Math.abs(r.x - playerX) < r.radX &&
          playerRawY < r.topY - 0.15
        ) {
          return {
            hit: true,
            reason: 'Colisão com Pedregulho de Granito no backcountry!',
            kind: 'rock',
            rockSlot: slot,
          };
        }
      }
    }

    for (let i = 0; i < this.chaletObstacles.length; i++) {
      const ch = this.chaletObstacles[i];
      if (
        Math.abs(ch.absZ - playerAbsZ) < 4.4 &&
        Math.abs(ch.x - playerX) < 5.0 &&
        playerRawY < ch.rawY + 7.2
      ) {
        return { hit: true, reason: 'Colisão com Chalé da Vila Alpina!', kind: 'chalet' };
      }
    }

    for (let i = 0; i < this.pylonObstacles.length; i++) {
      const py = this.pylonObstacles[i];
      if (
        Math.abs(py.absZ - playerAbsZ) < 1.15 &&
        Math.abs(py.x - playerX) < 1.15 &&
        playerRawY < py.rawY + 11.2
      ) {
        return { hit: true, reason: 'Colisão com Torre de Aço do Teleférico!', kind: 'pylon' };
      }
    }

    return { hit: false, reason: '' };
  }

  smashRockSlot(slot: number): boolean {
    if (
      slot < 0 ||
      slot >= this.rockCapacity ||
      !this.rockSlotsUsed[slot] ||
      !this.rockInstanced
    ) {
      return false;
    }
    this.rockSlotsUsed[slot] = false;
    this.rockInstanced.setMatrixAt(slot, this.zeroMat);
    this.rockInstanced.instanceMatrix.needsUpdate = true;
    return true;
  }

  checkTreeCollision(playerX: number, playerLocalZ: number): boolean {
    const res = this.checkObstacleCollision(playerX, this.getLocalHeight(playerX, playerLocalZ), playerLocalZ);
    return res.hit;
  }

  dispose(): void {
    for (const chunk of this.chunks.values()) {
      chunk.geometry.dispose();
    }
    for (const chunk of this.chunkPool) {
      chunk.geometry.dispose();
    }
    for (const batch of this.staticBatches) {
      batch.dispose(this.propsRoot);
    }
    for (const mat of this.nightEyeMaterials) {
      mat.dispose();
    }
    if (this.gateBeaconGeo) {
      this.gateBeaconGeo.dispose();
      this.gateBeaconGeo = null;
    }
    for (const mat of this.gateBeaconMats.values()) {
      mat.dispose();
    }
    this.gateBeaconMats.clear();
    if (this.sharedBlueGateMat) {
      this.sharedBlueGateMat.dispose();
      this.sharedBlueGateMat = null;
    }
    if (this.nightEyeCoreInst) {
      this.nightEyeCoreInst.dispose();
      this.nightEyeCoreInst = null;
    }
    if (this.nightEyeHaloInst) {
      this.nightEyeHaloInst.dispose();
      this.nightEyeHaloInst = null;
    }
    for (const d of this.extraDisposables) {
      d.dispose();
    }
    this.extraDisposables = [];
    for (const mat of this.terrainMaterials.values()) {
      mat.dispose();
    }
    this.terrainMaterials.clear();
    this.floodPoolTex.dispose();
    this.floodPoolMat.dispose();
    this.floodLampMat.dispose();
    this.chaletWindowTex.dispose();
    this.chaletWindowMat.dispose();
    this.chaletWoodMat.dispose();
    this.chaletStoneMat.dispose();
    this.chaletRoofMat.dispose();
    this.sharedSteelMat.dispose();
    this.sharedCableMat.dispose();
    this.sharedOrangePadMat.dispose();
    this.sharedFenceNetMat.dispose();
    this.sharedBlueBaliseMat.dispose();
    this.sharedRedBaliseMat.dispose();
    this.sharedKickerStripeMat.dispose();
    this.sharedKickerPoleMat.dispose();
    this.sharedCrevasseIceMat.dispose();
    this.sharedCrevassePostMat.dispose();
    this.sharedJibRailMat.dispose();
    this.sharedJibBoxMat.dispose();
    this.sharedJibRainbowMat.dispose();
    this.sharedJibLogMat.dispose();
    if (this.treeShadowMat) this.treeShadowMat.dispose();

    for (const mat of [
      this.treeTrunkStdMat,
      this.treeTrunkLambMat,
      this.treeFoliageStdMat,
      this.treeFoliageLambMat,
      this.treeSnowStdMat,
      this.treeSnowLambMat,
      this.rockStdMat,
      this.rockLambMat,
    ]) {
      mat?.dispose();
    }

    for (const im of [
      this.treeTrunkInstanced,
      this.treeFoliageInstanced,
      this.treeSnowInstanced,
      this.treeShadowInstanced,
      this.rockInstanced,
    ]) {
      if (im) {
        im.geometry.dispose();
      }
    }

    if (this.ownsTexSuite) {
      this.texSuite.dispose();
    }

    this.scene.remove(
      this.worldRoot,
      this.hemiLight,
      this.ambientLight,
      this.sunLight,
      this.sunLight.target
    );
  }
}
