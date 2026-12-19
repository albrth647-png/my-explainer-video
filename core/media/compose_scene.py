#!/usr/bin/env python3
"""
reelvidra-render · core/media/compose_scene.py
Compose a product cutout over catalog backgrounds to create product scenes.

- The product keeps its real pixels: the cutout is only scaled, positioned and
  grounded with a contact shadow. It is never redrawn.
- Backgrounds come from core/media/backgrounds/manifest.json:
  "spec" backdrops are drawn with Pillow (wall + surface + light + vignette + grain);
  "photo" backdrops use a cover-cropped image next to the manifest.
- Deterministic: same cutout + manifest + scene -> same PNG.

CLI:
  python3 compose_scene.py --cutout photo.png --manifest manifest.json \
    --out-dir scenes --scenes hero,zoom,lifestyle,detail,cta --background auto
Prints a JSON summary as the last stdout line.
"""

import argparse
import json
import math
import os
import random
import sys

from PIL import Image, ImageChops, ImageDraw, ImageFilter


# Per-scene layout: how the product sits on the backdrop.
# max_w / max_h are fractions of the canvas; x / baseline are canvas fractions;
# shadow is the contact-shadow radius as a fraction of product width.
SCENE_LAYOUT = {
    "hero": {
        "max_w": 0.62, "max_h": 0.46, "x": 0.50, "baseline": 0.71, "shadow": 0.34, "crop": None,
    },
    "zoom": {
        "max_w": 0.86, "max_h": 0.58, "x": 0.50, "baseline": 0.77, "shadow": 0.36, "crop": None,
    },
    "lifestyle": {
        "max_w": 0.54, "max_h": 0.42, "x": 0.54, "baseline": 0.72, "shadow": 0.36, "crop": None,
    },
    "detail": {
        "max_w": 0.86, "max_h": 0.56, "x": 0.50, "baseline": 0.70, "shadow": 0.30, "crop": "label",
    },
    "cta": {
        "max_w": 0.48, "max_h": 0.34, "x": 0.50, "baseline": 0.63, "shadow": 0.32, "crop": None,
    },
}
DEFAULT_SCENES = "hero,zoom,lifestyle,detail,cta"


def hex_to_rgb(value: str):
    text = str(value).strip()
    if text.startswith("#"):
        text = text[1:]
    if len(text) == 3:
        text = "".join(ch * 2 for ch in text)
    if len(text) != 6:
        raise ValueError(f"invalid hex color: {value}")
    return (int(text[0:2], 16), int(text[2:4], 16), int(text[4:6], 16))


def vertical_gradient(width: int, height: int, top_rgb, bottom_rgb):
    """Linear vertical gradient built from a 1px column then resized."""
    height = max(1, int(height))
    column = Image.new("RGB", (1, height))
    px = column.load()
    for y in range(height):
        t = y / max(1, height - 1)
        px[0, y] = (
            int(round(top_rgb[0] + (bottom_rgb[0] - top_rgb[0]) * t)),
            int(round(top_rgb[1] + (bottom_rgb[1] - top_rgb[1]) * t)),
            int(round(top_rgb[2] + (bottom_rgb[2] - top_rgb[2]) * t)),
        )
    return column.resize((width, height), Image.Resampling.BILINEAR)


def radial_mask(width: int, height: int, cx: float, cy: float, radius: float, power: float = 1.4):
    """Soft radial mask (white at center, black at radius). Deterministic and fast."""
    sw = sh = 192
    small = Image.new("L", (sw, sh), 0)
    px = small.load()
    scale = max(width, height) * max(1e-6, radius)
    for yy in range(sh):
        ny = yy / (sh - 1)
        for xx in range(sw):
            nx = xx / (sw - 1)
            dx = (nx - cx) * width / scale
            dy = (ny - cy) * height / scale
            d = math.sqrt(dx * dx + dy * dy)
            value = max(0.0, 1.0 - d)
            px[xx, yy] = int(round((value ** power) * 255))
    return small.resize((width, height), Image.Resampling.BICUBIC)


def cover_crop(image, width: int, height: int):
    image = image.convert("RGB")
    scale = max(width / image.width, height / image.height)
    nw = max(width, int(round(image.width * scale)))
    nh = max(height, int(round(image.height * scale)))
    resized = image.resize((nw, nh), Image.Resampling.LANCZOS)
    left = (nw - width) // 2
    top = (nh - height) // 2
    return resized.crop((left, top, left + width, top + height))


