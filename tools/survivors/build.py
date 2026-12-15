"""Survivors: three rigged people built from the CC0 MakeHuman base mesh.

python3 tools/survivors/build.py [cache] [preview]

Shapes each body with MakeHuman's macro targets (sex, age, ancestry,
weight), builds the default skeleton from its joint helpers, skins the body
with MakeHuman's weights, then dresses it: jacket, jeans and shoes are the
body's own surface pushed outward (so they share its weights), the beanie is
the hair helper, the eyes are MakeHuman's low-poly eyes. Each face is one of
the game's portrait photos projected onto the head and aligned on the eyes
and mouth, blended into an even skin tone everywhere else. Writes
src/survivors.glb; fetch the assets first with tools/survivors/fetch.sh.
"""

import bpy, json, math, os, sys, subprocess
import numpy as np
from PIL import Image

bpy.ops.wm.read_factory_settings(use_empty=True)

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
args = [a for a in sys.argv[1:] if a != 'preview']
CACHE = args[0] if args else '/tmp/mh-cache'
PREVIEW = 'preview' in sys.argv
OUT = os.path.join(ROOT, 'src', 'survivors.glb')
PHOTOS = os.path.join(ROOT, 'src', 'passengers.webp')
TEX = 1024

# Who they are. Photo landmarks are pixels in passengers.webp (1254 px):
# eye centres and the line between the lips.
PEOPLE = [
    dict(name='s0', male=1.0, age=34, mix={'caucasian': 0.9, 'african': 0.05, 'asian': 0.05}, heavy=0.15,
         eyes=((205, 215), (450, 215)), mouth=(330, 470), photo=(0, 0), hair=(0.07, 0.045, 0.03),
         jacket=(0.16, 0.17, 0.15), pants=(0.09, 0.12, 0.2), hat=(0.11, 0.11, 0.12), shoes=(0.07, 0.06, 0.055)),
    dict(name='s1', male=0.0, age=29, mix={'african': 0.9, 'caucasian': 0.1}, heavy=0.1,
         eyes=((827, 238), (1067, 238)), mouth=(957, 490), photo=(627, 0), hair=(0.025, 0.02, 0.018),
         jacket=(0.24, 0.05, 0.06), pants=(0.05, 0.05, 0.06), hat=(0.42, 0.38, 0.3), shoes=(0.85, 0.83, 0.8)),
    dict(name='s2', male=1.0, age=52, mix={'caucasian': 0.55, 'asian': 0.25, 'african': 0.2}, heavy=0.45,
         eyes=((210, 837), (440, 837)), mouth=(330, 1097), photo=(0, 627), hair=(0.24, 0.23, 0.21),
         jacket=(0.2, 0.14, 0.08), pants=(0.13, 0.12, 0.1), hat=(0.06, 0.08, 0.14), shoes=(0.16, 0.1, 0.06)),
]


def load_obj(path):
    V, VT, F = [], [], []
    group = None
    for line in open(path):
        if line.startswith('v '):
            V.append([float(t) for t in line.split()[1:4]])
        elif line.startswith('vt '):
            VT.append([float(t) for t in line.split()[1:3]])
        elif line.startswith('g '):
            group = line.split()[1]
        elif line.startswith('f '):
            vs, ts = [], []
            for tok in line.split()[1:]:
                p = tok.split('/')
                vs.append(int(p[0]) - 1)
                ts.append(int(p[1]) - 1 if len(p) > 1 and p[1] else -1)
            F.append((group, vs, ts))
    return np.array(V), np.array(VT), F


BASE, UV, FACES = load_obj(os.path.join(CACHE, '3dobjs/base.obj'))
SKEL = json.load(open(os.path.join(CACHE, 'rigs/default.mhskel')))
WEIGHTS = json.load(open(os.path.join(CACHE, 'rigs/default_weights.mhw')))['weights']


def target(name):
    path = os.path.join(CACHE, 'targets/macrodetails', name + '.target')
    idx, d = [], []
    for line in open(path):
        if line[0].isdigit():
            p = line.split()
            idx.append(int(p[0]))
            d.append([float(p[1]), float(p[2]), float(p[3])])
    return np.array(idx, dtype=int), np.array(d, dtype=float).reshape(-1, 3)


