"""CLI entry point for ManimGX product 3D render (Phase A).

Usage:
    python core/product3d/render.py --job job.json --out out.mp4
"""
import sys
import json
import argparse
import time
from .scene import render


def main():
    parser = argparse.ArgumentParser(description="Render product 3D with ManimGX")
    parser.add_argument("--job", required=True, help="Path to job JSON")
    parser.add_argument("--out", required=True, help="Output MP4 path")
    args = parser.parse_args()

    t0 = time.time()
    with open(args.job) as f:
        job = json.load(f)

    # Basic validation
    if job.get("engine") != "manimgx":
        print(json.dumps({"error": "engine must be 'manimgx'"}))
        sys.exit(1)

    meta = render(job, args.out)
    meta["elapsed_seconds"] = round(time.time() - t0, 2)
    print(json.dumps(meta))


if __name__ == "__main__":
    main()
