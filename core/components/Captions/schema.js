import { requireColor, numberOr, oneOf } from "../_shared.js";

export const defaultProps = {
  lines: ["Texto de ejemplo", "Segunda línea"],
  highlight: 0,
  position: "bottom",
  bg: "#0B1020",
  accent: "#22D3EE",
  textColor: "#FFFFFF",
};

export function validate(props = {}) {
  const p = { ...defaultProps, ...props };
  const lines = Array.isArray(p.lines)
    ? p.lines.map((line) => String(line)).filter((line) => line.trim())
    : [];
  if (!lines.length) throw new Error("lines must contain at least one line");
  const limited = lines.slice(0, 2);
  return {
    lines: limited,
    highlight: Math.round(numberOr(p.highlight, 0, 0, limited.length - 1)),
    position: oneOf(p.position, ["bottom", "center"], "bottom", "position"),
    bg: requireColor(p.bg, "bg", defaultProps.bg),
    accent: requireColor(p.accent, "accent", defaultProps.accent),
    textColor: requireColor(p.textColor, "textColor", defaultProps.textColor),
  };
}
