"""Logan Square: original modular kit and near-field characters.
blender -b -t 2 -P tools/depot.py -- /tmp/depot.glb
The authoring space is metres, +Y up and +Z toward the stairs.
"""

import bpy, bmesh, sys, math
from math import sin, cos, pi, sqrt, exp
from mathutils import Vector as V
from mathutils.bvhtree import BVHTree

bpy.ops.wm.read_factory_settings(use_empty=True)
out = sys.argv[sys.argv.index("--") + 1]
# RGB and surface roughness. A separate range marks diffuse light panels.
inox = (0xA3A6A6, 0.29)
alu = (0xC1C6C7, 0.36)
iron = (0x515961, 0.42)
rubber = (0x171E23, 0.75)
black = (0x151A1C, 0.39)
shadow = (0x060B12, 0.87)
blue = (0x115281, 0.4)
ivory = (0xE2DCCF, 0.58)
red = (0xD5281C, 0.43)
brass = (0xE4AC42, 0.44)
lens = (0x273541, 0.095)
white = (0xFFF3DC, 1)
lamp = (0xFFCA80, 1)
green = (0x41EFB9, 1)
amber = (0xFF933E, 1)
verts = []
skins = []
polys = []


def profile(w, h, r, n):
    a = w / 2
    b = h / 2
    r = max(0.00001, min(r, a * 0.999, b * 0.999))
    for i, (sx, sy) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
        for j in range(n + 1):
            t = (i + j / n) * pi / 2
            yield (sx * (a - r) + r * cos(t), sy * (b - r) + r * sin(t))


def sweep(col, rows, loop=False):
    base = len(verts)
    n = len(rows[0])
    for i, row in enumerate(rows):
        for j, (x, y, z) in enumerate(row):
            verts.append((x, -z, y))
            skins.append(col)
            if i or loop:
                a = base + i * n
                b = base + ((i - 1) % len(rows)) * n
                l = (j + 1) % n
                polys.append([b + j, b + l, a + l, a + j])
    if not loop:
        polys.extend(
            [list(range(base, base + n)), list(range(len(verts) - n, len(verts)))]
        )


def plane(axis, x, y, z, a, b, t):
    return (
        (x + t, y + b, z + a)
        if axis == "x"
        else (x + a, y + t, z + b) if axis == "y" else (x + a, y + b, z + t)
    )


def block(col, x, y, z, w, h, d, r=0.01, axis="z", n=2, lip=None):
    a, b, c = {"z": (w, h, d), "y": (w, d, h), "x": (d, h, w)}[axis]
    r = min(r, a * 0.49, b * 0.49)
    l = min(c * 0.42, r * 0.77, 0.018 if lip is None else lip)
    rows = []
    for t, q in [(-c / 2, l), (-c / 2 + l, 0), (c / 2 - l, 0), (c / 2, l)]:
        rows.append(
            [
                plane(axis, x, y, z, u, v, t)
                for u, v in profile(a - 2 * q, b - 2 * q, r - q, n)
            ]
        )
    sweep(col, rows)


def frame(col, x, y, z, w, h, r, band, d, axis="z", n=4):
    rows = []
    l = min(band * 0.29, d * 0.28)
    for t, q in [
        (0, 0),
        (d * 0.5, l),
        (d * 0.5, band - l),
        (0, band),
        (-d * 0.5, band - l),
        (-d * 0.5, l),
    ]:
        rows.append(
            [
                plane(axis, x, y, z, u, v, t)
                for u, v in profile(w - 2 * q, h - 2 * q, r - q, n)
            ]
        )
    sweep(col, rows, True)


def rod(col, a, b, r, n=8):
    axis = (V(b) - V(a)).normalized()
    u = axis.orthogonal().normalized()
    v = axis.cross(u)
    sweep(
        col,
        [
            [
                V(p) + r * (u * cos(i * 2 * pi / n) + v * sin(i * 2 * pi / n))
                for i in range(n)
            ]
            for p in [a, b]
        ],
    )


def stud(col, x, y, z, r, d=0.009, n=10):
    rod(col, (x, y, z - d / 2), (x, y, z + d / 2), r, n)


def lathe(col, x, y, z, rows, n=32, axis="y", loop=False):
    sweep(
        col,
        [
            [
                plane(
                    axis, x, y, z, r * cos(i * 2 * pi / n), r * sin(i * 2 * pi / n), t
                )
                for i in range(n)
            ]
            for t, r in rows
        ],
        loop,
    )


