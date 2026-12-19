import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { validateJob, parseJobJson, JobValidationError } from "../product/job.schema.mjs";
import { buildProductHeroScenes, getSceneAt, parsePriceValue } from "../product/templates/product-hero.js";
import { buildProductScenes } from "../product/templates/product-scenes.js";
import { composeProductVideo } from "../product/compose.mjs";
import { isAllowedRemoteAssetUrl } from "../product/prepare-assets.mjs";
import { sendRenderCallback } from "../product/callback.mjs";
import { resolveSceneProps } from "../product/player.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../..");
const EXAMPLE_JOB = path.join(ROOT, "core/product/examples/job.example.json");
const EXAMPLE_PNG = path.join(ROOT, "core/product/examples/producto.png");

function readExample() {
  return JSON.parse(fs.readFileSync(EXAMPLE_JOB, "utf-8"));
}

test("example product job is valid", () => {
  const job = validateJob(readExample());
  assert.equal(job.video_id, "vid_demo_producto");
  assert.equal(job.template, "product-hero");
  assert.equal(job.duration, 15);
  assert.equal(job.photos.length, 1);
  assert.equal(job.palette.accent, "#22d3ee");
  assert.equal(job.voice, "es-MX-DaliaNeural");
});

test("job schema rejects unknown keys and unsafe values", () => {
  assert.throws(() => validateJob({ ...readExample(), extra: true }), /unknown keys: extra/);
  assert.throws(() => validateJob({ ...readExample(), video_id: "../bad" }), /video_id/);
  assert.throws(() => validateJob({ ...readExample(), duration: 5 }), /duration/);
  assert.throws(() => validateJob({ ...readExample(), size: [720, 1280] }), /size/);
  assert.throws(() => validateJob({ ...readExample(), photos: [] }), /photos/);
  assert.throws(() => validateJob({ ...readExample(), photos: [{ path: "../secret.jpg" }] }), /photos\[0\]\.path/);
  assert.throws(() => validateJob({ ...readExample(), photos: [{ path: "http://example.com/a.jpg" }] }), /https/);
  assert.throws(() => validateJob({ ...readExample(), voice: "bad voice" }), /voice/);
  assert.throws(() => validateJob({ ...readExample(), product: { ...readExample().product, cta: "" } }), /product\.cta/);
  assert.throws(() => validateJob({ ...readExample(), events: [{ t: 1, sfx: "laser" }] }), /unsupported sfx/);
  assert.throws(() => parseJobJson("{bad"), /invalid JSON/);
  assert.ok(new JobValidationError("x") instanceof Error);
});

test("timeline is deterministic and sums to job duration", () => {
  const job = validateJob(readExample());
  const a = buildProductHeroScenes(job);
  const b = buildProductHeroScenes(job);
  assert.deepEqual(a, b);
  const sum = a.reduce((total, scene) => total + scene.duration, 0);
  assert.ok(Math.abs(sum - job.duration) < 0.001, `sum ${sum} should equal ${job.duration}`);
  const components = a.map((scene) => scene.component);
  assert.ok(components.includes("KineticHook"));
  assert.ok(components.includes("ProductHero"));
  assert.ok(components.includes("BenefitCards"));
  assert.ok(components.includes("FeatureCallout"));
  assert.ok(components.includes("PriceTag"));
  assert.ok(components.includes("EndCardCTA"));
  assert.ok(components.includes("LogoReveal"));
  assert.ok(components.indexOf("KineticHook") < components.indexOf("EndCardCTA"));
});

test("getSceneAt maps global time to local scene time", () => {
  const job = validateJob(readExample());
  const scenes = buildProductHeroScenes(job);
  assert.equal(getSceneAt(scenes, 0).scene.id, scenes[0].id);
  const boundary = scenes[0].end;
  const atBoundary = getSceneAt(scenes, boundary);
  assert.equal(atBoundary.index, 1);
  assert.equal(atBoundary.localTime, 0);
  const last = getSceneAt(scenes, 9999);
  assert.equal(last.index, scenes.length - 1);
});

test("parsePriceValue handles common price formats", () => {
  assert.equal(parsePriceValue("$499"), 499);
  assert.equal(parsePriceValue("$1,299"), 1299);
  assert.equal(parsePriceValue("199,99"), 199.99);
  assert.equal(parsePriceValue("199.50"), 199.5);
  assert.equal(parsePriceValue(""), null);
  assert.equal(parsePriceValue("abc"), null);
});

