"""Builds the whole finished bedroom, in zones that each get their own baked light.

Reads blender/out/room.json, so everything fits the game's collision shapes.
Run: blender/run.sh room.py          -> public/models/room.glb and out/room.blend
"""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from props import *  # noqa: E402,F403

ITEMS = json.load(open(os.path.join(OUT, 'room.json')))
Y, SILL = 15.0, 20.0
reset_scene()
load_materials()
ZONES = {k: [] for k in ('desk', 'window', 'shelf', 'bed', 'floor', 'walls')}


def items(name):
    return [i for i in ITEMS['room'] if i['name'] == name]


def add(zone, parts, x=0, y=0, z=0, yaw=0, pitch=0, roll=0):
    for p in parts if isinstance(parts, list) else [parts]:
        ZONES[zone].append(at(p, x, y, z, yaw, pitch, roll))


def fit(zone, it, parts):
    for p in parts if isinstance(parts, list) else [parts]:
        ZONES[zone].append(place_quat(p, it['pos'], it['quat']))


def flat(x0, x1, y0, y1, z, mat, colour):
    """Upright panel that faces into the room from the window wall."""
    return solid_quad([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], mat, colour)


def solid_quad(pts, mat, colour, facing=None):
    me = mesh_from('quad', [P(*p) for p in pts], [(0, 1, 2, 3)], False)
    ob = new_object('quad', me)
    if facing and me.polygons[0].normal.dot(P(*facing)) < 0:
        me.flip_normals()
    return paint(ob, mat, colour)


# ---------------------------------------------------------------- desk
DESK, DARK = '#fffaf0', '#a8947c'
for it in items('desk-main') + items('desk-wing'):
    along_x = it['size'][0] > it['size'][2]
    # The two tops overlap, so the wing starts where the main top ends.
    size, pos = list(it['size']), list(it['pos'])
    if not along_x:
        size[2], pos[2] = 50, 11
    add('desk', drop_bottom(box(size, 'wood', DESK, 0.22, 4, swap=along_x)), *pos)
for it in items('desk-leg'):
    add('desk', spin([(1.0, -6.9), (1.0, 4.4), (1.25, 4.6), (1.3, 5.2), (1.15, 5.5), (1.35, 6.9)], 'wood', DARK, 20), *it['pos'])
d = items('desk-drawers')[0]
add('desk', box(d['size'], 'wood', DARK, 0.12), *d['pos'])
front = d['pos'][0] + d['size'][0] / 2
for i in range(2):
    for j in range(3):
        y, z = 2.7 + j * 4.3, d['pos'][2] - 9.8 + i * 19.6
        add('desk', box((0.4, 3.8, 18.6), 'wood', '#c4b094', 0.12), front + 0.15, y, z)
        add('desk', spin([(0, 0), (0.28, 0), (0.25, 0.4), (0.55, 0.62), (0.6, 0.85), (0.4, 1.05), (0, 1.08)], 'metal', '#d9a748', 18), front + 0.3, y, z, roll=-90)
add('desk', notebook(), 0, Y, -26.4, 8)
e = items('eraser')[0]
fit('desk', e, eraser())
for i in range(16):
    r, a, s = rng.uniform(1.7, 3.0), rng.uniform(0, 6.28), float(rng.uniform(0.05, 0.12))
    add('desk', box((s * 2.4, s, s), 'matte', '#e58b9c', s * 0.4), 8 + r * math.cos(a), Y + s / 2, -25.4 + r * 0.55 * math.sin(a), float(rng.uniform(0, 180)))
fit('desk', items('pouch')[0], [at(o, 0, -0.7) for o in pouch()])
fit('desk', items('crayon')[0], crayon())
c = items('pencil-cup')[0]
add('desk', cup(c['r'], c['h']), c['pos'][0], Y, c['pos'][2])
for it in items('cup-pencil'):
    fit('desk', it, [at(o, pitch=90) for o in pencil(7.0, it['color'])])
add('desk', [at(o, pitch=90) for o in ruler(8.5, 1.0, 0.12, '#9fd0d8')], c['pos'][0] + 0.9, Y + 5.2, c['pos'][2] - 0.8, 40, 6, -9)
b = items('lamp-base')[0]
add('desk', lamp(), b['pos'][0], Y, b['pos'][2])

