"""Textures that only Western uses; the rest are shared with California
(src/assets/california/tex). Run: python3 tools/western/textures.py [name…]

Western's station house is the 1930s Art Deco front by Arthur U. Gerber:
tan glazed terra cotta with green lettering. Everything here is drawn from
scratch; sign lettering uses Liberation Sans (SIL OFL 1.1).
"""

import math
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'california'))
import textures as tx  # noqa: E402
from textures import fbm, mix, noise, normal_from, srgb, stretch  # noqa: E402

tx.OUT = os.path.join(HERE, '..', '..', 'src', 'assets', 'western', 'tex')
save = tx.save
FONT = tx.FONT
FONT_R = tx.FONT_R


def deco(n=1024):
    """Glazed tan terra cotta ashlar: 0.6 x 0.3 m blocks in running bond,
    fine crazing in the glaze, slightly cushioned faces. Tile 1.2 m."""
    t = (np.arange(n) + 0.5) / n
    X, Y = np.meshgrid(t, t)
    row = np.floor(Y * 4)
    bx = X * 2 + 0.5 * (row % 2)
    fx = bx - np.floor(bx)
    fy = Y * 4 - row
    ex = np.minimum(fx, 1 - fx) * 0.6
    ey = np.minimum(fy, 1 - fy) * 0.3
    e = np.minimum(ex, ey)
    joint = np.clip((e - 0.004) / 0.003, 0, 1)
    cushion = np.clip(e / 0.03, 0, 1) ** 0.5
    idx = ((np.floor(bx) % 2) * 5 + row * 3).astype(int) % 8
    tone = np.random.default_rng(3).uniform(-1, 1, 8)[idx]
    g = fbm(n, 8, 5, seed=201)
    craze = fbm(n, 160, 2, seed=202)
    craze = np.exp(-((craze - 0.5) / 0.018) ** 2)
    C = mix(srgb('#ece6d6'), srgb('#ddd4c0'), 0.5 + 0.4 * tone)
    C = C * (0.93 + 0.1 * g[..., None])
    C = mix(C, srgb('#bcb5a3'), craze * 0.25)
    # Soot gathers along the joints and under the bed joints.
    dirt = np.clip(fbm(n, 6, 5, seed=203) * 1.6 - 0.7, 0, 1)
    C = C * (1 - 0.12 * dirt[..., None] * (1 - cushion[..., None]))
    C = mix(srgb('#9a958a'), C, joint)
    H = joint * 0.4 + cushion * 0.25 + craze * 0.03
    save('deco', C, normal_from(H, 3.5))


