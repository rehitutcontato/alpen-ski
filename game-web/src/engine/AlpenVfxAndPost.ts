import * as THREE from 'three';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { EquipmentCategory } from '../types/game';

/**
 * Shared procedural texture suite (CPU fast fallback + 1024px GPU PBR baker),
 * brand topsheet generator, DepthTexture soft-particle GLSL helpers,
 * and NaN-safe optical post-processing pass.
 */

export interface DepthSharedUniforms {
  tDepth: { value: THREE.Texture | null };
  uResolution: { value: THREE.Vector2 };
  uCameraNear: { value: number };
  uCameraFar: { value: number };
  uHasDepth: { value: number };
}

export const DEPTH_FADE_GLSL = /* glsl */ `
uniform sampler2D tDepth;
uniform vec2 uResolution;
uniform float uCameraNear;
uniform float uCameraFar;
uniform float uHasDepth;

float alpenLinearizeDepth(float zVal) {
  float ndc = zVal * 2.0 - 1.0;
  return (2.0 * uCameraNear * uCameraFar) /
         max(0.0001, uCameraFar + uCameraNear - ndc * (uCameraFar - uCameraNear));
}

float alpenSceneDepthDiff() {
  if (uHasDepth < 0.5) return 99.0;
  vec2 screenUv = gl_FragCoord.xy / max(uResolution, vec2(1.0));
  float sceneZ = alpenLinearizeDepth(texture2D(tDepth, clamp(screenUv, 0.001, 0.999)).r);
  float fragZ = alpenLinearizeDepth(gl_FragCoord.z);
  return max(0.0, sceneZ - fragZ);
}
`;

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
  mipmaps = true,
  anisotropy = 1
): THREE.DataTexture {
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = wrap;
  tex.wrapT = wrap;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = mipmaps ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  tex.generateMipmaps = mipmaps;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Seamless 4-channel terrain detail atlas (CPU fast baker for <=256px tiers):
 *  R = fine snow crystal micro-grain
 *  G = anisotropic wind-drift sastrugi snow waves
 *  B = Voronoi + FBM granite cliff strata & fractures
 *  A = sparse crisp diamond micro-sparkle mask
 */
export function createSnowDetailTexture(size = 256, anisotropy = 1): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    const v = y / size;
    for (let x = 0; x < size; x += 1) {
      const u = x / size;
      const wx = periodicFbm(u, v, 4, 4, 3, 19) - 0.5;
      const wy = periodicFbm(u, v, 4, 4, 3, 43) - 0.5;

      const rGrain = periodicFbm(u + wx * 0.14, v + wy * 0.14, 10, 10, 4, 71);
      const driftWarp = periodicFbm(u, v, 3, 6, 3, 109) - 0.5;
      const gSastrugi = periodicFbm(u + driftWarp * 0.28, v + wy * 0.12, 3, 12, 4, 149);

      const vor = periodicVoronoiRidge(u + wx * 0.12, v + wy * 0.12, 7, 7, 211);
      const strata = periodicFbm(u + wx * 0.1, v * 1.4, 4, 16, 4, 263);
      const bGranite = Math.max(0, Math.min(1, vor * 0.56 + strata * 0.44));

      const spRaw = hash2(x, y, 509);
      const neighbor = hash2((x + 1) % size, (y + 3) % size, 773);
      const aSparkle =
        spRaw > 0.94 ? Math.min(1, (spRaw - 0.94) / 0.06) * (0.45 + neighbor * 0.55) : 0;

      const idx = (y * size + x) * 4;
      data[idx] = Math.round(rGrain * 255);
      data[idx + 1] = Math.round(gSastrugi * 255);
      data[idx + 2] = Math.round(bGranite * 255);
      data[idx + 3] = Math.round(aSparkle * 255);
    }
  }
  return finalizeDataTexture(data, size, THREE.RepeatWrapping, true, anisotropy);
}

/**
 * Tangent-space normal map derived from a DataTexture height field (CPU fallback for <=256px).
 */
