import { optionalString, requireColor, oneOf } from "../_shared.js";

export const defaultProps = {
  label: "Nuevo",
  sublabel: "Edición limitada",
  icon: "bolt",
  bg: "#0B1020",
  accent: "#FACC15",
};

export function validate(props = {}) {
  const p = { ...defaultProps, ...props };
  return {
    label: optionalString(p.label, "label"),
    sublabel: optionalString(p.sublabel, "sublabel"),
    icon: oneOf(p.icon, ["bolt", "star", "fire", "gift", "check", "heart"], "bolt", "icon"),
    bg: requireColor(p.bg, "bg", defaultProps.bg),
    accent: requireColor(p.accent, "accent", defaultProps.accent),
  };
}
