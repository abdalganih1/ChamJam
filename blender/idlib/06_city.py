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

stone = mat('Limestone', (0.78, 0.70, 0.55), (0.60, 0.52, 0.38), 'brick', uv=(0.2, 0.1))
plain = mat('Plaster', (0.80, 0.73, 0.60), (0.70, 0.63, 0.50), 'noise', 6)
copper = mat('OldCopper', (0.30, 0.45, 0.45), (0.45, 0.60, 0.58), 'noise', 10, 0.5, 0.4)
bronze = mat('Bronze', (0.54, 0.41, 0.23), None, 'flat', rough=0.4, metal=0.6)
face = mat('ClockFace', (0.97, 0.92, 0.80), None, 'flat', rough=0.6)
face.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value = (1.0, 0.88, 0.6, 1)
face.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 0.4
ink = mat('Ink', (0.05, 0.04, 0.02), None, 'flat', rough=0.5)
tank = mat('WaterTank', (0.04, 0.045, 0.06), None, 'flat', rough=0.5, metal=0.4)
green = mat('MinaretLamp', (0.3, 0.9, 0.45), None, 'flat')
green.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value = (0.3, 0.9, 0.45, 1)
green.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 3.0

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

#---STEP
# --- clock tower: plinth, shaft, cornices (stacked boxes with bevels) ---
tw = bpy.data.objects.new('ClockTower', None)
bpy.context.collection.objects.link(tw)
for name, s, h, z in (('Tower_Plinth', 1.5, 0.5, 0), ('Tower_Shaft', 1.0, 5.2, 0.5),
                      ('Tower_Cornice', 1.25, 0.25, 5.7), ('Tower_ClockRoom', 1.1, 1.2, 5.9),
                      ('Tower_TopCornice', 1.3, 0.18, 7.1)):
    o = box(name, s, s, h, (0, 0, z + h / 2), stone, 0.02)
    cube_uv(o)
    o.parent = tw

#---STEP
# --- belfry arches cut into the shaft: one Boolean cutter mirrored 4 ways ---
bpy.ops.mesh.primitive_cylinder_add(radius=0.16, depth=1.4, vertices=24, location=(0, 0, 4.9),
                                    rotation=(pi / 2, 0, 0))
c1 = bpy.context.object
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 4.55))
c2 = bpy.context.object
c2.scale = (0.32, 1.4, 0.7)
bpy.ops.object.select_all(action='DESELECT')
c1.select_set(True)
c2.select_set(True)
bpy.context.view_layer.objects.active = c1
bpy.ops.object.join()                 # arch = half cylinder on a box
c1.name = 'ArchCutter'
bpy.ops.object.duplicate()
bpy.context.object.rotation_euler.z = pi / 2
cut2 = bpy.context.object
for c in (c1, cut2):
    b = bpy.data.objects['Tower_Shaft'].modifiers.new('arch', 'BOOLEAN')
    b.object = c
    c.hide_set(True)
    c.hide_render = True

#---STEP
# --- four clock faces with hour marks and hands, and the copper pyramid cap ---
for i in range(4):
    a = i * pi / 2
    fc = bpy.data.objects.new(f'Clock_{i}', None)
    bpy.context.collection.objects.link(fc)
    fc.parent = tw
    fc.location = (sin(a) * 0.56, -cos(a) * 0.56, 6.5)
    fc.rotation_euler = (pi / 2, 0, a)
    bpy.ops.mesh.primitive_cylinder_add(radius=0.46, depth=0.03, vertices=48)
    d = bpy.context.object
    d.name = 'Clock_Face'
    d.data.materials.append(face)
    d.parent = fc
    for h in range(12):
        t = h * pi / 6
        bpy.ops.mesh.primitive_cube_add(size=1, location=(sin(t) * 0.38, cos(t) * 0.38, 0.02),
                                        rotation=(0, 0, -t))
        mk = bpy.context.object
        mk.scale = (0.02, 0.07 if h % 3 == 0 else 0.04, 0.01)
        mk.name = 'Clock_Mark'
        mk.data.materials.append(ink)
        mk.parent = fc
    for name, ln, w, ang in (('Clock_HourHand', 0.22, 0.035, 2.0), ('Clock_MinuteHand', 0.33, 0.022, 0.3)):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(sin(ang) * ln / 2, cos(ang) * ln / 2, 0.03),
                                        rotation=(0, 0, -ang))
        hd = bpy.context.object
        hd.scale = (w, ln, 0.01)
        hd.name = name
        hd.data.materials.append(ink)
        hd.parent = fc
