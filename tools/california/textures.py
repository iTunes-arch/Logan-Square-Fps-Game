"""Procedural PBR textures for the California station (numpy + Pillow).

  python3 tools/california/textures.py

Writes <name>-c.webp (sRGB colour, alpha where cut out) and <name>-n.webp
(tangent-space normal, OpenGL convention) to src/assets/california/tex.
Every map tiles. Sizes in metres are listed in TILE and mirrored in the
game's material table. Fonts: Liberation Sans (SIL OFL).
"""

import math
import os

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'src', 'assets', 'california', 'tex')
rng = np.random.default_rng(2211)
FONT = '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf'
FONT_R = '/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf'


# ------------------------------------------------------------------ helpers
def noise(n, cells, seed=None):
    """Tileable value noise: random lattice upsampled with cosine weights."""
    r = np.random.default_rng(seed) if seed is not None else rng
    g = r.random((cells, cells))
    t = np.arange(n) * cells / n
    i0 = np.floor(t).astype(int)
    f = t - i0
    f = (1 - np.cos(f * math.pi)) / 2
    i1 = (i0 + 1) % cells
    a = g[i0][:, i0] * (1 - f)[None, :] + g[i0][:, i1] * f[None, :]
    b = g[i1][:, i0] * (1 - f)[None, :] + g[i1][:, i1] * f[None, :]
    return a * (1 - f)[:, None] + b * f[:, None]


def fbm(n, base=4, octaves=5, gain=0.5, seed=None):
    s = np.zeros((n, n))
    amp, tot = 1.0, 0.0
    c = base
    for o in range(octaves):
        if c > n:
            break
        s += amp * noise(n, c, None if seed is None else seed + o)
        tot += amp
        amp *= gain
        c *= 2
    return s / tot


def stretch(a, sx=1, sy=1):
    """Resample a square tile to an anisotropic one, still tiling."""
    n = a.shape[0]
    ys = (np.arange(n) * sy) % n
    xs = (np.arange(n) * sx) % n
    return a[ys][:, xs]


def normal_from(h, strength):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 0.5
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * 0.5
    nx, ny = -dx * strength, dy * strength  # image rows go down: flip y for OpenGL
    nz = np.ones_like(h)
    l = np.sqrt(nx * nx + ny * ny + nz * nz)
    return np.stack([nx / l, ny / l, nz / l], -1)


def save(name, color, normal=None, alpha=None):
    os.makedirs(OUT, exist_ok=True)
    c = np.clip(color, 0, 1)
    if alpha is not None:
        c = np.concatenate([c, np.clip(alpha, 0, 1)[..., None]], -1)
        mode = 'RGBA'
    else:
        mode = 'RGB'
    Image.fromarray((c * 255 + 0.5).astype(np.uint8), mode).save(
        os.path.join(OUT, name + '-c.webp'), quality=88, method=6)
    if normal is not None:
        n = normal * 0.5 + 0.5
        Image.fromarray((np.clip(n, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGB').save(
            os.path.join(OUT, name + '-n.webp'), quality=92, method=6)
    print('wrote', name)


def srgb(hexstr):
    h = hexstr.lstrip('#')
    return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])


def mix(a, b, t):
    t = np.asarray(t)[..., None] if np.ndim(t) else t
    return a * (1 - t) + b * t


