import { optionalString, requireColor } from "../_shared.js";

export const defaultProps = {
  brand: "ReelVidra",
  tagline: "Videos que venden",
  accent: "#22D3EE",
  bg: "#0B1020",
  logo: null,
};

export function validate(props = {}) {
  const p = { ...defaultProps, ...props };
  return {
    brand: optionalString(p.brand, "brand"),
    tagline: optionalString(p.tagline, "tagline"),
    accent: requireColor(p.accent, "accent", defaultProps.accent),
    bg: requireColor(p.bg, "bg", defaultProps.bg),
    logo: p.logo || null,
  };
}
