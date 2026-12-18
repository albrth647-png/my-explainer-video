"""3D product molds for ManimGX.

Each mold returns a ManimGX mobject with vertices, triangles and UVs.
Start with the simplest mold: a box (cube) with one texture per face.
"""
from manimgx import m


def box(width: float = 1.0, height: float = 1.0, depth: float = 1.0):
    """Return a cube mold ready for texturing."""
    return m.Cube(side_length=width)
