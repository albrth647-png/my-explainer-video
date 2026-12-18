import test from "node:test";
import assert from "node:assert/strict";
import {
  TAU,
  clamp,
  lerp,
  invLerp,
  remap,
  smoothstep,
  smootherstep,
  Easing,
  spring,
  stagger,
  springStagger,
  sceneWindow,
  hashSeed,
  createRng,
  noise2D,
  withAlpha,
  lerpColor,
  formatCompact,
  formatNumber,
} from "../runtime/motion.js";

test("TAU is 2pi", () => {
  assert.equal(TAU, Math.PI * 2);
});

test("clamp and lerp", () => {
  assert.equal(clamp(0.5), 0.5);
  assert.equal(clamp(2, 0, 1), 1);
  assert.equal(clamp(-1, 0, 1), 0);
  assert.equal(lerp(0, 10, 0.25), 2.5);
});

test("invLerp and remap", () => {
  assert.equal(invLerp(0, 10, 5), 0.5);
  assert.equal(invLerp(5, 5, 3), 0);
  assert.equal(remap(5, 0, 10, 0, 100), 50);
  assert.equal(remap(5, 0, 10, 0, 100, (x) => x * x), 25);
});

test("smoothstep and smootherstep", () => {
  assert.equal(smoothstep(0, 1, 0.5), 0.5);
  assert.equal(smootherstep(0, 1, 0), 0);
  assert.equal(smootherstep(0, 1, 1), 1);
});

test("Easing endpoints", () => {
  assert.equal(Easing.linear(0), 0);
  assert.equal(Easing.linear(1), 1);
  assert.equal(Easing.easeOutExpo(1), 1);
  assert.equal(Easing.easeInExpo(0), 0);
  assert.equal(Easing.easeOutBack(1), 1);
});

test("spring settles", () => {
  assert.equal(spring(0), 0);
  assert.ok(Math.abs(spring(4) - 1) < 0.01);
  // overdamped branch
  assert.ok(spring(4, { damping: 40, stiffness: 10, mass: 1 }) > 0);
});

test("stagger and springStagger", () => {
  assert.equal(stagger(-1, 0, 0), 0);
  assert.ok(stagger(1, 0, 0, 0.1, 0.5) >= 0);
  assert.equal(springStagger(0, 0, 0), 0);
  assert.ok(springStagger(1, 0, 0) > 0);
});

test("sceneWindow active/inactive", () => {
  const active = sceneWindow(0.5, 0, 1);
  assert.equal(active.active, true);
  assert.ok(active.alpha > 0);
  const inactive = sceneWindow(2, 0, 1);
  assert.equal(inactive.active, false);
  assert.equal(inactive.alpha, 0);
  const noFade = sceneWindow(0.5, 0, 1, 0, 0);
  assert.equal(noFade.enter, 1);
  assert.equal(noFade.exit, 1);
});

test("hashSeed and createRng determinism", () => {
  assert.equal(hashSeed(5), 5);
  assert.equal(typeof hashSeed("abc"), "number");
  const r1 = createRng("seed");
  const r2 = createRng("seed");
  for (let i = 0; i < 10; i++) assert.equal(r1(), r2());
});

test("noise2D deterministic", () => {
  assert.equal(noise2D(1.2, 3.4, 7), noise2D(1.2, 3.4, 7));
});

test("withAlpha hex and rgb", () => {
  assert.match(withAlpha("#fff", 0.5), /rgba\(255, 255, 255, 0.5\)/);
  assert.match(withAlpha("#abc", 1), /rgba\(170, 187, 204, 1\)/);
  assert.match(withAlpha("rgb(1,2,3)", 0.2), /rgba\(1,2,3, 0.2\)/);
  assert.match(withAlpha("rgba(1,2,3,0.9)", 0.4), /rgba\(1,2,3, 0.4\)/);
});

test("lerpColor", () => {
  assert.equal(lerpColor("#000000", "#ffffff", 0.5), "rgb(128, 128, 128)");
  assert.equal(lerpColor("#000", "#fff", 0), "rgb(0, 0, 0)");
});

test("formatCompact", () => {
  assert.equal(formatCompact(1500), "1.5K");
  assert.equal(formatCompact(2500000), "2.5M");
  assert.equal(formatCompact(3000000000), "3.0B");
  assert.equal(formatCompact(42), "42.0");
  assert.equal(formatCompact(-1500), "-1.5K");
});

test("formatNumber", () => {
  assert.equal(formatNumber(1234.5, 1), "1,234.5");
  assert.equal(formatNumber(1000), "1,000");
});
