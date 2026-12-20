# ChamJam - Radaa Al-Zalam | Aleppo: citadel kit
# wall towers, curtain walls, ablaq gate, bridge, souq, tunnel, minaret, lantern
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
    if kind == 'sky':                 # dusk gradient seen through the windows
        m['bake'] = m['emit'] = 1
        t = nt.nodes.new('ShaderNodeTexGradient')
        mp = nt.nodes.new('ShaderNodeMapping')
        mp.inputs['Rotation'].default_value = (0, 0, -pi / 2)
        nt.links.new(nt.nodes.new('ShaderNodeTexCoord').outputs['Generated'], mp.inputs['Vector'])
        nt.links.new(mp.outputs['Vector'], t.inputs['Vector'])
        r = nt.nodes.new('ShaderNodeValToRGB')
        r.color_ramp.elements[0].color = (*c1, 1)
        r.color_ramp.elements[1].color = (*c2, 1)
        nt.links.new(t.outputs['Fac'], r.inputs['Fac'])
        nt.links.new(r.outputs['Color'], p.inputs['Base Color'])
        nt.links.new(r.outputs['Color'], p.inputs['Emission Color'])
        p.inputs['Emission Strength'].default_value = 1.0
        return m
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
    nt.links.new(t.outputs['Fac'], r.inputs['Fac'])
    nt.links.new(r.outputs['Color'], p.inputs['Base Color'])
    return m

stone = mat('CitadelStone', (0.86, 0.75, 0.60), (0.72, 0.61, 0.47), 'brick', uv=(0.5, 0.25))
sdark = mat('CitadelTrim', (0.70, 0.59, 0.46), (0.60, 0.50, 0.38), 'brick', uv=(0.5, 0.25))
ablaq = mat('Ablaq', (0.88, 0.80, 0.66), (0.16, 0.14, 0.12), 'ablaq')
dark = mat('Opening', (0.06, 0.04, 0.03), None, 'flat', rough=1.0)
beam = mat('Beam', (0.20, 0.12, 0.06), (0.30, 0.19, 0.10), 'wave', 3, 0.9)
gold = mat('Finial', (0.79, 0.60, 0.23), None, 'flat', rough=0.3, metal=0.9)
cloth = mat('Awning', (0.55, 0.12, 0.08), (0.90, 0.80, 0.55), 'wave', 6, 0.9)
brassm = mat('LanternBrass', (0.72, 0.53, 0.18), None, 'flat', rough=0.35, metal=0.85)
glow = mat('LanternGlass', (1.0, 0.81, 0.48), None, 'flat', rough=0.3)
glow.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value = (1.0, 0.68, 0.26, 1)
glow.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 3.0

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

def frustum(name, r1, r2, h, z, m):        # square tapered block (4-sided cone)
    o = cyl(name, r1, r2, h, z, m, n=4)
    o.rotation_euler.z = pi / 4
    bpy.ops.object.transform_apply(rotation=True)
    cube_uv(o)
    return o

def pointed(w, h, spring=0.55, n=10):
    """pointed (two-centred) arch outline, base centred on the origin"""
    r = w * 0.9
    c0, c1 = (-w / 2 + r, h * spring), (w / 2 - r, h * spring)
    a_end = pi - acos((w / 2) / r)
    pts = [(-w / 2, 0)]
    for k in range(n + 1):           # left arc from the springing up to the apex
        a = pi - (pi - a_end) * k / n
        pts.append((c0[0] + r * cos(a), c0[1] + r * sin(a)))
    pts.append((0, h))
    for k in range(n + 1):
        a = (pi - a_end) * (1 - k / n)
        pts.append((c1[0] + r * cos(a), c1[1] + r * sin(a)))
    pts.append((w / 2, 0))
    return pts

def slab(name, loops, depth, m, loc, rot=(pi / 2, 0, 0)):
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions, cu.fill_mode, cu.extrude = '2D', 'BOTH', depth / 2
    for pts in loops:
        s = cu.splines.new('POLY')
        s.points.add(len(pts) - 1)
        for p, (x, y) in zip(s.points, pts):
            p.co = (x, y, 0, 1)
        s.use_cyclic_u = True
    ob = bpy.data.objects.new(name, cu)
    bpy.context.collection.objects.link(ob)
    cu.materials.append(m)
    ob.location, ob.rotation_euler = loc, rot
    return ob

def arcade(name, length, h, thick, n, aw, ah, m, loc, rotz=0.0):
    """wall with n pointed arch openings (holes in one filled curve)"""
    outline = [(-length / 2, 0), (length / 2, 0), (length / 2, h), (-length / 2, h)]
    holes = []
    for k in range(n):
        x = -length / 2 + (k + 0.5) * length / n
        holes.append([(px + x, py + 0.001) for px, py in pointed(aw, ah)][::-1])
    return slab(name, [outline] + holes, thick, m, loc, (pi / 2, 0, rotz))

