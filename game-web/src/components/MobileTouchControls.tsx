import React from 'react';
import { Maximize2, RotateCw } from 'lucide-react';
import { GrabType, InputState } from '../types/game';

interface MobileTouchControlsProps {
  visible: boolean;
  airborne: boolean;
  onInput: (partial: Partial<InputState>) => void;
  onToggleCamera: () => void;
}

export const PortraitRotateGuard: React.FC = () => {
  const requestLandscape = async () => {
    try {
      const el = document.documentElement;
      if (el.requestFullscreen && !document.fullscreenElement) {
        await el.requestFullscreen();
      }
      const orientation = screen.orientation as unknown as { lock?: (mode: string) => Promise<void> };
      if (orientation?.lock) {
        await orientation.lock('landscape');
      }
    } catch {
      // iOS Safari ignores orientation.lock; user rotates physically
    }
  };

  return (
    <div className="portrait-guard">
      <div
        className="alpen-panel"
        style={{
          padding: 24,
          maxWidth: 340,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 14,
        }}
      >
        <RotateCw size={40} color="#38bdf8" />
        <h2 style={{ margin: 0, fontSize: '1.2rem' }}>Gire para Modo Paisagem</h2>
        <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
          O cockpit do ALPEN foi calibrado para visão periférica horizontal ("deitado certinho"). Gire seu celular para continuar.
        </p>
        <button className="alpen-btn alpen-btn-primary" onClick={requestLandscape}>
          <Maximize2 size={15} />
          <span>Tela Cheia & Paisagem</span>
        </button>
      </div>
    </div>
  );
};