def shape(p):
    V = BASE.copy()
    young = 1 - min(1, max(0, (p['age'] - 25) / 65))
    for g, gw in (('male', p['male']), ('female', 1 - p['male'])):
        if gw <= 0:
            continue
        for a, aw in (('young', young), ('old', 1 - young)):
            if aw <= 0:
                continue
            for eth, ew in p['mix'].items():
                i, d = target(f'{eth}-{g}-{a}')
                V[i] += d * gw * aw * ew
            for w, ww in (('averageweight', 1 - p['heavy']), ('maxweight', p['heavy'])):
                i, d = target(f'universal-{g}-{a}-averagemuscle-{w}')
                V[i] += d * gw * aw * ww
    return V


# MakeHuman works in decimetres, y up, facing +z; Blender wants metres, z up,
# facing -y. glTF export turns it back into y up, facing +z.
def to_blender(P, floor):
    return np.stack([P[:, 0] * 0.1, -P[:, 2] * 0.1, (P[:, 1] - floor) * 0.1], axis=1)


def normals(V, faces):
    n = np.zeros_like(V)
    for f in faces:
        a, b, c = V[f[0]], V[f[1]], V[f[2]]
        fn = np.cross(b - a, c - a)
        if len(f) == 4:
            fn += np.cross(c - a, V[f[3]] - a)
        for i in f:
            n[i] += fn
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)


# Dominant bone per vertex, for cutting the garments out of the body.
dominant = {}
for bone, pairs in WEIGHTS.items():
    for v, w in pairs:
        if w > dominant.get(v, ('', 0))[1]:
            dominant[v] = (bone, w)


def region(v):
    b = dominant.get(v, ('', 0))[0]
    if b.startswith(('foot', 'toe')):
        return 'feet'
    if b.startswith(('upperleg', 'lowerleg', 'pelvis')) or b == 'root':
        return 'legs'
    if b.startswith(('wrist', 'metacarpal', 'finger', 'thumb')):
        return 'hands'
    if b.startswith(('upperarm', 'lowerarm', 'shoulder', 'clavicle', 'spine', 'breast')):
        return 'torso'
    return 'head'


body_faces = [(vs, ts) for g, vs, ts in FACES if g == 'body']
hair_faces = [(vs, ts) for g, vs, ts in FACES if g == 'helper-hair']


def face_region(vs):
    rs = [region(v) for v in vs]
    return max(set(rs), key=rs.count)


def is_arm(vs):
    bs = [dominant.get(v, ('', 0))[0] for v in vs]
    return sum(b.startswith(('upperarm', 'lowerarm', 'shoulder', 'clavicle')) for b in bs) * 2 > len(bs)


def garment(vs, V, floor, height):
    """Which garment covers a body face: straight hems instead of bone seams."""
    r = face_region(vs)
    if r in ('head', 'hands'):
        return r
    if is_arm(vs):
        return 'torso'
    z = (V[vs][:, 1].mean() - floor) / height
    if z > 0.565:
        return 'torso'
    if z > 0.05:
        return 'legs'
    return 'feet'


def link(ob):
    bpy.context.scene.collection.objects.link(ob)
    return ob


def build_armature(name, V, floor):
    J = {k: to_blender(np.array([V[i] for i in idx]).mean(axis=0, keepdims=True), floor)[0]
         for k, idx in SKEL['joints'].items()}
    arm = bpy.data.armatures.new(name + '_rig')
    ob = link(bpy.data.objects.new(name, arm))
    bpy.context.view_layer.objects.active = ob
    for o in bpy.context.scene.objects:
        o.select_set(o is ob)
    bpy.ops.object.mode_set(mode='EDIT')
    made = {}
    for bname, b in SKEL['bones'].items():
        eb = arm.edit_bones.new(bname)
        eb.head = J[b['head']]
        eb.tail = J[b['tail']]
        if (eb.tail - eb.head).length < 1e-4:
            eb.tail = eb.head + np.array([0, 0, 0.01])
        made[bname] = eb
    for bname, b in SKEL['bones'].items():
        if b['parent']:
            made[bname].parent = made[b['parent']]
    bpy.ops.object.mode_set(mode='OBJECT')
    return ob


