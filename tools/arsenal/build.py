# Original first-person weapon models for Logan Square, built in Blender.
#
#   python3 tools/arsenal/build.py [preview]
#
# Blender space: X right, Y forward (down the barrel), Z up. The sight line
# is the Y axis (x = 0, z = 0), as in the shipped heritage viewmodels, so a
# gun at rest sits under the eye and aiming brings its optic to the centre.
# The support hand (shared sleeve mesh) grips around y 0.38-0.50, z -0.07.
#
# Each mesh carries a vertex color: R = finish id / 10, G = baked ambient
# occlusion. The game's viewmodel shader (src/props.ts) maps finish ids to
# texture tiles and tints:
#   0 wood  1 blued steel  4 brass  5 black polymer  6 bright steel
#   7 sight paint  8 tan polymer  9 olive drab
# Output: src/arsenal.glb (meshopt, via gltfpack).

import bpy, bmesh, math, os, sys, subprocess
from mathutils import Vector, Matrix

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'src', 'arsenal.glb')
PREVIEW = 'preview' in sys.argv

WOOD, STEEL, BRASS, BLACK, BRIGHT, PAINT, TAN, OLIVE = 0, 1, 4, 5, 6, 7, 8, 9
STOCK_END = -0.07

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


class Gun:
    def __init__(self, name, cut=None):
        self.name = name
        self.parts = []
        # Where the stock is cut off short of the eye (iron-sighted guns
        # cut closer, so the comb never fills the aimed view).
        self.cut = STOCK_END if cut is None else cut

    def add(self, ob, fid):
        mesh = ob.data
        attr = mesh.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
        for d in attr.data:
            d.color = (fid / 10, 1, 0, 1)
        self.parts.append(ob)
        return ob


def link(me, name='part'):
    ob = bpy.data.objects.new(name, me)
    scene.collection.objects.link(ob)
    return ob


def finish(ob, bevel=0.0, segments=2, angle=50, smooth=True):
    if bevel > 0:
        m = ob.modifiers.new('b', 'BEVEL')
        m.width = bevel
        m.segments = segments
        m.limit_method = 'ANGLE'
        m.angle_limit = math.radians(angle)
        m.harden_normals = True
    bpy.context.view_layer.objects.active = ob
    for o in scene.objects:
        o.select_set(False)
    ob.select_set(True)
    for m in list(ob.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)
    if smooth:
        ob.data.shade_smooth_by_angle(angle=math.radians(35)) if hasattr(ob.data, 'shade_smooth_by_angle') else bpy.ops.object.shade_auto_smooth(angle=math.radians(35))
    return ob


def fillet(pts, r, n=4):
    """Round every corner of a closed (y, z) outline with an arc of radius r
    (smaller where the edges are short), so silhouettes read as machined
    and moulded parts instead of cut card."""
    if r <= 0:
        return pts
    out = []
    N = len(pts)
    for i in range(N):
        p0, p1, p2 = Vector(pts[i - 1]), Vector(pts[i]), Vector(pts[(i + 1) % N])
        a, b = p0 - p1, p2 - p1
        la, lb = a.length, b.length
        if la < 1e-6 or lb < 1e-6:
            continue
        a.normalize()
        b.normalize()
        theta = math.acos(max(-1.0, min(1.0, a.dot(b))))
        if theta > math.radians(172) or theta < 1e-3:
            out.append(tuple(p1))
            continue
        rr = min(r, 0.45 * min(la, lb) * math.tan(theta / 2))
        t = rr / math.tan(theta / 2)
        start, end = p1 + a * t, p1 + b * t
        c = p1 + (a + b).normalized() * (rr / math.sin(theta / 2))
        u, w = start - c, end - c
        a0, a1 = math.atan2(u.y, u.x), math.atan2(w.y, w.x)
        d = a1 - a0
        while d > math.pi:
            d -= 2 * math.pi
        while d < -math.pi:
            d += 2 * math.pi
        for k in range(n + 1):
            ang = a0 + d * k / n
            out.append((c.x + rr * math.cos(ang), c.y + rr * math.sin(ang)))
    return out