export function createSnowNormalFromDetail(
  detailTex: THREE.DataTexture,
  anisotropy = 1
): THREE.DataTexture {
  const src = detailTex.image.data as Uint8Array;
  const size = detailTex.image.width;
  const out = new Uint8Array(size * size * 4);
  const strength = 2.6;

  for (let y = 0; y < size; y += 1) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x += 1) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;

      const sampleH = (px: number, py: number) => {
        const i = (py * size + px) * 4;
        return (src[i] * 0.45 + src[i + 1] * 0.55) / 255;
      };

      const dX = (sampleH(xp, y) - sampleH(xm, y)) * strength;
      const dY = (sampleH(x, yp) - sampleH(x, ym)) * strength;
      const nx = -dX;
      const ny = -dY;
      const nz = 1.0;
      const len = Math.hypot(nx, ny, nz) || 1;

      const idx = (y * size + x) * 4;
      out[idx] = Math.round(((nx / len) * 0.5 + 0.5) * 255);
      out[idx + 1] = Math.round(((ny / len) * 0.5 + 0.5) * 255);
      out[idx + 2] = Math.round(((nz / len) * 0.5 + 0.5) * 255);
      out[idx + 3] = 255;
    }
  }

  return finalizeDataTexture(out, size, THREE.RepeatWrapping, true, anisotropy);
}

const GPU_BAKE_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const GPU_NOISE_LIB = /* glsl */ `
  float gHash(vec2 p, float seed) {
    vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973) + seed * 0.137);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float pNoise(vec2 uv, vec2 period, float seed) {
    vec2 p = uv * period;
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    vec2 i0 = mod(i, period);
    vec2 i1 = mod(i + vec2(1.0), period);
    float a = gHash(i0, seed);
    float b = gHash(vec2(i1.x, i0.y), seed);
    float c = gHash(vec2(i0.x, i1.y), seed);
    float d = gHash(i1, seed);
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float pFbm(vec2 uv, vec2 basePer, float seed) {
    float sum = 0.0;
    float amp = 0.5;
    float norm = 0.0;
    vec2 per = basePer;
    for (int o = 0; o < 5; o++) {
      sum += amp * pNoise(uv, per, seed + float(o) * 19.0);
      norm += amp;
      amp *= 0.5;
      per *= 2.0;
    }
    return sum / max(0.0001, norm);
  }

  float pVoronoiRidge(vec2 uv, vec2 per, float seed) {
    vec2 p = uv * per;
    vec2 i = floor(p);
    float d1 = 10.0;
    float d2 = 10.0;
    for (int oy = -1; oy <= 1; oy++) {
      for (int ox = -1; ox <= 1; ox++) {
        vec2 cell = i + vec2(float(ox), float(oy));
        vec2 wCell = mod(mod(cell, per) + per, per);
        vec2 rnd = vec2(gHash(wCell, seed), gHash(wCell, seed + 17.0));
        float dist = length(cell + rnd - p);
        if (dist < d1) {
          d2 = d1;
          d1 = dist;
        } else if (dist < d2) {
          d2 = dist;
        }
      }
    }
    return clamp(1.0 - (d2 - d1) * 2.4, 0.0, 1.0);
  }

  vec4 evalSnowDetail(vec2 uv, float texSize) {
    float wx = pFbm(uv, vec2(4.0), 19.0) - 0.5;
    float wy = pFbm(uv, vec2(4.0), 43.0) - 0.5;
    vec2 wUv = uv + vec2(wx, wy) * 0.14;

    float rGrain = pFbm(wUv, vec2(12.0), 71.0);
    float driftWarp = pFbm(uv, vec2(4.0, 8.0), 109.0) - 0.5;
    float gSastrugi = pFbm(uv + vec2(driftWarp * 0.24, wy * 0.10), vec2(4.0, 14.0), 149.0);

    float vor = pVoronoiRidge(uv + vec2(wx, wy) * 0.11, vec2(8.0), 211.0);
    float strata = pFbm(vec2(uv.x + wx * 0.09, uv.y * 1.0), vec2(4.0, 16.0), 263.0);
    float bGranite = clamp(vor * 0.56 + strata * 0.44, 0.0, 1.0);

    vec2 pxCell = floor(uv * texSize);
    float spRaw = gHash(mod(pxCell, texSize), 509.0);
    float neighbor = gHash(mod(pxCell + vec2(1.0, 3.0), texSize), 773.0);
    float aSparkle = spRaw > 0.945 ? min(1.0, (spRaw - 0.945) / 0.055) * (0.45 + neighbor * 0.55) : 0.0;

    return vec4(rGrain, gSastrugi, bGranite, aSparkle);
  }
`;

