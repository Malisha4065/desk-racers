"""Builds the road and props of one track on top of the finished room.

Run: blender/run.sh track.py homework-dash
  -> public/models/<id>.glb and out/<id>.blend (room and track together, for light)
"""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from props import *  # noqa: E402,F403

ID = sys.argv[sys.argv.index('--') + 1]
D = json.load(open(os.path.join(OUT, f'track_{ID}.json')))
ROOM = json.load(open(os.path.join(OUT, 'room.json')))['room']
bpy.ops.wm.open_mainfile(filepath=os.path.join(OUT, 'room.blend'))
for m in bpy.data.materials:
    MATS[m.name] = m
if 'juice' not in MATS:
    load_materials()
PARTS = []
ROAD, STEP, WIDTH, N = D['road'], D['step'], D['width'], len(D['road'])
LOOK = D['look']


def add(parts, x=0, y=0, z=0, yaw=0, pitch=0, roll=0):
    for p in parts if isinstance(parts, list) else [parts]:
        PARTS.append(at(p, x, y, z, yaw, pitch, roll))


def fit(it, parts):
    for p in parts if isinstance(parts, list) else [parts]:
        PARTS.append(place_quat(p, it['pos'], it['quat']))


# --- The road: paper laid over the furniture, with edges lifting very slightly
def surface(s, f):
    """Point on the paper: s in metres along the lap, f from 0 to 1 across."""
    i = (s / STEP) % N
    a, b, t = ROAD[int(i) % N], ROAD[(int(i) + 1) % N], i - int(i)
    q = f * (len(a['y']) - 1)
    k = min(int(q), len(a['y']) - 2)
    h = [r['y'][k] + (r['y'][k + 1] - r['y'][k]) * (q - k) for r in (a, b)]
    pt = [[r['pos'][j] + r['right'][j] * (f - 0.5) * WIDTH for j in (0, 2)] for r in (a, b)]
    x, z = pt[0][0] + (pt[1][0] - pt[0][0]) * t, pt[0][1] + (pt[1][1] - pt[0][1]) * t
    curl = max(0, mnoise.noise(Vector((x * 0.35, z * 0.35, 3.1)))) * 0.14 * (abs(f - 0.5) * 2) ** 6
    # Wet paper lies flat.
    if any(((x - q['x']) / (q['rx'] + 1)) ** 2 + ((z - q['z']) / (q['rz'] + 1)) ** 2 < 1.3 for q in D['patches']):
        curl = 0
    # Woven roads lie a little higher, so soft blankets do not poke through.
    return x, h[0] + (h[1] - h[0]) * t + (0.085 if LOOK.get('road') == 'cloth' else 0.022) + curl, z


ACROSS = 14
hidden = [r['gap'] or r['on'] == 'ruler' for r in ROAD]
verts, uvs = [], []
road_faces, edge_faces = [], []
CLOTH = LOOK.get('road') == 'cloth'
for i in range(N + 1):
    for j in range(ACROSS + 1):
        verts.append(P(*surface(i * STEP, j / ACROSS)))
        uvs.append((j / ACROSS * WIDTH / 2.4, i * STEP / 2.4) if CLOTH else (j / ACROSS, i * STEP / 8))
for i in range(N):
    a, b = ROAD[i], ROAD[(i + 1) % N]
    if hidden[i] or hidden[(i + 1) % N] or abs(a['pos'][1] - b['pos'][1]) > 1:
        continue
    for j in range(ACROSS):
        k = i * (ACROSS + 1) + j
        edge = LOOK.get('edge') and j in (0, ACROSS - 1)
        (edge_faces if edge else road_faces).append((k, k + 1, k + ACROSS + 2, k + ACROSS + 1))


def ribbon(faces, color):
    used = sorted({v for f in faces for v in f})
    index = {v: i for i, v in enumerate(used)}
    me = bpy.data.meshes.new('road')
    me.from_pydata([tuple(verts[v]) for v in used], [], [tuple(index[v] for v in f) for f in faces])
    if sum(p.normal.z * p.area for p in me.polygons) < 0:
        me.flip_normals()
    me.shade_smooth()
    layer = me.uv_layers.new(name='UVMap')
    for lo in me.loops:
        layer.data[lo.index].uv = uvs[used[lo.vertex_index]]
    add(paint(new_object('road', me), 'cloth' if CLOTH else 'road', color))


ribbon(road_faces, LOOK.get('tint', WHITE))
if edge_faces:
    ribbon(edge_faces, LOOK['edge'])

# The start line is drawn by the game, so it casts no baked shadow.


