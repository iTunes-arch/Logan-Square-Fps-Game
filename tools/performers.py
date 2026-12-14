"""Blender actor pipeline. Retopologize the section cages, subdivide,
shape cloth folds, and bake local occlusion and a second distance tier."""

import bpy, bmesh, sys, json, math
from mathutils import Vector as V
from mathutils.bvhtree import BVHTree
from math import pi, cos, sin, sqrt, exp

bpy.ops.wm.read_factory_settings(use_empty=True)
path, out = sys.argv[sys.argv.index("--") + 1 :]
for name, obj in json.load(open(path)).items():
    v, tri, uv, col = [obj[k] for k in ("v", "tri", "uv", "col")]
    face = name.endswith("01")
    torso = name.endswith("00")
    leg = name[2] == "1"
    geo = bpy.data.meshes.new(name)
    geo.from_pydata(
        [(v[j], -v[j + 2], v[j + 1]) for j in range(0, len(v), 3)],
        [],
        [(tri[j], tri[j + 1], tri[j + 4], tri[j + 5]) for j in range(0, len(tri), 6)],
    )
    if geo.validate():
        raise ValueError("Invalid topology: " + name)
    geo.update()
    tex = geo.uv_layers.new()
    for l in geo.loops:
        i = l.vertex_index
        tex.data[l.index].uv = (uv[2 * i], 1 - uv[2 * i + 1])
    colors = geo.color_attributes.new(name="cloth", type="FLOAT_COLOR", domain="POINT")
    geo.color_attributes.active_color = colors
    for i, p in enumerate(geo.vertices):
        colors.data[i].color = (*col[i * 3 : i * 3 + 3], 1)
    for f in geo.polygons:
        f.use_smooth = True
    actor = bpy.data.objects.new(name, geo)
    bpy.context.collection.objects.link(actor)
    bpy.context.view_layer.objects.active = actor
    sub = actor.modifiers.new("Organic profile", "SUBSURF")
    sub.levels = 1
    sub.render_levels = 1
    print(name, "refine", flush=True)
    bpy.ops.object.modifier_apply(modifier=sub.name)
    geo = actor.data
    normals = [v.normal.copy() for v in geo.vertices]
    for p in geo.vertices:
        x, z, y = p.co
        theta = math.atan2(z, x)
        if face:
            # Sculpt orbital ridge, tear troughs, cheek and mouth creases.
            def lobe(a, b, w, h):
                return exp(-(((abs(x) - a) / w) ** 2) - ((y - b) / h) ** 2)

            if z < -0.05:
                p.co.y -= (
                    0.005 * lobe(0.046, 0.145, 0.029, 0.011)
                    + 0.007 * lobe(0.016, 0.124, 0.011, 0.008)
                    - 0.004 * lobe(0.049, 0.161, 0.021, 0.007)
                    + 0.005 * lobe(0.021, 0.074, 0.025, 0.006)
                )
                p.co.x *= 1 + 0.041 * lobe(0.057, 0.06, 0.02, 0.038)
            if y > 0.224 and z > -0.09:
                p.co.y += 0.002 * cos(24 * theta + 4 * sin(y * 80))
        else:
            cloth = (torso and y > 0.064 and y < 0.5 and abs(z) > 0.086) or (
                not torso and y > -0.338 and y < -0.042 and abs(x) + abs(z) > 0.063
            )
            if cloth:
                weight = exp(-(((y - (0.17 if torso else -0.24)) / 0.127) ** 2))
                fold = 0.004 * sin(
                    theta * 4 + sin(theta * 3 + y * 13) + y * 61
                ) + 0.002 * sin(y * 131 + theta * 2)
                p.co += normals[p.index] * (fold * weight)
            if not torso and not leg and name.endswith("1") and y < -0.323:
                # Relax the hand and splay the fingertips.
                p.co.y -= 0.043 * ((y + 0.323) / 0.103) ** 2
                p.co.x *= 1.04
    geo.update()
    print(name, "occlusion", flush=True)
    tree = BVHTree.FromPolygons(
        [p.co[:] for p in geo.vertices], [f.vertices[:] for f in geo.polygons]
    )
    normals = [v.normal.copy() for v in geo.vertices]
    color = geo.color_attributes.active_color
    for p in geo.vertices:
        n = normals[p.index]
        u = n.orthogonal().normalized()
        b = n.cross(u)
        occ = 0
        for j in range(10):
            t = j * 2.39996
            a = (j + 0.5) * 0.1
            ray = tree.ray_cast(
                p.co + n * 0.0009,
                n * sqrt(1 - a) + (u * cos(t) + b * sin(t)) * sqrt(a),
                0.038 if face else 0.09,
            )
            if ray[0] != None:
                occ += 1 / (1 + 22 * ray[3])
        c = color.data[p.index].color
        ao = max(0.38, 1 - occ * 0.074)
        color.data[p.index].color = (min(c[0] * ao, 1), c[1] * ao, c[2] * ao, 1)
    # Preserve the face silhouette at close range. Clothes use a tighter budget.
    for suf, ratio in [("", 0.69 if face else 0.54), ("Far", 0.105 if face else 0.116)]:
        part = actor.copy()
        part.data = geo.copy()
        part.name = name + "B" + suf
        bpy.context.collection.objects.link(part)
        m = part.modifiers.new("Distance", "DECIMATE")
        m.ratio = ratio
    bpy.data.objects.remove(actor, do_unlink=True)
    print(name, len(geo.vertices), flush=True)
bpy.ops.export_scene.gltf(
    filepath=out,
    export_format="GLB",
    export_vertex_color="ACTIVE",
    export_active_vertex_color_when_no_material=True,
    export_materials="NONE",
    export_animations=False,
    export_apply=True,
)
