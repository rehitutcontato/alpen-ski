import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { EquipmentCategory, EquipmentItem } from '../types/game';
import { getBrandTopsheetTexture } from './AlpenVfxAndPost';

export type KnownModelName =
  | 'ski-carve.glb'
  | 'snowboard.glb'
  | 'splitboard.glb'
  | 'hoverboard.glb'
  | 'twin-jet.glb'
  | 'snowskate.glb'
  | 'monoski.glb'
  | 'jump-skis.glb'
  | 'saw-board.glb'
  | 'ice-skates.glb'
  | 'roller-jet.glb'
  | 'ski-pole.glb'
  | 'alpine-pine.glb'
  | 'slalom-gate.glb'
  | 'training-cone.glb'
  | 'alpine-bear.glb'
  | 'chairlift-tower.glb';

const EQUIPMENT_MODELS: ReadonlySet<KnownModelName> = new Set<KnownModelName>([
  'ski-carve.glb',
  'snowboard.glb',
  'splitboard.glb',
  'hoverboard.glb',
  'twin-jet.glb',
  'snowskate.glb',
  'monoski.glb',
  'jump-skis.glb',
  'saw-board.glb',
  'ice-skates.glb',
  'roller-jet.glb',
]);

const TARGET_DIMENSIONS: Record<KnownModelName, number> = {
  'ski-carve.glb': 1.78,
  'snowboard.glb': 1.6,
  'splitboard.glb': 1.62,
  'hoverboard.glb': 1.72,
  'twin-jet.glb': 1.62,
  'snowskate.glb': 0.95,
  'monoski.glb': 1.8,
  'jump-skis.glb': 2.0,
  'saw-board.glb': 1.6,
  'ice-skates.glb': 0.5,
  'roller-jet.glb': 0.5,
  'ski-pole.glb': 1.25,
  'alpine-pine.glb': 9.6,
  'slalom-gate.glb': 2.2,
  'training-cone.glb': 0.72,
  'alpine-bear.glb': 2.3,
  'chairlift-tower.glb': 12.6,
};

export interface PineInstancingParts {
  trunkGeo: THREE.BufferGeometry;
  foliageGeo: THREE.BufferGeometry;
  snowGeo: THREE.BufferGeometry;
}

export interface ChairliftParts {
  pylonTemplate: THREE.Group;
  pylonPlinthGeo: THREE.BufferGeometry;
  pylonSteelGeo: THREE.BufferGeometry;
  pylonPlinthMat: THREE.Material;
  pylonSteelMat: THREE.Material;
  gondolaTemplate: THREE.Group;
  sheaveHeight: number;
  cableHalfSpanX: number;
}

function ensurePlanarTopUvs(geo: THREE.BufferGeometry): void {
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  if (!bb) return;
  const pos = geo.getAttribute('position') as THREE.BufferAttribute | undefined;
  if (!pos) return;
  const spanX = Math.max(0.02, bb.max.x - bb.min.x);
  const spanZ = Math.max(0.05, bb.max.z - bb.min.z);
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uvs[i * 2] = (pos.getX(i) - bb.min.x) / spanX;
    uvs[i * 2 + 1] = (pos.getZ(i) - bb.min.z) / spanZ;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
}

function normalizeGroup(group: THREE.Object3D, maxExtent: number, alignBottomY = true): THREE.Group {
  const wrapper = new THREE.Group();
  wrapper.add(group);

  const box = new THREE.Box3().setFromObject(group);
  const size = new THREE.Vector3();
  box.getSize(size);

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
      if (!alignBottomY && m.geometry) {
        ensurePlanarTopUvs(m.geometry);
      }
    }
  });
  return wrapper;
}

function mergeSimpleParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const cleaned = parts.map((g) => {
    const nonIdx = g.index ? g.toNonIndexed() : g.clone();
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
  });
  const merged = mergeGeometries(cleaned, false);
  for (const c of cleaned) c.dispose();
  if (!merged) {
    return new THREE.BoxGeometry(0.4, 0.4, 0.4);
  }
  merged.computeBoundingSphere();
  return merged;
}

