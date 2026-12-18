"""ManimGX scene for product 3D render (Phase B - molds test)."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from manimgx import *
from shapes import box, cylinder, sphere, bottle, pouch
from materials import get_material

DURATION = float(os.environ.get("DURATION", "3"))
PHOTO_PATH = os.environ.get("PHOTO_PATH", "")
SHAPE = os.environ.get("SHAPE", "box")
MATERIAL = os.environ.get("MATERIAL", "plastic")


SHAPES = {
    "box": box,
    "cylinder": cylinder,
    "sphere": sphere,
    "bottle": bottle,
    "pouch": pouch,
}


class Product3DScene(ThreeDScene):
    def construct(self):
        self.camera.phi = 68
        self.camera.theta = -45
        self.camera.zoom = 1.0

        self.add(AmbientLight(intensity=0.4))
        self.add(SunLight(intensity=1.0))

        shape_fn = SHAPES.get(SHAPE, box)
        mold = shape_fn()
        mold.set_material(get_material(MATERIAL))
        mold.set_color(BLUE)
        self.add(mold)

        # Texture test: apply photo as image on a plane in front of the mold
        if PHOTO_PATH and os.path.exists(PHOTO_PATH):
            img = ImageMobject(PHOTO_PATH)
            img.scale(0.5)
            img.move_to(mold.get_center() + [0, 0, 0.6])
            self.add(img)

        title = Text(f"{SHAPE}", font_size=48)
        title.to_edge(UP)
        self.add_fixed_in_frame_mobjects(title)

        self.begin_ambient_camera_rotation(rate=0.3)
        self.wait(DURATION)
        self.stop_ambient_camera_rotation()
