#!/usr/bin/env node
/**
 * explainer-video · core/render/readcheck.mjs
 * Automated Visual QA Gate:
 * 1. Verifies text bounding boxes stay inside the platform safe area.
 * 2. Detects accidental text-on-text overlap collisions.
 * 3. Verifies minimum text size and readable contrast.
 * 4. Verifies frame motion variance (catches blank/black renders and frozen slideshows).
 */

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { startStaticServer, REPO_ROOT, isDirectCliRun, resolvePythonBin } from "./server.mjs";
import { launchHeadlessBrowser, resolveTargetUrl } from "./browser.mjs";
import { normalizeAspect, normalizePlatform, resolveFormatBox, isFormatSupported } from "../runtime/formats.js";

const SMALL_TEXT_ROLES = new Set(["chip", "stamp", "footnote", "meta", "decorative", "hud", "label"]);

function overlapMetrics(a, b) {
  const ix0 = Math.max(a.x0, b.x0);
  const iy0 = Math.max(a.y0, b.y0);
  const ix1 = Math.min(a.x1, b.x1);
  const iy1 = Math.min(a.y1, b.y1);
  const iw = Math.max(0, ix1 - ix0);
  const ih = Math.max(0, iy1 - iy0);
  const inter = iw * ih;
  if (inter <= 0) return 0;
  const areaA = Math.max(1, (a.x1 - a.x0) * (a.y1 - a.y0));
  const areaB = Math.max(1, (b.x1 - b.x0) * (b.y1 - b.y0));
  return inter / Math.min(areaA, areaB);
}

