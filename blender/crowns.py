"""Silk Rush district skyline kit. Run in Blender 4.5 or its bpy wheel."""
from collections import defaultdict
from math import cos, sin, pi, tau
from pathlib import Path

import bpy
from mathutils import Vector


base = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
materials = {}
for name, rgb in dict(
    Navy="192038", Iron="384663", Steel="8297aa", Chalk="fff2cd",
    Brick="a84942", Pearl="ffc898", Bronze="b66930", Gold="ffc254",
    Pine="155761", Patina="309590", Mint="86d6af", Marine="275a86",
    Glass="1a324e", Sail="f37936", Indigo="393975", Cobalt="2375d4",
    Lacquer="772442", Coral="db3855", Rose="ff6878", Berry="b93778",
    Azure="7acbec", Leaf="79b34d", Jade="1d8365", Plum="68285c",
    Butter="ffe08a", Flame="ff7040", Ice="71fafa", Halo="fff4cf",
    Blush="ffaab3", Lime="c2ff82", Iris="ba9bff",
).items():
    color = tuple((v / 255) ** 2.2 for v in bytes.fromhex(rgb)) + (1,)
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.diffuse_color = color
    shader = mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = color
    rough, metal = {
        "Glass": (.105, .24), "Steel": (.3, .74), "Iron": (.48, .52),
        "Gold": (.245, .77), "Bronze": (.32, .68), "Patina": (.52, .41),
        "Lacquer": (.22, .05), "Brick": (.94, 0), "Leaf": (.82, 0),
        "Cobalt": (.36, .23), "Chalk": (.93, 0)
    }.get(name, (.64, .025))
    shader.inputs["Roughness"].default_value = rough
    shader.inputs["Metallic"].default_value = metal
    if name in {"Butter", "Flame", "Ice", "Halo", "Blush", "Lime", "Iris"}:
        shader.inputs["Emission Color"].default_value = color
        shader.inputs["Emission Strength"].default_value = 1
    materials[name] = mat


# The game batches each module into two instanced draws. In Blender each
# material stays an independent object, with its origin at the roof centre.
parts = defaultdict(lambda: ([], []))
sides = (-1, 1)


def polygon(mat, vertices):
    points, faces = parts[mat]
    faces.append(tuple(range(len(points), len(points) + len(vertices))))
    points.extend(vertices)


def finish(name, x, y):
    root = bpy.data.objects.new(name, None)
    root.empty_display_size = .4
    root.location = (x, y, 0)
    scene.collection.objects.link(root)
    count = 0
    for mat, (points, faces) in parts.items():
        mesh = bpy.data.meshes.new(name + "_" + mat)
        # Weld matching panel edges for face-loop editing in Blender.
        ids = {}
        lookup = [ids.setdefault(point, len(ids)) for point in points]
        mesh.from_pydata(list(ids), [], [[lookup[i] for i in face] for face in faces])
        mesh.materials.append(materials[mat])
        mesh.update()
        obj = bpy.data.objects.new(mesh.name, mesh)
        obj.parent = root
        scene.collection.objects.link(obj)
        count += sum(len(face) - 2 for face in faces)
    parts.clear()
    print(name, count, "triangles", flush=True)


def belt(mat, a, b):
    for j in range(len(a)):
        paint = mat if isinstance(mat, str) else mat[j % len(mat)]
        polygon(paint, (a[j - 1], a[j], b[j], b[j - 1]))


def shell(n, rows, x=0, y=0):
    """Cross sections are height, half distance across flats, tint above."""
    angles = [(i - .5) * tau / n for i in range(n)]
    last = None
    for z, r, mat in rows:
        ring = [(x + r * cos(a) / cos(pi / n), y + r * sin(a) / cos(pi / n), z) for a in angles]
        if last:
            belt(previous, last, ring)
        else:
            polygon(mat if isinstance(mat, str) else mat[0], ring[::-1])
        last, previous = ring, mat
    polygon(mat, ring)


