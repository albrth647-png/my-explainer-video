import { assertLibs, drawPhotoContain } from "../../lib/adapters/explainer.js";
import { drawBackdrop } from "../_draw.js";
import { validate } from "./schema.js";

export const name = "LogoReveal";

/** Brand close: logo or monogram, brand name and tagline. */
export function draw(stage, rawProps, t = 0, duration = 6) {
  const props = validate(rawProps);
  const { MO, SH } = assertLibs();
  const { ctx, safe } = stage;

  drawBackdrop(stage, { bg: props.bg, accent: props.accent, variant: "glow" });

  // Subtle breathing keeps the scene alive for video QC (no frozen frames).
  const centerX = safe.x + safe.w / 2;
  const centerY = safe.y + safe.h / 2;
  const breath = 1 + 0.012 * Math.sin(t * 1.8);
  ctx.save();
  ctx.translate(centerX, centerY);
  ctx.scale(breath, breath);
  ctx.translate(-centerX, -centerY);

  const enter = MO.expoOut(MO.seg(t, 0.15, 0.95));
  const cx = safe.x + safe.w / 2;
  const logoY = safe.y + safe.h * 0.34;
  const logoSize = Math.min(safe.w * 0.42, stage.isPortrait ? 320 : 260);
  const scale = 0.78 + 0.22 * enter;

  ctx.save();
  ctx.globalAlpha *= enter;
  ctx.translate(cx, logoY);
  ctx.scale(scale, scale);
  if (props.logo) {
    drawPhotoContain(ctx, props.logo, { x: -logoSize / 2, y: -logoSize / 2, w: logoSize, h: logoSize }, { focusX: 0.5, focusY: 0.5 });
  } else {
    ctx.beginPath();
    ctx.arc(0, 0, logoSize * 0.42, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,0.08)";
    ctx.fill();
    ctx.strokeStyle = props.accent;
    ctx.lineWidth = 8;
    ctx.stroke();
    SH.icon(ctx, "play", 6, 0, logoSize * 0.34, { color: props.accent, width: 2.6 });
  }
  ctx.restore();

  if (props.brand) {
    stage.drawText(props.brand, cx, safe.y + safe.h * 0.62, {
      size: stage.isPortrait ? 84 : 68,
      weight: 900,
      color: "#FFFFFF",
      align: "center",
      baseline: "middle",
      maxWidth: safe.w * 0.88,
      alpha: enter,
      role: "title",
      shadowBlur: 22,
      shadowColor: "rgba(0,0,0,0.45)",
    });
  }

  if (props.tagline) {
    const tagP = MO.expoOut(MO.seg(t, 0.55, 1.15));
    stage.drawText(props.tagline, cx, safe.y + safe.h * 0.72, {
      size: stage.isPortrait ? 34 : 29,
      weight: 600,
      color: "rgba(255,255,255,0.78)",
      align: "center",
      baseline: "middle",
      maxWidth: safe.w * 0.84,
      alpha: tagP,
      role: "body",
    });
  }

  const lineP = MO.expoOut(MO.seg(t, 0.7, 1.4));
  if (lineP > 0) {
    const lineW = Math.min(safe.w * 0.26, 240) * lineP;
    ctx.save();
    ctx.strokeStyle = props.accent;
    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(cx - lineW / 2, safe.y + safe.h * 0.8);
    ctx.lineTo(cx + lineW / 2, safe.y + safe.h * 0.8);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}
