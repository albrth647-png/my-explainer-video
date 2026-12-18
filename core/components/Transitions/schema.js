import { requireColor, numberOr, oneOf } from "../_shared.js";

export const defaultProps = {
  kind: "wipe",
  direction: "left",
  color: "#0B1020",
  accent: "#22D3EE",
  transition: 0.6,
};

export function validate(props = {}) {
  const p = { ...defaultProps, ...props };
  return {
    kind: oneOf(p.kind, ["fade", "dip", "slide", "push", "rise", "zoom", "wipe"], "wipe", "kind"),
    direction: oneOf(p.direction, ["left", "right", "up", "down"], "left", "direction"),
    color: requireColor(p.color, "color", defaultProps.color),
    accent: requireColor(p.accent, "accent", defaultProps.accent),
    transition: numberOr(p.transition, 0.6, 0.1, 3),
  };
}