def rail(col, path, r, n=8):
    rows = []
    for i, p in enumerate(path):
        axis = (
            V(path[min(len(path) - 1, i + 1)]) - V(path[max(i - 1, 0)])
        ).normalized()
        if i == 0:
            u = axis.orthogonal().normalized()
        v = axis.cross(u).normalized()
        u = v.cross(axis)
        rows.append(
            [
                V(p) + r * (u * cos(j * 2 * pi / n) + v * sin(j * 2 * pi / n))
                for j in range(n)
            ]
        )
    sweep(col, rows)


def linear(c):
    return [((c >> i & 255) / 255) ** 2.2 for i in (16, 8, 0)]


def save(name, reach=0.28, detail=False):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], polys)
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    tree = BVHTree.FromPolygons(verts, [list(f.vertices) for f in mesh.polygons])
    color = mesh.color_attributes.new(
        name="surface", type="FLOAT_COLOR", domain="POINT"
    )
    mesh.color_attributes.active_color = color
    uv = mesh.uv_layers.new(name="grain")
    # Dominant face grain unwrap, 1.25 m texture repeat with a consistent texel size.
    for f in mesh.polygons:
        f.use_smooth = len(f.vertices) <= 4 and f.area < 0.36
        axis = max(range(3), key=lambda i: abs(f.normal[i]))
        for l in f.loop_indices:
            p = mesh.vertices[mesh.loops[l].vertex_index].co
            uv.data[l].uv = (
                p[1 if axis == 0 else 0] * 0.8,
                p[1 if axis == 2 else 2] * 0.8,
            )
    mesh.update()
    for v, (c, k) in zip(mesh.vertices, skins):
        n = v.normal.copy()
        u = n.orthogonal().normalized()
        b = n.cross(u)
        oc = 0
        N = 24 if detail else 12
        for i in range(N):
            t = i * 2.399963
            a = (i + 0.5) / N
            ray = tree.ray_cast(
                v.co + n * 0.0012,
                n * sqrt(1 - a) + (u * cos(t) + b * sin(t)) * sqrt(a),
                reach,
            )
            if ray[0] is not None:
                oc += 1 / (1 + 4 * ray[3] / reach)
        ao = 1 if k == 1 else max(0.21, 1 - oc * 1.21 / N)
        color.data[v.index].color = (*[ao * i for i in linear(c)], k)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    print(name, len(verts), flush=True)
    if detail:
        low = obj.copy()
        low.data = mesh.copy()
        low.name = name + "Low"
        bpy.context.collection.objects.link(low)
        mod = low.modifiers.new("distance", "DECIMATE")
        mod.ratio = 0.34
    verts.clear()
    polys.clear()
    skins.clear()


# Domed stainless end cap with continuously changing section, raised program
# number boxes, recessed glazing, corner stanchions and hanging link chains.
rows = []
for z, q in [
    (-0.29, 0),
    (-0.065, 0),
    (0.045, 0.018),
    (0.106, 0.058),
    (0.133, 0.117),
    (0.142, 0.206),
]:
    row = []
    for x, y in profile(2.813 - 2 * q, 3.045 - 2 * q, 0.31 - q, 10):
        y += 1.505
        row.append((x, y + max(0, (y - 2.41) / 0.62) * (0.175 - 0.104 * x * x), z))
    rows.append(row)
