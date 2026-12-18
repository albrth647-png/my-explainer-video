"""ManimGX scene for product 3D render (Phase A - technical test).

Renders a single mold with camera orbit, lights and fixed text.
Output: MP4 without audio. Audio is added later by the existing pipeline.
"""
import sys
import json
import argparse
from manimgx import m
from .shapes import box
from .materials import get_material


class Product3DScene(m.ThreeDScene):
    def construct(self):
        self.camera.phi = 68
        self.camera.theta = -45
        self.camera.zoom = 1.0

        # Lights
        self.add(m.AmbientLight(intensity=0.4))
        self.add(m.SunLight(intensity=1.0, direction=[1, 1, 1]))

        # Mold
        mold = box(1.0, 1.0, 1.0)
        mold.set_material(get_material("plastic"))
        self.add(mold)

        # Fixed text in frame (title)
        title = m.Text("Producto", font_size=48)
        title.to_edge(m.UP)
        self.add_fixed_in_frame_mobjects(title)

        # Camera orbit
        self.begin_ambient_camera_rotation(rate=0.3)
        self.wait(3)
        self.stop_ambient_camera_rotation()


def render(job: dict, out_path: str) -> dict:
    """Render a job to MP4. Returns metadata dict."""
    duration = job.get("duration", 3)
    fps = job.get("fps", 30)
    size = job.get("size", [1080, 1920])

    # ManimGX render call (config via CLI in render.py)
    scene = Product3DScene()
    scene.render(file_name=out_path, fps=fps, resolution=size, duration=duration)

    return {
        "out": out_path,
        "duration": duration,
        "fps": fps,
        "size": size,
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--job", required=True)
    parser.add_argument("--out", required=True)
    args = parser.parse_args()

    with open(args.job) as f:
        job = json.load(f)

    meta = render(job, args.out)
    print(json.dumps(meta))