function createProceduralFallback(name: KnownModelName): THREE.Group {
  const g = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    metalness: 0.85,
    roughness: 0.22,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    metalness: 0.35,
    roughness: 0.45,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    metalness: 0.35,
    roughness: 0.28,
  });

  switch (name) {
    case 'ski-carve.glb':
    case 'jump-skis.glb': {
      const len = name === 'jump-skis.glb' ? 1.95 : 1.72;
      const names = ['left', 'right'] as const;
      [-0.14, 0.14].forEach((side, idx) => {
        const suffix = names[idx];
        const ski = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.02, len), darkMat);
        ski.name = `ski_${suffix}_body`;
        ski.position.set(side, 0.015, 0);
        const edge = new THREE.Mesh(new THREE.BoxGeometry(0.106, 0.01, len - 0.02), metalMat);
        edge.name = `edge_${suffix}`;
        edge.position.set(side, 0.01, 0);
        const accent = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.008, len * 0.68), accentMat.clone());
        accent.name = `accent_${suffix}`;
        accent.position.set(side, 0.026, 0);
        const binding = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.26), metalMat);
        binding.name = `binding_${suffix}`;
        binding.position.set(side, 0.04, 0.04);
        g.add(ski, edge, accent, binding);
      });
      break;
    }
    case 'snowboard.glb':
    case 'splitboard.glb':
    case 'twin-jet.glb':
    case 'saw-board.glb':
    case 'monoski.glb':
    case 'snowskate.glb': {
      const isShort = name === 'snowskate.glb';
      const isWide = name === 'monoski.glb';
      const boardW = isWide ? 0.38 : 0.28;
      const boardL = isShort ? 0.92 : isWide ? 1.78 : 1.58;
      const board = new THREE.Mesh(new THREE.BoxGeometry(boardW, 0.024, boardL), darkMat);
      board.name = name === 'splitboard.glb' ? 'split_left' : 'board_deck';
      board.position.y = 0.015;
      const edge = new THREE.Mesh(new THREE.BoxGeometry(boardW + 0.014, 0.01, boardL - 0.02), metalMat);
      edge.name = 'board_edge';
      edge.position.y = 0.012;
      const inlay = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.006, boardL * 0.66), accentMat.clone());
      inlay.name = name === 'splitboard.glb' ? 'clips' : 'board_inlay';
      inlay.position.y = 0.028;
      g.add(board, edge, inlay);
      if (!isShort) {
        const bindPositions = isWide ? [-0.09, 0.09] : [-0.26, 0.26];
        bindPositions.forEach((off, idx) => {
          const bind = new THREE.Mesh(
            new THREE.BoxGeometry(isWide ? 0.12 : 0.22, 0.055, 0.16),
            metalMat
          );
          bind.name = idx === 0 ? 'binding_front' : 'binding_rear';
          bind.position.set(isWide ? off : 0, 0.042, isWide ? 0 : off);
          g.add(bind);
        });
      }
      if (name === 'twin-jet.glb') {
        const hotMat = new THREE.MeshStandardMaterial({
          color: 0xfb923c,
          emissive: 0xf97316,
          emissiveIntensity: 1.6,
          roughness: 0.25,
        });
        for (const sx of [-0.085, 0.085]) {
          const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.32, 12), metalMat);
          pod.rotation.x = Math.PI / 2;
          pod.position.set(sx, 0.082, 0.56);
          const nozzle = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.09, 12), hotMat);
          nozzle.rotation.x = Math.PI / 2;
          nozzle.position.set(sx, 0.082, 0.74);
          g.add(pod, nozzle);
        }
      }
      break;
    }
    case 'ice-skates.glb':
    case 'roller-jet.glb': {
      const isRoller = name === 'roller-jet.glb';
      for (const sx of [-0.08, 0.08]) {
        const boot = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.22, 0.28), darkMat);
        boot.position.set(sx, 0.17, 0);
        const runner = new THREE.Mesh(
          new THREE.BoxGeometry(isRoller ? 0.065 : 0.01, isRoller ? 0.018 : 0.035, isRoller ? 0.5 : 0.38),
          isRoller ? accentMat.clone() : metalMat
        );
        runner.position.set(sx, 0.03, 0);
        g.add(boot, runner);
        if (isRoller) {
          const thr = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.11, 10), metalMat);
          thr.rotation.x = Math.PI / 2;
          thr.position.set(sx, 0.14, 0.21);
          g.add(thr);
        }
      }
      break;
    }
    case 'hoverboard.glb': {
      const deck = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.036, 1.66), metalMat);
      deck.name = 'aero_deck';
      deck.position.y = 0.05;
      const glowMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 1.8,
        roughness: 0.2,
      });
      for (const zOff of [-0.46, 0.46]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.016, 8, 20), glowMat);
        ring.name = 'lev_rings';
        ring.rotation.x = Math.PI / 2;
        ring.position.set(0, 0.022, zOff);
        g.add(ring);
      }
      g.add(deck);
      break;
    }
    case 'ski-pole.glb': {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.008, 1.15, 8), metalMat);
      shaft.name = 'shaft';
      shaft.position.y = 0.58;
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.018, 0.15, 8), darkMat);
      grip.name = 'grip';
      grip.position.y = 1.15;
      const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.012, 12), darkMat);
      basket.name = 'basket';
      basket.position.y = 0.08;
      g.add(shaft, grip, basket);
      break;
    }
    case 'alpine-pine.glb': {
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.28, 1.8, 7),
        new THREE.MeshStandardMaterial({ color: 0x452719, roughness: 0.9 })
      );
      trunk.name = 'trunk';
      trunk.position.y = 0.9;
      g.add(trunk);
      const foliageMat = new THREE.MeshStandardMaterial({ color: 0x164234, roughness: 0.85 });
      const snowMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.7 });
      for (let i = 0; i < 3; i++) {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(1.7 - i * 0.38, 2.5 - i * 0.35, 7), foliageMat);
        cone.name = 'foliage';
        cone.position.y = 2.2 + i * 1.45;
        const snowCap = new THREE.Mesh(new THREE.ConeGeometry(1.25 - i * 0.26, 0.65, 7), snowMat);
        snowCap.name = 'snow_caps';
        snowCap.position.y = 2.95 + i * 1.45;
        g.add(cone, snowCap);
      }
      break;
    }
    case 'slalom-gate.glb': {
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.032, 2.1, 10),
        new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35 })
      );
      pole.name = 'pole_main';
      pole.position.y = 1.05;
      const flag = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.42, 0.025),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 })
      );
      flag.name = 'flag_panel';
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
      const furParts: THREE.BufferGeometry[] = [];
      const bodyGeo = new THREE.BoxGeometry(0.95, 0.85, 1.55);
      bodyGeo.translate(0, 0.9, 0);
      furParts.push(bodyGeo);
      const headGeo = new THREE.BoxGeometry(0.62, 0.55, 0.6);
      headGeo.translate(0, 1.25, -0.92);
      furParts.push(headGeo);
      for (const lx of [-0.3, 0.3]) {
        for (const lz of [-0.5, 0.5]) {
          const legGeo = new THREE.CylinderGeometry(0.14, 0.12, 0.62, 8);
          legGeo.translate(lx, 0.31, lz);
          furParts.push(legGeo);
        }
      }
      const furMesh = new THREE.Mesh(mergeSimpleParts(furParts), furMat);
      for (const p of furParts) p.dispose();
      const snout = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.25, 0.3), darkMat);
      snout.position.set(0, 1.15, -1.25);
      g.add(furMesh, snout);
      break;
    }
    case 'chairlift-tower.glb': {
      const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.44, 12.2, 8), metalMat);
      pylon.name = 'pylon_steel';
      pylon.position.y = 6.1;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.34, 0.42), metalMat);
      arm.name = 'crossarm';
      arm.position.y = 12.2;
      g.add(pylon, arm);
      break;
    }
  }
  return g;
}