sweep(inox, rows)
block(rubber, 0, 0.01, 0.01, 2.67, 0.153, 0.38, 0.059)
block(alu, 0, 0.102, 0.146, 2.64, 0.036, 0.096, 0.012)
block(iron, 0, -0.187, 0.16, 0.51, 0.273, 0.61, 0.067)
block(black, 0, -0.19, 0.49, 0.381, 0.156, 0.105, 0.035)
block(shadow, 0, 1.358, 0.152, 0.832, 2.538, 0.065, 0.109, n=6)
block((0x848480, 0.37), 0, 1.361, 0.181, 0.732, 2.445, 0.063, 0.086, n=6)
frame(iron, 0, 1.962, 0.221, 0.607, 1.079, 0.124, 0.037, 0.046)
frame(rubber, 0, 1.962, 0.232, 0.544, 1.017, 0.105, 0.036, 0.032)
block(lens, 0, 1.962, 0.226, 0.49, 0.963, 0.02, 0.084, n=5)
frame(alu, 0, 2.796, 0.16, 0.952, 0.367, 0.09, 0.033, 0.094)
block(black, 0, 2.796, 0.173, 0.914, 0.316, 0.027, 0.066, n=5)
for k in (-1, 1):
    x = 0.827 * k
    frame(alu, x, 1.874, 0.147, 0.79, 1.459, 0.159, 0.029, 0.063, n=7)
    frame(black, x, 1.874, 0.163, 0.747, 1.42, 0.145, 0.051, 0.061, n=7)
    frame(iron, x, 1.874, 0.157, 0.66, 1.337, 0.115, 0.018, 0.025)
    block(lens, x, 1.874, 0.148, 0.65, 1.33, 0.025, 0.104, n=6)
    rail(
        inox,
        [
            (x - 0.265, 1.077, 0.139),
            (x - 0.24, 1.077, 0.23),
            (x + 0.24, 1.077, 0.23),
            (x + 0.265, 1.077, 0.139),
        ],
        0.019,
    )
    rail(
        iron,
        [
            (k * 1.23, 0.21, 0.11),
            (k * 1.24, 0.24, 0.199),
            (k * 1.24, 0.283, 0.22),
            (k * 1.24, 1.183, 0.22),
            (k * 1.234, 1.207, 0.196),
            (k * 1.21, 1.22, 0.128),
        ],
        0.021,
    )
    for j, col in enumerate([green, (0x134F46, 0.2), (0xB68221, 0.23), (0xFF3920, 1)]):
        a = k * (0.55 + j * 0.182)
        lathe(
            iron,
            a,
            2.749,
            0.131,
            [
                (0, 0.084),
                (0.027, 0.087),
                (0.041, 0.076),
                (0.042, 0.065),
                (0.028, 0.057),
            ],
            18,
            "z",
        )
        lathe(
            col, a, 2.749, 0.164, [(0, 0.059), (0.021, 0.055), (0.03, 0.034)], 16, "z"
        )
    for j in (-1, 1):
        a = x + j * k * 0.163
        lathe(
            iron, a, 0.713, 0.129, [(0, 0.154), (0.02, 0.153), (0.029, 0.146)], 32, "z"
        )
        lathe(
            alu,
            a,
            0.713,
            0.153,
            [(0, 0.141), (0.027, 0.125), (0.028, 0.106), (0.002, 0.091)],
            32,
            "z",
        )
        lathe(
            white if j < 0 else (0x631F18, 0.23),
            a,
            0.713,
            0.167,
            [(0, 0.1), (0.012, 0.092), (0.024, 0.059)],
            28,
            "z",
        )
    for i in range(8):
        stud(iron, k * 1.291, 0.3 + i * 0.333, 0.121, 0.009, 0.03, 7)
    for i in range(3):
        y = 0.648 + 0.301 * i
        stud(iron, k * 0.398, y, 0.191, 0.036, 0.109)
        path = [
            (
                k * 0.39 * t / 12,
                y - 0.189 + 0.189 * (t / 12) ** 1.82,
                0.267 + 0.028 * sin(pi * t / 12),
            )
            for t in range(13)
        ]
        rail(iron, path, 0.009, 6)
        for j, p in enumerate(path):
            if j % 2:
                frame(inox, *p, 0.041, 0.021, 0.01, 0.005, 0.008, n=1)
    rod(black, (x + 0.24 * k, 1.228, 0.22), (x - 0.055 * k, 1.947, 0.22), 0.012)
    rod(black, (x + 0.071 * k, 1.547, 0.239), (x - 0.18 * k, 2.379, 0.239), 0.017)
    stud(iron, x + 0.24 * k, 1.228, 0.199, 0.041, 0.07)
    for j in range(4):
        stud(iron, 0.339 * k, 0.273 + 0.638 * j, 0.214, 0.013)
    for j in range(3):
        block(iron, x, 0.234 + j * 0.053, 0.143, 0.483, 0.023, 0.028, 0.01, n=1)
save("Cab", 0.25, True)
# A complete window bay. Door outlines and frame gaskets use independent
# profiles so the transition stays rounded even when viewed edge-on.
frame(alu, 0, 1.84, 0, 1, 1.127, 0.148, 0.044, 0.065, n=5)
frame(rubber, 0, 1.84, 0.009, 0.922, 1.056, 0.127, 0.052, 0.056, n=5)
save("Sash", 0.14, True)
for k in [-1, 1]:
    frame(inox, 0, 1.787, 0, 0.508, 1.186, 0.102, 0.025, 0.024)
    frame(rubber, 0, 1.787, 0.009, 0.469, 1.151, 0.089, 0.036, 0.03)
    block(iron, 0.285 * k, 1.23, -0.014, 0.021, 2.435, 0.017, 0.009)
    block(iron, 0, 0.173, 0.001, 0.547, 0.201, 0.016, 0.033)
    for side in (-1, 1):
        for y in [0.097, 0.244, 2.45]:
            stud(inox, side * 0.248, y, 0.012, 0.008, n=6)
    save("Door" + ("A" if k < 0 else "B"), 0.12)
