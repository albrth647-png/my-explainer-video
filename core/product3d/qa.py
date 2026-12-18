"""QA for product 3D layout (caja segura).

Validates that the job has the required fields and that text fits
within the safe zone. Exits 0 if OK, 1 if fail.
"""
import sys
import json
import argparse
import os


def main():
    parser = argparse.ArgumentParser(description="QA for product 3D layout")
    parser.add_argument("--job", required=True, help="Path to job JSON")
    args = parser.parse_args()

    with open(args.job) as f:
        job = json.load(f)

    errors = []

    # Validate engine
    if job.get("engine") != "manimgx":
        errors.append("engine must be 'manimgx'")

    # Validate product3d
    p3d = job.get("product3d", {})
    shape = p3d.get("shape", "box")
    valid_shapes = {"box", "cylinder", "sphere", "bottle", "pouch"}
    if shape not in valid_shapes:
        errors.append(f"invalid shape: {shape}")

    # Validate dimensions
    size = job.get("size", [1080, 1920])
    valid_sizes = {(1080, 1920), (1080, 1080), (1920, 1080)}
    if tuple(size) not in valid_sizes:
        errors.append(f"invalid size: {size}")

    # Validate product text
    product = job.get("product", {})
    title = product.get("title", "")
    if not title:
        errors.append("product.title is required")
    if len(title) > 60:
        errors.append(f"title too long: {len(title)} chars (max 60)")

    price = product.get("price", "")
    if price and len(price) > 20:
        errors.append(f"price too long: {len(price)} chars (max 20)")

    cta = product.get("cta", "")
    if cta and len(cta) > 30:
        errors.append(f"cta too long: {len(cta)} chars (max 30)")

    benefits = product.get("benefits", [])
    if benefits and len(benefits[0]) > 80:
        errors.append(f"benefit too long: {len(benefits[0])} chars (max 80)")

    # Validate duration
    duration = job.get("duration", 15)
    if duration < 1 or duration > 60:
        errors.append(f"invalid duration: {duration}")

    # Validate fps
    fps = job.get("fps", 30)
    if fps not in (24, 30, 60):
        errors.append(f"invalid fps: {fps}")

    if errors:
        print(json.dumps({"passed": False, "errors": errors}))
        sys.exit(1)

    print(json.dumps({"passed": True, "errors": []}))
    sys.exit(0)


if __name__ == "__main__":
    main()
