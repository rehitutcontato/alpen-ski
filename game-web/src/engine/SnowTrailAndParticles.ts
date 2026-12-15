import * as THREE from 'three';
import { GRAPHICS_PRESETS } from '../data/catalog';
import { EquipmentItem, GraphicsPreset, TimeOfDay, WeatherType } from '../types/game';
import {
  AlpenTextureSuite,
  createAlpenTextureSuite,
  DEPTH_FADE_GLSL,
  DepthSharedUniforms,
} from './AlpenVfxAndPost';
import { PhysicsState } from './PhysicsEngine';

const MAX_TRAIL_SEGMENTS = 220;
const SPRAY_COUNT = 220;
const PLUME_COUNT = 150;
const SPARK_COUNT = 96;
const SNOWFALL_COUNT = 240;
const STREAK_COUNT = 44;

export class SnowTrailAndParticles {
  private scene: THREE.Scene;
  private vfxRootGroup = new THREE.Group();

  private texSuite: AlpenTextureSuite;
  private ownsTexSuite = false;
  private depthShared: DepthSharedUniforms;

  // 1. 3-value carved snow-trench ribbons (left & right ski/edge tracks)
  private leftRibbonGeo: THREE.BufferGeometry;
  private rightRibbonGeo: THREE.BufferGeometry;
  private ribbonMat: THREE.ShaderMaterial;
  private leftRibbon: THREE.Mesh;
  private rightRibbon: THREE.Mesh;
  private leftPts: THREE.Vector3[] = [];
  private rightPts: THREE.Vector3[] = [];
  private ptPool: THREE.Vector3[] = [];
  private lastSamplePos = new THREE.Vector3(9999, 9999, 9999);
  private activeTrailSegments = 180;

  // 2. Top-lit directional volumetric powder rooster-tail plumes (DepthTexture soft-particles)
  private plumeGeo: THREE.BufferGeometry;
  private plumeMat: THREE.ShaderMaterial;
  private plumePoints: THREE.Points;
  private plumePos = new Float32Array(PLUME_COUNT * 3);
  private plumeVel = new Float32Array(PLUME_COUNT * 3);
  private plumeLife = new Float32Array(PLUME_COUNT);
  private plumeScale = new Float32Array(PLUME_COUNT);
  private plumeAlpha = new Float32Array(PLUME_COUNT);
  private plumeMaxLife = new Float32Array(PLUME_COUNT);
  private plumeCursor = 0;
  private hasLivePlumes = false;

  // 3. Ballistic snow clods + 4-point ice crystal glints
  private sprayGeo: THREE.BufferGeometry;
  private sprayMat: THREE.ShaderMaterial;
  private sprayPoints: THREE.Points;
  private sprayPos = new Float32Array(SPRAY_COUNT * 3);
  private sprayVel = new Float32Array(SPRAY_COUNT * 3);
  private sprayLife = new Float32Array(SPRAY_COUNT);
  private sprayScale = new Float32Array(SPRAY_COUNT);
  private sprayAlpha = new Float32Array(SPRAY_COUNT);
  private sprayKind = new Float32Array(SPRAY_COUNT);
  private sprayCursor = 0;
  private hasLiveSprays = false;

  // 4. HDR metallic rail-grind & impact sparks (selective bloom trigger > 1.2)
  private sparkGeo: THREE.BufferGeometry;
  private sparkMat: THREE.ShaderMaterial;
  private sparkPoints: THREE.Points;
  private sparkPos = new Float32Array(SPARK_COUNT * 3);
  private sparkVel = new Float32Array(SPARK_COUNT * 3);
  private sparkLife = new Float32Array(SPARK_COUNT);
  private sparkScale = new Float32Array(SPARK_COUNT);
  private sparkAlpha = new Float32Array(SPARK_COUNT);
  private sparkCursor = 0;
  private hasLiveSparks = false;

  // 5. Velocity-streaked 3D instanced snowfall quads (1 draw call!)
  private snowMesh: THREE.InstancedMesh;
  private snowMat: THREE.ShaderMaterial;
  private snowPos = new Float32Array(SNOWFALL_COUNT * 3);
  private snowSeed = new Float32Array(SNOWFALL_COUNT);

  // 6. Peripheral high-speed wind streaks
  private streakGeo: THREE.BufferGeometry;
  private streakLines: THREE.LineSegments;
  private streakPos = new Float32Array(STREAK_COUNT * 6);
  private streakSeeds = new Float32Array(STREAK_COUNT * 3);

  private particleScale = 0.8;
  private weather: WeatherType;
  private timeOfDay: TimeOfDay;

  // Zero-alloc scratch vectors/matrices
  private tmpRight = new THREE.Vector3();
  private tmpFwd = new THREE.Vector3();
  private tmpBase = new THREE.Vector3();
  private tmpOffset = new THREE.Vector3();
  private tmpCamDir = new THREE.Vector3();
  private tmpRelVel = new THREE.Vector3();
  private tmpUpVec = new THREE.Vector3();
  private tmpRightVec = new THREE.Vector3();
  private tmpMat = new THREE.Matrix4();
  private tmpPosVec = new THREE.Vector3();