def box(mat, x, y, z, w, d, h, rotation=None):
    rows = []
    for s in sides:
        row = []
        for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            p = Vector((u * w, v * d, s * h)) * .5
            if rotation:
                p = rotation @ p
            row.append((x + p.x, y + p.y, z + p.z))
        rows.append(row)
    polygon(mat, rows[0][::-1])
    belt(mat, *rows)
    polygon(mat, rows[1])


def beam(mat, a, b, width, depth=None):
    a, b = Vector(a), Vector(b)
    length = (b - a).length
    orient = Vector((0, 0, 1)).rotation_difference((b - a).normalized())
    box(mat, *((a + b) / 2), width, depth or width, length, orient)


def dial(angle, mat, r, offset, z):
    points = []
    for j in range(16):
        a = j * tau / 16
        points.append((offset * cos(angle) - r * sin(angle) * cos(a),
                       offset * sin(angle) + r * cos(angle) * cos(a), z + r * sin(a)))
    polygon(mat, points)


def inlay(angle, mat, radius, points):
    """Flush, outward-facing ornament in the front plane of a facade."""
    u, v = cos(angle), sin(angle)
    polygon(mat, [(u*radius-v*x, v*radius+u*x, z) for x, z in points])


# Downtown. Four luminous clock faces under a scalloped verdigris bell dome.
shell(4, [(0, 3.15, "Brick"), (.52, 3.15, "Pearl"), (.78, 2.92, "Brick"),
          (4.63, 2.92, "Bronze"), (4.86, 3.23, "Gold"), (5, 3.23, "Pine")])
for x in sides:
    for y in sides:
        box("Pearl", 2.76*x, 2.76*y, 2.68, .53, .53, 3.93)
for i in range(4):
    a = i * pi / 2
    for mat, radius, offset in (("Navy", 1.83, 2.94), ("Gold", 1.68, 2.95), ("Halo", 1.50, 2.96)):
        dial(a, mat, radius, offset, 2.7)
    for dx, dy in ((-.73, .58), (.8, .87)):
        p = Vector((3 * cos(a), 3 * sin(a), 2.7))
        beam("Navy", p, p + Vector((-sin(a) * dx, cos(a) * dx, dy)), .16)
    for h in (1.42, 3.99):
        inlay(a, "Bronze", 2.978, [(-.1, h-.12), (.1, h-.12), (.1, h+.12), (-.1, h+.12)])
shell(12, [(5, 2.83, "Pine"), (5.45, 2.72, ("Patina", "Pine", "Patina")),
           (6.58, 2.45, ("Mint", "Patina", "Patina")), (7.33, 1.56, "Patina"),
           (7.88, .57, "Gold"), (8, .59, "Gold")])
shell(6, [(8, .32, "Bronze"), (8.7, .23, "Butter"), (9.22, .46, "Gold"), (10, .025, "Gold")])
finish("CopperClock", -16, -17)


# Sunburst Bridge. Whitewashed lighthouse with warm stripes and an open lantern.
shell(10, [(0, 3.5, "Marine"), (.66, 3.5, "Chalk"), (2, 3.27, "Sail"),
           (3.35, 3.07, "Chalk"), (5.1, 2.81, "Sail"), (6.27, 2.64, "Bronze"),
           (6.71, 3.61, "Gold"), (7, 3.61, "Chalk")])
for i in range(5):
    a = tau*i/5
    x, y = cos(a), sin(a)
    beam("Marine", (3.05*x, 3.05*y, 3.5), (2.87*x, 2.87*y, 4.73), .48)
shell(8, [(7, 2.12, "Marine"), (7.57, 1.98, "Butter"), (8.6, 1.98, "Halo"),
          (9.73, 1.98, "Marine"), (9.89, 2.44, "Sail"), (11, .54, "Gold")])
for i in range(8):
    a = (i + .5) * tau / 8
    box("Marine", 2.16*cos(a), 2.16*sin(a), 8.58, .17, .17, 2.29)
shell(6, [(11, .27, "Bronze"), (12.32, .15, "Flame"), (12.6, .3, "Butter"), (13, .025, "Butter")])
finish("SunriseLight", 0, -17)


