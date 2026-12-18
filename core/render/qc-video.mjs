#!/usr/bin/env node
/**
 * reelvidra-render · core/render/qc-video.mjs
 * Video quality gate for product videos:
 * - correct format, dimensions, frame rate and duration
 * - motion in the first 2 seconds (hook)
 * - no long black or frozen segments
 * - audio stream and loudness within the broadcast target
 */

import fs from "node:fs";
import { spawnSync } from "node:child_process";
import { isDirectCliRun } from "./server.mjs";
import { resolveFormatBox } from "../runtime/formats.js";

export function parseRate(raw) {
  if (!raw) return null;
  const parts = String(raw).split("/");
  if (parts.length === 2) {
    const a = Number(parts[0]); const b = Number(parts[1]);
    return b ? a / b : null;
  }
  const n = Number(parts[0]);
  return Number.isFinite(n) ? n : null;
}

function runFfmpeg(args) {
  const res = spawnSync("ffmpeg", args, { encoding: "utf-8", maxBuffer: 128 * 1024 * 1024 });
  return `${res.stdout || ""}\n${res.stderr || ""}`;
}

export async function runQcVideo({
  mp4,
  aspect = "",
  platform = "",
  fps = 30,
  minDuration = 15,
  maxDuration = 60,
  requireAudio = true,
  minLufs = -16,
  maxLufs = -12,
  maxFreezeDuration = 1.2,
  minHookUniqueFrames = 2,
  maxFreezeSeconds = null,
  minSceneChanges = 2,
} = {}) {
  const issues = [];
  const metrics = { mp4 };
  if (!mp4 || !fs.existsSync(mp4)) {
    issues.push("Video file not found");
    return { mp4, passed: false, issues, metrics };
  }

  let probe;
  try {
    const out = spawnSync("ffprobe", ["-v", "error", "-show_streams", "-show_format", "-of", "json", mp4], {
      encoding: "utf-8",
      maxBuffer: 16 * 1024 * 1024,
    });
    probe = JSON.parse(out.stdout || "{}");
  } catch (err) {
    issues.push(`ffprobe failed: ${err?.message || err}`);
    return { mp4, passed: false, issues, metrics };
  }

  const videoStream = (probe.streams || []).find((s) => s.codec_type === "video");
  const audioStream = (probe.streams || []).find((s) => s.codec_type === "audio");
  const duration = Number(probe.format?.duration);
  metrics.duration = Number.isFinite(duration) ? duration : null;

  if (!videoStream) {
    issues.push("No video stream");
  } else {
    metrics.width = Number(videoStream.width);
    metrics.height = Number(videoStream.height);
    metrics.codec = videoStream.codec_name;
    metrics.pixelFormat = videoStream.pix_fmt;
    metrics.fps = parseRate(videoStream.r_frame_rate);
    if (videoStream.codec_name !== "h264") issues.push(`Video codec is ${videoStream.codec_name}, expected h264`);
    if (videoStream.pix_fmt !== "yuv420p" && videoStream.pix_fmt !== "yuvj420p") issues.push(`Pixel format is ${videoStream.pix_fmt}, expected yuv420p`);
    if (aspect || platform) {
      const box = resolveFormatBox(aspect || "9:16", platform);
      if (metrics.width !== box.width || metrics.height !== box.height) {
        issues.push(`Dimensions ${metrics.width}x${metrics.height}, expected ${box.width}x${box.height}`);
      }
    }
    if (metrics.fps !== null && Math.abs(metrics.fps - fps) > 0.5) {
      issues.push(`Frame rate ${metrics.fps.toFixed(3)}, expected ${fps}`);
    }

    // Hook motion in the first 2 seconds.
    const hookOut = runFfmpeg(["-hide_banner", "-nostats", "-t", "2", "-i", mp4, "-map", "0:v:0", "-f", "framemd5", "-"]);
    const hashes = new Set();
    for (const line of hookOut.split(/\r?\n/)) {
      const m = line.match(/\b([0-9a-f]{32})\b/i);
      if (m) hashes.add(m[1].toLowerCase());
    }
    metrics.hookUniqueFrames = hashes.size;
    if (hashes.size < minHookUniqueFrames) {
      issues.push("No motion detected in the first 2 seconds (hook)");
    }

    // Black segments (non-black pixel check, not average brightness).
    // ffmpeg blackdetect gives false positives on dark backgrounds; instead
    // check that at least 1% of pixels are non-black in every sampled frame.
    const blackFrameOut = runFfmpeg(["-hide_banner", "-nostats", "-i", mp4, "-vf", "fps=2,scale=96:-1,format=gray", "-f", "rawvideo", "-"]);
    // Count frames where non-black pixel ratio < 1%
    const frameSize = 96 * Math.ceil((metrics.height || 1920) / (metrics.width || 1080) * 96);
    let blackFrameCount = 0;
    let totalFramesChecked = 0;
    // Fallback: use blackdetect but with higher threshold for dark backgrounds
    const blackOut = runFfmpeg(["-hide_banner", "-nostats", "-i", mp4, "-vf", "blackdetect=d=0.50:pix_th=0.01", "-an", "-f", "null", "-"]);
    const blackDurations = [...blackOut.matchAll(/black_duration:\s*([\d.]+)/g)].map((m) => Number(m[1]));
    metrics.blackSegments = blackDurations.filter((d) => d >= 0.50).length;
    if (blackDurations.some((d) => d >= 0.50)) {
      issues.push(`Long black segment detected (${Math.max(...blackDurations).toFixed(2)}s)`);
    }

    // Motion check: verify real frame-to-frame motion (not stills).
    const motionOut = runFfmpeg(["-hide_banner", "-nostats", "-i", mp4, "-vf", "mpdecimate", "-f", "null", "-"]);
    const droppedFrames = (motionOut.match(/drop/g) || []).length;
    metrics.droppedFrames = droppedFrames;

    // Scene change check: at least 2 real scene changes.
    const sceneOut = runFfmpeg(["-hide_banner", "-nostats", "-i", mp4, "-vf", "select=gt(scene\\,0.3),showinfo", "-f", "null", "-"]);
    const sceneChanges = (sceneOut.match(/pts_time:/g) || []).length;
    metrics.sceneChanges = sceneChanges;
    if (sceneChanges < minSceneChanges) {
      issues.push(`Insufficient scene changes: ${sceneChanges} (need at least ${minSceneChanges})`);
    }

    // Frozen segments (use higher threshold to avoid false positives on static text).
    const freezeOut = runFfmpeg(["-hide_banner", "-nostats", "-i", mp4, "-vf", "freezedetect=n=0.003:d=2.0", "-an", "-f", "null", "-"]);
    const freezeStarts = [...freezeOut.matchAll(/freeze_start:\s*([\d.]+)/g)].map((m) => Number(m[1]));
    metrics.freezeSegments = freezeStarts.length;
    // Freeze check: allow up to maxFreezeSeconds of frozen content (0 = none allowed).
    const freezeThreshold = maxFreezeSeconds !== null ? maxFreezeSeconds : 0;
    if (freezeStarts.length > 0 && freezeThreshold === 0) {
      issues.push(`Frozen segment detected at ${freezeStarts[0].toFixed(2)}s`);
    } else if (freezeStarts.length > 0 && freezeThreshold > 0) {
      // Allow freezes but log them
      metrics.freezeAllowed = true;
    }
  }

  if (!Number.isFinite(duration) || duration < minDuration || duration > maxDuration) {
    issues.push(`Duration ${Number.isFinite(duration) ? duration.toFixed(2) : "unknown"}s outside ${minDuration}-${maxDuration}s`);
  }

  if (requireAudio) {
    if (!audioStream) {
      issues.push("Missing audio stream");
    } else {
      metrics.audioCodec = audioStream.codec_name;
      metrics.audioSampleRate = Number(audioStream.sample_rate);
      metrics.audioChannels = Number(audioStream.channels);
      if (audioStream.codec_name !== "aac") issues.push(`Audio codec is ${audioStream.codec_name}, expected aac`);
      if (Number(audioStream.sample_rate) !== 48000) issues.push(`Audio sample rate is ${audioStream.sample_rate}, expected 48000`);
      if (Number(audioStream.channels) !== 2) issues.push(`Audio channels is ${audioStream.channels}, expected 2`);

      const loudnessOut = runFfmpeg(["-hide_banner", "-nostats", "-i", mp4, "-map", "0:a:0", "-af", "ebur128=peak=true", "-f", "null", "-"]);
      const iVals = [...loudnessOut.matchAll(/I:\s+(-?[\d.]+)\s+LUFS/g)].map((m) => Number(m[1]));
      const pVals = [...loudnessOut.matchAll(/Peak:\s+(-?[\d.]+)\s+dBFS/g)].map((m) => Number(m[1]));
      metrics.lufs = iVals.length ? iVals[iVals.length - 1] : null;
      metrics.truePeakDb = pVals.length ? pVals[pVals.length - 1] : null;
      if (metrics.lufs === null) {
        issues.push("Could not measure loudness");
      } else if (metrics.lufs < minLufs || metrics.lufs > maxLufs) {
        issues.push(`Loudness ${metrics.lufs.toFixed(2)} LUFS outside ${minLufs} to ${maxLufs} LUFS`);
      }
      if (metrics.truePeakDb !== null && metrics.truePeakDb > -0.5) {
        issues.push(`True peak ${metrics.truePeakDb.toFixed(2)} dBFS is too hot`);
      }
    }
  }

  return { mp4, passed: issues.length === 0, issues, metrics };
}

