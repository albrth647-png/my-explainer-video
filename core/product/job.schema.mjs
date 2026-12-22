/**
 * reelvidra-render · core/product/job.schema.mjs
 * Deterministic job contract for product videos. No external dependencies.
 * Validates all fields and rejects unknown keys (fail closed).
 */

export class JobValidationError extends Error {
  constructor(message, field = null) {
    super(field ? `${field}: ${message}` : message);
    this.name = "JobValidationError";
    this.field = field;
  }
}

const HEX = /^#[0-9a-fA-F]{6}$/;
const VIDEO_ID = /^[A-Za-z0-9_-]{1,80}$/;
const EDGE_VOICE = /^[A-Za-z]{2,3}-[A-Za-z]{2,}-[A-Za-z0-9]+Neural$/;
const SFX_NAMES = new Set([
  "whoosh", "pop", "click", "ui_click", "keystroke", "typewriter", "marker", "highlighter",
  "riser", "sub_drop", "impact", "stomp", "chime", "radar_ping", "paper_flip", "paper",
  "data_tick", "glitch", "shutter", "stamp",
]);
const MUSIC_NAMES = new Set([
  "editorial_pulse", "minimal_pad", "cyber_grid", "docu_drone", "bento_warm", "finance_drive", "none",
]);
const TOP_KEYS = new Set([
  "video_id", "template", "product", "photos", "logo", "palette", "voice", "lang", "script",
  "duration", "fps", "size", "music", "platform", "aspect", "events", "brand", "captions",
  "sceneStyle", "background",
]);
const PRODUCT_KEYS = new Set([
  "title", "price", "compareAt", "benefits", "cta", "hook", "rating", "reviews",
  "benefitTitle", "featureTitle", "featureDetail", "brand",
]);
const PHOTO_KEYS = new Set(["path", "cutout"]);
const PALETTE_KEYS = new Set(["bg", "accent", "text"]);
const EVENT_KEYS = new Set(["t", "sfx", "gain", "pan"]);

function fail(message, field) {
  throw new JobValidationError(message, field);
}

function assertObject(value, field) {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail("must be an object", field);
}

function rejectUnknownKeys(obj, allowed, field) {
  const unknown = Object.keys(obj).filter((key) => !allowed.has(key));
  if (unknown.length) fail(`unknown keys: ${unknown.join(", ")}`, field);
}

function requireString(value, field, { min = 1, max = 2000 } = {}) {
  if (typeof value !== "string") fail("must be a string", field);
  const trimmed = value.trim();
  if (trimmed.length < min) fail(`must have at least ${min} character(s)`, field);
  if (trimmed.length > max) fail(`must have at most ${max} characters`, field);
  return trimmed;
}

function optionalString(value, field, { max = 2000 } = {}) {
  if (value === undefined || value === null) return "";
  return requireString(value, field, { min: 0, max }).trim();
}

function requireNumber(value, field, { min = -Infinity, max = Infinity, integer = false } = {}) {
  if (typeof value !== "number" || !Number.isFinite(value)) fail("must be a finite number", field);
  if (integer && !Number.isInteger(value)) fail("must be an integer", field);
  if (value < min || value > max) fail(`must be between ${min} and ${max}`, field);
  return value;
}

function requireHex(value, field, fallback) {
  const color = value === undefined || value === null ? fallback : String(value);
  if (!HEX.test(color)) fail("must be a #rrggbb color", field);
  return color.toLowerCase();
}

function validateAssetPath(value, field) {
  const p = requireString(value, field, { min: 1, max: 500 });
  if (p.includes("\0")) fail("contains an invalid character", field);
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(p)) {
    if (!p.startsWith("https://")) fail("only https URLs are allowed", field);
    return p;
  }
  if (p.startsWith("/") || p.startsWith("\\") || p.split(/[\\/]/).includes("..")) {
    fail("must be a relative path without ..", field);
  }
  return p.replace(/\\/g, "/");
}

function validateVoice(value) {
  if (value === undefined || value === null || value === "") return "es-MX-DaliaNeural";
  if (typeof value !== "string") fail("must be a string", "voice");
  const v = value.trim();
  const aliases = {
    es: "es-MX-DaliaNeural",
    "es-female": "es-MX-DaliaNeural",
    "es-male": "es-MX-JorgeNeural",
  };
  if (aliases[v]) return aliases[v];
  if (!EDGE_VOICE.test(v)) fail("must be an Edge TTS es-* preset or a valid Neural voice name", "voice");
  return v;
}

