import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  RotateCcw,
  RotateCw,
  Zap,
} from 'lucide-react';
import { GrabType, InputState } from '../types/game';
import {
  enterNativeFullscreen,
  PlatformInfo,
  tryLockLandscape,
} from '../utils/iosPlatform';

interface PortraitRotateGuardProps {
  active: boolean;
  platform: PlatformInfo;
  onOpenIosFullscreenGuide: () => void;
  onDismissPortrait: () => void;
}

export const PortraitRotateGuard: React.FC<PortraitRotateGuardProps> = ({
  active,
  platform,
  onOpenIosFullscreenGuide,
  onDismissPortrait,
}) => {
  if (!active) return null;

  const requestLandscape = async () => {
    await enterNativeFullscreen(document.documentElement);
    await tryLockLandscape();
  };

  return (
    <div className="portrait-guard is-active" role="dialog" aria-label="Orientação recomendada">
      <div
        className="alpen-panel"
        style={{
          padding: 24,
          maxWidth: 350,
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          gap: 12,
        }}
      >
        <RotateCw size={34} color="var(--accent-ice)" aria-hidden="true" />
        <h2 className="display-title" style={{ fontSize: '1.28rem' }}>
          {platform.isIPhone ? 'Gire o iPhone para paisagem' : 'Gire para modo paisagem'}
        </h2>
        <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--ink-muted)', lineHeight: 1.5 }}>
          {platform.isIPhone
            ? 'Para enxergar mais pista lateral e alcançar com conforto o pad CARVE e os botões de salto, gire o aparelho na horizontal.'
            : 'Os controles ergonômicos e o campo visual em primeira pessoa rendem melhor com o aparelho na horizontal.'}
        </p>

        {platform.supportsNativeFullscreen ? (
          <>
            <button
              type="button"
              className="alpen-btn alpen-btn-primary"
              style={{ width: '100%', minHeight: 44 }}
              onClick={requestLandscape}
            >
              <Maximize2 size={15} aria-hidden="true" />
              <span>Tela cheia e paisagem</span>
            </button>
            <button
              type="button"
              className="alpen-btn"
              style={{ width: '100%', minHeight: 42 }}
              onClick={onDismissPortrait}
            >
              Continuar em retrato
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              className="alpen-btn alpen-btn-primary"
              style={{ width: '100%', minHeight: 44 }}
              onClick={onDismissPortrait}
            >
              Continuar em retrato
            </button>
            {platform.isIOS && !platform.isStandalone && (
              <button
                type="button"
                className="alpen-btn"
                style={{ width: '100%', minHeight: 42 }}
                onClick={onOpenIosFullscreenGuide}
              >
                <Maximize2 size={15} aria-hidden="true" />
                <span>Tela cheia sem barras (iOS)</span>
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
};

interface TouchHoldButtonProps {
  className: string;
  ariaLabel: string;
  onPress: () => void;
  onRelease: () => void;
  children: React.ReactNode;
}

const TouchHoldButton: React.FC<TouchHoldButtonProps> = ({
  className,
  ariaLabel,
  onPress,
  onRelease,
  children,
}) => {
  const [pressed, setPressed] = useState(false);
  const pointerIdRef = useRef<number | null>(null);
  const onReleaseRef = useRef(onRelease);
  onReleaseRef.current = onRelease;

  useEffect(() => {
    return () => {
      if (pointerIdRef.current !== null) {
        pointerIdRef.current = null;
        onReleaseRef.current();
      }
    };
  }, []);

  const endPress = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    pointerIdRef.current = null;
    setPressed(false);
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore release failure
    }
    onRelease();
  };

  return (
    <button
      type="button"
      className={`touch-btn ${className} ${pressed ? 'is-pressed' : ''}`}
      aria-label={ariaLabel}
      onContextMenu={(e) => e.preventDefault()}
      onDragStart={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        e.preventDefault();
        if (pointerIdRef.current !== null) return;
        pointerIdRef.current = e.pointerId;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // ignore capture failure on synthetic pointers
        }
        setPressed(true);
        try {
          navigator.vibrate?.(6);
        } catch {
          // ignore
        }
        onPress();
      }}
      onPointerUp={endPress}
      onPointerCancel={endPress}
      onLostPointerCapture={endPress}
    >
      {children}
    </button>
  );
};

interface MobileTouchControlsProps {
  visible: boolean;
  airborne: boolean;
  grinding: boolean;
  hasActiveAbility?: boolean;
  abilityLabel?: string;
  abilityActive?: boolean;
  abilityOverheated?: boolean;
  abilityRatio?: number;
  onInput: (partial: Partial<InputState>) => void;
  onInteract?: () => void;
}

const GRAB_CYCLE: GrabType[] = ['indy', 'mute', 'method'];
const GRAB_LABELS: Record<GrabType, string> = {
  none: 'INDY',
  indy: 'INDY',
  mute: 'MUTE',
  method: 'METH',
};

