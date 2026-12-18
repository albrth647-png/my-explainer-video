import { assertLibs } from "../../lib/adapters/explainer.js";
import { drawBackdrop } from "../_draw.js";
import { validate } from "./schema.js";

export const name = "StepFlow";

/** Numbered vertical steps connected by a line. */
export function draw(stage, rawProps, t = 0, duration = 6) {
  const props = validate(rawProps);
  const { MO, SH } = assertLibs();
  const { ctx, safe } = stage;

  drawBackdrop(stage, { bg: props.bg, accent: props.accent, variant: "neon" });

  const titleIn = MO.expoOut(MO.seg(t, 0.1, 0.7));
  if (props.title) {
    stage.drawText(props.title, safe.x + safe.w / 2, safe.y + (stage.isPortrait ? 78 : 60), {
      size: stage.isPortrait ? 54 : 46,
      weight: 900,
      color: "#FFFFFF",
      align: "center",
      baseline: "middle",
      maxWidth: safe.w * 0.9,
      alpha: titleIn,
      role: "title",
    });
  }

  const count = props.steps.length;
  const areaTop = safe.y + safe.h * (props.title ? 0.19 : 0.18);
  const areaBottom = safe.y + safe.h * 0.84;
  const rowH = (areaBottom - areaTop) / count;
  const lineX = safe.x + (stage.isPortrait ? 104 : 84);
  const radius = stage.isPortrait ? 42 : 34;

  ctx.save();
  ctx.strokeStyle = "rgba(255,255,255,0.16)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(lineX, areaTop + rowH * 0.5);
  ctx.lineTo(lineX, areaTop + rowH * (count - 0.5));
  ctx.stroke();
  ctx.restore();

  for (let i = 0; i < count; i++) {
    const start = 0.3 + i * 0.18;
    const p = MO.expoOut(MO.seg(t, start, start + 0.6));
    const cy = areaTop + rowH * (i + 0.5);
    const slide = (1 - p) * 46;

    ctx.save();
    ctx.globalAlpha *= p;
    ctx.translate(slide, 0);
    ctx.beginPath();
    ctx.arc(lineX, cy, radius, 0, Math.PI * 2);
    ctx.fillStyle = props.accent;
    ctx.fill();
    stage.drawText(String(i + 1), lineX, cy + 2, {
      size: stage.isPortrait ? 40 : 32,
      weight: 900,
      color: "#041018",
      align: "center",
      baseline: "middle",
      alpha: 1,
      role: "label",
    });

    stage.drawText(props.steps[i], lineX + radius + 34, cy, {
      size: stage.isPortrait ? 36 : 30,
      weight: 800,
      color: "#FFFFFF",
      align: "left",
      baseline: "middle",
      maxWidth: safe.right - (lineX + radius + 34) - 20,
      alpha: 1,
      role: "body",
    });
    ctx.restore();
  }

  SH.vignette(ctx, stage.W, stage.H, 0.28);
}