# ---------------------------------------------------------------- window wall
WALL, CREAM = '#e6cfa2', '#f4ecdc'
for x0, x1, y0, y1 in ((-50, 50, 0, 20), (-50, -40, 20, 44), (12, 50, 20, 44), (-50, 50, 44, 50)):
    add('window', flat(x0, x1, y0, y1, -40, 'plaster', WALL))
# The thickness of the wall around the opening.
add('window', solid_quad([(-40, 20, -42), (-40, 44, -42), (-40, 44, -40), (-40, 20, -40)], 'plaster', CREAM, (1, 0, 0)))
add('window', solid_quad([(12, 20, -42), (12, 44, -42), (12, 44, -40), (12, 20, -40)], 'plaster', CREAM, (-1, 0, 0)))
add('window', solid_quad([(-40, 44, -42), (12, 44, -42), (12, 44, -40), (-40, 44, -40)], 'plaster', CREAM, (0, -1, 0)))
s = items('windowsill')[0]
add('window', box(s['size'], 'plastic', CREAM, 0.16, 3, uv=2), *s['pos'])
for x in (-40.6, 12.6):
    add('window', box((1.2, 25.2, 0.7), 'plastic', CREAM, 0.14, uv=2), x, 32.4, -39.75)
add('window', box((54.6, 1.4, 0.8), 'plastic', CREAM, 0.14, uv=2), -14, 44.8, -39.75)
add('window', box((1.0, 24, 0.8), 'plastic', CREAM, 0.12, uv=2), -14, 32, -41)
add('window', box((52, 0.8, 0.8), 'plastic', CREAM, 0.12, uv=2), -14, 33, -41)
for x in (-39.6, 11.6):
    add('window', box((0.8, 24, 0.8), 'plastic', CREAM, 0.12, uv=2), x, 32, -41)
for y in (20.4, 43.6):
    add('window', box((52, 0.8, 0.8), 'plastic', CREAM, 0.12, uv=2), -14, y, -41)
add('window', pipe([(-48.5, 46.6, -39.0), (18.6, 46.6, -39.0)], 0.3, 'metal', '#d9a748', 10))
for x in (-48.5, 18.6):
    add('window', spin([(0, -0.6), (0.4, -0.5), (0.62, 0), (0.4, 0.5), (0, 0.6)], 'metal', '#d9a748', 16), x, 46.6, -39.0)
for x in (-44.6, 15.2):
    add('window', curtain(6.4, 20.4, 46.5, '#e07a4f'), x, 0, -39.0)
for it, k in zip(items('plant-pot'), ((17, 1.6, 2.6, 0.30, '#5c9247'), (26, 1.0, 1.5, 0.22, '#7da35a'), (15, 1.9, 2.2, 0.36, '#4d8a55'))):
    x, _, z = it['pos']
    add('window', pot(it['r'], it['h']) + leaves(k[0], k[1], k[2], it['h'] * 0.85, k[3], k[4]), x, SILL, z)
f = items('fan-base')[0]['pos']
add('window', spin([(0, 0), (1.45, 0), (1.5, 0.1), (1.4, 0.45), (0.6, 0.8), (0.3, 1.0), (0.25, 2.9), (0, 2.9)], 'plastic', CREAM, 32), f[0], SILL, f[2])
add('window', spin([(0, -0.55), (0.5, -0.5), (0.6, -0.2), (0.55, 0.1), (0, 0.1)], 'plastic', '#7fb7c9', 24, 'Z'), f[0], SILL + 4.6, f[2])
for r, z in ((2.1, 0.42), (2.1, 0.12), (1.4, 0.55), (0.7, 0.62)):
    add('window', pipe([(r * math.cos(a), r * math.sin(a), z) for a in np.linspace(0, 2 * math.pi, 29)[:-1]], 0.06, 'metal', '#d8d4cc', 5, True), f[0], SILL + 4.6, f[2])
for i in range(16):
    a = i * math.pi / 8
    add('window', pipe([(0.2 * math.cos(a), 0.2 * math.sin(a), 0.64), (1.4 * math.cos(a), 1.4 * math.sin(a), 0.55), (2.1 * math.cos(a), 2.1 * math.sin(a), 0.42)], 0.03, 'metal', '#d8d4cc', 4), f[0], SILL + 4.6, f[2])

