import { requireColor, oneOf } from "../_shared.js";

export const defaultProps = {
  kind: "studio",
  bg: "#0B1020",
  accent: "#22D3EE",
};

export function validate(props = {}) {
  const p = { ...defaultProps, ...props };
  return {
    kind: oneOf(p.kind, ["studio", "light", "neon", "paper"], "studio", "kind"),
    bg: requireColor(p.bg, "bg", defaultProps.bg),
    accent: requireColor(p.accent, "accent", defaultProps.accent),
  };
}
