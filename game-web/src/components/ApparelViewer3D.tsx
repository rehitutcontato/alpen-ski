import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { ApparelItem } from '../types/game';

interface ApparelViewer3DProps {
  suit: ApparelItem;
  height?: number;
}

/** Visualizador 3D interativo de trajes alpinos (manequim estilizado, canvas WebGL único). */
export const ApparelViewer3D: React.FC<ApparelViewer3DProps> = ({ suit, height = 280 }) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    host.appendChild(renderer.domElement);
    const dom = renderer.domElement;
    dom.style.width = '100%';
    dom.style.height = '100%';
    dom.style.display = 'block';
    dom.style.touchAction = 'none';

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 40);
    camera.position.set(0, 1.05, 3.05);
    camera.lookAt(0, 0.88, 0);

    scene.add(new THREE.HemisphereLight(0xd9eeff, 0x161b22, 1.9));
    const key = new THREE.DirectionalLight(0xffffff, 2.3);
    key.position.set(2.4, 3.6, 2.8);
    scene.add(key);
    const rim = new THREE.DirectionalLight(new THREE.Color(suit.accentColor), 1.85);
    rim.position.set(-2.6, 1.5, -2.2);
    scene.add(rim);

    const pivot = new THREE.Group();
    scene.add(pivot);

    const primaryMat = new THREE.MeshStandardMaterial({
      color: suit.primaryColor,
      roughness: 0.56,
      metalness: 0.12,
    });
    const secondaryMat = new THREE.MeshStandardMaterial({
      color: suit.secondaryColor,
      roughness: 0.52,
      metalness: 0.16,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: suit.accentColor,
      roughness: 0.3,
      metalness: 0.38,
      emissive: new THREE.Color(suit.accentColor),
      emissiveIntensity: 0.16,
    });
    const helmetMat = new THREE.MeshStandardMaterial({
      color: 0x14181e,
      roughness: 0.28,
      metalness: 0.42,
    });
    const visorMat = new THREE.MeshStandardMaterial({
      color: suit.accentColor,
      roughness: 0.08,
      metalness: 0.9,
      emissive: new THREE.Color(suit.accentColor),
      emissiveIntensity: 0.22,
    });
    const bootMat = new THREE.MeshStandardMaterial({
      color: 0x11151b,
      roughness: 0.42,
      metalness: 0.32,
    });

    const mannequin = new THREE.Group();

    // Pedestal discreto
    const baseDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.5, 0.04, 36), bootMat);
    baseDisc.position.y = 0.02;
    const baseRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.48, 0.012, 10, 48),
      accentMat
    );
    baseRing.rotation.x = Math.PI / 2;
    baseRing.position.y = 0.042;
    mannequin.add(baseDisc, baseRing);

    // Botas e pernas (calça técnica)
    for (const side of [-1, 1] as const) {
      const lx = side * 0.135;
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.16, 0.26), bootMat);
      boot.position.set(lx, 0.12, 0.03);
      const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.024, 0.06), accentMat);
      buckle.position.set(lx, 0.17, 0.04);

      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.074, 0.62, 6, 12), secondaryMat);
      leg.position.set(lx, 0.53, 0);
      const kneePad = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.045), primaryMat);
      kneePad.position.set(lx, 0.52, 0.068);
      const sideStripe = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.58, 0.04), accentMat);
      sideStripe.position.set(lx + side * 0.072, 0.54, 0);

      mannequin.add(boot, buckle, leg, kneePad, sideStripe);
    }

    // Quadril e jaqueta técnica
    const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.2), secondaryMat);
    pelvis.position.set(0, 0.88, 0);
    const jacket = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.36, 8, 14), primaryMat);
    jacket.scale.set(1.16, 1.0, 0.72);
    jacket.position.set(0, 1.15, 0);

    const chestBand = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.065, 0.268), secondaryMat);
    chestBand.position.set(0, 1.24, 0);
    const chestAccent = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.018, 0.274), accentMat);
    chestAccent.position.set(0, 1.2, 0);
    const zipper = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.44, 0.025), accentMat);
    zipper.position.set(0, 1.13, 0.13);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.115, 0.1, 16), secondaryMat);
    collar.position.set(0, 1.43, 0);

    mannequin.add(pelvis, jacket, chestBand, chestAccent, zipper, collar);

    // Braços e luvas
    for (const side of [-1, 1] as const) {
      const armGroup = new THREE.Group();
      armGroup.position.set(side * 0.24, 1.32, 0);
      armGroup.rotation.z = side * 0.2;
      armGroup.rotation.x = -0.14;

      const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), secondaryMat);
      const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.38, 6, 10), primaryMat);
      sleeve.position.y = -0.22;
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.052, 0.04, 12), accentMat);
      cuff.position.y = -0.43;
      const glove = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.11, 0.09), bootMat);
      glove.position.set(0, -0.49, 0.015);

      armGroup.add(shoulder, sleeve, cuff, glove);
      mannequin.add(armGroup);
    }

    // Capacete e viseira espelhada
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.145, 20, 16), helmetMat);
    helmet.position.set(0, 1.59, -0.01);
    const helmetStripe = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.24, 0.26), accentMat);
    helmetStripe.position.set(0, 1.62, -0.01);
    const goggleStrap = new THREE.Mesh(new THREE.CylinderGeometry(0.149, 0.149, 0.045, 20), accentMat);
    goggleStrap.position.set(0, 1.58, -0.01);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.076, 0.12), visorMat);
    visor.position.set(0, 1.58, 0.09);

    mannequin.add(helmet, helmetStripe, goggleStrap, visor);
    pivot.add(mannequin);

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
      yaw: 0.42,
      pitch: 0.04,
    };

    const onPointerDown = (e: PointerEvent) => {
      drag.active = true;
      drag.pointerId = e.pointerId;
      drag.lastX = e.clientX;
      drag.lastY = e.clientY;
      setIsDragging(true);
      try {
        dom.setPointerCapture(e.pointerId);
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
      drag.pitch = THREE.MathUtils.clamp(drag.pitch + dy * 0.006, -0.35, 0.4);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (drag.pointerId !== e.pointerId) return;
      drag.active = false;
      drag.pointerId = -1;
      setIsDragging(false);
      try {
        if (dom.hasPointerCapture(e.pointerId)) {
          dom.releasePointerCapture(e.pointerId);
        }
      } catch {
        // ignore
      }
    };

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
      if (!drag.active && !reduce) {
        drag.yaw += dt * 0.55;
      }
      pivot.rotation.y = drag.yaw;
      pivot.rotation.x = drag.pitch;
      renderer.render(scene, camera);
    };
    tick();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('pointercancel', onPointerUp);
      mannequin.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
      });
      primaryMat.dispose();
      secondaryMat.dispose();
      accentMat.dispose();
      helmetMat.dispose();
      visorMat.dispose();
      bootMat.dispose();
      renderer.dispose();
      if (dom.parentNode === host) host.removeChild(dom);
    };
  }, [suit, height]);

  return (
    <div
      style={{
        position: 'relative',
        height,
        width: '100%',
        borderRadius: 4,
        background: `radial-gradient(circle at 50% 42%, ${suit.primaryColor}33, #0b0d0f 74%)`,
        border: '1px solid var(--border)',
        overflow: 'hidden',
        cursor: isDragging ? 'grabbing' : 'grab',
      }}
    >
      <div
        ref={hostRef}
        role="img"
        aria-label={`Visualização 3D do traje: ${suit.name}`}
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
