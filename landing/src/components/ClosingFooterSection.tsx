import { useEffect, useRef } from 'react';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { OrnateClosingFrame } from './AlpenOrnaments';

interface ClosingFooterSectionProps {
  onOpenDownload: () => void;
}

function AlpenSculptedWordmark() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let lightX = 0.42;
    let targetX = 0.42;
    let rafId = 0;

    const draw = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(320, Math.round(rect.width * dpr));
      const h = Math.max(120, Math.round(rect.height * dpr));

      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }

      ctx.clearRect(0, 0, w, h);

      const fontSize = Math.min(w * 0.255, h * 1.18);
      ctx.font = `400 ${fontSize}px "Faculty Glyphic", Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';

      const cx = w * 0.5;
      const baseLineY = h * 0.985;

      // Subtle dark obsidian extrusion depth
      const depthSteps = Math.max(4, Math.round(7 * dpr));
      for (let i = depthSteps; i >= 1; i--) {
        ctx.fillStyle = `rgb(${12 + i}, ${12 + i}, ${13 + i})`;
        ctx.fillText('ALPEN', cx, baseLineY - i * 0.85);
      }

      // Specular metallic gradient across the sculpted letterforms
      const lx = w * lightX;
      const grad = ctx.createLinearGradient(lx - w * 0.34, 0, lx + w * 0.34, h);
      grad.addColorStop(0, '#191919');
      grad.addColorStop(0.32, '#28292b');
      grad.addColorStop(0.5, '#46494e');
      grad.addColorStop(0.68, '#252628');
      grad.addColorStop(1, '#161616');

      ctx.fillStyle = grad;
      ctx.fillText('ALPEN', cx, baseLineY - depthSteps * 0.85);

      // Hairline metallic rim highlight on top bevel
      ctx.lineWidth = Math.max(1, 1.15 * dpr);
      const strokeGrad = ctx.createLinearGradient(
        lx - w * 0.28,
        0,
        lx + w * 0.28,
        0,
      );
      strokeGrad.addColorStop(0, 'rgba(255,255,255,0.04)');
      strokeGrad.addColorStop(0.5, 'rgba(220,234,246,0.28)');
      strokeGrad.addColorStop(1, 'rgba(255,255,255,0.04)');
      ctx.strokeStyle = strokeGrad;
      ctx.strokeText('ALPEN', cx, baseLineY - depthSteps * 0.85);
    };

    const tick = () => {
      lightX += (targetX - lightX) * 0.08;
      draw();
      if (!reducedMotion && Math.abs(targetX - lightX) > 0.002) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        rafId = 0;
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (reducedMotion) return;
      const rect = canvas.getBoundingClientRect();
      targetX = Math.min(1, Math.max(0, (e.clientX - rect.left) / Math.max(1, rect.width)));
      if (!rafId) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const onResize = () => draw();

    if (document.fonts && document.fonts.ready) {
      void document.fonts.ready.then(() => draw());
    }
    draw();

    canvas.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  return (
    <div className="mt-16 w-full overflow-hidden border-t border-[#1e1e1e] pt-6">
      <canvas
        ref={canvasRef}
        aria-label="ALPEN"
        className="block h-[110px] w-full sm:h-[175px] md:h-[225px]"
      />
    </div>
  );
}

export function ClosingFooterSection({
  onOpenDownload,
}: ClosingFooterSectionProps) {
  return (
    <>
      <section className="chapter-section pb-20">
        <div className="alpen-shell">
          <OrnateClosingFrame>
            <h2
              className="mx-auto my-0 max-w-[14ch] text-[clamp(2.4rem,5vw,4.25rem)] font-normal leading-[1.02] tracking-[-0.036em] text-[var(--ink)]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Entre na linha de queda
            </h2>
            <p className="mx-auto mt-5 mb-0 max-w-[44ch] text-[var(--text-body)] text-[var(--ink-muted)]">
              Comece grátis no navegador agora mesmo ou baixe o executável
              portátil para Windows sem criar conta.
            </p>
            <div className="mt-8 flex flex-col items-center gap-4">
              <a href="/play/" className="btn-pearl">
                Jogar no navegador
                <ArrowRight size={16} aria-hidden="true" />
              </a>
              <button
                type="button"
                onClick={onOpenDownload}
                className="quiet-link"
              >
                Ou baixar pacote Windows (.exe)
              </button>
            </div>
          </OrnateClosingFrame>
        </div>
      </section>

      <footer className="border-t border-[var(--border)] bg-[#101010] pt-16">
        <div className="alpen-shell">
          <div className="grid grid-cols-1 gap-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
            <div>
              <a href="#topo" className="brand-lockup">
                <img
                  src="./images/alpen-logo-mark.png"
                  alt="ALPEN"
                  className="brand-lockup__mark"
                  width={26}
                  height={26}
                />
                <span className="brand-lockup__word">ALPEN</span>
              </a>

              <div className="mt-5">
                <a
                  href="/play/"
                  className="quiet-link font-medium text-[var(--ink)]"
                >
                  Iniciar descida agora
                  <ArrowUpRight size={15} aria-hidden="true" />
                </a>
              </div>

              <p className="mt-4 mb-0 text-[var(--text-sm)] text-[var(--ink-dim)]">
                © Parvus Originals 2026
              </p>
            </div>

            <div>
              <div className="mb-4 text-[var(--text-sm)] font-semibold text-[var(--ink)]">
                Simulador
              </div>
              <ul className="m-0 flex list-none flex-col gap-2.5 p-0 text-[var(--text-sm)]">
                <li>
                  <a href="#experiencia" className="quiet-link">
                    Atmosferas
                  </a>
                </li>
                <li>
                  <a href="#fisica" className="quiet-link">
                    Física e áudio
                  </a>
                </li>
                <li>
                  <a href="#montanha" className="quiet-link">
                    Biomas da montanha
                  </a>
                </li>
                <li>
                  <a href="#arsenal" className="quiet-link">
                    Arsenal por honra
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <div className="mb-4 text-[var(--text-sm)] font-semibold text-[var(--ink)]">
                Modos e trilha
              </div>
              <ul className="m-0 flex list-none flex-col gap-2.5 p-0 text-[var(--text-sm)]">
                <li>
                  <a href="#modos" className="quiet-link">
                    Ski Academy
                  </a>
                </li>
                <li>
                  <a href="#modos" className="quiet-link">
                    Competição PeerJS
                  </a>
                </li>
                <li>
                  <a href="#modos" className="quiet-link">
                    Free Mode infinito
                  </a>
                </li>
                <li>
                  <a href="#modos" className="quiet-link">
                    Spotify House Deck
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <div className="mb-4 text-[var(--text-sm)] font-semibold text-[var(--ink)]">
                Plataformas
              </div>
              <ul className="m-0 flex list-none flex-col gap-2.5 p-0 text-[var(--text-sm)]">
                <li>
                  <a href="/play/" className="quiet-link">
                    Jogar no navegador
                  </a>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={onOpenDownload}
                    className="quiet-link"
                  >
                    Windows portátil (.exe)
                  </button>
                </li>
                <li>
                  <a href="#topo" className="quiet-link">
                    Voltar ao topo
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <AlpenSculptedWordmark />
      </footer>
    </>
  );
}