def make_mesh(name, rig, V, floor, faces, push=0.0, nrm=None, material=None, weight_of=None, post=None):
    used = sorted({v for vs, _ in faces for v in vs})
    remap = {v: i for i, v in enumerate(used)}
    P = to_blender(V[used], floor)
    if push:
        P = P + to_blender_dir(nrm[used]) * push
    if post:
        P = post(P, [[remap[v] for v in vs] for vs, _ in faces])
    me = bpy.data.meshes.new(name)
    me.from_pydata(P.tolist(), [], [[remap[v] for v in vs] for vs, _ in faces])
    uv = me.uv_layers.new(name='uv')
    k = 0
    for vs, ts in faces:
        for t in ts:
            uv.data[k].uv = UV[t] if t >= 0 else (0, 0)
            k += 1
    for poly in me.polygons:
        poly.use_smooth = True
    if material:
        me.materials.append(material)
    ob = link(bpy.data.objects.new(name, me))
    groups = {}
    src = weight_of or (lambda v: v)
    for bone, pairs in WEIGHTS.items():
        for v, w in pairs:
            groups.setdefault(bone, {})[v] = w
    for bone, table in groups.items():
        members = [(remap[u], table[src(u)]) for u in used if src(u) in table]
        if not members:
            continue
        vg = ob.vertex_groups.new(name=bone)
        for i, w in members:
            vg.add([i], w, 'REPLACE')
    ob.parent = rig
    mod = ob.modifiers.new('rig', 'ARMATURE')
    mod.object = rig
    return ob


def boundary(n, faces):
    """Hops from the open edge for every vertex of a local mesh (0 on it)."""
    count = {}
    for f in faces:
        for i in range(len(f)):
            e = tuple(sorted((f[i], f[(i + 1) % len(f)])))
            count[e] = count.get(e, 0) + 1
    hop = np.full(n, 99)
    for (a, b), c in count.items():
        if c == 1:
            hop[a] = hop[b] = 0
    nb = [set() for _ in range(n)]
    for f in faces:
        for i in range(len(f)):
            a, b = f[i], f[(i + 1) % len(f)]
            nb[a].add(b)
            nb[b].add(a)
    for k in range(1, 6):
        for v in range(n):
            if hop[v] == 99 and any(hop[u] == k - 1 for u in nb[v]):
                hop[v] = k
    return hop, nb


def smooth(P, faces, iters, keep_edge=True):
    """Laplacian smoothing that keeps the open edge where it is."""
    hop, nb = boundary(len(P), faces)
    P = P.copy()
    for _ in range(iters):
        Q = P.copy()
        for v in range(len(P)):
            if (keep_edge and hop[v] == 0) or not nb[v]:
                continue
            Q[v] = 0.5 * P[v] + 0.5 * P[list(nb[v])].mean(axis=0)
        P = Q
    return P


def local_normals(P, faces):
    return normals(P, faces)


def cloth(push, iters):
    """Garment shell: straighten the hem loops, soften the body under it,
    inflate it, and tuck the hems back against the skin."""
    def post(P, faces):
        hop, nb = boundary(len(P), faces)
        edge = [v for v in range(len(P)) if hop[v] == 0]
        for _ in range(8):
            Q = P.copy()
            for v in edge:
                ring = [u for u in nb[v] if hop[u] == 0]
                if len(ring) == 2:
                    Q[v] = 0.5 * P[v] + 0.5 * P[ring].mean(axis=0)
            P = Q
        P = smooth(P, faces, iters)
        n = local_normals(P, faces)
        return P + n * (push * np.clip(0.1 + 0.4 * hop, 0, 1))[:, None]
    return post


