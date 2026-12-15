"""Textures for the blocks around California station and the far views.

  python3 tools/california/citytex.py

Facades tile per two bays by two floors (6.2 m x 7.1 m) so windows line up
with the 3.1 m bays and 3.55 m floors that city.py lays out. The ground
is one painted map over the whole neighbourhood (streets, walks, lawns,
markings) from the street layout in city.py. The skyline and the ring of
low roofs beyond the blocks are drawn as cut-out panoramas.
"""

import math
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import textures as tx  # noqa: E402
from textures import fbm, mix, noise, normal_from, save, srgb  # noqa: E402

rng = np.random.default_rng(1895)
BAY, FLOOR = 3.1, 3.55
FW, FH = 2 * BAY, 2 * FLOOR   # facade tile in metres

WALLS = {
    'brick_red': ('#8b3b25', '#6a2a1a', '#b9ab98'),
    'brick_brown': ('#6e4a33', '#54372a', '#a99d8c'),
    'brick_cream': ('#c9b48e', '#a8946f', '#d8cfbf'),
    'brick_dark': ('#4a3a33', '#3a2d28', '#8c857c'),
    'greystone': ('#b3ab98', '#9d9583', '#cfc8b8'),
    'siding': ('#8a9aa0', '#7b8a8f', '#9aa8ac'),
}


def wall(style, w, h, mpp):
    """Plain wall surface for a style, w x h pixels at mpp metres a pixel."""
    face, alt, mortar = (srgb(c) for c in WALLS[style])
    y = np.arange(h)[:, None] * mpp
    x = np.arange(w)[None, :] * mpp
    g = fbm(max(w, h), 8, 5, 0.55, seed=hash(style) % 1000)[:h, :w]
    if style == 'greystone':
        # Ashlar blocks, 0.6 m courses.
        row = np.floor(y / 0.6)
        xs = x + 0.45 * (row % 2)
        jx = np.abs(((xs / 1.2) % 1) - 0.5) * 1.2
        jy = np.abs(((y / 0.6) % 1) - 0.5) * 0.6
        joint = np.clip(np.minimum(0.6 - jx, 0.3 - jy) / 0.015, 0, 1)
        tone = noise(max(w, h), 24, seed=5)[:h, :w]
        C = mix(face, alt, tone) * (0.85 + 0.25 * g)[..., None]
        C = mix(mortar * 0.8, C, joint)
        return C, joint
    if style == 'siding':
        board = (y / 0.2) % 1
        shade = 0.85 + 0.15 * board
        C = face * (shade * (0.9 + 0.15 * g))[..., None]
        return C, board
    # Running-bond brick, 75 mm courses, 220 mm bricks.
    row = np.floor(y / 0.075)
    xs = x + 0.11 * (row % 2)
    fx = (xs / 0.225) % 1
    fy = (y / 0.075) % 1
    joint = np.clip((np.minimum(np.minimum(fx, 1 - fx) * 0.225, np.minimum(fy, 1 - fy) * 0.075) - 0.004) / 0.004, 0, 1)
    ids = (row.astype(int) * 7 + np.floor(xs / 0.225).astype(int) * 13) % 97
    tone = rng.uniform(-1, 1, 97)[ids]
    C = mix(face, alt, 0.5 + 0.45 * tone) * (0.86 + 0.24 * g)[..., None]
    C = mix(mortar, C, joint)
    return C, joint


