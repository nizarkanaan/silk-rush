"""Build Silk Rush's eight street and roof modules in Blender 4.5 or its bpy wheel."""
from collections import defaultdict
from math import cos, sin, pi, tau
from pathlib import Path
from random import Random

import bpy
from mathutils import Vector


base = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
rand = Random(213)
mats = {}
for name, rgb in dict(
    navy='1d2943', iron='334059', black='10152b', lead='50637e', zinc='869fb2',
    silver='c5d5d6', cream='ffe4ae', bronze='d99543', copper='bc633f', wood='98442e',
    cherry='a3353e', ochre='ed8520', teal='16898b', glass='254b64', leaf='399456',
    sage='95bf48', pine='175e58', rose='e7414d', cedar='c87543', honey='ffbd21',
    rust='693637', patina='246163', sky='89d8d5', brass='f8c362', mint='57c3a7',
    Sunlight='ffba4a', Marquee='ff4c34', Ivory='fff0ae', Ice='66faff', Pearl='ffe399',
).items():
    color = tuple((v/255)**2.2 for v in bytes.fromhex(rgb)) + (1,)
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = color
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = color
    rough, metal = .66, 0
    if name in {'glass', 'sky'}:
        rough, metal = .115, .2
    elif name in {'brass', 'silver', 'copper', 'bronze'}:
        rough, metal = .27, .77
    elif name in {'zinc', 'lead', 'iron', 'patina'}:
        rough, metal = .43, .54
    elif name in {'teal', 'ochre', 'cherry', 'honey', 'navy'}:
        rough, metal = .32, .09
    elif name in {'leaf', 'sage', 'pine', 'cedar', 'wood'}:
        rough = .86
    shader.inputs['Roughness'].default_value = rough
    shader.inputs['Metallic'].default_value = metal
    if name[0].isupper():
        shader.inputs['Emission Color'].default_value = color
        shader.inputs['Emission Strength'].default_value = 1
    mats[name] = mat


# Each material is an editable mesh, with a common local origin. The web
# renderer combines them into just one diffuse and one emissive instance set.
parts = defaultdict(list)
sides = (-1, 1)


def face(mat, vertices):
    parts[mat].append(tuple(vertices))


def finish(name, x, y):
    root = bpy.data.objects.new(name, None)
    scene.collection.objects.link(root)
    root.empty_display_size = .25
    root.location = (x, y, 0)
    triangles = 0
    for mat, panels in parts.items():
        vertices = {}
        faces = [[vertices.setdefault(tuple(p), len(vertices)) for p in panel] for panel in panels]
        mesh = bpy.data.meshes.new(name + '_' + mat)
        mesh.from_pydata(list(vertices), [], faces)
        mesh.materials.append(mats[mat])
        mesh.update()
        obj = bpy.data.objects.new(mesh.name, mesh)
        scene.collection.objects.link(obj)
        obj.parent = root
        triangles += sum(len(f)-2 for f in faces)
    print(name, triangles, 'triangles', flush=True)
    parts.clear()


def belt(mat, a, b):
    for i in range(len(a)):
        color = mat if isinstance(mat, str) else mat[i % len(mat)]
        face(color, [a[i-1], a[i], b[i], b[i-1]])


def ring(r, z, n, x=0, y=0):
    return [(x+r*cos(i*tau/n), y+r*sin(i*tau/n), z) for i in range(n)]


def deck(x, y, z, w, d, cut=0):
    a, b = w/2, d/2
    if not cut:
        return [(x-a,y-b,z), (x+a,y-b,z), (x+a,y+b,z), (x-a,y+b,z)]
    return [(x+u,y+v,z) for u,v in ((cut-a,-b),(a-cut,-b),(a,cut-b),(a,b-cut),
            (a-cut,b),(cut-a,b),(-a,b-cut),(-a,cut-b))]


def block(mat, x, y, z, w, d, h):
    low, high = (deck(x, y, z+i*h/2, w, d) for i in sides)
    belt(mat, low, high)
    face(mat, low[::-1])
    face(mat, high)