capo = cyl('Tower_Cap', 0.85, 0.0, 1.3, 7.28, copper, n=4)
capo.rotation_euler.z = pi / 4
capo.parent = tw
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.12, location=(0, 0, 8.7))
fin = bpy.context.object
fin.name = 'Tower_Finial'
fin.data.materials.append(bronze)
fin.parent = tw

#---STEP
# --- the Grand Mosque: prayer hall, dome, minaret with balcony and lamp ring ---
mo = bpy.data.objects.new('GrandMosque', None)
bpy.context.collection.objects.link(mo)
mo.location = (5, 0, 0)
hall = box('Mosque_Hall', 3, 2.4, 1.4, (0, 0, 0.7), stone, 0.02)
cube_uv(hall)
hall.parent = mo
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.95, segments=32, ring_count=16, location=(0, 0, 1.4))
dome = bpy.context.object
dome.name = 'Mosque_Dome'
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.bisect(plane_co=(5, 0, 1.4), plane_no=(0, 0, 1), clear_inner=True)
bpy.ops.object.mode_set(mode='OBJECT')
dome.data.materials.append(copper)
dome.parent = mo
for p in dome.data.polygons:
    p.use_smooth = True
cyl('Mosque_Drum', 1.0, 1.0, 0.18, 1.4, stone, n=32).parent = mo
mn = cyl('Minaret_Shaft', 0.28, 0.22, 4.6, 0, stone, 1.8, -1.0, 12)
cube_uv(mn)
mn.parent = mo
cyl('Minaret_Balcony', 0.30, 0.42, 0.25, 4.5, stone, 1.8, -1.0, 12).parent = mo
cyl('Minaret_Upper', 0.2, 0.18, 1.0, 4.75, stone, 1.8, -1.0, 12).parent = mo
cyl('Minaret_Cone', 0.25, 0.0, 0.9, 5.75, copper, 1.8, -1.0, 12).parent = mo
bpy.ops.mesh.primitive_torus_add(major_radius=0.36, minor_radius=0.04, location=(1.8, -1.0, 4.75))
ring = bpy.context.object
ring.name = 'Minaret_LampRing'
ring.data.materials.append(green)
ring.parent = mo

#---STEP
# --- house kit: flat-roofed limestone houses with parapet, tank or little dome ---
random.seed(11)
for k in range(6):
    w, d, h = 0.7 + random.random() * 0.9, 0.7 + random.random() * 0.9, 0.6 + random.random() * 1.2
    hx = bpy.data.objects.new(f'House_{k}', None)
    bpy.context.collection.objects.link(hx)
    hx.location = (-4 + (k % 3) * 1.8, 3 + (k // 3) * 1.8, 0)
    o = box('House_Body', w, d, h, (0, 0, h / 2), plain, 0.015)
    o.parent = hx
    par = box('House_Parapet', w + 0.02, d + 0.02, 0.12, (0, 0, h + 0.06), plain)
    sol = par.modifiers.new('ring', 'SOLIDIFY')
    sol.thickness = 0.06
    bm = bmesh.new()                           # keep only the 4 side faces -> hollow parapet
    bm.from_mesh(par.data)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if abs(f.normal.z) > 0.5], context='FACES_ONLY')
    bm.to_mesh(par.data)
    par.parent = hx
    if k % 3 == 0:
        cyl('House_Tank', 0.13, 0.13, 0.32, h, tank, 0.1, 0.1, 12).parent = hx
    elif k % 3 == 1:
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.28, location=(0, 0, h))
        dm = bpy.context.object
        dm.name = 'House_Dome'
        dm.scale = (w / 0.62, d / 0.62, 1.4)
        dm.data.materials.append(plain)
        dm.parent = hx
        for v in dm.data.vertices:
            v.co.z = max(v.co.z, 0)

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
for ob in [o for o in bpy.data.objects if o.name.startswith('ArchCutter')]:
    bpy.data.objects.remove(ob)
bpy.ops.wm.save_as_mainfile(filepath='/work/idlib/city.blend')
bpy.ops.export_scene.gltf(filepath='/work/idlib/city.glb', export_format='GLB',
                          export_image_format='JPEG', export_apply=True,
                          export_animations=False)