def merlons(name, x0, y0, x1, y1, z, m, step=0.5, size=(0.28, 0.22, 0.34)):
    """crenellation along an axis-aligned wall top: one merlon + an Array modifier"""
    along_x = abs(x1 - x0) >= abs(y1 - y0)
    L = abs(x1 - x0) if along_x else abs(y1 - y0)
    n = int(L / step)
    d = L / n
    sx, sy = (size[0], size[1]) if along_x else (size[1], size[0])
    cx = min(x0, x1) + d / 2 if along_x else x0
    cy = y0 if along_x else min(y0, y1) + d / 2
    o = box(name, sx, sy, size[2], (cx, cy, z + size[2] / 2), m, 0.01)
    a = o.modifiers.new('crenels', 'ARRAY')
    a.count, a.use_relative_offset = n, False
    a.use_constant_offset = True
    a.constant_offset_displace = (d, 0, 0) if along_x else (0, d, 0)
    return o

#---STEP
# --- wall tower: body, string course, crenellation on 4 sides, arrow slits ---
tw = bpy.data.objects.new('Kit_WallTower', None)
bpy.context.collection.objects.link(tw)
def child(o, p):
    o.parent = p
    return o
child(box('Tower_Body', 1.6, 1.6, 1.9, (0, 0, 0.95), stone), tw)
child(box('Tower_Band', 1.86, 1.86, 0.16, (0, 0, 1.85), sdark, 0.02), tw)
for (a, b, c, d) in ((-0.85, -0.85, 0.85, -0.85), (0.85, -0.85, 0.85, 0.85),
                     (0.85, 0.85, -0.85, 0.85), (-0.85, 0.85, -0.85, -0.85)):
    child(merlons('Tower_Merlons', a, b, c, d, 1.93, stone, 0.5, (0.3, 0.28, 0.26)), tw)
for x, y, rz in ((0, 0.81, 0), (0, -0.81, 0), (0.81, 0, pi / 2), (-0.81, 0, pi / 2)):
    s = child(box('Tower_Slit', 0.08, 0.02, 0.45, (x, y, 1.1), dark), tw)
    s.rotation_euler.z = rz

#---STEP
# --- curtain wall segment (4 m) with crenellation, and an inner arcade wall ---
wl = bpy.data.objects.new('Kit_Wall', None)
bpy.context.collection.objects.link(wl)
wl.location = (3.5, 0, 0)
child(box('Wall_Body', 4, 0.8, 1.6, (0, 0, 0.8), stone), wl)
child(merlons('Wall_Merlons', -1.9, -0.4, 1.9, -0.4, 1.6, stone), wl)
child(arcade('Wall_Arcade', 4, 1.45, 0.12, 3, 0.62, 1.05, stone, (0, 1.6, 0)), wl)

#---STEP
# --- the great gate block: machicolation band, crenels, recessed pointed door in an ablaq frame ---
gt = bpy.data.objects.new('Kit_Gate', None)
bpy.context.collection.objects.link(gt)
gt.location = (0, -5, 0)
child(box('Gate_Body', 3.4, 2.6, 4.4, (0, 0, 2.2), stone), gt)
child(box('Gate_Machicolation', 3.7, 2.9, 0.4, (0, 0, 4.25), sdark, 0.02), gt)
child(merlons('Gate_Merlons', -1.8, -1.4, 1.8, -1.4, 4.45, stone, 0.5, (0.34, 0.3, 0.42)), gt)
for s in (-1, 1):
    child(merlons('Gate_Merlons', s * 1.8, -1.4, s * 1.8, 1.4, 4.45, stone, 0.5, (0.34, 0.3, 0.42)), gt)
child(slab('Gate_Frame', [pointed(1.7, 2.45)], 0.06, ablaq, (0, -1.33, 0.2)), gt)
child(slab('Gate_Door', [pointed(1.3, 2.1)], 0.3, dark, (0, -1.2, 0.2)), gt)
for s in (-1, 1):
    child(box('Gate_Window', 0.12, 0.02, 0.5, (s * 1.3, -1.31, 3.6), dark), gt)

#---STEP
# --- arched ramp bridge: sloped deck + parapets carried on pointed-arch piers ---
br = bpy.data.objects.new('Kit_Bridge', None)
bpy.context.collection.objects.link(br)
br.location = (0, -7, 3.6)
bL, drop = 13.0, 7.6
ang = atan2(drop, bL)
deck = child(box('Bridge_Deck', 2.2, (bL ** 2 + drop ** 2) ** 0.5, 0.35, (0, -bL / 2, -drop / 2), stone), br)
deck.rotation_euler.x = -ang
for s in (-1, 1):
    p = child(box('Bridge_Parapet', 0.18, (bL ** 2 + drop ** 2) ** 0.5, 0.45,
                  (s * 1.05, -bL / 2, -drop / 2 + 0.35), sdark), br)
    p.rotation_euler.x = -ang