function scallopSpruceCone(geo: THREE.ConeGeometry, height: number, radialMag: number, droopMag: number): void {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    if (Math.hypot(vx, vz) > 0.001) {
      const t = Math.max(0, Math.min(1, (vy + height * 0.5) / Math.max(0.001, height)));
      const lower = Math.pow(1 - t, 1.25);
      const lobe = Math.cos(Math.atan2(vx, vz) * 7);
      const scaleR = 1 + lobe * radialMag * lower;
      pos.setX(i, vx * scaleR);
      pos.setZ(i, vz * scaleR);
      pos.setY(i, vy - (lobe * 0.5 + 0.5) * droopMag * height * lower);
    }
  }
}

export type PineLodLevel = 'high' | 'medium' | 'low';

const cachedPinePartsByLod: Partial<Record<PineLodLevel, PineInstancingParts>> = {};

export function getPinePartsForLod(lod: PineLodLevel): PineInstancingParts {
  let cached = cachedPinePartsByLod[lod];
  if (!cached) {
    const scale = TARGET_DIMENSIONS['alpine-pine.glb'] / 4.32; // ~2.22x so trees match ~9.6m alpine pines

    const trunkRadial = lod === 'high' ? 7 : lod === 'medium' ? 6 : 5;
    const rawTrunk = new THREE.CylinderGeometry(0.08 * scale, 0.27 * scale, 2.55 * scale, trunkRadial);
    rawTrunk.translate(0, 1.275 * scale, 0);
    const trunkGeo = mergeSimpleParts([rawTrunk]);
    rawTrunk.dispose();

    const foliageGeos: THREE.BufferGeometry[] = [];
    const snowGeos: THREE.BufferGeometry[] = [];

    const tiers =
      lod === 'high'
        ? [
            { r0: 1.32, h: 1.15, z0: 0.72 },
            { r0: 1.12, h: 1.08, z0: 1.42 },
            { r0: 0.90, h: 1.0, z0: 2.1 },
            { r0: 0.66, h: 0.92, z0: 2.74 },
            { r0: 0.40, h: 0.84, z0: 3.35 },
          ]
        : lod === 'medium'
          ? [
              { r0: 1.32, h: 1.48, z0: 0.74 },
              { r0: 0.95, h: 1.35, z0: 1.85 },
              { r0: 0.56, h: 1.22, z0: 2.95 },
            ]
          : [
              { r0: 1.32, h: 1.95, z0: 0.78 },
              { r0: 0.78, h: 1.85, z0: 2.35 },
            ];

    const coneSegs = lod === 'high' ? 10 : lod === 'medium' ? 7 : 5;
    const applyScallop = lod !== 'low';

    tiers.forEach((t, idx) => {
      const fHeight = t.h * scale;
      const fg = new THREE.ConeGeometry(t.r0 * scale, fHeight, coneSegs, 1);
      if (applyScallop) scallopSpruceCone(fg, fHeight, 0.24, 0.16);
      fg.rotateY(idx * 0.52);
      fg.translate(0, (t.z0 + t.h * 0.5) * scale, 0);
      foliageGeos.push(fg);

      const sHeight = t.h * 0.42 * scale;
      const sg = new THREE.ConeGeometry(t.r0 * 0.94 * scale, sHeight, coneSegs, 1);
      if (applyScallop) scallopSpruceCone(sg, sHeight, 0.22, 0.14);
      sg.rotateY(idx * 0.52);
      sg.translate(0, (t.z0 + t.h * 0.74) * scale, 0);
      snowGeos.push(sg);
    });

    const foliageGeo = mergeSimpleParts(foliageGeos);
    const snowGeo = mergeSimpleParts(snowGeos);
    for (const g of foliageGeos) g.dispose();
    for (const g of snowGeos) g.dispose();

    cached = { trunkGeo, foliageGeo, snowGeo };
    cachedPinePartsByLod[lod] = cached;
  }

  return {
    trunkGeo: cached.trunkGeo.clone(),
    foliageGeo: cached.foliageGeo.clone(),
    snowGeo: cached.snowGeo.clone(),
  };
}

