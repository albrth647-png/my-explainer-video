"""
Smoke test: renderiza 15 frames con Blender Cycles CPU para medir tiempo.
Escena simple: personaje toon (cabeza esfera + cuerpo cilindro) en calle con 2 edificios.
No incluye PIP ni texto (eso se compone en post).
"""

import bpy
import math

# --- Limpiar escena ---
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)

# --- Materiales toon ---
def make_toon_material(name, color_base, color_shadow, color_highlight):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    nodes.clear()

    # Output
    output = nodes.new('ShaderNodeOutputMaterial')
    output.location = (400, 0)

    # Principled BSDF con toon (usar Diffuse BSDF + Toon Shader)
    toon = nodes.new('ShaderNodeBsdfToon')
    toon.location = (0, 0)
    toon.inputs['Color'].default_value = color_base
    toon.inputs['Size'].default_value = 0.5
    toon.inputs['Smooth'].default_value = 0.0

    # Rim light (borde luminoso)
    fresnel = nodes.new('ShaderNodeFresnel')
    fresnel.location = (-200, -200)
    fresnel.inputs['IOR'].default_value = 1.5

    mix = nodes.new('ShaderNodeMixShader')
    mix.location = (200, 0)
    mix.inputs['Fac'].default_value = 0.3

    rim = nodes.new('ShaderNodeEmission')
    rim.location = (0, -200)
    rim.inputs['Color'].default_value = (1.0, 0.9, 0.7, 1.0)
    rim.inputs['Strength'].default_value = 2.0

    links.new(toon.outputs['BSDF'], mix.inputs[1])
    links.new(rim.outputs['Emission'], mix.inputs[2])
    links.new(fresnel.outputs['Fac'], mix.inputs['Fac'])
    links.new(mix.outputs['Shader'], output.inputs['Surface'])

    return mat


# Colores
TEAL = (0.078, 0.722, 0.651, 1.0)  # #14b8a6
SKIN = (0.96, 0.84, 0.72, 1.0)
DARK = (0.118, 0.106, 0.294, 1.0)   # #1e1b4b (outline)
GRAY = (0.4, 0.4, 0.45, 1.0)
BLUE_GRAY = (0.3, 0.35, 0.45, 1.0)

# --- Materiales ---
mat_skin = make_toon_material("Skin", SKIN, (0.8, 0.7, 0.6, 1.0), (1.0, 0.9, 0.8, 1.0))
mat_sudadera = make_toon_material("Sudadera", TEAL, (0.05, 0.5, 0.45, 1.0), (0.3, 0.9, 0.8, 1.0))
mat_pants = make_toon_material("Pants", (0.2, 0.2, 0.25, 1.0), (0.1, 0.1, 0.15, 1.0), (0.3, 0.3, 0.35, 1.0))
mat_ground = make_toon_material("Ground", (0.35, 0.35, 0.4, 1.0), (0.2, 0.2, 0.25, 1.0), (0.5, 0.5, 0.55, 1.0))
mat_building = make_toon_material("Building", BLUE_GRAY, (0.2, 0.25, 0.35, 1.0), (0.4, 0.45, 0.55, 1.0))

# --- Personaje Píxel (simple) ---
# Cabeza
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.35, location=(0, 0, 1.6))
head = bpy.context.active_object
head.name = "Head"
head.data.materials.append(mat_skin)

# Cuerpo (sudadera)
bpy.ops.mesh.primitive_cylinder_add(radius=0.25, depth=0.6, location=(0, 0, 1.0))
body = bpy.context.active_object
body.name = "Body"
body.data.materials.append(mat_sudadera)

# Piernas
bpy.ops.mesh.primitive_cylinder_add(radius=0.1, depth=0.5, location=(-0.12, 0, 0.4))
leg_l = bpy.context.active_object
leg_l.name = "LegL"
leg_l.data.materials.append(mat_pants)

bpy.ops.mesh.primitive_cylinder_add(radius=0.1, depth=0.5, location=(0.12, 0, 0.4))
leg_r = bpy.context.active_object
leg_r.name = "LegR"
leg_r.data.materials.append(mat_pants)

# Brazos
bpy.ops.mesh.primitive_cylinder_add(radius=0.08, depth=0.45, location=(-0.35, 0, 1.05))
arm_l = bpy.context.active_object
arm_l.name = "ArmL"
arm_l.rotation_euler = (0, 0, math.radians(20))
arm_l.data.materials.append(mat_sudadera)

bpy.ops.mesh.primitive_cylinder_add(radius=0.08, depth=0.45, location=(0.35, 0, 1.05))
arm_r = bpy.context.active_object
arm_r.name = "ArmR"
arm_r.rotation_euler = (0, 0, math.radians(-20))
arm_r.data.materials.append(mat_sudadera)

# Ojos (esferas pequeñas)
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.06, location=(-0.1, 0.3, 1.65))
eye_l = bpy.context.active_object
eye_l.name = "EyeL"
eye_l.data.materials.append(mat_skin)

