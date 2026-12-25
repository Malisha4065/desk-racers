"""Style sample: the finished right-hand corner of the desk.

Reads blender/out/room.json (made by scripts/export-room.mjs) so every size and
position matches the game. The rest of the room is added as plain coloured
blocks, only so that light bounces off it correctly.

Output: desk_corner.glb, plus two light textures and a small reflection image.
  light_*: soft light from the window and the room, without the sun
  sun_*:   how much sun reaches each spot, so moving cars can add real shadows
Run: blender/run.sh desk_corner.py [quick]
"""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *  # noqa: E402,F403
from mathutils import Quaternion, noise as mnoise  # noqa: E402

QUICK = 'quick' in sys.argv
ROOM = json.load(open(os.path.join(OUT, 'room.json')))
Y = 15.0  # Top of the desk.
X0, X1, Z0, Z1 = -6.0, 20.0, -40.0, -14.0
LIGHT_RANGE = 2.0
rng = np.random.default_rng(3)
scene = reset_scene()

T = {n: load_image(n, n.endswith('color')) for n in (
    'wood_color', 'wood_normal', 'wood_rough', 'road_color', 'road_normal', 'cloth_color', 'cloth_normal',
    'wear_color', 'wear_rough', 'wear_normal', 'wall_color', 'wall_normal', 'homework_color', 'homework_normal')}


def worn(name, hex_, rough=True):
    return textured(name, T['wear_color'], T['wear_rough'] if rough else None, T['wear_normal'], tint=srgb(hex_), strength=0.6)


def rough_value(m, value):
    next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Roughness'].default_value = value
    return m


wood = textured('desk_wood', T['wood_color'], T['wood_rough'], T['wood_normal'])
raw_wood = rough_value(textured('pencil_wood', T['wood_color'], None, T['wood_normal'], tint=(1.0, 0.86, 0.66)), 0.75)
road_m = rough_value(textured('road_paper', T['road_color'], None, T['road_normal']), 0.88)
page_m = rough_value(textured('homework', T['homework_color'], None, T['homework_normal']), 0.9)
paper = rough_value(textured('paper', T['wall_color'], None, None), 0.9)
cloth = rough_value(textured('cloth', T['cloth_color'], None, T['cloth_normal']), 0.95)
wall_m = rough_value(textured('wall', T['wall_color'], None, T['wall_normal']), 0.93)
white = worn('white_paint', '#efe8da')
PAINTS = {c: worn('paint_' + c[1:], c) for c in ('#f2b134', '#e4572e', '#3fa7a0', '#4f7fb5', '#8dbf5a')}
pink = rough_value(worn('eraser', '#e58b9c', False), 0.8)
sleeve = rough_value(worn('sleeve', '#2f5f9e', False), 0.6)
terracotta = rough_value(worn('terracotta', '#c2673f', False), 0.85)
soil = material('soil', srgb('#3b281c'), 0.95)
leaf = rough_value(worn('leaf', '#5c9247', False), 0.5)
lead = material('lead', srgb('#2a2a2e'), 0.35)
ink = material('ink', srgb('#2b2a33'), 0.6)
steel = material('steel', (0.72, 0.70, 0.66), 0.28, 1)
gold = material('gold', srgb('#d9a748'), 0.3, 1)
tape = material('tape', srgb('#e2cf94'), 0.45)
crayon = rough_value(worn('crayon', '#d63a26', False), 0.45)

desk, wall = [], []


def put(ob, mat, pos=None, yaw=0.0, group=desk, uv=1.5, swap=False):
    """Material, position and tiled texture coordinates for one object."""
    if mat:
        ob.data.materials.clear()
        ob.data.materials.append(mat)
    if pos is not None:
        ob.location = P(*pos)
    if yaw:
        ob.rotation_euler.z = math.radians(yaw)
    if uv:
        # Map before moving the texture with the object's own rotation.
        loc, rot = ob.location.copy(), ob.rotation_euler.copy()
        ob.location, ob.rotation_euler = (0, 0, 0), (0, 0, 0)
        bpy.context.view_layer.update()
        box_uv(ob, uv, swap=swap, offset=tuple(rng.uniform(0, 1, 2)))
        ob.location, ob.rotation_euler = loc, rot
    group.append(ob)
    return ob


