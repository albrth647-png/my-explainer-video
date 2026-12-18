import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeAspect,
  normalizePlatform,
  resolveFormatBox,
  isFormatSupported,
  getDurationLimits,
  parseAspectParam,
} from "../runtime/formats.js";

test("normalizeAspect falls back for unknown values", () => {
  assert.equal(normalizeAspect("unknown"), "16:9");
  assert.equal(normalizeAspect(null), "9:16");
});

test("normalizeAspect maps aliases", () => {
  assert.equal(normalizeAspect("9:16"), "9:16");
  assert.equal(normalizeAspect("vertical"), "9:16");
  assert.equal(normalizeAspect("shorts"), "9:16");
  assert.equal(normalizeAspect("reels"), "9:16");
  assert.equal(normalizeAspect("4:5"), "4:5");
  assert.equal(normalizeAspect("feed"), "4:5");
  assert.equal(normalizeAspect("1:1"), "1:1");
  assert.equal(normalizeAspect("square"), "1:1");
  assert.equal(normalizeAspect("16:9"), "16:9");
  assert.equal(normalizeAspect("landscape"), "16:9");
  assert.equal(normalizeAspect(""), "9:16");
});

test("normalizePlatform returns empty for unknown values", () => {
  assert.equal(normalizePlatform(""), "");
  assert.equal(normalizePlatform("unknown-network"), "");
});

test("normalizePlatform maps aliases", () => {
  assert.equal(normalizePlatform("TikTok"), "tiktok");
  assert.equal(normalizePlatform("facebook"), "facebook");
  assert.equal(normalizePlatform("ig"), "facebook");
  assert.equal(normalizePlatform("youtube"), "youtube");
  assert.equal(normalizePlatform("shorts"), "youtube");
  assert.equal(normalizePlatform("unknown"), "");
});

test("resolveFormatBox returns TikTok safe area", () => {
  const box = resolveFormatBox("9:16", "tiktok");
  assert.equal(box.width, 1080);
  assert.equal(box.height, 1920);
  assert.deepEqual(box.margins, { left: 72, right: 140, top: 140, bottom: 480 });
  assert.equal(box.safe.left, 72);
  assert.equal(box.safe.right, 940);
  assert.equal(box.safe.top, 140);
  assert.equal(box.safe.bottom, 1440);
});

test("resolveFormatBox returns Facebook and YouTube safe areas", () => {
  const fb = resolveFormatBox("9:16", "facebook");
  assert.deepEqual(fb.margins, { left: 65, right: 65, top: 269, bottom: 672 });
  const yt = resolveFormatBox("9:16", "youtube");
  assert.deepEqual(yt.margins, { left: 48, right: 192, top: 288, bottom: 672 });
});

test("resolveFormatBox uses preset margins for unknown platforms", () => {
  const box = resolveFormatBox("9:16", "unknown");
  assert.deepEqual(box.margins, { left: 72, right: 140, top: 140, bottom: 480 });
  assert.equal(box.platform, null);
});

test("resolveFormatBox uses preset margins for unsupported platform formats", () => {
  const box = resolveFormatBox("16:9", "tiktok");
  assert.deepEqual(box.margins, { left: 96, right: 96, top: 72, bottom: 120 });
});

test("resolveFormatBox supports square and landscape", () => {
  const square = resolveFormatBox("1:1", "facebook");
  assert.equal(square.width, 1080);
  assert.equal(square.height, 1080);
  const landscape = resolveFormatBox("16:9", "youtube");
  assert.equal(landscape.width, 1920);
  assert.equal(landscape.height, 1080);
});

test("isFormatSupported returns true for unknown platforms", () => {
  assert.equal(isFormatSupported("unknown", "16:9"), true);
});

test("isFormatSupported validates platform formats", () => {
  assert.equal(isFormatSupported("tiktok", "9:16"), true);
  assert.equal(isFormatSupported("tiktok", "16:9"), false);
  assert.equal(isFormatSupported("", "16:9"), true);
});

test("parseAspectParam maps aliases", () => {
  assert.equal(parseAspectParam("9:16"), "9:16");
  assert.equal(parseAspectParam("portrait"), "9:16");
  assert.equal(parseAspectParam("vertical"), "9:16");
  assert.equal(parseAspectParam("shorts"), "9:16");
  assert.equal(parseAspectParam("reels"), "9:16");
  assert.equal(parseAspectParam(""), "16:9");
  assert.equal(parseAspectParam("unknown"), "16:9");
});

test("getDurationLimits returns platform limits", () => {
  assert.deepEqual(getDurationLimits("tiktok"), { min: 15, max: 60 });
  assert.deepEqual(getDurationLimits("facebook"), { min: 15, max: 90 });
  assert.deepEqual(getDurationLimits("youtube"), { min: 15, max: 180 });
  assert.deepEqual(getDurationLimits(""), { min: 15, max: 60 });
});