# ---------------------------------------------------------------- bookshelf
SHELF = '#cdb99c'
for it in items('shelf-side') + items('shelf-board'):
    add('shelf', box(it['size'], 'wood', SHELF, 0.1, 2, swap=it['size'][0] > it['size'][1]), *it['pos'])
it = items('shelf-back')[0]
add('shelf', flat(22.4, 49.6, 0.5, 42, -39.55, 'wood', '#94826c'))


def standing_book(it):
    """Stands on the shelf with its spine towards the room."""
    w, h, d = it['size']
    s = 0.86 + 0.14 * rng.random()
    parts = [at(box((w, h * s, d), 'paper', it['color'], 0.09), 0, h * (s - 1) / 2), ]
    top = h * (s - 0.5)
    parts.append(at(box((w - 0.24, 0.06, d - 0.3), 'paper', '#efe4cc', 0.01, 1), 0, top + 0.01, -0.05))
    light = shade(it['color'], 1.55 if rng.random() < 0.6 else 0.6)
    k = rng.integers(0, 3)
    for y, t in (((0.30, 0.10), (0.36, 0.05)), ((-0.30, 0.16),), ((0.30, 0.05), (-0.32, 0.05)))[k]:
        parts.append(at(box((w * 0.86, h * t, 0.04), 'paper', light, 0.01, 1), 0, h * y * s, d / 2 + 0.005))
    parts.append(at(box((w * 0.34, h * 0.26, 0.04), 'paper', light, 0.01, 1), 0, -h * 0.02, d / 2 + 0.005))
    return parts


for it in items('shelf-book'):
    fit('shelf', it, standing_book(it))

# ---------------------------------------------------------------- bed
BED = '#b8a084'
f = items('bed-frame')[0]
add('bed', box(f['size'], 'wood', BED, 0.15, 2), *f['pos'])
for name, extra in (('headboard', 1.4), ('footboard', 0.8)):
    it = items(name)[0]
    x, y, z = it['pos']
    w, h, t = it['size']
    add('bed', box((w, h, t), 'wood', BED, 0.35, 3, swap=True), x, y, z)
    add('bed', box((w + 0.6, 0.9, t + 0.7), 'wood', BED, 0.3, 3, swap=True), x, y + h / 2, z)
    n = 4
    for i in range(n):
        for s in (-1, 1):
            pw = (w - 2) / n
            add('bed', box((pw - 0.7, min(h * 0.45, 8), 0.25), 'wood', shade(BED, 1.15), 0.1, 2), x - w / 2 + 1 + pw * (i + 0.5), y + h * 0.18, z + s * t / 2)
for it in items('bed-leg'):
    add('bed', spin([(0.5, -3), (0.7, -2.7), (0.55, -2.2), (0.8, -0.5), (0.95, 0.8), (0.75, 1.1), (0.95, 1.5), (0.95, 3)], 'wood', BED, 20), *it['pos'])
m = items('mattress')[0]
add('bed', box(m['size'], 'cloth', '#f6eedd', 0.55, 4, uv=3), *m['pos'])
for y in (7.6, 10.35):
    w, d = m['size'][0] / 2 + 0.02, m['size'][2] / 2 + 0.02
    pts = [(-w + 0.4, y, -d), (w - 0.4, y, -d), (w, y, -d + 0.4), (w, y, d - 0.4), (w - 0.4, y, d), (-w + 0.4, y, d), (-w, y, d - 0.4), (-w, y, -d + 0.4)]
    add('bed', pipe(pts, 0.12, 'cloth', '#7fa6c9', 6, True), 37, 0, 17)

STRIPES = ['#4f7fb5', '#4f7fb5', '#f1e6cf', '#4f7fb5', '#4f7fb5', '#e4734f', '#4f7fb5', '#4f7fb5', '#f1e6cf', '#3f6a9b']


def hill(x, z):
    """Same slopes as the collision shapes, with a slightly softer ridge."""
    h = 0
    for zc, top in ((2, 1.2), (12, 1.7)):
        k = 1 - math.sqrt((z - zc) ** 2 + 0.1) / 5
        h = max(h, top * k)
    side = min(1, max(0, (x - 24.9) / 1.3)) * min(1, max(0, (49.4 - x) / 1.3))
    return h * side


