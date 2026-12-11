import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export type KnownModelName =
  | 'ski-carve.glb'
  | 'snowboard.glb'
  | 'splitboard.glb'
  | 'hoverboard.glb'
  | 'ski-pole.glb'
  | 'alpine-pine.glb'
  | 'slalom-gate.glb'
  | 'training-cone.glb'
  | 'alpine-bear.glb'
  | 'chairlift-tower.glb';

const TARGET_DIMENSIONS: Record<KnownModelName, number> = {
  'ski-carve.glb': 1.78,
  'snowboard.glb': 1.6,
  'splitboard.glb': 1.62,
  'hoverboard.glb': 1.72,
  'ski-pole.glb': 1.25,
  'alpine-pine.glb': 7.5,
  'slalom-gate.glb': 2.2,
  'training-cone.glb': 0.72,
  'alpine-bear.glb': 2.3,
  'chairlift-tower.glb': 12.0,
};

function normalizeGroup(group: THREE.Object3D, maxExtent: number, alignBottomY = true): THREE.Group {
  const wrapper = new THREE.Group();
  wrapper.add(group);

  const box = new THREE.Box3().setFromObject(group);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const maxAxis = Math.max(size.x, size.y, size.z, 0.001);
  const scale = maxExtent / maxAxis;
  group.scale.multiplyScalar(scale);

  const scaledBox = new THREE.Box3().setFromObject(group);
  const scaledCenter = new THREE.Vector3();
  scaledBox.getCenter(scaledCenter);

  group.position.x -= scaledCenter.x;
  group.position.z -= scaledCenter.z;
  group.position.y -= alignBottomY ? scaledBox.min.y : scaledCenter.y;

  wrapper.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const m = obj as THREE.Mesh;
      m.castShadow = true;
      m.receiveShadow = true;
    }
  });
  return wrapper;
}

function createProceduralFallback(name: KnownModelName): THREE.Group {
  const g = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    metalness: 0.78,
    roughness: 0.25,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    metalness: 0.4,
    roughness: 0.55,
  });

  switch (name) {
    case 'ski-carve.glb': {
      for (const side of [-0.14, 0.14]) {
        const ski = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.025, 1.72), darkMat);
        ski.position.set(side, 0.015, 0);
        const edge = new THREE.Mesh(new THREE.BoxGeometry(0.116, 0.012, 1.7), metalMat);
        edge.position.set(side, 0.01, 0);
        const binding = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.055, 0.26), metalMat);
        binding.position.set(side, 0.045, 0.04);
        g.add(ski, edge, binding);
      }
      break;
    }
    case 'snowboard.glb':
    case 'splitboard.glb': {
      const board = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.026, 1.58), darkMat);
      board.position.y = 0.015;
      g.add(board);
      if (name === 'splitboard.glb') {
        const seam = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.03, 1.56), metalMat);
        seam.position.y = 0.017;
        g.add(seam);
      }
      for (const zOff of [-0.28, 0.28]) {
        const bind = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.18), metalMat);
        bind.position.set(0, 0.045, zOff);
        g.add(bind);
      }
      break;
    }
    case 'hoverboard.glb': {
      const deck = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.04, 1.66), metalMat);
      deck.position.y = 0.06;
      const glowMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 1.6,
        roughness: 0.2,
      });
      for (const zOff of [-0.52, 0.52]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.02, 8, 20), glowMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.set(0, 0.025, zOff);
        g.add(ring);
      }
      g.add(deck);
      break;
    }
    case 'ski-pole.glb': {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.008, 1.2, 8), metalMat);
      shaft.position.y = 0.6;
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.018, 0.16, 8), darkMat);
      grip.position.y = 1.14;
      const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.012, 12), darkMat);
      basket.position.y = 0.08;
      g.add(shaft, grip, basket);
      break;
    }
    case 'alpine-pine.glb': {
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.28, 1.6, 7),
        new THREE.MeshStandardMaterial({ color: 0x452719, roughness: 0.9 })
      );
      trunk.position.y = 0.8;
      g.add(trunk);
      const foliageMat = new THREE.MeshStandardMaterial({ color: 0x164234, roughness: 0.85 });
      const snowMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.7 });
      for (let i = 0; i < 3; i++) {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(1.7 - i * 0.38, 2.5 - i * 0.35, 7), foliageMat);
        cone.position.y = 2.1 + i * 1.45;
        const snowCap = new THREE.Mesh(new THREE.ConeGeometry(1.2 - i * 0.25, 0.65, 7), snowMat);
        snowCap.position.y = 2.85 + i * 1.45;
        g.add(cone, snowCap);
      }
      break;
    }
    case 'slalom-gate.glb': {
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.032, 2.1, 10),
        new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35 })
      );
      pole.position.y = 1.05;
      const flag = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.42, 0.025),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 })
      );
      flag.position.set(0.3, 1.75, 0);
      g.add(pole, flag);
      break;
    }
    case 'training-cone.glb': {
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.04, 0.45), darkMat);
      base.position.y = 0.02;
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(0.18, 0.68, 12),
        new THREE.MeshStandardMaterial({
          color: 0xf97316,
          emissive: 0x7c2d12,
          emissiveIntensity: 0.35,
          roughness: 0.4,
        })
      );
      cone.position.y = 0.36;
      g.add(base, cone);
      break;
    }
    case 'alpine-bear.glb': {
      const furMat = new THREE.MeshStandardMaterial({ color: 0x4a3121, roughness: 0.85 });
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.85, 1.55), furMat);
      body.position.set(0, 0.9, 0);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.55, 0.6), furMat);
      head.position.set(0, 1.25, 0.92);
      const snout = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.25, 0.3), darkMat);
      snout.position.set(0, 1.15, 1.25);
      g.add(body, head, snout);
      for (const lx of [-0.3, 0.3]) {
        for (const lz of [-0.5, 0.5]) {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.62, 8), furMat);
          leg.position.set(lx, 0.31, lz);
          g.add(leg);
        }
      }
      break;
    }
    case 'chairlift-tower.glb': {
      const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 11.5, 8), metalMat);
      pylon.position.y = 5.75;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.32, 0.42), metalMat);
      arm.position.y = 11.2;
      g.add(pylon, arm);
      break;
    }
  }
  return g;
}

