#!/usr/bin/env python3
"""
reelvidra-render · core/media/cutout_photo.py
Cut out a product photo with rembg when available, add a contact shadow and
normalize it to a transparent canvas. Falls back to a framed original photo
when rembg is unavailable or the cutout fails.
"""

import argparse
import json
import os
import sys

from PIL import Image, ImageDraw, ImageFilter, ImageOps


def load_image(path: str) -> Image.Image:
    im = Image.open(path)
    if im.mode not in ("RGB", "RGBA"):
        im = im.convert("RGBA")
    return im


def has_transparency(im: Image.Image) -> bool:
    if im.mode != "RGBA":
        return False
    alpha = im.getchannel("A")
    return min(alpha.getdata()) < 250


def try_cutout(im: Image.Image) -> Image.Image:
    try:
        from rembg import remove
    except Exception as exc:
        raise RuntimeError(f"rembg is not available: {exc}")
    out = remove(im.convert("RGBA"))
    if out.mode != "RGBA":
        out = out.convert("RGBA")
    if out.getbbox() is None:
        raise RuntimeError("rembg produced an empty cutout")
    return clean_matte(out)


def clean_matte(image: Image.Image) -> Image.Image:
    """Drop low-alpha backdrop haze and tighten the matte to avoid a light halo."""
    r, g, b, a = image.convert("RGBA").split()
    # rembg often leaves a faint veil (about 5-20% alpha) of the old backdrop.
    a = a.point(lambda v: 0 if v < 40 else (255 if v > 232 else int(round((v - 40) * 255 / 192))))
    # Erode one pixel and soften the step so the light fringe does not show.
    a = a.filter(ImageFilter.MinFilter(3))
    a = a.filter(ImageFilter.GaussianBlur(0.6))
    cleaned = Image.merge("RGBA", (r, g, b, a))
    if cleaned.getbbox() is None:
        raise RuntimeError("cutout matte cleanup removed every pixel")
    return cleaned


def fit_size(src_w: int, src_h: int, max_w: int, max_h: int) -> tuple:
    if src_w <= 0 or src_h <= 0:
        return max_w, max_h
    scale = min(max_w / src_w, max_h / src_h, 1.0)
    return max(1, int(round(src_w * scale))), max(1, int(round(src_h * scale)))


def render_cutout(cutout: Image.Image, canvas_w: int, canvas_h: int, shadow: bool) -> Image.Image:
    bbox = cutout.getbbox()
    if bbox is None:
        raise RuntimeError("Cutout has no visible pixels")
    cutout = cutout.crop(bbox)
    scaled_w, scaled_h = fit_size(cutout.width, cutout.height, int(canvas_w * 0.82), int(canvas_h * 0.78))
    cutout = cutout.resize((scaled_w, scaled_h), Image.Resampling.LANCZOS)

    canvas = Image.new("RGBA", (canvas_w, canvas_h), (0, 0, 0, 0))
    cx = (canvas_w - scaled_w) // 2
    cy = (canvas_h - scaled_h) // 2 - max(0, int(canvas_h * 0.03))

    if shadow:
        alpha = cutout.getchannel("A")
        shadow_alpha = alpha.point(lambda v: int(v * 0.35))
        shadow_img = Image.new("RGBA", cutout.size, (0, 0, 0, 0))
        shadow_img.putalpha(shadow_alpha)
        shadow_img = shadow_img.filter(ImageFilter.GaussianBlur(24))
        canvas.alpha_composite(shadow_img, (cx, cy + 24))

    canvas.alpha_composite(cutout, (cx, cy))
    return canvas


def rounded_mask(size: tuple, radius: int) -> Image.Image:
    mask = Image.new("L", size, 0)
    draw = ImageDraw.Draw(mask)
    draw.rounded_rectangle((0, 0, size[0] - 1, size[1] - 1), radius=radius, fill=255)
    return mask


def render_frame(original: Image.Image, canvas_w: int, canvas_h: int, shadow: bool) -> Image.Image:
    canvas = Image.new("RGBA", (canvas_w, canvas_h), (0, 0, 0, 0))
    card_w = int(canvas_w * 0.84)
    card_h = int(canvas_h * 0.78)
    cx = (canvas_w - card_w) // 2
    cy = (canvas_h - card_h) // 2
    radius = max(18, min(card_w, card_h) // 12)

    if shadow:
        shadow_img = Image.new("RGBA", (card_w, card_h), (0, 0, 0, 0))
        sd = ImageDraw.Draw(shadow_img)
        sd.rounded_rectangle((0, 0, card_w - 1, card_h - 1), radius=radius, fill=(0, 0, 0, 96))
        shadow_img = shadow_img.filter(ImageFilter.GaussianBlur(28))
        canvas.alpha_composite(shadow_img, (cx, cy + 20))

    card = Image.new("RGBA", (card_w, card_h), (255, 255, 255, 245))
    mask = rounded_mask((card_w, card_h), radius)
    canvas.paste(card, (cx, cy), mask)

    pad = max(16, min(card_w, card_h) // 18)
    content_w = card_w - pad * 2
    content_h = card_h - pad * 2
    fitted = ImageOps.contain(original.convert("RGB"), (content_w, content_h), method=Image.Resampling.LANCZOS)
    fx = cx + (card_w - fitted.width) // 2
    fy = cy + (card_h - fitted.height) // 2
    canvas.paste(fitted, (fx, fy))
    return canvas


def main():
    parser = argparse.ArgumentParser(description="Cut out or frame a product photo")
    parser.add_argument("--input", required=True, help="Input image path")
    parser.add_argument("--output", required=True, help="Output PNG/WebP path")
    parser.add_argument("--width", type=int, default=1080, help="Canvas width")
    parser.add_argument("--height", type=int, default=1080, help="Canvas height")
    parser.add_argument("--mode", choices=("auto", "cutout", "frame"), default="auto", help="Cutout, frame or auto")
    parser.add_argument("--no-shadow", action="store_true", help="Disable the contact shadow")
    parser.add_argument("--meta", default=None, help="Optional JSON metadata output path")
    args = parser.parse_args()

    original = load_image(args.input)
    shadow = not args.no_shadow
    mode_requested = args.mode
    mode_used = mode_requested
    canvas = None

    if mode_requested in ("auto", "cutout"):
        try:
            if has_transparency(original) and mode_requested == "auto":
                cutout = original.convert("RGBA")
            else:
                cutout = try_cutout(original)
            canvas = render_cutout(cutout, args.width, args.height, shadow)
            mode_used = "cutout"
        except Exception as exc:
            if mode_requested == "cutout":
                raise
            canvas = render_frame(original, args.width, args.height, shadow)
            mode_used = "frame"
            fallback_reason = str(exc)
    else:
        canvas = render_frame(original, args.width, args.height, shadow)
        mode_used = "frame"
        fallback_reason = None

    os.makedirs(os.path.dirname(os.path.abspath(args.output)), exist_ok=True)
    canvas.save(args.output)

    meta = {
        "ok": True,
        "mode": mode_used,
        "width": args.width,
        "height": args.height,
        "input": args.input,
        "output": args.output,
    }
    if mode_requested == "auto" and mode_used == "frame":
        meta["fallback"] = locals().get("fallback_reason", "frame mode requested")
    if args.meta:
        os.makedirs(os.path.dirname(os.path.abspath(args.meta)), exist_ok=True)
        with open(args.meta, "w", encoding="utf-8") as f:
            json.dump(meta, f, indent=2, ensure_ascii=False)
    print(json.dumps(meta))


if __name__ == "__main__":
    main()
