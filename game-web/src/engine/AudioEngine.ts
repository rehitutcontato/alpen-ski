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
  private tracks = new Map<string, LoopTrack>();
  private initialized = false;
  private settings: AudioSettings = {
    master: 0.85,
    sfx: 0.9,
    ambience: 0.65,
    muted: false,
  };

  async unlockAndStart(settings: AudioSettings): Promise<void> {
    this.settings = { ...settings };
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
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
    }

    if (this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume();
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
    edgeIntensity: number; // 0..1
    braking: boolean;
    airborne: boolean;
    inResortZone: boolean;
  }): void {
    if (!this.ctx || !this.initialized) return;
    const t = this.ctx.currentTime;

    if (!params.active || params.paused) {
      for (const tr of this.tracks.values()) {
        tr.gain.gain.setTargetAtTime(0, t, 0.12);
      }
      return;
    }

    const speedNorm = Math.min(1, params.speedKmh / 115);
    const onSnow = params.airborne ? 0 : 1;

    // Snow glide slow: present from 5 km/h to ~55 km/h
    const glideGain =
      onSnow *
      Math.max(0, Math.min(1, params.speedKmh / 14)) *
      (1 - Math.max(0, (params.speedKmh - 42) / 55)) *
      0.55;

    // Carve fast: grows with speed + edge lean
    const carveGain =
      onSnow *
      Math.max(0, (params.speedKmh - 24) / 80) *
      (0.32 + 0.68 * params.edgeIntensity) *
      0.72;

    // Spray brake: strong when braking or hard skid
    const brakeIntensity = params.braking ? Math.min(1, params.speedKmh / 35) : params.edgeIntensity > 0.72 ? 0.32 : 0;
    const sprayGain = onSnow * brakeIntensity * 0.75;

    // Ambience layers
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

  playToneFeedback(kind: 'gate' | 'honor' | 'crash' | 'warning'): void {
    if (!this.ctx || !this.sfxBus || this.settings.muted) return;
    try {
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
      } else {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(125, now);
        osc.frequency.exponentialRampToValueAtTime(38, now + 0.32);
        gain.gain.setValueAtTime(0.24, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
        osc.start(now);
        osc.stop(now + 0.36);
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
    this.tracks.clear();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.initialized = false;
  }
}
