"""Downtown Chicago as seen from Western station (41.916157, -87.687364):
towers at their real bearings and angular sizes, early-afternoon light from
the south-south-west, aerial haze. Writes src/assets/western/tex/skyline-c
and skyline.json (bearing span and top elevation for src/stations/backdrop).

Tower positions and heights are public facts (roof heights; masts and
spires drawn thin). Shapes are simplified silhouettes, not models.
"""

import json
import math
import os
import sys

import numpy as np
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'california'))
import textures as tx  # noqa: E402

# Viewpoints: python3 tools/western/skyline.py [western|california]
VIEWS = {
    'western': (41.916157, -87.687364, (248, 238, 220)),     # early afternoon
    'california': (41.921939, -87.696890, (255, 218, 168)),  # golden hour
}
STATION = sys.argv[1] if len(sys.argv) > 1 else 'western'
OUT = os.path.join(HERE, '..', '..', 'src', 'assets', STATION, 'tex')
LAT, LON, SUNLIT = VIEWS[STATION]
KX = 111.32 * math.cos(math.radians(LAT))
KY = 111.0

# lat, lon, roof height (m), width (m), kind, mast/spire top (m or 0)
TOWERS = [
    (41.8789, -87.6359, 442, 68, 'willis', 527),
    (41.8889, -87.6264, 360, 46, 'trump', 423),
    (41.8988, -87.6229, 344, 50, 'hancock', 457),
    (41.8853, -87.6214, 346, 59, 'slab', 0),
    (41.8873, -87.6175, 363, 52, 'wave', 0),
    (41.8847, -87.6223, 303, 46, 'peak', 0),
    (41.8775, -87.6357, 293, 50, 'drum', 0),
    (41.8804, -87.6346, 307, 50, 'crown', 0),
    (41.8794, -87.6334, 307, 48, 'crown', 0),
    (41.8955, -87.6277, 295, 44, 'slab', 0),
    (41.8973, -87.6236, 257, 36, 'peak', 0),
    (41.8978, -87.6240, 262, 55, 'slab', 0),
    (41.8818, -87.6296, 259, 58, 'slab', 0),
    (41.8834, -87.6370, 250, 45, 'notch', 0),
    (41.8860, -87.6379, 222, 52, 'slab', 0),
    (41.8848, -87.6380, 227, 30, 'slab', 0),
    (41.8873, -87.6365, 249, 46, 'slab', 0),
    (41.8838, -87.6255, 249, 34, 'slab', 0),
    (41.8846, -87.6244, 177, 40, 'peak', 0),
    (41.8665, -87.6247, 271, 40, 'slab', 0),
    (41.8666, -87.6227, 221, 40, 'slab', 0),
    (41.8698, -87.6254, 254, 34, 'slab', 0),
    (41.8879, -87.6321, 239, 50, 'slab', 0),
    (41.8885, -87.6354, 105, 180, 'box', 0),
    (41.8917, -87.6123, 197, 55, 'drum', 0),
    (41.8796, -87.6248, 216, 48, 'antenna', 0),
    (41.8815, -87.6241, 200, 40, 'slab', 0),
]


def place(lat, lon):
    dx = (lon - LON) * KX
    dy = (lat - LAT) * KY
    return math.degrees(math.atan2(dx, dy)) % 360, math.hypot(dx, dy) * 1000


