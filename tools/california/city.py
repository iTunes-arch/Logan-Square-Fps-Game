"""Blocks around the station from the City of Chicago building footprints.

Streets are placed from the address pattern of the footprints (see
tools/data). Positions here are in the game frame: the data frame shifted
by +4.4 m in x so the viaduct centre line is x = 0.
"""

import json
import math
import os
import random

SHIFT = 4.4
NORTH = (-0.7727, 0.6347)   # unit north in (x, z)
EAST = (-0.6347, -0.7727)
HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, '..', 'data', 'california-blocks.json')

# Streets: (name, kind, offset, width, extent)
#   kind 'z'  : runs along z at x = offset (Milwaukee, beside the viaduct)
#   kind 'ns' : north-south line at east coordinate = offset
#   kind 'ew' : east-west line at north coordinate = offset
# Offsets are in the data frame (before SHIFT); widths are curb to curb.
STREETS = [
    ('California', 'ns', -36.5, 12.0),
    ('Mozart', 'ns', -144.5, 9.8),
    ('Washtenaw', 'ns', 114.5, 9.8),
    ('Milwaukee', 'z', -59.0, 15.0),
    ('Palmer', 'ew', -31.0, 9.8),
    ('Lyndale', 'ew', 53.5, 9.8),
    ('Belden', 'ew', 115.0, 9.8),
    ('Shakespeare', 'ew', -132.0, 9.8),
]
EXTENT = (-200.0, 220.0, -190.0, 230.0)
SIDEWALK = 1.8
PARKWAY = 2.3
# Commercial streets: storefronts, wide walks, lane paint, no parkway trees.
SHOPS = ('Milwaukee', 'California')
NO_TREES = ('Milwaukee',)
CENTER = (0.0, 10.0)  # middle of the modelled blocks


def skip(b):
    # The station house is modelled in station.py.
    return 'STATION' in (b.get('name') or '') or b['address'].startswith('2209 N CALIFORNIA')


def adjust(ring):
    return ring


def reserved(x, z):
    # Under and beside the viaduct: no street trees.
    return abs(x) < 12 and -100 < z < 120


def under(X, Z):
    # Concrete apron under and around the viaduct (numpy arrays).
    import numpy as np
    return ((np.abs(X) < 11.8) | ((X < 19) & (X > -11.8) & (Z > -40) & (Z < 8.6))).astype(float)


def load():
    d = json.load(open(DATA))
    out = []
    for b in d['buildings']:
        if skip(b):
            continue
        ring = adjust([(x + SHIFT, z) for x, z in b['ring']])
        out.append(dict(b, ring=ring))
    return out


_free = {}


def coords(kind, X, Z):
    """(across, along) street coordinates in the data frame."""
    Xd = X - SHIFT
    if kind == 'z':
        return Xd, Z
    if kind == 'ns':
        return Xd * EAST[0] + Z * EAST[1], Xd * NORTH[0] + Z * NORTH[1]
    return Xd * NORTH[0] + Z * NORTH[1], Xd * EAST[0] + Z * EAST[1]


def free_bins(name):
    """10 m stretches of a street that no footprint crosses."""
    if name in _free:
        return _free[name]
    import numpy as np
    from PIL import Image, ImageDraw
    x0, x1, z0, z1 = EXTENT
    n = 840
    sc = n / (x1 - x0)
    mask = Image.new('L', (n, n), 0)
    dr = ImageDraw.Draw(mask)
    for b in load():
        dr.polygon([((x - x0) * sc, (z1 - z) * sc) for x, z in b['ring']], fill=255)
    M = np.array(mask) > 0
    X, Z = np.meshgrid(np.linspace(x0, x1, n), np.linspace(z1, z0, n))
    for (nm, kind, off, w) in STREETS:
        c, t = coords(kind, X, Z)
        band = np.abs(c - off) < w / 2 - 0.5
        bins = np.floor(t[band] / 10).astype(int)
        mb = M[band]
        free = set()
        for bn in np.unique(bins):
            sel = bins == bn
            if sel.sum() >= 10 and mb[sel].mean() < 0.02:
                free.add(int(bn))
        # Drop short leftovers: a street piece must run at least 40 m.
        keep = set()
        for bn in free:
            run = {bn}
            j = bn - 1
            while j in free:
                run.add(j); j -= 1
            j = bn + 1
            while j in free:
                run.add(j); j += 1
            if len(run) >= 4:
                keep.add(bn)
        _free[nm] = keep
    return _free[name]


