import { assertLibs } from "../../lib/adapters/explainer.js";
import { drawBackdrop } from "../_draw.js";
import { validate } from "./schema.js";

export const name = "BenefitCards";

/** One to three benefit cards that enter with a stagger. */
export function draw(stage, rawProps, t = 0, duration = 6) {
  const props = validate(rawProps);
  const { MO, SH } = assertLibs();
  const { ctx, safe } = stage;

  drawBackdrop(stage, { bg: props.bg, accent: props.accent, variant: "glow" });

  const { W, H } = stage;
  // Animated accent glow for a livelier card stack.
  SH.glow(ctx, W * 0.5, H * 0.35, Math.max(W, H) * 0.4, props.accent, 0.1 + 0.08 * Math.sin(t * 1.6));

  // Subtle breathing keeps the scene alive for video QC (no frozen frames).
  const centerX = safe.x + safe.w / 2;
  const centerY = safe.y + safe.h / 2;
  const drift = 8 * Math.sin(t * 1.3);
  const breath = 1 + 0.025 * Math.sin(t * 2.1);
  ctx.save();
  ctx.translate(centerX, centerY + drift);
  ctx.scale(breath, breath);
  ctx.translate(-centerX, -centerY - drift);

  const titleIn = MO.expoOut(MO.seg(t, 0.1, 0.7));
  if (props.title) {
    stage.drawText(props.title, safe.x + safe.w / 2, safe.y + (stage.isPortrait ? 76 : 58), {
      size: stage.isPortrait ? 53 : 46,
      weight: 900,
      color: "#FFFFFF",
      align: "center",
      baseline: "middle",
      maxWidth: safe.w * 0.9,
      alpha: titleIn,
      role: "title",
    });
  }

  const count = props.benefits.length;
  const gap = stage.isPortrait ? 24 : 18;
  const cardW = safe.w * 0.86;
  const cardX = safe.x + (safe.w - cardW) / 2;
  const areaTop = safe.y + safe.h * (props.title ? 0.16 : 0.18);
  const areaH = safe.y + safe.h * 0.82 - areaTop;
  const cardH = Math.min(250, (areaH - gap * (count - 1)) / count);

  ctx.save();
  for (let i = 0; i < count; i++) {
    const start = 0.3 + i * 0.18;
    const p = MO.expoOut(MO.seg(t, start, start + 0.6));
    const card = { x: cardX, y: areaTop + i * (cardH + gap), w: cardW, h: cardH };
    const lift = (1 - p) * 42;
    ctx.save();
    ctx.globalAlpha *= p;
    ctx.translate(0, lift);
    SH.card(ctx, card, {
      radius: 28,
      fill: "rgba(255,255,255,0.07)",
      stroke: "rgba(255,255,255,0.16)",
      width: 2,
      shadow: "rgba(0,0,0,0.35)",
      shadowBlur: 34,
      shadowY: 12,
    });

    const iconSize = stage.isPortrait ? 46 : 40;
    const iconX = card.x + (stage.isPortrait ? 76 : 64);
    const iconY = card.y + card.h / 2;
    ctx.beginPath();
    ctx.arc(iconX, iconY, iconSize * 0.85, 0, Math.PI * 2);
    ctx.fillStyle = props.accent;
    ctx.fill();
    SH.icon(ctx, "check", iconX - iconSize / 2, iconY - iconSize / 2, iconSize, { color: "#041018", width: 3 });

    stage.drawText(props.benefits[i], card.x + (stage.isPortrait ? 148 : 124), iconY, {
      size: stage.isPortrait ? 34 : 30,
      weight: 800,
      color: "#FFFFFF",
      align: "left",
      baseline: "middle",
      maxWidth: card.w - (stage.isPortrait ? 190 : 160),
      alpha: 1,
      role: "body",
    });
    ctx.restore();
  }
  ctx.restore();
  ctx.restore();
}