def render_background(spec: dict, width: int, height: int, manifest_dir: str):
    """Build a 1080x1920 background image from a catalog entry."""
    kind = str(spec.get("type") or "spec").lower()
    if kind == "photo":
        rel = str(spec.get("file") or "")
        if not rel:
            raise ValueError("photo background requires a file")
        path = os.path.join(manifest_dir, rel)
        if not os.path.isfile(path):
            raise FileNotFoundError(f"background image not found: {rel}")
        return cover_crop(Image.open(path), width, height)

    wall = spec.get("wall") or ["#eef1f5", "#d9dfe7"]
    surface = spec.get("surface") or ["#cfd5de", "#b5bec9"]
    horizon = float(spec.get("horizon", 0.69))
    horizon_y = max(1, min(height - 1, int(round(height * horizon))))

    base = Image.new("RGB", (width, height))
    base.paste(vertical_gradient(width, horizon_y, hex_to_rgb(wall[0]), hex_to_rgb(wall[1])), (0, 0))
    base.paste(
        vertical_gradient(width, height - horizon_y, hex_to_rgb(surface[0]), hex_to_rgb(surface[1])),
        (0, horizon_y),
    )

    # Soft highlight on the horizon line so the surface reads as a plane.
    line = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    ImageDraw.Draw(line).line([(0, horizon_y), (width, horizon_y)], fill=(255, 255, 255, 54), width=2)
    base = Image.alpha_composite(base.convert("RGBA"), line.filter(ImageFilter.GaussianBlur(1.6))).convert("RGB")

    light = spec.get("light") or {}
    strength = max(0.0, min(1.0, float(light.get("strength", 0.45))))
    if strength > 0:
        lx = float(light.get("x", 0.5))
        ly = float(light.get("y", 0.18))
        light_rgb = hex_to_rgb(light.get("color", "#ffffff"))
        mask = radial_mask(width, height, lx, ly, 0.9, 1.7)
        mask = mask.point(lambda v: int(v * strength))
        base.paste(Image.new("RGB", (width, height), light_rgb), (0, 0), mask)

    return base


def prepare_product(cutout, layout: dict, width: int, height: int):
    """Crop, optional label crop, and scale the real product cutout."""
    image = cutout.convert("RGBA")
    bbox = image.getchannel("A").getbbox()
    if not bbox:
        raise ValueError("cutout has no visible pixels")
    product = image.crop(bbox)

    if layout.get("crop") == "label":
        w0, h0 = product.size
        product = product.crop(
            (
                int(w0 * 0.10),
                int(h0 * 0.06),
                max(int(w0 * 0.90), int(w0 * 0.10) + 1),
                max(int(h0 * 0.60), int(h0 * 0.06) + 1),
            )
        )

    max_w = width * float(layout["max_w"])
    max_h = height * float(layout["max_h"])
    scale = min(max_w / product.width, max_h / product.height)
    nw = max(1, int(round(product.width * scale)))
    nh = max(1, int(round(product.height * scale)))
    return product.resize((nw, nh), Image.Resampling.LANCZOS)


def apply_vignette(image, strength: float):
    strength = max(0.0, min(1.0, float(strength)))
    if strength <= 0:
        return image
    width, height = image.size
    mask = radial_mask(width, height, 0.5, 0.5, 0.98, 2.0)
    dark_mask = mask.point(lambda v: int((255 - v) * strength))
    image.paste(Image.new("RGB", (width, height), (0, 0, 0)), (0, 0), dark_mask)
    return image


