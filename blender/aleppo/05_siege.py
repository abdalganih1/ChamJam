# ChamJam - Radaa Al-Zalam | Aleppo "Siege of Minds" devices
# seven defence devices, the energy core and the inventor, for both teams
import bpy, bmesh
from math import pi, sin, cos, asin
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
    if kind == 'brick':               # tileable ashlar: 1 m per repeat on metric UVs
        m['tile'] = 1
        t = nt.nodes.new('ShaderNodeTexBrick')
        t.inputs['Color1'].default_value = (*c1, 1)
        t.inputs['Color2'].default_value = (*c2, 1)
        t.inputs['Mortar'].default_value = (0.45, 0.38, 0.28, 1)
        t.inputs['Scale'].default_value = 1.0
        t.inputs['Mortar Size'].default_value = 0.008
        t.inputs['Brick Width'].default_value = uv[0]
        t.inputs['Row Height'].default_value = uv[1]
        nt.links.new(nt.nodes.new('ShaderNodeTexCoord').outputs['UV'], t.inputs['Vector'])
        nt.links.new(t.outputs['Color'], p.inputs['Base Color'])
        return m
    t = nt.nodes.new('ShaderNodeTexNoise' if kind == 'noise' else 'ShaderNodeTexWave')
    t.inputs['Scale'].default_value = scale
    r = nt.nodes.new('ShaderNodeValToRGB')
    r.color_ramp.elements[0].color = (*c1, 1)
    r.color_ramp.elements[1].color = (*c2, 1)
    if kind == 'stripe':              # hazard stripes: hard-edged diagonal bands
        t.bands_direction = 'DIAGONAL'
        r.color_ramp.interpolation = 'CONSTANT'
        r.color_ramp.elements[1].position = 0.5
    else:
        t.inputs['Detail'].default_value = 12
    nt.links.new(t.outputs['Fac'], r.inputs['Fac'])
    nt.links.new(r.outputs['Color'], p.inputs['Base Color'])
    return m

def glow(name, c, strength=2.2, alpha=1.0):
    m = mat(name, c, None, 'flat', rough=0.25)
    p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Emission Color'].default_value = (*c, 1)
    p.inputs['Emission Strength'].default_value = strength
    if alpha < 1:
        p.inputs['Alpha'].default_value = alpha
        m.blend_method = 'BLEND'
    return m

def team_mats(t):
    P = (dict(body=(0.58, 0.30, 0.04), body2=(0.75, 0.47, 0.10), accent=(0.04, 0.89, 0.75),
              dark=(0.02, 0.015, 0.01)),
         dict(body=(0.025, 0.022, 0.022), body2=(0.046, 0.037, 0.035), accent=(1.0, 0.04, 0.023),
              dark=(0.007, 0.005, 0.005)))[t]
    M = {'accent_rgb': P['accent']}
    M['body'] = mat(f'T{t}_Body', P['body'], tuple(c * 0.8 for c in P['body']), 'noise', 30,
                    0.38 if t == 0 else 0.5, 0.85 if t == 0 else 0.55)
    for k in ('body2', 'dark'):
        M[k] = mat(f'T{t}_{k}', P[k], None, 'flat', rough=0.4, metal=0.6)
    M['accent'] = glow(f'T{t}_Accent', P['accent'])
    M['glass'] = glow(f'T{t}_Glass', P['accent'], 0.6, 0.35)
    M['beam'] = glow(f'T{t}_Beam', P['accent'], 1.0, 0.07)
    M['warn'] = mat(f'T{t}_Warn', P['accent'], (0.03, 0.03, 0.03), 'stripe', 6, 0.5, 0.4)
    return M

copper = mat('Copper', (0.56, 0.14, 0.03), None, 'flat', rough=0.32, metal=0.9)
iron = mat('Iron', (0.11, 0.12, 0.14), None, 'flat', rough=0.4, metal=0.85)
stone = mat('Ashlar', (0.82, 0.70, 0.52), (0.70, 0.58, 0.42), 'brick', uv=(0.24, 0.12))
magred = mat('MagnetRed', (0.58, 0.03, 0.02), None, 'flat', rough=0.35, metal=0.5)
silver = mat('MagnetSilver', (0.69, 0.72, 0.76), None, 'flat', rough=0.2, metal=0.95)

