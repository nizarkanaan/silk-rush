"""Original Carnival Pier miniatures. Run with Blender 4.5 --background --python."""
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
    Ink='112037', Steel='50647e', Bronze='a4582c', Brass='ffd07b', Ivory='fff1cd',
    Enamel='007a80', Jade='1bcbb8', Velvet='6f1334', Carmine='e32b45',
    Glass='274673', Sky='56a4bc', Glint='b1ecdd', Marquee='ffda77', Pearl='fff8cc',
).items():
    color = tuple((c / 255) ** 2.2 for c in bytes.fromhex(rgb)) + (1,)
    mat = bpy.data.materials.new(name)
    materials[name] = mat
    mat.use_nodes = True
    mat.diffuse_color = color
    shader = mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = color
    rough, metal = {
        'Steel': (.3, .62), 'Bronze': (.32, .72), 'Brass': (.22, .77),
        'Enamel': (.22, .15), 'Carmine': (.21, .12), 'Glass': (.105, .24),
        'Sky': (.14, .21), 'Velvet': (.86, 0),
    }.get(name, (.45, .045))
    shader.inputs['Metallic'].default_value = metal
    shader.inputs['Roughness'].default_value = rough
    if name in ('Glass', 'Sky', 'Glint', 'Marquee', 'Pearl'):
        shader.inputs['Emission Color'].default_value = color
        shader.inputs['Emission Strength'].default_value = 1 if name in ('Marquee', 'Pearl') else .32

# Blender local axes X right, Y aft, Z up. Every component lives in its
# pivot's frame, even the ornament and the details on the tilted car nose.
parts = defaultdict(list)
sides = (-1, 1)


def face(mat, coords):
    parts[mat].append(list(coords))


def finish(name, x):
    empty = bpy.data.objects.new(name, None)
    empty.location.x = x
    empty.empty_display_size = .35
    scene.collection.objects.link(empty)
    count = 0
    for mat, surface in parts.items():
        mesh = bpy.data.meshes.new(name + '_' + mat)
        vertices = {}
        faces = [[vertices.setdefault(tuple(p), len(vertices)) for p in f] for f in surface]
        mesh.from_pydata(list(vertices), [], faces)
        mesh.materials.append(materials[mat])
        assert not mesh.validate(), mesh.name
        mesh.update()
        obj = bpy.data.objects.new(mesh.name, mesh)
        obj.parent = empty
        scene.collection.objects.link(obj)
        count += sum(len(f) - 2 for f in faces)
    print(name, count, 'triangles', flush=True)
    parts.clear()


def rect(x, y, w, d, r=0, n=2):
    """Counterclockwise horizontal contour, specified in half sizes."""
    if not r:
        return [(x + w, y + d), (x - w, y + d), (x - w, y - d), (x + w, y - d)]
    return [(x + i*(w-r) + r*cos((k+a/n)*pi/2), y + j*(d-r) + r*sin((k+a/n)*pi/2))
            for k, (i, j) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1)))
            for a in range(n + 1)]


def belt(mat, a, b):
    for i in range(len(a)):
        face(mat, [a[i-1], a[i], b[i], b[i-1]])


def loft(rows, x=0, y=0, n=2):
    """(height, x extent, y extent, roundover, next colour[, fore/aft offset])."""
    last = None
    for z, w, d, r, mat, *offset in rows:
        ring = [(u, v, z) for u, v in rect(x, y + sum(offset), w, d, r, n)]
        if last:
            belt(prev, last, ring)
        else:
            face(mat, ring[::-1])
        last, prev = ring, mat
    face(mat, ring)


def beam(mat, start, end, w, d=None):
    a, b = Vector(start), Vector(end)
    axis = (b - a).normalized()
    rotation = Vector((0, 0, 1)).rotation_difference(axis)
    rows = [[p + rotation @ Vector((u, v, 0)) for u, v in rect(0, 0, w/2, (d or w)/2)]
            for p in (a, b)]
    face(mat, rows[0][::-1])
    belt(mat, *rows)
    face(mat, rows[1])