# --- Desk top, with the grain running along its length
top = rounded_box('desk_top', (X1 - X0, 1.2, Z1 - Z0), 0.22, 4)
bm = bmesh.new()
bm.from_mesh(top.data)
# Nobody can see the underside, so it should not use up light texture space.
bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.z < -0.9], context='FACES')
bm.to_mesh(top.data)
bm.free()
put(top, wood, ((X0 + X1) / 2, Y - 0.6, (Z0 + Z1) / 2), uv=8, swap=True)

# --- Road: a paper strip laid on the desk, its edges lifting very slightly
ROAD = ROOM['road']
N = len(ROAD)
start = next(i for i, p in enumerate(ROAD) if p['s'] > 188 and not p['gap'] and p['pos'][0] > -5.5)
end = next(i for i, p in enumerate(ROAD) if p['pos'][0] < -5.4 and p['s'] < 20)
strip = [ROAD[i % N] for i in range(start, end + N + 1)]
ACROSS = 14


def paper_height(x, z, f):
    """Height of the road paper; f goes from 0 to 1 across the road."""
    curl = max(0, mnoise.noise(Vector((x * 0.35, z * 0.35, 3.1)))) * 0.16 * (abs(f - 0.5) * 2) ** 6
    return Y + 0.022 + curl


verts, faces, uvs = [], [], []
for i, p in enumerate(strip):
    for j in range(ACROSS + 1):
        f = j / ACROSS
        x, _, z = [a + b * (f - 0.5) * ROOM['width'] for a, b in zip(p['pos'], p['right'])]
        verts.append(P(x, paper_height(x, z, f), z))
        uvs.append((f, (p['s'] + (ROOM['step'] * N if i + start >= N else 0)) / 8))
for i in range(len(strip) - 1):
    for j in range(ACROSS):
        a = i * (ACROSS + 1) + j
        b = a + ACROSS + 1
        faces.append((a, b, b + 1, a + 1))
me = mesh_from('road', verts, faces)
if me.polygons[0].normal.z < 0:
    me.flip_normals()
layer = me.uv_layers.new(name='UVMap')
for lo in me.loops:
    layer.data[lo.index].uv = uvs[lo.vertex_index]
put(new_object('road', me), road_m, uv=0)


def on_road(s, lat, lift=0.03):
    p = min(ROAD, key=lambda q: abs(q['s'] - s % (N * ROOM['step'])))
    yaw = math.degrees(math.atan2(-p['right'][2], p['right'][0]))
    return (p['pos'][0] + p['right'][0] * lat, Y + lift, p['pos'][2] + p['right'][2] * lat), yaw


# Tape holding the paper down, and the inked start line.
for s, lat in ((193, -3.0), (193, 3.0), (208, -3.02), (209, 3.0), (222, -3.0), (223.5, 3.0)):
    pos, yaw = on_road(s, lat, 0.045)
    put(rounded_box('tape', (1.5, 0.03, 0.62), 0.008, 1), tape, pos, yaw + float(rng.uniform(-14, 14)), uv=0)
# The start line is ink, so it follows the paper exactly.
s0 = min(ROAD, key=lambda q: min(q['s'], N * ROOM['step'] - q['s']))
verts, faces = [], []
CELLS, SUB = 8, 4
ahead = Vector(ROAD[(ROAD.index(s0) + 1) % N]['pos']) - Vector(s0['pos'])
ahead.normalize()
for i in range(CELLS):
    for j in range(2):
        if (i + j) % 2 == 0:
            continue
        base = len(verts)
        for u in range(SUB + 1):
            for v in range(SUB + 1):
                lat = -2.6 + (i + u / SUB) * 0.65
                along = (j - 1 + v / SUB) * 0.65
                x = s0['pos'][0] + s0['right'][0] * lat + ahead.x * along
                z = s0['pos'][2] + s0['right'][2] * lat + ahead.z * along
                verts.append(P(x, paper_height(x, z, lat / ROOM['width'] + 0.5) + 0.008, z))
        for u in range(SUB):
            for v in range(SUB):
                k = base + u * (SUB + 1) + v
                faces.append((k, k + 1, k + SUB + 2, k + SUB + 1))
