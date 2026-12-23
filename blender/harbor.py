"""Original shipping modules for Silk Rush. Run with Blender 4.5 or its bpy wheel.

One unit equals one game metre. Blender Z is up. Keep the named parents when
exporting to GLB. The loader recentres each module before instancing it.
"""
from collections import defaultdict
from pathlib import Path

import bpy
from mathutils import Vector


base = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
materials = {}
for name, value in dict(
    Iron="262c46", Carbon="1b2237", Blue="3c526b", Steel="758da0", Zinc="adc7c9",
    Rust="a73f3e", Coral="f45d35", Tangerine="ff953a", Cream="ffe5b1", Glass="326780",
    Sunset="ffbc5a", Lamp="fff4bd", Signal="ff463e", Aqua="84f9dc",
    RedFrame="952d42", Red="de4d4b", RedRib="fa7353",
    TealFrame="1a495e", Teal="238897", TealRib="50b6ad",
    GoldFrame="ad4b24", Gold="ee8a2e", GoldRib="ffc64a",
).items():
    color = tuple((channel / 255) ** 2.2 for channel in bytes.fromhex(value)) + (1,)
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.diffuse_color = color
    shader = mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = color
    rough, metal = {
        "Iron": (.45, .6), "Carbon": (.58, .13), "Glass": (.13, .21),
        "Zinc": (.36, .58), "Steel": (.3, .68), "Rust": (.88, .17)
    }.get(name, (.48, .24))
    shader.inputs["Roughness"].default_value = rough
    shader.inputs["Metallic"].default_value = metal
    if name in {"Sunset", "Signal", "Lamp", "Aqua"}:
        shader.inputs["Emission Color"].default_value = color
        shader.inputs["Emission Strength"].default_value = 1
    materials[name] = mat


# Each material is one editable mesh. Vertices use module-local coordinates.
geometry = defaultdict(lambda: ([], []))


def add(mat, vertices, faces):
    points, panels = geometry[mat]
    start = len(points)
    points.extend(vertices)
    panels.extend(tuple(start + index for index in face) for face in faces)


def finish(name, offset):
    root = bpy.data.objects.new(name, None)
    root.empty_display_size = .35
    root.location = offset
    scene.collection.objects.link(root)
    for paint, (vertices, faces) in geometry.items():
        mesh = bpy.data.meshes.new(name + "_" + paint)
        mesh.from_pydata(vertices, [], faces)
        mesh.materials.append(materials[paint])
        mesh.update()
        obj = bpy.data.objects.new(mesh.name, mesh)
        obj.parent = root
        scene.collection.objects.link(obj)
    geometry.clear()


def box(mat, x, y, z, width, depth, height, rotation=None):
    verts = []
    for sz in (-1, 1):
        for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            p = Vector((width * sx, depth * sy, height * sz)) * .5
            if rotation:
                p = rotation @ p
            verts.append((p.x + x, p.y + y, p.z + z))
    add(mat, verts, [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4),
                     (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])


def beam(mat, start, end, width, depth=None):
    a, b = Vector(start), Vector(end)
    delta = b - a
    rot = Vector((0, 0, 1)).rotation_difference(delta.normalized())
    box(mat, *((a + b) / 2), width, depth or width, delta.length, rot)


def band(mat, y, z, x0, x1, width, depth):
    beam(mat, (x0, y, z[0]), (x1, y, z[1]), width, depth)


# A pair of chevrons is the dockyard's wayfinding motif.
def arrows(x, y, z, size):
    for dx in (-.53, .53):
        for sign in (-1, 1):
            beam("Cream", (x + dx * size, y, z + sign * size),
                 (x + (dx + .77) * size, y, z), .35 * size, .035)


def cargo(tint):
    frame, rib = tint + "Frame", tint + "Rib"
    box(tint, 0, 0, 2, 9.84, 3.78, 3.86)
    for s in (-1, 1):
        # Corrugated outer skin. Shallow folds leave a smooth climbing face.
        for i in range(18):
            if 6 <= i <= 10:
                continue
            x = (i - 8.5) * .52
            skin = [(x - .20, s * 1.888), (x - .12, s * 1.962),
                    (x + .12, s * 1.962), (x + .20, s * 1.888)]
            if s == 1:
                skin.reverse()
            add(rib, [(a, b, z) for z in (.19, 3.81) for a, b in skin],
                [(i, i + 1, i + 5, i + 4) for i in range(3)])
        arrows(-.46, 1.924 * s, 2, .78)
        for z in (.105, 3.895):
            box(frame, 0, 1.905 * s, z, 9.96, .19, .21)
            box(frame, 4.89 * s, 0, z, .22, 3.8, .21)
        # Opposed doors and locking bars on each short end.
        for t in (-1, 1):
            box(frame, 4.86 * s, 1.846 * t, 2, .26, .30, 3.68)
            box(frame, 4.934 * s, .84 * t, 2, .04, 1.62, 3.50)
            box(tint, 4.955 * s, .84 * t, 2, .025, 1.47, 3.32)
            box("Zinc", 4.98 * s, .38 * t, 2, .04, .079, 3.5)
            box("Iron", 4.982 * s, .62 * t, 1.35, .036, .45, .10)
            box("Cream", 4.67 * s, 1.981 * t, 3.54, .21, .03, .24)
    for i in range(17):
        box(rib, (i - 8) * .56, 0, 3.96, .21, 3.57, .075)


for i, color in enumerate(("Red", "Teal", "Gold")):
    cargo(color)
    finish("Cargo" + color, (-16, (i - 1) * 7, 0))