def beam(mat, a, b, width):
    a, b = Vector(a), Vector(b)
    v = (b-a).normalized()
    u = v.orthogonal().normalized() * (width/2)
    w = v.cross(u)
    belt(mat, *[[tuple(p+offset) for offset in (-u-w,u-w,u+w,-u+w)] for p in (a,b)])


# Flat inlays face outward. -Y is the front, f = 1 turns onto the right wall.
def side(p, f):
    u, d, h = p
    return ((u,-d,h),(d,u,h),(-u,d,h),(-d,-u,h))[f]


def panel(mat, f, x, d, z, w, h):
    face(mat, [side((x+i*w/2,d,z+j*h/2), f) for i,j in ((-1,-1),(1,-1),(1,1),(-1,1))])


def lathe(n, layers):
    # Radius, height, finish of the next band. Shared loops avoid hidden caps.
    for (r,z,mat), (r2,z2,_) in zip(layers,layers[1:]):
        belt(mat, ring(r,z,n), ring(r2,z2,n))
    r, z, mat = layers[-1]
    face(mat, ring(r,z,n))


# Cedar reservoir. Individual staves, tension straps, gauge and a patinated cap.
for s in sides:
    for t in sides:
        block('iron',s*.90,t*.90,.71,.17,.17,1.42)
        beam('lead',(s*.9,t*.9,.08),(s*.9,-t*.9,1.36),.08)
        beam('iron',(s*.9,t*.9,.08),(-s*.9,t*.9,1.36),.08)
face('navy',ring(1.8,1.42,16)[::-1])
lathe(16,[(1.8,1.42,'iron'),(1.8,1.62,'bronze'),(1.65,1.68,('cedar','wood','copper','wood','cedar')),
          (1.65,4.25,'navy'),(1.91,4.31,'bronze'),(1.91,4.43,('teal','patina')),
          (.26,5.11,'iron'),(.26,5.21,'brass'),(.21,5.30,'bronze')])
for z in (1.82,2.44,3.48,4.08):
    belt('navy',ring(1.67,z,16),ring(1.67,z+.108,16))
    belt('lead',ring(1.67,z+.108,16),ring(1.65,z+.13,16))
for i in range(8):
    a=i*pi/4
    beam('mint',(.25*cos(a),.25*sin(a),5.105),(1.9*cos(a),1.9*sin(a),4.43),.037)
for s in sides:
    block('bronze',s*.23,-1.715,2.88,.05,.08,2.7)
for i in range(9):
    z=1.74+.29*i
    panel('brass',0,0,1.758,z,.49,.057)
    face('bronze',deck(0,-1.725,z+.0285,.49,.066))
block('iron',1.67,0,2.94,.09,.19,2.51)
for i in range(8):
    panel('Ice' if i<5 else 'lead',1,0,1.72,1.96+i*.275,.105,.20)
finish('Reservoir',0,0)


# Rooftop air handler. Folded corners, paired variable-pitch impellers,
# recessed condenser louvres, enamel service panels and safety labels.
last=deck(0,0,0,3.28,2.25,.09)
face('navy',last[::-1])
for h,w,d,cut,mat in [(.18,3.28,2.25,.09,'navy'),(.26,3.32,2.3,.11,'teal'),
                       (1.27,3.32,2.3,.11,'zinc'),(1.32,3.38,2.38,.11,'iron'),
                       (1.41,3.38,2.38,.11,'silver')]:
    edge=deck(0,0,h,w,d,cut)
    belt(mat,last,edge)
    last=edge
face('silver',last)
for f in (0,2):
    panel('navy',f,-.25,1.153,.76,2.42,.84)
    for i in range(6):
        h=.40+i*.128
        face('lead',[side(p,f) for p in ((-1.44,1.183,h),(.94,1.183,h),(.94,1.154,h+.076),(-1.44,1.154,h+.076))])
    for x in (-.66,.14):
        panel('iron',f,x,1.185,.76,.05,.84)
    panel('teal',f,1.26,1.155,.76,.46,.85)
    panel('navy',f,1.26,1.16,.96,.34,.22)
    panel('Ice',f,1.26,1.166,.975,.24,.065)
    for i in range(3):
        panel('brass',f,1.15+i*.1,1.161,.51,.048,.22)
