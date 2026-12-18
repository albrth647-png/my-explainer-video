import { assertLibs } from "../../lib/adapters/explainer.js";
import { drawBackdrop } from "../_draw.js";
import { validate } from "./schema.js";

export const name = "BadgeLoop";

/** Rotating sticker seal with an icon and label. */
export function draw(stage, rawProps, t = 0, duration = 6) {
  const props = validate(rawProps);
  const { MO, SH } = assertLibs();
  const { ctx, safe } = stage;

  drawBackdrop(stage, { bg: props.bg, accent: props.accent, variant: "glow" });

  const enter = MO.expoOut(MO.seg(t, 0.15, 0.9));
  const cx = safe.x + safe.w / 2;
  const cy = safe.y + safe.h * 0.42;
  const radius = Math.min(safe.w, safe.h) * 0.22 * (0.82 + 0.18 * enter);
  const pulse = 1 + 0.025 * Math.sin(t * 2.6);
  const r = radius * pulse;

  ctx.save();
  ctx.globalAlpha *= enter;

  // Rotating dashed outer ring
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(t * 0.75);
  ctx.strokeStyle = props.accent;
  ctx.lineWidth = 8;
  ctx.setLineDash([22, 18]);
  ctx.beginPath();
  ctx.arc(0, 0, r + 26, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Inner badge
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,255,255,0.07)";
  ctx.fill();
  ctx.strokeStyle = props.accent;
  ctx.lineWidth = 8;
  ctx.stroke();

  SH.icon(ctx, props.icon, cx, cy, r * 0.8, { color: props.accent, width: 2.4 });

  if (props.label) {
    stage.drawText(props.label, cx, cy + r + (stage.isPortrait ? 96 : 76), {
      size: stage.isPortrait ? 68 : 56,
      weight: 900,
      color: "#FFFFFF",
      align: "center",
      baseline: "middle",
      maxWidth: safe.w * 0.86,
      alpha: 1,
      role: "title",
    });
  }
  if (props.sublabel) {
    stage.drawText(props.sublabel, cx, cy + r + (stage.isPortrait ? 162 : 130), {
      size: stage.isPortrait ? 29 : 25,
      weight: 600,
      color: "rgba(255,255,255,0.72)",
      align: "center",
      baseline: "middle",
      maxWidth: safe.w * 0.82,
      alpha: 1,
      role: "body",
    });
  }
  ctx.restore();
}
