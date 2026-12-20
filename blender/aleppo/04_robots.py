# ChamJam - Radaa Al-Zalam | Aleppo "Siege of Minds" robots
# five robot classes (shield, speed, engineer, scout, disruptor) for both armies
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

def team_mats(t):
    P = (dict(body=(0.58, 0.30, 0.04), body2=(0.75, 0.47, 0.10), panel=(0.01, 0.16, 0.17),
              accent=(0.04, 0.89, 0.75), dark=(0.02, 0.015, 0.01)),
         dict(body=(0.025, 0.022, 0.022), body2=(0.046, 0.037, 0.035), panel=(0.10, 0.008, 0.008),
              accent=(1.0, 0.04, 0.023), dark=(0.007, 0.005, 0.005)))[t]
    M = {}
    M['body'] = mat(f'T{t}_Body', P['body'], tuple(c * 0.8 for c in P['body']), 'noise', 30,
                    0.38 if t == 0 else 0.5, 0.85 if t == 0 else 0.55)
    for k in ('body2', 'panel', 'dark'):
        M[k] = mat(f'T{t}_{k}', P[k], None, 'flat', rough=0.4, metal=0.6)
    M['accent'] = mat(f'T{t}_Accent', P['accent'], None, 'flat', rough=0.3)
    pb = M['accent'].node_tree.nodes['Principled BSDF']
    pb.inputs['Emission Color'].default_value = (*P['accent'], 1)
    pb.inputs['Emission Strength'].default_value = 2.2
    M['face'] = mat(f'T{t}_FaceScreen', (0.02, 0.02, 0.03), None, 'flat', rough=0.2)  # game draws the face
    return M

gold = mat('Gold', (0.77, 0.43, 0.07), None, 'flat', rough=0.25, metal=0.95)
copper = mat('Copper', (0.56, 0.14, 0.03), None, 'flat', rough=0.32, metal=0.9)
ironm = mat('Iron', (0.11, 0.12, 0.14), None, 'flat', rough=0.4, metal=0.85)

# the game is Y-up with the robot facing +Z; Blender is Z-up facing -Y
P = lambda x, y, z: (x, -z, y)

def node(name, parent, pos=(0, 0, 0), rot=(0, 0, 0)):
    e = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(e)
    e.parent, e.location = parent, P(*pos)
    e.rotation_euler = (rot[0], -rot[2], rot[1])
    return e

def part(name, kind, dims, m, parent, pos=(0, 0, 0), rot=(0, 0, 0)):
    if kind == 'rbox':               # rounded box (w, h, d, radius) = cube + Bevel
        w, h, d, r = dims
        bpy.ops.mesh.primitive_cube_add(size=1)
        o = bpy.context.object
        o.scale = (w, d, h)
        bpy.ops.object.transform_apply(scale=True)
        b = o.modifiers.new('round', 'BEVEL')
        b.width, b.segments = r, 3
    elif kind == 'box':
        bpy.ops.mesh.primitive_cube_add(size=1)
        o = bpy.context.object
        o.scale = (dims[0], dims[2], dims[1])
        bpy.ops.object.transform_apply(scale=True)
    elif kind == 'cyl':              # (top radius, bottom radius, height, segments)
        bpy.ops.mesh.primitive_cone_add(radius1=dims[1], radius2=dims[0], depth=dims[2], vertices=dims[3])
        o = bpy.context.object
    elif kind == 'sphere':
        bpy.ops.mesh.primitive_uv_sphere_add(radius=dims[0], segments=16, ring_count=10)
        o = bpy.context.object
    elif kind in ('torus_v', 'torus_f'):   # vertical axis / facing forward
        bpy.ops.mesh.primitive_torus_add(major_radius=dims[0], minor_radius=dims[1],
                                         major_segments=32, minor_segments=8)
        o = bpy.context.object
        if kind == 'torus_f':
            o.rotation_euler.x = pi / 2
            bpy.ops.object.transform_apply(rotation=True)
    elif kind == 'plane':
        bpy.ops.mesh.primitive_plane_add(size=1, rotation=(pi / 2, 0, 0))
        o = bpy.context.object
        o.scale = (dims[0], dims[1], 1)
        bpy.ops.object.transform_apply(rotation=True, scale=True)
    o.name = name
    o.data.materials.append(m)
    o.parent, o.location = parent, P(*pos)
    o.rotation_euler = (rot[0], -rot[2], rot[1])
    if kind in ('sphere', 'cyl', 'torus_v', 'torus_f'):
        for p in o.data.polygons:
            p.use_smooth = True
    return o

def leg(M, parent, name, pos, ln=0.22, w=0.07):
    g = node(name, parent, pos)       # hip pivot: the game swings this
    part('Leg_Shin', 'cyl', (w * 0.7, w * 0.8, ln, 8), M['dark'], g, (0, -ln / 2, 0))
    part('Leg_Foot', 'rbox', (w * 2, w * 0.9, w * 2.6, 0.02), M['body'], g, (0, -ln, w * 0.3))
    part('Leg_Hip', 'sphere', (w * 0.95,), M['body2'], g)
    return g

