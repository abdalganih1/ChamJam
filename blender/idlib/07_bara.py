# ChamJam - Radaa Al-Zalam | Idlib city landmarks
# Idlib clock tower, the Grand Mosque, and a kit of old flat-roofed houses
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

old = mat('DeadCityStone', (0.58, 0.52, 0.40), (0.42, 0.37, 0.28), 'brick', uv=(0.5, 0.25))
weather = mat('Weathered', (0.50, 0.45, 0.35), (0.65, 0.60, 0.48), 'noise', 4, 0.95)
dark = mat('Doorway', (0.05, 0.035, 0.02), None, 'flat', rough=1.0)
moss = mat('Moss', (0.20, 0.24, 0.10), (0.30, 0.32, 0.14), 'noise', 20, 1.0)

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

def cyl(name, r1, r2, h, z, m, x=0, y=0, n=24):
    bpy.ops.mesh.primitive_cone_add(radius1=r1, radius2=r2, depth=h, vertices=n,
                                    location=(x, y, z + h / 2))
    ob = bpy.context.object
    ob.name = name
    ob.data.materials.append(m)
    return ob

def arch_pts(w, h, top, ctrl, n=10):
    """pointed arch outline: two quadratic curves meeting at the apex"""
    q = lambda a, c, b, t: [(1-t)**2 * a[i] + 2*(1-t)*t * c[i] + t*t * b[i] for i in (0, 1)]
    pts = [(-w, 0), (w, 0), (w, h)]
    pts += [q((w, h), (w, ctrl), (0, top), k / n) for k in range(1, n + 1)]
    pts += [q((0, top), (-w, ctrl), (-w, h), k / n) for k in range(1, n)]
    return pts

def slab(name, loops, depth, m, loc, rot=(pi / 2, 0, 0)):
    """filled 2D curve (outline + holes) extruded into a stone slab"""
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
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    return ob

#---STEP
# --- a pyramid-roofed tomb: cube chamber, cornice, 4-sided pyramid roof ---
def tomb(name, x, y, s):
    t = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(t)
    t.location, t.scale = (x, y, 0), (s, s, s)
    o = box(name + '_Chamber', 2.2, 2.2, 2.2, (0, 0, 1.1), old, 0.02)
    o.parent = t
    o = box(name + '_Cornice', 2.4, 2.4, 0.2, (0, 0, 2.25), old, 0.03)
    o.parent = t
    bpy.ops.mesh.primitive_cone_add(radius1=1.75, radius2=0, depth=2.3, vertices=4,
                                    location=(0, 0, 3.5), rotation=(0, 0, pi / 4))
    p = bpy.context.object
    p.name = name + '_Pyramid'
    p.data.materials.append(old)
    p.parent = t
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, -1.111, 0.45), rotation=(pi / 2, 0, 0))
    d = bpy.context.object
    d.name = name + '_Door'
    d.scale = (0.6, 0.9, 1)
    d.data.materials.append(dark)
    d.parent = t
    return t

tomb('Tomb_A', 0, 0, 1.0)
tomb('Tomb_B', 3.2, 1.4, 0.8)

#---STEP
# --- weather the stone: random chips knocked off the pyramid edges (Decimate + Displace) ---
tx = bpy.data.textures.new('erosion', 'MUSGRAVE') if hasattr(bpy.types, 'MusgraveTexture') else bpy.data.textures.new('erosion', 'CLOUDS')
tx.noise_scale = 0.4
for ob in [o for o in bpy.data.objects if o.name.endswith('_Pyramid')]:
    sub = ob.modifiers.new('detail', 'SUBSURF')
    sub.subdivision_type, sub.levels, sub.render_levels = 'SIMPLE', 4, 4
    dsp = ob.modifiers.new('erosion', 'DISPLACE')
    dsp.texture, dsp.strength, dsp.mid_level = tx, 0.06, 0.6