def cover(u, v):
    z = -5.3 + v * 28.6
    # Across the bed: up the near side, over the top, down the far side.
    s = u * 34.4
    wr = mnoise.noise(Vector((s * 0.35, z * 0.30, 1.7)))
    if s < 4.4:
        k = s / 4.4
        return 24.05 - 0.45 * (1 - k) * (0.5 + 0.5 * math.sin(z * 1.35)) - 0.1, 6.9 + 4.2 * k + 0.12 * wr * (1 - k), z
    if s > 30.0:
        k = (s - 30.0) / 4.4
        return 49.95 + 0.05 * k, 11.1 - 4.2 * k, z
    x = 24.1 + (s - 4.4)
    x = min(x, 49.85)
    edge = min(1, (x - 24.1) / 0.4) * min(1, (49.95 - x) / 0.4)
    return x, 11.06 + 0.2 * edge + hill(x, z) + 0.03 * wr * edge, z


add('bed', grid(70, 116, cover, 'cloth', lambda p, me: STRIPES[int((-p.center.y + 5.3) / 1.43) % len(STRIPES)], uv=2.4))


def fold(u, v):
    """The blanket turned back on itself, with gentle slopes like its collision shape."""
    z = 21.1 + v * 4.6
    y = 11.24 + 0.27 * (z - 21.1) / 2.1 if z < 23.2 else 11.51 - 0.70 * (z - 23.2) / 2.4
    droop = 1.6 * max(0, 1 - u * 25) + 1.6 * max(0, u * 25 - 24)
    return 24.05 + u * 25.85, y + 0.02 - droop + 0.02 * math.sin(u * 40), z


add('bed', grid(75, 12, fold, 'cloth', '#f1e6cf', uv=2.4))
for it in items('pillow'):
    fit('bed', it, pillow(it['size'][0] + 0.6, it['size'][1] + 0.5, it['size'][2] + 0.6))
for it in items('sock'):
    fit('bed', it, [at(o, 0, -0.6) for o in sock(4.6, it['color'])])

# ---------------------------------------------------------------- floor
ROWS = 40
verts, faces, uvs, tints = [], [], [], []


def tile(x0, x1, z0, z1, colour, uv):
    b = len(verts)
    verts.extend([P(x0, 0, z1), P(x1, 0, z1), P(x1, 0, z0), P(x0, 0, z0)])
    faces.append((b, b + 1, b + 2, b + 3))
    uvs.extend(uv)
    tints.extend([colour] * 4)


for r in range(ROWS):
    z0 = -40 + r * 2
    x = -50.0
    while x < 50:
        x1 = min(50, x + float(rng.uniform(14, 30)))
        if 50 - x1 < 6:
            x1 = 50
        lane, off, k = int(rng.integers(0, 5)) / 5, float(rng.random()), 0.80 + 0.24 * float(rng.random())
        c = tuple(np.array(srgb('#d6c0a4')) * k)
        tile(x, x1 - 0.05, z0, z0 + 1.95, c, [(lane + 0.19, off + x / 8), (lane + 0.19, off + x1 / 8), (lane + 0.01, off + x1 / 8), (lane + 0.01, off + x / 8)])
        x = x1
me = mesh_from('floor', verts, faces, False)
layer = me.uv_layers.new(name='UVMap')
for i, l in enumerate(layer.data):
    l.uv = uvs[me.loops[i].vertex_index]
floor = new_object('floor', me)
paint(floor, 'wood')
for i, l in enumerate(me.color_attributes['Tint'].data):
    l.color = (*tints[me.loops[i].vertex_index], 1)
add('floor', floor)
add('floor', solid_quad([(-50, -0.04, -40), (50, -0.04, -40), (50, -0.04, 40), (-50, -0.04, 40)], 'matte', '#2e1c10', (0, 1, 0)))

RUG = [(17.0, '#c4574d'), (15.4, '#f0dcb8'), (14.9, '#c4574d'), (12.0, '#e6b98c'), (8.2, '#3f7f7a'), (7.0, '#c4574d')]


def rug(u, v):
    a, r = u * 2 * math.pi, 0.01 + v * 17.02
    y = 0.36 if r < 7 else 0.335 if r < 12 else 0.315
    y += 0.035 * mnoise.noise(Vector((r * math.cos(a) * 0.9, r * math.sin(a) * 0.9, 0)))
    return r * math.cos(a), y if v < 0.985 else 0.02, r * math.sin(a)