test("resolveSceneProps maps image keys to loaded images", () => {
  const photo = { src: "./assets/photo-1.png" };
  const second = { src: "./assets/photo-2.png" };
  const logo = { src: "./assets/logo.png" };
  const hero = resolveSceneProps({ props: { title: "x", imageKey: "photo-1" } }, { images: [photo, second], logo });
  assert.equal(hero.image, photo);
  assert.equal("imageKey" in hero, false);
  const feature = resolveSceneProps({ props: { imageKey: "photo-2" } }, { images: [photo, second], logo });
  assert.equal(feature.image, second);
  const brand = resolveSceneProps({ props: { imageKey: "logo" } }, { images: [photo], logo });
  assert.equal(brand.image, logo);
});

test("compose writes HTML, assets, job and captions", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "product-compose-"));
  try {
    const job = readExample();
    const captionsFile = path.join(tmp, "captions.json");
    fs.writeFileSync(captionsFile, JSON.stringify({
      cues: [
        { start: 0, end: 1.2, text: "Tu café, donde estés." },
        { start: 1.2, end: 2.4, text: "Café caliente en sesenta segundos." },
      ],
    }));
    const outDir = path.join(tmp, "work");
    const res = composeProductVideo({ job, outDir, photoFiles: [EXAMPLE_PNG], captionsFile, repoRoot: ROOT });
    assert.ok(fs.existsSync(res.html));
    assert.ok(fs.existsSync(res.job));
    assert.ok(fs.existsSync(res.captions));
    assert.equal(res.captionsCount, 2);
    assert.equal(res.assets.length, 1);
    assert.ok(fs.existsSync(res.assets[0]));
    const html = fs.readFileSync(res.html, "utf-8");
    assert.match(html, /__PRODUCT_JOB__/);
    assert.match(html, /__PRODUCT_CAPTIONS__/);
    assert.match(html, /startProductVideo/);
    assert.match(html, /\/core\/product\/player\.js|\bcore\/product\/player\.js/);
    assert.doesNotMatch(html, /<\\\/script/i);
    const embedded = JSON.parse(fs.readFileSync(res.job, "utf-8"));
    assert.equal(embedded.photos[0].src, "./assets/photo-1.png");
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("compose fails closed on missing photos or mismatched logo", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "product-compose-fail-"));
  try {
    const job = readExample();
    assert.throws(() => composeProductVideo({ job, outDir: tmp, photoFiles: [], repoRoot: ROOT }), /Expected 1 prepared photo/);
    assert.throws(() => composeProductVideo({ job: { ...job, logo: "logo.png" }, outDir: tmp, photoFiles: [EXAMPLE_PNG], repoRoot: ROOT }), /no prepared logo/);
    assert.throws(() => composeProductVideo({ job, outDir: tmp, photoFiles: [EXAMPLE_PNG], logoFile: EXAMPLE_PNG, repoRoot: ROOT }), /job\.logo is empty/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("remote asset allowlist blocks unknown hosts and plain http", () => {
  assert.equal(isAllowedRemoteAssetUrl("https://raw.githubusercontent.com/org/repo/main/a.jpg"), true);
  assert.equal(isAllowedRemoteAssetUrl("https://drive.google.com/uc?id=abc"), true);
  assert.equal(isAllowedRemoteAssetUrl("https://gat.relvidra.workers.dev/api/videos/photos/1"), true);
  assert.equal(isAllowedRemoteAssetUrl("https://gat.relvidra.workers.dev/api/videos/1"), false);
  assert.equal(isAllowedRemoteAssetUrl("http://raw.githubusercontent.com/org/repo/main/a.jpg"), false);
  assert.equal(isAllowedRemoteAssetUrl("https://evil.example/a.jpg"), false);
  assert.equal(isAllowedRemoteAssetUrl("not a url"), false);
});

test("callback sends Bearer token and expects success", async () => {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, init });
    return { ok: true, status: 200, text: async () => '{"ok":true}' };
  };
  const res = await sendRenderCallback({
    workerUrl: "https://gat.relvidra.workers.dev/",
    token: "secret-token",
    videoId: "vid_demo_producto",
    status: "done",
    driveLink: "https://drive.google.com/file/d/abc",
    fetchImpl,
  });
  assert.equal(res.ok, true);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://gat.relvidra.workers.dev/api/videos/vid_demo_producto/complete");
  assert.equal(calls[0].init.headers.Authorization, "Bearer secret-token");
  const body = JSON.parse(calls[0].init.body);
  assert.equal(body.status, "done");
  assert.equal(body.drive_link, "https://drive.google.com/file/d/abc");
  assert.equal(body.progress, 100);

  const failedCalls = [];
  await sendRenderCallback({
    workerUrl: "https://example.workers.dev",
    token: "t",
    videoId: "vid_1",
    status: "failed",
    errorMessage: "boom",
    fetchImpl: async (url, init) => {
      failedCalls.push(init);
      return { ok: true, status: 200, text: async () => "ok" };
    },
  });
  assert.equal(JSON.parse(failedCalls[0].body).status, "failed");
  assert.equal(JSON.parse(failedCalls[0].body).error_message, "boom");

  await assert.rejects(() => sendRenderCallback({ workerUrl: "https://example.workers.dev", videoId: "vid_1", status: "done", driveLink: "x", fetchImpl }), /WORKER_TOKEN/);
  await assert.rejects(() => sendRenderCallback({ workerUrl: "https://example.workers.dev", token: "t", videoId: "vid_1", status: "done", fetchImpl }), /driveLink/);
});

