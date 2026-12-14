"""Small mesh-building kit for the California station.

Everything is authored in game coordinates (metres, x toward the southwest,
y up, z toward the northwest along the Blue Line). Geometry accumulates per
(atlas, material) and becomes one Blender object each, so the exported GLB
has few draw calls. Blender is Z-up, so a game point (x, y, z) is stored as
(x, -z, y); the glTF exporter turns that back into (x, y, z).
"""

import math
from collections import defaultdict

import bpy
import bmesh
from mathutils import Vector, Matrix
from mathutils.geometry import tessellate_polygon

V = Vector


def bl(p):
    return (p[0], -p[2], p[1])


def newell(pts):
    n = V((0, 0, 0))
    m = len(pts)
    for i in range(m):
        a, b = pts[i], pts[(i + 1) % m]
        n.x += (a.y - b.y) * (a.z + b.z)
        n.y += (a.z - b.z) * (a.x + b.x)
        n.z += (a.x - b.x) * (a.y + b.y)
    return n


def orient_solid(pts, faces):
    """Reverse every face of a closed shell whose winding points inward."""
    vol = 0.0
    for f in faces:
        a = pts[f[0]]
        for i in range(1, len(f) - 1):
            vol += a.dot(pts[f[i]].cross(pts[f[i + 1]]))
    if vol < 0:
        return [tuple(reversed(f)) for f in faces]
    return list(faces)


class Part:
    def __init__(self):
        self.verts = []
        self.faces = []
        self.uvs = []  # per face: list of (u, v) or None for automatic
        self.smooth = []

    def add(self, pts, faces, uvs=None, smooth=False):
        base = len(self.verts)
        self.verts.extend(pts)
        for i, f in enumerate(faces):
            self.faces.append([base + k for k in f])
            self.uvs.append(uvs[i] if uvs else None)
            self.smooth.append(smooth)


