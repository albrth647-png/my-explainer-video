import { assertLibs, drawPhotoCover } from "../../lib/adapters/explainer.js";
import { drawBackdrop } from "../_draw.js";
import { validate } from "./schema.js";

export const name = "FeatureCallout";

/** Photo with a magnifier ring, an arrow and a detail label card. */
export function draw(stage, rawProps, t = 0, duration = 6) {
  const props = validate(rawProps);
  const { MO, SH } = assertLibs();
  const { ctx, W, H, safe } = stage;

  if (props.image) {
    drawPhotoCover(ctx, props.image, { x: 0, y: 0, w: W, h: H }, { focusX: props.focusX, focusY: props.focusY });
    ctx.save();
    ctx.fillStyle = "rgba(3,5,10,0.42)";
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  } else {
    drawBackdrop(stage, { bg: props.bg, accent: props.accent, variant: "glow" });
  }

  const enter = MO.expoOut(MO.seg(t, 0.25, 0.95));
  const fx = safe.x + safe.w * props.focusX;
  const fy = safe.y + safe.h * (0.16 + props.focusY * 0.44);
  const radius = Math.min(safe.w, safe.h) * 0.15 * (0.86 + 0.14 * enter);
  const pulse = 1 + 0.02 * Math.sin(t * 3.2);

  ctx.save();
  ctx.beginPath();
  ctx.arc(fx, fy, radius * pulse, 0, Math.PI * 2);
  ctx.clip();
  if (props.image) {
    const z = props.zoom;
    drawPhotoCover(ctx, props.image, { x: fx - radius * z, y: fy - radius * z, w: radius * 2 * z, h: radius * 2 * z }, {
      focusX: props.focusX,
      focusY: props.focusY,
    });
  } else {
    ctx.fillStyle = "rgba(34,211,238,0.18)";
    ctx.fillRect(fx - radius * pulse, fy - radius * pulse, radius * 2 * pulse, radius * 2 * pulse);
  }
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = props.accent;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(fx, fy, radius * pulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 3;
  ctx.setLineDash([14, 16]);
  ctx.lineDashOffset = -t * 24;
  ctx.beginPath();
  ctx.arc(fx, fy, radius * pulse + 20, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  const cardW = safe.w * 0.84;
  const cardH = stage.isPortrait ? 230 : 180;
  const cardX = safe.x + (safe.w - cardW) / 2;
  const cardY = safe.y + safe.h - cardH - (stage.isPortrait ? 150 : 84);
  const lift = (1 - enter) * 42;

  // Arrow from the label card to the magnifier.
  SH.arrow(ctx, cardX + cardW * 0.72, cardY + lift, fx + radius * 0.65, fy + radius * 0.72, {
    color: props.accent,
    width: 4,
    head: 17,
  });

  ctx.save();
  ctx.globalAlpha *= enter;
  ctx.translate(0, lift);
  SH.card(ctx, { x: cardX, y: cardY, w: cardW, h: cardH }, {
    radius: 30,
    fill: "rgba(8,14,26,0.88)",
    stroke: "rgba(255,255,255,0.18)",
    width: 2,
    shadow: "rgba(0,0,0,0.45)",
    shadowBlur: 40,
    shadowY: 14,
  });
  if (props.title) {
    stage.drawText(props.title, cardX + 34, cardY + (stage.isPortrait ? 66 : 52), {
      size: stage.isPortrait ? 36 : 31,
      weight: 900,
      color: "#FFFFFF",
      align: "left",
      baseline: "middle",
      maxWidth: cardW - 68,
      alpha: 1,
      role: "title",
    });
  }
  if (props.detail) {
    stage.drawText(props.detail, cardX + 34, cardY + (stage.isPortrait ? 134 : 104), {
      size: stage.isPortrait ? 32 : 28,
      weight: 600,
      color: "rgba(255,255,255,0.78)",
      align: "left",
      baseline: "middle",
      maxWidth: cardW - 68,
      alpha: 1,
      role: "body",
    });
  }
  ctx.restore();
}
