import { requireString, optionalString, requireColor, numberOr, oneOf } from "../_shared.js";

export const defaultProps = {
  title: "Nombre del producto",
  subtitle: "Beneficio principal",
  price: "",
  bg: "#0B1020",
  accent: "#22D3EE",
  focusX: 0.5,
  focusY: 0.5,
  motion: "kenburns",
  showShadow: true,
  image: null,
};

export function validate(props = {}) {
  const p = { ...defaultProps, ...props };
  return {
    title: requireString(optionalString(p.title, "title"), "title", { allowEmpty: true }),
    subtitle: optionalString(p.subtitle, "subtitle"),
    price: optionalString(p.price, "price"),
    bg: requireColor(p.bg, "bg", defaultProps.bg),
    accent: requireColor(p.accent, "accent", defaultProps.accent),
    focusX: numberOr(p.focusX, 0.5, 0, 1),
    focusY: numberOr(p.focusY, 0.5, 0, 1),
    motion: oneOf(p.motion, ["kenburns", "breath", "none"], "kenburns", "motion"),
    showShadow: p.showShadow !== false,
    image: p.image || null,
  };
}
