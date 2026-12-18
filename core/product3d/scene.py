"""ManimGX scene for product 3D render (Phase A - technical test)."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import manimgx as m
from shapes import box
from materials import get_material

DURATION = float(os.environ.get("DURATION", "3"))


class Product3DScene(m.ThreeDScene):
    def construct(self):
        self.camera.phi = 68
        self.camera.theta = -45
        self.camera.zoom = 1.0

        self.add(m.AmbientLight(intensity=0.4))
        self.add(m.SunLight(intensity=1.0))

        mold = box(1.0, 1.0, 1.0)
        mold.set_material(get_material("plastic"))
        self.add(mold)

        title = m.Text("Producto", font_size=48)
        title.to_edge(m.UP)
        self.add_fixed_in_frame_mobjects(title)

        self.begin_ambient_camera_rotation(rate=0.3)
        self.wait(DURATION)
        self.stop_ambient_camera_rotation()