for f in (1,3):
    panel('iron',f,0,1.663,.76,1.94,.82)
    for i in range(12):
        panel('lead',f,-.88+i*.16,1.67,.76,.065,.77)
    panel('ochre',f,0,1.675,.75,.55,.26)
    panel('navy',f,0,1.678,.75,.37,.061)
for s in sides:
    x=s*.805
    belt('iron',ring(.757,1.41,16,x),ring(.723,1.473,16,x))
    belt('teal',ring(.723,1.473,16,x),ring(.644,1.473,16,x))
    face('black',ring(.644,1.473,16,x))
    for i in range(7):
        a=s*.25+i*tau/7
        def blade(r,t,z):
            return (x+r*cos(a+t),r*sin(a+t),z)
        face('lead',[blade(.11,-.32,1.48),blade(.58,.02,1.48),blade(.61,.39,1.498),
                     blade(.46,.52,1.502),blade(.12,.22,1.50)])
        face('zinc',[blade(.11,-.32,1.51),blade(.58,.02,1.51),blade(.59,.13,1.51),blade(.12,-.18,1.51)])
    belt('silver',ring(.48,1.52,12,x),ring(.455,1.52,12,x))
    for i in range(3):
        a=i*pi/3
        face('zinc',[(x+u*cos(a)-v*sin(a),u*sin(a)+v*cos(a),1.527)
                     for u,v,_ in deck(0,0,0,1.35,.025)])
    face('iron',ring(.18,1.535,10,x))
    face('brass',ring(.108,1.57,8,x))
    for i in range(3):
        face('iron',deck(x+(.5+i*.08)*s,.92,1.414,.035,.21))
finish('Chiller',8,0)


# Stairwell. Teal enamel door, wired glass, utility grille and skylight.
block('iron',0,0,1.435,4.8,3.8,2.87)
for f in range(4):
    w,d=(4.8,1.9) if f%2==0 else (3.8,2.4)
    panel('lead',f,0,d+.008,1.54,w-.14,2.57)
    for i in range(7):
        panel('iron',f,0,d+.012,.38+i*.365,w-.14,.025)
    for s in sides:
        panel('bronze',f,s*(w/2-.18),d+.016,1.52,.055,2.60)
    panel('teal',f,0,d+.02,2.64,w-.12,.24)
    if f:
        panel('navy',f,0,d+.03,1.85,2.84,.92)
        for j in range(4):
            panel('glass',f,-1.05+j*.70,d+.04,1.88,.65,.77)
            panel('sky',f,-1.05+j*.70,d+.05,2.2,.65,.084)
block('navy',0,0,3,5,4,.28)
block('silver',0,0,3.16875,5.04,4.04,.0725)
block('black',-.95,-1.942,1.24,1.5,.08,2.48)
block('teal',-.95,-1.994,1.18,1.31,.05,2.36)
panel('navy',0,-.95,2.024,1.77,1.03,.78)
for i in range(3):
    panel('Ice' if i==2 else 'sky',0,-1.27+i*.32,2.03,1.77,.274,.676)
for i in range(5):
    panel('patina',0,-.95,2.025,.345+i*.098,.87,.048)
block('brass',-.5,-2.066,1,.23,.088,.08)
block('Ivory',-.93,-2,2.69,.86,.14,.13)
panel('navy',0,1.1,1.94,1.65,1.42,1.1)
for i in range(7):
    panel('zinc',0,1.1,1.947,1.2+i*.145,1.29,.06)
for x in (-2,2):
    block('copper',x,-1.98,1.43,.097,.11,2.86)
    for h in (.34,1.37,2.33):
        panel('iron',0,x,2.04,h,.15,.085)
