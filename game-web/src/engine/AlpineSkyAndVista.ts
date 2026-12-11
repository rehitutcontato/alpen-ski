import * as THREE from 'three';
import { TimeOfDay, WeatherType } from '../types/game';

interface AtmospherePalette {
  zenith: number;
  upperSky: number;
  horizon: number;
  nadir: number;
  sunDisc: number;
  sunHalo: number;
  sunHaloPower: number;
  sunDiscSize: number;
  starStrength: number;
  cloudTint: number;
  cloudHighlight: number;
  cloudAlpha: number;
  cloudSeaDark: number;
  cloudSeaBright: number;
  cloudSeaAlpha: number;
  mtnSnow: number;
  mtnRock: number;
  mtnRim: number;
  mtnAmbient: number;
  mtnHaze: number;
  mtnHazeMid: number;
  mtnHazeFar: number;
}

const PALETTES: Record<TimeOfDay, AtmospherePalette> = {
  dia: {
    zenith: 0x0a3875,
    upperSky: 0x1e6bb8,
    horizon: 0xaed4f4,
    nadir: 0xcbe2f5,
    sunDisc: 0xfffbeb,
    sunHalo: 0xffe8b8,
    sunHaloPower: 14.0,
    sunDiscSize: 0.9991,
    starStrength: 0.0,
    cloudTint: 0xe6f1fc,
    cloudHighlight: 0xffffff,
    cloudAlpha: 0.42,
    cloudSeaDark: 0x99b8d9,
    cloudSeaBright: 0xf8fbff,
    cloudSeaAlpha: 0.72,
    mtnSnow: 0xf6faff,
    mtnRock: 0x222c3b,
    mtnRim: 0xfff5e0,
    mtnAmbient: 0x7398c4,
    mtnHaze: 0xa8cceb,
    mtnHazeMid: 0.15,
    mtnHazeFar: 0.34,
  },
  entardecer: {
    zenith: 0x1a203e,
    upperSky: 0x454a74,
    horizon: 0xf6a273,
    nadir: 0xd98468,
    sunDisc: 0xfff0c2,
    sunHalo: 0xff934f,
    sunHaloPower: 8.5,
    sunDiscSize: 0.9988,
    starStrength: 0.03,
    cloudTint: 0x8f6b88,
    cloudHighlight: 0xffbb86,
    cloudAlpha: 0.56,
    cloudSeaDark: 0x7a6578,
    cloudSeaBright: 0xffbf94,
    cloudSeaAlpha: 0.84,
    mtnSnow: 0xffd2b8,
    mtnRock: 0x2c2432,
    mtnRim: 0xff8c52,
    mtnAmbient: 0x5c5c7a,
    mtnHaze: 0xe49c7b,
    mtnHazeMid: 0.20,
    mtnHazeFar: 0.42,
  },
  'noite-iluminada': {
    zenith: 0x050b18,
    upperSky: 0x0d1c38,
    horizon: 0x223c64,
    nadir: 0x101c30,
    sunDisc: 0xe2eeff,
    sunHalo: 0x6ba6ff,
    sunHaloPower: 18.0,
    sunDiscSize: 0.9993,
    starStrength: 0.85,
    cloudTint: 0x1e3557,
    cloudHighlight: 0x6289bd,
    cloudAlpha: 0.34,
    cloudSeaDark: 0x15253d,
    cloudSeaBright: 0x456b99,
    cloudSeaAlpha: 0.62,
    mtnSnow: 0xbcd6f6,
    mtnRock: 0x162030,
    mtnRim: 0x7ab4f8,
    mtnAmbient: 0x355078,
    mtnHaze: 0x1c3152,
    mtnHazeMid: 0.30,
    mtnHazeFar: 0.54,
  },
  'noite-tenebrosa': {
    zenith: 0x010308,
    upperSky: 0x030813,
    horizon: 0x0a1426,
    nadir: 0x03060c,
    sunDisc: 0x0a1324,
    sunHalo: 0x081120,
    sunHaloPower: 28.0,
    sunDiscSize: 0.9999,
    starStrength: 1.0,
    cloudTint: 0x0a1220,
    cloudHighlight: 0x1f334f,
    cloudAlpha: 0.20,
    cloudSeaDark: 0x050912,
    cloudSeaBright: 0x142236,
    cloudSeaAlpha: 0.30,
    mtnSnow: 0x5c7ca3,
    mtnRock: 0x090d16,
    mtnRim: 0x3b6194,
    mtnAmbient: 0x162438,
    mtnHaze: 0x091120,
    mtnHazeMid: 0.25,
    mtnHazeFar: 0.46,
  },
};