def radial(rows, x=0, y=0, z=0, axis=(0, -1, 0), n=12):
    """Turned fittings. Each pair is distance along axis, radius, next colour."""
    rotation = Vector((0, 0, 1)).rotation_difference(Vector(axis))
    last = None
    for a, r, mat in rows:
        ring = [Vector((x, y, z)) + rotation @ Vector((r*cos(i*tau/n), r*sin(i*tau/n), a))
                for i in range(n)]
        if last:
            belt(prev, last, ring)
        else:
            face(mat, ring[::-1])
        last, prev = ring, mat
    face(mat, ring)


def panel(mat, k, depth, points):
    """Vertical relief in one of four cardinal orientations."""
    c, s = round(cos(k*pi/2)), round(sin(k*pi/2))
    face(mat, [(c*u + s*depth, s*u - c*depth, z) for u, z in points])


def diamond(mat, k, depth, x, z, w, h):
    panel(mat, k, depth, [(x, z-h), (x+w, z), (x, z+h), (x-w, z)])


# The Lantern. The skirt tapers away from a brass rubbing rail. Each side
# gets its own reflected skyline, with flashed panes divided by stanchions.
loft([
    (-1.70, 1.79, 1.27, .42, 'Ink'),
    (-1.56, 2.03, 1.51, .47, 'Brass'),
    (-1.50, 2.09, 1.57, .47, 'Enamel'),
    (-1.28, 2.22, 1.70, .49, 'Enamel'),
    (-.60, 2.25, 1.73, .49, 'Brass'),
    (-.55, 2.31, 1.79, .50, 'Ivory'),
    (-.42, 2.31, 1.79, .50, 'Bronze'),
    (-.36, 2.23, 1.71, .48, 'Glass'),
    (1.01, 2.23, 1.71, .48, 'Ink'),
    (1.06, 2.372, 1.847, .56, 'Brass'),
    (1.17, 2.38, 1.855, .56, 'Enamel'),
    (1.22, 2.40, 1.875, .56, 'Enamel'),
    (1.31, 2.34, 1.81, .55, 'Enamel'),
    (1.52, 2.05, 1.52, .56, 'Brass'),
    (1.565, 1.94, 1.41, .56, 'Enamel'),
    (1.70, 1.23, .70, .52, 'Enamel'),
], n=3)

for k in range(4):
    c, s = round(cos(k*pi/2)), round(sin(k*pi/2))
    front = k % 2 == 0
    flat, depth = (1.75, 1.71) if front else (1.23, 2.23)
    # Reflections are cut per pane so that the cabin remains opaque from
    # overhead and renders without sorting issues when wheels overlap.
    bays = [-flat, -.58, .58, flat] if front else [-flat, 0, flat]
    for a, b in zip(bays, bays[1:]):
        panel('Sky', k, depth+.006, [(a,.06), (b,.32), (b,.78), (b-.11,.90), (a+.11,.90), (a,.78)])
        panel('Glint', k, depth+.011, [(a+.10,.04), (a+.24,.08), (a+.59,.79), (a+.47,.79)])
        panel('Glint', k, depth+.011, [(a+.31,.11), (a+.36,.12), (a+.68,.79), (a+.64,.79)])
    for u in bays:
        x, y = c*u+s*depth, s*u-c*depth
        beam('Brass', (x,y,-.39), (x,y,1.04), .108)
        for h in (-.36, 1.006):
            panel('Brass', k, depth+.045, [(u-.20,h), (u,h-.21), (u+.20,h), (u,h+.21)])
    for i in range(-3 if front else -2, 4 if front else 3):
        diamond('Pearl', k, depth+(.165 if front else .17), i*.51, 1.119, .073, .059)
    if front:
        # Sliding vestibule with inset luggage step, handle and ventilator.
        for u in (-.58, .58):
            beam('Brass', (c*u,-c*1.734,-1.43), (c*u,-c*1.748,-.55), .047)
        beam('Bronze', (-.73,-c*1.716,-1.47), (.73,-c*1.716,-1.47), .116, .31)
        beam('Ink', (-.63,-c*1.76,-1.406), (.63,-c*1.76,-1.406), .034, .20)
        beam('Brass', (-.73,-c*1.85,-1.416), (.73,-c*1.85,-1.416), .046, .05)
        beam('Brass', (.40*c,-1.76*c,-1.04), (.40*c,-1.76*c,-.74), .081)
        for i in range(3):
            panel('Ink', k, 1.728, rect(0, -.95-.105*i, .24, .026))
        for u in (-1.20, 1.20):
            diamond('Brass', k, 1.736, u,-.95,.32,.285)
            diamond('Ink', k, 1.744, u,-.95,.23,.212)
            diamond('Marquee', k, 1.751, u,-.95,.105,.125)
            for sign in sides:
                panel('Brass', k, 1.733, [(u+sign*x,z) for x,z in [
                    (.25,-1.015), (.54,-.94), (.54,-.87), (.25,-.93)]][::sign])
    else:
        for i in sides:
            panel('Brass', k, depth+.018, [(i*x,z) for x,z in [
                (.16,-1.02), (.99,-.88), (.99,-.79), (.16,-.88)]][::i])
        diamond('Brass', k, depth+.024, 0,-.97,.28,.30)
        diamond('Marquee', k, depth+.03, 0,-.97,.155,.18)