# Copper Quay. Flared wheelhouse, wrap-around bridge windows and radar bar.
box("Marine", 0, 0, 1.15, 7.36, 5.5, 2.3)
box("Sail", 0, 0, 2.62, 7.95, 5.95, .66)
box("Chalk", 0, 0, 3.2, 8.11, 6.14, .5)
box("Glass", 0, 0, 4.45, 7.74, 5.71, 2)
for s in sides:
    for u in (-3, -1, 1, 3):
        box("Ice" if u == 1 else "Patina", u * .95, s * 2.87, 4.59, 1.58, .044, 1.35)
        box("Navy", u * .86, s * 2.75, 1.1, .9, .1, .62)
    for u in (-1, 0, 1):
        box("Patina" if u else "Ice", s * 3.88, u * 1.81, 4.59, .05, 1.46, 1.35)
    for t in sides:
        beam("Chalk", (s*3.7, t*2.72, 2.5), (s*4.25, t*3.11, 5.6), .34)
box("Bronze", 0, 0, 5.58, 8.91, 6.78, .32)
box("Chalk", 0, 0, 5.87, 8.91, 6.78, .26)
shell(6, [(6, 1.46, "Sail"), (7, 1.21, "Marine"), (8.13, .36, "Chalk"),
          (8.58, .36, "Chalk"), (10.32, .16, "Flame"), (11, .18, "Flame")])
box("Marine", 0, 0, 8.75, 4.21, .57, .52)
box("Chalk", 0, 0, 8.85, 4.24, .59, .19)
for s in sides:
    box("Flame" if s < 0 else "Ice", s * 2, 0, 8.74, .38, .64, .59)
finish("PilotHouse", 16, -17)


# Crown Heights. A symmetrical fan of fluted brass piers and warm inlaid rays.
shell(4, [(0, 4, "Bronze"), (.82, 3.83, "Navy"), (5.85, 3.83, "Gold"),
          (7, 2.52, "Indigo"), (11.45, 2.52, "Gold"), (12.13, 1.09, "Navy"),
          (15, 1.02, "Gold"), (16, .41, "Butter"), (20, .046, "Halo")])
for i in range(4):
    a = i * pi / 2
    x, y = cos(a), sin(a)
    for j in range(-2, 3):
        radius = 3.63 if abs(j) == 2 else 2.47
        crest = 12.42 - 2.52 * abs(j)
        u, v = radius*x - 1.55*j*y, radius*y + 1.55*j*x
        beam("Gold", (u, v, .45), (u, v, crest), .58)
        foot = 6.96 if abs(j)<2 else 1.3
        t = 1.55*j
        inlay(a, "Butter", radius+.304, [(t-.1, foot), (t+.1, foot),
                                           (t+.1, crest-.39), (t-.1, crest-.39)])
    for z, mat in ((.84, "Bronze"), (1.27, "Gold"), (1.7, "Butter")):
        for s in sides:
            t = sorted((0, s*2.42))
            outline = [(u, z+1.43-abs(u)*.56) for u in t]
            inlay(a, mat, 3.856, outline + [(u, h+.22) for u, h in outline[::-1]])
    inlay(a, "Gold", 3.859, [(0, 3.53), (.84, 4.55), (0, 5.57), (-.84, 4.55)])
    inlay(a, "Butter", 3.878, [(0, 3.98), (.46, 4.55), (0, 5.12), (-.46, 4.55)])
    beam("Butter", (1.06*x, 1.06*y, 12.2), (1.06*x, 1.06*y, 14.9), .42)
finish("Aureate", -16, 0)


# Lantern Park. Curved red roofs built from three nested, upturned eaves.
def eave(z, size):
    below = None
    for mat, scale, lift, curl in (("Lacquer", .65, -.36, 0), ("Gold", 1, -.2, .58),
                                  ("Coral", 1, 0, .58), ("Rose", .7, .46, .14),
                                  ("Coral", .43, 1.35, 0)):
        r = size * scale
        row = []
        for s in sides:
            for x, y in ((-1, -1), (0, -1), (1, -1), (1, 0)):
                row.append((s*x*r, s*y*r, z + lift + curl*abs(x*y)))
        if below:
            belt(previous, below, row)
        below, previous = row, mat
    polygon("Coral", below)


