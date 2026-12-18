/**
 * reelvidra-render · core/lib/adapters/explainer.js
 * ESM adapter for the MIT animation libraries copied from wx4766/html-to-video.
 * The upstream files are browser IIFEs that attach to globalThis; importing
 * them here runs those IIFEs once and exposes the namespaces to the engine.
 */

import "../motion.js";
import "../camera.js";
import "../shapes.js";
import "../figures.js";
import "../light.js";
import "../space.js";
import "../brush.js";
import "../solid.js";
import "../atmos.js";
import "../lens.js";
import "../scenes.js";
import "../styles.js";

export function getLibs() {
  const g = globalThis;
  return {
    MO: g.MO,
    CAM: g.CAM,
    SH: g.SH,
    FIG: g.FIG,
    LT: g.LT,
    SP: g.SP,
    BR: g.BR,
    SD: g.SD,
    AT: g.AT,
    LN: g.LN,
    SC: g.SC,
    SV: g.SV,
  };
}

export function assertLibs() {
  const libs = getLibs();
  const missing = Object.entries(libs)
    .filter(([, value]) => !value)
    .map(([name]) => name);
  if (missing.length) {
    throw new Error(`Animation libraries failed to load: ${missing.join(", ")}`);
  }
  return libs;
}

/** Draw an image with object-fit: cover inside a rectangle. */
export function drawPhotoCover(ctx, image, box, {
  focusX = 0.5,
  focusY = 0.5,
  alpha = 1,
  radius = 0,
} = {}) {
  if (!ctx || !image) return;
  const iw = image.width || image.naturalWidth || 1;
  const ih = image.height || image.naturalHeight || 1;
  const scale = Math.max(box.w / iw, box.h / ih);
  const drawW = iw * scale;
  const drawH = ih * scale;
  const dx = box.x + (box.w - drawW) * focusX;
  const dy = box.y + (box.h - drawH) * focusY;

  ctx.save();
  ctx.globalAlpha *= Math.max(0, Math.min(1, alpha));
  if (radius > 0) {
    ctx.beginPath();
    ctx.roundRect(box.x, box.y, box.w, box.h, radius);
    ctx.clip();
  }
  ctx.drawImage(image, dx, dy, drawW, drawH);
  ctx.restore();
}

/** Draw an image with object-fit: contain inside a rectangle. */
export function drawPhotoContain(ctx, image, box, {
  focusX = 0.5,
  focusY = 0.5,
  alpha = 1,
} = {}) {
  if (!ctx || !image) return;
  const iw = image.width || image.naturalWidth || 1;
  const ih = image.height || image.naturalHeight || 1;
  const scale = Math.min(box.w / iw, box.h / ih);
  const drawW = iw * scale;
  const drawH = ih * scale;
  const dx = box.x + (box.w - drawW) * focusX;
  const dy = box.y + (box.h - drawH) * focusY;
  ctx.save();
  ctx.globalAlpha *= Math.max(0, Math.min(1, alpha));
  ctx.drawImage(image, dx, dy, drawW, drawH);
  ctx.restore();
}

/** Apply a named camera move from the MIT camera library. */
export function withCameraMove(ctx, line, t, duration, W, H, drawFn, opts = {}) {
  const { CAM } = assertLibs();
  const cam = CAM.move(line, t, duration, opts);
  if (!cam) {
    drawFn();
    return;
  }
  CAM.begin(ctx, cam, W, H);
  try {
    drawFn();
  } finally {
    CAM.end(ctx);
  }
}

/** Apply a parameterized camera transform (kenburns / breath / handheld / shake). */
export function withCameraTransform(ctx, transform, W, H, drawFn) {
  const { CAM } = assertLibs();
  CAM.withCam(ctx, transform, W, H, drawFn);
}

/** Use the library's camera factory to build a deterministic breathe/kenburns transform. */
export function cameraTransform(t, W, H, { kind = "kenburns", ...opts } = {}) {
  const { CAM } = assertLibs();
  const factory = kind === "breath" ? CAM.breath : CAM.kenburns;
  return CAM.at(factory(opts), t, W, H);
}

/** Soft shadow under a product cutout. */
export function drawGroundShadow(ctx, cx, cy, rx, ry, {
  color = "rgba(0,0,0,0.45)",
  alpha = 0.7,
} = {}) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(rx, ry));
  g.addColorStop(0, color);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(cx, cy, Math.max(1, rx), Math.max(1, ry), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Safe box helper relative to the stage. */
export function safeBox(stage, inset = 0) {
  const s = stage.safe;
  return {
    x: s.left + inset,
    y: s.top + inset,
    w: Math.max(1, s.w - inset * 2),
    h: Math.max(1, s.h - inset * 2),
  };
}
