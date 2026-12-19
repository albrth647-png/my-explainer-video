/**
 * reelvidra-render · core/product/templates/product-hero.js
 * Deterministic scene plan for the product-hero template.
 * Pure functions: same job -> same scenes and durations.
 */

export const templateName = "product-hero";

export function parsePriceValue(raw) {
  if (raw === null || raw === undefined || raw === "") return null;
  if (typeof raw === "number") return Number.isFinite(raw) && raw >= 0 ? raw : null;
  const text = String(raw).trim();
  let cleaned = text.replace(/[^\d.,]/g, "");
  if (!cleaned) return null;
  if (cleaned.includes(",") && !cleaned.includes(".")) {
    cleaned = /,\d{2}$/.test(cleaned) ? cleaned.replace(",", ".") : cleaned.replace(/,/g, "");
  } else {
    cleaned = cleaned.replace(/,/g, "");
  }
  const value = Number.parseFloat(cleaned);
  return Number.isFinite(value) && value >= 0 ? value : null;
}

function parseCurrency(raw) {
  const text = String(raw || "").trim();
  const match = text.match(/[^\d\s.,-]+/);
  if (!match) return "$";
  const sym = match[0];
  return sym.length > 1 ? `${sym} ` : sym;
}

function hookWords(product) {
  const source = (product.hook || product.title || "Producto").trim();
  const words = source.split(/\s+/).filter(Boolean);
  return (words.length ? words : ["Producto"]).slice(0, 5);
}

export function allocateDurations(specs, totalSeconds) {
  const totalWeight = specs.reduce((sum, s) => sum + s.weight, 0) || 1;
  const minMs = 900;
  const targetMs = Math.round(totalSeconds * 1000);
  let ms = specs.map((s) => Math.max(minMs, Math.round((s.weight / totalWeight) * targetMs)));
  let sum = ms.reduce((a, b) => a + b, 0);
  if (sum > targetMs) {
    // Scale down proportionally while keeping a small readable minimum.
    const factor = targetMs / sum;
    ms = ms.map((v) => Math.max(500, Math.floor(v * factor)));
    sum = ms.reduce((a, b) => a + b, 0);
  }
  let diff = targetMs - sum;
  if (diff !== 0) {
    // Put the rounding difference into the longest scene (deterministic index).
    let idx = 0;
    for (let i = 1; i < ms.length; i++) if (ms[i] > ms[idx]) idx = i;
    ms[idx] += diff;
  }
  return ms.map((v) => v / 1000);
}

/**
 * Build the scene list for a validated job.
 * @param {object} job normalized job
 * @returns {Array<{id:string, component:string, props:object, duration:number, start:number, end:number}>}
 */
export function buildProductHeroScenes(job) {
  const { product, palette } = job;
  const priceValue = parsePriceValue(product.price);
  const compareValue = parsePriceValue(product.compareAt);
  const currency = parseCurrency(product.price);
  const firstPhoto = job.photos.length > 1 ? "photo-2" : "photo-1";

  const specs = [];
  const words = hookWords(product);
  specs.push({
    id: "hook",
    component: "KineticHook",
    weight: 0.95,
    props: {
      words,
      highlight: Math.min(1, Math.max(0, words.length - 1)),
      bg: palette.bg,
      accent: palette.accent,
      textColor: palette.text,
      align: "center",
      motion: "pop",
      imageKey: "photo-1",
    },
  });
  specs.push({
    id: "product",
    component: "ProductHero",
    weight: 1.55,
    props: {
      title: product.title,
      subtitle: product.brand || "Hecho para tu día a día",
      price: product.price || "",
      bg: palette.bg,
      accent: palette.accent,
      focusX: 0.5,
      focusY: 0.5,
      motion: "kenburns",
      showShadow: true,
      imageKey: "photo-1",
    },
  });
  specs.push({
    id: "benefits",
    component: "BenefitCards",
    weight: 1.3,
    props: {
      title: product.benefitTitle,
      benefits: product.benefits,
      bg: palette.bg,
      accent: palette.accent,
    },
  });
  specs.push({
    id: "feature",
    component: "FeatureCallout",
    weight: 1.15,
    props: {
      title: product.featureTitle,
      detail: product.featureDetail,
      bg: palette.bg,
      accent: palette.accent,
      focusX: 0.64,
      focusY: 0.36,
      zoom: 1.6,
      imageKey: firstPhoto,
    },
  });
  if (product.rating !== null) {
    specs.push({
      id: "rating",
      component: "StarRating",
      weight: 0.9,
      props: {
        title: product.title,
        rating: product.rating,
        reviews: product.reviews || "Reseñas verificadas",
        bg: palette.bg,
        accent: palette.accent,
      },
    });
  }
  if (priceValue !== null) {
    specs.push({
      id: "price",
      component: "PriceTag",
      weight: 0.95,
      props: {
        label: "Oferta especial",
        price: priceValue,
        compareAt: compareValue !== null && compareValue > priceValue ? compareValue : 0,
        currency,
        note: "Envío gratis hoy",
        bg: palette.bg,
        accent: palette.accent,
      },
    });
  }
  specs.push({
    id: "cta",
    component: "EndCardCTA",
    weight: 1.2,
    props: {
      title: product.title,
      price: product.price || "",
      compareAt: compareValue !== null && compareValue > priceValue ? product.compareAt : "",
      cta: product.cta,
      bg: palette.bg,
      accent: palette.accent,
      icon: "cart",
      showRating: true,
    },
  });
  const brandName = job.brand || product.brand;
  if (brandName || job.logo) {
    specs.push({
      id: "brand",
      component: "LogoReveal",
      weight: 0.75,
      props: {
        brand: brandName || "ReelVidra",
        tagline: "",
        bg: palette.bg,
        accent: palette.accent,
        imageKey: job.logo ? "logo" : null,
      },
    });
  }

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

export function getSceneAt(scenes, t) {
  const time = Math.max(0, Math.min(Number(t) || 0, scenes.length ? scenes[scenes.length - 1].end : 0));
  for (let i = 0; i < scenes.length; i++) {
    if (time < scenes[i].end || i === scenes.length - 1) {
      return { scene: scenes[i], index: i, localTime: Math.max(0, time - scenes[i].start) };
    }
  }
  return { scene: scenes[0], index: 0, localTime: 0 };
}
