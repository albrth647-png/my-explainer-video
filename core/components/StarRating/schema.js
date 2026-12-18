import { optionalString, requireColor, numberOr } from "../_shared.js";

export const defaultProps = {
  title: "Miles de personas lo recomiendan",
  rating: 4.9,
  reviews: "2,300 reseñas verificadas",
  bg: "#0B1020",
  accent: "#FACC15",
};

export function validate(props = {}) {
  const p = { ...defaultProps, ...props };
  return {
    title: optionalString(p.title, "title"),
    rating: numberOr(p.rating, 4.9, 0, 5),
    reviews: optionalString(p.reviews, "reviews"),
    bg: requireColor(p.bg, "bg", defaultProps.bg),
    accent: requireColor(p.accent, "accent", defaultProps.accent),
  };
}
