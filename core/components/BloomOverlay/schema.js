import { requireColor, numberOr, oneOf } from "../_shared.js";

export const defaultProps = {
  intensity: 0.55,
  radius: 18,
  threshold: 0.35,
  color: "#FFFFFF",
  mode: "lighter",
};

export function validate(props = {}) {
  const p = { ...defaultProps, ...props };
  return {
    intensity: numberOr(p.intensity, defaultProps.intensity, 0, 1),
    radius: numberOr(p.radius, defaultProps.radius, 0, 64),
    threshold: numberOr(p.threshold, defaultProps.threshold, 0, 1),
    color: requireColor(p.color, "color", defaultProps.color),
    mode: oneOf(p.mode, ["lighter", "screen"], "lighter", "mode"),
  };
}