# Cross section of the roll-formed lower bodywork. Reused at two widths.
path = [(-0.014, 0), (0.0, 0), (0.0, 0.12)]
for j in range(11):
    y = 0.127 + j * 0.08
    path.extend(
        [
            (0.0, y),
            (0.009, y + 0.012),
            (0.013, y + 0.031),
            (0.011, y + 0.045),
            (0, y + 0.062),
        ]
    )
path.extend([(0, 1.294), (-0.014, 1.294)])
sweep(inox, [[(x, y, z) for z, y in path] for x in [-0.5, 0.5]])
save("Flutes")
# Arched roof and rain gutters along each side.
path = [
    (-1.381, 2.852),
    (-1.375, 2.927),
    (-1.349, 2.981),
    (-1.301, 3.033),
    (-1.247, 3.054),
]
path.extend([(x, 3.165 - 0.068 * x * x) for x in [j * 0.1 for j in range(-12, 13)]])
path.extend([(-x, y) for x, y in reversed(path[:5])])
path.extend([(1.32, 2.811), (-1.32, 2.811)])
sweep(inox, [[(x, y, z) for x, y in path] for z in [-7.285, 7.285]])
for k in (-1, 1):
    for j in range(6):
        x = k * (0.21 + j * 0.174)
        rod(
            alu,
            (x, 3.166 - 0.068 * x * x, -7.09),
            (x, 3.166 - 0.068 * x * x, 7.09),
            0.014,
        )
    block(iron, 1.384 * k, 2.849, 0, 0.062, 0.064, 14.56, 0.021, "z")
save("Crown")
# Three-part molded seats and upholstered inserts, shared between cars.
for i in (-1, 0, 1):
    z = i * 0.48
    for mat, dx, dy, w in [
        (iron, 0.0, 0, 0.229),
        ((0x225683, 0.62), -0.021, 0.021, 0.21),
    ]:
        path = [
            (0.58, 0.41),
            (0.568, 0.487),
            (0.593, 0.525),
            (0.71, 0.516),
            (0.913, 0.478),
            (1.011, 0.508),
            (1.057, 0.556),
            (1.086, 0.805),
            (1.121, 1.098),
            (1.164, 1.12),
            (1.196, 1.088),
            (1.114, 0.464),
            (0.991, 0.414),
        ]
        sweep(
            mat,
            [
                [
                    (
                        x + dx - 0.034 * t * t * (y - 0.46),
                        y + dy + 0.029 * t * t,
                        z + t * w,
                    )
                    for x, y in path
                ]
                for t in [-1, -0.66, 0, 0.66, 1]
            ],
        )
    block(iron, 0.981, 0.249, z, 0.351, 0.446, 0.199, 0.045)
save("Settee", 0.24, True)
# Recessed two-bank light tray, expansion joint, cove and cable channels.
# One 3.4 m structural bay, with twelve individually rebated light openings.
for i in range(3):
    z = (i - 1) * 3.4 / 3
    for k in [-1, 1]:
        x = 1.059 * k
        frame(ivory, x, 5.687, z, 2.107, 1.128, 0.082, 0.085, 0.134, "y", 2)
        frame(iron, x, 5.716, z, 1.953, 0.981, 0.05, 0.021, 0.033, "y", 1)
        block(white, x, 5.753, z, 1.94, 0.042, 0.969, 0.041, "y", 1)
        block(alu, 2.175 * k, 5.633, z, 0.177, 0.233, 1.128, 0.051)
        block(iron, 2.177 * k, 5.527, z, 0.073, 0.02, 1.09, 0.009, n=1)
        block(ivory, 4.427 * k, 5.742, z - 0.518, 4.424, 0.213, 0.12, 0.041, "x", 2)
for k in (-1, 1):
    block(alu, 6.43 * k, 5.684, 0, 0.419, 0.271, 3.4, 0.087)
    block(iron, k * 6.413, 5.557, 0, 0.296, 0.059, 3.395, 0.021)
    block(white, k * 6.412, 5.531, 0, 0.114, 0.026, 3.28, 0.012)
    for j in range(3):
        x = k * (2.32 + j * 0.092)
        rod(inox if j % 2 else iron, (x, 5.637, -1.7), (x, 5.637, 1.7), 0.033)
    block(iron, k * 2.386, 5.552, 0, 0.411, 0.061, 0.068, 0.017, "x")
