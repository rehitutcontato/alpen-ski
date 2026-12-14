import { GraphicsPreset } from '../types/game';
import { detectPlatformInfo } from '../utils/iosPlatform';

export interface HardwareProfile {
  rawRenderer: string;
  gpuLabel: string;
  cores: number;
  dpr: number;
  isIOS: boolean;
  isIPad: boolean;
  isSoftware: boolean;
  isLowEnd: boolean;
  recommendedPreset: GraphicsPreset;
  reason: string;
}

let cachedProfile: HardwareProfile | null = null;

function extractGpuLabel(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return 'GPU WebGL Padrão';

  let label = trimmed;
  // Unwrap Chromium/Edge ANGLE wrapper respecting nested parentheses
  const anglePrefix = trimmed.match(/^ANGLE\s*\(/i);
  if (anglePrefix) {
    const start = anglePrefix[0].length;
    let depth = 1;
    let end = trimmed.length;
    for (let i = start; i < trimmed.length; i++) {
      if (trimmed[i] === '(') depth++;
      else if (trimmed[i] === ')') {
        depth--;
        if (depth === 0) {
          end = i;
          break;
        }
      }
    }
    const inner = trimmed.slice(start, end);
    const segments: string[] = [];
    let segStart = 0;
    let innerDepth = 0;
    for (let i = 0; i < inner.length; i++) {
      if (inner[i] === '(') innerDepth++;
      else if (inner[i] === ')') innerDepth = Math.max(0, innerDepth - 1);
      else if (inner[i] === ',' && innerDepth === 0) {
        segments.push(inner.slice(segStart, i).trim());
        segStart = i + 1;
      }
    }
    segments.push(inner.slice(segStart).trim());
    if (segments[1]) {
      label = segments[1];
    } else if (segments[0]) {
      label = segments[0];
    }
  }

  label = label
    .replace(/\s*\(0x[0-9a-f]+\)/gi, '')
    .replace(/\s+Direct3D\d+.*$/i, '')
    .replace(/\s+vs_\d+_\d+.*$/i, '')
    .replace(/\s+ps_\d+_\d+.*$/i, '')
    .replace(/\s+OpenGL.*$/i, '')
    .replace(/\s+D3D\d+.*$/i, '')
    .replace(/[,\s]+$/g, '')
    .trim();

  const vulkanWrap = label.match(/^Vulkan\s+[\d.]+\s*\((.*)\)$/i);
  if (vulkanWrap && vulkanWrap[1]) {
    label = vulkanWrap[1].trim();
  }

  label = label.replace(/\s+/g, ' ').trim();
  if (label.length > 44) {
    label = `${label.slice(0, 41).replace(/[\s(]+$/g, '')}...`;
  }
  return label || 'GPU WebGL Padrão';
}

function probeRawRenderer(): string {
  if (typeof document === 'undefined') return '';
  let canvas: HTMLCanvasElement | null = null;
  try {
    canvas = document.createElement('canvas');
    canvas.width = 2;
    canvas.height = 2;
    const gl =
      (canvas.getContext('webgl2', { powerPreference: 'high-performance' }) as WebGL2RenderingContext | null) ||
      (canvas.getContext('webgl', { powerPreference: 'high-performance' }) as WebGLRenderingContext | null);
    if (!gl) return '';

    let renderer = '';
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    if (dbg) {
      renderer = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
    }
    if (!renderer) {
      renderer = String(gl.getParameter(gl.RENDERER) || '');
    }

    const loseCtx = gl.getExtension('WEBGL_lose_context');
    if (loseCtx) {
      loseCtx.loseContext();
    }
    return renderer;
  } catch {
    return '';
  } finally {
    canvas = null;
  }
}

export function detectHardwareProfile(): HardwareProfile {
  if (cachedProfile) return cachedProfile;

  const rawRenderer = probeRawRenderer();
  const gpuLabel = extractGpuLabel(rawRenderer);
  const cores = typeof navigator !== 'undefined' && navigator.hardwareConcurrency ? navigator.hardwareConcurrency : 4;
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  const plat = detectPlatformInfo();
  const isIOS = plat.isIOS;
  const isIPad = plat.isIPad;
  const isTouch =
    typeof window !== 'undefined' &&
    ((typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0) ||
      Boolean(window.matchMedia?.('(pointer: coarse)').matches));

  let recommendedPreset: GraphicsPreset = 'medio';
  let isSoftware = false;
  let isLowEnd = false;
  let reason = 'Equilíbrio automático para hardware intermediário';

  if (/swiftshader|llvmpipe|software|mesa|microsoft basic render/i.test(rawRenderer)) {
    recommendedPreset = 'potato';
    isSoftware = true;
    isLowEnd = true;
    reason = 'Renderizador por software detectado: modo Potato preserva fluidez';
  } else if (
    /intel.*hd graphics(\s*(2000|2500|3000|4000|4200|4400|4600|5000|510|520|530|5500))?(?!.*iris)|ivy\s*bridge|sandy\s*bridge|haswell|intel.*gma|uhd graphics\s*60[0-5]|uhd graphics\s*6[123]0|celeron|pentium|radeon\s+hd\s*[2-7]|radeon\s+r[2-5]|geforce\s+gt\s*[2-7]|geforce\s+[89]\d{2}|mali-4|adreno\s*[345]/i.test(
      rawRenderer
    )
  ) {
    recommendedPreset = 'baixo';
    isLowEnd = true;
    reason = 'PC i5 3ª Gen / Intel HD Graphics ou GPU antiga detectada: modo Baixo entrega 60 FPS estáveis';
  } else if (isIOS && !isIPad) {
    recommendedPreset = 'alto';
    reason = 'iPhone / WebKit iOS detectado: modo Alto entrega 60 FPS com Snow SSS sem estourar memória (Ultra/4K opcionais)';
  } else if (isIOS && isIPad) {
    recommendedPreset = cores >= 8 ? 'ultra' : 'alto';
    reason =
      cores >= 8
        ? 'iPad Pro / Apple Silicon detectado: modo Ultra calibrado para WebKit iPadOS'
        : 'iPadOS detectado: modo Alto equilibrado para WebKit';
  } else if (
    /rtx\s*(30[89]|40|50)|rx\s*(7[89]|90)|apple\s*m[3-9]|adreno\s*(740|750|8[0-9]{2})|immortalis-g(720|925)|mali-g(720|925)/i.test(
      rawRenderer
    ) ||
    (/apple\s*gpu/i.test(rawRenderer) && dpr >= 2.5 && cores >= 6)
  ) {
    recommendedPreset = 'ultra4k';
    reason = 'Hardware Flagship 4K detectado (Celular Top / RTX / Apple Silicon): Ultra 4K com texturas 1K + MSAA 4x';
  } else if (
    /rtx\s*(30[67])|rx\s*(6[6-9]|7[0-7])|apple\s*m[12]|gtx\s*1080/i.test(rawRenderer)
  ) {
    recommendedPreset = 'ultra';
    reason = 'GPU dedicada / Apple Silicon de alta performance detectada';
  } else if (
    /apple\s*gpu|gtx\s*(10[6-8]|16)|rtx\s*(20|3050)|rx\s*5[0-9]{2,3}|radeon\s*rx\s*6[45]|adreno\s*(730|660)/i.test(
      rawRenderer
    )
  ) {
    recommendedPreset = 'alto';
    reason = 'GPU moderna detectada: sombras nítidas, Snow SSS e Sky IBL';
  } else if (
    /intel.*(iris|uhd\s*7|arc)|radeon.*(vega|graphics)|gtx\s*(7|9|1050)|mx[1-5]\d{2}|adreno\s*[67]|mali-g/i.test(
      rawRenderer
    )
  ) {
    recommendedPreset = 'medio';
    reason = 'GPU integrada moderna / entrada: sombras pesadas desligadas para fluidez';
  } else if (isTouch && dpr >= 2.5 && cores >= 8) {
    recommendedPreset = 'ultra4k';
    reason = 'Smartphone flagship detectado: preset Ultra 4K com resolução dinâmica adaptativa';
  } else if (isTouch) {
    recommendedPreset = 'alto';
    reason = 'Dispositivo móvel moderno: preset Alto equilibrado';
  } else if (cores <= 4) {
    recommendedPreset = 'baixo';
    isLowEnd = true;
    reason = 'CPU de entrada (i5 antigo / <=4 threads): preset Baixo garante 60 FPS estáveis';
  }

  cachedProfile = {
    rawRenderer,
    gpuLabel,
    cores,
    dpr,
    isIOS,
    isIPad,
    isSoftware,
    isLowEnd,
    recommendedPreset,
    reason,
  };
  return cachedProfile;
}
