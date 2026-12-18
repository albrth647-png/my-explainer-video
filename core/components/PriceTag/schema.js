import { optionalString, requireColor, numberOr } from "../_shared.js";

export const defaultProps = {
  label: "Oferta especial",
  price: 199,
  compareAt: 299,
  currency: "$",
  note: "Envío gratis hoy",
  bg: "#0B1020",
  accent: "#FACC15",
};

export function validate(props = {}) {
  const p = { ...defaultProps, ...props };
  const price = numberOr(p.price, defaultProps.price, 0, 100000000);
  return {
    label: optionalString(p.label, "label"),
    price,
    compareAt: numberOr(p.compareAt, 0, 0, 100000000),
    currency: optionalString(p.currency, "currency") || "$",
    note: optionalString(p.note, "note"),
    bg: requireColor(p.bg, "bg", defaultProps.bg),
    accent: requireColor(p.accent, "accent", defaultProps.accent),
  };
}
