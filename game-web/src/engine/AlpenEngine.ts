import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import {
  ACADEMY_MISSIONS,
  GRAPHICS_PRESETS,
  GraphicsPresetConfig,
} from '../data/catalog';
import {
  ApparelItem,
  AudioSettings,
  CameraMode,
  EquipmentItem,
  GrabType,
  GraphicsPreset,
  GraphicsSettings,
  InputState,
  RunConfig,
  TelemetrySnapshot,
} from '../types/game';
import { AlpineSkyAndVista } from './AlpineSkyAndVista';
import {
  AlpenTextureSuite,
  applyTextureAnisotropy,
  createAlpenPostPass,
  DepthSharedUniforms,
  disposeRendererTextureSuites,
  getSharedAlpenTextureSuite,
} from './AlpenVfxAndPost';
import { AudioEngine } from './AudioEngine';
import { CameraAndPOVRig } from './CameraAndPOVRig';
import { detectHardwareProfile, HardwareProfile } from './HardwareProfile';
import { sharedModelLoader } from './ModelLoader';
import { MultiplayerManager } from './MultiplayerManager';
import { PhysicsEngine } from './PhysicsEngine';
import { ProceduralWorld } from './ProceduralWorld';
import { SnowTrailAndParticles } from './SnowTrailAndParticles';

export interface EngineCallbacks {
  onTelemetry: (snap: TelemetrySnapshot) => void;
  onPauseToggle: () => void;
  onMuteToggle: () => void;
  onContextLostChange?: (lost: boolean) => void;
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
  preset: GraphicsPreset;
  shaderTier: GraphicsPreset;
  effectiveDpr: number;
  dynamicResScale: number;
  shadowsEnabled: boolean;
  iblEnabled: boolean;
  gpuLabel: string;
  recommendedPreset: GraphicsPreset;
  textureSize: number;
  msaaSamples: number;
  depthParticlesEnabled: boolean;
  godRaysEnabled: boolean;
  comboMultiplier: number;
  grinding: boolean;
  isIOS: boolean;
  canvasWidth: number;
  canvasHeight: number;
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
  private envKey = '';
  private texSuite: AlpenTextureSuite;

  private composer: EffectComposer | null = null;
  private postRt: THREE.WebGLRenderTarget | null = null;
  private currentPostSamples = -1;
  private bloomPass: UnrealBloomPass | null = null;
  private alpenPostPass: ShaderPass | null = null;
  private useBloom = false;
  private shockwaveTimer = 0;
  private shockwaveStrength = 0;

  private depthTarget: THREE.WebGLRenderTarget | null = null;
  private depthPrepassMat = new THREE.MeshBasicMaterial({ colorWrite: false });
  private depthShared: DepthSharedUniforms = {
    tDepth: { value: null },
    uResolution: { value: new THREE.Vector2(1280, 720) },
    uCameraNear: { value: 0.14 },
    uCameraFar: { value: 6500 },
    uHasDepth: { value: 0 },
  };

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
  private hardwareProfile: HardwareProfile;
  private softGL = false;
  private effectiveDpr = 1;
  private dynamicResolutionEnabled = true;
  private dynamicResScale = 1.0;
  private dynResCheckAccum = 0;
  private dynResCooldown = 0;
  private lastShadowState = false;
  private lastIblState = false;
  private callbacks: EngineCallbacks;

  private rafId = 0;
  private lastFrameMs = 0;
  private lastHudMs = 0;
  private paused = false;
  private disposed = false;
  private contextLost = false;
  private resizeObserver: ResizeObserver | null = null;
  private orientationTimers: number[] = [];

  // FPS counter
  private fpsFrames = 0;
  private fpsClock = 0;
  private currentFps = 60;

  // Input state (keyboard + touch + gamepad)
  private keys = new Set<string>();
  private jumpEdgeQueued = false;
  private touchInput: Partial<InputState> = {};
  private prevGamepadJump = false;
  private gamepadConnected = false;
  private wasAirbornePrevTick = false;
  private airWBlockedUntilRelease = false;
  private airSBlockedUntilRelease = false;

  // Game feel, combo & collision flow
  private hitstopTimer = 0;
  private crashTriggeredLocally = false;
  private crashDelayTimer = 0;
  private crashModalReady = false;
  private grindSparkAccum = 0;
  private bearGrowlCooldown = 0;
  private carveComboCooldown = 0;
  private rivalPushCooldown = 0;

  // Scoring & Mission tracking
  private elapsedSec = 0;
  private totalScore = 0;
  private honorEarnedRun = 0;
  private lastTrickLabel = '';
  private lastTrickBannerTimer = 0;
  private hazardBanner: string | null = null;
  private hazardBannerTimer = 0;

  private comboMultiplier = 1;
  private comboPoints = 0;
  private comboTimer = 0;
  private readonly comboMaxWindow = 4.5;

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

    this.hardwareProfile = detectHardwareProfile();
    this.graphicsPreset = params.graphics.preset;
    this.dynamicResolutionEnabled = params.graphics.dynamicResolution ?? true;
    const initialCfg = GRAPHICS_PRESETS[params.graphics.preset];

    sharedModelLoader.preloadAll();

    this.scene = new THREE.Scene();
    const { w, h } = this.getContainerDimensions();
    this.camera = new THREE.PerspectiveCamera(84, w / h, 0.14, 6500);