def rug_tint(p, me):
    r = p.center.to_2d().length
    return next((c for lim, c in reversed(RUG) if r < lim), RUG[0][1])


add('floor', grid(96, 48, rug, 'cloth', rug_tint, uv=3.4), -2, 0, 16)
for i in range(150):
    a = i * 2 * math.pi / 150
    add('floor', box((1.1, 0.08, 0.22), 'cloth', '#f0dcb8', 0.03, 1), -2 + 17.4 * math.cos(a), 0.06, 16 + 17.4 * math.sin(a), -math.degrees(a) + float(rng.uniform(-9, 9)))
for i, it in enumerate(items('toy-block')):
    fit('floor', it, toy_block(it['size'][0], it['color'], i))
seat, back = items('chair-seat')[0], items('chair-back')[0]
add('floor', box(seat['size'], 'wood', '#c8b494', 0.35, 3), *seat['pos'])
add('floor', box((10.4, 0.7, 9.4), 'cloth', '#3f7f7a', 0.33, 3), seat['pos'][0], 9.35, seat['pos'][2])
add('floor', box(back['size'], 'wood', '#c8b494', 0.4, 3, swap=True), *back['pos'])
for it in items('chair-leg'):
    add('floor', spin([(0.3, -4.25), (0.42, -4.1), (0.55, 1), (0.6, 4.25)], 'wood', '#c8b494', 16), *it['pos'])
for x in (-10.5, -1.5):
    add('floor', box((0.8, 4, 0.8), 'wood', '#c8b494', 0.2), x, 10.5, 1.4)

# ---------------------------------------------------------------- other walls
add('walls', solid_quad([(-50, 0, -40), (-50, 0, 40), (-50, 50, 40), (-50, 50, -40)], 'plaster', WALL, (1, 0, 0)))
add('walls', solid_quad([(50, 0, -40), (50, 0, 40), (50, 50, 40), (50, 50, -40)], 'plaster', WALL, (-1, 0, 0)))
add('walls', solid_quad([(-50, 0, 40), (50, 0, 40), (50, 50, 40), (-50, 50, 40)], 'plaster', WALL, (0, 0, -1)))
add('walls', solid_quad([(-50, 50, -40), (50, 50, -40), (50, 50, 40), (-50, 50, 40)], 'plaster', CREAM, (0, -1, 0)))
for n in ('skirting-left', 'skirting-right', 'skirting-front'):
    it = items(n)[0]
    add('walls', box(it['size'], 'plastic', CREAM, 0.12, uv=2), *it['pos'])
it = items('door')[0]
x, y, z = it['pos']
add('walls', box(it['size'], 'plastic', CREAM, 0.1, uv=2.5), x, y, z)
for px in (-4.2, 4.2):
    for py, ph in ((-10.5, 14), (9, 19)):
        add('walls', box((6.4, ph, 0.3), 'plastic', shade(CREAM, 0.97), 0.13, uv=2.5), x + px, y + py, z - 0.32)
for px, w, py, h in ((-9.8, 1.6, 0, 41.6), (9.8, 1.6, 0, 41.6), (0, 21.2, 20.8, 1.6)):
    add('walls', box((w, h, 0.9), 'plastic', CREAM, 0.15, uv=2.5), x + px, y + py, z)
k = items('door-knob')[0]['pos']
add('walls', spin([(0, -0.7), (0.5, -0.62), (0.72, -0.2), (0.62, 0.15), (0.3, 0.35), (0.3, 0.8), (0.9, 0.85), (0.9, 1.0), (0, 1.0)], 'metal', '#d9a748', 24, 'Z'), *k)


