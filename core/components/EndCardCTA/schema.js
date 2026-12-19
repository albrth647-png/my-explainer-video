import { requireString, optionalString, requireColor, oneOf } from "../_shared.js";

export const defaultProps = {
  title: "Pídelo hoy",
  price: "$199",
  compareAt: "",
  cta: "Compra ahora",
  bg: "#0B1020",
  accent: "#22D3EE",
  icon: "check",
  showRating: true,
};

export function validate(props = {}) {
  const p = { ...defaultProps, ...props };
  return {
    title: requireString(optionalString(p.title, "title"), "title", { allowEmpty: true }),
    price: optionalString(p.price, "price"),
    compareAt: optionalString(p.compareAt, "compareAt"),
    cta: requireString(optionalString(p.cta, "cta"), "cta", { allowEmpty: false }),
    bg: requireColor(p.bg, "bg", defaultProps.bg),
    accent: requireColor(p.accent, "accent", defaultProps.accent),
    icon: oneOf(p.icon, ["check", "cart", "bolt", "star", "gift"], "check", "icon"),
    showRating: p.showRating !== false,
  };
}
