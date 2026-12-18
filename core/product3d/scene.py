"""ManimGX scene for product 3D render (Phase C - scene and render)."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from manimgx import *
from shapes import box, cylinder, sphere, bottle, pouch
from materials import get_material

DURATION = float(os.environ.get("DURATION", "15"))
PHOTO_PATH = os.environ.get("PHOTO_PATH", "")
SHAPE = os.environ.get("SHAPE", "box")
MATERIAL = os.environ.get("MATERIAL", "plastic")
TITLE = os.environ.get("TITLE", "Producto")
PRICE = os.environ.get("PRICE", "")
BENEFIT = os.environ.get("BENEFIT", "")
CTA = os.environ.get("CTA", "Compra ahora")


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
        self.camera.background_color = "#0B1020"

        # Floor (studio base)
        floor = Square(side_length=6, color=GREY_D, fill_opacity=0.3, stroke_width=0)
        floor.rotate(PI / 2, axis=RIGHT)
        floor.shift(DOWN * 1.2)
        self.add(floor)

        # Lights
        env = EnvironmentLight(intensity=0.6)
        self.add(env)
        self.add(SunLight(intensity=1.2, direction=[2, 3, 4]))

        # Mold
        shape_fn = SHAPES.get(SHAPE, box)
        mold = shape_fn()
        mold.set_material(get_material(MATERIAL))
        mold.set_color(BLUE)
        mold.shift(UP * 0.3)
        self.add(mold)

        # Texture: photo as image on a plane in front of the mold
        if PHOTO_PATH and os.path.exists(PHOTO_PATH):
            img = ImageMobject(PHOTO_PATH)
            img.scale(0.5)
            img.move_to(mold.get_center() + [0, 0, 0.7])
            self.add(img)

        # Fixed text in frame (safe area for TikTok/Reels)
        title = Text(TITLE, font_size=44)
        title.to_edge(UP, buff=0.6)
        self.add_fixed_in_frame_mobjects(title)

        if PRICE:
            price = Text(PRICE, font_size=36, color=YELLOW)
            price.next_to(title, DOWN, buff=0.3)
            self.add_fixed_in_frame_mobjects(price)

        if BENEFIT:
            benefit = Text(BENEFIT, font_size=28)
            benefit.to_edge(DOWN, buff=1.2)
            self.add_fixed_in_frame_mobjects(benefit)

        cta = Text(CTA, font_size=32, color=GREEN)
        cta.to_edge(DOWN, buff=0.6)
        self.add_fixed_in_frame_mobjects(cta)

        # Camera orbit with breathing (zoom oscillation)
        self.begin_ambient_camera_rotation(rate=0.25)
        self.wait(DURATION * 0.4)
        self.play(self.camera.frame.animate.scale(0.9), run_time=DURATION * 0.2, rate_func=there_and_back)
        self.wait(DURATION * 0.4)
        self.stop_ambient_camera_rotation()
