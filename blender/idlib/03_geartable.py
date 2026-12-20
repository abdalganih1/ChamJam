# ChamJam - Radaa Al-Zalam | Idlib olive press: the gear table parts
# gear set (8..40 teeth, one module), engine with flywheel, bearing, malaxer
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

brass = mat('Brass', (0.69, 0.49, 0.15), None, 'flat', rough=0.36, metal=0.85)
copper = mat('Copper', (0.63, 0.32, 0.16), None, 'flat', rough=0.4, metal=0.85)
steel = mat('Steel', (0.72, 0.74, 0.76), None, 'flat', rough=0.28, metal=0.9)
castred = mat('CastRed', (0.25, 0.08, 0.05), (0.40, 0.15, 0.09), 'noise', 20, 0.6, 0.5)
iron = mat('Iron', (0.10, 0.09, 0.08), (0.20, 0.18, 0.16), 'noise', 30, 0.5, 0.8)
paste = mat('OlivePaste', (0.24, 0.28, 0.08), (0.33, 0.38, 0.12), 'noise', 40, 0.5)
U = 0.085                     # metres per board unit (same as the game)

#---STEP
# --- one gear = a filled 2D curve: tooth outline + bore + lightening holes ---
def gear(T, x=0.0, m=brass):
    rp = T / 4 * U            # pitch radius, module = 2*rp/T
    mod = 2 * rp / T
    ro, rr = rp + mod, rp - 1.25 * mod
    p = 2 * pi / T
    cu = bpy.data.curves.new(f'Gear_T{T:02d}', 'CURVE')
    cu.dimensions = '2D'
    cu.fill_mode = 'BOTH'
    def loop(pts):
        s = cu.splines.new('POLY')
        s.points.add(len(pts) - 1)
        for pt, (px, py) in zip(s.points, pts):
            pt.co = (px, py, 0, 1)
        s.use_cyclic_u = True
    out = []
    for k in range(T):
        a = k * p
        for r, d in ((rr, -0.5), (rr, -0.29), (ro, -0.12), (ro, 0.12), (rr, 0.29)):
            out.append((r * cos(a + d * p), r * sin(a + d * p)))
    loop(out)
    circle = lambda cx, cy, r: [(cx + r * cos(t * pi / 12), cy + r * sin(t * pi / 12)) for t in range(24)]
    loop(circle(0, 0, rr * 0.1))
    n = 6 if T >= 40 else 5 if T >= 24 else 4 if T >= 16 else 3 if T >= 12 else 0
    for i in range(n):
        a = i * 2 * pi / n + 0.3
        loop(circle(cos(a) * rr * 0.55, sin(a) * rr * 0.55, (rr - rp * 0.18) * 0.32))
    th = U * 0.5
    cu.extrude = th / 2
    cu.bevel_depth = min(th * 0.15, rp * 0.03)
    cu.bevel_resolution = 1
    ob = bpy.data.objects.new(cu.name, cu)
    bpy.context.collection.objects.link(ob)
    cu.materials.append(m)
    ob.location = (x, 0, 0.6)
    ob.rotation_euler.x = pi / 2      # stand up: shaft along -Y (= +Z in the game)
    return ob

x = 0.0
for T in (8, 12, 16, 20, 24, 30, 32, 40):
    r = T / 4 * U
    x += r + 0.08
    gear(T, x, copper if T in (12, 30) else brass)
    x += r + 0.08

#---STEP
# --- engine: finned cast-iron drum + spoked flywheel ---
eng = bpy.data.objects.new('Engine', None)
bpy.context.collection.objects.link(eng)
eng.location = (-0.6, 0, 0.6)
eng.rotation_euler.x = pi / 2
def part(op, name, m, parent, **kw):
    op(**kw)
    ob = bpy.context.object
    ob.name = name
    ob.data.materials.append(m)
    ob.parent = parent
    return ob
part(bpy.ops.mesh.primitive_cylinder_add, 'Engine_Drum', castred, eng,
     radius=U * 1.9, depth=U, vertices=48, location=(0, 0, U / 2))
for i in range(12):
    a = i * pi / 6
    f = part(bpy.ops.mesh.primitive_cube_add, 'Engine_Fin', castred, eng, size=1,
             location=(cos(a) * U * 2.0, sin(a) * U * 2.0, U / 2), rotation=(0, 0, a))
    f.scale = (U * 0.5, U * 0.12, U * 0.9)
fw = bpy.data.objects.new('Engine_Flywheel', None)   # the game spins this
bpy.context.collection.objects.link(fw)
fw.parent = eng
fw.location.z = U * 1.2
part(bpy.ops.mesh.primitive_torus_add, 'Flywheel_Rim', iron, fw,
     major_radius=U * 1.55, minor_radius=U * 0.16, major_segments=48, minor_segments=10)
for i in range(3):
    s = part(bpy.ops.mesh.primitive_cube_add, 'Flywheel_Spoke', iron, fw, size=1,
             rotation=(0, 0, i * pi / 3))
    s.scale = (U * 3.0, U * 0.14, U * 0.12)
part(bpy.ops.mesh.primitive_cylinder_add, 'Engine_Shaft', steel, eng,
     radius=U * 0.22, depth=U * 3.6, vertices=16, location=(0, 0, U * 1.8))

