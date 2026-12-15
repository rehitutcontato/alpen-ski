import { AudioSettings } from '../types/game';

interface LoopTrack {
  gain: GainNode;
  source: AudioBufferSourceNode | null;
  buffer: AudioBuffer | null;
  baseGain: number;
}

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private ambienceBus: GainNode | null = null;
  private carveFilter: BiquadFilterNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  // Procedural continuous foley loops (high-speed wind rush + metallic rail grind)
  private windSource: AudioBufferSourceNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;

  private grindSource: AudioBufferSourceNode | null = null;
  private grindFilter: BiquadFilterNode | null = null;
  private grindGain: GainNode | null = null;

  private tracks = new Map<string, LoopTrack>();
  private initialized = false;
  private settings: AudioSettings = {
    master: 0.85,
    music: 0.7,
    sfx: 0.9,
    ambience: 0.65,
    muted: false,
  };

  private createPinkNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.963 * b1 + white * 0.2965164;
      b2 = 0.57 * b2 + white * 1.0526913;
      data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.1848) * 0.16));
    }
    return buf;
  }

  private configureIosAudioSession(): void {
    try {
      const nav = navigator as unknown as {
        audioSession?: { type: string };
      };
      if (nav.audioSession && 'type' in nav.audioSession) {
        nav.audioSession.type = 'playback';
      }
    } catch {
      // Ignore if AudioSession API is unavailable or read-only
    }
  }

  private unlockSilentPulse(): void {
    if (!this.ctx) return;
    try {
      const buf = this.ctx.createBuffer(1, 1, this.ctx.sampleRate || 44100);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.connect(this.ctx.destination);
      src.start(0);
    } catch {
      // Ignore silent pulse failure
    }
  }

  async resumeIfNeeded(): Promise<void> {
    if (!this.ctx) return;
    this.configureIosAudioSession();
    const state = this.ctx.state as string;
    if (state === 'suspended' || state === 'interrupted') {
      try {
        await this.ctx.resume();
        this.unlockSilentPulse();
      } catch {
        // Ignore until next user gesture
      }
    }
  }

  async unlockAndStart(settings: AudioSettings): Promise<void> {
    this.settings = { ...settings };
    this.configureIosAudioSession();
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.sfxBus = this.ctx.createGain();
      this.ambienceBus = this.ctx.createGain();

      this.carveFilter = this.ctx.createBiquadFilter();
      this.carveFilter.type = 'lowpass';
      this.carveFilter.frequency.value = 1800;

      this.sfxBus.connect(this.masterGain);
      this.ambienceBus.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.noiseBuffer = this.createPinkNoiseBuffer(this.ctx);

      // High-speed alpine wind rush channel
      this.windFilter = this.ctx.createBiquadFilter();
      this.windFilter.type = 'bandpass';
      this.windFilter.frequency.value = 520;
      this.windFilter.Q.value = 0.8;
      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0;
      this.windSource = this.ctx.createBufferSource();
      this.windSource.buffer = this.noiseBuffer;
      this.windSource.loop = true;
      this.windSource.connect(this.windFilter);
      this.windFilter.connect(this.windGain);
      this.windGain.connect(this.sfxBus);
      this.windSource.start(0);

      // Metallic steel rail grind channel
      this.grindFilter = this.ctx.createBiquadFilter();
      this.grindFilter.type = 'bandpass';
      this.grindFilter.frequency.value = 2400;
      this.grindFilter.Q.value = 6.5;
      this.grindGain = this.ctx.createGain();
      this.grindGain.gain.value = 0;
      this.grindSource = this.ctx.createBufferSource();
      this.grindSource.buffer = this.noiseBuffer;
      this.grindSource.loop = true;
      this.grindSource.connect(this.grindFilter);
      this.grindFilter.connect(this.grindGain);
      this.grindGain.connect(this.sfxBus);
      this.grindSource.start(0);
    }

    const ctxState = this.ctx.state as string;
    if (ctxState === 'suspended' || ctxState === 'interrupted') {
      try {
        await this.ctx.resume();
        this.unlockSilentPulse();
      } catch {
        // Ignore browser autoplay guard until next gesture
      }
    }

    this.applySettings(this.settings);

    if (this.initialized) return;
    this.initialized = true;

    const files: Array<{ key: string; url: string; bus: 'sfx' | 'ambience' }> = [
      { key: 'carve-fast', url: './audio/carve-fast.mp3', bus: 'sfx' },
      { key: 'spray-brake', url: './audio/spray-brake.mp3', bus: 'sfx' },
      { key: 'snow-glide-slow', url: './audio/snow-glide-slow.mp3', bus: 'sfx' },
      { key: 'slope-crowd', url: './audio/slope-crowd.mp3', bus: 'ambience' },
      { key: 'lift-ambience', url: './audio/lift-ambience.mp3', bus: 'ambience' },
    ];

    await Promise.all(
      files.map(async (f) => {
        if (!this.ctx || !this.sfxBus || !this.ambienceBus) return;
        const gain = this.ctx.createGain();
        gain.gain.value = 0;
        if (f.key === 'carve-fast' && this.carveFilter) {
          gain.connect(this.carveFilter);
          this.carveFilter.connect(this.sfxBus);
        } else {
          gain.connect(f.bus === 'sfx' ? this.sfxBus : this.ambienceBus);
        }

        const track: LoopTrack = { gain, source: null, buffer: null, baseGain: 0 };
        this.tracks.set(f.key, track);

        try {
          const resp = await fetch(f.url);
          if (!resp.ok) return;
          const arr = await resp.arrayBuffer();
          const buf = await this.ctx.decodeAudioData(arr);
          track.buffer = buf;
          const src = this.ctx.createBufferSource();
          src.buffer = buf;
          src.loop = true;
          src.connect(gain);
          src.start(0);
          track.source = src;
        } catch {
          // Graceful fallback if audio decoding fails
        }
      })
    );
  }

  applySettings(settings: AudioSettings): void {
    this.settings = { ...settings };
    if (!this.ctx || !this.masterGain || !this.sfxBus || !this.ambienceBus) return;
    const t = this.ctx.currentTime;
    const m = settings.muted ? 0 : settings.master;
    this.masterGain.gain.setTargetAtTime(m, t, 0.05);
    this.sfxBus.gain.setTargetAtTime(settings.sfx, t, 0.05);
    this.ambienceBus.gain.setTargetAtTime(settings.ambience, t, 0.05);
  }

  updateTelemetry(params: {
    active: boolean;
    paused: boolean;
    speedKmh: number;
    edgeIntensity: number;
    braking: boolean;
    airborne: boolean;
    grinding?: boolean;
    inResortZone: boolean;
  }): void {
    if (!this.ctx || !this.initialized) return;
    const t = this.ctx.currentTime;

    if (!params.active || params.paused) {
      for (const tr of this.tracks.values()) {
        tr.gain.gain.setTargetAtTime(0, t, 0.12);
      }
      this.windGain?.gain.setTargetAtTime(0, t, 0.12);
      this.grindGain?.gain.setTargetAtTime(0, t, 0.08);
      return;
    }

    const speedNorm = Math.min(1, params.speedKmh / 120);
    const onSnow = params.airborne || params.grinding ? 0 : 1;

    const glideGain =
      onSnow *
      Math.max(0, Math.min(1, params.speedKmh / 14)) *
      (1 - Math.max(0, (params.speedKmh - 42) / 55)) *
      0.55;

    const carveGain =
      onSnow *
      Math.max(0, (params.speedKmh - 24) / 80) *
      (0.32 + 0.68 * params.edgeIntensity) *
      0.72;

    const brakeIntensity = params.braking
      ? Math.min(1, params.speedKmh / 35)
      : params.edgeIntensity > 0.72
        ? 0.32
        : 0;
    const sprayGain = onSnow * brakeIntensity * 0.75;

    const liftGain = params.inResortZone ? 0.34 : 0.14;
    const crowdGain = params.inResortZone ? 0.25 : 0.07;

    this.setTrack('snow-glide-slow', glideGain, 0.85 + speedNorm * 0.45);
    this.setTrack('carve-fast', carveGain, 0.85 + speedNorm * 0.55);
    this.setTrack('spray-brake', sprayGain, 0.92 + speedNorm * 0.25);
    this.setTrack('lift-ambience', liftGain, 1.0);
    this.setTrack('slope-crowd', crowdGain, 1.0);

    if (this.carveFilter) {
      const cutoff = 650 + speedNorm * 3200 + params.edgeIntensity * 1400;
      this.carveFilter.frequency.setTargetAtTime(cutoff, t, 0.08);
    }

    // Wind rush scales smoothly above 42 km/h & rises pitch during flight/tuck
    if (this.windGain && this.windFilter) {
      const windLevel = Math.max(0, (params.speedKmh - 40) / 95) * (params.airborne ? 0.42 : 0.26);
      this.windGain.gain.setTargetAtTime(Math.min(0.45, windLevel), t, 0.09);
      this.windFilter.frequency.setTargetAtTime(
        340 + speedNorm * 1400 + (params.airborne ? 480 : 0),
        t,
        0.1
      );
    }

    // Metallic rail grind shimmer
    if (this.grindGain && this.grindFilter) {
      this.grindGain.gain.setTargetAtTime(params.grinding ? 0.38 : 0, t, 0.04);
      this.grindFilter.frequency.setTargetAtTime(2100 + speedNorm * 1600, t, 0.06);
    }
  }

  private setTrack(key: string, gainVal: number, rate: number): void {
    if (!this.ctx) return;
    const tr = this.tracks.get(key);
    if (!tr) return;
    const t = this.ctx.currentTime;
    tr.gain.gain.setTargetAtTime(Math.max(0, Math.min(1, gainVal)), t, 0.07);
    if (tr.source) {
      tr.source.playbackRate.setTargetAtTime(Math.max(0.6, Math.min(1.6, rate)), t, 0.09);
    }
  }

  playFoley(
    kind: 'land' | 'crash' | 'grind-lock' | 'bear-growl' | 'combo',
    intensity = 1.0
  ): void {
    if (!this.ctx || !this.sfxBus || this.settings.muted) return;
    try {
      const now = this.ctx.currentTime;
      if ((kind === 'land' || kind === 'crash') && this.noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(kind === 'crash' ? 620 : 420, now);
        filter.frequency.exponentialRampToValueAtTime(95, now + (kind === 'crash' ? 0.38 : 0.18));

        const g = this.ctx.createGain();
        const peak = (kind === 'crash' ? 0.45 : 0.24) * Math.max(0.3, Math.min(1.2, intensity));
        g.gain.setValueAtTime(peak, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + (kind === 'crash' ? 0.42 : 0.2));

        src.connect(filter);
        filter.connect(g);
        g.connect(this.sfxBus);
        src.start(now);
        src.stop(now + (kind === 'crash' ? 0.44 : 0.22));
      } else if (kind === 'grind-lock') {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(920, now);
        osc.frequency.exponentialRampToValueAtTime(1480, now + 0.055);
        g.gain.setValueAtTime(0.16, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
        osc.connect(g);
        g.connect(this.sfxBus);
        osc.start(now);
        osc.stop(now + 0.1);
      } else if (kind === 'bear-growl') {
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(86, now);
        osc.frequency.linearRampToValueAtTime(58, now + 0.45);
        filter.type = 'lowpass';
        filter.frequency.value = 240;
        g.gain.setValueAtTime(0.01, now);
        g.gain.linearRampToValueAtTime(0.22, now + 0.07);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
        osc.connect(filter);
        filter.connect(g);
        g.connect(this.sfxBus);
        osc.start(now);
        osc.stop(now + 0.5);
      } else if (kind === 'combo') {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        const baseHz = 440 + Math.min(6, intensity) * 70;
        osc.frequency.setValueAtTime(baseHz, now);
        osc.frequency.exponentialRampToValueAtTime(baseHz * 1.25, now + 0.12);
        g.gain.setValueAtTime(0.12, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        osc.connect(g);
        g.connect(this.sfxBus);
        osc.start(now);
        osc.stop(now + 0.2);
      }
    } catch {
      // Ignore foley errors
    }
  }

  playToneFeedback(kind: 'gate' | 'honor' | 'crash' | 'warning'): void {
    if (!this.ctx || !this.sfxBus || this.settings.muted) return;
    try {
      if (kind === 'crash') {
        this.playFoley('crash', 1.0);
        return;
      }
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.connect(gain);
      gain.connect(this.sfxBus);

      if (kind === 'gate') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(660, now);
        osc.frequency.exponentialRampToValueAtTime(990, now + 0.09);
        gain.gain.setValueAtTime(0.14, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        osc.start(now);
        osc.stop(now + 0.15);
      } else if (kind === 'honor') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.setValueAtTime(783.99, now + 0.08);
        gain.gain.setValueAtTime(0.16, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        osc.start(now);
        osc.stop(now + 0.3);
      } else if (kind === 'warning') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(240, now);
        osc.frequency.setValueAtTime(190, now + 0.08);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        osc.start(now);
        osc.stop(now + 0.19);
      }
    } catch {
      // Ignore oscillator errors
    }
  }

  dispose(): void {
    for (const tr of this.tracks.values()) {
      try {
        tr.source?.stop();
      } catch {
        // Ignore
      }
    }
    try {
      this.windSource?.stop();
      this.grindSource?.stop();
    } catch {
      // Ignore
    }
    this.tracks.clear();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.initialized = false;
  }
}