def on_street(name, t):
    f = free_bins(name)
    b = int(math.floor(t / 10))
    return b in f or (b - 1 in f and b + 1 in f)


def street_distance(name, kind, off, x, z):
    """Signed distance from the street centre line (game frame)."""
    xd = x - SHIFT
    if kind == 'z':
        return xd - off
    if kind == 'ns':
        return xd * EAST[0] + z * EAST[1] - off
    return xd * NORTH[0] + z * NORTH[1] - off


def area(ring):
    m = len(ring)
    return 0.5 * abs(sum(ring[i][0] * ring[(i + 1) % m][1] - ring[(i + 1) % m][0] * ring[i][1] for i in range(m)))


def height(b):
    s = b['stories']
    a = area(b['ring'])
    if s <= 0:
        s = 2 if a > 700 else 1
    floor = 3.9 if s == 1 and a > 300 else 3.55
    return s, s * floor + 0.9


def near_street(ring, names, within):
    for (name, kind, off, w) in STREETS:
        if name not in names:
            continue
        for x, z in ring:
            if abs(street_distance(name, kind, off, x, z)) < w / 2 + within:
                return True
    return False


STYLES = ['brick_red', 'brick_brown', 'brick_cream', 'greystone', 'brick_dark', 'siding']


def style_for(b, rnd):
    s, _ = height(b)
    a = area(b['ring'])
    if a < 60:
        return 'garage'
    r = rnd.random()
    if s == 1 and a < 200:
        return 'siding' if r < 0.5 else 'brick_brown'
    if r < 0.32:
        return 'brick_red'
    if r < 0.52:
        return 'brick_brown'
    if r < 0.66:
        return 'greystone'
    if r < 0.8:
        return 'brick_cream'
    if r < 0.9:
        return 'brick_dark'
    return 'siding'


def build(k, radius=230.0):
    from mathutils import Vector as V
    rnd = random.Random(2209)
    k.atlas = 'city'
    count = 0
    for b in load():
        ring = b['ring']
        cx = sum(p[0] for p in ring) / len(ring)
        cz = sum(p[1] for p in ring) / len(ring)
        if math.hypot(cx - CENTER[0], cz - CENTER[1]) > radius:
            continue
        s, H = height(b)
        st = style_for(b, rnd)
        shop = st != 'garage' and near_street(ring, SHOPS, 9.0)
        facade(k, ring, H, s, st, shop)
        if st != 'garage':
            rooftop(k, ring, H, s, rnd)
        count += 1
    return count


