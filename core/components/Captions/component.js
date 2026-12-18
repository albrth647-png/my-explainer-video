import { assertLibs } from "../../lib/adapters/explainer.js";
import { validate } from "./schema.js";

export const name = "Captions";

/** Burned-in caption panel with one highlighted line. Overlay ready. */
export function draw(stage, rawProps, t = 0, duration = 6) {
  const props = validate(rawProps);
  const { MO, SH } = assertLibs();
  const { ctx, safe } = stage;

  const enter = MO.expoOut(MO.seg(t, 0.1, 0.65));
  const lift = (1 - enter) * 26;
  const panelW = safe.w * 0.88;
  const panelH = stage.isPortrait ? 176 : 148;
  const panelX = safe.x + (safe.w - panelW) / 2;
  const panelY = props.position === "center"
    ? safe.y + safe.h * 0.5 - panelH / 2
    : safe.y + safe.h - panelH - (stage.isPortrait ? 54 : 34);

  ctx.save();
  ctx.globalAlpha *= enter;
  ctx.translate(0, lift);
  SH.card(ctx, { x: panelX, y: panelY, w: panelW, h: panelH }, {
    radius: 24,
    fill: "rgba(3,5,10,0.78)",
    stroke: "rgba(255,255,255,0.14)",
    width: 1.5,
    shadow: "rgba(0,0,0,0.4)",
    shadowBlur: 28,
    shadowY: 8,
  });

  const lineH = panelH / (props.lines.length + 0.6);
  for (let i = 0; i < props.lines.length; i++) {
    const y = panelY + lineH * (i + 0.62);
    stage.drawText(props.lines[i], panelX + panelW / 2, y, {
      size: stage.isPortrait ? 36 : 30,
      weight: 800,
      color: i === props.highlight ? props.accent : props.textColor,
      align: "center",
      baseline: "middle",
      maxWidth: panelW - 48,
      alpha: 1,
      role: "caption",
    });
  }
  ctx.restore();
}
