"""
Escena completa para el video promocional 3D estilo toon.
Personaje Píxel caminando por una calle, 30s a 30fps (900 frames).
Renderizado con Cycles CPU en GitHub Actions.
"""

import bpy
import math

# --- Limpiar escena ---
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)

# --- Materiales toon ---
def make_toon_material(name, color_base, color_shadow, color_highlight, emission=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    nodes.clear()

    output = nodes.new('ShaderNodeOutputMaterial')
    output.location = (400, 0)

    toon = nodes.new('ShaderNodeBsdfToon')
    toon.location = (0, 0)
    toon.inputs['Color'].default_value = color_base
    toon.inputs['Size'].default_value = 0.5
    toon.inputs['Smooth'].default_value = 0.0

    fresnel = nodes.new('ShaderNodeFresnel')
    fresnel.location = (-200, -200)
    fresnel.inputs['IOR'].default_value = 1.5

    mix = nodes.new('ShaderNodeMixShader')
    mix.location = (200, 0)

    rim = nodes.new('ShaderNodeEmission')
    rim.location = (0, -200)
    rim.inputs['Color'].default_value = color_highlight
    rim.inputs['Strength'].default_value = 1.5

    links.new(toon.outputs['BSDF'], mix.inputs[1])
    links.new(rim.outputs['Emission'], mix.inputs[2])
    links.new(fresnel.outputs['Fac'], mix.inputs['Fac'])
    links.new(mix.outputs['Shader'], output.inputs['Surface'])

    if emission > 0:
        # Agregar emisión al toon
        emit = nodes.new('ShaderNodeEmission')
        emit.location = (0, 200)
        emit.inputs['Color'].default_value = color_base
        emit.inputs['Strength'].default_value = emission
        # Mezclar con el toon
        mix2 = nodes.new('ShaderNodeMixShader')
        mix2.location = (300, 0)
        mix2.inputs['Fac'].default_value = 0.15
        links.new(mix.outputs['Shader'], mix2.inputs[1])
        links.new(emit.outputs['Emission'], mix2.inputs[2])
        links.new(mix2.outputs['Shader'], output.inputs['Surface'])

    return mat

# Colores
TEAL = (0.078, 0.722, 0.651, 1.0)
SKIN = (0.96, 0.84, 0.72, 1.0)
DARK = (0.118, 0.106, 0.294, 1.0)
GRAY = (0.4, 0.4, 0.45, 1.0)
BLUE_GRAY = (0.3, 0.35, 0.45, 1.0)
WARM_YELLOW = (1.0, 0.85, 0.4, 1.0)
WHITE = (0.95, 0.95, 0.95, 1.0)

# --- Materiales ---
mat_skin = make_toon_material("Skin", SKIN, (0.8, 0.7, 0.6, 1.0), (1.0, 0.9, 0.8, 1.0))
mat_sudadera = make_toon_material("Sudadera", TEAL, (0.05, 0.5, 0.45, 1.0), (0.3, 0.9, 0.8, 1.0))
mat_pants = make_toon_material("Pants", (0.2, 0.2, 0.25, 1.0), (0.1, 0.1, 0.15, 1.0), (0.3, 0.3, 0.35, 1.0))
mat_ground = make_toon_material("Ground", (0.35, 0.35, 0.4, 1.0), (0.2, 0.2, 0.25, 1.0), (0.5, 0.5, 0.55, 1.0))
mat_building = make_toon_material("Building", BLUE_GRAY, (0.2, 0.25, 0.35, 1.0), (0.4, 0.45, 0.55, 1.0))
mat_building_warm = make_toon_material("BuildingWarm", (0.5, 0.4, 0.35, 1.0), (0.35, 0.25, 0.2, 1.0), (0.6, 0.5, 0.45, 1.0))
mat_lamp = make_toon_material("Lamp", (0.3, 0.3, 0.35, 1.0), (0.15, 0.15, 0.2, 1.0), (0.4, 0.4, 0.45, 1.0))
mat_glow = make_toon_material("Glow", WARM_YELLOW, WARM_YELLOW, (1.0, 1.0, 0.8, 1.0), emission=3.0)
mat_hair = make_toon_material("Hair", (0.15, 0.1, 0.08, 1.0), (0.08, 0.05, 0.03, 1.0), (0.25, 0.18, 0.12, 1.0))

# --- Personaje Píxel (mejorado) ---
# Cabeza (más grande, estilo cartoon)
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.4, location=(0, 0, 1.7))
head = bpy.context.active_object
head.name = "Head"
head.scale = (1.0, 0.95, 1.05)  # Ligeramente ovalado
head.data.materials.append(mat_skin)

