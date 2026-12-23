"""Build the jumping spider. Run in Blender 4.5 via --background --python."""
import math
import random
from pathlib import Path
import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
rng = random.Random(4058)
sin, cos, pi = math.sin, math.cos, math.pi
X, Y, Z = map(Vector, ((1, 0, 0), (0, 1, 0), (0, 0, 1)))


def rgb(code):
    srgb = [int(code[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(((v + .055) / 1.055) ** 2.4 if v > .04045 else v / 12.92 for v in srgb)


DARK = rgb('17132b')
INK = rgb('292445')
BLUE = rgb('383568')
EDGE = rgb('545489')
GOLD = rgb('ffbb1d')
SUN = rgb('ffe057')
ORANGE = rgb('ed7919')
CREAM = rgb('fff4c1')
FLUFF = rgb('beafd5')
BLACK = rgb('09081c')
WHITE = rgb('ffffff')


def material(name, roughness, glow=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.use_backface_culling = True
    nodes = m.node_tree.nodes
    p = nodes.get('Principled BSDF')
    p.inputs['Roughness'].default_value = roughness
    tint = nodes.new('ShaderNodeVertexColor')
    tint.layer_name = 'Paint'
    tint.location = (-450, 210)
    m.node_tree.links.new(tint.outputs['Color'], p.inputs['Base Color'])
    if glow:
        p.inputs['Emission Color'].default_value = (*glow, 1)
        p.inputs['Emission Strength'].default_value = 1
    return m


SHELL = material('Iris • Velvet', .77, (.007, .005, .016))
LENS = material('Iris • Lens', .17)
GLEAM = material('Iris • Catchlight', .4, (.8, .8, .8))


class Part:
    """Collect geometry in world coordinates, then offset it to a joint pivot."""
    def __init__(self):
        self.points = []
        self.faces = []
        self.colors = []

    def point(self, pos, color):
        i = len(self.points)
        self.points.append(Vector(pos))
        self.colors.append((*color, 1.0))
        return i

    def rings(self, rows):
        for lower, upper in zip(rows, rows[1:]):
            for i in range(len(lower)):
                j = (i + 1) % len(lower)
                self.faces.append((lower[i], lower[j], upper[j], upper[i]))

    def oval(self, center, scale, color, n=12, m=8):
        c = Vector(center)
        def pos(t, u):
            return c + Vector((sin(t) * cos(u) * scale[0], sin(u) * scale[1], cos(t) * cos(u) * scale[2]))
        # Rotate about the fore/aft axis. Single pole vertices keep joint seams smooth.
        back = self.point(pos(0, -pi / 2), color)
        front = self.point(pos(0, pi / 2), color)
        rows = [[self.point(pos(2 * pi * i / n, pi * (j / m - .5)), color)
                 for i in range(n)] for j in range(1, m)]
        self.rings(rows)
        for i in range(n):
            self.faces.append((back, rows[0][i], rows[0][i-1]))
            self.faces.append((front, rows[-1][i-1], rows[-1][i]))

    def limb(self, a, b, profile, n=10, curve=Vector((0, 0, 0))):
        a, b = Vector(a), Vector(b)
        direction = (b - a).normalized()
        sideways = direction.cross(Z).normalized()
        up = direction.cross(sideways)
        rows = []
        for t, width, paint in profile:
            center = a.lerp(b, t) + curve * sin(t * pi)
            rows.append([self.point(center + width * (cos(i * 2*pi/n) * sideways + sin(i * 2*pi/n) * up), paint)
                         for i in range(n)])
        self.rings(rows)
        self.faces.append(tuple(reversed(rows[0])))
        self.faces.append(tuple(rows[-1]))

    def tuft(self, p, normal, tilt, size, color):
        # Tiny swept tufts. Solid, opaque geometry avoids sorting on depth overlaps.
        tangent = tilt.cross(normal).normalized()
        base = p - normal * size * .32
        a = self.point(base - tangent * size * .43, color)
        b = self.point(base + tangent * size * .43, color)
        c = self.point(base + normal.cross(tangent) * size * .65, color)
        d = self.point(p + (normal * .5 + tilt * .85) * size, color)
        self.faces.extend(((a, b, d), (b, c, d), (c, a, d)))

    def finalize(self, name, pivot, parent=None, mat=SHELL):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata([p - pivot for p in self.points], [], self.faces)
        mesh.update()
        pigment = mesh.color_attributes.new(name='Paint', type='FLOAT_COLOR', domain='POINT')
        pigment.data.foreach_set('color', [x for color in self.colors for x in color])
        mesh.color_attributes.active_color = pigment
        mesh.polygons.foreach_set('use_smooth', [True] * len(mesh.polygons))
        mesh.materials.append(mat)
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.collection.objects.link(obj)
        if parent:
            obj.parent = parent
            obj.location = pivot - parent.matrix_world.translation
        else:
            obj.location = pivot
        bpy.context.view_layer.update()
        return obj


def carapace(part, center, scale, strip, head=False):
    c = Vector(center)
    def surface(t, lat):
        # Warp the pigment rings into two nested lightning-yellow chevrons.
        if head:
            shift = .55 * max(0, cos(t)) * max(0, 1 - abs(sin(t))*1.7)
        else:
            shift = .37 * (1 - abs(sin(t)) * 2.3) * max(0, cos(t)) ** .6
        u = lat + shift * cos(lat)
        w = cos(u) * (1.0 + .09 * sin(u) if head else 1.0 - .1 * sin(u))
        return c + Vector((sin(t) * w * scale[0], sin(u) * scale[1], cos(t) * w * scale[2]))
    n = 36
    rows = [[part.point(surface(2 * pi * j / n, u), color) for j in range(n)] for u, color in strip]
    part.rings(rows)
    part.faces.append(tuple(reversed(rows[0])))
    part.faces.append(tuple(rows[-1]))
    for _ in range(365 if head else 560):
        t = rng.uniform(-2.2, 2.2)
        u = rng.uniform(-1.53, .45 if head else 1.29)
        p = surface(t, u)
        normal = (p - c).normalized()
        direction = Vector((normal.x * .5, -1, -rng.random() * .65)).normalized()
        patch = min(strip, key=lambda v: abs(v[0] - u))[1]
        tint = tuple(channel * rng.uniform(.77, 1.34) for channel in patch)
        part.tuft(p, normal, direction, rng.uniform(.008, .020), tint)


abdomen, body, lenses, reflections = Part(), Part(), Part(), Part()
carapace(abdomen, (0, -.163, .264), (.232, .292, .215), [
    (-1.567, DARK), (-1.35, INK), (-1.14, INK), (-.95, BLUE),
    (-.85, INK), (-.841, ORANGE), (-.78, GOLD), (-.65, SUN), (-.63, INK),
    (-.49, INK), (-.32, INK), (-.315, GOLD), (-.25, GOLD), (-.04, SUN), (-.03, INK),
    (.12, INK), (.31, INK), (.46, INK), (.47, GOLD), (.54, GOLD), (.55, INK),
    (.82, DARK), (1.12, DARK), (1.4, DARK), (1.567, DARK)])
carapace(body, (0, .184, .238), (.215, .204, .194), [
    (-1.567, DARK), (-1.31, DARK), (-1.1, INK), (-.82, INK), (-.58, INK),
    (-.32, INK), (-.12, BLUE), (.08, BLUE), (.085, GOLD), (.18, SUN), (.24, GOLD),
    (.25, INK), (.43, INK), (.61, INK), (.88, INK), (1.11, DARK), (1.34, DARK),
    (1.567, DARK)], True)
silk_tip = Vector((0, -.480, .160))
for side in [-1, 1]:
    # Four pairs of eyes and a warm rim below the two largest lenses.
    for x, y, z, r in [(.091, .356, .258, .087), (.175, .307, .326, .038),
                       (.207, .25, .303, .023), (.185, .153, .321, .026)]:
        p = Vector((side * x, y, z))
        body.oval(p - Y * .008, (r * 1.06, r * .62, r * 1.07), GOLD if r > .07 else BLUE, 28, 10)
        lenses.oval(p, (r, r, r * 1.015), BLACK, 24 if r > .04 else 12, 15 if r > .04 else 8)
        reflections.oval(p + Vector((-.33, .831, .43)) * r, (r * .209,) * 3, WHITE, 10, 7)
        reflections.oval(p + Vector((.28, .947, .13)) * r, (r * .077,) * 3, CREAM, 8, 5)
    body.oval((side * .047, .356, .137), (.043, .047, .056), INK)
    body.limb((side * .051, .39, .125), (side * .031, .42, .078),
              [(0, .022, EDGE), (.37, .019, EDGE), (.69, .012, BLUE), (1, .002, DARK)])
    body.limb((side * .123, .28, .149), (side * .091, .414, .118),
              [(0, .024, DARK), (.49, .027, INK), (.54, .028, EDGE),
               (.83, .036, FLUFF), (1, .017, FLUFF)], curve=.013*Z)
    palp = Vector((side * .09, .414, .118))
    body.oval(palp, (.041, .039, .049), FLUFF)
    for _ in range(55):
        normal = Vector((rng.uniform(-1, 1), rng.random(), rng.uniform(-1, 1))).normalized()
        body.tuft(palp + normal * .042, normal, -Z, rng.uniform(.016, .029), FLUFF)

    # Paired spinnerets taper inward below the rear of the striped abdomen.
    # Their tips meet the same outgoing strand, centred on the silk marker.
    abdomen.limb((side * .036, -.393, .196), silk_tip + X * (side * .014),
                 [(0, .025, DARK), (.28, .030, BLUE), (.50, .023, INK),
                  (.60, .018, DARK), (.69, .019, EDGE), (.88, .016, BLUE),
                  (.95, .014, GOLD), (1, .013, CREAM)], n=12, curve=-.005*Z)

origin = Vector((0, 0, .235))
thorax = body.finalize('Mantle', origin)
lenses.finalize('Lenses', origin, thorax, LENS)
reflections.finalize('Catchlights', origin, thorax, GLEAM)
waist = Vector((0, .052, .245))
rear = abdomen.finalize('Abdomen', waist, thorax)
outlet = bpy.data.objects.new('SilkOrigin', None)
bpy.context.collection.objects.link(outlet)
outlet.empty_display_type = 'PLAIN_AXES'
outlet.empty_display_size = .024
outlet.parent = rear
outlet.location = silk_tip - waist

# Rest locations in the XY plane. Build knees in a vertical plane through each
# hip and ankle so the runtime can solve the two moving links analytically.
sockets = [
    ((.127, .213, .190), .350, (.457, .574, .087), (.488, .709, .003)),
    ((.150, .132, .181), .350, (.558, .326, .078), (.659, .389, .003)),
    ((.158, .039, .176), .343, (.557, -.123, .072), (.653, -.17, .003)),
    ((.136, -.032, .194), .403, (.435, -.526, .087), (.468, -.653, .003)),
]
for side, label in [(-1, 'L'), (1, 'R')]:
    for index, (hip, height, ankle, toe) in enumerate(sockets):
        start, mid, end = [Vector((side * x, y, z)) for x, y, z in (hip, ankle, toe)]
        knee = start.lerp(mid, .54)
        knee.z = height
        suffix = f'_{label}{index}'
        size = 1.14 if index == 0 else 1 if index < 3 else 1.07
        def profile(entries):
            return [(t, r * size, c) for t, r, c in entries]
        femur = Part()
        femur.limb(start, knee, profile([
            (-.04, .026, DARK), (.16, .042, DARK), (.3, .038, INK), (.56, .049, INK),
            (.72, .048, BLUE), (.74, .047, ORANGE), (.91, .044, GOLD), (1, .04, SUN)]))
        femur.oval(knee, (.045 * size,) * 3, GOLD, 12, 8)
        upper = femur.finalize('Hip' + suffix, start)

        shin = Part()
        shin.limb(knee, mid, profile([
            (0, .04, GOLD), (.09, .041, GOLD), (.11, .04, INK), (.21, .042, INK),
            (.55, .032, DARK), (.72, .027, DARK), (.73, .027, GOLD), (.82, .025, SUN),
            (.832, .025, INK), (1, .019, DARK)]), curve=(mid - start).normalized() * .014)
        shin.oval(mid, (.02 * size,) * 3, DARK, 8, 5)
        lower = shin.finalize('Knee' + suffix, knee, upper)

        foot = Part()
        foot.limb(mid, end, profile([(0, .018, INK), (.35, .019, INK), (.58, .015, DARK),
                                    (.90, .009, DARK), (.995, .002, DARK)]), 8, curve=Z*.012)
        tip = foot.finalize('Ankle' + suffix, mid, lower)
        marker = bpy.data.objects.new('Toe' + suffix, None)
        bpy.context.collection.objects.link(marker)
        marker.empty_display_type = 'PLAIN_AXES'
        marker.empty_display_size = .025
        marker.parent = tip
        marker.location = end - mid

for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type == 'VIEW_3D':
            v = area.spaces.active
            v.region_3d.view_distance = 2.6
            v.region_3d.view_location = (0, 0, .225)
            v.region_3d.view_rotation = Vector((-.5, -1.0, -.55)).to_track_quat('-Z', 'Y')
            v.shading.color_type = 'VERTEX'
        # Clear Blender's initial file browser path, including trailing bytes.
        for space in area.spaces:
            if space.type == 'FILE_BROWSER' and space.params:
                space.params.directory = b'/' * len(space.params.directory)
                space.params.directory = b'//'

bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / 'blender/spider.blend'), compress=False)
bpy.ops.export_scene.gltf(
    filepath=str(ROOT / 'public/models/spider.glb'),
    export_format='GLB', export_animations=False, export_yup=True,
    export_vertex_color='ACTIVE', export_texcoords=False)