# --------------------------------------------------------------- materials
def deck(n=1024):
    """Weathered platform planks running across the platform (along x).
    Tile 2 m: u = x, v = z, so planks are rows of constant v."""
    planks = 13  # 0.154 m pitch over 2 m
    y = (np.arange(n) + 0.5) / n * planks
    row = np.floor(y).astype(int)
    fy = y - row
    gap = np.clip((np.minimum(fy, 1 - fy) - 0.035) / 0.03, 0, 1)
    x = np.arange(n) / n
    tone = rng.uniform(-1, 1, planks)
    butt = rng.uniform(0, 1, planks)
    H = np.zeros((n, n))
    C = np.zeros((n, n, 3))
    grain = stretch(fbm(n, 4, 6, 0.55, seed=11), 1, 9)
    streak = stretch(fbm(n, 8, 4, 0.6, seed=12), 1, 4)
    stain = fbm(n, 3, 5, 0.6, seed=13)
    for r in range(planks):
        m = row == r
        g = np.roll(grain, r * 37, 1)[m]
        base = mix(srgb('#7a6550'), srgb('#4a3d33'), 0.5 + 0.35 * tone[r])
        col = base[None, :] * (0.78 + 0.35 * g[..., None])
        # Silvered, sun-bleached wear in the middle of each plank.
        col = mix(col, srgb('#8f8577'), np.clip(streak[m] * 1.3 - 0.45, 0, 0.55))
        C[m] = col
        H[m] = 0.6 + 0.25 * g
        # Butt joints every few metres with nail heads.
        bx = (x - butt[r]) % 1.0
        joint = np.clip((np.abs(bx - 0.5) - 0.497) / 0.002, 0, 1)
    C *= (0.45 + 0.55 * gap)[:, None, None]
    H *= gap[:, None]
    C *= (0.82 + 0.3 * stain)[..., None]
    # Dark drip stains and gum spots.
    spots = (fbm(n, 32, 3, 0.5, seed=14) > 0.78).astype(float)
    C *= (1 - 0.35 * spots)[..., None]
    save('deck', C, normal_from(H, 6.0))


def tactile(n=512):
    """Blue tactile tile with truncated domes; tile 0.6 m (10 x 10 domes)."""
    k = 10
    t = (np.arange(n) + 0.5) / n * k
    f = t - np.floor(t)
    dx, dy = np.meshgrid(f - 0.5, f - 0.5)
    r = np.sqrt(dx * dx + dy * dy)
    dome = np.clip((0.23 - r) / 0.06, 0, 1) ** 0.6
    seams = np.minimum(np.abs(np.arange(n) / n * 2 % 1 - 0.5), 1)  # tile seams every 0.3 m
    s = np.clip((0.5 - np.abs((np.arange(n) / n * 2) % 1 - 0.5)) / 0.004, 0, 1)
    seam = np.minimum(s[None, :], s[:, None])
    g = fbm(n, 8, 4, seed=21)
    C = srgb('#1f5fc0')[None, None, :] * (0.85 + 0.25 * g[..., None])
    C = mix(C, srgb('#9aa3ad'), np.clip(fbm(n, 6, 5, seed=22) * 1.6 - 1.05, 0, 0.5))  # scuffs
    C *= (0.92 + 0.08 * dome)[..., None]
    C *= (0.6 + 0.4 * seam)[..., None]
    save('tactile', C, normal_from(dome * 1.0 + 0.2 * seam, 9.0))


def paint(n=1024):
    """Grey-scale paint wear, multiplied by each steel colour. Tile 2 m.
    Includes vertical rust weeps, dirt in the low parts and small chips."""
    g = fbm(n, 4, 6, 0.55, seed=31)
    weeps = stretch(fbm(n, 16, 4, 0.5, seed=32), 1, 1)
    weeps = np.clip(stretch(fbm(n, 24, 3, 0.5, seed=33), 1, 1) ** 3 * 2.2 - 0.25, 0, 1)
    weeps = np.repeat(weeps[::8], 8, 0)  # stretch vertically
    chips = (fbm(n, 64, 3, 0.6, seed=34) > 0.8).astype(float)
    chips = np.array(Image.fromarray((chips * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.8))) / 255
    peel = fbm(n, 64, 2, seed=35)
    C = np.ones((n, n, 3)) * (0.86 + 0.16 * g[..., None])
    C = mix(C, srgb('#5e3a22') / 0.75, weeps * 0.3)
    C = mix(C, srgb('#2c2a28') / 0.75, chips * 0.4)
    H = 0.3 * g + 0.4 * (1 - chips) + 0.05 * peel
    save('paint', C, normal_from(H, 2.5))