# Cabello (simple, estilo cartoon)
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.42, location=(0, -0.05, 1.85))
hair = bpy.context.active_object
hair.name = "Hair"
hair.scale = (1.0, 0.9, 0.6)
hair.data.materials.append(mat_hair)

# Cuerpo (sudadera, más ancho)
bpy.ops.mesh.primitive_cylinder_add(radius=0.28, depth=0.65, location=(0, 0, 1.05))
body = bpy.context.active_object
body.name = "Body"
body.data.materials.append(mat_sudadera)

# Capucha (esfera en la espalda)
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.2, location=(0, -0.15, 1.35))
hood = bpy.context.active_object
hood.name = "Hood"
hood.scale = (1.0, 0.8, 0.9)
hood.data.materials.append(mat_sudadera)

# Cordones (cilindros finos naranjas)
mat_cord = make_toon_material("Cord", (1.0, 0.5, 0.1, 1.0), (0.8, 0.35, 0.05, 1.0), (1.0, 0.6, 0.2, 1.0))
for i, x in enumerate([-0.08, 0.08]):
    bpy.ops.mesh.primitive_cylinder_add(radius=0.02, depth=0.3, location=(x, 0.25, 1.15))
    cord = bpy.context.active_object
    cord.name = f"Cord_{i}"
    cord.rotation_euler = (math.radians(30), 0, 0)
    cord.data.materials.append(mat_cord)

# Piernas
bpy.ops.mesh.primitive_cylinder_add(radius=0.11, depth=0.5, location=(-0.14, 0, 0.45))
leg_l = bpy.context.active_object
leg_l.name = "LegL"
leg_l.data.materials.append(mat_pants)

bpy.ops.mesh.primitive_cylinder_add(radius=0.11, depth=0.5, location=(0.14, 0, 0.45))
leg_r = bpy.context.active_object
leg_r.name = "LegR"
leg_r.data.materials.append(mat_pants)

# Brazos
bpy.ops.mesh.primitive_cylinder_add(radius=0.09, depth=0.48, location=(-0.38, 0, 1.1))
arm_l = bpy.context.active_object
arm_l.name = "ArmL"
arm_l.rotation_euler = (0, 0, math.radians(25))
arm_l.data.materials.append(mat_sudadera)

bpy.ops.mesh.primitive_cylinder_add(radius=0.09, depth=0.48, location=(0.38, 0, 1.1))
arm_r = bpy.context.active_object
arm_r.name = "ArmR"
arm_r.rotation_euler = (0, 0, math.radians(-25))
arm_r.data.materials.append(mat_sudadera)

# Manos (esferas)
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.08, location=(-0.5, 0.1, 0.9))
hand_l = bpy.context.active_object
hand_l.name = "HandL"
hand_l.data.materials.append(mat_skin)

bpy.ops.mesh.primitive_uv_sphere_add(radius=0.08, location=(0.5, 0.1, 0.9))
hand_r = bpy.context.active_object
hand_r.name = "HandR"
hand_r.data.materials.append(mat_skin)

# Ojos (más grandes, estilo cartoon)
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.08, location=(-0.12, 0.35, 1.75))
eye_l = bpy.context.active_object
eye_l.name = "EyeL"
eye_l.data.materials.append(mat_skin)

bpy.ops.mesh.primitive_uv_sphere_add(radius=0.08, location=(0.12, 0.35, 1.75))
eye_r = bpy.context.active_object
eye_r.name = "EyeR"
eye_r.data.materials.append(mat_skin)

# Pupilas
mat_pupil = bpy.data.materials.new(name="Pupil")
mat_pupil.use_nodes = True
mat_pupil.node_tree.nodes["Principled BSDF"].inputs[0].default_value = (0.05, 0.05, 0.08, 1.0)

bpy.ops.mesh.primitive_uv_sphere_add(radius=0.045, location=(-0.12, 0.38, 1.75))
pupil_l = bpy.context.active_object
pupil_l.name = "PupilL"
pupil_l.data.materials.append(mat_pupil)

bpy.ops.mesh.primitive_uv_sphere_add(radius=0.045, location=(0.12, 0.38, 1.75))
pupil_r = bpy.context.active_object
pupil_r.name = "PupilR"
pupil_r.data.materials.append(mat_pupil)

# Brillo en ojos (catchlight)
mat_catch = bpy.data.materials.new(name="Catchlight")
mat_catch.use_nodes = True
mat_catch.node_tree.nodes["Principled BSDF"].inputs[0].default_value = (1.0, 1.0, 1.0, 1.0)
mat_catch.node_tree.nodes["Principled BSDF"].inputs[19].default_value = 2.0

