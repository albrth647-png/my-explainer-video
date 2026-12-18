"""ManimGX scene for product 3D render.

Market best practices applied:
- Photo is the protagonist, not a geometric placeholder.
- 3-point lighting: key (soft area light 45 deg), fill (20-30% intensity), rim (behind).
- Slow, deliberate camera orbit (no fast spins).
- One hero beat: drop-and-settle on entry.
- Mute-first: all key text shown on screen.
- Safe zones respected (text not hugging edges).
- CTA uses high-contrast color (not muted green).
"""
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
        self.camera.phi = 60
        self.camera.theta = -35
        self.camera.zoom = 1.0
        self.camera.background_color = "#0B1020"

        # Floor (studio base) - subtle, not distracting
        floor = Square(side_length=6, color=GREY_D, fill_opacity=0.15, stroke_width=0)
        floor.rotate(PI / 2, axis=RIGHT)
        floor.shift(DOWN * 1.2)
        self.add(floor)

        # 3-point lighting: key (soft, 45 deg), fill (20-30%), rim (behind)
        env = EnvironmentLight(intensity=0.25)
        self.add(env)
        self.add(SunLight(intensity=1.0, direction=[2, 3, 4]))  # key
        self.add(SunLight(intensity=0.3, direction=[-2, 1, 1]))  # fill
        self.add(SunLight(intensity=0.7, direction=[-1, 2, -3]))  # rim (behind)

        # Mold: subtle (semi-transparent), NOT the protagonist
        shape_fn = SHAPES.get(SHAPE, box)
        mold = shape_fn()
        mold.set_material(get_material(MATERIAL))
        mold.set_color(GREY_C)  # neutral, not blue
        mold.set_opacity(0.35)  # subtle, photo is protagonist
        mold.shift(UP * 1.5)  # start high for drop-and-settle hero beat
        self.add(mold)

        # Photo is the protagonist: placed on a plane in front of the mold
        if PHOTO_PATH and os.path.exists(PHOTO_PATH):
            img = ImageMobject(PHOTO_PATH)
            img.scale(0.6)
            img.move_to(mold.get_center() + [0, 0, 0.8])
            self.add(img)

        # Fixed text in frame (safe area: not hugging edges)
        # Title: upper area with margin
        title = Text(TITLE, font_size=40)
        title.to_edge(UP, buff=0.8)
        self.add_fixed_in_frame_mobjects(title)

        if PRICE:
            # Price: high contrast (yellow on dark bg)
            price = Text(PRICE, font_size=36, color=YELLOW)
            price.next_to(title, DOWN, buff=0.4)
            self.add_fixed_in_frame_mobjects(price)

        if BENEFIT:
            # Benefit: center area, readable
            benefit = Text(BENEFIT, font_size=28, color=WHITE)
            benefit.move_to(ORIGIN + DOWN * 0.5)
            self.add_fixed_in_frame_mobjects(benefit)

        # CTA: high contrast (white, not muted green)
        cta = Text(CTA, font_size=32, color=WHITE)
        cta.to_edge(DOWN, buff=0.8)
        self.add_fixed_in_frame_mobjects(cta)

        # Hero beat: drop-and-settle
        self.play(mold.animate.shift(DOWN * 1.2), run_time=0.6, rate_func=rush_into)
        self.play(mold.animate.shift(UP * 0.05), run_time=0.2, rate_func=there_and_back)

        # Slow, deliberate camera orbit
        self.begin_ambient_camera_rotation(rate=0.12)
        self.wait(DURATION * 0.5)
        self.play(self.camera.frame.animate.scale(0.95), run_time=DURATION * 0.2, rate_func=there_and_back)
        self.wait(DURATION * 0.3)
        self.stop_ambient_camera_rotation()
