import { assertLibs, cameraTransform, withCameraTransform, drawPhotoCover } from "../../lib/adapters/explainer.js";
import { validate } from "./schema.js";

export const name = "SceneStage";

/**
 * Full-bleed precomposed scene (product cutout on a catalog background) with a
 * slow camera move and an optional title/subtitle/price overlay.
 * The scene image already contains the real product pixels; this component
 * only frames it and adds legible text.
 */
export function draw(stage, rawProps, t = 0, duration = 6) {
  const props = validate(rawProps);
  const { MO, SH } = assertLibs();
  const { ctx, W, H, safe } = stage;
  const d = Math.max(1, duration);

  // Fallback backdrop while the scene image loads.
  ctx.save();
  ctx.fillStyle = props.bg;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();

  const enter = MO.expoOut(MO.seg(t, 0.0, 0.65));
  const cam = props.motion === "kenburns"
    ? { kind: "kenburns", from: [0.025, -0.015, 1.0], to: [-0.025, 0.015, 1.10], dur: d, ease: (x) => x * x * (3 - 2 * x) }
    : props.motion === "zoom"
      ? { kind: "kenburns", from: [0, 0, 1.0], to: [0, 0, 1.14], dur: d, ease: (x) => x * x * (3 - 2 * x) }
      : props.motion === "breath"
        ? { kind: "breath", from: 1.0, to: 1.04 }
        : { kind: "static" };

  if (props.image) {
    ctx.save();
    ctx.globalAlpha *= Math.max(0, Math.min(1, enter));
    withCameraTransform(ctx, cameraTransform(t, W, H, cam), W, H, () => {
      drawPhotoCover(ctx, props.image, { x: 0, y: 0, w: W, h: H });
    });
    ctx.restore();
  }

  const hasTitle = Boolean(props.title);
  const hasBottom = Boolean(props.subtitle || props.price);

  // Scrims so text keeps a >= 4.5:1 contrast over light or busy backdrops.
  if (props.scrim && hasTitle) {
    ctx.save();
    const topEnd = safe.y + safe.h * 0.32;
    const top = ctx.createLinearGradient(0, 0, 0, topEnd);
    top.addColorStop(0, "rgba(3,6,12,0.82)");
    top.addColorStop(0.75, "rgba(3,6,12,0.58)");
    top.addColorStop(1, "rgba(3,6,12,0)");
    ctx.fillStyle = top;
    ctx.fillRect(0, 0, W, topEnd);
    ctx.restore();
  }
  if (props.scrim && hasBottom) {
    ctx.save();
    const bottomStart = safe.y + safe.h * 0.70;
    const bottom = ctx.createLinearGradient(0, bottomStart, 0, H);
    bottom.addColorStop(0, "rgba(3,6,12,0)");
    bottom.addColorStop(0.5, "rgba(3,6,12,0.55)");
    bottom.addColorStop(1, "rgba(3,6,12,0.82)");
    ctx.fillStyle = bottom;
    ctx.fillRect(0, bottomStart, W, H - bottomStart);
    ctx.restore();
  }

  const lift = (1 - enter) * 30;
  const titleSize = stage.isPortrait ? 58 : 52;
  const titleY = safe.y + (stage.isPortrait ? 84 : 68) + lift;
  if (hasTitle) {
    stage.drawText(props.title, safe.x + safe.w / 2, titleY, {
      size: titleSize,
      weight: 900,
      color: "#FFFFFF",
      align: "center",
      baseline: "middle",
      maxWidth: safe.w * 0.9,
      alpha: enter,
      role: "title",
      shadowBlur: 18,
      shadowColor: "rgba(0,0,0,0.55)",
    });
  }
  if (props.subtitle) {
    stage.drawText(props.subtitle, safe.x + safe.w / 2, titleY + titleSize * 0.82, {
      size: stage.isPortrait ? 36 : 32,
      weight: 600,
      color: "rgba(255,255,255,0.86)",
      align: "center",
      baseline: "middle",
      maxWidth: safe.w * 0.86,
      alpha: enter,
      role: "subtitle",
      shadowBlur: 14,
      shadowColor: "rgba(0,0,0,0.6)",
    });
  }
  if (props.price) {
    const priceEnter = MO.expoOut(MO.seg(t, 0.7, 1.3));
    const priceY = safe.y + safe.h - (stage.isPortrait ? 118 : 86) + (1 - priceEnter) * 24;
    stage.drawChip(props.price, safe.x + safe.w / 2, priceY, {
      size: stage.isPortrait ? 34 : 30,
      weight: 800,
      padX: 28,
      padY: 13,
      bg: props.accent,
      border: null,
      color: "#041018",
      align: "center",
      alpha: priceEnter,
    });
  }

  SH.vignette(ctx, W, H, 0.24);
  SH.grain(ctx, W, H, 0.03, 11);
}