def skyline(w=4096, h=512, ss=2):
    towers = []
    for lat, lon, ht, wid, kind, mast in TOWERS:
        b, d = place(lat, lon)
        towers.append((b, d, ht, wid, kind, mast))
    r = np.random.default_rng(12)
    core = [t for t in towers if t[2] > 200]
    bmin = min(t[0] for t in core)
    bmax = max(t[0] for t in core)
    for i in range(110):
        b = r.uniform(bmin - 4, bmax + 3)
        dist = r.uniform(5200, 7400)
        mid = abs(b - (bmin + bmax) / 2) < (bmax - bmin) / 2
        towers.append((b, dist, r.uniform(45, 150) * (1.0 if mid else 0.5), r.uniform(22, 60), 'box', 0))
    # West Loop and River North mid-rises in front.
    for i in range(70):
        b = r.uniform(bmin - 8, bmax + 6)
        towers.append((b, r.uniform(3200, 5000), r.uniform(25, 75), r.uniform(25, 70), 'box', 0))
    B0, B1 = math.floor(bmin - 10), math.ceil(bmax + 8)
    E1 = 5.6
    W, H = w * ss, h * ss
    img = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    def X(b):
        return (b - B0) / (B1 - B0) * W

    def Y(e):
        return H - e / E1 * H

    horizon = np.array([206, 220, 238])
    sky_top = np.array([150, 186, 232])  # sky the glass reflects
    # Viewer looks east-south-east; west faces (sunlit at azimuth 200) show
    # on the right of each tower, north faces in shade on the left.
    for b, dist, ht, wid, kind, mast in sorted(towers, key=lambda t: -t[1]):
        e = math.degrees(math.atan(ht / dist))
        half = math.degrees(math.atan(wid / 2 / dist))
        # Clearer air than before: the towers read with real contrast, the
        # far ones still softened.
        haze = min(0.5, 0.03 + dist / 24000)
        tone = r.uniform(-1, 1)
        glass = kind in ('trump', 'wave', 'notch', 'willis', 'slab') and r.uniform() < 0.75
        lit = np.array(SUNLIT, float) + tone * np.array([10, 10, 10])
        shade = np.array([70, 92, 126]) + tone * np.array([12, 12, 14])
        if glass:
            lit = lit * np.array([0.9, 0.96, 1.02])
            shade = shade * np.array([0.88, 0.98, 1.1])
        def c(col):
            v = col * (1 - haze) + horizon * haze
            return tuple(int(min(255, max(0, q))) for q in v) + (255,)
        x0, x1 = X(b - half), X(b + half)
        y0, yb = Y(e), Y(0)
        split = x0 + (x1 - x0) * 0.41

        def face(xa, xb, ya, col, sunny):
            """A face shaded top to bottom: glass mirrors the sky near the
            top, every face darkens toward the street."""
            ya, rows = int(ya), int(yb) - int(ya)
            for k in range(0, max(1, rows), 2):
                t = k / max(1, rows)
                v = col * (1.04 - 0.22 * t)
                if glass:
                    v = v * (1 - 0.35 * (1 - t) ** 2) + sky_top * (0.35 * (1 - t) ** 2)
                if sunny:
                    v = v * (1 + 0.06 * (1 - t))
                d.rectangle([xa, ya + k, xb, ya + k + 1], fill=c(v))

        def block(xa, xb, ya):
            face(xa, min(xb, split), ya, shade, False)
            if xb > split:
                face(max(xa, split), xb, ya, lit, True)
            # Mullions on the big faces.
            if xb - xa > 14 * ss and ht > 120:
                n = int((xb - xa) / (4 * ss))
                for m in range(1, n):
                    xm = xa + (xb - xa) * m / n
                    base = lit if xm > split else shade
                    d.line([xm, ya, xm, yb], fill=c(base * 0.86), width=1)

        if kind == 'willis':
            # Bundled tubes stepping back at 50, 66 and 90 floors.
            block(x0, x1, Y(e * 0.46))
            block(x0, x0 + (x1 - x0) * 0.66, Y(e * 0.6))
            block(x0 + (x1 - x0) * 0.33, x1, Y(e * 0.82))
            block(x0 + (x1 - x0) * 0.33, x0 + (x1 - x0) * 0.66, y0)
            for f in (0.42, 0.58):
                mx = x0 + (x1 - x0) * f
                d.rectangle([mx - ss, Y(math.degrees(math.atan(mast / dist))), mx + ss, y0], fill=c(shade * 0.9))
        elif kind == 'hancock':
            taper = (x1 - x0) * 0.16
            d.polygon([(x0, yb), (x1, yb), (x1 - taper, y0), (x0 + taper, y0)], fill=c(shade))
            d.polygon([(split, yb), (x1, yb), (x1 - taper, y0), (split + taper * 0.4, y0)], fill=c(lit))
            # X-bracing reads as faint diagonals.
            for k in range(5):
                ya, yc = Y(e * k / 5), Y(e * (k + 1) / 5)
                d.line([x0 + taper * k / 5, ya, x1 - taper * (k + 1) / 5, yc], fill=c(shade * 0.85), width=ss)
            for f in (0.36, 0.64):
                mx = x0 + (x1 - x0) * f
                d.rectangle([mx - ss, Y(math.degrees(math.atan(mast / dist))), mx + ss, y0], fill=c(shade * 0.85))
        elif kind == 'trump':
            block(x0, x1, Y(e * 0.62))
            block(x0 + (x1 - x0) * 0.08, x1 - (x1 - x0) * 0.08, Y(e * 0.83))
            block(x0 + (x1 - x0) * 0.18, x1 - (x1 - x0) * 0.18, y0)
            mx = (x0 + x1) / 2
            d.polygon([(mx - 2 * ss, y0), (mx + 2 * ss, y0), (mx, Y(math.degrees(math.atan(mast / dist))))], fill=c(lit))
        elif kind == 'wave':
            for k in range(4):
                block(x0 + (x1 - x0) * k * 0.06, x1 - (x1 - x0) * k * 0.04, Y(e * (0.7 + 0.1 * k)))
        elif kind == 'peak':
            block(x0, x1, Y(e * 0.86))
            d.polygon([(x0, Y(e * 0.86)), (x1, Y(e * 0.86)), ((x0 + x1) / 2, y0)], fill=c(shade))
            d.polygon([(split, Y(e * 0.86)), (x1, Y(e * 0.86)), ((x0 + x1) / 2, y0)], fill=c(lit))
        elif kind == 'crown':
            block(x0, x1, Y(e * 0.9))
            for f in (0.2, 0.5, 0.8):
                mx = x0 + (x1 - x0) * f
                d.rectangle([mx - 1.5 * ss, y0, mx + 1.5 * ss, Y(e * 0.9)], fill=c(shade))
        elif kind == 'drum':
            block(x0, x1, Y(e * 0.88))
            d.ellipse([x0 + (x1 - x0) * 0.12, Y(e), x1 - (x1 - x0) * 0.12, Y(e * 0.8)], fill=c(lit))
        elif kind == 'notch':
            block(x0, x1, y0)
            d.polygon([(x1 - (x1 - x0) * 0.3, y0), (x1 + 1, y0), (x1 + 1, Y(e * 0.92))], fill=(0, 0, 0, 0))
        else:
            block(x0, x1, y0)
            if kind == 'antenna':
                mx = (x0 + x1) / 2
                d.rectangle([mx - ss, Y(e * 1.16), mx + ss, y0], fill=c(shade))
        # Floor lines on the larger towers.
        if ht > 150 and x1 - x0 > 6 * ss:
            nfl = int(ht / 4.2)
            for k in range(1, nfl, 2):
                yy = Y(e * k / nfl)
                d.line([x0, yy, x1, yy], fill=c((lit + shade) * 0.5 * 0.9), width=1)
    img = img.resize((w, h), Image.LANCZOS)
    a = np.asarray(img).astype(float) / 255
    v = np.linspace(0, 1, h)[:, None] * np.ones((1, w))
    hz = horizon / 255
    a[..., :3] = a[..., :3] * (1 - np.clip((v - 0.7) / 0.3, 0, 1)[..., None] ** 2 * 0.6) + hz * (np.clip((v - 0.7) / 0.3, 0, 1)[..., None] ** 2 * 0.6)
    os.makedirs(OUT, exist_ok=True)
    tx.OUT = OUT
    tx.save('skyline', a[..., :3], alpha=a[..., 3])
    json.dump({'b0': B0, 'b1': B1, 'e1': E1}, open(os.path.join(OUT, 'skyline.json'), 'w'))
    print('bearings', B0, B1, 'willis', [round(x, 1) for x in place(41.8789, -87.6359)])


if __name__ == '__main__':
    skyline()