test("30-second example product job is valid", () => {
  const job = validateJob(JSON.parse(fs.readFileSync(path.join(ROOT, "core/product/examples/job.example-30s.json"), "utf-8")));
  assert.equal(job.video_id, "vid_demo_producto_30s");
  assert.equal(job.duration, 30);
  assert.equal(job.fps, 30);
  assert.equal(job.photos.length, 1);
  assert.equal(job.voice, "es-MX-DaliaNeural");
  const scenes = buildProductHeroScenes(job);
  const sum = scenes.reduce((total, scene) => total + scene.duration, 0);
  assert.ok(Math.abs(sum - job.duration) < 0.001, `sum ${sum} should equal ${job.duration}`);
});

test("sceneStyle and background are validated with safe defaults", () => {
  const base = readExample();
  const def = validateJob(base);
  assert.equal(def.sceneStyle, "classic");
  assert.equal(def.background, "auto");
  const scenesJob = validateJob({ ...base, sceneStyle: "photo-scenes", background: "kitchen" });
  assert.equal(scenesJob.sceneStyle, "photo-scenes");
  assert.equal(scenesJob.background, "kitchen");
  assert.throws(() => validateJob({ ...base, sceneStyle: "ai-scenes" }), /sceneStyle/);
  assert.throws(() => validateJob({ ...base, background: "../evil" }), /background/);
});

test("photo-scenes timeline has 5 scenes, is deterministic and sums to duration", () => {
  const job = validateJob({ ...readExample(), sceneStyle: "photo-scenes" });
  const a = buildProductScenes(job);
  const b = buildProductScenes(job);
  assert.deepEqual(a, b);
  assert.deepEqual(a.map((scene) => scene.id), ["hero", "zoom", "lifestyle", "detail", "cta"]);
  assert.deepEqual(a.map((scene) => scene.component), ["SceneStage", "SceneStage", "SceneStage", "FeatureCallout", "EndCardCTA"]);
  assert.equal(a[0].props.imageKey, "scene:hero");
  assert.equal(a[3].props.imageKey, "scene:detail");
  const sum = a.reduce((total, scene) => total + scene.duration, 0);
  assert.ok(Math.abs(sum - job.duration) < 0.001, `sum ${sum} should equal ${job.duration}`);
});

test("resolveSceneProps maps scene: keys to loaded scene images", () => {
  const sceneImage = { src: "./assets/scene-hero.png" };
  const props = resolveSceneProps({ props: { title: "x", imageKey: "scene:hero" } }, { sceneImages: { hero: sceneImage } });
  assert.equal(props.image, sceneImage);
  assert.equal("imageKey" in props, false);
});

test("compose copies scene files and embeds them in the render job", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "product-scenes-compose-"));
  try {
    const job = readExample();
    const sceneSrc = path.join(tmp, "scene-hero.png");
    fs.copyFileSync(EXAMPLE_PNG, sceneSrc);
    const outDir = path.join(tmp, "work");
    const res = composeProductVideo({
      job,
      outDir,
      photoFiles: [EXAMPLE_PNG],
      sceneFiles: [{ id: "hero", path: sceneSrc }],
      repoRoot: ROOT,
    });
    assert.equal(res.scenes.length, 1);
    assert.equal(res.scenes[0].src, "./assets/scene-hero.png");
    assert.ok(fs.existsSync(path.join(outDir, "assets", "scene-hero.png")));
    const embedded = JSON.parse(fs.readFileSync(res.job, "utf-8"));
    assert.equal(embedded.scenes[0].id, "hero");
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