def make_shoes(name, rig, V, floor, faces, mat):
    """A clean sphere per foot shrink-wrapped onto the foot's convex hull:
    no toes, a flat sole, weights from the nearest foot vertex."""
    import bmesh
    from scipy.spatial import ConvexHull, cKDTree
    used = sorted({v for vs, _ in faces for v in vs})
    P = to_blender(V[used], floor)
    tree = cKDTree(P)
    bm = bmesh.new()
    for side in (P[:, 0] < 0, P[:, 0] >= 0):
        Q = P[side]
        eq = ConvexHull(Q).equations
        lo, hi = Q.min(axis=0), Q.max(axis=0)
        o = np.array([(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2] + 0.3 * (hi[2] - lo[2])])
        sp = bmesh.new()
        bmesh.ops.create_uvsphere(sp, u_segments=28, v_segments=16, radius=1)
        for v in sp.verts:
            d = np.array(v.co[:])
            d /= np.linalg.norm(d)
            nd = eq[:, :3] @ d
            t = (-(eq[:, 3] + eq[:, :3] @ o))[nd > 1e-6] / nd[nd > 1e-6]
            x = o + d * (t.min() + 0.01)
            x[2] = max(x[2], 0.0)
            v.co = x
        me = bpy.data.meshes.new('tmp')
        sp.to_mesh(me)
        bm.from_mesh(me)
        bpy.data.meshes.remove(me)
        sp.free()
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for poly in me.polygons:
        poly.use_smooth = True
    me.materials.append(mat)
    ob = link(bpy.data.objects.new(name, me))
    groups = {}
    for bone, pairs in WEIGHTS.items():
        for v, w in pairs:
            groups.setdefault(v, []).append((bone, w))
    for k, v in enumerate(me.vertices):
        _, n = tree.query(v.co[:])
        for bone, w in groups.get(used[n], []):
            vg = ob.vertex_groups.get(bone) or ob.vertex_groups.new(name=bone)
            vg.add([k], w, 'REPLACE')
    ob.parent = rig
    ob.modifiers.new('rig', 'ARMATURE').object = rig
    return ob


def knit():
    """Ribbed knit: soft vertical ribs with a little yarn noise."""
    if 'knit' in bpy.data.images:
        return bpy.data.images['knit']
    x = np.arange(64)
    rib = 0.78 + 0.22 * np.cos(x / 64 * 2 * np.pi * 4) ** 2
    rng = np.random.default_rng(3)
    a = np.tile(rib, (64, 1)) * (1 + rng.normal(0, 0.05, (64, 64)))
    a *= 1 - 0.08 * (np.arange(64)[:, None] % 4 == 0)
    im = bpy.data.images.new('knit', 64, 64)
    im.pixels.foreach_set(np.dstack([a, a, a, np.ones_like(a)]).astype(np.float32).ravel())
    im.file_format = 'JPEG'
    return im


