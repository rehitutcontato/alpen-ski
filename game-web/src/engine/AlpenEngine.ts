import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import {
  ACADEMY_MISSIONS,
  GRAPHICS_PRESETS,
} from '../data/catalog';
import {
  ApparelItem,
  AudioSettings,
  CameraMode,
  EquipmentItem,
  GrabType,
  GraphicsSettings,
  InputState,
  RunConfig,
  TelemetrySnapshot,
} from '../types/game';
import { AlpineSkyAndVista } from './AlpineSkyAndVista';
import {
  AlpenTextureSuite,
  createAlpenPostPass,
  getSharedAlpenTextureSuite,
} from './AlpenVfxAndPost';
import { AudioEngine } from './AudioEngine';
import { CameraAndPOVRig } from './CameraAndPOVRig';
import { sharedModelLoader } from './ModelLoader';
import { MultiplayerManager } from './MultiplayerManager';
import { PhysicsEngine } from './PhysicsEngine';
import { ProceduralWorld } from './ProceduralWorld';
import { SnowTrailAndParticles } from './SnowTrailAndParticles';

export interface EngineCallbacks {
  onTelemetry: (snap: TelemetrySnapshot) => void;
  onPauseToggle: () => void;
  onMuteToggle: () => void;
  onRunComplete: (result: {
    honorEarned: number;
    score: number;
    elapsedSec: number;
    missionComplete: boolean;
    crashed: boolean;
  }) => void;
}

export interface AlpenDiagnostics {
  fps: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
  cameraMode: CameraMode;
  timeOfDay: string;
  weather: string;
  biome: string;
  speedKmh: number;
  slopeDeg: number;
  bloomEnabled: boolean;
}

declare global {
  interface Window {
    __ALPEN_DIAGNOSTICS__?: AlpenDiagnostics;
    __ALPEN_STEP_SIM__?: (seconds: number, holdKeys?: string[]) => AlpenDiagnostics | undefined;
  }
}

