import { optionalString, requireColor, numberOr } from "../_shared.js";

export const defaultProps = {
  image: null,
  title: "Así se ve en casa",
  subtitle: "Foto real del producto",
  bg: "#0B1020",
  accent: "#22D3EE",
  focusX: 0.5,
  focusY: 0.5,
};

export function validate(props = {}) {
  const p = { ...defaultProps, ...props };
  return {
    image: p.image || null,
    title: optionalString(p.title, "title"),
    subtitle: optionalString(p.subtitle, "subtitle"),
    bg: requireColor(p.bg, "bg", defaultProps.bg),
    accent: requireColor(p.accent, "accent", defaultProps.accent),
    focusX: numberOr(p.focusX, 0.5, 0, 1),
    focusY: numberOr(p.focusY, 0.5, 0, 1),
  };
}
