"""Build the California station in Blender (bpy module).

  python3 tools/california/build.py preview   # Cycles previews to scratch
  python3 tools/california/build.py bake      # lightmaps + GLB export

Material base colours here only steer the light bounce of the bake; the
game assigns its own PBR textures by material name.
"""

import math
import os
import sys

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import kit  # noqa: E402
import station  # noqa: E402
import city  # noqa: E402
import json  # noqa: E402

ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
# tools/western/build.py reuses this module with its own station, city,
# name, output folder, sun and sky (see the overrides there).
NAME = 'california'
OUT = os.environ.get('OUT', os.path.join(ROOT, 'src', 'assets', 'california'))
SCRATCH = '/tmp/claude-0/s/698955219873/scratchpad'
GLASS = {'glass', 'doorglass'}
# Lets light straight through in the bake (skylights).
CLEAR = {'skylight'}
# Ground bounce, horizon and zenith colours of the bake sky.
SKY = ((0.16, 0.13, 0.1), (0.86, 0.78, 0.7), (0.18, 0.34, 0.82))

# Linear albedo used for bounce in the bake (and the preview).
ALBEDO = {
    # Western's canopy (wide_canopy in station.py).
    'canopysteel': (0.78, 0.78, 0.77), 'alu': (0.6, 0.62, 0.63), 'perforated': (0.66, 0.67, 0.67),
    'fascia': (0.7, 0.71, 0.71), 'skylight': (0.9, 0.93, 0.94), 'ledstrip': (1.0, 0.98, 0.94),
    'steel': (0.42, 0.3, 0.12), 'concrete': (0.45, 0.44, 0.41), 'apron': (0.42, 0.41, 0.38),
    'ties': (0.09, 0.07, 0.055), 'rail': (0.14, 0.11, 0.09), 'railhead': (0.5, 0.5, 0.5),
    'cover': (0.55, 0.5, 0.35), 'insulator': (0.5, 0.45, 0.4),
    'deck': (0.32, 0.22, 0.13), 'tactile': (0.04, 0.16, 0.5), 'timber': (0.2, 0.14, 0.09),
    'trim': (0.7, 0.7, 0.68), 'white': (0.78, 0.78, 0.76), 'ironwork': (0.78, 0.78, 0.76),
    'bulb': (1.0, 0.95, 0.85), 'black': (0.03, 0.03, 0.03), 'bench': (0.3, 0.17, 0.08),
    'galv': (0.5, 0.52, 0.53), 'glass': (0.3, 0.35, 0.36), 'roof': (0.75, 0.76, 0.75),
    'heater': (1.0, 0.4, 0.1), 'signpost': (0.06, 0.07, 0.08), 'signs': (0.2, 0.25, 0.3),
    'lattice': (0.78, 0.78, 0.76), 'rafter': (0.6, 0.6, 0.58), 'soffit': (0.62, 0.62, 0.6),
    'tread': (0.35, 0.35, 0.34), 'nosing': (0.6, 0.5, 0.1), 'riser': (0.06, 0.2, 0.55),
    'fence': (0.03, 0.03, 0.03), 'corrugated': (0.6, 0.62, 0.62),
    'brick': (0.32, 0.1, 0.06), 'stone': (0.55, 0.48, 0.38), 'terracotta': (0.5, 0.25, 0.13),
    'cornice': (0.45, 0.22, 0.12), 'roofing': (0.1, 0.1, 0.1), 'ceiling': (0.75, 0.73, 0.68),
    'tile': (0.33, 0.32, 0.3), 'plaster': (0.7, 0.66, 0.58), 'sash': (0.8, 0.8, 0.78),
    'doorglass': (0.3, 0.35, 0.36), 'blue': (0.02, 0.15, 0.45), 'wood': (0.12, 0.06, 0.03),
    'stainless': (0.55, 0.55, 0.55), 'reader': (0.1, 0.1, 0.1), 'vend': (0.2, 0.3, 0.45),
    'screen': (0.1, 0.3, 0.5), 'lightpanel': (1.0, 0.97, 0.9), 'ground': (0.28, 0.27, 0.25),
    'cityground': (0.2, 0.2, 0.17), 'fac_brick_red': (0.22, 0.07, 0.04), 'fac_brick_brown': (0.15, 0.08, 0.05),
    'fac_brick_cream': (0.5, 0.42, 0.28), 'fac_brick_dark': (0.07, 0.05, 0.04), 'fac_greystone': (0.42, 0.39, 0.32),
    'fac_siding': (0.25, 0.3, 0.32), 'wall_brick_red': (0.22, 0.07, 0.04), 'wall_brick_brown': (0.15, 0.08, 0.05),
    'wall_brick_cream': (0.5, 0.42, 0.28), 'wall_brick_dark': (0.07, 0.05, 0.04), 'wall_greystone': (0.42, 0.39, 0.32),
    'wall_siding': (0.25, 0.3, 0.32), 'storefront': (0.12, 0.12, 0.13), 'garage': (0.4, 0.4, 0.38),
    'coping': (0.5, 0.48, 0.44), 'valance': (0.78, 0.78, 0.76), 'posters': (0.3, 0.2, 0.2),
    'tracker': (0.05, 0.03, 0.01), 'pickets': (0.78, 0.78, 0.76),
}
EMIT = {'ledstrip': 3.0, 'bulb': 6.0, 'lightpanel': 4.0, 'heater': 3.0, 'screen': 1.5, 'tracker': 1.0}
BEVEL = {'white', 'stone', 'terracotta', 'sash', 'wood', 'stainless', 'bench', 'timber', 'trim', 'galv', 'signpost', 'vend', 'black'}
# Sun: golden hour from the west-south-west (azimuth 255, elevation 14 degrees).
SUN_DIR = (0.789, 0.242, 0.565)  # toward the sun, game frame
SUN_COLOR = (1.0, 0.76, 0.52)
SUN_STRENGTH = 4.2


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    return sc


