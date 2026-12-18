"""ManimGX scene for product 3D render (Phase A - technical test)."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from manimgx import *
from shapes import box
from materials import get_material

DURATION = float(os.environ.get("DURATION", "3"))
PHOTO_PATH = os.environ.get("PHOTO_PATH", "")


class Product3DScene(ThreeDScene):
    def construct(self):
        self.camera.phi = 68
        self.camera.theta = -45
        self.camera.zoom = 1.0

        self.add(AmbientLight(intensity=0.4))
        self.add(SunLight(intensity=1.0))

        mold = box(1.0, 1.0, 1.0)
        mold.set_color(BLUE)
        self.add(mold)

        # Texture test: apply photo as image on a plane in front of the mold
        if PHOTO_PATH and os.path.exists(PHOTO_PATH):
            img = ImageMobject(PHOTO_PATH)
            img.scale(0.8)
            img.move_to(mold.get_center() + [0, 0, 0.6])
            self.add(img)

        title = Text("Producto", font_size=48)
        title.to_edge(UP)
        self.add_fixed_in_frame_mobjects(title)

        self.begin_ambient_camera_rotation(rate=0.3)
        self.wait(DURATION)
        self.stop_ambient_camera_rotation()
