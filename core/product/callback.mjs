#!/usr/bin/env node
/**
 * reelvidra-render · core/product/callback.mjs
 * Notify the Worker that a render finished or failed.
 * Uses Authorization: Bearer WORKER_TOKEN (AD-017). Never logs the token.
 */

import fs from "node:fs";
import { isDirectCliRun } from "../render/server.mjs";

function requireVideoId(value) {
  if (typeof value !== "string" || !/^[A-Za-z0-9_-]{1,80}$/.test(value)) {
    throw new Error("Invalid or missing video_id");
  }
  return value;
}

function requireHttpUrl(raw, name) {
  const url = new URL(raw);
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error(`${name} must be http(s)`);
  return url.toString().replace(/\/+$/, "");
}

export async function sendRenderCallback({
  workerUrl,
  token,
  videoId,
  status = "done",
  driveLink = "",
  errorMessage = "",
  progress = status === "done" ? 100 : 0,
  stage = status === "done" ? "done" : "failed",
  width,
  height,
  durationSeconds,
  fileSize,
  contentType,
  fetchImpl = fetch,
} = {}) {
  const base = requireHttpUrl(workerUrl || process.env.WORKER_URL || "", "WORKER_URL");
  const authToken = token || process.env.WORKER_TOKEN || "";
  if (!authToken) throw new Error("WORKER_TOKEN is required");
  const id = requireVideoId(videoId || process.env.VIDEO_ID || "");
  if (!["done", "failed"].includes(status)) throw new Error("status must be done or failed");
  if (status === "done" && !driveLink) throw new Error("driveLink is required when status=done");

  const payload = status === "done"
    ? {
        status: "done",
        drive_link: driveLink,
        progress: 100,
        stage,
        ...(width !== undefined ? { width: Number(width) } : {}),
        ...(height !== undefined ? { height: Number(height) } : {}),
        ...(durationSeconds !== undefined ? { duration_seconds: Number(durationSeconds) } : {}),
        ...(fileSize !== undefined ? { file_size: Number(fileSize) } : {}),
        ...(contentType ? { content_type: String(contentType) } : {}),
      }
    : { status: "failed", error_message: String(errorMessage || "render failed").slice(0, 300), progress: 0, stage };

  const endpoint = `${base}/api/videos/${encodeURIComponent(id)}/complete`;
  let response;
  try {
    response = await fetchImpl(endpoint, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${authToken}`,
        "Content-Type": "application/json",
        "User-Agent": "reelvidra-render/4",
      },
      body: JSON.stringify(payload),
    });
  } catch (err) {
    throw new Error(`Callback request failed: ${err?.message || err}`);
  }
  const body = await response.text().catch(() => "");
  if (!response.ok) {
    throw new Error(`Callback returned HTTP ${response.status}: ${body.slice(0, 200)}`);
  }
  return { ok: true, status: response.status, videoId: id, response: body.slice(0, 300) };
}

function getOpt(args, flag, def = null) {
  const i = args.indexOf(flag);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : def;
}

if (isDirectCliRun(import.meta.url)) {
  const args = process.argv.slice(2);
  if (!args.length || args.includes("--help")) {
    console.log("Usage: node core/product/callback.mjs --video-id ID --status done|failed [--drive-link URL] [--error TEXT] [--error-file path]");
    process.exit(0);
  }
  try {
    const errorFile = getOpt(args, "--error-file");
    let errorMessage = getOpt(args, "--error", "");
    if (!errorMessage && errorFile && fs.existsSync(errorFile)) {
      errorMessage = fs.readFileSync(errorFile, "utf-8").trim().slice(0, 300);
    }
    const res = await sendRenderCallback({
      workerUrl: getOpt(args, "--worker-url") || process.env.WORKER_URL || "",
      token: process.env.WORKER_TOKEN || "",
      videoId: getOpt(args, "--video-id") || process.env.VIDEO_ID || "",
      status: getOpt(args, "--status", "done"),
      driveLink: getOpt(args, "--drive-link", ""),
      errorMessage,
      width: getOpt(args, "--width"),
      height: getOpt(args, "--height"),
      durationSeconds: getOpt(args, "--duration-seconds"),
      fileSize: getOpt(args, "--file-size"),
      contentType: getOpt(args, "--content-type"),
    });
    console.log(JSON.stringify(res));
  } catch (err) {
    console.error("callback error:", err?.message || err);
    process.exit(1);
  }
}