face('lead',deck(0,0,3.212,4.76,3.76))
face('navy',deck(0,0,3.22,2.66,1.93))
for i in range(4):
    for j in sides:
        face('teal' if i%2 else 'glass',deck(-.96+i*.64,j*.45,3.2275,.576,.779))
finish('Access',16,0)


# A brass observatory dial. Its root sits on the centre of Chime Tower's
# south wall, unlike the ground-level placement of the other seven modules.
def dial(r, d, n=48):
    return [(x,-z,y) for x,y,z in ring(r,d,n)]


belt('navy',dial(3.95,-.0225),dial(3.95,.033))
for mat,r1,r2 in [('bronze',3.95,3.79),('Sunlight',3.79,3.69),('iron',3.69,3.46),
                  ('brass',3.46,3.32),('navy',3.32,3.23)]:
    belt(mat,dial(r1,.033),dial(r2,.033))
face('Ivory',dial(3.23,.033))
belt('bronze',dial(2.20,.066),dial(2.15,.066))
for i in range(60):
    a=i*tau/60
    def radial(u,v,d):
        return (u*cos(a)+v*sin(a),-d,v*cos(a)-u*sin(a))
    if i%5==0:
        face('Sunlight',[radial(u,v,.06) for u,v in ((.12,3.57),(0,3.72),(-.12,3.57),(0,3.43))])
        face('Pearl',[radial(u,v,.081) for u,v in ((.27,.48),(0,2.08),(-.27,.48))])
        if i%15:
            face('iron',[radial(u,v,.115) for u,v in ((.11,2.88),(0,3.14),(-.11,2.88),(0,2.44))])
    else:
        face('navy',[radial(u,v,.11) for u,v in ((.034,2.93),(.034,3.12),(-.034,3.12),(-.034,2.93))])
# Upright Roman numerals at the cardinal points.
for x,z,text in ((0,2.75,'XII'),(2.73,0,'III'),(0,-2.75,'VI'),(-2.73,0,'IX')):
    widths={'X':.39, 'V':.37, 'I':.12}
    start=x-(sum(widths[ch] for ch in text)+.09*(len(text)-1))/2
    for ch in text:
        w=widths[ch]
        if ch=='I':
            panel('navy',0,start+w/2,.116,z,w,.64)
        else:
            for s in sides:
                top=start+w/2+s*.156
                bottom=start+w/2-(s*.156 if ch=='X' else 0)
                face('navy',[(bottom-.05,-.116,z-.32),(bottom+.05,-.116,z-.32),
                             (top+.05,-.116,z+.32),(top-.05,-.116,z+.32)])
        start+=w+.09
for a,length,d in [(-1.02,1.78,.17),(.94,2.55,.21)]:
    face('black',[radial(u,v,d) for u,v in ((.074,-.52),(.16,length*.63),(0,length),
                                           (-.16,length*.63),(-.074,-.52))])
    face('teal',[radial(u,v,d+.02) for u,v in ((.06,.37),(0,length-.32),(-.06,.37))])
face('copper',dial(.26,.266,16))
face('brass',dial(.16,.2975,16))
finish('Clock',24,0)


# Copper observatory lantern and radio needle, with stepped brass buttresses.
block('iron',0,0,1.5,5.6,5.6,3)
block('bronze',0,0,3.13,5.81,5.81,.31)
block('navy',0,0,5.42,4.30,4.30,4.5)
for f in range(4):
    for i in (-2,-1,0,1,2):
        panel('navy',f,i*.93,2.804,1.41,.72,2.05)
        panel('glass',f,i*.93,2.815,1.40,.52,1.66)
        panel('Sunlight',f,i*.93,2.83,1.55,.125,.94)
    panel('brass',f,0,2.81,2.59,5.6,.12)
    panel('Sunlight',f,0,2.815,2.86,5.6,.104)
    for i in (-1,0,1):
        center=i*1.18
        h=3.86-abs(i)*.58
        panel('bronze',f,center,2.17,5.43,.91,h+.26)
        panel('Sunlight',f,center,2.18,5.43,.73,h)
        panel('Ivory',f,center,2.19,5.43,.395,h-.15)
        for v in sides:
            panel('copper',f,center,2.2,5.43+v*.87,.78,.075)
    for v in sides:
        x,y,_=side((v*1.79,2.25,0),f)
        beam('brass',(x,y,3.20),(x,y,7.66),.102)
    x,y,_=side((2.07,2.07,0),f)
    block('copper',x,y,5.35,.45,.45,4.93)
