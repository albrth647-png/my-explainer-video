import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { runQcVideo, parseRate } from "../render/qc-video.mjs";

const ffmpegAvailable = spawnSync("ffmpeg", ["-version"], { stdio: "ignore" }).status === 0;

function makeVideo(tmp, name, {
  width = 1080,
  height = 1920,
  fps = 30,
  duration = 3,
  videoFilter = "testsrc",
  audio = true,
  audioFilter = "loudnorm=I=-14:TP=-1.5:LRA=11",
  codec = "libx264",
  pixelFormat = "yuv420p",
} = {}) {
  const mp4 = path.join(tmp, name);
  const args = ["-y", "-f", "lavfi"];
  if (videoFilter === "testsrc") {
    args.push("-i", `testsrc=size=${width}x${height}:rate=${fps}:duration=${duration}`);
  } else {
    args.push("-i", `${videoFilter}=size=${width}x${height}:rate=${fps}:duration=${duration}`);
  }
  if (audio) {
    args.push("-f", "lavfi", "-i", `sine=frequency=880:duration=${duration}`);
  }
  args.push("-shortest", "-r", String(fps), "-vf", `format=${pixelFormat}`);
  args.push("-c:v", codec, "-preset", "ultrafast", "-crf", "23");
  if (audio) {
    args.push("-c:a", "aac", "-b:a", "128k", "-ar", "48000", "-ac", "2");
    if (audioFilter) args.push("-af", audioFilter);
  }
  args.push("-t", String(duration), mp4);
  execFileSync("ffmpeg", args, { stdio: "ignore" });
  return mp4;
}

test("parseRate handles slash and plain values", () => {
  assert.equal(parseRate("30/1"), 30);
  assert.equal(parseRate("30000/1001"), 30000 / 1001);
  assert.equal(parseRate("25"), 25);
  assert.equal(parseRate(""), null);
  assert.equal(parseRate("10/0"), null);
});

