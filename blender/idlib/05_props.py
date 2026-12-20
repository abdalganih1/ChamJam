# ChamJam - Radaa Al-Zalam | Idlib olive press: props
# clay oil jar, olive sack, crate of olives, oil tin, hanging lantern, oil trough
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

clay = mat('Clay', (0.42, 0.17, 0.07), (0.60, 0.28, 0.13), 'noise', 6, 0.85)
burlap = mat('Burlap', (0.38, 0.30, 0.18), (0.55, 0.45, 0.30), 'wave', 60, 1.0)
wood = mat('CrateWood', (0.22, 0.12, 0.05), (0.38, 0.22, 0.10), 'wave', 4, 0.8)
olive = mat('Olive', (0.06, 0.08, 0.02), None, 'flat', rough=0.35)
olive2 = mat('OliveRipe', (0.05, 0.03, 0.04), None, 'flat', rough=0.3)
tin = mat('Tin', (0.75, 0.75, 0.70), None, 'flat', rough=0.3, metal=0.85)
iron = mat('Iron', (0.08, 0.07, 0.06), None, 'flat', rough=0.5, metal=0.8)
glass = mat('LanternGlow', (1.0, 0.75, 0.40), None, 'flat', rough=0.2)
glass.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value = (1.0, 0.6, 0.25, 1)
glass.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 3.0
stone = mat('TroughStone', (0.62, 0.53, 0.38), (0.48, 0.40, 0.28), 'noise', 12)
oil = mat('Oil', (0.55, 0.40, 0.04), None, 'flat', rough=0.08, metal=0.2)
random.seed(3)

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
    bpy.ops.object.transform_apply(scale=True)
    ob.data.materials.append(m)
    if bevel:
        b = ob.modifiers.new('bevel', 'BEVEL')
        b.width, b.segments = bevel, 2
    return ob

def lathe(name, prof, m, steps=48, loc=(0, 0, 0)):
    bm = bmesh.new()
    vs = [bm.verts.new((x, 0, z)) for x, z in prof]
    for a, b in zip(vs, vs[1:]):
        bm.edges.new((a, b))
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    sc = ob.modifiers.new('lathe', 'SCREW')
    sc.steps = sc.render_steps = steps
    sc.use_merge_vertices = sc.use_normal_calculate = True
    ob.data.materials.append(m)
    ob.location = loc
    return ob

#---STEP
# --- clay oil jar (jarra): a turned profile, smoothed by Subdivision ---
jar = lathe('Prop_Jar', [(0, 0), (0.22, 0), (0.42, 0.25), (0.5, 0.6), (0.44, 0.95),
                         (0.2, 1.12), (0.16, 1.28), (0.2, 1.32), (0.17, 1.33)], clay, loc=(0, 0, 0))
sol = jar.modifiers.new('wall', 'SOLIDIFY')
sol.thickness = 0.025
sub = jar.modifiers.new('smooth', 'SUBSURF')
sub.levels = sub.render_levels = 1
for p in jar.data.polygons:
    p.use_smooth = True

#---STEP
# --- olive sack: a lumpy burlap body (Displace with Clouds) tied at the neck ---
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.42, segments=32, ring_count=16, location=(1.3, 0, 0.55))
sack = bpy.context.object
sack.name = 'Prop_Sack'
sack.scale = (1.0, 0.85, 1.3)
bpy.ops.object.transform_apply(scale=True)
for v in sack.data.vertices:             # flat bottom where it sits on the floor
    v.co.z = max(v.co.z, -0.48)
tx = bpy.data.textures.new('lumps', 'CLOUDS')
tx.noise_scale = 0.25
dsp = sack.modifiers.new('lumps', 'DISPLACE')
dsp.texture, dsp.strength = tx, 0.06
sub = sack.modifiers.new('smooth', 'SUBSURF')
sack.data.materials.append(burlap)
bpy.ops.mesh.primitive_cone_add(radius1=0.10, radius2=0.16, depth=0.22, vertices=16,
                                location=(1.3, 0, 1.18))