def frame(s, lat):
    """Position on the road and the direction of travel there, in degrees."""
    x, y, z = surface(s, 0.5 + lat / WIDTH)
    r = ROAD[int(s / STEP) % N]['right']
    return x, y, z, math.degrees(math.atan2(-r[2], r[0]))


# Tape that holds the paper down.
s = 6.0
while s < N * STEP - 4 and not LOOK.get('noTape'):
    i = int(s / STEP)
    near = [ROAD[(i + k) % N] for k in (-1, 0, 1)]
    if not any(r['gap'] or r['on'] == 'ruler' for r in near) and max(max(r['y']) for r in near) - min(min(r['y']) for r in near) < 0.05:
        side = 1 if int(s) % 2 else -1
        x, y, z, yaw = frame(s, side * WIDTH / 2)
        add(box((1.5, 0.03, 0.62), 'plastic', '#e2cf94', 0.008, 1), x, y + 0.012, z, yaw + float(rng.uniform(-14, 14)))
    s += float(rng.uniform(9, 15))

# --- Props
tents = {}
for it in D['barriers'] + D['items']:
    n, size, col = it['name'], it.get('size'), it['color']
    if n == 'pencil':
        turn = [at(o, yaw=180) for o in pencil(size[2], col)] if rng.random() < 0.5 else pencil(size[2], col)
        fit(it, [at(o, 0, -0.05) for o in turn])
    elif n == 'ruler':
        fit(it, [at(o, 0, size[1] / 2) for o in ruler(size[2], size[0], size[1], col)])
    elif n == 'track-book':
        fit(it, book(size[0], size[1], size[2], col, spine='-x' if rng.random() < 0.5 else '+x'))
    elif n == 'book-tunnel':
        side = 1 if it['quat'][2] > 0 else -1
        t, L, w = size
        parts = [at(box((0.13, L, w), 'paper', col, 0.04), side * 0.11), at(box((0.22, L - 0.35, w - 0.3), 'paper', '#efe4cc', 0.03, 1), -side * 0.06)]
        for k in range(9):
            wl = (w - 1.4) * (0.55 if k % 4 == 3 else 1)
            parts.append(at(box((0.02, 0.07, wl), 'matte', '#8d8272', 0.004, 1), -side * 0.18, L * 0.36 - k * 0.42, (w - 1.4 - wl) / 2))
        fit(it, parts)
        tents.setdefault((round(it['pos'][2], 2), col), []).append((it, L, w))
    elif n == 'sticky-note':
        def note(u, v):
            return 0.10 * math.sin(v * 2.2), (0.5 - v) * size[1], (u - 0.5) * size[2]
        o = grid(8, 8, note, 'paper', col, flip_up=False)
        m = o.modifiers.new('t', 'SOLIDIFY')
        m.thickness = 0.03
        apply_modifiers(o)
        pen = [box((0.04, 0.09, 1.3), 'matte', '#2b2a33', 0.01, 1), box((0.04, 0.09, 0.7), 'matte', '#2b2a33', 0.01, 1), box((0.04, 0.09, 0.7), 'matte', '#2b2a33', 0.01, 1)]
        fit(it, [o, at(pen[0], 0.12, 0.05), at(pen[1], 0.12, 0.3, 0.4, 0, 45), at(pen[2], 0.12, -0.2, 0.4, 0, -45)])
    elif n == 'juice-cup':
        parts = [at(o, 0, -size[0] / 2) for o in cup(size[1] / 2, size[0], col)]
        parts.append(pipe([(0.3, -1.4, 0.2), (0.5, 1.5, 0.5), (0.75, 2.9, 0.6)], 0.13, 'plastic', '#fbf3df', 10))
        for o in parts:
            at(o, roll=-90)
        fit(it, parts)
    elif n == 'shoe-box':
        w, h, d = size
        lid = 0.9
        fit(it, [at(box((w - 0.16, h - 0.1, d - 0.16), 'paper', col, 0.05), 0, -0.05), at(box((w, lid, d), 'paper', shade(col, 0.8), 0.05), 0, h / 2 - lid / 2),
                 at(box((2.6, 1.1, 0.03), 'paper', '#f6efdd', 0.01, 1), 0, -0.35, d / 2 - 0.06), at(box((2.6, 1.1, 0.03), 'paper', '#f6efdd', 0.01, 1), 0, -0.35, -d / 2 + 0.06),
                 at(box((1.7, 0.16, 0.05), 'matte', '#3a3540', 0.01, 1), 0, -0.2, d / 2 - 0.05), at(box((1.7, 0.16, 0.05), 'matte', '#3a3540', 0.01, 1), 0, -0.2, -d / 2 + 0.05)])
    elif n == 'block-tower':
        w, h, d = size
        count = max(1, round(h / w))
        colors = ['#e4572e', '#f2b134', '#3fa7a0', '#4f7fb5', '#8dbf5a']
        for k in range(count):
            b = box((w, h / count - 0.02, d), 'plastic', colors[(k + int(abs(it['pos'][2]))) % 5], 0.14, 3)
            fit(it, at(b, 0, -h / 2 + (k + 0.5) * h / count, 0, (k * 37) % 9 - 4))
    elif n == 'drawing-board':
        fit(it, [box(size, 'wood', col, 0.08, 3), at(box((size[0] - 1.2, 0.02, size[2] - 1.2), 'paper', '#f4ecd8', 0.004, 1), 0, size[1] / 2 + 0.002)])
    elif n == 'breakfast-tray':
        w, h, d = size
        parts = [box(size, 'wood', col, 0.1, 3), at(box((w - 1, 0.02, d - 1), 'wood', shade(col, 1.25), 0.004, 1), 0, h / 2 + 0.002)]
        for x in (-1, 1):
            parts.append(pipe([(x * (w / 2 - 0.2), h / 2 - 0.1, -1.9), (x * (w / 2 - 0.1), h / 2 + 0.9, -1.4), (x * (w / 2 - 0.1), h / 2 + 0.9, 1.4), (x * (w / 2 - 0.2), h / 2 - 0.1, 1.9)], 0.16, 'metal', '#d9b15c', 8))
        fit(it, parts)
    elif n == 'toy-chest':
        w, h, d = size
        parts = [at(box((w - 0.5, h - 1.1, d - 0.5), 'wood', col, 0.12), 0, -0.5), at(box((w, 1.0, d), 'wood', shade(col, 1.12), 0.2, 4), 0, h / 2 - 0.5), at(box((w - 0.1, 0.7, d - 0.1), 'wood', shade(col, 0.8), 0.1), 0, -h / 2 + 0.35)]
        for x in (-1, 1):
            parts.append(at(box((0.9, h - 1.6, 0.16), 'metal', '#d9b15c', 0.04), x * w * 0.36, -0.4, -d / 2 + 0.24))
        parts.append(at(box((2.2, 1.6, 0.3), 'metal', '#d9b15c', 0.08), 0, h / 2 - 1.7, -d / 2 + 0.2))
        fit(it, parts)
    elif n == 'spool':
        r, h = it['r'], it['h']
        prof = [(0, -h / 2), (r, -h / 2), (r, -h / 2 + 0.1), (r * 0.7, -h / 2 + 0.16)]
        thread = [(r * (0.86 if k % 2 else 0.80), -h / 2 + 0.17 + k * (h - 0.34) / 14) for k in range(15)]
        add([spin(prof, 'wood', '#f3dcae', 24), spin(thread, 'cloth', col, 24, uv=0.6), spin([(r * 0.7, h / 2 - 0.16), (r, h / 2 - 0.1), (r, h / 2), (0, h / 2)], 'wood', '#f3dcae', 24)], *it['pos'])