class Kit:
    def __init__(self):
        self.parts = defaultdict(Part)
        self.atlas = 'core'
        # Optional: (atlas, face centroid) -> atlas, to split by location.
        self.zone = None
        # Optional tag: tagged geometry stays a separate object (breakables).
        self.tag = None

    def part(self, mat):
        return self.parts[(self.atlas, mat, self.tag)]

    # Axis-aligned box from two corners.
    def box(self, mat, a, b, skip=()):
        x0, y0, z0 = (min(a[i], b[i]) for i in range(3))
        x1, y1, z1 = (max(a[i], b[i]) for i in range(3))
        p = [V(v) for v in (
            (x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1),
            (x0, y1, z0), (x1, y1, z0), (x1, y1, z1), (x0, y1, z1))]
        faces = {
            'bottom': (0, 1, 2, 3), 'top': (4, 7, 6, 5),
            'front': (3, 2, 6, 7), 'back': (1, 0, 4, 5),
            'left': (0, 3, 7, 4), 'right': (2, 1, 5, 6)}
        self.part(mat).add(p, [f for k, f in faces.items() if k not in skip])

    # Box with centre, size and a rotation matrix (3x3, game axes).
    def obox(self, mat, c, size, rot=None, skip=()):
        hx, hy, hz = (s / 2 for s in size)
        rot = rot or Matrix.Identity(3)
        c = V(c)
        corners = [(-hx, -hy, -hz), (hx, -hy, -hz), (hx, -hy, hz), (-hx, -hy, hz),
                   (-hx, hy, -hz), (hx, hy, -hz), (hx, hy, hz), (-hx, hy, hz)]
        p = [c + rot @ V(k) for k in corners]
        faces = {
            'bottom': (0, 1, 2, 3), 'top': (4, 7, 6, 5),
            'front': (3, 2, 6, 7), 'back': (1, 0, 4, 5),
            'left': (0, 3, 7, 4), 'right': (2, 1, 5, 6)}
        flip = rot.determinant() < 0
        self.part(mat).add(p, [tuple(reversed(f)) if flip else f
                               for k, f in faces.items() if k not in skip])

    # Rectangular beam from p0 to p1; w across, h along `up`.
    def beam(self, mat, p0, p1, w, h, up=(0, 1, 0)):
        p0, p1 = V(p0), V(p1)
        d = p1 - p0
        L = d.length
        if L < 1e-6:
            return
        f = d / L
        u = V(up)
        if abs(f.dot(u.normalized())) > 0.95:
            u = V((1, 0, 0)) if abs(f.x) < 0.9 else V((0, 0, 1))
        s = f.cross(u).normalized()
        u = s.cross(f).normalized()
        rot = Matrix((s, u, f)).transposed()
        self.obox(mat, (p0 + p1) / 2, (w, h, L), rot)

    # Cylinder between two points.
    def cyl(self, mat, p0, p1, r, seg=10, caps=True, r1=None):
        p0, p1 = V(p0), V(p1)
        r1 = r if r1 is None else r1
        f = (p1 - p0).normalized()
        a = V((1, 0, 0)) if abs(f.x) < 0.9 else V((0, 1, 0))
        s = f.cross(a).normalized()
        u = s.cross(f)
        pts = []
        for k in range(seg):
            t = 2 * math.pi * k / seg
            o = s * math.cos(t) + u * math.sin(t)
            pts += [p0 + o * r, p1 + o * r1]
        faces = [(2 * k, 2 * ((k + 1) % seg), 2 * ((k + 1) % seg) + 1, 2 * k + 1)
                 for k in range(seg)]
        if caps:
            faces.append(tuple(2 * k for k in reversed(range(seg))))
            faces.append(tuple(2 * k + 1 for k in range(seg)))
            faces = orient_solid(pts, faces)
        else:
            faces = [tuple(reversed(f)) for f in faces]
        self.part(mat).add(pts, faces, smooth=True)

    # Tube swept along a polyline.
    def tube(self, mat, path, r, seg=8):
        path = [V(p) for p in path]
        rings = []
        for i, p in enumerate(path):
            a = path[max(i - 1, 0)]
            b = path[min(i + 1, len(path) - 1)]
            f = (b - a).normalized()
            ref = V((0, 1, 0)) if abs(f.y) < 0.9 else V((1, 0, 0))
            s = f.cross(ref).normalized()
            u = s.cross(f)
            rings.append([p + (s * math.cos(t) + u * math.sin(t)) * r
                          for t in (2 * math.pi * k / seg for k in range(seg))])
        pts = [q for ring in rings for q in ring]
        faces = []
        for i in range(len(rings) - 1):
            for k in range(seg):
                a, b = i * seg + k, i * seg + (k + 1) % seg
                faces.append((a, b, b + seg, a + seg))
        faces.append(tuple(reversed(range(seg))))
        n = len(rings) - 1
        faces.append(tuple(n * seg + k for k in range(seg)))
        self.part(mat).add(pts, orient_solid(pts, faces), smooth=True)

    # Surface of revolution around a vertical axis at c. profile: (r, y).
    def lathe(self, mat, c, profile, seg=16):
        c = V(c)
        pts = []
        for r, y in profile:
            for k in range(seg):
                t = 2 * math.pi * k / seg
                pts.append(c + V((r * math.cos(t), y, r * math.sin(t))))
        faces = []
        for i in range(len(profile) - 1):
            for k in range(seg):
                a, b = i * seg + k, i * seg + (k + 1) % seg
                faces.append((a, a + seg, b + seg, b))
        self.part(mat).add(pts, faces, smooth=True)

    # Flat polygon extruded along `n` by t. poly: 2D points in the plane
    # spanned by u (first coordinate) and v (second) from origin o.
    def plate(self, mat, o, u, v, poly, t):
        o, u, v = V(o), V(u), V(v)
        n = u.cross(v).normalized() * t
        ring = [o + u * a + v * b for a, b in poly]
        m = len(ring)
        pts = ring + [q + n for q in ring]
        tris = tessellate_polygon([[V((a, b, 0)) for a, b in poly]])
        faces = [(c, b, a) for a, b, c in tris]
        faces += [(a + m, b + m, c + m) for a, b, c in tris]
        faces += [(k, (k + 1) % m, (k + 1) % m + m, k + m) for k in range(m)]
        self.part(mat).add(pts, orient_solid(pts, faces))

    # Vertical prism over a 2D ring of (x, z) points.
    def prism(self, mat, ring, y0, y1, top=True, roofmat=None, bottom=False):
        m = len(ring)
        # Wind counter-clockwise when seen from above (+y).
        area = sum(ring[k][0] * ring[(k + 1) % m][1] - ring[(k + 1) % m][0] * ring[k][1]
                   for k in range(m))
        if area > 0:
            ring = ring[::-1]
        pts = [V((x, y0, z)) for x, z in ring] + [V((x, y1, z)) for x, z in ring]
        walls = [(k, (k + 1) % m, (k + 1) % m + m, k + m) for k in range(m)]
        self.part(mat).add(pts, walls)
        if top or bottom:
            tris = tessellate_polygon([[V((x, z, 0)) for x, z in ring]])
            for want, y, m2 in ((1, y1, roofmat or mat), (-1, y0, mat)):
                if (want > 0 and not top) or (want < 0 and not bottom):
                    continue
                q = [V((x, y, z)) for x, z in ring]
                fs = []
                for a, b, c in tris:
                    n = (q[b] - q[a]).cross(q[c] - q[a])
                    fs.append((a, b, c) if n.y * want > 0 else (c, b, a))
                self.part(m2).add(q, fs)

    # A polygon whose normal is turned to face `want`.
    def face(self, mat, pts, want, uv=None):
        pts = [V(p) for p in pts]
        idx = list(range(len(pts)))
        if newell(pts).dot(V(want)) < 0:
            idx.reverse()
            if uv:
                uv = list(reversed(uv))
        self.part(mat).add([pts[i] for i in idx], [tuple(range(len(pts)))], uvs=[list(uv)] if uv else None)

    # A closed hexahedron given 8 points (bottom 4, top 4) split over materials.
    def hexa(self, mats, pts):
        pts = [V(p) for p in pts]
        faces = [(0, 1, 2, 3), (4, 7, 6, 5), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)]
        faces = orient_solid(pts, faces)
        for f, m in zip(faces, mats):
            if m:
                self.part(m).add([pts[i] for i in f], [(0, 1, 2, 3)])

    # A single quad with explicit UVs (double-sided materials, signs, cards).
    def quad(self, mat, pts, uv=((0, 0), (1, 0), (1, 1), (0, 1))):
        self.part(mat).add([V(p) for p in pts], [(0, 1, 2, 3)], uvs=[list(uv)])

    def build(self, collection):
        groups = defaultdict(lambda: ([], [], []))
        for (atlas, mat, tag), part in self.parts.items():
            for fi, f in enumerate(part.faces):
                a = atlas
                if self.zone:
                    c = sum((part.verts[i] for i in f), V((0, 0, 0))) / len(f)
                    a = self.zone(atlas, c)
                verts, faces, meta = groups[(a, mat, tag)]
                base = len(verts)
                verts.extend(part.verts[i] for i in f)
                faces.append(tuple(range(base, base + len(f))))
                meta.append((part.uvs[fi], part.smooth[fi]))
        objs = []
        for (atlas, mat, tag), (verts, faces, meta) in groups.items():
            name = f'{atlas}.{mat}' + (f'.{tag}' if tag else '')
            me = bpy.data.meshes.new(name)
            me.from_pydata([bl(p) for p in verts], [], faces)
            me.polygons.foreach_set('use_smooth', [m[1] for m in meta])
            uv = me.uv_layers.new(name='uv')
            flag = me.attributes.new('explicit', 'INT', 'FACE')
            for poly, m in zip(me.polygons, meta):
                if m[0]:
                    flag.data[poly.index].value = 1
                    for k, li in enumerate(poly.loop_indices):
                        uv.data[li].uv = m[0][k]
            me.update()
            bm = bmesh.new()
            bm.from_mesh(me)
            bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
            bm.to_mesh(me)
            bm.free()
            ob = bpy.data.objects.new(name, me)
            ob['atlas'] = atlas
            ob['mat'] = mat
            if tag:
                ob['tag'] = tag
            collection.objects.link(ob)
            objs.append(ob)
        return objs


def world_uv(ob):
    """Box-project UV0 in metres in game space, keeping explicit UVs."""
    me = ob.data
    bm = bmesh.new()
    bm.from_mesh(me)
    uv = bm.loops.layers.uv.get('uv') or bm.loops.layers.uv.new('uv')
    flag = bm.faces.layers.int.get('explicit')
    for f in bm.faces:
        if flag is not None and f[flag]:
            continue
        nb = f.normal  # Blender axes: X = game x, Y = -game z, Z = game y
        ax = max(range(3), key=lambda i: abs(nb[i]))
        for l in f.loops:
            c = l.vert.co
            gx, gz, gy = c.x, -c.y, c.z
            if ax == 2:  # horizontal face: u = x, v = z
                l[uv].uv = (gx, gz if nb.z > 0 else -gz)
            elif ax == 0:  # faces along x: u = z
                l[uv].uv = (-gz if nb.x > 0 else gz, gy)
            else:
                l[uv].uv = (gx if nb.y < 0 else -gx, gy)
    bm.to_mesh(me)
    bm.free()
