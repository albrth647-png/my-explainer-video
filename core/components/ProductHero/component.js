import { assertLibs, cameraTransform, withCameraTransform, drawPhotoContain, drawPhotoCover, drawGroundShadow } from "../../lib/adapters/explainer.js";
import { validate } from "./schema.js";

export const name = "ProductHero";

/**
 * Product hero shot: studio background, product photo/cutout, light focus,
 * ground shadow and a slow camera move inside the safe area.
 */
export function draw(stage, rawProps, t = 0, duration = 6) {
  const props = validate(rawProps);
  const { MO, SH } = assertLibs();
  const { ctx, W, H, safe } = stage;
  const d = Math.max(1, duration);

  // Studio backdrop
  const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, props.bg);
  bgGrad.addColorStop(0.62, props.bg);
  bgGrad.addColorStop(1, "#03050A");
  ctx.save();
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
  SH.dots(ctx, W, H, { step: 46, r: 1.2, color: "rgba(255,255,255,0.07)" });

  // Parallax depth layer: blurred product photo behind the hero (only when a photo exists).
  if (props.image) {
    ctx.save();
    ctx.globalAlpha = 0.28;
    ctx.filter = "blur(22px) brightness(0.7)";
    drawPhotoCover(ctx, props.image, { x: -W * 0.08, y: -H * 0.08, w: W * 1.16, h: H * 1.16 }, { focusX: props.focusX, focusY: props.focusY });
    ctx.filter = "none";
    ctx.restore();
    ctx.save();
    ctx.fillStyle = "rgba(3,5,10,0.55)";
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  SH.glow(ctx, W * 0.5, H * 0.42, Math.max(W, H) * 0.52, props.accent, 0.22);

  // Gentle whole-scene breath so the hero never freezes during long takes.
  const bgBreath = 1 + 0.008 * Math.sin(t * 1.5);
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.scale(bgBreath, bgBreath);
  ctx.translate(-W / 2, -H / 2);

  const enter = MO.expoOut(MO.seg(t, 0.15, 1.05));
  const lift = (1 - enter) * 44;

  // Photo frame inside the network safe box
  const photoBox = stage.isPortrait
    ? { x: safe.x + safe.w * 0.08, y: safe.y + safe.h * 0.18, w: safe.w * 0.84, h: safe.h * 0.46 }
    : { x: safe.x + safe.w * 0.2, y: safe.y + safe.h * 0.2, w: safe.w * 0.6, h: safe.h * 0.56 };

  const cam = props.motion === "kenburns"
    ? { kind: "kenburns", from: [0.03, -0.02, 1.0], to: [-0.03, 0.02, 1.12], dur: d, ease: (x) => x * x * (3 - 2 * x) }
    : props.motion === "breath"
      ? { kind: "breath", from: 1.0, to: 1.035 }
      : { kind: "static" };

  const floatY = Math.sin(t * 2) * 6;
  ctx.save();
  ctx.globalAlpha *= enter;
  withCameraTransform(ctx, cameraTransform(t, W, H, cam), W, H, () => {
    ctx.translate(0, floatY);
    // Rim light: soft blurred halo behind the product to separate it from the background.
    SH.glow(ctx, photoBox.x + photoBox.w * 0.5, photoBox.y + photoBox.h * 0.48, photoBox.w * 0.78, props.accent, 0.12);
    // Soft studio spotlight behind the product
    SH.glow(ctx, photoBox.x + photoBox.w * 0.5, photoBox.y + photoBox.h * 0.48, photoBox.w * 0.62, props.accent, 0.16 + 0.06 * Math.sin(t * 1.7));

    if (props.showShadow) {
      drawGroundShadow(ctx, photoBox.x + photoBox.w * 0.5, photoBox.y + photoBox.h * 0.94, photoBox.w * 0.34, photoBox.h * 0.06, { alpha: 0.42 });
    }

    const photoScale = 0.82 + 0.18 * enter;
    ctx.save();
    ctx.translate(photoBox.x + photoBox.w / 2, photoBox.y + photoBox.h / 2);
    ctx.scale(photoScale, photoScale);
    ctx.translate(-(photoBox.x + photoBox.w / 2), -(photoBox.y + photoBox.h / 2));
    if (props.image) {
      drawPhotoContain(ctx, props.image, photoBox, { focusX: props.focusX, focusY: props.focusY });
    } else {
      // Placeholder used by previews and unit checks.
      SH.card(ctx, photoBox, {
        radius: Math.min(photoBox.w, photoBox.h) * 0.08,
        fill: "rgba(255,255,255,0.06)",
        stroke: "rgba(255,255,255,0.18)",
        width: 2,
      });
      stage.drawText("FOTO DEL PRODUCTO", photoBox.x + photoBox.w / 2, photoBox.y + photoBox.h / 2, {
        size: stage.isPortrait ? 30 : 26,
        weight: 800,
        color: "rgba(255,255,255,0.55)",
        align: "center",
        baseline: "middle",
        maxWidth: photoBox.w * 0.8,
        role: "label",
      });
    }
    ctx.restore();
  });
  ctx.restore();

  // Repeating light sweep across the product area (every 3s) for a pro look.
  const sweepCycle = (t % 3) / 3;
  const sweep = sweepCycle < 0.45 ? sweepCycle / 0.45 : 0;
  if (sweep > 0 && sweep < 1) {
    const sweepX = photoBox.x - photoBox.w * 0.5 + (photoBox.w * 2) * sweep;
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const g = ctx.createLinearGradient(sweepX - 120, 0, sweepX + 120, 0);
    g.addColorStop(0, "rgba(255,255,255,0)");
    g.addColorStop(0.5, "rgba(255,255,255,0.16)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(photoBox.x, photoBox.y, photoBox.w, photoBox.h);
    ctx.restore();
  }

  // Title and subtitle
  const titleSize = stage.isPortrait ? 58 : 52;
  const titleY = safe.y + (stage.isPortrait ? 84 : 68) + lift;
  if (props.title) {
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
      color: "rgba(255,255,255,0.78)",
      align: "center",
      baseline: "middle",
      maxWidth: safe.w * 0.86,
      alpha: enter,
      role: "subtitle",
    });
  }

  // Price chip near the bottom of the safe area
  if (props.price) {
    const priceEnter = MO.expoOut(MO.seg(t, 0.75, 1.35));
    const priceY = safe.y + safe.h - (stage.isPortrait ? 178 : 146) + (1 - priceEnter) * 26;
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

  ctx.restore();
  SH.vignette(ctx, W, H, 0.32);
  SH.grain(ctx, W, H, 0.035, 7);
}