test("runQcVideo CLI entrypoint runs", { skip: !ffmpegAvailable }, async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "qc-cli-"));
  try {
    const mp4 = makeVideo(tmp, "cli.mp4");
    const res = spawnSync(process.execPath, [path.resolve("core/render/qc-video.mjs"), mp4, "--no-audio", "--min-duration", "1", "--max-duration", "10"], {
      encoding: "utf-8",
      cwd: path.resolve("."),
    });
    assert.equal(res.status, 0, res.stderr);
    const json = JSON.parse(res.stdout);
    assert.equal(json.passed, true);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("runQcVideo rejects a missing file", async () => {
  const result = await runQcVideo({ mp4: path.join(os.tmpdir(), "does-not-exist.mp4") });
  assert.equal(result.passed, false);
  assert.ok(result.issues.some((issue) => /not found/i.test(issue)));
});

test("runQcVideo reports ffprobe failure for a non-video file", async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "qc-bad-"));
  const bad = path.join(tmp, "bad.mp4");
  fs.writeFileSync(bad, "not a video");
  try {
    const result = await runQcVideo({ mp4: bad, requireAudio: false });
    assert.equal(result.passed, false);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("runQcVideo reports a missing video stream", { skip: !ffmpegAvailable }, async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "qc-audioonly-"));
  const mp4 = path.join(tmp, "audio.mp4");
  try {
    execFileSync("ffmpeg", ["-y", "-f", "lavfi", "-i", "sine=frequency=880:duration=2", "-c:a", "aac", "-t", "2", mp4], { stdio: "ignore" });
    const result = await runQcVideo({ mp4, requireAudio: false });
    assert.equal(result.passed, false);
    assert.ok(result.issues.some((issue) => /No video stream/i.test(issue)));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("runQcVideo accepts a valid product-style video", { skip: !ffmpegAvailable }, async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "qc-video-test-"));
  try {
    const mp4 = makeVideo(tmp, "product.mp4");
    const result = await runQcVideo({
      mp4,
      aspect: "9:16",
      platform: "tiktok",
      minDuration: 1,
      maxDuration: 10,
      minLufs: -18,
      maxLufs: -10,
    });
    assert.equal(result.passed, true, JSON.stringify(result.issues));
    assert.equal(result.metrics.width, 1080);
    assert.equal(result.metrics.height, 1920);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("runQcVideo reports invalid dimensions", { skip: !ffmpegAvailable }, async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "qc-dims-"));
  try {
    const mp4 = makeVideo(tmp, "small.mp4", { width: 640, height: 480 });
    const result = await runQcVideo({ mp4, aspect: "9:16", minDuration: 1, maxDuration: 10, requireAudio: false });
    assert.equal(result.passed, false);
    assert.ok(result.issues.some((issue) => /Dimensions/i.test(issue)));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("runQcVideo reports invalid pixel format", { skip: !ffmpegAvailable }, async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "qc-pix-"));
  try {
    const mp4 = makeVideo(tmp, "pix.mp4", { pixelFormat: "yuv422p" });
    const result = await runQcVideo({ mp4, minDuration: 1, maxDuration: 10, requireAudio: false });
    assert.equal(result.passed, false);
    assert.ok(result.issues.some((issue) => /Pixel format/i.test(issue)));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("runQcVideo reports invalid codec", { skip: !ffmpegAvailable }, async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "qc-codec-"));
  try {
    const mp4 = makeVideo(tmp, "codec.mp4", { codec: "mpeg4" });
    const result = await runQcVideo({ mp4, minDuration: 1, maxDuration: 10, requireAudio: false });
    assert.equal(result.passed, false);
    assert.ok(result.issues.some((issue) => /Video codec/i.test(issue)));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("runQcVideo reports invalid frame rate", { skip: !ffmpegAvailable }, async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "qc-fps-"));
  try {
    const mp4 = makeVideo(tmp, "fps.mp4");
    const result = await runQcVideo({ mp4, fps: 60, minDuration: 1, maxDuration: 10, requireAudio: false });
    assert.equal(result.passed, false);
    assert.ok(result.issues.some((issue) => /Frame rate/i.test(issue)));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("runQcVideo reports invalid duration", { skip: !ffmpegAvailable }, async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "qc-dur-"));
  try {
    const mp4 = makeVideo(tmp, "dur.mp4");
    const result = await runQcVideo({ mp4, minDuration: 10, maxDuration: 20, requireAudio: false });
    assert.equal(result.passed, false);
    assert.ok(result.issues.some((issue) => /outside/i.test(issue)));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("runQcVideo reports missing audio", { skip: !ffmpegAvailable }, async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "qc-noaudio-"));
  try {
    const mp4 = makeVideo(tmp, "noaudio.mp4", { audio: false });
    const result = await runQcVideo({ mp4, minDuration: 1, maxDuration: 10, requireAudio: true });
    assert.equal(result.passed, false);
    assert.ok(result.issues.some((issue) => /Missing audio/i.test(issue)));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("runQcVideo reports no hook motion", { skip: !ffmpegAvailable }, async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "qc-static-"));
  try {
    const mp4 = path.join(tmp, "static.mp4");
    execFileSync("ffmpeg", [
      "-y", "-f", "lavfi", "-i", "color=c=gray:s=1080x1920:r=30:d=3",
      "-f", "lavfi", "-i", "sine=frequency=880:duration=3",
      "-shortest", "-r", "30", "-vf", "format=yuv420p",
      "-c:v", "libx264", "-preset", "ultrafast", "-crf", "23",
      "-c:a", "aac", "-b:a", "128k", "-ar", "48000", "-ac", "2",
      "-af", "loudnorm=I=-14:TP=-1.5:LRA=11",
      "-t", "3", mp4,
    ], { stdio: "ignore" });
    const result = await runQcVideo({ mp4, minDuration: 1, maxDuration: 10, minLufs: -18, maxLufs: -10 });
    assert.equal(result.passed, false);
    assert.ok(result.issues.some((issue) => /hook/i.test(issue) || /Frozen/i.test(issue)));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("runQcVideo reports black segments", { skip: !ffmpegAvailable }, async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "qc-black-"));
  try {
    const mp4 = path.join(tmp, "black.mp4");
    execFileSync("ffmpeg", [
      "-y", "-f", "lavfi", "-i", "color=c=black:s=1080x1920:r=30:d=3",
      "-f", "lavfi", "-i", "sine=frequency=880:duration=3",
      "-shortest", "-r", "30", "-vf", "format=yuv420p",
      "-c:v", "libx264", "-preset", "ultrafast", "-crf", "23",
      "-c:a", "aac", "-b:a", "128k", "-ar", "48000", "-ac", "2",
      "-af", "loudnorm=I=-14:TP=-1.5:LRA=11",
      "-t", "3", mp4,
    ], { stdio: "ignore" });
    const result = await runQcVideo({ mp4, minDuration: 1, maxDuration: 10, minLufs: -18, maxLufs: -10 });
    assert.equal(result.passed, false);
    assert.ok(result.issues.some((issue) => /Black segment/i.test(issue)));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("runQcVideo reports hot loudness", { skip: !ffmpegAvailable }, async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "qc-hot-"));
  try {
    const mp4 = makeVideo(tmp, "hot.mp4", { audioFilter: null, audio: true });
    const hot = path.join(tmp, "hot2.mp4");
    execFileSync("ffmpeg", [
      "-y", "-f", "lavfi", "-i", "testsrc=size=1080x1920:rate=30:duration=3",
      "-f", "lavfi", "-i", "sine=frequency=880:duration=3",
      "-shortest", "-r", "30", "-vf", "format=yuv420p",
      "-c:v", "libx264", "-preset", "ultrafast", "-crf", "23",
      "-c:a", "aac", "-b:a", "128k", "-ar", "48000", "-ac", "2",
      "-af", "volume=20dB",
      "-t", "3", hot,
    ], { stdio: "ignore" });
    const result = await runQcVideo({ mp4: hot, minDuration: 1, maxDuration: 10, minLufs: -16, maxLufs: -12 });
    assert.equal(result.passed, false);
    assert.ok(result.issues.some((issue) => /Loudness|True peak/i.test(issue)));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("runQcVideo reports quiet loudness", { skip: !ffmpegAvailable }, async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "qc-quiet-"));
  try {
    const quiet = path.join(tmp, "quiet.mp4");
    execFileSync("ffmpeg", [
      "-y", "-f", "lavfi", "-i", "testsrc=size=1080x1920:rate=30:duration=3",
      "-f", "lavfi", "-i", "sine=frequency=880:duration=3",
      "-shortest", "-r", "30", "-vf", "format=yuv420p",
      "-c:v", "libx264", "-preset", "ultrafast", "-crf", "23",
      "-c:a", "aac", "-b:a", "128k", "-ar", "48000", "-ac", "2",
      "-af", "volume=-40dB",
      "-t", "3", quiet,
    ], { stdio: "ignore" });
    const result = await runQcVideo({ mp4: quiet, minDuration: 1, maxDuration: 10, minLufs: -16, maxLufs: -12 });
    assert.equal(result.passed, false);
    assert.ok(result.issues.some((issue) => /Loudness/i.test(issue)));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("runQcVideo reports invalid audio codec", { skip: !ffmpegAvailable }, async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "qc-acodec-"));
  try {
    const mp4 = path.join(tmp, "mp3audio.mp4");
    execFileSync("ffmpeg", [
      "-y", "-f", "lavfi", "-i", "testsrc=size=1080x1920:rate=30:duration=3",
      "-f", "lavfi", "-i", "sine=frequency=880:duration=3",
      "-shortest", "-r", "30", "-vf", "format=yuv420p",
      "-c:v", "libx264", "-preset", "ultrafast", "-crf", "23",
      "-c:a", "mp3", "-b:a", "128k", "-ar", "48000", "-ac", "2",
      "-t", "3", mp4,
    ], { stdio: "ignore" });
    const result = await runQcVideo({ mp4, minDuration: 1, maxDuration: 10 });
    assert.equal(result.passed, false);
    assert.ok(result.issues.some((issue) => /Audio codec/i.test(issue)));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("runQcVideo reports invalid sample rate", { skip: !ffmpegAvailable }, async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "qc-sr-"));
  try {
    const mp4 = path.join(tmp, "sr.mp4");
    execFileSync("ffmpeg", [
      "-y", "-f", "lavfi", "-i", "testsrc=size=1080x1920:rate=30:duration=3",
      "-f", "lavfi", "-i", "sine=frequency=880:duration=3",
      "-shortest", "-r", "30", "-vf", "format=yuv420p",
      "-c:v", "libx264", "-preset", "ultrafast", "-crf", "23",
      "-c:a", "aac", "-b:a", "128k", "-ar", "22050", "-ac", "2",
      "-t", "3", mp4,
    ], { stdio: "ignore" });
    const result = await runQcVideo({ mp4, minDuration: 1, maxDuration: 10 });
    assert.equal(result.passed, false);
    assert.ok(result.issues.some((issue) => /sample rate/i.test(issue)));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("runQcVideo reports invalid channel count", { skip: !ffmpegAvailable }, async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "qc-ch-"));
  try {
    const mp4 = path.join(tmp, "mono.mp4");
    execFileSync("ffmpeg", [
      "-y", "-f", "lavfi", "-i", "testsrc=size=1080x1920:rate=30:duration=3",
      "-f", "lavfi", "-i", "sine=frequency=880:duration=3",
      "-shortest", "-r", "30", "-vf", "format=yuv420p",
      "-c:v", "libx264", "-preset", "ultrafast", "-crf", "23",
      "-c:a", "aac", "-b:a", "128k", "-ar", "48000", "-ac", "1",
      "-t", "3", mp4,
    ], { stdio: "ignore" });
    const result = await runQcVideo({ mp4, minDuration: 1, maxDuration: 10 });
    assert.equal(result.passed, false);
    assert.ok(result.issues.some((issue) => /channels/i.test(issue)));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