def decotrim(w=1024, h=512):
    """Ornament band for the cornice, pylons and spandrels, one repeat over
    2.4 x 1.2 m: a stepped chevron frieze over vertical fluting, with green
    glazed accents."""
    u = (np.arange(w) + 0.5) / w
    v = (np.arange(h) + 0.5) / h
    U, Vv = np.meshgrid(u, v)
    Hh = np.zeros((h, w))
    green = np.zeros((h, w))
    # Top third: chevrons (8 per repeat).
    top = Vv < 0.36
    cu = (U * 8) % 1
    ch = np.abs(cu - 0.5) * 2
    stripe = ((Vv * 9 + ch * 1.2) % 1) < 0.5
    Hh = np.where(top, stripe * 0.6 + 0.2, Hh)
    green = np.where(top & stripe & (((Vv * 9 + ch * 1.2) // 1) % 3 == 0), 1, green)
    # Thin fillets.
    for a, b in ((0.36, 0.4), (0.92, 0.96)):
        band = (Vv >= a) & (Vv < b)
        Hh = np.where(band, 0.9, Hh)
    # Fluting: 16 flutes per repeat with rounded ends.
    mid = (Vv >= 0.4) & (Vv < 0.92)
    fl = 0.5 + 0.5 * np.cos(U * 2 * math.pi * 16)
    Hh = np.where(mid, 0.35 + 0.45 * fl, Hh)
    # Sunburst roundels between flute groups.
    for k in range(4):
        cx = (k + 0.5) / 4
        dx = (U - cx) * (w / h) * 1.0
        dy = (Vv - 0.66)
        r = np.sqrt(dx * dx + dy * dy)
        ang = np.arctan2(dy, dx)
        disc = r < 0.15
        rays = (np.cos(ang * 16) > 0.2) & (r > 0.05)
        Hh = np.where(disc, 0.55 + 0.35 * rays, Hh)
        green = np.where(r < 0.045, 1, green)
    Hh = np.where(Vv >= 0.96, 0.25, Hh)
    g = fbm(max(w, h), 8, 5, seed=211)[:h, :w]
    C = srgb('#e8e1d0') * (0.85 + 0.15 * Hh[..., None]) * (0.94 + 0.08 * g[..., None])
    C = mix(C, srgb('#5d7f5f'), green * 0.92)
    save('decotrim', C, normal_from(Hh, 5.0))


def letters(w=2048, h=1024):
    """Lettering panels, rows from the top of the image (v from the bottom):
    0-256 (v 0.75-1)     green glazed 'L · RAPID TRANSIT · L' on terra cotta;
    256-640 (v .375-.75) WESTERN for the tower;
    640-768 (v .25-.375) the open-hours band on the marquee;
    768-1024 (v 0-.25)   a spare plain terra-cotta panel."""
    img = Image.new('RGB', (w, h), (234, 229, 214))
    d = ImageDraw.Draw(img)
    def f(px):
        return ImageFont.truetype(FONT, int(px))
    green = (74, 110, 80)
    shade = (172, 167, 152)
    def band(y0, y1, txt, size, spacing):
        d.rectangle([0, y0, w, y0 + 8], fill=shade)
        d.rectangle([0, y1 - 8, w, y1], fill=shade)
        fo = f((y1 - y0) * size)
        widths = [d.textlength(c, font=fo) for c in txt]
        total = sum(widths) + spacing * (len(txt) - 1)
        x = (w - total) / 2
        ty = y0 + ((y1 - y0) - (y1 - y0) * size * 1.12) / 2
        for c, cw in zip(txt, widths):
            d.text((x + 6, ty + 7), c, font=fo, fill=(150, 146, 132))
            d.text((x, ty), c, font=fo, fill=green)
            x += cw + spacing
    band(0, 256, 'L · RAPID TRANSIT · L', 0.56, 12)
    band(256, 640, 'WESTERN', 0.62, 70)
    y0, y1 = 640, 768
    d.rectangle([0, y0, w, y1], fill=(36, 38, 41))
    fo = f((y1 - y0) * 0.5)
    txt = 'WESTERN  ·  BLUE LINE  ·  OPEN 24 HOURS'
    tw = d.textlength(txt, font=fo)
    d.text(((w - tw) / 2, y0 + (y1 - y0) * 0.2), txt, font=fo, fill=(236, 236, 232))
    C = np.asarray(img).astype(float) / 255
    g = fbm(w, 16, 4, seed=221)[:h, :w]
    C = C * (0.94 + 0.08 * g[..., None])
    hgt = (np.abs(C - np.array([234, 229, 214]) / 255).sum(-1) > 0.25).astype(float)
    hgt = np.asarray(Image.fromarray((hgt * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.5))) / 255
    save('letters', C, normal_from(hgt, 4.0))


def terrazzo(n=1024):
    """Polished terrazzo: cream matrix with marble chips, brass divider
    strips on a 1.2 m grid with a quarter-circle fan in each square.
    Tile 2.4 m (two squares)."""
    t = (np.arange(n) + 0.5) / n * 2
    X, Y = np.meshgrid(t, t)
    fx, fy = X % 1, Y % 1
    cell = (np.floor(X) + np.floor(Y)) % 2
    strip = (np.minimum(np.minimum(fx, 1 - fx), np.minimum(fy, 1 - fy)) < 0.006)
    # Quarter fans from alternating corners.
    cx = np.where(cell > 0, fx, 1 - fx)
    r = np.sqrt(cx ** 2 + fy ** 2)
    arc = np.zeros_like(r, dtype=bool)
    for rr in (0.35, 0.5, 0.65):
        arc |= np.abs(r - rr) < 0.004
    rays = (np.abs(np.arctan2(fy, cx) % (math.pi / 8) - math.pi / 16) < 0.006) & (r < 0.65)
    brass = strip | arc | rays
    a = fbm(n, 256, 2, seed=231)
    b = fbm(n, 300, 2, seed=232)
    c = fbm(n, 180, 2, seed=233)
    inner = r < 0.65
    base = np.where(inner[..., None], srgb('#c9b48a'), srgb('#e3d8c2'))
    C = base * (0.95 + 0.06 * fbm(n, 8, 4, seed=234)[..., None])
    C = mix(C, srgb('#6e5e4c'), np.clip((a - 0.7) * 6, 0, 1) * 0.8)
    C = mix(C, srgb('#f4efe4'), np.clip((b - 0.7) * 6, 0, 1) * 0.7)
    C = mix(C, srgb('#4f6f5c'), np.clip((c - 0.74) * 6, 0, 1) * 0.6)
    C = mix(C, srgb('#b88d3e'), brass.astype(float))
    save('terrazzo', C, normal_from(brass.astype(float) * 0.15, 2.0))


def perforated(n=512):
    """Perforated aluminium soffit panels, 1.2 x 0.6 m with dimpled holes.
    Tile 1.2 m."""
    t = (np.arange(n) + 0.5) / n
    X, Y = np.meshgrid(t, t)
    py = (Y * 2) % 1
    seam = (np.minimum(py, 1 - py) < 0.006) | (np.minimum(X, 1 - X) < 0.004)
    k = 48
    hx = (X * k) % 1 - 0.5
    hy = (Y * k + 0.5 * (np.floor(X * k) % 2)) % 1 - 0.5
    hole = (hx * hx + hy * hy) < 0.09
    g = fbm(n, 4, 4, seed=241)
    C = srgb('#d9dcdc') * (0.92 + 0.08 * g[..., None])
    C = np.where(hole[..., None], C * 0.35, C)
    C = np.where(seam[..., None], C * 0.6, C)
    H = 0.6 - hole * 0.4 - seam * 0.5
    save('perforated', C, normal_from(H, 2.0))


def steelplate(n=512):
    """Painted steel with stiffener shadows: the canopy's ribs and portal
    frames in CTA dark grey-green. Tile 1 m."""
    g = fbm(n, 4, 6, 0.55, seed=251)
    sp = fbm(n, 64, 2, seed=252)
    rust = np.clip(fbm(n, 12, 4, seed=253) * 2 - 1.3, 0, 1)
    C = srgb('#ffffff') * (0.9 + 0.1 * g[..., None]) * (0.97 + 0.03 * sp[..., None])
    C = mix(C, srgb('#7a5236'), rust * 0.35)
    save('steelplate', C, normal_from(g * 0.4 + sp * 0.1, 1.5))


def mural(w=2048, h=512):
    """Abstract mosaic panels for the columns under the tracks: original
    shapes in neighbourhood colours (not a copy of any real artwork)."""
    r = np.random.default_rng(31)
    img = Image.new('RGB', (w, h), (232, 225, 210))
    d = ImageDraw.Draw(img)
    pal = [(28, 92, 160), (219, 120, 52), (240, 200, 70), (48, 130, 98), (200, 64, 64), (36, 38, 44), (245, 240, 230)]
    for i in range(160):
        x, y = r.uniform(0, w), r.uniform(0, h)
        s = r.uniform(30, 160)
        c = pal[r.integers(len(pal))]
        k = r.integers(3)
        if k == 0:
            d.ellipse([x - s / 2, y - s / 2, x + s / 2, y + s / 2], fill=c)
        elif k == 1:
            d.rectangle([x, y, x + s, y + s * r.uniform(0.2, 0.6)], fill=c)
        else:
            d.polygon([(x, y), (x + s, y + s * 0.3), (x + s * 0.2, y + s)], fill=c)
    # Tesserae grout: a fine grid.
    a = np.asarray(img).astype(float) / 255
    t = np.arange(w)
    gx = ((t % 12) < 1)[None, :]
    gy = ((np.arange(h) % 12) < 1)[:, None]
    grout = (gx | gy).astype(float)
    a = mix(a, srgb('#9a958a'), grout * 0.8)
    H = 1 - grout
    save('mural', a, normal_from(H * 0.4, 2.0))


def signs(n=2048):
    """Western's sign atlas, laid out like California's (see
    tools/california/textures.py: signs) so the same models map onto it."""
    img = Image.new('RGB', (n, n), (20, 21, 23))
    d = ImageDraw.Draw(img)
    def band(v0, v1, u0=0.0, u1=1.0):
        return (int(u0 * n), int((1 - v1) * n), int(u1 * n), int((1 - v0) * n))
    def font(px, bold=True):
        return ImageFont.truetype(FONT if bold else FONT_R, int(px))
    blue = (0, 161, 222)
    dark = (29, 31, 34)
    white = (246, 246, 244)
    x0, y0, x1, y1 = band(0.75, 1.0)
    h = y1 - y0
    cta = (24, 134, 214)
    end = int((x1 - x0) * 0.1)
    d.rectangle([x0, y0, x1, y1], fill=cta)
    d.rectangle([x0 + end, y0, x1 - end, y1], fill=(72, 75, 79))
    for sx in (x0 + end, x1 - end):
        d.rectangle([sx - 2, y0, sx + 2, y1], fill=(40, 42, 45))
    for bx in range(x0 + end + 40, x1 - end, 180):
        for by in (y0 + 14, y1 - 18):
            d.ellipse([bx - 4, by - 4, bx + 4, by + 4], fill=(110, 113, 117))
    f, fa = font(h * 0.44), font(h * 0.19)
    nw = d.textlength('Western', font=f)
    aw_ = d.textlength('2400W', font=fa)
    gap = int(h * 0.12)
    tx0 = x0 + end + ((x1 - x0 - 2 * end) - (nw + gap + aw_)) / 2
    d.text((tx0, y0 + int(h * 0.2)), 'Western', font=f, fill=(236, 236, 234))
    d.text((tx0 + nw + gap, y0 + int(h * 0.27)), '2400W', font=fa, fill=(236, 236, 234))
    d.text((tx0 + nw + gap, y0 + int(h * 0.52)), '1900N', font=fa, fill=(236, 236, 234))
    x0, y0, x1, y1 = band(0.5, 0.75)
    d.rectangle([x0, y0, x1, y1], fill=dark)
    h = y1 - y0
    d.rectangle([x0, y0, x0 + int(h * 0.22), y1], fill=blue)
    d.text((x0 + int(h * 0.32), y0 + int(h * 0.12)), 'to Loop &', font=font(h * 0.3), fill=white)
    d.text((x0 + int(h * 0.32), y0 + int(h * 0.48)), 'Forest Park', font=font(h * 0.36), fill=white)
    d.text((x1 - int(h * 0.55), y0 + int(h * 0.2)), '→', font=font(h * 0.55), fill=white)
    for v0, v1, txt, arrow in ((0.375, 0.5, 'Exit to Western Av', '→'),
                               (0.25, 0.375, 'Trains  ·  Blue Line', '↑')):
        x0, y0, x1, y1 = band(v0, v1)
        d.rectangle([x0, y0, x1, y1], fill=dark)
        h = y1 - y0
        d.rectangle([x0, y0, x0 + int(h * 0.12), y1], fill=blue)
        d.text((x0 + int(h * 0.35), y0 + int(h * 0.18)), txt, font=font(h * 0.6), fill=white)
        d.text((x1 - int(h * 0.9), y0 + int(h * 0.12)), arrow, font=font(h * 0.66), fill=white)
    x0, y0, x1, y1 = band(0.1875, 0.25)
    d.rectangle([x0, y0, x1, y1], fill=blue)
    h = y1 - y0
    d.text((x0 + 60, y0 + int(h * 0.12)), "to O'Hare   ↑   Blue Line   ↑   to Forest Park", font=font(h * 0.7), fill=white)
    for u0, txt in ((0.0, 'ENTRANCE'), (0.25, 'EXIT')):
        x0, y0, x1, y1 = band(0.125, 0.1875, u0, u0 + 0.25)
        d.rectangle([x0, y0, x1, y1], fill=(214, 192, 146))
        h = y1 - y0
        f = font(h * 0.62)
        tw = d.textlength(txt, font=f)
        d.text((x0 + (x1 - x0 - tw) / 2 + 3, y0 + int(h * 0.17) + 3), txt, font=f, fill=(150, 146, 132))
        d.text((x0 + (x1 - x0 - tw) / 2, y0 + int(h * 0.17)), txt, font=f, fill=(44, 104, 70))
    x0, y0, x1, y1 = band(0.0, 0.125, 0.5, 1.0)
    d.rectangle([x0, y0, x1, y1], fill=dark)
    h = y1 - y0
    d.text((x0 + int(h * 0.15), y0 + int(h * 0.1)), 'Exit', font=font(h * 0.42), fill=white)
    d.text((x0 + int(h * 0.15), y0 + int(h * 0.55)), 'Western Av · Milwaukee Av', font=font(h * 0.24, False), fill=white)
    d.text((x1 - int(h * 0.5), y0 + int(h * 0.15)), '↓', font=font(h * 0.6), fill=white)
    # Spare corner (u 0-0.5, v 0-0.125): a lit 'Blue Line' roundel band.
    x0, y0, x1, y1 = band(0.0, 0.125, 0.0, 0.5)
    d.rectangle([x0, y0, x1, y1], fill=cta)
    h = y1 - y0
    f = font(h * 0.5)
    tw = d.textlength('Blue Line', font=f)
    d.text((x0 + (x1 - x0 - tw) / 2, y0 + h * 0.22), 'Blue Line', font=f, fill=white)
    C = np.array(img) / 255.0
    save('signs', C)


def blade(w=256, h=1536):
    """Vertical blade sign: WESTERN stacked in green on tan, bronze edge."""
    img = Image.new('RGB', (w, h), (234, 229, 214))
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, w - 1, h - 1], outline=(96, 74, 46), width=14)
    d.rectangle([22, 22, w - 23, h - 23], outline=(44, 104, 70), width=6)
    fo = ImageFont.truetype(FONT, 168)
    txt = 'WESTERN'
    step = (h - 120) / len(txt)
    for i, c in enumerate(txt):
        tw = d.textlength(c, font=fo)
        y = 60 + i * step + (step - 190) / 2
        d.text(((w - tw) / 2 + 5, y + 6), c, font=fo, fill=(150, 146, 132))
        d.text(((w - tw) / 2, y), c, font=fo, fill=(44, 104, 70))
    C = np.asarray(img).astype(float) / 255
    save('blade', C)


def flutes(n=512):
    """Fluted terra cotta for the piers: 5 flutes per 0.5 m tile, glazed."""
    x = (np.arange(n) + 0.5) / n
    fl = np.abs(np.sin(x * math.pi * 5)) ** 0.6
    H = np.tile(fl, (n, 1))
    g = fbm(n, 8, 5, seed=261)
    craze = np.exp(-((fbm(n, 128, 2, seed=262) - 0.5) / 0.02) ** 2)
    C = srgb('#e8e1cf') * (0.8 + 0.22 * H[..., None]) * (0.95 + 0.08 * g[..., None])
    C = mix(C, srgb('#bcb5a3'), craze * 0.2)
    save('flutes', C, normal_from(H, 6.0))


def granite(n=512):
    """Polished dark green granite for the plinth."""
    a = fbm(n, 200, 2, seed=271)
    b = fbm(n, 260, 2, seed=272)
    g = fbm(n, 6, 4, seed=273)
    C = srgb('#22302a') * (0.85 + 0.25 * g[..., None])
    C = mix(C, srgb('#0c0f0e'), np.clip((a - 0.62) * 5, 0, 1) * 0.8)
    C = mix(C, srgb('#5e7568'), np.clip((b - 0.7) * 5, 0, 1) * 0.6)
    save('granite', C, normal_from(g * 0.05, 1.0))


def clock(n=512):
    img = Image.new('RGB', (n, n), (238, 232, 216))
    d = ImageDraw.Draw(img)
    c = n / 2
    d.ellipse([4, 4, n - 4, n - 4], outline=(60, 46, 30), width=10)
    for i in range(12):
        a = i / 12 * 2 * math.pi
        r0, r1 = (c * 0.72, c * 0.9) if i % 3 else (c * 0.62, c * 0.9)
        w_ = 10 if i % 3 == 0 else 5
        d.line([c + math.sin(a) * r0, c - math.cos(a) * r0, c + math.sin(a) * r1, c - math.cos(a) * r1], fill=(40, 34, 28), width=w_)
    for frac, length, wid in ((10.1 / 12, 0.5, 14), (38 / 60, 0.78, 8)):
        a = frac * 2 * math.pi
        d.line([c, c, c + math.sin(a) * c * length, c - math.cos(a) * c * length], fill=(30, 26, 22), width=wid)
    d.ellipse([c - 14, c - 14, c + 14, c + 14], fill=(140, 100, 50))
    C = np.asarray(img).astype(float) / 255
    save('clock', C)


ALL = [blade, flutes, granite, clock, deco, decotrim, letters, terrazzo, perforated, steelplate, mural, signs]

if __name__ == '__main__':
    names = sys.argv[1:]
    for fn in ALL:
        if not names or fn.__name__ in names:
            fn()