bpy.ops.mesh.primitive_uv_sphere_add(radius=0.06, location=(0.1, 0.3, 1.65))
eye_r = bpy.context.active_object
eye_r.name = "EyeR"
eye_r.data.materials.append(mat_skin)

# Pupila (punto negro)
mat_pupil = bpy.data.materials.new(name="Pupil")
mat_pupil.use_nodes = True
mat_pupil.node_tree.nodes["Principled BSDF"].inputs[0].default_value = (0.05, 0.05, 0.05, 1.0)

bpy.ops.mesh.primitive_uv_sphere_add(radius=0.03, location=(-0.1, 0.33, 1.65))
pupil_l = bpy.context.active_object
pupil_l.data.materials.append(mat_pupil)

bpy.ops.mesh.primitive_uv_sphere_add(radius=0.03, location=(0.1, 0.33, 1.65))
pupil_r = bpy.context.active_object
pupil_r.data.materials.append(mat_pupil)

# --- Escena: calle ---
# Suelo
bpy.ops.mesh.primitive_plane_add(size=20, location=(0, 0, 0))
ground = bpy.context.active_object
ground.name = "Ground"
ground.data.materials.append(mat_ground)

# Edificios (cubos simples)
for i, (x, y, h, w) in enumerate([(3, 2, 4, 1.5), (-4, 3, 3, 1.2), (5, -1, 5, 1.8)]):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, h/2))
    bldg = bpy.context.active_object
    bldg.name = f"Building_{i}"
    bldg.scale = (w, w*0.8, h)
    bldg.data.materials.append(mat_building)

# Farola
bpy.ops.mesh.primitive_cylinder_add(radius=0.05, depth=3, location=(2, -1, 1.5))
lamp_post = bpy.context.active_object
lamp_post.name = "LampPost"
mat_lamp = make_toon_material("Lamp", (0.3, 0.3, 0.35, 1.0), (0.15, 0.15, 0.2, 1.0), (0.4, 0.4, 0.45, 1.0))
lamp_post.data.materials.append(mat_lamp)

bpy.ops.mesh.primitive_uv_sphere_add(radius=0.15, location=(2, -1, 3.2))
lamp_head = bpy.context.active_object
lamp_head.name = "LampHead"
mat_glow = bpy.data.materials.new(name="Glow")
mat_glow.use_nodes = True
mat_glow.node_tree.nodes["Principled BSDF"].inputs[0].default_value = (1.0, 0.9, 0.6, 1.0)
mat_glow.node_tree.nodes["Principled BSDF"].inputs[19].default_value = 5.0  # Emission
lamp_head.data.materials.append(mat_glow)

# --- Cielo (fondo) ---
world = bpy.context.scene.world
world.use_nodes = True
bg = world.node_tree.nodes['Background']
bg.inputs[0].default_value = (0.4, 0.6, 0.9, 1.0)  # Cielo azul
bg.inputs[1].default_value = 1.0

# --- Sol (luz direccional) ---
bpy.ops.object.light_add(type='SUN', location=(5, -3, 8))
sun = bpy.context.active_object
sun.name = "Sun"
sun.data.energy = 3.0
sun.data.color = (1.0, 0.9, 0.7)
sun.rotation_euler = (math.radians(45), 0, math.radians(30))

# --- Cámara ---
bpy.ops.object.camera_add(location=(4, -4, 2.5))
cam = bpy.context.active_object
cam.name = "Camera"
cam.rotation_euler = (math.radians(70), 0, math.radians(45))
bpy.context.scene.camera = cam

# --- Render settings ---
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 16  # Smoke test: bajo para medir velocidad
scene.cycles.use_denoising = True
scene.render.resolution_x = 1080
scene.render.resolution_y = 1920
scene.render.fps = 30
scene.render.image_settings.file_format = 'PNG'

# Frame range (10-15 frames para smoke test)
scene.frame_start = 1
scene.frame_end = 15

# Output path (se pasa por CLI)
# scene.render.filepath = "/tmp/smoke_"

# --- Animación simple (walk cycle básico) ---
# Rotar brazos y piernas en frames alternos
for frame in range(1, 16):
    scene.frame_set(frame)
    t = frame * 0.5
    arm_l.rotation_euler = (math.sin(t) * 0.3, 0, math.radians(20))
    arm_r.rotation_euler = (-math.sin(t) * 0.3, 0, math.radians(-20))
    leg_l.rotation_euler = (-math.sin(t) * 0.2, 0, 0)
    leg_r.rotation_euler = (math.sin(t) * 0.2, 0, 0)
    arm_l.keyframe_insert(data_path="rotation_euler")
    arm_r.keyframe_insert(data_path="rotation_euler")
    leg_l.keyframe_insert(data_path="rotation_euler")
    leg_r.keyframe_insert(data_path="rotation_euler")

print("Escena smoke test creada. Renderizar frames 1-15.")
print("Resolucion: 1080x1920, 16 samples, Cycles CPU")