def material(name):
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes.get('Principled BSDF')
    c = ALBEDO.get(name, (0.5, 0.5, 0.5))
    bsdf.inputs['Base Color'].default_value = (*c, 1)
    bsdf.inputs['Roughness'].default_value = 0.6
    if name in EMIT:
        bsdf.inputs['Emission Color'].default_value = (*c, 1)
        bsdf.inputs['Emission Strength'].default_value = EMIT[name]
    if name in GLASS:
        bsdf.inputs['Transmission Weight'].default_value = 0.9
        bsdf.inputs['Roughness'].default_value = 0.05
    if name in CLEAR:
        nt = m.node_tree
        out = nt.nodes.get('Material Output')
        tr = nt.nodes.new('ShaderNodeBsdfTransparent')
        tr.inputs['Color'].default_value = (0.92, 0.95, 0.96, 1)
        nt.links.new(tr.outputs[0], out.inputs['Surface'])
    return m


def make_world(sc, strength=1.0):
    w = bpy.data.worlds.new('sky')
    sc.world = w
    w.use_nodes = True
    nt = w.node_tree
    nt.nodes.clear()
    tc = nt.nodes.new('ShaderNodeTexCoord')
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    bg = nt.nodes.new('ShaderNodeBackground')
    out = nt.nodes.new('ShaderNodeOutputWorld')
    nt.links.new(tc.outputs['Generated'], sep.inputs[0])
    mad = nt.nodes.new('ShaderNodeMath')
    mad.operation = 'MULTIPLY_ADD'
    mad.inputs[1].default_value = 0.5
    mad.inputs[2].default_value = 0.5
    nt.links.new(sep.outputs['Z'], mad.inputs[0])
    nt.links.new(mad.outputs[0], ramp.inputs[0])
    nt.links.new(ramp.outputs['Color'], bg.inputs['Color'])
    nt.links.new(bg.outputs[0], out.inputs[0])
    r = ramp.color_ramp
    r.elements[0].position = 0.0
    r.elements[0].color = (*SKY[0], 1)  # ground bounce
    r.elements[1].position = 0.5
    r.elements[1].color = (*SKY[1], 1)  # horizon haze
    e = r.elements.new(1.0)
    e.color = (*SKY[2], 1)  # zenith
    bg.inputs['Strength'].default_value = strength
    return bg


def add_sun(sc, strength=SUN_STRENGTH):
    d = bpy.data.lights.new('sun', 'SUN')
    d.energy = strength
    d.angle = math.radians(0.6)
    d.color = SUN_COLOR
    ob = bpy.data.objects.new('sun', d)
    sc.collection.objects.link(ob)
    x, y, z = SUN_DIR
    v = kit.V(kit.bl((x, y, z)))
    ob.rotation_euler = (-v).to_track_quat('-Z', 'Y').to_euler()
    return ob


