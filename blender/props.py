"""Every finished object in the room, built to fit the game's collision shapes.

Objects are modelled around their own origin in game axes and then placed by
Zone.add. Colours are vertex colours, so each kind of surface needs only one
material in the game.
"""
import hashlib
import math

from common import *  # noqa: F401,F403
from mathutils import Euler, Quaternion, noise as mnoise

rng = np.random.default_rng(11)
MATS = {}
TILE = {'wood': 8, 'plastic': 1.5, 'matte': 1.5, 'paper': 6, 'plaster': 6, 'cloth': 1.6, 'wool': 3.2, 'metal': 1.5}
WHITE = '#ffffff'


def tinted(name, colour, rough=None, normal=None, value=None, strength=0.7):
    """Textured material multiplied by the vertex colour called Tint."""
    m = textured(name, colour, rough, normal, strength=strength)
    nt = m.node_tree
    bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    if value is not None:
        bsdf.inputs['Roughness'].default_value = value
    vc = nt.nodes.new('ShaderNodeVertexColor')
    vc.layer_name = 'Tint'
    links = bsdf.inputs['Base Color'].links
    if links:
        mix = nt.nodes.new('ShaderNodeMix')
        mix.data_type, mix.blend_type = 'RGBA', 'MULTIPLY'
        mix.inputs[0].default_value = 1
        nt.links.new(links[0].from_socket, mix.inputs[6])
        nt.links.new(vc.outputs[0], mix.inputs[7])
        nt.links.new(mix.outputs[2], bsdf.inputs['Base Color'])
    else:
        nt.links.new(vc.outputs[0], bsdf.inputs['Base Color'])
    MATS[name] = m
    return m


