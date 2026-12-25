"""Bakes light for one zone of the finished room, with one track's props in place.

  blender/run.sh light.py <scene> <zone> [quick]     scene: room or a track id
  blender/run.sh light.py <scene> preview <name>     still picture for checking
  blender/run.sh light.py <scene> reflection         small panorama for shine
Result: public/models/light/<scene>-<zone>-soft.webp and -sun.webp
"""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *  # noqa: E402,F403

args = sys.argv[sys.argv.index('--') + 1:]
SCENE, PART, QUICK = args[0], args[1], 'quick' in args
LIGHT_RANGE = 2.0  # Must match src/render/bakedLight.js
SIZE = {'desk': 2048, 'floor': 2048, 'track': 2048}.get(PART, 1024)
if PART == 'floor' and SCENE in ('pillow-peaks', 'shelf-drop'):
    SIZE = 1024  # Only seen from high above on these tracks.
DIR = os.path.join(MODELS, 'light')
os.makedirs(DIR, exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=os.path.join(OUT, f'{SCENE}.blend'))
scene = bpy.context.scene
scene.cycles.max_bounces, scene.cycles.diffuse_bounces = 5, 4

# --- Late afternoon: low warm sun, bright window, soft warm room
sun = bpy.data.lights.new('sun', 'SUN')
sun.energy, sun.color, sun.angle = 9.0, (1.0, 0.76, 0.47), math.radians(2.2)
sun_ob = new_object('sun', sun)
direction = json.load(open(os.path.join(OUT, 'room.json')))['sun']
sun_ob.rotation_euler = P(*direction).to_track_quat('-Z', 'Y').to_euler()
win = bpy.data.lights.new('window', 'AREA')
win.shape, win.size, win.size_y, win.energy, win.color = 'RECTANGLE', 52, 24, 3000, (1.0, 0.90, 0.76)
win_ob = new_object('window_light', win)
win_ob.location = P(-14, 32, -42.5)
win_ob.rotation_euler = P(0, 0, 1).to_track_quat('-Z', 'Y').to_euler()
win_ob.visible_camera = win_ob.visible_shadow = False
# The closed room gets little light from the world, so a large dim lamp under
# the ceiling stands in for light bouncing around the house.
fill = bpy.data.lights.new('fill', 'AREA')
fill.shape, fill.size, fill.size_y, fill.energy, fill.color = 'RECTANGLE', 90, 70, 2600, (1.0, 0.84, 0.66)
fill_ob = new_object('fill', fill)
fill_ob.location = P(0, 49, 0)
fill_ob.visible_camera = fill_ob.visible_shadow = False
world = bpy.data.worlds.new('light')
scene.world = world
world.use_nodes = True
bg = next(n for n in world.node_tree.nodes if n.type == 'BACKGROUND')
bg.inputs[0].default_value = (1.0, 0.82, 0.58, 1)


def lights(sun_on, rest_on):
    sun_ob.hide_render = not sun_on
    win_ob.hide_render = fill_ob.hide_render = not rest_on
    bg.inputs[1].default_value = 0.30 if rest_on else 0.0


def blur(a, mask, times):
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
    activate(ob)
    kw = {'pass_filter': passes} if passes else {'normal_space': 'OBJECT'}
    bpy.ops.object.bake(type=kind, uv_layer='Light', margin=4, use_clear=False, **kw)
    a = pixels(img)
    bpy.data.images.remove(img)
    print('BAKED', kind, size, flush=True)
    return a


lights(True, True)
if PART == 'preview':
    views = json.load(open(os.path.join(HERE, 'views.json')))
    cam, target, lens = views[args[2]]
    render_preview(os.path.join(OUT, f'view_{args[2]}.png'), P(*cam), P(*target), lens, (960, 540), 24, 0.1)
elif PART == 'reflection':
    cam = new_object('pano', bpy.data.cameras.new('pano'))
    cam.data.type, cam.data.panorama_type = 'PANO', 'EQUIRECTANGULAR'
    cam.location = P(-10, 19, -25)
    cam.rotation_euler = (math.radians(90), 0, 0)
    cam.data.clip_start, cam.data.clip_end = 0.05, 500
    win_ob.visible_camera = True
    scene.camera = cam
    scene.render.resolution_x, scene.render.resolution_y = 512, 256
    scene.cycles.samples, scene.cycles.use_denoising = 160, True
    scene.render.image_settings.file_format = 'HDR'
    scene.render.filepath = os.path.join(MODELS, 'reflection.hdr')
    bpy.ops.render.render(write_still=True)
else:
    ob = bpy.data.objects[PART]
    # Light must not include fine surface detail, and metal must catch it too.
    for m in ob.data.materials:
        for n in m.node_tree.nodes:
            if n.type == 'BSDF_PRINCIPLED':
                for sock in ('Normal', 'Metallic'):
                    for link in list(n.inputs[sock].links):
                        m.node_tree.links.remove(link)
                n.inputs['Metallic'].default_value = 0
    big = SIZE // (2 if QUICK else 1)
    n = 0.25 if QUICK else 1
    bounce = bake(ob, 'DIFFUSE', big // 2, int(100 * n), {'INDIRECT'})
    lights(False, True)
    direct = bake(ob, 'DIFFUSE', big // 2, int(80 * n), {'DIRECT'})
    lights(True, False)
    sunny = bake(ob, 'DIFFUSE', big, int(40 * n), {'DIRECT'})
    normal = bake(ob, 'NORMAL', big, 1, None)
    mask = (direct[..., 3:] > 0).astype(np.float32)
    soft = blur((bounce + direct)[..., :3], mask, 2)
    d = (sun_ob.matrix_world.to_3x3() @ Vector((0, 0, 1))).normalized()
    facing = np.clip(((normal[..., :3] * 2 - 1) * np.array(d)).sum(-1), 0, 1)
    full = sun.color[0] * sun.energy / math.pi
    seen = np.clip(sunny[..., 0] / np.maximum(full * facing, 0.04), 0, 1)
    seen = np.where(facing > 0.03, seen, 0)[..., None]
    seen = blur(seen, (sunny[..., 3:] > 0).astype(np.float32), 1)
    print('LIGHT mean', soft[mask[..., 0] > 0].mean(0).round(3), 'max', np.percentile(soft, 99.8).round(2), 'sunlit', float((seen > 0.5).mean().round(3)))
    v = np.clip(soft / LIGHT_RANGE, 0, 1)
    v = np.where(v <= 0.0031308, v * 12.92, 1.055 * v ** (1 / 2.4) - 0.055)
    save_image(f'{SCENE}-{PART}-soft', v, True, DIR, 'webp')
    save_image(f'{SCENE}-{PART}-sun', np.repeat(seen, 3, -1), False, DIR, 'webp')
print('DONE', SCENE, PART, flush=True)