function hash2(x: number, z: number): number {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function vnoise(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function ridgedMtnNoise(x: number, z: number): number {
  let sum = 0;
  let amp = 0.56;
  let freq = 1.0;
  let weight = 1.0;
  for (let i = 0; i < 4; i++) {
    const n = vnoise(x * freq, z * freq) * 2 - 1;
    let signal = 1.0 - Math.abs(n);
    signal = signal * signal * weight;
    weight = Math.min(1.0, Math.max(0.15, signal * 1.65));
    sum += signal * amp;
    freq *= 2.08;
    amp *= 0.48;
  }
  return sum;
}

function createSkyMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(-0.35, 0.45, -0.82).normalize() },
      uZenithColor: { value: new THREE.Color(0x0a3875) },
      uUpperSkyColor: { value: new THREE.Color(0x1e6bb8) },
      uHorizonColor: { value: new THREE.Color(0xaed4f4) },
      uNadirColor: { value: new THREE.Color(0xcbe2f5) },
      uSunDiscColor: { value: new THREE.Color(0xfffbeb) },
      uSunHaloColor: { value: new THREE.Color(0xffe8b8) },
      uSunHaloPower: { value: 14.0 },
      uSunDiscSize: { value: 0.9991 },
      uStarStrength: { value: 0.0 },
      uCloudTint: { value: new THREE.Color(0xe6f1fc) },
      uCloudHighlight: { value: new THREE.Color(0xffffff) },
      uCloudAlpha: { value: 0.42 },
      uBlizzardMix: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vWorldDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uZenithColor;
      uniform vec3 uUpperSkyColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uNadirColor;
      uniform vec3 uSunDiscColor;
      uniform vec3 uSunHaloColor;
      uniform float uSunHaloPower;
      uniform float uSunDiscSize;
      uniform float uStarStrength;
      uniform vec3 uCloudTint;
      uniform vec3 uCloudHighlight;
      uniform float uCloudAlpha;
      uniform float uBlizzardMix;

      varying vec3 vWorldDir;

      float hash31(vec3 p) {
        p = fract(p * vec3(443.897, 441.423, 437.195));
        p += dot(p, p.yzx + 19.19);
        return fract((p.x + p.y) * p.z);
      }

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }

      float fbm2(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise2(p);
          p = p * 2.07 + vec2(17.1, 31.7);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldDir + vec3(1e-5));
        float y = dir.y;

        // Multi-stop vertical gradient
        vec3 sky = mix(uNadirColor, uHorizonColor, smoothstep(-0.22, 0.02, y));
        sky = mix(sky, uUpperSkyColor, smoothstep(0.01, 0.28, y));
        sky = mix(sky, uZenithColor, smoothstep(0.24, 0.85, y));

        // Sun / Moon disc & atmospheric scattering halo
        vec3 sunDir = normalize(uSunDir + vec3(1e-5));
        float sunDot = max(0.0, dot(dir, sunDir));
        float halo = pow(max(0.0001, sunDot), uSunHaloPower) * 0.55;
        float wideGlow = pow(max(0.0001, sunDot), 3.0) * 0.22;
        float disc = smoothstep(uSunDiscSize, uSunDiscSize + 0.0006, sunDot);
        sky += uSunHaloColor * (halo + wideGlow) * (1.0 - uBlizzardMix * 0.72);
        sky = mix(sky, uSunDiscColor, disc * (1.0 - uBlizzardMix * 0.85));

        // Procedural alpine stars + Milky Way glow at night
        if (uStarStrength > 0.01 && y > -0.02) {
          float starVis = smoothstep(-0.01, 0.18, y) * uStarStrength * (1.0 - uBlizzardMix * 0.9);
          vec3 gridFine = dir * 240.0;
          vec3 cellFine = floor(gridFine);
          vec3 fracFine = fract(gridFine) - 0.5;
          float rnd = hash31(cellFine);
          if (rnd > 0.972) {
            float d = length(fracFine);
            float twinkle = 0.68 + 0.32 * sin(uTime * 2.6 + rnd * 120.0);
            float star = smoothstep(0.32, 0.02, d) * twinkle;
            sky += vec3(0.88, 0.94, 1.0) * star * starVis * 1.35;
          }
          // Brighter landmark stars
          vec3 gridCoarse = dir * 95.0;
          vec3 cellCoarse = floor(gridCoarse);
          vec3 fracCoarse = fract(gridCoarse) - 0.5;
          float rnd2 = hash31(cellCoarse + 41.3);
          if (rnd2 > 0.985) {
            float d2 = length(fracCoarse);
            float star2 = smoothstep(0.28, 0.01, d2);
            sky += vec3(0.95, 0.97, 1.0) * star2 * starVis * 1.85;
          }
        }

        // High-altitude cirrus clouds above horizon
        if (y > 0.015) {
          vec2 cloudUv = dir.xz / (y + 0.16) * 0.85 + vec2(uTime * 0.0035, -uTime * 0.002);
          float c1 = fbm2(cloudUv);
          float c2 = fbm2(cloudUv * 2.2 - vec2(4.3, 1.8));
          float cloudMask = smoothstep(0.46, 0.78, c1 * 0.72 + c2 * 0.28);
          float bandFade = smoothstep(0.015, 0.08, y) * (1.0 - smoothstep(0.42, 0.88, y));
          float sunEdge = pow(max(0.0001, sunDot), 4.0);
          vec3 cCol = mix(uCloudTint, uCloudHighlight, clamp(0.25 + sunEdge * 0.85, 0.0, 1.0));
          sky = mix(sky, cCol, cloudMask * bandFade * uCloudAlpha * (1.0 - uBlizzardMix * 0.6));
        }

        // Blizzard overcast sky blending
        sky = mix(sky, uHorizonColor * 0.92, uBlizzardMix * 0.65);

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });
}

