import { assertLibs } from "../../lib/adapters/explainer.js";
import { validate } from "./schema.js";

export const name = "EndCardCTA";

/**
 * End card: offer card, price, star rating and pulsing call-to-action button.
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
  SH.glow(ctx, W * 0.5, H * 0.45, Math.max(W, H) * 0.55, props.accent, 0.14 + 0.1 * Math.sin(t * 1.4));
  SH.dots(ctx, W, H, { step: 48, r: 1.1, color: "rgba(255,255,255,0.06)" });

  const enter = MO.expoOut(MO.seg(t, 0.12, 0.9));
  const lift = (1 - enter) * 46;

  const cardW = safe.w * 0.86;
  const cardH = Math.min(safe.h * 0.52, stage.isPortrait ? 760 : 560);
  const cardX = safe.x + (safe.w - cardW) / 2;
  const cardY = safe.y + safe.h * 0.48 - cardH / 2 + lift;
  const card = { x: cardX, y: cardY, w: cardW, h: cardH };

  ctx.save();
  ctx.globalAlpha *= enter;
  SH.card(ctx, card, {
    radius: 36,
    fill: "rgba(255,255,255,0.07)",
    stroke: "rgba(255,255,255,0.18)",
    width: 2,
    shadow: "rgba(0,0,0,0.5)",
    shadowBlur: 52,
    shadowY: 20,
  });
  ctx.restore();

  const cx = card.x + card.w / 2;

  // Star rating
  if (props.showRating) {
    const starSize = stage.isPortrait ? 34 : 28;
    const gap = starSize + 8;
    const startX = cx - (5 * gap) / 2 + gap / 2;
    const starY = card.y + (stage.isPortrait ? 66 : 52);
    for (let i = 0; i < 5; i++) {
      SH.icon(ctx, "star", startX + i * gap, starY, starSize, { color: "#FBBF24", fill: "#FBBF24", width: 2 });
    }
  }

  // Title
  const titleY = card.y + card.h * (props.showRating ? 0.28 : 0.22);
  if (props.title) {
    stage.drawText(props.title, cx, titleY, {
      size: stage.isPortrait ? 52 : 44,
      weight: 900,
      color: "#FFFFFF",
      align: "center",
      baseline: "middle",
      maxWidth: card.w * 0.82,
      alpha: enter,
      role: "title",
    });
  }

  // Price
  if (props.price) {
    const priceP = MO.expoOut(MO.seg(t, 0.45, 1.2));
    stage.drawText(props.price, cx, card.y + card.h * 0.48, {
      size: stage.isPortrait ? 86 : 72,
      weight: 900,
      color: props.accent,
      align: "center",
      baseline: "middle",
      maxWidth: card.w * 0.8,
      alpha: priceP,
      role: "price",
      shadowBlur: 22,
      shadowColor: "rgba(0,0,0,0.4)",
    });
  }

  // Optional compare-at price, struck through under the main price.
  if (props.compareAt && props.price) {
    const cmpP = MO.expoOut(MO.seg(t, 0.55, 1.3));
    const cmpSize = stage.isPortrait ? 36 : 30;
    const cmpY = card.y + card.h * 0.61;
    ctx.save();
    ctx.font = `700 ${cmpSize}px Inter, -apple-system, sans-serif`;
    const cmpW = ctx.measureText(props.compareAt).width;
    ctx.restore();
    stage.drawText(props.compareAt, cx, cmpY, {
      size: cmpSize,
      weight: 700,
      color: "rgba(255,255,255,0.62)",
      align: "center",
      baseline: "middle",
      maxWidth: card.w * 0.6,
      alpha: cmpP,
      role: "meta",
    });
    ctx.save();
    ctx.globalAlpha = cmpP;
    ctx.strokeStyle = "rgba(255,255,255,0.72)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - cmpW / 2 - 6, cmpY);
    ctx.lineTo(cx + cmpW / 2 + 6, cmpY);
    ctx.stroke();
    ctx.restore();
  }

  // CTA button with pulse
  const btnW = Math.min(card.w * 0.76, 620);
  const btnH = stage.isPortrait ? 104 : 90;
  const btnX = cx;
  const btnY = card.y + card.h * 0.79;
  const pulse = 1 + 0.035 * Math.sin(t * 4.5);
  const btnP = MO.expoOut(MO.seg(t, 0.7, 1.35));

  ctx.save();
  ctx.translate(btnX, btnY);
  ctx.scale(pulse, pulse);
  ctx.globalAlpha *= btnP;
  SH.card(ctx, { x: -btnW / 2, y: -btnH / 2, w: btnW, h: btnH }, {
    radius: btnH / 2,
    fill: props.accent,
    shadow: "rgba(0,0,0,0.35)",
    shadowBlur: 34,
    shadowY: 12,
  });

  const iconSize = stage.isPortrait ? 42 : 36;
  ctx.font = `900 ${stage.isPortrait ? 36 : 31}px Inter, -apple-system, sans-serif`;
  const textW = ctx.measureText(props.cta).width;
  const gap = 14;
  const totalW = iconSize + gap + textW;
  const startX = -totalW / 2;
  SH.icon(ctx, props.icon, startX, -iconSize / 2, iconSize, { color: "#041018", alpha: 1, width: 2.6 });
  stage.drawText(props.cta, startX + iconSize + gap, 2, {
    size: stage.isPortrait ? 36 : 31,
    weight: 900,
    color: "#041018",
    align: "left",
    baseline: "middle",
    maxWidth: btnW * 0.72,
    alpha: 1,
    role: "cta",
  });
  ctx.restore();

  SH.vignette(ctx, W, H, 0.3);
  SH.grain(ctx, W, H, 0.035, 13);
}
