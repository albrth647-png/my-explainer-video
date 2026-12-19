import { requireColor, numberOr, oneOf } from "../_shared.js";

export const defaultProps = {
  words: ["Tu", "producto", "merece", "más"],
  highlight: 2,
  bg: "#0B1020",
  accent: "#FACC15",
  textColor: "#FFFFFF",
  align: "center",
  motion: "pop",
  image: null,
};

export function validate(props = {}) {
  const p = { ...defaultProps, ...props };
  const words = Array.isArray(p.words)
    ? p.words.map((word) => String(word)).filter((word) => word.trim())
    : defaultProps.words;
  if (!words.length) throw new Error("words must contain at least one word");
  const limitedWords = words.slice(0, 8);
  return {
    words: limitedWords,
    highlight: Math.round(numberOr(p.highlight, 0, 0, limitedWords.length - 1)),
    bg: requireColor(p.bg, "bg", defaultProps.bg),
    accent: requireColor(p.accent, "accent", defaultProps.accent),
    textColor: requireColor(p.textColor, "textColor", defaultProps.textColor),
    align: oneOf(p.align, ["center", "left"], "center", "align"),
    motion: oneOf(p.motion, ["pop", "slide", "fade"], "pop", "motion"),
    image: p.image || null,
  };
}
