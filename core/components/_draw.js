import { assertLibs } from "../lib/adapters/explainer.js";

/** Shared deterministic backdrops for standard components. */
export function drawBackdrop(stage, { bg = "#0B1020", accent = "#22D3EE", variant = "glow", dots = true } = {}) {
  const { SH } = assertLibs();
  const { ctx, W, H } = stage;

  ctx.save();
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, bg);
  g.addColorStop(1, variant === "paper" ? bg : "#03050A");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();

  if (variant === "neon") {
    SH.mesh(ctx, W, H, [accent, "#7C3AED", "#0EA5E9"], 0, { alpha: 0.16, radius: 0.52 });
  } else if (variant === "paper") {
    ctx.save();
    ctx.strokeStyle = "rgba(0,0,0,0.06)";
    ctx.lineWidth = 1;
    for (let y = 24; y < H; y += 48) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
    ctx.restore();
  } else {
    SH.glow(ctx, W * 0.5, H * 0.42, Math.max(W, H) * 0.52, accent, 0.2);
  }

  if (dots) SH.dots(ctx, W, H, { step: 48, r: 1.1, color: "rgba(255,255,255,0.06)" });
  SH.vignette(ctx, W, H, 0.28);
  SH.grain(ctx, W, H, 0.035, 7);
}
