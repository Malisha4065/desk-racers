"""Shared helpers for the Desk Racers Blender scripts.

The game uses +Y up and Blender uses +Z up. Everything is modelled with game
coordinates through P(x, y, z), so numbers match src/room and src/tracks.
"""
import math
import os
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'out')
TEX = os.path.join(OUT, 'tex')
MODELS = os.path.join(HERE, '..', 'public', 'models')
for d in (OUT, TEX, MODELS):
    os.makedirs(d, exist_ok=True)


def P(x, y, z):
    """Game coordinates to Blender coordinates."""
    return Vector((x, -z, y))


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'
    s.view_settings.view_transform = 'AgX'
    return s


def save_image(name, rgb, colour=True, folder=TEX, ext='png'):
    """rgb: array of (height, width, 3) with 0..1 values, first row at the bottom."""
    h, w = rgb.shape[:2]
    img = bpy.data.images.new(name, w, h, alpha=False, float_buffer=False)
    img.colorspace_settings.name = 'sRGB' if colour else 'Non-Color'
    px = np.ones((h, w, 4), np.float32)
    px[..., :3] = np.clip(rgb, 0, 1)
    img.pixels.foreach_set(px.ravel())
    img.filepath_raw = os.path.join(folder, f'{name}.{ext}')
    img.file_format = 'PNG' if ext == 'png' else 'WEBP'
    img.save()
    return img


def load_image(name, colour=True, folder=TEX, ext='png'):
    img = bpy.data.images.load(os.path.join(folder, f'{name}.{ext}'), check_existing=True)
    img.colorspace_settings.name = 'sRGB' if colour else 'Non-Color'
    return img


def pixels(img):
    w, h = img.size
    a = np.empty(w * h * 4, np.float32)
    img.pixels.foreach_get(a)
    return a.reshape(h, w, 4)


def new_object(name, mesh, collection=None):
    ob = bpy.data.objects.new(name, mesh)
    (collection or bpy.context.scene.collection).objects.link(ob)
    return ob


def mesh_from(name, verts, faces, smooth=True):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    me.validate()
    if smooth:
        me.shade_smooth()
    return me


def activate(*obs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]


def apply_modifiers(ob):
    activate(ob)
    bpy.ops.object.convert(target='MESH')
    return ob


