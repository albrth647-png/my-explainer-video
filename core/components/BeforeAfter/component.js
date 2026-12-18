import { assertLibs, drawPhotoCover } from "../../lib/adapters/explainer.js";
import { drawBackdrop } from "../_draw.js";
import { validate } from "./schema.js";

export const name = "BeforeAfter";

/** Comparison with an animated vertical wipe between before and after. */
export function draw(stage, rawProps, t = 0, duration = 6) {
  const props = validate(rawProps);
  const { MO } = assertLibs();
  const { ctx, safe } = stage;

  drawBackdrop(stage, { bg: props.bg, accent: props.accent, variant: "glow" });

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

  const box = stage.isPortrait
    ? { x: safe.x + safe.w * 0.06, y: safe.y + safe.h * 0.16, w: safe.w * 0.88, h: safe.h * 0.5 }
    : { x: safe.x + safe.w * 0.08, y: safe.y + safe.h * 0.18, w: safe.w * 0.84, h: safe.h * 0.64 };
  const enter = MO.expoOut(MO.seg(t, 0.2, 0.85));
  const splitP = MO.expoOut(MO.seg(t, 0.45, 1.75));
  const split = 0.12 + 0.76 * splitP;

  ctx.save();
  ctx.globalAlpha *= enter;
  ctx.beginPath();
  ctx.roundRect(box.x, box.y, box.w, box.h, 28);
  ctx.clip();

  // After side (base layer)
  if (props.afterImage) {
    drawPhotoCover(ctx, props.afterImage, box, { focusX: 0.5, focusY: 0.5 });
  } else {
    ctx.fillStyle = props.accent;
    ctx.fillRect(box.x, box.y, box.w, box.h);
  }

  // Before side (clipped to the left of the wipe)
  ctx.save();
  ctx.beginPath();
  ctx.rect(box.x, box.y, box.w * split, box.h);
  ctx.clip();
  if (props.beforeImage) {
    drawPhotoCover(ctx, props.beforeImage, box, { focusX: 0.5, focusY: 0.5 });
  } else {
    ctx.fillStyle = "rgba(255,255,255,0.14)";
    ctx.fillRect(box.x, box.y, box.w, box.h);
  }
  ctx.restore();
  ctx.restore();

  // Wipe line and handle
  const lineX = box.x + box.w * split;
  ctx.save();
  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(lineX, box.y);
  ctx.lineTo(lineX, box.y + box.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(lineX, box.y + box.h / 2, 26, 0, Math.PI * 2);
  ctx.fillStyle = props.accent;
  ctx.fill();
  ctx.fillStyle = "#041018";
  ctx.beginPath();
  ctx.moveTo(lineX - 9, box.y + box.h / 2 - 8);
  ctx.lineTo(lineX - 1, box.y + box.h / 2);
  ctx.lineTo(lineX - 9, box.y + box.h / 2 + 8);
  ctx.moveTo(lineX + 9, box.y + box.h / 2 - 8);
  ctx.lineTo(lineX + 1, box.y + box.h / 2);
  ctx.lineTo(lineX + 9, box.y + box.h / 2 + 8);
  ctx.strokeStyle = "#041018";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();

  if (props.beforeLabel) {
    stage.drawChip(props.beforeLabel, box.x + 18, box.y + 18, {
      size: stage.isPortrait ? 26 : 22,
      bg: "rgba(3,5,10,0.72)",
      border: "rgba(255,255,255,0.2)",
      color: "#FFFFFF",
      alpha: enter,
    });
  }
  if (props.afterLabel) {
    stage.drawChip(props.afterLabel, box.x + box.w - 18, box.y + 18, {
      size: stage.isPortrait ? 26 : 22,
      bg: props.accent,
      border: null,
      color: "#041018",
      align: "right",
      alpha: enter,
    });
  }
}