for (z, col), pair in tents.items():
    it, L, w = pair[0]
    x = sum(p[0]['pos'][0] for p in pair) / 2
    add(pipe([(x, it['pos'][1] + L * 0.392, z - w / 2), (x, it['pos'][1] + L * 0.392, z + w / 2)], 0.24, 'paper', shade(col, 0.85), 12))

# Start banner: two tall pencils and a string of paper flags.
spools = [i for i in D['items'] if i['name'] == 'spool']
if len(spools) == 2:
    a, b = (Vector(i['pos']) for i in spools)
    tall = 6.4
    for v, c in ((a, '#e4572e'), (b, '#3fa7a0')):
        add([at(o, pitch=-90) for o in pencil(tall, c)], v.x, v.y + tall / 2 - 0.2, v.z)
    top = a.y + tall - 1.7

    def rope(t):
        p = a.lerp(b, t)
        return p.x, top - 0.55 * math.sin(math.pi * t), p.z
    add(pipe([rope(t) for t in np.linspace(0, 1, 22)], 0.045, 'cloth', '#f3ead8', 5))
    for i in range(9):
        t0, t1 = (i + 0.62) / 9.7, (i + 1.45) / 9.7
        p, q, m = Vector(rope(t0)), Vector(rope(t1)), Vector(rope((t0 + t1) / 2))
        tip = Vector((m.x, m.y - 1.0, m.z))
        nrm = (q - p).cross(tip - p).normalized() * 0.02
        vs = [P(*(v + k * nrm)) for k in (-1, 1) for v in (p, q, tip)]
        add(solid(vs, [(0, 1, 2), (3, 5, 4), (0, 3, 4, 1), (1, 4, 5, 2), (2, 5, 3, 0)], 'paper', ['#e4572e', '#f2b134', '#3fa7a0', '#f3ead8'][i % 4], 20))