def load_materials():
    t = {n: load_image(n, n.endswith('color')) for n in (
        'wood_color', 'wood_normal', 'wood_rough', 'road_color', 'road_normal', 'cloth_color', 'cloth_normal',
        'wear_color', 'wear_rough', 'wear_normal', 'wall_color', 'wall_normal', 'homework_color', 'homework_normal')}
    tinted('wood', t['wood_color'], t['wood_rough'], t['wood_normal'])
    tinted('plastic', t['wear_color'], t['wear_rough'], t['wear_normal'], strength=0.6)
    tinted('matte', t['wear_color'], None, t['wear_normal'], 0.8, 0.5)
    tinted('paper', t['wall_color'], None, None, 0.9)
    tinted('plaster', t['wall_color'], None, t['wall_normal'], 0.93)
    tinted('cloth', t['cloth_color'], None, t['cloth_normal'], 0.95)
    tinted('metal', None, None, None, 0.3)
    next(n for n in MATS['metal'].node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Metallic'].default_value = 1
    tinted('juice', None, None, None, 0.06)
    MATS['road'] = textured('road', t['road_color'], None, t['road_normal'])
    MATS['homework'] = textured('homework', t['homework_color'], None, t['homework_normal'])
    for n in ('road', 'homework'):
        next(x for x in MATS[n].node_tree.nodes if x.type == 'BSDF_PRINCIPLED').inputs['Roughness'].default_value = 0.9


def paint(ob, mat, colour=WHITE, vary=0.0, uv=None, swap=False):
    """Gives an object one material, one tint and tiled texture coordinates.
    colour may be a function of (polygon, mesh) that returns a hex colour."""
    me = ob.data
    me.materials.clear()
    me.materials.append(MATS[mat])
    old = me.color_attributes.get('Tint')
    if old:
        me.color_attributes.remove(old)
    layer = me.color_attributes.new('Tint', 'FLOAT_COLOR', 'CORNER')
    me.color_attributes.active_color = layer
    k = 1 + float(rng.uniform(-vary, vary)) if vary else 1
    if callable(colour):
        a = np.ones((len(me.loops), 4), np.float32)
        for poly in me.polygons:
            a[list(poly.loop_indices), :3] = np.array(srgb(colour(poly, me))) * k
    else:
        a = np.ones((len(me.loops), 4), np.float32)
        a[:, :3] = np.array(srgb(colour)) * k
    layer.data.foreach_set('color', a.ravel())
    if uv != 0 and not me.uv_layers:
        box_uv(ob, uv or TILE.get(mat, 1.5), swap=swap, offset=tuple(rng.uniform(0, 1, 2)))
    elif not me.uv_layers:
        me.uv_layers.new(name='UVMap')
    return ob


def at(ob, x=0, y=0, z=0, yaw=0, pitch=0, roll=0):
    """Moves an object. Angles are the game's rot = [pitch, yaw, roll] in degrees."""
    q = game_quat(pitch, yaw, roll)
    ob.data.transform(q.to_matrix().to_4x4())
    ob.data.transform(Matrix.Translation(P(x, y, z)))
    return ob


def game_quat(x, y, z):
    """Three.js Euler order XYZ in degrees, as a Blender quaternion."""
    q = Quaternion((1, 0, 0), math.radians(x)) @ Quaternion((0, 1, 0), math.radians(y)) @ Quaternion((0, 0, 1), math.radians(z))
    return Quaternion((q.w, q.x, -q.z, q.y))


def place_quat(ob, pos, quat):
    x, y, z, w = quat
    ob.data.transform(Quaternion((w, x, -z, y)).to_matrix().to_4x4())
    ob.data.transform(Matrix.Translation(P(*pos)))
    return ob


def box(size, mat, colour, r=0.05, seg=2, **kw):
    r = min(r, min(size) * 0.49)
    return paint(rounded_box('box', size, r, seg), mat, colour, **kw)


def spin(profile, mat, colour, steps=24, axis='Y', **kw):
    """axis 'Y' is upright in the game, 'Z' lies along the game's z."""
    return paint(lathe('spin', profile, steps, 'Z' if axis == 'Y' else 'Y' if axis == 'Z' else 'X'), mat, colour, **kw)


def pipe(points, radius, mat, colour, sides=8, closed=False, **kw):
    return paint(tube('pipe', [P(*p) for p in points], radius, sides, closed), mat, colour, **kw)


def grid(nx, nz, fn, mat, colour, uv=None, flip_up=True):
    """Surface from fn(u, v) -> (x, y, z) in game axes, with u and v from 0 to 1."""
    verts = [P(*fn(i / nx, j / nz)) for j in range(nz + 1) for i in range(nx + 1)]
    faces = [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(nz) for i in range(nx)]
    me = mesh_from('grid', verts, faces)
    if flip_up and sum(p.normal.z * p.area for p in me.polygons) < 0:
        me.flip_normals()
    ob = new_object('grid', me)
    if uv == 'unit':
        layer = me.uv_layers.new(name='UVMap')
        for lo in me.loops:
            v = lo.vertex_index
            layer.data[lo.index].uv = ((v % (nx + 1)) / nx, (v // (nx + 1)) / nz)
    return paint(ob, mat, colour, uv=0 if uv == 'unit' else uv)


def solid(verts, faces, mat, colour, smooth=40, **kw):
    ob = new_object('solid', mesh_from('solid', verts, faces))
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(ob.data)
    bm.free()
    smooth_by_angle(ob, smooth)
    return paint(ob, mat, colour, **kw)


def drop_bottom(ob):
    """Removes faces nobody can see, so they do not use light texture space."""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.z < -0.9], context='FACES')
    bm.to_mesh(ob.data)
    bm.free()
    return ob


def shade(hex_, k):
    c = [int(hex_[i:i + 2], 16) for i in (1, 3, 5)]
    return '#' + ''.join(f'{int(max(0, min(255, v * k))):02x}' for v in c)


# --- Stationery

def pencil(length, colour):
    """Lies along z, centred on its own middle."""
    a, rows, steps, cone, tip = 0.35, [], 36, 0.62, -length / 2
    for i in range(steps):
        t = 2 * math.pi * (i + 0.5) / steps
        m = (t + math.pi / 6) % (math.pi / 3) - math.pi / 6
        hexr = min(a / math.cos(m), a * 1.115)
        rows.append([(0.03, tip), (0.085, tip + 0.10), (0.085, tip + 0.085 / cone), (hexr, tip + hexr / cone), (hexr, length / 2 - 0.82)])
    k = len(rows[0])
    verts = [(r * math.sin(2 * math.pi * (i + 0.5) / steps), z, r * math.cos(2 * math.pi * (i + 0.5) / steps)) for i, row in enumerate(rows) for r, z in row]

    def part(cols, cap):
        faces = [(i * k + q, ((i + 1) % steps) * k + q, ((i + 1) % steps) * k + q + 1, i * k + q + 1) for i in range(steps) for q in cols]
        if cap:
            faces.append(tuple(i * k for i in range(steps)))
        used = sorted({v for f in faces for v in f})
        new = {v: n for n, v in enumerate(used)}
        return [verts[v] for v in used], [tuple(new[v] for v in f) for f in faces]

    e = length / 2
    ridge = [(0.0, e - 0.86), (0.36, e - 0.86)] + [(0.372 if q % 2 else 0.352, e - 0.84 + q * 0.055) for q in range(9)] + [(0.345, e - 0.38), (0.0, e - 0.38)]
    out = [
        solid(*part((0, 1), True), 'plastic', '#2a2a2e', 24),
        solid(*part((2,), False), 'wood', '#ffeec8', 24, uv=2.2),
        solid(*part((3,), False), 'plastic', colour, 24, uv=2.2),
        spin(ridge, 'metal', '#d9a748', 20, 'Z'),
        spin([(0, e - 0.4), (0.325, e - 0.4), (0.33, e - 0.12), (0.29, e - 0.03), (0.18, e), (0, e + 0.01)], 'matte', '#e58b9c', 16, 'Z'),
    ]
    # An axis marked 'Z' in lathe terms points the other way in the game.
    return out


def eraser():
    return [box((3, 1.2, 1.6), 'matte', '#e58b9c', 0.2, 4), at(box((1.7, 1.27, 1.67), 'plastic', '#2f5f9e', 0.17, 3), -0.56, 0.025),
            at(box((0.42, 1.285, 1.685), 'paper', '#f3ead8', 0.175, 3), -0.56, 0.03)]


def notebook(w=9.0, d=6.4):
    """Origin on the desk under its middle."""
    out = [at(box((w, 0.07, d), 'plastic', '#3fa7a0', 0.02), 0, 0.035), at(box((w - 0.16, 0.26, d - 0.16), 'paper', '#f3ead8', 0.02), 0, 0.2)]

    def page(u, v):
        c = max(0, (u - 0.72) / 0.28 + (0.28 - v) / 0.28 - 0.55)
        lift = 0.34 * c ** 2 + 0.02 * math.sin(u * 9) * math.sin(v * 7)
        return (u - 0.5) * (w - 0.2) - 0.18 * c ** 2, 0.36 + max(0, lift), -(v - 0.5) * (d - 0.2) - 0.12 * c ** 2
    out.append(grid(26, 18, page, 'homework', WHITE, 'unit'))
    for i in range(22):
        x = (i - 10.5) * 0.4
        out.append(pipe([(x, 0.20 + 0.27 * math.cos(a), -d / 2 + 0.06 - 0.27 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 11)[:-1]], 0.028, 'metal', '#c8c4bc', 5, True))
    return out


def pouch():
    n, m, verts, faces = 40, 28, [], []
    for i in range(n + 1):
        t = -1 + 2 * i / n
        e = max(0.0, 1 - abs(t) ** 5) ** 0.42
        for j in range(m):
            a = 2 * math.pi * j / m
            c, s = math.cos(a), math.sin(a)
            y = 0.72 * math.copysign(abs(s) ** 0.75, s) * (0.35 + 0.65 * e)
            z = 1.05 * math.copysign(abs(c) ** 0.8, c) * (0.86 + 0.14 * e)
            puff = 1 + 0.07 * mnoise.noise(Vector((t * 2.4, c * 1.5, s * 1.5))) + 0.03 * mnoise.noise(Vector((t * 7, c * 3, s * 3)))
            verts.append(P(2.15 * t, 0.70 + max(-0.69, y * puff), z * puff))
    faces = [(i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j) for i in range(n) for j in range(m)]
    faces += [tuple(range(m)), tuple(n * m + j for j in range(m))]
    out = [solid(verts, faces, 'cloth', '#4a8f86', 70), at(box((3.5, 0.07, 0.42), 'matte', '#2b2a33', 0.03), 0, 1.43)]
    for i in range(38):
        out.append(at(box((0.05, 0.05, 0.13), 'metal', '#d9a748', 0.012, 1), (i - 18.5) * 0.088, 1.475, 0.035 if i % 2 else -0.035))
    out += [at(box((0.26, 0.12, 0.26), 'metal', '#d9a748', 0.04), -1.35, 1.51), at(box((0.5, 0.035, 0.15), 'metal', '#d9a748', 0.015), -1.62, 1.53, 0.12, -20)]
    return out


def crayon(colour='#d63a26', wrap='#f2b134'):
    return [spin([(0, -1.32), (0.13, -1.32), (0.17, -1.27), (0.235, -0.92), (0.28, -0.90), (0.28, 1.05), (0.24, 1.10), (0, 1.10)], 'plastic', colour, 20, 'Z'),
            spin([(0.27, -0.72), (0.292, -0.72), (0.292, 0.92), (0.27, 0.92)], 'paper', wrap, 20, 'Z')]


def ruler(length, width, thick=0.25, colour='#f0b83c'):
    """Lies along z, top at y = 0, with inked marks down one side."""
    out = [at(box((width, thick, length), 'plastic', colour, 0.05), 0, -thick / 2)]
    n = int((length - 0.4) / 0.2)
    for i in range(n + 1):
        w = 0.9 if i % 10 == 0 else 0.62 if i % 5 == 0 else 0.36
        z = -length / 2 + 0.2 + i * 0.2
        for s in (-1, 1):
            out.append(grid(1, 1, lambda u, v: (s * (width / 2 - 0.08 - u * w), 0.004, z + (v - 0.5) * 0.04), 'matte', '#3a2a1e'))
    return out


def book(w, h, d, colour, band=None, spine='-x', open_=False):
    """Lies flat: w along x, h thick, d along z, centred. Spine on one long side."""
    c = 0.09 if h < 3 else 0.12
    band = band or shade(colour, 1.5)
    out = [at(box((w, c, d), 'paper', colour, 0.035), 0, h / 2 - c / 2), at(box((w, c, d), 'paper', colour, 0.035), 0, -h / 2 + c / 2)]
    s = -1 if spine == '-x' else 1
    out.append(at(box((w - 0.32, h - 2 * c + 0.01, d - 0.28), 'paper', '#efe4cc', 0.02, 1, uv=2), -s * 0.03))

    def back(u, v):
        a = (u - 0.5) * math.pi * 0.9
        return s * (w / 2 - 0.06 + 0.16 * math.cos(a)), math.sin(a) / math.sin(math.pi * 0.45) * h / 2 * 0.99, (v - 0.5) * d

    def tint(poly, me):
        z = abs(poly.center.y) / (d / 2)
        return band if 0.70 < z < 0.78 or 0.84 < z < 0.87 else colour
    g = grid(8, 30, back, 'paper', tint, flip_up=False)
    if (g.data.polygons[len(g.data.polygons) // 2].normal.x > 0) != (s > 0):
        g.data.flip_normals()
    out.append(g)
    return out


# --- Room pieces

def pot(r, h):
    k = r / 1.7
    prof = [(0, 0.02), (0.68 * r, 0.02), (0.72 * r, 0.09), (0.86 * r, h * 0.74), (0.98 * r, h * 0.75), (r, h * 0.78), (r, h * 0.97), (0.97 * r, h), (0.88 * r, h), (0.85 * r, h * 0.97), (0.84 * r, h * 0.85), (0, h * 0.86)]
    return [spin(prof, 'matte', '#c2673f', 36), spin([(0, h * 0.89), (0.5 * r, h * 0.885), (0.845 * r, h * 0.87)], 'matte', '#4a3323', 20)]


def leaves(count, reach, tall, base_y, width=0.30, colour='#5c9247'):
    out = []
    for i in range(count):
        a, up, far = i * 2.4, tall * (0.7 + 0.6 * rng.random()), reach * (0.5 + 0.7 * rng.random())

        def leaf(u, v):
            w = width * math.sin(math.pi * min(1, v * 0.93 + 0.07)) ** 0.7
            r, q = 0.2 + far * v ** 1.7, (u - 0.5) * 2
            return r * math.cos(a) - q * w * math.sin(a), base_y + up * (v - 0.32 * v ** 3) + abs(q) * 0.09, r * math.sin(a) + q * w * math.cos(a)
        o = grid(2, 8, leaf, 'plastic', shade(colour, 0.85 + 0.3 * rng.random()))
        m = o.modifiers.new('t', 'SOLIDIFY')
        m.thickness = 0.05
        out.append(apply_modifiers(o))
    return out


def lamp():
    """Origin on the desk under the base. Matches the lamp in src/room/room.js."""
    red = '#e4572e'
    out = [spin([(0, 0), (2.5, 0), (2.6, 0.12), (2.55, 0.45), (2.2, 0.7), (0.6, 0.85), (0.5, 1.1), (0, 1.1)], 'plastic', red, 40),
           spin([(0, 0.8), (0.33, 0.8), (0.33, 13.3), (0, 13.3)], 'metal', '#c9b48a', 16),
           at(spin([(0, -0.5), (0.62, -0.5), (0.7, -0.35), (0.7, 0.35), (0.62, 0.5), (0, 0.5)], 'plastic', red, 20, 'Z'), 0, 13.4),
           pipe([(0, 13.4, 0), (2.6, 14.7, 0), (5.3, 15.7, 0)], 0.26, 'metal', '#c9b48a', 12)]
    shade_ = [(0.5, 2.0), (0.75, 1.9), (0.9, 1.4), (2.25, -0.9), (2.32, -1.2), (2.22, -1.2), (2.14, -0.9), (0.8, 1.2), (0, 1.3)]
    out.append(at(spin(shade_, 'plastic', '#f2b134', 36), 5.6, 14.6))
    out.append(at(spin([(0, 1.2), (0.45, 1.1), (0.5, 0.4), (0.85, -0.1), (0.7, -0.6), (0, -0.85)], 'plastic', '#fff3d6', 20), 5.6, 14.6))
    out.append(pipe([(-2.4, 0.2, 0.4), (-4, 0.12, 1.6), (-6, 0.12, 1.1), (-8, 0.12, -1.5), (-10, 0.12, -4), (-11.9, 0.12, -7), (-12.3, 0.12, -11.4)], 0.11, 'matte', '#33302e', 6))
    return out


def cup(r=2.0, h=5.0, colour='#3fa7a0', band='#f3ead8'):
    prof = [(0, 0), (r * 0.94, 0), (r, 0.12), (r, h * 0.3), (r, h * 0.42), (r, h - 0.08), (r * 0.97, h), (r * 0.9, h), (r * 0.88, h - 0.1), (r * 0.88, 0.4), (0, 0.4)]
    return [spin(prof, 'plastic', lambda p, me: band if h * 0.3 < p.center.z < h * 0.42 and p.normal.to_2d().length > 0.9 and p.center.to_2d().length > r * 0.9 else colour, 40)]


def pillow(w, h, d, colour='#fbf6ea'):
    def surf(sign):
        def f(u, v):
            a, b = u * 2 - 1, v * 2 - 1
            e = (max(0, 1 - abs(a) ** 3.2) * max(0, 1 - abs(b) ** 3.2)) ** 0.42
            pinch = 1 - 0.07 * (a * a + b * b) * 0.5
            wr = 0.05 * mnoise.noise(Vector((a * 3, b * 3, sign))) * e
            return a * w / 2 * pinch, sign * e * h / 2 + wr, b * d / 2 * pinch
        return f
    top = grid(28, 22, surf(1), 'cloth', colour, uv=2.4)
    bot = grid(28, 22, surf(-1), 'cloth', colour, uv=2.4)
    bot.data.flip_normals()
    edge = []
    for s in np.linspace(0, 1, 60, endpoint=False):
        q = s * 4
        i, t = int(q), q - int(q)
        a, b = [(2 * t - 1, -1), (1, 2 * t - 1), (1 - 2 * t, 1), (-1, 1 - 2 * t)][i]
        pinch = 1 - 0.07 * (a * a + b * b) * 0.5
        edge.append((a * w / 2 * pinch, 0, b * d / 2 * pinch))
    return [top, bot, pipe(edge, 0.09, 'cloth', '#7fa6c9', 6, True, uv=1)]


def sock(length, colour):
    """Lies flat on the floor, along x."""
    path = [(-0.5, 0.30), (-0.25, 0.26), (0.0, 0.14), (0.16, -0.02), (0.30, -0.14), (0.44, -0.20), (0.52, -0.21)]
    n, m, verts, faces = 26, 16, [], []
    pts = [Vector(p) for p in path]
    for i in range(n + 1):
        t = i / n * (len(pts) - 1)
        k = min(int(t), len(pts) - 2)
        f = t - k
        c = pts[k].lerp(pts[k + 1], f)
        d = (pts[k + 1] - pts[k]).normalized()
        w = (0.115 + 0.03 * math.sin(math.pi * min(1, i / n * 1.3))) * (max(0.02, 1 - ((i / n - 0.86) / 0.14) ** 2) ** 0.5 if i / n > 0.86 else 1)
        for j in range(m):
            a = 2 * math.pi * j / m
            bump = 1 + 0.12 * mnoise.noise(Vector((i * 0.35, math.cos(a), math.sin(a))))
            x, z = c.x - d.y * w * math.cos(a) * bump, c.y + d.x * w * math.cos(a) * bump
            verts.append(P(x * length, max(0.0, 0.055 + 0.085 * math.sin(a) * bump * w / 0.13) * length, z * length))
    faces = [(i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j) for i in range(n) for j in range(m)]
    faces += [tuple(range(m)), tuple(n * m + j for j in range(m))]

    def tint(poly, me):
        i = poly.vertices[0] // m
        return '#f6efe0' if i >= n * 0.88 or i in (1, 2, 5, 6) else colour
    return [solid(verts, faces, 'cloth', tint, 80, uv=0.9)]


def toy_block(size, colour, mark):
    out = [box((size, size, size), 'wood', '#f3dcae', 0.16, 3, uv=5)]
    h = size / 2
    for face in range(5):
        parts = [box((size * 0.72, 0.05, size * 0.72), 'plastic', colour, 0.02, 1)]
        k = [3, 4, 5, 24][(mark + face) % 4]
        star = (mark + face) % 4 == 2
        pts = []
        for i in range(k * 2 if star else k):
            a = 2 * math.pi * i / (k * 2 if star else k) + math.pi / 2
            r = size * (0.27 if not star or i % 2 == 0 else 0.12)
            pts.append((r * math.cos(a), r * math.sin(a)))
        n = len(pts)
        verts = [P(x, y, z) for y in (0.02, 0.06) for x, z in pts]
        parts.append(solid(verts, [tuple(range(n)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], 'plastic', '#fbf3df', 20))
        rot = [(0, 0), (90, 0), (-90, 0), (0, 90), (0, -90)][face]
        for p in parts:
            at(p, 0, h, 0)
            p.data.transform(game_quat(rot[0], 0, rot[1]).to_matrix().to_4x4())
        out += parts
    return out


def curtain(width, y0, y1, colour, folds=7):
    def f(u, v):
        s = math.sin(u * folds * 2 * math.pi) * (0.32 + 0.12 * v) + 0.10 * math.sin(u * 23 + v * 3)
        return (u - 0.5) * width * (1 - 0.10 * math.sin(math.pi * v)), y1 + (y0 - y1) * v, s
    o = grid(folds * 12, 10, f, 'cloth', lambda p, me: colour, uv=3, flip_up=False)
    if sum(p.normal.y * p.area for p in o.data.polygons) > 0:
        o.data.flip_normals()
    m = o.modifiers.new('t', 'SOLIDIFY')
    m.thickness = 0.06
    return [apply_modifiers(o)]


def light_uv(ob, margin=0.0012):
    """Second texture layout with no overlaps, for the baked light."""
    layer = ob.data.uv_layers.new(name='Light')
    ob.data.uv_layers.active = layer
    activate(ob)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=margin, area_weight=0.6)
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.average_islands_scale()
    bpy.ops.uv.pack_islands(margin=margin, rotate=True)
    bpy.ops.object.mode_set(mode='OBJECT')
    ob.data.uv_layers['UVMap'].active_render = True
    # Same print means same layout, so light baked earlier still fits.
    uv = np.empty(len(ob.data.loops) * 2, np.float32)
    ob.data.uv_layers['Light'].data.foreach_get('uv', uv)
    print('LAYOUT', ob.name, hashlib.md5(np.round(uv, 4).tobytes()).hexdigest()[:10], flush=True)
    print('TRIANGLES', ob.name, sum(len(p.vertices) - 2 for p in ob.data.polygons), 'materials', len(ob.data.materials), flush=True)
    return ob
