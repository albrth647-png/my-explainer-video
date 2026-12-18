import { assertLibs } from "../../lib/adapters/explainer.js";
import { validate } from "./schema.js";

export const name = "KineticHook";

/**
 * Kinetic hook: large staggered words that pop in during the first seconds.
 * Every word stays inside the network safe box.
 */
export function draw(stage, rawProps, t = 0, duration = 6) {
  const props = validate(rawProps);
  const { MO, SH } = assertLibs();
  const { ctx, W, H, safe } = stage;

  // Backdrop
  ctx.save();
  ctx.fillStyle = props.bg;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
  SH.mesh(ctx, W, H, [props.accent, "#7C3AED", "#0EA5E9"], t, { alpha: 0.16, radius: 0.52 });
  SH.dots(ctx, W, H, { step: 52, r: 1.1, color: "rgba(255,255,255,0.06)" });

  // Subtle breathing keeps words alive after the entrance animation.
  const breathCenterX = safe.x + safe.w / 2;
  const breathCenterY = safe.y + safe.h / 2;
  const breath = 1 + 0.012 * Math.sin(t * 2.2);
  ctx.save();
  ctx.translate(breathCenterX, breathCenterY);
  ctx.scale(breath, breath);
  ctx.translate(-breathCenterX, -breathCenterY);

  const count = props.words.length;
  const maxSizeByHeight = (safe.h * 0.7) / (count * 1.08);
  const baseSize = Math.max(44, Math.min(stage.isPortrait ? 118 : 104, maxSizeByHeight));
  const lineH = baseSize * 1.08;
  const totalH = count * lineH;
  const firstY = safe.y + safe.h * 0.5 - totalH * 0.5 + lineH * 0.5;
  const centerX = safe.x + safe.w * 0.5;
  const leftX = safe.x + 12;

  ctx.save();
  ctx.globalAlpha *= MO.expoOut(MO.seg(t, 0, 0.35));
  for (let i = 0; i < count; i++) {
    const start = 0.18 + i * 0.16;
    const raw = MO.seg(t, start, start + 0.58);
    const p = MO.expoOut(raw);
    const alpha = raw <= 0 ? 0 : p;
    const isHighlight = i === Math.round(props.highlight);
    const word = props.words[i];
    const y = firstY + i * lineH + (props.motion === "slide" ? (1 - p) * 52 : 0);
    const scale = props.motion === "pop" ? 0.72 + 0.28 * p : 1;
    const x = props.align === "center" ? centerX : leftX;

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    stage.drawText(word, 0, 0, {
      size: baseSize,
      weight: 900,
      family: 'Inter, -apple-system, "SF Pro Display", sans-serif',
      color: isHighlight ? props.accent : props.textColor,
      align: props.align,
      baseline: "middle",
      maxWidth: safe.w * 0.88,
      alpha,
      role: "hook",
      shadowBlur: isHighlight ? 26 : 14,
      shadowColor: isHighlight ? "rgba(0,0,0,0.45)" : "rgba(0,0,0,0.35)",
      strokeColor: isHighlight ? "rgba(0,0,0,0.28)" : null,
      strokeWidth: isHighlight ? 5 : 0,
    });
    ctx.restore();
  }
  ctx.restore();

  // Accent underline that draws under the hook
  const barP = MO.expoOut(MO.seg(t, 0.7, 1.5));
  if (barP > 0) {
    const barW = Math.min(safe.w * 0.28, 260) * barP;
    const barY = safe.y + safe.h * 0.5 + totalH * 0.5 + (stage.isPortrait ? 44 : 32);
    ctx.save();
    ctx.fillStyle = props.accent;
    ctx.globalAlpha = 0.9;
    SH.roundRect(ctx, centerX - barW / 2, barY, barW, 8, 4);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();

  SH.vignette(ctx, W, H, 0.3);
  SH.grain(ctx, W, H, 0.04, 11);
}