bpy.ops.mesh.primitive_uv_sphere_add(radius=0.02, location=(-0.1, 0.39, 1.78))
catch_l = bpy.context.active_object
catch_l.name = "CatchL"
catch_l.data.materials.append(mat_catch)

bpy.ops.mesh.primitive_uv_sphere_add(radius=0.02, location=(0.14, 0.39, 1.78))
catch_r = bpy.context.active_object
catch_r.name = "CatchR"
catch_r.data.materials.append(mat_catch)

# Boca (sonrisa simple)
bpy.ops.mesh.primitive_torus_add(major_radius=0.06, minor_radius=0.015, location=(0, 0.36, 1.6))
mouth = bpy.context.active_object
mouth.name = "Mouth"
mouth.rotation_euler = (math.radians(90), 0, 0)
mouth.scale = (1.2, 0.5, 1.0)
mat_mouth = bpy.data.materials.new(name="Mouth")
mat_mouth.use_nodes = True
mat_mouth.node_tree.nodes["Principled BSDF"].inputs[0].default_value = (0.8, 0.3, 0.3, 1.0)
mouth.data.materials.append(mat_mouth)

# --- Escena: calle ---
# Suelo (más grande)
bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 0, 0))
ground = bpy.context.active_object
ground.name = "Ground"
ground.data.materials.append(mat_ground)

# Líneas de calle
for i in range(-5, 6):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(i * 3, 0, 0.01))
    line = bpy.context.active_object
    line.name = f"StreetLine_{i}"
    line.scale = (0.8, 0.1, 0.01)
    mat_line = bpy.data.materials.new(name=f"Line_{i}")
    mat_line.use_nodes = True
    mat_line.node_tree.nodes["Principled BSDF"].inputs[0].default_value = (0.9, 0.9, 0.9, 1.0)
    line.data.materials.append(mat_line)

# Edificios (más, con variación)
buildings = [
    (4, 3, 5, 1.8, "BuildingWarm"),
    (-5, 4, 4, 1.5, "Building"),
    (6, -2, 6, 2.0, "Building"),
    (-7, -1, 3.5, 1.3, "BuildingWarm"),
    (8, 2, 4.5, 1.6, "Building"),
    (-3, 6, 3, 1.2, "Building"),
]
for i, (x, y, h, w, mat_name) in enumerate(buildings):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, h/2))
    bldg = bpy.context.active_object
    bldg.name = f"Building_{i}"
    bldg.scale = (w, w*0.7, h)
    mat = bpy.data.materials[mat_name] if mat_name in bpy.data.materials else mat_building
    bldg.data.materials.append(mat)

    # Ventanas (pequeños cubos emisivos)
    for wy in range(1, int(h)):
        for wx in range(-1, 2):
            if (i + wy + wx) % 3 == 0:
                bpy.ops.mesh.primitive_cube_add(size=0.3, location=(x + wx*0.4, y - w*0.35, wy))
                win = bpy.context.active_object
                win.name = f"Window_{i}_{wy}_{wx}"
                win.data.materials.append(mat_glow)

# Farolas
for i, (x, y) in enumerate([(2, -2), (-2, 1), (5, 1), (-4, -2)]):
    bpy.ops.mesh.primitive_cylinder_add(radius=0.04, depth=3, location=(x, y, 1.5))
    post = bpy.context.active_object
    post.name = f"LampPost_{i}"
    post.data.materials.append(mat_lamp)

    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.12, location=(x, y, 3.2))
    head_lamp = bpy.context.active_object
    head_lamp.name = f"LampHead_{i}"
    head_lamp.data.materials.append(mat_glow)

# Cielo con gradiente (usar world nodes)
world = bpy.context.scene.world
world.use_nodes = True
nodes = world.node_tree.nodes
links = world.node_tree.links
nodes.clear()

bg_output = nodes.new('ShaderNodeOutputWorld')
bg_bg = nodes.new('ShaderNodeBackground')
sky_tex = nodes.new('ShaderNodeTexSky')
sky_tex.sky_type = 'HOSEK_WILKIE'
sky_tex.sun_elevation = math.radians(15)  # Atardecer
sky_tex.sun_rotation = math.radians(30)
sky_tex.turbidity = 3.0

links.new(sky_tex.outputs['Color'], bg_bg.inputs['Color'])
links.new(bg_bg.outputs['Background'], bg_output.inputs['Surface'])