export interface GpuBakedSnowTextures {
  detailTex: THREE.Texture;
  normalTex: THREE.Texture;
  dispose: () => void;
}

/**
 * Bakes seamless 1024px (or 512px) snowDetailTex + tangent-space snowNormalTex directly on GPU in <3ms!
 */
export function bakeSnowDetailTexturesGpu(
  renderer: THREE.WebGLRenderer,
  size: 512 | 1024,
  anisotropy: number
): GpuBakedSnowTextures | null {
  try {
    const rtOpts: THREE.RenderTargetOptions = {
      type: THREE.UnsignedByteType,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping,
      minFilter: THREE.LinearMipmapLinearFilter,
      magFilter: THREE.LinearFilter,
      generateMipmaps: true,
      depthBuffer: false,
      stencilBuffer: false,
    };
    const detailRt = new THREE.WebGLRenderTarget(size, size, rtOpts);
    const normalRt = new THREE.WebGLRenderTarget(size, size, rtOpts);

    const orthoCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const quadGeo = new THREE.PlaneGeometry(2, 2);

    const detailMat = new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      fog: false,
      toneMapped: false,
      uniforms: { uTexSize: { value: size } },
      vertexShader: GPU_BAKE_VERT,
      fragmentShader: /* glsl */ `
        uniform float uTexSize;
        varying vec2 vUv;
        ${GPU_NOISE_LIB}
        void main() {
          gl_FragColor = evalSnowDetail(vUv, uTexSize);
        }
      `,
    });

    const normalMat = new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      fog: false,
      toneMapped: false,
      uniforms: { uTexSize: { value: size } },
      vertexShader: GPU_BAKE_VERT,
      fragmentShader: /* glsl */ `
        uniform float uTexSize;
        varying vec2 vUv;
        ${GPU_NOISE_LIB}
        float evalH(vec2 uv) {
          vec4 d = evalSnowDetail(uv, uTexSize);
          return d.r * 0.42 + d.g * 0.58;
        }
        void main() {
          float stepUv = 1.0 / max(128.0, uTexSize);
          float hL = evalH(vUv - vec2(stepUv, 0.0));
          float hR = evalH(vUv + vec2(stepUv, 0.0));
          float hD = evalH(vUv - vec2(0.0, stepUv));
          float hU = evalH(vUv + vec2(0.0, stepUv));
          float strength = 3.2;
          vec3 n = normalize(vec3((hL - hR) * strength, (hD - hU) * strength, 1.0) + vec3(1e-5));
          gl_FragColor = vec4(n * 0.5 + 0.5, 1.0);
        }
      `,
    });

    const bakeScene = new THREE.Scene();
    const quad = new THREE.Mesh(quadGeo, detailMat);
    bakeScene.add(quad);

    const prevTarget = renderer.getRenderTarget();
    const prevTone = renderer.toneMapping;
    const prevAutoClear = renderer.autoClear;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.autoClear = true;

    renderer.setRenderTarget(detailRt);
    renderer.clear();
    renderer.render(bakeScene, orthoCam);

    quad.material = normalMat;
    renderer.setRenderTarget(normalRt);
    renderer.clear();
    renderer.render(bakeScene, orthoCam);

    renderer.setRenderTarget(prevTarget);
    renderer.toneMapping = prevTone;
    renderer.autoClear = prevAutoClear;

    quadGeo.dispose();
    detailMat.dispose();
    normalMat.dispose();

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const effAniso = Math.max(1, Math.min(anisotropy, maxAniso));
    detailRt.texture.anisotropy = effAniso;
    normalRt.texture.anisotropy = effAniso;

    return {
      detailTex: detailRt.texture,
      normalTex: normalRt.texture,
      dispose() {
        detailRt.dispose();
        normalRt.dispose();
      },
    };
  } catch {
    return null;
  }
}