export async function runReadcheck({
  target,
  aspects = ["9:16", "16:9"],
  samples = 8,
  platform = "",
  minTextHeight = 24,
  browserInstance = null,
} = {}) {
  const resolved = resolveTargetUrl(target, "", REPO_ROOT);
  const srv = await startStaticServer({ rootDir: REPO_ROOT, extraMount: resolved.extraMount });
  const ownBrowser = !browserInstance;
  const browser = browserInstance || (await launchHeadlessBrowser());

  const report = { target, platform: normalizePlatform(platform) || null, passed: true, aspects: {} };

  try {
    for (const aspect of aspects) {
      const box = resolveFormatBox(aspect, platform);
      const baseW = box.width;
      const baseH = box.height;
      const normPlatform = normalizePlatform(platform);
      const context = await browser.newContext({ viewport: { width: baseW, height: baseH }, deviceScaleFactor: 0.5 });
      const page = await context.newPage();

      const pageErrors = [];
      page.on("pageerror", (e) => pageErrors.push(e.message));

      const extraQ = resolved.extraQuery ? `&${resolved.extraQuery}` : "";
      const platformQ = normPlatform ? `&platform=${encodeURIComponent(normPlatform)}` : "";
      const url = `${srv.baseUrl}${resolved.urlPath}?aspect=${encodeURIComponent(normalizeAspect(aspect))}&capture=1${platformQ}${extraQ}`;
      await page.goto(url, { waitUntil: "networkidle", timeout: 25000 });
      await page.waitForFunction(() => window.READY === true && typeof window.__EXPLAINER_READCHECK__ === "function", null, {
        timeout: 12000,
      });

      const dur = await page.evaluate(() => window.DUR || 12);
      const issues = [];
      if (pageErrors.length) {
        issues.push(...pageErrors.map((m) => `JS pageerror: ${m}`));
      }
      if (normPlatform && !isFormatSupported(normPlatform, aspect)) {
        issues.push(`[${normalizeAspect(aspect)}] Format is not defined for platform ${normPlatform}`);
      }

      const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "readcheck-"));
      const shotPaths = [];
      const sampleData = [];

      for (let i = 0; i < samples; i++) {
        const t = Number((((i + 0.45) / samples) * dur).toFixed(2));
        const snap = await page.evaluate((sec) => window.__EXPLAINER_READCHECK__(sec), t);
        const safe = snap.safe || box.safe;
        const edgePad = 2;

        for (const text of snap.texts) {
          if (text.alpha < 0.45) continue;
          if (text.x0 < safe.left - edgePad || text.x1 > safe.right + edgePad ||
              text.y0 < safe.top - edgePad || text.y1 > safe.bottom + edgePad) {
            issues.push(
              `[t=${t}s ${normalizeAspect(aspect)}] Text out of safe area: "${text.text.slice(0, 32)}" (${text.x0},${text.y0})-(${text.x1},${text.y1}) vs safe ${safe.left},${safe.top}-${safe.right},${safe.bottom}`
            );
          }
          const height = text.y1 - text.y0;
          const role = text.role || "body";
          if (!SMALL_TEXT_ROLES.has(role) && height < minTextHeight) {
            issues.push(
              `[t=${t}s ${normalizeAspect(aspect)}] Text too small (${height}px): "${text.text.slice(0, 32)}"`
            );
          }
        }

        for (let a = 0; a < snap.texts.length; a++) {
          for (let b = a + 1; b < snap.texts.length; b++) {
            const ta = snap.texts[a];
            const tb = snap.texts[b];
            if (ta.alpha < 0.55 || tb.alpha < 0.55) continue;
            if (ta.role === "stamp" || tb.role === "stamp") continue;
            const ratio = overlapMetrics(ta, tb);
            if (ratio > 0.32) {
              issues.push(
                `[t=${t}s ${normalizeAspect(aspect)}] Text collision (${Math.round(ratio * 100)}%): "${ta.text.slice(0, 24)}" overlaps "${tb.text.slice(0, 24)}"`
              );
            }
          }
        }

        // Slice C: strict caption-vs-component collision check.
        // Subtitles must never cover titles, prices, chips or feature callouts.
        const captions = snap.texts.filter((x) => x.role === "caption");
        const components = snap.texts.filter((x) => x.role && x.role !== "caption" && x.role !== "stamp");
        for (const cap of captions) {
          if (cap.alpha < 0.55) continue;
          for (const comp of components) {
            if (comp.alpha < 0.55) continue;
            const ratio = overlapMetrics(cap, comp);
            if (ratio > 0.1) {
              issues.push(
                `[t=${t}s ${normalizeAspect(aspect)}] Caption covers ${comp.role} (${Math.round(ratio * 100)}%): "${cap.text.slice(0, 24)}" over "${comp.text.slice(0, 24)}"`
              );
            }
          }
        }

        const shotPath = path.join(tmpDir, `s_${i}.jpg`);
        fs.writeFileSync(shotPath, await page.screenshot({ type: "jpeg", quality: 75 }));
        shotPaths.push(shotPath);
        sampleData.push({ t, img: shotPath, texts: snap.texts, width: snap.width, height: snap.height });
      }

      const payloadPath = path.join(tmpDir, "samples.json");
      fs.writeFileSync(payloadPath, JSON.stringify(sampleData));
      const visualStats = checkVisualStats(payloadPath, shotPaths, minTextHeight);
      fs.rmSync(tmpDir, { recursive: true, force: true });

      if (visualStats.minStd < 4.5) {
        issues.push(`[${normalizeAspect(aspect)}] Blank or near-uniform frame detected (pixel std=${visualStats.minStd.toFixed(2)})`);
      }
      if (visualStats.maxDiff < 1.2) {
        issues.push(`[${normalizeAspect(aspect)}] Frozen/static output detected across timeline (motion diff=${visualStats.maxDiff.toFixed(2)})`);
      }
      for (const contrast of visualStats.contrastIssues || []) {
        issues.push(
          `[t=${contrast.time}s ${normalizeAspect(aspect)}] Low contrast (${Number(contrast.ratio).toFixed(2)}:1) for "${String(contrast.text).slice(0, 32)}"`
        );
      }

      const aspectPassed = issues.length === 0;
      if (!aspectPassed) report.passed = false;
      report.aspects[normalizeAspect(aspect)] = {
        platform: normPlatform || null,
        passed: aspectPassed,
        duration: dur,
        minPixelStd: Number(visualStats.minStd.toFixed(2)),
        maxMotionDiff: Number(visualStats.maxDiff.toFixed(2)),
        issues,
      };

      await context.close();
    }

    return report;
  } finally {
    if (ownBrowser) await browser.close();
    await srv.close();
  }
}