    this.renderer = new THREE.WebGLRenderer({
      antialias:
        !this.hardwareProfile.isLowEnd &&
        !this.hardwareProfile.isSoftware &&
        initialCfg.antialias,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(w, h);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure =
      params.runConfig.timeOfDay === 'noite-tenebrosa' ? 1.0 : 1.04;
    this.renderer.info.autoReset = false;

    const isSoftGL = this.hardwareProfile.isSoftware || this.isSoftwareWebGL();
    this.softGL = isSoftGL;

    const isMobilePreset =
      params.graphics.preset === 'baixo' || params.graphics.preset === 'potato';
    this.texSuite = getSharedAlpenTextureSuite(
      isMobilePreset,
      this.renderer,
      this.softGL ? 256 : initialCfg.textureSize,
      initialCfg.anisotropy
    );

    this.world = new ProceduralWorld(
      this.scene,
      this.runConfig,
      params.graphics.preset,
      this.texSuite
    );
    if (isSoftGL) {
      this.world.setForceShadowsDisabled(true);
    }
    this.skyVista = new AlpineSkyAndVista(this.scene, this.texSuite, params.graphics.preset);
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
      this.runConfig.timeOfDay,
      params.graphics.preset
    );
    this.particles = new SnowTrailAndParticles(
      this.scene,
      params.graphics.preset,
      this.runConfig.weather,
      this.runConfig.timeOfDay,
      this.texSuite,
      this.depthShared
    );
    this.multiplayer = new MultiplayerManager(this.scene, this.world, this.runConfig);

    this.applyGraphics(params.graphics);
    this.container.appendChild(this.renderer.domElement);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onWebGLContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onWebGLContextRestored);

    this.setupMissionState();
    this.audio.applySettings(params.audioSettings);
    void this.audio.unlockAndStart(params.audioSettings);

