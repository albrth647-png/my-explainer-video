"""CLI entry point for ManimGX product 3D render (Phase A).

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

    if job.get("engine") != "manimgx":
        print(json.dumps({"error": "engine must be 'manimgx'"}))
        sys.exit(1)

    duration = job.get("duration", 3)
    fps = job.get("fps", 30)
    size = job.get("size", [1080, 1920])
    w, h = size[0], size[1]

    env = os.environ.copy()
    env["DURATION"] = str(duration)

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