def apply_grain(image, amount: float, seed: int):
    amount = max(0.0, min(0.2, float(amount)))
    if amount <= 0:
        return image
    width, height = image.size
    rng = random.Random(int(seed))
    sw, sh = max(1, width // 4), max(1, height // 4)
    amplitude = max(1, int(round(255 * amount)))
    data = bytes(128 + rng.randint(-amplitude, amplitude) for _ in range(sw * sh))
    noise = Image.frombytes("L", (sw, sh), data).resize((width, height), Image.Resampling.BILINEAR)
    noise_rgb = noise.convert("RGB")
    # Zero-mean overlay: image + (noise - 128), clamped at C speed.
    return ImageChops.add(image, noise_rgb, 1.0, -128)


def compose_one(cutout_path: str, scene_id: str, background_id: str, spec: dict, manifest_dir: str,
                out_path: str, width: int, height: int):
    layout = SCENE_LAYOUT[scene_id]
    background = render_background(spec, width, height, manifest_dir)
    product = prepare_product(Image.open(cutout_path), layout, width, height)

    x = int(round(width * float(layout["x"]) - product.width / 2))
    baseline = int(round(height * float(layout["baseline"])))
    y = baseline - product.height

    # Contact shadow: a tight shadow at the base plus a wider soft one.
    shadow = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    rx = max(12, int(product.width * float(layout["shadow"])))
    ry = max(6, int(product.height * 0.035))
    cx = x + product.width // 2
    cy = baseline - int(ry * 0.25)
    sd.ellipse((cx - rx, cy - ry, cx + rx, cy + ry), fill=(0, 0, 0, 108))
    tight = shadow.filter(ImageFilter.GaussianBlur(max(4, int(ry * 0.55))))
    wide = shadow.filter(ImageFilter.GaussianBlur(max(14, int(rx * 0.2))))
    wide.putalpha(wide.getchannel("A").point(lambda v: int(v * 0.5)))

    canvas = Image.alpha_composite(background.convert("RGBA"), wide)
    canvas = Image.alpha_composite(canvas, tight)
    canvas.alpha_composite(product, (x, y))
    final = canvas.convert("RGB")
    final = apply_vignette(final, float(spec.get("vignette", 0.2)))
    seed = (sum(ord(ch) for ch in f"{scene_id}:{background_id}") + 7) % 9973
    final = apply_grain(final, float(spec.get("grain", 0.02)), seed)

    os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
    final.save(out_path, format="PNG", optimize=True)
    return {
        "id": scene_id,
        "background": background_id,
        "file": out_path,
        "width": width,
        "height": height,
    }


def main():
    parser = argparse.ArgumentParser(description="Compose product cutout over catalog backgrounds")
    parser.add_argument("--cutout", required=True, help="Product cutout PNG (RGBA) from rembg")
    parser.add_argument("--detail-cutout", default=None, help="Optional second cutout for the detail scene (a real close-up photo)")
    parser.add_argument("--manifest", required=True, help="Background catalog manifest.json")
    parser.add_argument("--out-dir", required=True, help="Directory for scene PNG files")
    parser.add_argument("--scenes", default=DEFAULT_SCENES, help="Comma-separated scene ids")
    parser.add_argument("--background", default="auto", help="Background id override for hero/zoom/lifestyle, or auto")
    parser.add_argument("--width", type=int, default=1080)
    parser.add_argument("--height", type=int, default=1920)
    args = parser.parse_args()

    try:
        with open(args.manifest, "r", encoding="utf-8") as fh:
            manifest = json.load(fh)
        backgrounds = manifest.get("backgrounds") or {}
        manifest_dir = os.path.dirname(os.path.abspath(args.manifest))
        scene_defaults = manifest.get("sceneBackgrounds") or {}
        default_bg = manifest.get("default") or next(iter(backgrounds), None)
        if not backgrounds or not default_bg:
            raise ValueError("manifest has no backgrounds")

        override = str(args.background or "auto").strip()
        if override != "auto" and override not in backgrounds:
            raise ValueError(f"unknown background: {override}")

        detail_cutout = args.detail_cutout if args.detail_cutout and os.path.isfile(args.detail_cutout) else args.cutout
        scene_ids = [s.strip() for s in str(args.scenes).split(",") if s.strip()]
        results = []
        for scene_id in scene_ids:
            if scene_id not in SCENE_LAYOUT:
                raise ValueError(f"unknown scene: {scene_id}")
            bg_id = scene_defaults.get(scene_id) or default_bg
            if override != "auto" and scene_id in ("hero", "zoom", "lifestyle"):
                bg_id = override
            if bg_id not in backgrounds:
                raise ValueError(f"background not found in manifest: {bg_id}")
            out_path = os.path.join(args.out_dir, f"scene-{scene_id}.png")
            source = detail_cutout if scene_id == "detail" else args.cutout
            results.append(
                compose_one(
                    source, scene_id, bg_id, backgrounds[bg_id], manifest_dir,
                    out_path, args.width, args.height,
                )
            )

        print(json.dumps({"ok": True, "scenes": results, "width": args.width, "height": args.height}))
    except Exception as exc:
        print(json.dumps({"ok": False, "error": str(exc)}))
        sys.exit(1)


if __name__ == "__main__":
    main()