save("Bay", 0.32, True)
# Trussed balcony apron, continuous handrail sockets and baluster feet.
block(iron, 0, 0, 0, 2.61, 0.396, 0.184, 0.054, "x")
for y in (-0.157, 0.157):
    block(alu, 0, y, 0, 2.61, 0.053, 0.245, 0.021, "x")
for j in range(9):
    x = (j - 4) * 0.284
    block(inox, x, 0, 0.097, 0.044, 0.319, 0.055, 0.011, "y", 1)
    for y in [-0.119, 0.119]:
        stud(alu, x, y, 0.131, 0.014, n=6)
block(white, 0, -0.217, 0.031, 2.44, 0.032, 0.063, 0.009, "x")
save("Fascia")
# Fare island. Bent steel wrap, shadow-line, access panels, vents, reader
# plinths, rubber surrounds, inspection bolts and glass indicator lenses.
for y, w, h, d, r, m in [
    (0.048, 0.432, 0.096, 1.574, 0.156, black),
    (0.109, 0.407, 0.051, 1.54, 0.151, iron),
    (0.542, 0.38, 0.848, 1.484, 0.155, inox),
    (0.972, 0.402, 0.082, 1.524, 0.171, black),
    (1.053, 0.417, 0.091, 1.551, 0.17, alu),
    (1.102, 0.373, 0.025, 1.501, 0.151, black),
]:
    block(m, 0, y, 0, w, h, d, r, "y", 6)
for k in [-1, 1]:
    frame(iron, 0.188 * k, 0.509, 0, 1.07, 0.641, 0.066, 0.013, 0.018, "x")
    block(iron, 0, 0.879, k * 0.744, 0.247, 0.253, 0.087, 0.09, n=5)
    stud(black, 0, 0.879, k * 0.778, 0.108, 0.049, 24)
    for j in range(7):
        block(shadow, 0, 0.241 + 0.037 * j, k * 0.743, 0.138, 0.016, 0.009, 0.007, n=1)
    for x in [-0.054, 0.054]:
        for y in [0.188, 0.54, 0.69]:
            stud(iron, x, y, k * 0.746, 0.008, 0.012, 6)
    block(iron, 0, 1.12, k * 0.424, 0.295, 0.083, 0.379, 0.067, "y", 4)
    block(black, 0, 1.16, k * 0.424, 0.275, 0.039, 0.349, 0.063, "y", 4)
    frame(green, 0, 1.181, k * 0.424, 0.233, 0.303, 0.049, 0.009, 0.005, "y", 4)
    for j in range(3):
        block(
            iron, 0.194 * k, 0.658 + j * 0.062, 0.28, 0.014, 0.027, 0.36, 0.013, "x", 1
        )
save("Fare", 0.2, True)
# Rounded ticket office shell. Open sight lines through laminated panels.
for y, h, mat in [
    (0.089, 0.178, iron),
    (0.59, 0.887, inox),
    (1.047, 0.073, black),
    (1.117, 0.096, alu),
    (2.482, 0.225, blue),
    (2.63, 0.086, alu),
]:
    block(mat, 0, y, 0, 1.788, h, 2.442, 0.23, "y", 6)
for i in range(5):
    frame(iron, 0, 0.22 + i * 0.146, 0, 1.809, 2.461, 0.247, 0.026, 0.035, "y", 4)
for x in (-0.756, 0.756):
    for z in (-1.118, 1.118):
        rod(inox, (x, 1.147, z), (x, 2.386, z), 0.066, 14)
for k in [-1, 1]:
    block(white, 0.716 * k, 2.373, 0, 0.117, 0.021, 2.013, 0.009)
    block(black, 0, 1.172, 1.186 * k, 1.433, 0.037, 0.517, 0.051, "y")
save("Office", 0.42, True)
# Street poster lightbox with roll edges, stainless mounting shoes, inset
# gaskets and a separate illuminated crown.
block(iron, 0, 1.188, 0, 1.195, 1.737, 0.124, 0.081, n=6)
for k in (-1, 1):
    frame(inox, 0, 1.188, k * 0.063, 1.205, 1.743, 0.071, 0.036, 0.032)
    block(inox, 0.504 * k, 0.21, 0, 0.075, 0.42, 0.116, 0.034, "y")
    block(iron, 0.504 * k, 0.033, 0, 0.173, 0.063, 0.278, 0.026, "y")