# The crane's enclosed service shaft doubles as a 24 metre climbing wall.
box("Iron", 0, 0, 12, 5.55, 5.55, 24)
box("Carbon", 0, 0, .61, 6, 6, 1.22)
for side in (-1, 1):
    for end in (-1, 1):
        box("Coral", 2.71 * side, 2.71 * end, 12.48, .58, .58, 22.92)
    for i in range(5):
        height = 1.25 + i * 4.55
        beam("Rust", (-2.46, side * 2.83, height), (2.46, side * 2.83, height + 4.46), .39, .17)
        beam("Tangerine", (2.46, side * 2.90, height), (-2.46, side * 2.90, height + 4.46), .32, .16)
        box("Coral", 0, side * 2.88, height, 5.01, .23, .20)
        box("Blue", side * 2.81, 0, height + 2.28, .08, 4.62, 4.29)
        box("Sunset", side * 2.93, 1.93, height + 2.25, .08, .21, 3.87)
    # Ladder inset between two vertical rails.
    for y in (-.65, .65):
        box("Coral", side * 2.93, y, 12.6, .14, .16, 22.8)
    for i in range(25):
        box("Steel", side * 2.88, 0, 1.59 + .91 * i, .12, 1.22, .12)
    box("Cream", 0, side * 2.89, .85, 5.6, .23, .22)

# Overhanging glass control house with dusk-lit panes and crimson livery.
box("Carbon", 0, 0, 24.39, 9, 8, .78)
box("Coral", 0, 0, 25.28, 8.95, 7.93, 1.05)
box("Glass", 0, 0, 27, 8.68, 7.63, 2.4)
box("Rust", 0, 0, 28.66, 9, 8, .68)
box("Tangerine", 0, 0, 28.18, 8.98, 7.92, .32)
for s in (-1, 1):
    for i in range(-2, 3):
        box("Iron", i * 2.12, s * 3.89, 26.91, .19, .20, 2.25)
        box("Iron", s * 4.4, i * 1.88, 26.91, .18, .19, 2.25)
    for i in (-1, 0, 1):
        box("Sunset", 1.06 + 2.12 * i, s * 3.842, 27.44, 1.89, .04, .94)
        box("Sunset", 4.36 * s, .94 + 1.88 * i, 27.44, .04, 1.61, .94)
    box("Aqua", 4.47 * s, 0, 24.84, .06, 7.6, .085)
    box("Lamp", 0, 3.96 * s, 24.84, 8.66, .07, .085)
    for i in range(7):
        band("Cream", 3.97 * s, (25.03, 25.65), -3.27 + .56 * i, -2.97 + .56 * i, .19, .05)

# Long lattice boom. Keep the top flat and the middle lane unobstructed.
box("Carbon", 7.5, 0, 30.43, 34.8, 5.3, 2.54)
box("Rust", 7.5, 0, 29.24, 35, 6, .48)
box("Coral", 7.5, 0, 31.68, 35, 6, .58)
box("Blue", 7.5, 0, 31.89, 34.86, 4.39, .20)
for s in (-1, 1):
    for i in range(17):
        a = -9.86 + 2.04 * i
        band("Tangerine", 2.82 * s, (29.37, 31.53) if i % 2 else (31.53, 29.37),
             a, a + 2.04, .30, .24)
        box("Cream", a + .98, 1.86 * s, 31.994, 1.19, .18, .012)
    box("Sunset", 7.5, s * 2.99, 31.58, 34.74, .035, .13)
    for x in (-9.77, 24.77):
        box("Signal", x, 2.98 * s, 30.48, .45, .04, .75)
for x in (-9.77, 24.77):
    box("Coral", x, 0, 30.42, .46, 5.98, 2.36)

# Twin high pylons, guy lines and running lights.
for side in (-1, 1):
    y = side * 2.55
    box("Coral", 0, y, 36, 1.8, .9, 8)
    box("Iron", 0, side * 2.94, 36, 1.39, .12, 7.24)
    for i in range(3):
        band("Tangerine", side * 2.97, (32.5 + i * 2.34, 34.8 + i * 2.34),
             -.64, .64, .23, .055)
    for x in (-9.5, 12, 24.4):
        beam("Iron", (0, y, 39.8), (x, y, 31.92), .13)
    box("Signal", 0, 2.65 * side, 40.89, 1.7, .58, .22)
box("Rust", 0, 0, 40.40, 2, 6, .8)
box("Tangerine", 0, 0, 40.89, 2, 5, .22)

# Suspended spreader fits one 10 × 4 shipping box. Its underside is at 16 m.
for side in (-1, 1):
    for end in (-1, 1):
        beam("Iron", (18 + end * 4.56, side * 1.62, 16.92),
             (18 + end * 2.54, side * 1.62, 29.02), .11)
        box("Lamp", 18 + end * 4.73, side * 1.98, 16.60, .5, .04, .17)
box("Iron", 18, 0, 16.50, 10, 4, 1)
box("Tangerine", 18, 0, 16.06, 9.98, 4.01, .12)
for side in (-1, 1):
    for i in range(12):
        x = 13.7 + i * .75
        band("Tangerine", side * 1.999, (16.15, 16.84), x, x + .38, .32, .02)
finish("QuayCrane", (0, 0, 0))

# Keep Blender's startup file browser from saving a local home path.
for screen in bpy.data.screens:
    for area in screen.areas:
        for space in area.spaces:
            if space.type == "FILE_BROWSER" and space.params:
                # RNA leaves the old bytes beyond the string terminator.
                space.params.directory = b"/" * len(space.params.directory)
                space.params.directory = b"//"
bpy.ops.wm.save_as_mainfile(filepath=str(base / "blender/harbor.blend"), compress=False)
bpy.ops.export_scene.gltf(filepath=str(base / "public/models/harbor.glb"), export_format="GLB",
                          export_yup=True, export_texcoords=False, export_animations=False)