export const MobileTouchControls: React.FC<MobileTouchControlsProps> = React.memo(
  ({
    visible,
    airborne,
    grinding,
    hasActiveAbility = false,
    abilityLabel = '',
    abilityActive = false,
    abilityOverheated = false,
    abilityRatio,
    onInput,
    onInteract,
  }) => {
    const [padSteer, setPadSteer] = useState(0);
    const [padActive, setPadActive] = useState(false);
    const [grabIndex, setGrabIndex] = useState(0);

    const padPointerId = useRef<number | null>(null);
    const padRef = useRef<HTMLDivElement | null>(null);
    const prevAirborneRef = useRef(airborne);
    const onInputRef = useRef(onInput);
    onInputRef.current = onInput;

    const resetAllTouches = useCallback(() => {
      padPointerId.current = null;
      setPadActive(false);
      setPadSteer(0);
      onInputRef.current({
        steer: 0,
        push: false,
        brake: false,
        tuck: false,
        jumpHeld: false,
        spin: 0,
        flip: 0,
        ability: false,
        grab: 'none',
      });
    }, []);

    // Release stuck inputs on blur, tab hide, pagehide, orientationchange, or visibility toggle
    useEffect(() => {
      if (!visible) {
        resetAllTouches();
        return;
      }

      const handleReset = () => resetAllTouches();
      const handleVisibility = () => {
        if (document.hidden) resetAllTouches();
      };

      window.addEventListener('blur', handleReset);
      window.addEventListener('pagehide', handleReset);
      window.addEventListener('orientationchange', handleReset);
      document.addEventListener('visibilitychange', handleVisibility);
      return () => {
        window.removeEventListener('blur', handleReset);
        window.removeEventListener('pagehide', handleReset);
        window.removeEventListener('orientationchange', handleReset);
        document.removeEventListener('visibilitychange', handleVisibility);
        resetAllTouches();
      };
    }, [visible, resetAllTouches]);

    // Clear stale ground/air intents when transitioning between ground and air
    useEffect(() => {
      const wasAir = prevAirborneRef.current;
      prevAirborneRef.current = airborne;
      if (wasAir === airborne) return;

      if (airborne) {
        onInputRef.current({ push: false, brake: false, tuck: false });
      } else {
        onInputRef.current({ spin: 0, flip: 0, grab: 'none' });
      }
    }, [airborne]);

    if (!visible) return null;

    const updateSteerFromClientX = (clientX: number) => {
      const el = padRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const rel =
        (clientX - (rect.left + rect.width * 0.5)) / Math.max(1, rect.width * 0.42);
      const val = Math.max(-1, Math.min(1, Number(rel.toFixed(2))));
      setPadSteer(val);
      onInput({ steer: val });
    };

    const releasePad = (e: React.PointerEvent<HTMLDivElement>) => {
      if (padPointerId.current !== e.pointerId) return;
      padPointerId.current = null;
      setPadActive(false);
      setPadSteer(0);
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // ignore
      }
      onInput({ steer: 0 });
    };

    const currentGrab = GRAB_CYCLE[grabIndex % GRAB_CYCLE.length];
    const slot1ModeClass = grinding ? 'is-grind' : airborne ? 'is-air' : '';

    const lblLower = abilityLabel.toLowerCase();
    const abilityShortLabel = lblLower.includes('afterburner')
      ? 'TURBO'
      : lblLower.includes('dash')
        ? 'DASH'
        : lblLower.includes('zigue')
          ? 'ZIG'
          : 'HAB';

    return (
      <div className="touch-layer" aria-label="Controles táteis">
        {/* LEFT THUMB: Ability Trigger (when applicable) + Unobstructed Analog Carve Pad */}
        <div className="touch-left-stack">
          {hasActiveAbility && (
            <TouchHoldButton
              className={`touch-btn--ability ${abilityActive ? 'is-active' : ''} ${abilityOverheated ? 'is-overheated' : ''}`}
              ariaLabel={abilityLabel || 'Habilidade do equipamento'}
              onPress={() => {
                onInteract?.();
                onInput({ ability: true });
              }}
              onRelease={() => onInput({ ability: false })}
            >
              <Zap size={14} aria-hidden="true" />
              <span>{abilityOverheated ? 'QUENTE' : abilityShortLabel}</span>
              {abilityRatio !== undefined && (
                <span className="touch-btn__sub tabular" style={{ color: 'inherit' }}>
                  {Math.round(abilityRatio * 100)}%
                </span>
              )}
            </TouchHoldButton>
          )}
          <div
            ref={padRef}
            className={`carve-pad ${padActive ? 'is-active' : ''}`}
            role="slider"
            aria-label="Controle analógico de curva"
            aria-valuemin={-100}
            aria-valuemax={100}
            aria-valuenow={Math.round(padSteer * 100)}
            onContextMenu={(e) => e.preventDefault()}
            onDragStart={(e) => e.preventDefault()}
            onPointerDown={(e) => {
              e.preventDefault();
              onInteract?.();
              padPointerId.current = e.pointerId;
              setPadActive(true);
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // ignore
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
            onLostPointerCapture={releasePad}
          >
            <div className="carve-pad__centerline" aria-hidden="true" />
            {Math.abs(padSteer) > 0.02 && (
              <div
                className="carve-pad__fill"
                aria-hidden="true"
                style={
                  padSteer < 0
                    ? { right: '50%', width: `${Math.abs(padSteer) * 50}%` }
                    : { left: '50%', width: `${Math.abs(padSteer) * 50}%` }
                }
              />
            )}
            <span className="carve-pad__arrow" aria-hidden="true">
              <ChevronLeft size={16} />
            </span>
            <span className="carve-pad__label">CARVE</span>
            <span className="carve-pad__arrow" aria-hidden="true">
              <ChevronRight size={16} />
            </span>
            <div
              className="carve-pad__thumb"
              aria-hidden="true"
              style={{
                left: `${50 + padSteer * 32}%`,
                transform: 'translateX(-50%)',
              }}
            />
          </div>
        </div>

        {/* RIGHT THUMB: Fixed 4-Slot Ergonomic Arc (Zero Layout Shift) */}
        <div className="touch-right-arc">
          {/* Slot 1: Primary Anchor (Ollie / Pop / Grab) */}
          <TouchHoldButton
            className={`touch-btn--slot1 ${slot1ModeClass}`}
            ariaLabel={grinding ? 'Pop do rail' : airborne ? `Grab ${GRAB_LABELS[currentGrab]}` : 'Ollie'}
            onPress={() => {
              onInteract?.();
              if (airborne && !grinding) {
                onInput({ grab: currentGrab });
              } else {
                onInput({ jumpPressed: true, jumpHeld: true });
              }
            }}
            onRelease={() => {
              if (airborne && !grinding) {
                onInput({ grab: 'none' });
                setGrabIndex((i) => (i + 1) % GRAB_CYCLE.length);
              } else {
                onInput({ jumpHeld: false });
              }
            }}
          >
            {grinding ? (
              <>
                <ArrowUp size={17} aria-hidden="true" />
                <span>POP</span>
              </>
            ) : airborne ? (
              <>
                <span>GRAB</span>
                <span className="touch-btn__sub">{GRAB_LABELS[currentGrab]}</span>
              </>
            ) : (
              <>
                <ArrowUp size={18} aria-hidden="true" />
                <span>OLLIE</span>
              </>
            )}
          </TouchHoldButton>

          {/* Slot 2: Inner Lower (Freio / Spin Left) */}
          <TouchHoldButton
            className={`touch-btn--slot2 ${!airborne ? 'is-brake' : ''}`}
            ariaLabel={airborne ? 'Girar para esquerda' : 'Freio'}
            onPress={() => {
              onInteract?.();
              onInput(airborne ? { spin: 1 } : { brake: true });
            }}
            onRelease={() => onInput(airborne ? { spin: 0 } : { brake: false })}
          >
            {airborne ? (
              <>
                <RotateCcw size={15} aria-hidden="true" />
                <span>SPIN</span>
              </>
            ) : (
              <>
                <ArrowDown size={15} aria-hidden="true" />
                <span>FREIO</span>
              </>
            )}
          </TouchHoldButton>

          {/* Slot 3: Diagonal Upper-Inner (Impulso / Spin Right) */}
          <TouchHoldButton
            className={`touch-btn--slot3 ${!airborne ? 'is-push' : ''}`}
            ariaLabel={airborne ? 'Girar para direita' : 'Impulso'}
            onPress={() => {
              onInteract?.();
              onInput(airborne ? { spin: -1 } : { push: true });
            }}
            onRelease={() => onInput(airborne ? { spin: 0 } : { push: false })}
          >
            {airborne ? (
              <>
                <RotateCw size={15} aria-hidden="true" />
                <span>SPIN</span>
              </>
            ) : (
              <>
                <Zap size={15} aria-hidden="true" />
                <span>IMPULSO</span>
              </>
            )}
          </TouchHoldButton>

          {/* Slot 4: Outer Upper (Tuck / Press / Flip) */}
          <TouchHoldButton
            className="touch-btn--slot4"
            ariaLabel={grinding ? 'Nosepress' : airborne ? 'Frontflip' : 'Tuck aerodinâmico'}
            onPress={() => {
              onInteract?.();
              onInput(airborne && !grinding ? { flip: 1 } : { tuck: true });
            }}
            onRelease={() =>
              onInput(airborne && !grinding ? { flip: 0 } : { tuck: false })
            }
          >
            {grinding ? (
              <span>PRESS</span>
            ) : airborne ? (
              <>
                <RotateCw size={15} aria-hidden="true" />
                <span>FLIP</span>
              </>
            ) : (
              <span>TUCK</span>
            )}
          </TouchHoldButton>
        </div>
      </div>
    );
  }
);
