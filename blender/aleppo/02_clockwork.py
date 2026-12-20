# ChamJam - Radaa Al-Zalam | Aleppo: tower clockwork
# going train, anchor escapement, pendulum, weight drive and motion work
import bpy, bmesh, random
from math import pi, sin, cos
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

iron = mat('Iron', (0.15, 0.16, 0.17), (0.22, 0.23, 0.24), 'noise', 20, 0.5, 0.7)
steel = mat('Steel', (0.62, 0.65, 0.67), None, 'flat', rough=0.25, metal=0.95)
brass = mat('Brass', (0.78, 0.60, 0.30), None, 'flat', rough=0.32, metal=0.9)
brass2 = mat('BrassOld', (0.72, 0.53, 0.25), None, 'flat', rough=0.4, metal=0.9)
oak = mat('BarrelWood', (0.25, 0.17, 0.10), (0.33, 0.23, 0.14), 'wave', 6, 0.8)
glass = mat('MilkGlass', (0.85, 0.81, 0.68), None, 'flat', rough=0.6)
glass.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value = (0.85, 0.81, 0.68, 1)
glass.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 0.3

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

#---STEP
# --- clock-maker's gear: tooth outline + hub + spoked windows (ring sectors) ---
def gear(name, t, M, depth, m, loc=(0, 0, 0)):
    r = t * M / 2
    ro, ri = r + M * 0.95, r - M * 1.2
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions, cu.fill_mode = '2D', 'BOTH'
    cu.extrude, cu.bevel_depth = depth / 2, 0.012
    def loop(pts):
        s = cu.splines.new('POLY')
        s.points.add(len(pts) - 1)
        for p, (x, y) in zip(s.points, pts):
            p.co = (x, y, 0, 1)
        s.use_cyclic_u = True
    pts = []
    for i in range(t):
        a, d = i * 2 * pi / t, pi / t
        for rr, aa in ((ri, a - d * 0.56), (ro, a - d * 0.26), (ro, a + d * 0.26), (ri, a + d * 0.56)):
            pts.append((rr * cos(aa), rr * sin(aa)))
    loop(pts)
    hub = max(0.05, M * 0.7)
    loop([(hub * cos(k * pi / 12), hub * sin(k * pi / 12)) for k in range(24)][::-1])
    if t >= 24:                       # wheel arms: n windows between the spokes
        n = 6 if t >= 32 else 4
        r_in, r_out = M * 2.2 + 0.05, ri - M * 1.1
        for k in range(n):
            a0, a1 = k * 2 * pi / n + 0.22, (k + 1) * 2 * pi / n - 0.22
            arc = [a0 + (a1 - a0) * j / 12 for j in range(13)]
            loop([(r_out * cos(a), r_out * sin(a)) for a in arc] +
                 [(r_in * cos(a), r_in * sin(a)) for a in arc[::-1]])
    ob = bpy.data.objects.new(name, cu)
    bpy.context.collection.objects.link(ob)
    cu.materials.append(m)
    ob.location = loc
    ob.rotation_euler.x = pi / 2      # wheels stand in the XZ plane, arbors along Y
    return ob

#---STEP
# --- the flat-bed iron frame of the movement (bed, legs, wheel posts) ---
mv = bpy.data.objects.new('Movement', None)
bpy.context.collection.objects.link(mv)
mv.location = (0.2, 0, 1.0)
def part(o):
    o.parent = mv
    return o
for y in (-0.55, 0.55):
    part(box('Frame_Rail', 4.2, 0.16, 0.16, (0, y, 0), iron, 0.02))
    for x in (-2, 2):
        part(box('Frame_Leg', 0.18, 0.18, 1, (x, y, -0.55), iron, 0.02))
    for x in (-1.3, -0.1, 1.1):
        part(box('Frame_Post', 0.1, 0.1, 0.9, (x, y, 0.5), iron, 0.01))
for x in (-2, 2):
    part(box('Frame_Cross', 0.16, 1.26, 0.16, (x, 0, 0), iron, 0.02))

#---STEP
# --- going train: barrel, great wheel 48, pinion 12 + second wheel 36, pinion 10 + escape wheel 30 ---
bpy.ops.mesh.primitive_cylinder_add(radius=0.42, depth=0.8, vertices=32, location=(-1.3, 0, 0.75),
                                    rotation=(pi / 2, 0, 0))
part(bpy.context.object).name = 'Train_Barrel'
bpy.context.object.data.materials.append(oak)
part(gear('Train_GreatWheel_48', 48, 0.06, 0.08, brass2, (-1.3, -0.45, 0.75)))
part(gear('Train_Pinion_12', 12, 0.06, 0.10, steel, (-0.1, -0.45, 0.75)))
part(gear('Train_SecondWheel_36', 36, 0.06, 0.08, brass, (-0.1, 0.42, 0.75)))
part(gear('Train_Pinion_10', 10, 0.06, 0.10, steel, (1.1, 0.42, 0.75)))
part(gear('Train_EscapeWheel_30', 30, 0.045, 0.06, brass, (1.1, -0.3, 0.75)))
for x in (-1.3, -0.1, 1.1):           # arbors through both rails
    bpy.ops.mesh.primitive_cylinder_add(radius=0.03, depth=1.3, vertices=12, location=(x, 0, 0.75),
                                        rotation=(pi / 2, 0, 0))
    part(bpy.context.object).name = 'Train_Arbor'
    bpy.context.object.data.materials.append(steel)

