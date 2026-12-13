import * as THREE from 'three';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

/**
 * Shared procedural texture suite + NaN-safe optical post-processing pass.
 * Zero external fetches; designed to bake once at startup and share across
 * terrain shaders, forest grounding AO, powder plumes, and snowfall streaks.
 */

function hash2(ix: number, iy: number, seed: number): number {
  let n = (ix * 374761393 + iy * 668265263 + seed * 1442695041) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  n = n ^ (n >>> 16);
  return (n >>> 0) / 4294967295;
}

function periodicNoise(x: number, y: number, px: number, py: number, seed: number): number {
  const fx = Math.floor(x);
  const fy = Math.floor(y);
  const tx = x - fx;
  const ty = y - fy;
  const ux = tx * tx * (3 - 2 * tx);
  const uy = ty * ty * (3 - 2 * ty);

  const x0 = ((fx % px) + px) % px;
  const x1 = (x0 + 1) % px;
  const y0 = ((fy % py) + py) % py;
  const y1 = (y0 + 1) % py;

  const a = hash2(x0, y0, seed);
  const b = hash2(x1, y0, seed);
  const c = hash2(x0, y1, seed);
  const d = hash2(x1, y1, seed);

  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function periodicFbm(
  u: number,
  v: number,
  basePx: number,
  basePy: number,
  octaves: number,
  seed: number
): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let px = basePx;
  let py = basePy;
  for (let o = 0; o < octaves; o += 1) {
    sum += amp * periodicNoise(u * px, v * py, px, py, seed + o * 31);
    norm += amp;
    amp *= 0.5;
    px *= 2;
    py *= 2;
  }
  return sum / Math.max(0.0001, norm);
}

function periodicVoronoiRidge(u: number, v: number, px: number, py: number, seed: number): number {
  const x = u * px;
  const y = v * py;
  const ix = Math.floor(x);
  const iy = Math.floor(y);

  let d1 = 10;
  let d2 = 10;
  for (let oy = -1; oy <= 1; oy += 1) {
    for (let ox = -1; ox <= 1; ox += 1) {
      const cx = (((ix + ox) % px) + px) % px;
      const cy = (((iy + oy) % py) + py) % py;
      const rx = hash2(cx, cy, seed);
      const ry = hash2(cx, cy, seed + 17);
      const dx = ix + ox + rx - x;
      const dy = iy + oy + ry - y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < d1) {
        d2 = d1;
        d1 = dist;
      } else if (dist < d2) {
        d2 = dist;
      }
    }
  }
  return Math.max(0, Math.min(1, 1.0 - (d2 - d1) * 2.4));
}

function finalizeDataTexture(
  data: Uint8Array,
  size: number,
  wrap: THREE.Wrapping,
  mipmaps = true
): THREE.DataTexture {
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = wrap;
  tex.wrapT = wrap;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = mipmaps ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  tex.generateMipmaps = mipmaps;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Seamless 4-channel terrain detail atlas:
 *  R = fine snow crystal micro-grain
 *  G = anisotropic wind-drift sastrugi snow waves
 *  B = Voronoi + FBM granite cliff strata & fractures
 *  A = sparse crisp diamond micro-sparkle mask
 */
export function createSnowDetailTexture(size = 256): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    const v = y / size;
    for (let x = 0; x < size; x += 1) {
      const u = x / size;
      const wx = periodicFbm(u, v, 4, 4, 3, 19) - 0.5;
      const wy = periodicFbm(u, v, 4, 4, 3, 43) - 0.5;

      // R: fine snow crystal grain
      const rGrain = periodicFbm(u + wx * 0.14, v + wy * 0.14, 10, 10, 4, 71);

      // G: wind-sculpted sastrugi waves (anisotropic across wind axis)
      const driftWarp = periodicFbm(u, v, 3, 6, 3, 109) - 0.5;
      const gSastrugi = periodicFbm(u + driftWarp * 0.28, v + wy * 0.12, 3, 12, 4, 149);

      // B: granite rock strata + fractured cracks
      const vor = periodicVoronoiRidge(u + wx * 0.12, v + wy * 0.12, 7, 7, 211);
      const strata = periodicFbm(u + wx * 0.1, v * 1.4, 4, 16, 4, 263);
      const bGranite = Math.max(0, Math.min(1, vor * 0.56 + strata * 0.44));

      // A: crisp diamond crystal sparkle points
      const spRaw = hash2(x, y, 509);
      const neighbor = hash2((x + 1) % size, (y + 3) % size, 773);
      const aSparkle = spRaw > 0.94 ? Math.min(1, (spRaw - 0.94) / 0.06) * (0.45 + neighbor * 0.55) : 0;

      const idx = (y * size + x) * 4;
      data[idx] = Math.round(rGrain * 255);
      data[idx + 1] = Math.round(gSastrugi * 255);
      data[idx + 2] = Math.round(bGranite * 255);
      data[idx + 3] = Math.round(aSparkle * 255);
    }
  }
  return finalizeDataTexture(data, size, THREE.RepeatWrapping, true);
}