def make_beanie(name, rig, V, floor, head_faces, eye_y, eye_z, color):
    """A sphere cut by the plane from brow to nape and wrapped snugly on the
    skull's hull: a clean edge and no ears poking through."""
    import bmesh
    from scipy.spatial import ConvexHull
    used = sorted({v for vs, _ in head_faces for v in vs})
    H = V[used]
    H = H[H[:, 1] > eye_y - 0.9]
    P = to_blender(H, floor)
    eq = ConvexHull(P).equations
    ey = (eye_y - floor) * 0.1
    ez = -eye_z * 0.1
    o = np.array([P[:, 0].mean(), ez + 0.085, ey + 0.035])
    # Brow (front, 1.6 cm above the eyes) to nape (back, 7 cm below them).
    front = np.array([0, ez, ey + 0.016])
    back = np.array([0, ez + 0.19, ey - 0.07])
    t = back - front
    n = np.array([0, -t[2], t[1]])
    n /= np.linalg.norm(n)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new('uv')
    bmesh.ops.create_uvsphere(bm, u_segments=40, v_segments=24, radius=1, calc_uvs=True)
    for v in bm.verts:
        d = np.array(v.co[:])
        d /= np.linalg.norm(d)
        nd = eq[:, :3] @ d
        tt = (-(eq[:, 3] + eq[:, :3] @ o))[nd > 1e-6] / nd[nd > 1e-6]
        v.co = o + d * (tt.min() + 0.009)
    cut = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-4,
                                 plane_co=front.tolist(), plane_no=n.tolist(), clear_inner=True)
    # Rolled cuff and a little slouch at the crown.
    for v in bm.verts:
        h = float(np.dot(np.array(v.co[:]) - front, n))
        nrm = np.array(v.co[:]) - o
        nrm /= np.linalg.norm(nrm)
        v.co = np.array(v.co[:]) + nrm * (0.007 if h < 0.03 else 0.0) + np.array([0, 0.012, 0.004]) * max(0, h - 0.07) / 0.06
    for f in bm.faces:
        for l in f.loops:
            u, w = l[uv_layer].uv
            l[uv_layer].uv = (u * 10, w * 6)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for poly in me.polygons:
        poly.use_smooth = True
    m = material(name, color, image=knit(), rough=0.95)
    mix = m.node_tree.nodes.new('ShaderNodeMix')
    mix.data_type = 'RGBA'
    mix.blend_type = 'MULTIPLY'
    mix.inputs['Factor'].default_value = 1
    tex = [nd for nd in m.node_tree.nodes if nd.type == 'TEX_IMAGE'][0]
    bsdf = m.node_tree.nodes['Principled BSDF']
    mix.inputs['A'].default_value = (*color, 1)
    m.node_tree.links.new(tex.outputs['Color'], mix.inputs['B'])
    m.node_tree.links.new(mix.outputs['Result'], bsdf.inputs['Base Color'])
    me.materials.append(m)
    ob = link(bpy.data.objects.new(name, me))
    vg = ob.vertex_groups.new(name='head')
    vg.add(list(range(len(me.vertices))), 1.0, 'REPLACE')
    ob.parent = rig
    ob.modifiers.new('rig', 'ARMATURE').object = rig
    return ob


def to_blender_dir(N):
    return np.stack([N[:, 0], -N[:, 2], N[:, 1]], axis=1)


def material(name, color=None, image=None, rough=0.8):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Roughness'].default_value = rough
    if image is not None:
        tex = m.node_tree.nodes.new('ShaderNodeTexImage')
        tex.image = image
        m.node_tree.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    elif color is not None:
        bsdf.inputs['Base Color'].default_value = (*color, 1)
    return m


photos = np.asarray(Image.open(PHOTOS).convert('RGB')).astype(np.float32) / 255