#---STEP
# --- escapement: anchor over the escape wheel, long pendulum with brass bob ---
anc = bpy.data.objects.new('Anchor', None)          # the game rocks this
bpy.context.collection.objects.link(anc)
part(anc).location = (1.1, -0.3, 1.45)
box('Anchor_Bar', 1.1, 0.06, 0.08, (0, 0, 0), steel).parent = anc
for x in (-0.5, 0.5):
    box('Anchor_Pallet', 0.06, 0.06, 0.45, (x, 0, -0.22), steel).parent = anc
pen = bpy.data.objects.new('Pendulum', None)         # pivot at the suspension
bpy.context.collection.objects.link(pen)
part(pen).location = (1.1, -0.7, 1.6)
bpy.ops.mesh.primitive_cylinder_add(radius=0.03, depth=4.6, vertices=8, location=(0, 0, -2.3))
o = bpy.context.object
o.name = 'Pendulum_Rod'
o.data.materials.append(steel)
o.parent = pen
bpy.ops.mesh.primitive_cylinder_add(radius=0.42, depth=0.2, vertices=40, location=(0, 0, -4.55),
                                    rotation=(pi / 2, 0, 0))
o = bpy.context.object
o.name = 'Pendulum_Bob'
o.data.materials.append(brass)
o.parent = pen
b = o.modifiers.new('round', 'BEVEL')
b.width, b.segments = 0.06, 3

#---STEP
# --- drive weight on a cable over a ceiling pulley ---
bpy.ops.mesh.primitive_cylinder_add(radius=0.25, depth=0.12, vertices=24, location=(-3.6, 0.1, 7.2),
                                    rotation=(pi / 2, 0, 0))
bpy.context.object.name = 'Pulley'
bpy.context.object.data.materials.append(iron)
w = cyl('Weight', 0.5, 0.42, 1.3, 0.4, iron, -3.85, 0.1, 24)
for name, p0, p1 in (('Cable_Up', (-1.3, 0.1, 2.2), (-3.35, 0.1, 7.2)),
                     ('Cable_Down', (-3.85, 0.1, 7.2), (-3.85, 0.1, 1.7))):
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions, cu.bevel_depth = '3D', 0.025
    s = cu.splines.new('POLY')
    s.points.add(1)
    s.points[0].co, s.points[1].co = (*p0, 1), (*p1, 1)
    o = bpy.data.objects.new(name, cu)
    bpy.context.collection.objects.link(o)
    cu.materials.append(steel)

#---STEP
# --- the dial seen from inside: milk glass in an iron ring, minute arbor and bevel box ---
C = (0, 4.4, 4.4)
bpy.ops.mesh.primitive_torus_add(major_radius=2.72, minor_radius=0.14, major_segments=72, location=C,
                                 rotation=(pi / 2, 0, 0))
bpy.context.object.name = 'Dial_Ring'
bpy.context.object.data.materials.append(iron)
bpy.ops.mesh.primitive_cylinder_add(radius=2.66, depth=0.02, vertices=72, location=(0, 4.45, 4.4),
                                    rotation=(pi / 2, 0, 0))
bpy.context.object.name = 'Dial_Glass'
bpy.context.object.data.materials.append(glass)
bpy.ops.mesh.primitive_cylinder_add(radius=0.06, depth=1.9, vertices=16, location=(0, 3.4, 4.4),
                                    rotation=(pi / 2, 0, 0))
bpy.context.object.name = 'Minute_Arbor'
bpy.context.object.data.materials.append(steel)
box('Bevel_Box', 0.45, 0.45, 0.45, (0, 2.25, 4.4), iron, 0.03)
for name, loc, rot in (('Bevel_Upper', (0, 2.65, 4.4), (pi / 2, 0, 0)), ('Bevel_Lower', (0.0, 2.25, 3.95), (pi, 0, 0))):
    bpy.ops.mesh.primitive_cone_add(radius1=0.32, radius2=0.12, depth=0.25, vertices=24, location=loc,
                                    rotation=rot)
    bpy.context.object.name = name
    bpy.context.object.data.materials.append(brass)
bpy.ops.mesh.primitive_cylinder_add(radius=0.05, depth=2.2, vertices=12, location=(0, 2.25, 2.85))
bpy.context.object.name = 'Lead_Rod'
bpy.context.object.data.materials.append(steel)

#---STEP
# --- motion-work gear set for the puzzle: module 0.1, every pair must sum to 40 teeth ---
x = -4.0
for t in (8, 10, 12, 20, 28, 30, 32, 36, 40):
    r = t * 0.1 / 2
    x += r + 0.15
    gear(f'Motion_T{t:02d}', t, 0.1, 0.16, brass if t >= 20 else steel, (x, -3.0, 2.5))
    x += r + 0.15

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
bpy.ops.wm.save_as_mainfile(filepath='/work/aleppo/clockwork.blend')
bpy.ops.export_scene.gltf(filepath='/work/aleppo/clockwork.glb', export_format='GLB',
                          export_image_format='JPEG', export_apply=True,
                          export_animations=False)