def face(M, head, w, h, z, y=0.0):
    part('Face', 'plane', (w, h), M['face'], head, (0, y, z))

#---STEP
# --- shield bearer: heavy rounded torso, golden round shield with rings and rivets ---
def shield_bot(M, root):
    b = node('Body', root)
    part('Torso', 'rbox', (0.46, 0.4, 0.36, 0.09), M['body'], b, (0, 0.5, 0))
    part('ChestPanel', 'rbox', (0.36, 0.14, 0.3, 0.05), M['panel'], b, (0, 0.5, 0.1))
    hd = node('Head', b, (0, 0.8, 0.02))
    part('HeadShell', 'rbox', (0.34, 0.24, 0.28, 0.08), M['body2'], hd)
    face(M, hd, 0.24, 0.13, 0.142)
    part('Antenna', 'cyl', (0.015, 0.015, 0.12, 6), M['dark'], hd, (0.1, 0.17, 0))
    part('AntennaTip', 'sphere', (0.03,), M['accent'], hd, (0.1, 0.24, 0))
    for s in (-1, 1):
        part('Shoulder', 'sphere', (0.1,), M['body2'], b, (s * 0.29, 0.62, 0))
    sh = node('Shield', b, (-0.33, 0.52, 0.2), (0, -0.5, 0))
    part('ShieldDisc', 'cyl', (0.3, 0.3, 0.05, 32), gold, sh, rot=(pi / 2, 0, 0))
    for k, r in enumerate((0.27, 0.19, 0.11)):
        part('ShieldRing', 'torus_f', (r, 0.016), M['accent'] if k == 1 else M['body2'], sh, (0, 0, 0.03))
    part('ShieldBoss', 'sphere', (0.06,), M['body2'], sh, (0, 0, 0.04))
    for k in range(10):
        a = k / 10 * 2 * pi
        part('Rivet', 'sphere', (0.014,), M['dark'], sh, (cos(a) * 0.23, sin(a) * 0.23, 0.03))
    part('Arm', 'cyl', (0.05, 0.05, 0.25, 8), M['dark'], b, (0.32, 0.42, 0.05), (0.4, 0, 0))
    for s, n in ((-1, 'Leg_L'), (1, 'Leg_R')):
        leg(M, root, n, (s * 0.13, 0.3, 0), 0.25, 0.085)

#---STEP
# --- speed runner: egg body, tail fin, twin thrusters, long two-part legs ---
def speed_bot(M, root):
    b = node('Body', root)
    o = part('Torso', 'sphere', (0.15,), M['body'], b, (0, 0.55, 0))
    o.scale = (1, 1.25, 0.85)
    hd = node('Head', b, (0, 0.72, 0.1))
    part('HeadShell', 'rbox', (0.2, 0.14, 0.18, 0.06), M['body2'], hd)
    face(M, hd, 0.16, 0.08, 0.092)
    part('Fin', 'box', (0.02, 0.16, 0.16), M['panel'], b, (0, 0.66, -0.17), (-0.5, 0, 0))
    for s in (-1, 1):
        part('Thruster', 'cyl', (0.04, 0.055, 0.14, 10), M['dark'], b, (s * 0.09, 0.52, -0.17), (pi / 2, 0, 0))
        part('ThrusterGlow', 'sphere', (0.035,), M['accent'], b, (s * 0.09, 0.52, -0.25))
    for s, n in ((-1, 'Leg_L'), (1, 'Leg_R')):
        l = node(n, root, (s * 0.08, 0.45, 0))
        part('Thigh', 'cyl', (0.025, 0.03, 0.22, 6), M['body2'], l, (0, -0.1, 0.04), (-0.35, 0, 0))
        part('Shin', 'cyl', (0.02, 0.025, 0.24, 6), M['dark'], l, (0, -0.3, 0))
        part('Foot', 'box', (0.06, 0.03, 0.12), M['body'], l, (0, -0.42, 0.03))

#---STEP
# --- engineer: copper backpack with gauges, wrench arm ---
def engineer_bot(M, root):
    b = node('Body', root)
    part('Torso', 'rbox', (0.34, 0.32, 0.28, 0.07), M['body'], b, (0, 0.45, 0))
    part('ChestLight', 'rbox', (0.26, 0.08, 0.05, 0.02), M['accent'], b, (0, 0.4, 0.14))
    part('Backpack', 'rbox', (0.26, 0.28, 0.16, 0.04), copper, b, (0, 0.5, -0.2))
    for s in (-1, 1):
        part('Gauge', 'cyl', (0.045, 0.045, 0.02, 14), M['body2'], b, (s * 0.07, 0.58, -0.29), (pi / 2, 0, 0))
    hd = node('Head', b, (0, 0.7, 0.02))
    o = part('HeadShell', 'sphere', (0.14,), M['body2'], hd)
    o.scale = (1.1, 1, 0.9)
    face(M, hd, 0.18, 0.09, 0.13, -0.01)
    part('Lamp', 'cyl', (0.05, 0.05, 0.05, 10), M['accent'], hd, (0, 0.12, 0.05), (0.5, 0, 0))
    arm = node('Arm', b, (0.22, 0.5, 0.04))
    part('ArmRod', 'cyl', (0.03, 0.03, 0.22, 8), M['dark'], arm, (0, -0.1, 0.06), (-0.6, 0, 0))
    wr = node('Wrench', arm, (0, -0.18, 0.16))
    part('WrenchHandle', 'box', (0.03, 0.16, 0.02), ironm, wr)
    part('WrenchJaw', 'torus_f', (0.04, 0.014), ironm, wr, (0, 0.09, 0))
    for s, n in ((-1, 'Leg_L'), (1, 'Leg_R')):
        leg(M, root, n, (s * 0.1, 0.28, 0), 0.2, 0.07)

