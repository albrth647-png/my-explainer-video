import { assertLibs } from "../../lib/adapters/explainer.js";
import { drawBackdrop } from "../_draw.js";
import { validate } from "./schema.js";

export const name = "StarRating";

/** Social proof card with five stars, rating and review count. */
export function draw(stage, rawProps, t = 0, duration = 6) {
  const props = validate(rawProps);
  const { MO, SH } = assertLibs();
  const { ctx, safe } = stage;

  drawBackdrop(stage, { bg: props.bg, accent: props.accent, variant: "glow" });

  // Subtle breathing keeps the scene alive for video QC (no frozen frames).
  const centerX = safe.x + safe.w / 2;
  const centerY = safe.y + safe.h / 2;
  const breath = 1 + 0.012 * Math.sin(t * 1.9);
  ctx.save();
  ctx.translate(centerX, centerY);
  ctx.scale(breath, breath);
  ctx.translate(-centerX, -centerY);

  const enter = MO.expoOut(MO.seg(t, 0.15, 0.9));
  const lift = (1 - enter) * 42;
  const cardW = safe.w * 0.84;
  const cardH = Math.min(safe.h * 0.46, stage.isPortrait ? 620 : 500);
  const cardX = safe.x + (safe.w - cardW) / 2;
  const cardY = safe.y + safe.h * 0.46 - cardH / 2 + lift;
  const cx = cardX + cardW / 2;

  ctx.save();
  ctx.globalAlpha *= enter;
  SH.card(ctx, { x: cardX, y: cardY, w: cardW, h: cardH }, {
    radius: 36,
    fill: "rgba(255,255,255,0.07)",
    stroke: "rgba(255,255,255,0.18)",
    width: 2,
    shadow: "rgba(0,0,0,0.45)",
    shadowBlur: 42,
    shadowY: 16,
  });

  const starSize = stage.isPortrait ? 62 : 50;
  const gap = starSize + 18;
  const startX = cx - (5 * gap) / 2 + gap / 2;
  const starY = cardY + cardH * 0.25;
  const rounded = Math.round(props.rating);
  for (let i = 0; i < 5; i++) {
    const p = MO.expoOut(MO.seg(t, 0.35 + i * 0.08, 0.7 + i * 0.08));
    const scale = 0.7 + 0.3 * p;
    ctx.save();
    ctx.translate(startX + i * gap, starY);
    ctx.scale(scale, scale);
    ctx.globalAlpha *= p;
    SH.icon(ctx, "star", 0, 0, starSize, { color: i < rounded ? "#FBBF24" : "rgba(255,255,255,0.22)", fill: i < rounded ? "#FBBF24" : undefined, width: 2.4 });
    ctx.restore();
  }

  stage.drawText(`${props.rating.toFixed(1)} / 5`, cx, cardY + cardH * 0.52, {
    size: stage.isPortrait ? 86 : 70,
    weight: 900,
    color: "#FFFFFF",
    align: "center",
    baseline: "middle",
    maxWidth: cardW * 0.72,
    alpha: enter,
    role: "title",
  });

  if (props.title) {
    stage.drawText(props.title, cx, cardY + cardH * 0.7, {
      size: stage.isPortrait ? 36 : 32,
      weight: 700,
      color: "rgba(255,255,255,0.9)",
      align: "center",
      baseline: "middle",
      maxWidth: cardW * 0.82,
      alpha: enter,
      role: "body",
    });
  }
  if (props.reviews) {
    stage.drawText(props.reviews, cx, cardY + cardH * 0.84, {
      size: stage.isPortrait ? 34 : 30,
      weight: 600,
      color: "rgba(255,255,255,0.62)",
      align: "center",
      baseline: "middle",
      maxWidth: cardW * 0.82,
      alpha: enter,
      role: "body",
    });
  }
  ctx.restore();
  ctx.restore();
}