function validateLang(value) {
  if (value === undefined || value === null || value === "") return "es";
  if (typeof value !== "string") fail("must be a string", "lang");
  const v = value.trim();
  if (!/^[a-z]{2}(-[A-Z]{2})?$/.test(v)) fail("must look like es or es-MX", "lang");
  return v;
}

function validateProduct(raw) {
  assertObject(raw, "product");
  rejectUnknownKeys(raw, PRODUCT_KEYS, "product");
  const benefitsRaw = raw.benefits === undefined ? [] : raw.benefits;
  if (!Array.isArray(benefitsRaw)) fail("must be an array", "product.benefits");
  if (benefitsRaw.length < 1) fail("must contain at least one benefit", "product.benefits");
  if (benefitsRaw.length > 3) fail("must contain at most 3 benefits", "product.benefits");
  const benefits = benefitsRaw.map((item, i) => requireString(item, `product.benefits[${i}]`, { min: 1, max: 60 }));

  const product = {
    title: requireString(raw.title, "product.title", { min: 1, max: 80 }),
    price: optionalString(raw.price, "product.price", { max: 24 }),
    compareAt: optionalString(raw.compareAt, "product.compareAt", { max: 24 }),
    benefits,
    cta: requireString(raw.cta, "product.cta", { min: 1, max: 40 }),
    hook: optionalString(raw.hook, "product.hook", { max: 80 }),
    reviews: optionalString(raw.reviews, "product.reviews", { max: 80 }),
    benefitTitle: optionalString(raw.benefitTitle, "product.benefitTitle", { max: 60 }) || "¿Por qué elegirlo?",
    featureTitle: optionalString(raw.featureTitle, "product.featureTitle", { max: 60 }) || "Detalle que marca la diferencia",
    featureDetail: optionalString(raw.featureDetail, "product.featureDetail", { max: 100 }) || benefits[0],
    brand: optionalString(raw.brand, "product.brand", { max: 40 }),
  };
  if (raw.rating !== undefined && raw.rating !== null) {
    product.rating = requireNumber(raw.rating, "product.rating", { min: 0, max: 5 });
  } else {
    product.rating = null;
  }
  return product;
}

function validatePhotos(raw) {
  if (!Array.isArray(raw)) fail("must be an array", "photos");
  if (raw.length < 1) fail("must contain at least one photo", "photos");
  if (raw.length > 8) fail("must contain at most 8 photos", "photos");
  return raw.map((item, i) => {
    assertObject(item, `photos[${i}]`);
    rejectUnknownKeys(item, PHOTO_KEYS, `photos[${i}]`);
    if (item.cutout !== undefined && typeof item.cutout !== "boolean") {
      fail("must be a boolean", `photos[${i}].cutout`);
    }
    return {
      path: validateAssetPath(item.path, `photos[${i}].path`),
      cutout: item.cutout !== false,
    };
  });
}

function validatePalette(raw) {
  const defaults = { bg: "#0b1020", accent: "#22d3ee", text: "#ffffff" };
  if (raw === undefined || raw === null) return defaults;
  assertObject(raw, "palette");
  rejectUnknownKeys(raw, PALETTE_KEYS, "palette");
  return {
    bg: requireHex(raw.bg, "palette.bg", defaults.bg),
    accent: requireHex(raw.accent, "palette.accent", defaults.accent),
    text: requireHex(raw.text, "palette.text", defaults.text),
  };
}

function validateEvents(raw) {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw)) fail("must be an array", "events");
  if (raw.length > 20) fail("must contain at most 20 events", "events");
  return raw.map((ev, i) => {
    assertObject(ev, `events[${i}]`);
    rejectUnknownKeys(ev, EVENT_KEYS, `events[${i}]`);
    const sfx = requireString(ev.sfx, `events[${i}].sfx`, { min: 1, max: 30 });
    if (!SFX_NAMES.has(sfx)) fail(`unsupported sfx: ${sfx}`, `events[${i}].sfx`);
    const out = { t: requireNumber(ev.t, `events[${i}].t`, { min: 0, max: 180 }), sfx };
    if (ev.gain !== undefined) out.gain = requireNumber(ev.gain, `events[${i}].gain`, { min: 0, max: 2 });
    if (ev.pan !== undefined) out.pan = requireNumber(ev.pan, `events[${i}].pan`, { min: -1, max: 1 });
    return out;
  });
}