def facade(k, ring, H, stories, style, shop):
    from mathutils import Vector as V
    m = len(ring)
    a = sum(ring[i][0] * ring[(i + 1) % m][1] - ring[(i + 1) % m][0] * ring[i][1] for i in range(m))
    if a > 0:
        ring = ring[::-1]  # clockwise in (x, z) math sense: outward = (fz, -fx)
    base = 4.2 if shop else 0.0
    top = H - 0.9
    for i in range(m):
        x0, z0 = ring[i]
        x1, z1 = ring[(i + 1) % m]
        L = math.hypot(x1 - x0, z1 - z0)
        if L < 0.05:
            continue
        fx, fz = (x1 - x0) / L, (z1 - z0) / L
        nx, nz = -fz, fx  # outward for clockwise rings
        # Main wall: u in metres along the wall from a per-wall offset so
        # windows stay centred; v in metres from the ground.
        bays = max(1, round(L / 3.1))
        u0 = 0.5 * (bays * 3.1 - L)
        def q(t, y):
            return V((x0 + fx * t, y, z0 + fz * t))
        if style == 'garage':
            k.face('garage', [q(0, 0), q(L, 0), q(L, H - 0.5), q(0, H - 0.5)], (nx, 0, nz),
                   uv=[(0, 0), (L, 0), (L, H - 0.5), (0, H - 0.5)])
            continue
        if shop:
            k.face('storefront', [q(0, 0), q(L, 0), q(L, base), q(0, base)], (nx, 0, nz),
                   uv=[(u0, 0), (u0 + L, 0), (u0 + L, base), (u0, base)])
            # Sign band and a thin cornice over the shops.
            k.face('signpost', [q(0, base - 0.02), q(L, base - 0.02), q(L, base + 0.25), q(0, base + 0.25)], (nx, 0, nz),
                   uv=[(u0, 0), (u0 + L, 0), (u0 + L, 0.27), (u0, 0.27)])
        k.face('fac_' + style, [q(0, base), q(L, base), q(L, top), q(0, top)], (nx, 0, nz),
               uv=[(u0, base), (u0 + L, base), (u0 + L, top), (u0, top)])
        # Parapet with a darker coping band carrying the cornice texture.
        k.face('wall_' + style, [q(0, top), q(L, top), q(L, H), q(0, H)], (nx, 0, nz),
               uv=[(u0, 0), (u0 + L, 0), (u0 + L, H - top), (u0, H - top)])
        # Projecting cornice: pressed-metal on brick, stone on greystone.
        if style != 'siding' and L > 1.5:
            cm = 'coping' if style in ('greystone', 'brick_cream') else 'signpost'
            d = 0.28 if stories > 1 else 0.16
            y0, y1 = H - 0.34, H + 0.04
            def o(t, y, e):
                return V((x0 + fx * t + nx * e, y, z0 + fz * t + nz * e))
            k.face(cm, [o(-d, y1, d), o(L + d, y1, d), o(L + d, y0, d), o(-d, y0, d)], (nx, 0, nz))
            k.face(cm, [o(-d, y0, d), o(L + d, y0, d), o(L, y0 + 0.08, 0), o(0, y0 + 0.08, 0)], (0, -1, 0))
            k.face(cm, [o(0, y1, 0), o(L, y1, 0), o(L + d, y1, d), o(-d, y1, d)], (0, 1, 0))
    # Flat roof just under the parapet top, and the inner face of the parapet.
    k.prism('roofing', ring, H - 0.75, H - 0.75, top=True, bottom=False)
    for i in range(m):
        x0, z0 = ring[i]
        x1, z1 = ring[(i + 1) % m]
        L = math.hypot(x1 - x0, z1 - z0)
        if L < 0.05:
            continue
        fx, fz = (x1 - x0) / L, (z1 - z0) / L
        nx, nz = -fz, fx
        d = 0.3
        p = [V((x0 - nx * d, H - 0.75, z0 - nz * d)), V((x1 - nx * d, H - 0.75, z1 - nz * d)),
             V((x1 - nx * d, H, z1 - nz * d)), V((x0 - nx * d, H, z0 - nz * d))]
        k.face('roofing', p, (-nx, 0, -nz))
        top_ = [V((x0, H, z0)), V((x1, H, z1)), V((x1 - nx * d, H, z1 - nz * d)), V((x0 - nx * d, H, z0 - nz * d))]
        k.face('coping', top_, (0, 1, 0))


def inside_ring(ring, x, z):
    c = False
    m = len(ring)
    for i in range(m):
        x0, z0 = ring[i]
        x1, z1 = ring[(i + 1) % m]
        if (z0 > z) != (z1 > z) and x < x0 + (z - z0) * (x1 - x0) / (z1 - z0):
            c = not c
    return c


def rooftop(k, ring, H, stories, rnd):
    """A little roof clutter seen from the platform: condensers, a chimney
    or vent stack, and on some three-flats a timber water tank."""
    a = abs(area(ring))
    xs = [p[0] for p in ring]
    zs = [p[1] for p in ring]
    y = H - 0.75
    items = 1 + int(a > 250) + int(a > 900)
    for i in range(items * 3):
        if items <= 0:
            break
        x = rnd.uniform(min(xs) + 1.2, max(xs) - 1.2) if max(xs) - min(xs) > 2.6 else sum(xs) / len(xs)
        z = rnd.uniform(min(zs) + 1.2, max(zs) - 1.2) if max(zs) - min(zs) > 2.6 else sum(zs) / len(zs)
        if not all(inside_ring(ring, x + dx, z + dz) for dx in (-1.0, 1.0) for dz in (-1.0, 1.0)):
            continue
        items -= 1
        r = rnd.random()
        if r < 0.55:
            w, d, h = rnd.uniform(0.9, 1.6), rnd.uniform(0.8, 1.3), rnd.uniform(0.7, 1.1)
            k.box('galv', (x - w / 2, y, z - d / 2), (x + w / 2, y + h, z + d / 2))
            k.box('signpost', (x - w / 2 + 0.1, y + h, z - d / 2 + 0.1), (x + w / 2 - 0.1, y + h + 0.05, z + d / 2 - 0.1))
        elif r < 0.85 or stories < 3:
            k.box('wall_brick_red', (x - 0.35, y, z - 0.35), (x + 0.35, y + 1.6, z + 0.35))
            k.box('coping', (x - 0.42, y + 1.6, z - 0.42), (x + 0.42, y + 1.72, z + 0.42))
        else:
            # Timber tank on a steel stand with a conical cap.
            for dx in (-0.9, 0.9):
                for dz in (-0.9, 0.9):
                    k.cyl('signpost', (x + dx, y, z + dz), (x + dx * 0.8, y + 2.2, z + dz * 0.8), 0.07, 6)
            k.cyl('timber', (x, y + 2.2, z), (x, y + 4.4, z), 1.25, 14)
            k.cyl('signpost', (x, y + 4.4, z), (x, y + 5.2, z), 1.3, 14, r1=0.05)


