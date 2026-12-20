# ChamJam - Radaa Al-Zalam | Idlib: Ebla archive
# basalt console, colonnade bay, clay tablet rack, jar, lantern and conduit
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

ashlar = mat('Ashlar', (0.80, 0.70, 0.52), (0.62, 0.52, 0.36), 'brick', uv=(0.5, 0.25))
basalt = mat('Basalt', (0.07, 0.06, 0.055), (0.16, 0.14, 0.12), 'noise', 6, 0.7, 0.1)
wood = mat('RackWood', (0.20, 0.11, 0.05), (0.34, 0.20, 0.10), 'wave', 0.4, 0.75)
clay = [mat(f'Tablet{i}', c, c, 'flat') for i, c in
        enumerate(((0.45, 0.27, 0.15), (0.55, 0.36, 0.20), (0.38, 0.22, 0.12)))]
jarclay = mat('JarClay', (0.36, 0.17, 0.08), (0.50, 0.26, 0.13), 'noise', 2)
brass = mat('Brass', (0.75, 0.54, 0.27), None, 'flat', rough=0.35, metal=0.85)
copper = mat('Copper', (0.83, 0.47, 0.23), None, 'flat', rough=0.3, metal=0.85)
glow = mat('LampGlow', (1.0, 0.77, 0.47), None, 'flat')
glow.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value = (1.0, 0.7, 0.4, 1)
glow.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 4.0
random.seed(5)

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

def slab(name, loops, depth, m, loc, bevel=0.0):
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions, cu.fill_mode, cu.extrude = '2D', 'BOTH', depth / 2
    cu.bevel_depth, cu.bevel_resolution = bevel, 2
    for pts in loops:
        s = cu.splines.new('POLY')
        s.points.add(len(pts) - 1)
        for p, (x, y) in zip(s.points, pts):
            p.co = (x, y, 0, 1)
        s.use_cyclic_u = True
    ob = bpy.data.objects.new(name, cu)
    bpy.context.collection.objects.link(ob)
    cu.materials.append(m)
    ob.location, ob.rotation_euler = loc, (pi / 2, 0, 0)
    return ob

#---STEP
# --- carved basalt frame with a pointed-arch recess around the console (panel 20 x 14) ---
PW, PH, YC = 20.0, 14.0, 11.2
fw, fh = PW + 3.2, PH + 3.2
outer = [(-fw / 2 - 2.4, -fh / 2 - 1), (fw / 2 + 2.4, -fh / 2 - 1),
         (fw / 2 + 2.4, fh / 2 + fw * 0.42 + 2), (-fw / 2 - 2.4, fh / 2 + fw * 0.42 + 2)]
hole = [(x, y - fh / 2) for x, y in arch_pts(fw / 2, fh, fh + fw * 0.42, fh + fw * 0.3, 16)]
fr = slab('Console_Frame', [outer, hole[::-1]], 1.2, basalt, (0, 1.4, YC), bevel=0.2)
back = slab('Console_Back', [hole], 0.05, basalt, (0, 1.15, YC))
bpy.ops.mesh.primitive_torus_add(major_radius=min(2.2, fw * 0.1), minor_radius=0.18,
                                 location=(0, 0.9, YC + fh / 2 + fw * 0.2), rotation=(pi / 2, 0, 0))
ros = bpy.context.object
ros.name = 'Console_Rosette'
ros.data.materials.append(copper)
pl = box('Console_Plinth', fw + 4.8, 3, YC - fh / 2 - 1, (0, 0.6, (YC - fh / 2 - 1) / 2), ashlar)
st = box('Console_Step', fw + 8, 6, 0.8, (0, -1.8, 0.4), ashlar)
for o in (pl, st):
    cube_uv(o)

#---STEP
# --- one colonnade bay: two pillars and the round arch between them ---
bay = bpy.data.objects.new('Colonnade_Bay', None)
bpy.context.collection.objects.link(bay)
bay.location = (34, -8, 0)
for k, y in enumerate((0, -15)):
    for name, s, h, z in (('Pillar_Base', 3.4, 1.2, 0), ('Pillar_Shaft', 2.6, 30, 1.2),
                          ('Pillar_Cap', 3.4, 1.4, 30.7)):
        o = box(name, s, s, h, (0, y, z + h / 2), ashlar, 0.08)
        cube_uv(o)
        o.parent = bay
