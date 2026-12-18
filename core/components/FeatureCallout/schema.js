import { optionalString, requireColor, numberOr } from "../_shared.js";

export const defaultProps = {
  image: null,
  title: "Detalle que marca la diferencia",
  detail: "Acabado resistente y fácil de limpiar.",
  bg: "#0B1020",
  accent: "#22D3EE",
  focusX: 0.64,
  focusY: 0.4,
  zoom: 1.6,
};

export function validate(props = {}) {
  const p = { ...defaultProps, ...props };
  return {
    image: p.image || null,
    title: optionalString(p.title, "title"),
    detail: optionalString(p.detail, "detail"),
    bg: requireColor(p.bg, "bg", defaultProps.bg),
    accent: requireColor(p.accent, "accent", defaultProps.accent),
    focusX: numberOr(p.focusX, 0.64, 0, 1),
    focusY: numberOr(p.focusY, 0.4, 0, 1),
    zoom: numberOr(p.zoom, 1.6, 1, 3),
  };
}
