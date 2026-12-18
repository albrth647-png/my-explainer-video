import { assertLibs } from "../../lib/adapters/explainer.js";
import { drawBackdrop } from "../_draw.js";
import { validate } from "./schema.js";

export const name = "Backgrounds";

/** Background plates: studio, light, neon or paper. */
export function draw(stage, rawProps, t = 0, duration = 6) {
  const props = validate(rawProps);
  const { SH } = assertLibs();
  const { ctx, W, H } = stage;

  if (props.kind === "paper") {
    drawBackdrop(stage, { bg: props.bg, accent: props.accent, variant: "paper", dots: false });
    return;
  }

  drawBackdrop(stage, {
    bg: props.bg,
    accent: props.accent,
    variant: props.kind === "neon" ? "neon" : "glow",
  });

  if (props.kind === "studio") {
    ctx.save();
    const floor = ctx.createLinearGradient(0, H * 0.62, 0, H);
    floor.addColorStop(0, "rgba(255,255,255,0)");
    floor.addColorStop(1, "rgba(255,255,255,0.06)");
    ctx.fillStyle = floor;
    ctx.fillRect(0, H * 0.62, W, H * 0.38);
    ctx.restore();
  } else if (props.kind === "light") {
    const sweep = 0.5 + 0.18 * Math.sin(t * 0.7);
    SH.glow(ctx, W * sweep, H * 0.26, Math.max(W, H) * 0.5, "#FFFFFF", 0.1);
  }
}
