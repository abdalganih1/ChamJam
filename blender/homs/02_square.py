# ChamJam - Radaa Al-Zalam | Homs: clock square and rail station
# stone clock tower with four dials, fountain and lamps, station hall, tracks, train, city kit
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
    if kind == 'stripe':              # hard-edged stripes (awnings, woven silk)
        t.inputs['Detail'].default_value = 0
        r.color_ramp.interpolation = 'CONSTANT'
        r.color_ramp.elements[1].position = 0.5
    nt.links.new(t.outputs['Fac'], r.inputs['Fac'])
    nt.links.new(r.outputs['Color'], p.inputs['Base Color'])
    return m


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

lime = mat('HomsLimestone', (0.72, 0.65, 0.52), (0.63, 0.56, 0.43), 'brick', uv=(0.5, 0.25))
basalt = mat('HomsBasalt', (0.05, 0.048, 0.045), (0.08, 0.075, 0.07), 'brick', uv=(0.5, 0.25))
cobble = mat('Cobbles', (0.20, 0.17, 0.22), (0.42, 0.33, 0.28), 'brick', uv=(0.3, 0.3))
platform = mat('Platform', (0.14, 0.12, 0.10), None, 'flat', rough=0.9)
railM = mat('RailSteel', (0.32, 0.32, 0.32), None, 'flat', rough=0.3, metal=0.8)
sleeper = mat('Sleeper', (0.10, 0.04, 0.015), (0.16, 0.08, 0.03), 'wave', 10, 0.9)
loco = mat('LocoBrass', (0.58, 0.28, 0.03), None, 'flat', rough=0.4, metal=0.5)
cab = mat('CabBrown', (0.04, 0.025, 0.006), None, 'flat', rough=0.7)
wagon = mat('WagonTeal', (0.01, 0.37, 0.46), None, 'flat', rough=0.5, metal=0.3)
iron = mat('WheelIron', (0.03, 0.03, 0.03), None, 'flat', rough=0.5, metal=0.7)
face = mat('ClockFace', (0.92, 0.86, 0.72), None, 'flat', rough=0.6)
ink = mat('ClockInk', (0.02, 0.016, 0.012), None, 'flat', rough=0.5)
winM = mat('CityWindows', (1.0, 0.55, 0.18), (0.9, 0.45, 0.12), 'brick', uv=(1.6, 2.6))
winM.node_tree.nodes['Brick Texture'].inputs['Mortar'].default_value = (0.55, 0.48, 0.36, 1)
winM.node_tree.nodes['Brick Texture'].inputs['Mortar Size'].default_value = 0.6

def glowm(name, c, strength):
    m = mat(name, c, None, 'flat', rough=0.3)
    p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Emission Color'].default_value = (*c, 1)
    p.inputs['Emission Strength'].default_value = strength
    return m

waterM = glowm('FountainWater', (0.05, 0.6, 0.75), 0.4)
lampM = glowm('StreetLamp', (1.0, 0.55, 0.20), 4.0)
winGlow = glowm('StationWindow', (1.0, 0.55, 0.20), 2.2)
greenM = glowm('MinaretLamp', (0.15, 1.0, 0.4), 2.5)
headM = glowm('WagonLamp', (0.15, 0.9, 1.0), 3.0)

def child(o, p):
    o.parent = p
    return o

def group(name, loc=(0, 0, 0)):
    e = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(e)
    e.location = loc
    return e

def ball(name, r, loc, m, parent):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=16, ring_count=10, location=loc)
    o = bpy.context.object
    o.name = name
    o.data.materials.append(m)
    for p in o.data.polygons:
        p.use_smooth = True
    return child(o, parent)

#---STEP
# --- the old clock square: cobbled plaza, the stone clock tower in stacked stages, pyramid cap ---
sq = group('Homs_ClockSquare')
child(cyl('Plaza', 40, 40, 0.3, 0, cobble, n=48), sq)
T = child(group('ClockTower', (0, 0, 0.3)), sq)
T.scale = (1.6, 1.6, 1.6)
for name, w, h, z in (('Plinth', 4.4, 1.2, 0), ('Shaft', 3.6, 10.5, 1.15), ('Cornice', 4.2, 0.5, 11.55),
                      ('ClockStage', 3.4, 2.6, 12.0), ('TopCornice', 3.9, 0.35, 14.57)):
    child(box('Tower_' + name, w, w, h, (0, 0, z + h / 2), lime), T)
cap = child(cyl('Tower_Pyramid', 2.2 * 2 ** 0.5 / 2 * 2 ** 0.5, 0.0, 1.8, 14.9, lime, n=4), T)
cap.rotation_euler.z = pi / 4

#---STEP
# --- four clock faces with twelve hour marks and hands (the game turns the hands) ---
for k in range(4):
    a = k * pi / 2
    f = child(group(f'Clock_{k}', (sin(a) * 1.72, -cos(a) * 1.72, 13.3)), T)
    f.rotation_euler = (pi / 2, 0, a)
    child(cyl('Clock_Dial', 1.35, 1.35, 0.06, 0, face, n=32), f)
    for h in range(12):
        t = h * pi / 6
        child(box('Hour_Mark', 0.06, 0.2, 0.02, (sin(t) * 1.1, cos(t) * 1.1, 0.07), ink), f).rotation_euler.z = -t
    for nm, ln, w, z in (('Hand_Hour', 0.6, 0.09, 0.09), ('Hand_Minute', 0.95, 0.06, 0.11)):
        hand = child(group(nm, (0, 0, z)), f)
        child(box(nm + '_Bar', w, ln, 0.02, (0, ln / 2, 0), ink), hand)
        hand.rotation_euler.z = pi / 3 if nm == 'Hand_Hour' else -pi / 3    # 10:10

