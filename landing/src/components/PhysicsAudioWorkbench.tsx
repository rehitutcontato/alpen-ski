import { useEffect, useRef, useState } from 'react';
import { Play, Square } from 'lucide-react';
import {
  AUDIO_PREVIEW_TRACKS,
  ENGINE_GUARANTEES,
  OPTIC_FLOW_CHANNELS,
  SKI_SIDECUT_PRESETS,
  type AudioPreviewTrack,
} from '@/data/alpenData';

export function PhysicsAudioWorkbench() {
  const [edgeAngle, setEdgeAngle] = useState(46);
  const [speedKmh, setSpeedKmh] = useState(118);
  const [sidecutId, setSidecutId] =
    useState<(typeof SKI_SIDECUT_PRESETS)[number]['id']>('zai');
  const [activeTrackId, setActiveTrackId] = useState<string | null>(null);
  const [audioStatus, setAudioStatus] = useState<string>('Em espera');

  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const fallbackTimeoutRef = useRef<number | null>(null);

  const activeSidecut =
    SKI_SIDECUT_PRESETS.find((preset) => preset.id === sidecutId) ??
    SKI_SIDECUT_PRESETS[0];

  const phiRad = (edgeAngle * Math.PI) / 180;
  const carveRadius = activeSidecut.radius * Math.cos(phiRad);
  const speedMs = speedKmh / 3.6;
  const lateralG = (speedMs * speedMs) / Math.max(2.5, carveRadius) / 9.81;
  const carveMode =
    edgeAngle >= 52 ? 'Railroad' : edgeAngle >= 34 ? 'Parallel' : 'J-Turn';

  // Curve tightness mapped nicely into the 520x260 SVG viewport
  const curveDepth = Math.min(130, Math.max(24, (19.5 / Math.max(3.5, carveRadius)) * 46));
  const speedNorm = Math.min(1, Math.max(0, (speedKmh - 40) / 115));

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
    setAudioStatus('Em espera');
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

      setAudioStatus(`Síntese Web Audio (${track.meta})`);
      fallbackTimeoutRef.current = window.setTimeout(() => {
        setActiveTrackId(null);
        setAudioStatus('Em espera');
      }, 1450);
    } catch {
      setActiveTrackId(null);
      setAudioStatus('Áudio indisponível');
    }
  };

  const handleToggleTrack = async (track: AudioPreviewTrack) => {
    if (activeTrackId === track.id) {
      stopAudio();
      return;
    }

    stopAudio();
    setActiveTrackId(track.id);
    setAudioStatus(`Carregando ${track.title}`);

    const audio = new Audio(track.src);
    audio.volume = 0.72;
    audioElRef.current = audio;

    audio.onended = () => {
      setActiveTrackId(null);
      setAudioStatus('Em espera');
    };

    audio.onerror = () => {
      if (audioElRef.current === audio) {
        audioElRef.current = null;
        triggerProceduralFallback(track);
      }
    };

    try {
      await audio.play();
      setAudioStatus(`Reproduzindo ${track.title}`);
    } catch {
      if (audioElRef.current === audio) {
        audioElRef.current = null;
      }
      triggerProceduralFallback(track);
    }
  };

  return (
    <section id="fisica" className="chapter-section">
      <div className="alpen-shell">
        <div className="mb-12">
          <h2 className="editorial-head">
            Física real na lâmina.{' '}
            <span className="editorial-head__muted">
              Inclinação de borda, força centrípeta e acústica modulada sem trilhos.
            </span>
          </h2>
        </div>

        <div className="arch-frame">
          <div className="workbench-split">
            {/* Left primary workbench cell: Interactive Carve Curve & Telemetry */}
            <div className="arch-cell flex flex-col justify-between gap-6">
              <div>
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-[var(--text-sm)] font-medium text-[var(--ink)]">
                    Simulador de raio de carving
                  </span>
                  <div
                    className="segmented-group"
                    role="group"
                    aria-label="Sidecut do esqui"
                  >
                    {SKI_SIDECUT_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        aria-pressed={preset.id === activeSidecut.id}
                        onClick={() => setSidecutId(preset.id)}
                        className={`segmented-btn ${
                          preset.id === activeSidecut.id ? 'is-active' : ''
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Obsidian SVG Carve Studio Canvas */}
                <div className="relative overflow-hidden border border-[var(--border)] bg-[#0b0b0b] p-4">
                  <svg
                    viewBox="0 0 520 230"
                    className="block h-auto w-full"
                    role="img"
                    aria-label={`Trajetória de carving com raio de ${carveRadius.toFixed(1)} metros e força lateral de ${lateralG.toFixed(2)} G`}
                  >
                    <defs>
                      <pattern
                        id="alpen-grid-pattern"
                        width="32"
                        height="32"
                        patternUnits="userSpaceOnUse"
                      >
                        <path
                          d="M 32 0 L 0 0 0 32"
                          fill="none"
                          stroke="#1b1b1b"
                          strokeWidth="1"
                        />
                      </pattern>
                    </defs>
                    <rect width="520" height="230" fill="url(#alpen-grid-pattern)" />

                    {/* Neutral straight fall-line */}
                    <line
                      x1="56"
                      y1="196"
                      x2="464"
                      y2="34"
                      stroke="#2a2a2a"
                      strokeWidth="1"
                      strokeDasharray="4 4"
                    />

                    {/* Twin carved ski tracks */}
                    <path
                      d={`M 56 196 Q ${260 - curveDepth * 0.55} ${115 - curveDepth * 0.85} 464 34`}
                      fill="none"
                      stroke="#3f4c54"
                      strokeWidth="1.5"
                    />
                    <path
                      d={`M 66 204 Q ${270 - curveDepth * 0.55} ${123 - curveDepth * 0.85} 472 42`}
                      fill="none"
                      stroke="#9cd6f5"
                      strokeWidth="2.2"
                    />

                    {/* Lean angle ski cross-section schematic */}
                    <g transform="translate(88, 70)">
                      <line
                        x1="-28"
                        y1="36"
                        x2="38"
                        y2="36"
                        stroke="#383838"
                        strokeWidth="1"
                      />
                      <line
                        x1="0"
                        y1="36"
                        x2={Math.sin(phiRad) * 44}
                        y2={36 - Math.cos(phiRad) * 44}
                        stroke="#9cd6f5"
                        strokeWidth="2.5"
                      />
                      <circle cx="0" cy="36" r="3" fill="#eaeae6" />
                    </g>

                    {/* Formula summary inside studio view */}
                    <text
                      x="18"
                      y="24"
                      fill="#969696"
                      fontSize="12"
                      fontFamily="Inter, sans-serif"
                    >
                      R = R_sc cos(φ)
                    </text>
                  </svg>

                  <div className="mt-3 grid grid-cols-3 gap-4 border-t border-[var(--border)] pt-3">
                    <div>
                      <div className="text-[var(--text-sm)] text-[var(--ink-muted)]">
                        Raio (R)
                      </div>
                      <div className="tabular-nums mt-0.5 font-semibold text-[var(--ink)]">
                        {carveRadius.toFixed(1)} m
                      </div>
                    </div>
                    <div>
                      <div className="text-[var(--text-sm)] text-[var(--ink-muted)]">
                        Força lateral
                      </div>
                      <div className="tabular-nums mt-0.5 font-semibold text-[var(--accent-ice)]">
                        {lateralG.toFixed(2)} G
                      </div>
                    </div>
                    <div>
                      <div className="text-[var(--text-sm)] text-[var(--ink-muted)]">
                        Regime
                      </div>
                      <div className="mt-0.5 font-semibold text-[var(--ink)]">
                        {carveMode}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Live sliders */}
                <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <div className="mb-2 flex items-center justify-between text-[var(--text-sm)]">
                      <label htmlFor="edge-angle-slider" className="text-[var(--ink-muted)]">
                        Ângulo de borda (φ)
                      </label>
                      <span className="tabular-nums font-semibold text-[var(--ink)]">
                        {edgeAngle}°
                      </span>
                    </div>
                    <input
                      id="edge-angle-slider"
                      type="range"
                      min={15}
                      max={72}
                      value={edgeAngle}
                      onChange={(e) => setEdgeAngle(Number(e.target.value))}
                      className="alpen-range"
                    />
                  </div>

                  <div>
                    <div className="mb-2 flex items-center justify-between text-[var(--text-sm)]">
                      <label htmlFor="speed-slider" className="text-[var(--ink-muted)]">
                        Velocidade na encosta
                      </label>
                      <span className="tabular-nums font-semibold text-[var(--ink)]">
                        {speedKmh} km/h
                      </span>
                    </div>
                    <input
                      id="speed-slider"
                      type="range"
                      min={40}
                      max={155}
                      value={speedKmh}
                      onChange={(e) => setSpeedKmh(Number(e.target.value))}
                      className="alpen-range"
                    />
                  </div>
                </div>
              </div>

              <div className="border-t border-[var(--border)] pt-5">
                <h3 className="cell-title">Geometria real de sidecut e flutuação</h3>
                <p className="cell-copy">
                  Quanto maior a inclinação da lâmina na neve, menor o raio da
                  curva e maior a pressão esculpida no gelo. Acima da pista
                  preparada, a flutuação hidrodinâmica responde ao powder fresco.
                </p>
              </div>
            </div>

            {/* Right column: Audio SFX Deck + Optic Flow Timeline */}
            <div className="workbench-right-col">
              <div className="arch-cell flex flex-col justify-between gap-5">
                <div>
                  <div className="mb-4 flex items-center justify-between gap-3">
                    <span className="text-[var(--text-sm)] font-medium text-[var(--ink)]">
                      Amostras reais do motor de áudio
                    </span>
                    <span className="text-[var(--text-sm)] text-[var(--accent-ice)]">
                      {audioStatus}
                    </span>
                  </div>

                  <div className="flex flex-col gap-2">
                    {AUDIO_PREVIEW_TRACKS.map((track) => {
                      const playing = activeTrackId === track.id;
                      return (
                        <button
                          key={track.id}
                          type="button"
                          onClick={() => void handleToggleTrack(track)}
                          aria-pressed={playing}
                          className={`audio-row-btn ${playing ? 'is-playing' : ''}`}
                        >
                          <div className="flex items-center gap-3">
                            <span className="flex h-7 w-7 shrink-0 items-center justify-center border border-[var(--border-strong)] bg-[#101010] text-[var(--ink)]">
                              {playing ? (
                                <Square size={12} aria-hidden="true" />
                              ) : (
                                <Play size={12} aria-hidden="true" />
                              )}
                            </span>
                            <div>
                              <div className="text-[var(--text-sm)] font-medium text-[var(--ink)]">
                                {track.title}
                              </div>
                              <div className="text-[var(--text-sm)] text-[var(--ink-muted)]">
                                {track.subtitle}
                              </div>
                            </div>
                          </div>
                          <span className="tabular-nums shrink-0 text-[var(--text-sm)] text-[var(--ink-muted)]">
                            {track.meta}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div
                    className={`eq-strip mt-3 ${activeTrackId ? 'is-active' : ''}`}
                    aria-hidden="true"
                  >
                    {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((idx) => (
                      <div
                        key={idx}
                        className="eq-strip__bar"
                        style={{ animationDelay: `${(idx % 5) * 0.14}s` }}
                      />
                    ))}
                  </div>
                </div>

                <div className="border-t border-[var(--border)] pt-4">
                  <h3 className="cell-title">Gravações moduladas por velocidade</h3>
                  <p className="cell-copy">
                    Cinco faixas reais em MP3 variam altura e corte de
                    frequência via Web Audio conforme o atrito da lâmina e o
                    vento de altitude.
                  </p>
                </div>
              </div>

              {/* Bottom-right: Unicorn Section 07 inspired Timeline panel */}
              <div className="arch-cell flex flex-col justify-between gap-5">
                <div className="border border-[var(--border)] bg-[#0c0c0c] p-3.5">
                  <div className="mb-3 flex justify-between border-b border-[var(--border)] pb-2 text-[var(--text-sm)] text-[var(--ink-dim)]">
                    <span>Canal</span>
                    <span className="tabular-nums">Resposta a {speedKmh} km/h</span>
                  </div>

                  <div className="flex flex-col gap-2.5">
                    {OPTIC_FLOW_CHANNELS.map((ch) => {
                      const activeWidth = Math.min(
                        100 - ch.offsetPct,
                        Math.round(ch.spanPct * (0.45 + speedNorm * 0.55)),
                      );
                      return (
                        <div
                          key={ch.name}
                          className="grid grid-cols-[1fr_1.1fr] items-center gap-3 text-[var(--text-sm)]"
                        >
                          <span className="truncate text-[var(--ink-muted)]">
                            {ch.name}
                          </span>
                          <div className="relative h-5 border border-[#242424] bg-[#141414]">
                            <div
                              className="absolute top-0 bottom-0 flex items-center border border-[#3d3d3d] bg-[#222222] px-1.5 text-[#c8c8c4]"
                              style={{
                                left: `${ch.offsetPct}%`,
                                width: `${activeWidth}%`,
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="border-t border-[var(--border)] pt-4">
                  <h3 className="cell-title">Sensação fisiológica em primeira pessoa</h3>
                  <p className="cell-copy">
                    O campo visual abre até 104 graus enquanto a estabilização
                    de horizonte mantém a leitura limpa na saída das curvas.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom 3-column architectural feature strip */}
          <div className="arch-grid-3 border-t border-[var(--border)]">
            {ENGINE_GUARANTEES.map((item) => (
              <div key={item.title} className="arch-cell">
                <h3 className="cell-title">{item.title}</h3>
                <p className="cell-copy">{item.description}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