block(white, 0, 2.037, 0, 1.081, 0.018, 0.169, 0.008)
save("Poster")
# Stamped waste basket with rolled rim, vertical fins and an inner liner.
lathe(
    iron,
    0,
    0,
    0,
    [
        (0.014, 0.274),
        (0.031, 0.334),
        (0.084, 0.338),
        (0.105, 0.311),
        (0.893, 0.311),
        (0.911, 0.332),
    ],
    40,
)
lathe(
    inox,
    0,
    0,
    0,
    [
        (0.869, 0.304),
        (0.88, 0.342),
        (0.908, 0.352),
        (0.959, 0.342),
        (0.993, 0.315),
        (1, 0.231),
        (0.99, 0.2),
        (0.864, 0.192),
    ],
    48,
    loop=True,
)
lathe(shadow, 0, 0, 0, [(0.83, 0.207), (0.855, 0.208)], 28)
for i in range(24):
    t = pi * i / 12
    rod(
        alu,
        (0.315 * sin(t), 0.071, 0.315 * cos(t)),
        (0.315 * sin(t), 0.906, 0.315 * cos(t)),
        0.017,
        6,
    )
for y in [0.151, 0.812]:
    lathe(
        inox,
        0,
        y,
        0,
        [(-0.021, 0.318), (-0.014, 0.339), (0.014, 0.339), (0.022, 0.318)],
        32,
        loop=True,
    )
save("Basket", 0.16, True)
# Maintenance partition. Finished wood slats sit in folding trestle legs.
for i in range(6):
    block((0x95623D, 0.73), 0, 0.12 + 0.21 * i, 0, 1.595, 0.192, 0.117, 0.016, "x", 2)
for k in [-1, 1]:
    block(inox, k * 0.642, 0.657, 0, 0.115, 1.302, 0.196, 0.029, "y", 2)
    block(iron, k * 0.642, 0.038, 0, 0.22, 0.076, 0.42, 0.033, "y")
    for j in range(6):
        for side in (-1, 1):
            stud(iron, k * 0.642, 0.12 + 0.21 * j, side * 0.103, 0.026, 0.021)
save("Trestle")
# Curved bulkheads form the transition from the mezzanine to street stairs.
block(ivory, 0, 0, 0, 0.476, 3.013, 0.685, 0.194, "y", 7)
for y in [-1.415, 1.404]:
    frame(inox, 0, y, 0, 0.526, 0.735, 0.217, 0.048, 0.135, "y")
block(red, 0, 0, -0.343, 0.204, 2.785, 0.028, 0.013)
for k in (-1, 1):
    block(inox, 0.116 * k, 0, -0.341, 0.022, 2.788, 0.023, 0.009)
save("Pier")
# Galvanized equipment housing and separate blue enamel cap.
block(iron, 0, 1.031, 0, 0.896, 2.062, 0.517, 0.074, n=4)
frame(alu, 0, 1.036, 0.256, 0.883, 2.037, 0.066, 0.04, 0.067)
block(blue, 0, 2.102, 0.01, 0.885, 0.139, 0.564, 0.046, n=4)
block(white, 0, 2.04, 0.297, 0.779, 0.028, 0.033, 0.009)
block(alu, 0, 0.561, 0.318, 0.729, 0.074, 0.223, 0.035, "y", 3)
for j in range(3):
    block(black, 0, 0.139 + 0.044 * j, 0.261, 0.71, 0.018, 0.018, 0.008)
save("Vend")
# Flat, hand polished grab rails inset in enameled porcelain returns.
for k in (-1, 1):
    x = k * 0.093
    rod(iron, (x, 0.049, 0), (x, 2.919, 0), 0.074, 16)