def poster(w, h, kind):
    """Original drawings cut from coloured paper. Faces +z, hung with tape."""
    base = {'hills': '#f7c873', 'rocket': '#2f4a7a', 'fish': '#8fd0cf', 'car': '#f3e2bf'}[kind]
    out = [box((w, h, 0.06), 'paper', base, 0.02, 1)]
    level = [0.04]

    def cut(pts, colour):
        level[0] += 0.02
        n = len(pts)
        verts_ = [P(px * w / 2, py * h / 2, zz) for zz in (0.03, level[0]) for px, py in pts]
        fs = [tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
        out.append(solid(verts_, fs + [tuple(range(n))], 'paper', colour, 20))

    def disc(cx, cy, r, colour, n=22):
        cut([(cx + r * math.cos(a) * h / w, cy + r * math.sin(a)) for a in np.linspace(0, 2 * math.pi, n + 1)[:-1]], colour)
    if kind == 'hills':
        disc(0.3, 0.35, 0.32, '#ef6b3f')
        for c_, lift, ph in (('#7fa36b', 0.0, 0.3), ('#4f8a6a', -0.3, 2.1), ('#2f5f5a', -0.62, 4.0)):
            cut([(-0.96, -0.95), (0.96, -0.95)] + [(px, lift + 0.16 * math.sin(px * 3 + ph)) for px in np.linspace(0.96, -0.96, 15)], c_)
    elif kind == 'rocket':
        for i in range(9):
            disc(float(rng.uniform(-0.85, 0.85)), float(rng.uniform(-0.85, 0.9)), 0.03, '#fbeeb5', 6)
        cut([(-0.16, -0.75), (0, -0.98), (0.16, -0.75), (0.1, -0.5), (-0.1, -0.5)], '#f2b134')
        cut([(-0.5, -0.62), (-0.2, -0.1), (0.2, -0.1), (0.5, -0.62), (0.2, -0.5), (-0.2, -0.5)], '#e4572e')
        cut([(-0.22, -0.52), (0.22, -0.52), (0.27, 0.1), (0.17, 0.5), (0, 0.8), (-0.17, 0.5), (-0.27, 0.1)], '#f3ead8')
        disc(0, 0.18, 0.12, '#3fa7a0')
    elif kind == 'fish':
        for cx, cy, k_, c_ in ((-0.2, 0.35, 1, '#e4572e'), (0.3, -0.25, -1, '#f2b134')):
            cut([(cx - k_ * 0.62, cy + 0.2), (cx - k_ * 0.3, cy), (cx - k_ * 0.62, cy - 0.2)], c_)
            cut([(cx + 0.42 * math.cos(a), cy + 0.2 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 23)[:-1]], c_)
            disc(cx + k_ * 0.25, cy + 0.04, 0.04, '#2b2a33', 10)
        cut([(-0.96, -0.95), (0.96, -0.95)] + [(px, -0.75 + 0.05 * math.sin(px * 14)) for px in np.linspace(0.96, -0.96, 25)], '#e6c98c')
    else:
        cut([(-0.8, -0.35), (0.8, -0.35), (0.78, 0.02), (0.4, 0.1), (0.2, 0.42), (-0.3, 0.42), (-0.5, 0.1), (-0.8, 0.02)], '#3fa7a0')
        cut([(-0.34, 0.1), (0.3, 0.1), (0.14, 0.34), (-0.24, 0.34)], '#f3ead8')
        for cx in (-0.45, 0.45):
            disc(cx, -0.38, 0.24, '#2b2a33')
            disc(cx, -0.38, 0.10, '#f2b134')
    for sx in (-1, 1):
        out.append(at(box((1.5, 0.5, 0.03), 'plastic', '#e2cf94', 0.01, 1), sx * w * 0.44, h * 0.47, 0.06, roll=sx * -40))
    return out


add('walls', poster(12, 9, 'hills'), -49.9, 30, 0, 90, 0, 0)
add('walls', poster(8, 11, 'rocket'), -49.9, 31, 18, 90, 0, 0)
add('walls', poster(13, 9, 'fish'), 49.9, 33, -10, -90)
add('walls', poster(12, 8, 'car'), 49.9, 34, 12, -90)
add('walls', poster(9, 12, 'rocket'), 24, 30, 39.9, 180)
add('walls', poster(13, 9, 'hills'), -30, 31, 39.9, 180)

# ---------------------------------------------------------------- finish
# One hidden scrap of every material, so tracks can reuse them all.
scraps = join('materials', [at(solid_quad([(0, 0, 0), (0.1, 0, 0), (0.1, 0, 0.1), (0, 0, 0.1)], m, WHITE), 0, -9, 0) for m in MATS])
done = []
for name, parts in ZONES.items():
    ob = join(name, parts)
    done.append(light_uv(ob))
if 'check' in sys.argv:  # Only compare the layouts, change no files.
    sys.exit()
export_glb(os.path.join(MODELS, 'room.glb'), done + [scraps])
bpy.data.objects.remove(scraps)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'room.blend'))
print('DONE room', flush=True)
