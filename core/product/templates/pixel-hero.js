export const templateName = "pixel-hero";

export function buildPixelHeroScenes(job) {
  const { product, palette } = job;
  const scene = {
    id: "pixel",
    component: "PixelCharacter",
    props: {
      bg: palette?.bg || "#0b1020",
      accent: palette?.accent || "#22d3ee",
      title: product?.title || "",
      price: product?.price || "",
      cta: product?.cta || "",
    },
    duration: job.duration,
    start: 0,
    end: job.duration,
  };
  return [scene];
}

export function getSceneAt(scenes, t) {
  const time = Math.max(0, Math.min(Number(t) || 0, scenes.length ? scenes[scenes.length - 1].end : 0));
  const scene = scenes[0];
  return { scene, index: 0, localTime: time };
}