me = mesh_from('start_line', verts, faces)
if me.polygons[0].normal.z < 0:
    me.flip_normals()
put(new_object('start_line', me), ink, uv=1.5)


# --- Pencils: hexagonal, with real scalloped sharpening
def pencil(length, paint):
    a, rows, steps = 0.35, [], 36
    cone = 0.62
    tip = -length / 2
    for i in range(steps):
        t = 2 * math.pi * (i + 0.5) / steps
        # Hexagon with softened corners, resting on a flat side.
        m = (t + math.pi / 6) % (math.pi / 3) - math.pi / 6
        hexr = min(a / math.cos(m), a * 1.115)
        cut = hexr / cone
        rows.append([(0.03, tip), (0.085, tip + 0.10), (0.085, tip + 0.085 / cone), (hexr, tip + cut), (hexr, length / 2 - 0.82)])
    verts = [(r * math.sin(2 * math.pi * (i + 0.5) / steps), z, r * math.cos(2 * math.pi * (i + 0.5) / steps)) for i, row in enumerate(rows) for r, z in row]
    k = len(rows[0])
    faces, mats = [], []
    for i in range(steps):
        j = (i + 1) % steps
        for q in range(k - 1):
            faces.append((i * k + q, j * k + q, j * k + q + 1, i * k + q + 1))
            mats.append((0, 0, 1, 2)[q])
    faces.append(tuple(i * k for i in range(steps)))
    mats.append(0)
    body = new_object('pencil', mesh_from('pencil', verts, faces))
    bm = bmesh.new()
    bm.from_mesh(body.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(body.data)
    bm.free()
    for m in (lead, raw_wood, paint):
        body.data.materials.append(m)
    body.data.polygons.foreach_set('material_index', mats)
    smooth_by_angle(body, 24)
    e = length / 2
    ridge = [(0.0, e - 0.86), (0.36, e - 0.86)]
    for q in range(9):
        ridge.append((0.372 if q % 2 else 0.352, e - 0.84 + q * 0.055))
    ridge += [(0.345, e - 0.38), (0.0, e - 0.38)]
    ferrule = lathe('ferrule', ridge, 24, 'Y')
    ferrule.data.materials.append(gold)
    rub = lathe('rubber', [(0, e - 0.4), (0.325, e - 0.4), (0.33, e - 0.12), (0.29, e - 0.03), (0.18, e), (0, e + 0.01)], 20, 'Y')
    rub.data.materials.append(pink)
    return join('pencil', [body, ferrule, rub])


for i, b in enumerate(b for b in ROOM['barriers'] if b['pos'][0] > 3):
    x, _, z = b['pos']
    q = b['quat']
    yaw = math.degrees(2 * math.atan2(q[1], q[3]))
    ob = pencil(b['size'][2] * 1.0, PAINTS[b['color']])
    put(ob, None, (x, Y + 0.35, z), yaw + (180 if i % 2 else 0), uv=2.2, swap=True)

# --- Eraser in a paper sleeve, with crumbs
e_pos, e_yaw = (8, Y + 0.6, -26), -25
put(rounded_box('eraser', (3, 1.2, 1.6), 0.2, 4), pink, e_pos, e_yaw)
put(rounded_box('sleeve', (1.7, 1.27, 1.67), 0.17, 3), sleeve, (8 - 0.56 * math.cos(math.radians(25)), Y + 0.625, -26 - 0.56 * math.sin(math.radians(25))), e_yaw)
band = put(rounded_box('sleeve_band', (0.42, 1.285, 1.685), 0.175, 3), paper, (8 - 0.56 * math.cos(math.radians(25)), Y + 0.63, -26 - 0.56 * math.sin(math.radians(25))), e_yaw)
for i in range(16):
    r, a = rng.uniform(1.6, 3.0), rng.uniform(0, 6.28)
    s = float(rng.uniform(0.05, 0.12))
    put(rounded_box('crumb', (s * 2.4, s, s), s * 0.4, 2), pink, (8 + r * math.cos(a), Y + s / 2, -25.4 + r * 0.55 * math.sin(a)), float(rng.uniform(0, 180)))

# --- Homework notebook with a lifting page corner and wire rings
n_pos, n_yaw, W, D = (0, 0, -26.4), 8, 9.0, 6.4
note = [rounded_box('cover', (W, 0.07, D), 0.02, 2), rounded_box('pages', (W - 0.16, 0.26, D - 0.16), 0.02, 2)]
note[0].location, note[1].location = P(0, 0.035, 0), P(0, 0.2, 0)
note[0].data.materials.append(PAINTS['#3fa7a0'])
note[1].data.materials.append(paper)
gx, gz = 26, 18
verts, faces = [], []
for j in range(gz + 1):
    for i in range(gx + 1):
        u, v = i / gx, j / gz
        c = max(0, (u - 0.72) / 0.28 + (0.28 - v) / 0.28 - 0.55)
        lift = 0.34 * c ** 2 + 0.02 * math.sin(u * 9) * math.sin(v * 7)
        verts.append(P((u - 0.5) * (W - 0.2) - 0.18 * c ** 2, 0.36 + max(0, lift), -(v - 0.5) * (D - 0.2) - 0.12 * c ** 2))
for j in range(gz):
    for i in range(gx):
        a = j * (gx + 1) + i
        faces.append((a, a + 1, a + gx + 2, a + gx + 1))
me = mesh_from('page', verts, faces)
if me.polygons[0].normal.z < 0:
    me.flip_normals()
page = new_object('page', me)
page.data.materials.append(page_m)
for o in note:
    box_uv(o, 3)
layer = me.uv_layers.new(name='UVMap')
for lo in me.loops:
    v = lo.vertex_index
    layer.data[lo.index].uv = ((v % (gx + 1)) / gx, (v // (gx + 1)) / gz)
note.append(page)
for i in range(22):
    x = (i - 10.5) * 0.4
    ring = [P(x, 0.20 + 0.27 * math.cos(a), -D / 2 + 0.06 + 0.27 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 13)[:-1]]
    o = tube('ring', ring, 0.028, 6, closed=True)
    o.data.materials.append(steel)
    box_uv(o, 3)
    note.append(o)
activate(*note)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
put(join('notebook', note), None, (n_pos[0], Y, n_pos[2]), n_yaw, uv=0)


# --- Cloth pencil case with a zip
def pouch():
    verts, faces, n, m = [], [], 40, 28
    for i in range(n + 1):
        t = -1 + 2 * i / n
        end_ = max(0.0, 1 - abs(t) ** 5) ** 0.42
        for j in range(m):
            a = 2 * math.pi * j / m
            c, s_ = math.cos(a), math.sin(a)
            y = 0.72 * math.copysign(abs(s_) ** 0.75, s_) * (0.35 + 0.65 * end_)
            z = 1.05 * math.copysign(abs(c) ** 0.8, c) * (0.86 + 0.14 * end_)
            puff = 1 + 0.07 * mnoise.noise(Vector((t * 2.4, c * 1.5, s_ * 1.5))) + 0.03 * mnoise.noise(Vector((t * 7, c * 3, s_ * 3)))
            verts.append(P(2.15 * t, 0.70 + max(-0.69, y * puff), z * puff))
    for i in range(n):
        for j in range(m):
            k = (j + 1) % m
            faces.append((i * m + j, i * m + k, (i + 1) * m + k, (i + 1) * m + j))
    faces += [tuple(range(m)), tuple(n * m + j for j in range(m))]
    o = new_object('pouch', mesh_from('pouch', verts, faces))
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(o.data)
    bm.free()
    return smooth_by_angle(o, 70)


pc, pyaw = (17.2, -37.2), -12
put(pouch(), cloth, (pc[0], Y, pc[1]), pyaw, uv=1.6)


def by_pouch(x, z):
    a = math.radians(pyaw)
    return pc[0] + x * math.cos(a) + z * math.sin(a), pc[1] - x * math.sin(a) + z * math.cos(a)


x, z = by_pouch(0, 0)
put(rounded_box('zip_tape', (3.5, 0.07, 0.42), 0.03, 2), ink, (x, Y + 1.43, z), pyaw)
for i in range(38):
    x, z = by_pouch((i - 18.5) * 0.088, 0.035 if i % 2 else -0.035)
    put(rounded_box('tooth', (0.05, 0.05, 0.13), 0.012, 1), gold, (x, Y + 1.475, z), pyaw, uv=0)
x, z = by_pouch(-1.35, 0.0)
put(rounded_box('slider', (0.26, 0.12, 0.26), 0.04, 2), gold, (x, Y + 1.51, z), pyaw, uv=0)
x, z = by_pouch(-1.62, 0.12)
put(rounded_box('pull', (0.5, 0.035, 0.15), 0.015, 2), gold, (x, Y + 1.53, z), pyaw - 20, uv=0)

# --- The red crayon that coloured in the road
c_yaw = 62
body = lathe('crayon', [(0, -1.32), (0.13, -1.32), (0.17, -1.27), (0.235, -0.92), (0.28, -0.90), (0.28, 1.05), (0.24, 1.10), (0, 1.10)], 24, 'Y')
wrap = lathe('wrap', [(0.284, -0.72), (0.292, -0.72), (0.292, 0.92), (0.284, 0.92)], 24, 'Y')
put(body, crayon, (4.6, Y + 0.292, -22.9), c_yaw)
put(wrap, PAINTS['#f2b134'], (4.6, Y + 0.292, -22.9), c_yaw)

# --- Wall, window frame, sill and a plant
for name, x0, x1, y0, y1 in (('wall_low', X0, 34, 0, 20), ('wall_right', 12, 34, 20, 50), ('wall_top', X0, 12, 44, 50)):
    me = mesh_from(name, [P(x0, y0, Z0), P(x1, y0, Z0), P(x1, y1, Z0), P(x0, y1, Z0)], [(0, 1, 2, 3)], False)
    put(new_object(name, me), wall_m, group=wall, uv=6)
put(rounded_box('sill', (13 - X0, 0.8, 5.2), 0.16, 3), white, ((13 + X0) / 2, 19.6, -39.6), group=wall, uv=2)
put(rounded_box('casing', (1.1, 24.6, 0.9), 0.14, 3), white, (12.4, 32, -39.85), group=wall, uv=2)
put(rounded_box('window_bar', (18, 0.8, 0.8), 0.12, 2), white, (3, 33, -41), group=wall, uv=2)
pot = lathe('pot', [(0, 0.05), (1.15, 0.05), (1.22, 0.12), (1.5, 2.55), (1.72, 2.58), (1.76, 2.66), (1.78, 3.3), (1.72, 3.4), (1.56, 3.4), (1.5, 3.3), (1.48, 2.9), (0, 2.95)], 40, 'Z')
put(pot, terracotta, (2, 20, -39.4), group=wall)
earth = lathe('soil', [(0, 3.02), (1.0, 3.0), (1.49, 2.94)], 24, 'Z')
put(earth, soil, (2, 20, -39.4), group=wall, uv=0)
for i in range(17):
    a, tall, out_ = i * 2.4, 2.2 + 1.9 * rng.random(), 0.9 + 1.5 * rng.random()
    verts, faces = [], []
    for k in range(9):
        t = k / 8
        w = 0.30 * math.sin(math.pi * min(1, t * 0.93 + 0.07)) ** 0.7
        r, h = 0.25 + out_ * t ** 1.7, 2.9 + tall * (t - 0.32 * t ** 3)
        for q in (-1, 0, 1):
            verts.append((r * math.cos(a) - q * w * math.sin(a), r * math.sin(a) + q * w * math.cos(a), h + abs(q) * 0.09))
    for k in range(8):
        for q in range(2):
            b = k * 3 + q
            faces.append((b, b + 1, b + 4, b + 3))
    o = new_object('leaf', mesh_from('leaf', verts, faces))
    sol = o.modifiers.new('thick', 'SOLIDIFY')
    sol.thickness = 0.05
    apply_modifiers(o)
    put(o, leaf, (2, 20, -39.4), group=wall)

for o in desk + wall:
    activate(o)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    if not o.data.uv_layers:
        o.data.uv_layers.new(name='UVMap')
desk_ob, wall_ob = join('desk_corner', desk), join('wall_corner', wall)

# --- Second texture layout for the baked light: no overlaps
for ob in (desk_ob, wall_ob):
    layer = ob.data.uv_layers.new(name='Light')
    ob.data.uv_layers.active = layer
    activate(ob)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.0015, area_weight=0.6)
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.average_islands_scale()
    bpy.ops.uv.pack_islands(margin=0.0015, rotate=True)
    bpy.ops.object.mode_set(mode='OBJECT')
    ob.data.uv_layers['UVMap'].active_render = True
    print('TRIANGLES', ob.name, sum(len(p.vertices) - 2 for p in ob.data.polygons), 'materials', len(ob.data.materials))
export_glb(os.path.join(MODELS, 'desk_corner.glb'), [desk_ob, wall_ob])

# --- The rest of the room as plain blocks, for shadows and bounced light
DONE = {'desk-main', 'notebook', 'eraser', 'wall-window-low', 'wall-window-right', 'window-bar', 'windowsill', 'pencil'}
context = []
for it in ROOM['room'] + ROOM['track'] + ROOM['barriers']:
    if it['name'].startswith('wall-window'):
        continue  # Rebuilt below.
    if it['name'] in DONE and it['name'] not in ('desk-main', 'pencil', 'window-bar', 'windowsill') and it['pos'][0] > -8:
        continue
    if it['name'] in ('plant', 'plant-pot') and it['pos'][0] > 0:
        continue
    if it['name'] == 'pencil' and it['pos'][0] > 3:
        continue
    if it['type'] == 'cyl':
        o = lathe('ctx', [(0, -it['h'] / 2), (it['r'], -it['h'] / 2), (it['r'], it['h'] / 2), (0, it['h'] / 2)], 20, 'Z')
        o.location = P(*it['pos'])
    else:
        size, pos = list(it['size']), list(it['pos'])
        # Blocks that the finished corner replaces only partly are cut short.
        if it['name'] in ('desk-main', 'windowsill', 'window-bar'):
            x0 = pos[0] - size[0] / 2
            size[0], pos[0] = X0 - x0, (x0 + X0) / 2
        o = rounded_box('ctx', size, 0.01, 1)
        x, y, z, w = it['quat']
        o.rotation_mode = 'QUATERNION'
        o.rotation_quaternion = Quaternion((w, x, -z, y))
        o.location = P(*pos)
    key = 'ctx' + it['color']
    m = bpy.data.materials.get(key) or material(key, srgb(it['color']), 0.8)
    o.data.materials.clear()
    o.data.materials.append(m)
    context.append(o)
for x0, x1, y0, y1 in ((-50, X0, 0, 20), (-50, -40, 20, 50), (-40, X0, 44, 50), (34, 50, 0, 50)):
    o = new_object('ctx', mesh_from('ctx', [P(x0, y0, Z0), P(x1, y0, Z0), P(x1, y1, Z0), P(x0, y1, Z0)], [(0, 1, 2, 3)], False))
    o.data.materials.append(bpy.data.materials['ctx#d9c7a8'])
    context.append(o)

# --- Light: low warm sun, bright window, soft warm room
sun = bpy.data.lights.new('sun', 'SUN')
sun.energy, sun.color, sun.angle = 7.0, (1.0, 0.76, 0.47), math.radians(2.2)
sun_ob = new_object('sun', sun)
sun_ob.rotation_euler = P(*ROOM['sun']).to_track_quat('-Z', 'Y').to_euler()
win = bpy.data.lights.new('window', 'AREA')
win.shape, win.size, win.size_y = 'RECTANGLE', 52, 24
win.energy, win.color = 4600, (1.0, 0.90, 0.76)
win_ob = new_object('window', win)
win_ob.location = P(-14, 32, -41.6)
win_ob.rotation_euler = P(0, 0, 1).to_track_quat('-Z', 'Y').to_euler()
win_ob.visible_camera = False
win_ob.visible_shadow = False  # The sun has to shine through it.
world = bpy.data.worlds.new('world')
scene.world = world
world.use_nodes = True
bg = next(n for n in world.node_tree.nodes if n.type == 'BACKGROUND')
bg.inputs[0].default_value, bg.inputs[1].default_value = (1.0, 0.80, 0.58, 1), 0.30
scene.cycles.max_bounces = 5
scene.cycles.diffuse_bounces = 4
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'desk_corner.blend'))
print('DONE model', flush=True)