def profile(g, pts, x0, x1, fid, bevel=0.0025, segments=2, round=None):
    """Extrude a side silhouette (list of (y, z)) across x0..x1, its corners
    rounded (round, default from the bevel) and its faces bevelled."""
    pts = fillet(pts, max(0.004, bevel * 1.6) if round is None else round)
    if bevel >= 0.003:
        segments = max(segments, 3)
    bm = bmesh.new()
    a = [bm.verts.new((x0, y, z)) for y, z in pts]
    b = [bm.verts.new((x1, y, z)) for y, z in pts]
    n = len(pts)
    bm.faces.new(a[::-1])
    bm.faces.new(b)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((a[i], a[j], b[j], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('p')
    bm.to_mesh(me)
    bm.free()
    return g.add(finish(link(me), bevel, segments), fid)


def box(g, c, s, fid, bevel=0.0015, segments=1):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        v.co = Vector((c[0] + v.co.x * s[0], c[1] + v.co.y * s[1], c[2] + v.co.z * s[2]))
    me = bpy.data.meshes.new('b')
    bm.to_mesh(me)
    bm.free()
    return g.add(finish(link(me), bevel, segments, smooth=bevel > 0), fid)


def tube(g, y0, y1, r, fid, z=0.0, x=0.0, seg=24, bevel=0.0015, r1=None, inner=None, axis='Y'):
    """Cylinder (or cone / pipe) along Y from y0 to y1."""
    r1 = r if r1 is None else r1
    bm = bmesh.new()
    rings = []
    for y, rr in ((y0, r), (y1, r1)):
        rings.append([bm.verts.new((x + rr * math.cos(t), y, z + rr * math.sin(t)))
                      for t in (2 * math.pi * k / seg for k in range(seg))])
    if inner:
        ins = [[bm.verts.new((x + inner * math.cos(t), y, z + inner * math.sin(t)))
                for t in (2 * math.pi * k / seg for k in range(seg))] for y in (y0, y1)]
    for k in range(seg):
        j = (k + 1) % seg
        bm.faces.new((rings[0][k], rings[0][j], rings[1][j], rings[1][k]))
        if inner:
            bm.faces.new((ins[0][j], ins[0][k], ins[1][k], ins[1][j]))
            bm.faces.new((rings[0][j], rings[0][k], ins[0][k], ins[0][j]))
            bm.faces.new((rings[1][k], rings[1][j], ins[1][j], ins[1][k]))
    if not inner:
        bm.faces.new(rings[0][::-1])
        bm.faces.new(rings[1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('t')
    bm.to_mesh(me)
    bm.free()
    ob = link(me)
    if axis == 'X':
        ob.data.transform(Matrix.Translation((x, y0, z)) @ Matrix.Rotation(math.pi / 2, 4, 'Z') @ Matrix.Translation((-x, -y0, -z)))
    if axis == 'Z':
        ob.data.transform(Matrix.Translation((x, y0, z)) @ Matrix.Rotation(-math.pi / 2, 4, 'X') @ Matrix.Translation((-x, -y0, -z)))
    return g.add(finish(ob, bevel, 1, angle=60), fid)


def pipe(g, pts, r, fid, x=0.0, seg=12, bevel=0.0):
    """A round bar bent along a (y, z) polyline at x: levers, guards, loops."""
    bm = bmesh.new()
    rings = []
    for i, (y, z) in enumerate(pts):
        a = Vector(pts[max(0, i - 1)])
        b = Vector(pts[min(len(pts) - 1, i + 1)])
        t = (b - a).normalized()
        n2 = Vector((0, -t.y, t.x))  # in the yz plane, across the bar
        rings.append([bm.verts.new((x + r * math.cos(q), y + r * math.sin(q) * n2.x, z + r * math.sin(q) * n2.y))
                      for q in (2 * math.pi * k / seg for k in range(seg))])
    for ra, rb in zip(rings, rings[1:]):
        for k in range(seg):
            j = (k + 1) % seg
            bm.faces.new((ra[k], ra[j], rb[j], rb[k]))
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('pp')
    bm.to_mesh(me)
    bm.free()
    return g.add(finish(link(me), bevel), fid)


def arc(y, z, ry, rz, a0, a1, n=10):
    """Points on an elliptical arc (degrees), for pipe()."""
    return [(y + ry * math.cos(math.radians(a0 + (a1 - a0) * k / n)),
             z + rz * math.sin(math.radians(a0 + (a1 - a0) * k / n))) for k in range(n + 1)]


def pins(g, pts, half, r=0.0032, fid=BRIGHT):
    """Cross pins and screw heads showing on both sides of a receiver."""
    for y, z in pts:
        for sx in (-1, 1):
            # axis='X' runs from x back toward -x, at y = y0.
            tube(g, y, y + 0.003, r, fid, z=z, x=sx * half + 0.0015, axis='X', seg=12, bevel=0.0004)


def rail(g, y0, y1, z, fid=BLACK, width=0.022):
    """Accessory rail: a base and evenly pitched cross slots."""
    box(g, (0, (y0 + y1) / 2, z - 0.004), (width * 0.75, y1 - y0, 0.008), fid, 0.001)
    n = int((y1 - y0) / 0.0102)
    for i in range(n):
        y = y0 + 0.003 + i * 0.0102
        box(g, (0, y + 0.0025, z + 0.0015), (width, 0.0055, 0.004), fid, 0.0008)


def slots(g, y0, y1, z, x, n, fid=BLACK, w=0.016, h=0.009):
    for i in range(n):
        y = y0 + (i + 0.5) * (y1 - y0) / n
        for sx in (-1, 1):
            box(g, (sx * x, y, z), (0.004, w, h), fid, 0.0012)


def red_dot(g, y, base_z, r=0.021, length=0.05, fid=BLACK):
    """Open red-dot housing centred on the sight line; the game adds the
    lens and the dot at the front ring."""
    tube(g, y - length / 2, y + length / 2, r + 0.0045, fid, inner=r, seg=32, bevel=0.0008)
    box(g, (0, y, (base_z + (-r - 0.002)) / 2), (0.022, length * 0.8, (-r - 0.002) - base_z), fid, 0.0012)
    box(g, (r + 0.006, y, -0.002), (0.008, 0.016, 0.012), fid, 0.0012)  # brightness dial
    tube(g, y - length / 2 - 0.004, y - length / 2, r + 0.006, fid, inner=r, seg=32, bevel=0.0005)


def scope(g, y0, y1, r, bell, fid=BLACK):
    tube(g, y0 + 0.03, y1 - 0.05, r, fid, seg=32)
    tube(g, y1 - 0.05, y1 - 0.02, r, fid, r1=bell, seg=32)
    tube(g, y1 - 0.02, y1, bell, fid, inner=bell - 0.004, seg=32, bevel=0.0006)
    tube(g, y0, y0 + 0.03, r + 0.004, fid, inner=r - 0.002, seg=32, bevel=0.0006)
    tube(g, y0 + 0.03, y0 + 0.042, r + 0.002, fid, r1=r, seg=32)
    m = (y0 + y1) / 2
    tube(g, m - 0.012, m + 0.012, r + 0.003, fid, seg=32)
    tube(g, m, m + 0.016, 0.009, fid, z=r + 0.006, axis='Z', seg=16)  # elevation turret
    tube(g, m, m + 0.016, 0.009, fid, x=r + 0.006, axis='X', seg=16)  # windage
    for y in (y0 + 0.06, y1 - 0.075):
        box(g, (0, y, -r - 0.008), (0.014, 0.018, 0.014), fid, 0.0012)
        tube(g, y - 0.009, y + 0.009, r + 0.003, fid, seg=32, bevel=0.0005)


# ---------------------------------------------------------------- weapons

def kedzie():
    """Compact suppressed SMG: black polymer, steel details, red dot."""
    g = Gun('kedzie')
    profile(g, [(-0.02, -0.03), (0.25, -0.03), (0.25, -0.062), (0.10, -0.068), (0.06, -0.09),
                (0.01, -0.09), (-0.02, -0.07)], -0.023, 0.023, BLACK, 0.003)
    box(g, (0, 0.11, -0.022), (0.04, 0.27, 0.018), BLACK, 0.002)
    rail(g, 0.0, 0.24, -0.012)
    box(g, (0.023, 0.06, -0.035), (0.004, 0.05, 0.012), STEEL, 0.001)  # ejection port
    box(g, (-0.026, 0.02, -0.028), (0.008, 0.02, 0.008), STEEL, 0.001)  # charging knob
    tube(g, 0.25, 0.44, 0.026, BLACK, z=-0.046, seg=10, bevel=0.002)  # handguard
    slots(g, 0.27, 0.43, -0.05, 0.025, 4, BLACK, 0.02, 0.007)
    rail(g, 0.25, 0.44, -0.012)
    tube(g, 0.44, 0.47, 0.011, STEEL, z=-0.046)
    tube(g, 0.47, 0.63, 0.019, BLACK, z=-0.046, seg=28, bevel=0.002)  # suppressor
    for y in (0.49, 0.61):
        tube(g, y, y + 0.006, 0.0205, BRIGHT, z=-0.046, seg=28, bevel=0.0006)
    profile(g, [(0.08, -0.068), (0.11, -0.068), (0.118, -0.24), (0.088, -0.24)], -0.014, 0.014, BLACK, 0.002)
    box(g, (0, 0.103, -0.236), (0.03, 0.036, 0.008), STEEL, 0.0015)
    profile(g, [(0.01, -0.09), (0.045, -0.09), (0.03, -0.19), (-0.005, -0.19)], -0.016, 0.016, BLACK, 0.004)
    profile(g, [(0.045, -0.09), (0.085, -0.09), (0.085, -0.095), (0.05, -0.115), (0.04, -0.105)],
            -0.004, 0.004, BLACK, 0.001)  # trigger guard
    profile(g, [(0.385, -0.07), (0.415, -0.07), (0.42, -0.15), (0.385, -0.15)], -0.014, 0.014, BLACK, 0.004)  # foregrip
    # folded wire stock
    for sx in (-1, 1):
        box(g, (sx * 0.018, -0.07, -0.05), (0.006, 0.12, 0.008), BRIGHT, 0.002)
    box(g, (0, -0.13, -0.06), (0.042, 0.008, 0.05), BLACK, 0.002)
    red_dot(g, 0.07, -0.012, r=0.018, length=0.04)
    return g


def ashland():
    """Modern carbine: black receiver, tan furniture, red dot, 30 rounds."""
    g = Gun('ashland')
    profile(g, [(-0.03, -0.022), (0.20, -0.022), (0.20, -0.058), (-0.03, -0.058)], -0.023, 0.023, BLACK, 0.002)
    profile(g, [(-0.02, -0.058), (0.18, -0.058), (0.18, -0.07), (0.15, -0.075), (0.15, -0.098),
                (0.08, -0.098), (0.05, -0.085), (0.0, -0.085), (-0.03, -0.065)], -0.021, 0.021, BLACK, 0.0025)
    box(g, (0.0235, 0.075, -0.042), (0.003, 0.07, 0.016), STEEL, 0.001)  # port door
    box(g, (0.026, 0.035, -0.048), (0.01, 0.012, 0.012), STEEL, 0.002)  # forward assist
    box(g, (0, -0.035, -0.02), (0.03, 0.012, 0.01), BLACK, 0.0015)  # charging handle
    rail(g, -0.025, 0.56, -0.012)
    # octagonal handguard, tan, with slots
    tube(g, 0.20, 0.56, 0.031, TAN, z=-0.047, seg=8, bevel=0.003)
    slots(g, 0.24, 0.54, -0.055, 0.0295, 5, BLACK, 0.022, 0.008)
    tube(g, 0.555, 0.565, 0.033, BLACK, z=-0.047, seg=8, bevel=0.001)
    tube(g, 0.56, 0.70, 0.0095, STEEL, z=-0.05)
    box(g, (0, 0.60, -0.05), (0.022, 0.018, 0.026), BLACK, 0.0015)  # gas block
    tube(g, 0.70, 0.765, 0.013, BLACK, z=-0.05, seg=20)
    for y in (0.715, 0.735):
        box(g, (0, y, -0.039), (0.008, 0.008, 0.006), STEEL, 0.0005)
    # magazine, curved forward
    pts = []
    for i in range(9):
        t = i / 8
        pts.append((0.088 + 0.03 * t * t, -0.095 - 0.15 * t))
    back = [(y + 0.058, z) for y, z in pts][::-1]
    profile(g, pts + back, -0.015, 0.015, TAN, 0.003)
    profile(g, [(0.085, -0.243), (0.18, -0.243), (0.18, -0.255), (0.085, -0.255)], -0.016, 0.016, BLACK, 0.002)
    profile(g, [(0.0, -0.085), (0.035, -0.085), (0.012, -0.2), (-0.025, -0.195)], -0.016, 0.016, TAN, 0.005)
    profile(g, [(0.035, -0.085), (0.088, -0.085), (0.088, -0.092), (0.04, -0.112)], -0.004, 0.004, BLACK, 0.001)
    # stock: buffer tube + tan stock body
    tube(g, -0.20, -0.03, 0.016, BLACK, z=-0.045, seg=20)
    profile(g, [(-0.245, -0.03), (-0.12, -0.034), (-0.1, -0.06), (-0.12, -0.075), (-0.235, -0.13),
                (-0.255, -0.13)], -0.021, 0.021, TAN, 0.005)
    box(g, (0, -0.252, -0.08), (0.044, 0.012, 0.105), BLACK, 0.003)  # butt pad
    red_dot(g, 0.11, -0.012)
    return g


def union():
    """Pump shotgun: walnut furniture, blued receiver, bead sight."""
    g = Gun('union', cut=-0.035)
    profile(g, [(-0.02, -0.018), (0.21, -0.022), (0.21, -0.088), (0.0, -0.095), (-0.02, -0.085)],
            -0.024, 0.024, STEEL, 0.003)
    box(g, (0.0245, 0.09, -0.045), (0.003, 0.08, 0.026), BLACK, 0.001)  # loading port
    tube(g, 0.21, 0.80, 0.0125, STEEL, z=-0.035, seg=24)
    tube(g, 0.21, 0.66, 0.011, STEEL, z=-0.065, seg=20)
    tube(g, 0.66, 0.672, 0.012, BRIGHT, z=-0.065, seg=20)
    box(g, (0, 0.65, -0.05), (0.012, 0.012, 0.03), STEEL, 0.001)
    # vent rib and bead
    box(g, (0, 0.5, -0.019), (0.008, 0.6, 0.004), STEEL, 0.0008)
    for i in range(14):
        box(g, (0, 0.23 + i * 0.041, -0.0215), (0.006, 0.006, 0.005), STEEL, 0.0005)
    tube(g, 0.79, 0.796, 0.0028, BRIGHT, z=-0.013, axis='Z', seg=12)
    # ribbed wood pump (a separate moving part)
    pump = Gun('union-pump')
    tube(pump, 0.34, 0.52, 0.027, WOOD, z=-0.058, seg=20, bevel=0.004)
    for i in range(8):
        tube(pump, 0.355 + i * 0.02, 0.362 + i * 0.02, 0.028, WOOD, z=-0.058, seg=20, bevel=0.001)
    # wooden stock with comb and grip
    profile(g, [(-0.02, -0.025), (-0.02, -0.088), (-0.06, -0.12), (-0.30, -0.15), (-0.31, -0.06),
                (-0.15, -0.045), (-0.06, -0.035)], -0.021, 0.021, WOOD, 0.008, 3)
    box(g, (0, -0.31, -0.105), (0.044, 0.014, 0.1), BLACK, 0.004)
    profile(g, [(0.03, -0.09), (0.11, -0.09), (0.11, -0.097), (0.04, -0.118)], -0.004, 0.004, STEEL, 0.001)
    box(g, (0, 0.075, -0.1), (0.004, 0.006, 0.016), BRIGHT, 0.001)  # trigger
    return g, pump


def ridge():
    """Marksman rifle: walnut stock, blued action, mid scope."""
    g = Gun('ridge')
    profile(g, [(-0.02, -0.035), (0.24, -0.035), (0.24, -0.075), (-0.02, -0.075)], -0.02, 0.02, STEEL, 0.003)
    tube(g, 0.24, 0.80, 0.011, STEEL, z=-0.055, r1=0.0085)
    tube(g, 0.80, 0.85, 0.014, BLACK, z=-0.055, seg=20)
    profile(g, [(0.18, -0.048), (0.62, -0.05), (0.62, -0.082), (0.30, -0.095), (0.16, -0.10)],
            -0.025, 0.025, WOOD, 0.007, 3)  # forend
    profile(g, [(-0.02, -0.04), (0.18, -0.048), (0.16, -0.10), (0.12, -0.11), (0.06, -0.11), (0.02, -0.2),
                (-0.03, -0.2), (-0.04, -0.12), (-0.33, -0.16), (-0.34, -0.05), (-0.1, -0.04)],
            -0.022, 0.022, WOOD, 0.008, 3)
    box(g, (0, -0.335, -0.105), (0.046, 0.014, 0.11), BLACK, 0.004)
    profile(g, [(0.06, -0.11), (0.1, -0.2), (0.135, -0.2), (0.12, -0.11)], -0.014, 0.014, BLACK, 0.003)  # box mag
    tube(g, 0.02, 0.06, 0.005, BRIGHT, x=0.022, z=-0.048, axis='X', seg=12)
    tube(g, 0.065, 0.075, 0.009, BRIGHT, x=0.06, z=-0.048, axis='X', seg=16)  # bolt knob
    scope(g, -0.05, 0.27, 0.017, 0.025)
    return g


def pulaski():
    """Belt-fed LMG: olive body, black receiver, box magazine, bipod."""
    g = Gun('pulaski')
    profile(g, [(-0.04, -0.02), (0.24, -0.02), (0.24, -0.075), (0.18, -0.09), (-0.04, -0.09)],
            -0.028, 0.028, BLACK, 0.003)
    box(g, (0, 0.10, -0.015), (0.05, 0.22, 0.012), OLIVE, 0.003)  # feed cover
    rail(g, 0.0, 0.2, -0.006)
    tube(g, 0.24, 0.52, 0.034, OLIVE, z=-0.05, seg=10, bevel=0.003)  # heat shield
    for i in range(6):
        box(g, (0.033, 0.27 + i * 0.042, -0.05), (0.004, 0.024, 0.012), BLACK, 0.001)
        box(g, (-0.033, 0.27 + i * 0.042, -0.05), (0.004, 0.024, 0.012), BLACK, 0.001)
    tube(g, 0.52, 0.78, 0.012, STEEL, z=-0.052)
    tube(g, 0.78, 0.84, 0.016, BLACK, z=-0.052, seg=20)
    box(g, (0, 0.33, -0.005), (0.012, 0.06, 0.02), BLACK, 0.002)  # carry handle front
    box(g, (0, 0.30, 0.008), (0.012, 0.14, 0.008), BLACK, 0.002)
    # box magazine on the left
    profile(g, [(0.06, -0.09), (0.20, -0.09), (0.21, -0.20), (0.05, -0.20)], -0.075, -0.012, OLIVE, 0.006)
    box(g, (-0.044, 0.13, -0.145), (0.065, 0.12, 0.004), BLACK, 0.001)
    profile(g, [(0.0, -0.09), (0.035, -0.09), (0.01, -0.2), (-0.025, -0.195)], -0.016, 0.016, BLACK, 0.005)
    profile(g, [(0.035, -0.09), (0.06, -0.09), (0.06, -0.097), (0.04, -0.115)], -0.004, 0.004, BLACK, 0.001)
    # stock
    profile(g, [(-0.04, -0.025), (-0.28, -0.04), (-0.29, -0.15), (-0.2, -0.15), (-0.1, -0.09), (-0.04, -0.09)],
            -0.024, 0.024, OLIVE, 0.007, 3)
    box(g, (0, -0.29, -0.095), (0.05, 0.014, 0.115), BLACK, 0.004)
    # folded bipod
    for sx in (-1, 1):
        box(g, (sx * 0.014, 0.66, -0.072), (0.007, 0.2, 0.007), BLACK, 0.002)
    box(g, (0, 0.76, -0.06), (0.03, 0.02, 0.02), BLACK, 0.002)
    red_dot(g, 0.08, -0.006, r=0.022, length=0.055)
    return g


def halsted():
    """Bolt sniper: olive chassis, long barrel, big scope, folded bipod."""
    g = Gun('halsted')
    profile(g, [(-0.03, -0.04), (0.26, -0.04), (0.26, -0.08), (-0.03, -0.08)], -0.021, 0.021, BLACK, 0.003)
    tube(g, 0.26, 0.96, 0.013, BLACK, z=-0.058, r1=0.011, seg=24)
    tube(g, 0.96, 1.04, 0.017, BLACK, z=-0.058, seg=20)
    for i in range(4):
        box(g, (0, 0.975 + i * 0.016, -0.045), (0.036, 0.007, 0.006), STEEL, 0.0006)
    profile(g, [(0.12, -0.05), (0.64, -0.05), (0.64, -0.09), (0.12, -0.105)], -0.026, 0.026, OLIVE, 0.004)
    slots(g, 0.3, 0.62, -0.07, 0.0255, 5, BLACK, 0.03, 0.01)
    profile(g, [(-0.03, -0.045), (0.12, -0.05), (0.12, -0.105), (0.08, -0.11), (0.04, -0.21), (0.0, -0.21),
                (-0.02, -0.12), (-0.12, -0.12), (-0.34, -0.17), (-0.36, -0.04)],
            -0.022, 0.022, OLIVE, 0.006, 3)
    box(g, (0, -0.2, -0.03), (0.03, 0.1, 0.014), OLIVE, 0.003)  # cheek riser
    box(g, (0, -0.365, -0.105), (0.046, 0.016, 0.13), BLACK, 0.004)
    profile(g, [(0.08, -0.11), (0.11, -0.19), (0.145, -0.19), (0.13, -0.11)], -0.013, 0.013, BLACK, 0.003)
    tube(g, 0.03, 0.07, 0.005, BRIGHT, x=0.022, z=-0.055, axis='X', seg=12)
    tube(g, 0.065, 0.077, 0.011, BLACK, x=0.065, z=-0.055, axis='X', seg=16)
    for sx in (-1, 1):
        box(g, (sx * 0.016, 0.56, -0.105), (0.008, 0.2, 0.008), BLACK, 0.002)
    scope(g, -0.07, 0.33, 0.02, 0.031)
    return g


def archer():
    """Six-shot revolving grenade launcher: olive drum, black frame."""
    g = Gun('archer')
    tube(g, 0.04, 0.2, 0.055, OLIVE, z=-0.085, seg=24, bevel=0.004)  # drum
    for k in range(6):
        t = 2 * math.pi * k / 6
        tube(g, 0.04, 0.2, 0.019, BLACK, x=0.038 * math.cos(t), z=-0.085 + 0.038 * math.sin(t), seg=14, r1=0.019)
        box(g, (0.054 * math.cos(t + 0.5), 0.12, -0.085 + 0.054 * math.sin(t + 0.5)), (0.006, 0.13, 0.006), BLACK, 0.001)
    tube(g, 0.2, 0.52, 0.026, BLACK, z=-0.075, seg=20, inner=0.02)
    box(g, (0, 0.36, -0.042), (0.016, 0.32, 0.014), BLACK, 0.002)
    tube(g, 0.3, 0.48, 0.031, OLIVE, z=-0.075, seg=12, bevel=0.003)  # barrel shroud
    profile(g, [(0.0, -0.03), (0.04, -0.03), (0.04, -0.14), (0.0, -0.14)], -0.018, 0.018, BLACK, 0.003)
    profile(g, [(0.2, -0.03), (0.24, -0.03), (0.24, -0.14), (0.2, -0.14)], -0.018, 0.018, BLACK, 0.003)
    box(g, (0, 0.12, -0.03), (0.02, 0.24, 0.012), BLACK, 0.002)
    rail(g, 0.02, 0.22, -0.016)
    profile(g, [(0.39, -0.1), (0.425, -0.1), (0.43, -0.2), (0.395, -0.2)], -0.014, 0.014, OLIVE, 0.004)  # front grip
    profile(g, [(-0.02, -0.12), (0.02, -0.12), (0.0, -0.22), (-0.035, -0.215)], -0.016, 0.016, OLIVE, 0.005)
    tube(g, -0.21, 0.0, 0.016, BLACK, z=-0.07, seg=16)
    profile(g, [(-0.25, -0.05), (-0.16, -0.055), (-0.15, -0.08), (-0.24, -0.14), (-0.26, -0.14)],
            -0.022, 0.022, OLIVE, 0.005)
    red_dot(g, 0.1, -0.016, r=0.022, length=0.05)
    return g


def irons(g, rear_y, front_y, top=-0.011, fid=STEEL):
    """Open iron sights whose tops sit on the sight line (aimY lifts them)."""
    box(g, (0, rear_y, top - 0.006), (0.026, 0.008, 0.012), fid, 0.0012)
    for sx in (-1, 1):
        box(g, (sx * 0.0075, rear_y, top - 0.001), (0.007, 0.008, 0.006), fid, 0.0008)
    box(g, (0, front_y, top - 0.008), (0.012, 0.014, 0.012), fid, 0.0012)
    box(g, (0, front_y, top - 0.0025), (0.0028, 0.008, 0.007), PAINT, 0.0006)


def damen():
    """Lever-action carbine: brass receiver, blued barrel over a tube
    magazine, walnut forend and wrist, big loop lever."""
    g = Gun('damen', cut=-0.035)
    profile(g, [(-0.02, -0.036), (0.03, -0.024), (0.17, -0.024), (0.17, -0.078), (0.12, -0.09), (0.0, -0.09),
                (-0.02, -0.075)], -0.0215, 0.0215, BRASS, 0.004, round=0.012)
    box(g, (0.0222, 0.08, -0.042), (0.002, 0.07, 0.022), STEEL, 0.0008)  # loading gate side plate
    pins(g, [(0.02, -0.04), (0.06, -0.072), (0.14, -0.04), (0.1, -0.072)], 0.0215)
    tube(g, 0.17, 0.72, 0.0115, STEEL, z=-0.04, r1=0.0105, seg=28)
    tube(g, 0.17, 0.66, 0.0095, STEEL, z=-0.066, seg=24)
    tube(g, 0.655, 0.668, 0.0115, BRIGHT, z=-0.066, seg=24)  # mag cap
    for y in (0.4, 0.62):
        pipe(g, arc(y, -0.053, 0.0001, 0.026, -90, 270, 16), 0.0022, STEEL, seg=8)  # barrel bands
    profile(g, [(0.17, -0.03), (0.42, -0.035), (0.43, -0.075), (0.17, -0.088)], -0.022, 0.022, WOOD, 0.008, round=0.014)
    # wrist and comb of the straight stock (cut short of the eye)
    profile(g, [(-0.02, -0.034), (-0.02, -0.075), (-0.07, -0.105), (-0.2, -0.13), (-0.2, -0.07),
                (-0.07, -0.056)], -0.019, 0.019, WOOD, 0.008, round=0.016)
    # loop lever and trigger
    lever = arc(0.04, -0.118, 0.042, 0.026, 200, 340, 12)
    pipe(g, [(0.12, -0.088)] + lever[::-1] + [(0.0, -0.1)], 0.0045, STEEL, seg=10)
    pipe(g, arc(0.025, -0.127, 0.026, 0.022, 120, 320, 12), 0.0045, STEEL, seg=10)  # finger loop
    box(g, (0, 0.07, -0.1), (0.004, 0.006, 0.018), BRIGHT, 0.001)
    tube(g, -0.01, 0.0, 0.007, STEEL, z=-0.022, seg=16)  # hammer
    box(g, (0, -0.013, -0.012), (0.008, 0.01, 0.014), STEEL, 0.0015)
    irons(g, 0.25, 0.7)
    return g


def division():
    """Battle rifle: walnut stock and handguard, steel receiver, straight
    20-round box magazine, compact red dot on a rail."""
    g = Gun('division')
    profile(g, [(-0.03, -0.02), (0.25, -0.022), (0.25, -0.062), (-0.03, -0.064)], -0.02, 0.02, STEEL, 0.003, round=0.006)
    box(g, (0.021, 0.08, -0.035), (0.003, 0.08, 0.014), BLACK, 0.001)  # op rod channel
    box(g, (0.026, 0.13, -0.035), (0.01, 0.014, 0.014), BRIGHT, 0.002)  # op handle
    pins(g, [(0.0, -0.05), (0.2, -0.05)], 0.02)
    rail(g, 0.0, 0.2, -0.01)
    tube(g, 0.25, 0.86, 0.0115, STEEL, z=-0.045, r1=0.01, seg=28)
    tube(g, 0.45, 0.70, 0.009, STEEL, z=-0.065, seg=20)  # gas cylinder
    box(g, (0, 0.70, -0.056), (0.02, 0.02, 0.03), STEEL, 0.002)
    tube(g, 0.83, 0.9, 0.0145, BLACK, z=-0.045, seg=6)  # flash hider
    for k in range(5):
        box(g, (0, 0.845 + k * 0.011, -0.03), (0.004, 0.006, 0.006), BLACK, 0.0005)
    # walnut stock body with pistol-grip swell, forend and top guard
    profile(g, [(-0.03, -0.06), (0.25, -0.062), (0.56, -0.066), (0.56, -0.088), (0.25, -0.1), (0.17, -0.1),
                (0.06, -0.11), (0.02, -0.18), (-0.03, -0.18), (-0.06, -0.11), (-0.2, -0.13), (-0.2, -0.06)],
            -0.025, 0.025, WOOD, 0.008, round=0.018)
    profile(g, [(0.3, -0.026), (0.52, -0.03), (0.52, -0.05), (0.3, -0.05)], -0.017, 0.017, WOOD, 0.005, round=0.01)
    pipe(g, arc(0.56, -0.06, 0.0001, 0.03, -90, 270, 16), 0.0026, STEEL, seg=8)
    profile(g, [(0.085, -0.1), (0.135, -0.1), (0.14, -0.235), (0.09, -0.235)], -0.016, 0.016, BLACK, 0.003, round=0.006)
    box(g, (0, 0.115, -0.236), (0.036, 0.058, 0.008), STEEL, 0.0015)
    pipe(g, arc(0.07, -0.108, 0.03, 0.018, 180, 360, 12), 0.003, STEEL, seg=8)  # guard
    box(g, (0, 0.07, -0.108), (0.004, 0.006, 0.018), BRIGHT, 0.001)
    red_dot(g, 0.1, -0.01)
    return g


def milwaukee():
    """Semi-auto combat shotgun: moulded black receiver, vent-ribbed barrel,
    olive drum magazine, red dot."""
    g = Gun('milwaukee')
    profile(g, [(-0.03, -0.02), (0.22, -0.02), (0.24, -0.04), (0.24, -0.09), (0.0, -0.095), (-0.03, -0.08)],
            -0.026, 0.026, BLACK, 0.006, round=0.014)
    rail(g, -0.02, 0.22, -0.012)
    box(g, (0.0265, 0.08, -0.05), (0.002, 0.07, 0.02), STEEL, 0.0008)  # ejection port
    box(g, (0.03, 0.13, -0.052), (0.012, 0.01, 0.01), BRIGHT, 0.002)  # charging handle
    pins(g, [(0.02, -0.075), (0.18, -0.075)], 0.026, fid=STEEL)
    tube(g, 0.24, 0.72, 0.0135, STEEL, z=-0.042, seg=28)
    tube(g, 0.24, 0.62, 0.019, BLACK, z=-0.06, seg=10, bevel=0.002)  # gas tube shroud
    slots(g, 0.27, 0.6, -0.06, 0.018, 6, BLACK, 0.026, 0.006)
    box(g, (0, 0.5, -0.026), (0.008, 0.46, 0.004), STEEL, 0.0008)  # vent rib
    for i in range(12):
        box(g, (0, 0.29 + i * 0.038, -0.029), (0.006, 0.006, 0.005), STEEL, 0.0005)
    tube(g, 0.71, 0.74, 0.016, BLACK, z=-0.042, seg=8)  # breacher choke
    # drum magazine, axis across the gun
    tube(g, 0.065, 0.15, 0.058, OLIVE, z=-0.15, x=0.0425, axis='X', seg=32, bevel=0.003)
    tube(g, 0.09, 0.125, 0.06, BLACK, z=-0.15, x=0.045, axis='X', seg=32, bevel=0.002)
    profile(g, [(0.09, -0.09), (0.13, -0.09), (0.13, -0.11), (0.09, -0.11)], -0.018, 0.018, BLACK, 0.002)
    profile(g, [(0.0, -0.09), (0.04, -0.09), (0.02, -0.2), (-0.018, -0.195)], -0.017, 0.017, BLACK, 0.006, round=0.012)
    pipe(g, arc(0.06, -0.1, 0.028, 0.016, 180, 360, 12), 0.003, BLACK, seg=8)
    tube(g, -0.2, -0.03, 0.017, BLACK, z=-0.05, seg=20)
    profile(g, [(-0.25, -0.03), (-0.12, -0.034), (-0.1, -0.06), (-0.24, -0.14), (-0.26, -0.14)], -0.021, 0.021, BLACK, 0.006)
    red_dot(g, 0.1, -0.012, r=0.02, length=0.046)
    return g


def grand():
    """Heavy machine gun: olive receiver, perforated barrel jacket, side
    ammunition box with a brass belt feeding in, carry handle, bipod."""
    g = Gun('grand')
    profile(g, [(-0.01, -0.05), (0.04, -0.018), (0.26, -0.018), (0.26, -0.092), (0.2, -0.1), (-0.01, -0.1)], -0.031, 0.031, OLIVE, 0.004, round=0.01)
    box(g, (0, 0.14, -0.012), (0.058, 0.2, 0.012), BLACK, 0.003)  # top cover
    rail(g, 0.05, 0.22, -0.003)
    pins(g, [(-0.03, -0.08), (0.05, -0.04), (0.23, -0.08), (0.15, -0.088)], 0.031, fid=STEEL)
    # perforated jacket: a pipe with rows of dark ports
    tube(g, 0.26, 0.74, 0.03, BLACK, z=-0.052, seg=28, inner=0.024, bevel=0.001)
    tube(g, 0.26, 0.9, 0.013, STEEL, z=-0.052, seg=24)
    for i in range(7):
        for k in range(6):
            t = 2 * math.pi * k / 6 + (i % 2) * 0.5
            box(g, (0.0305 * math.cos(t), 0.29 + i * 0.062, -0.052 + 0.0305 * math.sin(t)), (0.006, 0.022, 0.006), OLIVE, 0.001)
    tube(g, 0.88, 0.95, 0.019, BLACK, z=-0.052, seg=10)  # muzzle brake
    for y in (0.9, 0.925):
        box(g, (0, y, -0.052), (0.044, 0.008, 0.01), BLACK, 0.0006)
    # carry handle
    pipe(g, [(0.06, -0.006), (0.08, 0.018), (0.18, 0.018), (0.2, -0.006)], 0.006, BLACK, x=0.0, seg=10)
    # ammunition box on the left and the belt
    profile(g, [(0.04, -0.1), (0.2, -0.1), (0.2, -0.24), (0.04, -0.24)], -0.105, -0.03, OLIVE, 0.006, round=0.01)
    box(g, (-0.068, 0.12, -0.103), (0.08, 0.17, 0.008), BLACK, 0.002)  # lid
    pipe(g, arc(0.12, -0.24, 0.05, 0.001, 180, 360, 6), 0.004, BLACK, x=-0.068)  # handle
    for k in range(7):
        y = 0.075 + k * 0.012
        tube(g, y, y + 0.007, 0.0035, BRASS, z=-0.088 + k * 0.006, x=-0.03, axis='X', seg=10)
    profile(g, [(0.0, -0.1), (0.04, -0.1), (0.02, -0.21), (-0.02, -0.205)], -0.018, 0.018, BLACK, 0.006, round=0.012)
    pipe(g, arc(0.07, -0.108, 0.03, 0.018, 180, 360, 12), 0.003, BLACK, seg=8)
    profile(g, [(-0.01, -0.055), (-0.28, -0.065), (-0.29, -0.16), (-0.2, -0.16), (-0.1, -0.1), (-0.01, -0.1)],
            -0.026, 0.026, OLIVE, 0.007, 3)
    for sx in (-1, 1):
        pipe(g, [(0.62, -0.08), (0.84, -0.09)], 0.005, BLACK, x=sx * 0.016, seg=8)
    box(g, (0, 0.62, -0.075), (0.04, 0.03, 0.022), BLACK, 0.003)
    red_dot(g, 0.08, -0.003, r=0.022, length=0.055)
    return g


def belmont():
    """Side-by-side double-barrel: bright engraved action, walnut stock and
    splinter forend, twin triggers, brass bead."""
    g = Gun('belmont', cut=-0.035)
    profile(g, [(-0.02, -0.042), (0.03, -0.03), (0.13, -0.03), (0.14, -0.05), (0.14, -0.085), (0.02, -0.09), (-0.02, -0.075)],
            -0.027, 0.027, BRIGHT, 0.004, round=0.014)
    pins(g, [(0.03, -0.07), (0.11, -0.07), (0.07, -0.045)], 0.027, fid=STEEL)
    for sx in (-1, 1):
        tube(g, 0.13, 0.72, 0.0135, STEEL, x=sx * 0.0135, z=-0.04, r1=0.0125, seg=28)
        tube(g, 0.715, 0.72, 0.0145, BRIGHT, x=sx * 0.0135, z=-0.04, seg=28)
    box(g, (0, 0.43, -0.024), (0.01, 0.58, 0.006), STEEL, 0.0012)  # top rib
    box(g, (0, 0.43, -0.056), (0.01, 0.58, 0.008), STEEL, 0.0012)  # bottom rib
    tube(g, 0.705, 0.712, 0.0028, BRASS, z=-0.0135, axis='Z', seg=12)  # bead (top at -0.011)
    profile(g, [(0.14, -0.05), (0.36, -0.052), (0.36, -0.074), (0.14, -0.088)], -0.024, 0.024, WOOD, 0.007, round=0.012)
    profile(g, [(-0.02, -0.04), (-0.02, -0.08), (-0.07, -0.11), (-0.2, -0.135), (-0.2, -0.07), (-0.07, -0.058)],
            -0.02, 0.02, WOOD, 0.008, round=0.016)
    tube(g, -0.008, 0.004, 0.006, STEEL, x=-0.008, z=-0.024, seg=12)  # hammers
    tube(g, -0.008, 0.004, 0.006, STEEL, x=0.008, z=-0.024, seg=12)
    box(g, (0, 0.0, -0.022), (0.008, 0.022, 0.006), BRIGHT, 0.001)  # top lever
    pipe(g, arc(0.06, -0.093, 0.035, 0.022, 180, 360, 12), 0.003, STEEL, seg=8)
    for y in (0.05, 0.072):
        box(g, (0, y, -0.1), (0.004, 0.006, 0.018), BRIGHT, 0.001)
    return g


def grenade():
    """Hand frag: olive ovoid body, steel spoon, pull ring. Origin at centre."""
    g = Gun('frag')
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=20, v_segments=14, radius=0.032)
    for v in bm.verts:
        v.co.z *= 1.18
    me = bpy.data.meshes.new('f')
    bm.to_mesh(me)
    bm.free()
    g.add(finish(link(me)), OLIVE)
    tube(g, 0.036, 0.05, 0.012, STEEL, axis='Z', seg=16)
    box(g, (0.012, 0, 0.01), (0.008, 0.014, 0.075), BRIGHT, 0.002)  # spoon
    tube(g, 0.042, 0.044, 0.011, BRIGHT, x=-0.016, axis='X', seg=16, inner=0.0085)  # ring
    for o in g.parts:
        o.data.transform(Matrix.Translation((0, 0, -0.01)))
    return g


def join(g):
    for o in scene.objects:
        o.select_set(False)
    for o in g.parts:
        o.select_set(True)
    bpy.context.view_layer.objects.active = g.parts[0]
    bpy.ops.object.join()
    ob = g.parts[0]
    ob.name = 'look-' + g.name
    ob.data.name = ob.name
    # Split long edges so the baked occlusion has vertices to live on.
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    if g.name != 'frag':
        # The eye sits about 0.27 m behind the sight when aiming: stocks end
        # short of it (as the heritage set does) so they never fill the view.
        geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
        cut = bmesh.ops.bisect_plane(bm, geom=geom, plane_co=(0, g.cut, 0), plane_no=(0, 1, 0), clear_inner=True)
        edges = [e for e in bm.edges if e.is_boundary]
        if edges:
            bmesh.ops.holes_fill(bm, edges=edges, sides=0)
    for _ in range(3):
        long = [e for e in bm.edges if e.calc_length() > 0.035]
        if not long:
            break
        bmesh.ops.subdivide_edges(bm, edges=long, cuts=1, use_grid_fill=True)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    bm.to_mesh(ob.data)
    bm.free()
    return ob


def bake_ao(objs):
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 96
    scene.cycles.device = 'CPU'
    scene.render.bake.target = 'VERTEX_COLORS'
    world = bpy.data.worlds.new('w')
    scene.world = world
    for ob in objs:
        for o in objs:
            o.hide_render = o is not ob
        me = ob.data
        ao = me.color_attributes.new('AO', 'FLOAT_COLOR', 'POINT')
        me.color_attributes.active_color = ao
        mat = bpy.data.materials.new('m')
        me.materials.clear()
        me.materials.append(mat)
        for o in scene.objects:
            o.select_set(False)
        ob.select_set(True)
        bpy.context.view_layer.objects.active = ob
        bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
        col = me.color_attributes['Col']
        for c, a in zip(col.data, ao.data):
            c.color = (c.color[0], 0.25 + 0.75 * a.color[0], 0, 1)
        me.color_attributes.remove(ao)
        me.color_attributes.active_color = me.color_attributes['Col']
        me.materials.clear()
    for o in objs:
        o.hide_render = False


guns = [kedzie(), ashland(), *union(), ridge(), pulaski(), halsted(), archer(), damen(), division(), milwaukee(), grand(), belmont(), grenade()]
objs = [join(g) for g in guns]
bake_ao(objs)
for ob in objs:
    print(f'   {ob.name:16s} {len(ob.data.polygons):6d} triangles')

if PREVIEW:
    import json
    data = {}
    for ob in objs:
        me = ob.data
        col = me.color_attributes['Col']
        pos, color, index = [], [], []
        for v in me.vertices:
            # Blender (x, y, z) -> glTF (x, z, -y)
            pos += [v.co.x, v.co.z, -v.co.y]
        for c in col.data:
            color += [c.color[0], c.color[1], 0, 1]
        for p in me.polygons:
            index += list(p.vertices)
        data[ob.name] = {'position': pos, 'color': color, 'index': index}
    json.dump(data, open('/tmp/claude-0/s/698955219873/scratchpad/arsenal.json', 'w'))

for o in scene.objects:
    o.select_set(o in objs)
raw = OUT.replace('.glb', '-raw.glb')
bpy.ops.export_scene.gltf(filepath=raw, export_format='GLB', use_selection=True, export_vertex_color='ACTIVE',
                          export_all_vertex_colors=False, export_normals=True, export_materials='NONE',
                          export_texcoords=False, export_apply=True)
subprocess.run(['npx', '--yes', 'gltfpack@1.3.0', '-i', raw, '-o', OUT, '-cc', '-kn', '-km', '-ke'], check=True, cwd=ROOT)
os.remove(raw)
print('   wrote', OUT, os.path.getsize(OUT) // 1024, 'KiB')