function validateCaptions(raw) {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw)) fail("must be an array", "captions");
  if (raw.length > 300) fail("must contain at most 300 cues", "captions");
  return raw.map((cue, i) => {
    assertObject(cue, `captions[${i}]`);
    return {
      start: requireNumber(cue.start, `captions[${i}].start`, { min: 0, max: 180 }),
      end: requireNumber(cue.end, `captions[${i}].end`, { min: 0, max: 180 }),
      text: requireString(cue.text, `captions[${i}].text`, { min: 1, max: 140 }),
    };
  });
}

/**
 * Validate and normalize a raw job object.
 * @param {unknown} raw
 * @returns {object} normalized job
 */
export function validateJob(raw) {
  assertObject(raw, "job");
  rejectUnknownKeys(raw, TOP_KEYS, "job");

  const videoId = requireString(raw.video_id, "video_id", { min: 1, max: 80 });
  if (!VIDEO_ID.test(videoId)) fail("only letters, numbers, _ and - are allowed", "video_id");

  const template = raw.template === undefined || raw.template === null ? "product-hero" : String(raw.template).trim();
  if (!["product-hero", "pixel-hero"].includes(template)) fail("unsupported template (use product-hero or pixel-hero)", "template");

  const duration = raw.duration === undefined || raw.duration === null
    ? 30
    : requireNumber(raw.duration, "duration", { min: 15, max: 600 });
  const fps = raw.fps === undefined || raw.fps === null
    ? 30
    : requireNumber(raw.fps, "fps", { min: 24, max: 60, integer: true });
  if (![24, 30, 60].includes(fps)) fail("must be 24, 30 or 60", "fps");

  const sizeRaw = raw.size === undefined || raw.size === null ? [1080, 1920] : raw.size;
  if (!Array.isArray(sizeRaw) || sizeRaw.length !== 2) fail("must be [1080, 1920]", "size");
  const size = sizeRaw.map((n, i) => requireNumber(n, `size[${i}]`, { min: 1, max: 4320, integer: true }));
  if (size[0] !== 1080 || size[1] !== 1920) fail("only [1080, 1920] is supported in Phase 4", "size");

  const platformRaw = raw.platform === undefined || raw.platform === null ? "tiktok" : String(raw.platform).trim().toLowerCase();
  if (!["tiktok", "facebook", "youtube"].includes(platformRaw)) fail("must be tiktok, facebook or youtube", "platform");
  const aspect = raw.aspect === undefined || raw.aspect === null ? "9:16" : String(raw.aspect).trim();
  if (aspect !== "9:16") fail("only 9:16 is supported in Phase 4", "aspect");

  const music = raw.music === undefined || raw.music === null ? "editorial_pulse" : String(raw.music).trim();
  if (!MUSIC_NAMES.has(music)) fail(`unsupported music: ${music}`, "music");

  const logo = raw.logo === undefined || raw.logo === null || raw.logo === ""
    ? null
    : validateAssetPath(raw.logo, "logo");

  const brand = optionalString(raw.brand, "brand", { max: 40 });

  const sceneStyleRaw = raw.sceneStyle === undefined || raw.sceneStyle === null
    ? "classic"
    : String(raw.sceneStyle).trim();
  if (!["classic", "photo-scenes"].includes(sceneStyleRaw)) {
    fail("must be classic or photo-scenes", "sceneStyle");
  }
  const backgroundRaw = raw.background === undefined || raw.background === null || raw.background === ""
    ? "auto"
    : String(raw.background).trim();
  if (!/^(auto|[a-z0-9-]{1,40})$/.test(backgroundRaw)) {
    fail("must be auto or a background id", "background");
  }

  return {
    video_id: videoId,
    template,
    product: validateProduct(raw.product),
    photos: validatePhotos(raw.photos),
    logo,
    palette: validatePalette(raw.palette),
    voice: validateVoice(raw.voice),
    lang: validateLang(raw.lang),
    script: requireString(raw.script, "script", { min: 1, max: 2000 }),
    duration,
    fps,
    size,
    music,
    platform: platformRaw,
    aspect,
    events: validateEvents(raw.events),
    brand,
    captions: validateCaptions(raw.captions),
    sceneStyle: sceneStyleRaw,
    background: backgroundRaw,
  };
}

/** Parse a job JSON string and validate it. */
export function parseJobJson(jsonText) {
  let parsed;
  try {
    parsed = JSON.parse(String(jsonText));
  } catch (err) {
    throw new JobValidationError(`invalid JSON: ${err.message}`);
  }
  return validateJob(parsed);
}

/** Return a concise, human-readable error line for CLI output. */
export function formatJobError(err) {
  if (err instanceof JobValidationError) return `Job validation failed: ${err.message}`;
  return String(err?.message || err);
}