#---STEP
# --- scout: low four-wheeled chassis, antenna with a glowing tip ---
def scout_bot(M, root):
    b = node('Body', root)
    part('Chassis', 'rbox', (0.36, 0.16, 0.4, 0.07), M['body'], b, (0, 0.2, 0))
    part('Deck', 'rbox', (0.28, 0.05, 0.3, 0.02), M['panel'], b, (0, 0.29, 0))
    hd = node('Head', b, (0, 0.4, 0.05))
    part('HeadShell', 'rbox', (0.26, 0.2, 0.2, 0.07), M['body2'], hd)
    face(M, hd, 0.2, 0.1, 0.102)
    part('Antenna', 'cyl', (0.008, 0.008, 0.2, 4), M['dark'], hd, (-0.08, 0.18, -0.02))
    part('AntennaTip', 'sphere', (0.025,), M['accent'], hd, (-0.08, 0.29, -0.02))
    for k, (x, z) in enumerate(((-0.2, 0.13), (0.2, 0.13), (-0.2, -0.13), (0.2, -0.13))):
        w = node(f'Wheel_{k}', b, (x, 0.09, z))       # the game spins these
        part('Tyre', 'cyl', (0.09, 0.09, 0.06, 14), M['dark'], w, rot=(0, 0, pi / 2))
        part('Hub', 'cyl', (0.045, 0.045, 0.07, 8), M['body2'], w, rot=(0, 0, pi / 2))

#---STEP
# --- disruptor: drum body, glowing waist ring, Tesla coil with orb on the back ---
def disruptor_bot(M, root):
    b = node('Body', root)
    part('Torso', 'cyl', (0.17, 0.21, 0.36, 14), M['body'], b, (0, 0.46, 0))
    part('Ring', 'torus_v', (0.22, 0.025), M['accent'], b, (0, 0.42, 0))
    hd = node('Head', b, (0, 0.72, 0.04))
    part('HeadShell', 'rbox', (0.26, 0.17, 0.2, 0.07), M['body2'], hd)
    face(M, hd, 0.2, 0.1, 0.102)
    coil = node('Coil', b, (0, 0.55, -0.2))
    part('CoilCore', 'cyl', (0.05, 0.07, 0.3, 10), M['dark'], coil, (0, 0.1, 0))
    for k in range(4):
        part('CoilTurn', 'torus_v', (0.07, 0.014), copper, coil, (0, k * 0.07, 0))
    part('Orb', 'sphere', (0.07,), M['accent'], coil, (0, 0.33, 0))
    for s, n in ((-1, 'Leg_L'), (1, 'Leg_R')):
        leg(M, root, n, (s * 0.11, 0.28, 0), 0.2, 0.075)

#---STEP
# --- build all five classes for both armies, team ring on the ground, scale 1.45 like the game ---
for t in (0, 1):
    M = team_mats(t)
    for k, (cls, fn) in enumerate((('shield', shield_bot), ('speed', speed_bot), ('engineer', engineer_bot),
                                   ('scout', scout_bot), ('disruptor', disruptor_bot))):
        root = bpy.data.objects.new(f'Robot_{cls}_T{t}', None)
        bpy.context.collection.objects.link(root)
        root.location = (k * 1.4, t * 1.6, 0)
        root.scale = (1.45, 1.45, 1.45)
        fn(M, root)
        bpy.ops.mesh.primitive_circle_add(radius=0.34, vertices=32, fill_type='NOTHING')
        r = bpy.context.object
        r.name = 'TeamRing'
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.mesh.extrude_region_shrink_fatten(TRANSFORM_OT_shrink_fatten={'value': 0.04})
        bpy.ops.object.mode_set(mode='OBJECT')
        r.data.materials.append(M['accent'])
        r.parent, r.location = root, (0, 0, 0.02)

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
bpy.ops.wm.save_as_mainfile(filepath='/work/aleppo/robots.blend')
bpy.ops.export_scene.gltf(filepath='/work/aleppo/robots.glb', export_format='GLB',
                          export_image_format='JPEG', export_apply=True,
                          export_animations=False)
