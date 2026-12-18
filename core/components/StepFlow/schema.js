import { optionalString, requireColor } from "../_shared.js";

export const defaultProps = {
  title: "Cómo funciona",
  steps: ["Elige tu producto", "Sube una foto", "Recibe tu video"],
  bg: "#0B1020",
  accent: "#22D3EE",
};

export function validate(props = {}) {
  const p = { ...defaultProps, ...props };
  const steps = Array.isArray(p.steps)
    ? p.steps.map((item) => String(item)).filter((item) => item.trim())
    : [];
  if (!steps.length) throw new Error("steps must contain at least one item");
  return {
    title: optionalString(p.title, "title"),
    steps: steps.slice(0, 4),
    bg: requireColor(p.bg, "bg", defaultProps.bg),
    accent: requireColor(p.accent, "accent", defaultProps.accent),
  };
}