block('bronze',0,0,7.72,4.6,4.6,.31)
block('patina',0,0,8.43,3,3,1.1)
block('Sunlight',0,0,8.98,3.1,3.1,.27)
block('teal',0,0,9.68,1.97,1.97,1.19)
for f in range(4):
    for i in range(5):
        panel('bronze',f,(i-2)*.59,1.51,8.35,.125,.8)
    panel('Ice',f,0,1,9.69,1.65,.118)
lathe(8,[(.69,10.24,'iron'),(.55,10.93,'bronze'),(.57,11.2,'teal'),(.31,13.75,'brass'),
         (.39,13.96,'navy'),(.15,14.1,'bronze'),(.15,16.72,'Sunlight'),(.16,16.89,'navy'),
         (.16,17.46,'Marquee'),(.25,17.66,'Marquee'),(.11,17.99,'Ivory')])
finish('Beacon',0,10)


# Checker cab, stamped fenders, sloping windshield and whitewall tyres.
last=deck(0,0,.136,1.48,3.84,.19)
face('navy',last[::-1])
for w,d,h,y,cut,mat in [(1.65,3.97,.41,0,.146,'iron'),(1.65,3.95,.52,0,.146,'silver'),
                        (1.65,3.96,.83,0,.16,'ochre'),(1.52,3.82,.969,0,.18,'honey'),
                        (1.52,2.42,.969,0,.14,'honey'),(1.5,2.4,1.032,0,.14,'navy'),
                        (1.34,1.74,1.47,.065,.13,('glass','iron')),
                        (1.41,1.84,1.49,.065,.13,'navy'),(1.31,1.78,1.585,.065,.12,'honey')]:
    edge=deck(0,y,h,w,d,cut)
    belt(mat,last,edge)
    last=edge
face('honey',last)
block('navy',0,0,1.61,.65,.31,.053)
block('Ivory',0,0,1.703,.60,.27,.164)
for f in (0,2):
    panel('black',f,0,1.986,.662,.64,.204)
    for h in (.61,.674,.738):
        panel('silver',f,0,1.989,h,.59,.022)
    for s in sides:
        panel('navy',f,s*.536,1.995,.70,.314,.203)
        panel('Ivory' if f==0 else 'Marquee',f,s*.536,2.011,.7,.26,.142)
    panel('cream',f,0,1.995,.454,.375,.083)
    for i in range(5):
        panel('navy',f,.098*(i-2),.14,1.703,.064,.072)
    # Sky reflected in the raked glass, mirrored on the rear window.
    for start,width in ((-.52,.16),(-.29,.056)):
        offset=.065 if f==2 else -.065
        face('lead',[side((u,d,h),f) for u,d,h in (
            (start,1.204,1.032),(start+width,1.204,1.032),
            (start+width+.24,.875+offset,1.47),(start+.24,.875+offset,1.47))])
for f in (1,3):
    for i in range(18):
        for j in range(2):
            panel('navy' if (i+j)%2 else 'cream',f,(i-8.5)*.082,.827,.69+j*.079,.082,.079)
    for x in (-.12,.686):
        panel('iron',f,x,.829,.831,.161,.045)
    face('honey',[side(p,f) for p in ((-.048,.762,1.017),(.057,.762,1.017),
                                      (.057,.673,1.469),(-.048,.673,1.469))])
    for s in sides:
        def wheel(r,depth):
            return [side((x+s*1.22,z,y+.34),f) for x,y,z in ring(r,depth,10)]
        belt('black',wheel(.34,.70),wheel(.34,.875))
        face('black',wheel(.34,.875))
        face('silver',wheel(.234,.879))
        face('iron',wheel(.173,.881))
        face('brass',wheel(.091,.884))
