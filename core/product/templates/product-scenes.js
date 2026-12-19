/**
 * reelvidra-render · core/product/templates/product-scenes.js
 * Camino A scene plan: 5 scenes from one photo, built on precomposed scene
 * images (real product cutout over catalog backgrounds).
 * Pure functions: same job -> same scenes and durations.
 */

import { allocateDurations, getSceneAt } from "./product-hero.js";

export const sceneTemplateName = "product-scenes";

/**
 * Build the scene list for the photo-scenes plan.
 * @param {object} job normalized job
 * @returns {Array<{id:string, component:string, props:object, duration:number, start:number, end:number}>}
 */
export function buildProductScenes(job) {
  const { product, palette } = job;
  const benefits = product.benefits || [];

  const specs = [
    {
      id: "hero",
      component: "SceneStage",
      weight: 1.25,
      props: {
        title: product.title,
        subtitle: product.brand || "Hecho para tu día a día",
        price: "",
        bg: palette.bg,
        accent: palette.accent,
        motion: "kenburns",
        scrim: true,
        imageKey: "scene:hero",
      },
    },
    {
      id: "zoom",
      component: "SceneStage",
      weight: 1.0,
      props: {
        title: "",
        subtitle: "",
        price: "",
        bg: palette.bg,
        accent: palette.accent,
        motion: "zoom",
        scrim: false,
        imageKey: "scene:zoom",
      },
    },
    {
      id: "lifestyle",
      component: "SceneStage",
      weight: 1.2,
      props: {
        title: product.benefitTitle,
        subtitle: benefits[0] || "",
        price: "",
        bg: palette.bg,
        accent: palette.accent,
        motion: "breath",
        scrim: true,
        imageKey: "scene:lifestyle",
      },
    },
    {
      id: "detail",
      component: "FeatureCallout",
      weight: 1.15,
      props: {
        title: product.featureTitle,
        detail: product.featureDetail,
        bg: palette.bg,
        accent: palette.accent,
        focusX: 0.5,
        focusY: 0.55,
        zoom: 1.45,
        imageKey: "scene:detail",
      },
    },
    {
      id: "cta",
      component: "EndCardCTA",
      weight: 1.2,
      props: {
        title: product.title,
        price: product.price || "",
        compareAt: product.compareAt && product.price ? product.compareAt : "",
        cta: product.cta,
        bg: palette.bg,
        accent: palette.accent,
        icon: "cart",
        showRating: true,
      },
    },
  ];

  const durations = allocateDurations(specs, job.duration);
  let cursor = 0;
  return specs.map((spec, i) => {
    const duration = durations[i];
    const scene = {
      id: spec.id,
      component: spec.component,
      props: spec.props,
      duration,
      start: cursor,
      end: cursor + duration,
    };
    cursor += duration;
    return scene;
  });
}

export { getSceneAt };