for i in sides:
    for j in sides:
        beam('Ivory', (i*2.072,j*1.555,-.38), (i*2.072,j*1.555,1.04), .122)
    # Roof grilles and the two trim strips that trail over its curved edge.
    loft([(1.683,.65,.123,.064,'Brass'), (1.726,.63,.108,.06,'Ink')], y=i*.389, n=1)
    for l in range(-3,4):
        beam('Brass', (.159*l,i*.29,1.73), (.159*l,i*.488,1.73), .027)
    for j in sides:
        beam('Brass', (i*.88,j*.59,1.70), (i*.88,j*1.45,1.56), .046)
        beam('Brass', (i*.88,j*1.45,1.56), (i*.88,j*1.814,1.31), .046)

# Bowed suspension yoke to a polished axle cap.
for i in sides:
    beam('Ink', (i*.94,0,1.64), (i*.14,0,2.67), .20, .25)
    beam('Brass', (i*.94,0,1.64), (i*.14,0,2.67), .076, .274)
radial([(-.26,.17,'Brass'), (-.21,.26,'Ink'), (.21,.26,'Brass'), (.26,.17,'Bronze')], z=2.64)
finish('Cabin', -8)


# Peregrine. Hollow cockpit tub, teardrop fenders, raked bonnet and twin
# padded seats with individual headrests. The bow points along Blender -Y.
loft([
    (-.86, .96, 1.24, .19, 'Ink'), (-.54, 1.02, 1.33, .23, 'Steel'),
    (-.47, 1.17, 1.39, .29, 'Ink'),
])
loft([
    (-.56, 1.18, 1.40, .32, 'Velvet'), (-.47, 1.29, 1.53, .39, 'Brass'),
    (-.38, 1.286, 1.54, .40, 'Carmine'), (.02, 1.282, 1.53, .42, 'Ivory'),
    (.095, 1.265, 1.51, .42, 'Carmine'), (.255, 1.22, 1.44, .35, 'Brass'),
    (.315, 1.18, 1.41, .32, 'Carmine'), (.315, 1.08, 1.04, .20, 'Velvet', .18),
    (.15, 1.06, 1.02, .18, 'Ink', .18), (-.29, 1.01, .97, .18, 'Ink', .18),
], n=3)
loft([
    (.26, 1.09, .31, .18, 'Carmine', -1.085), (.365, 1.07, .30, .17, 'Carmine', -1.085),
    (.48, .72, .24, .14, 'Carmine', -1.04),
])
for side in sides:
    for y in (-.94, .94):
        radial([(.94,.30,'Ink'), (1.17,.30,'Steel'), (1.20,.22,'Brass'), (1.22,.11,'Bronze')],
               y=y, z=-.675, axis=(side,0,0))
    x = side*.525
    loft([(-.24,.46,.44,.11,'Ink'), (.04,.47,.46,.12,'Glass'), (.115,.40,.43,.12,'Glass')], x, .29)
    loft([
        (-.18,.47,.12,.08,'Ink', .65), (.63,.465,.15,.1,'Steel', .85),
        (.71,.435,.15,.10,'Ink', .86), (.79,.38,.14,.09,'Ink', .88),
    ], x)
    loft([(.72,.28,.14,.09,'Velvet'), (.90,.31,.14,.09,'Carmine'), (.975,.25,.10,.07,'Carmine')], x, .895)
    for u in (-.355,.355):
        beam('Brass', (x+u,.24,.076), (x+u,-.17,.51), .055)
    radial([(-.407,.052,'Brass'), (-.354,.072,'Ink'), (.354,.072,'Brass'), (.407,.052,'Brass')],
           x=x, y=-.17, z=.49, axis=(1,0,0), n=8)
    beam('Brass', (x,-1.304,.462), (x,-.87,.502), .043)
    radial([(1.416,.193,'Bronze'), (1.505,.20,'Brass'), (1.54,.15,'Pearl')],
           x=side*.797, z=.085)
    radial([(1.49,.133,'Brass'), (1.55,.105,'Marquee')], x=side*.76, z=-.16, axis=(0,1,0), n=8)
    k = side
    # Painted footboard darts sweep towards the car's tail.
    panel('Velvet', k, 1.29, [(side*y,z) for y,z in [
        (-1.0,-.29), (-.25,-.11), (1.05,-.09), (.35,-.23)]][::side])
    diamond('Brass', k, 1.295, -side*.25,-.18,.21,.15)
    diamond('Pearl', k, 1.30, -side*.25,-.18,.122,.077)
    panel('Brass', 2, 1.544, [(side*x,z) for x,z in [
        (.05,-.242), (.53,-.115), (.53,-.058), (.05,-.141)]][::side])
