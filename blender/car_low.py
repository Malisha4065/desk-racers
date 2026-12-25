"""Lighter copy of the toy car for distant cars and for shadows. It shares the
full car's textures, so the file holds only shapes. Run after car.py."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *  # noqa: E402,F403

reset_scene()
bpy.ops.import_scene.gltf(filepath=os.path.join(MODELS, 'car.glb'))
obs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
from mathutils.bvhtree import BVHTree  # noqa: E402

# Thinning ruins the tyre tread, so wheels are made again as simple rings.
RINGS = [(0.0, 0.074), (0.033, 0.055), (0.062, 0.043), (0.125, 0.040), (0.157, 0.079), (0.19, 0.092), (0.24, 0.045), (0.24, -0.045), (0.19, -0.092), (0.15, -0.08), (0.0, -0.06)]


def simple_wheel(o, steps=18):
    """Same outline as the real wheel. Every face takes its colour from one spot
    of the real wheel's texture."""
    me = o.data
    me.calc_loop_triangles()
    tree = BVHTree.FromPolygons([v.co for v in me.vertices], [p.vertices for p in me.polygons])
    uv = me.uv_layers.active.data
    # Find out which side faces outwards: the hub cap sticks out there.
    axis = max((v.co for v in me.vertices if math.hypot(v.co.y, v.co.z) < 0.02), key=lambda c: abs(c.x)).x
    side = 1 if axis > 0 else -1
    verts = [Vector((side * x, r * math.cos(2 * math.pi * k / steps), r * math.sin(2 * math.pi * k / steps))) for r, x in RINGS for k in range(steps)]
    faces = []
    for i in range(len(RINGS) - 1):
        for k in range(steps):
            n = (k + 1) % steps
            f = [i * steps + k, i * steps + n, (i + 1) * steps + n, (i + 1) * steps + k]
            faces.append(f[1:] if i == 0 else f[:3] if i == len(RINGS) - 2 else f)
    new = bpy.data.meshes.new(me.name + '_low')
    new.from_pydata(verts, [], faces)
    bm = bmesh.new()
    bm.from_mesh(new)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(new)
    bm.free()
    layer = new.uv_layers.new(name=me.uv_layers.active.name)
    for p in new.polygons:
        face = me.polygons[tree.find_nearest(p.center)[2]]
        mid = sum((uv[i].uv for i in face.loop_indices), Vector((0, 0))) / len(face.loop_indices)
        for i in p.loop_indices:
            layer.data[i].uv = mid
    new.materials.append(me.materials[0])
    o.data = new
    smooth_by_angle(o, 40)


total = 0
for o in obs:
    if 'wheel' in o.name:
        simple_wheel(o)
        total += sum(len(p.vertices) - 2 for p in o.data.polygons)
        continue
    # Exported models have separate edges. Join them first, or thinning tears holes.
    if o.data.has_custom_normals:
        activate(o)
        bpy.ops.mesh.customdata_custom_splitnormals_clear()
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    bm.to_mesh(o.data)
    bm.free()
    m = o.modifiers.new('less', 'DECIMATE')
    m.ratio = 0.4
    # The edges of the painted stripe stay as they are.
    free = o.vertex_groups.new(name='free')
    free.add([v.index for v in o.data.vertices if abs(abs(v.co.x) - 0.085) > 0.002], 1.0, 'REPLACE')
    m.vertex_group = 'free'
    m.vertex_group_factor = 10
    apply_modifiers(o)
    smooth_by_angle(o, 40)
    total += sum(len(p.vertices) - 2 for p in o.data.polygons)
print('TRIANGLES', total, [o.name for o in obs])
export_glb(os.path.join(MODELS, 'car_low.glb'), obs, False)
print('DONE car_low')