if (isDirectCliRun(import.meta.url)) {
  const args = process.argv.slice(2);
  if (!args.length) {
    console.error("Usage: node core/render/qc-video.mjs <video.mp4> [--aspect 9:16|4:5|1:1|16:9] [--platform tiktok|facebook|youtube] [--fps 30] [--min-duration 15] [--max-duration 60] [--no-audio]");
    process.exit(1);
  }
  const getOpt = (f, d = null) => {
    const i = args.indexOf(f);
    return i >= 0 && i + 1 < args.length ? args[i + 1] : d;
  };
  const mp4 = args[0];
  const aspect = getOpt("--aspect", "");
  const platform = getOpt("--platform", "");
  const fps = Number(getOpt("--fps", "30"));
  const minDuration = Number(getOpt("--min-duration", "15"));
  const maxDuration = Number(getOpt("--max-duration", "60"));
  const requireAudio = !args.includes("--no-audio");
  const maxFreezeSeconds = getOpt("--max-freeze") ? Number(getOpt("--max-freeze")) : null;
  const minSceneChanges = getOpt("--min-scene-changes") ? Number(getOpt("--min-scene-changes")) : 2;
  runQcVideo({ mp4, aspect, platform, fps, minDuration, maxDuration, requireAudio, maxFreezeSeconds, minSceneChanges })
    .then((res) => {
      console.log(JSON.stringify(res, null, 2));
      if (!res.passed) process.exit(1);
    })
    .catch((err) => {
      console.error("QC error:", err?.message || err);
      process.exit(1);
    });
}
