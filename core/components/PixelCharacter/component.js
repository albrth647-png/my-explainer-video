import { assertLibs } from "../../lib/adapters/explainer.js";

// Modern pixel art palette (limited, hue-shifted).
// 0 = transparent. Keep this list small and consistent across frames.
const PALETTE = [
  null,        // 0 transparent
  "#1a1a2e",   // 1 outline
  "#22d3ee",   // 2 body main (cyan)
  "#0e7490",   // 3 body dark (shadow, cooler)
  "#67e8f9",   // 4 body highlight (warm light)
  "#ffffff",   // 5 eye white
  "#1a1a2e",   // 6 pupil
  "#f43f5e",   // 7 mouth
  "#fbbf24",   // 8 cheek accent
];

// 16x16 frames. Each frame is an array of 16 strings of length 16.
// Digits index into PALETTE. Space = transparent.
const FRAMES = {
  idle1: [
    "    11111111    ",
    "  112222222211  ",
    " 1222222222221 ",
    "122224444222221",
    "122245555422221",
    "122245555422221",
    "122224444222221",
    "122222222222221",
    "122222772222221",
    "122222772222221",
    " 1222222222221 ",
    "  12222222221  ",
    "  11111111111  ",
    "  13333333331  ",
    "  13333333331  ",
    "   111111111   ",
  ],
  idle2: [
    "    11111111    ",
    "  112222222211  ",
    " 1222222222221 ",
    "122222222222221",
    "122224444222221",
    "122245555422221",
    "122245555422221",
    "122224444222221",
    "122222772222221",
    "122222772222221",
    " 1222222222221 ",
    "  12222222221  ",
    "  12222222221  ",
    "  11111111111  ",
    "  13333333331  ",
    "  13333333331  ",
  ],
  talk1: [
    "    11111111    ",
    "  112222222211  ",
    " 1222222222221 ",
    "122224444222221",
    "122245555422221",
    "122245555422221",
    "122224444222221",
    "122222666622221",
    "1222266666622221".slice(0, 16),
    "122222666622221",
    " 1222222222221 ",
    "  12222222221  ",
    "  11111111111  ",
    "  13333333331  ",
    "  13333333331  ",
    "   111111111   ",
  ],
  talk2: [
    "    11111111    ",
    "  112222222211  ",
    " 1222222222221 ",
    "122224444222221",
    "122245555422221",
    "122245555422221",
    "122224444222221",
    "122222777722221",
    "122222777722221",
    " 1222222222221 ",
    "  12222222221  ",
    "  12222222221  ",
    "  11111111111  ",
    "  13333333331  ",
    "  13333333331  ",
    "   111111111   ",
  ],
};

const FRAME_ORDER = ["idle1", "idle2", "talk1", "talk2"];
const ANIM_FPS = 4; // slow, readable pixel animation

function drawPixelChar(ctx, frame, px, originX, originY) {
  ctx.save();
  for (let y = 0; y < frame.length; y++) {
    const row = frame[y];
    for (let x = 0; x < row.length; x++) {
      const idx = row[x];
      if (idx === " " || idx === "0") continue;
      const color = PALETTE[Number(idx)];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(originX + x * px, originY + y * px, px, px);
    }
  }
  ctx.restore();
}

export const name = "PixelCharacter";

export function draw(stage, rawProps, t = 0, duration = 6) {
  const props = rawProps || {};
  const { ctx, W, H, safe } = stage;
  const bg = props.bg || "#0b1020";
  const accent = props.accent || "#22d3ee";
  const title = props.title || "";
  const price = props.price || "";
  const cta = props.cta || "";

  // Modern gradient background (not retro dark blue flat).
  ctx.save();
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#1e1b4b");
  g.addColorStop(0.5, bg);
  g.addColorStop(1, "#03050a");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();

  // Soft accent glow.
  ctx.save();
  const glow = ctx.createRadialGradient(W * 0.5, H * 0.35, 0, W * 0.5, H * 0.35, Math.max(W, H) * 0.6);
  glow.addColorStop(0, accent + "55");
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();

  // Dot grid texture (subtle).
  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,0.05)";
  for (let x = 0; x < W; x += 48) {
    for (let y = 0; y < H; y += 48) {
      ctx.fillRect(x, y, 1.5, 1.5);
    }
  }
  ctx.restore();

  // Pixel character.
  ctx.imageSmoothingEnabled = false;
  const charW = 16;
  const charH = 16;
  const px = stage.isPortrait ? 9 : 7; // integer scale
  const charPixelW = charW * px;
  const charPixelH = charH * px;
  const charX = Math.round((W - charPixelW) / 2);
  const charY = Math.round(safe.y + safe.h * 0.32);

  // Gentle float.
  const floatY = Math.sin(t * 1.6) * 6;
  const frameIndex = Math.floor(t * ANIM_FPS) % FRAME_ORDER.length;
  const frame = FRAMES[FRAME_ORDER[frameIndex]];
  drawPixelChar(ctx, frame, px, charX, charY + floatY);

  // Ground shadow.
  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  const shadowW = charPixelW * 0.7;
  ctx.beginPath();
  ctx.ellipse(charX + charPixelW / 2, charY + charPixelH + 8, shadowW / 2, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Title.
  if (title) {
    const titleSize = stage.isPortrait ? 56 : 48;
    const titleY = safe.y + 70;
    stage.drawText(title, safe.x + safe.w / 2, titleY, {
      size: titleSize,
      weight: 900,
      color: "#FFFFFF",
      align: "center",
      baseline: "middle",
      maxWidth: safe.w * 0.9,
      shadowBlur: 14,
      shadowColor: "rgba(0,0,0,0.6)",
    });
  }

  // Price chip.
  if (price) {
    const priceEnter = Math.min(1, t / 1.2);
    const priceY = safe.y + safe.h - 150;
    stage.drawChip(price, safe.x + safe.w / 2, priceY, {
      size: stage.isPortrait ? 36 : 32,
      weight: 800,
      padX: 30,
      padY: 14,
      bg: accent,
      border: null,
      color: "#041018",
      align: "center",
      alpha: priceEnter,
    });
  }

  // CTA.
  if (cta) {
    const ctaY = safe.y + safe.h - 70;
    stage.drawText(cta, safe.x + safe.w / 2, ctaY, {
      size: stage.isPortrait ? 30 : 26,
      weight: 700,
      color: "rgba(255,255,255,0.9)",
      align: "center",
      baseline: "middle",
      maxWidth: safe.w * 0.86,
    });
  }

  // Vignette.
  ctx.save();
  const v = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.85);
  v.addColorStop(0, "rgba(0,0,0,0)");
  v.addColorStop(1, "rgba(0,0,0,0.45)");
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}