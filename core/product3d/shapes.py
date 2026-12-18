"""3D product molds for ManimGX.

Each mold returns a ManimGX mobject. Textures are applied separately
via ImageMobject or set_texture.
"""
import numpy as np
from manimgx import *


def box(width: float = 1.0, height: float = 1.0, depth: float = 1.0):
    """Cube mold."""
    return Cube(side_length=width)


def cylinder(radius: float = 0.5, height: float = 1.2):
    """Cylinder mold (can, jar, glass)."""
    return Cylinder(radius=radius, height=height, resolution=(32, 1))


def sphere(radius: float = 0.6):
    """Sphere mold (round products)."""
    return Sphere(radius=radius, resolution=(32, 32))


def bottle(radius: float = 0.4, height: float = 1.4, neck_radius: float = 0.15):
    """Bottle mold: cylinder body + cone neck."""
    body = Cylinder(radius=radius, height=height * 0.7, resolution=(32, 1))
    neck = Cone(base_radius=neck_radius, height=height * 0.3)
    neck.shift([0, 0, height * 0.5])
    return Group(body, neck)


def pouch(width: float = 0.8, height: float = 1.2):
    """Pouch mold: flattened box."""
    return Cube(side_length=1).scale([width, height, 0.15])