export class ModelLoader {
  private loader = new GLTFLoader();
  private cache = new Map<KnownModelName, Promise<THREE.Group>>();

  preloadAll(): void {
    const names = Object.keys(TARGET_DIMENSIONS) as KnownModelName[];
    for (const name of names) {
      void this.loadTemplate(name);
    }
  }

  private loadTemplate(name: KnownModelName): Promise<THREE.Group> {
    const existing = this.cache.get(name);
    if (existing) return existing;

    const url = `./models/${name}`;
    const targetDim = TARGET_DIMENSIONS[name];
    const alignBottom =
      name !== 'ski-carve.glb' &&
      name !== 'snowboard.glb' &&
      name !== 'splitboard.glb' &&
      name !== 'hoverboard.glb';

    const p = new Promise<THREE.Group>((resolve) => {
      this.loader.load(
        url,
        (gltf) => {
          try {
            const normalized = normalizeGroup(gltf.scene, targetDim, alignBottom);
            resolve(normalized);
          } catch {
            resolve(normalizeGroup(createProceduralFallback(name), targetDim, alignBottom));
          }
        },
        undefined,
        () => {
          resolve(normalizeGroup(createProceduralFallback(name), targetDim, alignBottom));
        }
      );
    });

    this.cache.set(name, p);
    return p;
  }

  async getInstance(name: KnownModelName): Promise<THREE.Group> {
    const tpl = await this.loadTemplate(name);
    return tpl.clone(true);
  }

  getImmediateFallback(name: KnownModelName): THREE.Group {
    const alignBottom =
      name !== 'ski-carve.glb' &&
      name !== 'snowboard.glb' &&
      name !== 'splitboard.glb' &&
      name !== 'hoverboard.glb';
    return normalizeGroup(createProceduralFallback(name), TARGET_DIMENSIONS[name], alignBottom);
  }
}

export const sharedModelLoader = new ModelLoader();
