import * as THREE from 'three';
import {
  GraphicsPreset,
  MissionId,
  RunConfig,
  TimeOfDay,
  WeatherType,
} from '../types/game';
import { GRAPHICS_PRESETS } from '../data/catalog';
import { sharedModelLoader } from './ModelLoader';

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
  cz: number; // integer chunk index along -Z (0, 1, 2...) so absZ goes from -cz*CHUNK_L to -(cz+1)*CHUNK_L
  mesh: THREE.Mesh;
  geometry: THREE.BufferGeometry;
  treeIndices: number[];
}

const CHUNK_W = 260;
const CHUNK_L = 64;
const SEG_X = 36;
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

  private treeInstanced: THREE.InstancedMesh | null = null;
  private treeCapacity = 700;
  private treeMatrices: THREE.Matrix4[] = [];
  private treeSlotsUsed: boolean[] = [];
  private treeWorldCoords: Array<{ x: number; absZ: number }> = [];

  private gates: WorldGate[] = [];
  private bears: WorldBear[] = [];
  private kickers: WorldKicker[] = [];
  private crevasses: WorldCrevasse[] = [];
  private stopZone: WorldStopZone | null = null;
  private finishAbsZ: number | null = null;

  private chairliftGondolas: Array<{ mesh: THREE.Group; absZStart: number; absZEnd: number; side: number; t: number }> = [];
  private dynamicMarkers: THREE.Object3D[] = [];

  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private ambientLight: THREE.AmbientLight;
  private pisteLights: THREE.PointLight[] = [];

  private runConfig: RunConfig;
  private graphicsPreset: GraphicsPreset;
  private drawChunks = 7;

  constructor(scene: THREE.Scene, config: RunConfig, preset: GraphicsPreset) {
    this.scene = scene;
    this.runConfig = config;
    this.graphicsPreset = preset;
    this.drawChunks = GRAPHICS_PRESETS[preset].drawDistanceChunks;

    this.scene.add(this.worldRoot);
    this.worldRoot.add(this.chunksRoot);
    this.worldRoot.add(this.propsRoot);

    this.terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.72,
      metalness: 0.06,
      flatShading: false,
    });

    this.hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x334155, 0.85);
    this.ambientLight = new THREE.AmbientLight(0xcbd5e1, 0.35);
    this.sunLight = new THREE.DirectionalLight(0xfff7ed, 1.85);
    this.sunLight.castShadow = GRAPHICS_PRESETS[preset].shadows;
    this.sunLight.shadow.mapSize.set(
      GRAPHICS_PRESETS[preset].shadowSize,
      GRAPHICS_PRESETS[preset].shadowSize
    );
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 220;
    const d = 75;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;

    this.scene.add(this.hemiLight, this.ambientLight, this.sunLight, this.sunLight.target);

    this.applyAtmosphere(config.timeOfDay, config.weather);
    this.initTreeInstancing();
    this.buildStaticRunFeatures();
    this.updateChunks(0);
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
    const dist = Math.max(0, -absZ);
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
    // Spans 130m across the valley so player must jump/speed-clear it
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
        // Ramp rises from absZ + k.length (uphill) to absZ (lip)
        const relZ = absZ - k.absZ; // positive uphill of lip, 0 at lip
        if (relZ >= 0 && relZ <= k.length) {
          const t = 1 - relZ / k.length;
          const rampH = Math.pow(t, 1.55) * k.height;
          const sideTaper = 1 - Math.pow(dx / (k.width * 0.5), 3);
          boost = Math.max(boost, rampH * sideTaper);
        } else if (relZ < 0 && relZ > -2.0) {
          // Sharp lip drop
          const dropT = 1 + relZ / 2.0;
          boost = Math.max(boost, k.height * Math.max(0, dropT) * 0.25);
        }
      }
    }
    return boost;
  }

  getRawHeight(x: number, absZ: number): number {
    const dist = Math.max(0, -absZ);
    // Steady steepness oscillating smoothly between ~15° and ~29°
    const baseDrop = -dist * 0.31 - Math.sin(dist * 0.005) * 14;
    const centerX = this.getPisteCenterX(absZ);
    const distFromPiste = Math.abs(x - centerX);

    // Piste corridor is smooth groomed snow (~36m wide); flanks rise slightly into backcountry bowls
    const corridorMask = Math.min(1, Math.max(0, (distFromPiste - 16) / 28));
    const bowlWalls = Math.pow(Math.max(0, distFromPiste - 34) * 0.045, 1.45);
    const macroUndulation = fbm(x * 0.014, absZ * 0.014) * (2.6 + corridorMask * 7.5);
    const moguls =
      corridorMask *
      Math.sin(x * 0.35 + absZ * 0.22) *
      Math.cos(absZ * 0.28) *
      0.55;

    let h = baseDrop + bowlWalls + macroUndulation + moguls;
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
    if (distFromPiste > 22) return 'powder';
    const patch = valueNoise2D(x * 0.06, absZ * 0.06);
    if (this.runConfig.weather === 'neve-firme' && patch > 0.62) return 'ice';
    if (patch > 0.78) return 'ice';
    return 'groomed';
  }

  getSlopeNormal(x: number, localZ: number, out = new THREE.Vector3()): THREE.Vector3 {
    const eps = 0.6;
    const hL = this.getLocalHeight(x - eps, localZ);
    const hR = this.getLocalHeight(x + eps, localZ);
    const hF = this.getLocalHeight(x, localZ - eps);
    const hB = this.getLocalHeight(x, localZ + eps);
    out.set(hL - hR, 2 * eps, hF - hB).normalize();
    return out;
  }

  applyAtmosphere(time: TimeOfDay, weather: WeatherType): void {
    let skyColor = 0x9ec5e8;
    let fogColor = 0xcbe0f5;
    let sunColor = 0xfff7ed;
    let sunIntensity = 1.9;
    let hemiIntensity = 0.9;
    let ambientIntensity = 0.36;
    let fogDensity = 0.0042;

    if (time === 'entardecer') {
      skyColor = 0x2f2544;
      fogColor = 0xe89b72;
      sunColor = 0xff9a5a;
      sunIntensity = 1.65;
      hemiIntensity = 0.75;
      ambientIntensity = 0.3;
      fogDensity = 0.0052;
    } else if (time === 'noite-iluminada') {
      skyColor = 0x091326;
      fogColor = 0x10203a;
      sunColor = 0x93c5fd;
      sunIntensity = 0.95;
      hemiIntensity = 0.55;
      ambientIntensity = 0.34;
      fogDensity = 0.0058;
    } else if (time === 'noite-tenebrosa') {
      skyColor = 0x020409;
      fogColor = 0x03060c;
      sunColor = 0x475569;
      sunIntensity = 0.25;
      hemiIntensity = 0.16;
      ambientIntensity = 0.12;
      fogDensity = 0.0115;
    }

    if (weather === 'nevasca') {
      fogDensity = Math.max(fogDensity, 0.0135);
      if (time === 'dia') {
        skyColor = 0x8ea4b8;
        fogColor = 0xb5c6d6;
        sunIntensity = 1.1;
      }
    } else if (weather === 'neve-firme') {
      fogDensity *= 0.92;
    }

    this.scene.background = new THREE.Color(skyColor);
    this.scene.fog = new THREE.FogExp2(fogColor, fogDensity);

    this.sunLight.color.setHex(sunColor);
    this.sunLight.intensity = sunIntensity;
    this.hemiLight.intensity = hemiIntensity;
    this.ambientLight.intensity = ambientIntensity;

    for (const pl of this.pisteLights) {
      pl.intensity = time === 'noite-iluminada' ? 18 : 0;
    }
  }

  applyGraphics(preset: GraphicsPreset): void {
    this.graphicsPreset = preset;
    this.drawChunks = GRAPHICS_PRESETS[preset].drawDistanceChunks;
    this.sunLight.castShadow = GRAPHICS_PRESETS[preset].shadows;
  }

  private initTreeInstancing(): void {
    const fallback = sharedModelLoader.getImmediateFallback('alpine-pine.glb');
    // Merge simple tree proxy geometry for fast instancing
    const trunkGeo = new THREE.ConeGeometry(1.7, 6.8, 7);
    trunkGeo.translate(0, 3.4, 0);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x184537,
      roughness: 0.85,
      flatShading: true,
    });
    this.treeInstanced = new THREE.InstancedMesh(trunkGeo, mat, this.treeCapacity);
    this.treeInstanced.castShadow = GRAPHICS_PRESETS[this.graphicsPreset].shadows;
    this.treeInstanced.receiveShadow = true;
    this.treeInstanced.frustumCulled = false;

    const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < this.treeCapacity; i++) {
      this.treeMatrices.push(zeroMat.clone());
      this.treeSlotsUsed.push(false);
      this.treeWorldCoords.push({ x: 0, absZ: 99999 });
      this.treeInstanced.setMatrixAt(i, zeroMat);
    }
    this.treeInstanced.instanceMatrix.needsUpdate = true;
    this.worldRoot.add(this.treeInstanced);

    // Upgrade instanced geometry once alpine-pine.glb finishes loading
    void sharedModelLoader.getInstance('alpine-pine.glb').then((pine) => {
      if (!this.treeInstanced) return;
      let firstMesh: THREE.Mesh | null = null;
      pine.traverse((obj) => {
        if (!firstMesh && (obj as THREE.Mesh).isMesh) {
          firstMesh = obj as THREE.Mesh;
        }
      });
      if (firstMesh) {
        const m = firstMesh as THREE.Mesh;
        this.treeInstanced.geometry.dispose();
        this.treeInstanced.geometry = m.geometry.clone();
        this.treeInstanced.geometry.scale(1.2, 1.2, 1.2);
      }
    });
    void fallback;
  }

  private buildStaticRunFeatures(): void {
    // 1. Kickers in Endless & M6
    if (this.runConfig.mode === 'academy' && this.runConfig.missionId === 'M6') {
      this.addKicker(this.getPisteCenterX(-180), -180, 12, 18, 3.8);
      this.addKicker(this.getPisteCenterX(-340), -340, 13, 20, 4.2);
    } else if (this.runConfig.mode !== 'academy') {
      // Place freestyle park kickers in first 3 cycles (7200m) and recycle logically
      for (let cycle = 0; cycle < 6; cycle++) {
        const base = cycle * 2400;
        for (const offset of [1040, 1180, 1310]) {
          const absZ = -(base + offset);
          const cx = this.getPisteCenterX(absZ);
          this.addKicker(cx + (offset === 1180 ? -6 : 5), absZ, 10, 16, 3.2);
        }
        // Crevasse marker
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

    // 3. Resort Chalets, Chairlift Towers & Piste Floodlights along Resort Biomes
    if (this.runConfig.mode !== 'academy') {
      for (let cycle = 0; cycle < 4; cycle++) {
        const base = cycle * 2400;
        this.spawnResortProps(base);
        this.spawnBearsForCycle(base);
      }
    } else {
      this.spawnResortProps(0);
    }
  }

  private addKicker(x: number, absZ: number, width: number, length: number, height: number): void {
    this.kickers.push({ x, absZ, width, length, height });
    // Add lip neon chevron flags
    for (const side of [-width * 0.48, width * 0.48]) {
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.06, 2.2, 8),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xb45309, emissiveIntensity: 0.6 })
      );
      const wx = x + side;
      const wy = this.getRawHeight(wx, absZ) + 1.1;
      pole.position.set(wx, wy, absZ);
      pole.userData = { absZ, rawY: wy };
      this.propsRoot.add(pole);
      this.dynamicMarkers.push(pole);
    }
  }

  private addCrevasseBeacons(crevAbsZ: number): void {
    const cx = this.getPisteCenterX(crevAbsZ + 45);
    for (const offsetZ of [42, 14]) {
      const az = crevAbsZ + offsetZ;
      for (const side of [-14, 14]) {
        const post = new THREE.Mesh(
          new THREE.BoxGeometry(0.45, 2.6, 0.45),
          new THREE.MeshStandardMaterial({
            color: 0xef4444,
            emissive: 0xef4444,
            emissiveIntensity: 1.4,
          })
        );
        const wx = cx + side;
        const wy = this.getRawHeight(wx, az) + 1.3;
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
      new THREE.RingGeometry(0.9, 1.1, 20),
      new THREE.MeshBasicMaterial({ color: tint, side: THREE.DoubleSide, transparent: true, opacity: 0.42 })
    );
    beacon.rotation.x = -Math.PI / 2;
    beacon.position.y = 0.12;
    holder.add(beacon);

    void sharedModelLoader.getInstance(modelName).then((loaded) => {
      holder.remove(fallback);
      if (color === 'blue') {
        loaded.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) {
            const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial;
            if (m && m.color) {
              (o as THREE.Mesh).material = m.clone();
              ((o as THREE.Mesh).material as THREE.MeshStandardMaterial).color.setHex(0x2563eb);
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
      opacity: 0.32,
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
    const metal = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.8, roughness: 0.22 });
    const banner = new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: 0x0284c7,
      emissiveIntensity: 0.7,
    });
    const pL = new THREE.Mesh(new THREE.BoxGeometry(0.6, 7, 0.6), metal);
    pL.position.set(-10, 3.5, 0);
    const pR = new THREE.Mesh(new THREE.BoxGeometry(0.6, 7, 0.6), metal);
    pR.position.set(10, 3.5, 0);
    const top = new THREE.Mesh(new THREE.BoxGeometry(21, 1.4, 0.8), banner);
    top.position.set(0, 6.8, 0);
    arch.add(pL, pR, top);
    arch.position.set(cx, wy, absZ);
    arch.userData = { absZ, rawY: wy };
    this.propsRoot.add(arch);
    this.dynamicMarkers.push(arch);
  }

  private spawnResortProps(cycleBaseDist: number): void {
    // Chalets + Chairlift towers on piste sides
    for (let i = 0; i < 4; i++) {
      const absZ = -(cycleBaseDist + 70 + i * 105);
      const cx = this.getPisteCenterX(absZ);
      const side = i % 2 === 0 ? -1 : 1;
      const wx = cx + side * 26;
      const wy = this.getRawHeight(wx, absZ);

      // Luxury A-frame Alpine Chalet
      const chalet = new THREE.Group();
      const wood = new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.8 });
      const roofMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.6 });
      const winMat = new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.2,
      });
      const body = new THREE.Mesh(new THREE.BoxGeometry(8, 4.5, 7), wood);
      body.position.y = 2.25;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(6.8, 4.0, 4), roofMat);
      roof.rotation.y = Math.PI / 4;
      roof.position.y = 6.2;
      const win = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.6), winMat);
      win.position.set(-side * 4.05, 2.5, 0);
      win.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
      chalet.add(body, roof, win);
      chalet.position.set(wx, wy, absZ);
      chalet.userData = { absZ, rawY: wy };
      this.propsRoot.add(chalet);
      this.dynamicMarkers.push(chalet);

      // Chairlift Tower on right side
      const towerX = cx + 22;
      const towerY = this.getRawHeight(towerX, absZ);
      const towerHolder = new THREE.Group();
      const towerFallback = sharedModelLoader.getImmediateFallback('chairlift-tower.glb');
      towerHolder.add(towerFallback);
      towerHolder.position.set(towerX, towerY, absZ);
      towerHolder.userData = { absZ, rawY: towerY };
      this.propsRoot.add(towerHolder);
      this.dynamicMarkers.push(towerHolder);
      void sharedModelLoader.getInstance('chairlift-tower.glb').then((loaded) => {
        towerHolder.remove(towerFallback);
        towerHolder.add(loaded);
      });

      // Piste night floodlight
      const pl = new THREE.PointLight(0xe0f2fe, this.runConfig.timeOfDay === 'noite-iluminada' ? 18 : 0, 55, 1.5);
      pl.position.set(cx + side * 14, this.getRawHeight(cx, absZ) + 9, absZ);
      pl.userData = { absZ, rawY: pl.position.y };
      this.propsRoot.add(pl);
      this.dynamicMarkers.push(pl);
      this.pisteLights.push(pl);
    }

    // Animated Gondola along lift cable
    if (cycleBaseDist === 0) {
      for (let g = 0; g < 3; g++) {
        const gondola = new THREE.Group();
        const cabin = new THREE.Mesh(
          new THREE.BoxGeometry(1.9, 1.8, 2.2),
          new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.75, roughness: 0.2 })
        );
        const glass = new THREE.Mesh(
          new THREE.BoxGeometry(1.96, 0.9, 1.8),
          new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.9, roughness: 0.1 })
        );
        glass.position.y = 0.2;
        gondola.add(cabin, glass);
        this.propsRoot.add(gondola);
        this.chairliftGondolas.push({
          mesh: gondola,
          absZStart: -40,
          absZEnd: -440,
          side: 22,
          t: g / 3,
        });
      }
    }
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
   * Returns shift deltas applied to player local position.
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

    // Reposition active chunks
    for (const chunk of this.chunks.values()) {
      this.rebuildChunkGeometry(chunk, chunk.cz);
    }
    // Reposition static props cleanly
    for (const obj of this.dynamicMarkers) {
      const absZ = obj.userData.absZ as number;
      const rawY = obj.userData.rawY as number;
      obj.position.z = absZ - this.originZ;
      obj.position.y = rawY - this.originY;
    }
    // Reposition tree instances
    if (this.treeInstanced) {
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
        this.treeInstanced.setMatrixAt(i, dummy.matrix);
      }
      this.treeInstanced.instanceMatrix.needsUpdate = true;
    }
    return { deltaZ, deltaY };
  }

  updateChunks(playerLocalZ: number): void {
    const playerAbsZ = playerLocalZ + this.originZ;
    const currentCz = Math.max(0, Math.floor(-playerAbsZ / CHUNK_L));
    const minCz = Math.max(0, currentCz - 2);
    const maxCz = currentCz + this.drawChunks;

    // Recycle out-of-range chunks
    for (const [cz, chunk] of this.chunks.entries()) {
      if (cz < minCz || cz > maxCz) {
        this.chunksRoot.remove(chunk.mesh);
        this.releaseTreeSlots(chunk.treeIndices);
        chunk.treeIndices = [];
        this.chunks.delete(cz);
        this.chunkPool.push(chunk);
      }
    }

    // Create / pull missing chunks
    for (let cz = minCz; cz <= maxCz; cz++) {
      if (!this.chunks.has(cz)) {
        const chunk = this.chunkPool.pop() ?? this.createEmptyChunk();
        this.rebuildChunkGeometry(chunk, cz);
        this.populateTreesForChunk(chunk, cz);
        this.chunks.set(cz, chunk);
        this.chunksRoot.add(chunk.mesh);
      }
    }
  }

  private createEmptyChunk(): TerrainChunk {
    // Extra row/col on skirts (-1 and +1) -> (SEG_X + 1) * (SEG_Z + 1) + skirt ring
    const geo = new THREE.BufferGeometry();
    const cols = SEG_X + 1;
    const rows = SEG_Z + 1;
    const vertCount = cols * rows;
    const positions = new Float32Array(vertCount * 3);
    const colors = new Float32Array(vertCount * 3);
    const indices: number[] = [];

    for (let rz = 0; rz < SEG_Z; rz++) {
      for (let rx = 0; rx < SEG_X; rx++) {
        const a = rz * cols + rx;
        const b = a + 1;
        const c = (rz + 1) * cols + rx;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }

    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setIndex(indices);

    const mesh = new THREE.Mesh(geo, this.terrainMat);
    mesh.receiveShadow = true;
    mesh.frustumCulled = true;
    return { cz: -1, mesh, geometry: geo, treeIndices: [] };
  }

  private rebuildChunkGeometry(chunk: TerrainChunk, cz: number): void {
    chunk.cz = cz;
    const absZStart = -cz * CHUNK_L;
    const cols = SEG_X + 1;
    const posAttr = chunk.geometry.getAttribute('position') as THREE.BufferAttribute;
    const colAttr = chunk.geometry.getAttribute('color') as THREE.BufferAttribute;

    const cGroomed = new THREE.Color(0xf1f5f9);
    const cCorduroy = new THREE.Color(0xe2e8f0);
    const cIce = new THREE.Color(0x93c5fd);
    const cPowder = new THREE.Color(0xffffff);
    const cCrevasse = new THREE.Color(0x0ea5e9);
    const tmpCol = new THREE.Color();

    for (let rz = 0; rz <= SEG_Z; rz++) {
      const localStepZ = -(rz / SEG_Z) * CHUNK_L;
      const absZ = absZStart + localStepZ;
      const centerX = this.getPisteCenterX(absZ);

      for (let rx = 0; rx <= SEG_X; rx++) {
        const wx = -CHUNK_W * 0.5 + (rx / SEG_X) * CHUNK_W + centerX;
        const rawY = this.getRawHeight(wx, absZ);
        const idx = rz * cols + rx;

        // Skirt lip on first/last row slightly overlapped by 0.05m to eliminate seam cracks
        posAttr.setXYZ(idx, wx, rawY - this.originY, localStepZ);

        const crev = this.getCrevasseDepthAt(wx, absZ);
        const distFromPiste = Math.abs(wx - centerX);
        if (crev > 1.5) {
          tmpCol.copy(cCrevasse).lerp(new THREE.Color(0x082f49), Math.min(1, crev / 14));
        } else if (distFromPiste < 16) {
          const stripe = Math.sin(wx * 2.2) * 0.5 + 0.5;
          tmpCol.copy(cGroomed).lerp(cCorduroy, stripe * 0.35);
          if (valueNoise2D(wx * 0.06, absZ * 0.06) > 0.78) {
            tmpCol.lerp(cIce, 0.55);
          }
        } else {
          tmpCol.copy(cPowder).lerp(new THREE.Color(0xcbd5e1), Math.min(0.45, distFromPiste * 0.005));
        }
        colAttr.setXYZ(idx, tmpCol.r, tmpCol.g, tmpCol.b);
      }
    }

    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
    chunk.geometry.computeVertexNormals();
    chunk.geometry.computeBoundingSphere();
    chunk.mesh.position.set(0, 0, absZStart - this.originZ);
  }

  private populateTreesForChunk(chunk: TerrainChunk, cz: number): void {
    if (!this.treeInstanced) return;
    const absZStart = -cz * CHUNK_L;
    const densityMult = GRAPHICS_PRESETS[this.graphicsPreset].treeDensity;
    const biome = this.getBiomeAt(absZStart - CHUNK_L * 0.5);
    const isForest = biome.name.includes('Pine Forest');
    const baseTrees = isForest ? 24 : 10;
    const count = Math.max(2, Math.round(baseTrees * densityMult));

    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const slot = this.allocTreeSlot();
      if (slot === -1) break;

      const r1 = hash2(cz * 19 + i, 3.1);
      const r2 = hash2(cz * 37 + i, 9.7);
      const r3 = hash2(cz * 53 + i, 17.3);

      const absZ = absZStart - r1 * CHUNK_L;
      const cx = this.getPisteCenterX(absZ);

      // Keep main groomed piste clear (trees outside +-18m, or occasional sparse tree at +-14m in forest)
      const side = r2 < 0.5 ? -1 : 1;
      const minOffset = isForest ? 15 : 22;
      const wx = cx + side * (minOffset + r3 * 65);

      if (this.getCrevasseDepthAt(wx, absZ) > 0.5) {
        this.treeSlotsUsed[slot] = false;
        continue;
      }

      const rawY = this.getRawHeight(wx, absZ);
      const scale = 0.78 + r3 * 0.65;
      dummy.position.set(wx, rawY - this.originY, absZ - this.originZ);
      dummy.rotation.set(0, r2 * Math.PI * 2, 0);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();

      this.treeWorldCoords[slot] = { x: wx, absZ };
      this.treeMatrices[slot].copy(dummy.matrix);
      this.treeInstanced.setMatrixAt(slot, dummy.matrix);
      chunk.treeIndices.push(slot);
    }
    this.treeInstanced.instanceMatrix.needsUpdate = true;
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
    if (!this.treeInstanced || indices.length === 0) return;
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (const idx of indices) {
      this.treeSlotsUsed[idx] = false;
      this.treeInstanced.setMatrixAt(idx, zero);
    }
    this.treeInstanced.instanceMatrix.needsUpdate = true;
  }

  updateAnimatedWorld(dt: number, elapsedSec: number, playerX: number, playerLocalZ: number): void {
    // Keep directional shadow camera centered near player
    this.sunLight.position.set(playerX + 45, 70, playerLocalZ + 25);
    this.sunLight.target.position.set(playerX, -5, playerLocalZ - 25);
    this.sunLight.target.updateMatrixWorld();

    // Update chairlift gondolas
    for (const g of this.chairliftGondolas) {
      g.t = (g.t + dt * 0.032) % 1;
      const absZ = THREE.MathUtils.lerp(g.absZStart, g.absZEnd, g.t);
      const x = this.getPisteCenterX(absZ) + g.side;
      const y = this.getRawHeight(x, absZ) + 8.5;
      g.mesh.position.set(x, y - this.originY, absZ - this.originZ);
    }

    // Update patrolling alpine bears
    const playerAbsZ = playerLocalZ + this.originZ;
    for (const b of this.bears) {
      const distZ = Math.abs(b.absZ - playerAbsZ);
      if (distZ > 220) continue;

      b.currentX = b.baseX + Math.sin(elapsedSec * b.speed + b.phase) * b.patrolAmp;
      const rawY = this.getRawHeight(b.currentX, b.absZ);
      b.mesh.position.set(b.currentX, rawY - this.originY, b.absZ - this.originZ);

      const dir = Math.cos(elapsedSec * b.speed + b.phase);
      b.mesh.rotation.y = dir >= 0 ? Math.PI / 2 : -Math.PI / 2;

      // Bear stands/alerts if player gets within 24m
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
    if (this.treeInstanced) {
      this.treeInstanced.geometry.dispose();
      (this.treeInstanced.material as THREE.Material).dispose();
    }
    this.scene.remove(this.worldRoot, this.hemiLight, this.ambientLight, this.sunLight, this.sunLight.target);
  }
}
