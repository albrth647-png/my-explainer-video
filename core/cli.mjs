#!/usr/bin/env node
/**
 * reelvidra-render · core/cli.mjs
 * Minimal engine CLI: render, qa, preview.
 */

import fs from "node:fs";
import path from "node:path";
import { REPO_ROOT, startStaticServer } from "./render/server.mjs";

function getOpt(args, flag, def = null) {
  const idx = args.indexOf(flag);
  return idx >= 0 && idx + 1 < args.length ? args[idx + 1] : def;
}

function printHelp() {
  let version = "0.0.0";
  try {
    version = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, "package.json"), "utf-8")).version;
  } catch {
    // ignore missing package metadata
  }
  console.log(`
  reelvidra-render v${version} — motor determinista para videos de producto

  COMANDOS:
    render <html> [--out <video.mp4>] [--aspect 9:16|4:5|1:1|16:9] [--platform tiktok|facebook|youtube]
                  [--fps 30] [--duration <seg>] [--scale 1] [--webp <preview.webp>] [--poster <poster.webp>] [--audio <audio.wav>]
    qa <html> [--aspect both|9:16|4:5|1:1|16:9] [--platform tiktok|facebook|youtube] [--samples 8]
    preview [dir] [--port 4173]
    help
`);
}

async function runRender(args) {
  const target = args[0];
  if (!target || target.startsWith("--")) {
    console.error("Falta el HTML: render <html> [opciones]");
    process.exit(1);
  }
  const { renderExplainer } = await import("./render/render-video.mjs");
  const out = getOpt(args, "--out") || path.resolve(process.cwd(), "out", `${path.basename(target).replace(/\.html?$/i, "")}.mp4`);
  const res = await renderExplainer({
    target,
    aspect: getOpt(args, "--aspect", "9:16"),
    platform: getOpt(args, "--platform", ""),
    fps: Number(getOpt(args, "--fps", "30")),
    duration: getOpt(args, "--duration") ? Number(getOpt(args, "--duration")) : null,
    scale: Number(getOpt(args, "--scale", "1")),
    outMp4: out,
    outWebp: getOpt(args, "--webp"),
    outPoster: getOpt(args, "--poster"),
    audioPath: getOpt(args, "--audio"),
  });
  console.log(JSON.stringify({ ok: true, ...res }));
}

async function runQa(args) {
  const target = args[0];
  if (!target || target.startsWith("--")) {
    console.error("Falta el HTML: qa <html> [--aspect both|9:16|16:9] [--samples 8]");
    process.exit(1);
  }
  const { runReadcheck } = await import("./render/readcheck.mjs");
  const aspectOpt = getOpt(args, "--aspect", "both");
  const aspects = aspectOpt === "both" ? ["9:16", "16:9"] : [aspectOpt];
  const platform = getOpt(args, "--platform", "");
  const samples = Number(getOpt(args, "--samples", "8"));
  const rep = await runReadcheck({ target, aspects, samples, platform });
  console.log(JSON.stringify(rep, null, 2));
  if (!rep.passed) process.exit(1);
}

async function runPreview(args) {
  const first = args[0] && !args[0].startsWith("--") ? args[0] : null;
  const rootDir = first ? path.resolve(first) : process.cwd();
  const port = Number(getOpt(args, "--port", "4173"));
  const srv = await startStaticServer({ rootDir, port });
  console.log(`reelvidra-render preview en ${srv.baseUrl} (Ctrl+C para salir)`);
}

async function main() {
  const args = process.argv.slice(2);
  if (!args.length || ["--help", "-h", "help"].includes(args[0])) {
    printHelp();
    return;
  }
  const [cmd, ...rest] = args;
  if (cmd === "render") return runRender(rest);
  if (cmd === "qa") return runQa(rest);
  if (cmd === "preview" || cmd === "serve") return runPreview(rest);
  console.error(`Comando desconocido: ${cmd}. Usa --help.`);
  process.exit(1);
}

main().catch((err) => {
  console.error("reelvidra-render error:", err?.message || err);
  process.exit(1);
});