function createMountainRingGeometry(
  rInner: number,
  rOuter: number,
  radialSegs: number,
  angularSegs: number,
  heightScale: number,
  seedOffset: number,
  baseElevation: number
): THREE.BufferGeometry {
  const cols = angularSegs + 1;
  const rows = radialSegs + 1;
  const vertCount = cols * rows;
  const positions = new Float32Array(vertCount * 3);
  const heightsNorm = new Float32Array(vertCount);
  const indices: number[] = [];

  for (let ir = 0; ir < rows; ir++) {
    const rt = ir / radialSegs; // 0 = inner, 1 = outer
    const r = THREE.MathUtils.lerp(rInner, rOuter, rt);

    // Mountain envelope rises steeply from inner skirt, peaks in middle-outer, drops at outer skirt
    let profileEnv = 1.0;
    if (ir === 0) {
      profileEnv = -0.35; // underground skirt
    } else if (ir === rows - 1) {
      profileEnv = -0.25; // outer skirt
    } else {
      const innerRamp = Math.min(1, rt / 0.28);
      const outerDrop = 1 - Math.pow(Math.max(0, (rt - 0.72) / 0.28), 1.5);
      profileEnv = Math.pow(innerRamp, 0.85) * outerDrop;
    }

    for (let ia = 0; ia < cols; ia++) {
      // Exact wrap at seam ia === angularSegs
      const wrappedIa = ia % angularSegs;
      const ang = (wrappedIa / angularSegs) * Math.PI * 2;
      // ang = 0 -> -Z straight ahead downhill!
      const dx = Math.sin(ang);
      const dz = -Math.cos(ang);
      const x = dx * r;
      const z = dz * r;

      // Sculpt valley corridor opening ahead (ang ~ 0) for mid ring, massive alpine amphitheater on far ring
      const aheadCos = Math.cos(ang); // +1 straight ahead (-Z), -1 behind (+Z)
      const valleyChannel =
        seedOffset < 10
          ? 0.28 + 0.72 * Math.min(1, Math.pow(Math.abs(Math.sin(ang * 0.5)) * 2.1, 1.25))
          : 0.76 + 0.24 * (1 - Math.max(0, aheadCos) * 0.5);

      const n1 = ridgedMtnNoise(dx * 3.1 + seedOffset, dz * 3.1 + seedOffset * 0.7);
      const n2 = ridgedMtnNoise(dx * 6.5 - seedOffset * 0.4, dz * 6.5 + seedOffset);
      const ridgeH = (n1 * 0.74 + n2 * 0.26) * heightScale * valleyChannel;

      let y = baseElevation + ridgeH * profileEnv;
      if (ir === 0) y = baseElevation - 420;
      if (ir === rows - 1) y = baseElevation - 240;

      const idx = ir * cols + ia;
      positions[idx * 3] = x;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = z;
      heightsNorm[idx] = Math.min(1, Math.max(0, (ridgeH * profileEnv) / heightScale));
    }
  }

  for (let ir = 0; ir < radialSegs; ir++) {
    for (let ia = 0; ia < angularSegs; ia++) {
      const a = ir * cols + ia;
      const b = a + 1;
      const c = (ir + 1) * cols + ia;
      const d = c + 1;
      // Inward-facing triangles (visible from center looking outward)
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aHeightNorm', new THREE.BufferAttribute(heightsNorm, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  // Stitch seam normals cleanly between ia=0 and ia=angularSegs
  const normAttr = geo.getAttribute('normal') as THREE.BufferAttribute;
  for (let ir = 0; ir < rows; ir++) {
    const i0 = ir * cols;
    const iEnd = ir * cols + angularSegs;
    const nx = (normAttr.getX(i0) + normAttr.getX(iEnd)) * 0.5;
    const ny = (normAttr.getY(i0) + normAttr.getY(iEnd)) * 0.5;
    const nz = (normAttr.getZ(i0) + normAttr.getZ(iEnd)) * 0.5;
    const len = Math.hypot(nx, ny, nz) || 1;
    normAttr.setXYZ(i0, nx / len, ny / len, nz / len);
    normAttr.setXYZ(iEnd, nx / len, ny / len, nz / len);
  }
  normAttr.needsUpdate = true;
  geo.computeBoundingSphere();
  return geo;
}

function createMountainMaterial(hazeMixDefault: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    fog: false,
    uniforms: {
      uSunDir: { value: new THREE.Vector3(-0.35, 0.45, -0.82).normalize() },
      uSnowColor: { value: new THREE.Color(0xf6faff) },
      uRockColor: { value: new THREE.Color(0x2f3b4c) },
      uRimColor: { value: new THREE.Color(0xfff5e0) },
      uAmbientColor: { value: new THREE.Color(0x7398c4) },
      uHazeColor: { value: new THREE.Color(0xa8cceb) },
      uHazeMix: { value: hazeMixDefault },
    },
    vertexShader: /* glsl */ `
      attribute float aHeightNorm;
      varying vec3 vWorldNormal;
      varying vec3 vLocalPos;
      varying float vHeightNorm;
      void main() {
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vLocalPos = position;
        vHeightNorm = aHeightNorm;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform vec3 uSnowColor;
      uniform vec3 uRockColor;
      uniform vec3 uRimColor;
      uniform vec3 uAmbientColor;
      uniform vec3 uHazeColor;
      uniform float uHazeMix;

      varying vec3 vWorldNormal;
      varying vec3 vLocalPos;
      varying float vHeightNorm;

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.12);
        return fract(p.x * p.y);
      }

      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        vec3 N = normalize(vWorldNormal + vec3(1e-5));
        vec3 L = normalize(uSunDir + vec3(1e-5));
        vec3 V = normalize(-vLocalPos + vec3(1e-5));

        // Procedural rock striations & snow couloir veins
        float detail = vnoise(vLocalPos.xz * 0.015 + vec2(0.0, vLocalPos.y * 0.025));
        float strata = vnoise(vec2(vLocalPos.x * 0.008 + vLocalPos.z * 0.008, vLocalPos.y * 0.04));

        // Snow clings to gentler slopes and high alpine summits; steep faces expose dark granite
        float slopeSnow = smoothstep(0.46, 0.72, N.y + (detail - 0.5) * 0.16);
        float summitSnow = smoothstep(0.55, 0.88, vHeightNorm + strata * 0.15);
        float snowMask = clamp(max(slopeSnow, summitSnow * 0.75), 0.0, 1.0);

        vec3 rockTint = uRockColor * (0.78 + 0.44 * strata);
        vec3 albedo = mix(rockTint, uSnowColor, snowMask);

        float ndl = max(0.0, dot(N, L));
        float shadowFill = max(0.0, 0.45 + 0.55 * N.y);
        float fres = pow(max(0.0001, 1.0 - max(0.0, dot(N, V))), 3.5);

        vec3 lit = albedo * (uAmbientColor * shadowFill + uRimColor * ndl * 0.92);
        lit += uRimColor * fres * (0.14 + 0.22 * ndl);

        // Controlled aerial perspective so mountain ridges remain distinct
        float lowerMist = smoothstep(110.0, -210.0, vLocalPos.y) * 0.55;
        float finalHaze = clamp(uHazeMix + lowerMist * (1.0 - uHazeMix), 0.0, 0.92);
        vec3 col = mix(lit, uHazeColor, finalHaze);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

function createCloudSeaMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uDarkColor: { value: new THREE.Color(0x99b8d9) },
      uBrightColor: { value: new THREE.Color(0xf8fbff) },
      uAlpha: { value: 0.72 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUvPos;
      void main() {
        vUvPos = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uDarkColor;
      uniform vec3 uBrightColor;
      uniform float uAlpha;
      varying vec2 vUvPos;

      float hash21(vec2 p) {
        p = fract(p * vec2(234.34, 435.345));
        p += dot(p, p + 34.23);
        return fract(p.x * p.y);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise2(p);
          p = p * 2.05 + vec2(9.2, 5.7);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        float r = length(vUvPos);
        float radialFade = smoothstep(140.0, 520.0, r) * (1.0 - smoothstep(1850.0, 2400.0, r));
        vec2 p = vUvPos * 0.0022 + vec2(uTime * 0.007, -uTime * 0.004);
        float n = fbm(p);
        float billow = smoothstep(0.32, 0.78, n);
        vec3 col = mix(uDarkColor, uBrightColor, smoothstep(0.42, 0.82, n));
        float alpha = radialFade * billow * uAlpha;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

export class AlpineSkyAndVista {
  private scene: THREE.Scene;
  private root = new THREE.Group();

  private skyMesh: THREE.Mesh;
  private skyMat: THREE.ShaderMaterial;

  private midMassifMesh: THREE.Mesh;
  private midMassifMat: THREE.ShaderMaterial;

  private farMassifMesh: THREE.Mesh;
  private farMassifMat: THREE.ShaderMaterial;

  private cloudSeaMesh: THREE.Mesh;
  private cloudSeaMat: THREE.ShaderMaterial;

  private currentTime: TimeOfDay = 'dia';
  private currentWeather: WeatherType = 'sol';

  constructor(scene: THREE.Scene) {
    this.scene = scene;

    // 1. Atmospheric Sky Dome (stars, sun/moon Mie halo, cirrus clouds)
    const skyGeo = new THREE.SphereGeometry(5200, 48, 28);
    this.skyMat = createSkyMaterial();
    this.skyMesh = new THREE.Mesh(skyGeo, this.skyMat);
    this.skyMesh.renderOrder = -12;
    this.skyMesh.frustumCulled = false;

    // 2. Far 360° Matterhorn / Eiger Mountain Massif Ring (1900m..3550m)
    const farGeo = createMountainRingGeometry(1950, 3600, 14, 110, 760, 18.4, -155);
    this.farMassifMat = createMountainMaterial(0.34);
    this.farMassifMesh = new THREE.Mesh(farGeo, this.farMassifMat);
    this.farMassifMesh.renderOrder = -10;
    this.farMassifMesh.frustumCulled = false;

    // 3. Midground Valley Framing Mountain Ring (520m..1680m) closing terrain-to-mountain seam
    const midGeo = createMountainRingGeometry(680, 1850, 14, 100, 520, 4.2, -230);
    this.midMassifMat = createMountainMaterial(0.15);
    this.midMassifMesh = new THREE.Mesh(midGeo, this.midMassifMat);
    this.midMassifMesh.renderOrder = -8;
    this.midMassifMesh.frustumCulled = false;

    // 4. Valley Sea of Clouds nestled below mountain ridges
    const cloudGeo = new THREE.RingGeometry(120, 2600, 96, 10);
    cloudGeo.rotateX(-Math.PI / 2);
    this.cloudSeaMat = createCloudSeaMaterial();
    this.cloudSeaMesh = new THREE.Mesh(cloudGeo, this.cloudSeaMat);
    this.cloudSeaMesh.renderOrder = -6;
    this.cloudSeaMesh.frustumCulled = false;

    this.root.add(this.skyMesh, this.farMassifMesh, this.midMassifMesh, this.cloudSeaMesh);
    this.scene.add(this.root);
  }

  applyAtmosphere(time: TimeOfDay, weather: WeatherType, sunDir: THREE.Vector3): void {
    this.currentTime = time;
    this.currentWeather = weather;

    const p = PALETTES[time];
    const isBlizzard = weather === 'nevasca';
    const blizzardMix = isBlizzard ? 1.0 : 0.0;

    // Update sky dome uniforms
    this.skyMat.uniforms.uSunDir.value.copy(sunDir).normalize();
    this.skyMat.uniforms.uZenithColor.value.setHex(p.zenith);
    this.skyMat.uniforms.uUpperSkyColor.value.setHex(p.upperSky);
    this.skyMat.uniforms.uHorizonColor.value.setHex(
      isBlizzard && time === 'dia' ? 0xb8cade : p.horizon
    );
    this.skyMat.uniforms.uNadirColor.value.setHex(p.nadir);
    this.skyMat.uniforms.uSunDiscColor.value.setHex(p.sunDisc);
    this.skyMat.uniforms.uSunHaloColor.value.setHex(p.sunHalo);
    this.skyMat.uniforms.uSunHaloPower.value = p.sunHaloPower;
    this.skyMat.uniforms.uSunDiscSize.value = p.sunDiscSize;
    this.skyMat.uniforms.uStarStrength.value = p.starStrength;
    this.skyMat.uniforms.uCloudTint.value.setHex(p.cloudTint);
    this.skyMat.uniforms.uCloudHighlight.value.setHex(p.cloudHighlight);
    this.skyMat.uniforms.uCloudAlpha.value = p.cloudAlpha;
    this.skyMat.uniforms.uBlizzardMix.value = blizzardMix;

    // Update mountain massif shaders (peaks still read through mist in blizzards)
    const hazeColor = isBlizzard && time === 'dia' ? 0xc2d2e3 : p.mtnHaze;
    for (const [mat, baseMix] of [
      [this.midMassifMat, p.mtnHazeMid],
      [this.farMassifMat, p.mtnHazeFar],
    ] as const) {
      mat.uniforms.uSunDir.value.copy(sunDir).normalize();
      mat.uniforms.uSnowColor.value.setHex(p.mtnSnow);
      mat.uniforms.uRockColor.value.setHex(p.mtnRock);
      mat.uniforms.uRimColor.value.setHex(p.mtnRim);
      mat.uniforms.uAmbientColor.value.setHex(p.mtnAmbient);
      mat.uniforms.uHazeColor.value.setHex(hazeColor);
      mat.uniforms.uHazeMix.value = isBlizzard ? Math.min(0.86, baseMix + 0.45) : baseMix;
    }

    // Update cloud sea uniforms
    this.cloudSeaMat.uniforms.uDarkColor.value.setHex(p.cloudSeaDark);
    this.cloudSeaMat.uniforms.uBrightColor.value.setHex(p.cloudSeaBright);
    this.cloudSeaMat.uniforms.uAlpha.value = isBlizzard ? p.cloudSeaAlpha * 0.55 : p.cloudSeaAlpha;
  }

  update(_dt: number, elapsedSec: number, playerPos: THREE.Vector3): void {
    this.skyMat.uniforms.uTime.value = elapsedSec;
    this.cloudSeaMat.uniforms.uTime.value = elapsedSec;

    // Keep sky dome strictly centered on player/camera
    this.skyMesh.position.copy(playerPos);

    // Subtle lateral mountain parallax; longitudinal distance stays anchored ahead forever
    const px = playerPos.x;
    const py = playerPos.y;
    const pz = playerPos.z;

    this.midMassifMesh.position.set(px * 0.94, py - 24, pz);
    this.farMassifMesh.position.set(px * 0.98, py - 36, pz);
    this.cloudSeaMesh.position.set(px * 0.94, py - 235, pz);

    void this.currentTime;
    void this.currentWeather;
  }

  dispose(): void {
    this.skyMesh.geometry.dispose();
    this.skyMat.dispose();
    this.midMassifMesh.geometry.dispose();
    this.midMassifMat.dispose();
    this.farMassifMesh.geometry.dispose();
    this.farMassifMat.dispose();
    this.cloudSeaMesh.geometry.dispose();
    this.cloudSeaMat.dispose();
    this.scene.remove(this.root);
  }
}
