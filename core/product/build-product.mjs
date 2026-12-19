#!/usr/bin/env node
/**
 * reelvidra-render · core/product/build-product.mjs
 * End-to-end product pipeline (Phase 4):
 * 1. Validate job JSON.
 * 2. Download + prepare photos/logo.
 * 3. Generate Edge TTS voice and word-aligned captions.
 * 4. Compose deterministic HTML scene with job + captions.
 * 5. Mix voice, BGM and SFX to -14 LUFS.
 * 6. Run readcheck QA gate.
 * 7. Render MP4 + poster WebP + preview WebP.
 * 8. Run QC video gate.
 */

import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { REPO_ROOT, isDirectCliRun, resolvePythonBin } from "../render/server.mjs";
import { runReadcheck } from "../render/readcheck.mjs";
import { renderExplainer } from "../render/render-video.mjs";
import { runQcVideo } from "../render/qc-video.mjs";
import { validateJob } from "./job.schema.mjs";
import { prepareJobAssets } from "./prepare-assets.mjs";
import { composeProductVideo } from "./compose.mjs";
import { prepareSceneImages } from "./scene-composer.mjs";

function runPython(script, args) {
  const py = resolvePythonBin();
  try {
    return execFileSync(py, [script, ...args], {
      encoding: "utf-8",
      stdio: ["ignore", "pipe", "pipe"],
      maxBuffer: 32 * 1024 * 1024,
    });
  } catch (err) {
    const stderr = String(err?.stderr || "").trim();
    const stdout = String(err?.stdout || "").trim();
    throw new Error(`${path.basename(script)} failed: ${stderr || stdout || err?.message || err}`);
  }
}

function parseLastJsonLine(text) {
  const lines = String(text || "").trim().split(/\r?\n/).filter(Boolean);
  for (let i = lines.length - 1; i >= 0; i--) {
    try {
      return JSON.parse(lines[i]);
    } catch {
      // keep looking
    }
  }
  return null;
}