arch = slab('Colonnade_Arch', [[(-9, 0), (-9, 12), (9, 12), (9, 0), (7.5, 0)] +
            [(7.5 * cos(t * pi / 18), 2 + 7.5 * sin(t * pi / 18)) for t in range(19)] + [(-7.5, 0)]],
            2.2, ashlar, (0, -7.5, 32.1))
arch.rotation_euler = (pi / 2, 0, pi / 2)
arch.parent = bay

#---STEP
# --- the archive: wooden rack with six shelves of clay tablets ---
rack = bpy.data.objects.new('Tablet_Rack', None)
bpy.context.collection.objects.link(rack)
rack.location = (-26, 0, 0)
for x in (-5.2, 5.2):
    box('Rack_Post', 0.6, 3, 24, (x, 0, 12), wood, 0.05).parent = rack
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 0))
tab0 = bpy.context.object
tab0.scale = (0.5, 0.22, 1.3)
bpy.ops.object.transform_apply(scale=True)
bv = tab0.modifiers.new('round', 'BEVEL')
bv.width, bv.segments = 0.08, 2
for k in range(6):
    y = 1.5 + k * 4
    box('Rack_Shelf', 11, 3, 0.35, (0, 0, y), wood, 0.03).parent = rack
    x = -4.7
    while x < 4.7:
        if random.random() > 0.12:
            t = tab0.copy()
            t.data = tab0.data.copy()
            t.data.materials.append(random.choice(clay))
            t.name = 'Tablet'
            t.location = (x, (random.random() - 0.5) * 1.2, y + 0.82)
            t.rotation_euler = ((random.random() - 0.5) * 0.24, (random.random() - 0.5) * 0.5,
                                (random.random() - 0.5) * 0.4)
            t.scale.z = 0.8 + random.random() * 0.35
            t.parent = rack
            bpy.context.collection.objects.link(t)
        x += 0.36 + random.random() * 0.24
bpy.data.objects.remove(tab0)

#---STEP
# --- storage jar, brass lantern with a Wireframe cage, copper conduit ---
prof = [(0.15 + sin(i / 12 * pi) * 1.4 * (1 - i / 12 * 0.35) + (0.25 if i > 10.8 else 0), i / 12 * 4.2)
        for i in range(13)]
jar = lathe('Ebla_Jar', [(0, 0)] + prof, jarclay, 24, (-17, 3, 0))
for p in jar.data.polygons:
    p.use_smooth = True
lamp = bpy.data.objects.new('Ebla_Lantern', None)
bpy.context.collection.objects.link(lamp)
lamp.location = (16, -6, 28)
bpy.ops.mesh.primitive_cone_add(radius1=0.6, radius2=0.8, depth=1.8, vertices=8, end_fill_type='NOTHING')
cage = bpy.context.object
cage.name = 'Lantern_Cage'
w = cage.modifiers.new('cage', 'WIREFRAME')
w.thickness = 0.08
cage.data.materials.append(brass)
cage.parent = lamp
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.45, segments=16, ring_count=10)
g = bpy.context.object
g.name = 'Lantern_Glow'
g.data.materials.append(glow)
g.parent = lamp
bpy.ops.mesh.primitive_cone_add(radius1=0.95, radius2=0.1, depth=0.8, vertices=8, location=(0, 0, 1.3))
c = bpy.context.object
c.name = 'Lantern_Cap'
c.data.materials.append(brass)
c.parent = lamp
bpy.ops.mesh.primitive_cylinder_add(radius=0.05, depth=12, vertices=6, location=(0, 0, 7.6))
c = bpy.context.object
c.name = 'Lantern_Chain'
c.data.materials.append(brass)
c.parent = lamp
bpy.ops.curve.primitive_bezier_curve_add()
pipe = bpy.context.object
pipe.name = 'Conduit'
bz = pipe.data.splines[0].bezier_points
bz[0].co, bz[0].handle_right = (-9, 0.6, 4.2), (-9, 0.6, 1.0)
bz[0].handle_left = (-9, 0.6, 6)
bz[1].co, bz[1].handle_left = (-12, -3, 0.2), (-10, -1, 0.2)
bz[1].handle_right = (-14, -5, 0.2)
pipe.data.bevel_depth, pipe.data.bevel_resolution = 0.22, 3
pipe.data.materials.append(copper)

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
bpy.ops.wm.save_as_mainfile(filepath='/work/idlib/ebla.blend')
bpy.ops.export_scene.gltf(filepath='/work/idlib/ebla.glb', export_format='GLB',
                          export_image_format='JPEG', export_apply=True,
                          export_animations=False)
