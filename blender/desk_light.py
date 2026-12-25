"""Bakes the light for the desk corner made by desk_corner.py.

Run one part at a time (they are independent, so they can run side by side):
  blender/run.sh desk_light.py desk_corner|wall_corner|reflection|preview [quick]
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *  # noqa: E402,F403

args = sys.argv[sys.argv.index('--') + 1:]
PART, QUICK = args[0], 'quick' in args
LIGHT_RANGE = 2.0
bpy.ops.wm.open_mainfile(filepath=os.path.join(OUT, 'desk_corner.blend'))
scene = bpy.context.scene
sun = bpy.data.objects['sun']


def blur(a, mask, times):
    """Softens noise without mixing in empty areas between the pieces."""
    for _ in range(times):
        num, den = np.zeros_like(a), np.zeros_like(mask)
        for dy, dx, k in ((0, 0, 4), (1, 0, 2), (-1, 0, 2), (0, 1, 2), (0, -1, 2), (1, 1, 1), (1, -1, 1), (-1, 1, 1), (-1, -1, 1)):
            m = np.roll(mask, (dy, dx), (0, 1)) * k
            num += np.roll(a, (dy, dx), (0, 1)) * m
            den += m
        a = np.where(mask > 0, num / np.maximum(den, 1e-6), a)
    return a


def bake(ob, kind, size, samples, passes):
    img = bpy.data.images.new('bake', size, size, alpha=True, float_buffer=True)
    img.colorspace_settings.name = 'Non-Color'
    img.generated_color = (0, 0, 0, 0)
    for m in ob.data.materials:
        nt = m.node_tree
        t = nt.nodes.get('BAKE') or nt.nodes.new('ShaderNodeTexImage')
        t.name, t.image = 'BAKE', img
        nt.nodes.active = t
    ob.data.uv_layers.active = ob.data.uv_layers['Light']
    scene.cycles.samples = samples
    scene.render.bake.margin = 4
    activate(ob)
    kw = {'pass_filter': passes} if passes else {}
    if kind == 'NORMAL':
        kw['normal_space'] = 'OBJECT'
    bpy.ops.object.bake(type=kind, uv_layer='Light', margin=4, use_clear=False, **kw)
    a = pixels(img)
    bpy.data.images.remove(img)
    print('BAKED', kind, size, flush=True)
    return a


def lights(sun_on, rest_on):
    sun.hide_render = not sun_on
    bpy.data.objects['window'].hide_render = not rest_on
    bg = next(n for n in scene.world.node_tree.nodes if n.type == 'BACKGROUND')
    bg.inputs[1].default_value = 0.30 if rest_on else 0.0


if PART in ('desk_corner', 'wall_corner'):
    ob = bpy.data.objects[PART]
    # Light should not include the fine surface detail, and metal must catch it.
    for m in ob.data.materials:
        for n in m.node_tree.nodes:
            if n.type == 'BSDF_PRINCIPLED':
                for sock in ('Normal', 'Metallic'):
                    for link in list(n.inputs[sock].links):
                        m.node_tree.links.remove(link)
                n.inputs['Metallic'].default_value = 0
    big = (2048 if PART == 'desk_corner' else 1024) // (2 if QUICK else 1)
    small = big // 2
    # Everything, minus the direct sun, leaves the soft light.
    lights(True, True)
    bounce = bake(ob, 'DIFFUSE', small, 24 if QUICK else 110, {'INDIRECT'})
    lights(False, True)
    direct = bake(ob, 'DIFFUSE', small, 24 if QUICK else 96, {'DIRECT'})
    lights(True, False)
    sunny = bake(ob, 'DIFFUSE', big, 16 if QUICK else 48, {'DIRECT'})
    normal = bake(ob, 'NORMAL', big, 1, None)
    mask = (direct[..., 3:] > 0).astype(np.float32)
    soft = blur((bounce + direct)[..., :3], mask, 2)
    d = (sun.matrix_world.to_3x3() @ Vector((0, 0, 1))).normalized()
    facing = np.clip(((normal[..., :3] * 2 - 1) * np.array(d)).sum(-1), 0, 1)
    full = np.array(sun.data.color) * sun.data.energy / math.pi
    seen = np.clip(sunny[..., 0] / np.maximum(full[0] * facing, 0.04), 0, 1)
    seen = np.where(facing > 0.03, seen, 0)[..., None]
    seen = blur(seen, (sunny[..., 3:] > 0).astype(np.float32), 1)
    print('LIGHT mean', soft[mask[..., 0] > 0].mean(0).round(3), 'max', np.percentile(soft, 99.8).round(2), 'sunlit', float((seen > 0.5).mean().round(3)))
    v = np.clip(soft / LIGHT_RANGE, 0, 1)
    v = np.where(v <= 0.0031308, v * 12.92, 1.055 * v ** (1 / 2.4) - 0.055)
    short = PART.split('_')[0]
    save_image(f'light_{short}', v, True, MODELS, 'webp')
    save_image(f'sun_{short}', np.repeat(seen, 3, -1), False, MODELS, 'webp')

elif PART == 'reflection':
    cam = new_object('pano', bpy.data.cameras.new('pano'))
    cam.data.type = 'PANO'
    cam.data.panorama_type = 'EQUIRECTANGULAR'
    cam.location = P(11, 17.2, -27)
    cam.rotation_euler = (math.radians(90), 0, 0)
    cam.data.clip_start, cam.data.clip_end = 0.05, 500
    bpy.data.objects['window'].visible_camera = True
    scene.camera = cam
    scene.render.resolution_x, scene.render.resolution_y = 512, 256
    scene.cycles.samples = 64 if QUICK else 256
    scene.cycles.use_denoising = True
    scene.render.image_settings.file_format = 'HDR'
    scene.render.filepath = os.path.join(MODELS, 'reflection.hdr')
    bpy.ops.render.render(write_still=True)

elif PART == 'preview':
    # The car joins in, parked at the bend.
    bpy.ops.import_scene.gltf(filepath=os.path.join(MODELS, 'car.glb'))
    holder = new_object('car', None)
    for o in list(bpy.context.selected_objects):
        if o.parent is None:
            o.parent = holder
    holder.location = P(9.6, 15.445, -32.2)
    holder.rotation_euler = (0, 0, math.radians(58))
    size, n = ((960, 540), 24) if QUICK else ((1600, 900), 96)
    render_preview(os.path.join(OUT, 'corner_drive.png'), P(5.2, 17.0, -35.4), P(11.0, 15.4, -30.8), 26, size, n, 0.2)
    render_preview(os.path.join(OUT, 'corner_wide.png'), P(-3.5, 23.5, -12.5), P(9.5, 15.0, -28.5), 26, size, n, 0.2)
print('DONE', PART)
