"""Rebuild the original modular city kit. Run with Blender 4.5 or its bpy wheel."""
import bpy
from math import cos, sin, pi
from pathlib import Path
from random import Random

base = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
rand = Random(213)
mats = {}

def paint(name, rgb, glow=False):
    m = bpy.data.materials.new(name)
    c = tuple((v/255)**2.2 for v in bytes.fromhex(rgb)) + (1,)
    m.diffuse_color = c
    m.use_nodes = True
    shader = m.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = c
    shader.inputs['Roughness'].default_value = 0.75
    if glow:
        shader.inputs['Emission Color'].default_value = c
        shader.inputs['Emission Strength'].default_value = 1
    mats[name] = m

for k,v in dict(navy='24304b',iron='36445d',black='172439',lead='516781',zinc='8693a1',
                silver='b3bbc3',cream='f4d3a2',bronze='d68d4c',copper='c66446',
                wood='985243',cherry='a34960',ochre='eb9835',teal='4f949c',glass='365573',
                leaf='477b77',sage='799d70',pine='315867',rose='9a484a').items(): paint(k,v)
paint('Sunlight','ffd07f', True)
paint('Marquee','ff8661', True)
paint('Ivory','fff1ba', True)

def kit(name, at):
    global root
    root = bpy.data.objects.new(name, None)
    scene.collection.objects.link(root)
    root.location = at
    root.empty_display_size = .25

def part(mat, pos, scale, rot=(0,0,0)):
    o = bpy.context.active_object
    o.data.materials.append(mats[mat])
    o.name = root.name + ' ' + mat
    o.parent = root
    o.location = pos
    o.rotation_euler = rot
    o.scale = scale
    return o

def block(mat, x,y,z,w,d,h, rot=(0,0,0)):
    bpy.ops.mesh.primitive_cube_add(size=1)
    return part(mat,(x,y,z),(w,d,h),rot)

def roundel(mat,x,y,z,r,h,n=12,top=None,rot=(0,0,0)):
    bpy.ops.mesh.primitive_cone_add(vertices=n,radius1=r,radius2=r if top is None else top,depth=h)
    return part(mat,(x,y,z),(1,1,1),rot)

# Z is up, -Y faces the street. Each root marks bottom center for placement.
kit('Reservoir',(0,0,0))
for a in (-1,1):
    for b in (-1,1):
        block('iron',a*.91,b*.91,.84,.18,.18,1.68)
        block('iron',a*.91,0,.84,.08,.08,2.24,(b*.91,0,0))
roundel('navy',0,0,1.54,1.84,.24)
roundel('wood',0,0,2.98,1.65,2.66)
for i in range(12):
    angle=i*pi/6
    if i%3:
        block('copper' if i%2 else 'rose', 1.6*cos(angle),1.6*sin(angle),2.98,.05,.81,2.62,(0,0,angle))
for z in (1.85,2.42,3.47,4.13):
    roundel('navy',0,0,z,1.714,.105)
roundel('iron',0,0,4.36,1.89,.17)
roundel('teal',0,0,4.79,1.91,.73,top=.17)
roundel('navy',0,0,5.18,.17,.24)

kit('Chiller',(8,0,0))
block('navy',0,0,.12,3.35,2.35,.24)
block('zinc',0,0,.79,3.25,2.25,1.15)
block('silver',0,0,1.36,3.38,2.38,.13)
for s in [-1,1]:
    x=s*.8
    roundel('lead',x,0,1.45,.71,.08,16)
    roundel('black',x,0,1.5,.61,.04,16)
    for a in range(3):
        block('lead',x,0,1.53,.115,1.08,.03,(0,0,a*pi/3))
    roundel('zinc',x,0,1.54,.16,.06,8)
    block('navy',0,s*1.128,.81,2.95,.026,.82)
    for j in range(5): block('lead',0,s*1.148,.49+j*.16,2.93,.048,.064)
block('ochre',1.636,0,.72,.056,.57,.34)

kit('Access',(16,0,0))
block('iron',0,0,1.55,4.8,3.8,3.1)
block('lead',0,0,1.65,4.86,3.86,2.77)
block('navy',0,0,3,5,4,.28)
block('zinc',0,0,3.18,5.04,4.04,.095)
block('black',-.95,-1.942,1.24,1.5,.08,2.48)
block('teal',-.95,-1.994,1.18,1.31,.05,2.36)
block('glass',-.95,-2.024,1.8,.92,.045,.7)
block('cream',-.5,-2.07,1,.21,.08,.08)
block('Ivory',-.93,-2,2.69,.86,.14,.13)
for k in range(2):
    block('iron',1.1,-1.94,1.62+k*.44,1.37,.05,.3)