/**
 * Multi-lobe directional top-lit volumetric powder puff texture:
 *  R = top-lit directional shading (0.36 + (0.5 - ny * 0.48) * 0.5 + fineFbm * 0.38)
 *  G = coarse billow FBM
 *  B = fine erosion mask
 *  A = multi-lobe volumetric cloudlet alpha
 */
export function createPowderPuffTexture(size = 192): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  const lobes: Array<[number, number, number, number]> = [
    [0.0, 0.0, 0.88, 1.0],
    [-0.28, -0.14, 0.58, 0.82],
    [0.27, -0.12, 0.56, 0.78],
    [-0.18, 0.24, 0.54, 0.74],
    [0.22, 0.22, 0.52, 0.72],
  ];

  for (let y = 0; y < size; y += 1) {
    const v = y / size;
    const ny = v * 2 - 1;
    for (let x = 0; x < size; x += 1) {
      const u = x / size;
      const nx = u * 2 - 1;

      const coarse = periodicFbm(u, v, 4, 4, 4, 313);
      const fine = periodicFbm(u, v, 8, 8, 3, 409);

      let lobeMax = 0;
      for (const [lx, ly, rad, w] of lobes) {
        const dx = nx - lx;
        const dy = ny - ly;
        const d = Math.sqrt(dx * dx + dy * dy) / rad;
        const vLobe = Math.max(0, 1.0 - d) * w;
        if (vLobe > lobeMax) lobeMax = vLobe;
      }

      const alpha = Math.max(0, Math.min(1, lobeMax * 1.15 + (coarse - 0.5) * 0.42 + (fine - 0.5) * 0.18));
      const topLit = Math.max(
        0,
        Math.min(1, 0.36 + (0.5 - ny * 0.48) * 0.5 + (fine - 0.5) * 0.38)
      );

      const idx = (y * size + x) * 4;
      data[idx] = Math.round(topLit * 255);
      data[idx + 1] = Math.round(coarse * 255);
      data[idx + 2] = Math.round(fine * 255);
      data[idx + 3] = Math.round(alpha * 255);
    }
  }
  return finalizeDataTexture(data, size, THREE.ClampToEdgeWrapping, true);
}

/**
 * 4-point concave diamond star glint + bright frost core for flying ice crystals & glowing eyes.
 */
export function createIceGlintTexture(size = 128): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    const ny = ((y + 0.5) / size) * 2 - 1;
    for (let x = 0; x < size; x += 1) {
      const nx = ((x + 0.5) / size) * 2 - 1;
      const r = Math.sqrt(nx * nx + ny * ny);
      const ax = Math.abs(nx);
      const ay = Math.abs(ny);

      const core = Math.exp(-r * r * 26.0);
      const spikeX = Math.exp(-ay * 17.5) * Math.max(0, 1.0 - ax * 1.04);
      const spikeY = Math.exp(-ax * 17.5) * Math.max(0, 1.0 - ay * 1.04);
      const spikes = Math.pow(Math.max(0.0001, Math.max(spikeX, spikeY)), 1.32) * 0.92;
      const halo = Math.exp(-r * r * 6.0) * 0.38 * Math.max(0, 1.0 - r);
      const edgeFade = Math.max(0, Math.min(1, (1.0 - r) * 4.5));

      const intensity = Math.max(0, Math.min(1, (core + spikes + halo) * edgeFade));
      const val = Math.round(intensity * 255);

      const idx = (y * size + x) * 4;
      data[idx] = val;
      data[idx + 1] = val;
      data[idx + 2] = val;
      data[idx + 3] = val;
    }
  }
  return finalizeDataTexture(data, size, THREE.ClampToEdgeWrapping, true);
}

