import * as THREE from 'three';
import { GraphicsPreset, WeatherType } from '../types/game';
import { GRAPHICS_PRESETS } from '../data/catalog';
import { PhysicsState } from './PhysicsEngine';

const TRAIL_SEGMENTS = 140;
const SPRAY_COUNT = 240;
const PLUME_COUNT = 160;
const SNOWFALL_COUNT = 560;
const STREAK_COUNT = 48;

function createSnowflakeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 1, 32, 32, 30);
    grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
    grad.addColorStop(0.35, 'rgba(240, 248, 255, 0.85)');
    grad.addColorStop(0.7, 'rgba(215, 236, 255, 0.28)');
    grad.addColorStop(1.0, 'rgba(215, 236, 255, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPowderPuffTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const puffs = [
      [32, 32, 24, 0.48],
      [23, 28, 17, 0.36],
      [41, 29, 16, 0.34],
      [27, 40, 16, 0.32],
      [38, 39, 15, 0.30],
    ];
    for (const [cx, cy, r, alpha] of puffs) {
      const grad = ctx.createRadialGradient(cx, cy, 1, cx, cy, r);
      grad.addColorStop(0.0, `rgba(255, 255, 255, ${alpha})`);
      grad.addColorStop(0.55, `rgba(235, 245, 255, ${alpha * 0.48})`);
      grad.addColorStop(1.0, 'rgba(235, 245, 255, 0.0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class SnowTrailAndParticles {
  private scene: THREE.Scene;

  private snowTex: THREE.CanvasTexture;
  private puffTex: THREE.CanvasTexture;

  // Dual carved snow-trench ribbons (left & right ski/edge tracks)
  private leftRibbonGeo: THREE.BufferGeometry;
  private rightRibbonGeo: THREE.BufferGeometry;
  private leftRibbon: THREE.Mesh;
  private rightRibbon: THREE.Mesh;
  private leftPts: THREE.Vector3[] = [];
  private rightPts: THREE.Vector3[] = [];
  private lastSamplePos = new THREE.Vector3(9999, 9999, 9999);

  // Soft billowing powder plumes erupting off carving edges & landings
  private plumeGeo: THREE.BufferGeometry;
  private plumePoints: THREE.Points;
  private plumePos = new Float32Array(PLUME_COUNT * 3);
  private plumeVel = new Float32Array(PLUME_COUNT * 3);
  private plumeLife = new Float32Array(PLUME_COUNT);
  private plumeCursor = 0;

  // Crisp ballistic snow/ice spray droplets
  private sprayGeo: THREE.BufferGeometry;
  private sprayPoints: THREE.Points;
  private sprayPos = new Float32Array(SPRAY_COUNT * 3);
  private sprayVel = new Float32Array(SPRAY_COUNT * 3);
  private sprayLife = new Float32Array(SPRAY_COUNT);
  private sprayCursor = 0;

  // Ambient soft snowfall
  private snowGeo: THREE.BufferGeometry;
  private snowPoints: THREE.Points;
  private snowPos = new Float32Array(SNOWFALL_COUNT * 3);

  // Peripheral speed streaks
  private streakGeo: THREE.BufferGeometry;
  private streakLines: THREE.LineSegments;
  private streakPos = new Float32Array(STREAK_COUNT * 6);
  private streakSeeds = new Float32Array(STREAK_COUNT * 3);

  private particleScale = 0.8;
  private weather: WeatherType;

  // Scratch vectors to avoid per-frame allocations
  private tmpRight = new THREE.Vector3();
  private tmpFwd = new THREE.Vector3();
  private tmpBase = new THREE.Vector3();
  private tmpOffset = new THREE.Vector3();

  constructor(scene: THREE.Scene, preset: GraphicsPreset, weather: WeatherType) {
    this.scene = scene;
    this.weather = weather;
    this.particleScale = GRAPHICS_PRESETS[preset].particleScale;

    this.snowTex = createSnowflakeTexture();
    this.puffTex = createPowderPuffTexture();

    // 1. Carved snow-trench ribbons
    const ribbonMat = new THREE.MeshBasicMaterial({
      color: 0xaad4f5,
      transparent: true,
      opacity: 0.48,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    this.leftRibbonGeo = this.createRibbonGeometry();
    this.rightRibbonGeo = this.createRibbonGeometry();
    this.leftRibbon = new THREE.Mesh(this.leftRibbonGeo, ribbonMat);
    this.rightRibbon = new THREE.Mesh(this.rightRibbonGeo, ribbonMat);
    this.leftRibbon.frustumCulled = false;
    this.rightRibbon.frustumCulled = false;
    this.scene.add(this.leftRibbon, this.rightRibbon);

    // 2. Soft Powder Plume Billows
    this.plumePos.fill(-99999);
    this.plumeGeo = new THREE.BufferGeometry();
    this.plumeGeo.setAttribute('position', new THREE.BufferAttribute(this.plumePos, 3));
    const plumeMat = new THREE.PointsMaterial({
      map: this.puffTex,
      color: 0xf8fbff,
      size: 1.45,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
      alphaTest: 0.01,
    });
    this.plumePoints = new THREE.Points(this.plumeGeo, plumeMat);
    this.plumePoints.frustumCulled = false;
    this.scene.add(this.plumePoints);

    // 3. Ballistic Snow & Ice Spray Droplets
    this.sprayPos.fill(-99999);
    this.sprayGeo = new THREE.BufferGeometry();
    this.sprayGeo.setAttribute('position', new THREE.BufferAttribute(this.sprayPos, 3));
    const sprayMat = new THREE.PointsMaterial({
      map: this.snowTex,
      color: 0xffffff,
      size: 0.34,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      alphaTest: 0.02,
    });
    this.sprayPoints = new THREE.Points(this.sprayGeo, sprayMat);
    this.sprayPoints.frustumCulled = false;
    this.scene.add(this.sprayPoints);

    // 4. Soft Circular Snowfall Volume
    for (let i = 0; i < SNOWFALL_COUNT; i++) {
      this.snowPos[i * 3] = (Math.random() - 0.5) * 90;
      this.snowPos[i * 3 + 1] = Math.random() * 35;
      this.snowPos[i * 3 + 2] = (Math.random() - 0.5) * 90;
    }
    this.snowGeo = new THREE.BufferGeometry();
    this.snowGeo.setAttribute('position', new THREE.BufferAttribute(this.snowPos, 3));
    const snowMat = new THREE.PointsMaterial({
      map: this.snowTex,
      color: 0xf1f7ff,
      size: weather === 'nevasca' ? 0.38 : 0.20,
      transparent: true,
      opacity: weather === 'nevasca' ? 0.82 : weather === 'neve-firme' ? 0.32 : 0.16,
      depthWrite: false,
      alphaTest: 0.01,
    });
    this.snowPoints = new THREE.Points(this.snowGeo, snowMat);
    this.snowPoints.frustumCulled = false;
    this.scene.add(this.snowPoints);

    // 5. Peripheral speed streaks
    for (let i = 0; i < STREAK_COUNT; i++) {
      const ang = (i / STREAK_COUNT) * Math.PI * 2;
      const rad = 3.2 + Math.random() * 3.8;
      this.streakSeeds[i * 3] = Math.cos(ang) * rad;
      this.streakSeeds[i * 3 + 1] = Math.sin(ang) * rad * 0.65 + 1.4;
      this.streakSeeds[i * 3 + 2] = Math.random();
    }
    this.streakGeo = new THREE.BufferGeometry();
    this.streakGeo.setAttribute('position', new THREE.BufferAttribute(this.streakPos, 3));
    const streakMat = new THREE.LineBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.streakLines = new THREE.LineSegments(this.streakGeo, streakMat);
    this.streakLines.frustumCulled = false;
    this.scene.add(this.streakLines);
  }

  private createRibbonGeometry(): THREE.BufferGeometry {
    const geo = new THREE.BufferGeometry();
    const verts = new Float32Array(TRAIL_SEGMENTS * 2 * 3);
    const indices: number[] = [];
    for (let i = 0; i < TRAIL_SEGMENTS - 1; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, c, b, b, c, d);
    }
    geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    geo.setIndex(indices);
    return geo;
  }

  applyGraphics(preset: GraphicsPreset): void {
    this.particleScale = GRAPHICS_PRESETS[preset].particleScale;
    this.snowPoints.visible = this.particleScale > 0.2;
    this.plumePoints.visible = this.particleScale > 0.2;
    this.streakLines.visible = this.particleScale > 0.2;
  }

  setWeather(weather: WeatherType): void {
    this.weather = weather;
    const mat = this.snowPoints.material as THREE.PointsMaterial;
    mat.size = weather === 'nevasca' ? 0.38 : 0.20;
    mat.opacity = weather === 'nevasca' ? 0.82 : weather === 'neve-firme' ? 0.32 : 0.16;
  }

  reset(): void {
    this.leftPts = [];
    this.rightPts = [];
    this.lastSamplePos.set(9999, 9999, 9999);
    this.plumeLife.fill(0);
    this.plumePos.fill(-99999);
    this.sprayLife.fill(0);
    this.sprayPos.fill(-99999);
    const clearRibbon = (geo: THREE.BufferGeometry) => {
      const attr = geo.getAttribute('position') as THREE.BufferAttribute;
      (attr.array as Float32Array).fill(0);
      attr.needsUpdate = true;
    };
    clearRibbon(this.leftRibbonGeo);
    clearRibbon(this.rightRibbonGeo);
  }

  onRebase(deltaZ: number, deltaY: number): void {
    for (const p of this.leftPts) {
      p.z += deltaZ;
      p.y += deltaY;
    }
    for (const p of this.rightPts) {
      p.z += deltaZ;
      p.y += deltaY;
    }
    this.lastSamplePos.z += deltaZ;
    this.lastSamplePos.y += deltaY;
    for (let i = 0; i < PLUME_COUNT; i++) {
      if (this.plumeLife[i] <= 0) continue;
      this.plumePos[i * 3 + 1] += deltaY;
      this.plumePos[i * 3 + 2] += deltaZ;
    }
    for (let i = 0; i < SPRAY_COUNT; i++) {
      if (this.sprayLife[i] <= 0) continue;
      this.sprayPos[i * 3 + 1] += deltaY;
      this.sprayPos[i * 3 + 2] += deltaZ;
    }
    for (let i = 0; i < SNOWFALL_COUNT; i++) {
      this.snowPos[i * 3 + 1] += deltaY;
      this.snowPos[i * 3 + 2] += deltaZ;
    }
  }

  update(dt: number, phys: PhysicsState, isBoard: boolean): void {
    this.tmpRight.set(Math.cos(phys.headingYaw), 0, -Math.sin(phys.headingYaw));

    // 1. Carved snow-trench ribbons when grounded (lifted slightly along terrain slopeNormal)
    if (!phys.airborne && phys.pos.distanceTo(this.lastSamplePos) > 0.6) {
      this.lastSamplePos.copy(phys.pos);
      const trackHalf = isBoard ? 0.08 : 0.16;
      const halfWidth = 0.065 + Math.abs(phys.leanAngle) * 0.06 + (phys.braking ? 0.08 : 0);

      this.tmpOffset.copy(phys.slopeNormal).multiplyScalar(0.035);
      this.leftPts.push(
        phys.pos.clone().addScaledVector(this.tmpRight, -trackHalf).add(this.tmpOffset)
      );
      this.rightPts.push(
        phys.pos.clone().addScaledVector(this.tmpRight, trackHalf).add(this.tmpOffset)
      );

      if (this.leftPts.length > TRAIL_SEGMENTS) this.leftPts.shift();
      if (this.rightPts.length > TRAIL_SEGMENTS) this.rightPts.shift();

      this.updateRibbonMesh(this.leftRibbonGeo, this.leftPts, this.tmpRight, halfWidth);
      this.updateRibbonMesh(this.rightRibbonGeo, this.rightPts, this.tmpRight, halfWidth);
    }

    // 2. Emit Powder Plumes & Ballistic Ice Spray on carving edges, braking, and jump landings
    const carveFactor = Math.max(0, (Math.abs(phys.leanAngle) - 0.14) * 1.45);
    const landBurst = phys.justLandedImpact > 0.2 ? 0.85 : 0;
    const speedFactor = Math.min(1, phys.speedKmh / 42);
    const sprayIntensity = !phys.airborne
      ? Math.max(landBurst, (phys.braking ? 1.0 : carveFactor + 0.12) * speedFactor)
      : 0;

    // 2a. Soft billowing powder cloudlets
    if (this.plumePoints.visible) {
      const plumeEmit = Math.floor(sprayIntensity * 5 * this.particleScale);
      const side = phys.leanAngle >= 0 ? 1 : -1;
      for (let i = 0; i < plumeEmit; i++) {
        const idx = this.plumeCursor;
        this.plumeCursor = (this.plumeCursor + 1) % PLUME_COUNT;
        const spreadSide = phys.braking || phys.justLandedImpact > 0.2 ? (i % 2 === 0 ? 1 : -1) : side;
        this.plumePos[idx * 3] = phys.pos.x + spreadSide * 0.35 + (Math.random() - 0.5) * 0.55;
        this.plumePos[idx * 3 + 1] = phys.pos.y + 0.22 + Math.random() * 0.25;
        this.plumePos[idx * 3 + 2] = phys.pos.z - 0.4 + (Math.random() - 0.5) * 0.6;

        this.plumeVel[idx * 3] = spreadSide * (1.2 + Math.random() * 2.4) + phys.vel.x * 0.32;
        this.plumeVel[idx * 3 + 1] = 1.2 + Math.random() * 2.2;
        this.plumeVel[idx * 3 + 2] = phys.vel.z * 0.32 + (Math.random() - 0.5) * 1.6;
        this.plumeLife[idx] = 0.55 + Math.random() * 0.45;
      }

      for (let i = 0; i < PLUME_COUNT; i++) {
        if (this.plumeLife[i] <= 0) {
          this.plumePos[i * 3 + 1] = -99999;
          continue;
        }
        this.plumeLife[i] -= dt;
        this.plumeVel[i * 3] *= 1 - dt * 1.8;
        this.plumeVel[i * 3 + 1] -= 3.2 * dt;
        this.plumeVel[i * 3 + 2] *= 1 - dt * 1.8;
        this.plumePos[i * 3] += this.plumeVel[i * 3] * dt;
        this.plumePos[i * 3 + 1] += this.plumeVel[i * 3 + 1] * dt;
        this.plumePos[i * 3 + 2] += this.plumeVel[i * 3 + 2] * dt;
      }
      (this.plumeGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    }

    // 2b. Ballistic ice & snow spray droplets
    const emitCount = Math.floor(sprayIntensity * 11 * this.particleScale);
    for (let i = 0; i < emitCount; i++) {
      const idx = this.sprayCursor;
      this.sprayCursor = (this.sprayCursor + 1) % SPRAY_COUNT;
      const side = phys.leanAngle >= 0 ? 1 : -1;
      const spreadSide = phys.braking || phys.justLandedImpact > 0.2 ? (i % 2 === 0 ? 1 : -1) : side;
      this.sprayPos[idx * 3] = phys.pos.x + spreadSide * 0.24 + (Math.random() - 0.5) * 0.45;
      this.sprayPos[idx * 3 + 1] = phys.pos.y + 0.14;
      this.sprayPos[idx * 3 + 2] = phys.pos.z - 0.55 + (Math.random() - 0.5) * 0.6;

      this.sprayVel[idx * 3] = spreadSide * (2.0 + Math.random() * 3.8) + phys.vel.x * 0.26;
      this.sprayVel[idx * 3 + 1] = 2.2 + Math.random() * 3.8;
      this.sprayVel[idx * 3 + 2] = phys.vel.z * 0.26 + (Math.random() - 0.5) * 2.4;
      this.sprayLife[idx] = 0.42 + Math.random() * 0.42;
    }

    for (let i = 0; i < SPRAY_COUNT; i++) {
      if (this.sprayLife[i] <= 0) {
        this.sprayPos[i * 3 + 1] = -99999;
        continue;
      }
      this.sprayLife[i] -= dt;
      this.sprayVel[i * 3 + 1] -= 9.5 * dt;
      this.sprayPos[i * 3] += this.sprayVel[i * 3] * dt;
      this.sprayPos[i * 3 + 1] += this.sprayVel[i * 3 + 1] * dt;
      this.sprayPos[i * 3 + 2] += this.sprayVel[i * 3 + 2] * dt;
    }
    (this.sprayGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;

    // 3. Snowfall wrapping around rider
    if (this.snowPoints.visible) {
      const fallSpeed = this.weather === 'nevasca' ? 11.5 : 4.2;
      const windX = this.weather === 'nevasca' ? 8.5 : 1.2;
      const activeCount = Math.floor(SNOWFALL_COUNT * this.particleScale);
      for (let i = 0; i < activeCount; i++) {
        let sx = this.snowPos[i * 3] + windX * dt;
        let sy = this.snowPos[i * 3 + 1] - fallSpeed * dt;
        let sz = this.snowPos[i * 3 + 2];

        if (sy < phys.pos.y - 8) sy = phys.pos.y + 26 + Math.random() * 8;
        if (sx - phys.pos.x > 45) sx -= 90;
        if (sx - phys.pos.x < -45) sx += 90;
        if (sz - phys.pos.z > 45) sz -= 90;
        if (sz - phys.pos.z < -45) sz += 90;

        this.snowPos[i * 3] = sx;
        this.snowPos[i * 3 + 1] = sy;
        this.snowPos[i * 3 + 2] = sz;
      }
      this.snowGeo.setDrawRange(0, activeCount);
      (this.snowGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    }

    // 4. Peripheral speed streaks above 62 km/h
    const streakMat = this.streakLines.material as THREE.LineBasicMaterial;
    const speedRatio = Math.max(0, Math.min(1, (phys.speedKmh - 62) / 75));
    streakMat.opacity = speedRatio * 0.34;

    if (speedRatio > 0.02 && this.streakLines.visible) {
      this.tmpFwd.set(-Math.sin(phys.headingYaw), -0.18, -Math.cos(phys.headingYaw)).normalize();
      const len = 2.2 + speedRatio * 5.0;

      for (let i = 0; i < STREAK_COUNT; i++) {
        this.streakSeeds[i * 3 + 2] = (this.streakSeeds[i * 3 + 2] + dt * (1.5 + speedRatio * 3.5)) % 1;
        const depth = (1 - this.streakSeeds[i * 3 + 2]) * 28 - 4;
        const rx = this.streakSeeds[i * 3];
        const ry = this.streakSeeds[i * 3 + 1];

        this.tmpBase
          .copy(phys.pos)
          .addScaledVector(this.tmpFwd, depth)
          .addScaledVector(this.tmpRight, rx);
        this.tmpBase.y += ry;

        this.streakPos[i * 6] = this.tmpBase.x;
        this.streakPos[i * 6 + 1] = this.tmpBase.y;
        this.streakPos[i * 6 + 2] = this.tmpBase.z;

        this.streakPos[i * 6 + 3] = this.tmpBase.x + this.tmpFwd.x * len;
        this.streakPos[i * 6 + 4] = this.tmpBase.y + this.tmpFwd.y * len;
        this.streakPos[i * 6 + 5] = this.tmpBase.z + this.tmpFwd.z * len;
      }
      (this.streakGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    }
  }

  private updateRibbonMesh(
    geo: THREE.BufferGeometry,
    pts: THREE.Vector3[],
    rightVec: THREE.Vector3,
    halfWidth: number
  ): void {
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    const n = pts.length;
    for (let i = 0; i < TRAIL_SEGMENTS; i++) {
      const p = i < n ? pts[i] : pts[n - 1];
      if (!p) continue;
      pos.setXYZ(i * 2, p.x - rightVec.x * halfWidth, p.y, p.z - rightVec.z * halfWidth);
      pos.setXYZ(i * 2 + 1, p.x + rightVec.x * halfWidth, p.y, p.z + rightVec.z * halfWidth);
    }
    pos.needsUpdate = true;
  }

  dispose(): void {
    this.snowTex.dispose();
    this.puffTex.dispose();
    this.leftRibbonGeo.dispose();
    this.rightRibbonGeo.dispose();
    (this.leftRibbon.material as THREE.Material).dispose();
    this.plumeGeo.dispose();
    (this.plumePoints.material as THREE.Material).dispose();
    this.sprayGeo.dispose();
    (this.sprayPoints.material as THREE.Material).dispose();
    this.snowGeo.dispose();
    (this.snowPoints.material as THREE.Material).dispose();
    this.streakGeo.dispose();
    (this.streakLines.material as THREE.Material).dispose();
    this.scene.remove(
      this.leftRibbon,
      this.rightRibbon,
      this.plumePoints,
      this.sprayPoints,
      this.snowPoints,
      this.streakLines
    );
  }
}
