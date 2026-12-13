import { GraphicsPreset } from '../types/game';

export interface HardwareProfile {
  rawRenderer: string;
  gpuLabel: string;
  cores: number;
  dpr: number;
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
    /intel.*hd graphics(?!.*iris)|intel.*gma|uhd graphics\s*60[0-5]|uhd graphics\s*6[123]0|celeron|pentium|radeon\s+hd\s*[2-7]|radeon\s+r[2-5]|geforce\s+gt\s*[2-7]|geforce\s+[89]\d{2}|mali-4|adreno\s*[345]/i.test(
      rawRenderer
    )
  ) {
    recommendedPreset = 'baixo';
    isLowEnd = true;
    reason = 'GPU integrada / antiga detectada: shader enxuto e sem pós-FX para 60 FPS';
  } else if (
    /rtx\s*(30[6-9]|40|50)|rx\s*(6[6-9]|7|9)|apple\s*m[2-9]|gtx\s*1080/i.test(rawRenderer)
  ) {
    recommendedPreset = 'ultra';
    reason = 'GPU dedicada / Apple Silicon de alta performance detectada';
  } else if (
    /apple\s*gpu|apple\s*m1|gtx\s*(10[6-8]|16)|rtx\s*(20|3050)|rx\s*5[0-9]{2,3}|radeon\s*rx\s*6[45]/i.test(
      rawRenderer
    )
  ) {
    recommendedPreset = 'alto';
    reason = 'GPU moderna detectada: sombras nítidas e iluminação alpina completa';
  } else if (
    /intel.*(iris|uhd\s*7|arc)|radeon.*(vega|graphics)|gtx\s*(7|9|1050)|mx[1-5]\d{2}|adreno\s*[67]|mali-g/i.test(
      rawRenderer
    )
  ) {
    recommendedPreset = 'medio';
    reason = 'GPU integrada moderna / entrada: sombras pesadas desligadas para fluidez';
  } else if (isTouch) {
    recommendedPreset = 'alto';
    reason = 'Dispositivo móvel com GPU moderna: preset Alto equilibrado';
  } else if (cores <= 4) {
    recommendedPreset = 'baixo';
    isLowEnd = true;
    reason = 'CPU de entrada / GPU mascarada: preset Baixo garante 60 FPS estáveis';
  }

  cachedProfile = {
    rawRenderer,
    gpuLabel,
    cores,
    dpr,
    isSoftware,
    isLowEnd,
    recommendedPreset,
    reason,
  };
  return cachedProfile;
}