def rounded_box(name, size, radius=0.05, segments=3, cuts=0):
    """Box with rounded edges. size is in game axes (x, y, z)."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=(size[0], size[2], size[1]), verts=bm.verts)
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=radius, segments=segments, profile=0.5, affect='EDGES')
    if cuts:
        bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if e.calc_length() > max(size) / 4], cuts=cuts, use_grid_fill=True)
    bm.to_mesh(me)
    bm.free()
    return smooth_by_angle(new_object(name, me), 50)


def smooth_by_angle(ob, degrees=35):
    me = ob.data
    me.shade_smooth()
    me.set_sharp_from_angle(angle=math.radians(degrees))
    return ob


def lathe(name, profile, steps=32, axis='X'):
    """Spins a list of (radius, along) points around an axis."""
    verts, faces = [], []
    n = len(profile)
    for i in range(steps):
        a = 2 * math.pi * i / steps
        for r, h in profile:
            c, s = r * math.cos(a), r * math.sin(a)
            verts.append((h, c, s) if axis == 'X' else (c, s, h) if axis == 'Z' else (s, h, c))
    for i in range(steps):
        j = (i + 1) % steps
        for k in range(n - 1):
            faces.append((i * n + k, i * n + k + 1, j * n + k + 1, j * n + k))
    me = mesh_from(name, verts, faces)
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    return smooth_by_angle(new_object(name, me), 40)


def tube(name, points, radius, sides=10, closed=False):
    """Round tube along a list of Blender points."""
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = radius
    cu.bevel_resolution = max(1, sides // 4)
    cu.use_fill_caps = True
    sp = cu.splines.new('POLY')
    sp.points.add(len(points) - 1)
    for p, q in zip(sp.points, points):
        p.co = (*q, 1)
    sp.use_cyclic_u = closed
    ob = new_object(name, cu)
    apply_modifiers(ob)
    return smooth_by_angle(ob, 60)


def join(name, obs):
    activate(*obs)
    bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    ob.name = name
    ob.data.name = name
    return ob


def material(name, color=(0.8, 0.8, 0.8), rough=0.5, metal=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    return m


def srgb(hex_):
    c = [int(hex_[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c)


def textured(name, colour=None, rough=None, normal=None, tint=None, strength=1.0, uv=None):
    """Principled material from image textures, in a form the glTF exporter reads."""
    m = material(name)
    nt = m.node_tree
    bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')

    def image(img):
        t = nt.nodes.new('ShaderNodeTexImage')
        t.image = img
        if uv:
            u = nt.nodes.new('ShaderNodeUVMap')
            u.uv_map = uv
            nt.links.new(u.outputs[0], t.inputs[0])
        return t

    if colour:
        out = image(colour).outputs[0]
        if tint:
            mix = nt.nodes.new('ShaderNodeMix')
            mix.data_type = 'RGBA'
            mix.blend_type = 'MULTIPLY'
            mix.inputs[0].default_value = 1
            nt.links.new(out, mix.inputs[6])
            mix.inputs[7].default_value = (*tint, 1)
            out = mix.outputs[2]
        nt.links.new(out, bsdf.inputs['Base Color'])
    elif tint:
        bsdf.inputs['Base Color'].default_value = (*tint, 1)
    if rough:
        sep = nt.nodes.new('ShaderNodeSeparateColor')
        nt.links.new(image(rough).outputs[0], sep.inputs[0])
        nt.links.new(sep.outputs[1], bsdf.inputs['Roughness'])
        nt.links.new(sep.outputs[2], bsdf.inputs['Metallic'])
    if normal:
        nm = nt.nodes.new('ShaderNodeNormalMap')
        nm.inputs['Strength'].default_value = strength
        if uv:
            nm.uv_map = uv
        nt.links.new(image(normal).outputs[0], nm.inputs['Color'])
        nt.links.new(nm.outputs[0], bsdf.inputs['Normal'])
    return m


def box_uv(ob, scale, name='UVMap', swap=False, offset=(0, 0)):
    """Projects each face along its main axis so tiled textures keep one scale."""
    me = ob.data
    layer = me.uv_layers.get(name) or me.uv_layers.new(name=name)
    mw = ob.matrix_world
    rot = mw.to_3x3()
    for poly in me.polygons:
        n = rot @ poly.normal
        ax = max(range(3), key=lambda i: abs(n[i]))
        for li in poly.loop_indices:
            p = mw @ me.vertices[me.loops[li].vertex_index].co
            u, v = [(p.y, p.z), (p.x, p.z), (p.x, p.y)][ax]
            if swap:
                u, v = v, u
            layer.data[li].uv = (u / scale + offset[0], v / scale + offset[1])


def render_preview(path, cam, target, lens=35, size=(1280, 720), samples=64, exposure=0):
    s = bpy.context.scene
    c = bpy.data.objects.get('PreviewCam')
    if not c:
        c = new_object('PreviewCam', bpy.data.cameras.new('PreviewCam'))
    c.location = cam
    c.rotation_euler = (Vector(target) - Vector(cam)).to_track_quat('-Z', 'Y').to_euler()
    c.data.lens = lens
    c.data.clip_end = 500
    c.data.clip_start = 0.02
    s.camera = c
    s.render.resolution_x, s.render.resolution_y = size
    s.cycles.samples = samples
    s.cycles.use_denoising = True
    s.view_settings.exposure = exposure
    s.render.image_settings.file_format = 'PNG'
    s.render.filepath = path
    bpy.ops.render.render(write_still=True)


def export_glb(path, obs, textures=True):
    activate(*obs)
    if not textures:
        # Files without textures list their material names in order instead.
        for o in obs:
            used = sorted({p.material_index for p in o.data.polygons})
            o['materials'] = ','.join(o.data.materials[i].name for i in used)
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_yup=True,
        export_image_format='WEBP', export_image_quality=88, export_tangents=False,
        export_materials='EXPORT' if textures else 'PLACEHOLDER', export_vertex_color='ACTIVE' if bpy.data.materials.get('wood') else 'MATERIAL',
        export_all_vertex_colors=False, export_extras=not textures)
    print(f'EXPORT {os.path.basename(path)} {os.path.getsize(path) / 1e6:.2f} MB')