    window.addEventListener('keydown', this.onKeyDown, true);
    window.addEventListener('keyup', this.onKeyUp, true);
    window.addEventListener('resize', this.onResize);
    window.addEventListener('orientationchange', this.onOrientationChange);
    window.visualViewport?.addEventListener('resize', this.onResize);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.onResize());
      this.resizeObserver.observe(this.container);
    }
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

  private ensureEnvMap(): void {
    const nextEnvKey = `${this.runConfig.timeOfDay}-${this.runConfig.weather}`;
    const targetIntensity =
      this.runConfig.timeOfDay === 'noite-tenebrosa'
        ? 0.08
        : this.runConfig.timeOfDay === 'noite-iluminada'
          ? 0.28
          : this.runConfig.timeOfDay === 'entardecer'
            ? 0.62
            : 0.72;

    if (this.envRT && this.envKey === nextEnvKey) {
      this.scene.environment = this.envRT.texture;
      this.scene.environmentIntensity = targetIntensity;
      return;
    }

    try {
      if (this.envRT) {
        this.envRT.dispose();
        this.envRT = null;
      }
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      this.envRT = this.skyVista.bakeSkyEnvironment(pmrem);
      this.envKey = nextEnvKey;
      this.scene.environment = this.envRT.texture;
      this.scene.environmentIntensity = targetIntensity;
      pmrem.dispose();
    } catch {
      // Safe fallback if PMREM unavailable on minimal WebGL
    }
  }

  private ensureDepthTarget(wPx: number, hPx: number): void {
    const cfg = GRAPHICS_PRESETS[this.graphicsPreset];
    if (this.softGL || !this.renderer.capabilities.isWebGL2 || !cfg.enableDepthSoftParticles) {
      this.disposeDepthTarget();
      return;
    }

    const fullW = Math.max(64, wPx);
    const fullH = Math.max(64, hPx);
    const halfW = Math.max(64, Math.floor(fullW * 0.5));
    const halfH = Math.max(64, Math.floor(fullH * 0.5));
    if (
      this.depthTarget &&
      this.depthTarget.width === halfW &&
      this.depthTarget.height === halfH
    ) {
      this.depthShared.uResolution.value.set(fullW, fullH);
      this.depthShared.uHasDepth.value = 1;
      return;
    }

    this.disposeDepthTarget();
    try {
      const depthType = this.hardwareProfile.isIOS
        ? THREE.UnsignedIntType
        : THREE.FloatType;
      const depthTex = new THREE.DepthTexture(halfW, halfH, depthType);
      depthTex.minFilter = THREE.NearestFilter;
      depthTex.magFilter = THREE.NearestFilter;
      depthTex.generateMipmaps = false;

      const rt = new THREE.WebGLRenderTarget(halfW, halfH, {
        minFilter: THREE.NearestFilter,
        magFilter: THREE.NearestFilter,
        depthBuffer: true,
        depthTexture: depthTex,
      });

      this.depthTarget = rt;
      this.depthShared.tDepth.value = depthTex;
      this.depthShared.uResolution.value.set(fullW, fullH);
      this.depthShared.uHasDepth.value = 1;
    } catch {
      this.disposeDepthTarget();
    }
  }

  private disposeDepthTarget(): void {
    if (this.depthTarget) {
      if (this.depthTarget.depthTexture) {
        this.depthTarget.depthTexture.dispose();
      }
      this.depthTarget.dispose();
      this.depthTarget = null;
    }
    this.depthShared.tDepth.value = null;
    this.depthShared.uHasDepth.value = 0;
  }

  private ensurePostProcessing(w: number, h: number): void {
    if (this.softGL) return;
    const cfg = GRAPHICS_PRESETS[this.graphicsPreset];
    const gl = this.renderer.getContext();
    const isWebGL2 = this.renderer.capabilities.isWebGL2;
    const maxSamples = isWebGL2
      ? Number((gl as WebGL2RenderingContext).getParameter((gl as WebGL2RenderingContext).MAX_SAMPLES) || 0)
      : 0;
    const iosMaxSamples = this.hardwareProfile.isIOS ? 2 : 4;
    const targetSamples = Math.min(cfg.postMsaaSamples, iosMaxSamples, Math.max(0, maxSamples));

    if (this.composer && this.currentPostSamples === targetSamples) return;
    if (this.composer) {
      this.disposePostProcessing();
    }

    const supportsHalfFloatRT = isWebGL2
      ? Boolean(
          gl.getExtension('EXT_color_buffer_float') ||
            gl.getExtension('EXT_color_buffer_half_float')
        )
      : Boolean(gl.getExtension('EXT_color_buffer_half_float'));
    if (!supportsHalfFloatRT) {
      return;
    }

    let rt: THREE.WebGLRenderTarget | null = null;
    let actualSamples = targetSamples;
    try {
      rt = new THREE.WebGLRenderTarget(w, h, {
        type: THREE.HalfFloatType,
        samples: targetSamples,
      });
    } catch {
      if (targetSamples > 0) {
        try {
          actualSamples = 0;
          rt = new THREE.WebGLRenderTarget(w, h, {
            type: THREE.HalfFloatType,
            samples: 0,
          });
        } catch {
          rt = null;
        }
      }
    }
    if (!rt) return;

    try {
      const composer = new EffectComposer(this.renderer, rt);
      composer.addPass(new RenderPass(this.scene, this.camera));
      const isHorrorNight = this.runConfig.timeOfDay === 'noite-tenebrosa';
      const isLitNight = this.runConfig.timeOfDay === 'noite-iluminada';
      const bloomThreshold = isHorrorNight ? 1.15 : isLitNight ? 1.45 : 1.72;
      const bloomStrength = isHorrorNight ? 0.24 : isLitNight ? 0.18 : 0.14;
      const bloomRadius = isHorrorNight ? 0.26 : 0.18;
      const bloomW = Math.max(160, Math.floor(w * 0.5));
      const bloomH = Math.max(120, Math.floor(h * 0.5));
      const bloom = new UnrealBloomPass(
        new THREE.Vector2(bloomW, bloomH),
        bloomStrength,
        bloomRadius,
        bloomThreshold
      );
      composer.addPass(bloom);
      composer.addPass(new OutputPass());
      const postPass = createAlpenPostPass(w / Math.max(1, h));
      composer.addPass(postPass);
      this.postRt = rt;
      this.currentPostSamples = actualSamples;
      this.composer = composer;
      this.bloomPass = bloom;
      this.alpenPostPass = postPass;
    } catch {
      rt.dispose();
      this.disposePostProcessing();
    }
  }

  private disposePostProcessing(): void {
    if (this.alpenPostPass) {
      this.alpenPostPass.dispose();
      this.alpenPostPass = null;
    }
    if (this.bloomPass) {
      this.bloomPass.dispose();
      this.bloomPass = null;
    }
    if (this.composer) {
      this.composer.dispose();
      this.composer = null;
    }
    if (this.postRt) {
      this.postRt.dispose();
      this.postRt = null;
    }
    this.currentPostSamples = -1;
  }

  private setupMissionState(): void {
    this.elapsedSec = 0;
    this.totalScore = 0;
    this.honorEarnedRun = 0;
    this.lastTrickLabel = '';
    this.lastTrickBannerTimer = 0;
    this.hazardBanner = null;
    this.hazardBannerTimer = 0;

    this.hitstopTimer = 0;
    this.crashTriggeredLocally = false;
    this.crashDelayTimer = 0;
    this.crashModalReady = false;
    this.grindSparkAccum = 0;
    this.bearGrowlCooldown = 0;
    this.carveComboCooldown = 0;
    this.rivalPushCooldown = 0;
    this.wasAirbornePrevTick = false;
    this.airWBlockedUntilRelease = false;
    this.airSBlockedUntilRelease = false;

    this.comboMultiplier = 1;
    this.comboPoints = 0;
    this.comboTimer = 0;

    this.missionProgress = 0;
    this.missionTarget = 1;
    this.missionLabel = '';
    this.missionComplete = false;
    this.runFinished = false;
    this.finishSummary = null;
    this.completionNotified = false;
    this.m1PaceSeconds = 0;
    this.m3CarveTimer = 0;
    this.m3Cooldown = 0;
    this.m4ReachedHighSpeed = false;
    this.gForceHonorAccum = 0;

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
    void this.audio.resumeIfNeeded();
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

  private getContainerDimensions(): { w: number; h: number } {
    const cw = this.container?.clientWidth || 0;
    const ch = this.container?.clientHeight || 0;
    const vv = typeof window !== 'undefined' ? window.visualViewport : null;
    const w = Math.max(
      280,
      cw > 0 ? cw : Math.round(vv?.width ?? (typeof window !== 'undefined' ? window.innerWidth : 390))
    );
    const h = Math.max(
      200,
      ch > 0 ? ch : Math.round(vv?.height ?? (typeof window !== 'undefined' ? window.innerHeight : 640))
    );
    return { w, h };
  }

  private applyResolutionAndComposerSize(): void {
    const cfg: GraphicsPresetConfig = GRAPHICS_PRESETS[this.graphicsPreset];
    const { w, h } = this.getContainerDimensions();
    // Cap total pixels (~8.29 MP desktop/Android 4K, ~2.07 MP iPhone / ~3.68 MP iPad to avoid WebKit Jetsam OOM)
    const maxPixels = this.hardwareProfile.isIOS
      ? this.hardwareProfile.isIPad
        ? 2560 * 1440
        : 1920 * 1080
      : 3840 * 2160;
    const maxDprCap =
      this.hardwareProfile.isIOS && this.useBloom
        ? Math.min(cfg.dprCap, 2.0)
        : cfg.dprCap;
    const maxScaleForCap = Math.sqrt(maxPixels / Math.max(1, w * h));
    const cap = this.softGL
      ? Math.min(1, maxDprCap)
      : Math.min(maxDprCap, Math.max(1.0, maxScaleForCap));
    const baseDpr = Math.min(window.devicePixelRatio || 1, cap);
    const scale = this.dynamicResolutionEnabled && !this.softGL ? this.dynamicResScale : 1.0;
    this.effectiveDpr = Math.max(0.5, Number((baseDpr * scale).toFixed(3)));
    this.renderer.setPixelRatio(this.effectiveDpr);

    const wPx = Math.max(64, Math.floor(w * this.effectiveDpr));
    const hPx = Math.max(64, Math.floor(h * this.effectiveDpr));
    this.ensureDepthTarget(wPx, hPx);

    if (this.composer && this.container) {
      this.composer.setPixelRatio(this.effectiveDpr);
      this.composer.setSize(w, h);
      if (this.bloomPass) {
        this.bloomPass.setSize(
          Math.max(160, Math.floor(wPx * 0.5)),
          Math.max(120, Math.floor(hPx * 0.5))
        );
      }
      if (this.alpenPostPass) {
        this.alpenPostPass.uniforms.uAspect.value = w / Math.max(1, h);
      }
    }
  }

  applyGraphics(graphics: GraphicsSettings): void {
    const presetChanged = this.graphicsPreset !== graphics.preset;
    this.graphicsPreset = graphics.preset;
    this.dynamicResolutionEnabled = graphics.dynamicResolution ?? true;
    if (presetChanged || !this.dynamicResolutionEnabled) {
      this.dynamicResScale = 1.0;
      this.dynResCheckAccum = 0;
      this.dynResCooldown = 0;
    }

    const cfg: GraphicsPresetConfig = GRAPHICS_PRESETS[graphics.preset];

    // Swap baked texture suite & anisotropy cleanly across low/mid/high4k tiers
    const isMobilePreset = graphics.preset === 'baixo' || graphics.preset === 'potato';
    const nextSuite = getSharedAlpenTextureSuite(
      isMobilePreset,
      this.renderer,
      this.softGL ? 256 : cfg.textureSize,
      cfg.anisotropy
    );
    applyTextureAnisotropy(
      nextSuite,
      cfg.anisotropy,
      this.renderer.capabilities.getMaxAnisotropy()
    );
    if (nextSuite !== this.texSuite) {
      this.texSuite = nextSuite;
      this.world?.applyTextures(nextSuite);
      this.skyVista?.applyTextures(nextSuite);
      this.particles?.applyTextures(nextSuite);
    }

    const shadowsEnabled = !this.softGL && cfg.shadows;
    const nextShadowType = cfg.shadowSoft ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    const shadowChanged =
      shadowsEnabled !== this.lastShadowState ||
      this.renderer.shadowMap.type !== nextShadowType;

    this.renderer.shadowMap.enabled = shadowsEnabled;
    this.renderer.shadowMap.type = nextShadowType;
    this.renderer.shadowMap.autoUpdate = true;
    this.lastShadowState = shadowsEnabled;

    const iblEnabled = !this.softGL && cfg.enableIbl;
    const iblChanged = iblEnabled !== this.lastIblState;
    if (iblEnabled) {
      this.ensureEnvMap();
    } else {
      this.scene.environment = null;
    }
    this.lastIblState = iblEnabled;

    const { w, h } = this.getContainerDimensions();
    if (!this.softGL && cfg.enableBloom) {
      this.ensurePostProcessing(w, h);
      this.useBloom = Boolean(this.composer);
    } else {
      this.useBloom = false;
      this.disposePostProcessing();
    }

    this.world?.setForceShadowsDisabled(this.softGL);
    this.world?.applyGraphics(graphics.preset);
    this.skyVista?.applyGraphics(graphics.preset);
    this.skyVista?.setGodRaysPassVisible(true);
    this.rig?.applyGraphics(graphics.preset);
    this.particles?.applyGraphics(graphics.preset);

    this.applyResolutionAndComposerSize();

    if (shadowChanged || iblChanged) {
      this.scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh || !mesh.material) return;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (let i = 0; i < mats.length; i++) {
          const mat = mats[i];
          if (mat && 'needsUpdate' in mat) {
            mat.needsUpdate = true;
          }
        }
      });
    }

    this.lastHudMs = 0;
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
    this.world.setForceShadowsDisabled(this.softGL);
    this.world.applyGraphics(this.graphicsPreset);
    this.skyVista.applyAtmosphere(
      this.runConfig.timeOfDay,
      this.runConfig.weather,
      this.world.getSunDirection()
    );
    if (!this.softGL && GRAPHICS_PRESETS[this.graphicsPreset].enableIbl) {
      this.ensureEnvMap();
    }
    this.physics.reset(this.world);
    this.rig.setCameraMode(this.rig.getCameraMode());
    this.multiplayer = new MultiplayerManager(this.scene, this.world, this.runConfig);
    this.setupMissionState();
    this.paused = false;
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable)
    ) {
      return;
    }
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
    const { w, h } = this.getContainerDimensions();
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.applyResolutionAndComposerSize();
  };

  private onOrientationChange = (): void => {
    this.onResize();
    for (const delay of [120, 350]) {
      const id = window.setTimeout(() => {
        if (!this.disposed) this.onResize();
      }, delay);
      this.orientationTimers.push(id);
    }
  };

  private onWebGLContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
    this.callbacks.onContextLostChange?.(true);
  };

  private onWebGLContextRestored = (): void => {
    this.contextLost = false;
    this.callbacks.onContextLostChange?.(false);
    if (this.disposed) return;
    this.applyGraphics({
      preset: this.graphicsPreset,
      showFps: true,
      previewTouchUI: false,
      dynamicResolution: this.dynamicResolutionEnabled,
    });
    this.onResize();
  };

  private buildInputState(): InputState {
    const phys = this.physics.state;

    // Optional native Web Gamepad API polling
    let gpSteer = 0;
    let gpRightX = 0;
    let gpRightY = 0;
    let gpPush = false;
    let gpBrake = false;
    let gpTuck = false;
    let gpDrift = false;
    let gpJumpHeld = false;
    let gpGrab: GrabType = 'none';

    try {
      const pads = typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : [];
      let activePad: Gamepad | null = null;
      for (let i = 0; i < pads.length; i++) {
        const candidate = pads[i];
        if (candidate && candidate.connected) {
          activePad = candidate;
          break;
        }
      }
      this.gamepadConnected = Boolean(activePad);
      if (activePad) {
        const dz = (v: number): number =>
          Math.abs(v) < 0.14 ? 0 : (v - Math.sign(v) * 0.14) / 0.86;
        gpSteer = dz(activePad.axes[0] ?? 0);
        gpRightX = dz(activePad.axes[2] ?? 0);
        gpRightY = dz(activePad.axes[3] ?? 0);

        gpJumpHeld = Boolean(activePad.buttons[0]?.pressed);
        if (gpJumpHeld && !this.prevGamepadJump) {
          this.jumpEdgeQueued = true;
        }
        this.prevGamepadJump = gpJumpHeld;

        gpPush = Boolean((activePad.buttons[7]?.value ?? 0) > 0.25 || activePad.buttons[12]?.pressed);
        gpBrake = Boolean((activePad.buttons[6]?.value ?? 0) > 0.25 || activePad.buttons[1]?.pressed);
        gpTuck = Boolean(activePad.buttons[5]?.pressed);
        gpDrift = Boolean(activePad.buttons[4]?.pressed);

        if (activePad.buttons[2]?.pressed) gpGrab = 'indy';
        else if (activePad.buttons[3]?.pressed) gpGrab = 'mute';
        else if (activePad.buttons[14]?.pressed || activePad.buttons[15]?.pressed) gpGrab = 'method';
      } else {
        this.prevGamepadJump = false;
      }
    } catch {
      this.gamepadConnected = false;
    }

    let keySteer = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) keySteer -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) keySteer += 1;
    const steer = THREE.MathUtils.clamp((this.touchInput.steer ?? 0) + gpSteer + keySteer, -1, 1);

    let keySpin = 0;
    if (this.keys.has('KeyQ')) keySpin += 1;
    if (this.keys.has('KeyE')) keySpin -= 1;
    const spin = THREE.MathUtils.clamp((this.touchInput.spin ?? 0) - gpRightX + keySpin, -1, 1);

    // Latch ground Push/Brake held at takeoff so accelerating up a ramp doesn't trigger unintended flips
    const wHeld = Boolean(this.keys.has('KeyW') || this.keys.has('ArrowUp'));
    const sHeld = Boolean(this.keys.has('KeyS') || this.keys.has('ArrowDown'));
    if (!phys.airborne) {
      this.wasAirbornePrevTick = false;
      this.airWBlockedUntilRelease = wHeld;
      this.airSBlockedUntilRelease = sHeld;
    } else {
      if (!this.wasAirbornePrevTick) {
        this.airWBlockedUntilRelease = wHeld;
        this.airSBlockedUntilRelease = sHeld;
      }
      if (!wHeld) this.airWBlockedUntilRelease = false;
      if (!sHeld) this.airSBlockedUntilRelease = false;
      this.wasAirbornePrevTick = true;
    }

    let keyFlip = 0;
    if (wHeld && !this.airWBlockedUntilRelease) keyFlip += 1;
    if (sHeld && !this.airSBlockedUntilRelease) keyFlip -= 1;
    const gpFlip = Math.abs(gpRightY) > 0.2 ? -gpRightY : 0;
    const flip = THREE.MathUtils.clamp((this.touchInput.flip ?? 0) + gpFlip + keyFlip, -1, 1);

    let grab: GrabType = this.touchInput.grab ?? gpGrab;
    if (this.keys.has('Digit1')) grab = 'indy';
    else if (this.keys.has('Digit2')) grab = 'mute';
    else if (this.keys.has('Digit3')) grab = 'method';

    const jumpPressed = this.jumpEdgeQueued;
    this.jumpEdgeQueued = false;

    return {
      steer,
      push: Boolean(this.touchInput.push || wHeld || gpPush),
      brake: Boolean(this.touchInput.brake || sHeld || gpBrake),
      tuck: Boolean(
        this.touchInput.tuck || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || gpTuck
      ),
      jumpPressed,
      jumpHeld: Boolean(this.touchInput.jumpHeld || this.keys.has('Space') || gpJumpHeld),
      spin,
      flip,
      drift: Boolean(this.touchInput.drift || this.keys.has('KeyF') || gpDrift),
      ability: Boolean(this.touchInput.ability || this.keys.has('KeyG')),
      grab,
    };
  }

  private registerComboAction(
    label: string,
    basePoints: number,
    baseHonor: number,
    playFeedback = true
  ): void {
    const finalPoints = Math.round(basePoints * this.comboMultiplier);
    this.totalScore += finalPoints;
    this.honorEarnedRun += baseHonor;
    this.comboPoints += finalPoints;
    this.comboTimer = this.comboMaxWindow;
    this.comboMultiplier = Math.min(8, this.comboMultiplier + 1);

    this.lastTrickLabel =
      this.comboMultiplier > 2
        ? `${label} · ${this.comboMultiplier - 1}x COMBO (+${finalPoints})`
        : `${label} +${finalPoints}`;
    this.lastTrickBannerTimer = 2.6;

    if (playFeedback) {
      this.audio.playToneFeedback('honor');
      if (this.comboMultiplier >= 3) {
        this.audio.playFoley('combo', this.comboMultiplier);
      }
    }
  }

  private triggerCrashFlow(reason: string): void {
    const phys = this.physics.state;
    if (phys.crashed) return;
    this.physics.triggerCrash(reason);
    this.crashTriggeredLocally = true;
    this.crashDelayTimer = 0.55;
    this.crashModalReady = false;
    this.comboMultiplier = 1;
    this.comboPoints = 0;
    this.comboTimer = 0;
    this.particles.emitBurst(phys.pos, 48, 7.6, false);
    this.audio.playFoley('crash', 1.0);
  }

  private stepSimulationTick(rawDt: number): string {
    const phys = this.physics.state;

    if (!this.paused && !this.runFinished) {
      if (!phys.crashed) {
        this.elapsedSec += rawDt;
      }

      if (this.bearGrowlCooldown > 0) this.bearGrowlCooldown -= rawDt;
      if (this.carveComboCooldown > 0) this.carveComboCooldown -= rawDt;

      // Sync crash delay if crashed internally by PhysicsEngine (crevasse / bad flip landing)
      if (phys.crashed && !this.crashTriggeredLocally) {
        this.crashTriggeredLocally = true;
        this.crashDelayTimer = 0.55;
        this.crashModalReady = false;
        this.comboMultiplier = 1;
        this.comboPoints = 0;
        this.comboTimer = 0;
        this.particles.emitBurst(phys.pos, 44, 7.2, false);
        this.audio.playFoley('crash', 1.0);
      }

      if (phys.crashed && !this.crashModalReady) {
        this.crashDelayTimer -= rawDt;
        if (this.crashDelayTimer <= 0) {
          this.crashModalReady = true;
        }
      }

      if (this.hitstopTimer > 0) {
        this.hitstopTimer = Math.max(0, this.hitstopTimer - rawDt);
      } else {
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

        // Process trick landings, jibs, gates, obstacles, hazards, and mission rules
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
          ['snowboard', 'hover', 'jetboard', 'sawboard', 'snowskate'].includes(this.equipment.category);
        this.particles.update(rawDt, phys, isBoard, this.camera, this.equipment.visualFx);
      }
    }

    // Update sky dome, distant Matterhorn peaks, cloud sea & camera rig
    this.skyVista.update(rawDt, this.elapsedSec, phys.pos);
    const chaserDist = this.world.getChaserDistance(phys.pos.x, phys.pos.z);
    this.rig.setNightChaserDistance(chaserDist);
    this.rig.update(rawDt, phys);

    // Trigger bear growl when predator closes within 24m
    if (
      !this.paused &&
      !phys.crashed &&
      !this.runFinished &&
      chaserDist !== null &&
      chaserDist < 24 &&
      this.bearGrowlCooldown <= 0
    ) {
      this.bearGrowlCooldown = 3.2;
      this.audio.playFoley('bear-growl', 0.9);
    }

    // Update optical post-processing pass uniforms (speed fringe, frost crystal, combo aura, shockwave, danger pulse)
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

      const blizzardFrost = this.runConfig.weather === 'nevasca' ? 0.52 : 0.0;
      const powderFrost = phys.surface === 'powder' ? 0.24 : 0.0;
      const carveFrost =
        !phys.airborne && Math.abs(phys.leanAngle) > 0.38
          ? THREE.MathUtils.clamp((Math.abs(phys.leanAngle) - 0.38) * 0.65, 0, 0.38)
          : 0.0;
      u.uFrostIntensity.value = THREE.MathUtils.clamp(blizzardFrost + powderFrost + carveFrost, 0, 1);

      u.uComboGlow.value = phys.grinding
        ? 0.85
        : this.comboMultiplier >= 3
          ? Math.min(0.78, (this.comboMultiplier - 2) * 0.14)
          : 0.0;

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
      grinding: phys.grinding,
      inResortZone: biome.inResortZone,
    });

    return biome.name;
  }

  private renderAndRefreshTelemetry(rawDt: number, biomeName: string, forceHud = false): void {
    const phys = this.physics.state;
    const cfg: GraphicsPresetConfig = GRAPHICS_PRESETS[this.graphicsPreset];
    this.renderer.info.reset();

    // Opaque half-res depth pre-pass for soft snow particles (overrideMaterial + zero shadow re-bake + sky/VFX hidden)
    if (this.depthTarget && this.depthShared.uHasDepth.value > 0.5) {
      const vfxGroup = this.particles.getVfxRootGroup();
      const prevShadowAuto = this.renderer.shadowMap.autoUpdate;
      vfxGroup.visible = false;
      this.skyVista.setVisible(false);
      this.skyVista.setGodRaysPassVisible(false);
      this.rig.setHeadlampBeamVisible(false);
      this.renderer.shadowMap.autoUpdate = false;
      const prevOverride = this.scene.overrideMaterial;
      this.scene.overrideMaterial = this.depthPrepassMat;
      const prevTarget = this.renderer.getRenderTarget();
      try {
        this.renderer.setRenderTarget(this.depthTarget);
        this.renderer.clear(true, true, false);
        this.renderer.render(this.scene, this.camera);
      } finally {
        this.renderer.setRenderTarget(prevTarget);
        this.scene.overrideMaterial = prevOverride;
        this.renderer.shadowMap.autoUpdate = prevShadowAuto;
        vfxGroup.visible = true;
        this.skyVista.setVisible(true);
        this.skyVista.setGodRaysPassVisible(true);
        this.rig.setHeadlampBeamVisible(true);
      }
    }

    if (this.useBloom && this.composer) {
      this.composer.render(rawDt);
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    const effectiveCrashed = phys.crashed && this.crashModalReady;

    // Notify completion/crash once (after dramatic crash delay)
    if ((effectiveCrashed || this.runFinished) && !this.completionNotified) {
      this.completionNotified = true;
      this.callbacks.onRunComplete({
        honorEarned: Math.round(this.honorEarnedRun),
        score: Math.round(this.totalScore),
        elapsedSec: Number(this.elapsedSec.toFixed(2)),
        missionComplete: this.missionComplete,
        crashed: effectiveCrashed,
      });
    }

    const nowMs = performance.now();
    if (forceHud || nowMs - this.lastHudMs >= 80 || effectiveCrashed || this.runFinished) {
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
        preset: this.graphicsPreset,
        shaderTier: cfg.shaderTier,
        effectiveDpr: this.effectiveDpr,
        dynamicResScale: this.dynamicResScale,
        shadowsEnabled: this.renderer.shadowMap.enabled,
        iblEnabled: Boolean(this.scene.environment),
        gpuLabel: this.hardwareProfile.gpuLabel,
        recommendedPreset: this.hardwareProfile.recommendedPreset,
        textureSize: this.softGL ? 256 : cfg.textureSize,
        msaaSamples: this.currentPostSamples > 0 ? this.currentPostSamples : 0,
        depthParticlesEnabled: Boolean(this.depthTarget && this.depthShared.uHasDepth.value > 0.5),
        godRaysEnabled: cfg.enableGodRays && this.runConfig.weather !== 'nevasca',
        comboMultiplier: this.comboMultiplier,
        grinding: phys.grinding,
        isIOS: this.hardwareProfile.isIOS,
        canvasWidth: this.renderer.domElement.width,
        canvasHeight: this.renderer.domElement.height,
      };
    }
  }

  private stepSimulationSeconds = (seconds: number, holdKeys: string[] = []): AlpenDiagnostics | undefined => {
    if (this.disposed || this.contextLost) return undefined;
    const added: string[] = [];
    for (const code of holdKeys) {
      if (!this.keys.has(code)) {
        this.keys.add(code);
        added.push(code);
      }
      if (code === 'Space') {
        this.jumpEdgeQueued = true;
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

    if (this.contextLost) {
      this.lastFrameMs = nowMs;
      return;
    }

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

    // Dynamic resolution scaler for steady frame pacing
    if (
      this.dynamicResolutionEnabled &&
      !this.softGL &&
      !this.paused &&
      !this.runFinished &&
      this.elapsedSec > 2.0
    ) {
      this.dynResCheckAccum += rawDt;
      if (this.dynResCooldown > 0) {
        this.dynResCooldown -= rawDt;
      }
      if (this.dynResCheckAccum >= 1.2) {
        this.dynResCheckAccum = 0;
        if (this.currentFps > 0 && this.currentFps < 42 && this.dynamicResScale > 0.62) {
          this.dynamicResScale = Math.max(0.62, Number((this.dynamicResScale - 0.08).toFixed(2)));
          this.dynResCooldown = 2.5;
          this.applyResolutionAndComposerSize();
        } else if (
          this.currentFps >= 55 &&
          this.dynamicResScale < 1.0 &&
          this.dynResCooldown <= 0
        ) {
          this.dynamicResScale = Math.min(1.0, Number((this.dynamicResScale + 0.06).toFixed(2)));
          this.dynResCooldown = 2.5;
          this.applyResolutionAndComposerSize();
        }
      }
    }

    const biomeName = this.stepSimulationTick(rawDt);
    this.renderAndRefreshTelemetry(rawDt, biomeName);
  };

  private evaluateEvents(dt: number): void {
    const phys = this.physics.state;
    const absZ = phys.pos.z + this.world.getOriginZ();

    if (this.lastTrickBannerTimer > 0) this.lastTrickBannerTimer -= dt;
    if (this.rivalPushCooldown > 0) {
      this.rivalPushCooldown = Math.max(0, this.rivalPushCooldown - dt);
    }
    if (this.hazardBannerTimer > 0) {
      this.hazardBannerTimer -= dt;
      if (this.hazardBannerTimer <= 0) this.hazardBanner = null;
    }

    if (phys.dashTriggered) {
      this.audio.playFoley('grind-lock', 0.6);
    }
    if (
      this.equipment.ability?.id === 'lateral-dash' &&
      phys.abilityActive &&
      this.rivalPushCooldown <= 0
    ) {
      const pushed = this.multiplayer.pushNearbyRivals(
        phys.pos.x,
        phys.pos.z,
        phys.dashPulseDirX,
        5.8
      );
      if (pushed > 0) {
        this.rivalPushCooldown = 0.45;
        this.audio.playFoley('land', 0.85);
        this.registerComboAction(
          'DASH LATERAL · RIVAL EMPURRADO',
          180 * pushed,
          30 * pushed,
          true
        );
      }
    }

    // Combo window decay (frozen during air tricks or rail grinds)
    if (this.comboTimer > 0 && !phys.crashed) {
      if (!phys.airborne && !phys.grinding) {
        this.comboTimer -= dt;
      }
      if (this.comboTimer <= 0) {
        this.comboTimer = 0;
        this.comboMultiplier = 1;
        this.comboPoints = 0;
      }
    }

    // Rail / Box / Log grind snap, ongoing HDR sparks & completion
    if (phys.justLockedGrind) {
      this.particles.emitBurst(phys.pos, 18, 6.2, true);
      this.audio.playFoley('grind-lock', 0.9);
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.032);
      if (this.comboTimer > 0) {
        this.comboTimer = this.comboMaxWindow;
      }
    }

    if (phys.grinding && !phys.crashed) {
      this.grindSparkAccum += dt;
      if (this.grindSparkAccum >= 0.055) {
        this.grindSparkAccum = 0;
        this.particles.emitBurst(phys.pos, 3, 4.2, true);
      }
    }

    if (phys.justExitedGrind) {
      this.registerComboAction(
        phys.justExitedGrind.label,
        phys.justExitedGrind.points,
        phys.justExitedGrind.honor
      );
    }

    // Landing impact burst & foley
    if (phys.justLandedImpact > 0.35 && !phys.crashed) {
      const burstCount = Math.round(14 + phys.justLandedImpact * 22);
      this.particles.emitBurst(phys.pos, burstCount, 4.5 + phys.justLandedImpact * 3.5, false);
      this.audio.playFoley('land', phys.justLandedImpact);
      if (phys.justLandedImpact > 0.78) {
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.028);
      }
    }

    // Distance & Carving G-force score + Honor
    if (!phys.crashed) {
      this.totalScore += phys.speedMs * dt * 0.85;
      if (!phys.airborne && !phys.grinding && phys.gForce > 1.35 && phys.speedKmh > 52) {
        const gMult = 1 + (this.apparel.perk.carveGHonorBonus ?? 0);
        this.gForceHonorAccum += dt * phys.gForce * 14 * gMult;
        if (this.gForceHonorAccum >= 20) {
          const chunk = Math.floor(this.gForceHonorAccum);
          this.gForceHonorAccum -= chunk;
          this.honorEarnedRun += chunk;
          this.totalScore += chunk * 3;
          if (phys.gForce > 1.55 && this.carveComboCooldown <= 0) {
            this.carveComboCooldown = 2.0;
            this.comboTimer = this.comboMaxWindow;
          }
        }
      }
    }

    // Trick landed
    if (phys.lastLandedTrick) {
      this.registerComboAction(
        phys.lastLandedTrick.label,
        phys.lastLandedTrick.points,
        phys.lastLandedTrick.honor
      );

      if (
        this.runConfig.mode === 'academy' &&
        this.runConfig.missionId === 'M6' &&
        !this.missionComplete
      ) {
        const lbl = phys.lastLandedTrick.label;
        const hasSpinOrFlip =
          lbl.includes('180') ||
          lbl.includes('360') ||
          lbl.includes('540') ||
          lbl.includes('FLIP');
        const hasGrab =
          lbl.includes('INDY') ||
          lbl.includes('MUTE') ||
          lbl.includes('METHOD');
        if (hasSpinOrFlip && hasGrab) {
          this.completeAcademyMission();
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
          this.registerComboAction('PORTÃO LIMPO', 140, 18, false);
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
          this.registerComboAction('VALA SUPERADA', 650, 400);
          this.hazardBanner = 'VALA ENORME SUPERADA · +400 HONRA';
          this.hazardBannerTimer = 3.0;
        }
      }
    }

    const chaser = this.world.getChaser();
    if (chaser && !phys.crashed && Math.hypot(phys.pos.x - chaser.x, absZ - chaser.absZ) < 2.6) {
      this.triggerCrashFlow('O urso te alcançou na Noite Tenebrosa! Corra mais!');
    }

    // Bear Hazard Check (Near-miss +500 HP / Crash)
    for (const b of this.world.getBears()) {
      const dist = Math.hypot(phys.pos.x - b.currentX, absZ - b.absZ);
      if (dist < 2.15 && !phys.airborne && !phys.crashed) {
        this.triggerCrashFlow('Colisão com Urso Alpino no Backcountry Ridge!');
      } else if (!b.nearMissAwarded && dist < 7.5 && absZ < b.absZ - 1.5 && !phys.crashed) {
        b.nearMissAwarded = true;
        this.registerComboAction('QUASE URSO!', 750, 500);
        this.hazardBanner = 'QUASE URSO! DESVIO ÉPICO · +500 HONRA';
        this.hazardBannerTimer = 3.0;
        this.audio.playFoley('bear-growl', 0.75);
      }
    }

    // Full obstacle collision (Trees, Granite Boulders, Chalets, Chairlift Towers)
    if (!phys.crashed && !phys.grinding) {
      const obstacleHit = this.world.checkObstacleCollision(phys.pos.x, phys.pos.y, phys.pos.z);
      if (obstacleHit.hit) {
        if (
          this.equipment.ability?.id === 'snow-tank' &&
          obstacleHit.kind === 'rock' &&
          obstacleHit.rockSlot !== undefined &&
          this.world.smashRockSlot(obstacleHit.rockSlot)
        ) {
          phys.trauma = Math.min(1, phys.trauma + 0.28);
          phys.justSmashedObstacle = true;
          this.audio.playFoley('land', 0.95);
          this.registerComboAction('TANQUE DE NEVE · PEDRA QUEBRADA', 140, 22, true);
        } else {
          this.triggerCrashFlow(obstacleHit.reason);
        }
      }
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

    const ab = this.equipment.ability;
    let abilityKind: TelemetrySnapshot['abilityKind'] = 'none';
    let abilityRatio = 0;
    let abilityHasActiveTrigger = false;
    if (ab) {
      switch (ab.id) {
        case 'afterburner':
          abilityKind = 'heat';
          abilityRatio = Number(phys.abilityHeat.toFixed(2));
          abilityHasActiveTrigger = true;
          break;
        case 'lateral-dash':
          abilityKind = 'energy';
          abilityRatio = Number(phys.abilityEnergy.toFixed(2));
          abilityHasActiveTrigger = true;
          break;
        case 'quick-zigzag':
          abilityKind = 'energy';
          abilityRatio = Number(phys.abilityCooldownRatio.toFixed(2));
          abilityHasActiveTrigger = true;
          break;
        case 'levitation':
          abilityKind = 'glide';
          abilityRatio = Number(phys.glideRemainingRatio.toFixed(2));
          abilityHasActiveTrigger = false;
          break;
        default:
          abilityKind = 'passive';
          abilityRatio = phys.abilityActive ? 1 : 0.4;
          abilityHasActiveTrigger = false;
          break;
      }
    }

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
      airFlipDeg: Math.round(THREE.MathUtils.radToDeg(phys.airFlipAccumRad)),
      currentGrab: phys.activeGrab,
      grinding: phys.grinding,
      grindLabel: phys.grindLabel,
      lastTrickLabel: this.lastTrickBannerTimer > 0 ? this.lastTrickLabel : '',
      comboScore: Math.round(this.totalScore),
      comboMultiplier: this.comboMultiplier,
      comboPoints: this.comboPoints,
      comboTimerRatio:
        this.comboTimer > 0 ? Number((this.comboTimer / this.comboMaxWindow).toFixed(2)) : 0,
      totalScore: Math.round(this.totalScore),
      honorEarnedRun: Math.round(this.honorEarnedRun),
      biomeName,
      surfaceName: surfaceLabels[phys.surface] ?? 'Neve',
      courseAheadHint: this.world.getCourseAheadHint(absZ),
      gamepadConnected: this.gamepadConnected,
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
      crashed: phys.crashed && this.crashModalReady,
      crashReason: phys.crashReason,
      runFinished: this.runFinished,
      finishSummary: this.finishSummary,
      liveRankings,
      peerCount: this.multiplayer.getConnectedPeerCount(),
      abilityName: ab?.name ?? '',
      abilityActive: phys.abilityActive,
      abilityKind,
      abilityRatio,
      abilityOverheated: phys.abilityOverheated,
      abilityHasActiveTrigger,
    });
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    for (const id of this.orientationTimers) {
      window.clearTimeout(id);
    }
    this.orientationTimers = [];
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    if (window.__ALPEN_STEP_SIM__ === this.stepSimulationSeconds) {
      delete window.__ALPEN_STEP_SIM__;
    }
    window.removeEventListener('keydown', this.onKeyDown, true);
    window.removeEventListener('keyup', this.onKeyUp, true);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('orientationchange', this.onOrientationChange);
    window.visualViewport?.removeEventListener('resize', this.onResize);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onWebGLContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onWebGLContextRestored);
    this.skyVista.dispose();
    this.world.dispose();
    this.rig.dispose();
    this.particles.dispose();
    this.multiplayer.dispose();
    this.disposePostProcessing();
    this.disposeDepthTarget();
    this.depthPrepassMat.dispose();
    if (this.envRT) {
      this.envRT.dispose();
      this.envRT = null;
    }
    disposeRendererTextureSuites(this.renderer);
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