panel('Ink', 0, 1.544, rect(0,-.163,.49,.138,.093))
for i in range(-3,4):
    panel('Brass', 0, 1.55, rect(.113*i,-.163,.019,.118))
diamond('Brass', 0, 1.535, 0,.128,.192,.142)
diamond('Marquee', 0, 1.541, 0,.128,.109,.084)
diamond('Ivory', 2, 1.549, 0,-.158,.15,.135)
finish('Coaster', 8)


# Sunwatch. Twelve two-tone cast rays on a midnight-blue clockwork drum.
# The top of each petal is a convex fold. Separate facets catch the sun.
radial([
    (-.55,2.87,'Ink'), (-.36,3.47,'Bronze'), (-.24,3.68,'Brass'), (-.11,3.68,'Brass'),
    (-.04,3.56,'Ink'), (-.04,3.40,'Marquee'), (-.04,3.27,'Ink'), (-.04,3.16,'Glass'),
], n=48)


def spoke(a, r, t, d):
    return (r*cos(a)-t*sin(a), -d, r*sin(a)+t*cos(a))


def petal(a, r0, r1, width, depth, crest, colors):
    m = (r0+r1)*.5
    corners = [spoke(a, r, t, depth) for r, t in [(r0,0), (m,-width), (r1,0), (m,width)]]
    tip = spoke(a, m, 0, crest)
    for i in range(4):
        face(colors[i%len(colors)], [corners[i-1], corners[i], tip])
    face('Bronze', corners[::-1])


for i in range(12):
    a = i*tau/12
    b = a+pi/12
    petal(a, 1.28, 4.50, .55, .016, .32, ['Brass', 'Bronze', 'Brass', 'Ivory'])
    petal(b, 1.33, 3.94, .28, .014, .18, ['Sky', 'Steel', 'Jade', 'Glint'])
    petal(a, 1.76, 3.95, .178, .242, .381, ['Pearl','Marquee'])
    x, y, z = spoke(b, 2.48, 0, .19)
    radial([(0,.135,'Brass'), (.046,.098,'Pearl')], x,y,z, n=8)
radial([
    (0,1.75,'Bronze'), (.23,1.75,'Brass'), (.31,1.67,'Marquee'), (.31,1.49,'Bronze'),
    (.21,1.40,'Ink'), (.25,1.32,'Glass'), (.35,1.1,'Glass'),
], n=36)
for i in range(8):
    petal(i*tau/8, .05, 1.49 if i%2==0 else 1.04, .24, .361, .485, ['Brass','Marquee','Pearl','Ivory'])
radial([(.31,.42,'Bronze'), (.465,.42,'Brass'), (.51,.355,'Marquee'), (.55,.27,'Pearl')], n=20)
finish('Hub', 0)

bpy.ops.wm.save_as_mainfile(filepath=str(base / 'blender/rides.blend'), compress=True)
bpy.ops.export_scene.gltf(filepath=str(base / 'public/models/rides.glb'),
                          export_format='GLB', export_yup=True, export_animations=False)
