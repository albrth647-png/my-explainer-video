import { ExplainerStage } from "../runtime/stage.js";
import { registry } from "./_registry.js";

/**
 * Mount a single component on a 9:16 stage for local visual preview.
 * Usage: preview.html?component=ProductHero
 */
export async function mountPreview(componentName) {
  const name = componentName || new URLSearchParams(location.search).get("component") || "ProductHero";
  const entry = registry[name];
  if (!entry) throw new Error(`Unknown component: ${name}`);

  const stage = new ExplainerStage({
    aspect: "9:16",
    platform: "tiktok",
    duration: 6,
    hud: "0",
  });
  document.title = `${name} · preview`;

  const image = new Image();
  image.src = new URL("./assets/product-placeholder.svg", import.meta.url).href;
  await new Promise((resolve) => {
    image.onload = resolve;
    image.onerror = resolve;
  });

  const props = entry.validate({ ...entry.defaultProps, image });
  stage.start((t) => entry.draw(stage, props, t, stage.meta.duration));
}