export const MobileTouchControls: React.FC<MobileTouchControlsProps> = React.memo(({
  visible,
  airborne,
  onInput,
  onToggleCamera,
}) => {
  const [padSteer, setPadSteer] = React.useState(0);
  const padPointerId = React.useRef<number | null>(null);
  const padRef = React.useRef<HTMLDivElement | null>(null);

  if (!visible) return null;

  const setGrab = (g: GrabType) => onInput({ grab: g });

  const updateSteerFromClientX = (clientX: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const rel = (clientX - (rect.left + rect.width * 0.5)) / Math.max(1, rect.width * 0.42);
    const val = Math.max(-1, Math.min(1, Number(rel.toFixed(2))));
    setPadSteer(val);
    onInput({ steer: val });
  };

  const releasePad = (e: React.PointerEvent<HTMLDivElement>) => {
    if (padPointerId.current === e.pointerId) {
      padPointerId.current = null;
      setPadSteer(0);
      onInput({ steer: 0 });
    }
  };

  return (
    <div className="touch-layer">
      {/* Left Thumb: Analog Carve Touch Pad + Push/Brake */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            className="touch-btn touch-btn-action"
            onPointerDown={() => onInput({ push: true })}
            onPointerUp={() => onInput({ push: false })}
            onPointerCancel={() => onInput({ push: false })}
            onPointerLeave={() => onInput({ push: false })}
          >
            IMPULSO
          </button>
          <button
            className="touch-btn touch-btn-action"
            style={{ borderColor: 'rgba(239,68,68,0.5)' }}
            onPointerDown={() => onInput({ brake: true })}
            onPointerUp={() => onInput({ brake: false })}
            onPointerCancel={() => onInput({ brake: false })}
            onPointerLeave={() => onInput({ brake: false })}
          >
            FREIO
          </button>
        </div>

        <div
          ref={padRef}
          className="carve-pad"
          aria-label="Controle analógico de curva"
          onPointerDown={(e) => {
            padPointerId.current = e.pointerId;
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // ignore capture error
            }
            updateSteerFromClientX(e.clientX);
          }}
          onPointerMove={(e) => {
            if (padPointerId.current === e.pointerId) {
              updateSteerFromClientX(e.clientX);
            }
          }}
          onPointerUp={releasePad}
          onPointerCancel={releasePad}
        >
          <span className="carve-pad-arrow">◀</span>
          <span className="carve-pad-label">CARVE</span>
          <span className="carve-pad-arrow">▶</span>
          <div
            className="carve-pad-thumb"
            style={{ transform: `translateX(${padSteer * 44}px)` }}
          />
        </div>
      </div>

      {/* Right Thumb: Ollie/Jump, Tuck, Manobra, Spin Q/E, Flip F/B, Grabs 1/2/3, Cam */}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            className="touch-btn touch-btn-mini"
            onClick={onToggleCamera}
          >
            CAM
          </button>
          <button
            className="touch-btn touch-btn-mini"
            style={{ width: 66, borderColor: 'rgba(245,158,11,0.55)', color: '#fde68a' }}
            onPointerDown={() => onInput({ spin: 1, grab: 'indy' })}
            onPointerUp={() => onInput({ spin: 0, grab: 'none' })}
            onPointerCancel={() => onInput({ spin: 0, grab: 'none' })}
            onPointerLeave={() => onInput({ spin: 0, grab: 'none' })}
          >
            MANOBRA
          </button>
          {airborne && (
            <>
              <button
                className="touch-btn touch-btn-mini"
                style={{ borderColor: 'rgba(56,189,248,0.65)', color: '#bae6fd' }}
                onPointerDown={() => onInput({ flip: 1 })}
                onPointerUp={() => onInput({ flip: 0 })}
                onPointerCancel={() => onInput({ flip: 0 })}
              >
                FLIP F
              </button>
              <button
                className="touch-btn touch-btn-mini"
                style={{ borderColor: 'rgba(56,189,248,0.65)', color: '#bae6fd' }}
                onPointerDown={() => onInput({ flip: -1 })}
                onPointerUp={() => onInput({ flip: 0 })}
                onPointerCancel={() => onInput({ flip: 0 })}
              >
                FLIP B
              </button>
              <button
                className="touch-btn touch-btn-mini"
                style={{ borderColor: 'rgba(245,158,11,0.55)' }}
                onPointerDown={() => setGrab('indy')}
                onPointerUp={() => setGrab('none')}
                onPointerCancel={() => setGrab('none')}
              >
                INDY
              </button>
              <button
                className="touch-btn touch-btn-mini"
                style={{ borderColor: 'rgba(245,158,11,0.55)' }}
                onPointerDown={() => setGrab('mute')}
                onPointerUp={() => setGrab('none')}
                onPointerCancel={() => setGrab('none')}
              >
                MUTE
              </button>
              <button
                className="touch-btn touch-btn-mini"
                style={{ borderColor: 'rgba(245,158,11,0.55)' }}
                onPointerDown={() => setGrab('method')}
                onPointerUp={() => setGrab('none')}
                onPointerCancel={() => setGrab('none')}
              >
                METH
              </button>
            </>
          )}
        </div>

        <div style={{ display: 'flex', gap: 6 }}>
          {airborne ? (
            <>
              <button
                className="touch-btn touch-btn-action"
                onPointerDown={() => onInput({ spin: 1 })}
                onPointerUp={() => onInput({ spin: 0 })}
                onPointerCancel={() => onInput({ spin: 0 })}
              >
                SPIN Q
              </button>
              <button
                className="touch-btn touch-btn-action"
                onPointerDown={() => onInput({ spin: -1 })}
                onPointerUp={() => onInput({ spin: 0 })}
                onPointerCancel={() => onInput({ spin: 0 })}
              >
                SPIN E
              </button>
            </>
          ) : (
            <button
              className="touch-btn touch-btn-action"
              onPointerDown={() => onInput({ tuck: true })}
              onPointerUp={() => onInput({ tuck: false })}
              onPointerCancel={() => onInput({ tuck: false })}
              onPointerLeave={() => onInput({ tuck: false })}
            >
              TUCK
            </button>
          )}

          <button
            className="touch-btn touch-btn-ollie"
            onPointerDown={() => onInput({ jumpPressed: true, jumpHeld: true })}
            onPointerUp={() => onInput({ jumpHeld: false })}
            onPointerCancel={() => onInput({ jumpHeld: false })}
          >
            OLLIE
          </button>
        </div>
      </div>
    </div>
  );
});