def face_texture(p, V, nrm):
    """Rasterise the body UVs: projected portrait on the face, skin elsewhere."""
    ox, oy = p['photo']
    # Landmarks are sheet pixels; work inside this person's portrait.
    (lx, ly), (rx, ry) = [(x - ox, y - oy) for x, y in p['eyes']]
    mx, my = p['mouth'][0] - ox, p['mouth'][1] - oy
    q = 627
    # Mesh landmarks: eye helpers and the lip line between the teeth helpers.
    def centre(g):
        idx = sorted({v for gg, vs, _ in FACES if gg == g for v in vs})
        return V[idx].mean(axis=0)
    re, le = centre('helper-r-eye'), centre('helper-l-eye')
    up = sorted({v for g, vs, _ in FACES if g == 'helper-upper-teeth' for v in vs})
    lo = sorted({v for g, vs, _ in FACES if g == 'helper-lower-teeth' for v in vs})
    lip = 0.5 * (V[up][:, 1].min() + V[lo][:, 1].max())
    eye_y = 0.5 * (re[1] + le[1])
    mid_x = 0.5 * (re[0] + le[0])
    # Photo: the person's right eye is on the left; mesh: right eye at -x.
    sx = (rx - lx) / (max(re[0], le[0]) - min(re[0], le[0]))
    sy = (my - 0.5 * (ly + ry)) / (eye_y - lip)
    pex, pey = 0.5 * (lx + rx), 0.5 * (ly + ry)
    # Skin tone from the cheeks.
    cy = int(pey + 0.45 * (my - pey)) + oy
    cheek = photos[cy, int(lx - 10) + ox], photos[cy, int(rx + 10) + ox]
    skin = np.mean(cheek, axis=0) * 0.95
    img = np.zeros((TEX, TEX, 3), np.float32) + skin
    rng = np.random.default_rng(len(p['name']))
    noise = rng.normal(0, 0.012, (TEX // 8, TEX // 8, 1)).astype(np.float32)
    img *= 1 + np.kron(noise, np.ones((8, 8, 1), np.float32))
    for vs, ts in body_faces:
        if face_region(vs) != 'head':
            continue
        tris = [(0, 1, 2), (0, 2, 3)] if len(vs) == 4 else [(0, 1, 2)]
        for a, b, c in tris:
            t = np.array([UV[ts[a]], UV[ts[b]], UV[ts[c]]]) * TEX
            t[:, 1] = TEX - t[:, 1]
            P = np.array([V[vs[a]], V[vs[b]], V[vs[c]]])
            N = np.array([nrm[vs[a]], nrm[vs[b]], nrm[vs[c]]])
            x0, y0 = np.floor(t.min(axis=0)).astype(int) - 1
            x1, y1 = np.ceil(t.max(axis=0)).astype(int) + 1
            x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, TEX - 1), min(y1, TEX - 1)
            if x1 < x0 or y1 < y0:
                continue
            gx, gy = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
            m = np.array([[t[1, 0] - t[0, 0], t[2, 0] - t[0, 0]], [t[1, 1] - t[0, 1], t[2, 1] - t[0, 1]]])
            det = np.linalg.det(m)
            if abs(det) < 1e-9:
                continue
            inv = np.linalg.inv(m)
            dx, dy = gx - t[0, 0], gy - t[0, 1]
            u = inv[0, 0] * dx + inv[0, 1] * dy
            w = inv[1, 0] * dx + inv[1, 1] * dy
            inside = (u >= -0.02) & (w >= -0.02) & (u + w <= 1.02)
            if not inside.any():
                continue
            bary = np.stack([1 - u - w, u, w], axis=-1)[inside]
            pos = bary @ P
            n = bary @ N
            px = pex + (pos[:, 0] - mid_x) * sx
            py = pey + (eye_y - pos[:, 1]) * sy
            # Fade to skin toward the photo's edges and around the sides.
            front = np.clip((n[:, 2] - 0.15) / 0.45, 0, 1)
            ex = np.clip(np.minimum(px - 25, q - 25 - px) / 70, 0, 1)
            ey = np.clip(np.minimum(py - 40, q - 10 - py) / 70, 0, 1)
            wgt = front * ex * ey
            sxp = np.clip(px, 0, q - 1).astype(int) + ox
            syp = np.clip(py, 0, q - 1).astype(int) + oy
            col = photos[syp, sxp]
            yy, xx = gy[inside].astype(int), gx[inside].astype(int)
            # Short hair on the back and sides of the head, under the beanie.
            back = np.clip((re[2] - pos[:, 2]) / 1.1, 0, 1)
            hairy = np.clip((pos[:, 1] - (eye_y - 0.55 + 0.25 * (1 - back))) / 0.12, 0, 1) * np.clip((back - 0.25) / 0.2, 0, 1)
            hc = np.array(p['hair'], np.float32) * (1 + rng.normal(0, 0.12, (len(pos), 1)).astype(np.float32))
            base = img[yy, xx] * (1 - hairy[:, None]) + hc * hairy[:, None]
            img[yy, xx] = base * (1 - wgt[:, None]) + col * wgt[:, None]
    im = bpy.data.images.new(p['name'] + '_skin', TEX, TEX)
    rgba = np.concatenate([np.clip(img, 0, 1), np.ones((TEX, TEX, 1), np.float32)], axis=2)[::-1]
    im.pixels.foreach_set(rgba.ravel())
    im.file_format = 'JPEG'
    return im


eye_obj = load_obj(os.path.join(CACHE, 'eyes/low-poly/low-poly.obj'))
eye_refs = []
with open(os.path.join(CACHE, 'eyes/low-poly/low-poly.mhclo')) as f:
    reading = False
    for line in f:
        if line.startswith('verts'):
            reading = True
            continue
        if reading:
            p = line.split()
            if not p or not p[0][0].isdigit():
                if p:
                    reading = False
                continue
            eye_refs.append(int(p[0]))
eye_image = bpy.data.images.load(os.path.join(CACHE, 'eyes/materials/brown_eye.png'))


def build(p, slot):
    V = shape(p)
    body_idx = sorted({v for vs, _ in body_faces for v in vs})
    floor = V[body_idx][:, 1].min()
    nrm = normals(V, [vs for vs, _ in body_faces] + [vs for vs, _ in hair_faces])
    rig = build_armature(p['name'], V, floor)
    rig.location.x = slot * 0.9
    skin = material(p['name'] + '_skin', image=face_texture(p, V, nrm), rough=0.62)
    parts = {'head': [], 'hands': [], 'torso': [], 'legs': [], 'feet': []}
    height = (V[body_idx][:, 1].max() - floor)
    for vs, ts in body_faces:
        parts[garment(vs, V, floor, height)].append((vs, ts))
    skin_faces = parts['head'] + parts['hands']
    # Keep the neck under the collar and the wrists under the cuffs.
    make_mesh(p['name'] + '_body', rig, V, floor, skin_faces, material=skin)
    make_mesh(p['name'] + '_jacket', rig, V, floor, parts['torso'], post=cloth(0.03, 6),
              material=material(p['name'] + '_jacket', p['jacket'], rough=0.85))
    make_mesh(p['name'] + '_pants', rig, V, floor, parts['legs'], post=cloth(0.017, 5),
              material=material(p['name'] + '_pants', p['pants'], rough=0.9))
    make_shoes(p['name'] + '_shoes', rig, V, floor, parts['feet'],
               material(p['name'] + '_shoes', p['shoes'], rough=0.55))
    # Beanie: the scalp above a line from the brow down to the nape.
    re_, le_ = [V[sorted({v for g, vs, _ in FACES if g == h for v in vs})].mean(axis=0) for h in ('helper-r-eye', 'helper-l-eye')]
    eye_y, eye_z = 0.5 * (re_[1] + le_[1]), 0.5 * (re_[2] + le_[2])

    make_beanie(p['name'] + '_hat', rig, V, floor, parts['head'], eye_y, eye_z, p['hat'])
    # Eyes: MakeHuman's low-poly eyes ride on the eye helper vertices.
    eV, eUV, eF = eye_obj
    faces = [([eye_refs[v] for v in vs], ts) for _, vs, ts in eF]
    eye = make_mesh(p['name'] + '_eyes', rig, V, floor, faces, material=material('eye', image=eye_image, rough=0.15))
    uv = eye.data.uv_layers['uv']
    k = 0
    for _, vs, ts in eF:
        for t in ts:
            uv.data[k].uv = eUV[t]
            k += 1
    return rig


rigs = [build(p, i) for i, p in enumerate(PEOPLE)]
# Thin the dense base mesh: the hands, clothes and shoes do not need it.
RATIO = {'body': 0.55, 'jacket': 0.3, 'pants': 0.3, 'shoes': 0.45, 'hat': 0.45}
for o in list(bpy.context.scene.objects):
    part = o.name.split('_')[-1]
    if o.type != 'MESH' or part not in RATIO:
        continue
    bpy.context.view_layer.objects.active = o
    d = o.modifiers.new('thin', 'DECIMATE')
    d.ratio = RATIO[part]
    bpy.ops.object.modifier_move_to_index(modifier='thin', index=0)
    bpy.ops.object.modifier_apply(modifier='thin')
tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.context.scene.objects if o.type == 'MESH')
print('triangles', tris)
for o in bpy.context.scene.objects:
    o.select_set(True)
raw = os.environ.get('RAW') or OUT.replace('.glb', '-raw.glb')
bpy.ops.export_scene.gltf(filepath=raw, export_format='GLB', use_selection=True, export_skins=True,
                          export_animations=False, export_image_format='JPEG', export_jpeg_quality=88,
                          export_texcoords=True, export_normals=True, export_apply=False)
subprocess.run(['npx', '--yes', 'gltfpack@1.3.0', '-i', raw, '-o', OUT, '-cc', '-kn', '-km'], check=True, cwd=ROOT)
if not os.environ.get('RAW'):
    os.remove(raw)
print('wrote', OUT, os.path.getsize(OUT) // 1024, 'KiB')
