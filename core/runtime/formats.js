/**
 * reelvidra-render · core/runtime/formats.js
 * Format and platform presets for TikTok, Facebook and YouTube.
 * Safe areas are expressed as margins in pixels over the full-resolution frame.
 * They are conservative defaults: TikTok has no official organic-post margins,
 * Facebook/Reels use Meta's ad guidance (top 14%, bottom 35%, sides 6%),
 * YouTube Shorts uses Google's vertical ad safe zone.
 */

export const ASPECT_PRESETS = {
  "16:9": {
    width: 1920,
    height: 1080,
    safeLeft: 96,
    safeRight: 96,
    safeTop: 72,
    safeBottom: 120,
    isPortrait: false,
  },
  "9:16": {
    width: 1080,
    height: 1920,
    safeLeft: 72,
    safeRight: 140,
    safeTop: 140,
    safeBottom: 480,
    isPortrait: true,
  },
  "4:5": {
    width: 1080,
    height: 1350,
    safeLeft: 54,
    safeRight: 54,
    safeTop: 100,
    safeBottom: 180,
    isPortrait: true,
  },
  "1:1": {
    width: 1080,
    height: 1080,
    safeLeft: 54,
    safeRight: 54,
    safeTop: 90,
    safeBottom: 150,
    isPortrait: false,
  },
};

export const PLATFORM_PRESETS = {
  tiktok: {
    label: "TikTok",
    formats: {
      "9:16": { safeLeft: 72, safeRight: 140, safeTop: 140, safeBottom: 480 },
    },
    duration: { min: 15, max: 60 },
  },
  facebook: {
    label: "Facebook / Reels",
    formats: {
      "9:16": { safeLeft: 65, safeRight: 65, safeTop: 269, safeBottom: 672 },
      "4:5": { safeLeft: 54, safeRight: 54, safeTop: 100, safeBottom: 180 },
      "1:1": { safeLeft: 54, safeRight: 54, safeTop: 90, safeBottom: 150 },
    },
    duration: { min: 15, max: 90 },
  },
  youtube: {
    label: "YouTube / Shorts",
    formats: {
      "9:16": { safeLeft: 48, safeRight: 192, safeTop: 288, safeBottom: 672 },
      "16:9": { safeLeft: 96, safeRight: 96, safeTop: 72, safeBottom: 120 },
    },
    duration: { min: 15, max: 180 },
  },
};

const ASPECT_ALIASES = {
  "9:16": "9:16",
  "9x16": "9:16",
  portrait: "9:16",
  vertical: "9:16",
  shorts: "9:16",
  reels: "9:16",
  "4:5": "4:5",
  "4x5": "4:5",
  feed: "4:5",
  "1:1": "1:1",
  "1x1": "1:1",
  square: "1:1",
  "16:9": "16:9",
  "16x9": "16:9",
  landscape: "16:9",
  horizontal: "16:9",
};

const PLATFORM_ALIASES = {
  tiktok: "tiktok",
  tt: "tiktok",
  facebook: "facebook",
  fb: "facebook",
  meta: "facebook",
  reels: "facebook",
  instagram: "facebook",
  ig: "facebook",
  youtube: "youtube",
  yt: "youtube",
  shorts: "youtube",
};

export function normalizeAspect(raw) {
  if (!raw) return "9:16";
  const v = String(raw).toLowerCase().replace(/\s+/g, "").replace("x", ":");
  if (ASPECT_ALIASES[v]) return ASPECT_ALIASES[v];
  return "16:9";
}

export function parseAspectParam(raw) {
  if (!raw) return "16:9";
  const v = String(raw).toLowerCase().replace(/\s+/g, "").replace("x", ":");
  if (ASPECT_ALIASES[v]) return ASPECT_ALIASES[v];
  if (v === "portrait" || v === "vertical" || v === "shorts" || v === "reels") return "9:16";
  return "16:9";
}

export function normalizePlatform(raw) {
  const v = String(raw || "").trim().toLowerCase();
  return PLATFORM_ALIASES[v] || "";
}

export function isFormatSupported(platform, aspect) {
  const plat = normalizePlatform(platform);
  if (!plat) return true;
  const key = normalizeAspect(aspect);
  return Boolean(PLATFORM_PRESETS[plat]?.formats?.[key]);
}

export function getDurationLimits(platform) {
  const plat = normalizePlatform(platform);
  if (plat && PLATFORM_PRESETS[plat]) return { ...PLATFORM_PRESETS[plat].duration };
  return { min: 15, max: 60 };
}

export function resolveFormatBox(aspect, platform = "") {
  const key = normalizeAspect(aspect);
  const preset = ASPECT_PRESETS[key] || ASPECT_PRESETS["9:16"];
  const plat = normalizePlatform(platform);
  const zone = plat ? PLATFORM_PRESETS[plat]?.formats?.[key] : null;
  const left = zone?.safeLeft ?? preset.safeLeft;
  const rightMargin = zone?.safeRight ?? preset.safeRight;
  const top = zone?.safeTop ?? preset.safeTop;
  const bottomMargin = zone?.safeBottom ?? preset.safeBottom;

  return {
    aspect: key,
    platform: plat || null,
    width: preset.width,
    height: preset.height,
    isPortrait: preset.isPortrait,
    margins: { left, right: rightMargin, top, bottom: bottomMargin },
    safe: {
      x: left,
      y: top,
      w: preset.width - left - rightMargin,
      h: preset.height - top - bottomMargin,
      left,
      right: preset.width - rightMargin,
      top,
      bottom: preset.height - bottomMargin,
    },
  };
}