export async function buildProductVideo({
  jobPath,
  outDir,
  outRoot = path.join(REPO_ROOT, "out"),
  repoRoot = REPO_ROOT,
  skipQa = false,
  skipQc = false,
  resultPath = null,
} = {}) {
  if (!jobPath) throw new Error("jobPath is required");
  const job = validateJob(JSON.parse(fs.readFileSync(jobPath, "utf-8")));
  const workDir = path.resolve(outDir || path.join(repoRoot, "work", job.video_id));
  const outAbs = path.resolve(outRoot);
  fs.mkdirSync(workDir, { recursive: true });
  fs.mkdirSync(outAbs, { recursive: true });

  // 1. Assets
  const assets = await prepareJobAssets({ job, outDir: path.join(workDir, "prepared"), repoRoot });

  // 1b. Camino A: compose the product cutout over catalog backgrounds (hero, zoom, lifestyle, detail, cta).
  let sceneFiles = [];
  let effectiveJob = job;
  if (job.sceneStyle === "photo-scenes") {
    const firstPhoto = assets.photos[0];
    if (firstPhoto && firstPhoto.mode === "cutout") {
      try {
        const detailCutout = assets.photos[1] && assets.photos[1].mode === "cutout" ? assets.photoFiles[1] : null;
        const composedScenes = prepareSceneImages({
          cutoutFile: assets.photoFiles[0],
          detailCutoutFile: detailCutout,
          outDir: path.join(workDir, "prepared", "scenes"),
          background: job.background,
          repoRoot,
        });
        sceneFiles = composedScenes.scenes;
      } catch (err) {
        console.error(`Scene composition fallback to classic: ${err?.message || err}`);
        effectiveJob = { ...job, sceneStyle: "classic" };
      }
    } else {
      console.error("Scene composition fallback to classic: photo was not cut out (frame mode)");
      effectiveJob = { ...job, sceneStyle: "classic" };
    }
  }

  // 2. Voice + word-aligned captions
  const scriptPath = path.join(workDir, "script.txt");
  const voicePath = path.join(workDir, "voice.wav");
  const srtPath = path.join(workDir, "captions.srt");
  const captionsPath = path.join(workDir, "captions.json");
  fs.writeFileSync(scriptPath, job.script, "utf-8");
  const ttsStdout = runPython(path.join(repoRoot, "core/audio/tts_align.py"), [
    "--script-file", scriptPath,
    "--lang", job.lang,
    "--voice", job.voice,
    "--rate", "+8%",
    "--pitch", "+2Hz",
    "--out-wav", voicePath,
    "--out-srt", srtPath,
    "--out-json", captionsPath,
  ]);
  const ttsInfo = parseLastJsonLine(ttsStdout) || {};
  const voiceDuration = Number(ttsInfo.duration);
  if (!Number.isFinite(voiceDuration) || voiceDuration <= 0) {
    throw new Error("TTS did not report a valid voice duration");
  }
  if (voiceDuration > job.duration + 0.05) {
    throw new Error(`Voice duration ${voiceDuration.toFixed(2)}s exceeds job duration ${job.duration}s`);
  }

  // 3. Compose HTML scene
  const composed = composeProductVideo({
    job: effectiveJob,
    outDir: workDir,
    photoFiles: assets.photoFiles,
    logoFile: assets.logo,
    captionsFile: captionsPath,
    sceneFiles,
    repoRoot,
  });

  // 4. Audio master
  const eventsPath = path.join(workDir, "events.json");
  const mixPath = path.join(workDir, "mix.wav");
  // Inject a subtle whoosh SFX at every scene boundary (review: motion & voice slice).
  let sceneList = [];
  try {
    if (effectiveJob.sceneStyle === "photo-scenes") {
      const mod = await import("./templates/product-scenes.js");
      sceneList = mod.buildProductScenes(effectiveJob);
    } else {
      const mod = await import("./templates/product-hero.js");
      sceneList = mod.buildProductHeroScenes(effectiveJob);
    }
  } catch (err) {
    console.error(`Whoosh event injection skipped: ${err?.message || err}`);
    sceneList = [];
  }
  const whooshEvents = sceneList.map((s) => ({ t: Number(s.start.toFixed(3)), sfx: "whoosh", gain: 0.3, pan: 0 }));
  const mergedEvents = [...(job.events || []), ...whooshEvents];
  fs.writeFileSync(eventsPath, JSON.stringify(mergedEvents), "utf-8");
  const mixStdout = runPython(path.join(repoRoot, "core/audio/mix_master.py"), [
    "--duration", String(job.duration),
    "--bgm", job.music,
    "--events-json", eventsPath,
    "--voice", voicePath,
    "--out", mixPath,
  ]);
  const mixInfo = parseLastJsonLine(mixStdout) || {};

  // 5. Readcheck QA gate
  let qa = null;
  if (!skipQa) {
    qa = await runReadcheck({
      target: composed.html,
      aspects: ["9:16"],
      platform: job.platform,
      samples: 8,
    });
    if (!qa.passed) {
      throw new Error(`Readcheck QA failed: ${JSON.stringify(qa.aspects?.["9:16"]?.issues || qa.issues || [])}`);
    }
  }

  // Chunk mode (Fase 4): render only a slice of frames; audio is muxed later in stitch.
  const chunkIndexEnv = process.env.CHUNK_INDEX;
  const chunkCountEnv = process.env.CHUNK_COUNT;
  const isChunked = chunkCountEnv !== undefined && Number(chunkCountEnv) > 1;
  const chunkIndex = isChunked ? Number(chunkIndexEnv || 0) : 0;
  const chunkCount = isChunked ? Number(chunkCountEnv) : 1;
  const totalFrames = Math.max(1, Math.round(job.duration * job.fps));
  const perChunk = Math.ceil(totalFrames / chunkCount);
  const frameStart = isChunked ? chunkIndex * perChunk : 0;
  const frameCount = isChunked ? Math.min(perChunk, totalFrames - frameStart) : null;

  // 6. Render MP4 (+ poster + preview only in single mode)
  const chunkSuffix = isChunked ? `-chunk-${chunkIndex}` : "";
  const outMp4 = path.join(outAbs, `${job.video_id}${chunkSuffix}.mp4`);
  const outPoster = isChunked ? null : path.join(outAbs, `${job.video_id}-poster.webp`);
  const outWebp = isChunked ? null : path.join(outAbs, `${job.video_id}-preview.webp`);
  const renderAudioPath = isChunked ? null : mixPath;
  await renderExplainer({
    target: composed.html,
    aspect: "9:16",
    platform: job.platform,
    fps: job.fps,
    duration: job.duration,
    outMp4,
    outWebp,
    outPoster,
    audioPath: renderAudioPath,
    workers: Math.max(1, Math.min(4, Number(process.env.RENDER_WORKERS || 2))),
    frameStart,
    frameCount,
  });

  if (isChunked && chunkIndex === 0) {
    // Persist the mixed audio so the stitch step can mux it.
    const audioOut = path.join(outAbs, `${job.video_id}-audio.wav`);
    fs.copyFileSync(mixPath, audioOut);
  }

  // 7. Video QC gate (skip in chunk mode; QC runs on the stitched final)
  let qc = null;
  if (!skipQc && !isChunked) {
    qc = await runQcVideo({
      mp4: outMp4,
      aspect: "9:16",
      platform: job.platform,
      fps: job.fps,
      minDuration: 15,
      maxDuration: 60,
      requireAudio: true,
    });
    if (!qc.passed) {
      throw new Error(`QC video failed: ${JSON.stringify(qc.issues || [])}`);
    }
  }

  const result = {
    ok: true,
    video_id: job.video_id,
    duration: job.duration,
    fps: job.fps,
    platform: job.platform,
    sceneStyle: effectiveJob.sceneStyle,
    scenes: sceneFiles.map((scene) => scene.id),
    outMp4,
    outPoster,
    outWebp,
    captions: srtPath,
    voiceDuration,
    loudness: mixInfo.lufs ?? null,
    chunkIndex: isChunked ? chunkIndex : null,
    chunkCount: isChunked ? chunkCount : 1,
    totalFrames,
    frameStart: isChunked ? frameStart : 0,
    frameCount: isChunked ? frameCount : totalFrames,
    audioFile: isChunked && chunkIndex === 0 ? path.join(outAbs, `${job.video_id}-audio.wav`) : null,
    isChunked,
    qa: qa ? { passed: qa.passed, aspects: qa.aspects } : null,
    qc: qc ? { passed: qc.passed, metrics: qc.metrics, issues: qc.issues } : null,
  };
  if (resultPath) {
    fs.mkdirSync(path.dirname(path.resolve(resultPath)), { recursive: true });
    fs.writeFileSync(path.resolve(resultPath), JSON.stringify(result, null, 2), "utf-8");
  }
  return result;
}

function getOpt(args, flag, def = null) {
  const i = args.indexOf(flag);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : def;
}

if (isDirectCliRun(import.meta.url)) {
  const args = process.argv.slice(2);
  if (!args.length || args.includes("--help")) {
    console.log(`Usage: node core/product/build-product.mjs --job job.json [--out-dir work --out out --result work/result.json] [--skip-qa] [--skip-qc]`);
    process.exit(0);
  }
  try {
    const jobPath = getOpt(args, "--job");
    if (!jobPath) throw new Error("Missing --job <job.json>");
    const outDir = getOpt(args, "--out-dir", `work/${path.basename(jobPath, path.extname(jobPath))}`);
    const res = await buildProductVideo({
      jobPath,
      outDir,
      outRoot: getOpt(args, "--out", "out"),
      resultPath: getOpt(args, "--result"),
      skipQa: args.includes("--skip-qa"),
      skipQc: args.includes("--skip-qc"),
    });
    console.log(JSON.stringify(res));
  } catch (err) {
    console.error("Product build failed:", err?.message || err);
    process.exit(1);
  }
}
