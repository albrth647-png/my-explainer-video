import { assertLibs, cameraTransform, withCameraTransform, drawPhotoCover } from "../../lib/adapters/explainer.js";
import { drawBackdrop } from "../_draw.js";
import { validate } from "./schema.js";

export const name = "PhotoKenBurns";

/** Full-bleed photo with a slow Ken Burns move and a dark gradient for legible text. */
export function draw(stage, rawProps, t = 0, duration = 6) {
  const props = validate(rawProps);
  const { MO } = assertLibs();
  const { ctx, W, H, safe } = stage;
  const d = Math.max(1, duration);

  if (props.image) {
    const cam = {
      kind: "kenburns",
      from: [-0.02, -0.015, 1.04],
      to: [0.02, 0.015, 1.1],
      dur: d,
      ease: (x) => x * x * (3 - 2 * x),
    };
    ctx.save();
    withCameraTransform(ctx, cameraTransform(t, W, H, cam), W, H, () => {
      drawPhotoCover(ctx, props.image, { x: -W * 0.025, y: -H * 0.025, w: W * 1.05, h: H * 1.05 }, {
        focusX: props.focusX,
        focusY: props.focusY,
      });
    });
    ctx.restore();
  } else {
    drawBackdrop(stage, { bg: props.bg, accent: props.accent, variant: "neon" });
  }

  const overlay = ctx.createLinearGradient(0, H * 0.42, 0, H);
  overlay.addColorStop(0, "rgba(0,0,0,0)");
  overlay.addColorStop(1, "rgba(0,0,0,0.82)");
  ctx.save();
  ctx.fillStyle = overlay;
  ctx.fillRect(0, H * 0.42, W, H * 0.58);
  ctx.restore();

  const enter = MO.expoOut(MO.seg(t, 0.3, 1.0));
  const lift = (1 - enter) * 34;
  if (props.title) {
    stage.drawText(props.title, safe.x + safe.w / 2, safe.y + safe.h - (stage.isPortrait ? 148 : 104) + lift, {
      size: stage.isPortrait ? 62 : 54,
      weight: 900,
      color: "#FFFFFF",
      align: "center",
      baseline: "middle",
      maxWidth: safe.w * 0.9,
      alpha: enter,
      role: "title",
      shadowBlur: 20,
      shadowColor: "rgba(0,0,0,0.6)",
    });
  }
  if (props.subtitle) {
    stage.drawText(props.subtitle, safe.x + safe.w / 2, safe.y + safe.h - (stage.isPortrait ? 82 : 56) + lift, {
      size: stage.isPortrait ? 30 : 27,
      weight: 600,
      color: "rgba(255,255,255,0.8)",
      align: "center",
      baseline: "middle",
      maxWidth: safe.w * 0.86,
      alpha: enter,
      role: "subtitle",
    });
  }
}
