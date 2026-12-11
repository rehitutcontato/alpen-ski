import { useEffect, useRef, useState } from 'react';

export interface MountainTelemetry {
  progress: number;
  velocityNorm: number;
  altitudeMeters: number;
  speedKmh: number;
  slopeDegrees: number;
  zoneTitle: string;
  zoneSub: string;
  reducedMotion: boolean;
}

const START_ALT = 3842;
const END_ALT = 1420;
const MIN_GRADE = 18;
const MAX_GRADE = 34;
const MAX_SPEED = 148;

function getZoneMeta(progress: number): { title: string; sub: string } {
  if (progress < 0.34) {
    return { title: 'CUME GLACIAL', sub: 'Sector 01 · Dia Alpino' };
  }
  if (progress < 0.68) {
    return { title: 'VALE DOURADO', sub: 'Sector 02 · Entardecer' };
  }
  return { title: 'DESFILADEIRO NOTURNO', sub: 'Sector 03 · Headlamp' };
}

export function useMountainScroll(): MountainTelemetry {
  const [telemetry, setTelemetry] = useState<MountainTelemetry>(() => ({
    progress: 0,
    velocityNorm: 0,
    altitudeMeters: START_ALT,
    speedKmh: 0,
    slopeDegrees: MIN_GRADE,
    zoneTitle: 'CUME GLACIAL',
    zoneSub: 'Sector 01 · Dia Alpino',
    reducedMotion: false,
  }));

  const stateRef = useRef({
    lastY: 0,
    smoothedVel: 0,
    rafId: 0,
    reducedMotion: false,
  });

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    stateRef.current.reducedMotion = mediaQuery.matches;
    stateRef.current.lastY = window.scrollY;

    const handleMotionChange = () => {
      stateRef.current.reducedMotion = mediaQuery.matches;
    };
    mediaQuery.addEventListener('change', handleMotionChange);

    // IntersectionObserver fallback for scroll-reveal cards
    const revealNodes = Array.from(document.querySelectorAll('.scroll-reveal'));
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
          }
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' },
    );
    for (const node of revealNodes) {
      observer.observe(node);
    }

    let lastTimestamp = performance.now();

    const tick = (now: number) => {
      const dt = Math.max(8, now - lastTimestamp);
      lastTimestamp = now;

      const docEl = document.documentElement;
      const maxScroll = Math.max(1, docEl.scrollHeight - window.innerHeight);
      const currentY = window.scrollY;
      const rawProgress = Math.min(1, Math.max(0, currentY / maxScroll));

      const deltaY = Math.abs(currentY - stateRef.current.lastY);
      stateRef.current.lastY = currentY;

      const instVel = stateRef.current.reducedMotion
        ? 0
        : Math.min(1, (deltaY / dt) * 0.42);
      stateRef.current.smoothedVel =
        stateRef.current.smoothedVel * 0.84 + instVel * 0.16;

      const vel = stateRef.current.smoothedVel < 0.004 ? 0 : stateRef.current.smoothedVel;

      // Update CSS custom properties for fallback & velocity-reactive accents
      docEl.style.setProperty('--scroll-p', rawProgress.toFixed(4));
      docEl.style.setProperty('--scroll-vel', vel.toFixed(4));

      const altitudeMeters = Math.round(
        START_ALT - rawProgress * (START_ALT - END_ALT),
      );
      const slopeDegrees = Math.round(
        MIN_GRADE + rawProgress * (MAX_GRADE - MIN_GRADE),
      );

      // Speed starts at 0 KM/H at summit, ramps along descent + active scroll impulse up to 148 KM/H
      const baseDescentSpeed =
        rawProgress <= 0.01 ? 0 : Math.pow(rawProgress, 0.72) * 116;
      const dynamicBoost = vel * 46;
      const speedKmh = Math.min(
        MAX_SPEED,
        Math.round(baseDescentSpeed + dynamicBoost),
      );

      const zone = getZoneMeta(rawProgress);

      setTelemetry((prev) => {
        if (
          Math.abs(prev.progress - rawProgress) < 0.002 &&
          Math.abs(prev.velocityNorm - vel) < 0.008 &&
          prev.altitudeMeters === altitudeMeters &&
          prev.speedKmh === speedKmh &&
          prev.slopeDegrees === slopeDegrees &&
          prev.reducedMotion === stateRef.current.reducedMotion
        ) {
          return prev;
        }
        return {
          progress: rawProgress,
          velocityNorm: vel,
          altitudeMeters,
          speedKmh,
          slopeDegrees,
          zoneTitle: zone.title,
          zoneSub: zone.sub,
          reducedMotion: stateRef.current.reducedMotion,
        };
      });

      stateRef.current.rafId = window.requestAnimationFrame(tick);
    };

    stateRef.current.rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(stateRef.current.rafId);
      mediaQuery.removeEventListener('change', handleMotionChange);
      observer.disconnect();
    };
  }, []);

  return telemetry;
}
