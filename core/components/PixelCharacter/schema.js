export const defaultProps = {
  bg: "#0b1020",
  accent: "#22d3ee",
  title: "",
  price: "",
  cta: "",
};

export function validate(rawProps) {
  const p = rawProps || {};
  return {
    bg: typeof p.bg === "string" ? p.bg : defaultProps.bg,
    accent: typeof p.accent === "string" ? p.accent : defaultProps.accent,
    title: typeof p.title === "string" ? p.title : defaultProps.title,
    price: typeof p.price === "string" ? p.price : defaultProps.price,
    cta: typeof p.cta === "string" ? p.cta : defaultProps.cta,
  };
}