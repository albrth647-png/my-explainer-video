/**
 * blendmodes.js — Implementación de los 4 blend modes que Canvas 2D no soporta
 * nativamente: linear-burn, linear-dodge, linear-light, pin-light.
 *
 * Fuente: CapCut Web findings (docs/CAPCUT-WEB-FINDINGS.md §3, §11.1).
 * CapCut tiene 20+ blend modes en GLSL; Canvas 2D soporta la mayoría via
 * globalCompositeOperation. Solo faltan estos 4.
 *
 * Uso:
 *   import { applyBlendMode } from './blendmodes.js';
 *   applyBlendMode(ctx, 'linear-burn', sourceCanvas, x, y);
 *
 * O para blending de ImageData:
 *   import { blendPixels } from './blendmodes.js';
 *   const result = blendPixels('linear-burn', baseData, blendData);
 */

const BLEND_MODES = new Set(['linear-burn', 'linear-dodge', 'linear-light', 'pin-light']);

export function isCustomBlendMode(mode) {
  return BLEND_MODES.has(mode);
}

/**
 * Blend two 0-255 channel values according to the named mode.
 */
export function blendChannel(mode, base, blend) {
  const b = base / 255;
  const s = blend / 255;
  let r;
  switch (mode) {
    case 'linear-burn':
      // base + blend - 1 (clamped to 0)
      r = Math.max(0, b + s - 1);
      break;
    case 'linear-dodge':
      // base + blend (clamped to 1)
      r = Math.min(1, b + s);
      break;
    case 'linear-light':
      // if blend < 0.5: 2*blend + base - 1; else: base + 2*(blend-0.5)
      if (s < 0.5) {
        r = Math.max(0, b + 2 * s - 1);
      } else {
        r = Math.min(1, b + 2 * (s - 0.5));
      }
      break;
    case 'pin-light':
      // if blend < 0.5: min(base, 2*blend); else: max(base, 2*(blend-0.5))
      if (s < 0.5) {
        r = Math.min(b, 2 * s);
      } else {
        r = Math.max(b, 2 * (s - 0.5));
      }
      break;
    default:
      r = b;
  }
  return Math.round(r * 255);
}

/**
 * Blend two ImageData objects pixel-by-pixel.
 * Returns a new ImageData with the blended result.
 * Both inputs must have the same dimensions.
 */
export function blendPixels(mode, baseData, blendData) {
  if (!BLEND_MODES.has(mode)) {
    throw new Error(`Unknown custom blend mode: ${mode}`);
  }
  const len = baseData.data.length;
  const result = new ImageData(baseData.width, baseData.height);
  const out = result.data;
  const a = baseData.data;
  const b = blendData.data;
  for (let i = 0; i < len; i += 4) {
    out[i]     = blendChannel(mode, a[i],     b[i]);
    out[i + 1] = blendChannel(mode, a[i + 1], b[i + 1]);
    out[i + 2] = blendChannel(mode, a[i + 2], b[i + 2]);
    // Alpha: keep base alpha
    out[i + 3] = a[i + 3];
  }
  return result;
}

/**
 * Apply a custom blend mode by compositing a source canvas onto a target context.
 * Reads pixels from both, blends, and writes back.
 *
 * @param {CanvasRenderingContext2D} ctx - target context
 * @param {string} mode - one of the 4 custom blend modes
 * @param {HTMLCanvasElement|OffscreenCanvas} source - source layer
 * @param {number} x - destination x
 * @param {number} y - destination y
 */
export function applyBlendMode(ctx, mode, source, x = 0, y = 0) {
  if (!BLEND_MODES.has(mode)) {
    throw new Error(`Unknown custom blend mode: ${mode}`);
  }
  const w = source.width;
  const h = source.height;
  const baseData = ctx.getImageData(x, y, w, h);
  const srcCtx = source.getContext('2d');
  const blendData = srcCtx.getImageData(0, 0, w, h);
  const result = blendPixels(mode, baseData, blendData);
  ctx.putImageData(result, x, y);
}

export { BLEND_MODES };