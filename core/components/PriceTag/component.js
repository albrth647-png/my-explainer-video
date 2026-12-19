import { assertLibs } from "../../lib/adapters/explainer.js";
import { drawBackdrop } from "../_draw.js";
import { validate } from "./schema.js";

export const name = "PriceTag";

/** Offer card with an animated price counter and an optional compare-at price. */
export function draw(stage, rawProps, t = 0, duration = 6) {
  const props = validate(rawProps);
  const { MO, SH } = assertLibs();
  const { ctx, safe } = stage;

  drawBackdrop(stage, { bg: props.bg, accent: props.accent, variant: "glow" });

  // Subtle breathing keeps the scene alive for video QC (no frozen frames).
  const centerX = safe.x + safe.w / 2;
  const centerY = safe.y + safe.h / 2;
  const breath = 1 + 0.012 * Math.sin(t * 2.0);
  ctx.save();
  ctx.translate(centerX, centerY);
  ctx.scale(breath, breath);
  ctx.translate(-centerX, -centerY);

  const enter = MO.expoOut(MO.seg(t, 0.15, 0.9));
  const lift = (1 - enter) * 44;
  const cardW = safe.w * 0.84;
  const cardH = Math.min(safe.h * 0.46, stage.isPortrait ? 660 : 520);
  const cardX = safe.x + (safe.w - cardW) / 2;
  const cardY = safe.y + safe.h * 0.44 - cardH / 2 + lift;
  const cx = cardX + cardW / 2;

  ctx.save();
  ctx.globalAlpha *= enter;
  SH.card(ctx, { x: cardX, y: cardY, w: cardW, h: cardH }, {
    radius: 36,
    fill: "rgba(255,255,255,0.07)",
    stroke: "rgba(255,255,255,0.18)",
    width: 2,
    shadow: "rgba(0,0,0,0.5)",
    shadowBlur: 48,
    shadowY: 18,
  });

  if (props.label) {
    stage.drawChip(props.label, cx, cardY + (stage.isPortrait ? 54 : 42), {
      size: stage.isPortrait ? 28 : 24,
      bg: props.accent,
      border: null,
      color: "#041018",
      align: "center",
      padX: 24,
    });
  }

  const countP = Math.min(1, MO.expoOut(MO.seg(t, 0.35, 1.15)));
  const current = Math.round(props.price * countP);
  const priceText = `${props.currency}${current}`;
  const priceY = cardY + cardH * 0.48;
  stage.drawText(priceText, cx, priceY, {
    size: stage.isPortrait ? 118 : 94,
    weight: 900,
    color: "#FFFFFF",
    align: "center",
    baseline: "middle",
    maxWidth: cardW * 0.78,
    alpha: enter,
    role: "price",
    shadowBlur: 24,
    shadowColor: "rgba(0,0,0,0.45)",
  });

  if (props.compareAt > props.price) {
    const compareText = `Antes ${props.currency}${props.compareAt}`;
    const compareY = cardY + cardH * 0.68;
    const compareSize = stage.isPortrait ? 34 : 30;
    stage.drawText(compareText, cx, compareY, {
      size: compareSize,
      weight: 600,
      color: "rgba(255,255,255,0.62)",
      align: "center",
      baseline: "middle",
      maxWidth: cardW * 0.7,
      alpha: enter,
      role: "body",
    });
    ctx.save();
    ctx.font = `600 ${compareSize}px Inter, -apple-system, sans-serif`;
    const tw = Math.min(ctx.measureText(compareText).width, cardW * 0.7);
    ctx.strokeStyle = "rgba(255,255,255,0.55)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - tw / 2, compareY);
    ctx.lineTo(cx + tw / 2, compareY);
    ctx.stroke();
    ctx.restore();
  }

  if (props.note) {
    stage.drawText(props.note, cx, cardY + cardH * 0.84, {
      size: stage.isPortrait ? 32 : 28,
      weight: 700,
      color: props.accent,
      align: "center",
      baseline: "middle",
      maxWidth: cardW * 0.78,
      alpha: MO.expoOut(MO.seg(t, 0.9, 1.5)),
      role: "body",
    });
  }
  ctx.restore();
  ctx.restore();
}
