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

export const MobileTouchControls: React.FC<MobileTouchControlsProps> = ({
  visible,
  airborne,
  onInput,
  onToggleCamera,
}) => {
  if (!visible) return null;

  const setGrab = (g: GrabType) => onInput({ grab: g });

  return (
    <div className="touch-layer">
      {/* Left Thumb: Carve Left/Right + Push/Brake */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            className="touch-btn"
            style={{ width: 64, height: 50, fontSize: '0.72rem' }}
            onPointerDown={() => onInput({ push: true })}
            onPointerUp={() => onInput({ push: false })}
            onPointerCancel={() => onInput({ push: false })}
            onPointerLeave={() => onInput({ push: false })}
          >
            IMPULSO
          </button>
          <button
            className="touch-btn"
            style={{ width: 64, height: 50, fontSize: '0.72rem', borderColor: 'rgba(239,68,68,0.5)' }}
            onPointerDown={() => onInput({ brake: true })}
            onPointerUp={() => onInput({ brake: false })}
            onPointerCancel={() => onInput({ brake: false })}
            onPointerLeave={() => onInput({ brake: false })}
          >
            FREIO
          </button>
        </div>

        <div style={{ display: 'flex', gap: 10 }}>
          <button
            className="touch-btn"
            style={{ width: 70, height: 68, fontSize: '1.15rem' }}
            onPointerDown={() => onInput({ steer: -1 })}
            onPointerUp={() => onInput({ steer: 0 })}
            onPointerCancel={() => onInput({ steer: 0 })}
            onPointerLeave={() => onInput({ steer: 0 })}
          >
            ◀
          </button>
          <button
            className="touch-btn"
            style={{ width: 70, height: 68, fontSize: '1.15rem' }}
            onPointerDown={() => onInput({ steer: 1 })}
            onPointerUp={() => onInput({ steer: 0 })}
            onPointerCancel={() => onInput({ steer: 0 })}
            onPointerLeave={() => onInput({ steer: 0 })}
          >
            ▶
          </button>
        </div>
      </div>

      {/* Right Thumb: Ollie/Jump, Tuck, Spin Q/E, Grabs 1/2/3, Cam */}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8 }}>
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            className="touch-btn"
            style={{ width: 48, height: 38, fontSize: '0.68rem' }}
            onClick={onToggleCamera}
          >
            CAM
          </button>
          {airborne && (
            <>
              <button
                className="touch-btn"
                style={{ width: 46, height: 38, fontSize: '0.68rem', borderColor: 'rgba(245,158,11,0.55)' }}
                onPointerDown={() => setGrab('indy')}
                onPointerUp={() => setGrab('none')}
                onPointerCancel={() => setGrab('none')}
              >
                INDY
              </button>
              <button
                className="touch-btn"
                style={{ width: 46, height: 38, fontSize: '0.68rem', borderColor: 'rgba(245,158,11,0.55)' }}
                onPointerDown={() => setGrab('mute')}
                onPointerUp={() => setGrab('none')}
                onPointerCancel={() => setGrab('none')}
              >
                MUTE
              </button>
              <button
                className="touch-btn"
                style={{ width: 48, height: 38, fontSize: '0.68rem', borderColor: 'rgba(245,158,11,0.55)' }}
                onPointerDown={() => setGrab('method')}
                onPointerUp={() => setGrab('none')}
                onPointerCancel={() => setGrab('none')}
              >
                METH
              </button>
            </>
          )}
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          {airborne ? (
            <>
              <button
                className="touch-btn"
                style={{ width: 62, height: 52, fontSize: '0.75rem' }}
                onPointerDown={() => onInput({ spin: 1 })}
                onPointerUp={() => onInput({ spin: 0 })}
                onPointerCancel={() => onInput({ spin: 0 })}
              >
                SPIN Q
              </button>
              <button
                className="touch-btn"
                style={{ width: 62, height: 52, fontSize: '0.75rem' }}
                onPointerDown={() => onInput({ spin: -1 })}
                onPointerUp={() => onInput({ spin: 0 })}
                onPointerCancel={() => onInput({ spin: 0 })}
              >
                SPIN E
              </button>
            </>
          ) : (
            <button
              className="touch-btn"
              style={{ width: 72, height: 56, fontSize: '0.74rem' }}
              onPointerDown={() => onInput({ tuck: true })}
              onPointerUp={() => onInput({ tuck: false })}
              onPointerCancel={() => onInput({ tuck: false })}
              onPointerLeave={() => onInput({ tuck: false })}
            >
              TUCK
            </button>
          )}

          <button
            className="touch-btn"
            style={{
              width: 78,
              height: 66,
              fontSize: '0.8rem',
              background: 'rgba(56, 189, 248, 0.25)',
              borderColor: 'rgba(56, 189, 248, 0.7)',
            }}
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
};