for z, size, roof in ((0, 4.64, 2.63), (3.86, 3.55, 6.58), (7.66, 2.53, 9.65)):
    shell(4, [(z, size*.72, "Lacquer"), (z+.44, size*.69, "Butter"),
              (roof-.54, size*.69, "Lacquer"), (roof, size*.69, "Coral")])
    for i in range(4):
        a = (i+.5) * pi/2
        box("Lacquer", cos(a)*size*.95, sin(a)*size*.95, (z+roof)/2, .48, .48, roof-z)
        for u in (-.31*size, 0, .31*size):
            inlay(i*pi/2, "Lacquer", size*.694, [(u-.08,z+.43), (u+.08,z+.43),
                                                  (u+.08,roof-.53), (u-.08,roof-.53)])
    eave(roof, size)
shell(6, [(11, .44, "Bronze"), (11.52, .18, "Butter"), (12.07, .46, "Gold"), (13, .025, "Gold")])
finish("LanternTemple", 0, 0)


# Zenith Row. Four chamfered outriggers frame a suspended, two-tone crystal.
shell(8, [(0, 4, "Navy"), (.71, 4, "Ice"), (.9, 4, "Indigo"), (4.44, 3.56, "Gold"),
          (5, 2.83, "Glass"), (6.65, .83, "Ice"), (7.85, .87, "Cobalt")])
shell(8, [(7.31, 2.84, "Navy"), (7.55, 2.84, "Ice"), (7.84, 2.84, "Gold"),
          (7.84, 2.48, "Navy"), (7.31, 2.48, "Navy")])
shell(6, [(7.76, .37, ("Cobalt", "Ice", "Azure")), (12, 2.21, ("Ice", "Cobalt", "Azure")),
          (17.6, 1.43, ("Azure", "Ice", "Cobalt")), (19, .68, "Gold"),
          (23.24, .12, "Halo"), (24, .023, "Halo")])
for i in range(4):
    x, y = cos(i*pi/2), sin(i*pi/2)
    for mat, spread, width in (("Gold", 0, .63), ("Ice", .38, .17)):
        a, b, c = (4.06+spread, 1.66), (3.14+spread, 6.32), (2.48+spread, 13.29)
        beam(mat, (x*a[0], y*a[0], a[1]), (x*b[0], y*b[0], b[1]), width)
        beam(mat, (x*b[0], y*b[0], b[1]), (x*c[0], y*c[0], c[1]), width)
    beam("Gold", (x*2.5, y*2.5, 13.25), (x*1.39, y*1.39, 16.03), .35)
finish("Prism", 16, 0)


# Cloud Gardens. Glass conservatory, folded leaves and a luminous lotus bud.
def petal(a, radius, z, scale, paints):
    points = []
    for x, y, height in ((0, 0, 0), (.51, -.49, .22), (1, 0, .99),
                         (.51, .49, .22), (.6, 0, .61), (.63, 0, .15)):
        u, v = radius + x * scale, y * scale
        points.append((u*cos(a)-v*sin(a), u*sin(a)+v*cos(a), z+scale*height))
    for j in range(4):
        previous = points[(j-1) % 4]
        polygon(paints[j % 2], (previous, points[j], points[4]))
        polygon(paints[2], (points[j], previous, points[5]))


shell(12, [(0, 4, "Pine"), (.62, 4, "Gold"), (.83, 3.91, "Jade"), (3.78, 3.72, "Lime"),
           (4, 3.52, "Patina"), (5.47, 3.27, ("Mint", "Patina", "Azure")),
           (6.95, 2.42, ("Mint", "Azure", "Patina")), (7.86, 1, "Gold"), (8, 1, "Gold")])
