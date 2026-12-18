"""PBR materials for ManimGX molds."""
from manimgx import *


MATERIALS = {
    "plastic": Material(metallic=0.0, roughness=0.4, reflectance=0.5),
    "glass": Material(metallic=0.0, roughness=0.05, reflectance=0.9),
    "metal": Material(metallic=1.0, roughness=0.2, reflectance=0.8),
    "matte": Material(metallic=0.0, roughness=0.9, reflectance=0.3),
}


def get_material(name: str):
    return MATERIALS.get(name, MATERIALS["plastic"])
