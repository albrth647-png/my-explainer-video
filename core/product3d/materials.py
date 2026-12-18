"""PBR materials for ManimGX molds.

Values follow market best practices for 3D product video rendering:
- plastic: roughness 0.24-0.35 (glossy ABS), metallic 0.0
- glass: roughness 0.05, metallic 0.0, transmission/subsurface for see-through
- metal: metallic 1.0, roughness 0.2-0.35 (aluminum/brass range)
- matte: roughness 0.75-0.85, metallic 0.0
Avoid extremes (roughness 0 or 1). Metallic is binary (0 or 1).
"""
from manimgx import *


MATERIALS = {
    "plastic": Material(metallic=0.0, roughness=0.30, reflectance=0.5),
    "glass": Material(metallic=0.0, roughness=0.05, reflectance=0.9, subsurface=0.6),
    "metal": Material(metallic=1.0, roughness=0.25, reflectance=0.8),
    "matte": Material(metallic=0.0, roughness=0.80, reflectance=0.3),
}


def get_material(name: str):
    return MATERIALS.get(name, MATERIALS["plastic"])
