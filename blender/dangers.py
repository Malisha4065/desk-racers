"""The moving dangers: a cat's paw, a ball of wool and a sliding book.

Run: blender/run.sh dangers.py     -> public/models/dangers.glb
Each one is built around the centre of its collision ball.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from props import *  # noqa: E402,F403

reset_scene() if 'reset_scene' in globals() else bpy.ops.wm.read_factory_settings(use_empty=True)
load_materials()


def ball(r, mat, color, segs=18, squash=(1, 1, 1)):
    prof = [(r * math.sin(a), -r * math.cos(a)) for a in np.linspace(0, math.pi, segs // 2 + 3)]
    prof[0], prof[-1] = (0, -r), (0, r)
    o = spin(prof, mat, color, segs)
    for v in o.data.vertices:
        v.co.x *= squash[0]
        v.co.y *= squash[2]
        v.co.z *= squash[1]
    return o


# Cat's paw reaching in from +x, with toes at -x.
FUR, SOCK, PAD = '#e9a15b', '#fbeedd', '#e08a8a'
paw = [pipe([(0.2, 0.05, 0), (2.5, 0.35, 0), (5, 0.9, 0), (10, 2.4, 0)], 0.95, 'cloth', FUR, 20)]
paw.append(at(ball(1.12, 'cloth', SOCK, 22, (1.1, 0.88, 1.08)), 0, -0.08))
for k, z in enumerate((-0.78, -0.27, 0.27, 0.78)):
    paw.append(at(ball(0.4, 'cloth', SOCK, 14, (1.25, 0.95, 0.85)), -0.98 + abs(z) * 0.28, -0.5, z))
    paw.append(at(ball(0.15, 'matte', PAD, 8, (0.6, 0.8, 1)), -1.45 + abs(z) * 0.28, -0.52, z))
for k in range(4):
    x = 2.6 + k * 1.5
    paw.append(pipe([(x, 0.36 + k * 0.42 + 0.97 * math.sin(a), 0.97 * math.cos(a)) for a in np.linspace(0.2, math.pi - 0.2, 9)], 0.09, 'cloth', '#c9743a', 6))

# Ball of wool.
wool = [ball(0.93, 'cloth', '#b94472', 24)]
rng = np.random.default_rng(4)
for k in range(30):
    n = Vector(rng.normal(size=3)).normalized()
    a = n.orthogonal().normalized()
    b = n.cross(a)
    off = float(rng.uniform(-0.35, 0.35))
    r = math.sqrt(0.93 ** 2 - off ** 2) + 0.012
    wool.append(pipe([tuple(n * off + (a * math.cos(t) + b * math.sin(t)) * r) for t in np.linspace(0, 2 * math.pi, 23)], 0.055, 'cloth', '#d8618f' if k % 2 else '#c94f7c', 5))

# A thick book that slides out of the row.
tome = [at(o, 0, 0.85) for o in book(1.7, 3.5, 3.2, '#b5483c', spine='+x')]

obs = [join(n, p) for n, p in (('paw', paw), ('wool', wool), ('book', tome))]
export_glb(os.path.join(MODELS, 'dangers.glb'), obs, False)
print('DONE dangers', [len(o.data.polygons) for o in obs], flush=True)
