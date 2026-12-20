# ChamJam - Radaa Al-Zalam | Hama: citadel tell and old city
# Ayyubid ablaq walls on the tell, mosque, the salloura sweets shop, city instancing kit
import bpy, bmesh, random
from math import pi, sin, cos, acos, atan2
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

earth = mat('TellEarth', (0.30, 0.22, 0.13), (0.40, 0.31, 0.19), 'noise', 3, 1.0)
grass = mat('ParkGrass', (0.05, 0.10, 0.03), (0.09, 0.16, 0.05), 'noise', 2, 1.0)
ablaq = mat('Ablaq', (0.71, 0.62, 0.46), (0.05, 0.045, 0.04), 'ablaq')
lime = mat('HamaLime', (0.83, 0.76, 0.62), (0.74, 0.66, 0.52), 'brick', uv=(0.5, 0.25))
rubble = mat('Rubble', (0.45, 0.40, 0.32), (0.25, 0.22, 0.18), 'noise', 6, 1.0)
leaf = mat('TreeLeaf', (0.03, 0.08, 0.02), (0.06, 0.14, 0.04), 'noise', 3, 0.9)
dark = mat('Opening', (0.01, 0.008, 0.006), None, 'flat', rough=1.0)
domem = mat('DomeLead', (0.37, 0.42, 0.36), None, 'flat', rough=0.5, metal=0.3)
capm = mat('MinaretCap', (0.27, 0.33, 0.25), None, 'flat', rough=0.5, metal=0.3)
awning = mat('Awning', (0.58, 0.02, 0.04), (0.95, 0.90, 0.80), 'stripe', 4, 0.9)
red = mat('SignRed', (0.65, 0.02, 0.04), None, 'flat', rough=0.4)
marble = mat('CounterMarble', (0.80, 0.78, 0.74), (0.60, 0.58, 0.55), 'noise', 12, 0.3)

def glowm(name, c, strength):
    m = mat(name, c, None, 'flat', rough=0.3)
    p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Emission Color'].default_value = (*c, 1)
    p.inputs['Emission Strength'].default_value = strength
    return m

lamp = glowm('CitadelLamp', (1.0, 0.55, 0.20), 3.0)
board = glowm('SignBoard', (0.67, 0.84, 0.91), 0.3)
shopglow = glowm('ShopInterior', (1.0, 0.62, 0.30), 1.2)
window = glowm('WindowGlow', (1.0, 0.65, 0.25), 1.0)

def child(o, p):
    o.parent = p
    return o

def group(name, loc=(0, 0, 0)):
    e = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(e)
    e.location = loc
    return e

RX, RZ, TH = 105, 78, 30              # the tell: oval mound ~210 x 156 m, 30 m high (scaled)
rimpt = lambda a, f=0.7: (cos(a) * RX * f, sin(a) * RZ * f)

#---STEP
# --- the citadel tell: a lathe profile spun into a mound, squashed to an oval, park on top ---
cit = group('Hama_Citadel')
prof = [(1, 0), (0.97, 0.12), (0.9, 0.42), (0.82, 0.78), (0.76, 0.96), (0.72, 1), (0.0, 1)]
bm = bmesh.new()
vs = [bm.verts.new((r * RX, 0, h * TH)) for r, h in prof]
for a, b in zip(vs, vs[1:]):
    bm.edges.new((a, b))
bmesh.ops.spin(bm, geom=bm.verts[:] + bm.edges[:], cent=(0, 0, 0), axis=(0, 0, 1),
               angle=2 * pi, steps=64, use_merge=True)
me = bpy.data.meshes.new('Tell')
bm.to_mesh(me)
bm.free()
tell = child(bpy.data.objects.new('Tell', me), cit)
bpy.context.collection.objects.link(tell)
tell.scale.y = RZ / RX
tell.data.materials.append(earth)
bpy.ops.mesh.primitive_circle_add(radius=0.71 * RX, vertices=48, fill_type='NGON', location=(0, 0, TH + 0.15))
park = child(bpy.context.object, cit)
park.name, park.scale.y = 'Park', RZ / RX
park.data.materials.append(grass)

#---STEP
# --- Ayyubid ablaq walls on the rim (some sections collapsed), crenellations and towers ---
random.seed(5)
NS = 26
for k in range(NS):
    a, a2 = k / NS * 2 * pi, (k + 1) / NS * 2 * pi
    (x1, y1), (x2, y2) = rimpt(a), rimpt(a2)
    L, ang = ((x2 - x1) ** 2 + (y2 - y1) ** 2) ** 0.5, atan2(y2 - y1, x2 - x1)
    if k % 7 != 3:
        h = 4 + random.random() * 5
        w = child(box('Wall', L + 0.6, 2.6, h, ((x1 + x2) / 2, (y1 + y2) / 2, TH + h / 2), ablaq), cit)
        w.rotation_euler.z = ang
        n = int(L // 3)
        for c in range(n):
            f = (c + 0.5) / n
            m = child(box('Merlon', 1.2, 2.8, 1.2, (x1 + (x2 - x1) * f, y1 + (y2 - y1) * f, TH + h + 0.6), ablaq), cit)
            m.rotation_euler.z = ang
    else:                             # collapsed section: scattered blocks
        for r in range(4):
            f = random.random()
            child(box('Rubble', 1.5 + random.random() * 2, 1.5 + random.random() * 2, 1 + random.random(),
                      (x1 + (x2 - x1) * f, y1 + (y2 - y1) * f, TH + 0.6), rubble), cit).rotation_euler.z = random.random() * 3
    if k % 3 == 0:
        th = 9 + random.random() * 4
        t = child(box('Tower', 7, 7, th, (x1, y1, TH + th / 2), ablaq), cit)
        t.rotation_euler.z = a
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.5, segments=10, ring_count=6, location=(x1, y1, TH + th + 1))
        child(bpy.context.object, cit).data.materials.append(lamp)

