"""Extra station textures: canopy valance, posters and arrival boards.

  python3 tools/california/stationtex.py
"""

import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import textures as tx  # noqa: E402
from textures import fbm, mix, normal_from, save, srgb  # noqa: E402


def valance(w=512, h=192):
    """Sawn-board fringe for the canopy eaves: pointed boards with a pierced
    quatrefoil, 1.0 m of eave per tile, 0.375 m deep."""
    a = np.zeros((h, w))
    yy, xx = np.mgrid[0:h, 0:w].astype(float)
    boards = 8
    bw = w / boards
    fx = (xx % bw) / bw  # 0..1 across a board
    # Rail along the top, then each board ends in a point.
    rail = yy < h * 0.16
    point = yy < h * (0.62 + 0.38 * (1 - np.abs(fx - 0.5) * 2))
    gap = np.abs(fx - 0.5) > 0.47
    a = (rail | (point & ~gap)).astype(float)
    # Pierced circle in each board.
    cy = h * 0.42
    hole = np.hypot((fx - 0.5) * bw, yy - cy) < bw * 0.18
    a = np.where(hole & ~rail, 0.0, a)
    g = fbm(max(w, h), 16, 4, seed=5)[:h, :w]
    C = srgb('#efece4')[None, None, :] * (0.88 + 0.14 * g)[..., None] * np.ones((h, w, 1))
    edge = np.clip(np.abs(np.roll(a, 1, 1) - a) + np.abs(np.roll(a, 1, 0) - a), 0, 1)
    C = C * (1 - 0.25 * edge[..., None])
    save('valance', C, alpha=a)


POSTERS = [
    ('#1f4e8c', '#f2efe6', 'LAKEFRONT', 'FERRY', 'Summer sailings from Navy Pier'),
    ('#d9622b', '#1a1a1a', 'MILWAUKEE AVE', 'ART WALK', 'Every first Friday'),
    ('#1d6b45', '#f2efe6', 'RIDE', 'THE NIGHT', 'Owl service on the Blue Line'),
    ('#2b2b2b', '#e2b23a', 'BLUES', 'TONIGHT', 'Doors 9 pm   Live till 2'),
    ('#7a2e8c', '#f2efe6', 'NEW YEAR', 'NEW YOU', 'Gyms on California Ave'),
    ('#b3261e', '#f2efe6', 'STAY', 'BEHIND', 'the yellow line'),
]


def posters(w=3072, h=1024):
    """Six poster faces side by side (each 512 x 1024 px, 0.6 m x 1.2 m).
    Faces 0 and 5 are the real CTA Rules of Conduct poster and face 2 the
    real stainless notice board (photos, see CREDITS.md and
    tools/photos/make.py). Faces 1, 3 and 4 are the illustrated posters from
    Logan Square (src/posters.webp) over a transit-style footer band."""
    photos = os.path.join(HERE, '..', '..', 'src', 'photos')
    art = Image.open(os.path.join(HERE, '..', '..', 'src', 'posters.webp')).convert('RGB')
    rules = Image.open(os.path.join(photos, 'rules.webp')).convert('RGB')
    board = Image.open(os.path.join(photos, 'notices.webp')).convert('RGB')
    aw = art.width // 3
    fw = w // 6
    img = Image.new('RGB', (w, h), '#f2efe6')
    d = ImageDraw.Draw(img)
    foot = {1: ('#1f4e8c', '#f2efe6', 'Ride the Blue Line', 0),
            3: ('#b3261e', '#f2efe6', 'Milwaukee Ave Art Walk', 1),
            4: ('#2b2b2b', '#e2b23a', 'Owl service all night', 2)}
    small = ImageFont.truetype(tx.FONT, 38)
    for i in range(6):
        x0 = i * fw
        if i in (0, 5):
            # The poster is a little narrower than the case: white margins.
            p = rules.resize((int(h * rules.width / rules.height), h), Image.LANCZOS)
            img.paste(p, (x0 + (fw - p.width) // 2, 0))
        elif i == 2:
            img.paste(board.resize((fw, h), Image.LANCZOS), (x0, 0))
        else:
            bg, ink, line, j = foot[i]
            a = art.crop((j * aw, 0, (j + 1) * aw, art.height)).resize((fw, h * 3 // 4), Image.LANCZOS)
            img.paste(a, (x0, 0))
            d.rectangle([x0, h * 3 // 4, x0 + fw - 1, h], fill=bg)
            tw = d.textlength(line, font=small)
            d.text((x0 + fw / 2 - tw / 2, h * 3 // 4 + 90), line, fill=ink, font=small)
        d.rectangle([x0, 0, x0 + fw - 1, h - 1], outline='#111', width=5)
    a = np.asarray(img).astype(float) / 255
    save('posters', a)


def pickets(w=512, h=256):
    """Contemporary railing for the 1931 platform extensions: flat-bar
    pickets between two rails, with a ring every fourth bay that echoes the
    1895 ironwork. One tile is 1.22 m long and 0.79 m tall."""
    yy, xx = np.mgrid[0:h, 0:w].astype(float)
    bay = w / 12
    fx = xx % bay
    bar = (fx < bay * 0.22)
    rails = (yy < h * 0.05) | (yy > h * 0.95) | (np.abs(yy - h * 0.18) < h * 0.025)
    ring_x = (np.floor(xx / bay) % 4 == 1)
    cx = (np.floor(xx / (bay * 4)) * 4 + 2) * bay
    r = np.hypot(xx - cx, yy - h * 0.55)
    ring = (np.abs(r - bay * 0.8) < bay * 0.1)
    a = (bar & ~(ring_x & (r < bay * 0.8))) | rails | ring
    a = a.astype(float)
    g = fbm(w, 16, 4, seed=11)[:h, :w]
    C = srgb('#efece4')[None, None, :] * (0.9 + 0.12 * g)[..., None] * np.ones((h, w, 1))
    save('pickets', C, alpha=a)


def tracker(w=1024, h=256):
    """Amber LED arrival board: two rows on black."""
    img = Image.new('RGB', (w, h), '#050505')
    d = ImageDraw.Draw(img)
    f = ImageFont.truetype(tx.FONT, 70)
    amber = '#ffab2e'
    d.text((30, 25), 'Forest Park', fill=amber, font=f)
    d.text((w - 30 - d.textlength('2 min', font=f), 25), '2 min', fill=amber, font=f)
    d.text((30, 140), "O'Hare", fill=amber, font=f)
    d.text((w - 30 - d.textlength('Due', font=f), 140), 'Due', fill=amber, font=f)
    a = np.asarray(img).astype(float) / 255
    # LED dot matrix.
    yy, xx = np.mgrid[0:h, 0:w]
    dots = ((xx % 6) < 4) & ((yy % 6) < 4)
    a = a * dots[..., None]
    save('tracker', a)


if __name__ == '__main__':
    valance()
    posters()
    pickets()
    tracker()
