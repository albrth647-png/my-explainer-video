import { optionalString, requireColor } from "../_shared.js";

export const defaultProps = {
  beforeImage: null,
  afterImage: null,
  title: "Antes y después",
  beforeLabel: "Antes",
  afterLabel: "Después",
  bg: "#0B1020",
  accent: "#22D3EE",
};

export function validate(props = {}) {
  const p = { ...defaultProps, ...props };
  return {
    beforeImage: p.beforeImage || null,
    afterImage: p.afterImage || null,
    title: optionalString(p.title, "title"),
    beforeLabel: optionalString(p.beforeLabel, "beforeLabel"),
    afterLabel: optionalString(p.afterLabel, "afterLabel"),
    bg: requireColor(p.bg, "bg", defaultProps.bg),
    accent: requireColor(p.accent, "accent", defaultProps.accent),
  };
}