def trees(seed=7):
    """Parkway tree positions along the streets, away from corners and the
    station. Returns (x, z, scale, variant)."""
    rnd = random.Random(seed)
    blds = load()
    out = []
    for (name, kind, off, w) in STREETS:
        if name in NO_TREES:
            continue
        for side in (-1, 1):
            d = side * (w / 2 + PARKWAY * 0.5)
            t = -260.0
            while t < 260:
                t += rnd.uniform(7.0, 10.5)
                if not on_street(name, t):
                    continue
                x, z = along(kind, off, d, t)
                if abs(x) > 240 or abs(z - 10) > 240:
                    continue
                if near_corner(x, z, name):
                    continue
                if reserved(x, z):
                    continue
                if inside_any(blds, x, z, 1.5):
                    continue
                if rnd.random() < 0.18:
                    continue
                out.append((round(x, 2), round(z, 2), round(rnd.uniform(0.75, 1.2), 2), rnd.randrange(3)))
    return out


def along(kind, off, d, t):
    if kind == 'z':
        return off + d + SHIFT, t
    if kind == 'ns':
        # Point at east coordinate off + d, north coordinate t.
        e, n = off + d, t
    else:
        n, e = off + d, t
    x = e * EAST[0] + n * NORTH[0]
    z = e * EAST[1] + n * NORTH[1]
    return x + SHIFT, z


def near_corner(x, z, own):
    for (name, kind, off, w) in STREETS:
        if name == own:
            continue
        if abs(street_distance(name, kind, off, x, z)) < w / 2 + 7.0:
            return True
    return False


def inside_any(blds, x, z, margin):
    for b in blds:
        ring = b['ring']
        xs = [p[0] for p in ring]
        zs = [p[1] for p in ring]
        if not (min(xs) - margin < x < max(xs) + margin and min(zs) - margin < z < max(zs) + margin):
            continue
        return True
    return False


def splat(size=1024, extent=EXTENT):
    """Ground material weights over the city plane as an RGBA image:
    R asphalt, G concrete, B grass, A dirt/alley gravel."""
    import numpy as np
    x0, x1, z0, z1 = extent
    xs = np.linspace(x0, x1, size)
    zs = np.linspace(z1, z0, size)  # image rows go from +z to -z
    X, Z = np.meshgrid(xs, zs)
    asph = np.zeros_like(X)
    walk = np.zeros_like(X)
    park = np.zeros_like(X)
    for (name, kind, off, w) in STREETS:
        c, t = coords(kind, X, Z)
        f = free_bins(name)
        b = np.floor(t / 10).astype(int)
        ok = np.isin(b, list(f)) | (np.isin(b - 1, list(f)) & np.isin(b + 1, list(f)))
        ad = np.abs(c - off)
        asph = np.maximum(asph, ok * np.clip((w / 2 - ad) / 0.15 + 0.5, 0, 1))
        if name in SHOPS:
            walk = np.maximum(walk, ok * np.clip((w / 2 + 4.5 - ad) / 0.1, 0, 1))
        else:
            park = np.maximum(park, ok * np.clip((w / 2 + PARKWAY - ad) / 0.1, 0, 1))
            walk = np.maximum(walk, ok * np.clip((w / 2 + PARKWAY + SIDEWALK - ad) / 0.1, 0, 1))
    # Concrete apron under and around the viaduct.
    under_ = under(X, Z)
    walk = np.maximum(walk, under_)
    curb = np.clip(1 - asph, 0, 1)
    grass = np.clip(1 - walk, 0, 1)
    parkway = park * (1 - asph) * (1 - under_)
    r = asph
    g = np.clip(walk * curb - parkway, 0, 1)
    b = np.clip(grass * curb + parkway, 0, 1)
    a = np.zeros_like(r)
    tot = r + g + b + a + 1e-6
    img = np.stack([r, g, b, a], -1) / tot[..., None]
    return (img * 255).astype(np.uint8)
