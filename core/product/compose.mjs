#!/usr/bin/env node
/**
 * reelvidra-render · core/product/compose.mjs
 * Compose a validated product job into a deterministic HTML scene.
 * Copies prepared photos/logo into the output folder and embeds job + captions.
 */

import fs from "node:fs";
import path from "node:path";
import { REPO_ROOT, isDirectCliRun } from "../render/server.mjs";
import { validateJob } from "./job.schema.mjs";

function safeJsonForHtml(value) {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

function readCaptions(captionsFile) {
  if (!captionsFile) return [];
  const raw = JSON.parse(fs.readFileSync(captionsFile, "utf-8"));
  const list = Array.isArray(raw) ? raw : (Array.isArray(raw?.cues) ? raw.cues : []);
  if (!Array.isArray(list)) throw new Error("captions file must contain an array or { cues: [...] }");
  if (list.length > 300) throw new Error("captions file has more than 300 cues");
  return list
    .map((cue, i) => {
      const start = Number(cue.start);
      const end = Number(cue.end);
      const text = String(cue.text || "").trim();
      if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end < start || !text) {
        throw new Error(`captions[${i}] is invalid`);
      }
      return { start, end, text: text.slice(0, 140) };
    })
    .sort((a, b) => a.start - b.start);
}

export function composeProductVideo({
  job: rawJob,
  outDir,
  photoFiles = [],
  logoFile = null,
  captionsFile = null,
  sceneFiles = [],
  repoRoot = REPO_ROOT,
} = {}) {
  if (!outDir) throw new Error("outDir is required");
  const job = validateJob(rawJob);
  const outAbs = path.resolve(outDir);
  const assetsDir = path.join(outAbs, "assets");
  fs.mkdirSync(assetsDir, { recursive: true });

  if (!Array.isArray(photoFiles) || photoFiles.length !== job.photos.length) {
    throw new Error(`Expected ${job.photos.length} prepared photo file(s), got ${photoFiles?.length ?? 0}`);
  }
  if (job.logo && !logoFile) throw new Error("Job has logo but no prepared logo file was provided");
  if (!job.logo && logoFile) throw new Error("Prepared logo file provided but job.logo is empty");

  const assetNames = [];
  for (let i = 0; i < photoFiles.length; i++) {
    const src = path.resolve(photoFiles[i]);
    if (!fs.existsSync(src)) throw new Error(`Prepared photo not found: ${src}`);
    const ext = path.extname(src).toLowerCase() || ".png";
    const name = `photo-${i + 1}${ext}`;
    fs.copyFileSync(src, path.join(assetsDir, name));
    assetNames.push(name);
  }

  let logoSrc = null;
  if (logoFile) {
    const src = path.resolve(logoFile);
    if (!fs.existsSync(src)) throw new Error(`Logo file not found: ${src}`);
    const ext = path.extname(src).toLowerCase() || ".png";
    const name = `logo${ext}`;
    fs.copyFileSync(src, path.join(assetsDir, name));
    logoSrc = `./assets/${name}`;
  }

  const sceneEntries = [];
  if (Array.isArray(sceneFiles)) {
    for (const item of sceneFiles) {
      const id = String(item?.id || "").trim();
      const srcScene = path.resolve(item?.path || item?.file || "");
      if (!/^[a-z0-9-]{1,40}$/.test(id)) throw new Error(`Invalid scene id: ${id}`);
      if (!fs.existsSync(srcScene)) throw new Error(`Scene image not found: ${srcScene}`);
      const sceneName = `scene-${id}.png`;
      fs.copyFileSync(srcScene, path.join(assetsDir, sceneName));
      sceneEntries.push({ id, src: `./assets/${sceneName}` });
    }
  }

  const captions = readCaptions(captionsFile);
  const renderJob = {
    ...job,
    photos: job.photos.map((photo, i) => ({ ...photo, src: `./assets/${assetNames[i]}` })),
    logo: logoSrc,
    scenes: sceneEntries,
  };

  const relToRoot = path.relative(outAbs, path.resolve(repoRoot)).split(path.sep).join("/");
  const playerUrl = relToRoot && relToRoot !== "." ? `${relToRoot}/core/product/player.js` : "./core/product/player.js";
  const html = `<!doctype html>
<html lang="${job.lang.split("-")[0]}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${String(job.product.title).replace(/[<>&]/g, "")}</title>
</head>
<body>
  <script>
    window.__PRODUCT_JOB__ = ${safeJsonForHtml(renderJob)};
    window.__PRODUCT_CAPTIONS__ = ${safeJsonForHtml(captions)};
  </script>
  <script type="module">
    import { startProductVideo } from ${safeJsonForHtml(playerUrl)};
    startProductVideo(window.__PRODUCT_JOB__, window.__PRODUCT_CAPTIONS__).catch((err) => {
      console.error("Product player error:", err && err.message ? err.message : err);
      window.__PRODUCT_ERROR__ = String(err && err.message ? err.message : err);
    });
  </script>
</body>
</html>
`;

  const htmlPath = path.join(outAbs, "index.html");
  const jobPath = path.join(outAbs, "job.json");
  const captionsPath = path.join(outAbs, "captions.json");
  fs.writeFileSync(htmlPath, html, "utf-8");
  fs.writeFileSync(jobPath, JSON.stringify(renderJob, null, 2), "utf-8");
  fs.writeFileSync(captionsPath, JSON.stringify(captions, null, 2), "utf-8");

  return {
    ok: true,
    html: htmlPath,
    job: jobPath,
    captions: captionsPath,
    assets: assetNames.map((name) => path.join(assetsDir, name)),
    scenes: sceneEntries,
    logo: logoFile ? path.join(assetsDir, `logo${path.extname(logoFile).toLowerCase() || ".png"}`) : null,
    playerUrl,
    captionsCount: captions.length,
  };
}

function getOpt(args, flag, def = null) {
  const i = args.indexOf(flag);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : def;
}

function getOpts(args, flag) {
  const out = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === flag && i + 1 < args.length) out.push(args[i + 1]);
  }
  return out;
}

if (isDirectCliRun(import.meta.url)) {
  const args = process.argv.slice(2);
  if (!args.length || args.includes("--help")) {
    console.log("Usage: node core/product/compose.mjs --job job.json --out-dir work --photo photo1.png [--photo photo2.png] [--logo logo.png] [--captions captions.json]");
    process.exit(0);
  }
  try {
    const jobFile = getOpt(args, "--job");
    if (!jobFile) throw new Error("Missing --job <job.json>");
    const job = JSON.parse(fs.readFileSync(jobFile, "utf-8"));
    const res = composeProductVideo({
      job,
      outDir: getOpt(args, "--out-dir", "work"),
      photoFiles: getOpts(args, "--photo"),
      logoFile: getOpt(args, "--logo"),
      captionsFile: getOpt(args, "--captions"),
    });
    console.log(JSON.stringify(res));
  } catch (err) {
    console.error("compose error:", err?.message || err);
    process.exit(1);
  }
}