neck = bpy.context.object
neck.name = 'Prop_SackNeck'
neck.data.materials.append(burlap)
for o in (sack, neck):
    for p in o.data.polygons:
        p.use_smooth = True

#---STEP
# --- crate of freshly picked olives ---
crate = box('Prop_Crate', 0.85, 0.6, 0.42, (2.6, 0, 0.21), wood, 0.01)
bpy.ops.object.mode_set(mode='EDIT')        # open top: inset + push the top face down
bpy.ops.mesh.select_all(action='DESELECT')
bpy.ops.object.mode_set(mode='OBJECT')
top = max(crate.data.polygons, key=lambda p: p.center.z)
top.select = True
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.inset(thickness=0.03)
bpy.ops.mesh.extrude_region_move(TRANSFORM_OT_translate={'value': (0, 0, -0.34)})
bpy.ops.object.mode_set(mode='OBJECT')
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.03, segments=10, ring_count=6)
o0 = bpy.context.object
o0.scale = (1, 1, 1.3)
for i in range(120):
    o = o0.copy()
    o.name = 'Prop_CrateOlive'
    o.data = o0.data
    o.location = (2.6 + (random.random() - 0.5) * 0.74, (random.random() - 0.5) * 0.5,
                  0.38 + random.random() * 0.05)
    o.rotation_euler = (random.random() * 3, random.random() * 3, 0)
    bpy.context.collection.objects.link(o)
o0.data.materials.append(olive)
bpy.data.objects.remove(o0)

#---STEP
# --- oil tin (tanaka) with a screw cap, and a hanging lantern ---
t = box('Prop_OilTin', 0.24, 0.24, 0.34, (3.6, 0, 0.17), tin, 0.01)
bpy.ops.mesh.primitive_cylinder_add(radius=0.03, depth=0.04, vertices=12, location=(3.66, 0.06, 0.36))
cap = bpy.context.object
cap.name = 'Prop_OilTinCap'
cap.data.materials.append(tin)
lan = bpy.data.objects.new('Prop_Lantern', None)
bpy.context.collection.objects.link(lan)
lan.location = (4.4, 0, 1.6)
for name, r1, r2, h, z, m in (('Lantern_Base', 0.18, 0.12, 0.06, -0.18, iron),
                              ('Lantern_Glass', 0.14, 0.14, 0.32, 0.0, glass),
                              ('Lantern_Hood', 0.20, 0.04, 0.14, 0.23, iron)):
    bpy.ops.mesh.primitive_cone_add(radius1=r1, radius2=r2, depth=h, vertices=8, location=(0, 0, z))
    o = bpy.context.object
    o.name = name
    o.data.materials.append(m)
    o.parent = lan
bpy.ops.mesh.primitive_torus_add(major_radius=0.05, minor_radius=0.008, location=(0, 0, 0.34),
                                 rotation=(pi / 2, 0, 0))
ring = bpy.context.object
ring.name = 'Lantern_Ring'
ring.data.materials.append(iron)
ring.parent = lan

#---STEP
# --- decanting trough: stone basin full of golden oil ---
tr = box('Prop_Trough', 1.6, 0.8, 0.5, (6.0, 0, 0.25), stone, 0.03)
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='DESELECT')
bpy.ops.object.mode_set(mode='OBJECT')
max(tr.data.polygons, key=lambda p: p.center.z).select = True
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.inset(thickness=0.1)
bpy.ops.mesh.extrude_region_move(TRANSFORM_OT_translate={'value': (0, 0, -0.3)})
bpy.ops.object.mode_set(mode='OBJECT')
box('Prop_TroughOil', 1.38, 0.58, 0.02, (6.0, 0, 0.42), oil)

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
bpy.ops.wm.save_as_mainfile(filepath='/work/idlib/props.blend')
bpy.ops.export_scene.gltf(filepath='/work/idlib/props.glb', export_format='GLB',
                          export_image_format='JPEG', export_apply=True,
                          export_animations=False)
