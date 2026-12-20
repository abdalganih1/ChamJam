# ChamJam - Radaa Al-Zalam | Idlib olive press: the hydraulic press
# a ram pushes the stack of straw mats (shawami) up against the fixed crosshead
import bpy, bmesh, random
from math import pi, sin, cos
random.seed(7)
for ob in list(bpy.data.objects):
    bpy.data.objects.remove(ob)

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
    if kind == 'brick':
        t = nt.nodes.new('ShaderNodeTexBrick')
        t.inputs['Color1'].default_value = (*c1, 1)
        t.inputs['Color2'].default_value = (*c2, 1)
        t.inputs['Mortar'].default_value = (0.25, 0.2, 0.14, 1)
        t.inputs['Scale'].default_value = scale
        t.inputs['Mortar Size'].default_value = 0.015
        if uv:                        # bricks follow the object's UVs (in metres)
            mp = nt.nodes.new('ShaderNodeMapping')
            mp.inputs['Scale'].default_value = (*uv, 1)
            nt.links.new(nt.nodes.new('ShaderNodeTexCoord').outputs['UV'], mp.inputs['Vector'])
            nt.links.new(mp.outputs['Vector'], t.inputs['Vector'])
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

steel = mat('Steel', (0.55, 0.56, 0.58), None, 'flat', rough=0.35, metal=0.9)
cast = mat('CastIron', (0.10, 0.10, 0.11), (0.18, 0.17, 0.16), 'noise', 30, 0.6, 0.7)
limestone = mat('Limestone', (0.62, 0.52, 0.36), (0.50, 0.40, 0.27), 'brick', 3)
straw = mat('Straw', (0.40, 0.27, 0.09), (0.62, 0.45, 0.18), 'wave', 14, 1.0)
oil = mat('Oil', (0.45, 0.33, 0.03), None, 'flat', rough=0.1, metal=0.2)
brass = mat('Brass', (0.75, 0.55, 0.2), None, 'flat', rough=0.3, metal=1.0)

def cyl(name, r, h, z, m, x=0, y=0, n=32, bevel=0.0):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, vertices=n, location=(x, y, z + h / 2))
    ob = bpy.context.object
    ob.name = name
    ob.data.materials.append(m)
    if bevel:
        b = ob.modifiers.new('bevel', 'BEVEL')
        b.width, b.segments = bevel, 2
    return ob

def box(name, sx, sy, sz, z, m, x=0, y=0, bevel=0.02):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z + sz / 2))
    ob = bpy.context.object
    ob.name = name
    ob.scale = (sx, sy, sz)
    bpy.ops.object.transform_apply(scale=True)
    ob.data.materials.append(m)
    b = ob.modifiers.new('bevel', 'BEVEL')
    b.width, b.segments = bevel, 2
    return ob

#---STEP
# --- stone plinth, oil tray and the four tie columns (Array modifier) ---
box('Press_Plinth', 1.9, 1.9, 0.5, 0, limestone, bevel=0.04)
box('Press_Tray', 1.5, 1.5, 0.04, 0.5, oil, bevel=0.01)
col = cyl('Press_Columns', 0.07, 3.4, 0.5, steel, -0.75, -0.75, 16)
arr = col.modifiers.new('rows', 'ARRAY')
arr.use_relative_offset, arr.use_constant_offset = False, True
arr.constant_offset_displace = (1.5, 0, 0)
arr2 = col.modifiers.new('cols', 'ARRAY')
arr2.use_relative_offset, arr2.use_constant_offset = False, True
arr2.constant_offset_displace = (0, 1.5, 0)

#---STEP
# --- fixed crosshead on top, nuts on every column ---
box('Press_Crosshead', 1.9, 1.9, 0.32, 3.75, cast, bevel=0.03)
for x in (-0.75, 0.75):
    for y in (-0.75, 0.75):
        for z in (3.72, 4.07):
            bpy.ops.mesh.primitive_cylinder_add(radius=0.12, depth=0.1, vertices=6,
                                                location=(x, y, z + 0.05))
            nut = bpy.context.object
            nut.name = 'Press_Nut'
            nut.data.materials.append(steel)

