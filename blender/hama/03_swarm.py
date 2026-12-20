# ChamJam - Radaa Al-Zalam | Hama: "Orontes Swarm" board kit
# terrace tiles and walls, ore, depot, hives, exit, doors, trees, lanterns, ablaq arch, robots
import bpy, bmesh, random
from math import pi, sin, cos, acos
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

AMBER, CYAN, PINK, VIO = (1.0, 0.46, 0.063), (0.059, 0.79, 1.0), (1.0, 0.107, 0.39), (0.485, 0.262, 1.0)

def glowm(name, c, strength, alpha=1.0):
    m = mat(name, c, None, 'flat', rough=0.3)
    p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Emission Color'].default_value = (*c, 1)
    p.inputs['Emission Strength'].default_value = strength
    if alpha < 1:
        p.inputs['Alpha'].default_value = alpha
        m.blend_method = 'BLEND'
    return m

block = mat('TerraceBlock', (0.88, 0.72, 0.47), (0.76, 0.60, 0.38), 'brick', uv=(0.32, 0.16))
pillar = mat('IslandStone', (0.40, 0.27, 0.13), (0.30, 0.20, 0.10), 'noise', 6, 0.95)
tile = mat('FloorTile', (0.27, 0.28, 0.33), (0.23, 0.24, 0.29), 'noise', 14, 0.85)
capm = mat('WallCap', (0.92, 0.78, 0.55), None, 'flat', rough=0.85)
plank = mat('BridgePlank', (0.20, 0.10, 0.04), (0.29, 0.15, 0.06), 'wave', 8, 0.8)
rock = mat('OreRock', (0.04, 0.035, 0.09), None, 'flat', rough=0.9)
depot = mat('DepotStone', (0.32, 0.18, 0.08), (0.40, 0.24, 0.11), 'noise', 10, 0.85)
steel = mat('PlateSteel', (0.10, 0.14, 0.40), None, 'flat', rough=0.3, metal=0.7)
postm = mat('DoorPost', (0.04, 0.06, 0.22), None, 'flat', rough=0.3, metal=0.6)
trunk = mat('Trunk', (0.10, 0.04, 0.016), None, 'flat', rough=0.9)
leaf = mat('Leaf', (0.04, 0.39, 0.13), None, 'flat', rough=0.75)
burnt = glowm('BurningLeaf', (0.10, 0.02, 0.005), 0.6)
burnt.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value = (1.0, 0.07, 0.005, 1)
char = mat('Charcoal', (0.012, 0.008, 0.007), None, 'flat', rough=1.0)
brass = mat('Brass', (0.25, 0.14, 0.02), None, 'flat', rough=0.4, metal=0.7)
lampg = glowm('LampGlass', (1.0, 0.70, 0.35), 2.2)
pinkf = mat('Bougainvillea', (0.66, 0.02, 0.19), None, 'flat', rough=0.7)
leaf2 = mat('BougLeaf', (0.05, 0.14, 0.04), None, 'flat', rough=0.8)
white = mat('AblaqWhite', (0.88, 0.79, 0.64), None, 'flat', rough=0.8)
black = mat('AblaqBlack', (0.018, 0.015, 0.013), None, 'flat', rough=0.8)
faceM = mat('BotVisor', (0.003, 0.004, 0.016), None, 'flat', rough=0.12, metal=0.6)
eyeM = glowm('BotEye', (0.69, 0.96, 1.0), 2.0)

def child(o, p):
    o.parent = p
    return o

def group(name, loc=(0, 0, 0)):
    e = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(e)
    e.location = loc
    return e

def ball(name, r, loc, m, parent, scale=(1, 1, 1), seg=16):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=seg, ring_count=max(6, seg // 2), location=loc)
    o = bpy.context.object
    o.name, o.scale = name, scale
    o.data.materials.append(m)
    for p in o.data.polygons:
        p.use_smooth = True
    return child(o, parent)

def torus(name, R, r, z, m, parent, seg=32):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=seg,
                                     minor_segments=6, location=(0, 0, z))
    o = bpy.context.object
    o.name = name
    o.data.materials.append(m)
    return child(o, parent)