/**
 * Cool-slate radial contact AO gradient to ground pine trees & alpine obstacles on snow.
 */
export function createContactShadowTexture(size = 128): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    const ny = ((y + 0.5) / size) * 2 - 1;
    for (let x = 0; x < size; x += 1) {
      const nx = ((x + 0.5) / size) * 2 - 1;
      const r = Math.sqrt(nx * nx + ny * ny);
      const falloff = Math.exp(-r * r * 4.6) * Math.max(0, Math.min(1, (1.0 - r) * 3.5));

      const idx = (y * size + x) * 4;
      data[idx] = 26;
      data[idx + 1] = 44;
      data[idx + 2] = 74;
      data[idx + 3] = Math.round(falloff * 185);
    }
  }
  return finalizeDataTexture(data, size, THREE.ClampToEdgeWrapping, true);
}

/**
 * Seamless tileable FBM noise texture for sky cirrus clouds, Milky Way rifts, and cloud sea.
 *  R = coarse smooth cloud FBM
 *  G = medium detail FBM
 *  B = warped ridge blend
 *  A = 255
 */
export function createCloudNoiseTexture(size = 128): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    const v = y / size;
    for (let x = 0; x < size; x += 1) {
      const u = x / size;
      const wx = periodicFbm(u, v, 3, 3, 2, 13) - 0.5;
      const wy = periodicFbm(u, v, 3, 3, 2, 37) - 0.5;
      const coarse = periodicFbm(u + wx * 0.12, v + wy * 0.12, 3, 3, 4, 61);
      const fine = periodicFbm(u - wy * 0.08, v + wx * 0.08, 6, 6, 3, 97);
      const ridge = Math.max(0, Math.min(1, 1.0 - Math.abs(coarse * 2 - 1) * 0.9));

      const idx = (y * size + x) * 4;
      data[idx] = Math.round(coarse * 255);
      data[idx + 1] = Math.round(fine * 255);
      data[idx + 2] = Math.round(ridge * 255);
      data[idx + 3] = 255;
    }
  }
  return finalizeDataTexture(data, size, THREE.RepeatWrapping, true);
}

export interface AlpenTextureSuite {
  snowDetailTex: THREE.DataTexture;
  powderPuffTex: THREE.DataTexture;
  iceGlintTex: THREE.DataTexture;
  contactShadowTex: THREE.DataTexture;
  cloudNoiseTex: THREE.DataTexture;
  dispose: () => void;
}

let cachedDesktopSuite: AlpenTextureSuite | null = null;
let cachedMobileSuite: AlpenTextureSuite | null = null;

export function getSharedAlpenTextureSuite(mobile = false): AlpenTextureSuite {
  if (mobile) {
    if (!cachedMobileSuite) {
      cachedMobileSuite = createAlpenTextureSuite(true);
    }
    return cachedMobileSuite;
  }
  if (!cachedDesktopSuite) {
    cachedDesktopSuite = createAlpenTextureSuite(false);
  }
  return cachedDesktopSuite;
}

export function createAlpenTextureSuite(mobile = false): AlpenTextureSuite {
  const snowDetailTex = createSnowDetailTexture(mobile ? 192 : 256);
  const powderPuffTex = createPowderPuffTexture(192);
  const iceGlintTex = createIceGlintTexture(128);
  const contactShadowTex = createContactShadowTexture(128);
  const cloudNoiseTex = createCloudNoiseTexture(128);

  return {
    snowDetailTex,
    powderPuffTex,
    iceGlintTex,
    contactShadowTex,
    cloudNoiseTex,
    dispose() {
      snowDetailTex.dispose();
      powderPuffTex.dispose();
      iceGlintTex.dispose();
      contactShadowTex.dispose();
      cloudNoiseTex.dispose();
    },
  };
}

