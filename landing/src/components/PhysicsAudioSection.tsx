import { useEffect, useRef, useState } from 'react';
import { AUDIO_PREVIEW_TRACKS, type AudioPreviewTrack } from '../data/alpenData';

export function PhysicsAudioSection() {
  const [edgeAngle, setEdgeAngle] = useState(48);
  const [activeTrackId, setActiveTrackId] = useState<string | null>(null);
  const [audioStatus, setAudioStatus] = useState<string>('DECK EM STANDBY');

  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const fallbackTimeoutRef = useRef<number | null>(null);

  const rSidecut = 16.5; // meters
  const phiRad = (edgeAngle * Math.PI) / 180;
  const carveRadius = rSidecut * Math.cos(phiRad);
  const speedMs = 34; // ~122 km/h reference
  const lateralG = (speedMs * speedMs) / Math.max(2.5, carveRadius) / 9.81;

  const stopAudio = () => {
    if (audioElRef.current) {
      audioElRef.current.pause();
      audioElRef.current.currentTime = 0;
      audioElRef.current = null;
    }
    if (fallbackTimeoutRef.current !== null) {
      window.clearTimeout(fallbackTimeoutRef.current);
      fallbackTimeoutRef.current = null;
    }
    setActiveTrackId(null);
    setAudioStatus('DECK EM STANDBY');
  };

  useEffect(() => {
    return () => {
      if (audioElRef.current) {
        audioElRef.current.pause();
      }
      if (fallbackTimeoutRef.current !== null) {
        window.clearTimeout(fallbackTimeoutRef.current);
      }
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        void audioCtxRef.current.close();
      }
    };
  }, []);

  const triggerProceduralFallback = (track: AudioPreviewTrack) => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = audioCtxRef.current ?? new AudioCtx();
      audioCtxRef.current = ctx;
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }

      const bufferSize = ctx.sampleRate * 1.4;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        output[i] = Math.random() * 2 - 1;
      }

      const whiteNoise = ctx.createBufferSource();
      whiteNoise.buffer = noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = track.fallbackFreq;
      filter.Q.value = 1.8;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.01, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + 0.12);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.35);

      whiteNoise.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      whiteNoise.start();
      whiteNoise.stop(ctx.currentTime + 1.4);

      setAudioStatus(`WEB AUDIO PREVIEW · ${track.badge}`);
      fallbackTimeoutRef.current = window.setTimeout(() => {
        setActiveTrackId(null);
        setAudioStatus('DECK EM STANDBY');
      }, 1450);
    } catch {
      setActiveTrackId(null);
      setAudioStatus('ÁUDIO INDISPONÍVEL');
    }
  };

  const handleToggleTrack = async (track: AudioPreviewTrack) => {
    if (activeTrackId === track.id) {
      stopAudio();
      return;
    }

    stopAudio();
    setActiveTrackId(track.id);
    setAudioStatus(`CARREGANDO ${track.id.toUpperCase()}...`);

    const audio = new Audio(track.src);
    audio.volume = 0.72;
    audioElRef.current = audio;

    audio.onended = () => {
      setActiveTrackId(null);
      setAudioStatus('DECK EM STANDBY');
    };

    audio.onerror = () => {
      if (audioElRef.current === audio) {
        audioElRef.current = null;
        triggerProceduralFallback(track);
      }
    };

    try {
      await audio.play();
      setAudioStatus(`REPRODUZINDO · ${track.badge}`);
    } catch {
      if (audioElRef.current === audio) {
        audioElRef.current = null;
      }
      triggerProceduralFallback(track);
    }
  };

  return (
    <section
      className="section-block section-block--physics"
      id="fisica"
    >
      <div className="section-header">
        <div>
          <div className="eyebrow-badge">01 · FÍSICA & IMERSÃO 1ª PESSOA</div>
          <h2 className="section-title">
            Aço na lâmina. Fluxo periférico.
          </h2>
          <p className="section-lead">
            Cada curva obedece à geometria real de sidecut, sustentação em
            powder e resposta magnocelular periférica — sem trilhos artificiais.
          </p>
        </div>
        <div className="elevation-pill physics-elevation-badge">
          ZONA 01 · 3.320m → 2.680m
        </div>
      </div>

      <div className="physics-grid">
        <div className="frost-panel scroll-reveal">
          <div className="equation-cards">
            <article className="equation-card">
              <div className="equation-card__formula">R = R_sc · cos(φ)</div>
              <h3>ICE Carving Real</h3>
              <p>
                Quanto maior o ângulo de borda φ, menor o raio instantâneo R e
                maior a força centrípeta F_c = mv² / R escavada na neve.
              </p>
            </article>

            <article className="equation-card">
              <div className="equation-card__formula">
                F_b = ρ_snow · V · g + F_lift
              </div>
              <h3>Powder Buoyancy</h3>
              <p>
                Flutuação hidrodinâmica em neve profunda combinada com atrito
                coulombiano + viscoso e arrasto aerodinâmico 0.5ρC_dAv².
              </p>
            </article>

            <article className="equation-card">
              <div className="equation-card__formula">
                FOV_dyn + VOR Horizonte
              </div>
              <h3>Optic Flow Humano</h3>
              <p>
                Estrias de velocidade nas bordas da visão periférica enquanto o
                reflexo vestíbulo-ocular estabiliza seu foco na pista.
              </p>
            </article>

            <article className="equation-card">
              <div className="equation-card__formula">
                Mola-Amortecedor + Trauma
              </div>
              <h3>Micro-Impacto Tátil</h3>
              <p>
                Vibração de gelo azul, aterrissagens de salto e head-turn
                orgânico que responde ao seu peso na borda.
              </p>
            </article>
          </div>

          <div className="carve-lab">
            <div className="carve-lab__top">
              <div>
                <span className="mono-tag">SIMULADOR DE BORDA · R_sc = 16.5m</span>
                <div style={{ fontWeight: 600, marginTop: '0.2rem' }}>
                  Incline o esqui para testar o raio de carving
                </div>
              </div>
              <span className="tier-chip">φ = {edgeAngle}°</span>
            </div>

            <input
              type="range"
              min={15}
              max={72}
              value={edgeAngle}
              onChange={(e) => setEdgeAngle(Number(e.target.value))}
              className="carve-lab__slider"
              aria-label="Ângulo de borda phi em graus"
            />

            <div className="carve-lab__readout">
              <div className="carve-lab__cell">
                <span>RAIO CARVE (R)</span>
                <strong>{carveRadius.toFixed(1)} m</strong>
              </div>
              <div className="carve-lab__cell">
                <span>FORÇA LATERAL</span>
                <strong>{lateralG.toFixed(2)} G</strong>
              </div>
              <div className="carve-lab__cell">
                <span>MODO DE BORDA</span>
                <strong>
                  {edgeAngle >= 54 ? 'RAILROAD' : edgeAngle >= 34 ? 'PARALLEL' : 'J-TURN'}
                </strong>
              </div>
            </div>
          </div>
        </div>

        <div className="frost-panel frost-panel--strong audio-deck scroll-reveal">
          <div>
            <div className="mono-tag">AUDIO ENGINE · WEB AUDIO + BiquadFilter</div>
            <h3 style={{ margin: '0.35rem 0 0.5rem', fontSize: '1.35rem' }}>
              Preview Real de Áudio SFX
            </h3>
            <p style={{ margin: '0 0 1.1rem', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
              Gravações reais de lâmina, spray de frenagem e vento de teleférico
              moduladas por velocidade em tempo real.
            </p>

            <div className="audio-track-list">
              {AUDIO_PREVIEW_TRACKS.map((track) => {
                const isPlaying = activeTrackId === track.id;
                return (
                  <button
                    key={track.id}
                    type="button"
                    className={`audio-track-btn ${isPlaying ? 'is-playing' : ''}`}
                    onClick={() => void handleToggleTrack(track)}
                    aria-pressed={isPlaying}
                  >
                    <div className="audio-track-btn__meta">
                      <strong>{track.title}</strong>
                      <span>{track.subtitle}</span>
                    </div>
                    <span className="audio-track-btn__badge">
                      {isPlaying ? 'PARAR' : track.badge}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                marginBottom: '0.45rem',
              }}
            >
              <span className="mono-tag">SINAL ACÚSTICO</span>
              <span className="mono-tag" style={{ color: 'var(--accent-ice)' }}>
                {audioStatus}
              </span>
            </div>
            <div
              className={`eq-bars ${activeTrackId ? 'is-active' : ''}`}
              aria-hidden="true"
            >
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((idx) => (
                <div
                  key={idx}
                  className="eq-bar"
                  style={{
                    animationDelay: `${(idx % 5) * 0.14}s`,
                  }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