for i in range(8):
    petal(i*tau/8, 2.46, .87, 2.35, ("Leaf", "Mint", "Leaf"))
for i in range(6):
    a = i * tau/6
    nodes = [(r*cos(a), r*sin(a), z) for r,z in ((3.55,4), (3.29,5.47), (2.46,6.95), (1,7.9))]
    for start, end in zip(nodes, nodes[1:]):
        beam("Gold", start, end, .13)
for i in range(6):
    petal(i*tau/6, .19, 7.73, 1.38, ("Rose", "Blush", "Berry"))
shell(6, [(8, .42, "Butter"), (9, .74, "Halo"), (10, .025, "Halo")])
finish("LotusDome", -16, 17)


# Carnival Pier. Raspberry and vanilla canvas, scalloped valance, flying pennant.
shell(12, [(0, 4.48, "Plum"), (.42, 4.48, ("Berry", "Pearl")),
           (3.41, 4.36, "Gold"), (3.71, 4.71, "Butter"), (3.96, 4.71, ("Rose", "Chalk")),
           (5.22, 3.01, ("Coral", "Chalk")), (7.81, .41, "Gold"), (8, .34, "Gold")])
for i in range(12):
    a = i*tau/12
    points = []
    for u, z in ((1.21, 3.57), (-1.21, 3.57), (-.91, 2.92), (0, 2.54), (.91, 2.92)):
        points.append((4.54*cos(a)-u*sin(a), 4.54*sin(a)+u*cos(a), z))
    polygon("Blush" if i % 2 else "Iris", points)
    beam("Gold", (4.66*cos(a-pi/12),4.66*sin(a-pi/12), .36),
         (4.66*cos(a-pi/12),4.66*sin(a-pi/12), 3.7), .12)
shell(6, [(8, .125, "Bronze"), (9.51, .125, "Butter"), (9.74, .27, "Halo"), (10, .023, "Halo")])
banner = [(0, 0, 9.35), (1.26, .44, 9.56), (2.32, -.21, 9.14),
          (1.26, .44, 8.63), (0, 0, 8.36)]
for triangle in ((0, 1, 3, 4), (1, 2, 3)):
    polygon("Coral", [banner[i] for i in triangle])
    polygon("Coral", [(banner[i][0], banner[i][1]-.016, banner[i][2]) for i in triangle[::-1]])
finish("BigTop", 0, 17)


# Ember Works. Blast furnace, refractory stripes, external gas returns.
shell(4, [(0, 4, "Iron"), (.58, 4, "Bronze"), (1.07, 3.76, "Navy"),
          (4.67, 3.76, "Iron"), (5.59, 3.92, "Sail"), (6, 3.91, "Iron")])
for i in range(4):
    x, y = cos(i*pi/2), sin(i*pi/2)
    for j in (-1,0,1):
        beam("Flame", (3.77*x-j*y,3.77*y+j*x,1.62), (3.77*x-j*y,3.77*y+j*x,4.32), .46)
    a = (2.96*x, 2.96*y, 5.77)
    b = (2.96*x, 2.96*y, 8.49)
    c = (1.61*x, 1.61*y, 9.53)
    beam("Steel", a, b, .61)
    beam("Steel", (3.01*x, 3.01*y, 8.17), c, .61)
shell(8, [(6, 2.11, "Brick"), (8.52, 1.92, "Chalk"), (9.71, 1.81, "Brick"),
          (10.88, 1.7, "Chalk"), (11.74, 1.61, "Iron"), (12.06, 1.85, "Navy"),
          (12.56, 1.85, "Flame"), (13.01, 1.55, "Iron"), (14, 1.55, "Steel"),
          (14, 1.18, "Navy"), (13.3, 1.14, "Flame")])
finish("Kiln", 16, 17)


bpy.ops.wm.save_as_mainfile(filepath=str(base / "blender/crowns.blend"), compress=True)
bpy.ops.export_scene.gltf(filepath=str(base / "public/models/crowns.glb"),
                          export_format="GLB", export_yup=True, export_animations=False)
