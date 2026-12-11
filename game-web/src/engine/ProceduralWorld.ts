import * as THREE from 'three';
import {
  GraphicsPreset,
  MissionId,
  RunConfig,
  TimeOfDay,
  WeatherType,
} from '../types/game';
import { GRAPHICS_PRESETS } from '../data/catalog';
import { getImmediatePineParts, sharedModelLoader } from './ModelLoader';

export type SurfaceType = 'groomed' | 'ice' | 'powder' | 'crevasse';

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

interface TerrainChunk {
  cz: number;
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
  side: -1 | 1; // +1 descending (-Z), -1 ascending (+Z)
  t: number;
}

const CHUNK_W = 320;
const CHUNK_L = 64;
const SEG_X = 48;
const SEG_Z = 16;
const REBASE_STEP = 1024; // 16 chunks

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

    // Timber window mullions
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

function createGraniteBoulderGeometry(): THREE.BufferGeometry {
  const geo = new THREE.DodecahedronGeometry(1.5, 1);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const n = valueNoise2D(vx * 1.4 + 3.1, vz * 1.4 + vy * 0.9);
    const scale = 0.72 + n * 0.56;
    pos.setXYZ(i, vx * scale, vy * (0.62 + n * 0.42), vz * scale);
  }
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

export class ProceduralWorld {
  private scene: THREE.Scene;
  private worldRoot = new THREE.Group();
  private propsRoot = new THREE.Group();
  private chunksRoot = new THREE.Group();

  private originZ = 0;
  private originY = 0;

  private chunks = new Map<number, TerrainChunk>();
  private chunkPool: TerrainChunk[] = [];
  private terrainMat: THREE.MeshStandardMaterial;

  // 3-part synchronized instanced pine forest (trunk + foliage + snow_caps)
  private treeTrunkInstanced: THREE.InstancedMesh | null = null;
  private treeFoliageInstanced: THREE.InstancedMesh | null = null;
  private treeSnowInstanced: THREE.InstancedMesh | null = null;
  private treeCapacity = 900;
  private treeMatrices: THREE.Matrix4[] = [];
  private treeSlotsUsed: boolean[] = [];
  private treeWorldCoords: Array<{ x: number; absZ: number }> = [];

  // Instanced granite alpine rock outcrops
  private rockInstanced: THREE.InstancedMesh | null = null;
  private rockCapacity = 240;
  private rockMatrices: THREE.Matrix4[] = [];
  private rockSlotsUsed: boolean[] = [];
  private rockWorldCoords: Array<{ x: number; absZ: number }> = [];

  private gates: WorldGate[] = [];
  private bears: WorldBear[] = [];
  private kickers: WorldKicker[] = [];
  private crevasses: WorldCrevasse[] = [];
  private stopZone: WorldStopZone | null = null;
  private finishAbsZ: number | null = null;

  private liftTracks: LiftCableTrack[] = [];
  private gondolas: GondolaInstance[] = [];
  private dynamicMarkers: THREE.Object3D[] = [];

  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private ambientLight: THREE.AmbientLight;
  private sunDir = new THREE.Vector3(-0.38, 0.52, -0.76).normalize();

  // Shared material kit for resort architecture & lighting decals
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
  private sharedBlueBaliseMat: THREE.MeshStandardMaterial;
  private sharedRedBaliseMat: THREE.MeshStandardMaterial;

  private runConfig: RunConfig;
  private graphicsPreset: GraphicsPreset;
  private drawChunks = 8;

