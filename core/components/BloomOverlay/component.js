import { assertLibs } from "../../lib/adapters/explainer.js";
import { validate } from "./schema.js";

export const name = "BloomOverlay";

/**
 * BloomOverlay — applies a soft glow/bloom effect over the current canvas content.
 *
 * Inspired by CapCut's bloomEffectMaterial / bloomParams (material property).
 * Draws a blurred, thresholded copy of the canvas back onto itself using
 * 'lighter' compositing, simulating HDR glow on bright areas.
 *
 * Props:
 *   intensity  — bloom strength (0..1)
 *   radius     — blur radius in px
 *   threshold  — luminance threshold (0..1); only pixels above this glow
 *   color      — tint color for the bloom (hex or rgba)
 *   mode       — compositing mode ('lighter' or 'screen')
 */
export function draw(stage, rawProps, t = 0, duration = 6) {
  const props = validate(rawProps);
  const { ctx, W, H } = stage;

  if (props.intensity <= 0) return;

  // In environments without DOM (tests), skip the pixel-level bloom.
  if (typeof document === "undefined") return;
  if (!ctx.canvas) return;

  // Use an offscreen canvas to threshold + blur the current frame.
  let offscreen = _offscreenCanvas;
  if (!offscreen || offscreen.width !== W || offscreen.height !== H) {
    offscreen = document.createElement("canvas");
    offscreen.width = W;
    offscreen.height = H;
    _offscreenCanvas = offscreen;
  }
  const oc = offscreen.getContext("2d");
  oc.setTransform(1, 0, 0, 1, 0, 0);
  oc.clearRect(0, 0, W, H);

  // 1. Copy current frame.
  oc.drawImage(ctx.canvas, 0, 0);

  // 2. Threshold: darken low-luminance pixels so only bright areas bloom.
  oc.globalCompositeOperation = "multiply";
  const thr = Math.round(props.threshold * 255);
  oc.fillStyle = `rgba(${thr},${thr},${thr},1)`;
  oc.fillRect(0, 0, W, H);
  oc.globalCompositeOperation = "source-over";

  // 3. Tint the bloom.
  if (props.color && props.color !== "#FFFFFF") {
    oc.globalCompositeOperation = "source-atop";
    oc.fillStyle = props.color;
    oc.globalAlpha = 0.4;
    oc.fillRect(0, 0, W, H);
    oc.globalAlpha = 1;
    oc.globalCompositeOperation = "source-over";
  }

  // 4. Composite back with blur.
  ctx.save();
  ctx.globalCompositeOperation = props.mode || "lighter";
  ctx.globalAlpha = props.intensity;
  if (typeof ctx.filter === "string") {
    ctx.filter = `blur(${props.radius}px)`;
  }
  ctx.drawImage(offscreen, 0, 0);
  ctx.filter = "none";
  ctx.restore();
}

let _offscreenCanvas = null;
export const BloomOverlay = { draw };