block(red, 0, 1.508, 0, 0.313, 2.827, 0.233, 0.105, "y", 4)
block(alu, 0, 0.059, 0, 0.367, 0.118, 0.334, 0.041, "y")
block(inox, 0, 2.976, 0, 0.362, 0.106, 0.282, 0.052, "y")
block(white, 0, 2.867, 0, 0.339, 0.092, 0.269, 0.041, "y")
save("Call")
# Character wardrobe — woven day pack, shoulder straps, flashlight clips,
# safety piping, folded hoods and split scarf tails in local torso space.
for style in range(4):
    navy = (0x263644, 0.8)
    trim = [(0x906857, 0.72), brass, (0x4B796B, 0.78), (0x456DA1, 0.82)][style]
    if style in [0, 2, 3]:
        block(navy, 0, 0.3, -0.183, 0.357, 0.416, 0.213, 0.099, "z", 4)
        block(trim, 0, 0.23, -0.29, 0.293, 0.214, 0.067, 0.055, "z", 3)
        for k in [-1, 1]:
            path = [
                (k * 0.151, 0.175, -0.213),
                (k * 0.16, 0.446, -0.17),
                (k * 0.157, 0.536, -0.087),
                (k * 0.151, 0.542, 0.036),
                (k * 0.135, 0.472, 0.134),
                (k * 0.119, 0.36, 0.151),
                (k * 0.133, 0.266, 0.131),
                (k * 0.177, 0.196, 0.069),
                (k * 0.194, 0.114, 0.012),
            ]
            sweep(
                navy,
                [
                    [(x + a, y, z + b) for a, b in profile(0.052, 0.026, 0.009, 1)]
                    for x, y, z in path
                ],
            )
            block(iron, 0.127 * k, 0.314, 0.155, 0.052, 0.039, 0.023, 0.009)
            rod(trim, (0.116 * k, 0.354, 0.166), (0.13 * k, 0.456, 0.153), 0.006, 6)
    if style in [1, 2, 3]:
        for j in range(3):
            rows = []
            for t in range(8):
                q = t * pi / 4
                rows.append(
                    [
                        (
                            (0.119 + 0.01 * j + 0.027 * cos(q)) * sin(a),
                            0.524
                            + j * 0.022
                            + 0.026 * sin(q)
                            - 0.043 * cos(a)
                            + 0.012 * sin(3 * a + j),
                            0.037 + (0.122 + 0.01 * j + 0.028 * cos(q)) * cos(a),
                        )
                        for a in [i * pi / 10 for i in range(20)]
                    ]
                )
            sweep(trim if j != 1 else navy, rows, True)
        if style == 1:
            block(trim, 0.103, 0.383, 0.177, 0.081, 0.25, 0.022, 0.019)
            for j in range(3):
                block(alu, 0.103, 0.275 + 0.014 * j, 0.19, 0.08, 0.006, 0.003, 0.001)
    save("Wear" + str(style), 0.108)
# Porcelain vault in the fare hall: lateral light scoop with folded edge,
# hung acoustic fins, suspended cable troughs and inset milk glass.
for k in [-1, 1]:
    path = [
        (1.56, 7.16),
        (2.22, 7.15),
        (2.55, 7.114),
        (2.94, 7.024),
        (3.34, 6.922),
        (3.89, 6.799),
        (4.21, 6.771),
        (4.289, 6.747),
        (4.314, 6.715),
        (4.412, 6.715),
        (4.452, 6.772),
        (4.498, 7.176),
        (1.56, 7.198),
    ]
    sweep(ivory, [[(k * x, y, z) for x, y in path] for z in [-0.84, 0.84]])
    for j in range(7):
        x = 2.284 + 0.29 * j
        y = 7.099 - 0.206 * (x - 2.284)
        block(iron, x * k, y, 0, 0.021, 0.037, 1.68, 0.007, n=1)
    for j in range(3):
        z = (j - 1) * 0.56
        block(inox, k * 4.46, 6.737, z, 0.314, 0.123, 0.049, 0.021, "x", 2)
    block(white, k * 4.277, 6.693, 0, 0.192, 0.042, 1.654, 0.019)
    block(iron, k * 1.617, 7.001, 0, 0.248, 0.321, 1.68, 0.033)
    block(white, k * 1.618, 6.845, 0, 0.125, 0.033, 1.62, 0.013)
    block(red, k * 1.737, 6.925, 0, 0.034, 0.075, 1.68, 0.009)
    for j in range(9):
        z = j * 0.187 - 0.747
        (
            block(alu, k * 2.953, 6.931, z, 2.55, 0.079, 0.029, 0.013, "x", 1)
            if j == 4
            else None
        )
for j in range(2):
    for k in (-1, 1):
        z = (j - 0.5) * 0.84
        frame(inox, 0.744 * k, 7.074, z, 1.482, 0.834, 0.074, 0.059, 0.121, "y", 2)
        block(white, 0.744 * k, 7.127, z, 1.388, 0.044, 0.737, 0.042, "y", 2)