def window(C, x0, y0, ww, wh, mpp, frame='#e8e4da', lit=False, seed=0):
    """Paint a sash window with lintel and sill into C (rows go up in v)."""
    r = np.random.default_rng(seed)
    h, w = C.shape[:2]
    px = lambda m: int(round(m / mpp))
    X0, X1 = px(x0), px(x0 + ww)
    Y0, Y1 = px(y0), px(y0 + wh)
    fr = srgb(frame)
    stone = srgb('#cfc6b4')
    # Lintel and sill (image rows: v increases upward, so flip later).
    C[Y1:Y1 + px(0.22), X0 - px(0.08):X1 + px(0.08)] = stone * (0.9 + 0.1 * r.random())
    C[Y0 - px(0.1):Y0, X0 - px(0.1):X1 + px(0.1)] = stone * 0.95
    C[Y0:Y1, X0:X1] = fr
    t = px(0.06)
    gy0, gy1, gx0, gx1 = Y0 + t, Y1 - t, X0 + t, X1 - t
    hh = gy1 - gy0
    # Glass: sky reflection gradient, dark interior, sometimes blinds or warm light.
    v = np.linspace(0, 1, hh)[:, None]
    sky = mix(srgb('#3a4a5c'), srgb('#9fb6cc'), v ** 1.5)
    inside = srgb('#20242a')
    blind = r.random() < 0.35
    glass = mix(inside, sky, 0.55 + 0.25 * r.random())
    glass = np.broadcast_to(glass, (hh, 1, 3)) * np.ones((1, gx1 - gx0, 1))
    if blind:
        drop = r.uniform(0.3, 0.9)
        cut = int(hh * (1 - drop))
        glass[cut:] = mix(glass[cut:], srgb('#d9cfb8'), 0.75)
    if lit:
        glass = mix(glass, srgb('#ffcf8a'), 0.55)
    C[gy0:gy1, gx0:gx1] = glass
    # Meeting rail between the two sashes.
    mid = (gy0 + gy1) // 2
    C[mid - t // 2:mid + t // 2 + 1, X0:X1] = fr
    return Y0, Y1, X0, X1


def facade(style, n=512):
    mpp = FW / n
    h = int(round(FH / mpp))
    C, joint = wall(style, n, h, mpp)
    r = np.random.default_rng(abs(hash(style)) % 10000)
    height = 0.65 + 0.35 * joint
    for fl in range(2):
        for b in range(2):
            ww = 1.05 if style != 'siding' else 0.95
            wh = 1.75
            x0 = b * BAY + (BAY - ww) / 2
            y0 = fl * FLOOR + 0.95
            Y0, Y1, X0, X1 = window(C, x0, y0, ww, wh, mpp, frame='#ece8de' if r.random() < 0.7 else '#2a2c2e',
                                    lit=r.random() < 0.1, seed=int(r.integers(1e6)))
            height[Y0:Y1, X0:X1] = 0.1
    # Rows run with v upward: flip so the image's top row is the top of the wall.
    C = C[::-1]
    height = height[::-1]
    # Grime streaks under sills and a little soot.
    streak = np.clip(fbm(max(n, h), 4, 3, seed=7)[:h, :n] * 1.4 - 0.3, 0, 1)
    C = C * (0.9 + 0.1 * streak)[..., None]
    save('fac_' + style, C, normal_from(height, 3.0))
    save('wall_' + style, wall(style, 256, 256, 2.0 / 256)[0][::-1])


SHOPS = ['COFFEE', 'TAQUERIA', 'LAUNDROMAT', 'BARBER', 'LIQUORS', 'PHARMACY', 'BAKERY', 'TATTOO',
         'RECORDS', 'NAIL SALON', 'FURNITURE', 'DENTIST', 'TACOS', 'VINTAGE', 'CELL PHONES', 'PIZZA']
SIGN_COLORS = ['#b3261e', '#1f4e8c', '#e2b23a', '#1d6b45', '#2b2b2b', '#7a2e8c', '#d9622b', '#f2efe6']


def storefront(n=1024):
    """Four shop bays over 12.4 m x 4.2 m: glass, doors, sign band."""
    W, Hm = 4 * BAY, 4.2
    mpp = W / n
    h = int(round(Hm / mpp))
    img = Image.new('RGB', (n, h))
    d = ImageDraw.Draw(img)
    px = lambda m: int(round(m / mpp))
    font = ImageFont.truetype(tx.FONT, px(0.42))
    r = np.random.default_rng(77)
    for b in range(4):
        x0 = px(b * BAY)
        x1 = px((b + 1) * BAY)
        col = SIGN_COLORS[int(r.integers(len(SIGN_COLORS)))]
        frame = ['#2a2a2a', '#5b3a24', '#8a8f93', '#1d3a2f'][b]
        d.rectangle([x0, 0, x1, h], fill=frame)
        # Sign band (top 0.75 m).
        d.rectangle([x0 + px(0.08), px(0.05), x1 - px(0.08), px(0.72)], fill=col)
        name = SHOPS[int(r.integers(len(SHOPS)))]
        ink = '#1a1a1a' if col in ('#e2b23a', '#f2efe6') else '#f5f1e6'
        tw = d.textlength(name, font=font)
        d.text(((x0 + x1) / 2 - tw / 2, px(0.16)), name, fill=ink, font=font)
        # Display windows and a recessed door.
        door = r.random() < 0.5
        gx0, gx1 = x0 + px(0.18), x1 - px(0.18)
        top, bot = px(0.95), h - px(0.45)
        d.rectangle([gx0, top, gx1, bot], fill='#2c3640')
        if door:
            dx = gx0 + px(0.25)
            d.rectangle([dx, top + px(0.3), dx + px(0.95), h], fill='#161a1e')
            d.rectangle([dx + px(0.08), top + px(0.4), dx + px(0.87), h - px(0.35)], fill='#3a4652')
        # Awning on some bays.
        if r.random() < 0.45:
            ac = SIGN_COLORS[int(r.integers(len(SIGN_COLORS)))]
            d.polygon([(x0, px(0.75)), (x1, px(0.75)), (x1 - px(0.1), px(1.25)), (x0 + px(0.1), px(1.25))], fill=ac)
        # Bulkhead under the glass.
        d.rectangle([x0, bot, x1, h], fill='#4a4440')
    a = np.asarray(img).astype(float) / 255
    # Linear-ish: the save() writes sRGB values as given.
    v = np.linspace(0, 1, h)[:, None]
    glassmask = (np.abs(a - srgb('#2c3640')).sum(-1) < 0.02)[..., None]
    refl = mix(srgb('#8fa7bd'), srgb('#2c3640'), v)
    a = np.where(glassmask, mix(a, refl, 0.45 + 0.2 * noise(max(n, h), 6)[:h, :n]), a)
    a *= (0.9 + 0.12 * fbm(max(n, h), 16, 4, seed=3)[:h, :n])[..., None]
    save('storefront', a)


def garage(n=256):
    mpp = BAY / n
    h = int(round(3.0 / mpp))
    C, _ = wall('siding', n, h, mpp)
    C = C * 0.9
    # Overhead door.
    x0, x1 = int(n * 0.12), int(n * 0.88)
    y1 = int(h * 0.72)
    door = srgb('#c9c6bd')[None, :] * (0.9 + 0.1 * ((np.arange(y1)[:, None] * mpp / 0.5) % 1 > 0.08))
    C[:y1, x0:x1] = door[:, None, :]
    save('garage', C[::-1])


def tree(n=1024):
    """Parkway honey locust / elm crown on a cut-out card: a branching trunk
    and a few thousand small leaves in clusters at the branch tips, lit from
    above with a darker, deeper interior. The crown is lacy enough to show
    sky through it."""
    from PIL import ImageDraw
    import math
    r = np.random.default_rng(12)
    img = Image.new('RGBA', (n, n), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    tips = []

    def branch(x, y, ang, length, width, depth):
        x2 = x + math.cos(ang) * length
        y2 = y - math.sin(ang) * length
        c = int(48 + 10 * depth)
        d.line([(x, y), (x2, y2)], fill=(c, c - 8, c - 16, 255), width=max(1, int(width)))
        if depth >= 5 or length < 18:
            tips.append((x2, y2))
            return
        for k in range(2 if depth < 2 else r.integers(2, 4)):
            spread = r.uniform(0.35, 0.75) * (1 if k % 2 else -1)
            branch(x2, y2, ang + spread + r.normal(0, 0.12), length * r.uniform(0.66, 0.8),
                   width * 0.66, depth + 1)

    trunk_top = n * 0.64
    d.polygon([(n * 0.475, n), (n * 0.525, n), (n * 0.512, trunk_top), (n * 0.488, trunk_top)],
              fill=(52, 44, 36, 255))
    for a in (1.15, 1.57, 2.0):
        branch(n * 0.5, trunk_top, a + r.normal(0, 0.08), n * 0.15, 14, 0)
    cx, cy, R = n * 0.5, n * 0.36, n * 0.4
    # Interior fill first (it ends up darker, behind), then the tip clusters.
    fill = []
    while len(fill) < 4200:
        u, v = r.uniform(-1, 1, 2)
        lobe = 0.82 + 0.18 * math.sin(math.atan2(v, u) * 5 + 1.3) * math.cos(math.atan2(v, u) * 3)
        if u * u + v * v < lobe * lobe:
            fill.append((cx + u * R * 0.92, cy + v * R * 0.74))
    seeds = [(x, y, 0) for (x, y) in fill] + [(tx + r.normal(0, n * 0.035), ty + r.normal(0, n * 0.03), 1)
                                              for (tx, ty) in tips for _ in range(40)]
    for (lx, ly, outer) in seeds:
        if True:
            if (lx - cx) ** 2 / R ** 2 + (ly - cy) ** 2 / (R * 0.8) ** 2 > 1.0:
                continue
            up = 1 - np.clip((ly - (cy - R * 0.8)) / (R * 1.6), 0, 1)   # 1 at the top
            depth = 1 - min(1, math.hypot((lx - cx) / R, (ly - cy) / (R * 0.8)))  # 1 at the core
            light = np.clip(0.3 + 0.65 * up - 0.5 * depth + 0.1 * outer + r.normal(0, 0.12), 0, 1)
            if r.random() < 0.2 and not outer:
                continue
            g0 = np.array([28, 48, 18]); g1 = np.array([128, 150, 52]); warm = np.array([170, 160, 70])
            col = g0 + (g1 - g0) * light
            if light > 0.8:
                col = col + (warm - col) * (light - 0.8) * 2.5
            col = (col * r.uniform(0.85, 1.1)).clip(0, 255).astype(int)
            w, h = r.uniform(5, 9), r.uniform(3, 5)
            ang = r.uniform(0, math.pi)
            pts = [(lx + math.cos(ang + t) * (w if i % 2 == 0 else h), ly + math.sin(ang + t) * (w if i % 2 == 0 else h))
                   for i, t in enumerate(np.linspace(0, 2 * math.pi, 6, endpoint=False))]
            d.polygon(pts, fill=(*col, 255))
    a = np.asarray(img).astype(float) / 255
    save('tree', a[..., :3], alpha=(a[..., 3] > 0.5).astype(float))


# ------------------------------------------------------------------ panoramas
def skyline(w=4096, h=512):
    """Downtown Chicago from California station: towers at their real
    bearings, drawn on a 600 m backdrop (angular size kept)."""
    import json
    # bearing (deg), distance (km), height (m), width (m), kind
    towers = [
        (133.4, 6.95, 442, 68, 'sears'),       # 233 S Wacker
        (112.8, 6.65, 344, 50, 'hancock'),     # 875 N Michigan
        (122.0, 6.90, 423, 45, 'spire'),       # 401 N Wabash
        (123.4, 7.45, 346, 59, 'slab'),        # 200 E Randolph
        (120.3, 7.60, 363, 50, 'wave'),        # 363 E Wacker
        (125.5, 7.40, 303, 45, 'peak'),        # 180 N Stetson
        (132.0, 7.10, 307, 50, 'crown'),       # 227 W Monroe
        (129.5, 7.30, 293, 48, 'drum'),        # 311 S Wacker
        (127.5, 7.25, 307, 40, 'antenna'),     # 311 W Monroe area
        (116.0, 6.40, 262, 55, 'slab'),
        (118.5, 6.60, 257, 35, 'peak'),
        (114.5, 6.55, 236, 45, 'slab'),
        (136.0, 7.30, 230, 50, 'slab'),
        (130.5, 6.80, 200, 60, 'slab'),
    ]
    r = np.random.default_rng(8)
    for i in range(120):
        b = r.uniform(108, 140)
        towers.append((b, r.uniform(6.0, 7.8), r.uniform(60, 190) * (1.0 if abs(b - 125) < 10 else 0.7),
                       r.uniform(25, 60), 'box'))
    B0, B1 = 100.0, 150.0             # bearings covered by the texture
    E1 = 5.0                          # elevation at the top row (deg)
    img = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    def X(b):
        return (b - B0) / (B1 - B0) * w
    def Y(e):
        return h - e / E1 * h
    order = sorted(towers, key=lambda t: -t[1])
    for b, dist, ht, wid, kind in order:
        e = math.degrees(math.atan(ht / (dist * 1000)))
        half = math.degrees(math.atan(wid / 2 / (dist * 1000)))
        far = (dist - 6.0) / 1.8
        haze = int(150 + 50 * far)
        base = (int(0.62 * haze), int(0.66 * haze), int(0.74 * haze), 255)
        lit = (min(255, int(haze * 1.02)), min(255, int(haze * 0.86)), min(255, int(haze * 0.7)), 255)
        x0, x1 = X(b - half), X(b + half)
        y0, yb = Y(e), Y(0)
        if kind == 'sears':
            # Stepped bundled tubes and two masts.
            steps = [(0, 1.0, 0.0), (0.0, 0.66, 0.33), (0.33, 1.0, 0.2)]
            d.rectangle([x0, Y(e * 0.62), x1, yb], fill=base)
            d.rectangle([x0 + (x1 - x0) * 0.0, Y(e * 0.82), x0 + (x1 - x0) * 0.66, yb], fill=base)
            d.rectangle([x0 + (x1 - x0) * 0.33, y0, x0 + (x1 - x0) * 1.0, yb], fill=base)
            for f in (0.45, 0.8):
                mx = x0 + (x1 - x0) * f
                d.rectangle([mx - 1, Y(math.degrees(math.atan(527 / (dist * 1000)))), mx + 1, y0], fill=base)
        elif kind == 'hancock':
            taper = (x1 - x0) * 0.18
            d.polygon([(x0, yb), (x1, yb), (x1 - taper, y0), (x0 + taper, y0)], fill=base)
            for f in (0.38, 0.62):
                mx = x0 + (x1 - x0) * f
                d.rectangle([mx - 1, Y(math.degrees(math.atan(457 / (dist * 1000)))), mx + 1, y0], fill=base)
        elif kind == 'spire':
            d.rectangle([x0, Y(e * 0.82), x1, yb], fill=base)
            d.rectangle([x0 + (x1 - x0) * 0.15, Y(e * 0.9), x1 - (x1 - x0) * 0.15, yb], fill=base)
            mx = (x0 + x1) / 2
            d.rectangle([mx - 1, y0, mx + 1, Y(e * 0.9)], fill=base)
        elif kind == 'peak':
            d.rectangle([x0, Y(e * 0.86), x1, yb], fill=base)
            d.polygon([(x0, Y(e * 0.86)), (x1, Y(e * 0.86)), ((x0 + x1) / 2, y0)], fill=base)
        elif kind == 'crown':
            d.rectangle([x0, Y(e * 0.88), x1, yb], fill=base)
            for f in (0.15, 0.5, 0.85):
                mx = x0 + (x1 - x0) * f
                d.rectangle([mx - 1.5, y0, mx + 1.5, Y(e * 0.88)], fill=base)
        elif kind == 'drum':
            d.rectangle([x0, Y(e * 0.85), x1, yb], fill=base)
            d.ellipse([x0 + (x1 - x0) * 0.1, Y(e), x1 - (x1 - x0) * 0.1, Y(e * 0.8)], fill=base)
        elif kind == 'wave':
            d.rectangle([x0, y0, x1, yb], fill=base)
        else:
            d.rectangle([x0, y0, x1, yb], fill=base)
            if kind == 'antenna':
                mx = (x0 + x1) / 2
                d.rectangle([mx - 1, Y(e * 1.15), mx + 1, y0], fill=base)
        # Late sun from the west-southwest lights the west faces.
        lw = max(1, int((x1 - x0) * 0.35))
        d.rectangle([x0, max(y0, Y(e * 0.98)), x0 + lw, yb], fill=lit)
    a = np.asarray(img).astype(float) / 255
    # Window speckle and a haze gradient toward the ground.
    sp = (np.random.default_rng(4).random((h, w)) < 0.06) * 0.12
    a[..., :3] *= (1 + sp[..., None] - 0.04)
    v = np.linspace(0, 1, h)[:, None] * np.ones((1, w))
    horizon = srgb('#c8c3bb')
    a[..., :3] = mix(a[..., :3], horizon, np.clip((v - 0.6) / 0.4, 0, 1) ** 2 * 0.7)
    out = np.concatenate([a[..., :3], a[..., 3:]], -1)
    save('skyline', out[..., :3], alpha=out[..., 3])
    json.dump({'b0': B0, 'b1': B1, 'e1': E1}, open(os.path.join(tx.OUT, 'skyline.json'), 'w'))


def rooftops(w=4096, h=256):
    """A full ring of low roofs, trees, water tanks and steeples for the
    middle distance (past the modelled blocks), tiling around 360 deg."""
    img = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    r = np.random.default_rng(21)
    x = 0
    # Heights are in pixels of a band whose top is 4 degrees.
    while x < w:
        bw = r.integers(14, 60)
        bh = r.integers(40, 120)
        tone = int(r.integers(95, 140))
        col = (tone, int(tone * 0.92), int(tone * 0.86), 255)
        d.rectangle([x, h - bh, x + bw, h], fill=col)
        if r.random() < 0.08:
            # Wooden water tank on legs.
            cx = x + bw // 2
            d.rectangle([cx - 6, h - bh - 26, cx + 6, h - bh - 10], fill=(70, 55, 45, 255))
            d.polygon([(cx - 7, h - bh - 26), (cx + 7, h - bh - 26), (cx, h - bh - 33)], fill=(60, 48, 40, 255))
            d.line([cx - 5, h - bh - 10, cx - 6, h - bh], fill=(50, 45, 40, 255))
            d.line([cx + 5, h - bh - 10, cx + 6, h - bh], fill=(50, 45, 40, 255))
        if r.random() < 0.02:
            cx = x + bw // 2
            d.rectangle([cx - 5, h - bh - 60, cx + 5, h - bh], fill=col)
            d.polygon([(cx - 6, h - bh - 60), (cx + 6, h - bh - 60), (cx, h - bh - 110)], fill=col)
        x += bw + int(r.integers(0, 6))
    # Tree crowns in front.
    for i in range(700):
        cx = r.uniform(0, w)
        rad = r.uniform(8, 26)
        cy = h - r.uniform(10, 70)
        g = int(r.integers(55, 90))
        d.ellipse([cx - rad, cy - rad, cx + rad, cy + rad], fill=(int(g * 0.55), g, int(g * 0.45), 255))
    a = np.asarray(img).astype(float) / 255
    a[..., :3] = mix(a[..., :3], srgb('#b9b8b2'), 0.35)
    save('rooftops', a[..., :3], alpha=a[..., 3])


def ground(n=4096):
    """Street map over city.EXTENT: asphalt, walks, lawns, alleys, curbs,
    lane lines and crosswalks. Row 0 is +z (the far north-west edge)."""
    import city
    x0, x1, z0, z1 = city.EXTENT
    xs = np.linspace(x0, x1, n, dtype=np.float32)
    zs = np.linspace(z1, z0, n, dtype=np.float32)
    X, Z = np.meshgrid(xs, zs)
    w = city.splat(n).astype(np.float32) / 255
    asph, walk, grass = w[..., 0], w[..., 1], w[..., 2]
    g = fbm(n, 64, 5, 0.55, seed=91).astype(np.float32)
    big = fbm(n, 8, 3, seed=92).astype(np.float32)
    C = (asph[..., None] * srgb('#3b3b3c') * (0.8 + 0.35 * g)[..., None]
         + walk[..., None] * srgb('#a9a59c') * (0.85 + 0.25 * g)[..., None]
         + grass[..., None] * mix(mix(srgb('#55663a'), srgb('#7a7350'), big), srgb('#6b6458'), np.clip(g * 1.6 - 0.6, 0, 1)) * (0.75 + 0.4 * g)[..., None])
    # Sidewalk slab joints every 1.5 m along x and z (cheap: world axes).
    joint = ((np.abs(((X / 1.5) % 1) - 0.5) > 0.47) | (np.abs(((Z / 1.5) % 1) - 0.5) > 0.47))
    C = np.where((joint & (walk > 0.5))[..., None], C * 0.82, C)
    # Curbs: a pale line where asphalt meets walk or lawn.
    edge = np.clip(asph * (1 - asph) * 4, 0, 1)
    C = mix(C, srgb('#c9c5bb'), edge * 0.9)
    paint = np.zeros((n, n), np.float32)
    yellow = np.zeros((n, n), np.float32)
    for (name, kind, off, wid) in city.STREETS:
        c, t = city.coords(kind, X, Z)
        f = city.free_bins(name)
        b = np.floor(t / 10).astype(int)
        ok = np.isin(b, list(f)) | (np.isin(b - 1, list(f)) & np.isin(b + 1, list(f)))
        d = c - off
        if name in ('Milwaukee', 'California'):
            # Double yellow centre line, white bike-lane lines.
            yellow = np.maximum(yellow, ok * ((np.abs(np.abs(d) - 0.12) < 0.06)))
            lane = (np.abs(np.abs(d) - (wid / 2 - 2.4)) < 0.07) & ok
            paint = np.maximum(paint, lane.astype(np.float32))
        # Crosswalks on each approach to a crossing street.
        for (o2, k2, off2, w2) in city.STREETS:
            if o2 == name:
                continue
            c2, _ = city.coords(k2, X, Z)
            d2 = np.abs(c2 - off2)
            band = (d2 > w2 / 2 + 0.8) & (d2 < w2 / 2 + 3.6) & (np.abs(d) < wid / 2 - 0.3) & ok
            stripes = ((t / 0.0 if False else (d / 0.9)) % 1) < 0.5
            paint = np.maximum(paint, (band & stripes).astype(np.float32))
            stop = (np.abs(d2 - (w2 / 2 + 4.2)) < 0.2) & (np.abs(d) < wid / 2 - 0.3) & ok
            paint = np.maximum(paint, stop.astype(np.float32))
    wear = np.clip(0.55 + 0.6 * fbm(n, 128, 2, seed=93), 0, 1).astype(np.float32)
    C = mix(C, srgb('#e6e3da'), paint * asph * wear)
    C = mix(C, srgb('#d6a42c'), yellow * asph * wear)
    # Oil stains down the lane centres, patches and cracks in the asphalt.
    patch = np.clip(noise(n, 48, seed=94) * 3 - 2.2, 0, 1).astype(np.float32)
    C = mix(C, C * 0.75, patch * asph)
    img = Image.fromarray((np.clip(C, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGB')
    img.save(os.path.join(tx.OUT, 'cityground-c.avif'), 'AVIF', quality=65, subsampling='4:4:4', speed=4)
    print('wrote cityground', os.path.getsize(os.path.join(tx.OUT, 'cityground-c.avif')))


if __name__ == '__main__':
    if len(sys.argv) > 1:
        for name in sys.argv[1:]:
            globals()[name]()
        sys.exit()
    for s in WALLS:
        facade(s)
    storefront()
    garage()
    tree()
    skyline()
    rooftops()
