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
    horizon: 0xb6d8f6,
    nadir: 0xcbe2f5,
    sunDisc: 0xfffbeb,
    sunHalo: 0xffe8b8,
    sunHaloPower: 14.0,
    sunDiscSize: 0.9991,
    starStrength: 0.0,
    cloudTint: 0xe6f1fc,
    cloudHighlight: 0xffffff,
    cloudAlpha: 0.44,
    cloudSeaDark: 0xa2c0e0,
    cloudSeaBright: 0xf8fbff,
    cloudSeaAlpha: 0.78,
    mtnSnow: 0xf6faff,
    mtnRock: 0x3b4d66,
    mtnRim: 0xfff6e5,
    mtnAmbient: 0x7ba2cf,
    mtnHaze: 0xb8d8f4,
    mtnHazeMid: 0.12,
    mtnHazeFar: 0.28,
  },
  entardecer: {
    zenith: 0x171d3a,
    upperSky: 0x454976,
    horizon: 0xf7a272,
    nadir: 0xd98468,
    sunDisc: 0xfff0c2,
    sunHalo: 0xff8d47,
    sunHaloPower: 8.0,
    sunDiscSize: 0.9987,
    starStrength: 0.04,
    cloudTint: 0x916a86,
    cloudHighlight: 0xffbe88,
    cloudAlpha: 0.58,
    cloudSeaDark: 0xb87e78,
    cloudSeaBright: 0xffd5b8,
    cloudSeaAlpha: 0.86,
    mtnSnow: 0xffe4d6,
    mtnRock: 0x464969,
    mtnRim: 0xffad78,
    mtnAmbient: 0x6f739c,
    mtnHaze: 0xe09e84,
    mtnHazeMid: 0.16,
    mtnHazeFar: 0.34,
  },
  'noite-iluminada': {
    zenith: 0x050b18,
    upperSky: 0x0d1d3b,
    horizon: 0x223c64,
    nadir: 0x101c30,
    sunDisc: 0xe8f2ff,
    sunHalo: 0x6ba6ff,
    sunHaloPower: 18.0,
    sunDiscSize: 0.9993,
    starStrength: 0.88,
    cloudTint: 0x1e3557,
    cloudHighlight: 0x6b94cc,
    cloudAlpha: 0.36,
    cloudSeaDark: 0x182b47,
    cloudSeaBright: 0x527eb5,
    cloudSeaAlpha: 0.68,
    mtnSnow: 0xc8e0ff,
    mtnRock: 0x223552,
    mtnRim: 0x9ec6ff,
    mtnAmbient: 0x4b6fa1,
    mtnHaze: 0x182b49,
    mtnHazeMid: 0.18,
    mtnHazeFar: 0.34,
  },
  'noite-tenebrosa': {
    zenith: 0x010308,
    upperSky: 0x030814,
    horizon: 0x081324,
    nadir: 0x03060c,
    sunDisc: 0xdbeafe,
    sunHalo: 0x3b639c,
    sunHaloPower: 22.0,
    sunDiscSize: 0.99945,
    starStrength: 1.0,
    cloudTint: 0x0a1322,
    cloudHighlight: 0x243b5c,
    cloudAlpha: 0.24,
    cloudSeaDark: 0x050a14,
    cloudSeaBright: 0x1a2c47,
    cloudSeaAlpha: 0.42,
    mtnSnow: 0x4c6d96,
    mtnRock: 0x101b2e,
    mtnRim: 0x6d9fd9,
    mtnAmbient: 0x1f3350,
    mtnHaze: 0x050b16,
    mtnHazeMid: 0.16,
    mtnHazeFar: 0.30,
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
  let amp = 0.58;
  let freq = 1.0;
  let weight = 1.0;
  const wx = (vnoise(x * 0.75 + 4.1, z * 0.75 - 2.3) - 0.5) * 0.35;
  const wz = (vnoise(x * 0.75 - 5.7, z * 0.75 + 6.4) - 0.5) * 0.35;
  const sx = x + wx;
  const sz = z + wz;

  for (let i = 0; i < 3; i++) {
    const n = vnoise(sx * freq, sz * freq) * 2 - 1;
    let signal = Math.pow(Math.max(0.0001, 1.0 - Math.abs(n)), 1.38);
    signal *= weight;
    weight = Math.min(1.0, Math.max(0.18, signal * 1.55));
    sum += signal * amp;
    freq *= 2.02;
    amp *= 0.46;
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
      uSunDir: { value: new THREE.Vector3(-0.74, 0.39, -0.55).normalize() },
      uZenithColor: { value: new THREE.Color(0x0a3875) },
      uUpperSkyColor: { value: new THREE.Color(0x1e6bb8) },
      uHorizonColor: { value: new THREE.Color(0xb6d8f6) },
      uNadirColor: { value: new THREE.Color(0xcbe2f5) },
      uSunDiscColor: { value: new THREE.Color(0xfffbeb) },
      uSunHaloColor: { value: new THREE.Color(0xffe8b8) },
      uSunHaloPower: { value: 14.0 },
      uSunDiscSize: { value: 0.9991 },
      uStarStrength: { value: 0.0 },
      uCloudTint: { value: new THREE.Color(0xe6f1fc) },
      uCloudHighlight: { value: new THREE.Color(0xffffff) },
      uCloudAlpha: { value: 0.44 },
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

        // Multi-stop vertical atmospheric gradient
        vec3 sky = mix(uNadirColor, uHorizonColor, smoothstep(-0.22, 0.02, y));
        sky = mix(sky, uUpperSkyColor, smoothstep(0.01, 0.28, y));
        sky = mix(sky, uZenithColor, smoothstep(0.24, 0.85, y));

        // Sun / Moon disc & Mie scattering halo
        vec3 sunDir = normalize(uSunDir + vec3(1e-5));
        float sunDot = max(0.0, dot(dir, sunDir));
        float halo = pow(max(0.0001, sunDot), uSunHaloPower) * 0.55;
        float wideGlow = pow(max(0.0001, sunDot), 3.0) * 0.22;
        float disc = smoothstep(uSunDiscSize, uSunDiscSize + 0.0006, sunDot);
        sky += uSunHaloColor * (halo + wideGlow) * (1.0 - uBlizzardMix * 0.72);
        sky = mix(sky, uSunDiscColor, disc * (1.0 - uBlizzardMix * 0.85));

        // Subtle diagonal Milky Way star-dust band on clear night skies
        if (uStarStrength > 0.4 && y > -0.02) {
          float milkyAxis = abs(dir.x * 0.62 - dir.y * 0.58 + dir.z * 0.52);
          float bandMask = (1.0 - smoothstep(0.04, 0.34, milkyAxis)) * smoothstep(0.02, 0.22, y);
          float mwNoise = fbm2(dir.xz * 3.8 + vec2(dir.y * 4.2, 2.7));
          float mwRift = smoothstep(0.32, 0.78, mwNoise);
          float mwStrength = bandMask * mwRift * uStarStrength * (1.0 - uBlizzardMix * 0.92);
          sky += mix(vec3(0.06, 0.11, 0.22), vec3(0.16, 0.26, 0.42), mwRift) * mwStrength * 0.75;
        }

        // Procedural alpine stars at night
        if (uStarStrength > 0.01 && y > -0.02) {
          float starVis = smoothstep(-0.01, 0.16, y) * uStarStrength * (1.0 - uBlizzardMix * 0.9);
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

    // Smooth 3D pyramidal alpine massif envelope (0 at skirts, rising naturally to crest)
    const profileEnv =
      ir === 0 || ir === rows - 1
        ? 0
        : Math.pow(Math.max(0.0001, Math.sin(rt * Math.PI)), 1.32);

    for (let ia = 0; ia < cols; ia++) {
      const wrappedIa = ia % angularSegs;
      const ang = (wrappedIa / angularSegs) * Math.PI * 2;
      // ang = 0 -> -Z straight ahead downhill
      const dx = Math.sin(ang);
      const dz = -Math.cos(ang);
      const x = dx * r;
      const z = dz * r;

      const aheadCos = Math.cos(ang);
      const spread = Math.abs(Math.sin(ang));
      const corridorClear =
        seedOffset < 10 && aheadCos > 0
          ? Math.min(1, Math.pow(Math.max(0.0001, spread / 0.50), 1.85))
          : 1.0;
      const valleyChannel =
        seedOffset < 10
          ? corridorClear * (0.45 + 0.55 * Math.min(1, spread * 1.6))
          : 0.78 + 0.22 * (1 - Math.max(0, aheadCos) * 0.42);

      const rScale = 2.5 + rt * 1.65;
      const rx = dx * rScale + seedOffset;
      const rz = dz * rScale + seedOffset * 0.7;
      const n1 = ridgedMtnNoise(rx, rz);
      const n2 = ridgedMtnNoise(rx * 2.15 - seedOffset * 0.4, rz * 2.15 + seedOffset);
      const n3 = ridgedMtnNoise(rx * 4.35 + seedOffset * 1.1, rz * 4.35 - seedOffset * 0.8);
      const combined = n1 * 0.56 + n2 * 0.28 + n3 * 0.16;
      const ridgeH = Math.pow(Math.max(0.001, combined), 1.24) * heightScale * 1.32 * valleyChannel;

      let y = baseElevation + ridgeH * profileEnv - (1 - corridorClear) * 240;
      if (ir === 0 || ir === rows - 1) y = baseElevation - 190;

      const idx = ir * cols + ia;
      positions[idx * 3] = x;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = z;
      heightsNorm[idx] = Math.min(1, Math.max(0, (ridgeH * profileEnv) / Math.max(1, heightScale * 1.15)));
    }
  }

  for (let ir = 0; ir < radialSegs; ir++) {
    for (let ia = 0; ia < angularSegs; ia++) {
      const a = ir * cols + ia;
      const b = a + 1;
      const c = (ir + 1) * cols + ia;
      const d = c + 1;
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
      uSunDir: { value: new THREE.Vector3(-0.74, 0.39, -0.55).normalize() },
      uSnowColor: { value: new THREE.Color(0xf8fbff) },
      uRockColor: { value: new THREE.Color(0x1f2a38) },
      uRimColor: { value: new THREE.Color(0xfff5e0) },
      uAmbientColor: { value: new THREE.Color(0x6f94c2) },
      uHazeColor: { value: new THREE.Color(0xb2d4f2) },
      uHazeMix: { value: hazeMixDefault },
    },
    vertexShader: /* glsl */ `
      attribute float aHeightNorm;
      varying vec3 vWorldNormal;
      varying vec3 vLocalPos;
      varying float vHeightNorm;
      void main() {
        vWorldNormal = normalize(mat3(modelMatrix) * normal + vec3(1e-5));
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

      float fbmRot(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 m = mat2(0.80, -0.60, 0.60, 0.80);
        for (int i = 0; i < 4; i++) {
          v += a * vnoise(p);
          p = m * p * 2.04 + vec2(11.7, 23.3);
          a *= 0.5;
        }
        return v;
      }

      float ridgedRock(vec2 p) {
        float v = 0.0;
        float a = 0.55;
        mat2 m = mat2(0.80, -0.60, 0.60, 0.80);
        for (int i = 0; i < 3; i++) {
          float n = 1.0 - abs(vnoise(p) * 2.0 - 1.0);
          v += a * n * n;
          p = m * p * 2.12 + vec2(7.3, 19.1);
          a *= 0.48;
        }
        return v;
      }

      void main() {
        vec3 baseN = normalize(vWorldNormal + vec3(1e-5));
        float az = atan(vLocalPos.z, vLocalPos.x);
        vec2 gullyUv = vec2(az * 24.0, vLocalPos.y * 0.0042);
        float couloir = ridgedRock(gullyUv);
        float crag = fbmRot(vec2(az * 46.0 + vLocalPos.y * 0.005, vLocalPos.y * 0.011));
        float strata = fbmRot(vec2(az * 10.0, vLocalPos.y * 0.020 + couloir * 0.9));

        float bx = ridgedRock(gullyUv + vec2(0.06, 0.0)) - couloir;
        float by = ridgedRock(gullyUv + vec2(0.0, 0.06)) - couloir;
        vec3 N = normalize(baseN + vec3(-bx * 0.28, -by * 0.14, bx * 0.18) + vec3(1e-5));

        vec3 L = normalize(vec3(uSunDir.x, max(0.28, uSunDir.y), abs(uSunDir.z) * 0.56) + vec3(1e-5));
        vec3 V = normalize(-vLocalPos + vec3(1e-5));

        float snowMask = smoothstep(0.56, 0.76, N.y + (couloir - 0.50) * 0.28 + (vHeightNorm - 0.48) * 0.16);
        vec3 rockTint = uRockColor * (0.76 + 0.36 * strata) * (0.82 + 0.32 * crag);
        vec3 albedo = mix(rockTint, uSnowColor, snowMask);

        float ndl = max(0.0, dot(N, L));
        float shadowFill = max(0.0, 0.36 + 0.64 * N.y);
        float fres = pow(max(0.0001, 1.0 - max(0.0, dot(N, V))), 3.5);

        vec3 lit = albedo * (uAmbientColor * shadowFill + uRimColor * ndl * 1.12);
        lit += uRimColor * fres * (0.12 + 0.24 * ndl);

        // Soft vertical atmospheric mist into valley clouds
        float lowerMist = smoothstep(140.0, -200.0, vLocalPos.y) * 0.86;
        float finalHaze = clamp(uHazeMix + lowerMist * (1.0 - uHazeMix), 0.0, 0.96);
        vec3 col = mix(lit, uHazeColor, finalHaze);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

function createValleyFloorMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    side: THREE.DoubleSide,
    uniforms: {
      uHazeColor: { value: new THREE.Color(0xb2d4f2) },
      uDarkColor: { value: new THREE.Color(0xa2c0e0) },
      uAlpha: { value: 0.94 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUvPos;
      void main() {
        vUvPos = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uHazeColor;
      uniform vec3 uDarkColor;
      uniform float uAlpha;
      varying vec2 vUvPos;
      void main() {
        float r = length(vUvPos);
        float innerFade = smoothstep(380.0, 620.0, r);
        float outerFade = 1.0 - smoothstep(2900.0, 3550.0, r);
        vec3 col = mix(uHazeColor, uDarkColor, smoothstep(450.0, 1700.0, r));
        float alpha = innerFade * outerFade * uAlpha;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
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
      uDarkColor: { value: new THREE.Color(0xa2c0e0) },
      uBrightColor: { value: new THREE.Color(0xf8fbff) },
      uAlpha: { value: 0.78 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUvPos;
      varying float vBillowCrest;

      float hash21v(vec2 p) {
        p = fract(p * vec2(234.34, 435.345));
        p += dot(p, p + 34.23);
        return fract(p.x * p.y);
      }
      float noise2v(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21v(i), hash21v(i + vec2(1.0, 0.0)), u.x),
          mix(hash21v(i + vec2(0.0, 1.0)), hash21v(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        vec3 pos = position;
        vec2 p = pos.xz * 0.0024 + vec2(uTime * 0.006, -uTime * 0.004);
        float b = noise2v(p) * 0.65 + noise2v(p * 2.1 + vec2(5.1, 3.7)) * 0.35;
        pos.y += (b - 0.5) * 44.0;
        vUvPos = pos.xz;
        vBillowCrest = b;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uDarkColor;
      uniform vec3 uBrightColor;
      uniform float uAlpha;
      varying vec2 vUvPos;
      varying float vBillowCrest;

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

      void main() {
        float r = length(vUvPos);
        float radialFade = smoothstep(420.0, 740.0, r) * (1.0 - smoothstep(2000.0, 2600.0, r));
        vec2 p = vUvPos * 0.0024 + vec2(uTime * 0.007, -uTime * 0.004);
        float fineN = noise2(p * 2.1 + vec2(9.2, 5.7));
        float n = vBillowCrest * 0.62 + fineN * 0.38;
        float billow = smoothstep(0.26, 0.76, n);
        vec3 col = mix(uDarkColor, uBrightColor, smoothstep(0.36, 0.80, n));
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

  private valleyFloorMesh: THREE.Mesh;
  private valleyFloorMat: THREE.ShaderMaterial;

  private cloudSeaMesh: THREE.Mesh;
  private cloudSeaMat: THREE.ShaderMaterial;

  private currentTime: TimeOfDay = 'dia';
  private currentWeather: WeatherType = 'sol';

  constructor(scene: THREE.Scene) {
    this.scene = scene;

    // Positive renderOrder after terrain (0) enables Early-Z occlusion for ~75% of distant/sky pixels!
    const skyGeo = new THREE.SphereGeometry(5200, 36, 20);
    this.skyMat = createSkyMaterial();
    this.skyMesh = new THREE.Mesh(skyGeo, this.skyMat);
    this.skyMesh.renderOrder = 3;
    this.skyMesh.frustumCulled = false;

    const farGeo = createMountainRingGeometry(2050, 4050, 22, 260, 1260, 18.4, -180);
    this.farMassifMat = createMountainMaterial(0.28);
    this.farMassifMesh = new THREE.Mesh(farGeo, this.farMassifMat);
    this.farMassifMesh.renderOrder = 2;
    this.farMassifMesh.frustumCulled = false;

    const midGeo = createMountainRingGeometry(740, 2050, 18, 200, 740, 4.2, -230);
    this.midMassifMat = createMountainMaterial(0.12);
    this.midMassifMesh = new THREE.Mesh(midGeo, this.midMassifMat);
    this.midMassifMesh.renderOrder = 1;
    this.midMassifMesh.frustumCulled = false;

    const floorGeo = new THREE.RingGeometry(340, 3600, 64, 4);
    floorGeo.rotateX(-Math.PI / 2);
    this.valleyFloorMat = createValleyFloorMaterial();
    this.valleyFloorMesh = new THREE.Mesh(floorGeo, this.valleyFloorMat);
    this.valleyFloorMesh.renderOrder = 4;
    this.valleyFloorMesh.frustumCulled = false;

    const cloudGeo = new THREE.RingGeometry(380, 2650, 80, 10);
    cloudGeo.rotateX(-Math.PI / 2);
    this.cloudSeaMat = createCloudSeaMaterial();
    this.cloudSeaMesh = new THREE.Mesh(cloudGeo, this.cloudSeaMat);
    this.cloudSeaMesh.renderOrder = 5;
    this.cloudSeaMesh.frustumCulled = false;

    this.root.add(
      this.skyMesh,
      this.farMassifMesh,
      this.midMassifMesh,
      this.valleyFloorMesh,
      this.cloudSeaMesh
    );
    this.scene.add(this.root);
  }

  applyAtmosphere(time: TimeOfDay, weather: WeatherType, sunDir: THREE.Vector3): void {
    this.currentTime = time;
    this.currentWeather = weather;

    const p = PALETTES[time];
    const isBlizzard = weather === 'nevasca';
    const blizzardMix = isBlizzard ? 1.0 : 0.0;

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

    this.valleyFloorMat.uniforms.uHazeColor.value.setHex(hazeColor);
    this.valleyFloorMat.uniforms.uDarkColor.value.setHex(p.cloudSeaDark);
    this.valleyFloorMat.uniforms.uAlpha.value = time === 'noite-tenebrosa' ? 0.92 : 0.96;

    this.cloudSeaMat.uniforms.uDarkColor.value.setHex(p.cloudSeaDark);
    this.cloudSeaMat.uniforms.uBrightColor.value.setHex(p.cloudSeaBright);
    this.cloudSeaMat.uniforms.uAlpha.value = isBlizzard ? p.cloudSeaAlpha * 0.62 : p.cloudSeaAlpha;
  }

  update(_dt: number, elapsedSec: number, playerPos: THREE.Vector3): void {
    this.skyMat.uniforms.uTime.value = elapsedSec;
    this.cloudSeaMat.uniforms.uTime.value = elapsedSec;

    this.skyMesh.position.copy(playerPos);

    const px = playerPos.x;
    const py = playerPos.y;
    const pz = playerPos.z;

    this.midMassifMesh.position.set(px * 0.94, py - 24, pz);
    this.farMassifMesh.position.set(px * 0.98, py - 36, pz);
    this.valleyFloorMesh.position.set(px * 0.94, py - 285, pz);
    this.cloudSeaMesh.position.set(px * 0.94, py - 220, pz);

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
    this.valleyFloorMesh.geometry.dispose();
    this.valleyFloorMat.dispose();
    this.cloudSeaMesh.geometry.dispose();
    this.cloudSeaMat.dispose();
    this.scene.remove(this.root);
  }
}