#---STEP
# --- the fountain and eight basalt lamp posts around the square ---
child(cyl('Fountain_Basin', 5.2, 5, 1.2, 0.3, lime, 0, -18, 8), sq)
child(cyl('Fountain_Water', 4.5, 4.5, 0.2, 1.4, waterM, 0, -18, 24), sq)
child(cyl('Fountain_Spout', 0.5, 0.3, 1.6, 1.5, lime, 0, -18, 12), sq)
for i in range(8):
    a = i / 8 * 2 * pi
    x, y = cos(a) * 34, sin(a) * 34
    child(cyl('Lamp_Post', 0.25, 0.2, 6, 0.3, basalt, x, y, 8), sq)
    ball('Lamp_Globe', 0.6, (x, y, 6.7), lampM, sq)

#---STEP
# --- the Hejaz-era rail station: limestone hall with basalt cornice, lit windows, clock, platform ---
st = group('Homs_RailStation', (-110, 20, 0))
child(box('Station_Hall', 46, 14, 12, (0, 10, 6), lime), st)
child(box('Station_Cornice', 48, 16, 1, (0, 10, 12.5), basalt), st)
for i in range(-4, 5):
    child(box('Station_Window', 2.6, 0.1, 5, (i * 5, 2.95, 5.5), winGlow), st)
child(box('Station_ClockGable', 8, 4, 6, (0, 6, 15), lime), st)
c = child(cyl('Station_Clock', 2, 2, 0.4, -0.2, face, 0, 0, 24), st)
c.rotation_euler.x, c.location = pi / 2, (0, 3.8, 15)
child(box('Platform', 60, 8, 1, (0, -4, 0.5), platform), st)

#---STEP
# --- two tracks: rails and sleepers repeated with Array modifiers ---
for y in (-14, -20):
    for dy in (-0.72, 0.72):          # standard gauge: 1.435 m between rails
        child(box('Rail', 140, 0.15, 0.3, (10, y + dy, 0.75), railM), st)
    sl = child(box('Sleeper', 0.8, 2.6, 0.3, (-60, y, 0.45), sleeper), st)
    ar = sl.modifiers.new('sleepers', 'ARRAY')
    ar.count, ar.use_relative_offset, ar.use_constant_offset = 47, False, True
    ar.constant_offset_displace = (3, 0, 0)

#---STEP
# --- the train: brass locomotive with cab and chimney, three teal wagons, wheels on the rails ---
tr = child(group('Train', (-10, -14, 0.9)), st)    # the game drives this along X
child(box('Loco_Boiler', 10, 4, 5, (0, 0, 3.2), loco), tr)
child(box('Loco_Cab', 3, 3, 3, (3, 0, 6.7), cab), tr)
child(cyl('Loco_Chimney', 0.6, 0.5, 2, 5.7, cab, -3.5, 0, 12), tr)
for k in range(1, 4):
    child(box('Wagon', 8, 3.6, 4, (-k * 9, 0, 2.7), wagon), tr)
    ball('Wagon_Lamp', 1.2, (-k * 9, 0, 5.1), headM, tr)
for x in [-4, 0, 4] + [-k * 9 + d for k in range(1, 4) for d in (-2.5, 2.5)]:
    for s in (-1, 1):
        w = child(cyl('Wheel', 0.45, 0.45, 0.15, -0.075, iron, x, 0, 16), tr)
        w.rotation_euler.x, w.location = pi / 2, (x, s * 0.72, 0.45)

#---STEP
# --- city kit: mosque block with dome, minaret with its green lamp, lit apartment block ---
kit = group('Homs_CityKit', (90, 60, 0))
child(cyl('Minaret', 1.8, 1.4, 26, 0, lime, 0, 0, 12), kit)
ball('Minaret_Bulb', 2.2, (0, 0, 27), lime, kit)
ball('Minaret_Lamp', 0.8, (0, 0, 29.6), greenM, kit)
child(box('Mosque_Block', 10, 10, 8, (7, 0, 4), lime), kit)
bpy.ops.mesh.primitive_uv_sphere_add(radius=5, segments=20, ring_count=10, location=(7, 0, 8))
d = child(bpy.context.object, kit)
d.name = 'Mosque_Dome'
bm = bmesh.new()
bm.from_mesh(d.data)
bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -0.01], context='VERTS')
bm.to_mesh(d.data)
bm.free()
d.data.materials.append(lime)
child(box('Apartment_Block', 10, 10, 16, (24, 0, 8), winM), kit)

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
bpy.ops.wm.save_as_mainfile(filepath='/work/homs/square.blend')
bpy.ops.export_scene.gltf(filepath='/work/homs/square.glb', export_format='GLB',
                          export_image_format='JPEG', export_apply=True,
                          export_animations=False)
