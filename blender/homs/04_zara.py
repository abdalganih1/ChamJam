# ChamJam - Radaa Al-Zalam | Homs: Al-Zara thermal power station
# hyperbolic cooling towers, striped stack, turbine hall with crane, 3 x 220 MW turbine sets
import bpy, bmesh, random
from math import pi, sin, cos, acos
random.seed(7)
for coll in (bpy.data.objects, bpy.data.meshes, bpy.data.curves, bpy.data.materials,
             bpy.data.images, bpy.data.textures, bpy.data.actions):
    for d in list(coll):
        coll.remove(d)

# --- procedural materials (baked to textures at the end) ---
def mat(name, c1, c2, kind='noise', scale=8.0, rough=0.85, metal=0.0, uv=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    p = nt.nodes['Principled BSDF']
    p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal
    if kind == 'flat':
        p.inputs['Base Color'].default_value = (*c1, 1)
        return m
    m['bake'] = 1
    if kind == 'ablaq':                 # Mamluk ablaq: alternating dark/light courses
        m['tile'] = 1
        uvn = nt.nodes.new('ShaderNodeTexCoord').outputs['UV']
        t = nt.nodes.new('ShaderNodeTexBrick')
        t.inputs['Scale'].default_value = 1.0
        t.inputs['Brick Width'].default_value, t.inputs['Row Height'].default_value = 0.5, 0.25
        t.inputs['Mortar Size'].default_value = 0.012
        w = nt.nodes.new('ShaderNodeTexWave')
        w.bands_direction, w.wave_profile = 'Y', 'SAW'
        w.inputs['Scale'].default_value = 2.0     # 2 courses per metre -> 1 m period
        r = nt.nodes.new('ShaderNodeValToRGB')
        r.color_ramp.interpolation = 'CONSTANT'
        r.color_ramp.elements[0].color = (*c1, 1)
        r.color_ramp.elements[1].position = 0.5
        r.color_ramp.elements[1].color = (*c2, 1)
        mix = nt.nodes.new('ShaderNodeMix')
        mix.data_type, mix.blend_type = 'RGBA', 'MULTIPLY'
        mix.inputs['Factor'].default_value = 1.0
        for n in (t, w):
            nt.links.new(uvn, n.inputs['Vector'])
        nt.links.new(w.outputs['Fac'], r.inputs['Fac'])
        nt.links.new(r.outputs['Color'], mix.inputs['A'])
        nt.links.new(t.outputs['Color'], mix.inputs['B'])
        t.inputs['Color1'].default_value = t.inputs['Color2'].default_value = (1, 1, 1, 1)
        t.inputs['Mortar'].default_value = (0.55, 0.5, 0.42, 1)
        nt.links.new(mix.outputs['Result'], p.inputs['Base Color'])
        return m
    if kind == 'brick':
        t = nt.nodes.new('ShaderNodeTexBrick')
        t.inputs['Color1'].default_value = (*c1, 1)
        t.inputs['Color2'].default_value = (*c2, 1)
        t.inputs['Mortar'].default_value = (0.25, 0.2, 0.14, 1)
        t.inputs['Scale'].default_value = scale
        t.inputs['Mortar Size'].default_value = 0.015
        if uv:                        # tileable: exactly 1 m per repeat on metric UVs
            m['tile'] = 1
            t.inputs['Scale'].default_value = 1.0
            t.inputs['Brick Width'].default_value = uv[0]
            t.inputs['Row Height'].default_value = uv[1]
            nt.links.new(nt.nodes.new('ShaderNodeTexCoord').outputs['UV'], t.inputs['Vector'])
        nt.links.new(t.outputs['Color'], p.inputs['Base Color'])
        return m
    t = nt.nodes.new('ShaderNodeTexNoise' if kind == 'noise' else 'ShaderNodeTexWave')
    t.inputs['Scale'].default_value = scale
    t.inputs['Detail'].default_value = 12
    r = nt.nodes.new('ShaderNodeValToRGB')
    r.color_ramp.elements[0].color = (*c1, 1)
    r.color_ramp.elements[1].color = (*c2, 1)
    if kind == 'stripe':              # hard-edged stripes (awnings, woven silk)
        t.inputs['Detail'].default_value = 0
        r.color_ramp.interpolation = 'CONSTANT'
        r.color_ramp.elements[1].position = 0.5
    nt.links.new(t.outputs['Fac'], r.inputs['Fac'])
    nt.links.new(r.outputs['Color'], p.inputs['Base Color'])
    return m


def cube_uv(ob):                      # metric box-projected UVs so bricks stay square
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.cube_project(cube_size=1.0, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    ob.data['keep_uv'] = 2            # 2 = re-project after modifiers are applied

def box(name, sx, sy, sz, loc, m, bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    ob = bpy.context.object
    ob.name = name
    ob.scale = (sx, sy, sz)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    ob.data.materials.append(m)
    if bevel:
        b = ob.modifiers.new('bevel', 'BEVEL')
        b.width, b.segments = bevel, 2
    return ob

def cyl(name, r1, r2, h, z, m, x=0, y=0, n=24):
    bpy.ops.mesh.primitive_cone_add(radius1=r1, radius2=r2, depth=h, vertices=n,
                                    location=(x, y, z + h / 2))
    ob = bpy.context.object
    ob.name = name
    ob.data.materials.append(m)
    return ob

concrete = mat('Concrete', (0.48, 0.47, 0.43), None, 'flat', rough=0.9)
shell = mat('TowerShell', (0.47, 0.47, 0.44), (0.40, 0.40, 0.37), 'noise', 2, 0.9)
wallM = mat('HallWall', (0.39, 0.37, 0.32), (0.33, 0.31, 0.27), 'brick', uv=(1.2, 0.6))
roofM = mat('HallRoof', (0.07, 0.075, 0.09), None, 'flat', rough=0.8)
steel = mat('Steel', (0.15, 0.17, 0.22), None, 'flat', rough=0.45, metal=0.6)
yellow = mat('CraneYellow', (0.89, 0.46, 0.03), None, 'flat', rough=0.5, metal=0.3)
casing = mat('TurbineCasing', (0.03, 0.16, 0.14), None, 'flat', rough=0.5, metal=0.4)
genM = mat('GeneratorBlue', (0.05, 0.11, 0.25), None, 'flat', rough=0.5, metal=0.4)
plinth = mat('Plinth', (0.32, 0.32, 0.30), None, 'flat', rough=0.9)
shaftM = mat('Shaft', (0.32, 0.32, 0.32), None, 'flat', rough=0.3, metal=0.8)
floorM = mat('HallFloor', (0.11, 0.12, 0.15), (0.07, 0.08, 0.10), 'brick', uv=(4, 4))
plate = mat('LabelPlate', (0.005, 0.008, 0.014), None, 'flat', rough=0.5)
white = mat('LabelWhite', (0.9, 0.9, 0.9), None, 'flat', rough=0.5)
basalt = mat('Basalt', (0.03, 0.028, 0.025), None, 'flat', rough=0.95)
red, cream = (0.55, 0.02, 0.03), (0.89, 0.86, 0.80)

def band_mat(name, nu, nv):           # red/white checker on cylindrical UVs (tower tops)
    m = mat(name, cream, None, 'flat', rough=0.8)
    m['bake'] = 1
    nt = m.node_tree
    c = nt.nodes.new('ShaderNodeTexChecker')
    c.inputs['Color1'].default_value, c.inputs['Color2'].default_value = (*red, 1), (*cream, 1)
    c.inputs['Scale'].default_value = 1.0
    mp = nt.nodes.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (nu, nv, 1)
    nt.links.new(nt.nodes.new('ShaderNodeTexCoord').outputs['UV'], mp.inputs['Vector'])
    nt.links.new(mp.outputs['Vector'], c.inputs['Vector'])
    nt.links.new(c.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Base Color'])
    return m

def stripe_mat(name, n):              # n horizontal red/white bands (the stack)
    m = mat(name, cream, None, 'flat', rough=0.8)
    m['bake'] = 1
    nt = m.node_tree
    w = nt.nodes.new('ShaderNodeTexWave')
    w.bands_direction, w.inputs['Scale'].default_value = 'Z', n / 2
    w.inputs['Distortion'].default_value = 0
    r = nt.nodes.new('ShaderNodeValToRGB')
    r.color_ramp.interpolation = 'CONSTANT'
    r.color_ramp.elements[0].color, r.color_ramp.elements[1].color = (*red, 1), (*cream, 1)
    r.color_ramp.elements[1].position = 0.5
    nt.links.new(w.outputs['Fac'], r.inputs['Fac'])
    nt.links.new(r.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Base Color'])
    return m

def glowm(name, c, strength, alpha=1.0):
    m = mat(name, c, None, 'flat', rough=0.3)
    p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Emission Color'].default_value = (*c, 1)
    p.inputs['Emission Strength'].default_value = strength
    if alpha < 1:
        p.inputs['Alpha'].default_value = alpha
        m.blend_method = 'BLEND'
    return m

checker, stripes = band_mat('TowerTop', 32, 4), stripe_mat('StackStripes', 8)
glass = glowm('WindowGlass', (0.35, 0.65, 1.0), 0.2, 0.07)
alarm = glowm('AlarmRed', (1.0, 0.05, 0.05), 3.0)
lampM = glowm('HallLamp', (1.0, 0.88, 0.67), 0.0)

def child(o, p):
    o.parent = p
    return o

def group(name, loc=(0, 0, 0)):
    e = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(e)
    e.location = loc
    return e

def lathe(name, prof, m, parent, steps=48):
    bm = bmesh.new()
    vs = [bm.verts.new((r, 0, z)) for r, z in prof]
    for a, b in zip(vs, vs[1:]):
        bm.edges.new((a, b))
    bmesh.ops.spin(bm, geom=bm.verts[:] + bm.edges[:], cent=(0, 0, 0), axis=(0, 0, 1),
                   angle=2 * pi, steps=steps, use_merge=True)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    o.data.materials.append(m)
    for p in o.data.polygons:
        p.use_smooth = True
    return child(o, parent)

#---STEP
# --- a hyperbolic cooling tower: r(z) = a*sqrt(1 + ((z - z0)/b)^2), throat high up, open inlet columns ---
def cooling_tower(name, x, y):
    g = group(name, (x, y, 0))
    a, z0, b = 26, 92, 62
    R = lambda z: a * (1 + ((z - z0) / b) ** 2) ** 0.5
    sh = lathe('Tower_Shell', [(R(8 + 96 * i / 24), 8 + 96 * i / 24) for i in range(25)], shell, g)
    sh.modifiers.new('wall', 'SOLIDIFY').thickness = 0.6
    top = lathe('Tower_Top', [(R(104 + 16 * i / 6), 104 + 16 * i / 6) for i in range(7)], checker, g)
    top.modifiers.new('wall', 'SOLIDIFY').thickness = 0.6
    bpy.context.view_layer.objects.active = top
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.cylinder_project(direction='ALIGN_TO_OBJECT', scale_to_bounds=True)
    bpy.ops.object.mode_set(mode='OBJECT')
    top.data['keep_uv'] = 1
    r0 = R(8)
    for i in range(36):               # the air inlet: a ring of columns under the shell
        an = i / 36 * 2 * pi
        child(cyl('Inlet_Column', 0.7, 0.7, 8, 0, concrete, cos(an) * r0, sin(an) * r0, 6), g)
    child(cyl('Tower_Basin', r0 + 2, r0 + 2, 0.8, 0, concrete, 0, 0, 48), g)
    g.scale = (0.72, 0.72, 0.72)
    return g

for i, (x, y) in enumerate(((-70, 190), (0, 205), (72, 190))):
    cooling_tower(f'CoolingTower_{i}', x, y)
child(cyl('Stack', 3.4, 2.4, 100, 0, stripes, 40, 150, 24), group('Stack_Group'))

#---STEP
# --- the turbine hall: walls with three tall windows facing the towers, big door, roof, floor ---
hall = group('TurbineHall')
HW, HD, HH = 46, 41, 32
child(box('Hall_Floor', 92, 82, 0.1, (0, 0, 0.05), floorM), hall)
for x in (-HW, HW):
    child(box('Hall_SideWall', 1, HD * 2, HH, (x, 0, HH / 2), wallM), hall)
child(box('Hall_Roof', HW * 2 + 1, HD * 2, 1, (0, 0, HH), roofM), hall)
WIN, wz0, wz1 = ((-29.5, 28), (0, 28), (29.5, 28)), 5, 30.5
segs = [-HW] + [v for x, w in WIN for v in (x - w / 2, x + w / 2)] + [HW]
for i in range(0, len(segs), 2):
    a, b = segs[i], segs[i + 1]
    child(box('Hall_BackWall', b - a, 1, HH, ((a + b) / 2, HD, HH / 2), wallM), hall)
for x, w in WIN:
    child(box('Hall_Sill', w, 1, wz0, (x, HD, wz0 / 2), wallM), hall)
    child(box('Hall_Lintel', w, 1, HH - wz1, (x, HD, (HH + wz1) / 2), wallM), hall)
    for k in range(1, 4):
        child(box('Mullion', 0.4, 0.6, wz1 - wz0, (x - w / 2 + k * w / 4, HD, (wz0 + wz1) / 2), steel), hall)
    child(box('Transom', w, 0.6, 0.4, (x, HD, (wz0 + wz1) / 2), steel), hall)
    child(box('Window_Glass', w, 0.02, wz1 - wz0, (x, HD - 0.1, (wz0 + wz1) / 2), glass), hall)
DW, DH = 16, 18
for s in (-1, 1):
    child(box('Hall_FrontWall', HW - DW / 2, 1, HH, (s * (HW + DW / 2) / 2, -HD, HH / 2), wallM), hall)
child(box('Hall_DoorHead', DW, 1, HH - DH, (0, -HD, (HH + DH) / 2), wallM), hall)

#---STEP
# --- roof trusses, crane rails and the overhead travelling crane with its hook ---
for y in range(-HD + 6, HD, 10):
    child(box('Truss', HW * 2, 0.8, 1.2, (0, y, HH - 1.5), steel), hall)
for x in (-HW + 2, HW - 2):
    child(box('Crane_Rail', 1.2, HD * 2, 1.2, (x, 0, HH - 5), yellow), hall)
crane = child(group('Crane', (0, 0, HH - 5)), hall)       # the game slides this along Y
child(box('Crane_Bridge', HW * 2 - 4, 2.2, 1.8, (0, 0, 0), yellow), crane)
child(box('Crane_Hook', 2, 2, 2, (0, 0, -2), mat('Hook', (0.03, 0.03, 0.03), None, 'flat')), crane)
for x in (-26, 0, 26):
    child(box('Hall_Lamp', 3, 3, 0.4, (x, 6, HH - 2.2), lampM), hall)
for x, y in ((-HW + 1.5, 20), (HW - 1.5, 20), (-HW + 1.5, -20), (HW - 1.5, -20)):
    child(cyl('Alarm_Beacon', 0.8, 0.8, 1.2, 17.4, alarm, x, y, 12), hall)

#---STEP
# --- three steam turbine-generator sets (3 x 220 MW): HP and LP casings, generator, shaft ---
def turbine_set(k, x):
    g = child(group(f'TurbineSet_{k + 1}', (x, 14, 0)), hall)
    child(box('Plinth', 9, 30, 2, (0, 0, 1), plinth), g)
    def horiz(name, r1, r2, length, y, z, m):
        o = child(cyl(name, r1, r2, length, -length / 2, m, n=24), g)
        o.rotation_euler.x, o.location = -pi / 2, (0, y, z)
        return o
    horiz('HP_Casing', 2.8, 2.4, 6, 11, 4.4, casing)       # high pressure: smaller, first in line
    horiz('LP_Casing', 3.8, 3.8, 9, 2, 5.2, casing)        # low pressure: big exhaust casing
    child(box('LP_Base', 7.6, 9, 3.2, (0, 2, 3.6), casing), g)
    horiz('Generator', 3, 3, 9, -9, 5, genM)
    child(box('Generator_Base', 6, 9, 2.4, (0, -9, 3.2), genM), g)
    sh = horiz('Shaft', 0.5, 0.5, 30, 0, 5, shaftM)          # the game spins this
    sh.name = f'Shaft_{k + 1}'
    for dx in (-3.2, 3.2):
        child(cyl('Steam_Pipe', 0.6, 0.6, 6, 0, steel, dx, 11, 10), g)
    child(box('Label_Plate', 3.2, 0.06, 1.6, (0, -15.06, 2.2), plate), g)
    for body, size, z in ((str(k + 1), 0.8, 2.45), ('220 MW', 0.38, 1.7)):
        bpy.ops.object.text_add(location=(0, -15.1, z), rotation=(pi / 2, 0, 0))
        t = child(bpy.context.object, g)
        t.data.body, t.data.align_x, t.data.align_y = body, 'CENTER', 'CENTER'
        t.data.size, t.data.extrude = size, 0.01
        t.data.materials.append(white)
        t.location = (0, -15.1, z)

for k, x in enumerate((-26, 0, 26)):
    turbine_set(k, x)

#---STEP
# --- the volcanic basalt field around Al-Zara ---
field = group('Basalt_Field')
for i in range(40):
    s = 1 + random.random() * 3
    bpy.ops.mesh.primitive_ico_sphere_add(radius=s, subdivisions=1,
                                          location=(random.uniform(-250, 250), -random.uniform(50, 300), s * 0.4))
    r = child(bpy.context.object, field)
    r.name, r.rotation_euler = 'Basalt', (random.random() * 3, random.random() * 3, 0)
    r.scale = (1, random.uniform(0.7, 1.2), random.uniform(0.6, 0.9))
    r.data.materials.append(basalt)

#---STEP
# --- bake procedural materials to image textures, export GLB for the game ---
def bake_tile(m, size=1024):
    """bake a repeating 1 m material onto a 1x1 plane -> seamless image tile"""
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 0, -50))
    pl = bpy.context.object
    pl.data.materials.append(m)
    img = bpy.data.images.new(m.name + '_tile', size, size)
    node = m.node_tree.nodes.new('ShaderNodeTexImage')
    node.image = img
    m.node_tree.nodes.active = node
    bpy.ops.object.select_all(action='DESELECT')
    pl.select_set(True)
    bpy.context.view_layer.objects.active = pl
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'COLOR'}, margin=0)
    img.pack()
    m.node_tree.links.new(node.outputs['Color'], m.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
    bpy.data.objects.remove(pl)
    m['bake'] = 0

def bake_textures(size=1024):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = 4
    for m in [m for m in bpy.data.materials if m.get('tile')]:
        bake_tile(m)
    bpy.ops.object.select_all(action='DESELECT')
    for ob in [o for o in sc.objects if o.type == 'CURVE']:
        ob.select_set(True)
        bpy.context.view_layer.objects.active = ob
    if bpy.context.selected_objects:
        bpy.ops.object.convert(target='MESH')
    bpy.ops.object.select_all(action='DESELECT')
    for ob in [o for o in sc.objects if o.type == 'MESH' and o.data.materials and o.visible_get()]:
        m = ob.data.materials[0]
        bpy.context.view_layer.objects.active = ob
        ob.select_set(True)
        if m.get('tile'):                 # tiled: apply modifiers, metric UVs, no bake
            for md in list(ob.modifiers):
                bpy.ops.object.modifier_apply(modifier=md.name)
            cube_uv(ob)
            ob.select_set(False)
            continue
        if not m.get('bake'):
            ob.select_set(False)
            continue
        for md in list(ob.modifiers):
            bpy.ops.object.modifier_apply(modifier=md.name)
        if not ob.data.get('keep_uv'):
            bpy.ops.object.mode_set(mode='EDIT')
            bpy.ops.mesh.select_all(action='SELECT')
            bpy.ops.uv.smart_project(island_margin=0.02)
            bpy.ops.object.mode_set(mode='OBJECT')
        m = m.copy()
        ob.data.materials[0] = m
        img = bpy.data.images.new(ob.name + '_color', size, size)
        nt = m.node_tree
        node = nt.nodes.new('ShaderNodeTexImage')
        node.image = img
        nt.nodes.active = node
        bpy.ops.object.bake(type='DIFFUSE', pass_filter={'COLOR'}, margin=8)
        img.pack()
        nt.links.new(node.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Base Color'])
        if m.get('emit'):
            nt.links.new(node.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Emission Color'])
        ob.select_set(False)

bake_textures()
bpy.ops.wm.save_as_mainfile(filepath='/work/homs/zara.blend')
bpy.ops.export_scene.gltf(filepath='/work/homs/zara.glb', export_format='GLB',
                          export_image_format='JPEG', export_apply=True,
                          export_animations=False)