#---STEP
# --- hydraulic cylinder + ram rising from the plinth ---
cyl('Press_Cylinder', 0.42, 0.25, 0.54, cast, bevel=0.02)
ram = cyl('Press_Ram', 0.32, 0.45, 0.79, steel, n=40, bevel=0.01)   # game moves this up

#---STEP
# --- the stack: straw mats with a steel plate every 4 mats, on a centre pipe ---
stack = bpy.data.objects.new('Press_Stack', None)   # rides on the ram
bpy.context.collection.objects.link(stack)
stack.location.z = 1.24
z = 0.0
for i in range(16):
    if i % 4 == 0:
        p = cyl('Press_Plate', 0.58, 0.035, z, steel, n=40)
        p.parent = stack
        z += 0.04
    m = cyl('Press_Mat', 0.55, 0.07, z, straw, n=40, bevel=0.015)
    m.rotation_euler.z = random.random() * pi
    m.parent = stack
    z += 0.075
pipe = cyl('Press_Pipe', 0.06, z + 0.1, -0.05, steel, n=16)
pipe.parent = stack
for ob in bpy.data.objects:
    if ob.type == 'MESH' and ob.name.startswith(('Press_Ram', 'Press_Pipe', 'Press_Columns')):
        for p in ob.data.polygons:
            p.use_smooth = True

#---STEP
# --- hand pump with lever and a pressure gauge (engineers ask: what drives it?) ---
box('Pump_Base', 0.4, 0.3, 0.35, 0, cast, x=1.4, y=0.0)
cyl('Pump_Barrel', 0.07, 0.45, 0.35, steel, x=1.4, n=16)
bpy.ops.mesh.primitive_cylinder_add(radius=0.03, depth=1.2, vertices=12,
                                    location=(1.7, 0, 0.95), rotation=(0, 1.1, 0))
lever = bpy.context.object
lever.name = 'Pump_Lever'
lever.data.materials.append(steel)
bpy.ops.curve.primitive_bezier_curve_add(location=(0, 0, 0))
hose = bpy.context.object
hose.name = 'Pump_Hose'
sp = hose.data.splines[0]
sp.bezier_points[0].co = (1.4, 0, 0.8)
sp.bezier_points[0].handle_left_type = sp.bezier_points[0].handle_right_type = 'AUTO'
sp.bezier_points[1].co = (0.42, 0, 0.66)
sp.bezier_points[1].handle_left_type = sp.bezier_points[1].handle_right_type = 'AUTO'
hose.data.bevel_depth = 0.025
hose.data.materials.append(cast)
bpy.ops.mesh.primitive_cylinder_add(radius=0.12, depth=0.04, vertices=32,
                                    location=(1.4, -0.17, 0.62), rotation=(pi / 2, 0, 0))
g = bpy.context.object
g.name = 'Pump_Gauge'
g.data.materials.append(brass)

#---STEP
# --- pressing stroke: the ram lifts the stack 0.35 m against the crosshead ---
sc = bpy.context.scene
sc.frame_end = 120
ram.keyframe_insert('location', index=2, frame=1)
stack.keyframe_insert('location', index=2, frame=1)
ram.location.z += 0.35
stack.location.z += 0.35
ram.keyframe_insert('location', index=2, frame=60)
stack.keyframe_insert('location', index=2, frame=60)
ram.location.z -= 0.35
stack.location.z -= 0.35
ram.keyframe_insert('location', index=2, frame=120)
stack.keyframe_insert('location', index=2, frame=120)

#---STEP
# --- bake procedural materials to image textures, export GLB for the game ---
def bake_textures(size=1024):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = 4
    bpy.ops.object.select_all(action='DESELECT')
    for ob in [o for o in sc.objects if o.type == 'MESH' and o.data.materials]:
        m = ob.data.materials[0]
        if not m.get('bake'):
            continue
        bpy.context.view_layer.objects.active = ob
        ob.select_set(True)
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
        ob.select_set(False)

bake_textures()
sc.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath='/work/idlib/press.blend')
bpy.ops.export_scene.gltf(filepath='/work/idlib/press.glb', export_format='GLB',
                          export_image_format='JPEG', export_apply=True,
                          export_animations=False)