  constructor(
    scene: THREE.Scene,
    preset: GraphicsPreset,
    weather: WeatherType,
    timeOfDay: TimeOfDay = 'dia',
    texSuite?: AlpenTextureSuite,
    depthShared?: DepthSharedUniforms
  ) {
    this.scene = scene;
    this.weather = weather;
    this.timeOfDay = timeOfDay;
    const cfg = GRAPHICS_PRESETS[preset];
    this.particleScale = cfg.particleScale;
    this.activeTrailSegments = cfg.trailSegments;

    if (texSuite) {
      this.texSuite = texSuite;
    } else {
      this.texSuite = createAlpenTextureSuite(preset === 'baixo' || preset === 'potato');
      this.ownsTexSuite = true;
    }

    this.depthShared = depthShared ?? {
      tDepth: { value: null },
      uResolution: { value: new THREE.Vector2(1280, 720) },
      uCameraNear: { value: 0.14 },
      uCameraFar: { value: 6500 },
      uHasDepth: { value: 0.0 },
    };

    this.scene.add(this.vfxRootGroup);

    // 1. 3-Value Carved Snow-Trench Ribbons
    this.ribbonMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      uniforms: {
        uGrooveColor: { value: new THREE.Color(0x6fa0d6) },
        uLipColor: { value: new THREE.Color(0xf6faff) },
        uRiderPos: { value: new THREE.Vector3() },
        uForwardDir: { value: new THREE.Vector3(0, 0, -1) },
        uNightMask: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uGrooveColor;
        uniform vec3 uLipColor;
        uniform vec3 uRiderPos;
        uniform vec3 uForwardDir;
        uniform float uNightMask;
        varying vec2 vUv;
        varying vec3 vWorldPos;
        void main() {
          float distFromCenter = abs(vUv.y - 0.5) * 2.0;
          float innerGroove = 1.0 - smoothstep(0.15, 0.55, distFromCenter);
          float lipBand = smoothstep(0.45, 0.72, distFromCenter) * (1.0 - smoothstep(0.75, 1.0, distFromCenter));
          float edgeFade = 1.0 - smoothstep(0.82, 1.0, distFromCenter);
          float ageFade = smoothstep(0.0, 0.25, vUv.x);

          vec3 col = mix(uGrooveColor, uLipColor, clamp(lipBand * 0.95 + 0.12, 0.0, 1.0));
          float alpha = (innerGroove * 0.56 + lipBand * 0.42) * edgeFade * ageFade;

          if (uNightMask > 0.5) {
            vec3 toFrag = normalize(vWorldPos - uRiderPos + vec3(1e-5));
            float cone = smoothstep(0.55, 0.92, dot(toFrag, normalize(uForwardDir + vec3(1e-5))));
            float distAtten = 1.0 - smoothstep(8.0, 58.0, length(vWorldPos - uRiderPos));
            float light = 0.08 + cone * distAtten * 0.92;
            col *= light;
            alpha *= (0.35 + light * 0.65);
          }

          if (alpha < 0.01) discard;
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });

    this.leftRibbonGeo = this.createRibbonGeometry();
    this.rightRibbonGeo = this.createRibbonGeometry();
    this.leftRibbonGeo.setDrawRange(0, 0);
    this.rightRibbonGeo.setDrawRange(0, 0);
    this.leftRibbon = new THREE.Mesh(this.leftRibbonGeo, this.ribbonMat);
    this.rightRibbon = new THREE.Mesh(this.rightRibbonGeo, this.ribbonMat);
    this.leftRibbon.frustumCulled = false;
    this.rightRibbon.frustumCulled = false;
    this.vfxRootGroup.add(this.leftRibbon, this.rightRibbon);

    // 2. Top-Lit Directional Volumetric Powder Rooster-Tail Billows + DepthTexture Soft Particles
    this.plumePos.fill(-99999);
    this.plumeGeo = new THREE.BufferGeometry();
    this.plumeGeo.setAttribute('position', new THREE.BufferAttribute(this.plumePos, 3));
    this.plumeGeo.setAttribute('aScale', new THREE.BufferAttribute(this.plumeScale, 1));
    this.plumeGeo.setAttribute('aAlpha', new THREE.BufferAttribute(this.plumeAlpha, 1));

    this.plumeMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uPuffTex: { value: this.texSuite.powderPuffTex },
        uShadowColor: { value: new THREE.Color(0xdbeafe) },
        uLitColor: { value: new THREE.Color(0xffffff) },
        uRiderPos: { value: new THREE.Vector3() },
        uForwardDir: { value: new THREE.Vector3(0, 0, -1) },
        uNightMask: { value: 0 },
        uMaxPointSize: { value: 38.0 },
        tDepth: this.depthShared.tDepth,
        uResolution: this.depthShared.uResolution,
        uCameraNear: this.depthShared.uCameraNear,
        uCameraFar: this.depthShared.uCameraFar,
        uHasDepth: this.depthShared.uHasDepth,
      },
      vertexShader: /* glsl */ `
        attribute float aScale;
        attribute float aAlpha;
        uniform float uMaxPointSize;
        varying float vAlpha;
        varying vec3 vWorldPos;
        void main() {
          vAlpha = aAlpha;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vec4 mv = viewMatrix * wp;
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp(aScale * (200.0 / max(1.0, -mv.z)), 2.0, uMaxPointSize);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uPuffTex;
        uniform vec3 uShadowColor;
        uniform vec3 uLitColor;
        uniform vec3 uRiderPos;
        uniform vec3 uForwardDir;
        uniform float uNightMask;
        varying float vAlpha;
        varying vec3 vWorldPos;
        ${DEPTH_FADE_GLSL}
        void main() {
          vec4 p = texture2D(uPuffTex, gl_PointCoord);
          float softDepth = smoothstep(0.0, 0.72, alpenSceneDepthDiff());
          float alpha = p.a * vAlpha * 0.48 * softDepth;
          vec3 col = mix(uShadowColor, uLitColor, p.r);

          if (uNightMask > 0.5) {
            vec3 toPuff = normalize(vWorldPos - uRiderPos + vec3(1e-5));
            float cone = smoothstep(0.50, 0.90, dot(toPuff, normalize(uForwardDir + vec3(1e-5))));
            float distAtten = 1.0 - smoothstep(6.0, 52.0, length(vWorldPos - uRiderPos));
            float beam = 0.06 + cone * distAtten * 1.1;
            col *= beam;
            alpha *= (0.28 + cone * distAtten * 0.72);
          }

          if (alpha < 0.015) discard;
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    this.plumePoints = new THREE.Points(this.plumeGeo, this.plumeMat);
    this.plumePoints.frustumCulled = false;
    this.vfxRootGroup.add(this.plumePoints);

    // 3. Ballistic Snow Chunks & 4-Point Ice Crystal Glints
    this.sprayPos.fill(-99999);
    this.sprayGeo = new THREE.BufferGeometry();
    this.sprayGeo.setAttribute('position', new THREE.BufferAttribute(this.sprayPos, 3));
    this.sprayGeo.setAttribute('aScale', new THREE.BufferAttribute(this.sprayScale, 1));
    this.sprayGeo.setAttribute('aAlpha', new THREE.BufferAttribute(this.sprayAlpha, 1));
    this.sprayGeo.setAttribute('aKind', new THREE.BufferAttribute(this.sprayKind, 1));

    this.sprayMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uPuffTex: { value: this.texSuite.powderPuffTex },
        uGlintTex: { value: this.texSuite.iceGlintTex },
        uBaseColor: { value: new THREE.Color(0xf8fbff) },
        uGlintColor: { value: new THREE.Color(0xdbf3ff) },
        uRiderPos: { value: new THREE.Vector3() },
        uForwardDir: { value: new THREE.Vector3(0, 0, -1) },
        uNightMask: { value: 0 },
        uMaxPointSize: { value: 20.0 },
      },
      vertexShader: /* glsl */ `
        attribute float aScale;
        attribute float aAlpha;
        attribute float aKind;
        uniform float uMaxPointSize;
        varying float vAlpha;
        varying float vKind;
        varying vec3 vWorldPos;
        void main() {
          vAlpha = aAlpha;
          vKind = aKind;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vec4 mv = viewMatrix * wp;
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp(aScale * (185.0 / max(1.0, -mv.z)), 1.5, uMaxPointSize);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uPuffTex;
        uniform sampler2D uGlintTex;
        uniform vec3 uBaseColor;
        uniform vec3 uGlintColor;
        uniform vec3 uRiderPos;
        uniform vec3 uForwardDir;
        uniform float uNightMask;
        varying float vAlpha;
        varying float vKind;
        varying vec3 vWorldPos;
        void main() {
          vec4 sampleClump = texture2D(uPuffTex, gl_PointCoord);
          vec4 sampleGlint = texture2D(uGlintTex, gl_PointCoord);
          float isGlint = step(0.55, vKind);
          float shape = mix(sampleClump.a, sampleGlint.a, isGlint);
          vec3 col = mix(uBaseColor * (0.75 + sampleClump.r * 0.35), uGlintColor * 1.18, isGlint);

          float alpha = shape * vAlpha;
          if (uNightMask > 0.5) {
            vec3 toPt = normalize(vWorldPos - uRiderPos + vec3(1e-5));
            float cone = smoothstep(0.45, 0.90, dot(toPt, normalize(uForwardDir + vec3(1e-5))));
            float distAtten = 1.0 - smoothstep(4.0, 46.0, length(vWorldPos - uRiderPos));
            float beam = 0.08 + cone * distAtten * 1.15;
            col *= beam;
            alpha *= (0.3 + cone * distAtten * 0.7);
          }

          if (alpha < 0.015) discard;
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    this.sprayPoints = new THREE.Points(this.sprayGeo, this.sprayMat);
    this.sprayPoints.frustumCulled = false;
    this.vfxRootGroup.add(this.sprayPoints);

    // 4. HDR Grind Sparks & Impact Glints (triggers selective HDR bloom!)
    this.sparkPos.fill(-99999);
    this.sparkGeo = new THREE.BufferGeometry();
    this.sparkGeo.setAttribute('position', new THREE.BufferAttribute(this.sparkPos, 3));
    this.sparkGeo.setAttribute('aScale', new THREE.BufferAttribute(this.sparkScale, 1));
    this.sparkGeo.setAttribute('aAlpha', new THREE.BufferAttribute(this.sparkAlpha, 1));

    this.sparkMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uGlintTex: { value: this.texSuite.iceGlintTex },
      },
      vertexShader: /* glsl */ `
        attribute float aScale;
        attribute float aAlpha;
        varying float vAlpha;
        void main() {
          vAlpha = aAlpha;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp(aScale * (210.0 / max(1.0, -mv.z)), 2.0, 26.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uGlintTex;
        varying float vAlpha;
        void main() {
          vec4 g = texture2D(uGlintTex, gl_PointCoord);
          float a = g.a * vAlpha;
          if (a < 0.02) discard;
          vec3 col = mix(vec3(1.8, 0.72, 0.14), vec3(2.4, 1.85, 0.85), g.r);
          gl_FragColor = vec4(col, a);
        }
      `,
    });
    this.sparkPoints = new THREE.Points(this.sparkGeo, this.sparkMat);
    this.sparkPoints.frustumCulled = false;
    this.vfxRootGroup.add(this.sparkPoints);

    // 5. Velocity-Streaked 3D Snowfall Quads (1 draw call!)
    for (let i = 0; i < SNOWFALL_COUNT; i++) {
      this.snowPos[i * 3] = (Math.random() - 0.5) * 76;
      this.snowPos[i * 3 + 1] = Math.random() * 28 - 4;
      this.snowPos[i * 3 + 2] = (Math.random() - 0.5) * 76;
      this.snowSeed[i] = 0.65 + Math.random() * 0.7;
    }
    const flakeGeo = new THREE.PlaneGeometry(1, 1);
    this.snowMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uColor: { value: new THREE.Color(0xf4f8ff) },
        uOpacity: { value: 0.25 },
        uRiderPos: { value: new THREE.Vector3() },
        uForwardDir: { value: new THREE.Vector3(0, 0, -1) },
        uNightMask: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          #ifdef USE_INSTANCING
            vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
          #else
            vec4 wp = modelMatrix * vec4(position, 1.0);
          #endif
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uOpacity;
        uniform vec3 uRiderPos;
        uniform vec3 uForwardDir;
        uniform float uNightMask;
        varying vec2 vUv;
        varying vec3 vWorldPos;
        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float r2 = dot(p, p);
          float alpha = exp(-r2 * 3.6) * max(0.0, 1.0 - r2) * uOpacity;
          vec3 col = uColor;

          if (uNightMask > 0.5) {
            vec3 toFlake = normalize(vWorldPos - uRiderPos + vec3(1e-5));
            float cone = smoothstep(0.45, 0.90, dot(toFlake, normalize(uForwardDir + vec3(1e-5))));
            float distAtten = 1.0 - smoothstep(4.0, 44.0, length(vWorldPos - uRiderPos));
            float beamGlow = 0.14 + cone * distAtten * 1.45;
            col *= beamGlow;
            alpha *= (0.35 + cone * distAtten * 0.85);
          }

          if (alpha < 0.01) discard;
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    this.snowMesh = new THREE.InstancedMesh(flakeGeo, this.snowMat, SNOWFALL_COUNT);
    this.snowMesh.frustumCulled = false;
    this.vfxRootGroup.add(this.snowMesh);

    // 6. Peripheral speed streaks
    for (let i = 0; i < STREAK_COUNT; i++) {
      const ang = (i / STREAK_COUNT) * Math.PI * 2;
      const rad = 3.2 + Math.random() * 3.8;
      this.streakSeeds[i * 3] = Math.cos(ang) * rad;
      this.streakSeeds[i * 3 + 1] = Math.sin(ang) * rad * 0.65 + 1.4;
      this.streakSeeds[i * 3 + 2] = Math.random();
    }
    this.streakGeo = new THREE.BufferGeometry();
    this.streakGeo.setAttribute('position', new THREE.BufferAttribute(this.streakPos, 3));
    const streakMat = new THREE.LineBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.streakLines = new THREE.LineSegments(this.streakGeo, streakMat);
    this.streakLines.frustumCulled = false;
    this.vfxRootGroup.add(this.streakLines);

    this.setWeather(weather);
    this.setTimeOfDay(timeOfDay);
    this.applyGraphics(preset);
  }

  getVfxRootGroup(): THREE.Group {
    return this.vfxRootGroup;
  }

  setDepthShared(depthShared: DepthSharedUniforms): void {
    this.depthShared = depthShared;
    this.plumeMat.uniforms.tDepth = depthShared.tDepth;
    this.plumeMat.uniforms.uResolution = depthShared.uResolution;
    this.plumeMat.uniforms.uCameraNear = depthShared.uCameraNear;
    this.plumeMat.uniforms.uCameraFar = depthShared.uCameraFar;
    this.plumeMat.uniforms.uHasDepth = depthShared.uHasDepth;
  }

  applyTextures(texSuite: AlpenTextureSuite): void {
    this.texSuite = texSuite;
    this.plumeMat.uniforms.uPuffTex.value = texSuite.powderPuffTex;
    this.sprayMat.uniforms.uPuffTex.value = texSuite.powderPuffTex;
    this.sprayMat.uniforms.uGlintTex.value = texSuite.iceGlintTex;
    this.sparkMat.uniforms.uGlintTex.value = texSuite.iceGlintTex;
  }

  emitBurst(pos: THREE.Vector3, count: number, speed = 5.5, isSpark = false): void {
    const scaled = Math.max(2, Math.round(count * Math.max(0.35, this.particleScale)));
    if (isSpark) {
      for (let i = 0; i < scaled; i++) {
        const idx = this.sparkCursor;
        this.sparkCursor = (this.sparkCursor + 1) % SPARK_COUNT;
        const ang = Math.random() * Math.PI * 2;
        const spd = speed * (0.45 + Math.random() * 0.75);
        this.sparkPos[idx * 3] = pos.x + (Math.random() - 0.5) * 0.28;
        this.sparkPos[idx * 3 + 1] = pos.y + 0.1 + Math.random() * 0.16;
        this.sparkPos[idx * 3 + 2] = pos.z + (Math.random() - 0.5) * 0.28;
        this.sparkVel[idx * 3] = Math.cos(ang) * spd;
        this.sparkVel[idx * 3 + 1] = 1.8 + Math.random() * speed * 0.7;
        this.sparkVel[idx * 3 + 2] = Math.sin(ang) * spd;
        this.sparkLife[idx] = 0.25 + Math.random() * 0.28;
        this.sparkScale[idx] = 0.09 + Math.random() * 0.12;
        this.sparkAlpha[idx] = 1.0;
      }
      this.hasLiveSparks = true;
      (this.sparkGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
      (this.sparkGeo.getAttribute('aScale') as THREE.BufferAttribute).needsUpdate = true;
      (this.sparkGeo.getAttribute('aAlpha') as THREE.BufferAttribute).needsUpdate = true;
      return;
    }

    for (let i = 0; i < scaled; i++) {
      const idx = this.sprayCursor;
      this.sprayCursor = (this.sprayCursor + 1) % SPRAY_COUNT;
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.4 + Math.random() * 0.85);
      this.sprayPos[idx * 3] = pos.x + (Math.random() - 0.5) * 0.6;
      this.sprayPos[idx * 3 + 1] = pos.y + 0.2 + Math.random() * 0.35;
      this.sprayPos[idx * 3 + 2] = pos.z + (Math.random() - 0.5) * 0.6;
      this.sprayVel[idx * 3] = Math.cos(ang) * spd;
      this.sprayVel[idx * 3 + 1] = 2.4 + Math.random() * speed * 0.85;
      this.sprayVel[idx * 3 + 2] = Math.sin(ang) * spd;
      this.sprayLife[idx] = 0.5 + Math.random() * 0.45;
      this.sprayScale[idx] = 0.12 + Math.random() * 0.22;
      this.sprayAlpha[idx] = 0.96;
      this.sprayKind[idx] = i % 3 === 0 ? 1.0 : 0.2;
    }
    this.hasLiveSprays = true;
    (this.sprayGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    (this.sprayGeo.getAttribute('aScale') as THREE.BufferAttribute).needsUpdate = true;
    (this.sprayGeo.getAttribute('aAlpha') as THREE.BufferAttribute).needsUpdate = true;
    (this.sprayGeo.getAttribute('aKind') as THREE.BufferAttribute).needsUpdate = true;
  }

  private createRibbonGeometry(): THREE.BufferGeometry {
    const geo = new THREE.BufferGeometry();
    const verts = new Float32Array(MAX_TRAIL_SEGMENTS * 2 * 3);
    const uvs = new Float32Array(MAX_TRAIL_SEGMENTS * 2 * 2);
    const indices: number[] = [];
    for (let i = 0; i < MAX_TRAIL_SEGMENTS - 1; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, c, b, b, c, d);
    }
    for (let i = 0; i < MAX_TRAIL_SEGMENTS; i++) {
      const u = i / (MAX_TRAIL_SEGMENTS - 1);
      uvs[i * 4] = u;
      uvs[i * 4 + 1] = 0;
      uvs[i * 4 + 2] = u;
      uvs[i * 4 + 3] = 1;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    return geo;
  }

  applyGraphics(preset: GraphicsPreset): void {
    const cfg = GRAPHICS_PRESETS[preset];
    this.particleScale = cfg.particleScale;
    this.activeTrailSegments = Math.min(MAX_TRAIL_SEGMENTS, cfg.trailSegments);
    while (this.leftPts.length > this.activeTrailSegments) {
      const old = this.leftPts.shift();
      if (old) this.ptPool.push(old);
    }
    while (this.rightPts.length > this.activeTrailSegments) {
      const old = this.rightPts.shift();
      if (old) this.ptPool.push(old);
    }

    this.snowMesh.visible = this.particleScale > 0.2;
    this.plumePoints.visible = this.particleScale > 0.2;
    this.streakLines.visible = this.particleScale > 0.2;
    this.sprayPoints.visible = this.particleScale > 0.05;
    this.sparkPoints.visible = this.particleScale > 0.05;

    const isLow = preset === 'baixo' || preset === 'potato';
    this.plumeMat.uniforms.uMaxPointSize.value = isLow ? 22.0 : 42.0;
    this.sprayMat.uniforms.uMaxPointSize.value = isLow ? 13.0 : 22.0;
  }

  setWeather(weather: WeatherType): void {
    this.weather = weather;
    const baseOp = weather === 'nevasca' ? 0.82 : weather === 'neve-firme' ? 0.36 : 0.20;
    this.snowMat.uniforms.uOpacity.value =
      this.timeOfDay === 'noite-tenebrosa' ? Math.max(0.55, baseOp) : baseOp;
  }

  setTimeOfDay(timeOfDay: TimeOfDay): void {
    this.timeOfDay = timeOfDay;
    const isDarkNight = timeOfDay === 'noite-tenebrosa';
    const mask = isDarkNight ? 1.0 : 0.0;

    this.ribbonMat.uniforms.uNightMask.value = mask;
    this.plumeMat.uniforms.uNightMask.value = mask;
    this.sprayMat.uniforms.uNightMask.value = mask;
    this.snowMat.uniforms.uNightMask.value = mask;

    if (timeOfDay === 'entardecer') {
      this.ribbonMat.uniforms.uGrooveColor.value.setHex(0x88749c);
      this.ribbonMat.uniforms.uLipColor.value.setHex(0xffdfc8);
      this.plumeMat.uniforms.uShadowColor.value.setHex(0xffdfc8);
      this.plumeMat.uniforms.uLitColor.value.setHex(0xfff7ed);
      this.sprayMat.uniforms.uBaseColor.value.setHex(0xffe5cf);
      this.snowMat.uniforms.uColor.value.setHex(0xffe6d4);
    } else if (timeOfDay === 'noite-iluminada') {
      this.ribbonMat.uniforms.uGrooveColor.value.setHex(0x476b9e);
      this.ribbonMat.uniforms.uLipColor.value.setHex(0xd4e6fc);
      this.plumeMat.uniforms.uShadowColor.value.setHex(0xbfd9ff);
      this.plumeMat.uniforms.uLitColor.value.setHex(0xf0f7ff);
      this.sprayMat.uniforms.uBaseColor.value.setHex(0xdcebff);
      this.snowMat.uniforms.uColor.value.setHex(0xcbe0ff);
    } else if (isDarkNight) {
      this.ribbonMat.uniforms.uGrooveColor.value.setHex(0x3a5c88);
      this.ribbonMat.uniforms.uLipColor.value.setHex(0xd6e8ff);
      this.plumeMat.uniforms.uShadowColor.value.setHex(0x9ec5ff);
      this.plumeMat.uniforms.uLitColor.value.setHex(0xf0f8ff);
      this.sprayMat.uniforms.uBaseColor.value.setHex(0xddeeff);
      this.snowMat.uniforms.uColor.value.setHex(0xe6f2ff);
    } else {
      this.ribbonMat.uniforms.uGrooveColor.value.setHex(0x6fa0d6);
      this.ribbonMat.uniforms.uLipColor.value.setHex(0xf6faff);
      this.plumeMat.uniforms.uShadowColor.value.setHex(0xdbeafe);
      this.plumeMat.uniforms.uLitColor.value.setHex(0xffffff);
      this.sprayMat.uniforms.uBaseColor.value.setHex(0xf8fbff);
      this.snowMat.uniforms.uColor.value.setHex(0xf4f8ff);
    }
    this.setWeather(this.weather);
  }

  reset(): void {
    while (this.leftPts.length > 0) this.ptPool.push(this.leftPts.pop()!);
    while (this.rightPts.length > 0) this.ptPool.push(this.rightPts.pop()!);
    this.lastSamplePos.set(9999, 9999, 9999);
    this.plumeLife.fill(0);
    this.plumeAlpha.fill(0);
    this.plumePos.fill(-99999);
    this.hasLivePlumes = false;
    this.sprayLife.fill(0);
    this.sprayAlpha.fill(0);
    this.sprayPos.fill(-99999);
    this.hasLiveSprays = false;
    this.sparkLife.fill(0);
    this.sparkAlpha.fill(0);
    this.sparkPos.fill(-99999);
    this.hasLiveSparks = false;

    this.leftRibbonGeo.setDrawRange(0, 0);
    this.rightRibbonGeo.setDrawRange(0, 0);
    const clearRibbon = (geo: THREE.BufferGeometry) => {
      const attr = geo.getAttribute('position') as THREE.BufferAttribute;
      (attr.array as Float32Array).fill(0);
      attr.needsUpdate = true;
    };
    clearRibbon(this.leftRibbonGeo);
    clearRibbon(this.rightRibbonGeo);
  }

  onRebase(deltaZ: number, deltaY: number): void {
    for (const p of this.leftPts) {
      p.z += deltaZ;
      p.y += deltaY;
    }
    for (const p of this.rightPts) {
      p.z += deltaZ;
      p.y += deltaY;
    }
    this.lastSamplePos.z += deltaZ;
    this.lastSamplePos.y += deltaY;
    for (let i = 0; i < PLUME_COUNT; i++) {
      if (this.plumeLife[i] <= 0) continue;
      this.plumePos[i * 3 + 1] += deltaY;
      this.plumePos[i * 3 + 2] += deltaZ;
    }
    for (let i = 0; i < SPRAY_COUNT; i++) {
      if (this.sprayLife[i] <= 0) continue;
      this.sprayPos[i * 3 + 1] += deltaY;
      this.sprayPos[i * 3 + 2] += deltaZ;
    }
    for (let i = 0; i < SPARK_COUNT; i++) {
      if (this.sparkLife[i] <= 0) continue;
      this.sparkPos[i * 3 + 1] += deltaY;
      this.sparkPos[i * 3 + 2] += deltaZ;
    }
    for (let i = 0; i < SNOWFALL_COUNT; i++) {
      this.snowPos[i * 3 + 1] += deltaY;
      this.snowPos[i * 3 + 2] += deltaZ;
    }
  }

  update(
    dt: number,
    phys: PhysicsState,
    isBoard: boolean,
    camera?: THREE.Camera,
    visualFx?: EquipmentItem['visualFx']
  ): void {
    this.tmpRight.set(Math.cos(phys.headingYaw), 0, -Math.sin(phys.headingYaw));
    this.tmpFwd.set(-Math.sin(phys.headingYaw), -0.22, -Math.cos(phys.headingYaw)).normalize();

    this.ribbonMat.uniforms.uRiderPos.value.copy(phys.pos);
    this.ribbonMat.uniforms.uForwardDir.value.copy(this.tmpFwd);
    this.plumeMat.uniforms.uRiderPos.value.copy(phys.pos);
    this.plumeMat.uniforms.uForwardDir.value.copy(this.tmpFwd);
    this.sprayMat.uniforms.uRiderPos.value.copy(phys.pos);
    this.sprayMat.uniforms.uForwardDir.value.copy(this.tmpFwd);
    this.snowMat.uniforms.uRiderPos.value.copy(phys.pos);
    this.snowMat.uniforms.uForwardDir.value.copy(this.tmpFwd);

    const isGrinding = Boolean((phys as PhysicsState & { grinding?: boolean }).grinding);

    // 1. Carved snow-trench ribbons lifted cleanly along terrain slope normal (pooled Vector3s)
    if (!phys.airborne && !isGrinding && phys.pos.distanceTo(this.lastSamplePos) > 0.5) {
      this.lastSamplePos.copy(phys.pos);
      const trackHalf = isBoard ? 0.08 : 0.16;
      const halfWidth = 0.085 + Math.abs(phys.leanAngle) * 0.085 + (phys.braking ? 0.1 : 0);

      this.tmpOffset.copy(phys.slopeNormal).multiplyScalar(0.055);
      const lVec = this.ptPool.pop() ?? new THREE.Vector3();
      const rVec = this.ptPool.pop() ?? new THREE.Vector3();
      lVec.copy(phys.pos).addScaledVector(this.tmpRight, -trackHalf).add(this.tmpOffset);
      rVec.copy(phys.pos).addScaledVector(this.tmpRight, trackHalf).add(this.tmpOffset);
      this.leftPts.push(lVec);
      this.rightPts.push(rVec);

      while (this.leftPts.length > this.activeTrailSegments) {
        const old = this.leftPts.shift();
        if (old) this.ptPool.push(old);
      }
      while (this.rightPts.length > this.activeTrailSegments) {
        const old = this.rightPts.shift();
        if (old) this.ptPool.push(old);
      }

      this.updateRibbonMesh(this.leftRibbonGeo, this.leftPts, this.tmpRight, halfWidth);
      this.updateRibbonMesh(this.rightRibbonGeo, this.rightPts, this.tmpRight, halfWidth);
    }

    // 2. Emit Volumetric Powder Rooster-Tail Plumes & Ice Glint Spray off carving edges!
    const carveFactor = Math.max(0, (Math.abs(phys.leanAngle) - 0.08) * 1.85);
    const landBurst = phys.justLandedImpact > 0.15 ? 1.0 : 0;
    const speedFactor = Math.min(1, phys.speedKmh / 36);
    const sprayIntensity =
      !phys.airborne && !isGrinding
        ? Math.max(landBurst, (phys.braking ? 1.05 : carveFactor + 0.15) * speedFactor)
        : 0;

    if (this.plumePoints.visible) {
      const plumeEmit = Math.floor(sprayIntensity * 5.4 * this.particleScale);
      const side = phys.leanAngle >= 0 ? 1 : -1;
      for (let i = 0; i < plumeEmit; i++) {
        const idx = this.plumeCursor;
        this.plumeCursor = (this.plumeCursor + 1) % PLUME_COUNT;
        const spreadSide =
          phys.braking || phys.justLandedImpact > 0.15 ? (i % 2 === 0 ? 1 : -1) : side;

        const backShift = -(0.1 + Math.random() * 0.5);
        const sideShift = spreadSide * (0.24 + Math.random() * 0.34);
        this.plumePos[idx * 3] =
          phys.pos.x + this.tmpFwd.x * backShift + this.tmpRight.x * sideShift;
        this.plumePos[idx * 3 + 1] =
          phys.pos.y + 0.16 + Math.random() * 0.18 + this.tmpFwd.y * backShift;
        this.plumePos[idx * 3 + 2] =
          phys.pos.z + this.tmpFwd.z * backShift + this.tmpRight.z * sideShift;

        this.plumeVel[idx * 3] =
          this.tmpRight.x * spreadSide * (1.8 + Math.random() * 2.4) + phys.vel.x * 0.18;
        this.plumeVel[idx * 3 + 1] = 1.4 + Math.random() * 2.1 + phys.vel.y * 0.18;
        this.plumeVel[idx * 3 + 2] =
          this.tmpRight.z * spreadSide * (1.8 + Math.random() * 2.4) + phys.vel.z * 0.18;
        const life = 0.46 + Math.random() * 0.38;
        this.plumeLife[idx] = life;
        this.plumeMaxLife[idx] = life;
        this.plumeScale[idx] = 0.45 + Math.random() * 0.48;
        this.plumeAlpha[idx] = 0.82;
      }

      if (plumeEmit > 0 || this.hasLivePlumes) {
        let anyLive = false;
        for (let i = 0; i < PLUME_COUNT; i++) {
          if (this.plumeLife[i] <= 0) {
            this.plumePos[i * 3 + 1] = -99999;
            this.plumeAlpha[i] = 0;
            continue;
          }
          anyLive = true;
          this.plumeLife[i] -= dt;
          const ageNorm = 1 - Math.max(0, this.plumeLife[i] / Math.max(0.01, this.plumeMaxLife[i]));
          this.plumeVel[i * 3] *= 1 - dt * 1.8;
          this.plumeVel[i * 3 + 1] -= 3.1 * dt;
          this.plumeVel[i * 3 + 2] *= 1 - dt * 1.8;
          this.plumePos[i * 3] += this.plumeVel[i * 3] * dt;
          this.plumePos[i * 3 + 1] += this.plumeVel[i * 3 + 1] * dt;
          this.plumePos[i * 3 + 2] += this.plumeVel[i * 3 + 2] * dt;
          this.plumeScale[i] += dt * 1.1;
          this.plumeAlpha[i] = (1 - ageNorm) * 0.88;
        }
        this.hasLivePlumes = anyLive;
        (this.plumeGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
        (this.plumeGeo.getAttribute('aScale') as THREE.BufferAttribute).needsUpdate = true;
        (this.plumeGeo.getAttribute('aAlpha') as THREE.BufferAttribute).needsUpdate = true;
      }
    }

    // 3. Ballistic Snow Chunks & Diamond Ice Glints
    if (this.sprayPoints.visible) {
      const emitCount = Math.floor(sprayIntensity * 9.5 * this.particleScale);
      for (let i = 0; i < emitCount; i++) {
        const idx = this.sprayCursor;
        this.sprayCursor = (this.sprayCursor + 1) % SPRAY_COUNT;
        const side = phys.leanAngle >= 0 ? 1 : -1;
        const spreadSide =
          phys.braking || phys.justLandedImpact > 0.15 ? (i % 2 === 0 ? 1 : -1) : side;
        const backShift = -(0.1 + Math.random() * 0.5);
        const sideShift = spreadSide * (0.22 + Math.random() * 0.32);
        this.sprayPos[idx * 3] =
          phys.pos.x + this.tmpFwd.x * backShift + this.tmpRight.x * sideShift;
        this.sprayPos[idx * 3 + 1] = phys.pos.y + 0.14 + this.tmpFwd.y * backShift;
        this.sprayPos[idx * 3 + 2] =
          phys.pos.z + this.tmpFwd.z * backShift + this.tmpRight.z * sideShift;

        this.sprayVel[idx * 3] =
          this.tmpRight.x * spreadSide * (2.4 + Math.random() * 4.0) + phys.vel.x * 0.18;
        this.sprayVel[idx * 3 + 1] = 2.2 + Math.random() * 3.4 + phys.vel.y * 0.18;
        this.sprayVel[idx * 3 + 2] =
          this.tmpRight.z * spreadSide * (2.4 + Math.random() * 4.0) + phys.vel.z * 0.18;
        this.sprayLife[idx] = 0.42 + Math.random() * 0.38;
        this.sprayScale[idx] = 0.07 + Math.random() * 0.14;
        this.sprayAlpha[idx] = 0.95;
        this.sprayKind[idx] = i % 3 === 0 ? 1.0 : 0.2;
      }

      if (emitCount > 0 || this.hasLiveSprays) {
        let anyLive = false;
        for (let i = 0; i < SPRAY_COUNT; i++) {
          if (this.sprayLife[i] <= 0) {
            this.sprayPos[i * 3 + 1] = -99999;
            this.sprayAlpha[i] = 0;
            continue;
          }
          anyLive = true;
          this.sprayLife[i] -= dt;
          this.sprayVel[i * 3 + 1] -= 9.5 * dt;
          this.sprayPos[i * 3] += this.sprayVel[i * 3] * dt;
          this.sprayPos[i * 3 + 1] += this.sprayVel[i * 3 + 1] * dt;
          this.sprayPos[i * 3 + 2] += this.sprayVel[i * 3 + 2] * dt;
          this.sprayAlpha[i] = Math.min(1, this.sprayLife[i] * 2.2);
        }
        this.hasLiveSprays = anyLive;
        (this.sprayGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
        (this.sprayGeo.getAttribute('aScale') as THREE.BufferAttribute).needsUpdate = true;
        (this.sprayGeo.getAttribute('aAlpha') as THREE.BufferAttribute).needsUpdate = true;
        (this.sprayGeo.getAttribute('aKind') as THREE.BufferAttribute).needsUpdate = true;
      }
    }

    // 4. HDR Grind Sparks + VFX dos equipamentos (jatos, boosters, serra, impacto Monoski)
    if (this.sparkPoints.visible) {
      let sparkEmit = 0;

      if (isGrinding) {
        const grindEmit = Math.max(1, Math.floor(4.2 * this.particleScale));
        for (let i = 0; i < grindEmit; i++) {
          const idx = this.sparkCursor;
          this.sparkCursor = (this.sparkCursor + 1) % SPARK_COUNT;
          const side = i % 2 === 0 ? 1 : -1;
          this.sparkPos[idx * 3] = phys.pos.x + (Math.random() - 0.5) * 0.22;
          this.sparkPos[idx * 3 + 1] = phys.pos.y + 0.08;
          this.sparkPos[idx * 3 + 2] = phys.pos.z + (Math.random() - 0.5) * 0.22;
          this.sparkVel[idx * 3] =
            this.tmpRight.x * side * (1.2 + Math.random() * 2.6) + phys.vel.x * 0.25;
          this.sparkVel[idx * 3 + 1] = 1.4 + Math.random() * 2.5;
          this.sparkVel[idx * 3 + 2] =
            this.tmpRight.z * side * (1.2 + Math.random() * 2.6) + phys.vel.z * 0.25;
          this.sparkLife[idx] = 0.22 + Math.random() * 0.24;
          this.sparkScale[idx] = 0.08 + Math.random() * 0.09;
          this.sparkAlpha[idx] = 1.0;
        }
        sparkEmit += grindEmit;
      }

      if (visualFx === 'jets' && phys.abilityActive) {
        const jetEmit = Math.max(2, Math.floor(5 * this.particleScale));
        for (let i = 0; i < jetEmit; i++) {
          const idx = this.sparkCursor;
          this.sparkCursor = (this.sparkCursor + 1) % SPARK_COUNT;
          const side = i % 2 === 0 ? 1 : -1;
          const backOff = -0.7;
          const latOff = side * 0.11;
          this.sparkPos[idx * 3] =
            phys.pos.x + this.tmpFwd.x * backOff + this.tmpRight.x * latOff;
          this.sparkPos[idx * 3 + 1] = phys.pos.y + 0.18 + (Math.random() - 0.5) * 0.06;
          this.sparkPos[idx * 3 + 2] =
            phys.pos.z + this.tmpFwd.z * backOff + this.tmpRight.z * latOff;
          this.sparkVel[idx * 3] = -this.tmpFwd.x * (5.2 + Math.random() * 2.2) + (Math.random() - 0.5) * 0.7;
          this.sparkVel[idx * 3 + 1] = 0.35 + Math.random() * 0.65;
          this.sparkVel[idx * 3 + 2] = -this.tmpFwd.z * (5.2 + Math.random() * 2.2) + (Math.random() - 0.5) * 0.7;
          this.sparkLife[idx] = 0.16 + Math.random() * 0.14;
          this.sparkScale[idx] = 0.13 + Math.random() * 0.08;
          this.sparkAlpha[idx] = 1.0;
        }
        sparkEmit += jetEmit;
      } else if (visualFx === 'boosters' && phys.abilityActive) {
        const boostEmit = Math.max(2, Math.floor(4 * this.particleScale));
        for (let i = 0; i < boostEmit; i++) {
          const idx = this.sparkCursor;
          this.sparkCursor = (this.sparkCursor + 1) % SPARK_COUNT;
          const side = i % 2 === 0 ? 1 : -1;
          const backOff = -0.35;
          const latOff = side * 0.09;
          this.sparkPos[idx * 3] =
            phys.pos.x + this.tmpFwd.x * backOff + this.tmpRight.x * latOff;
          this.sparkPos[idx * 3 + 1] = phys.pos.y + 0.14 + (Math.random() - 0.5) * 0.05;
          this.sparkPos[idx * 3 + 2] =
            phys.pos.z + this.tmpFwd.z * backOff + this.tmpRight.z * latOff;
          this.sparkVel[idx * 3] = -this.tmpFwd.x * (4.4 + Math.random() * 1.8) + (Math.random() - 0.5) * 0.8;
          this.sparkVel[idx * 3 + 1] = 0.4 + Math.random() * 0.6;
          this.sparkVel[idx * 3 + 2] = -this.tmpFwd.z * (4.4 + Math.random() * 1.8) + (Math.random() - 0.5) * 0.8;
          this.sparkLife[idx] = 0.15 + Math.random() * 0.12;
          this.sparkScale[idx] = 0.11 + Math.random() * 0.06;
          this.sparkAlpha[idx] = 1.0;
        }
        sparkEmit += boostEmit;
      }

      if (
        visualFx === 'saw-edges' &&
        !phys.airborne &&
        Math.abs(phys.leanAngle) > 0.25 &&
        phys.speedKmh > 18
      ) {
        const sawEmit = Math.max(1, Math.floor(1.5 * this.particleScale));
        const side = phys.leanAngle >= 0 ? -1 : 1;
        for (let i = 0; i < sawEmit; i++) {
          const idx = this.sparkCursor;
          this.sparkCursor = (this.sparkCursor + 1) % SPARK_COUNT;
          this.sparkPos[idx * 3] =
            phys.pos.x + this.tmpRight.x * (side * 0.16) + (Math.random() - 0.5) * 0.12;
          this.sparkPos[idx * 3 + 1] = phys.pos.y + 0.06;
          this.sparkPos[idx * 3 + 2] =
            phys.pos.z + this.tmpRight.z * (side * 0.16) + (Math.random() - 0.5) * 0.12;
          this.sparkVel[idx * 3] =
            this.tmpRight.x * side * (0.9 + Math.random() * 1.8) + phys.vel.x * 0.2;
          this.sparkVel[idx * 3 + 1] = 1.0 + Math.random() * 1.6;
          this.sparkVel[idx * 3 + 2] =
            this.tmpRight.z * side * (0.9 + Math.random() * 1.8) + phys.vel.z * 0.2;
          this.sparkLife[idx] = 0.16 + Math.random() * 0.14;
          this.sparkScale[idx] = 0.07 + Math.random() * 0.06;
          this.sparkAlpha[idx] = 0.95;
        }
        sparkEmit += sawEmit;
      }

      if (phys.justSmashedObstacle) {
        const smashEmit = 14;
        for (let i = 0; i < smashEmit; i++) {
          const idx = this.sparkCursor;
          this.sparkCursor = (this.sparkCursor + 1) % SPARK_COUNT;
          const ang = (i / smashEmit) * Math.PI * 2 + Math.random() * 0.3;
          const spd = 2.8 + Math.random() * 3.8;
          this.sparkPos[idx * 3] = phys.pos.x + Math.cos(ang) * 0.3;
          this.sparkPos[idx * 3 + 1] = phys.pos.y + 0.35;
          this.sparkPos[idx * 3 + 2] = phys.pos.z + Math.sin(ang) * 0.3;
          this.sparkVel[idx * 3] = Math.cos(ang) * spd + phys.vel.x * 0.3;
          this.sparkVel[idx * 3 + 1] = 2.6 + Math.random() * 3.4;
          this.sparkVel[idx * 3 + 2] = Math.sin(ang) * spd + phys.vel.z * 0.3;
          this.sparkLife[idx] = 0.35 + Math.random() * 0.25;
          this.sparkScale[idx] = 0.13 + Math.random() * 0.09;
          this.sparkAlpha[idx] = 1.0;
        }
        sparkEmit += smashEmit;
      }

      if (sparkEmit > 0 || this.hasLiveSparks) {
        let anyLive = false;
        for (let i = 0; i < SPARK_COUNT; i++) {
          if (this.sparkLife[i] <= 0) {
            this.sparkPos[i * 3 + 1] = -99999;
            this.sparkAlpha[i] = 0;
            continue;
          }
          anyLive = true;
          this.sparkLife[i] -= dt;
          this.sparkVel[i * 3 + 1] -= 11.0 * dt;
          this.sparkPos[i * 3] += this.sparkVel[i * 3] * dt;
          this.sparkPos[i * 3 + 1] += this.sparkVel[i * 3 + 1] * dt;
          this.sparkPos[i * 3 + 2] += this.sparkVel[i * 3 + 2] * dt;
          this.sparkAlpha[i] = Math.min(1, this.sparkLife[i] * 3.8);
        }
        this.hasLiveSparks = anyLive;
        (this.sparkGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
        (this.sparkGeo.getAttribute('aScale') as THREE.BufferAttribute).needsUpdate = true;
        (this.sparkGeo.getAttribute('aAlpha') as THREE.BufferAttribute).needsUpdate = true;
      }
    }

    // 5. Velocity-Streaked 3D Instanced Snowfall Quads wrapping around rider (direct Matrix4 write)
    if (this.snowMesh.visible) {
      const fallSpeed = this.weather === 'nevasca' ? 12.0 : 4.2;
      const windX = this.weather === 'nevasca' ? 9.5 : 1.4;
      const activeCount = Math.max(1, Math.floor(SNOWFALL_COUNT * Math.min(1, this.particleScale)));
      this.snowMesh.count = activeCount;

      this.tmpRelVel.set(windX - phys.vel.x, -fallSpeed - phys.vel.y, -phys.vel.z);
      const relSpeed = this.tmpRelVel.length();
      const stretchLen =
        0.14 +
        Math.min(1.6, relSpeed * 0.028) *
          (this.weather === 'nevasca' || this.timeOfDay === 'noite-tenebrosa' ? 1.45 : 0.95);
      const flakeWidth = this.weather === 'nevasca' ? 0.13 : 0.085;

      if (relSpeed > 0.01) {
        this.tmpUpVec.copy(this.tmpRelVel).multiplyScalar(1 / relSpeed);
      } else {
        this.tmpUpVec.set(0, -1, 0);
      }

      const camPos = camera ? camera.position : phys.pos;
      const me = this.tmpMat.elements;

      for (let i = 0; i < activeCount; i++) {
        let sx = this.snowPos[i * 3] + windX * dt;
        let sy = this.snowPos[i * 3 + 1] - fallSpeed * dt;
        let sz = this.snowPos[i * 3 + 2];

        if (sy < phys.pos.y - 7) sy = phys.pos.y + 22 + Math.random() * 6;
        if (sx - phys.pos.x > 38) sx -= 76;
        if (sx - phys.pos.x < -38) sx += 76;
        if (sz - phys.pos.z > 38) sz -= 76;
        if (sz - phys.pos.z < -38) sz += 76;

        this.snowPos[i * 3] = sx;
        this.snowPos[i * 3 + 1] = sy;
        this.snowPos[i * 3 + 2] = sz;

        this.tmpPosVec.set(sx, sy, sz);
        this.tmpCamDir.subVectors(camPos, this.tmpPosVec).normalize();
        if (Math.abs(this.tmpCamDir.dot(this.tmpUpVec)) > 0.96) {
          this.tmpRightVec.set(1, 0, 0);
        } else {
          this.tmpRightVec.crossVectors(this.tmpUpVec, this.tmpCamDir).normalize();
        }
        const localZ = this.tmpOffset.crossVectors(this.tmpRightVec, this.tmpUpVec).normalize();

        const sMult = this.snowSeed[i];
        const scaleX = flakeWidth * sMult;
        const scaleY = stretchLen * sMult;

        me[0] = this.tmpRightVec.x * scaleX;
        me[1] = this.tmpRightVec.y * scaleX;
        me[2] = this.tmpRightVec.z * scaleX;
        me[3] = 0;
        me[4] = this.tmpUpVec.x * scaleY;
        me[5] = this.tmpUpVec.y * scaleY;
        me[6] = this.tmpUpVec.z * scaleY;
        me[7] = 0;
        me[8] = localZ.x;
        me[9] = localZ.y;
        me[10] = localZ.z;
        me[11] = 0;
        me[12] = sx;
        me[13] = sy;
        me[14] = sz;
        me[15] = 1;
        this.snowMesh.setMatrixAt(i, this.tmpMat);
      }
      this.snowMesh.instanceMatrix.needsUpdate = true;
    }

    // 6. Peripheral speed streaks above 62 km/h
    const streakMat = this.streakLines.material as THREE.LineBasicMaterial;
    const speedRatio = Math.max(0, Math.min(1, (phys.speedKmh - 62) / 75));
    streakMat.opacity = speedRatio * 0.34;

    if (speedRatio > 0.02 && this.streakLines.visible) {
      this.tmpFwd.set(-Math.sin(phys.headingYaw), -0.18, -Math.cos(phys.headingYaw)).normalize();
      const len = 2.2 + speedRatio * 5.0;

      for (let i = 0; i < STREAK_COUNT; i++) {
        this.streakSeeds[i * 3 + 2] =
          (this.streakSeeds[i * 3 + 2] + dt * (1.5 + speedRatio * 3.5)) % 1;
        const depth = (1 - this.streakSeeds[i * 3 + 2]) * 28 - 4;
        const rx = this.streakSeeds[i * 3];
        const ry = this.streakSeeds[i * 3 + 1];

        this.tmpBase
          .copy(phys.pos)
          .addScaledVector(this.tmpFwd, depth)
          .addScaledVector(this.tmpRight, rx);
        this.tmpBase.y += ry;

        this.streakPos[i * 6] = this.tmpBase.x;
        this.streakPos[i * 6 + 1] = this.tmpBase.y;
        this.streakPos[i * 6 + 2] = this.tmpBase.z;

        this.streakPos[i * 6 + 3] = this.tmpBase.x + this.tmpFwd.x * len;
        this.streakPos[i * 6 + 4] = this.tmpBase.y + this.tmpFwd.y * len;
        this.streakPos[i * 6 + 5] = this.tmpBase.z + this.tmpFwd.z * len;
      }
      (this.streakGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    }
  }

  private updateRibbonMesh(
    geo: THREE.BufferGeometry,
    pts: THREE.Vector3[],
    rightVec: THREE.Vector3,
    halfWidth: number
  ): void {
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
    const n = pts.length;
    if (n < 2) {
      geo.setDrawRange(0, 0);
      return;
    }
    for (let i = 0; i < n; i++) {
      const p = pts[i];
      pos.setXYZ(i * 2, p.x - rightVec.x * halfWidth, p.y, p.z - rightVec.z * halfWidth);
      pos.setXYZ(i * 2 + 1, p.x + rightVec.x * halfWidth, p.y, p.z + rightVec.z * halfWidth);
      const u = i / (n - 1);
      uv.setXY(i * 2, u, 0);
      uv.setXY(i * 2 + 1, u, 1);
    }
    geo.setDrawRange(0, (n - 1) * 6);
    pos.needsUpdate = true;
    uv.needsUpdate = true;
  }

  dispose(): void {
    if (this.ownsTexSuite) {
      this.texSuite.dispose();
    }
    this.leftRibbonGeo.dispose();
    this.rightRibbonGeo.dispose();
    this.ribbonMat.dispose();
    this.plumeGeo.dispose();
    this.plumeMat.dispose();
    this.sprayGeo.dispose();
    this.sprayMat.dispose();
    this.sparkGeo.dispose();
    this.sparkMat.dispose();
    this.snowMesh.geometry.dispose();
    this.snowMat.dispose();
    this.streakGeo.dispose();
    (this.streakLines.material as THREE.Material).dispose();
    this.scene.remove(this.vfxRootGroup);
  }
}