def brick(n=1024):
    """Rusticated red pressed brick, thin joints; tile 1 m x 1 m.
    14 courses, 5 bricks a course, running bond."""
    courses, per = 14, 5
    y = (np.arange(n) + 0.5) / n * courses
    x = (np.arange(n) + 0.5) / n * per
    X, Y = np.meshgrid(x, y)
    row = np.floor(Y).astype(int)
    Xs = X + 0.5 * (row % 2)
    col = np.floor(Xs).astype(int) % per
    fx, fy = Xs - np.floor(Xs), Y - row
    jx = np.minimum(fx, 1 - fx) * 0.2  # metres from vertical joint
    jy = np.minimum(fy, 1 - fy) * (1 / courses)
    joint = np.clip((np.minimum(jx, jy) - 0.003) / 0.0025, 0, 1)
    ids = (row * 7 + col * 13) % 97
    tone = rng.uniform(-1, 1, 97)[ids]
    dark = rng.uniform(0, 1, 97)[ids] < 0.12
    g = fbm(n, 16, 5, 0.55, seed=41)
    speck = fbm(n, 128, 2, seed=42)
    face = mix(srgb('#8a3a24'), srgb('#5e2616'), 0.5 + 0.4 * tone)
    face = np.where(dark[..., None], face * 0.72, face)
    C = face * (0.86 + 0.2 * g[..., None] + 0.08 * speck[..., None])
    mortar = srgb('#b7a894') * (0.85 + 0.2 * g[..., None])
    C = mix(mortar, C, joint)
    # Soot near the top of each tile fades out: keeps repetition less obvious.
    C *= (0.92 + 0.12 * fbm(n, 2, 3, seed=43))[..., None]
    rough = 0.6 + 0.4 * np.clip((np.minimum(fx, 1 - fx) * 6), 0, 1) * np.clip(np.minimum(fy, 1 - fy) * 6, 0, 1)
    H = joint * (0.7 + 0.15 * g + 0.15 * rough)
    save('brick', C, normal_from(H, 7.0))


def stone(n=512):
    g = fbm(n, 8, 6, 0.55, seed=51)
    s = fbm(n, 96, 2, seed=52)
    C = srgb('#c9bda5') * (0.85 + 0.15 * g[..., None] + 0.06 * s[..., None])
    save('stone', C, normal_from(0.5 * g + 0.2 * s, 2.0))


def terracotta(n=512):
    """Fluted terracotta band with a lattice frieze in the middle of the
    tile. Tile 0.8 m."""
    t = np.arange(n) / n
    X, Y = np.meshgrid(t, t)
    lat = np.abs(((X * 8 + Y * 4) % 1) - 0.5) < 0.12
    lat |= np.abs(((X * 8 - Y * 4) % 1) - 0.5) < 0.12
    band = (Y > 0.3) & (Y < 0.7)
    fl = 0.5 + 0.5 * np.cos(Y * 2 * math.pi * 5)
    H = np.where(band, lat * 0.8, 0.3 * fl)
    g = fbm(n, 8, 5, seed=61)
    C = srgb('#b5643c') * (0.82 + 0.2 * g[..., None]) * (0.85 + 0.15 * H[..., None])
    save('terracotta', C, normal_from(H, 4.0))


