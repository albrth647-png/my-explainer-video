import test from "node:test";
import assert from "node:assert/strict";
import { ExplainerStage } from "../runtime/stage.js";
import { registry } from "../components/_registry.js";
import { validate as validateProductHero } from "../components/ProductHero/schema.js";
import { validate as validateKineticHook } from "../components/KineticHook/schema.js";
import { validate as validateEndCardCTA } from "../components/EndCardCTA/schema.js";
import { validate as validateBenefits } from "../components/BenefitCards/schema.js";
import { validate as validateSteps } from "../components/StepFlow/schema.js";
import { validate as validateCaptions } from "../components/Captions/schema.js";
import { validate as validateTransitions } from "../components/Transitions/schema.js";
import { validate as validateBackgrounds } from "../components/Backgrounds/schema.js";
import { drawPhotoContain } from "../lib/adapters/explainer.js";

globalThis.DOMPoint = class DOMPoint {
  constructor(x, y) {
    this.x = x;
    this.y = y;
  }
};

function createMockCtx() {
  const state = { a: 1, d: 1, e: 0, f: 0 };
  const stack = [];
  const target = {
    globalAlpha: 1,
    fillStyle: "#000",
    strokeStyle: "#000",
    font: "",
    lineWidth: 1,
    shadowColor: "transparent",
    shadowBlur: 0,
    shadowOffsetY: 0,
    save() {
      stack.push({ ...state, globalAlpha: target.globalAlpha, fillStyle: target.fillStyle, strokeStyle: target.strokeStyle, font: target.font, lineWidth: target.lineWidth });
    },
    restore() {
      const s = stack.pop();
      if (!s) return;
      state.a = s.a; state.d = s.d; state.e = s.e; state.f = s.f;
      target.globalAlpha = s.globalAlpha;
      target.fillStyle = s.fillStyle;
      target.strokeStyle = s.strokeStyle;
      target.font = s.font;
      target.lineWidth = s.lineWidth;
    },
    translate(x, y) { state.e += x * state.a; state.f += y * state.d; },
    scale(x, y) { state.a *= x; state.d *= y; },
    setTransform() { state.a = 1; state.d = 1; state.e = 0; state.f = 0; },
    createLinearGradient() { return { addColorStop() {} }; },
    createRadialGradient() { return { addColorStop() {} }; },
    measureText(str) {
      return { width: Math.max(1, [...String(str)].length * 22), actualBoundingBoxAscent: 18, actualBoundingBoxDescent: 6 };
    },
    getTransform() {
      return { transformPoint: (p) => ({ x: p.x * state.a + state.e, y: p.y * state.d + state.f }) };
    },
  };
  return new Proxy(target, {
    get(t, p) { return p in t ? t[p] : () => {}; },
    set(t, p, v) { t[p] = v; return true; },
  });
}

function makeFakeStage() {
  const ctx = createMockCtx();
  const stage = Object.create(ExplainerStage.prototype);
  Object.assign(stage, {
    ctx,
    W: 1080,
    H: 1920,
    isPortrait: true,
    safe: { x: 60, y: 220, w: 960, h: 1480, left: 60, right: 1020, top: 220, bottom: 1700 },
    frameTexts: [],
    meta: { duration: 6 },
  });
  return stage;
}

function assertTextsInsideSafe(stage) {
  assert.ok(stage.frameTexts.length > 0, "component should draw at least one text item");
  for (const box of stage.frameTexts) {
    assert.ok(box.x0 >= stage.safe.left - 1, `${box.text} left ${box.x0} < ${stage.safe.left}`);
    assert.ok(box.x1 <= stage.safe.right + 1, `${box.text} right ${box.x1} > ${stage.safe.right}`);
    assert.ok(box.y0 >= stage.safe.top - 1, `${box.text} top ${box.y0} < ${stage.safe.top}`);
    assert.ok(box.y1 <= stage.safe.bottom + 1, `${box.text} bottom ${box.y1} > ${stage.safe.bottom}`);
  }
}

test("standard component registry exposes 16 entries with draw, validate and defaults", () => {
  const names = [
    "ProductHero", "PhotoKenBurns", "KineticHook", "BenefitCards", "FeatureCallout",
    "BeforeAfter", "PriceTag", "StarRating", "StepFlow", "EndCardCTA", "Transitions",
    "Captions", "Backgrounds", "BadgeLoop", "LogoReveal", "SceneStage",
  ];
  assert.equal(Object.keys(registry).length, 16);
  for (const name of names) {
    const entry = registry[name];
    assert.ok(entry, `${name} missing from registry`);
    assert.equal(typeof entry.draw, "function");
    assert.equal(typeof entry.validate, "function");
    assert.ok(entry.defaultProps && typeof entry.defaultProps === "object");
  }
});