def cube_uv(ob):                      # metric box-projected UVs so stones stay square
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.cube_project(cube_size=1.0, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    ob.data['keep_uv'] = 2

# the game is Y-up facing +Z; Blender is Z-up facing -Y
P = lambda x, y, z: (x, -z, y)

def node(name, parent, pos=(0, 0, 0), rot=(0, 0, 0)):
    e = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(e)
    e.parent, e.location = parent, P(*pos)
    e.rotation_euler = (rot[0], -rot[2], rot[1])
    return e

#---STEP
# --- one helper builds every primitive the devices need ---
def part(name, kind, dims, m, parent, pos=(0, 0, 0), rot=(0, 0, 0)):
    if kind in ('box', 'rbox'):       # (w, h, d [, bevel radius])
        bpy.ops.mesh.primitive_cube_add(size=1)
        o = bpy.context.object
        o.scale = (dims[0], dims[2], dims[1])
        bpy.ops.object.transform_apply(scale=True)
        if kind == 'rbox':
            b = o.modifiers.new('round', 'BEVEL')
            b.width, b.segments = dims[3], 3
    elif kind == 'cyl':               # (top radius, bottom radius, height, segments)
        bpy.ops.mesh.primitive_cone_add(radius1=dims[1], radius2=dims[0], depth=dims[2], vertices=dims[3])
    elif kind == 'sphere':
        bpy.ops.mesh.primitive_uv_sphere_add(radius=dims[0], segments=20, ring_count=12)
    elif kind == 'ico':
        bpy.ops.mesh.primitive_ico_sphere_add(radius=dims[0], subdivisions=dims[1])
    elif kind == 'disc':              # flat circle facing the camera (+Z in game)
        bpy.ops.mesh.primitive_circle_add(radius=dims[0], vertices=20, fill_type='NGON',
                                          rotation=(pi / 2, 0, 0))
        bpy.ops.object.transform_apply(rotation=True)
    elif kind in ('ring', 'arc', 'dome'):
        if kind == 'dome':            # upper hemisphere
            bpy.ops.mesh.primitive_uv_sphere_add(radius=dims[0], segments=20, ring_count=12)
        else:                         # torus in the game's XY plane
            bpy.ops.mesh.primitive_torus_add(major_radius=dims[0], minor_radius=dims[1],
                                             major_segments=32, minor_segments=8,
                                             rotation=(pi / 2, 0, 0))
            bpy.ops.object.transform_apply(rotation=True)
        o = bpy.context.object
        if kind != 'ring':            # cut away the half we don't need
            bm = bmesh.new()
            bm.from_mesh(o.data)
            sign = 1 if kind == 'arc' else -1
            bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z * sign > 1e-4], context='VERTS')
            bm.to_mesh(o.data)
            bm.free()
    elif kind == 'gear':              # (radius, teeth): star outline with a bore, 4 cm thick
        r, n = dims
        bm = bmesh.new()
        outer = []
        for i in range(n * 4):
            a = i / (n * 4) * 2 * pi
            rr = r if (i // 2) % 2 else r * 0.8
            outer.append(bm.verts.new((cos(a) * rr, sin(a) * rr, 0)))
        bm.faces.new(outer)
        geom = bmesh.ops.extrude_face_region(bm, geom=bm.faces[:])['geom']
        bmesh.ops.translate(bm, verts=[v for v in geom if isinstance(v, bmesh.types.BMVert)],
                            vec=(0, 0, 0.04))
        bmesh.ops.translate(bm, verts=bm.verts[:], vec=(0, 0, -0.02))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        me = bpy.data.meshes.new(name)
        bm.to_mesh(me)
        bm.free()
        o = bpy.data.objects.new(name, me)
        bpy.context.collection.objects.link(o)
        o.data.transform(((1, 0, 0, 0), (0, 0, 1, 0), (0, -1, 0, 0), (0, 0, 0, 1)))  # face +Z game
        bpy.context.view_layer.objects.active = o
        bpy.ops.mesh.primitive_cylinder_add(radius=r * 0.25, depth=0.2, rotation=(pi / 2, 0, 0))
        cut = bpy.context.object
        md = o.modifiers.new('bore', 'BOOLEAN')
        md.object = cut
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.modifier_apply(modifier='bore')
        bpy.data.objects.remove(cut)
    if kind != 'gear':
        o = bpy.context.object
    o.name = name
    o.data.materials.append(m)
    o.parent, o.location = parent, P(*pos)
    o.rotation_euler = (rot[0], -rot[2], rot[1])
    if kind in ('sphere', 'cyl', 'ring', 'arc', 'dome', 'ico'):
        for p in o.data.polygons:
            p.use_smooth = True
    return o

def tube(name, pts, r, m, parent):    # bent bar through game-space points
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions, cu.bevel_depth, cu.bevel_resolution = '3D', r, 2
    sp = cu.splines.new('NURBS')
    sp.points.add(len(pts) - 1)
    for p, q in zip(sp.points, pts):
        p.co = (*P(*q), 1)
    sp.use_endpoint_u = True
    o = bpy.data.objects.new(name, cu)
    bpy.context.collection.objects.link(o)
    o.data.materials.append(m)
    o.parent = parent
    return o

def pedestal(M, g, r=0.36, h=0.18):
    part('Pedestal', 'cyl', (r, r * 1.12, h, 8), M['dark'], g, (0, h / 2, 0))
    part('PedestalTop', 'cyl', (r * 0.92, r, 0.05, 8), M['body'], g, (0, h + 0.02, 0))

#---STEP
# --- tesla coil: copper windings, glass orb, glowing core, four leaning rods ---
def electric(M, g):
    pedestal(M, g)
    part('Column', 'cyl', (0.12, 0.16, 0.6, 12), M['body'], g, (0, 0.5, 0))
    for i in range(7):
        part('Winding', 'ring', (0.15, 0.022), copper, g, (0, 0.3 + i * 0.07, 0), (pi / 2, 0, 0))
    part('Collar', 'cyl', (0.2, 0.14, 0.06, 12), M['body2'], g, (0, 0.82, 0))
    part('Orb', 'sphere', (0.16,), M['glass'], g, (0, 1.0, 0))
    part('Core', 'ico', (0.07, 1), M['accent'], g, (0, 1.0, 0))
    for i in range(4):
        a = i * pi / 2
        part('Rod', 'cyl', (0.015, 0.015, 0.5, 6), M['body2'], g,
             (cos(a) * 0.24, 0.55, sin(a) * 0.24), (-sin(a) * 0.15, 0, cos(a) * 0.15))

# --- horseshoe magnet on a turning pivot with a field ring ---
def magnet(M, g):
    pedestal(M, g)
    piv = node('Pivot', g, (0, 0.32, 0))      # the game turns this
    part('PivotPost', 'cyl', (0.08, 0.1, 0.2, 10), M['body'], piv)
    mag = node('Magnet', piv, (0, 0.4, 0))
    part('Horseshoe', 'arc', (0.22, 0.085), magred, mag)
    for s in (-1, 1):
        part('Leg', 'cyl', (0.085, 0.085, 0.16, 12), magred, mag, (s * 0.22, 0.08, 0))
        part('Pole', 'cyl', (0.087, 0.087, 0.1, 12), silver, mag, (s * 0.22, 0.2, 0))
    part('Field', 'ring', (0.4, 0.012), M['accent'], mag, (0, 0.2, 0), (pi / 2, 0, 0))

# --- searchlight detector: dome head, glowing eye, faint light cone ---
def detect(M, g):
    pedestal(M, g, 0.3)
    part('Mast', 'cyl', (0.09, 0.12, 0.8, 8), M['body'], g, (0, 0.6, 0))
    head = node('Head', g, (0, 1.05, 0))      # the game sweeps this
    part('HeadDome', 'dome', (0.17,), M['body2'], head, (0, 0.05, 0))
    part('HeadRing', 'cyl', (0.17, 0.17, 0.08, 18), M['dark'], head)
    part('Eye', 'cyl', (0.07, 0.09, 0.12, 14), M['accent'], head, (0, 0, 0.17), (pi / 2, 0, 0))
    part('Beam', 'cyl', (0.0, 0.7, 2.6, 20), M['beam'], head, (0, -0.25, 1.4), (-pi / 2 - 0.25, 0, 0))

#---STEP
# --- stone wall block with iron bands, a gear and rivets ---
def wall(M, g):
    part('Block', 'box', (0.96, 0.9, 0.96), stone, g, (0, 0.45, 0))
    for y in (0.15, 0.78):
        part('Band', 'box', (1, 0.07, 1), M['body'], g, (0, y, 0))
    part('Gear', 'gear', (0.16, 10), M['body2'], g, (0, 0.46, 0.49))
    for i in range(4):
        part('Rivet', 'sphere', (0.025,), M['dark'], g, (-0.4 + i * 0.27, 0.78, 0.5))

# --- pressure trap: hexagonal hazard plate, spikes pop up through it ---
def trap(M, g):
    part('Plate', 'cyl', (0.4, 0.42, 0.04, 6), M['warn'], g, (0, 0.02, 0), (0, pi / 6, 0))
    sp = node('Spikes', g)                   # hidden by the game until triggered
    for i in range(7):
        a, r = i / 7 * 2 * pi, (0.22 if i else 0)
        part('Spike', 'cyl', (0.0, 0.04, 0.35, 6), iron, sp, (cos(a) * r, 0.17, sin(a) * r))

# --- steam generator: boiler, hoops, sight glass, flywheel, chimney, pipes ---
def gen(M, g):
    part('Base', 'rbox', (0.9, 0.14, 0.7, 0.03), M['dark'], g, (0, 0.07, 0))
    part('Boiler', 'cyl', (0.24, 0.24, 0.62, 20), M['body'], g, (-0.08, 0.42, 0), (0, 0, pi / 2))
    for x in (-0.32, 0.16):
        part('Hoop', 'ring', (0.245, 0.02), M['body2'], g, (x, 0.42, 0), (0, pi / 2, 0))
    part('SightGlass', 'disc', (0.11,), M['accent'], g, (-0.08, 0.42, 0.245))
    part('Flywheel', 'gear', (0.2, 12), copper, g, (0.34, 0.42, 0), (0, pi / 2, 0))
    part('Chimney', 'cyl', (0.05, 0.06, 0.4, 10), M['dark'], g, (-0.25, 0.78, -0.1))
    for i in range(3):
        part('Pipe', 'cyl', (0.025, 0.025, 0.5, 6), copper, g, (-0.2 + i * 0.12, 0.3, -0.3), (pi / 2, 0, 0))

# --- portcullis gate: stone posts, lintel, iron bars with points, winch gear, lamp ---
def gate(M, g):
    for s in (-1, 1):
        part('Post', 'box', (0.2, 1.05, 0.3), stone, g, (s * 0.44, 0.52, 0))
        part('PostCap', 'box', (0.26, 0.08, 0.36), M['body'], g, (s * 0.44, 1.07, 0))
    part('Lintel', 'box', (1.08, 0.12, 0.22), M['body'], g, (0, 1.06, 0))
    bars = node('Bars', g)                   # the game lifts this
    for i in range(6):
        x = -0.3 + i * 0.12
        part('Bar', 'cyl', (0.022, 0.022, 0.95, 6), M['body2'], bars, (x, 0.5, 0))
        part('BarPoint', 'cyl', (0.035, 0.0, 0.08, 6), M['body2'], bars, (x, 0.0, 0))
    for y in (0.3, 0.7):
        part('CrossBar', 'box', (0.7, 0.04, 0.04), M['dark'], bars, (0, y, 0))
    part('Winch', 'gear', (0.2, 12), M['body2'], g, (0.56, 0.8, 0.14))
    part('Lamp', 'sphere', (0.05,), M['accent'], g, (-0.44, 1.17, 0))

#---STEP
# --- energy core: bronze cage of curved bars around a glowing orb ---
def core(M, g):
    part('CoreBase', 'cyl', (0.62, 0.7, 0.14, 16), M['dark'], g, (0, 0.07, 0))
    part('CoreDeck', 'cyl', (0.55, 0.6, 0.1, 16), M['body'], g, (0, 0.19, 0))
    part('CoreRing', 'ring', (0.5, 0.03), M['accent'], g, (0, 0.25, 0), (pi / 2, 0, 0))
    for i in range(12):
        a = i / 12 * 2 * pi
        pts = []
        for k in range(13):
            t = k / 12 * pi / 2
            r, y = 0.5 * cos(t * 0.95), 0.25 + sin(t) * 0.78
            pts.append((cos(a) * r, y, sin(a) * r))
        tube('CageBar', pts, 0.022, M['body'], g)
    for y in (0.55, 0.85):
        r = 0.5 * cos(asin((y - 0.25) / 0.78) * 0.95)
        part('CageHoop', 'ring', (r, 0.02), M['body2'], g, (0, y, 0), (pi / 2, 0, 0))
    part('CageKnob', 'sphere', (0.12,), M['body2'], g, (0, 1.04, 0))
    part('CageSpire', 'cyl', (0.0, 0.05, 0.26, 8), M['body'], g, (0, 1.24, 0))
    part('Orb', 'sphere', (0.24,), glow('OrbT' + str(len(bpy.data.materials)), M['accent_rgb'], 3, 0.92), g, (0, 0.62, 0))
    part('OrbInner', 'ico', (0.14, 0), glow('OrbIn' + str(len(bpy.data.materials)), (1, 1, 1), 4), g, (0, 0.62, 0))
    part('Swirl', 'ring', (0.32, 0.012), M['accent'], g, (0, 0.62, 0))
    for i in range(4):
        a = i * pi / 2 + 0.4
        part('FeedPipe', 'cyl', (0.05, 0.05, 0.5, 8), copper, g,
             (cos(a) * 0.75, 0.1, sin(a) * 0.75), (0, -a, pi / 2))
    lt = bpy.data.lights.new('CoreLight', 'POINT')
    lt.color, lt.energy = M['accent_rgb'], 60
    lo = bpy.data.objects.new('CoreLight', lt)
    bpy.context.collection.objects.link(lo)
    lo.parent, lo.location = g, P(0, 0.7, 0)

#---STEP
# --- the inventor: mustard hooded coat, turquoise scarf, copper backpack, tablet ---
def inventor(g):
    must = mat('Mustard', (0.66, 0.35, 0.02), (0.58, 0.30, 0.02), 'noise', 40, 0.85)
    must2 = mat('Mustard2', (0.48, 0.24, 0.01), None, 'flat', rough=0.9)
    scarf = mat('Scarf', (0.01, 0.45, 0.43), None, 'flat', rough=0.7)
    gemb = mat('GoldEmb', (0.77, 0.43, 0.07), None, 'flat', rough=0.3, metal=0.8)
    leather = mat('Leather', (0.10, 0.04, 0.014), None, 'flat', rough=0.75)
    pants = mat('Pants', (0.04, 0.04, 0.06), None, 'flat', rough=0.9)
    skin = mat('Skin', (0.53, 0.25, 0.13), None, 'flat', rough=0.7)
    cyan = glow('Gauge', (0.2, 0.89, 0.75), 1.8)
    hips = node('Hips', g, (0, 0.5, 0))
    for s, n in ((-1, 'LegL'), (1, 'LegR')):
        lg = node(n, hips, (s * 0.08, 0, 0))
        part('Thigh', 'cyl', (0.055, 0.055, 0.33, 10), pants, lg, (0, -0.17, 0))
        part('Boot', 'rbox', (0.12, 0.12, 0.2, 0.04), leather, lg, (0, -0.38, 0.03))
    torso = node('Torso', hips, (0, 0.02, 0))
    part('Coat', 'cyl', (0.15, 0.2, 0.42, 14), must, torso, (0, 0.2, 0))
    part('CoatHem', 'cyl', (0.2, 0.24, 0.16, 14), must2, torso, (0, -0.02, 0))
    pack = node('Pack', torso, (0, 0.26, -0.18))
    part('PackBox', 'rbox', (0.26, 0.3, 0.14, 0.04), copper, pack)
    for s in (-1, 1):
        part('Tank', 'cyl', (0.045, 0.045, 0.3, 10), copper, pack, (s * 0.15, 0, 0))
        part('GaugeLight', 'cyl', (0.04, 0.04, 0.02, 14), cyan, pack, (s * 0.06, 0.06, -0.075), (pi / 2, 0, 0))
    part('PackGear', 'gear', (0.07, 8), gemb, pack, (0, -0.08, -0.08))
    part('ScarfWrap', 'ring', (0.13, 0.045), scarf, torso, (0, 0.42, 0), (pi / 2, 0, 0))
    tail = node('ScarfTail', torso, (0.06, 0.42, -0.1), (0.6, 0, 0))
    part('ScarfEnd', 'box', (0.09, 0.42, 0.01), scarf, tail, (0, -0.21, 0))
    head = node('Head', torso, (0, 0.55, 0))
    part('Face', 'sphere', (0.12,), skin, head, (0, 0, 0.01))
    part('Hood', 'dome', (0.16,), must, head, (0, 0.02, -0.02), (-0.35, 0, 0))
    part('HoodTip', 'cyl', (0.0, 0.08, 0.16, 10), must, head, (0, 0.06, -0.17), (-1.9, 0, 0))
    for s in (-1, 1):
        part('Goggle', 'cyl', (0.04, 0.04, 0.04, 12), copper, head, (s * 0.05, 0.07, 0.1), (pi / 2 - 0.3, 0, 0))
        part('Lens', 'disc', (0.03,), cyan, head, (s * 0.05, 0.075, 0.122), (-0.3, 0, 0))
    for s, n in ((-1, 'L'), (1, 'R')):
        sh = node('Arm' + n, torso, (s * 0.2, 0.38, 0), (-0.9, 0, 0.2) if s < 0 else (0, 0, -0.15))
        part('UpperArm', 'cyl', (0.05, 0.05, 0.3, 10), must, sh, (0, -0.14, 0))
        fore = node('Fore' + n, sh, (0, -0.27, 0), (-1.2, 0, 0) if s < 0 else (-0.2, 0, 0))
        part('Forearm', 'cyl', (0.045, 0.045, 0.23, 10), must2, fore, (0, -0.08, 0))
        part('Hand', 'sphere', (0.045,), skin, fore, (0, -0.18, 0))
    tab = node('Tablet', bpy.data.objects['ForeL'], (0.08, -0.2, 0.1), (-0.9, 0.4, 0))
    part('TabletFrame', 'rbox', (0.26, 0.18, 0.02, 0.01), iron, tab)
    part('TabletScreen', 'box', (0.23, 0.15, 0.002), glow('Screen', (0.2, 0.89, 0.75), 2.4), tab, (0, 0, 0.012))

#---STEP
# --- line up every device for both teams, then the core and the inventor ---
for t in (0, 1):
    M = team_mats(t)
    for k, fn in enumerate((electric, magnet, detect, wall, trap, gen, gate)):
        g = bpy.data.objects.new(f'Device_{fn.__name__}_T{t}', None)
        bpy.context.collection.objects.link(g)
        g.location = (k * 1.5, t * 2.2, 0)
        fn(M, g)
    g = bpy.data.objects.new(f'Core_T{t}', None)
    bpy.context.collection.objects.link(g)
    g.location = (11, t * 2.2, 0)
    core(M, g)
g = bpy.data.objects.new('Inventor', None)
bpy.context.collection.objects.link(g)
g.location = (-1.6, 1.1, 0)
g.scale = (1.6, 1.6, 1.6)
inventor(g)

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

def bake_textures(size=512):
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
        for md in list(ob.modifiers):
            bpy.ops.object.modifier_apply(modifier=md.name)
        if m.get('tile'):                 # tiled stone: metric UVs, no bake
            cube_uv(ob)
            ob.select_set(False)
            continue
        if not m.get('bake'):
            ob.select_set(False)
            continue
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
bpy.ops.wm.save_as_mainfile(filepath='/work/aleppo/siege.blend')
bpy.ops.export_scene.gltf(filepath='/work/aleppo/siege.glb', export_format='GLB',
                          export_image_format='JPEG', export_apply=True,
                          export_animations=False, export_lights=True)
