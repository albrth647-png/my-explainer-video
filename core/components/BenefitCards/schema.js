import { optionalString, requireColor } from "../_shared.js";

export const defaultProps = {
  title: "¿Por qué elegirlo?",
  benefits: ["Fácil de usar", "Resultados en minutos", "Calidad premium"],
  bg: "#0B1020",
  accent: "#22D3EE",
};

export function validate(props = {}) {
  const p = { ...defaultProps, ...props };
  const benefits = Array.isArray(p.benefits)
    ? p.benefits.map((item) => String(item)).filter((item) => item.trim())
    : [];
  if (!benefits.length) throw new Error("benefits must contain at least one item");
  return {
    title: optionalString(p.title, "title"),
    benefits: benefits.slice(0, 3),
    bg: requireColor(p.bg, "bg", defaultProps.bg),
    accent: requireColor(p.accent, "accent", defaultProps.accent),
  };
}
