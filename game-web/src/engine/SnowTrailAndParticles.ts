import * as THREE from 'three';
import { GraphicsPreset, WeatherType } from '../types/game';
import { GRAPHICS_PRESETS } from '../data/catalog';
import { PhysicsState } from './PhysicsEngine';

const TRAIL_SEGMENTS = 120;
const SPRAY_COUNT = 220;
const SNOWFALL_COUNT = 600;
const STREAK_COUNT = 48;

export class SnowTrailAndParticles {
  private scene: THREE.Scene;

  // Dual carved snow-trench ribbons (left & right ski/edge tracks)
  private leftRibbonGeo: THREE.BufferGeometry;
  private rightRibbonGeo: THREE.BufferGeometry;
  private leftRibbon: THREE.Mesh;
  private rightRibbon: THREE.Mesh;
  private leftPts: THREE.Vector3[] = [];
  private rightPts: THREE.Vector3[] = [];
  private lastSamplePos = new THREE.Vector3(9999, 9999, 9999);

  // Powder spray GPU points
  private sprayGeo: THREE.BufferGeometry;
  private sprayPoints: THREE.Points;
  private sprayPos = new Float32Array(SPRAY_COUNT * 3);
  private sprayVel = new Float32Array(SPRAY_COUNT * 3);
  private sprayLife = new Float32Array(SPRAY_COUNT);
  private sprayCursor = 0;

  // Ambient snowfall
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