ATLAS_SIZE = {'core': 4096, 'far': 1024, 'ground': 2048, 'city': 2048}
# The playable apron keeps its own tiled concrete; the city map surrounds it.
APRON = (-11.8, 19.0, -40.0, 8.6)  # station.ground()'s apron slab


def zone(atlas, c):
    # c is in game coordinates.
    z = c.z
    if atlas == 'core' and not (-46.0 < z < 76.0 and abs(c.x) < 40.0):
        return 'far'
    return atlas


def build_scene():
    sc = reset()
    k = kit.Kit()
    k.zone = zone
    station.build(k)
    count = city.build(k)
    print('city buildings', count)
    k.atlas = 'ground'
    x0, x1, z0, z1 = city.EXTENT
    def uv(x, z):
        # Blender v runs up; the exporter flips it, so v = 1 lands on the
        # map's top row (+z).
        return ((x - x0) / (x1 - x0), (z - z0) / (z1 - z0))
    if APRON:
        ax0, ax1, az0, az1 = APRON
        rects = ((x0, ax0, z0, z1), (ax1, x1, z0, z1), (ax0, ax1, z0, az0), (ax0, ax1, az1, z1))
    else:
        rects = ((x0, x1, z0, z1),)
    for rx0, rx1, rz0, rz1 in rects:
        pts = [(rx0, -0.13, rz0), (rx1, -0.13, rz0), (rx1, -0.13, rz1), (rx0, -0.13, rz1)]
        k.face('cityground', pts, (0, 1, 0), uv=[uv(p[0], p[2]) for p in pts])
    objs = k.build(sc.collection)
    trees(sc)
    for ob in objs:
        ob.data.materials.append(material(ob['mat']))
        if ob['mat'] in BEVEL:
            md = ob.modifiers.new('bevel', 'BEVEL')
            md.width = 0.008
            md.segments = 1
            md.limit_method = 'ANGLE'
            md.angle_limit = math.radians(50)
            md.harden_normals = True
    # Apply modifiers, then project UV0 in metres.
    dg = bpy.context.evaluated_depsgraph_get()
    for ob in objs:
        if ob.modifiers:
            me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
            old = ob.data
            ob.modifiers.clear()
            ob.data = me
            bpy.data.meshes.remove(old)
        kit.world_uv(ob)
    tris = sum(sum(len(p.vertices) - 2 for p in ob.data.polygons) for ob in objs)
    print('objects', len(objs), 'triangles', tris)
    for ob in sorted(objs, key=lambda o: -len(o.data.polygons))[:12]:
        print('  ', ob.name, sum(len(p.vertices) - 2 for p in ob.data.polygons))
    return sc, objs


def trees(sc):
    """Stand-ins for the parkway trees: they shade the bake and are not
    exported (the game draws them as instanced cards from trees.json)."""
    spots = city.trees()
    with open(os.path.join(OUT, 'trees.json'), 'w') as f:
        json.dump(spots, f)
    import bmesh
    crown = bpy.data.meshes.new('crown')
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1.0)
    bm.to_mesh(crown)
    bm.free()
    mat = material('treeproxy')
    crown.materials.append(mat)
    for i, (x, z, s, var) in enumerate(spots):
        ob = bpy.data.objects.new('tree%d' % i, crown)
        ob.location = kit.bl((x, 5.4 * s, z))
        ob.scale = (3.3 * s, 3.3 * s, 2.9 * s)
        sc.collection.objects.link(ob)
    print('trees', len(spots))


def camera(sc, name, at, look, lens=24):
    cam = bpy.data.cameras.new(name)
    cam.lens = lens
    cam.clip_start = 0.05
    ob = bpy.data.objects.new(name, cam)
    sc.collection.objects.link(ob)
    ob.location = kit.bl(at)
    d = kit.V(kit.bl(look)) - kit.V(kit.bl(at))
    ob.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    return ob