  constructor(scene: THREE.Scene, config: RunConfig, preset: GraphicsPreset) {
    this.scene = scene;
    this.runConfig = config;
    this.graphicsPreset = preset;
    this.drawChunks = GRAPHICS_PRESETS[preset].drawDistanceChunks;

    this.scene.add(this.worldRoot);
    this.worldRoot.add(this.chunksRoot);
    this.worldRoot.add(this.propsRoot);

    this.terrainMat = this.createTerrainMaterial();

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
    this.chaletWoodMat = new THREE.MeshStandardMaterial({ color: 0x452918, roughness: 0.84 });
    this.chaletStoneMat = new THREE.MeshStandardMaterial({ color: 0x525d6d, roughness: 0.9 });
    this.chaletRoofMat = new THREE.MeshStandardMaterial({ color: 0xf4f8ff, roughness: 0.65 });
    this.sharedSteelMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.82, roughness: 0.3 });
    this.sharedCableMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.88, roughness: 0.32 });
    this.sharedOrangePadMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.55 });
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

    this.hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x3b608c, 0.92);
    this.ambientLight = new THREE.AmbientLight(0xcbd5e1, 0.32);
    this.sunLight = new THREE.DirectionalLight(0xfff7ed, 2.0);
    this.sunLight.castShadow = GRAPHICS_PRESETS[preset].shadows;
    this.sunLight.shadow.mapSize.set(
      GRAPHICS_PRESETS[preset].shadowSize,
      GRAPHICS_PRESETS[preset].shadowSize
    );
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.03;
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 230;
    const d = 80;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;

    this.scene.add(this.hemiLight, this.ambientLight, this.sunLight, this.sunLight.target);

    this.applyAtmosphere(config.timeOfDay, config.weather);
    this.initTreeAndRockInstancing();
    this.buildStaticRunFeatures();
    this.initNightHorror(config.timeOfDay);
    this.updateChunks(0);
  }

  private createTerrainMaterial(): THREE.MeshStandardMaterial {
    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.66,
      metalness: 0.04,
      envMapIntensity: 0.85,
      flatShading: false,
    });

    mat.userData.uSparkleStrength = { value: 0.65 };

    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uSparkleStrength = mat.userData.uSparkleStrength;

      shader.vertexShader =
        'attribute vec4 aTerrainMeta;\n' +
        'varying vec4 vTerrainMeta;\n' +
        'varying vec3 vTerrainNorm;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           vTerrainMeta = aTerrainMeta;
           vTerrainNorm = normalize(normal);`
        );

      shader.fragmentShader =
        'uniform float uSparkleStrength;\n' +
        'varying vec4 vTerrainMeta;\n' +
        'varying vec3 vTerrainNorm;\n' +
        `float alpenHash21(vec2 p) {
          p = fract(p * vec2(127.1, 311.7));
          p += dot(p, p + 34.12);
          return fract(p.x * p.y);
        }
        float alpenNoise2(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(alpenHash21(i), alpenHash21(i + vec2(1.0, 0.0)), u.x),
            mix(alpenHash21(i + vec2(0.0, 1.0)), alpenHash21(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }\n` +
        shader.fragmentShader
          .replace(
            '#include <color_fragment>',
            `#include <color_fragment>
             float pisteLat = vTerrainMeta.x;
             float absWorldZ = vTerrainMeta.y;
             float worldX = vTerrainMeta.z;
             float iceCrevMask = vTerrainMeta.w;
             vec2 wXZ = vec2(worldX, absWorldZ);

             // Crisp groomed snowcat corduroy micro-ribs (anti-aliased)
             float absLat = abs(pisteLat);
             float groomedZone = 1.0 - smoothstep(14.5, 19.5, absLat);
             float phase = pisteLat * 11.0;
             float rib = sin(phase);
             float aaAtten = 1.0 - smoothstep(0.6, 2.2, fwidth(phase));
             float corduroy = rib * groomedZone * aaAtten * (1.0 - iceCrevMask);
             diffuseColor.rgb *= (0.97 + 0.04 * corduroy);

             // Subtle off-piste powder wind ripples
             float powderRip = alpenNoise2(wXZ * vec2(0.22, 0.14));
             float offPiste = smoothstep(15.0, 26.0, absLat);
             diffuseColor.rgb *= (1.0 - offPiste * 0.06 * (1.0 - powderRip));

             // Craggy alpine granite striations on steep canyon walls
             float steepCliff = (1.0 - smoothstep(0.56, 0.78, vTerrainNorm.y)) * smoothstep(26.0, 42.0, absLat);
             if (steepCliff > 0.01) {
               float rockFissure = alpenNoise2(wXZ * vec2(0.18, 0.24));
               float strata = alpenNoise2(vec2(worldX * 0.08 + absWorldZ * 0.08, vTerrainNorm.x * 3.0));
               vec3 graniteCol = mix(vec3(0.15, 0.19, 0.25), vec3(0.36, 0.42, 0.50), rockFissure * 0.7 + strata * 0.3);
               diffuseColor.rgb = mix(diffuseColor.rgb, graniteCol, steepCliff * 0.88);
             }`
          )
          .replace(
            '#include <roughnessmap_fragment>',
            `#include <roughnessmap_fragment>
             float iceFactor = clamp(vTerrainMeta.w, 0.0, 1.0);
             float cordRough = (1.0 - smoothstep(14.5, 19.5, abs(vTerrainMeta.x))) * sin(vTerrainMeta.x * 11.0) * 0.08;
             roughnessFactor = clamp(mix(roughnessFactor + cordRough, 0.18, iceFactor), 0.14, 0.95);`
          )
          .replace(
            '#include <emissivemap_fragment>',
            `#include <emissivemap_fragment>
             // Subtle snow crystal micro-sparkles in sunlit/moonlit powder & corduroy
             vec2 spCell = floor(vec2(vTerrainMeta.z, vTerrainMeta.y) * 5.2);
             float spRnd = alpenHash21(spCell);
             if (spRnd > 0.965 && uSparkleStrength > 0.05) {
               vec3 viewDirSafe = normalize(vViewPosition + vec3(1e-5));
               vec3 normSafe = normalize(vNormal + vec3(1e-5));
               float glint = pow(max(0.0001, dot(normSafe, viewDirSafe)), 3.0);
               float snowOnly = smoothstep(0.68, 0.88, vTerrainNorm.y);
               totalEmissiveRadiance += vec3(0.75, 0.90, 1.0) * glint * snowOnly * uSparkleStrength * 0.48;
             }`
          );
    };

    mat.customProgramCacheKey = () => 'alpen-terrain-snow-v2';
    return mat;
  }

  getSunDirection(): THREE.Vector3 {
    return this.sunDir;
  }

  getOriginZ(): number {
    return this.originZ;
  }

  getOriginY(): number {
    return this.originY;
  }

  /**
   * Piste centerline X as a deterministic function of absolute distance downhill.
   */
  getPisteCenterX(absZ: number): number {
    const dist = -absZ;
    if (this.runConfig.mode === 'academy' && (this.runConfig.missionId === 'M4' || this.runConfig.missionId === 'M6')) {
      return Math.sin(dist * 0.004) * 6;
    }
    return Math.sin(dist * 0.0042) * 26 + Math.sin(dist * 0.0014) * 18;
  }

  getBiomeAt(absZ: number): BiomeInfo {
    if (this.runConfig.mode === 'academy') {
      return { name: 'Ski Academy · Pista Técnica', inResortZone: true };
    }
    const dist = Math.max(0, -absZ);
    const cycle = dist % 2400;
    if (cycle < 480) return { name: 'Resort Piste · Vila Alpina', inResortZone: true };
    if (cycle < 960) return { name: 'Pine Forest · Floresta Boreal', inResortZone: false };
    if (cycle < 1400) return { name: 'Freestyle Park · Big Air', inResortZone: true };
    if (cycle < 1760) return { name: 'Glacier Crevasse · Vala Enorme', inResortZone: false };
    return { name: 'Backcountry Bear Ridge', inResortZone: false };
  }

  private getCrevasseDepthAt(x: number, absZ: number): number {
    if (this.runConfig.mode === 'academy') return 0;
    const dist = Math.max(0, -absZ);
    const cycleIndex = Math.floor(dist / 2400);
    const crevasseCenterDist = cycleIndex * 2400 + 1580;
    const dz = Math.abs(dist - crevasseCenterDist);
    const centerX = this.getPisteCenterX(-crevasseCenterDist);
    if (dz < 7.2 && Math.abs(x - centerX) < 65) {
      const t = 1 - dz / 7.2;
      return 21 * Math.pow(t, 0.75);
    }
    return 0;
  }

  private getKickerBoostAt(x: number, absZ: number): number {
    let boost = 0;
    for (const k of this.kickers) {
      const dx = Math.abs(x - k.x);
      if (dx < k.width * 0.5) {
        const relZ = absZ - k.absZ; // positive uphill of lip, 0 at lip
        if (relZ >= 0 && relZ <= k.length) {
          const t = 1 - relZ / k.length;
          const rampH = Math.pow(t, 1.55) * k.height;
          const sideTaper = 1 - Math.pow(dx / (k.width * 0.5), 3);
          boost = Math.max(boost, rampH * sideTaper);
        } else if (relZ < 0 && relZ > -2.0) {
          const dropT = 1 + relZ / 2.0;
          boost = Math.max(boost, k.height * Math.max(0, dropT) * 0.25);
        }
      }
    }
    return boost;
  }

  getRawHeight(x: number, absZ: number): number {
    // Signed dist ensures continuous 19°-29° slope directly through z = 0 (no spawn plateau!)
    const dist = -absZ;
    const baseDrop = -dist * 0.34 - Math.sin(dist * 0.0048) * 12;
    const centerX = this.getPisteCenterX(absZ);
    const distFromPiste = Math.abs(x - centerX);

    // Groomed piste corridor (~36m wide), rolling shoulders (18..36m), steep U-shaped alpine canyon walls (36..160m)
    const corridorMask = Math.min(1, Math.max(0, (distFromPiste - 16) / 26));
    const wallEx = Math.max(0, distFromPiste - 26);
    const bowlWalls = Math.pow(wallEx / 28, 1.58) * 9.5;
    const cliffButtresses =
      Math.max(0, Math.min(1, (distFromPiste - 42) / 55)) *
      ridgedNoise(x * 0.022, absZ * 0.022) *
      22;
    const macroUndulation = fbm(x * 0.014, absZ * 0.014) * (2.2 + corridorMask * 6.8);
    const moguls =
      corridorMask *
      Math.sin(x * 0.35 + absZ * 0.22) *
      Math.cos(absZ * 0.28) *
      0.52;

    let h = baseDrop + bowlWalls + cliffButtresses + macroUndulation + moguls;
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

  applyAtmosphere(time: TimeOfDay, weather: WeatherType): void {
    let fogColor = 0xb8d7f2;
    let sunColor = 0xfff8eb;
    let sunIntensity = 2.15;
    let hemiSky = 0xdbeafe;
    let hemiGround = 0x4b709c;
    let hemiIntensity = 0.95;
    let ambientIntensity = 0.34;
    let fogDensity = 0.00125;
    let sparkle = 0.68;

    if (time === 'dia') {
      this.sunDir.set(-0.38, 0.52, -0.76).normalize();
    } else if (time === 'entardecer') {
      this.sunDir.set(-0.62, 0.16, -0.77).normalize();
      fogColor = 0xe39e7c;
      sunColor = 0xff9a52;
      sunIntensity = 1.95;
      hemiSky = 0x8e86b8;
      hemiGround = 0x5c4a5e;
      hemiIntensity = 0.85;
      ambientIntensity = 0.34;
      fogDensity = 0.00148;
      sparkle = 0.55;
    } else if (time === 'noite-iluminada') {
      this.sunDir.set(0.32, 0.44, -0.84).normalize();
      fogColor = 0x162742;
      sunColor = 0x9ec5ff;
      sunIntensity = 1.15;
      hemiSky = 0x3b5c8a;
      hemiGround = 0x1a2c47;
      hemiIntensity = 0.68;
      ambientIntensity = 0.34;
      fogDensity = 0.00165;
      sparkle = 0.35;
    } else if (time === 'noite-tenebrosa') {
      this.sunDir.set(0.28, 0.36, -0.89).normalize();
      fogColor = 0x070d1a;
      sunColor = 0x7094c4;
      sunIntensity = 0.18;
      hemiSky = 0x203252;
      hemiGround = 0x0c1422;
      hemiIntensity = 0.22;
      ambientIntensity = 0.14;
      fogDensity = 0.00215;
      sparkle = 0.18;
    }

    if (weather === 'nevasca') {
      fogDensity = time === 'noite-tenebrosa' ? 0.0052 : 0.0046;
      sparkle *= 0.25;
      if (time === 'dia') {
        fogColor = 0xc2d2e3;
        sunIntensity = 1.25;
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

    if (this.terrainMat.userData.uSparkleStrength) {
      this.terrainMat.userData.uSparkleStrength.value = sparkle;
    }

    // Update zero-cost floodlight decals & warm chalet windows
    if (time === 'entardecer') {
      this.floodPoolMat.opacity = 0.42;
      this.floodPoolMat.color.setHex(0xffb76b);
      this.floodLampMat.emissiveIntensity = 2.8;
      this.chaletWindowMat.emissiveIntensity = 1.85;
    } else if (time === 'noite-iluminada') {
      this.floodPoolMat.opacity = 0.56;
      this.floodPoolMat.color.setHex(0xffd89b);
      this.floodLampMat.emissiveIntensity = 3.2;
      this.chaletWindowMat.emissiveIntensity = 2.2;
    } else if (time === 'noite-tenebrosa') {
      this.floodPoolMat.opacity = 0.06;
      this.floodLampMat.emissiveIntensity = 0.25;
      this.chaletWindowMat.emissiveIntensity = 0.85;
    } else {
      this.floodPoolMat.opacity = 0.0;
      this.floodLampMat.emissiveIntensity = 0.15;
      this.chaletWindowMat.emissiveIntensity = 0.45;
    }
  }

  applyGraphics(preset: GraphicsPreset): void {
    this.graphicsPreset = preset;
    this.drawChunks = GRAPHICS_PRESETS[preset].drawDistanceChunks;
    this.sunLight.castShadow = GRAPHICS_PRESETS[preset].shadows;
    if (this.treeTrunkInstanced && this.treeFoliageInstanced && this.treeSnowInstanced) {
      const sh = GRAPHICS_PRESETS[preset].shadows;
      this.treeTrunkInstanced.castShadow = sh;
      this.treeFoliageInstanced.castShadow = sh;
      this.treeSnowInstanced.castShadow = sh;
    }
  }

  private initTreeAndRockInstancing(): void {
    const pineParts = getImmediatePineParts();
    const shadows = GRAPHICS_PRESETS[this.graphicsPreset].shadows;

    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0x3b2618,
      roughness: 0.92,
      metalness: 0.02,
      envMapIntensity: 0.65,
    });
    const foliageMat = new THREE.MeshStandardMaterial({
      color: 0x163d29,
      roughness: 0.82,
      metalness: 0.02,
      envMapIntensity: 0.75,
    });
    const snowMat = new THREE.MeshStandardMaterial({
      color: 0xf4f8ff,
      roughness: 0.64,
      metalness: 0.04,
      envMapIntensity: 0.9,
    });

    this.treeTrunkInstanced = new THREE.InstancedMesh(pineParts.trunkGeo, trunkMat, this.treeCapacity);
    this.treeFoliageInstanced = new THREE.InstancedMesh(pineParts.foliageGeo, foliageMat, this.treeCapacity);
    this.treeSnowInstanced = new THREE.InstancedMesh(pineParts.snowGeo, snowMat, this.treeCapacity);

    for (const im of [this.treeTrunkInstanced, this.treeFoliageInstanced, this.treeSnowInstanced]) {
      im.castShadow = shadows;
      im.receiveShadow = true;
      im.frustumCulled = false;
    }

    const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < this.treeCapacity; i++) {
      this.treeMatrices.push(zeroMat.clone());
      this.treeSlotsUsed.push(false);
      this.treeWorldCoords.push({ x: 0, absZ: 99999 });
      this.treeTrunkInstanced.setMatrixAt(i, zeroMat);
      this.treeFoliageInstanced.setMatrixAt(i, zeroMat);
      this.treeSnowInstanced.setMatrixAt(i, zeroMat);
    }
    this.treeTrunkInstanced.instanceMatrix.needsUpdate = true;
    this.treeFoliageInstanced.instanceMatrix.needsUpdate = true;
    this.treeSnowInstanced.instanceMatrix.needsUpdate = true;
    this.worldRoot.add(this.treeTrunkInstanced, this.treeFoliageInstanced, this.treeSnowInstanced);

    // Upgrade all 3 layers synchronously once alpine-pine.glb finishes loading
    void sharedModelLoader.getPineInstancingParts().then((parts) => {
      if (!this.treeTrunkInstanced || !this.treeFoliageInstanced || !this.treeSnowInstanced) return;
      this.treeTrunkInstanced.geometry.dispose();
      this.treeTrunkInstanced.geometry = parts.trunkGeo.clone();
      this.treeFoliageInstanced.geometry.dispose();
      this.treeFoliageInstanced.geometry = parts.foliageGeo.clone();
      this.treeSnowInstanced.geometry.dispose();
      this.treeSnowInstanced.geometry = parts.snowGeo.clone();
    });

    // Instanced granite alpine boulders
    const boulderGeo = createGraniteBoulderGeometry();
    const boulderMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.88,
      metalness: 0.06,
      flatShading: true,
      envMapIntensity: 0.7,
    });
    this.rockInstanced = new THREE.InstancedMesh(boulderGeo, boulderMat, this.rockCapacity);
    this.rockInstanced.castShadow = shadows;
    this.rockInstanced.receiveShadow = true;
    this.rockInstanced.frustumCulled = false;
    for (let i = 0; i < this.rockCapacity; i++) {
      this.rockMatrices.push(zeroMat.clone());
      this.rockSlotsUsed.push(false);
      this.rockWorldCoords.push({ x: 0, absZ: 99999 });
      this.rockInstanced.setMatrixAt(i, zeroMat);
    }
    this.rockInstanced.instanceMatrix.needsUpdate = true;
    this.worldRoot.add(this.rockInstanced);
  }

  private buildStaticRunFeatures(): void {
    // 1. Kickers in Endless & M6
    if (this.runConfig.mode === 'academy' && this.runConfig.missionId === 'M6') {
      this.addKicker(this.getPisteCenterX(-180), -180, 12, 18, 3.8);
      this.addKicker(this.getPisteCenterX(-340), -340, 13, 20, 4.2);
    } else if (this.runConfig.mode !== 'academy') {
      for (let cycle = 0; cycle < 6; cycle++) {
        const base = cycle * 2400;
        for (const offset of [1040, 1180, 1310]) {
          const absZ = -(base + offset);
          const cx = this.getPisteCenterX(absZ);
          this.addKicker(cx + (offset === 1180 ? -6 : 5), absZ, 10, 16, 3.2);
        }
        const crevZ = -(base + 1580);
        this.crevasses.push({
          absZCenter: crevZ,
          halfWidthZ: 7.2,
          cleared: false,
        });
        this.addCrevasseBeacons(crevZ);
      }
    }

    // 2. Academy Missions Props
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

    // 3. Resort Architecture, Gondola Cableway, Floodlight Poles, Piste Balises & Bears
    if (this.runConfig.mode !== 'academy') {
      for (let cycle = 0; cycle < 4; cycle++) {
        const base = cycle * 2400;
        this.spawnResortProps(base, cycle);
        this.spawnPisteBalises(base + 30, base + 470);
        this.spawnPisteBalises(base + 980, base + 1390);
        this.spawnBearsForCycle(base);
      }
    } else {
      this.spawnResortProps(0, 0);
      this.spawnPisteBalises(30, 620);
    }
  }

  private addKicker(x: number, absZ: number, width: number, length: number, height: number): void {
    this.kickers.push({ x, absZ, width, length, height });

    // Blue snow-paint takeoff line across lip
    const lipStripe = new THREE.Mesh(
      new THREE.PlaneGeometry(width * 0.92, 0.75),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
    );
    lipStripe.rotation.x = -Math.PI / 2;
    const lipY = this.getRawHeight(x, absZ) + 0.08;
    lipStripe.position.set(x, lipY, absZ);
    lipStripe.userData = { absZ, rawY: lipY };
    this.propsRoot.add(lipStripe);
    this.dynamicMarkers.push(lipStripe);

    // Lip neon chevron poles
    for (const side of [-width * 0.48, width * 0.48]) {
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.07, 0.07, 2.4, 8),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.75 })
      );
      const wx = x + side;
      const wy = this.getRawHeight(wx, absZ) + 1.2;
      pole.position.set(wx, wy, absZ);
      pole.userData = { absZ, rawY: wy };
      this.propsRoot.add(pole);
      this.dynamicMarkers.push(pole);
    }
  }

  private addCrevasseBeacons(crevAbsZ: number): void {
    const cx = this.getPisteCenterX(crevAbsZ);
    const iceMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.35,
      roughness: 0.2,
      metalness: 0.15,
      transparent: true,
      opacity: 0.85,
    });

    // Jagged cyan glacier serac shards along the chasm edge
    for (let s = -24; s <= 24; s += 8) {
      const wx = cx + s;
      const az = crevAbsZ + 8.0;
      const wy = this.getRawHeight(wx, az);
      const shard = new THREE.Mesh(new THREE.ConeGeometry(1.1, 2.8 + Math.abs(s % 3), 5), iceMat);
      shard.position.set(wx, wy + 0.9, az);
      shard.rotation.set(0.22, s * 0.4, (s % 2) * 0.15);
      shard.userData = { absZ: az, rawY: wy + 0.9 };
      this.propsRoot.add(shard);
      this.dynamicMarkers.push(shard);
    }

    for (const offsetZ of [44, 14]) {
      const az = crevAbsZ + offsetZ;
      for (const side of [-14, 14]) {
        const post = new THREE.Mesh(
          new THREE.BoxGeometry(0.45, 2.8, 0.45),
          new THREE.MeshStandardMaterial({
            color: 0xef4444,
            emissive: 0xef4444,
            emissiveIntensity: 1.8,
          })
        );
        const wx = cx + side;
        const wy = this.getRawHeight(wx, az) + 1.4;
        post.position.set(wx, wy, az);
        post.userData = { absZ: az, rawY: wy };
        this.propsRoot.add(post);
        this.dynamicMarkers.push(post);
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
    holder.position.set(x, wy, absZ);
    holder.userData = { absZ, rawY: wy };
    this.propsRoot.add(holder);
    this.dynamicMarkers.push(holder);

    const tint = color === 'red' ? 0xef4444 : color === 'blue' ? 0x38bdf8 : 0xf97316;
    const beacon = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.2, 24),
      new THREE.MeshBasicMaterial({ color: tint, side: THREE.DoubleSide, transparent: true, opacity: 0.46 })
    );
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
                const cloned = m.clone();
                cloned.color.setHex(0x2563eb);
                mesh.material = cloned;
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
    const plane = new THREE.Mesh(geo, mat);
    plane.rotation.x = -Math.PI / 2;
    plane.position.set(zone.x, wy, zone.absZ);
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
    const pL = new THREE.Mesh(new THREE.BoxGeometry(0.6, 7.2, 0.6), this.sharedSteelMat);
    pL.position.set(-10, 3.6, 0);
    const pR = new THREE.Mesh(new THREE.BoxGeometry(0.6, 7.2, 0.6), this.sharedSteelMat);
    pR.position.set(10, 3.6, 0);
    const top = new THREE.Mesh(new THREE.BoxGeometry(21, 1.5, 0.8), banner);
    top.position.set(0, 6.9, 0);
    arch.add(pL, pR, top);
    arch.position.set(cx, wy, absZ);
    arch.userData = { absZ, rawY: wy };
    this.propsRoot.add(arch);
    this.dynamicMarkers.push(arch);
  }

  private spawnPisteBalises(startDist: number, endDist: number): void {
    for (let dist = startDist; dist <= endDist; dist += 38) {
      const absZ = -dist;
      const cx = this.getPisteCenterX(absZ);
      for (const side of [-1, 1] as const) {
        const wx = cx + side * 16.5;
        const wy = this.getRawHeight(wx, absZ);
        const pole = new THREE.Mesh(
          new THREE.CylinderGeometry(0.055, 0.055, 1.85, 6),
          side < 0 ? this.sharedRedBaliseMat : this.sharedBlueBaliseMat
        );
        pole.position.set(wx, wy + 0.9, absZ);
        pole.rotation.z = side * -0.06;
        pole.userData = { absZ, rawY: wy + 0.9 };
        this.propsRoot.add(pole);
        this.dynamicMarkers.push(pole);
      }
    }
  }

  private buildLuxuryChalet(facingDirX: number): THREE.Group {
    const chalet = new THREE.Group();

    // Stone masonry base
    const stoneBase = new THREE.Mesh(new THREE.BoxGeometry(10.4, 2.4, 8.6), this.chaletStoneMat);
    stoneBase.position.y = 1.2;
    stoneBase.castShadow = true;
    stoneBase.receiveShadow = true;

    // Upper dark timber floor
    const upperTimber = new THREE.Mesh(new THREE.BoxGeometry(10.0, 2.8, 8.2), this.chaletWoodMat);
    upperTimber.position.y = 3.8;
    upperTimber.castShadow = true;
    upperTimber.receiveShadow = true;

    // Wrap-around timber balcony deck & railing facing the piste
    const balconyFloor = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.22, 8.8), this.chaletWoodMat);
    balconyFloor.position.set(facingDirX * 5.6, 2.55, 0);
    const balconyRail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.9, 8.7), this.chaletWoodMat);
    balconyRail.position.set(facingDirX * 6.5, 3.05, 0);

    // Dual-pitched overhanging snow-laden gabled roof
    const leftSlope = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.38, 10.2), this.chaletRoofMat);
    leftSlope.position.set(-2.9, 6.2, 0);
    leftSlope.rotation.z = 0.44;
    leftSlope.castShadow = true;
    leftSlope.receiveShadow = true;

    const rightSlope = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.38, 10.2), this.chaletRoofMat);
    rightSlope.position.set(2.9, 6.2, 0);
    rightSlope.rotation.z = -0.44;
    rightSlope.castShadow = true;
    rightSlope.receiveShadow = true;

    const roofRidge = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.45, 10.2), this.chaletRoofMat);
    roofRidge.position.set(0, 7.6, 0);

    const gableFill = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 4.9, 2.6, 4),
      this.chaletWoodMat
    );
    gableFill.rotation.y = Math.PI / 4;
    gableFill.scale.set(1.05, 1.0, 0.84);
    gableFill.position.y = 5.95;

    // Stone chimney
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.4, 0.95), this.chaletStoneMat);
    chimney.position.set(-facingDirX * 1.8, 7.7, -1.8);

    // Warm glowing multi-pane windows (upper & lower, front & end faces)
    const winUpper = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.8), this.chaletWindowMat);
    winUpper.position.set(facingDirX * 5.04, 3.9, 0);
    winUpper.rotation.y = facingDirX > 0 ? Math.PI / 2 : -Math.PI / 2;

    const winLower = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 1.5), this.chaletWindowMat);
    winLower.position.set(facingDirX * 5.24, 1.35, 0);
    winLower.rotation.y = facingDirX > 0 ? Math.PI / 2 : -Math.PI / 2;

    const winSide = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.5), this.chaletWindowMat);
    winSide.position.set(0, 3.85, 4.14);

    chalet.add(
      stoneBase,
      upperTimber,
      balconyFloor,
      balconyRail,
      leftSlope,
      rightSlope,
      roofRidge,
      gableFill,
      chimney,
      winUpper,
      winLower,
      winSide
    );
    return chalet;
  }

  private buildFloodlightPole(side: number): THREE.Group {
    const poleGroup = new THREE.Group();
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 1.4, 10), this.sharedOrangePadMat);
    pad.position.y = 0.7;

    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 8.6, 8), this.sharedSteelMat);
    mast.position.y = 4.3;
    mast.castShadow = true;

    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, 0.14), this.sharedSteelMat);
    arm.position.set(-side * 0.5, 8.5, 0);

    const lampHead = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.22, 0.38), this.floodLampMat);
    lampHead.position.set(-side * 0.95, 8.42, 0);
    lampHead.rotation.z = side * 0.35;

    poleGroup.add(pad, mast, arm, lampHead);
    return poleGroup;
  }

  private spawnResortProps(cycleBaseDist: number, cycleIdx: number): void {
    const tmpNormal = new THREE.Vector3();
    const upVec = new THREE.Vector3(0, 1, 0);

    // 1. Luxury Timber-and-Stone Chalets & Zero-Lag Floodlight Poles on resort flanks
    for (let i = 0; i < 5; i++) {
      const absZ = -(cycleBaseDist + 65 + i * 88);
      const cx = this.getPisteCenterX(absZ);
      const side = i % 2 === 0 ? -1 : 1;

      // Place chalets strictly on the outer shoulder (32..38m from center) so sightline stays wide open
      const chaletX = cx + side * (33 + (i % 2) * 3);
      const chaletY = this.getRawHeight(chaletX, absZ) - 0.55;
      const chalet = this.buildLuxuryChalet(-side);
      chalet.position.set(chaletX, chaletY, absZ);
      chalet.rotation.y = side * 0.12;
      chalet.userData = { absZ, rawY: chaletY };
      this.propsRoot.add(chalet);
      this.dynamicMarkers.push(chalet);

      // Floodlight pole + slope-aligned light-pool ground decal (zero dynamic PointLight cost!)
      const poleSide = i % 2 === 0 ? -1 : 1;
      const poleX = cx + poleSide * 18.2;
      const poleY = this.getRawHeight(poleX, absZ);
      const pole = this.buildFloodlightPole(poleSide);
      pole.position.set(poleX, poleY, absZ);
      pole.userData = { absZ, rawY: poleY };
      this.propsRoot.add(pole);
      this.dynamicMarkers.push(pole);

      const poolX = cx + poleSide * 9.5;
      const poolY = this.getRawHeight(poolX, absZ) + 0.11;
      this.getRawSlopeNormal(poolX, absZ, tmpNormal);
      const poolMesh = new THREE.Mesh(new THREE.PlaneGeometry(34, 34), this.floodPoolMat);
      poolMesh.quaternion.setFromUnitVectors(upVec, tmpNormal);
      poolMesh.rotateX(-Math.PI / 2);
      poolMesh.position.set(poolX, poolY, absZ);
      poolMesh.userData = { absZ, rawY: poolY };
      this.propsRoot.add(poolMesh);
      this.dynamicMarkers.push(poolMesh);
    }

    // 2. Gondola Cableway Pylons + Continuous Steel Cables + Suspended Moving Gondolas
    const towerAbsZs: number[] = [];
    for (let t = 0; t < 5; t++) {
      towerAbsZs.push(-(cycleBaseDist + 48 + t * 98));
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

      // Place stationary galvanized pylons at each tower station
      for (const az of towerAbsZs) {
        const tx = this.getPisteCenterX(az) + 25.5;
        const ty = this.getRawHeight(tx, az) - 0.15;
        const pylon = parts.pylonTemplate.clone(true);
        pylon.position.set(tx, ty - this.originY, az - this.originZ);
        pylon.userData = { absZ: az, rawY: ty };
        this.propsRoot.add(pylon);
        this.dynamicMarkers.push(pylon);
      }

      // Build continuous haul & return steel catenary cables between consecutive towers
      for (const sideSign of [-1, 1] as const) {
        const pts: THREE.Vector3[] = [];
        for (let i = 0; i < towerAbsZs.length - 1; i++) {
          const az0 = towerAbsZs[i];
          const az1 = towerAbsZs[i + 1];
          const tx0 = this.getPisteCenterX(az0) + 25.5 + sideSign * parts.cableHalfSpanX;
          const ty0 = this.getRawHeight(this.getPisteCenterX(az0) + 25.5, az0) - 0.15 + parts.sheaveHeight;
          const tx1 = this.getPisteCenterX(az1) + 25.5 + sideSign * parts.cableHalfSpanX;
          const ty1 = this.getRawHeight(this.getPisteCenterX(az1) + 25.5, az1) - 0.15 + parts.sheaveHeight;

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

        // Convert world points into local propsRoot space (originZ, originY) and keep raw anchor for rebase
        const anchorAz = towerAbsZs[0];
        const anchorY = 0;
        const localCurvePts = pts.map(
          (p) => new THREE.Vector3(p.x, p.y - anchorY, p.z - anchorAz)
        );
        const curve = new THREE.CatmullRomCurve3(localCurvePts);
        const cableGeo = new THREE.TubeGeometry(curve, 52, 0.045, 5, false);
        const cableMesh = new THREE.Mesh(cableGeo, this.sharedCableMat);
        cableMesh.position.set(0, anchorY - this.originY, anchorAz - this.originZ);
        cableMesh.userData = { absZ: anchorAz, rawY: anchorY };
        this.propsRoot.add(cableMesh);
        this.dynamicMarkers.push(cableMesh);
      }

      // Spawn suspended glass-and-aluminum gondolas along both cables (only first 2 cycles to stay lightweight)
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

  private sampleCablePoint(track: LiftCableTrack, side: -1 | 1, t: number): { x: number; rawY: number; absZ: number } {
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

  private spawnBearsForCycle(cycleBaseDist: number): void {
    const startDist = cycleBaseDist + 1840;
    for (let i = 0; i < 3; i++) {
      const absZ = -(startDist + i * 165);
      const cx = this.getPisteCenterX(absZ);
      const holder = new THREE.Group();
      const fb = sharedModelLoader.getImmediateFallback('alpine-bear.glb');
      holder.add(fb);
      const wy = this.getRawHeight(cx, absZ);
      holder.position.set(cx, wy, absZ);
      holder.userData = { absZ, rawY: wy };
      this.propsRoot.add(holder);
      this.dynamicMarkers.push(holder);

      void sharedModelLoader.getInstance('alpine-bear.glb').then((loaded) => {
        holder.remove(fb);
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

  /**
   * Rebase floating origin whenever player moves past -REBASE_STEP in local Z.
   */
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
      this.rebuildChunkGeometry(chunk, chunk.cz);
    }

    for (const obj of this.dynamicMarkers) {
      const absZ = obj.userData.absZ as number;
      const rawY = obj.userData.rawY as number;
      obj.position.z = absZ - this.originZ;
      obj.position.y = rawY - this.originY;
    }

    if (this.treeTrunkInstanced && this.treeFoliageInstanced && this.treeSnowInstanced) {
      const dummy = new THREE.Object3D();
      for (let i = 0; i < this.treeCapacity; i++) {
        if (!this.treeSlotsUsed[i]) continue;
        const coord = this.treeWorldCoords[i];
        const rawY = this.getRawHeight(coord.x, coord.absZ);
        this.treeMatrices[i].decompose(dummy.position, dummy.quaternion, dummy.scale);
        dummy.position.y = rawY - this.originY;
        dummy.position.z = coord.absZ - this.originZ;
        dummy.updateMatrix();
        this.treeMatrices[i].copy(dummy.matrix);
        this.treeTrunkInstanced.setMatrixAt(i, dummy.matrix);
        this.treeFoliageInstanced.setMatrixAt(i, dummy.matrix);
        this.treeSnowInstanced.setMatrixAt(i, dummy.matrix);
      }
      this.treeTrunkInstanced.instanceMatrix.needsUpdate = true;
      this.treeFoliageInstanced.instanceMatrix.needsUpdate = true;
      this.treeSnowInstanced.instanceMatrix.needsUpdate = true;
    }

    if (this.rockInstanced) {
      const dummy = new THREE.Object3D();
      for (let i = 0; i < this.rockCapacity; i++) {
        if (!this.rockSlotsUsed[i]) continue;
        const coord = this.rockWorldCoords[i];
        const rawY = this.getRawHeight(coord.x, coord.absZ);
        this.rockMatrices[i].decompose(dummy.position, dummy.quaternion, dummy.scale);
        dummy.position.y = rawY - this.originY - 0.35;
        dummy.position.z = coord.absZ - this.originZ;
        dummy.updateMatrix();
        this.rockMatrices[i].copy(dummy.matrix);
        this.rockInstanced.setMatrixAt(i, dummy.matrix);
      }
      this.rockInstanced.instanceMatrix.needsUpdate = true;
    }

    return { deltaZ, deltaY };
  }

  updateChunks(playerLocalZ: number): void {
    const playerAbsZ = playerLocalZ + this.originZ;
    const currentCz = Math.max(0, Math.floor(-playerAbsZ / CHUNK_L));
    const minCz = currentCz - 1;
    const maxCz = currentCz + this.drawChunks;

    for (const [cz, chunk] of this.chunks.entries()) {
      if (cz < minCz || cz > maxCz) {
        this.chunksRoot.remove(chunk.mesh);
        this.releaseTreeSlots(chunk.treeIndices);
        this.releaseRockSlots(chunk.rockIndices);
        chunk.treeIndices = [];
        chunk.rockIndices = [];
        this.chunks.delete(cz);
        this.chunkPool.push(chunk);
      }
    }

    for (let cz = minCz; cz <= maxCz; cz++) {
      if (!this.chunks.has(cz)) {
        const chunk = this.chunkPool.pop() ?? this.createEmptyChunk();
        this.rebuildChunkGeometry(chunk, cz);
        this.populateTreesAndRocksForChunk(chunk, cz);
        this.chunks.set(cz, chunk);
        this.chunksRoot.add(chunk.mesh);
      }
    }
  }

  private createEmptyChunk(): TerrainChunk {
    const geo = new THREE.BufferGeometry();
    const cols = SEG_X + 1;
    const rows = SEG_Z + 1;
    const vertCount = cols * rows;
    const positions = new Float32Array(vertCount * 3);
    const normals = new Float32Array(vertCount * 3);
    const colors = new Float32Array(vertCount * 3);
    const meta = new Float32Array(vertCount * 4);
    const indices: number[] = [];

    for (let rz = 0; rz < SEG_Z; rz++) {
      for (let rx = 0; rx < SEG_X; rx++) {
        const a = rz * cols + rx;
        const b = a + 1;
        const c = (rz + 1) * cols + rx;
        const d = c + 1;
        // Counter-clockwise winding when viewed from +Y skyward
        indices.push(a, b, c, b, d, c);
      }
    }

    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('aTerrainMeta', new THREE.BufferAttribute(meta, 4));
    geo.setIndex(indices);

    const mesh = new THREE.Mesh(geo, this.terrainMat);
    mesh.receiveShadow = true;
    mesh.frustumCulled = true;
    return { cz: -1, mesh, geometry: geo, treeIndices: [], rockIndices: [] };
  }

  private rebuildChunkGeometry(chunk: TerrainChunk, cz: number): void {
    chunk.cz = cz;
    const absZStart = -cz * CHUNK_L;
    const cols = SEG_X + 1;
    const posAttr = chunk.geometry.getAttribute('position') as THREE.BufferAttribute;
    const normAttr = chunk.geometry.getAttribute('normal') as THREE.BufferAttribute;
    const colAttr = chunk.geometry.getAttribute('color') as THREE.BufferAttribute;
    const metaAttr = chunk.geometry.getAttribute('aTerrainMeta') as THREE.BufferAttribute;

    const cGroomed = new THREE.Color(0xf6faff);
    const cIce = new THREE.Color(0x93c5fd);
    const cPowder = new THREE.Color(0xeef5ff);
    const cCrevasse = new THREE.Color(0x0ea5e9);
    const cCrevDeep = new THREE.Color(0x082f49);
    const cShadowPowder = new THREE.Color(0xcbd5e1);
    const tmpCol = new THREE.Color();
    const tmpN = new THREE.Vector3();

    for (let rz = 0; rz <= SEG_Z; rz++) {
      const localStepZ = -(rz / SEG_Z) * CHUNK_L;
      const absZ = absZStart + localStepZ;
      const centerX = this.getPisteCenterX(absZ);

      for (let rx = 0; rx <= SEG_X; rx++) {
        // Concentrate resolution slightly toward the piste corridor via cubic easing
        const u = (rx / SEG_X) * 2 - 1; // -1 .. +1
        const easedU = 0.62 * u + 0.38 * u * u * u;
        const wx = easedU * (CHUNK_W * 0.5) + centerX;
        const rawY = this.getRawHeight(wx, absZ);
        const idx = rz * cols + rx;

        posAttr.setXYZ(idx, wx, rawY - this.originY, localStepZ);

        // Seam-free finite-difference normal directly from continuous heightfield
        this.getRawSlopeNormal(wx, absZ, tmpN);
        normAttr.setXYZ(idx, tmpN.x, tmpN.y, tmpN.z);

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
    chunk.mesh.position.set(0, 0, absZStart - this.originZ);
  }

  private populateTreesAndRocksForChunk(chunk: TerrainChunk, cz: number): void {
    const absZStart = -cz * CHUNK_L;
    const densityMult = GRAPHICS_PRESETS[this.graphicsPreset].treeDensity;
    const biome = this.getBiomeAt(absZStart - CHUNK_L * 0.5);
    const isForest = biome.name.includes('Pine Forest');
    const isBearRidge = biome.name.includes('Bear Ridge');

    // 1. 3-Part Pines
    if (this.treeTrunkInstanced && this.treeFoliageInstanced && this.treeSnowInstanced) {
      const baseTrees = isForest ? 32 : 14;
      const count = Math.max(3, Math.round(baseTrees * densityMult));
      const dummy = new THREE.Object3D();

      for (let i = 0; i < count; i++) {
        const slot = this.allocTreeSlot();
        if (slot === -1) break;

        const r1 = hash2(cz * 19 + i, 3.1);
        const r2 = hash2(cz * 37 + i, 9.7);
        const r3 = hash2(cz * 53 + i, 17.3);

        const absZ = absZStart - r1 * CHUNK_L;
        const cx = this.getPisteCenterX(absZ);

        const side = r2 < 0.5 ? -1 : 1;
        const minOffset = isForest ? 16.5 : 21.5;
        const wx = cx + side * (minOffset + r3 * 68);

        if (this.getCrevasseDepthAt(wx, absZ) > 0.5) {
          this.treeSlotsUsed[slot] = false;
          continue;
        }

        const rawY = this.getRawHeight(wx, absZ);
        const scale = 0.72 + r3 * 0.72;
        dummy.position.set(wx, rawY - this.originY - 0.35, absZ - this.originZ);
        dummy.rotation.set(0, r2 * Math.PI * 2, 0);
        dummy.scale.setScalar(scale);
        dummy.updateMatrix();

        this.treeWorldCoords[slot] = { x: wx, absZ };
        this.treeMatrices[slot].copy(dummy.matrix);
        this.treeTrunkInstanced.setMatrixAt(slot, dummy.matrix);
        this.treeFoliageInstanced.setMatrixAt(slot, dummy.matrix);
        this.treeSnowInstanced.setMatrixAt(slot, dummy.matrix);
        chunk.treeIndices.push(slot);
      }

      this.treeTrunkInstanced.instanceMatrix.needsUpdate = true;
      this.treeFoliageInstanced.instanceMatrix.needsUpdate = true;
      this.treeSnowInstanced.instanceMatrix.needsUpdate = true;
    }

    // 2. Granite Rock Outcrops along canyon flanks
    if (this.rockInstanced) {
      const rockBase = isBearRidge ? 8 : 5;
      const rockCount = Math.max(1, Math.round(rockBase * densityMult));
      const dummy = new THREE.Object3D();

      for (let i = 0; i < rockCount; i++) {
        const slot = this.allocRockSlot();
        if (slot === -1) break;

        const r1 = hash2(cz * 71 + i, 5.3);
        const r2 = hash2(cz * 83 + i, 11.9);
        const r3 = hash2(cz * 97 + i, 23.1);

        const absZ = absZStart - r1 * CHUNK_L;
        const cx = this.getPisteCenterX(absZ);
        const side = r2 < 0.5 ? -1 : 1;
        const wx = cx + side * (25 + r3 * 85);

        const rawY = this.getRawHeight(wx, absZ);
        const sx = 1.2 + r3 * 2.8;
        const sy = 0.8 + r1 * 1.9;
        const sz = 1.1 + r2 * 2.4;

        dummy.position.set(wx, rawY - this.originY - 0.72, absZ - this.originZ);
        dummy.rotation.set(r1 * 0.4, r2 * Math.PI * 2, r3 * 0.4);
        dummy.scale.set(sx, sy, sz);
        dummy.updateMatrix();

        this.rockWorldCoords[slot] = { x: wx, absZ };
        this.rockMatrices[slot].copy(dummy.matrix);
        this.rockInstanced.setMatrixAt(slot, dummy.matrix);
        chunk.rockIndices.push(slot);
      }
      this.rockInstanced.instanceMatrix.needsUpdate = true;
    }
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
    if (!this.treeTrunkInstanced || !this.treeFoliageInstanced || !this.treeSnowInstanced || indices.length === 0) {
      return;
    }
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (const idx of indices) {
      this.treeSlotsUsed[idx] = false;
      this.treeTrunkInstanced.setMatrixAt(idx, zero);
      this.treeFoliageInstanced.setMatrixAt(idx, zero);
      this.treeSnowInstanced.setMatrixAt(idx, zero);
    }
    this.treeTrunkInstanced.instanceMatrix.needsUpdate = true;
    this.treeFoliageInstanced.instanceMatrix.needsUpdate = true;
    this.treeSnowInstanced.instanceMatrix.needsUpdate = true;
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
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (const idx of indices) {
      this.rockSlotsUsed[idx] = false;
      this.rockInstanced.setMatrixAt(idx, zero);
    }
    this.rockInstanced.instanceMatrix.needsUpdate = true;
  }

  updateAnimatedWorld(dt: number, elapsedSec: number, playerX: number, playerLocalZ: number): void {
    // Keep directional shadow camera aligned with sunDir around player
    this.sunLight.position.set(
      playerX + this.sunDir.x * 95,
      this.sunDir.y * 95 + 10,
      playerLocalZ + this.sunDir.z * 95
    );
    this.sunLight.target.position.set(playerX, -6, playerLocalZ - 26);
    this.sunLight.target.updateMatrixWorld();

    // Update suspended gondolas along continuous catenary cables
    for (const g of this.gondolas) {
      const track = this.liftTracks[g.trackIdx];
      if (!track) continue;
      const dir = g.side > 0 ? 1 : -1;
      g.t = (g.t + dir * dt * 0.032 + 1) % 1;
      const pt = this.sampleCablePoint(track, g.side, g.t);
      g.mesh.position.set(pt.x, pt.rawY - this.originY, pt.absZ - this.originZ);
      g.mesh.rotation.z = Math.sin(elapsedSec * 1.4 + g.t * 10) * 0.035;
    }

    // Update patrolling alpine bears
    const playerAbsZ = playerLocalZ + this.originZ;
    for (const b of this.bears) {
      const distZ = Math.abs(b.absZ - playerAbsZ);
      b.mesh.visible = distZ < 240;
      if (distZ > 220) continue;

      b.currentX = b.baseX + Math.sin(elapsedSec * b.speed + b.phase) * b.patrolAmp;
      const rawY = this.getRawHeight(b.currentX, b.absZ);
      b.mesh.position.set(b.currentX, rawY - this.originY, b.absZ - this.originZ);

      const dir = Math.cos(elapsedSec * b.speed + b.phase);
      b.mesh.rotation.y = dir >= 0 ? Math.PI / 2 : -Math.PI / 2;

      const distToPlayer = Math.hypot(b.currentX - playerX, b.absZ - playerAbsZ);
      if (distToPlayer < 24) {
        b.alerted = true;
        b.mesh.rotation.x = THREE.MathUtils.lerp(b.mesh.rotation.x, -0.25, 0.12);
      } else {
        b.alerted = false;
        b.mesh.rotation.x = THREE.MathUtils.lerp(b.mesh.rotation.x, 0, 0.08);
      }
    }
  }

  // ---------- Noite Tenebrosa: olhos na mata + urso perseguidor ----------
  private nightHorror = false;
  private eyePairs: { group: THREE.Group; timer: number; on: boolean; absZ: number; x: number; y: number }[] = [];
  private chaser: {
    mesh: THREE.Group;
    absZ: number;
    x: number;
    speed: number;
    started: boolean;
    time: number;
  } | null = null;

  private initNightHorror(time: TimeOfDay): void {
    if (time !== 'noite-tenebrosa') return;
    this.nightHorror = true;

    const eyeGeo = new THREE.SphereGeometry(0.09, 8, 6);
    const colors = [0xff2a1a, 0xffb020, 0xfff27a, 0x7dff5a];
    const mats = colors.map((c) => new THREE.MeshBasicMaterial({ color: c, fog: false, toneMapped: false }));
    for (let i = 0; i < 9; i++) {
      const g = new THREE.Group();
      const mat = mats[i % mats.length];
      const gap = 0.14 + (i % 3) * 0.05;
      const l = new THREE.Mesh(eyeGeo, mat);
      const r = new THREE.Mesh(eyeGeo, mat);
      l.position.x = -gap;
      r.position.x = gap;
      g.add(l, r);
      g.visible = false;
      this.propsRoot.add(g);
      this.eyePairs.push({ group: g, timer: Math.random() * 3, on: false, absZ: 0, x: 0, y: 0 });
    }

    const holder = new THREE.Group();
    holder.scale.setScalar(1.35);
    holder.add(sharedModelLoader.getImmediateFallback('alpine-bear.glb'));
    void sharedModelLoader.getInstance('alpine-bear.glb').then((loaded) => {
      holder.clear();
      holder.add(loaded);
    });
    holder.visible = false;
    this.propsRoot.add(holder);
    this.chaser = { mesh: holder, absZ: 0, x: 0, speed: 0, started: false, time: 0 };
  }

  updateNightHorror(dt: number, playerX: number, playerLocalZ: number, playerMs: number, halted: boolean): void {
    if (!this.nightHorror) return;
    const playerAbsZ = playerLocalZ + this.originZ;

    // Olhos: aparecem à frente, nas bordas da mata, piscam e somem
    for (const e of this.eyePairs) {
      e.timer -= dt;
      if (e.timer > 0) continue;
      if (e.on) {
        e.on = false;
        e.group.visible = false;
        e.timer = 0.8 + Math.random() * 3.5;
      } else {
        e.on = true;
        e.absZ = playerAbsZ - (35 + Math.random() * 110);
        const side = Math.random() < 0.5 ? -1 : 1;
        e.x = this.getPisteCenterX(e.absZ) + side * (17 + Math.random() * 16);
        e.y = this.getRawHeight(e.x, e.absZ) + 0.6 + Math.random() * 1.8;
        e.group.visible = true;
        e.timer = 0.5 + Math.random() * 1.7;
      }
      if (e.on) {
        e.group.position.set(e.x, e.y - this.originY, e.absZ - this.originZ);
        e.group.lookAt(playerX, e.y - this.originY, playerLocalZ);
      }
    }
    for (const e of this.eyePairs) {
      if (e.on) {
        e.group.position.z = e.absZ - this.originZ;
        e.group.position.y = e.y - this.originY;
        // pisca rápido
        e.group.visible = Math.sin((e.timer + e.absZ) * 40) > -0.9;
      }
    }

    // Urso perseguidor
    const c = this.chaser;
    if (!c) return;
    c.time += dt;
    if (!c.started) {
      if (c.time < 3.5) return; // dá tempo do jogador largar
      c.started = true;
      c.absZ = playerAbsZ + 75;
      c.x = this.getPisteCenterX(c.absZ);
      c.speed = 8;
      c.mesh.visible = true;
    }
    if (halted) return;
    const playerSpeed = Math.max(playerMs, 0);
    const targetSpeed = Math.max(13 + c.time * 0.12, playerSpeed * 0.92);
    c.speed += (Math.min(targetSpeed, 38) - c.speed) * Math.min(1, dt * 0.8);
    // se o jogador ficou muito longe, urso acelera para manter a pressão
    const gap = c.absZ - playerAbsZ;
    if (gap > 110) c.speed = Math.max(c.speed, playerSpeed * 1.15);
    c.absZ -= c.speed * dt;
    c.x += (playerX - c.x) * Math.min(1, dt * 1.6);
    const wy = this.getRawHeight(c.x, c.absZ);
    const bob = Math.abs(Math.sin(c.time * 9)) * 0.25;
    c.mesh.position.set(c.x, wy - this.originY + bob, c.absZ - this.originZ);
    c.mesh.rotation.y = Math.PI / 2;
  }

  getChaser(): { x: number; absZ: number } | null {
    const c = this.chaser;
    return c && c.started ? { x: c.x, absZ: c.absZ } : null;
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

  checkTreeCollision(playerX: number, playerLocalZ: number): boolean {
    const playerAbsZ = playerLocalZ + this.originZ;
    for (let i = 0; i < this.treeCapacity; i++) {
      if (!this.treeSlotsUsed[i]) continue;
      const c = this.treeWorldCoords[i];
      if (Math.abs(c.absZ - playerAbsZ) < 1.3 && Math.abs(c.x - playerX) < 1.15) {
        return true;
      }
    }
    return false;
  }

  dispose(): void {
    for (const chunk of this.chunks.values()) {
      chunk.geometry.dispose();
    }
    for (const chunk of this.chunkPool) {
      chunk.geometry.dispose();
    }
    this.terrainMat.dispose();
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
    this.sharedBlueBaliseMat.dispose();
    this.sharedRedBaliseMat.dispose();

    for (const im of [this.treeTrunkInstanced, this.treeFoliageInstanced, this.treeSnowInstanced, this.rockInstanced]) {
      if (im) {
        im.geometry.dispose();
        (im.material as THREE.Material).dispose();
      }
    }

    this.scene.remove(this.worldRoot, this.hemiLight, this.ambientLight, this.sunLight, this.sunLight.target);
  }
}