save("Canopy", 0.31, True)
# Suspended double faced raceway at the fare line, integrated lane beacons.
block(iron, 0, 6.381, 0, 9.587, 0.461, 0.368, 0.088, "x", 4)
block(alu, 0, 6.621, 0, 9.646, 0.073, 0.384, 0.03, "x")
block(black, 0, 6.372, 0, 9.557, 0.372, 0.388, 0.074, "x")
for j in range(6):
    x = (j - 2.5) * 1.41
    block(white, x, 6.131, 0, 1.22, 0.049, 0.24, 0.021, "x")
    block(iron, x, 6.083, 0, 0.295, 0.169, 0.384, 0.046)
    for k in [-1, 1]:
        stud(iron, x, 6.047, 0.197 * k, 0.166, 0.016, 24)
        stud(black, x, 6.047, 0.219 * k, 0.146, 0.037, 24)
for x in [-4.31, -1.321, 1.321, 4.31]:
    rod(inox, (x, 6.595, 0), (x, 7.158, 0), 0.033)
save("Bridge", 0.16)
# Steps to daylight with a brushed rail that turns down at the landing.
for k in (-1, 1):
    x = k * 1.163
    path = [
        (-1.181, 0.042),
        (-1.181, 0.368),
        (-1.143, 0.461),
        (-1.062, 0.494),
        (0.957, 1.297),
        (1.11, 1.281),
        (1.116, 0.041),
    ]
    sweep(ivory, [[(x + k * q, y, z) for z, y in path] for q in [-0.082, 0.083]])
    rail(
        red,
        [
            (x, 0.489, -1.201),
            (x, 0.868, -1.201),
            (x, 0.966, -1.176),
            (x, 1.009, -1.105),
            (x, 1.024, -0.97),
            (x, 1.749, 0.897),
            (x, 1.778, 1.114),
        ],
        0.043,
        12,
    )
    for i in range(6):
        rod(
            inox,
            (x, 0.39 + i * 0.142, -1.09 + 0.408 * i),
            (x, 1 + i * 0.15, -1.09 + 0.408 * i),
            0.022,
            10,
        )
save("Return")

# Anti-slip folded stainless nosing. Its two ends are flush with the glass
# balustrades. The collars and polished inserts catch light at walking height.
section = [
    (-0.154, -0.037),
    (-0.17, -0.037),
    (-0.176, -0.031),
    (-0.176, -0.004),
    (-0.173, 0.003),
    (-0.164, 0.009),
    (-0.089, 0.009),
    (-0.082, 0.005),
    (-0.082, -0.003),
    (-0.154, -0.003),
]
sweep(alu, [[(x, y, z) for z, y in section] for x in (-2.197, 2.197)])
for z in (-0.146, -0.11):
    block((0x413E35, 0.71), 0, 0.009, z, 4.35, 0.004, 0.024, 0.001, "x", 1)
for k in [-1, 1]:
    x = k * 2.03
    block(iron, x, -0.084, -0.172, 0.206, 0.058, 0.015, 0.011, "z", 1)
    block(white, x, -0.082, -0.181, 0.148, 0.022, 0.006, 0.008, "z", 1)
save("Lip", 0.081, True)
# Riveted stiffener with pressed returns for the blue girder.
block((0x245780, 0.47), 0, 0, 0.054, 0.064, 0.509, 0.123, 0.022, "y", 1)
for k in [-1, 1]:
    block((0x24466A, 0.53), k * 0.063, 0, 0.012, 0.095, 0.493, 0.021, 0.009, "z", 1)
    for j in range(-2, 3):
        stud((0x68849A, 0.38), k * 0.067, j * 0.09, 0.024, 0.019, 0.022, 8)
save("Gusset", 0.12, True)
# Reinforced porcelain insulators at the underside of the arch and the returns
# on the wall side of the service pipe.
for x in [-0.16, 0, 0.16]:
    for y in [0.12, 0.526]:
        lathe(
            alu,
            x,
            y,
            0,
            [(-0.034, 0.024), (-0.024, 0.031), (0.024, 0.031), (0.034, 0.024)],
            8,
        )
block(iron, 0, 0.12, -0.03, 0.445, 0.054, 0.041, 0.019, "x", 1)
block(iron, 0, 0.526, -0.03, 0.445, 0.054, 0.041, 0.019, "x", 1)
block(iron, 0, -0.153, 0, 0.183, 0.169, 0.192, 0.042, "y", 2)
lathe(
    black,
    0,
    -0.252,
    0,
    [(-0.065, 0.011), (-0.058, 0.059), (-0.034, 0.081), (0.007, 0.087), (0.023, 0.079)],
    12,
)
save("Junction", 0.116)

bpy.ops.export_scene.gltf(
    filepath=out,
    export_format="GLB",
    export_vertex_color="ACTIVE",
    export_active_vertex_color_when_no_material=True,
    export_materials="NONE",
    export_animations=False,
    export_apply=True,
)
