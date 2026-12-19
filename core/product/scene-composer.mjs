#!/usr/bin/env node
/**
 * reelvidra-render · core/product/scene-composer.mjs
 * Compose catalog-background scenes from a product cutout (Camino A, no AI).
 * Wraps core/media/compose_scene.py with deterministic checks and clear errors.
 */

import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { REPO_ROOT, isDirectCliRun, resolvePythonBin } from "../render/server.mjs";

export const DEFAULT_SCENES = ["hero", "zoom", "lifestyle", "detail", "cta"];

export function prepareSceneImages({
  cutoutFile,
  detailCutoutFile = null,
  outDir,
  background = "auto",
  scenes = DEFAULT_SCENES,
  manifestPath = path.join(REPO_ROOT, "core/media/backgrounds/manifest.json"),
  width = 1080,
  height = 1920,
  repoRoot = REPO_ROOT,
} = {}) {
  if (!cutoutFile || !fs.existsSync(cutoutFile)) throw new Error(`Cutout not found: ${cutoutFile}`);
  if (!outDir) throw new Error("outDir is required");
  if (!Array.isArray(scenes) || scenes.length === 0) throw new Error("scenes must be a non-empty array");
  if (!manifestPath || !fs.existsSync(manifestPath)) throw new Error(`Background manifest not found: ${manifestPath}`);
  const bg = String(background || "auto").trim();
  if (!/^(auto|[a-z0-9-]{1,40})$/.test(bg)) throw new Error(`Invalid background id: ${bg}`);

  const outAbs = path.resolve(outDir);
  fs.mkdirSync(outAbs, { recursive: true });
  const script = path.join(repoRoot, "core/media/compose_scene.py");
  const pyBin = resolvePythonBin({ imaging: true });
  const args = [
    script,
    "--cutout", path.resolve(cutoutFile),
    "--manifest", path.resolve(manifestPath),
    "--out-dir", outAbs,
    "--scenes", scenes.join(","),
    "--background", bg,
    "--width", String(width),
    "--height", String(height),
  ];
  if (detailCutoutFile && fs.existsSync(detailCutoutFile)) {
    args.push("--detail-cutout", path.resolve(detailCutoutFile));
  }
  const res = spawnSync(pyBin, args, { encoding: "utf-8", maxBuffer: 16 * 1024 * 1024 });
  const stdout = String(res.stdout || "").trim();
  const lastLine = stdout.split(/\r?\n/).filter(Boolean).pop() || "";
  let parsed = null;
  try {
    parsed = JSON.parse(lastLine);
  } catch {
    parsed = null;
  }
  if (res.status !== 0 || !parsed || parsed.ok !== true) {
    const detail = parsed && parsed.error ? parsed.error : String(res.stderr || stdout || "no output").trim().slice(-500);
    throw new Error(`scene composition failed: ${detail}`);
  }

  const outScenes = [];
  for (const scene of parsed.scenes || []) {
    const file = path.resolve(scene.file || path.join(outAbs, `scene-${scene.id}.png`));
    if (!fs.existsSync(file) || fs.statSync(file).size === 0) {
      throw new Error(`scene composition did not create a file for ${scene.id}`);
    }
    outScenes.push({ id: scene.id, path: file, background: scene.background || bg });
  }
  if (outScenes.length !== scenes.length) {
    throw new Error(`expected ${scenes.length} scenes, got ${outScenes.length}`);
  }
  return { ok: true, outDir: outAbs, background: bg, scenes: outScenes };
}

function getOpt(args, flag, def = null) {
  const i = args.indexOf(flag);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : def;
}

if (isDirectCliRun(import.meta.url)) {
  const args = process.argv.slice(2);
  if (!args.length || args.includes("--help")) {
    console.log(`Usage: node core/product/scene-composer.mjs --cutout photo.png --out-dir scenes [--background auto] [--scenes hero,zoom,lifestyle,detail,cta] [--manifest manifest.json]`);
    process.exit(0);
  }
  try {
    const res = prepareSceneImages({
      cutoutFile: getOpt(args, "--cutout"),
      detailCutoutFile: getOpt(args, "--detail-cutout"),
      outDir: getOpt(args, "--out-dir"),
      background: getOpt(args, "--background", "auto"),
      scenes: getOpt(args, "--scenes", DEFAULT_SCENES.join(",")).split(",").map((s) => s.trim()).filter(Boolean),
      manifestPath: getOpt(args, "--manifest", path.join(REPO_ROOT, "core/media/backgrounds/manifest.json")),
    });
    console.log(JSON.stringify(res));
  } catch (err) {
    console.error("scene-composer error:", err?.message || err);
    process.exit(1);
  }
}
