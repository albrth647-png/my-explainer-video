#!/usr/bin/env node
/**
 * reelvidra-render · core/product/prepare-assets.mjs
 * Fetch and prepare job assets:
 * - allowlisted https photo URLs or repo-relative files
 * - cutout + contact shadow via core/media/cutout_photo.py (auto fallback to frame)
 * - optional logo copy
 */

import fs from "node:fs";
import path from "node:path";
import { REPO_ROOT, isDirectCliRun } from "../render/server.mjs";
import { preparePhoto } from "../media/prepare-photo.mjs";
import { validateJob } from "./job.schema.mjs";

const MAX_BYTES = 20 * 1024 * 1024;
const REDIRECT_LIMIT = 3;
const IMAGE_TYPES = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};

export function isAllowedRemoteAssetUrl(rawUrl) {
  let url;
  try {
    url = new URL(rawUrl);
  } catch {
    return false;
  }
  if (url.protocol !== "https:") return false;
  const host = url.hostname.toLowerCase();
  if (host === "raw.githubusercontent.com") return true;
  if (host === "drive.google.com") return true;
  if (host === "gat.relvidra.workers.dev" && url.pathname.startsWith("/api/videos/photos/")) return true;
  return false;
}

async function downloadImage(url, outBasePath) {
  let current = url;
  let response = null;
  for (let hop = 0; hop <= REDIRECT_LIMIT; hop++) {
    if (!isAllowedRemoteAssetUrl(current)) throw new Error(`Asset URL is not allowed: ${current}`);
    response = await fetch(current, { redirect: "manual", headers: { "User-Agent": "reelvidra-render/4" } });
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      if (hop === REDIRECT_LIMIT) throw new Error("Too many redirects fetching asset");
      const location = response.headers.get("location");
      if (!location) throw new Error("Redirect without Location header");
      current = new URL(location, current).toString();
      continue;
    }
    break;
  }
  if (!response || !response.ok) throw new Error(`Asset download failed (${response?.status || "no response"}): ${current}`);
  const contentType = (response.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  const ext = IMAGE_TYPES[contentType];
  if (!ext) throw new Error(`Unsupported asset content type: ${contentType || "unknown"}`);
  const sizeHeader = Number(response.headers.get("content-length") || "0");
  if (sizeHeader > MAX_BYTES) throw new Error("Asset file is too large (max 20 MB)");

  const outPath = `${outBasePath}${ext}`;
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const reader = response.body.getReader();
  const fd = fs.openSync(outPath, "w");
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_BYTES) {
        await reader.cancel().catch(() => {});
        throw new Error("Asset download exceeds 20 MB");
      }
      fs.writeSync(fd, Buffer.from(value));
    }
  } catch (err) {
    fs.closeSync(fd);
    fs.rmSync(outPath, { force: true });
    throw err;
  }
  fs.closeSync(fd);
  if (total === 0) {
    fs.rmSync(outPath, { force: true });
    throw new Error("Downloaded asset is empty");
  }
  return outPath;
}

function resolveLocalAsset(relPath, repoRoot) {
  const root = path.resolve(repoRoot);
  const abs = path.resolve(root, relPath);
  if (abs !== root && !abs.startsWith(root + path.sep)) {
    throw new Error(`Local asset escapes the repo root: ${relPath}`);
  }
  if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) {
    throw new Error(`Local asset not found: ${relPath}`);
  }
  return abs;
}

async function resolveAssetInput(assetPath, repoRoot, tmpBase) {
  if (/^https:\/\//.test(assetPath)) return downloadImage(assetPath, tmpBase);
  return resolveLocalAsset(assetPath, repoRoot);
}

/**
 * Prepare all photos and the optional logo for a validated job.
 */
export async function prepareJobAssets({ job: rawJob, outDir, repoRoot = REPO_ROOT } = {}) {
  if (!outDir) throw new Error("outDir is required");
  const job = validateJob(rawJob);
  const outAbs = path.resolve(outDir);
  const rawDir = path.join(outAbs, "raw");
  const photosDir = path.join(outAbs, "photos");
  const assetsDir = path.join(outAbs, "assets");
  fs.mkdirSync(rawDir, { recursive: true });
  fs.mkdirSync(photosDir, { recursive: true });
  fs.mkdirSync(assetsDir, { recursive: true });

  const photos = [];
  for (let i = 0; i < job.photos.length; i++) {
    const photo = job.photos[i];
    const rawPath = await resolveAssetInput(photo.path, repoRoot, path.join(rawDir, `photo-${i + 1}`));
    const metaPath = path.join(rawDir, `photo-${i + 1}.meta.json`);
    const outPath = path.join(photosDir, `photo-${i + 1}.png`);
    const res = await preparePhoto({
      input: rawPath,
      output: outPath,
      width: 1080,
      height: 1080,
      mode: photo.cutout ? "auto" : "frame",
      shadow: true,
      metaPath,
    });
    photos.push({ source: photo.path, prepared: outPath, requestedCutout: photo.cutout, mode: res.mode || null });
  }

  let logo = null;
  if (job.logo) {
    const rawLogo = await resolveAssetInput(job.logo, repoRoot, path.join(assetsDir, "logo-raw"));
    const ext = path.extname(rawLogo).toLowerCase();
    if (![".png", ".jpg", ".jpeg", ".webp"].includes(ext)) {
      throw new Error(`Unsupported logo extension: ${ext || "none"}`);
    }
    const outLogo = path.join(assetsDir, `logo-source${ext === ".jpeg" ? ".jpg" : ext}`);
    fs.copyFileSync(rawLogo, outLogo);
    logo = outLogo;
  }

  const manifest = {
    ok: true,
    photos,
    logo,
    photoFiles: photos.map((p) => p.prepared),
  };
  const manifestPath = path.join(outAbs, "assets-manifest.json");
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), "utf-8");
  return { ...manifest, manifestPath };
}

function getOpt(args, flag, def = null) {
  const i = args.indexOf(flag);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : def;
}

if (isDirectCliRun(import.meta.url)) {
  const args = process.argv.slice(2);
  if (!args.length || args.includes("--help")) {
    console.log("Usage: node core/product/prepare-assets.mjs --job job.json --out-dir work/prepared");
    process.exit(0);
  }
  try {
    const jobFile = getOpt(args, "--job");
    if (!jobFile) throw new Error("Missing --job <job.json>");
    const job = JSON.parse(fs.readFileSync(jobFile, "utf-8"));
    const res = await prepareJobAssets({ job, outDir: getOpt(args, "--out-dir", "work/prepared") });
    console.log(JSON.stringify(res));
  } catch (err) {
    console.error("prepare-assets error:", err?.message || err);
    process.exit(1);
  }
}
