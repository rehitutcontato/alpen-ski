import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { sharedModelLoader, tintEquipmentInstance } from '../engine/ModelLoader';
import { EquipmentItem } from '../types/game';

interface GearViewer3DProps {
  item: EquipmentItem;
  height?: number;
}

const FX_COLOR: Record<string, number> = {
  jets: 0xff8a2a,
  steam: 0xf8fafc,
  'hover-glow': 0x38d8ff,
  'saw-edges': 0xdde6f0,
  boosters: 0x4dff88,
};

function disposeModelMaterials(obj: THREE.Object3D): void {
  obj.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    const mat = mesh.material;
    if (Array.isArray(mat)) {
      for (const m of mat) m.dispose();
    } else if (mat) {
      mat.dispose();
    }
  });
}

/** Um único canvas WebGL (preview) — evita um contexto por card e suporta arraste 360°. */
export const GearViewer3D: React.FC<GearViewer3DProps> = ({ item, height = 270 }) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);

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
    renderer.domElement.style.touchAction = 'none';

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.05, 50);
    camera.position.set(0, 0.9, 2.45);
    camera.lookAt(0, 0, 0);

    scene.add(new THREE.HemisphereLight(0xd9eeff, 0x161b22, 1.85));
    const key = new THREE.DirectionalLight(0xffffff, 2.4);
    key.position.set(2.2, 3.4, 2.2);
    scene.add(key);
    const rim = new THREE.DirectionalLight(new THREE.Color(item.accentColor), 1.9);
    rim.position.set(-2.8, 1.2, -2.2);
    scene.add(rim);

    const pivot = new THREE.Group();
    scene.add(pivot);

    // Aro sutil de estúdio na base do equipamento
    const ringGeo = new THREE.RingGeometry(0.55, 0.585, 48);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(item.accentColor),
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
    });
    const studioRing = new THREE.Mesh(ringGeo, ringMat);
    studioRing.position.y = -0.18;
    pivot.add(studioRing);

    // Partículas de efeito (jatos / vapor / brilho / faíscas) — em glTF traseira = +Z
    let fxPoints: THREE.Points | null = null;
    let fxPos: Float32Array | null = null;
    const FX_N = 78;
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
          size: fxFx === 'jets' || fxFx === 'boosters' ? 0.055 : 0.045,
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      pivot.add(fxPoints);
    }

    let disposed = false;
    let model: THREE.Group | null = null;
    const attach = (m: THREE.Group) => {
      if (disposed) {
        disposeModelMaterials(m);
        return;
      }
      if (model) {
        pivot.remove(model);
        disposeModelMaterials(model);
      }
      tintEquipmentInstance(m, item, item.category, false, true, 4);
      model = m;

      const box = new THREE.Box3().setFromObject(m);
      const center = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());
      m.position.sub(center);
      m.rotation.x = 0;
      pivot.add(m);

      const maxDim = Math.max(size.x, size.y, size.z, 0.45);
      const ringScale = Math.max(0.32, Math.min(1.35, maxDim * 0.58));
      studioRing.scale.setScalar(ringScale);
      studioRing.position.y = -Math.max(0.12, size.y * 0.55 + 0.06);

      camera.position.set(0, maxDim * 0.54, maxDim * 1.52);
      camera.lookAt(0, 0, 0);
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

    const drag = {
      active: false,
      pointerId: -1,
      lastX: 0,
      lastY: 0,
      yaw: 0.65,
      pitch: -0.22,
    };

    const onPointerDown = (e: PointerEvent) => {
      drag.active = true;
      drag.pointerId = e.pointerId;
      drag.lastX = e.clientX;
      drag.lastY = e.clientY;
      setIsDragging(true);
      try {
        renderer.domElement.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!drag.active || drag.pointerId !== e.pointerId) return;
      const dx = e.clientX - drag.lastX;
      const dy = e.clientY - drag.lastY;
      drag.lastX = e.clientX;
      drag.lastY = e.clientY;
      drag.yaw += dx * 0.012;
      drag.pitch = THREE.MathUtils.clamp(drag.pitch + dy * 0.008, -0.85, 0.45);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (drag.pointerId !== e.pointerId) return;
      drag.active = false;
      drag.pointerId = -1;
      setIsDragging(false);
      try {
        if (renderer.domElement.hasPointerCapture(e.pointerId)) {
          renderer.domElement.releasePointerCapture(e.pointerId);
        }
      } catch {
        // ignore
      }
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('pointercancel', onPointerUp);

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    const clock = new THREE.Clock();
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;
      if (!drag.active && !reduce) {
        drag.yaw += dt * 0.58;
      }
      pivot.rotation.y = drag.yaw;
      pivot.rotation.x = drag.pitch;

      if (fxPoints && fxPos) {
        for (let i = 0; i < FX_N; i++) {
          const p = (t * 0.85 + fxSeed[i]) % 1;
          const a = fxSeed[i] * Math.PI * 2;
          let x = 0;
          let y = 0;
          let z = 0;
          switch (fxFx) {
            case 'jets':
              x = (i % 2 ? 0.085 : -0.085) + Math.cos(a) * 0.026 * p;
              y = 0.045 + Math.sin(a) * 0.022 * p;
              z = 0.76 + p * 0.85; // sai pelas turbinas traseiras (+Z)
              break;
            case 'steam':
              x = (i % 2 ? 0.07 : -0.07) + Math.cos(a) * 0.04 * p;
              y = -0.08 + p * 0.36;
              z = (fxSeed[(i + 11) % FX_N] - 0.5) * 0.34;
              break;
            case 'hover-glow':
              x = Math.cos(a) * 0.12 * (0.45 + fxSeed[(i + 7) % FX_N]);
              y = -0.07 - p * 0.05;
              z = (fxSeed[(i + 3) % FX_N] - 0.5) * 1.45;
              break;
            case 'saw-edges':
              x = i % 2 ? 0.175 : -0.175;
              y = 0.01 + p * 0.09;
              z = (fxSeed[(i + 5) % FX_N] - 0.5) * 1.25;
              break;
            case 'boosters':
              x = (i % 2 ? 0.08 : -0.08) + Math.cos(a) * 0.016 * p;
              y = 0.03 + Math.sin(a) * 0.015 * p;
              z = 0.26 + p * 0.42; // sai pelos propulsores traseiros (+Z)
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
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('pointercancel', onPointerUp);
      if (model) disposeModelMaterials(model);
      ringGeo.dispose();
      ringMat.dispose();
      if (fxPoints) {
        fxPoints.geometry.dispose();
        (fxPoints.material as THREE.Material).dispose();
      }
      renderer.dispose();
      if (dom.parentNode === host) host.removeChild(dom);
    };
  }, [item, height]);

  return (
    <div
      style={{
        position: 'relative',
        height,
        width: '100%',
        borderRadius: 4,
        background: `radial-gradient(circle at 50% 42%, ${item.accentColor}26, #0b0d0f 72%)`,
        border: '1px solid var(--border)',
        overflow: 'hidden',
        cursor: isDragging ? 'grabbing' : 'grab',
      }}
    >
      <div
        ref={hostRef}
        role="img"
        aria-label={`Visualização 3D interativa: ${item.name}`}
        style={{ width: '100%', height: '100%' }}
      />
      <span
        style={{
          position: 'absolute',
          left: 10,
          bottom: 8,
          fontSize: '0.68rem',
          color: 'var(--ink-muted)',
          background: 'rgba(11, 13, 15, 0.72)',
          border: '1px solid var(--border)',
          padding: '2px 7px',
          borderRadius: 3,
          pointerEvents: 'none',
        }}
      >
        Arraste para girar 360°
      </span>
    </div>
  );
};