  constructor(scene: THREE.Scene, preset: GraphicsPreset, weather: WeatherType) {
    this.scene = scene;
    this.weather = weather;
    this.particleScale = GRAPHICS_PRESETS[preset].particleScale;

    // 1. Carved snow-trench ribbons
    const ribbonMat = new THREE.MeshBasicMaterial({
      color: 0xbfe3ff,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.leftRibbonGeo = this.createRibbonGeometry();
    this.rightRibbonGeo = this.createRibbonGeometry();
    this.leftRibbon = new THREE.Mesh(this.leftRibbonGeo, ribbonMat);
    this.rightRibbon = new THREE.Mesh(this.rightRibbonGeo, ribbonMat);
    this.leftRibbon.frustumCulled = false;
    this.rightRibbon.frustumCulled = false;
    this.scene.add(this.leftRibbon, this.rightRibbon);

    // 2. Powder spray particles
    this.sprayGeo = new THREE.BufferGeometry();
    this.sprayGeo.setAttribute('position', new THREE.BufferAttribute(this.sprayPos, 3));
    const sprayMat = new THREE.PointsMaterial({
      color: 0xf8fafc,
      size: 0.28,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    this.sprayPoints = new THREE.Points(this.sprayGeo, sprayMat);
    this.sprayPoints.frustumCulled = false;
    this.scene.add(this.sprayPoints);

    // 3. Snowfall volume
    for (let i = 0; i < SNOWFALL_COUNT; i++) {
      this.snowPos[i * 3] = (Math.random() - 0.5) * 90;
      this.snowPos[i * 3 + 1] = Math.random() * 35;
      this.snowPos[i * 3 + 2] = (Math.random() - 0.5) * 90;
    }
    this.snowGeo = new THREE.BufferGeometry();
    this.snowGeo.setAttribute('position', new THREE.BufferAttribute(this.snowPos, 3));
    const snowMat = new THREE.PointsMaterial({
      color: 0xe2e8f0,
      size: weather === 'nevasca' ? 0.24 : 0.14,
      transparent: true,
      opacity: weather === 'nevasca' ? 0.75 : 0.32,
      depthWrite: false,
    });
    this.snowPoints = new THREE.Points(this.snowGeo, snowMat);
    this.snowPoints.frustumCulled = false;
    this.scene.add(this.snowPoints);

    // 4. Peripheral speed streaks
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
    this.streakLines.visible = this.particleScale > 0.2;
  }

  setWeather(weather: WeatherType): void {
    this.weather = weather;
    const mat = this.snowPoints.material as THREE.PointsMaterial;
    mat.size = weather === 'nevasca' ? 0.25 : 0.14;
    mat.opacity = weather === 'nevasca' ? 0.78 : weather === 'neve-firme' ? 0.28 : 0.12;
  }

  reset(): void {
    this.leftPts = [];
    this.rightPts = [];
    this.lastSamplePos.set(9999, 9999, 9999);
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
    for (let i = 0; i < SPRAY_COUNT; i++) {
      this.sprayPos[i * 3 + 1] += deltaY;
      this.sprayPos[i * 3 + 2] += deltaZ;
    }
    for (let i = 0; i < SNOWFALL_COUNT; i++) {
      this.snowPos[i * 3 + 1] += deltaY;
      this.snowPos[i * 3 + 2] += deltaZ;
    }
  }

  update(dt: number, phys: PhysicsState, isBoard: boolean): void {
    // 1. Update carved snow-trench ribbons when grounded
    if (!phys.airborne && phys.pos.distanceTo(this.lastSamplePos) > 0.65) {
      this.lastSamplePos.copy(phys.pos);
      const right = new THREE.Vector3(Math.cos(phys.headingYaw), 0, -Math.sin(phys.headingYaw));
      const trackHalf = isBoard ? 0.08 : 0.16;

      this.leftPts.push(phys.pos.clone().addScaledVector(right, -trackHalf).add(new THREE.Vector3(0, 0.04, 0)));
      this.rightPts.push(phys.pos.clone().addScaledVector(right, trackHalf).add(new THREE.Vector3(0, 0.04, 0)));

      if (this.leftPts.length > TRAIL_SEGMENTS) this.leftPts.shift();
      if (this.rightPts.length > TRAIL_SEGMENTS) this.rightPts.shift();

      this.updateRibbonMesh(this.leftRibbonGeo, this.leftPts, right, 0.08);
      this.updateRibbonMesh(this.rightRibbonGeo, this.rightPts, right, 0.08);
    }

    // 2. Emit powder spray particles when carving hard or braking
    const sprayIntensity = !phys.airborne
      ? (phys.braking ? 1.0 : Math.max(0, (Math.abs(phys.leanAngle) - 0.18) * 1.4)) *
        Math.min(1, phys.speedKmh / 45)
      : 0;

    const emitCount = Math.floor(sprayIntensity * 10 * this.particleScale);
    for (let i = 0; i < emitCount; i++) {
      const idx = this.sprayCursor;
      this.sprayCursor = (this.sprayCursor + 1) % SPRAY_COUNT;
      const side = phys.leanAngle >= 0 ? 1 : -1;
      this.sprayPos[idx * 3] = phys.pos.x + (Math.random() - 0.5) * 0.6;
      this.sprayPos[idx * 3 + 1] = phys.pos.y + 0.15;
      this.sprayPos[idx * 3 + 2] = phys.pos.z + (Math.random() - 0.5) * 0.6;

      this.sprayVel[idx * 3] = side * (1.8 + Math.random() * 3.5) + phys.vel.x * 0.25;
      this.sprayVel[idx * 3 + 1] = 2.0 + Math.random() * 3.4;
      this.sprayVel[idx * 3 + 2] = phys.vel.z * 0.25 + (Math.random() - 0.5) * 2.2;
      this.sprayLife[idx] = 0.45 + Math.random() * 0.4;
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
    streakMat.opacity = speedRatio * 0.36;

    if (speedRatio > 0.02 && this.streakLines.visible) {
      const fwd = new THREE.Vector3(-Math.sin(phys.headingYaw), -0.18, -Math.cos(phys.headingYaw)).normalize();
      const right = new THREE.Vector3(Math.cos(phys.headingYaw), 0, -Math.sin(phys.headingYaw));
      const len = 2.2 + speedRatio * 5.0;

      for (let i = 0; i < STREAK_COUNT; i++) {
        this.streakSeeds[i * 3 + 2] = (this.streakSeeds[i * 3 + 2] + dt * (1.5 + speedRatio * 3.5)) % 1;
        const depth = (1 - this.streakSeeds[i * 3 + 2]) * 28 - 4;
        const rx = this.streakSeeds[i * 3];
        const ry = this.streakSeeds[i * 3 + 1];

        const base = phys.pos
          .clone()
          .addScaledVector(fwd, depth)
          .addScaledVector(right, rx)
          .add(new THREE.Vector3(0, ry, 0));

        this.streakPos[i * 6] = base.x;
        this.streakPos[i * 6 + 1] = base.y;
        this.streakPos[i * 6 + 2] = base.z;

        this.streakPos[i * 6 + 3] = base.x + fwd.x * len;
        this.streakPos[i * 6 + 4] = base.y + fwd.y * len;
        this.streakPos[i * 6 + 5] = base.z + fwd.z * len;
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
    this.leftRibbonGeo.dispose();
    this.rightRibbonGeo.dispose();
    (this.leftRibbon.material as THREE.Material).dispose();
    this.sprayGeo.dispose();
    (this.sprayPoints.material as THREE.Material).dispose();
    this.snowGeo.dispose();
    (this.snowPoints.material as THREE.Material).dispose();
    this.streakGeo.dispose();
    (this.streakLines.material as THREE.Material).dispose();
    this.scene.remove(this.leftRibbon, this.rightRibbon, this.sprayPoints, this.snowPoints, this.streakLines);
  }
}
