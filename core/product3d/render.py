"""CLI entry point for ManimGX product 3D render (Phase C).

Invokes the `manimgx` CLI to render the scene to MP4.

Usage:
    python core/product3d/render.py --job job.json --out out.mp4
"""
import sys
import json
import argparse
import time
import os
import subprocess


def main():
    parser = argparse.ArgumentParser(description="Render product 3D with ManimGX")
    parser.add_argument("--job", required=True, help="Path to job JSON")
    parser.add_argument("--out", required=True, help="Output MP4 path")
    args = parser.parse_args()

    t0 = time.time()
    with open(args.job) as f:
        job = json.load(f)

    # Validate engine
    if job.get("engine") != "manimgx":
        print(json.dumps({"error": "engine must be 'manimgx'"}))
        sys.exit(1)

    # Validate product3d (C.1)
    p3d = job.get("product3d", {})
    shape = p3d.get("shape", "box")
    valid_shapes = {"box", "cylinder", "sphere", "bottle", "pouch"}
    if shape not in valid_shapes:
        print(json.dumps({"error": f"invalid shape: {shape}"}))
        sys.exit(1)

    material = p3d.get("material", "plastic")
    valid_materials = {"plastic", "glass", "metal", "matte"}
    if material not in valid_materials:
        print(json.dumps({"error": f"invalid material: {material}"}))
        sys.exit(1)

    duration = job.get("duration", 15)
    fps = job.get("fps", 30)
    size = job.get("size", [1080, 1920])
    w, h = size[0], size[1]

    product = job.get("product", {})
    title = product.get("title", "Producto")
    price = product.get("price", "")
    benefits = product.get("benefits", [])
    benefit = benefits[0] if benefits else ""
    cta = product.get("cta", "Compra ahora")

    env = os.environ.copy()
    env["DURATION"] = str(duration)
    env["SHAPE"] = shape
    env["MATERIAL"] = material
    env["TITLE"] = str(title)
    env["PRICE"] = str(price)
    env["BENEFIT"] = str(benefit)
    env["CTA"] = str(cta)
    photo = p3d.get("labelTexture", "")
    if photo:
        env["PHOTO_PATH"] = photo

    scene_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "scene.py")
    cmd = [
        "manimgx", "render", scene_path, "Product3DScene",
        "-r", f"{w}x{h}",
        "--fps", str(fps),
        "-o", args.out,
    ]

    proc = subprocess.run(cmd, capture_output=True, text=True, env=env)
    elapsed = round(time.time() - t0, 2)

    if proc.returncode != 0:
        print(json.dumps({
            "error": "render failed",
            "returncode": proc.returncode,
            "stdout": proc.stdout[-500:],
            "stderr": proc.stderr[-1000:],
            "elapsed_seconds": elapsed,
        }))
        sys.exit(1)

    meta = {
        "out": args.out,
        "duration": duration,
        "fps": fps,
        "size": size,
        "elapsed_seconds": elapsed,
        "stdout": proc.stdout[-300:],
    }
    print(json.dumps(meta))


if __name__ == "__main__":
    main()