export function getImmediatePineParts(): PineInstancingParts {
  return getPinePartsForLod('high');
}

export function tintEquipmentInstance(
  root: THREE.Object3D,
  equipmentOrAccent: EquipmentItem | string,
  categoryArg?: EquipmentCategory,
  enableFrostShader = true,
  highResTopsheet = true,
  anisotropy = 8
): void {
  const equipment: EquipmentItem | null =
    typeof equipmentOrAccent === 'string' ? null : equipmentOrAccent;
  const accentHex = equipment ? equipment.accentColor : (equipmentOrAccent as string);
  const category = equipment ? equipment.category : (categoryArg ?? 'ski');
  const accentColor = new THREE.Color(accentHex);
  const topsheetTex = equipment
    ? getBrandTopsheetTexture(
        equipment.id,
        equipment.brand,
        equipment.accentColor,
        category,
        highResTopsheet,
        anisotropy
      )
    : null;

  root.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    const mesh = obj as THREE.Mesh;
    const n = mesh.name.toLowerCase();
    const origMat = mesh.material as THREE.MeshStandardMaterial;
    if (!origMat || !origMat.isMeshStandardMaterial) return;

    const isAccent =
      n.includes('accent') ||
      n.includes('inlay') ||
      n.includes('clips') ||
      n.includes('lev_rings');
    const isMetalHardware = n.includes('edge') || n.includes('binding') || n.includes('aero_deck');
    const isBoardDeck =
      !isAccent &&
      !isMetalHardware &&
      (n.includes('body') || n.includes('deck') || n.includes('split') || n.includes('board'));

    let nextMat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial;
    if (isBoardDeck && topsheetTex && highResTopsheet) {
      nextMat = new THREE.MeshPhysicalMaterial({
        map: topsheetTex,
        color: 0xffffff,
        roughness: 0.24,
        metalness: 0.22,
        clearcoat: 0.92,
        clearcoatRoughness: 0.12,
        envMapIntensity: 1.35,
      });
    } else {
      nextMat = origMat.clone();
      if (isAccent) {
        nextMat.color.copy(accentColor);
        nextMat.roughness = 0.2;
        nextMat.metalness = category === 'hover' ? 0.25 : 0.48;
        nextMat.envMapIntensity = 1.3;
        if (category === 'hover') {
          nextMat.emissive.copy(accentColor);
          nextMat.emissiveIntensity = 2.2;
        }
      } else if (isMetalHardware) {
        nextMat.metalness = Math.max(nextMat.metalness, 0.88);
        nextMat.roughness = Math.min(nextMat.roughness, 0.2);
        nextMat.envMapIntensity = 1.4;
      } else {
        if (isBoardDeck && topsheetTex) {
          nextMat.map = topsheetTex;
          nextMat.color.setHex(0xffffff);
        }
        nextMat.roughness = Math.min(nextMat.roughness, 0.34);
        nextMat.envMapIntensity = 1.2;
      }
    }

    // Procedural alpine snow-frost dusting on top decks, tips & tail edges (Alto / Ultra / Ultra 4K)
    const isTopDeck = enableFrostShader && !n.includes('binding');
    if (isTopDeck) {
      nextMat.onBeforeCompile = (shader) => {
        shader.vertexShader =
          'varying vec3 vGearLocalPos;\nvarying vec3 vGearObjNorm;\n' +
          shader.vertexShader.replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
             vGearLocalPos = position;
             vGearObjNorm = normalize(normal + vec3(1e-5));`
          );
        shader.fragmentShader =
          'varying vec3 vGearLocalPos;\nvarying vec3 vGearObjNorm;\n' +
          `float gearHash21(vec2 p) {
             p = fract(p * vec2(127.1, 311.7));
             p += dot(p, p + 34.12);
             return fract(p.x * p.y);
           }
           float gearNoise2(vec2 p) {
             vec2 i = floor(p);
             vec2 f = fract(p);
             vec2 u = f * f * (3.0 - 2.0 * f);
             return mix(
               mix(gearHash21(i), gearHash21(i + vec2(1.0, 0.0)), u.x),
               mix(gearHash21(i + vec2(0.0, 1.0)), gearHash21(i + vec2(1.0, 1.0)), u.x),
               u.y
             );
           }\n` +
          shader.fragmentShader
            .replace(
              '#include <color_fragment>',
              `#include <color_fragment>
               float topFace = smoothstep(0.45, 0.88, abs(vGearObjNorm.y));
               float edgeMask = smoothstep(0.036, 0.064, abs(vGearLocalPos.x));
               float tipZone = smoothstep(0.68, 0.85, abs(vGearLocalPos.z));
               float frostPat = gearNoise2(vGearLocalPos.xz * 95.0) * 0.6 + gearNoise2(vGearLocalPos.xz * 210.0) * 0.4;
               float edgeRim = step(0.036, abs(vGearLocalPos.x)) * edgeMask * smoothstep(0.72, 0.90, frostPat);
               float tipFrost = tipZone * (0.28 + 0.72 * frostPat) * 0.36;
               float frostMask = clamp(max(edgeRim * 0.28, tipFrost), 0.0, 0.38) * topFace;
               diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.97, 1.0), frostMask);`
            )
            .replace(
              '#include <roughnessmap_fragment>',
              `#include <roughnessmap_fragment>
               float rTop = smoothstep(0.45, 0.88, abs(vGearObjNorm.y));
               float rEdgeMask = smoothstep(0.036, 0.064, abs(vGearLocalPos.x));
               float rTipZone = smoothstep(0.68, 0.85, abs(vGearLocalPos.z));
               float rPat = gearNoise2(vGearLocalPos.xz * 95.0) * 0.6 + gearNoise2(vGearLocalPos.xz * 210.0) * 0.4;
               float rEdgeRim = step(0.036, abs(vGearLocalPos.x)) * rEdgeMask * smoothstep(0.72, 0.90, rPat);
               float rTipFrost = rTipZone * (0.28 + 0.72 * rPat) * 0.36;
               float rFrost = clamp(max(rEdgeRim * 0.28, rTipFrost), 0.0, 0.38) * rTop;
               roughnessFactor = mix(roughnessFactor, 0.86, rFrost);`
            );
      };
      nextMat.customProgramCacheKey = () =>
        `alpen-gear-frost-v4-${isBoardDeck && highResTopsheet ? 'phys' : 'std'}`;
    }

    mesh.material = nextMat;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  });
}

export class ModelLoader {
  private loader = new GLTFLoader();
  private rawCache = new Map<KnownModelName, Promise<THREE.Group | null>>();
  private normalizedCache = new Map<KnownModelName, Promise<THREE.Group>>();
  private fallbackCache = new Map<KnownModelName, THREE.Group>();
  private pinePartsCache: Promise<PineInstancingParts> | null = null;
  private chairliftPartsCache: Promise<ChairliftParts> | null = null;

  preloadAll(): void {
    const names = Object.keys(TARGET_DIMENSIONS) as KnownModelName[];
    for (const name of names) {
      void this.loadTemplate(name);
    }
  }

  private loadRawGltf(name: KnownModelName): Promise<THREE.Group | null> {
    const existing = this.rawCache.get(name);
    if (existing) return existing;

    const url = `./models/${name}`;
    const p = new Promise<THREE.Group | null>((resolve) => {
      this.loader.load(
        url,
        (gltf) => resolve(gltf.scene),
        undefined,
        () => resolve(null)
      );
    });
    this.rawCache.set(name, p);
    return p;
  }

  private loadTemplate(name: KnownModelName): Promise<THREE.Group> {
    const existing = this.normalizedCache.get(name);
    if (existing) return existing;

    const targetDim = TARGET_DIMENSIONS[name];
    const alignBottom = !EQUIPMENT_MODELS.has(name);

    const p = this.loadRawGltf(name).then((raw) => {
      if (!raw) {
        return normalizeGroup(createProceduralFallback(name), targetDim, alignBottom);
      }
      try {
        return normalizeGroup(raw.clone(true), targetDim, alignBottom);
      } catch {
        return normalizeGroup(createProceduralFallback(name), targetDim, alignBottom);
      }
    });

    this.normalizedCache.set(name, p);
    return p;
  }

  async getInstance(name: KnownModelName): Promise<THREE.Group> {
    const tpl = await this.loadTemplate(name);
    return tpl.clone(true);
  }

  getImmediateFallback(name: KnownModelName): THREE.Group {
    let tpl = this.fallbackCache.get(name);
    if (!tpl) {
      const alignBottom = !EQUIPMENT_MODELS.has(name);
      tpl = normalizeGroup(createProceduralFallback(name), TARGET_DIMENSIONS[name], alignBottom);
      this.fallbackCache.set(name, tpl);
    }
    return tpl.clone(true);
  }

  getPineInstancingParts(): Promise<PineInstancingParts> {
    if (!this.pinePartsCache) {
      this.pinePartsCache = Promise.resolve(getImmediatePineParts());
    }
    return this.pinePartsCache.then((parts) => ({
      trunkGeo: parts.trunkGeo.clone(),
      foliageGeo: parts.foliageGeo.clone(),
      snowGeo: parts.snowGeo.clone(),
    }));
  }

  getChairliftParts(): Promise<ChairliftParts> {
    if (this.chairliftPartsCache) return this.chairliftPartsCache;

    this.chairliftPartsCache = this.loadRawGltf('chairlift-tower.glb').then((raw) => {
      const targetHeight = TARGET_DIMENSIONS['chairlift-tower.glb'];
      if (!raw) {
        return this.createFallbackChairliftParts(targetHeight);
      }

      const root = raw.clone(true);
      root.updateMatrixWorld(true);

      const pylonMeshes: THREE.Mesh[] = [];
      const gondolaMeshes: THREE.Mesh[] = [];
      const cableMeshes: THREE.Mesh[] = [];

      root.traverse((obj) => {
        if (!(obj as THREE.Mesh).isMesh) return;
        const m = obj as THREE.Mesh;
        const n = m.name.toLowerCase();
        if (n.includes('cable')) {
          cableMeshes.push(m);
        } else if (n.includes('gondola')) {
          gondolaMeshes.push(m);
        } else {
          pylonMeshes.push(m);
        }
      });

      if (pylonMeshes.length === 0 || gondolaMeshes.length === 0) {
        return this.createFallbackChairliftParts(targetHeight);
      }

      // Compute raw bounds of pylon meshes only (plinth + pylon_steel)
      const pylonGroup = new THREE.Group();
      const pylonRawBox = new THREE.Box3();
      for (const m of pylonMeshes) {
        const bakedGeo = m.geometry.clone();
        bakedGeo.applyMatrix4(m.matrixWorld);
        const copyMesh = new THREE.Mesh(bakedGeo, (m.material as THREE.Material).clone());
        copyMesh.name = m.name;
        copyMesh.castShadow = true;
        copyMesh.receiveShadow = true;
        pylonGroup.add(copyMesh);
        pylonRawBox.expandByObject(copyMesh);
      }

      const rawHeight = Math.max(0.1, pylonRawBox.max.y - pylonRawBox.min.y);
      const scale = targetHeight / rawHeight;

      const pylonCenter = new THREE.Vector3();
      pylonRawBox.getCenter(pylonCenter);

      // Normalize pylonGroup so plinth base sits at y=0 and mast is centered at x=0, z=0
      const pylonTemplate = new THREE.Group();
      pylonGroup.scale.setScalar(scale);
      pylonGroup.position.set(
        -pylonCenter.x * scale,
        -pylonRawBox.min.y * scale,
        -pylonCenter.z * scale
      );
      pylonTemplate.add(pylonGroup);

      // Build instancing-ready baked geometries for plinth & galvanized steel
      pylonTemplate.updateMatrixWorld(true);
      const plinthGeos: THREE.BufferGeometry[] = [];
      const steelGeos: THREE.BufferGeometry[] = [];
      let pylonPlinthMat: THREE.Material = new THREE.MeshStandardMaterial({
        color: 0x64748b,
        roughness: 0.85,
      });
      let pylonSteelMat: THREE.Material = new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        metalness: 0.84,
        roughness: 0.32,
      });
      for (const child of pylonGroup.children) {
        if (!(child as THREE.Mesh).isMesh) continue;
        const m = child as THREE.Mesh;
        const baked = m.geometry.clone();
        baked.applyMatrix4(m.matrixWorld);
        if (m.name.toLowerCase().includes('plinth')) {
          plinthGeos.push(baked);
          pylonPlinthMat = m.material as THREE.Material;
        } else {
          steelGeos.push(baked);
          pylonSteelMat = m.material as THREE.Material;
        }
      }
      const pylonPlinthGeo =
        plinthGeos.length > 0 ? mergeSimpleParts(plinthGeos) : new THREE.BoxGeometry(1.1, 1.4, 1.1);
      const pylonSteelGeo =
        steelGeos.length > 0 ? mergeSimpleParts(steelGeos) : new THREE.CylinderGeometry(0.28, 0.44, targetHeight, 8);
      for (const g of [...plinthGeos, ...steelGeos]) g.dispose();

      // Measure cable attachment X & sheave height from raw cable meshes or pylon top
      let sheaveHeight = targetHeight * 0.99;
      let cableHalfSpanX = 2.45 * scale;
      if (cableMeshes.length > 0) {
        const cableBox = new THREE.Box3();
        for (const cm of cableMeshes) {
          const g = cm.geometry.clone();
          g.applyMatrix4(cm.matrixWorld);
          g.computeBoundingBox();
          if (g.boundingBox) cableBox.union(g.boundingBox);
          g.dispose();
        }
        if (!cableBox.isEmpty()) {
          const cableCenterY = (cableBox.min.y + cableBox.max.y) * 0.5;
          sheaveHeight = (cableCenterY - pylonRawBox.min.y) * scale;
          cableHalfSpanX = Math.max(2.0, ((cableBox.max.x - cableBox.min.x) * 0.5 - 0.03) * scale);
        }
      }

      // Extract & re-pivot gondola meshes so top hanger clamp sits cleanly at (0, 0, 0)
      const gondolaInner = new THREE.Group();
      const gondolaRawBox = new THREE.Box3();
      for (const gm of gondolaMeshes) {
        const bakedGeo = gm.geometry.clone();
        bakedGeo.applyMatrix4(gm.matrixWorld);
        let mat = (gm.material as THREE.Material).clone() as THREE.MeshStandardMaterial;
        if (gm.name.toLowerCase().includes('glass')) {
          mat = new THREE.MeshStandardMaterial({
            color: 0x162b42,
            metalness: 0.78,
            roughness: 0.1,
            transparent: true,
            opacity: 0.56,
            envMapIntensity: 1.3,
          });
        } else {
          mat.envMapIntensity = 1.25;
        }
        const copyMesh = new THREE.Mesh(bakedGeo, mat);
        copyMesh.name = gm.name;
        copyMesh.castShadow = false;
        copyMesh.receiveShadow = true;
        gondolaInner.add(copyMesh);
        gondolaRawBox.expandByObject(copyMesh);
      }

      // Center gondola on its cabin glass/body X & Z, and align top of hanger (max.y) to y = 0
      const glassMesh = gondolaInner.children.find((c) => c.name.toLowerCase().includes('glass'));
      const cabinBox = glassMesh ? new THREE.Box3().setFromObject(glassMesh) : gondolaRawBox;
      const cabinCenter = new THREE.Vector3();
      cabinBox.getCenter(cabinCenter);

      const gondolaTemplate = new THREE.Group();
      gondolaInner.scale.setScalar(scale);
      gondolaInner.position.set(
        -cabinCenter.x * scale,
        -gondolaRawBox.max.y * scale,
        -cabinCenter.z * scale
      );
      gondolaTemplate.add(gondolaInner);

      return {
        pylonTemplate,
        pylonPlinthGeo,
        pylonSteelGeo,
        pylonPlinthMat,
        pylonSteelMat,
        gondolaTemplate,
        sheaveHeight,
        cableHalfSpanX,
      };
    });

    return this.chairliftPartsCache;
  }

  private createFallbackChairliftParts(targetHeight: number): ChairliftParts {
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.3 });
    const plinthMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.86 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x1e3a5f,
      metalness: 0.78,
      roughness: 0.1,
      transparent: true,
      opacity: 0.54,
    });

    const pylonTemplate = new THREE.Group();
    const plinthGeo = new THREE.BoxGeometry(1.1, 1.4, 1.1);
    plinthGeo.translate(0, 0.7, 0);
    const mastGeo = new THREE.CylinderGeometry(0.28, 0.45, targetHeight, 10);
    mastGeo.translate(0, targetHeight * 0.5, 0);
    const armGeo = new THREE.BoxGeometry(6.8, 0.36, 0.42);
    armGeo.translate(0, targetHeight - 0.3, 0);
    const pylonSteelGeo = mergeSimpleParts([mastGeo, armGeo]);
    mastGeo.dispose();
    armGeo.dispose();

    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    const steelMesh = new THREE.Mesh(pylonSteelGeo, steelMat);
    pylonTemplate.add(plinth, steelMesh);

    const gondolaTemplate = new THREE.Group();
    const hanger = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.8, 8), steelMat);
    hanger.position.y = -1.4;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.9, 2.3), steelMat);
    cabin.position.y = -3.7;
    const glass = new THREE.Mesh(new THREE.BoxGeometry(2.06, 1.1, 1.9), glassMat);
    glass.position.y = -3.55;
    gondolaTemplate.add(hanger, cabin, glass);

    return {
      pylonTemplate,
      pylonPlinthGeo: plinthGeo.clone(),
      pylonSteelGeo: pylonSteelGeo.clone(),
      pylonPlinthMat: plinthMat,
      pylonSteelMat: steelMat,
      gondolaTemplate,
      sheaveHeight: targetHeight - 0.15,
      cableHalfSpanX: 3.3,
    };
  }
}

export const sharedModelLoader = new ModelLoader();