# Sol (luz direccional, warm)
bpy.ops.object.light_add(type='SUN', location=(5, -3, 8))
sun = bpy.context.active_object
sun.name = "Sun"
sun.data.energy = 2.5
sun.data.color = (1.0, 0.85, 0.6)
sun.rotation_euler = (math.radians(40), 0, math.radians(30))

# Luz de relleno (fría, suave)
bpy.ops.object.light_add(type='AREA', location=(-3, 2, 4))
fill = bpy.context.active_object
fill.name = "FillLight"
fill.data.energy = 50
fill.data.color = (0.7, 0.8, 1.0)
fill.data.size = 3

# --- Cámara (plano medio, sigue al personaje) ---
bpy.ops.object.camera_add(location=(3, -3, 2))
cam = bpy.context.active_object
cam.name = "Camera"
cam.rotation_euler = (math.radians(75), 0, math.radians(45))
bpy.context.scene.camera = cam

# --- Animación: walk cycle (30s = 900 frames) ---
# Personaje camina hacia adelante
# Brazos y piernas se mueven en ciclo
total_frames = 900
for frame in range(1, total_frames + 1):
    bpy.context.scene.frame_set(frame)
    t = frame * 0.15  # Velocidad del walk cycle

    # Posición del personaje (camina hacia adelante en Y)
    walk_speed = 0.02
    pos_y = frame * walk_speed
    head.location = (0, pos_y, 1.7)
    body.location = (0, pos_y, 1.05)
    hood.location = (0, pos_y - 0.15, 1.35)
    leg_l.location = (-0.14, pos_y, 0.45)
    leg_r.location = (0.14, pos_y, 0.45)
    arm_l.location = (-0.38, pos_y, 1.1)
    arm_r.location = (0.38, pos_y, 1.1)
    hand_l.location = (-0.5, pos_y + 0.1, 0.9)
    hand_r.location = (0.5, pos_y + 0.1, 0.9)
    hair.location = (0, pos_y - 0.05, 1.85)
    eye_l.location = (-0.12, pos_y + 0.35, 1.75)
    eye_r.location = (0.12, pos_y + 0.35, 1.75)
    pupil_l.location = (-0.12, pos_y + 0.38, 1.75)
    pupil_r.location = (0.12, pos_y + 0.38, 1.75)
    catch_l.location = (-0.1, pos_y + 0.39, 1.78)
    catch_r.location = (0.14, pos_y + 0.39, 1.78)
    mouth.location = (0, pos_y + 0.36, 1.6)
    for i, x in enumerate([-0.08, 0.08]):
        # cordones siguen al cuerpo
        pass

    # Walk cycle: rotación de brazos y piernas
    arm_swing = math.sin(t) * 0.4
    leg_swing = math.sin(t) * 0.3

    arm_l.rotation_euler = (arm_swing, 0, math.radians(25))
    arm_r.rotation_euler = (-arm_swing, 0, math.radians(-25))
    leg_l.rotation_euler = (-leg_swing, 0, 0)
    leg_r.rotation_euler = (leg_swing, 0, 0)

    # Sutil bounce (arriba/abajo)
    bounce = abs(math.sin(t * 2)) * 0.03
    head.location.z = 1.7 + bounce
    body.location.z = 1.05 + bounce

    # Keyframes
    for obj in [head, body, hood, leg_l, leg_r, arm_l, arm_r, hand_l, hand_r, hair,
                eye_l, eye_r, pupil_l, pupil_r, catch_l, catch_r, mouth]:
        obj.keyframe_insert(data_path="location")
        obj.keyframe_insert(data_path="rotation_euler")

# Cámara sigue al personaje (sutil)
for frame in range(1, total_frames + 1):
    bpy.context.scene.frame_set(frame)
    pos_y = frame * 0.02
    cam.location = (3, pos_y - 3, 2.2)
    cam.keyframe_insert(data_path="location")

# --- Render settings ---
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 32
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 4
scene.cycles.diffuse_bounces = 2
scene.cycles.glossy_bounces = 1
scene.cycles.transmission_bounces = 0
scene.cycles.volume_bounces = 0
scene.render.resolution_x = 1080
scene.render.resolution_y = 1920
scene.render.fps = 30
scene.render.image_settings.file_format = 'PNG'

scene.frame_start = 1
scene.frame_end = total_frames

print(f"Escena completa creada. {total_frames} frames a renderizar.")
print("Resolucion: 1080x1920, 32 samples, Cycles CPU")
print("Personaje: Píxel (walk cycle, 30s)")
print("Escena: calle con edificios, farolas, cielo atardecer")