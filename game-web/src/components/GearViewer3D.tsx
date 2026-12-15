import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { sharedModelLoader } from '../engine/ModelLoader';
import { EquipmentItem } from '../types/game';

interface GearViewer3DProps {
  item: EquipmentItem;
  height?: number;
}

const FX_COLOR: Record<string, number> = {
  jets: 0xff8a2a,
  steam: 0xffffff,
  'hover-glow': 0x38d8ff,
  'saw-edges': 0xdde6f0,
  boosters: 0x4dff88,
};

/** Um único canvas WebGL (preview) — evita um contexto por card. */
export const GearViewer3D: React.FC<GearViewer3DProps> = ({ item, height = 260 }) => {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    host.appendChild(renderer.domElement);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
    camera.position.set(0, 1.0, 3.1);
    camera.lookAt(0, 0, 0);

    scene.add(new THREE.HemisphereLight(0xcfe8ff, 0x1a1f26, 1.5));
    const key = new THREE.DirectionalLight(0xffffff, 2.4);
    key.position.set(2, 3, 2);
    scene.add(key);
    const rim = new THREE.DirectionalLight(new THREE.Color(item.accentColor), 1.6);
    rim.position.set(-3, 1, -2);
    scene.add(rim);

    const pivot = new THREE.Group();
    scene.add(pivot);

    // Partículas de efeito (jatos / vapor / brilho)
    let fxPoints: THREE.Points | null = null;
    let fxPos: Float32Array | null = null;
    const FX_N = 70;
    const fxSeed: number[] = [];
    const fxFx = item.visualFx ?? 'none';
    if (fxFx !== 'none') {
      fxPos = new Float32Array(FX_N * 3);
      for (let i = 0; i < FX_N; i++) fxSeed.push(Math.random());
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(fxPos, 3));
      fxPoints = new THREE.Points(
        g,
        new THREE.PointsMaterial({
          color: FX_COLOR[fxFx] ?? 0xffffff,
          size: 0.05,
          transparent: true,
          opacity: 0.8,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      pivot.add(fxPoints);
    }

    let disposed = false;
    let model: THREE.Group | null = null;
    const attach = (m: THREE.Group) => {
      if (disposed) return;
      if (model) pivot.remove(model);
      model = m;
      const box = new THREE.Box3().setFromObject(m);
      const c = box.getCenter(new THREE.Vector3());
      m.position.sub(c);
      m.rotation.x = 0;
      // Equipamentos são modelados deitados: levanta levemente para mostrar o topo.
      pivot.add(m);
    };
    attach(sharedModelLoader.getImmediateFallback(item.modelFile));
    void sharedModelLoader.getInstance(item.modelFile).then(attach);

    const resize = () => {
      const w = host.clientWidth || 300;
      const h = host.clientHeight || height;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(host);

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    const clock = new THREE.Clock();
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const t = clock.getElapsedTime();
      pivot.rotation.y = reduce ? 0.6 : t * 0.6;
      pivot.rotation.x = -0.25;
      if (fxPoints && fxPos) {
        for (let i = 0; i < FX_N; i++) {
          const p = (t * 0.7 + fxSeed[i]) % 1;
          const a = fxSeed[i] * Math.PI * 2;
          let x = 0;
          let y = 0;
          let z = 0;
          switch (fxFx) {
            case 'jets':
              x = (i % 2 ? 0.1 : -0.1) + Math.cos(a) * 0.03 * p;
              y = 0.12;
              z = -0.8 - p * 0.9; // sai pela traseira
              break;
            case 'steam':
              x = (i % 2 ? 0.07 : -0.07) + Math.cos(a) * 0.08 * p;
              y = 0.05 + p * 0.5;
              z = Math.sin(a) * 0.12;
              break;
            case 'hover-glow':
              x = Math.cos(a) * 0.13 * (0.5 + fxSeed[(i + 7) % FX_N]);
              y = -0.1 - p * 0.05;
              z = (fxSeed[(i + 3) % FX_N] - 0.5) * 1.6;
              break;
            case 'saw-edges':
              x = (i % 2 ? 0.17 : -0.17);
              y = 0.03 + p * 0.1;
              z = (fxSeed[(i + 5) % FX_N] - 0.5) * 1.4;
              break;
            case 'boosters':
              x = (i % 2 ? 0.08 : -0.08);
              y = 0.14;
              z = -0.3 - p * 0.5;
              break;
          }
          fxPos[i * 3] = x;
          fxPos[i * 3 + 1] = y;
          fxPos[i * 3 + 2] = z;
        }
        (fxPoints.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      }
      renderer.render(scene, camera);
    };
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === host) host.removeChild(renderer.domElement);
    };
  }, [item.id, item.modelFile, item.visualFx, item.accentColor, height]);

  return (
    <div
      ref={hostRef}
      role="img"
      aria-label={`Visualização 3D: ${item.name}`}
      style={{
        height,
        width: '100%',
        borderRadius: 4,
        background: `radial-gradient(circle at 50% 40%, ${item.accentColor}22, #0b0d0f 70%)`,
        border: '1px solid var(--border)',
      }}
    />
  );
};