VIEWS = {
    'platform': ((-5.0, 8.2, 30.0), (-4.8, 7.4, 0.0)),
    'canopy': ((-6.5, 8.0, -6.0), (-5.0, 8.5, 14.0)),
    'street': ((24.0, 1.7, -20.0), (2.0, 4.5, 12.0)),
    'under': ((-6.0, 1.7, -24.0), (8.0, 2.0, 8.0)),
    'house': ((34.0, 1.8, 42.0), (15.0, 2.5, 20.0)),
    'stair': ((-8.4, 1.7, -19.0), (-8.4, 4.0, -6.0)),
    'gates': ((12.4, 1.65, 22.5), (12.4, 1.2, 10.0)),
    'aerial': ((40.0, 30.0, -40.0), (0.0, 5.0, 5.0)),
    'skyline': ((-5.5, 8.2, 10.0), (60.0, 6.0, -40.0)),
    'west': ((-5.5, 8.2, 20.0), (-60.0, 4.0, 40.0)),
    'high': ((120.0, 90.0, -120.0), (0.0, 0.0, 20.0)),
}


def preview(views, samples=24, res=(800, 450)):
    sc, objs = build_scene()
    make_world(sc, 1.0)
    add_sun(sc)
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.view_settings.view_transform = 'AgX'
    out = os.environ.get('PREVIEW', os.path.join(SCRATCH, 'preview'))
    os.makedirs(out, exist_ok=True)
    for name in views:
        at, look = VIEWS[name]
        sc.camera = camera(sc, name, at, look)
        sc.render.filepath = os.path.join(out, name + '.png')
        bpy.ops.render.render(write_still=True)
        print('wrote', sc.render.filepath)


def select(objs):
    bpy.ops.object.select_all(action='DESELECT')
    for ob in objs:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]


def lightmap_uvs(objs):
    for ob in objs:
        if 'lm' not in ob.data.uv_layers:
            ob.data.uv_layers.new(name='lm')
        ob.data.uv_layers.active = ob.data.uv_layers['lm']
    select(objs)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.0, area_weight=0.0, scale_to_bounds=False)
    bpy.ops.uv.average_islands_scale()
    bpy.ops.uv.pack_islands(rotate=True, margin=0.003)
    bpy.ops.object.mode_set(mode='OBJECT')
    for ob in objs:
        ob.data.uv_layers.active = ob.data.uv_layers['uv']


def bake_pass(objs, img, kind, filt, samples):
    sc = bpy.context.scene
    sc.cycles.samples = samples
    for ob in objs:
        for m in ob.data.materials:
            node = m.node_tree.nodes.get('LM')
            if not node:
                node = m.node_tree.nodes.new('ShaderNodeTexImage')
                node.name = 'LM'
            node.image = img
            m.node_tree.nodes.active = node
    select(objs)
    kw = dict(type=kind, margin=6, use_clear=True, target='IMAGE_TEXTURES', uv_layer='lm')
    if filt:
        kw['pass_filter'] = filt
    bpy.ops.object.bake(**kw)
    import numpy as np
    a = np.empty(img.size[0] * img.size[1] * 4, np.float32)
    img.pixels.foreach_get(a)
    return a.reshape(img.size[1], img.size[0], 4)


def denoise(rgb):
    """Run the compositor denoiser over a float RGB image."""
    import numpy as np
    h, w = rgb.shape[:2]
    src = bpy.data.images.new('noisy', w, h, float_buffer=True, alpha=False)
    flat = np.concatenate([rgb, np.ones((h, w, 1), np.float32)], -1).ravel()
    src.pixels.foreach_set(flat)
    sc = bpy.data.scenes.new('denoise')
    sc.render.resolution_x, sc.render.resolution_y = w, h
    sc.render.resolution_percentage = 100
    cam = bpy.data.objects.new('dcam', bpy.data.cameras.new('dcam'))
    sc.collection.objects.link(cam)
    sc.camera = cam
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = 1
    tree = bpy.data.node_groups.new('denoise', 'CompositorNodeTree')
    sc.compositing_node_group = tree
    n_img = tree.nodes.new('CompositorNodeImage')
    n_img.image = src
    n_dn = tree.nodes.new('CompositorNodeDenoise')
    out = tree.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor')
    n_out = tree.nodes.new('NodeGroupOutput')
    tree.links.new(n_img.outputs['Image'], n_dn.inputs['Image'])
    tree.links.new(n_dn.outputs['Image'], n_out.inputs[0])
    sc.render.use_compositing = True
    sc.render.compositor_device = 'CPU'
    sc.render.compositor_denoise_device = 'CPU'
    sc.view_settings.view_transform = 'Standard'
    sc.render.image_settings.file_format = 'OPEN_EXR'
    path = os.path.join(SCRATCH, 'denoised.exr')
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True, scene=sc.name)
    res = bpy.data.images.load(path)
    a = np.empty(w * h * 4, np.float32)
    res.pixels.foreach_get(a)
    return a.reshape(h, w, 4)[..., :3]


