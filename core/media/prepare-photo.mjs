#!/usr/bin/env node
/**
 * reelvidra-render · core/media/prepare-photo.mjs
 * Prepare a product photo for the render engine: cutout or framed fallback.
 */

import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { isDirectCliRun, resolvePythonBin, REPO_ROOT } from "../render/server.mjs";

function getOpt(args, flag, def = null) {
  const i = args.indexOf(flag);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : def;
}

export async function preparePhoto({
  input,
  output,
  width = 1080,
  height = 1080,
  mode = "auto",
  shadow = true,
  metaPath = null,
} = {}) {
  if (!input || !fs.existsSync(input)) throw new Error(`Input photo not found: ${input}`);
  fs.mkdirSync(path.dirname(path.resolve(output)), { recursive: true });
  const pyBin = resolvePythonBin({ imaging: true });
  const script = path.join(REPO_ROOT, "core/media/cutout_photo.py");
  const args = [
    script,
    "--input", path.resolve(input),
    "--output", path.resolve(output),
    "--width", String(width),
    "--height", String(height),
    "--mode", mode,
  ];
  if (!shadow) args.push("--no-shadow");
  if (metaPath) args.push("--meta", path.resolve(metaPath));

  const res = spawnSync(pyBin, args, { encoding: "utf-8", maxBuffer: 16 * 1024 * 1024 });
  if (res.status !== 0) {
    throw new Error(`prepare-photo failed: ${(res.stderr || res.stdout || "").trim()}`);
  }
  let meta = {};
  try { meta = JSON.parse((res.stdout || "").trim().split(/\r?\n/).pop()); } catch {}
  if (!fs.existsSync(output) || fs.statSync(output).size === 0) {
    throw new Error("prepare-photo did not create an output image");
  }
  return { ok: true, output: path.resolve(output), ...meta };
}

if (isDirectCliRun(import.meta.url)) {
  const args = process.argv.slice(2);
  if (!args.length) {
    console.error("Usage: node core/media/prepare-photo.mjs <input> --out <png> [--size 1080] [--mode auto|cutout|frame] [--no-shadow] [--meta out.json]");
    process.exit(1);
  }
  const input = args[0];
  const output = getOpt(args, "--out");
  if (!output) {
    console.error("Missing --out <png>");
    process.exit(1);
  }
  const size = Number(getOpt(args, "--size", "1080"));
  preparePhoto({
    input,
    output,
    width: size,
    height: size,
    mode: getOpt(args, "--mode", "auto"),
    shadow: !args.includes("--no-shadow"),
    metaPath: getOpt(args, "--meta", null),
  })
    .then((res) => console.log(JSON.stringify(res)))
    .catch((err) => {
      console.error("prepare-photo error:", err?.message || err);
      process.exit(1);
    });
}