def concrete(n=1024, name='concrete', joints=3.0, tile=3.0):
    g = fbm(n, 4, 7, 0.55, seed=71)
    broom = stretch(fbm(n, 64, 2, seed=72), 1, 1)
    broom = broom[(np.arange(n) // 6) * 6]
    t = np.arange(n) / n * tile
    jl = np.clip((np.abs((t % joints) - joints / 2) - (joints / 2 - 0.012)) / 0.006, 0, 1)
    joint = np.maximum(jl[None, :], jl[:, None])
    stains = np.clip(fbm(n, 3, 5, 0.6, seed=73) * 1.8 - 0.9, 0, 1)
    gum = (fbm(n, 96, 2, seed=74) > 0.82).astype(float)
    C = srgb('#a7a39b') * (0.8 + 0.25 * g[..., None] + 0.05 * broom[..., None])
    C *= (1 - 0.35 * stains)[..., None]
    C *= (1 - 0.45 * joint)[..., None]
    C *= (1 - 0.25 * gum)[..., None]
    H = 0.3 * g + 0.08 * broom - 0.6 * joint
    save(name, C, normal_from(H, 3.0))


def tile(n=1024):
    """Polished grey granite floor (2014 rehab), 0.6 m squares with tight
    joints; tile 1.2 m."""
    k = 2
    t = (np.arange(n) + 0.5) / n * k
    f = t - np.floor(t)
    e = np.minimum(f, 1 - f) * 0.6
    gr = np.clip((np.minimum(e[None, :], e[:, None]) - 0.0012) / 0.0012, 0, 1)
    idx = (np.floor(t)[None, :] * 3 + np.floor(t)[:, None] * 7).astype(int) % 16
    tone = rng.uniform(-1, 1, 16)[idx]
    # Speckle: dark biotite flecks, pale feldspar and a few rose grains.
    a = fbm(n, 256, 2, seed=82)
    b = fbm(n, 320, 2, seed=83)
    c = fbm(n, 200, 2, seed=84)
    base = mix(srgb('#a7a39c'), srgb('#8f8b85'), 0.5 + 0.35 * tone)
    C = base * (0.92 + 0.1 * fbm(n, 8, 4, seed=85)[..., None])
    C = mix(C, srgb('#2b2a2a'), np.clip((a - 0.68) * 5, 0, 1) * 0.8)
    C = mix(C, srgb('#d8d4cc'), np.clip((b - 0.7) * 5, 0, 1) * 0.7)
    C = mix(C, srgb('#a47e74'), np.clip((c - 0.72) * 5, 0, 1) * 0.5)
    C = mix(srgb('#4a4744'), C, gr)
    save('tile', C, normal_from(gr * 0.4, 3.0))


def plaster(n=512):
    g = fbm(n, 4, 6, 0.6, seed=91)
    C = srgb('#e6dccb') * (0.92 + 0.1 * g[..., None])
    save('plaster', C, normal_from(g, 1.0))


def wood(n=512):
    """Dark varnished wainscot: vertical boards with grain. Tile 1 m."""
    boards = 8
    x = (np.arange(n) + 0.5) / n * boards
    f = x - np.floor(x)
    groove = np.clip((np.minimum(f, 1 - f) - 0.02) / 0.02, 0, 1)
    grain = stretch(fbm(n, 6, 6, 0.6, seed=101).T, 7, 1)
    C = srgb('#4a2716') * (0.65 + 0.55 * grain[..., None])
    C *= (0.5 + 0.5 * groove)[None, :, None]
    save('wood', C, normal_from(np.tile(groove, (n, 1)) * 0.5 + 0.1 * grain, 5.0))


def ties(n=512):
    """Creosoted ties: dark, split grain along x. Tile 1 m."""
    grain = stretch(fbm(n, 6, 6, 0.6, seed=111), 1, 10)
    cracks = (stretch(fbm(n, 24, 3, seed=112), 1, 8) > 0.72).astype(float)
    C = srgb('#3a3029') * (0.6 + 0.6 * grain[..., None]) * (1 - 0.5 * cracks[..., None])
    C = mix(C, srgb('#6d5e4f'), np.clip(fbm(n, 4, 4, seed=113) * 1.5 - 0.8, 0, 0.4))
    save('ties', C, normal_from(grain * 0.4 - cracks * 0.6, 4.0))


def standing_seam(n=512):
    """White standing-seam roof; seams every 0.45 m along v. Tile 1.8 m."""
    k = 4
    t = (np.arange(n) + 0.5) / n * k
    f = t - np.floor(t)
    seam = np.exp(-((np.minimum(f, 1 - f)) / 0.012) ** 2)
    g = fbm(n, 4, 5, seed=121)
    dirt = np.clip(fbm(n, 6, 5, seed=122) * 1.7 - 0.85, 0, 1)
    C = np.ones((n, n, 3)) * srgb('#e4e6e3') * (0.92 + 0.08 * g[..., None])
    C *= (1 - 0.25 * dirt)[..., None]
    H = np.tile(seam[:, None], (1, n))
    save('seam', C, normal_from(H, 6.0))


def corrugated(n=512):
    """Corrugated sheet, ribs along v (vertical in the texture). Tile 0.6 m."""
    ribs = 8
    x = np.arange(n) / n * ribs * 2 * math.pi
    h = 0.5 + 0.5 * np.sin(x)
    g = fbm(n, 4, 5, seed=131)
    C = srgb('#cfd3d4') * (0.85 + 0.15 * g[..., None]) * (0.9 + 0.1 * h[None, :, None])
    save('corrugated', C, normal_from(np.tile(h, (n, 1)), 6.0))


def brushed(n=512, name='brushed', tint='#c5c8cb'):
    s = np.repeat(rng.random((n, 1)), n, 1)
    s = np.array(Image.fromarray((s * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2))) / 255
    g = fbm(n, 8, 4, seed=141)
    C = srgb(tint) * (0.88 + 0.1 * s[..., None] + 0.06 * g[..., None])
    save(name, C, normal_from(s * 0.3, 2.0))


def grime(n=512):
    """Generic grime to break up flat colours (black paint, signs posts)."""
    g = fbm(n, 4, 6, 0.6, seed=151)
    sp = (fbm(n, 64, 2, seed=152) > 0.8).astype(float)
    C = np.ones((n, n, 3)) * (0.82 + 0.25 * g[..., None]) * (1 - 0.2 * sp[..., None])
    save('grime', C, normal_from(g * 0.5 + sp * 0.2, 2.0))


def bench_wood(n=512):
    grain = stretch(fbm(n, 6, 6, 0.6, seed=161), 1, 9)
    C = srgb('#8a5a33') * (0.7 + 0.5 * grain[..., None])
    save('benchwood', C, normal_from(grain * 0.3, 3.0))


# ------------------------------------------------------------ cut-out metal
def ironwork(w=1024, h=664):
    """White cast-iron railing panel, one repeat per 1.22 m x 0.79 m:
    a row of half-circle arches over twisted X straps around a stylised
    diamond, framed by flat bars."""
    S = 2
    img = Image.new('L', (w * S, h * S), 0)
    d = ImageDraw.Draw(img)
    W, H = w * S, h * S
    bar = int(0.018 / 1.22 * W)
    # Frame rails.
    for y in (0, int(0.2 * H), H - bar):
        d.rectangle([0, y, W, y + bar], fill=255)
    for x in (0, W // 2 - bar // 2, W - bar):
        d.rectangle([x, 0, x + bar, H], fill=255)
    # Arches along the top band.
    n = 6
    aw = W / n
    for i in range(n):
        cx = (i + 0.5) * aw
        r = aw / 2 - bar * 0.5
        d.arc([cx - r, 0.2 * H - r, cx + r, 0.2 * H + r], 180, 360, fill=255, width=bar)
    # X straps and diamonds in each half.
    for k in range(2):
        x0, x1 = k * W / 2 + bar, (k + 1) * W / 2 - bar
        y0, y1 = 0.2 * H + bar, H - bar
        cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
        d.line([x0, y0, x1, y1], fill=255, width=int(bar * 0.8))
        d.line([x0, y1, x1, y0], fill=255, width=int(bar * 0.8))
        rx, ry = (x1 - x0) * 0.22, (y1 - y0) * 0.3
        d.polygon([(cx, cy - ry), (cx + rx, cy), (cx, cy + ry), (cx - rx, cy)], outline=255, width=bar)
        rx2, ry2 = rx * 0.4, ry * 0.4
        d.polygon([(cx, cy - ry2), (cx + rx2, cy), (cx, cy + ry2), (cx - rx2, cy)], fill=255)
        # Twisted strap rosettes on the X.
        for t in (0.25, 0.75):
            for (a, b) in (((x0, y0), (x1, y1)), ((x0, y1), (x1, y0))):
                px, py = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t
                d.ellipse([px - bar * 1.3, py - bar * 1.3, px + bar * 1.3, py + bar * 1.3], fill=255)
    img = img.resize((w, h), Image.LANCZOS)
    a = np.array(img) / 255.0
    hgt = np.array(img.filter(ImageFilter.GaussianBlur(3))) / 255.0
    g = fbm(max(w, h), 8, 4, seed=171)[:h, :w]
    C = np.ones((h, w, 3)) * srgb('#ecece8') * (0.85 + 0.15 * g[..., None])
    save('ironwork', C, normal_from(hgt, 5.0), alpha=a)


def fence(n=512):
    """Black iron fence: pickets every 0.125 m, rails near top and bottom.
    Tile 1 m."""
    img = Image.new('L', (n * 2, n * 2), 0)
    d = ImageDraw.Draw(img)
    N = n * 2
    for i in range(8):
        x = (i + 0.5) * N / 8
        d.rectangle([x - N * 0.009, 0, x + N * 0.009, N], fill=255)
    for y in (0.06, 0.92):
        d.rectangle([0, N * (1 - y) - N * 0.015, N, N * (1 - y) + N * 0.015], fill=255)
    img = img.resize((n, n), Image.LANCZOS)
    a = np.array(img) / 255
    g = fbm(n, 8, 4, seed=181)
    C = np.ones((n, n, 3)) * srgb('#1b1c1d') * (0.8 + 0.4 * g[..., None])
    save('fence', C, normal_from(np.array(img.filter(ImageFilter.GaussianBlur(2))) / 255, 4.0), alpha=a)


def lattice(n=512):
    """Latticed bracket plate: diamond lattice with a solid border band.
    Tile 0.4 m."""
    t = np.arange(n) / n
    X, Y = np.meshgrid(t, t)
    l1 = np.abs(((X + Y) * 3 % 1) - 0.5)
    l2 = np.abs(((X - Y) * 3 % 1) - 0.5)
    a = ((l1 > 0.36) | (l2 > 0.36)).astype(float)
    h = np.maximum(np.clip((l1 - 0.33) / 0.1, 0, 1), np.clip((l2 - 0.33) / 0.1, 0, 1))
    C = np.ones((n, n, 3)) * srgb('#e9e9e5')
    save('lattice', C, normal_from(h, 3.0), alpha=a)


# -------------------------------------------------------------------- signs
def signs(n=2048):
    """Sign atlas. Bands (v measured from the bottom of the texture):
    0.75-1.0 platform name sign; 0.5-0.75 hanging sign A; 0.375-0.5 gate
    sign (paid side); 0.25-0.375 gate sign (street side); 0.1875-0.25 stair
    riser; 0.125-0.1875 terra-cotta ENTRANCE (u 0-0.25) / EXIT (0.25-0.5);
    0-0.125 u 0.5-1 hanging sign B."""
    img = Image.new('RGB', (n, n), (20, 21, 23))
    d = ImageDraw.Draw(img)
    def band(v0, v1, u0=0.0, u1=1.0):
        return (int(u0 * n), int((1 - v1) * n), int(u1 * n), int((1 - v0) * n))
    def font(px, bold=True):
        return ImageFont.truetype(FONT if bold else FONT_R, int(px))
    blue = (0, 161, 222)
    dark = (29, 31, 34)
    white = (246, 246, 244)
    # Platform name sign, after the 2014 California signs: a blue name panel
    # with a white rounded-square train symbol, over a white band naming the
    # line (reference: CTA station header photo, transitchicago.com).
    x0, y0, x1, y1 = band(0.75, 1.0)
    h = y1 - y0
    cta = (25, 128, 205)
    split = y0 + int(h * 0.64)
    d.rectangle([x0, y0, x1, split], fill=cta)
    d.rectangle([x0, split, x1, y1], fill=white)
    d.rectangle([x0, split - 3, x1, split + 3], fill=(14, 80, 140))
    s_ = int(h * 0.42)
    sx, sy = x0 + 34, y0 + int(h * 0.11)
    d.rounded_rectangle([sx, sy, sx + s_, sy + s_], radius=int(s_ * 0.16), fill=white)
    # Generic train glyph (not the agency mark): body, windows, wheels.
    bx0, by0 = sx + s_ * 0.18, sy + s_ * 0.2
    d.rounded_rectangle([bx0, by0, sx + s_ * 0.82, sy + s_ * 0.72], radius=int(s_ * 0.08), fill=cta)
    d.rectangle([bx0 + s_ * 0.08, by0 + s_ * 0.08, sx + s_ * 0.74, by0 + s_ * 0.24], fill=white)
    for wx in (0.32, 0.68):
        d.ellipse([sx + s_ * wx - s_ * 0.07, sy + s_ * 0.72, sx + s_ * wx + s_ * 0.07, sy + s_ * 0.86], fill=cta)
    d.text((sx + s_ + 36, y0 + int(h * 0.06)), 'California', font=font(h * 0.46), fill=white)
    f_small = font((y1 - split) * 0.62)
    d.text((sx + s_ + 40, split + int((y1 - split) * 0.12)), 'cta', font=f_small, fill=(30, 30, 32))
    tw = d.textlength('cta ', font=f_small)
    d.text((sx + s_ + 40 + tw, split + int((y1 - split) * 0.12)), 'Blue Line', font=font((y1 - split) * 0.62, False), fill=(30, 30, 32))
    # Hanging sign A: destination.
    x0, y0, x1, y1 = band(0.5, 0.75)
    d.rectangle([x0, y0, x1, y1], fill=dark)
    h = y1 - y0
    d.rectangle([x0, y0, x0 + int(h * 0.22), y1], fill=blue)
    d.text((x0 + int(h * 0.32), y0 + int(h * 0.12)), 'to Logan Square &', font=font(h * 0.3), fill=white)
    d.text((x0 + int(h * 0.32), y0 + int(h * 0.48)), "O'Hare", font=font(h * 0.36), fill=white)
    d.text((x1 - int(h * 0.55), y0 + int(h * 0.2)), '→', font=font(h * 0.55), fill=white)
    # Gate signs.
    for v0, v1, txt, arrow in ((0.375, 0.5, 'Exit to California Av', '→'),
                               (0.25, 0.375, 'Trains  ·  Blue Line', '↑')):
        x0, y0, x1, y1 = band(v0, v1)
        d.rectangle([x0, y0, x1, y1], fill=dark)
        h = y1 - y0
        d.rectangle([x0, y0, x0 + int(h * 0.12), y1], fill=blue)
        d.text((x0 + int(h * 0.35), y0 + int(h * 0.18)), txt, font=font(h * 0.6), fill=white)
        d.text((x1 - int(h * 0.9), y0 + int(h * 0.12)), arrow, font=font(h * 0.66), fill=white)
    # Stair riser.
    x0, y0, x1, y1 = band(0.1875, 0.25)
    d.rectangle([x0, y0, x1, y1], fill=blue)
    h = y1 - y0
    d.text((x0 + 60, y0 + int(h * 0.12)), "to O'Hare   ↑   Blue Line   ↑   to Logan Square", font=font(h * 0.7), fill=white)
    # Terra-cotta lettering.
    for u0, txt in ((0.0, 'ENTRANCE'), (0.25, 'EXIT')):
        x0, y0, x1, y1 = band(0.125, 0.1875, u0, u0 + 0.25)
        d.rectangle([x0, y0, x1, y1], fill=(170, 96, 60))
        h = y1 - y0
        f = font(h * 0.62)
        tw = d.textlength(txt, font=f)
        d.text((x0 + (x1 - x0 - tw) / 2 + 3, y0 + int(h * 0.17) + 3), txt, font=f, fill=(120, 60, 34))
        d.text((x0 + (x1 - x0 - tw) / 2, y0 + int(h * 0.17)), txt, font=f, fill=(214, 150, 110))
    # Hanging sign B: exit.
    x0, y0, x1, y1 = band(0.0, 0.125, 0.5, 1.0)
    d.rectangle([x0, y0, x1, y1], fill=dark)
    h = y1 - y0
    d.text((x0 + int(h * 0.15), y0 + int(h * 0.1)), 'Exit', font=font(h * 0.42), fill=white)
    d.text((x0 + int(h * 0.15), y0 + int(h * 0.55)), 'California Av', font=font(h * 0.26, False), fill=white)
    d.text((x1 - int(h * 0.5), y0 + int(h * 0.15)), '↓', font=font(h * 0.6), fill=white)
    C = np.array(img) / 255.0
    save('signs', C)


ALL = [deck, tactile, paint, brick, stone, terracotta, concrete, tile, plaster, wood, ties,
       standing_seam, corrugated, brushed, grime, bench_wood, ironwork, fence, lattice, signs]

if __name__ == '__main__':
    for f in ALL:
        f()
    brushed(512, 'galv', '#a9afb2')
