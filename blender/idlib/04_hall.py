# ChamJam - Radaa Al-Zalam | Idlib olive press: the press hall
# limestone ashlar hall, pointed transverse arches, timber ceiling, arched door and windows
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

ashlar = mat('Ashlar', (0.70, 0.60, 0.44), (0.52, 0.42, 0.29), 'brick', uv=(0.5, 0.25))
flags = mat('Flagstones', (0.45, 0.38, 0.27), (0.36, 0.30, 0.21), 'brick', uv=(0.5, 0.5))
oak = mat('Oak', (0.13, 0.07, 0.03), (0.24, 0.14, 0.06), 'wave', 2, 0.8)
planks = mat('Planks', (0.10, 0.06, 0.03), (0.17, 0.10, 0.05), 'wave', 6, 0.9)
sky = mat('DuskSky', (0.95, 0.50, 0.22), (0.12, 0.16, 0.34), 'sky')
HW, YF, YB, HH = 7.0, -6.0, 10.0, 6.2     # half width, front / back wall, height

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
# --- floor of worn flagstones + the two side walls ---
fl = box('Hall_Floor', HW * 2, YB - YF, 0.1, (0, (YF + YB) / 2, -0.05), flags)
cube_uv(fl)
for sx in (-1, 1):
    w = box('Hall_SideWall', 0.6, YB - YF, HH, (sx * (HW + 0.3), (YF + YB) / 2, HH / 2), ashlar)
    cube_uv(w)

#---STEP
# --- back wall: four tall pointed windows cut with Boolean ---
back = box('Hall_BackWall', HW * 2 + 1.2, 0.6, HH, (0, YB + 0.3, HH / 2), ashlar)
WX = (-4.6, -1.5, 1.6, 4.7)
cut = slab('WindowCutter', [arch_pts(0.75, 2.3, 3.45, 3.2)], 1.0, ashlar, (WX[0], YB + 0.3, 1.9))
cut.display_type = 'WIRE'
bpy.context.view_layer.objects.active = cut
bpy.ops.object.convert(target='MESH')
arr = cut.modifiers.new('windows', 'ARRAY')
arr.count, arr.use_relative_offset = 4, False
arr.use_constant_offset, arr.constant_offset_displace = True, (3.1, 0, 0)
bo = back.modifiers.new('windows', 'BOOLEAN')
bo.object = cut
cut.hide_set(True)
cut.hide_render = True
cube_uv(back)
for x in WX:
    g = slab('Hall_Window', [arch_pts(0.75, 2.3, 3.45, 3.2)], 0.02, sky, (x, YB + 0.05, 1.9))
    s = box('Hall_Sill', 1.8, 0.35, 0.14, (x, YB - 0.15, 1.86), ashlar, 0.02)

#---STEP
# --- front wall with the arched doorway (a slab with a hole) ---
outline = [(-HW - 0.6, 0), (HW + 0.6, 0), (HW + 0.6, HH), (-HW - 0.6, HH)]
door = arch_pts(1.25, 2.4, 3.75, 3.5)
front = slab('Hall_FrontWall', [outline, door[::-1]], 0.6, ashlar, (0, YF, 0))
bpy.context.view_layer.objects.active = front
bpy.ops.object.convert(target='MESH')
cube_uv(front)

#---STEP
# --- timber ceiling: plank boards + oak beams repeated with an Array modifier ---
c = box('Hall_Ceiling', HW * 2, YB - YF, 0.05, (0, (YF + YB) / 2, HH + 0.025), planks)
beam = box('Hall_Beams', HW * 2, 0.24, 0.28, (0, YF + 1.0, HH - 0.14), oak, 0.02)
a = beam.modifiers.new('every 1.6 m', 'ARRAY')
a.count, a.use_relative_offset = 10, False
a.use_constant_offset, a.constant_offset_displace = True, (0, 1.6, 0)

#---STEP
# --- three pointed transverse arches: the stone ribs of old Levantine presses ---
o, i = HW, HW - 0.7
rib = [(-o, 0), (o, 0), (o, HH), (-o, HH)]
inner = arch_pts(i, 2.6, HH - 0.35, HH - 0.5, 14)
ar = slab('Hall_Arches', [rib, inner[::-1]], 0.7, ashlar, (0, 6.4, 0))
bpy.context.view_layer.objects.active = ar
bpy.ops.object.convert(target='MESH')
cube_uv(ar)
a = ar.modifiers.new('ribs', 'ARRAY')
a.count, a.use_relative_offset = 3, False
a.use_constant_offset, a.constant_offset_displace = True, (0, 0, 4.8)   # local Z = world -Y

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

def bake_textures(size=2048):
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
for ob in [o for o in bpy.data.objects if o.name.startswith('WindowCutter')]:
    bpy.data.objects.remove(ob)
bpy.ops.wm.save_as_mainfile(filepath='/work/idlib/hall.blend')
bpy.ops.export_scene.gltf(filepath='/work/idlib/hall.glb', export_format='GLB',
                          export_image_format='JPEG', export_apply=True,
                          export_animations=False)
