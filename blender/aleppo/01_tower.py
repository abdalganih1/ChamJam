# ChamJam - Radaa Al-Zalam | Aleppo: Bab al-Faraj clock tower
# square, tapered stone base, clock stage with four dials, drum, dome and vane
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

stone = mat('AleppoStone', (0.72, 0.64, 0.50), (0.60, 0.52, 0.38), 'brick', uv=(0.25, 0.125))
sdark = mat('StoneTrim', (0.54, 0.47, 0.35), (0.46, 0.40, 0.29), 'noise', 8)
dark = mat('Shadow', (0.06, 0.05, 0.045), None, 'flat', rough=1.0)
pave = mat('Paving', (0.81, 0.78, 0.70), (0.70, 0.66, 0.58), 'brick', uv=(0.5, 0.5))
grass = mat('Grass', (0.17, 0.27, 0.13), (0.25, 0.35, 0.17), 'noise', 3, 1.0)
iron = mat('Iron', (0.08, 0.08, 0.09), None, 'flat', rough=0.5, metal=0.6)
face = mat('ClockFace', (0.95, 0.90, 0.79), None, 'flat', rough=0.7)
face.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value = (1.0, 0.9, 0.65, 1)
face.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 0.0  # game lights it on win
ink = mat('Hands', (0.10, 0.08, 0.05), None, 'flat', rough=0.5)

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
# --- square: paving, lawn, stone posts and an iron fence ---
box('Square_Paving', 9, 9, 0.35, (0, 0, 0.175), pave)
cube_uv(bpy.context.object)
box('Square_Lawn', 8.2, 8.2, 0.1, (0, 0, 0.4), grass)
for side in (0, 1):                     # front run and side run of the low fence
    rot = side * pi / 2
    for k in range(-4, 5, 2):
        x, y = (k, -4.3) if side == 0 else (4.3, k)
        box('Fence_Post', 0.4, 0.4, 0.9, (x, y, 0.6), pave, 0.03)
    rail = box('Fence_Rail', 8.6, 0.06, 0.5, (0, -4.3, 0.6) if side == 0 else (4.3, 0, 0.6), iron)
    rail.rotation_euler.z = rot

#---STEP
# --- the tapered base with its door niche and the shield ornament ---
frustum('Tower_Base', 2.05, 1.55, 6.4, 0.4, stone)
box('Tower_Footing', 3.2, 3.2, 0.35, (0, 0, 0.55), sdark, 0.02)
box('Tower_Door', 1.1, 0.2, 1.3, (0, -1.98, 1.6), dark)
box('Tower_Lintel', 1.4, 0.3, 0.2, (0, -1.98, 2.35), sdark, 0.02)
bpy.ops.mesh.primitive_cylinder_add(radius=0.28, depth=0.1, vertices=6, location=(0, -1.72, 4.3),
                                    rotation=(pi / 2, 0, 0))
sh = bpy.context.object
sh.name = 'Tower_Shield'
sh.data.materials.append(sdark)

#---STEP
# --- cornice, corbelled (muqarnas-like) flare and the balcony with balusters ---
box('Tower_Cornice', 3.4, 3.4, 0.35, (0, 0, 6.95), sdark, 0.03)
frustum('Tower_Corbel', 1.6 * 1.0, 1.95, 0.8, 7.1, stone)
box('Balcony_Floor', 3.6, 3.6, 0.25, (0, 0, 7.95), sdark, 0.03)
for k in range(9):                      # balusters every 0.4 m on all four sides
    t = -1.6 + k * 0.4
    for x, y in ((t, -1.7), (t, 1.7), (-1.7, t), (1.7, t)):
        box('Baluster', 0.12, 0.12, 0.45, (x, y, 8.3), sdark)
for k in range(4):
    r = box('Balcony_Rail', 3.5, 0.16, 0.1, (0, -1.7, 8.55), sdark)
    r.rotation_euler.z = k * pi / 2
    r.location = (1.7 * sin(k * pi / 2), -1.7 * cos(k * pi / 2), 8.55)