for k in range(6):
    y = (k + 0.5) / 6 * bL
    top = -y / bL * drop - 0.2
    hgt = 8 + top - 0.8
    if hgt < 0.6:
        continue
    child(arcade('Bridge_Pier', 2.0, hgt, 1.9, 1, 1.25, max(0.8, hgt * 0.78), stone,
                 (0, -y, top - hgt), pi / 2), br)

#---STEP
# --- souq block: ablaq base, arcaded fronts, roof with three domes and gilded finials, awnings ---
sq = bpy.data.objects.new('Kit_SouqBlock', None)
bpy.context.collection.objects.link(sq)
sq.location = (8, 4, 0)
child(box('Souq_Base', 7.9, 2.9, 1.5, (0, 0, 0.75), ablaq), sq)
for s in (-1, 1):
    child(arcade('Souq_Front', 7.7, 1.45, 0.12, 6, 0.62, 1.05, stone, (0, s * 1.48, 0)), sq)
child(box('Souq_Roof', 8.1, 3.1, 0.14, (0, 0, 1.57), sdark, 0.02), sq)
for k in range(3):
    r = 0.62 - (k % 2) * 0.12
    x = (k - 1) * 2.4
    child(cyl('Souq_Drum', r + 0.04, r + 0.02, 0.22, 1.5, sdark, x, 0, 24), sq)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=24, ring_count=12, location=(x, 0, 1.64))
    d = child(bpy.context.object, sq)
    d.name = 'Souq_Dome'
    for v in d.data.vertices:
        v.co.z = max(v.co.z, 0)
    d.data.materials.append(stone)
    for p in d.data.polygons:
        p.use_smooth = True
    child(cyl('Souq_Finial', 0.05, 0, 0.3, 1.64 + r, gold, x, 0, 6), sq)
for s in (-1, 1):
    for x in (-1.6, 1.6):
        a = child(box('Souq_Awning', 1.4, 0.7, 0.02, (x, s * 1.75, 1.25), cloth), sq)
        a.rotation_euler.x = s * 0.45

#---STEP
# --- tunnel arcade with timber roof beams, a square Aleppine minaret, and the brass lantern ---
tn = bpy.data.objects.new('Kit_Tunnel', None)
bpy.context.collection.objects.link(tn)
tn.location = (8, -2, 0)
for y in (0, -2.2):                   # two arcaded side walls carry the roof beams
    child(arcade('Tunnel_Arcade', 8, 1.25, 0.18, 6, 0.9, 1.05, sdark, (0, y, 0)), tn)
child(box('Tunnel_Lip', 8, 0.3, 0.16, (0, 0, 1.32), sdark), tn)
bm_ = child(box('Tunnel_Beam', 0.16, 2.2, 0.14, (-4, -1.1, 1.3), beam), tn)
a = bm_.modifiers.new('beams', 'ARRAY')
a.count, a.use_relative_offset = 13, False
a.use_constant_offset, a.constant_offset_displace = True, (8 / 12, 0, 0)
mn = bpy.data.objects.new('Kit_Minaret', None)
bpy.context.collection.objects.link(mn)
mn.location = (-4, 4, 0)
child(box('Minaret_Shaft', 1.0, 1.0, 6.0, (0, 0, 3.0), stone), mn)
child(box('Minaret_Balcony', 1.4, 1.4, 0.25, (0, 0, 6.1), sdark, 0.03), mn)
child(box('Minaret_Lantern', 0.7, 0.7, 1.0, (0, 0, 6.7), stone), mn)
child(cyl('Minaret_Cap', 0.5, 0.0, 0.8, 7.2, gold, n=4), mn).rotation_euler.z = pi / 4
ln = bpy.data.objects.new('Kit_Lantern', None)
bpy.context.collection.objects.link(ln)
ln.location = (-2, -2, 0)
child(cyl('Lantern_Base', 0.1, 0.08, 0.04, 0, brassm, n=6), ln)
child(cyl('Lantern_Glass', 0.09, 0.07, 0.2, 0.02, glow, n=6), ln)
child(cyl('Lantern_Cap', 0.12, 0, 0.12, 0.22, brassm, n=6), ln)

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
bpy.ops.wm.save_as_mainfile(filepath='/work/aleppo/citadel.blend')
bpy.ops.export_scene.gltf(filepath='/work/aleppo/citadel.glb', export_format='GLB',
                          export_image_format='JPEG', export_apply=True,
                          export_animations=False)
