"""Parts that make each of the four cars look different. The body, wheels and key
come from car.py. Parts named *_paint take the car's own colour.

Run: blender/run.sh car_extras.py     -> public/models/car_extras.glb
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from props import *  # noqa: E402,F403

reset_scene()
load_materials()
CREAM, RED, DARK, BRASS = '#fbeccb', '#e4362e', '#2a2623', '#e0b04a'


def rod(a, b, r, mat, col, n=8):
    return pipe([a, b], r, mat, col, n)


obs = []

# Pepper: a propeller hat on the roof and a bobble on a springy aerial.
pepper = [spin([(0, 0.46), (0.10, 0.465), (0.085, 0.51), (0.04, 0.54), (0, 0.545)], 'plastic', '#3fa7a0', 20), rod((0, 0.53, 0), (0, 0.62, 0), 0.012, 'metal', BRASS)]
for side in (1, -1):
    blade = at(box((0.20, 0.012, 0.06), 'plastic', RED if side > 0 else '#f2b134', 0.005, 2), side * 0.11, 0.615, 0, 0, 0, 14 * side)
    pepper.append(blade)
pepper.append(spin([(0, 0.60), (0.022, 0.605), (0.022, 0.63), (0, 0.64)], 'metal', BRASS, 10))
for o in pepper:
    at(o, 0, 0, -0.14)
pepper.append(pipe([(-0.2, 0.2, -0.6), (-0.21, 0.42, -0.65), (-0.2, 0.66, -0.76)], 0.007, 'metal', '#c9c4ba', 6))
pepper.append(at(spin([(0, -0.045), (0.032, -0.032), (0.045, 0), (0.032, 0.032), (0, 0.045)], 'plastic', RED, 12), -0.2, 0.68, -0.77))
obs.append(join('pepper', pepper))

# Dart: a tall race wing, a front splitter and side pipes.
dart_paint = [at(box((0.78, 0.022, 0.20), 'plastic', WHITE, 0.01, 2), 0, 0.52, -0.72, 0, -10)]
for side in (1, -1):
    dart_paint.append(at(box((0.02, 0.15, 0.24), 'plastic', WHITE, 0.008, 2), side * 0.39, 0.515, -0.72))
obs.append(join('dart_paint', dart_paint))
dart = [rod((s * 0.17, 0.2, -0.60), (s * 0.17, 0.52, -0.70), 0.016, 'metal', '#b9b5ad') for s in (1, -1)]
dart.append(at(box((0.70, 0.02, 0.20), 'plastic', DARK, 0.008, 2), 0, -0.10, 0.76))
for s in (1, -1):
    dart += [pipe([(s * 0.33, -0.06, 0.16), (s * 0.375, -0.085, 0.08), (s * 0.375, -0.085, -0.16), (s * 0.40, -0.075, -0.22)], 0.028, 'metal', '#d8d4cc', 10)]
obs.append(join('dart', dart))

# Boulder: roof rack with a pencil and an eraser tied on, and a bull bar.
boulder = []
for s in (1, -1):
    boulder.append(pipe([(s * 0.19, 0.43, -0.40), (s * 0.19, 0.52, -0.38), (s * 0.19, 0.52, 0.06), (s * 0.19, 0.43, 0.09)], 0.013, 'metal', DARK, 6))
for z in (-0.36, -0.22, -0.08, 0.05):
    boulder.append(rod((-0.19, 0.52, z), (0.19, 0.52, z), 0.011, 'metal', DARK, 6))
boulder.append(at(box((0.12, 0.08, 0.24), 'matte', '#f2a7ad', 0.02, 3), -0.09, 0.572, -0.20))
boulder.append(at(box((0.126, 0.086, 0.10), 'paper', '#4f7fb5', 0.018, 2), -0.09, 0.572, -0.24))
boulder += [rod((0.08, 0.565, -0.42), (0.08, 0.565, 0.10), 0.033, 'plastic', '#f2b134', 6), rod((0.08, 0.565, 0.10), (0.08, 0.565, 0.13), 0.031, 'wood', '#f3dcae', 6), spin([(0, -0.02), (0.012, -0.02), (0, 0.06)], 'matte', DARK, 6)]
at(boulder[-1], 0.08, 0.565, 0.15, 0, 90)
boulder.append(rod((0.08, 0.565, -0.47), (0.08, 0.565, -0.42), 0.034, 'metal', BRASS, 8))
for s in (1, -1):
    boulder.append(pipe([(s * 0.13, -0.08, 0.76), (s * 0.13, -0.05, 0.85), (s * 0.12, 0.13, 0.84), (s * 0.12, 0.17, 0.74)], 0.02, 'metal', '#c9c4ba', 8))
for y in (0.0, 0.10):
    boulder.append(rod((-0.24, y, 0.85), (0.24, y, 0.85), 0.018, 'metal', '#c9c4ba', 8))
obs.append(join('boulder', boulder))
export_glb(os.path.join(MODELS, 'car_extras.glb'), obs, False)
print('DONE car_extras', [(o.name, len(o.data.polygons)) for o in obs], flush=True)
