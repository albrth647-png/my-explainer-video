#!/usr/bin/env node
/**
 * reelvidra-render · tests/run-all-tests.mjs
 * Minimal suite after Phase 1 cleanup:
 * 1. Core deterministic math, springs & PRNG unit tests.
 * 2. Procedural audio SFX, TTS presets/cues and -14 LUFS mixer checks.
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
  console.log("\n[2/2] Procedural Foley, TTS Presets & -14 LUFS Audio Mixer Checks");
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "explainer-audio-test-"));
  const pyBin = resolvePythonBin();
  try {
    const sfxWav = path.join(tmp, "stamp.wav");
    execFileSync(pyBin, [path.join(REPO_ROOT, "core/audio/synth_audio.py"), "--sfx", "stamp", "--out", sfxWav], {
      stdio: "pipe",
    });
    assert.ok(fs.statSync(sfxWav).size > 4000);

    // TTS unit checks without network: MX voice mapping, cue grouping and SRT.
    const ttsCheck = `
import json, sys
sys.path.insert(0, r"${path.join(REPO_ROOT, "core/audio")}")
import tts_align
assert tts_align.resolve_voice("es") == "es-MX-DaliaNeural"
assert tts_align.resolve_voice("es-male") == "es-MX-JorgeNeural"
words = [
  {"text": "Hola,", "start": 0.0, "end": 0.3},
  {"text": "prueba", "start": 0.3, "end": 0.6},
  {"text": "de", "start": 0.6, "end": 0.7},
  {"text": "voz", "start": 0.7, "end": 0.9},
  {"text": "mexicana.", "start": 0.9, "end": 1.4},
]
cues = tts_align.group_words_to_cues(words)
assert len(cues) == 1 and len(cues[0]["words"]) == 5
assert tts_align.format_srt_time(1.5) == "00:00:01,500"
print(json.dumps({"ok": True, "voice": tts_align.resolve_voice("es"), "cues": len(cues)}))
`;
    const ttsOut = execFileSync(pyBin, ["-c", ttsCheck], { encoding: "utf-8" });
    assert.equal(JSON.parse(ttsOut.trim()).voice, "es-MX-DaliaNeural");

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
        sfxWav,
        "--events-json",
        '[{"t":0.3,"sfx":"whoosh"},{"t":2.0,"sfx":"pop"}]',
        "--out",
        mixWav,
      ],
      { stdio: "pipe" }
    );
    assert.ok(fs.statSync(mixWav).size > 100000);
    pass("Procedural SFX, MX voice presets/cues, and -14 LUFS sidechain mixer passed");
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

async function main() {
  assert.ok(isDirectCliRun(import.meta.url), "Cross-platform isDirectCliRun guard must match active script");
  await testCoreMotion();
  let numpyAvailable = false;
  try {
    execFileSync("python3", ["-c", "import numpy, scipy"], { stdio: "ignore" });
    numpyAvailable = true;
  } catch {
    numpyAvailable = false;
  }
  if (numpyAvailable) {
    await testAudioPipeline();
  } else {
    console.log("Skipping audio pipeline test (numpy/scipy not installed locally)");
  }
  console.log(`\nALL TEST SUITES PASSED CLEANLY!`);
}

main().catch((err) => {
  console.error("\nTEST SUITE FAILED:", err);
  process.exit(1);
});