slot = [0]
def piece(name):                      # each kit piece gets its own spot on a 1.5 m grid
    k = slot[0]
    slot[0] += 1
    return group(name, ((k % 8) * 1.5, (k // 8) * 1.5, 0))

#---STEP
# --- terrace pieces: floor tile, wall block with cap, the floating island pillar, bridge ---
g = piece('Swarm_Tile')
child(box('Tile', 0.95, 0.95, 0.16, (0, 0, -0.08), tile), g)
g = piece('Swarm_Wall')
child(box('Wall_Block', 0.96, 0.96, 1.0, (0, 0, 0.34), block), g)
child(box('Wall_Cap', 0.98, 0.98, 0.05, (0, 0, 0.865), capm), g)
g = piece('Swarm_Pillar')
child(box('Pillar', 0.95, 0.95, 1.0, (0, 0, -0.66), pillar), g)
g = piece('Swarm_Bridge')
child(box('Bridge_Deck', 0.95, 0.95, 0.16, (0, 0, -0.08), plank), g)
child(box('Bridge_Under', 0.7, 0.7, 0.5, (0, 0, -0.4), mat('BridgeUnder', (0.14, 0.08, 0.04), None, 'flat')), g)

#---STEP
# --- ore cluster (violet crystals), depot stones with a rune ring, pressure plate ---
g = piece('Swarm_Ore')
child(cyl('Ore_Base', 0.36, 0.3, 0.08, 0, rock, n=7), g)
oreA, oreB = glowm('OreViolet', VIO, 1.1), glowm('OreCyan', CYAN, 0.9)
for i in range(6):
    a, rr = i / 6 * 2 * pi + 0.4, 0.17
    bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=0.11, depth=0.24, location=(0, 0, 0.12))
    s = bpy.context.object
    bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=0.11, depth=0.24, location=(0, 0, -0.12), rotation=(pi, 0, 0))
    s2 = bpy.context.object
    bpy.ops.object.select_all(action='DESELECT')
    s.select_set(True)
    s2.select_set(True)
    bpy.context.view_layer.objects.active = s
    bpy.ops.object.join()             # two pyramids -> one octahedral shard
    s.name = 'Ore_Shard'
    s.scale = (1, 1, 2.2 * 0.5) if i else (1.3, 1.3, 1.43)
    s.location = (cos(a) * rr * (1 if i else 0), sin(a) * rr * (1 if i else 0), 0.24 + (i % 2) * 0.05)
    s.rotation_euler = (random.uniform(-0.25, 0.25), random.uniform(-0.3, 0.3), a)
    s.data.materials.append(oreB if i % 3 == 2 else oreA)
    child(s, g)
g = piece('Swarm_Depot')
for x, y, z, r in ((-0.18, 0.12, 0.13, 0.1), (0.18, -0.1, 0.13, -0.2), (0, 0, 0.39, 0.5), (0.1, 0.24, 0.13, 0.3)):
    child(box('Depot_Stone', 0.34, 0.34, 0.26, (x, y, z), depot, 0.02), g).rotation_euler.z = r
torus('Depot_Rune', 0.39, 0.03, 0.01, glowm('Rune', (1.0, 0.6, 0.25), 1.0, 0.35), g, 24)
g = piece('Swarm_Plate')
child(cyl('Plate', 0.4, 0.36, 0.07, 0, steel, n=28), g)
torus('Plate_Ring', 0.3, 0.022, 0.075, glowm('PlateRing', PINK, 0.8), g)

#---STEP
# --- the two hives (amber and pink): hexagonal body, glowing rings, floating core, light beam ---
for name, col in (('Swarm_Hive_Amber', AMBER), ('Swarm_Hive_Pink', PINK)):
    g = piece(name)
    child(cyl('Hive_Body', 0.44, 0.36, 0.62, 0, mat(name + '_Body', tuple(c * 0.35 for c in col), None,
                                                       'flat', rough=0.5, metal=0.4), n=6), g)
    rg = glowm(name + '_Ring', col, 1.4)
    for z, s in ((0.16, 1.0), (0.38, 0.93), (0.58, 0.86)):
        torus('Hive_Ring', 0.42 * s, 0.025, z, rg, g, 6)
    bpy.ops.mesh.primitive_ico_sphere_add(radius=0.13, subdivisions=1, location=(0, 0, 0.8))
    c = child(bpy.context.object, g)
    c.name = 'Hive_Core'
    c.data.materials.append(rg)
    child(cyl('Hive_Beam', 0.2, 0.08, 2.2, 0.75, glowm(name + '_Beam', col, 1.0, 0.25), n=12), g)

#---STEP
# --- exit ring, door with glowing bars, star spot ---
g = piece('Swarm_Exit')
torus('Exit_Ring', 0.33, 0.045, 0.05, glowm('ExitRing', CYAN, 1.6), g, 40)
child(cyl('Exit_Disc', 0.3, 0.3, 0.005, 0.015, glowm('ExitDisc', CYAN, 1.0, 0.55), n=32), g)
child(cyl('Exit_Beam', 0.3, 0.3, 1.4, 0.02, glowm('ExitBeam', CYAN, 0.8, 0.2), n=20), g)
g = piece('Swarm_Door')
for s in (-1, 1):
    child(box('Door_Post', 0.12, 0.12, 0.8, (s * 0.44, 0, 0.4), postm), g)
bars = child(group('Door_Bars'), g)   # the game hides these when the door opens
barm = glowm('DoorBar', PINK, 2.0)
for z in (0.2, 0.4, 0.6):
    child(box('Door_Bar', 0.86, 0.035, 0.035, (0, 0, z), barm), bars)
g = piece('Swarm_Star')
bm = bmesh.new()
pts = [bm.verts.new((cos(-pi / 2 + i * pi / 5) * (0.14 if i % 2 else 0.34),
                     sin(-pi / 2 + i * pi / 5) * (0.14 if i % 2 else 0.34), 0.012)) for i in range(10)]
bm.faces.new(pts)
me = bpy.data.meshes.new('Star')
bm.to_mesh(me)
bm.free()
st = child(bpy.data.objects.new('Star', me), g)
bpy.context.collection.objects.link(st)
st.data.materials.append(glowm('StarAmber', AMBER, 1.0, 0.45))

#---STEP
# --- trees: green, burning, burnt stump ---
for name, lm in (('Swarm_Tree', leaf), ('Swarm_TreeBurning', burnt)):
    g = piece(name)
    child(cyl('Tree_Trunk', 0.07, 0.05, 0.3, 0, trunk, n=6), g)
    child(cyl('Tree_Cone', 0.3, 0.0, 0.45, 0.255, lm, n=7), g)
    child(cyl('Tree_Top', 0.22, 0.0, 0.38, 0.55, lm, n=7), g)
g = piece('Swarm_Stump')
child(cyl('Stump', 0.12, 0.08, 0.16, 0, char, n=6), g)

#---STEP
# --- terrace dressing: lantern on a stone post, bougainvillea bush, ablaq arch ---
g = piece('Swarm_LanternPost')
child(box('Post', 0.5, 0.5, 1.3, (0, 0, 0.4), block), g)
lp = child(group('Lantern', (0, 0, 1.35)), g)
child(cyl('Lantern_Glass', 0.13, 0.16, 0.38, -0.19, lampg, n=6), lp)
child(cyl('Lantern_Cap', 0.2, 0.0, 0.2, 0.19, brass, n=6), lp)
child(cyl('Lantern_Base', 0.18, 0.18, 0.06, -0.24, brass, n=6), lp)
g = piece('Swarm_Bougainvillea')
for k in range(5):
    ball('Bloom', 0.16 + random.random() * 0.08, (random.uniform(-0.3, 0.3), random.uniform(-0.3, 0.3),
         0.3 + random.random() * 0.25), pinkf if k % 2 else leaf2, g, seg=8)
g = piece('Swarm_AblaqArch')
g.location = (-3.5, 1.5, 0)            # the arch is 3 m wide: give it room beside the grid
sw = 3.0
for s in (-1, 1):
    child(box('Arch_Pier', 0.5, 0.5, 1.9, (s * sw / 2, 0, 0.7), block), g)
for k in range(9):                    # alternating black and white voussoirs: the Mamluk ablaq
    a = pi * k / 8
    v = child(box('Voussoir', 0.32, 0.5, 0.3, (cos(a) * sw / 2, 0, 1.65 + sin(a) * sw / 2), black if k % 2 else white), g)
    v.rotation_euler.y = -(a - pi / 2)

#---STEP
# --- the swarm robots: round body, dark visor, eyes, glowing band, antenna with a bulb ---
for name, col in (('Swarm_Bot_Amber', AMBER), ('Swarm_Bot_Cyan', CYAN), ('Swarm_Bot_Pink', PINK)):
    g = piece(name)
    bot = child(group('Bot', (0, 0, 0.42)), g)    # the game moves and turns this
    bodyM = glowm(name + '_Body', col, 0.16)
    bodyM.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.32
    ball('Bot_Body', 0.26, (0, 0, 0), bodyM, bot, (1, 1, 0.86), 28)
    ball('Bot_Visor', 0.2, (0, -0.16, 0.03), faceM, bot, (1, 0.55, 0.62), 24)
    for x in (-0.07, 0.07):
        ball('Bot_Eye', 0.036, (x, -0.245, 0.04), eyeM, bot, seg=10)
    torus('Bot_Band', 0.262, 0.018, -0.05, glowm(name + '_Band', col, 1.2), bot, 36)
    child(cyl('Bot_Antenna', 0.012, 0.012, 0.16, 0.21, faceM, n=6), bot)
    ball('Bot_Bulb', 0.05, (0, 0, 0.38), glowm(name + '_Bulb', tuple(c + (1 - c) * 0.45 for c in col), 2.0), bot, seg=12)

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

def bake_textures(size=256):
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
bpy.ops.wm.save_as_mainfile(filepath='/work/hama/swarm.blend')
bpy.ops.export_scene.gltf(filepath='/work/hama/swarm.glb', export_format='GLB',
                          export_image_format='JPEG', export_apply=True,
                          export_animations=False)