/**
 * Multi-lobe directional top-lit volumetric powder puff texture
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

      const alpha = Math.max(
        0,
        Math.min(1, lobeMax * 1.15 + (coarse - 0.5) * 0.42 + (fine - 0.5) * 0.18)
      );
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
 * 4-point concave diamond star glint + bright frost core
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

function createChaletWoodTexture(size = 256, anisotropy = 1): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#5c361f';
    ctx.fillRect(0, 0, size, size);
    const planks = 8;
    const plankH = size / planks;
    for (let p = 0; p < planks; p++) {
      const y0 = p * plankH;
      const shade = ((p * 37) % 18) - 9;
      ctx.fillStyle = `rgb(${88 + shade}, ${52 + Math.round(shade * 0.6)}, ${30 + Math.round(shade * 0.4)})`;
      ctx.fillRect(0, y0, size, plankH - 2);
      ctx.fillStyle = 'rgba(20, 10, 4, 0.55)';
      ctx.fillRect(0, y0 + plankH - 2, size, 2);
      ctx.strokeStyle = 'rgba(35, 18, 8, 0.28)';
      ctx.lineWidth = 1;
      for (let g = 0; g < 6; g++) {
        ctx.beginPath();
        const gy = y0 + (g + 0.5) * (plankH / 6);
        ctx.moveTo(0, gy);
        ctx.bezierCurveTo(size * 0.33, gy + (g % 2 ? 2 : -2), size * 0.66, gy - (g % 2 ? 2 : -2), size, gy);
        ctx.stroke();
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function createChaletStoneTexture(size = 256, anisotropy = 1): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#404a57';
    ctx.fillRect(0, 0, size, size);
    const rows = 6;
    const cols = 4;
    const rw = size / cols;
    const rh = size / rows;
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (rw * 0.5);
      for (let c = -1; c <= cols; c++) {
        const s = Math.round((hash2(c + r * 7, r, 11) - 0.5) * 28);
        ctx.fillStyle = `rgb(${88 + s}, ${96 + s}, ${108 + s})`;
        ctx.fillRect(c * rw + offset + 2, r * rh + 2, rw - 4, rh - 4);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function createBarkTexture(size = 256, anisotropy = 1): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#3c2516';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 64; i++) {
      const x = hash2(i, 3, 91) * size;
      const w = 2 + hash2(i, 7, 13) * 6;
      const dark = hash2(i, 11, 29) > 0.45;
      ctx.fillStyle = dark ? 'rgba(20, 11, 6, 0.55)' : 'rgba(92, 59, 36, 0.42)';
      ctx.fillRect(x, 0, w, size);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function createJibDeckTexture(size = 256, anisotropy = 1): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#182230';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(0, 0, size * 0.08, size);
    ctx.fillRect(size * 0.92, 0, size * 0.08, size);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(size * 0.46, 0, size * 0.08, size);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 2;
    for (let y = 0; y < size; y += size / 8) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

const topsheetCache = new Map<string, THREE.CanvasTexture>();

export function getBrandTopsheetTexture(
  equipmentId: string,
  brand: string,
  accentColor: string,
  category: EquipmentCategory,
  highRes = true,
  anisotropy = 4
): THREE.CanvasTexture {
  const key = `${equipmentId}_${highRes ? 'hd' : 'sd'}`;
  const existing = topsheetCache.get(key);
  if (existing) {
    existing.anisotropy = Math.max(1, anisotropy);
    return existing;
  }

  const w = highRes ? 512 : 256;
  const h = highRes ? 1024 : 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Deep carbon / brushed titanium / signature ALPEN Originals base
    const baseGrad = ctx.createLinearGradient(0, 0, w, h);
    if (equipmentId === 'alpen-classic-carver') {
      baseGrad.addColorStop(0, '#123244');
      baseGrad.addColorStop(0.5, '#1d4f68');
      baseGrad.addColorStop(1, '#102736');
    } else if (equipmentId === 'alpen-twin-jet') {
      baseGrad.addColorStop(0, '#0b0d10');
      baseGrad.addColorStop(0.5, '#1b1f26');
      baseGrad.addColorStop(1, '#090b0e');
    } else if (equipmentId === 'alpen-hydro-monoski') {
      baseGrad.addColorStop(0, '#1f140d');
      baseGrad.addColorStop(0.5, '#7c2d12');
      baseGrad.addColorStop(1, '#18100c');
    } else if (equipmentId === 'alpen-snowskate') {
      baseGrad.addColorStop(0, '#1e1035');
      baseGrad.addColorStop(0.5, '#4c1d95');
      baseGrad.addColorStop(1, '#170d29');
    } else if (equipmentId === 'alpen-saw-board') {
      baseGrad.addColorStop(0, '#111827');
      baseGrad.addColorStop(0.5, '#1f2937');
      baseGrad.addColorStop(1, '#0b0f17');
    } else if (equipmentId.includes('zai') || equipmentId.includes('parvus') || equipmentId.includes('aero')) {
      baseGrad.addColorStop(0, '#09111f');
      baseGrad.addColorStop(0.5, '#1e293b');
      baseGrad.addColorStop(1, '#0b1322');
    } else if (equipmentId.includes('stockli') || equipmentId.includes('bomber')) {
      baseGrad.addColorStop(0, '#18181b');
      baseGrad.addColorStop(0.5, '#27272a');
      baseGrad.addColorStop(1, '#09090b');
    } else {
      baseGrad.addColorStop(0, '#0f172a');
      baseGrad.addColorStop(0.5, '#1e293b');
      baseGrad.addColorStop(1, '#020617');
    }
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, w, h);

    // Woven carbon diagonal micro-pattern
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
    ctx.lineWidth = highRes ? 2 : 1;
    const step = highRes ? 14 : 10;
    for (let i = -h; i < w + h; i += step) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + h * 0.45, h);
      ctx.stroke();
    }

    // Center speed racing stripe + chevron graphics
    if (equipmentId === 'alpen-classic-carver') {
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(w * 0.22, 0, w * 0.56, h * 0.22);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(w * 0.36, 0, w * 0.28, h);
      ctx.fillStyle = '#f97316';
      ctx.fillRect(w * 0.48, h * 0.36, w * 0.04, h * 0.28);
    } else if (equipmentId === 'alpen-twin-jet') {
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(w * 0.14, h * 0.12, w * 0.12, h * 0.72);
      ctx.fillRect(w * 0.74, h * 0.12, w * 0.12, h * 0.72);
      ctx.fillStyle = '#fb923c';
      ctx.fillRect(w * 0.44, 0, w * 0.12, h);
    } else if (equipmentId === 'alpen-saw-board') {
      ctx.fillStyle = '#f97316';
      ctx.fillRect(w * 0.1, 0, w * 0.06, h);
      ctx.fillRect(w * 0.84, 0, w * 0.06, h);
      ctx.fillStyle = accentColor;
      ctx.fillRect(w * 0.44, 0, w * 0.12, h);
    } else {
      ctx.fillStyle = accentColor;
      ctx.fillRect(w * 0.42, 0, w * 0.16, h);
    }

    ctx.fillStyle = 'rgba(255, 255, 255, 0.86)';
    for (let y = h * 0.12; y < h * 0.88; y += h * 0.16) {
      ctx.beginPath();
      ctx.moveTo(w * 0.22, y);
      ctx.lineTo(w * 0.5, y - h * 0.045);
      ctx.lineTo(w * 0.78, y);
      ctx.lineTo(w * 0.78, y + h * 0.014);
      ctx.lineTo(w * 0.5, y - h * 0.031);
      ctx.lineTo(w * 0.22, y + h * 0.014);
      ctx.closePath();
      ctx.fill();
    }

    // Metallic sidewall borders
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(0, 0, w * 0.05, h);
    ctx.fillRect(w * 0.95, 0, w * 0.05, h);

    // Brand typography stamp
    ctx.save();
    ctx.translate(w * 0.5, h * 0.26);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = '#f8fafc';
    ctx.font = `800 ${Math.round(w * 0.12)}px "Space Grotesk", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(brand.toUpperCase(), 0, 0);
    ctx.restore();

    if (category === 'hover') {
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = highRes ? 6 : 3;
      ctx.strokeRect(w * 0.1, h * 0.08, w * 0.8, h * 0.84);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, anisotropy);
  topsheetCache.set(key, tex);
  return tex;
}

export interface AlpenTextureSuite {
  snowDetailTex: THREE.Texture;
  snowNormalTex: THREE.Texture;
  powderPuffTex: THREE.DataTexture;
  iceGlintTex: THREE.DataTexture;
  contactShadowTex: THREE.DataTexture;
  cloudNoiseTex: THREE.DataTexture;
  chaletWoodTex: THREE.CanvasTexture;
  chaletStoneTex: THREE.CanvasTexture;
  barkTex: THREE.CanvasTexture;
  jibDeckTex: THREE.CanvasTexture;
  tierKey: 'low' | 'mid' | 'high4k';
  dispose: () => void;
}

const fallbackSuites = new Map<string, AlpenTextureSuite>();
const rendererSuites = new WeakMap<THREE.WebGLRenderer, Map<string, AlpenTextureSuite>>();

export function disposeRendererTextureSuites(renderer: THREE.WebGLRenderer): void {
  const map = rendererSuites.get(renderer);
  if (!map) return;
  for (const suite of map.values()) {
    suite.dispose();
  }
  map.clear();
  rendererSuites.delete(renderer);
}

export function applyTextureAnisotropy(
  suite: AlpenTextureSuite,
  anisotropy: number,
  maxAnisotropy = 16
): void {
  const a = Math.max(1, Math.min(anisotropy, maxAnisotropy));
  suite.snowDetailTex.anisotropy = a;
  suite.snowNormalTex.anisotropy = a;
  suite.chaletWoodTex.anisotropy = a;
  suite.chaletStoneTex.anisotropy = a;
  suite.barkTex.anisotropy = a;
  suite.jibDeckTex.anisotropy = a;
}

export function getSharedAlpenTextureSuite(
  mobileOrLow = false,
  renderer?: THREE.WebGLRenderer,
  requestedSize: 128 | 256 | 512 | 1024 = mobileOrLow ? 256 : 512,
  anisotropy = 4
): AlpenTextureSuite {
  const tierKey: 'low' | 'mid' | 'high4k' =
    requestedSize <= 256 ? 'low' : requestedSize === 512 ? 'mid' : 'high4k';

  let suiteMap = fallbackSuites;
  if (renderer) {
    let perRenderer = rendererSuites.get(renderer);
    if (!perRenderer) {
      perRenderer = new Map<string, AlpenTextureSuite>();
      rendererSuites.set(renderer, perRenderer);
    }
    suiteMap = perRenderer;
  }

  const existing = suiteMap.get(tierKey);
  if (existing) {
    if (renderer) {
      applyTextureAnisotropy(existing, anisotropy, renderer.capabilities.getMaxAnisotropy());
    }
    return existing;
  }

  const created = createAlpenTextureSuite(mobileOrLow, renderer, requestedSize, anisotropy, tierKey);
  suiteMap.set(tierKey, created);
  return created;
}

export function createAlpenTextureSuite(
  mobile = false,
  renderer?: THREE.WebGLRenderer,
  requestedSize: 128 | 256 | 512 | 1024 = mobile ? 256 : 512,
  anisotropy = 4,
  tierKey: 'low' | 'mid' | 'high4k' = requestedSize <= 256 ? 'low' : requestedSize === 512 ? 'mid' : 'high4k'
): AlpenTextureSuite {
  const maxAniso = renderer ? renderer.capabilities.getMaxAnisotropy() : 4;
  const effAniso = Math.max(1, Math.min(anisotropy, maxAniso));

  let snowDetailTex: THREE.Texture;
  let snowNormalTex: THREE.Texture;
  let gpuBake: GpuBakedSnowTextures | null = null;

  if (renderer && requestedSize >= 512 && renderer.capabilities.isWebGL2) {
    gpuBake = bakeSnowDetailTexturesGpu(renderer, requestedSize as 512 | 1024, effAniso);
  }

  if (gpuBake) {
    snowDetailTex = gpuBake.detailTex;
    snowNormalTex = gpuBake.normalTex;
  } else {
    const cpuSize = Math.min(256, requestedSize);
    const cpuDetail = createSnowDetailTexture(cpuSize, effAniso);
    snowDetailTex = cpuDetail;
    snowNormalTex = createSnowNormalFromDetail(cpuDetail, effAniso);
  }

  const powderPuffTex = createPowderPuffTexture(requestedSize >= 512 ? 256 : 192);
  const iceGlintTex = createIceGlintTexture(128);
  const contactShadowTex = createContactShadowTexture(128);
  const cloudNoiseTex = createCloudNoiseTexture(requestedSize >= 512 ? 256 : 128);
  const canvasSize = requestedSize >= 512 ? 512 : 256;
  const chaletWoodTex = createChaletWoodTexture(canvasSize, effAniso);
  const chaletStoneTex = createChaletStoneTexture(canvasSize, effAniso);
  const barkTex = createBarkTexture(canvasSize, effAniso);
  const jibDeckTex = createJibDeckTexture(canvasSize, effAniso);

  return {
    snowDetailTex,
    snowNormalTex,
    powderPuffTex,
    iceGlintTex,
    contactShadowTex,
    cloudNoiseTex,
    chaletWoodTex,
    chaletStoneTex,
    barkTex,
    jibDeckTex,
    tierKey,
    dispose() {
      if (gpuBake) {
        gpuBake.dispose();
      } else {
        snowDetailTex.dispose();
        snowNormalTex.dispose();
      }
      powderPuffTex.dispose();
      iceGlintTex.dispose();
      contactShadowTex.dispose();
      cloudNoiseTex.dispose();
      chaletWoodTex.dispose();
      chaletStoneTex.dispose();
      barkTex.dispose();
      jibDeckTex.dispose();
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
    uFrostIntensity: { value: 0 },
    uComboGlow: { value: 0 },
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
    uniform float uFrostIntensity;
    uniform float uComboGlow;
    varying vec2 vUv;

    float postHash(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    void main() {
      float effectWeight = uVignette + uDangerPulse + uSpeedRatio + uShockwaveStrength + uFrostIntensity + uComboGlow;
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

      // 3. Peripheral goggle frost crystal glint during blizzard / deep powder / hard carving
      float d = length(centerDelta);
      if (uFrostIntensity > 0.01) {
        float frostRing = smoothstep(0.42, 0.78, d) * clamp(uFrostIntensity, 0.0, 1.0);
        float crystalGrain = postHash(floor(vUv * vec2(190.0 * uAspect, 190.0)));
        float frostMask = frostRing * smoothstep(0.55, 0.96, crystalGrain);
        col = mix(col, vec3(0.86, 0.95, 1.0), frostMask * 0.24);
      }

      // 4. Subtle optical lens vignette
      if (uVignette > 0.001) {
        float vig = smoothstep(0.84, 0.28, d);
        col *= mix(1.0, vig, clamp(uVignette, 0.0, 0.45));
      }

      // 5. High-combo / grind subtle cyan-gold perimeter aura
      if (uComboGlow > 0.01) {
        float comboEdge = smoothstep(0.38, 0.78, d) * clamp(uComboGlow, 0.0, 1.0);
        col += vec3(0.14, 0.65, 0.96) * comboEdge * 0.12;
      }

      // 6. Red-icy adrenaline danger edge vignette when chasing bear closes in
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