kit('Clock',(24,0,0))
for depth,rad,mat in [(0,3.95,'navy'),(-.05,3.71,'bronze'),(-.08,3.6,'Sunlight'),(-.12,3.41,'iron'),(-.15,3.23,'Ivory')]:
    roundel(mat,0,depth,0,rad,.045,48,rot=(pi/2,0,0))
for j in range(24):
    a=j*pi/12
    block('navy',2.78*sin(a),-.185,2.78*cos(a),.16 if j%2==0 else .09,.035,.58 if j%2==0 else .26,(0,a,0))
for a,l in [(-.95,1.77),(.97,2.58)]:
    block('black',l*.5*sin(a),-.22,l*.5*cos(a),.205,.055,l,(0,a,0))
roundel('copper',0,-.27,0,.27,.055,12,rot=(pi/2,0,0))

kit('Beacon',(0,10,0))
block('iron',0,0,1.6,5.6,5.6,3.2)
block('Sunlight',0,0,2.87,5.68,5.68,.12)
block('bronze',0,0,3.13,5.81,5.81,.31)
block('navy',0,0,5.42,4.3,4.3,4.5)
for k in (-1,1):
    for i in (-1,0,1):
        block('Sunlight',i*1.38,k*2.16,5.48,.55,.12,3.7)
        block('Sunlight',k*2.16,i*1.38,5.48,.12,.55,3.7)
    for b in (-1,1):
        block('copper',k*2.03,b*2.03,5.35,.45,.45,5.1)
block('bronze',0,0,7.72,4.6,4.6,.31)
block('lead',0,0,8.43,3,3,1.1)
block('Sunlight',0,0,8.98,3.1,3.1,.27)
block('teal',0,0,9.68,1.97,1.97,1.19)
roundel('iron',0,0,12,.61,4,8,.24)
roundel('bronze',0,0,15.7,.16,4,8)
roundel('Marquee',0,0,17.75,.2,.48,8)

kit('Taxi',(8,10,0))
block('navy',0,0,.35,1.55,3.88,.44)
block('ochre',0,0,.72,1.65,3.96,.51)
block('glass',0,0,1.21,1.51,2.35,.5)
block('ochre',0,0,1.52,1.58,2.46,.13)
block('Ivory',0,0,1.68,.6,.27,.21)
for a in (-1,1):
    block('iron',a*.755,.08,1.17,.057,.125,.6)
    block('Ivory',a*.56,-1.985,.76,.4,.052,.21)
    block('Marquee',a*.57,1.985,.76,.4,.052,.21)
    for b in (-1,1):
        roundel('black',a*.78,b*1.22,.34,.34,.15,10,rot=(0,pi/2,0))
        roundel('zinc',a*.862,b*1.22,.34,.195,.044,10,rot=(0,pi/2,0))

kit('Laurel',(16,10,0))
block('iron',0,0,.16,1.4,1.4,.32)
roundel('wood',0,0,1.4,.19,2.8,6,.11)
for i,(x,y,z,r,mat) in enumerate([(0,0,2.64,1.2,'pine'),(.38,-.32,3.14,.99,'leaf'),(-.55,.27,3.25,.85,'leaf'),(.15,.31,3.5,.82,'sage')]):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1,radius=r)
    part(mat,(x,y,z),(1,1,1.16),(rand.random(),rand.random(),rand.random()))

kit('Lamp',(24,10,0))
block('navy',0,0,.44,.36,.36,.88)
block('iron',0,0,2.47,.145,.145,3.67)
block('bronze',0,0,4.37,.56,.56,.14)
block('Ivory',0,0,4.83,.45,.45,.8)
block('iron',0,0,5.29,.63,.63,.18)

# Combine static details per material and module to keep glTF scene traversal cheap.
for root in [obj for obj in scene.objects if obj.type=='EMPTY']:
    sets = {}
    for child in root.children:
        sets.setdefault(child.data.materials[0].name,[]).append(child)
    for name,parts in sets.items():
        bpy.ops.object.select_all(action='DESELECT')
        for child in parts: child.select_set(True)
        bpy.context.view_layer.objects.active=parts[0]
        if len(parts)>1: bpy.ops.object.join()
        bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
        parts[0].name=root.name+'_'+name
bpy.ops.object.select_all(action='DESELECT')
bpy.ops.wm.save_as_mainfile(filepath=str(base/'blender/city.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(base/'public/models/city.glb'),export_format='GLB',export_yup=True,export_animations=False)
