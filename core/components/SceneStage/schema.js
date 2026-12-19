import { optionalString, requireColor, oneOf } from "../_shared.js";

export const defaultProps = {
  image: null,
  title: "Producto",
  subtitle: "Beneficio principal",
  price: "",
  bg: "#0B1020",
  accent: "#22D3EE",
  motion: "kenburns",
  scrim: true,
};

export function validate(props = {}) {
  const p = { ...defaultProps, ...props };
  return {
    image: p.image || null,
    title: optionalString(p.title, "title"),
    subtitle: optionalString(p.subtitle, "subtitle"),
    price: optionalString(p.price, "price"),
    bg: requireColor(p.bg, "bg", defaultProps.bg),
    accent: requireColor(p.accent, "accent", defaultProps.accent),
    motion: oneOf(p.motion, ["kenburns", "zoom", "breath", "none"], "kenburns", "motion"),
    scrim: p.scrim !== false,
  };
}