#---STEP
# --- a temple column: fluted shaft (Array of grooves cut by Boolean), base and capital ---
col = bpy.data.objects.new('Column', None)
bpy.context.collection.objects.link(col)
col.location = (2.2, -2.6, 0)
bpy.ops.mesh.primitive_cylinder_add(radius=0.28, depth=3.4, vertices=48, location=(0, 0, 1.9))
shaft = bpy.context.object
shaft.name = 'Column_Shaft'
shaft.data.materials.append(weather)
shaft.parent = col
bpy.ops.mesh.primitive_cylinder_add(radius=0.045, depth=3.0, vertices=12, location=(0, 0, 1.9))
fl = bpy.context.object
fl.name = 'FluteCutter'
for v in fl.data.vertices:            # origin stays on the axis, groove sits on the surface
    v.co.x += 0.29
bpy.ops.object.empty_add(location=(0, 0, 1.9))
pivot = bpy.context.object
pivot.name = 'FlutePivot'
pivot.rotation_euler.z = 2 * pi / 16
fl.parent = pivot.parent = col           # cutters travel with the column
arr = fl.modifiers.new('flutes', 'ARRAY')
arr.count, arr.use_relative_offset = 16, False
arr.use_object_offset, arr.offset_object = True, pivot
b = shaft.modifiers.new('flutes', 'BOOLEAN')
b.object = fl
fl.hide_set(True)
fl.hide_render = True
for p in shaft.data.polygons:
    p.use_smooth = True
o = box('Column_Base', 0.8, 0.8, 0.2, (0, 0, 0.1), weather, 0.03)
o.parent = col
bpy.ops.mesh.primitive_torus_add(major_radius=0.3, minor_radius=0.06, location=(0, 0, 0.25))
o = bpy.context.object
o.name = 'Column_Torus'
o.data.materials.append(weather)
o.parent = col
bpy.ops.mesh.primitive_cone_add(radius1=0.3, radius2=0.42, depth=0.3, vertices=32, location=(0, 0, 3.75))
o = bpy.context.object
o.name = 'Column_Capital'
o.data.materials.append(weather)
o.parent = col
o = box('Column_Abacus', 0.95, 0.95, 0.14, (0, 0, 3.97), weather, 0.02)
o.parent = col

#---STEP
# --- a lone pointed stone arch, half buried, moss in the joints ---
outer = arch_pts(1.5, 1.6, 3.4, 3.1, 12)
inner = arch_pts(1.1, 1.6, 2.9, 2.7, 12)
cu = bpy.data.curves.new('Arch', 'CURVE')
cu.dimensions, cu.fill_mode, cu.extrude = '2D', 'BOTH', 0.35
for pts in (outer, inner[::-1]):
    s = cu.splines.new('POLY')
    s.points.add(len(pts) - 1)
    for p, (x, y) in zip(s.points, pts):
        p.co = (x, y, 0, 1)
    s.use_cyclic_u = True
arch = bpy.data.objects.new('Arch', cu)
bpy.context.collection.objects.link(arch)
cu.materials.append(old)
arch.location, arch.rotation_euler = (2.6, -1.2 + 2.4, -0.2), (pi / 2, 0, 0.4)
bpy.ops.mesh.primitive_plane_add(size=1, location=(2.6, 1.2, 0.01))
m = bpy.context.object
m.name = 'Arch_Moss'
m.scale = (3.2, 1.6, 1)
m.data.materials.append(moss)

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
for ob in [o for o in bpy.data.objects if o.name.startswith(('FluteCutter', 'FlutePivot'))]:
    bpy.data.objects.remove(ob)
bpy.ops.wm.save_as_mainfile(filepath='/work/idlib/bara.blend')
bpy.ops.export_scene.gltf(filepath='/work/idlib/bara.glb', export_format='GLB',
                          export_image_format='JPEG', export_apply=True,
                          export_animations=False)