def bake(atlases=None, quality=1.0):
    import numpy as np
    from PIL import Image
    sc, objs = build_scene()
    bg = make_world(sc, 1.0)
    sun = add_sun(sc)
    sc.cycles.use_denoising = False
    groups = {}
    for ob in objs:
        groups.setdefault(ob['atlas'], []).append(ob)
    os.makedirs(OUT, exist_ok=True)
    for atlas, group in groups.items():
        lightmap_uvs(group)
    for atlas, group in groups.items():
        if atlas_filter(atlases, atlas):
            continue
        size = ATLAS_SIZE[atlas]
        img = bpy.data.images.new('lm_' + atlas, size, size, float_buffer=True, alpha=True)
        import time
        t = time.time()
        sun.hide_render = True
        bg.inputs['Strength'].default_value = 1.0
        sky = bake_pass(group, img, 'DIFFUSE', {'DIRECT', 'INDIRECT'}, int(128 * quality))
        print(atlas, 'sky', round(time.time() - t), 's')
        sun.hide_render = False
        bg.inputs['Strength'].default_value = 0.0
        bounce = bake_pass(group, img, 'DIFFUSE', {'INDIRECT'}, int(96 * quality))
        print(atlas, 'bounce', round(time.time() - t), 's')
        shadow = bake_pass(group, img, 'SHADOW', None, int(16 * quality))
        print(atlas, 'shadow', round(time.time() - t), 's')
        bg.inputs['Strength'].default_value = 1.0
        light = sky[..., :3] + bounce[..., :3]
        try:
            light = denoise(light)
        except Exception as e:  # keep the noisy bake rather than nothing
            print('denoise failed:', e)
        enc = np.sqrt(np.clip(light / 4.0, 0, 1))
        mask = shadow[..., 0:1]
        rgba = np.concatenate([enc, mask], -1)[::-1]  # Blender rows start at the bottom
        out = Image.fromarray((rgba * 255 + 0.5).astype(np.uint8), 'RGBA')
        # Close-up surfaces: lossless WebP, free of seams. Distant atlases:
        # AVIF with full-resolution colour (4:4:4), since WebP's 4:2:0 chroma
        # smears colour across chart edges.
        for ext in ('webp', 'avif'):
            old = os.path.join(OUT, f'lm-{atlas}.{ext}')
            if os.path.exists(old):
                os.remove(old)
        if atlas == 'core':
            out.save(os.path.join(OUT, 'lm-core.webp'), lossless=True, quality=100, method=4, exact=True)
        else:
            out.save(os.path.join(OUT, f'lm-{atlas}.avif'), 'AVIF', quality=88, subsampling='4:4:4', speed=4)
        print('saved', atlas)
    export(objs)


def atlas_filter(atlases, atlas):
    return atlases is not None and atlas not in atlases


def export(objs):
    for m in bpy.data.materials:
        if m.node_tree and 'LM' in m.node_tree.nodes:
            m.node_tree.nodes.remove(m.node_tree.nodes['LM'])
    select(objs)
    path = os.path.join(SCRATCH, NAME + '-raw.glb')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True,
                              export_texcoords=True, export_normals=True, export_materials='EXPORT',
                              export_extras=True, export_apply=True, export_yup=True)
    print('exported', path)
    import subprocess
    out = os.path.join(OUT, NAME + '.glb')
    subprocess.run(['npx', '--yes', 'gltfpack@1.3.0', '-i', path, '-o', out, '-cc', '-kn', '-km', '-ke', '-kv',
                    '-vpf', '-vtf'], check=True, cwd=ROOT)
    print('packed', out, os.path.getsize(out))


if __name__ == '__main__':
    mode = sys.argv[1] if len(sys.argv) > 1 else 'preview'
    if mode == 'preview':
        preview(sys.argv[2:] or list(VIEWS))
    elif mode == 'bake':
        q = float(os.environ.get('QUALITY', '1'))
        bake(sys.argv[2:] or None, q)
