"""The toy car: an original chunky wind-up racer.

Parts: body, key and four wheels, all separate so they can move. Procedural
Blender materials are baked into one texture set. The paint is baked in grey so
the game can give every racer a different colour.
Run: blender/run.sh car.py [quick]
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *  # noqa: E402,F403

QUICK = 'quick' in sys.argv
ATLAS = 512 if QUICK else 1024
WHEEL_R, WHEEL_X, WHEEL_Z, WHEEL_Y = 0.24, 0.36, 0.46, -0.18  # As in src/physics/car.js
RED = srgb('#e4362e')

reset_scene()
wear_c, wear_r, wear_n = load_image('wear_color'), load_image('wear_rough', False), load_image('wear_normal', False)


def baked_material(name, colour, rough, metal=0.0, wear=0.5, edge=0.0, edge_colour=(1, 1, 1)):
    """Procedural material: base colour, fine scratches, and scuffed edges."""
    m = material(name, colour, rough, metal)
    nt = m.node_tree
    n, L = nt.nodes, nt.links
    bsdf = next(x for x in n if x.type == 'BSDF_PRINCIPLED')
    co = n.new('ShaderNodeTexCoord')
    scale = n.new('ShaderNodeMapping')
    scale.inputs['Scale'].default_value = (0.9, 0.9, 0.9)
    L.new(co.outputs['Object'], scale.inputs[0])

    def tex(img):
        t = n.new('ShaderNodeTexImage')
        t.image = img
        t.projection = 'BOX'
        t.projection_blend = 0.2
        L.new(scale.outputs[0], t.inputs[0])
        return t

    sep = n.new('ShaderNodeSeparateColor')
    L.new(tex(wear_r).outputs[0], sep.inputs[0])
    # Edges: where a rounded-off normal differs from the real one.
    bev, geo, dot = n.new('ShaderNodeBevel'), n.new('ShaderNodeNewGeometry'), n.new('ShaderNodeVectorMath')
    bev.samples = 8
    bev.inputs['Radius'].default_value = 0.012
    dot.operation = 'DOT_PRODUCT'
    L.new(bev.outputs[0], dot.inputs[0])
    L.new(geo.outputs['Normal'], dot.inputs[1])
    spots = n.new('ShaderNodeTexNoise')
    spots.inputs['Scale'].default_value = 9
    spots.inputs['Detail'].default_value = 6
    L.new(co.outputs['Object'], spots.inputs['Vector'])
    ramp = n.new('ShaderNodeMapRange')
    ramp.inputs['From Min'].default_value, ramp.inputs['From Max'].default_value = 0.985, 0.90
    L.new(dot.outputs['Value'], ramp.inputs['Value'])
    patch = n.new('ShaderNodeMapRange')
    patch.inputs['From Min'].default_value, patch.inputs['From Max'].default_value = 0.47, 0.60
    L.new(spots.outputs[0], patch.inputs['Value'])
    mul = n.new('ShaderNodeMath')
    mul.operation = 'MULTIPLY'
    L.new(ramp.outputs[0], mul.inputs[0])
    L.new(patch.outputs[0], mul.inputs[1])
    amount = n.new('ShaderNodeMath')
    amount.operation = 'MULTIPLY'
    amount.inputs[1].default_value = edge
    L.new(mul.outputs[0], amount.inputs[0])

    grey = n.new('ShaderNodeMix')
    grey.data_type, grey.blend_type = 'RGBA', 'MULTIPLY'
    grey.inputs[0].default_value = wear
    grey.inputs[6].default_value = (*colour, 1)
    L.new(tex(wear_c).outputs[0], grey.inputs[7])
    worn = n.new('ShaderNodeMix')
    worn.data_type = 'RGBA'
    L.new(amount.outputs[0], worn.inputs[0])
    L.new(grey.outputs[2], worn.inputs[6])
    worn.inputs[7].default_value = (*edge_colour, 1)
    L.new(worn.outputs[2], bsdf.inputs['Base Color'])

    r = n.new('ShaderNodeMath')
    r.operation = 'MULTIPLY_ADD'
    r.inputs[1].default_value = wear
    r.inputs[2].default_value = rough - 0.36 * wear
    r.use_clamp = True
    L.new(sep.outputs[1], r.inputs[0])
    L.new(r.outputs[0], bsdf.inputs['Roughness'])
    nm = n.new('ShaderNodeNormalMap')
    nm.inputs['Strength'].default_value = 0.35 * wear
    bump = n.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.12 * wear
    bump.inputs['Distance'].default_value = 0.01
    L.new(sep.outputs[1], bump.inputs['Height'])
    bump.invert = True
    L.new(bump.outputs[0], bsdf.inputs['Normal'])
    n.remove(nm)
    m['metal'] = metal
    return m


paint = baked_material('paint', (0.80, 0.80, 0.80), 0.24, wear=0.7, edge=0.75)
cream = baked_material('cream', srgb('#fbeccb'), 0.30, wear=0.8, edge=0.3, edge_colour=(0.9, 0.85, 0.75))
glass = baked_material('glass', srgb('#23404f'), 0.07, wear=0.25)
dark = baked_material('dark', srgb('#26221f'), 0.55, wear=0.8, edge=0.5, edge_colour=(0.12, 0.11, 0.10))
rubber = baked_material('rubber', srgb('#1f1c1a'), 0.78, wear=0.9, edge=0.6, edge_colour=(0.10, 0.09, 0.08))
brass = baked_material('brass', srgb('#e0a93a'), 0.24, 1.0, wear=0.9, edge=0.6, edge_colour=(1.0, 0.86, 0.5))
chrome = baked_material('chrome', (0.75, 0.74, 0.72), 0.14, 1.0, wear=0.8)
lamp = baked_material('lamp', srgb('#fff3cf'), 0.08, wear=0.2)
tail = baked_material('tail', srgb('#b3150f'), 0.12, wear=0.2)


def spline(keys, z):
    """Smooth curve through (z, a, b, c...) rows."""
    zs = [k[0] for k in keys]
    i = max(0, min(len(keys) - 2, next((j - 1 for j, q in enumerate(zs) if q > z), len(keys) - 2)))
    p0, p1, p2, p3 = keys[max(0, i - 1)], keys[i], keys[i + 1], keys[min(len(keys) - 1, i + 2)]
    t = (z - p1[0]) / (p2[0] - p1[0])
    out = []
    for a, b, c, d in zip(p0[1:], p1[1:], p2[1:], p3[1:]):
        v = 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)
        out.append(min(max(v, min(b, c)), max(b, c)))
    return out


def loft(name, keys, sections, around, power=4.0, tumble=0.0):
    """Skins rounded-box cross-sections. keys: (z, half width, bottom, top)."""
    verts, faces = [], []
    z0, z1 = keys[0][0], keys[-1][0]
    for i in range(sections):
        # More sections near the ends, where the shape curves most.
        t = 0.5 - 0.5 * math.cos(math.pi * i / (sections - 1))
        z = z0 + (z1 - z0) * t
        w, b, h = spline(keys, z)
        for j in range(around):
            a = 2 * math.pi * (j + 0.5) / around
            c, s = math.cos(a), math.sin(a)
            x = math.copysign(abs(c) ** (2 / power), c)
            y = math.copysign(abs(s) ** (2 / power), s)
            lean = 1 - tumble * (y * 0.5 + 0.5)
            verts.append(P(x * w * lean, (b + h) / 2 + y * (h - b) / 2, z))
    for i in range(sections - 1):
        for j in range(around):
            k = (j + 1) % around
            faces.append((i * around + j, i * around + k, (i + 1) * around + k, (i + 1) * around + j))
    faces.append(tuple(range(around))[::-1])
    faces.append(tuple((sections - 1) * around + j for j in range(around)))
    me = mesh_from(name, verts, faces)
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    return smooth_by_angle(new_object(name, me), 45)


def set_material(ob, *mats):
    ob.data.materials.clear()
    for m in mats:
        ob.data.materials.append(m)
    return ob


def stripe(ob, half_width, slot):
    """Cuts a centre stripe into the mesh so its edge is perfectly sharp."""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    for x in (-half_width, half_width):
        bmesh.ops.bisect_plane(bm, geom=list(bm.verts) + list(bm.edges) + list(bm.faces), plane_co=(x, 0, 0), plane_no=(1, 0, 0), dist=1e-5)
    for f in bm.faces:
        if abs(f.calc_center_median().x) < half_width and f.normal.z > 0.05:
            f.material_index = slot
    bm.to_mesh(ob.data)
    bm.free()
    smooth_by_angle(ob, 45)


parts = []

# Main body: soap-bar shape, low nose, slightly raised tail.
body = loft('body', [
    (-0.735, 0.20, 0.00, 0.12), (-0.715, 0.265, -0.05, 0.19), (-0.66, 0.295, -0.085, 0.225), (-0.45, 0.31, -0.10, 0.235),
    (-0.05, 0.31, -0.10, 0.205), (0.30, 0.31, -0.10, 0.19), (0.52, 0.305, -0.095, 0.165), (0.66, 0.285, -0.075, 0.125),
    (0.715, 0.245, -0.045, 0.085), (0.735, 0.18, 0.00, 0.05)], 38, 36, 4.4, 0.06)
set_material(body, paint, cream, dark)
for z in (WHEEL_Z, -WHEEL_Z):
    cut = lathe('cut', [(0, -0.6), (0.285, -0.6), (0.285, 0.6), (0, 0.6)], 40, 'X')
    set_material(cut, dark)
    cut.location = P(0, WHEEL_Y + 0.02, z)
    mod = body.modifiers.new('wheel', 'BOOLEAN')
    mod.object, mod.operation, mod.solver = cut, 'DIFFERENCE', 'EXACT'
    apply_modifiers(body)
    bpy.data.objects.remove(cut)
stripe(body, 0.085, 1)
# Inside of the wheel arches is dark.
for f in body.data.polygons:
    c = f.center
    for z in (WHEEL_Z, -WHEEL_Z):
        d = math.hypot(-c.y - z, c.z - WHEEL_Y - 0.02)
        if d < 0.288 and abs(f.normal.x) < 0.5:
            f.material_index = 2
parts.append(body)
inner = set_material(rounded_box('inner', (0.36, 0.20, 1.24), 0.03), dark)
inner.location = P(0, -0.015, 0)
parts.append(inner)

# Rounded mudguards over the wheels.
for z in (WHEEL_Z, -WHEEL_Z):
    for side in (1, -1):
        verts, faces, ring, arc = [], [], 12, 18
        for i in range(arc + 1):
            a = math.radians(14 + 152 * i / arc)
            ends = math.sin(math.pi * min(1, max(0, i / arc))) ** 0.45
            for j in range(ring):
                q = 2 * math.pi * j / ring
                r = 0.290 + 0.024 * (0.5 + 0.5 * ends) * math.sin(q)
                x = side * (0.315 + 0.100 * (0.30 + 0.70 * ends) * math.copysign(abs(math.cos(q)) ** 0.6, math.cos(q)))
                verts.append(P(x, WHEEL_Y + 0.02 + r * math.sin(a), z + r * math.cos(a)))
        for i in range(arc):
            for j in range(ring):
                k = (j + 1) % ring
                faces.append((i * ring + j, i * ring + k, (i + 1) * ring + k, (i + 1) * ring + j))
        faces += [tuple(range(ring)), tuple(arc * ring + j for j in range(ring))]
        g = new_object('guard', mesh_from('guard', verts, faces))
        bm = bmesh.new()
        bm.from_mesh(g.data)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(g.data)
        bm.free()
        parts.append(set_material(smooth_by_angle(g, 50), paint))

# Cabin: dark glass bubble with a painted roof and pillars.
cabin = loft('cabin', [
    (-0.47, 0.20, 0.17, 0.24), (-0.43, 0.235, 0.16, 0.33), (-0.34, 0.25, 0.15, 0.425), (-0.12, 0.255, 0.15, 0.455),
    (0.06, 0.25, 0.14, 0.41), (0.20, 0.235, 0.13, 0.27), (0.27, 0.20, 0.13, 0.19)], 18, 24, 3.6, 0.17)
parts.append(set_material(cabin, glass))
roof = loft('roof', [
    (-0.42, 0.13, 0.385, 0.405), (-0.40, 0.18, 0.39, 0.432), (-0.30, 0.215, 0.405, 0.468), (-0.12, 0.222, 0.41, 0.482),
    (0.02, 0.212, 0.40, 0.462), (0.08, 0.18, 0.39, 0.432), (0.10, 0.13, 0.392, 0.412)], 16, 28, 3.6, 0.10)
set_material(roof, paint, cream)
stripe(roof, 0.085, 1)
parts.append(roof)
for side in (1, -1):
    for z0, y0, z1, y1, x0, x1 in ((0.225, 0.20, 0.055, 0.400, 0.219, 0.186), (-0.13, 0.215, -0.14, 0.405, 0.252, 0.206), (-0.44, 0.235, -0.375, 0.400, 0.216, 0.180)):
        parts.append(set_material(tube('pillar', [P(side * x0, y0, z0), P(side * (x0 + x1) / 2 * 1.02, (y0 + y1) / 2, (z0 + z1) / 2), P(side * x1, y1, z1)], 0.016, 8), paint))
# Rubber trim where the cabin meets the body.
trim = [(0.205, 0.193, 0.262), (0.243, 0.198, 0.18), (0.258, 0.209, 0.0), (0.258, 0.228, -0.3), (0.24, 0.236, -0.43), (0.20, 0.236, -0.465)]
loop = [P(x, y, z) for x, y, z in trim] + [P(-x, y, z) for x, y, z in reversed(trim)]
parts.append(set_material(tube('trim', loop, 0.010, 8, closed=True), dark))

# Bumpers, lights and grille.
for z, y, w in ((0.735, -0.035, 0.27), (-0.735, -0.02, 0.27)):
    s = math.copysign(1, z)
    pts = [P(x, y, z + s * 0.012 - s * 0.075 * (abs(x) / w) ** 4) for x in np.linspace(-w - 0.03, w + 0.03, 11)]
    parts.append(set_material(tube('bumper', pts, 0.043, 12), dark))
for side in (1, -1):
    for z, x, y, r, m in ((0.70, 0.195, 0.062, 0.062, lamp), (-0.722, 0.205, 0.10, 0.042, tail)):
        s = math.copysign(1, z)
        dome = [(0.0, r * 0.62)] + [(r * math.sin(a), r * 0.62 * math.cos(a)) for a in np.linspace(0.2, math.pi / 2, 7)] + [(r, -0.004)]
        ob = lathe('light', [(p, -s * h) for p, h in dome], 18, 'Y')
        ob.location = P(side * x, y, z)
        parts.append(set_material(ob, m))
        ring = lathe('ring', [(r + 0.017 * math.cos(a), 0.015 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 7)], 20, 'Y')
        ring.location = P(side * x, y, z + s * 0.004)
        parts.append(set_material(ring, chrome))
        bucket = lathe('bucket', [(r + 0.012, 0), (r + 0.004, s * 0.03), (r * 0.7, s * 0.085), (0, s * 0.10)], 18, 'Y')
        bucket.location = P(side * x, y, z)
        parts.append(set_material(bucket, paint))
for y in (0.012, 0.034, 0.056):
    parts.append(set_material(tube('grille', [P(-0.10, y + 0.012, 0.738 - y * 0.22), P(0.10, y + 0.012, 0.738 - y * 0.22)], 0.0075, 6), dark))
# Small spoiler and door number.
wing = set_material(rounded_box('wing', (0.52, 0.028, 0.13), 0.012), paint)
wing.location = P(0, 0.315, -0.675)
wing.rotation_euler = (math.radians(-9), 0, 0)
parts.append(wing)
for x in (0.17, -0.17):
    parts.append(set_material(tube('strut', [P(x, 0.20, -0.62), P(x, 0.312, -0.665)], 0.016, 8), dark))
for side in (1, -1):
    disc = lathe('disc', [(0, 0.008), (0.088, 0.008), (0.094, 0.0), (0.094, -0.03)], 32, 'X')
    disc.scale.x = side
    disc.location = P(side * 0.306, 0.055, -0.02)
    parts.append(set_material(disc, cream))
    pts = [(-0.036, 0.045), (0.036, 0.045), (-0.008, -0.052)]
    seven = tube('seven', [P(side * 0.316, 0.055 + b, -0.02 - side * a) for a, b in pts], 0.0105, 8)
    parts.append(set_material(seven, dark))
    for z in (0.20, -0.20):
        screw = lathe('screw', [(0, 0.006), (0.012, 0.005), (0.016, 0), (0.016, -0.02)], 12, 'X')
        screw.scale.x = side
        screw.location = P(side * 0.309, -0.045, z)
        parts.append(set_material(screw, chrome))

for o in parts:
    apply_modifiers(o)
body = join('body', parts)
activate(body)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

# Wind-up key. Its own origin is where the shaft meets the body.
key = [tube('stem', [P(0, 0, 0.04), P(0, 0, -0.20)], 0.022, 14),
       lathe('collar', [(0, 0.03), (0.042, 0.03), (0.046, 0.022), (0.046, -0.01), (0, -0.01)], 20, 'Y')]
for side in (1, -1):
    loop = [P(side * (0.092 + 0.066 * math.cos(a)), 0.074 * math.sin(a), -0.235) for a in np.linspace(0, 2 * math.pi, 21)[:-1]]
    key.append(tube('loop', loop, 0.021, 10, closed=True))
hub = rounded_box('hub', (0.09, 0.07, 0.05), 0.014)
hub.location = P(0, 0, -0.225)
key.append(hub)
for o in key:
    set_material(o, brass)
    apply_modifiers(o)
key = join('key', key)
activate(key)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

# Wheel: chunky tyre with tread, cream hub with five holes, brass cap. The outer
# side faces +X.
R, W = WHEEL_R, 0.092
tyre = lathe('tyre', [(0.150, 0.070), (0.158, 0.084), (0.185, W), (0.212, W - 0.004), (0.231, W - 0.020), (R, W - 0.045), (R, 0.012), (R - 0.010, 0.006),
                      (R - 0.010, -0.006), (R, -0.012), (R, -W + 0.045), (0.231, -W + 0.020), (0.212, -W + 0.004), (0.185, -W), (0.150, -0.080)], 56, 'X')
for v in tyre.data.vertices:
    r = math.hypot(v.co.y, v.co.z)
    a = math.atan2(v.co.z, v.co.y)
    if r > 0.225 and abs(v.co.x) > 0.02 and math.floor(a / (2 * math.pi) * 28) % 2:
        k = (r - 0.013) / r
        v.co.y *= k
        v.co.z *= k
smooth_by_angle(tyre, 28)
set_material(tyre, rubber)
rim = lathe('rim', [(0, 0.050), (0.045, 0.050), (0.062, 0.043), (0.115, 0.036), (0.132, 0.050), (0.150, 0.077), (0.157, 0.079), (0.160, 0.070), (0.160, -0.06), (0, -0.06)], 28, 'X')
set_material(rim, cream)
wheel = [tyre, rim]
for i in range(5):
    a = 2 * math.pi * i / 5
    hole = lathe('hole', [(0, 0.0395), (0.020, 0.0395), (0.024, 0.036), (0.024, 0.02)], 10, 'X')
    hole.location = (0.0025, 0.088 * math.cos(a), 0.088 * math.sin(a))
    wheel.append(set_material(hole, dark))
cap = lathe('cap', [(0, 0.074), (0.018, 0.071), (0.030, 0.060), (0.033, 0.045)], 14, 'X')
wheel.append(set_material(cap, brass))
for o in wheel:
    apply_modifiers(o)
wheel = join('wheel', wheel)
activate(wheel)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

# One shared texture for everything.
obs = [body, key, wheel]
activate(*obs)
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.004, area_weight=0.3, scale_to_bounds=False)
bpy.ops.uv.select_all(action='SELECT')
bpy.ops.uv.average_islands_scale()
bpy.ops.uv.pack_islands(margin=0.004, rotate=True)
bpy.ops.object.mode_set(mode='OBJECT')
# Spread out so the pieces do not shade each other while baking.
key.location, wheel.location = (6, 0, 0), (12, 0, 0)

s = bpy.context.scene
s.render.bake.margin = 6
s.render.bake.use_clear = False
mats = [m for m in bpy.data.materials if m.users]


def bake(kind, name, samples, colour=False, emit=None):
    img = bpy.data.images.new(name, ATLAS, ATLAS, alpha=False)
    img.colorspace_settings.name = 'sRGB' if colour else 'Non-Color'
    if kind == 'NORMAL':
        img.generated_color = (0.5, 0.5, 1, 1)
    saved = []
    for m in mats:
        nt = m.node_tree
        t = nt.nodes.get('BAKE') or nt.nodes.new('ShaderNodeTexImage')
        t.name, t.image = 'BAKE', img
        nt.nodes.active = t
        if emit:
            out = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL')
            bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
            em = nt.nodes.new('ShaderNodeEmission')
            sock = bsdf.inputs[emit]
            if sock.is_linked:
                nt.links.new(sock.links[0].from_socket, em.inputs[0])
            else:
                v = sock.default_value
                em.inputs[0].default_value = (v, v, v, 1) if isinstance(v, float) else v
            nt.links.new(em.outputs[0], out.inputs[0])
            saved.append((nt, em, bsdf, out))
    s.cycles.samples = samples
    for o in obs:
        activate(o)
        bpy.ops.object.bake(type=kind)
    for nt, em, bsdf, out in saved:
        nt.links.new(bsdf.outputs[0], out.inputs[0])
        nt.nodes.remove(em)
    print('BAKED', name, flush=True)
    return pixels(img)[..., :3]


colour = bake('EMIT', 'b_colour', 8, True, 'Base Color')
rough = bake('EMIT', 'b_rough', 4, False, 'Roughness')
metal = bake('EMIT', 'b_metal', 1, False, 'Metallic')
normal = bake('NORMAL', 'b_normal', 8)
if bpy.context.scene.world is None:
    bpy.context.scene.world = bpy.data.worlds.new('w')
bpy.context.scene.world.light_settings.distance = 0.35
ao = bake('AO', 'b_ao', 16 if QUICK else 48)[..., :1]
colour = colour * (0.45 + 0.55 * ao ** 0.8)
orm = np.concatenate([ao, rough[..., :1], metal[..., :1]], -1)
img_c, img_o, img_n = save_image('car_color', colour), save_image('car_orm', orm, False), save_image('car_normal', normal, False)

# Swap in the simple finished materials. Only the paint slot is tinted.
final_paint = textured('car_paint', img_c, img_o, img_n, tint=RED)
final_details = textured('car_details', img_c, img_o, img_n)
for o in obs:
    names = [m.name if m else '' for m in o.data.materials]
    index = [0 if names[p.material_index] == 'paint' else 1 for p in o.data.polygons]
    o.data.materials.clear()
    if o is body:
        o.data.materials.append(final_paint)
    o.data.materials.append(final_details)
    o.data.polygons.foreach_set('material_index', index if o is body else [0] * len(index))
    bpy.context.view_layer.update()

key.location = P(0, 0.09, -0.735)
wheels = []
for name, x, z in (('wheel_fl', 1, 1), ('wheel_fr', -1, 1), ('wheel_rl', 1, -1), ('wheel_rr', -1, -1)):
    w = new_object(name, wheel.data)
    w.location = P(x * WHEEL_X, WHEEL_Y, z * WHEEL_Z)
    w.rotation_euler = (0, 0, 0 if x > 0 else math.pi)
    wheels.append(w)
bpy.data.objects.remove(wheel)
tris = {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in (body, key, *wheels)}
print('TRIANGLES', tris, 'total', sum(tris.values()))
export_glb(os.path.join(MODELS, 'car.glb'), [body, key, *wheels])
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'car.blend'))

# Preview on plain paper with soft window light.
ground = new_object('ground', mesh_from('ground', [P(-9, -0.42, 9), P(9, -0.42, 9), P(9, -0.42, -9), P(-9, -0.42, -9)], [(0, 1, 2, 3)]))
ground.data.materials.append(material('ground', (0.72, 0.62, 0.48), 0.7))
world = bpy.context.scene.world
world.use_nodes = True
bg = next(n for n in world.node_tree.nodes if n.type == 'BACKGROUND')
bg.inputs[0].default_value, bg.inputs[1].default_value = (0.75, 0.62, 0.50, 1), 0.55
sun = bpy.data.lights.new('sun', 'SUN')
sun.energy, sun.color, sun.angle = 4, (1, 0.80, 0.56), math.radians(3)
so = new_object('sun', sun)
so.rotation_euler = (math.radians(48), 0, math.radians(140))
area = bpy.data.lights.new('window', 'AREA')
area.energy, area.size, area.color = 110, 3, (1, 0.93, 0.85)
ao_ = new_object('window', area)
ao_.location = P(-3, 3.4, 2.4)
ao_.rotation_euler = (Vector((0, 0, 0)) - ao_.location).to_track_quat('-Z', 'Y').to_euler()
n = 24 if QUICK else 72
render_preview(os.path.join(OUT, 'car_front.png'), P(1.55, 0.75, 2.05), P(0, 0.0, 0.02), 50, (1100, 700), n)
render_preview(os.path.join(OUT, 'car_back.png'), P(-1.35, 0.85, -2.1), P(0, 0.02, -0.05), 50, (1100, 700), n)
print('DONE')