export class AlpenEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private envRT: THREE.WebGLRenderTarget | null = null;
  private texSuite: AlpenTextureSuite;

  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private alpenPostPass: ShaderPass | null = null;
  private useBloom = false;
  private shockwaveTimer = 0;
  private shockwaveStrength = 0;

  private skyVista: AlpineSkyAndVista;
  private world: ProceduralWorld;
  private physics: PhysicsEngine;
  private rig: CameraAndPOVRig;
  private particles: SnowTrailAndParticles;
  private audio: AudioEngine;
  private multiplayer: MultiplayerManager;

  private runConfig: RunConfig;
  private equipment: EquipmentItem;
  private apparel: ApparelItem;
  private playerName: string;
  private graphicsPreset: GraphicsSettings['preset'] = 'alto';
  private callbacks: EngineCallbacks;

  private rafId = 0;
  private lastFrameMs = 0;
  private lastHudMs = 0;
  private paused = false;
  private disposed = false;

  // FPS counter
  private fpsFrames = 0;
  private fpsClock = 0;
  private currentFps = 60;

  // Input state (keyboard + touch)
  private keys = new Set<string>();
  private jumpEdgeQueued = false;
  private touchInput: Partial<InputState> = {};

  // Scoring & Mission tracking
  private elapsedSec = 0;
  private totalScore = 0;
  private honorEarnedRun = 0;
  private lastTrickLabel = '';
  private lastTrickBannerTimer = 0;
  private hazardBanner: string | null = null;
  private hazardBannerTimer = 0;

  private missionProgress = 0;
  private missionTarget = 1;
  private missionLabel = '';
  private missionComplete = false;
  private runFinished = false;
  private finishSummary: string | null = null;
  private completionNotified = false;

  // Mission-specific state
  private m1PaceSeconds = 0;
  private m3CarveTimer = 0;
  private m3Cooldown = 0;
  private m4ReachedHighSpeed = false;
  private gForceHonorAccum = 0;

  constructor(params: {
    container: HTMLElement;
    runConfig: RunConfig;
    equipment: EquipmentItem;
    apparel: ApparelItem;
    playerName: string;
    graphics: GraphicsSettings;
    audioSettings: AudioSettings;
    audioEngine: AudioEngine;
    callbacks: EngineCallbacks;
  }) {
    this.container = params.container;
    this.runConfig = params.runConfig;
    this.equipment = params.equipment;
    this.apparel = params.apparel;
    this.playerName = params.playerName;
    this.audio = params.audioEngine;
    this.callbacks = params.callbacks;

    sharedModelLoader.preloadAll();

    this.scene = new THREE.Scene();
    const w = Math.max(320, this.container.clientWidth);
    const h = Math.max(240, this.container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(84, w / h, 0.14, 6500);

    this.renderer = new THREE.WebGLRenderer({
      antialias: params.graphics.preset === 'ultra' || params.graphics.preset === 'alto',
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(w, h);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure =
      params.runConfig.timeOfDay === 'noite-tenebrosa' ? 1.0 : 1.04;
    this.renderer.info.autoReset = false;

    const isSoftGL = this.isSoftwareWebGL();
    // Bake studio IBL environment map on hardware GPUs so metal edges and glass reflect crisply
    if (!isSoftGL) {
      try {
        const pmrem = new THREE.PMREMGenerator(this.renderer);
        const roomEnv = new RoomEnvironment();
        this.envRT = pmrem.fromScene(roomEnv, 0.04);
        this.scene.environment = this.envRT.texture;
        this.scene.environmentIntensity =
          params.runConfig.timeOfDay === 'noite-tenebrosa'
            ? 0.02
            : params.runConfig.timeOfDay === 'noite-iluminada'
              ? 0.07
              : params.runConfig.timeOfDay === 'entardecer'
                ? 0.22
                : 0.28;
        roomEnv.dispose();
        pmrem.dispose();
      } catch {
        // Safe fallback if PMREM unavailable on minimal WebGL
      }
    }

    const isMobilePreset =
      params.graphics.preset === 'baixo' || params.graphics.preset === 'potato';
    this.texSuite = getSharedAlpenTextureSuite(isMobilePreset);

    this.world = new ProceduralWorld(
      this.scene,
      this.runConfig,
      params.graphics.preset,
      this.texSuite
    );
    if (isSoftGL) {
      this.world.setForceShadowsDisabled(true);
    }
    this.skyVista = new AlpineSkyAndVista(this.scene);
    this.skyVista.applyAtmosphere(
      this.runConfig.timeOfDay,
      this.runConfig.weather,
      this.world.getSunDirection()
    );

    this.physics = new PhysicsEngine(this.world, this.equipment, this.apparel, this.runConfig);
    this.rig = new CameraAndPOVRig(
      this.scene,
      this.camera,
      this.equipment,
      this.apparel,
      this.runConfig.timeOfDay
    );
    this.particles = new SnowTrailAndParticles(
      this.scene,
      params.graphics.preset,
      this.runConfig.weather,
      this.runConfig.timeOfDay,
      this.texSuite
    );
    this.multiplayer = new MultiplayerManager(this.scene, this.world, this.runConfig);

    this.initPostProcessing(w, h);
    this.applyGraphics(params.graphics);
    this.container.appendChild(this.renderer.domElement);

    this.setupMissionState();
    this.audio.applySettings(params.audioSettings);
    void this.audio.unlockAndStart(params.audioSettings);

    window.addEventListener('keydown', this.onKeyDown, true);
    window.addEventListener('keyup', this.onKeyUp, true);
    window.addEventListener('resize', this.onResize);
    window.__ALPEN_STEP_SIM__ = this.stepSimulationSeconds;

    this.lastFrameMs = performance.now();
    this.loop(this.lastFrameMs);
  }

  private isSoftwareWebGL(): boolean {
    try {
      const gl = this.renderer.getContext();
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      if (dbg) {
        const name = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
        if (/swiftshader|llvmpipe|software|mesa/i.test(name)) {
          return true;
        }
      }
    } catch {
      // ignore
    }
    return false;
  }

  private initPostProcessing(w: number, h: number): void {
    if (this.isSoftwareWebGL()) {
      this.composer = null;
      this.bloomPass = null;
      this.alpenPostPass = null;
      return;
    }
    const gl = this.renderer.getContext();
    const supportsHalfFloatRT = this.renderer.capabilities.isWebGL2
      ? Boolean(
          gl.getExtension('EXT_color_buffer_float') ||
            gl.getExtension('EXT_color_buffer_half_float')
        )
      : Boolean(gl.getExtension('EXT_color_buffer_half_float'));
    if (!supportsHalfFloatRT) {
      this.composer = null;
      this.bloomPass = null;
      this.alpenPostPass = null;
      return;
    }
    try {
      const rt = new THREE.WebGLRenderTarget(w, h, {
        type: THREE.HalfFloatType,
        samples: 0,
      });
      const composer = new EffectComposer(this.renderer, rt);
      composer.addPass(new RenderPass(this.scene, this.camera));
      const isHorrorNight = this.runConfig.timeOfDay === 'noite-tenebrosa';
      const isLitNight = this.runConfig.timeOfDay === 'noite-iluminada';
      const bloomThreshold = isHorrorNight ? 1.15 : isLitNight ? 1.45 : 1.75;
      const bloomStrength = isHorrorNight ? 0.24 : isLitNight ? 0.18 : 0.14;
      const bloomRadius = isHorrorNight ? 0.26 : 0.18;
      const bloom = new UnrealBloomPass(
        new THREE.Vector2(w, h),
        bloomStrength,
        bloomRadius,
        bloomThreshold
      );
      composer.addPass(bloom);
      composer.addPass(new OutputPass());
      const postPass = createAlpenPostPass(w / Math.max(1, h));
      composer.addPass(postPass);
      this.composer = composer;
      this.bloomPass = bloom;
      this.alpenPostPass = postPass;
    } catch {
      this.composer = null;
      this.bloomPass = null;
      this.alpenPostPass = null;
    }
  }

  private setupMissionState(): void {
    this.elapsedSec = 0;
    this.totalScore = 0;
    this.honorEarnedRun = 0;
    this.lastTrickLabel = '';
    this.hazardBanner = null;
    this.missionProgress = 0;
    this.missionComplete = false;
    this.runFinished = false;
    this.finishSummary = null;
    this.completionNotified = false;
    this.m1PaceSeconds = 0;
    this.m3CarveTimer = 0;
    this.m3Cooldown = 0;
    this.m4ReachedHighSpeed = false;

    if (this.runConfig.mode === 'academy') {
      const m = ACADEMY_MISSIONS.find((x) => x.id === this.runConfig.missionId) ?? ACADEMY_MISSIONS[0];
      this.missionTarget = m.targetCount;
      this.missionLabel = `${m.code}: ${m.title}`;
    } else if (this.runConfig.mode === 'competition') {
      if (this.runConfig.subEvent === 'slalom-time') {
        this.missionTarget = 18;
        this.missionLabel = 'Slalom Cronometrado · 18 Portões';
      } else if (this.runConfig.subEvent === 'freestyle-jam') {
        this.missionTarget = 90;
        this.missionLabel = 'Freestyle Trick Jam · 90s';
      } else {
        this.missionTarget = 0;
        this.missionLabel = 'Endless Score Attack';
      }
    } else {
      this.missionTarget = 0;
      this.missionLabel = 'Free Mode · Descida Infinita';
    }
  }

  setPaused(p: boolean): void {
    this.paused = p;
    if (!p) {
      this.lastFrameMs = performance.now();
    }
  }

  setTouchInput(partial: Partial<InputState>): void {
    if (partial.jumpPressed) {
      this.jumpEdgeQueued = true;
    }
    this.touchInput = { ...this.touchInput, ...partial };
  }

  toggleCameraMode(): CameraMode {
    return this.rig.toggleCameraMode();
  }

  setGear(equipment: EquipmentItem, apparel: ApparelItem): void {
    this.equipment = equipment;
    this.apparel = apparel;
    this.physics.setGear(equipment, apparel);
    this.rig.setEquipmentAndApparel(equipment, apparel);
  }

  applyGraphics(graphics: GraphicsSettings): void {
    this.graphicsPreset = graphics.preset;
    const cfg = GRAPHICS_PRESETS[graphics.preset];
    const softGL = this.isSoftwareWebGL();
    const dpr = softGL ? 1 : Math.min(window.devicePixelRatio || 1, cfg.dprCap);
    this.renderer.setPixelRatio(dpr);
    this.renderer.shadowMap.enabled = !softGL && cfg.shadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.useBloom =
      Boolean(this.composer) && (graphics.preset === 'ultra' || graphics.preset === 'alto');
    if (this.composer && this.container) {
      const w = Math.max(320, this.container.clientWidth);
      const h = Math.max(240, this.container.clientHeight);
      this.composer.setPixelRatio(dpr);
      this.composer.setSize(w, h);
    }
    this.world?.setForceShadowsDisabled(softGL);
    this.world?.applyGraphics(graphics.preset);
    this.particles?.applyGraphics(graphics.preset);
  }

  restartRun(): void {
    this.world.dispose();
    this.multiplayer.dispose();
    this.particles.reset();
    this.particles.setTimeOfDay(this.runConfig.timeOfDay);
    this.shockwaveTimer = 0;
    this.shockwaveStrength = 0;
    this.world = new ProceduralWorld(
      this.scene,
      this.runConfig,
      this.graphicsPreset,
      this.texSuite
    );
    if (this.isSoftwareWebGL()) {
      this.world.setForceShadowsDisabled(true);
    }
    this.skyVista.applyAtmosphere(
      this.runConfig.timeOfDay,
      this.runConfig.weather,
      this.world.getSunDirection()
    );
    this.physics.reset(this.world);
    this.multiplayer = new MultiplayerManager(this.scene, this.world, this.runConfig);
    this.setupMissionState();
    this.paused = false;
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (!e.repeat) {
      if (e.code === 'Space') this.jumpEdgeQueued = true;
      if (e.code === 'KeyC' || e.key === 'c' || e.key === 'C') this.rig.toggleCameraMode();
      if (e.code === 'KeyM' || e.key === 'm' || e.key === 'M') this.callbacks.onMuteToggle();
      if (e.code === 'KeyP' || e.code === 'Escape') this.callbacks.onPauseToggle();
    }
    this.keys.add(e.code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private onResize = (): void => {
    if (!this.container || this.disposed) return;
    const w = Math.max(320, this.container.clientWidth);
    const h = Math.max(240, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) {
      this.composer.setSize(w, h);
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(w, h);
    }
    if (this.alpenPostPass) {
      this.alpenPostPass.uniforms.uAspect.value = w / Math.max(1, h);
    }
  };

  private buildInputState(): InputState {
    let steer = this.touchInput.steer ?? 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) steer -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) steer += 1;
    steer = THREE.MathUtils.clamp(steer, -1, 1);

    let spin = this.touchInput.spin ?? 0;
    if (this.keys.has('KeyQ')) spin += 1;
    if (this.keys.has('KeyE')) spin -= 1;
    spin = THREE.MathUtils.clamp(spin, -1, 1);

    let grab: GrabType = this.touchInput.grab ?? 'none';
    if (this.keys.has('Digit1')) grab = 'indy';
    else if (this.keys.has('Digit2')) grab = 'mute';
    else if (this.keys.has('Digit3')) grab = 'method';

    const jumpPressed = this.jumpEdgeQueued;
    this.jumpEdgeQueued = false;

    return {
      steer,
      push: Boolean(this.touchInput.push || this.keys.has('KeyW') || this.keys.has('ArrowUp')),
      brake: Boolean(this.touchInput.brake || this.keys.has('KeyS') || this.keys.has('ArrowDown')),
      tuck: Boolean(this.touchInput.tuck || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')),
      jumpPressed,
      jumpHeld: Boolean(this.touchInput.jumpHeld || this.keys.has('Space')),
      spin,
      grab,
    };
  }

  private stepSimulationTick(rawDt: number): string {
    const phys = this.physics.state;

    if (!this.paused && !this.runFinished) {
      if (!phys.crashed) {
        this.elapsedSec += rawDt;
      }
      const input = this.buildInputState();
      this.physics.step(rawDt, input, this.world);

      // Rebase floating origin every 1024m
      const rebase = this.world.maybeRebaseOrigin(phys.pos.z);
      if (rebase.deltaZ !== 0 || rebase.deltaY !== 0) {
        phys.pos.z += rebase.deltaZ;
        phys.pos.y += rebase.deltaY;
        this.rig.onRebase(rebase.deltaZ, rebase.deltaY);
        this.particles.onRebase(rebase.deltaZ, rebase.deltaY);
      }

      this.world.updateChunks(phys.pos.z);
      this.world.updateAnimatedWorld(rawDt, this.elapsedSec, phys.pos.x, phys.pos.z);
      this.world.updateNightHorror(
        rawDt,
        phys.pos.x,
        phys.pos.z,
        phys.speedKmh / 3.6,
        phys.crashed || this.runFinished
      );

      // Process trick landings, gates, hazards, and mission rules
      this.evaluateEvents(rawDt);

      // Update multiplayer AI rivals + WebRTC/Tab sync
      this.multiplayer.update(rawDt, this.elapsedSec, {
        name: this.playerName,
        localX: phys.pos.x,
        localY: phys.pos.y,
        localZ: phys.pos.z,
        yaw: phys.headingYaw,
        lean: phys.leanAngle,
        speedKmh: phys.speedKmh,
        score: this.totalScore,
      });

      const isBoard =
        this.equipment.category === 'snowboard' || this.equipment.category === 'hover';
      this.particles.update(rawDt, phys, isBoard, this.camera);
    }

    // Update sky dome, distant Matterhorn peaks, cloud sea & camera rig
    this.skyVista.update(rawDt, this.elapsedSec, phys.pos);
    this.rig.setNightChaserDistance(this.world.getChaserDistance(phys.pos.x, phys.pos.z));
    this.rig.update(rawDt, phys);

    // Update optical post-processing pass uniforms (speed fringe, heavy landing shockwave, bear danger pulse)
    if (this.alpenPostPass) {
      const u = this.alpenPostPass.uniforms;
      u.uTime.value = this.elapsedSec;
      u.uSpeedRatio.value = THREE.MathUtils.clamp((phys.speedKmh - 72) / 65, 0, 1);

      if (phys.justLandedImpact > 0.35 && this.shockwaveTimer <= 0.01) {
        this.shockwaveTimer = 0.001;
        this.shockwaveStrength = Math.min(1, phys.justLandedImpact);
      }
      if (this.shockwaveTimer > 0) {
        this.shockwaveTimer += rawDt * 2.2;
        if (this.shockwaveTimer >= 1) {
          this.shockwaveTimer = 0;
          this.shockwaveStrength = 0;
        }
      }
      u.uShockwaveProgress.value = this.shockwaveTimer;
      u.uShockwaveStrength.value = this.shockwaveStrength;

      const chaserDist = this.world.getChaserDistance(phys.pos.x, phys.pos.z);
      u.uDangerPulse.value =
        chaserDist !== null && chaserDist < 42 && !phys.crashed
          ? THREE.MathUtils.clamp((42 - chaserDist) / 34, 0, 1)
          : 0;
    }

    // Update Web Audio modulation
    const absZ = phys.pos.z + this.world.getOriginZ();
    const biome = this.world.getBiomeAt(absZ);
    this.audio.updateTelemetry({
      active: !this.runFinished && !phys.crashed,
      paused: this.paused,
      speedKmh: phys.speedKmh,
      edgeIntensity: Math.min(1, Math.abs(phys.leanAngle) / 0.72),
      braking: phys.braking,
      airborne: phys.airborne,
      inResortZone: biome.inResortZone,
    });

    return biome.name;
  }

  private renderAndRefreshTelemetry(rawDt: number, biomeName: string, forceHud = false): void {
    const phys = this.physics.state;
    this.renderer.info.reset();
    if (this.useBloom && this.composer) {
      this.composer.render(rawDt);
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    // Notify completion/crash once
    if ((phys.crashed || this.runFinished) && !this.completionNotified) {
      this.completionNotified = true;
      this.callbacks.onRunComplete({
        honorEarned: Math.round(this.honorEarnedRun),
        score: Math.round(this.totalScore),
        elapsedSec: Number(this.elapsedSec.toFixed(2)),
        missionComplete: this.missionComplete,
        crashed: phys.crashed,
      });
    }

    const nowMs = performance.now();
    if (forceHud || nowMs - this.lastHudMs > 50 || phys.crashed || this.runFinished) {
      this.lastHudMs = nowMs;
      this.emitTelemetry(biomeName);
      window.__ALPEN_DIAGNOSTICS__ = {
        fps: this.currentFps,
        drawCalls: this.renderer.info.render.calls,
        triangles: this.renderer.info.render.triangles,
        geometries: this.renderer.info.memory.geometries,
        textures: this.renderer.info.memory.textures,
        cameraMode: this.rig.getCameraMode(),
        timeOfDay: this.runConfig.timeOfDay,
        weather: this.runConfig.weather,
        biome: biomeName,
        speedKmh: Math.round(phys.speedKmh),
        slopeDeg: Math.round(phys.slopeDeg),
        bloomEnabled: this.useBloom,
      };
    }
  }

  private stepSimulationSeconds = (seconds: number, holdKeys: string[] = []): AlpenDiagnostics | undefined => {
    if (this.disposed) return undefined;
    const added: string[] = [];
    for (const code of holdKeys) {
      if (!this.keys.has(code)) {
        this.keys.add(code);
        added.push(code);
      }
    }

    let remaining = Math.max(0.001, Math.min(30, seconds));
    let biomeName = 'Glacier';
    try {
      while (remaining > 0.0005) {
        const stepDt = Math.min(0.04, remaining);
        remaining -= stepDt;
        biomeName = this.stepSimulationTick(stepDt);
      }
    } finally {
      for (const code of added) {
        this.keys.delete(code);
      }
    }

    this.renderAndRefreshTelemetry(0.016, biomeName, true);
    return window.__ALPEN_DIAGNOSTICS__;
  };

  private loop = (nowMs: number): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);

    const rawDt = Math.min(0.05, Math.max(0.001, (nowMs - this.lastFrameMs) / 1000));
    this.lastFrameMs = nowMs;

    // FPS measurement
    this.fpsFrames++;
    this.fpsClock += rawDt;
    if (this.fpsClock >= 0.5) {
      this.currentFps = Math.round(this.fpsFrames / this.fpsClock);
      this.fpsFrames = 0;
      this.fpsClock = 0;
    }

    const biomeName = this.stepSimulationTick(rawDt);
    this.renderAndRefreshTelemetry(rawDt, biomeName);
  };

  private evaluateEvents(dt: number): void {
    const phys = this.physics.state;
    const absZ = phys.pos.z + this.world.getOriginZ();

    if (this.lastTrickBannerTimer > 0) this.lastTrickBannerTimer -= dt;
    if (this.hazardBannerTimer > 0) {
      this.hazardBannerTimer -= dt;
      if (this.hazardBannerTimer <= 0) this.hazardBanner = null;
    }

    // Distance & Carving G-force score + Honor
    if (!phys.crashed) {
      this.totalScore += phys.speedMs * dt * 0.85;
      if (!phys.airborne && phys.gForce > 1.35 && phys.speedKmh > 52) {
        const gMult = 1 + (this.apparel.perk.carveGHonorBonus ?? 0);
        this.gForceHonorAccum += dt * phys.gForce * 14 * gMult;
        if (this.gForceHonorAccum >= 20) {
          const chunk = Math.floor(this.gForceHonorAccum);
          this.gForceHonorAccum -= chunk;
          this.honorEarnedRun += chunk;
          this.totalScore += chunk * 3;
        }
      }
    }

    // Trick landed
    if (phys.lastLandedTrick) {
      this.totalScore += phys.lastLandedTrick.points;
      this.honorEarnedRun += phys.lastLandedTrick.honor;
      this.lastTrickLabel = `${phys.lastLandedTrick.label} +${phys.lastLandedTrick.points}`;
      this.lastTrickBannerTimer = 2.6;
      this.audio.playToneFeedback('honor');

      if (
        this.runConfig.mode === 'academy' &&
        this.runConfig.missionId === 'M6' &&
        !this.missionComplete
      ) {
        if (
          phys.lastLandedTrick.label.includes('180') ||
          phys.lastLandedTrick.label.includes('360') ||
          phys.lastLandedTrick.label.includes('540')
        ) {
          if (
            phys.lastLandedTrick.label.includes('INDY') ||
            phys.lastLandedTrick.label.includes('MUTE') ||
            phys.lastLandedTrick.label.includes('METHOD')
          ) {
            this.completeAcademyMission();
          }
        }
      }
    }

    // Gate / Cone checks
    for (const gate of this.world.getGates()) {
      if (!gate.passed && absZ <= gate.absZ) {
        const dx = Math.abs(phys.pos.x - gate.x);
        const tol = gate.color === 'cone' ? 7.5 : 11.5;
        if (dx <= tol) {
          gate.passed = true;
          this.totalScore += 140;
          this.honorEarnedRun += 18;
          this.audio.playToneFeedback('gate');
          if (
            (this.runConfig.mode === 'academy' &&
              (this.runConfig.missionId === 'M2' || this.runConfig.missionId === 'M5')) ||
            (this.runConfig.mode === 'competition' && this.runConfig.subEvent === 'slalom-time')
          ) {
            this.missionProgress++;
            if (this.runConfig.mode === 'academy' && this.missionProgress >= this.missionTarget) {
              this.completeAcademyMission();
            }
          }
        }
      }
    }

    // Finish Arch check (M5 or Competition Slalom)
    const finishAbsZ = this.world.getFinishAbsZ();
    if (finishAbsZ !== null && absZ <= finishAbsZ && !this.runFinished) {
      if (this.runConfig.mode === 'academy' && this.runConfig.missionId === 'M5') {
        if (this.elapsedSec <= 52 && this.missionProgress >= 10) {
          this.completeAcademyMission();
        } else {
          this.runFinished = true;
          this.finishSummary = `Tempo: ${this.elapsedSec.toFixed(1)}s · Portões: ${this.missionProgress}/14`;
        }
      } else if (this.runConfig.mode === 'competition' && this.runConfig.subEvent === 'slalom-time') {
        const timeBonus = Math.max(0, Math.round((65 - this.elapsedSec) * 45));
        this.totalScore += timeBonus;
        this.honorEarnedRun += 260;
        this.runFinished = true;
        this.finishSummary = `Slalom concluído em ${this.elapsedSec.toFixed(2)}s! Bônus +${timeBonus} pts`;
        this.audio.playToneFeedback('honor');
      }
    }

    // Competition Freestyle Jam 90s clock
    if (
      this.runConfig.mode === 'competition' &&
      this.runConfig.subEvent === 'freestyle-jam' &&
      this.elapsedSec >= 90 &&
      !this.runFinished
    ) {
      this.honorEarnedRun += 220;
      this.runFinished = true;
      this.finishSummary = `Freestyle Jam encerrado · Pontuação ${Math.round(this.totalScore)} pts`;
      this.audio.playToneFeedback('honor');
    }

    // Academy Missions M1, M3, M4
    if (this.runConfig.mode === 'academy' && !this.missionComplete && !phys.crashed) {
      const mid = this.runConfig.missionId;
      if (mid === 'M1') {
        if (phys.speedKmh >= 20 && phys.speedKmh <= 46) {
          this.m1PaceSeconds += dt;
          this.missionProgress = Math.min(10, Math.floor(this.m1PaceSeconds));
          if (this.m1PaceSeconds >= 10) {
            this.completeAcademyMission();
          }
        }
      } else if (mid === 'M3') {
        if (this.m3Cooldown > 0) this.m3Cooldown -= dt;
        const leanDeg = Math.abs(THREE.MathUtils.radToDeg(phys.leanAngle));
        if (!phys.airborne && leanDeg >= 28 && phys.speedKmh >= 36 && this.m3Cooldown <= 0) {
          this.m3CarveTimer += dt;
          if (this.m3CarveTimer >= 0.48) {
            this.missionProgress++;
            this.m3CarveTimer = 0;
            this.m3Cooldown = 0.65;
            this.honorEarnedRun += 35;
            this.audio.playToneFeedback('gate');
            if (this.missionProgress >= 5) {
              this.completeAcademyMission();
            }
          }
        } else {
          this.m3CarveTimer = Math.max(0, this.m3CarveTimer - dt * 1.5);
        }
      } else if (mid === 'M4') {
        if (phys.speedKmh >= 55) this.m4ReachedHighSpeed = true;
        const sz = this.world.getStopZone();
        if (sz) {
          const inZone =
            Math.abs(phys.pos.x - sz.x) <= sz.halfW &&
            Math.abs(absZ - sz.absZ) <= sz.halfL;
          if (inZone && this.m4ReachedHighSpeed && phys.speedKmh <= 7.5) {
            this.missionProgress = 1;
            this.completeAcademyMission();
          }
        }
      }
    }

    // Glacier Crevasse Clear Bonus (+400 HP)
    for (const c of this.world.getCrevasses()) {
      if (!c.cleared && absZ < c.absZCenter - c.halfWidthZ - 1.5) {
        c.cleared = true;
        if (!phys.crashed) {
          this.honorEarnedRun += 400;
          this.totalScore += 650;
          this.hazardBanner = 'VALA ENORME SUPERADA · +400 HONRA';
          this.hazardBannerTimer = 3.0;
          this.audio.playToneFeedback('honor');
        }
      }
    }

    const chaser = this.world.getChaser();
    if (chaser && !phys.crashed && Math.hypot(phys.pos.x - chaser.x, absZ - chaser.absZ) < 2.6) {
      this.physics.triggerCrash('O urso te alcançou na Noite Tenebrosa! Corra mais!');
      this.audio.playToneFeedback('crash');
    }

    // Bear Hazard Check (Near-miss +500 HP / Crash)
    for (const b of this.world.getBears()) {
      const dist = Math.hypot(phys.pos.x - b.currentX, absZ - b.absZ);
      if (dist < 2.15 && !phys.airborne && !phys.crashed) {
        this.physics.triggerCrash('Colisão com Urso Alpino no Backcountry Ridge!');
        this.audio.playToneFeedback('crash');
      } else if (!b.nearMissAwarded && dist < 7.5 && absZ < b.absZ - 1.5 && !phys.crashed) {
        b.nearMissAwarded = true;
        this.honorEarnedRun += 500;
        this.totalScore += 750;
        this.hazardBanner = 'QUASE URSO! DESVIO ÉPICO · +500 HONRA';
        this.hazardBannerTimer = 3.0;
        this.audio.playToneFeedback('honor');
      }
    }

    // Tree collision
    if (!phys.airborne && !phys.crashed && this.world.checkTreeCollision(phys.pos.x, phys.pos.z)) {
      this.physics.triggerCrash('Impacto com Pinheiro Alpino fora da pista!');
      this.audio.playToneFeedback('crash');
    }
  }

  private completeAcademyMission(): void {
    if (this.missionComplete) return;
    const m = ACADEMY_MISSIONS.find((x) => x.id === this.runConfig.missionId) ?? ACADEMY_MISSIONS[0];
    this.missionComplete = true;
    this.missionProgress = m.targetCount;
    this.honorEarnedRun += m.honorReward;
    this.runFinished = true;
    this.finishSummary = `${m.title} concluída! +${m.honorReward} Honra`;
    this.audio.playToneFeedback('honor');
  }

  private emitTelemetry(biomeName: string): void {
    const phys = this.physics.state;
    const absZ = phys.pos.z + this.world.getOriginZ();

    let crevasseWarning = false;
    for (const c of this.world.getCrevasses()) {
      const dz = absZ - c.absZCenter;
      if (dz > -6 && dz < 95) {
        crevasseWarning = true;
        break;
      }
    }

    let bearWarning = false;
    for (const b of this.world.getBears()) {
      const dist = Math.hypot(phys.pos.x - b.currentX, absZ - b.absZ);
      if (dist < 32 && absZ > b.absZ - 6) {
        bearWarning = true;
        break;
      }
    }

    const chaserDist = this.world.getChaserDistance(phys.pos.x, phys.pos.z);
    const nightChaserDistanceM =
      chaserDist !== null && chaserDist < 55 ? Math.round(chaserDist) : null;

    const altitudeM = Math.max(420, Math.round(3842 + this.world.getRawHeight(phys.pos.x, absZ) * 0.8));

    const surfaceLabels: Record<string, string> = {
      groomed: 'Pista Compactada',
      ice: 'Gelo Vivo',
      powder: 'Powder Fundo',
      crevasse: 'Fenda Glacial',
    };

    const liveRankings =
      this.runConfig.mode === 'competition'
        ? this.multiplayer.getLiveRankings(this.playerName, this.totalScore, phys.speedKmh)
        : [];

    this.callbacks.onTelemetry({
      speedKmh: Math.round(phys.speedKmh),
      altitudeM,
      slopeDeg: Math.round(phys.slopeDeg),
      leanDeg: Math.round(THREE.MathUtils.radToDeg(phys.leanAngle)),
      gForce: Number(phys.gForce.toFixed(2)),
      distanceM: Math.round(phys.distanceM),
      elapsedSec: Number(this.elapsedSec.toFixed(1)),
      airborne: phys.airborne,
      airtimeSec: Number(phys.airtimeSec.toFixed(2)),
      airSpinDeg: Math.round(THREE.MathUtils.radToDeg(phys.airSpinAccumRad)),
      currentGrab: phys.activeGrab,
      lastTrickLabel: this.lastTrickBannerTimer > 0 ? this.lastTrickLabel : '',
      comboScore: Math.round(this.totalScore),
      totalScore: Math.round(this.totalScore),
      honorEarnedRun: Math.round(this.honorEarnedRun),
      biomeName,
      surfaceName: surfaceLabels[phys.surface] ?? 'Neve',
      cameraMode: this.rig.getCameraMode(),
      fps: this.currentFps,
      missionProgress: this.missionProgress,
      missionTarget: this.missionTarget,
      missionLabel: this.missionLabel,
      missionComplete: this.missionComplete,
      crevasseWarning,
      bearWarning,
      nightChaserDistanceM,
      hazardBanner: this.hazardBanner,
      crashed: phys.crashed,
      crashReason: phys.crashReason,
      runFinished: this.runFinished,
      finishSummary: this.finishSummary,
      liveRankings,
      peerCount: this.multiplayer.getConnectedPeerCount(),
    });
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    if (window.__ALPEN_STEP_SIM__ === this.stepSimulationSeconds) {
      delete window.__ALPEN_STEP_SIM__;
    }
    window.removeEventListener('keydown', this.onKeyDown, true);
    window.removeEventListener('keyup', this.onKeyUp, true);
    window.removeEventListener('resize', this.onResize);
    this.skyVista.dispose();
    this.world.dispose();
    this.rig.dispose();
    this.particles.dispose();
    this.multiplayer.dispose();
    if (this.alpenPostPass) {
      this.alpenPostPass.dispose();
    }
    if (this.bloomPass) {
      this.bloomPass.dispose();
    }
    if (this.composer) {
      this.composer.dispose();
    }
    if (this.envRT) {
      this.envRT.dispose();
    }
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