# Spilled juice: a smooth puddle with a raised, rounded rim.
for pt in D['patches']:
    if pt['surface'] != 'juice':
        continue

    def puddle(u, v):
        a = u * 2 * math.pi
        k = 1 + 0.09 * math.sin(a * 3 + 1) + 0.06 * math.sin(a * 5) + 0.03 * math.sin(a * 9 + 2)
        return pt['x'] + pt['rx'] * k * v * math.cos(a), pt['y'] + 0.035 + 0.06 * (1 - v ** 8), pt['z'] + pt['rz'] * k * v * math.sin(a)
    add(grid(56, 12, puddle, 'juice', pt['color']))

# Dust: grey fluff balls and specks.
for pt in D['patches']:
    if pt['surface'] != 'dust':
        continue
    for k in range(34):
        a, r = float(rng.uniform(0, 6.283)), float(rng.uniform(0, 1)) ** 0.6
        size = float(rng.uniform(0.10, 0.32))
        x, z = pt['x'] + pt['rx'] * r * math.cos(a), pt['z'] + pt['rz'] * r * math.sin(a)
        prof = [(0, 0), (size, size * 0.12), (size * 0.8, size * 0.42), (0, size * 0.55)]
        add(spin(prof, 'cloth', '#a79f95' if k % 3 else '#8d857c', 9), x, pt['y'] + 0.02, z, float(rng.uniform(0, 360)))

# --- Small flat things scattered beside the road
if ID == 'homework-dash':
    blocked = [(i['pos'], max(i['size'][0], i['size'][2]) / 2 if i.get('size') else i['r']) for i in ROOM + D['items'] if 14.9 < i['pos'][1] < 19 and i['name'] not in ('shelf-board', 'windowsill', 'shelf-side', 'shelf-back', 'shelf-book', 'desk-main')]
    done, tries = 0, 0
    while done < 46 and tries < 3000:
        tries += 1
        x, z = float(rng.uniform(-49, 19)), float(rng.uniform(-39.4, 35))
        if not ((-39.4 < z < -14.6) or (x < -26.6)):
            continue
        d = min(math.hypot(r['pos'][0] - x, r['pos'][2] - z) for r in ROAD)
        if d < 4.3 or any(math.hypot(p[0] - x, p[2] - z) < r + 0.6 for p, r in blocked):
            continue
        done += 1
        yaw = float(rng.uniform(0, 360))
        kind = done % 5
        c = ['#e4572e', '#f2b134', '#3fa7a0', '#4f7fb5', '#8dbf5a'][done * 7 % 5]
        if kind in (0, 1):
            pts = [(-0.5, 0.05, 0.12), (0.45, 0.05, 0.12), (0.56, 0.05, 0), (0.45, 0.05, -0.14), (-0.55, 0.05, -0.14), (-0.70, 0.05, 0.03), (-0.55, 0.05, 0.22), (0.35, 0.05, 0.22)]
            add(pipe(pts, 0.035, 'metal', c, 5), x, 15.0, z, yaw)
        elif kind == 2:
            for k in range(3):
                add(grid(7, 1, lambda u, v: ((0.16 + 0.26 * v) * math.cos(u * 4.4), 0.02 + 0.16 * v * (1 + 0.4 * math.sin(u * 14)), (0.16 + 0.26 * v) * math.sin(u * 4.4)), 'wood', '#ffe2b0', uv=3), x + k * 0.5, 15.0, z + 0.3 * math.sin(k * 3), yaw + k * 70)
        elif kind == 3:
            add([spin([(0, 0), (0.42, 0), (0.44, 0.05), (0.38, 0.12), (0, 0.17)], 'metal', c, 18), spin([(0.03, 0.1), (0.03, 0.55), (0, 0.6)], 'metal', '#d8d4cc', 6)], x, 15.0, z)
        else:
            add(spin([(0, 0), (0.34, 0), (0.36, 0.06), (0.30, 0.09), (0.26, 0.06), (0, 0.06)], 'plastic', c, 18), x, 15.0, z)
    print('SCATTERED', done)

ob = light_uv(join('track', PARTS))
export_glb(os.path.join(MODELS, f'{ID}.glb'), [ob], False)  # The game reuses the room's materials.
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, f'{ID}.blend'))
print('DONE track', flush=True)