export const AlpenPostShader = {
  name: 'AlpenPostShader',
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uTime: { value: 0 },
    uAspect: { value: 16 / 9 },
    uVignette: { value: 0.2 },
    uDangerPulse: { value: 0 },
    uSpeedRatio: { value: 0 },
    uShockwaveProgress: { value: 0 },
    uShockwaveStrength: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uAspect;
    uniform float uVignette;
    uniform float uDangerPulse;
    uniform float uSpeedRatio;
    uniform float uShockwaveProgress;
    uniform float uShockwaveStrength;
    varying vec2 vUv;

    void main() {
      // Early-out fast path when all dynamic effects + vignette are inactive
      float effectWeight = uVignette + uDangerPulse + uSpeedRatio + uShockwaveStrength;
      if (effectWeight <= 0.001) {
        gl_FragColor = texture2D(tDiffuse, vUv);
        return;
      }

      vec2 uv = vUv;
      vec2 centerDelta = uv - vec2(0.5);
      vec2 aspectDelta = vec2(centerDelta.x * uAspect, centerDelta.y);
      float r = length(aspectDelta);
      vec2 radDir = (r > 1e-4) ? (centerDelta / max(length(centerDelta), 1e-4)) : vec2(0.0);

      // 1. Expanding radial shockwave refraction on hard landings
      float shockCa = 0.0;
      if (uShockwaveStrength > 0.001 && uShockwaveProgress > 0.001 && uShockwaveProgress < 0.999) {
        float waveR = uShockwaveProgress * 1.15;
        float distWave = r - waveR;
        float bandArg = distWave / 0.07;
        float waveBand = exp(-(bandArg * bandArg));
        float fadeWave = (1.0 - uShockwaveProgress) * uShockwaveStrength;
        uv += radDir * sin(distWave * 36.0) * waveBand * 0.018 * fadeWave;
        shockCa = waveBand * fadeWave * 0.01;
      }

      // 2. Peripheral radial chromatic fringe & subtle speed wind blur (keeps center 65% sharp)
      float edgeMask = smoothstep(0.32, 0.85, length(centerDelta) * 1.42);
      float totalCa = uSpeedRatio * edgeMask * 0.0045 + shockCa;

      vec3 col;
      if (totalCa > 0.0003) {
        vec2 caOff = radDir * totalCa;
        col.r = texture2D(tDiffuse, clamp(uv + caOff, 0.001, 0.999)).r;
        col.g = texture2D(tDiffuse, clamp(uv, 0.001, 0.999)).g;
        col.b = texture2D(tDiffuse, clamp(uv - caOff, 0.001, 0.999)).b;
      } else {
        col = texture2D(tDiffuse, clamp(uv, 0.001, 0.999)).rgb;
      }

      if (uSpeedRatio > 0.02 && edgeMask > 0.01) {
        vec2 blurStep = radDir * uSpeedRatio * edgeMask * 0.0055;
        vec3 s1 = texture2D(tDiffuse, clamp(uv - blurStep, 0.001, 0.999)).rgb;
        vec3 s2 = texture2D(tDiffuse, clamp(uv - blurStep * 2.0, 0.001, 0.999)).rgb;
        col = mix(col, (col + s1 + s2) / 3.0, clamp(uSpeedRatio * edgeMask * 0.52, 0.0, 0.55));
      }

      // 3. Subtle optical lens vignette
      float d = length(centerDelta);
      if (uVignette > 0.001) {
        float vig = smoothstep(0.84, 0.28, d);
        col *= mix(1.0, vig, clamp(uVignette, 0.0, 0.45));
      }

      // 4. Red-icy adrenaline danger edge vignette when chasing bear closes in
      if (uDangerPulse > 0.005) {
        float beat = 0.65 + 0.35 * sin(uTime * 11.0);
        float dangerMask = smoothstep(0.24, 0.72, d) * uDangerPulse * beat;
        vec3 dangerTint = mix(vec3(0.75, 0.06, 0.08), vec3(0.95, 0.16, 0.22), 0.5);
        col = mix(col, col * 0.72 + dangerTint * 0.55, clamp(dangerMask, 0.0, 0.68));
      }

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

export function createAlpenPostPass(aspect = 16 / 9): ShaderPass {
  const pass = new ShaderPass(AlpenPostShader);
  pass.uniforms.uAspect.value = aspect;
  return pass;
}
