import { useEffect, useRef } from 'react';

interface VelocityTunnelCanvasProps {
  velocityNorm: number;
  progress: number;
  reducedMotion: boolean;
}

interface SnowParticle {
  angle: number;
  radius: number;
  speed: number;
  size: number;
  alpha: number;
}

export function VelocityTunnelCanvas({
  velocityNorm,
  progress,
  reducedMotion,
}: VelocityTunnelCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({ velocityNorm, progress, reducedMotion });
  propsRef.current = { velocityNorm, progress, reducedMotion };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || reducedMotion) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const particles: SnowParticle[] = Array.from({ length: 68 }, () => ({
      angle: Math.random() * Math.PI * 2,
      radius: 0.34 + Math.random() * 0.66,
      speed: 0.004 + Math.random() * 0.011,
      size: 0.8 + Math.random() * 1.8,
      alpha: 0.2 + Math.random() * 0.55,
    }));

    let width = 0;
    let height = 0;
    let rafId = 0;

    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const draw = () => {
      const { velocityNorm: vel, progress: prog, reducedMotion: reduced } =
        propsRef.current;
      if (reduced) {
        ctx.clearRect(0, 0, width, height);
        return;
      }

      ctx.clearRect(0, 0, width, height);

      const cx = width * 0.5;
      const cy = height * 0.48;
      const maxDim = Math.hypot(cx, cy);
      const speedBoost = 1 + vel * 9.5 + prog * 1.4;

      for (const p of particles) {
        p.radius += p.speed * speedBoost * 0.45;
        if (p.radius > 1.06) {
          p.radius = 0.28 + Math.random() * 0.14;
          p.angle = Math.random() * Math.PI * 2;
        }

        // Keep center corridor clean; intensify optic-flow streaks near viewport edges
        const edgeWeight = Math.max(0, (p.radius - 0.32) / 0.7);
        if (edgeWeight <= 0) continue;

        const r1 = p.radius * maxDim;
        const streakLen = (6 + vel * 64 + prog * 10) * edgeWeight;
        const r0 = Math.max(0.28 * maxDim, r1 - streakLen);

        const cos = Math.cos(p.angle);
        const sin = Math.sin(p.angle);

        ctx.beginPath();
        ctx.moveTo(cx + cos * r0, cy + sin * r0);
        ctx.lineTo(cx + cos * r1, cy + sin * r1);
        ctx.strokeStyle =
          prog > 0.65
            ? `rgba(140, 224, 255, ${(p.alpha * edgeWeight * (0.45 + vel * 0.8)).toFixed(3)})`
            : `rgba(236, 244, 255, ${(p.alpha * edgeWeight * (0.35 + vel * 0.85)).toFixed(3)})`;
        ctx.lineWidth = p.size;
        ctx.lineCap = 'round';
        ctx.stroke();
      }

      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      className="velocity-tunnel-canvas"
      aria-hidden="true"
    />
  );
}
