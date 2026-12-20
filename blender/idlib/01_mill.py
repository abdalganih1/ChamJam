# ChamJam - Radaa Al-Zalam | Idlib olive press: the stone mill (al-badd)
# two basalt millstones rolling in a round limestone basin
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

limestone = mat('Limestone', (0.62, 0.52, 0.36), (0.50, 0.40, 0.27), 'brick', 0.7, uv=(26, 1.1))
basalt = mat('Basalt', (0.035, 0.034, 0.033), (0.13, 0.13, 0.12), 'noise', 40, 0.95)
wood = mat('Oak', (0.20, 0.10, 0.04), (0.36, 0.20, 0.09), 'wave', 3, 0.8)
iron = mat('Iron', (0.12, 0.11, 0.10), None, 'flat', rough=0.5, metal=0.8)
paste = mat('OlivePaste', (0.16, 0.18, 0.05), (0.25, 0.28, 0.08), 'noise', 25, 0.45)
olive = mat('Olive', (0.07, 0.09, 0.02), None, 'flat', rough=0.35)

#---STEP
# --- basin: half profile turned 360 deg by a Screw (lathe) modifier ---
def lathe(name, prof, m, steps=64, uv=True):
    bm = bmesh.new()
    vs = [bm.verts.new((x, 0, z)) for x, z in prof]
    for a, b in zip(vs, vs[1:]):
        bm.edges.new((a, b))
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    if uv:
        me.uv_layers.new()            # screw writes U around, V along profile
        me['keep_uv'] = 1
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    sc = ob.modifiers.new('lathe', 'SCREW')
    sc.use_stretch_u = sc.use_stretch_v = True
    sc.steps = sc.render_steps = steps
    sc.use_merge_vertices = True
    sc.use_normal_calculate = True
    ob.data.materials.append(m)
    return ob

basin = lathe('Mill_Basin', [(0, 0), (2.05, 0), (2.05, 0.72), (1.85, 0.78),
              (1.7, 0.62), (1.7, 0.5), (0.3, 0.5), (0.3, 0.62), (0, 0.62)], limestone)
bev = basin.modifiers.new('bevel', 'BEVEL')
bev.width, bev.segments, bev.limit_method = 0.02, 2, 'ANGLE'

#---STEP
# --- crushed olive paste + loose olives in the trough ---
lathe('Mill_Paste', [(0.32, 0.53), (1.7, 0.53)], paste, uv=False)
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.035, segments=8, ring_count=6)
o0 = bpy.context.object
o0.name = 'Olive'
o0.data.materials.append(olive)
for i in range(70):
    a, r = random.random() * 2 * pi, 0.5 + random.random() * 1.1
    o = o0.copy()                     # linked duplicate: one mesh, 70 olives
    o.location = (r * cos(a), r * sin(a), 0.55)
    bpy.context.collection.objects.link(o)
bpy.data.objects.remove(o0)

#---STEP
# --- vertical oak shaft + rotor carrying the millstones ---
bpy.ops.mesh.primitive_cylinder_add(radius=0.17, depth=5.6, vertices=16, location=(0, 0, 3.1))
shaft = bpy.context.object
shaft.name = 'Mill_Shaft'
shaft.data.materials.append(wood)

rotor = bpy.data.objects.new('Mill_Rotor', None)   # the game spins this around Z
bpy.context.collection.objects.link(rotor)
rotor.location.z = 0.53
SR, SW = 0.78, 0.42          # stone radius / width

bpy.ops.mesh.primitive_cube_add(size=1, location=(-0.15, 0, SR))
axle = bpy.context.object
axle.name = 'Mill_Axle'
axle.scale = (2.6, 0.16, 0.16)
axle.data.materials.append(iron)
axle.parent = rotor

for name, px in (('Stone_A', 0.62), ('Stone_B', -0.95)):
    bpy.ops.mesh.primitive_cylinder_add(radius=SR, depth=SW, vertices=48,
                                        location=(px, 0, SR), rotation=(0, pi / 2, 0))
    st = bpy.context.object
    st.name = 'Mill_' + name
    st.rotation_mode = 'ZYX'          # spin about its own axle first
    st.rotation_euler = (0, pi / 2, 0)
    st.data.materials.append(basalt)
    b = st.modifiers.new('bevel', 'BEVEL')
    b.width, b.segments = 0.04, 3
    st.parent = rotor
    bpy.ops.mesh.primitive_cylinder_add(radius=0.16, depth=SW + 0.06, vertices=16)
    hub = bpy.context.object
    hub.name = 'Mill_Hub_' + name[-1]
    hub.data.materials.append(iron)
    hub.parent = st                   # local (0,0,0): sits on the stone's axis

bpy.ops.mesh.primitive_cylinder_add(radius=0.26, depth=0.2, vertices=24, location=(0, 0, SR))
collar = bpy.context.object
collar.name = 'Mill_Collar'
collar.data.materials.append(iron)
collar.parent = rotor
for ob in bpy.data.objects:
    if ob.type == 'MESH':
        for p in ob.data.polygons:
            p.use_smooth = ob.name.startswith(('Mill_Stone', 'Mill_Shaft', 'Olive'))

#---STEP
# --- rolling without slipping: stone spin = rotor angle * r / R ---
sc = bpy.context.scene
sc.frame_end = 240
rotor.rotation_euler.z = 0
rotor.keyframe_insert('rotation_euler', index=2, frame=1)
rotor.rotation_euler.z = 2 * pi
rotor.keyframe_insert('rotation_euler', index=2, frame=241)
for k in rotor.animation_data.action.fcurves[0].keyframe_points:
    k.interpolation = 'LINEAR'
for name, px in (('Stone_A', 0.62), ('Stone_B', -0.95)):
    st = bpy.data.objects['Mill_' + name]
    d = st.driver_add('rotation_euler', 2).driver
    v = d.variables.new()
    v.name = 'a'
    v.targets[0].id = rotor
    v.targets[0].data_path = 'rotation_euler[2]'
    d.expression = f'-a * {px} / {SR}'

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
bpy.ops.wm.save_as_mainfile(filepath='/work/idlib/mill.blend')
bpy.ops.export_scene.gltf(filepath='/work/idlib/mill.glb', export_format='GLB',
                          export_image_format='JPEG', export_apply=True,
                          export_animations=False)