#---STEP
# --- clock stage: shaft with corner pilasters and four clock faces ---
st = box('Tower_ClockStage', 2.1, 2.1, 3, (0, 0, 9.6), stone)
cube_uv(st)
for x in (1.05, -1.05):
    for y in (1.05, -1.05):
        box('Tower_Pilaster', 0.3, 0.3, 3, (x, y, 9.6), sdark, 0.02)
box('Tower_Window', 0.35, 0.1, 0.5, (0, -1.07, 8.9), dark)
for i in range(4):
    a = i * pi / 2
    fc = bpy.data.objects.new(f'Clock_{i}', None)    # the game turns Clock_i/Hand_* objects
    bpy.context.collection.objects.link(fc)
    fc.location = (sin(a) * 1.07, -cos(a) * 1.07, 10.1)
    fc.rotation_euler = (pi / 2, 0, a)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.62, minor_radius=0.1, major_segments=40)
    o = bpy.context.object
    o.name = 'Clock_Ring'
    o.data.materials.append(sdark)
    o.parent = fc
    bpy.ops.mesh.primitive_cylinder_add(radius=0.56, depth=0.02, vertices=40)
    o = bpy.context.object
    o.name = 'Clock_Face'
    o.data.materials.append(face)
    o.parent = fc
    for h in range(12):
        t = h * pi / 6
        bpy.ops.mesh.primitive_cube_add(size=1, location=(sin(t) * 0.45, cos(t) * 0.45, 0.02),
                                        rotation=(0, 0, -t))
        mk = bpy.context.object
        mk.scale = (0.025, 0.07, 0.01)
        mk.name = 'Clock_Mark'
        mk.data.materials.append(ink)
        mk.parent = fc
    for name, ln, w in (('Hand_Minute', 0.46, 0.05), ('Hand_Hour', 0.3, 0.08)):
        hp = bpy.data.objects.new(f'{name}_{i}', None)   # pivot at the centre
        bpy.context.collection.objects.link(hp)
        hp.parent = fc
        hp.location.z = 0.05
        bpy.ops.mesh.primitive_cube_add(size=1, location=(0, ln / 2, 0))
        o = bpy.context.object
        o.scale = (w, ln, 0.03)
        o.name = name + '_Mesh'
        o.data.materials.append(ink)
        o.parent = hp

#---STEP
# --- top cornice, octagonal drum with 8 windows, ribbed dome, finial and wind vane ---
box('Tower_TopCornice', 2.6, 2.6, 0.3, (0, 0, 11.2), sdark, 0.03)
dr = cyl('Tower_Drum', 1.15, 1.05, 1.1, 11.35, stone, n=8)
dr.rotation_euler.z = pi / 8
for k in range(8):
    a = k * pi / 4
    w = box('Drum_Window', 0.22, 0.05, 0.45, (sin(a) * 1.08, -cos(a) * 1.08, 11.9), dark)
    w.rotation_euler.z = a
bpy.ops.mesh.primitive_uv_sphere_add(radius=1.05, segments=8, ring_count=8, location=(0, 0, 12.45),
                                     rotation=(0, 0, pi / 8))
dm = bpy.context.object
dm.name = 'Tower_Dome'
dm.scale.z = 1.15
for v in dm.data.vertices:
    v.co.z = max(v.co.z, 0)
dm.data.materials.append(stone)
cube_uv(dm)
cyl('Tower_FinialRod', 0.12, 0.06, 0.9, 13.55, sdark, n=8)
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.14, location=(0, 0, 14.5))
o = bpy.context.object
o.name = 'Tower_FinialBall'
o.data.materials.append(sdark)
box('Tower_Vane', 0.7, 0.02, 0.14, (0, 0, 14.75), iron)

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
bpy.ops.wm.save_as_mainfile(filepath='/work/aleppo/tower.blend')
bpy.ops.export_scene.gltf(filepath='/work/aleppo/tower.glb', export_format='GLB',
                          export_image_format='JPEG', export_apply=True,
                          export_animations=False)