function checkVisualStats(payloadPath, shotPaths, minTextHeight) {
  const py = `
import json, sys, re
import numpy as np
from PIL import Image

samples = json.load(open(sys.argv[1]))
min_h = int(sys.argv[2]) if len(sys.argv) > 2 else 24

def parse_color(s):
    s = str(s or "").strip().lower()
    if s.startswith("#"):
        hexv = s[1:]
        if len(hexv) == 3:
            hexv = "".join(c * 2 for c in hexv)
        if len(hexv) == 6:
            return (int(hexv[0:2], 16), int(hexv[2:4], 16), int(hexv[4:6], 16), 1.0)
    m = re.match(r"rgba?\\(([^)]+)\\)", s)
    if m:
        parts = [p.strip() for p in m.group(1).split(",")]
        r = int(float(parts[0])); g = int(float(parts[1])); b = int(float(parts[2]))
        a = float(parts[3]) if len(parts) > 3 else 1.0
        return (r, g, b, a)
    return (255, 255, 255, 1.0)

def rel_lum(r, g, b):
    def lin(v):
        v = v / 255.0
        return v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)

arrs = []
contrast_issues = []
for s in samples:
    im = Image.open(s["img"]).convert("RGB")
    arrs.append(np.asarray(im.convert("L"), dtype=np.float32))
    sx = im.width / max(1, s["width"])
    sy = im.height / max(1, s["height"])
    for box in s.get("texts", []):
        if box.get("alpha", 1.0) < 0.45:
            continue
        role = box.get("role", "body")
        if role in {"chip", "stamp", "footnote", "meta", "decorative", "hud", "label"}:
            continue
        height = box["y1"] - box["y0"]
        r, g, b, a = parse_color(box.get("color", ""))
        if a < 0.45:
            continue
        points = [
            (box["x0"] - 6, (box["y0"] + box["y1"]) / 2.0),
            (box["x1"] + 6, (box["y0"] + box["y1"]) / 2.0),
            ((box["x0"] + box["x1"]) / 2.0, box["y0"] - 6),
            ((box["x0"] + box["x1"]) / 2.0, box["y1"] + 6),
        ]
        pixels = []
        for (x, y) in points:
            px = int(round(x * sx)); py = int(round(y * sy))
            if 0 <= px < im.width and 0 <= py < im.height:
                pixels.append(im.getpixel((px, py)))
        if len(pixels) < 2:
            continue
        bg = np.median(np.array(pixels, dtype=np.float32), axis=0)
        tr = bg[0] * (1.0 - a) + r * a
        tg = bg[1] * (1.0 - a) + g * a
        tb = bg[2] * (1.0 - a) + b * a
        ltext = rel_lum(tr, tg, tb)
        lbg = rel_lum(bg[0], bg[1], bg[2])
        ratio = (max(ltext, lbg) + 0.05) / (min(ltext, lbg) + 0.05)
        threshold = 3.0 if height >= 28 else 4.5
        if ratio < threshold:
            contrast_issues.append({"time": s["t"], "text": box.get("text", ""), "ratio": round(float(ratio), 2), "height": height})

stds = [float(a.std()) for a in arrs]
diffs = [float(np.abs(arrs[i + 1] - arrs[i]).mean()) for i in range(len(arrs) - 1)] if len(arrs) > 1 else [10.0]
print(json.dumps({"minStd": min(stds) if stds else 0.0, "maxDiff": max(diffs) if diffs else 0.0, "contrastIssues": contrast_issues}))
`;
  const out = execFileSync(resolvePythonBin({ imaging: true }), ["-c", py, payloadPath, String(minTextHeight)], { encoding: "utf-8" });
  return JSON.parse(out.trim());
}

if (isDirectCliRun(import.meta.url)) {
  const args = process.argv.slice(2);
  if (!args.length) {
    console.error("Usage: node core/render/readcheck.mjs <style-or-html> [--aspect both|9:16|4:5|1:1|16:9] [--platform tiktok|facebook|youtube] [--samples 8]");
    process.exit(1);
  }
  const target = args[0];
  const getOpt = (f, d = null) => {
    const i = args.indexOf(f);
    return i >= 0 && i + 1 < args.length ? args[i + 1] : d;
  };
  const aspectOpt = getOpt("--aspect", "both");
  const platform = getOpt("--platform", "");
  const aspects = aspectOpt === "both"
    ? ["9:16", "16:9"]
    : [aspectOpt];
  const samples = Number(getOpt("--samples", "8"));
  runReadcheck({ target, aspects, samples, platform })
    .then((rep) => {
      console.log(JSON.stringify(rep, null, 2));
      if (!rep.passed) process.exit(1);
    })
    .catch((err) => {
      console.error("Readcheck error:", err.message);
      process.exit(1);
    });
}
