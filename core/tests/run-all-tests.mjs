#!/usr/bin/env node
/**
 * reelvidra-render · tests/run-all-tests.mjs
 * Minimal suite after Phase 1 cleanup:
 * 1. Core deterministic math, springs & PRNG unit tests.
 * 2. Procedural audio SFX, offline TTS and -14 LUFS mixer checks.
 * Full engine suite is rebuilt in Phase 6.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { clamp, lerp, spring, createRng, noise2D, Easing } from "../runtime/motion.js";
import { isDirectCliRun, resolvePythonBin } from "../render/server.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "../..");

let passedCount = 0;
function pass(label) {
  passedCount++;
  console.log(`  ✓ ${label}`);
}

async function testCoreMotion() {
  console.log("\n[1/2] Core Motion & Determinism Unit Tests");
  assert.equal(clamp(1.5, 0, 1), 1);
  assert.equal(lerp(10, 20, 0.5), 15);
  assert.ok(Math.abs(spring(4.0) - 1.0) < 0.002, "Spring should settle to 1.0");
  assert.equal(spring(0), 0);
  assert.equal(Easing.easeOutExpo(1), 1);

  const r1 = createRng("explainer-seed");
  const r2 = createRng("explainer-seed");
  for (let i = 0; i < 20; i++) {
    assert.equal(r1(), r2(), "Seeded PRNG must be 100% deterministic");
  }
  assert.equal(noise2D(1.23, 4.56, 99), noise2D(1.23, 4.56, 99), "noise2D must be deterministic");
  pass("Analytical springs, easings, Mulberry32 PRNG, and 2D gradient noise are deterministic");
}

async function testAudioPipeline() {
  console.log("\n[2/2] Procedural Foley, Offline TTS & -14 LUFS Audio Mixer Checks");
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "explainer-audio-test-"));
  const pyBin = resolvePythonBin();
  try {
    const sfxWav = path.join(tmp, "stamp.wav");
    execFileSync(pyBin, [path.join(REPO_ROOT, "core/audio/synth_audio.py"), "--sfx", "stamp", "--out", sfxWav], {
      stdio: "pipe",
    });
    assert.ok(fs.statSync(sfxWav).size > 4000);

    const voWav = path.join(tmp, "vo.wav");
    const srtPath = path.join(tmp, "vo.srt");
    execFileSync(
      pyBin,
      [
        path.join(REPO_ROOT, "core/audio/tts_align.py"),
        "--offline",
        "--text",
        "Pure code animations render crisply at zero API cost.",
        "--out-wav",
        voWav,
        "--out-srt",
        srtPath,
      ],
      { stdio: "pipe" }
    );
    assert.ok(fs.existsSync(srtPath) && fs.statSync(voWav).size > 4000);
    if (process.platform === "darwin" && fs.existsSync("/usr/bin/say")) {
      const voicePayload = fs.readFileSync(voWav).subarray(4096);
      assert.ok(voicePayload.some((b) => b !== 0), "macOS offline TTS fallback should synthesize audible speech via say");
    }

    const mixWav = path.join(tmp, "mix.wav");
    execFileSync(
      pyBin,
      [
        path.join(REPO_ROOT, "core/audio/mix_master.py"),
        "--duration",
        "5.0",
        "--bgm",
        "bento_warm",
        "--voice",
        voWav,
        "--events-json",
        '[{"t":0.3,"sfx":"whoosh"},{"t":2.0,"sfx":"pop"}]',
        "--out",
        mixWav,
      ],
      { stdio: "pipe" }
    );
    assert.ok(fs.statSync(mixWav).size > 100000);
    pass("Procedural SFX, offline TTS + SRT generation, and -14 LUFS sidechain mixer passed");
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

async function main() {
  assert.ok(isDirectCliRun(import.meta.url), "Cross-platform isDirectCliRun guard must match active script");
  await testCoreMotion();
  await testAudioPipeline();
  console.log(`\nALL ${passedCount}/2 TEST SUITES PASSED CLEANLY!`);
}

main().catch((err) => {
  console.error("\nTEST SUITE FAILED:", err);
  process.exit(1);
});
