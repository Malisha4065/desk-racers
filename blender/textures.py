"""Makes the repeating material textures. All of them tile without seams.

Noise is made by filtering random values in frequency space, which always
wraps around, so nothing here needs an outside texture or licence.
Run: blender -b -P blender/textures.py
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *  # noqa: E402,F403

rng = np.random.default_rng(7)


def noise(h, w, fy, fx, low=0.0):
    """Smooth tiling noise. fy and fx are the busiest detail per tile."""
    f = np.fft.rfft2(rng.standard_normal((h, w)))
    y = np.fft.fftfreq(h)[:, None] * h
    x = np.fft.rfftfreq(w)[None, :] * w
    d = (y / fy) ** 2 + (x / fx) ** 2
    f *= np.exp(-d) * (d > low ** 2)
    n = np.fft.irfft2(f, (h, w))
    return ((n - n.mean()) / n.std()).astype(np.float32)


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mix(a, b, t):
    return np.asarray(a) * (1 - t[..., None]) + np.asarray(b) * t[..., None]


def scratches(h, w, count, length, bend=0.15, angle=None):
    """Thin random scratches that wrap around the edges."""
    out = np.zeros((h, w), np.float32)
    for _ in range(count):
        n = int(rng.uniform(*length))
        a = rng.uniform(0, 2 * np.pi) if angle is None else angle + rng.normal(0, 0.25)
        t = np.arange(n)
        a = a + np.linspace(0, rng.normal(0, bend), n)
        x = (rng.uniform(0, w) + np.cumsum(np.cos(a))).astype(int) % w
        y = (rng.uniform(0, h) + np.cumsum(np.sin(a))).astype(int) % h
        s = rng.uniform(0.25, 1) * np.sin(np.pi * (t + 1) / (n + 1)) ** 0.4
        np.maximum.at(out, (y, x), s.astype(np.float32))
    return np.maximum(out, 0.45 * np.maximum(np.roll(out, 1, 0), np.roll(out, 1, 1)))


def normal_map(height, strength):
    dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) * strength
    dy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) * strength
    n = np.stack([-dx, -dy, np.ones_like(dx)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    return n * 0.5 + 0.5


def rough_metal(rough, metal=0.0):
    return np.stack([np.ones_like(rough), rough, np.full_like(rough, metal)], -1)


def half(a):
    return (a[::2, ::2] + a[1::2, ::2] + a[::2, 1::2] + a[1::2, 1::2]) / 4


def wood():
    """Honey-coloured desk wood made of glued strips. Grain runs along V."""
    n = 2048
    x = np.arange(n)[None, :] / n
    strips = 5
    strip = np.floor(x * strips).astype(int)[0]
    y_shift = rng.integers(0, n, strips)[strip]
    rows = (np.arange(n)[:, None] + y_shift[None, :]) % n
    cols = np.broadcast_to(np.arange(n)[None, :], (n, n))
    warp = (1.35 * noise(n, n, 1.1, 4) + 0.16 * noise(n, n, 4, 14))[rows, cols]
    rings = 0.5 + 0.5 * np.sin(2 * np.pi * (17 * x + 0.55 * warp))
    rings = rings ** 2.2
    fibre = noise(n, n, 9, 420)[rows, cols]
    fine = noise(n, n, 40, 900)
    pores = smooth(1.5, 2.6, noise(n, n, 26, 520)[rows, cols])
    tone = rng.uniform(-0.07, 0.07, strips)[strip][None, :]
    k = np.clip(0.16 + 0.42 * rings + 0.075 * fibre + 0.03 * fine + tone + 0.05 * noise(n, n, 3, 3), 0, 1)
    c = mix((0.86, 0.62, 0.38), (0.60, 0.35, 0.17), k)
    edge = np.abs(x * strips - np.round(x * strips))
    seam = np.broadcast_to(1 - smooth(0.0, 0.006, edge), (n, n))
    cuts = scratches(n, n, 150, (60, 700))
    scuffs = scratches(n, n, 500, (15, 120))
    c = mix(c, (0.30, 0.16, 0.08), np.clip(0.55 * pores + 0.5 * seam, 0, 1))
    c = mix(c, (0.93, 0.76, 0.55), np.clip(0.38 * cuts + 0.16 * scuffs, 0, 1))
    smudge = noise(n, n, 6, 6)
    rough = np.clip(0.40 + 0.05 * smudge + 0.03 * fibre + 0.25 * pores + 0.22 * cuts + 0.12 * scuffs + 0.2 * seam, 0.2, 0.95)
    height = 0.10 * fibre - 0.9 * pores - 0.8 * cuts - 0.35 * scuffs - 1.2 * seam - 0.12 * rings
    save_image('wood_color', c)
    save_image('wood_normal', normal_map(half(height), 0.55), False)
    save_image('wood_rough', rough_metal(half(rough)), False)


def paper_base(h, w, crumple=1.0):
    fibre = noise(h, w, h / 7, w / 7)
    folds = np.minimum(np.abs(noise(h, w, 4, 4)), np.abs(noise(h, w, 6, 5)))
    crease = (1 - smooth(0, 0.09, folds)) * smooth(-0.3, 1.2, noise(h, w, 3, 3))
    height = 0.16 * fibre + crumple * (0.9 * noise(h, w, 5, 5) * 2 - 0.9 * crease)
    c = np.ones((h, w, 3)) * (0.95, 0.915, 0.835)
    c *= (1 + 0.012 * fibre + 0.012 * noise(h, w, 4, 4) - 0.05 * crease * crumple)[..., None]
    return c, height, fibre


def road():
    """Paper road coloured in by hand. U goes across 6 m, V along 8 m."""
    h, w = 2048, 1536
    c, height, fibre = paper_base(h, w)
    u = np.arange(w)[None, :] / w * 6
    v = np.arange(h)[:, None] / h * 8
    wax = noise(h, w, h / 5, w / 5)
    wob = 0.016 * noise(h, w, 9, 1)
    strokes = np.sin(2 * np.pi * (u * 7 + v * 9) + 1.4 * noise(h, w, 12, 12))
    for side in (0, 1):
        d = u if side == 0 else 6 - u
        band = smooth(0.09, 0.13, d + wob) * (1 - smooth(0.52, 0.57, d + wob * 1.5))
        block = np.floor(v + 0.02 * noise(h, w, 30, 3)).astype(int) % 2
        # Crayon only sticks to the high points of the paper.
        crayon = band * np.where(block == side % 1, 1, 0) * smooth(-1.25, 0.2, wax + 0.55 * strokes)
        c = mix(c, (0.90, 0.24, 0.15), 0.93 * crayon)
        line = np.exp(-((d - 0.55 + wob * 1.5) / 0.022) ** 2) * smooth(-1.6, -0.2, wax)
        c = mix(c, (0.23, 0.22, 0.25), 0.62 * line)
        height = height + 0.35 * crayon
    # Blue felt pen dashes, darker where strokes overlap.
    along = v % 4
    pen = smooth(0.95, 1.0, along + 0.05 * wax) * (1 - smooth(2.9, 2.96, along + 0.02 * wax))
    mid = np.abs(u - 3 + wob)
    pen = pen * (1 - smooth(0.085, 0.10, mid + 0.006 * fibre))
    c = mix(c, (0.17, 0.38, 0.68), pen * (0.80 + 0.14 * (np.sin(u * 95 + wob * 30) > 0.55)))
    tyre = noise(h, w, 3, 30) * np.exp(-((np.abs(u - 3) - 1.1) / 0.8) ** 2)
    c = c * (1 - 0.05 * np.clip(tyre, 0, 2))[..., None]
    save_image('road_color', c)
    save_image('road_normal', normal_map(half(height), 0.42), False)


def cloth():
    n, threads = 1024, 40
    y, x = np.mgrid[0:n, 0:n] / n * threads
    jitter = 0.06 * noise(n, n, 30, 30)
    a, b = np.abs(np.sin(np.pi * (x + jitter))), np.abs(np.sin(np.pi * (y + jitter)))
    over = (np.floor(x) + np.floor(y)) % 2
    lift = 0.5 + 0.5 * np.cos(np.pi * ((np.where(over, y, x) % 1) * 2 - 1))
    height = np.where(over, a, b) * (0.55 + 0.45 * lift)
    fuzz = noise(n, n, 300, 300)
    warp = np.where(over, 1.0, 0.0)
    c = mix((0.90, 0.90, 0.90), (1.0, 1.0, 1.0), warp)  # The model adds the colour.
    c = c * (0.58 + 0.42 * height + 0.05 * fuzz + 0.03 * noise(n, n, 40, 3))[..., None]
    save_image('cloth_color', c)
    save_image('cloth_normal', normal_map(height + 0.05 * fuzz, 2.2), False)


def plastic():
    """Fine wear for paint, plastic and rubber. Colour comes from the material."""
    n = 1024
    s = np.maximum(scratches(n, n, 90, (40, 420)), 0.5 * scratches(n, n, 500, (8, 70)))
    grime = noise(n, n, 7, 7)
    c = np.ones((n, n, 3)) * (0.93 + 0.035 * noise(n, n, 10, 10) * 0.5 + 0.07 * s)[..., None]
    save_image('wear_color', c)
    save_image('wear_rough', rough_metal(np.clip(0.36 + 0.05 * grime + 0.3 * s, 0.1, 1)), False)
    save_image('wear_normal', normal_map(half(-s + 0.10 * noise(n, n, 200, 200)), 0.35), False)


def wall():
    n = 1024
    bumps = noise(n, n, 60, 60) + 0.5 * noise(n, n, 140, 140)
    c = np.ones((n, n, 3)) * (0.96, 0.95, 0.92) * (1 + 0.012 * noise(n, n, 5, 5) + 0.006 * bumps)[..., None]
    save_image('wall_color', half(c))
    save_image('wall_normal', normal_map(half(bumps), 0.16), False)


# Simple pen-stroke digits, so no font is needed.
GLYPHS = {
    '0': [[(.5, 1), (.15, .8), (.12, .3), (.45, 0), (.82, .25), (.85, .75), (.5, 1)]],
    '1': [[(.25, .75), (.55, 1), (.52, 0)]],
    '2': [[(.15, .75), (.45, 1), (.82, .78), (.6, .45), (.12, .02), (.88, .05)]],
    '3': [[(.15, .92), (.55, 1), (.8, .78), (.42, .55), (.85, .3), (.5, 0), (.12, .12)]],
    '4': [[(.62, 0), (.66, 1), (.1, .35), (.92, .36)]],
    '5': [[(.82, .98), (.25, .97), (.2, .58), (.6, .62), (.85, .32), (.5, 0), (.12, .1)]],
    '6': [[(.72, .98), (.3, .65), (.15, .25), (.5, 0), (.82, .22), (.6, .5), (.2, .35)]],
    '7': [[(.12, .97), (.88, .98), (.4, 0)]],
    '8': [[(.5, .52), (.18, .78), (.5, 1), (.8, .78), (.5, .52), (.15, .22), (.5, 0), (.85, .24), (.5, .52)]],
    '9': [[(.8, .7), (.45, .5), (.18, .75), (.5, 1), (.8, .8), (.72, 0)]],
    '+': [[(.5, .8), (.5, .15)], [(.15, .48), (.85, .48)]],
    '-': [[(.15, .48), (.85, .48)]],
    '=': [[(.15, .62), (.85, .64)], [(.15, .35), (.85, .34)]],
}


def pen(img, pts, colour, width, wobble=1.2):
    h, w = img.shape[:2]
    pts = np.array(pts, float) + rng.normal(0, wobble, (len(pts), 2))
    # Round the corners a little, as a real hand does.
    for _ in range(3):
        a, b = pts[:-1], pts[1:]
        pts = np.concatenate([[pts[0]], np.stack([a * .75 + b * .25, a * .25 + b * .75], 1).reshape(-1, 2), [pts[-1]]])
    for (x0, y0), (x1, y1) in zip(pts[:-1], pts[1:]):
        for t in np.linspace(0, 1, int(np.hypot(x1 - x0, y1 - y0) / 1.5) + 2):
            x, y = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
            r = int(width + 2)
            i0, i1, j0, j1 = int(y) - r, int(y) + r + 1, int(x) - r, int(x) + r + 1
            if i0 < 0 or j0 < 0 or i1 > h or j1 > w:
                continue
            yy, xx = np.mgrid[i0:i1, j0:j1]
            k = np.clip(width / 2 + 0.7 - np.hypot(yy - y, xx - x), 0, 1) * 0.55
            img[i0:i1, j0:j1] = img[i0:i1, j0:j1] * (1 - k[..., None]) + np.array(colour) * k[..., None]


def homework():
    """The open homework page: sums, a wrong answer, and a doodle of a car."""
    h, w = 1024, 1440
    c, height, _ = paper_base(h, w, 0.35)
    for i in range(16):
        y = 70 + i * 58
        c[y:y + 2] = c[y:y + 2] * 0.45 + np.array((0.45, 0.62, 0.82)) * 0.55
    c[:, 150:153] = c[:, 150:153] * 0.4 + np.array((0.86, 0.35, 0.35)) * 0.6
    ink, red = (0.17, 0.20, 0.42), (0.82, 0.13, 0.12)

    def write(text, x, y, size, colour, width=5):
        for ch in text:
            for stroke in GLYPHS.get(ch, []):
                pen(c, [(x + p * size * 0.62, y + q * size) for p, q in stroke], colour, width)
            x += size * 0.78

    for (text, x, y) in (('7+5=12', 200, 830), ('9-4=5', 200, 714), ('8+6=15', 200, 598), ('3+3=6', 200, 482)):
        write(text, x, y, 68, ink)
    pen(c, [(430, 585), (520, 690)], red, 6)
    write('14', 545, 602, 76, red, 6)
    for x, y in ((500, 850), (450, 734), (450, 500)):
        pen(c, [(x, y + 20), (x + 18, y), (x + 60, y + 58)], red, 6)
    car = [(760, 250), (770, 340), (880, 365), (950, 460), (1130, 460), (1200, 365), (1330, 345), (1340, 250), (760, 250)]
    pen(c, car, ink, 6)
    pen(c, [(905, 368), (965, 440), (1115, 440), (1170, 368), (905, 368)], ink, 4)
    for cx in (880, 1220):
        pen(c, [(cx + 52 * np.cos(a), 246 + 52 * np.sin(a)) for a in np.linspace(0, 6.6, 18)], ink, 6)
    for y in (300, 340, 380):
        pen(c, [(640, y), (715, y + 4)], ink, 4)
    save_image('homework_color', c)
    save_image('homework_normal', normal_map(half(height), 0.3), False)


def sheet():
    """One picture with everything side by side, for checking."""
    names = ['wood_color', 'road_color', 'cloth_color', 'homework_color', 'wear_rough', 'wood_normal', 'road_normal', 'wood_rough']
    tiles = []
    for name in names:
        a = pixels(bpy.data.images[name])[..., :3]
        s = min(a.shape[:2])
        a = a[:s, :s]
        i = (np.arange(480) * s / 480).astype(int)
        tiles.append(a[i][:, i])
    save_image('sheet', np.concatenate([np.concatenate(tiles[4:], 1), np.concatenate(tiles[:4], 1)], 0), folder=OUT)


if __name__ == '__main__':
    reset_scene()
    for make in (wood, road, cloth, plastic, wall, homework, sheet):
        make()
        print('MADE', make.__name__, flush=True)