#---STEP
# --- bearing boss with 4 bolts (one per axle on the back plate) ---
brg = bpy.data.objects.new('Bearing', None)
bpy.context.collection.objects.link(brg)
brg.location = (-0.6, 0, 0.12)
part(bpy.ops.mesh.primitive_cone_add, 'Bearing_Boss', iron, brg,
     radius1=U * 0.95, radius2=U * 0.85, depth=U * 0.4, vertices=32, location=(0, 0, U * 0.2))
for i in range(4):
    a = i * pi / 2 + 0.78
    part(bpy.ops.mesh.primitive_cylinder_add, 'Bearing_Bolt', steel, brg, radius=U * 0.12,
         depth=U * 0.14, vertices=6, location=(cos(a) * U * 0.65, sin(a) * U * 0.65, U * 0.45))

#---STEP
# --- malaxer: stainless half-pipe (Screw of an arc), paste, paddles on a shaft ---
R1, L = U * 2.3, U * 7
mal = bpy.data.objects.new('Malaxer', None)
bpy.context.collection.objects.link(mal)
mal.location = (0.2, -1.0, 0.4)
bpy.ops.mesh.primitive_circle_add(radius=R1, vertices=48)
tr = bpy.context.object
tr.name = 'Malaxer_Trough'
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='DESELECT')
bpy.ops.object.mode_set(mode='OBJECT')
for v in tr.data.vertices:
    v.select = v.co.y > 0.001          # keep the lower half only
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.delete(type='VERT')
bpy.ops.object.mode_set(mode='OBJECT')
tr.rotation_euler.x = pi / 2
tr.parent = mal
scr = tr.modifiers.new('length', 'SCREW')      # sweep the arc along the trough
scr.angle, scr.screw_offset, scr.steps, scr.render_steps = 0, -L, 1, 1
scr.axis = 'Z'
sol = tr.modifiers.new('wall', 'SOLIDIFY')     # give the sheet a wall thickness
sol.thickness = U * 0.14
tr.data.materials.append(steel)
for ez in (0, L):
    bpy.ops.mesh.primitive_circle_add(radius=R1 + U * 0.14, vertices=48, fill_type='NGON',
                                      location=(0, ez, 0), rotation=(pi / 2, 0, 0))
    cap = bpy.context.object
    cap.name = 'Malaxer_Cap'
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.bisect(plane_co=(0, ez, 0), plane_no=(0, 0, 1), clear_outer=True)
    bpy.ops.object.mode_set(mode='OBJECT')
    cap.data.materials.append(steel)
    cap.parent = mal
part(bpy.ops.mesh.primitive_cube_add, 'Malaxer_Paste', paste, mal, size=1,
     location=(0, L / 2, -R1 * 0.25)).scale = (R1 * 1.86, L - U * 0.1, U * 0.08)
pad = bpy.data.objects.new('Malaxer_Paddles', None)   # the game spins this
bpy.context.collection.objects.link(pad)
pad.parent = mal
part(bpy.ops.mesh.primitive_cylinder_add, 'Paddle_Shaft', steel, pad, radius=U * 0.2,
     depth=L + U * 0.6, vertices=16, location=(0, L / 2, 0), rotation=(pi / 2, 0, 0))
for i in range(5):
    b = part(bpy.ops.mesh.primitive_cube_add, 'Paddle_Blade', steel, pad, size=1,
             location=(0, U * 0.6 + i * (L - U * 1.2) / 4, 0), rotation=(0, i * pi / 5, 0))
    b.scale = (R1 * 1.6, U * 0.1, U * 0.32)

#---STEP
# --- test drive: the 12-tooth gear drives the 24: speed ratio 12/24 = 1/2 ---
sc = bpy.context.scene
sc.frame_end = 240
g12, g24 = bpy.data.objects['Gear_T12'], bpy.data.objects['Gear_T24']
g12.location = (0.0, -0.5, 1.4)
g24.location = (g12.location.x + (12 + 24) / 4 * U, -0.5, 1.4)
g12.rotation_mode = g24.rotation_mode = 'XZY'
g12.keyframe_insert('rotation_euler', index=1, frame=1)
g12.rotation_euler.y = 4 * pi
g12.keyframe_insert('rotation_euler', index=1, frame=241)
for k in g12.animation_data.action.fcurves[0].keyframe_points:
    k.interpolation = 'LINEAR'
d = g24.driver_add('rotation_euler', 1).driver
v = d.variables.new()
v.name = 'a'
v.targets[0].id = g12
v.targets[0].data_path = 'rotation_euler[1]'
d.expression = '-a * 12 / 24 + pi / 24'   # opposite direction, half-tooth phase

#---STEP
# --- bake procedural materials to image textures, export GLB for the game ---
def bake_textures(size=1024):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = 4
    bpy.ops.object.select_all(action='DESELECT')
    for ob in [o for o in sc.objects if o.type == 'CURVE']:
        ob.select_set(True)
        bpy.context.view_layer.objects.active = ob
    if bpy.context.selected_objects:
        bpy.ops.object.convert(target='MESH')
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
bpy.ops.wm.save_as_mainfile(filepath='/work/idlib/geartable.blend')
bpy.ops.export_scene.gltf(filepath='/work/idlib/geartable.glb', export_format='GLB',
                          export_image_format='JPEG', export_apply=True,
                          export_animations=False)