test("schemas normalize defaults and reject invalid props", () => {
  const ph = validateProductHero({ focusX: 5 });
  assert.equal(ph.motion, "kenburns");
  assert.equal(ph.focusX, 1);
  assert.throws(() => validateProductHero({ motion: "unknown" }), /motion/);
  assert.throws(() => validateProductHero({ bg: "red" }), /#rrggbb/);

  const kh = validateKineticHook({ words: ["Uno", "", "Dos", "Tres", "Cuatro", "Cinco", "Seis", "Siete", "Ocho", "Nueve"], highlight: 99 });
  assert.equal(kh.words.length, 8);
  assert.equal(kh.highlight, 7);
  assert.throws(() => validateKineticHook({ words: [] }), /at least one word/);

  assert.throws(() => validateEndCardCTA({ cta: "" }), /cta/);
  assert.throws(() => validateEndCardCTA({ icon: "unknown" }), /icon/);
  assert.equal(validateEndCardCTA({ icon: "cart" }).icon, "cart");

  assert.throws(() => validateBenefits({ benefits: [] }), /benefits/);
  assert.equal(validateBenefits({ benefits: ["A", "B", "C", "D"] }).benefits.length, 3);
  assert.throws(() => validateSteps({ steps: [] }), /steps/);
  assert.equal(validateSteps({ steps: ["1", "2", "3", "4", "5"] }).steps.length, 4);
  assert.throws(() => validateCaptions({ lines: [] }), /lines/);
  assert.equal(validateCaptions({ lines: ["A", "B", "C"] }).lines.length, 2);
  assert.throws(() => validateTransitions({ kind: "spin" }), /kind/);
  assert.throws(() => validateBackgrounds({ kind: "vaporwave" }), /kind/);
});

test("ProductHero draws title, subtitle and price inside the safe box", () => {
  const stage = makeFakeStage();
  registry.ProductHero.draw(stage, {
    title: "Cafetera portátil",
    subtitle: "Café en 60 segundos",
    price: "$499",
  }, 1.5, 6);
  assertTextsInsideSafe(stage);
  const texts = stage.frameTexts.map((item) => item.text);
  assert.ok(texts.includes("Cafetera portátil"));
  assert.ok(texts.includes("Café en 60 segundos"));
  assert.ok(texts.includes("$499"));
});

test("KineticHook staggers every word and keeps the result deterministic", () => {
  const props = { words: ["Café", "caliente", "en", "segundos"], highlight: 1 };
  const stageA = makeFakeStage();
  const stageB = makeFakeStage();
  registry.KineticHook.draw(stageA, props, 1.4, 6);
  registry.KineticHook.draw(stageB, props, 1.4, 6);
  assertTextsInsideSafe(stageA);
  for (const word of props.words) {
    assert.ok(stageA.frameTexts.some((item) => item.text === word), `missing word ${word}`);
  }
  assert.deepEqual(stageA.frameTexts, stageB.frameTexts, "same time must produce the same frame");
});

test("EndCardCTA draws title, price and CTA inside the safe box", () => {
  const stage = makeFakeStage();
  registry.EndCardCTA.draw(stage, {
    title: "Pídelo hoy",
    price: "$499",
    cta: "Compra ahora",
    icon: "cart",
  }, 1.6, 6);
  assertTextsInsideSafe(stage);
  const texts = stage.frameTexts.map((item) => item.text);
  assert.ok(texts.includes("Pídelo hoy"));
  assert.ok(texts.includes("$499"));
  assert.ok(texts.includes("Compra ahora"));
});

test("all 16 components render at the first and last frame without throwing", () => {
  for (const name of Object.keys(registry)) {
    for (const t of [0, 5.9]) {
      const stage = makeFakeStage();
      assert.doesNotThrow(() => registry[name].draw(stage, registry[name].defaultProps, t, 6), `${name} failed at t=${t}`);
    }
  }
});

test("text components keep every visible text inside the safe box", () => {
  const noText = new Set(["Backgrounds", "Transitions"]);
  for (const name of Object.keys(registry)) {
    if (noText.has(name)) continue;
    const stage = makeFakeStage();
    registry[name].draw(stage, registry[name].defaultProps, 1.6, 6);
    assert.ok(stage.frameTexts.length > 0, `${name} should register text`);
    assertTextsInsideSafe(stage);
  }
});

test("drawPhotoContain fits an image without distortion", () => {
  const calls = [];
  const ctx = {
    globalAlpha: 1,
    save() {},
    restore() {},
    drawImage(...args) { calls.push(args); },
  };
  drawPhotoContain(ctx, { width: 200, height: 100 }, { x: 10, y: 20, w: 400, h: 400 }, { alpha: 0.5, focusX: 0, focusY: 0.5 });
  assert.equal(calls.length, 1);
  const [, dx, dy, dw, dh] = calls[0];
  assert.equal(dw, 400);
  assert.equal(dh, 200);
  assert.equal(dx, 10);
  assert.equal(dy, 120);
});
