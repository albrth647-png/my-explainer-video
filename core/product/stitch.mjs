#!/usr/bin/env node
/**
 * explainer-video · core/product/stitch.mjs
 * Phase 4: stitch rendered chunks into a single MP4 (concat -c copy), mux audio once,
 * verify frame count with ffprobe, and generate poster + animated preview.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync, execFileSync } from "node:child_process";
import { REPO_ROOT, isDirectCliRun } from "../render/server.mjs";

function getOpt(args, flag, def = null) {
  const i = args.indexOf(flag);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : def;
}

function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { encoding: "utf-8", ...opts });
  if (r.status !== 0) {
    throw new Error(`${cmd} failed: ${(r.stderr || r.stdout || "").slice(-500)}`);
  }
  return r;
}

function ffprobeValue(file, entry) {
  const r = run("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", `stream=${entry}`, "-of", "csv=p=0", file]);
  return (r.stdout || "").trim();
}

export function stitchChunks({
  chunksDir,
  outMp4,
  audioPath = null,
  videoId = "video",
  fps = 30,
  duration = null,
  totalFrames = null,
  posterPath = null,
  webpPath = null,
  repoRoot = REPO_ROOT,
} = {}) {
  chunksDir = path.resolve(chunksDir);
  if (!fs.existsSync(chunksDir)) throw new Error(`chunksDir not found: ${chunksDir}`);
  if (!outMp4) throw new Error("outMp4 is required");

  const absOut = path.resolve(outMp4);
  fs.mkdirSync(path.dirname(absOut), { recursive: true });

  // Collect chunk files: <id>-chunk-<n>.mp4, sorted by n. Fall back to single mp4.
  let chunkFiles = fs.readdirSync(chunksDir)
    .filter((n) => /-chunk-\d+\.mp4$/.test(n))
    .map((n) => path.join(chunksDir, n))
    .sort((a, b) => {
      const na = Number((a.match(/-chunk-(\d+)\.mp4$/) || [0, 0])[1]);
      const nb = Number((b.match(/-chunk-(\d+)\.mp4$/) || [0, 0])[1]);
      return na - nb;
    });

  if (chunkFiles.length === 0) {
    const single = fs.readdirSync(chunksDir).find((n) => n.endsWith(".mp4"));
    if (!single) throw new Error("no chunk mp4 files found");
    chunkFiles = [path.join(chunksDir, single)];
  }

  // Pre-flight: all chunks must share codec/resolution/fps/timebase.
  const sigs = new Set();
  for (const f of chunkFiles) {
    const sig = run("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=codec_name,width,height,pix_fmt,r_frame_rate,time_base", "-of", "csv=p=0", f]).stdout.trim();
    sigs.add(sig);
  }
  if (sigs.size > 1) {
    throw new Error(`chunk stream mismatch: ${[...sigs].join(" | ")}`);
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "stitch-"));
  const listPath = path.join(tmpDir, "concat.txt");
  const silentPath = path.join(tmpDir, `${videoId}.silent.mp4`);
  fs.writeFileSync(listPath, chunkFiles.map((f) => `file '${f.replace(/'/g, "'\\''")}'`).join("\n") + "\n", "utf-8");

  // Concat without re-encoding.
  run("ffmpeg", ["-y", "-f", "concat", "-safe", "0", "-i", listPath, "-c", "copy", "-fflags", "+genpts", silentPath]);

  // Mux audio once (if provided).
  let finalPath = silentPath;
  if (audioPath && fs.existsSync(audioPath)) {
    const muxed = path.join(tmpDir, `${videoId}.mp4`);
    run("ffmpeg", [
      "-y", "-i", silentPath, "-i", path.resolve(audioPath),
      "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2",
      ...(duration ? ["-t", String(Number(duration).toFixed(3))] : []),
      "-movflags", "+faststart", muxed,
    ]);
    finalPath = muxed;
  }
  fs.copyFileSync(finalPath, absOut);

  // Verify frame count.
  const frames = Number(ffprobeValue(absOut, "nb_frames")) || 0;
  if (totalFrames !== null && frames > 0 && Math.abs(frames - Number(totalFrames)) > 2) {
    throw new Error(`frame count mismatch: got ${frames}, expected ${totalFrames}`);
  }

  // Poster.
  if (posterPath) {
    fs.mkdirSync(path.dirname(path.resolve(posterPath)), { recursive: true });
    run("ffmpeg", ["-y", "-i", absOut, "-frames:v", "1", "-q:v", "2", path.resolve(posterPath)], { stdio: "ignore" });
  }
  // Preview webp.
  if (webpPath) {
    fs.mkdirSync(path.dirname(path.resolve(webpPath)), { recursive: true });
    // 5s animated webp at 15fps, 640px wide
    const tmpFrames = fs.mkdtempSync(path.join(os.tmpdir(), "stitch-webp-"));
    try {
      run("ffmpeg", ["-y", "-i", absOut, "-vf", "fps=15,scale=640:-1", "-q:v", "5", path.join(tmpFrames, "f_%04d.jpg")], { stdio: "ignore" });
      const py = `
import glob, os, sys
from PIL import Image
files = sorted(glob.glob(os.path.join(sys.argv[1], 'f_*.jpg')))[:75]
frames = []
for f in files:
    im = Image.open(f).convert('RGB')
    frames.append(im)
if not frames:
    raise SystemExit('no frames')
dur_ms = max(20, round(1000.0 / 15.0))
frames[0].save(sys.argv[2], format='WEBP', save_all=True, append_images=frames[1:], duration=dur_ms, loop=0, quality=78, method=3)
`;
      execFileSync(process.env.PYTHON || "python3", ["-c", py, tmpFrames, path.resolve(webpPath)]);
    } catch (e) {
      console.error("webp preview skipped:", e?.message || e);
    } finally {
      try { fs.rmSync(tmpFrames, { recursive: true, force: true }); } catch {}
    }
  }

  fs.rmSync(tmpDir, { recursive: true, force: true });
  return { ok: true, outMp4: absOut, frames };
}

if (isDirectCliRun(import.meta.url)) {
  const args = process.argv.slice(2);
  const chunksDir = getOpt(args, "--chunks-dir");
  const outMp4 = getOpt(args, "--out");
  const audio = getOpt(args, "--audio");
  const videoId = getOpt(args, "--video-id", "video");
  const fps = Number(getOpt(args, "--fps", "30"));
  const duration = getOpt(args, "--duration");
  const totalFrames = getOpt(args, "--total-frames");
  const poster = getOpt(args, "--poster");
  const webp = getOpt(args, "--webp");
  try {
    const res = stitchChunks({
      chunksDir,
      outMp4,
      audioPath: audio,
      videoId,
      fps,
      duration: duration ? Number(duration) : null,
      totalFrames: totalFrames ? Number(totalFrames) : null,
      posterPath: poster,
      webpPath: webp,
    });
    console.log(JSON.stringify(res));
  } catch (err) {
    console.error("stitch failed:", err?.message || err);
    process.exit(1);
  }
}