finish('Taxi',8,10)


# Laurel. A branching scaffold and layered, irregular crowns keep a clear
# trunk below the existing wind bend. Amber buds catch the evening light.
last=deck(0,0,0,1.24,1.24,.13)
for h,w,mat in [(.28,1.4,'lead'),(.32,1.4,'brass'),(.32,1.22,'zinc')]:
    edge=deck(0,0,h,w,w,.13)
    belt(mat,last,edge)
    last=edge
face('rust',last)
belt(('rust','wood'),ring(.19,.32,6),ring(.12,2.34,6))
for x,y,h in ((.67,.36,2.61),(-.72,.12,2.33),(-.22,-.54,2.42)):
    beam('wood',(0,0,h-1.05),(x,y,h),.148)
buds=[]
for i,(x,y,z,w,d,h) in enumerate([
        (0,0,2.42,1.02,.93,.68),(-.62,.04,2.78,.8077,.70,.66),
        (.54,-.35,2.82,.8577,.8094,.75),(.33,.35,3.22,.86,.7447,.82),
        (-.42,-.35,3.44,.74,.62,.71),(-.04,.095,3.73,.73,.66,.544)]):
    lo=(x,y,z-h)
    hi=(x+rand.uniform(-.18,.18),y,z+h)
    skirt=[(x+w*cos(a*pi/4),y+d*sin(a*pi/4),z+rand.uniform(-.17,.17)) for a in range(8)]
    shoulders=[(x+w*.68*cos((a+.5)*pi/2), y+d*.68*sin((a+.5)*pi/2),
                z+h*rand.uniform(.50,.78)) for a in range(4)]
    for a in range(8):
        face('pine' if i<3 else 'leaf',[lo,skirt[a],skirt[a-1]])
        face('leaf' if i<4 else 'sage',[shoulders[a//2],skirt[a],skirt[(a+1)%8]])
    for a in range(4):
        face('sage' if i>1 else 'leaf',[shoulders[a-1],skirt[a*2],shoulders[a]])
        face('sage' if i>2 else 'leaf',[hi,shoulders[a-1],shoulders[a]])
    # Anchor fruit on actual canopy edges, rather than floating point props.
    for a,j in {1:[(4,1)],2:[(6,2),(6,3),(0,3)],3:[(2,0)],4:[(6,2),(6,3)]}.get(i,[]):
        point=Vector(skirt[a]).lerp(Vector(shoulders[j]),.43)
        buds.append(point+Vector((.042*cos(a*pi/4),.042*sin(a*pi/4),0)))
for x,y,z in buds:
    points=ring(.098,z,4,x,y)
    for i in range(4):
        face('brass' if i%2 else 'ochre',[points[i-1],points[i],(x,y,z+.14)])
        face('copper',[points[i],points[i-1],(x,y,z-.096)])
finish('Laurel',16,10)


# A flared lantern on a tapered bronze-banded standard.
last=deck(0,0,0,.36,.36)
for h,w,mat in [(.61,.36,'iron'),(.75,.235,'bronze'),(.9,.235,'brass'),
                (1.05,.16,'navy'),(4.08,.131,'iron'),(4.28,.46,'teal'),
                (4.39,.46,'brass'),(5.06,.565,'Ivory'),(5.15,.63,'bronze'),
                (5.21,.63,'navy'),(5.38,.136,'teal')]:
    edge=deck(0,0,h,w,w)
    belt(mat,last,edge)
    last=edge
face('brass',last)
for s in sides:
    for t in sides:
        beam('navy',(s*.215,t*.215,4.35),(s*.271,t*.271,5.09),.052)
finish('Lamp',24,10)


bpy.ops.wm.save_as_mainfile(filepath=str(base/'blender/city.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(base/'public/models/city.glb'),export_format='GLB',
                          export_yup=True,export_animations=False)
