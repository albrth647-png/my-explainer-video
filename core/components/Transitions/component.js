import { assertLibs } from "../../lib/adapters/explainer.js";
import { validate } from "./schema.js";

export const name = "Transitions";

/** Full-frame transition overlay. It covers the frame at t=0 and clears by `transition` seconds. */
export function draw(stage, rawProps, t = 0, duration = 6) {
  const props = validate(rawProps);
  const { MO } = assertLibs();
  const { ctx, W, H } = stage;
  const p = MO.seg(t, 0, Math.min(props.transition, Math.max(0.1, duration)));
  if (p >= 1) return;

  ctx.save();
  ctx.fillStyle = props.color;

  if (props.kind === "fade") {
    ctx.globalAlpha = 1 - p;
    ctx.fillRect(0, 0, W, H);
  } else if (props.kind === "dip") {
    ctx.globalAlpha = Math.sin(p * Math.PI);
    ctx.fillRect(0, 0, W, H);
  } else if (props.kind === "rise") {
    const covered = props.direction === "down" ? p : 1 - p;
    const y = props.direction === "down" ? 0 : H * (1 - covered);
    ctx.fillRect(0, y, W, H * covered);
  } else if (props.kind === "slide" || props.kind === "push") {
    const covered = 1 - p;
    if (props.direction === "up") ctx.fillRect(0, H * p, W, H * covered);
    else if (props.direction === "down") ctx.fillRect(0, -H * p, W, H * covered);
    else if (props.direction === "right") ctx.fillRect(-W * p, 0, W * covered, H);
    else ctx.fillRect(W * p, 0, W * covered, H);
  } else if (props.kind === "zoom") {
    ctx.globalAlpha = 1 - p;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 0.7 * (1 - p);
    ctx.fillStyle = props.accent;
    const r = Math.max(W, H) * (0.1 + p * 0.7);
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, r, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // wipe: a panel retracts toward the chosen edge.
    const covered = 1 - p;
    if (props.direction === "up") ctx.fillRect(0, 0, W, H * covered);
    else if (props.direction === "down") ctx.fillRect(0, H * p, W, H * covered);
    else if (props.direction === "right") ctx.fillRect(W * p, 0, W * covered, H);
    else ctx.fillRect(0, 0, W * covered, H);
  }

  ctx.restore();
}