#---STEP
# --- the entrance ramp up the slope, the gate with its dark passage, and the park trees ---
a = -pi / 2                           # the ramp faces the old city
(gx, gy), (bx, by) = rimpt(a, 0.72), rimpt(a, 1.2)
ln = ((bx - gx) ** 2 + (by - gy) ** 2) ** 0.5
rp = child(box('Ramp', 7, (ln ** 2 + TH ** 2) ** 0.5, 1.2, ((gx + bx) / 2, (gy + by) / 2, TH / 2), lime), cit)
rp.rotation_euler.x = atan2(TH, ln)
for f in (0.3, 0.55, 0.8):            # stone piers carry the ramp over the lower slope
    z = TH * (1 - f) - 0.6
    child(box('Ramp_Pier', 5, 2.5, z, (gx, gy + (by - gy) * f, z / 2), lime), cit)
child(box('Gate', 12, 6, 12, (gx, gy, TH + 6), ablaq), cit)
child(box('Gate_Passage', 4.5, 6.4, 7, (gx, gy, TH + 3.5), dark), cit)
for k in range(40):
    a, f = random.random() * 2 * pi, random.random() ** 0.5 * 0.55
    x, y = rimpt(a, f)
    r = 2.5 + random.random() * 2
    bpy.ops.mesh.primitive_ico_sphere_add(radius=1, subdivisions=1, location=(x, y, TH + r * 0.9))
    t = child(bpy.context.object, cit)
    t.name, t.scale = 'Tree', (r, r, r * 1.2)
    t.data.materials.append(leaf)

#---STEP
# --- the mosque: prayer hall, lead dome on a drum, slender minaret with balcony and cap ---
mq = group('Hama_Mosque', (150, -40, 0))
child(box('Mosque_Hall', 16, 16, 8, (0, 0, 4), lime), mq)
child(cyl('Mosque_Drum', 6.3, 6.3, 1.2, 8, lime, 0, 0, 24), mq)
bpy.ops.mesh.primitive_uv_sphere_add(radius=6, segments=24, ring_count=12, location=(0, 0, 9.2))
d = child(bpy.context.object, mq)
d.name = 'Mosque_Dome'
bm = bmesh.new()
bm.from_mesh(d.data)
bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -0.01], context='VERTS')
bm.to_mesh(d.data)
bm.free()
d.data.materials.append(domem)
for p in d.data.polygons:
    p.use_smooth = True
child(box('Mosque_Door', 3, 0.3, 4.5, (0, -8.05, 2.25), dark), mq)
child(cyl('Minaret', 1.5, 1.2, 26, 0, lime, 10, -8, 12), mq)
child(cyl('Minaret_Balcony', 2.0, 2.0, 0.6, 20, lime, 10, -8, 12), mq)
child(cyl('Minaret_Cap', 1.6, 0.0, 4, 26, capm, 10, -8, 12), mq)

#---STEP
# --- the salloura sweets shop: striped awning, lit counter, and its sign in Arabic ---
shop = group('Hama_SweetsShop', (190, -40, 0))
child(box('Shop_Body', 12, 9, 7, (0, 0, 3.5), lime), shop)
child(box('Shop_Opening', 9, 0.3, 4, (0, -4.45, 2.4), shopglow), shop)
child(box('Shop_Counter', 9, 1.2, 1.1, (0, -5.0, 0.55), marble), shop)
aw = child(box('Shop_Awning', 12.5, 3.5, 0.3, (0, -6, 7.5), awning), shop)
aw.rotation_euler.x = 0.35
child(box('Shop_Sign', 11, 0.3, 2.1, (0, -4.75, 10.1), board), shop)
f = bpy.data.fonts.load('/work/fonts/Lalezar-Regular.ttf')     # OFL font from the project assets
bpy.ops.object.text_add(location=(0, -4.95, 9.85), rotation=(pi / 2, 0, 0))
t = child(bpy.context.object, shop)
t.name, t.data.font = 'Shop_SignText', f
t.data.body = '\uFE93\uFEAD\uFEEE\uFEE0\uFEB3'     # "salloura", shaped letters in visual order
t.data.align_x, t.data.size, t.data.extrude = 'CENTER', 1.9, 0.05
t.data.materials.append(red)

#---STEP
# --- instancing kit for the dense old city: unit house, unit dome, unit minaret (origin at the base) ---
kit = group('Hama_CityKit', (150, 20, 0))
hs = child(box('Kit_House', 1, 1, 1, (0, 0, 0.5), lime), kit)
for x in (-0.25, 0.25):
    child(box('Kit_Window', 0.14, 0.02, 0.18, (x, -0.505, 0.12), window), hs)
bpy.ops.mesh.primitive_uv_sphere_add(radius=1, segments=16, ring_count=8, location=(3, 0, 0))
d = child(bpy.context.object, kit)
d.name = 'Kit_Dome'
bm = bmesh.new()
bm.from_mesh(d.data)
bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -0.01], context='VERTS')
bm.to_mesh(d.data)
bm.free()
d.data.materials.append(domem)
child(cyl('Kit_Minaret', 1.0, 0.8, 1, 0, lime, 6, 0, 8), kit)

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
bpy.ops.wm.save_as_mainfile(filepath='/work/hama/city.blend')
bpy.ops.export_scene.gltf(filepath='/work/hama/city.glb', export_format='GLB',
                          export_image_format='JPEG', export_apply=True,
                          export_animations=False)
