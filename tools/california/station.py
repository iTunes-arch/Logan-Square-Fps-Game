"""California (Blue Line) station core: viaduct, tracks, platforms, canopy,
stairs and the 1895 station house, in game coordinates.

Layout follows the City of Chicago footprints in tools/data (shifted so the
viaduct centre line is x = 0) and the Chicago-L.org description: two side
platforms on a steel viaduct, timber decks, short central canopies, white
cast-iron railings, shepherd's-crook lamps and a red brick station house on
California Avenue with stairs rising behind it.
"""

import math
import os

HERE = os.path.dirname(os.path.abspath(__file__))
from mathutils import Matrix, Vector as V

DECK = 6.6       # platform walking surface
TIE = 5.25       # top of track girders, bottom of ties
RAIL = 5.55      # top of rail
TRACK = 1.9      # track centres at +-TRACK
EDGE = 3.7       # platform edge |x|
OUTER = 7.4      # platform outer edge |x|
PLAT = (-88.0, 36.0)   # platform z range
CANOPY = (1.0, 26.4)       # the old hipped shelters (no longer built)
# One long canopy in Western's style over both platforms and the tracks:
# curved white ribs on forked columns, a perforated soffit and a skylight.
WIDE_CANOPY = (-37.0, 30.0)
ORIGINAL = (-14.0, 36.0)  # the 1895 platform; the rest is the 1931 extension
SPAN = (-160.0, 170.0)  # modelled viaduct z range
BRIDGE = (34.0, 70.0)   # through-girder span over California Ave
STAIR_X = (-9.4, -7.4)  # NE stair (player side), mirrored for SW
STAIR_TOP = -0.2
STAIR_FOOT = -14.3
GATE = (12.4, 0.0, 14.5)

# The station house, from the city footprint (2209-2211 N California).
HOUSE = [(24.0, 17.1), (10.1, 28.9), (7.5, 28.6), (7.9, 9.1), (14.6, 8.1), (15.8, 8.0)]
HOUSE_H = 5.0


def bents():
    zs = []
    z = 34.0
    while z > SPAN[0]:
        zs.append(z)
        z -= 12.0
    z = 70.0
    while z < SPAN[1]:
        zs.append(z)
        z += 12.0
    return sorted(zs)


def stair_y(z):
    """Height of the NE stair at z (flight, landing, flight)."""
    if z >= -2.2:
        return DECK
    if z >= -7.5:
        return DECK - (-2.2 - z) * 3.3 / 5.3
    if z >= -9.0:
        return 3.3
    if z >= STAIR_FOOT:
        return 3.3 - (-9.0 - z) * 3.3 / 5.3
    return 0.0


def rot_y(a):
    return Matrix.Rotation(a, 3, 'Y')


def build(k):
    k.atlas = 'core'
    viaduct(k)
    track(k)
    for side in (-1, 1):
        platform(k, side)
        stair(k, side)
    wide_canopy(k)
    house(k)
    ground(k)


# ----------------------------------------------------------------- viaduct
def near(z):
    return -50.0 < z < 75.0


def column(k, x, z, top, heavy=False):
    """Riveted lattice column: two channels joined by zig-zag lacing."""
    w = 0.52 if heavy else 0.44
    d = 0.36
    k.box('concrete', (x - 0.55, -0.05, z - 0.55), (x + 0.55, 0.42, z + 0.55))
    k.box('steel', (x - 0.36, 0.42, z - 0.36), (x + 0.36, 0.47, z + 0.36))
    for s in (-1, 1):
        zc = z + s * (w / 2 - 0.05)
        k.box('steel', (x - d / 2, 0.47, zc - 0.05), (x + d / 2, top, zc + 0.05))
        k.box('steel', (x - d / 2, 0.47, zc - 0.05 * s - 0.004), (x - d / 2 + 0.07, top, zc - 0.05 * s + 0.004))
        k.box('steel', (x + d / 2 - 0.07, 0.47, zc - 0.05 * s - 0.004), (x + d / 2, top, zc - 0.05 * s + 0.004))
    pitch = 0.42 if near(z) else 1.3
    y = 0.9
    flip = 1
    while y + pitch < top - 0.5:
        for s in (-1, 1):
            xf = x + s * (d / 2 + 0.006)
            k.beam('steel', (xf, y, z - flip * (w / 2 - 0.1)), (xf, y + pitch, z + flip * (w / 2 - 0.1)), 0.012, 0.065, (1, 0, 0))
        flip = -flip
        y += pitch
    for yy in (0.7, top - 0.35):
        for s in (-1, 1):
            k.box('steel', (x + s * (d / 2) - 0.006, yy - 0.12, z - w / 2 + 0.04), (x + s * (d / 2) + 0.006, yy + 0.12, z + w / 2 - 0.04))


def knee(k, x, z, y0, y1, reach, s):
    """Arched knee brace plate between column (at x) and the cap above."""
    pts = [(0, y0), (0, y1), (s * reach, y1)]
    n = 10
    for i in range(1, n):
        t = i / n * math.pi / 2
        pts.append((s * reach * (1 - math.sin(t)) * 0.999, y1 - (y1 - y0) * (1 - math.cos(t)) * 0.999 + 0.0))
    pts = [(pts[0][0], pts[0][1])] + pts[1:3] + pts[3:]
    # Plate: outline goes up the column, out under the cap, back along the arch.
    poly = [(a, b) for a, b in pts]
    if s < 0:
        poly = poly[::-1]
    k.plate('steel', (x, 0, z - 0.006), V((1, 0, 0)), V((0, 1, 0)), poly, 0.012)
    k.plate('steel', (x, 0, z + 0.006), V((1, 0, 0)), V((0, 1, 0)), poly, -0.012)
    # Flange along the arch.
    arc = [(x + s * reach * (1 - math.sin(i / 12 * math.pi / 2)), y1 - (y1 - y0) * (1 - math.cos(i / 12 * math.pi / 2))) for i in range(13)]
    for (a0, b0), (a1, b1) in zip(arc, arc[1:]):
        k.beam('steel', (a0, b0, z), (a1, b1, z), 0.2, 0.014, (0, 0, 1))


def viaduct(k):
    cap0, cap1 = 4.25, TIE - 0.02
    for z in bents():
        heavy = abs(z - BRIDGE[0]) < 1 or abs(z - BRIDGE[1]) < 1
        top = cap0
        for x in (-5.6, 5.6):
            column(k, x, z, top, heavy)
            for s in (-1, 1):
                knee(k, x + s * 0.2, z, top - 1.25, top, 1.35, s)
        # Built-up bent cap: web, flanges and stiffeners.
        k.box('steel', (-8.1, cap0, z - 0.012), (8.1, cap1, z + 0.012))
        for y in (cap0, cap1 - 0.03):
            k.box('steel', (-8.1, y, z - 0.19), (8.1, y + 0.03, z + 0.19))
        for x in ([i * 1.2 - 7.8 for i in range(14)] if near(z) else (-7.8, -5.6, 5.6, 7.8)):
            for s in (-1, 1):
                k.box('steel', (x - 0.05, cap0 + 0.03, z + s * 0.012), (x + 0.05, cap1 - 0.03, z + s * 0.09))
    # Longitudinal plate girders under each rail pair, spanning bent to bent.
    zs = bents()
    for a, b in zip(zs, zs[1:]):
        bridge = a >= BRIDGE[0] - 1 and b <= BRIDGE[1] + 1
        for t in (-TRACK, TRACK):
            for g in (-0.75, 0.75):
                x = t + g
                if bridge:
                    continue
                girder(k, x, a + 0.2, b - 0.2, TIE - 1.25, TIE)
        if bridge:
            through_span(k, a, b)
        # Lateral struts between girders at mid-span.
        for t in (-TRACK, TRACK):
            if bridge:
                break
            m = (a + b) / 2
            for zz in (m - 3, m + 3):
                k.beam('steel', (t - 0.75, TIE - 1.15, zz), (t + 0.75, TIE - 0.15, zz), 0.07, 0.012, (0, 0, 1))
                k.beam('steel', (t - 0.75, TIE - 0.15, zz), (t + 0.75, TIE - 1.15, zz), 0.07, 0.012, (0, 0, 1))
        # Platform girders under each side platform.
        for s in (-1, 1):
            if a >= PLAT[0] - 12 and b <= PLAT[1] + 1:
                for x in (EDGE + 0.35, OUTER - 0.25):
                    girder(k, s * x, a + 0.2, b - 0.2, TIE - 0.55, DECK - 0.36, small=True)


def girder(k, x, z0, z1, y0, y1, small=False):
    fl = 0.26 if small else 0.36
    k.box('steel', (x - 0.012, y0 + 0.03, z0), (x + 0.012, y1 - 0.03, z1))
    for y in (y0, y1 - 0.03):
        k.box('steel', (x - fl / 2, y, z0), (x + fl / 2, y + 0.03, z1))
    n = max(1, int((z1 - z0) / (1.5 if near((z0 + z1) / 2) else 6.0)))
    for i in range(n + 1):
        z = z0 + (z1 - z0) * i / n
        for s in (-1, 1):
            k.box('steel', (x + s * 0.012, y0 + 0.03, z - 0.045), (x + s * (fl / 2 - 0.02), y1 - 0.03, z - 0.033))


def through_span(k, a, b):
    """Deep plate girders beside the tracks over California Avenue."""
    for x in (-3.25, 3.25):
        y0, y1 = 4.45, 6.95
        k.box('steel', (x - 0.015, y0, a + 0.2), (x + 0.015, y1, b - 0.2))
        for y in (y0, y1 - 0.035):
            k.box('steel', (x - 0.24, y, a + 0.2), (x + 0.24, y + 0.035, b - 0.2))
        n = int((b - a) / 1.8)
        for i in range(n + 1):
            z = a + 0.4 + (b - a - 0.8) * i / n
            for s in (-1, 1):
                k.box('steel', (x + s * 0.015, y0 + 0.035, z - 0.06), (x + s * 0.17, y1 - 0.035, z + 0.06))
        # End stiffener plates and a cap rail.
        for z in (a + 0.3, b - 0.3):
            k.box('steel', (x - 0.25, y0, z - 0.2), (x + 0.25, y1 + 0.05, z + 0.2))
    # Floor beams and stringers carrying the ties.
    z = a + 1.2
    while z < b - 0.6:
        k.box('steel', (-3.24, 4.55, z - 0.12), (3.24, TIE - 0.25, z + 0.12))
        z += 2.4
    for t in (-TRACK, TRACK):
        for g in (-0.75, 0.75):
            girder(k, t + g, a + 0.2, b - 0.2, TIE - 0.75, TIE, small=True)


# -------------------------------------------------------------------- track
def track(k):
    z0, z1 = SPAN
    tie_l = 2.7
    z = z0
    while z < z1:
        for t in (-TRACK, TRACK):
            k.box('ties', (t - tie_l / 2, TIE, z - 0.11), (t + tie_l / 2, TIE + 0.18, z + 0.11))
        z += 0.52
    # Rails in 24 m lengths with a simple head-web-foot profile.
    seg = 24.0
    z = z0
    while z < z1:
        e = min(z + seg, z1)
        for t in (-TRACK, TRACK):
            for g in (-0.7175, 0.7175):
                x = t + g
                k.box('rail', (x - 0.07, TIE + 0.18, z), (x + 0.07, TIE + 0.2, e), skip=('bottom',))
                k.box('rail', (x - 0.009, TIE + 0.2, z), (x + 0.009, RAIL - 0.04, e), skip=('bottom', 'top'))
                k.box('railhead', (x - 0.035, RAIL - 0.04, z), (x + 0.035, RAIL, e), skip=('bottom',))
            # Third rail on insulators between the tracks, under a cover board.
            s = 1 if t < 0 else -1
            x = t + s * 1.08
            k.box('rail', (x - 0.04, TIE + 0.26, z), (x + 0.04, TIE + 0.36, e))
            k.box('cover', (x - 0.17, TIE + 0.46, z), (x + 0.17, TIE + 0.49, e))
        z = e
    z = z0
    while z < z1:
        for t in (-TRACK, TRACK):
            s = 1 if t < 0 else -1
            x = t + s * 1.08
            k.box('insulator', (x - 0.06, TIE + 0.18, z - 0.06), (x + 0.06, TIE + 0.26, z + 0.06))
            k.box('cover', (x - 0.01, TIE + 0.26, z - 0.02), (x + s * 0.18, TIE + 0.46, z + 0.02))
        z += 3.12
    # Open-deck bridge track: an inner guard rail inside each running rail
    # and a timber guard along each end of the ties, bolted down.
    for t in (-TRACK, TRACK):
        for g in (-0.47, 0.47):
            x = t + g
            k.box('rail', (x - 0.05, TIE + 0.18, z0), (x + 0.05, TIE + 0.2, z1), skip=('bottom',))
            k.box('rail', (x - 0.008, TIE + 0.2, z0), (x + 0.008, RAIL - 0.07, z1), skip=('bottom',))
            k.box('railhead', (x - 0.03, RAIL - 0.07, z0), (x + 0.03, RAIL - 0.04, z1), skip=('bottom',))
        # (Only on the outer ends: the third rail runs on the inner ones.)
        for g in (1.27 if t > 0 else -1.27,):
            x = t + g
            k.box('timber', (x - 0.1, TIE + 0.18, z0), (x + 0.1, TIE + 0.36, z1), skip=('bottom',))
    # Steel tie plates and spike heads under the running rails near the
    # station, where they are seen close up.
    z = z0
    while z < z1:
        if near(z):
            for t in (-TRACK, TRACK):
                for g in (-0.7175, 0.7175):
                    x = t + g
                    k.box('rail', (x - 0.12, TIE + 0.18, z - 0.085), (x + 0.12, TIE + 0.193, z + 0.085), skip=('bottom',))
                    for d in (-1, 1):
                        k.box('rail', (x + d * 0.095 - 0.012, TIE + 0.193, z - 0.012), (x + d * 0.095 + 0.012, TIE + 0.21, z + 0.012), skip=('bottom',))
        z += 0.52
    # Catwalk planks along the centre of the structure.
    k.box('ties', (-0.42, TIE + 0.18, z0), (0.42, TIE + 0.22, z1), skip=('bottom',))


# ----------------------------------------------------------------- platform
def platform(k, s):
    z0, z1 = PLAT
    e, o = s * EDGE, s * OUTER
    lo, hi = min(e, o), max(e, o)
    # Plank deck and the blue tactile edge.
    tac = 0.61
    if s < 0:
        k.box('deck', (lo, DECK - 0.07, z0), (hi - tac, DECK, z1), skip=('bottom',))
        k.box('tactile', (hi - tac, DECK - 0.07, z0), (hi, DECK + 0.004, z1), skip=('bottom',))
    else:
        k.box('deck', (lo + tac, DECK - 0.07, z0), (hi, DECK, z1), skip=('bottom',))
        k.box('tactile', (lo, DECK - 0.07, z0), (lo + tac, DECK + 0.004, z1), skip=('bottom',))
    # Rubbing board at the edge, fascia at the outer side and the ends.
    k.box('timber', (e - s * 0.02, DECK - 0.42, z0), (e + s * 0.06, DECK - 0.07, z1))
    k.box('trim', (o - s * 0.03, DECK - 0.38, z0), (o + s * 0.03, DECK - 0.02, z1))
    for z in (z0, z1):
        k.box('trim', (lo, DECK - 0.38, z - 0.03), (hi, DECK - 0.02, z + 0.03))
    # Joists under the deck, visible from the street.
    z = z0 + 0.3
    while z < z1:
        k.box('timber', (lo + 0.05, DECK - 0.36, z - 0.04), (hi - 0.05, DECK - 0.07, z + 0.04), skip=('top',))
        z += 0.6
    # Railings along the outer side, open at the stair landing.
    gap = (-2.2, STAIR_TOP)
    railing(k, o, z0, gap[0], s)
    railing(k, o, gap[1], z1, s)
    for z in (z0, z1):
        railing_x(k, z, lo, hi)
    # Shepherd's-crook lamps beyond the canopy.
    z = z0 + 4
    while z < z1 - 2:
        if not (CANOPY[0] - 2 < z < CANOPY[1] + 2) and not (-4 < z < 2):
            lamp(k, o - s * 0.12, z, -s)
        z += 9.0
    # Benches, bins and a windbreak shelter.
    shelter(k, s, -20.0)
    for i, z in enumerate((4.5, 11.0, 17.5, 24.0, -33.0, -46.0)):
        k.tag = f'prop-bench-{i}' if s < 0 else None
        bench(k, s * (OUTER - 0.55), z, s)
    for i, z in enumerate((2.8, 13.0, 22.2, -27.0, -52.0)):
        k.tag = f'prop-bin-{i}' if s < 0 else None
        bin_(k, s * (OUTER - 0.4), z)
    k.tag = None
    # Lit advertising cases near the railing.
    for i, z in enumerate((-14.5, -42.0)):
        poster_case(k, s * (OUTER - 0.5), z, (0, 1), (i * 2 + (s > 0) * 3) % 6)
    # Station name signs on the railing.
    for z in (-60.0, -38.0, -9.0, 30.0):
        sign(k, s, z)


def railing(k, x, z0, z1, s):
    if z1 - z0 < 0.3:
        return
    h = 1.07
    n = max(1, round((z1 - z0) / 2.44))
    pitch = (z1 - z0) / n
    for i in range(n + 1):
        z = z0 + i * pitch
        k.box('white', (x - 0.035, DECK, z - 0.035), (x + 0.035, DECK + h, z + 0.035))
        k.box('white', (x - 0.05, DECK + h, z - 0.05), (x + 0.05, DECK + h + 0.035, z + 0.05))
    k.box('white', (x - 0.03, DECK + h - 0.06, z0), (x + 0.03, DECK + h, z1))
    k.box('white', (x - 0.02, DECK + 0.1, z0), (x + 0.02, DECK + 0.14, z1))
    k.box('white', (x - 0.02, DECK + 0.93, z0), (x + 0.02, DECK + 0.96, z1))
    # Cast-iron infill on the 1895 platform, plain pickets on the 1931
    # extensions: alpha-tested panels, one texture repeat per 1.22 m.
    for i in range(n):
        a, b = z0 + i * pitch + 0.04, z0 + (i + 1) * pitch - 0.04
        reps = (b - a) / 1.22
        mat = 'ironwork' if ORIGINAL[0] <= (a + b) / 2 <= ORIGINAL[1] else 'pickets'
        k.quad(mat, [(x, DECK + 0.14, a), (x, DECK + 0.14, b), (x, DECK + 0.93, b), (x, DECK + 0.93, a)],
               ((0, 0), (reps, 0), (reps, 1), (0, 1)))


def railing_x(k, z, x0, x1):
    h = 1.07
    k.box('white', (x0, DECK + h - 0.06, z - 0.03), (x1, DECK + h, z + 0.03))
    k.box('white', (x0, DECK + 0.1, z - 0.02), (x1, DECK + 0.14, z + 0.02))
    for x in (x0 + 0.05, x1 - 0.05):
        k.box('white', (x - 0.035, DECK, z - 0.035), (x + 0.035, DECK + h, z + 0.035))
    reps = (x1 - x0) / 1.22
    k.quad('ironwork', [(x0, DECK + 0.14, z), (x1, DECK + 0.14, z), (x1, DECK + 0.93, z), (x0, DECK + 0.93, z)],
           ((0, 0), (reps, 0), (reps, 1), (0, 1)))


def lamp(k, x, z, inward):
    k.cyl('white', (x, DECK, z), (x, DECK + 0.35, z), 0.085, 12)
    k.cyl('white', (x, DECK + 0.35, z), (x, DECK + 3.3, z), 0.05, 10, r1=0.04)
    path = []
    for i in range(13):
        t = i / 12 * math.pi
        path.append((x + inward * (0.32 - 0.32 * math.cos(t)), DECK + 3.3 + 0.32 * math.sin(t), z))
    k.tube('white', path, 0.032, 8)
    hx = x + inward * 0.64
    k.lathe('white', (hx, DECK + 3.3, z), [(0.012, 0.0), (0.03, -0.06), (0.06, -0.1), (0.2, -0.26), (0.23, -0.31), (0.0, -0.31)], 16)
    k.lathe('bulb', (hx, DECK + 3.0, z), [(0.0, 0.0), (0.09, -0.01), (0.0, -0.02)], 12)


def bench(k, x, z, s):
    for dz in (-0.75, 0.75):
        k.box('black', (x - 0.22, DECK, z + dz - 0.03), (x + 0.22, DECK + 0.42, z + dz + 0.03))
        k.box('black', (x + s * 0.18, DECK + 0.42, z + dz - 0.03), (x + s * 0.24, DECK + 0.85, z + dz + 0.03))
    for i in range(4):
        xx = x - 0.2 + i * 0.105
        k.box('bench', (xx, DECK + 0.42, z - 0.95), (xx + 0.09, DECK + 0.46, z + 0.95))
    for i in range(3):
        y = DECK + 0.55 + i * 0.1
        k.box('bench', (x + s * 0.2 - 0.02, y, z - 0.95), (x + s * 0.2 + 0.02, y + 0.085, z + 0.95))


def bin_(k, x, z):
    k.lathe('black', (x, DECK, z), [(0.0, 0.0), (0.27, 0.0), (0.28, 0.05), (0.28, 0.86), (0.3, 0.88), (0.3, 0.96), (0.24, 1.0), (0.0, 1.02)], 18)


def shelter(k, s, zc):
    x0, x1 = sorted((s * (OUTER - 0.12), s * (OUTER - 1.65)))
    z0, z1 = zc - 2.6, zc + 2.6
    h = 2.45
    for x in (x0, x1):
        for z in (z0, zc, z1):
            if x == (x1 if s < 0 else x0) and z == zc:
                continue
            k.box('galv', (x - 0.04, DECK, z - 0.04), (x + 0.04, DECK + h, z + 0.04))
    k.box('galv', (x0 - 0.08, DECK + h, z0 - 0.08), (x1 + 0.08, DECK + h + 0.08, z1 + 0.08))
    k.box('roof', (x0 - 0.12, DECK + h + 0.08, z0 - 0.12), (x1 + 0.12, DECK + h + 0.12, z1 + 0.12))
    back = x1 if s > 0 else x0
    front = x0 if s > 0 else x1
    panes = [((back - 0.006, DECK + 0.12, a + 0.05), (back + 0.006, DECK + h - 0.05, b - 0.05)) for a, b in ((z0, zc), (zc, z1))]
    panes += [((x0 + 0.05, DECK + 0.12, z - 0.006), (x1 - 0.05, DECK + h - 0.05, z + 0.006)) for z in (z0, z1)]
    # Short glass returns on the open side.
    panes += [((front - 0.006, DECK + 0.12, z + d * 0.05), (front + 0.006, DECK + h - 0.05, z + d * 1.1)) for z, d in ((z0, 1), (z1, -1))]
    for i, (a, b) in enumerate(panes):
        k.tag = f'prop-pane-{i}' if s < 0 else None
        k.box('glass', a, b)
    k.tag = None
    k.box('galv', (x0, DECK + 0.08, z0), (x1, DECK + 0.12, z0 + 0.04))
    bench(k, back - s * 0.35, zc, s)
    # Heat lamp housing.
    k.box('black', ((x0 + x1) / 2 - 0.2, DECK + h - 0.18, zc - 0.5), ((x0 + x1) / 2 + 0.2, DECK + h, zc + 0.5))
    k.box('heater', ((x0 + x1) / 2 - 0.15, DECK + h - 0.19, zc - 0.45), ((x0 + x1) / 2 + 0.15, DECK + h - 0.18, zc + 0.45))


def sign(k, s, z):
    x = s * (OUTER - 0.04)
    for dz in (-0.95, 0.95):
        k.box('signpost', (x - 0.03, DECK + 1.07, z + dz - 0.03), (x + 0.03, DECK + 2.55, z + dz + 0.03))
    k.box('signpost', (x - 0.04, DECK + 1.95, z - 1.02), (x + 0.04, DECK + 2.45, z + 1.02))
    # Name panel facing the platform: atlas row 0.
    xf = x - s * 0.045
    a, b = (z + 1.0, z - 1.0) if s < 0 else (z - 1.0, z + 1.0)
    k.quad('signs', [(xf, DECK + 1.95, a), (xf, DECK + 1.95, b), (xf, DECK + 2.45, b), (xf, DECK + 2.45, a)],
           ((0, 0.75), (1, 0.75), (1, 1.0), (0, 1.0)))


# ------------------------------------------------------------------- canopy
def wide_canopy(k):
    """Western's canopy (tools/western/station.py) laid over California."""
    import importlib.util
    spec = importlib.util.spec_from_file_location('wststation', os.path.join(HERE, '..', 'western', 'station.py'))
    w = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(w)
    w.CANOPY = WIDE_CANOPY
    w.PLAT = PLAT
    w.SIGNS = ((-4.0, 1), (21.0, 2), (-28.0, 2))
    w.TRACKERS = (8.6,)
    w.canopy(k)


def canopy(k, s):
    z0, z1 = CANOPY
    xc = s * (EDGE + OUTER) / 2
    eave = DECK + 2.95
    ridge = DECK + 3.75
    xa, xb = xc - 2.15, xc + 2.15
    cols = [z0 + 0.8 + i * (z1 - z0 - 1.6) / 4 for i in range(5)]
    top = eave - 0.2 - DECK
    # Cast-iron column: moulded base, tapered shaft, necking and capital.
    column_profile = [(0.0, 0.0), (0.17, 0.0), (0.17, 0.07), (0.14, 0.1), (0.14, 0.16), (0.11, 0.22),
                      (0.095, 0.34), (0.085, 0.42), (0.072, top - 0.62), (0.09, top - 0.58),
                      (0.09, top - 0.52), (0.1, top - 0.42), (0.13, top - 0.3), (0.15, top - 0.2),
                      (0.15, top - 0.12), (0.12, top - 0.1), (0.12, top), (0.0, top)]
    for z in cols:
        k.lathe('white', (xc, DECK, z), column_profile, 12)
        # Arched latticed brackets along the platform and across to the eaves.
        for d in (-1, 1):
            if z0 + 0.5 < z + d * 1.4 < z1 - 0.5:
                k.plate('lattice', (xc - 0.01, 0, z), V((0, 0, d)), V((0, 1, 0)),
                        arch_poly(1.4, eave - 1.15, eave - 0.2), 0.02)
            k.plate('lattice', (xc, 0, z - 0.01), V((d, 0, 0)), V((0, 1, 0)),
                    arch_poly(1.9, eave - 1.0, eave - 0.2), 0.02)
    # Longitudinal beam, eave beams and fascia.
    k.box('white', (xc - 0.08, eave - 0.2, z0 - 0.1), (xc + 0.08, eave, z1 + 0.1))
    for x in (xa, xb):
        k.box('white', (x - 0.06, eave - 0.2, z0 - 0.3), (x + 0.06, eave, z1 + 0.3))
    for z in (z0 - 0.3, z1 + 0.3):
        k.box('white', (xa, eave - 0.2, z - 0.06), (xb, eave, z + 0.06))
    # Rafters from ridge to eaves.
    z = z0 - 0.25
    while z <= z1 + 0.3:
        for x in (xa, xb):
            k.beam('rafter', (xc, ridge - 0.12, z), (x, eave - 0.05, z), 0.05, 0.13, (0, 1, 0))
        z += 0.75
    # Hipped roof: two long slopes and two hip ends with a little overhang.
    oh = 0.25
    a, b = xa - oh, xb + oh
    za, zb = z0 - 0.3 - oh, z1 + 0.3 + oh
    rz0, rz1 = za + 2.0, zb - 2.0
    ey = eave - oh * (ridge - eave) / (xb - xc)
    tops = [(a, ey, za), (b, ey, za), (b, ey, zb), (a, ey, zb)]
    ridge0, ridge1 = (xc, ridge, rz0), (xc, ridge, rz1)
    roof_faces = [
        [tops[3], tops[0], ridge0, ridge1],  # -x slope
        [tops[1], tops[2], ridge1, ridge0],  # +x slope
        [tops[0], tops[1], ridge0],
        [tops[2], tops[3], ridge1],
    ]
    for i, f in enumerate(roof_faces):
        p = [V(q) for q in f]
        # Corrugated tin: the ribs run down the slope (u along it, in metres).
        uv = [(q.z, q.x) if i < 2 else (q.x, q.z) for q in p]
        k.face('corrugated', [q + V((0, 0.05, 0)) for q in p], (0, 1, 0), uv)
        k.face('soffit', p, (0, -1, 0), uv)
    # Fascia with a cap moulding, and a sawn-board valance hanging below.
    for (p0, p1) in zip(tops, tops[1:] + tops[:1]):
        k.beam('white', (p0[0], ey - 0.05, p0[2]), (p1[0], ey - 0.05, p1[2]), 0.04, 0.2, (0, 1, 0))
        k.beam('white', (p0[0], ey + 0.07, p0[2]), (p1[0], ey + 0.07, p1[2]), 0.075, 0.05, (0, 1, 0))
        A, B = V(p0), V(p1)
        L = (B - A).length
        y1, y0 = ey - 0.15, ey - 0.525
        k.quad('valance', [(A.x, y0, A.z), (B.x, y0, B.z), (B.x, y1, B.z), (A.x, y1, A.z)],
               ((0, 0), (L, 0), (L, 1), (0, 1)))
    # Pendant lights and a few signs under the canopy.
    for z in [z0 + 2.6 + i * 3.7 for i in range(7)]:
        k.cyl('black', (xc, eave - 0.2, z), (xc, eave - 0.6, z), 0.01, 6)
        k.lathe('white', (xc, eave - 0.6, z), [(0.01, 0), (0.05, -0.03), (0.2, -0.16), (0.0, -0.16)], 16)
        k.lathe('bulb', (xc, eave - 0.74, z), [(0.0, 0.0), (0.08, -0.01), (0.0, -0.03)], 10)
    for z, row in ((z0 + 6.0, 1), (z1 - 6.0, 2)):
        hang_sign(k, xc, eave - 0.22, z, row)
    tracker(k, xc, eave - 0.22, z0 + 11.85)


def tracker(k, x, y, z):
    """Amber LED arrival board hung across the platform."""
    for dx in (-0.6, 0.6):
        k.cyl('black', (x + dx, y, z), (x + dx, y - 0.3, z), 0.01, 5)
    k.box('black', (x - 0.85, y - 0.82, z - 0.07), (x + 0.85, y - 0.3, z + 0.07))
    for d in (-1, 1):
        zz = z + d * 0.072
        a, b = (x - 0.78, x + 0.78) if d > 0 else (x + 0.78, x - 0.78)
        k.quad('tracker', [(a, y - 0.77, zz), (b, y - 0.77, zz), (b, y - 0.36, zz), (a, y - 0.36, zz)])


def poster_case(k, x, z, facing, which):
    """Free-standing lit advertising case, poster `which` of six on both faces."""
    nx, nz = facing
    tx_, tz_ = -nz, nx  # along the face
    w, h0, h1 = 0.36, 0.55, 1.85
    k.obox('black', (x, DECK + (h0 + h1) / 2, z), (0.1, h1 - h0 + 0.08, 2 * w + 0.08),
           rot_y(math.atan2(nx, nz) - math.pi / 2))
    for leg in (-1, 1):
        lx, lz = x + tx_ * leg * (w - 0.04), z + tz_ * leg * (w - 0.04)
        k.box('black', (lx - 0.03, DECK, lz - 0.03), (lx + 0.03, DECK + h0, lz + 0.03))
    u0, u1 = which / 6, (which + 1) / 6
    for d in (1, -1):
        cx, cz = x + nx * 0.052 * d, z + nz * 0.052 * d
        ax, az = cx - tx_ * w * d, cz - tz_ * w * d
        bx, bz = cx + tx_ * w * d, cz + tz_ * w * d
        k.quad('posters', [(ax, DECK + h0 + 0.04, az), (bx, DECK + h0 + 0.04, bz),
                           (bx, DECK + h1 - 0.04, bz), (ax, DECK + h1 - 0.04, az)],
               ((u0, 0), (u1, 0), (u1, 1), (u0, 1)))


def arch_poly(reach, y0, y1):
    pts = [(0, y0), (0, y1), (reach, y1)]
    for i in range(1, 12):
        t = i / 12 * math.pi / 2
        pts.append((reach * (1 - math.sin(t)), y1 - (y1 - y0) * (1 - math.cos(t))))
    return pts


def hang_sign(k, x, y, z, row):
    for dx in (-0.8, 0.8):
        k.cyl('black', (x + dx, y, z), (x + dx, y - 0.45, z), 0.008, 5)
    k.box('signpost', (x - 0.95, y - 0.95, z - 0.03), (x + 0.95, y - 0.45, z + 0.03))
    u0, u1, v0, v1 = (0, 1, 0.5, 0.75) if row == 1 else (0.5, 1, 0.0, 0.125)
    for d in (-1, 1):
        zz = z + d * 0.032
        a, b = (x - 0.92, x + 0.92) if d > 0 else (x + 0.92, x - 0.92)
        k.quad('signs', [(a, y - 0.93, zz), (b, y - 0.93, zz), (b, y - 0.47, zz), (a, y - 0.47, zz)],
               ((u0, v0), (u1, v0), (u1, v1), (u0, v1)))


# -------------------------------------------------------------------- stairs
def stair(k, s):
    x0, x1 = (STAIR_X if s < 0 else (-STAIR_X[1], -STAIR_X[0]))
    w = x1 - x0
    # Top landing on the platform side, at deck level.
    k.box('steel', (x0, DECK - 0.3, -2.2), (x1, DECK - 0.07, STAIR_TOP))
    k.box('deck', (x0, DECK - 0.07, -2.2), (x1, DECK, STAIR_TOP), skip=('bottom',))
    # Treads with contrasting nosings.
    flights = [(-2.2, -7.5, DECK, 3.3), (-9.0, STAIR_FOOT, 3.3, 0.0)]
    for za, zb, ya, yb in flights:
        n = round((ya - yb) / 0.18)
        run = (za - zb) / n
        for i in range(n):
            y = ya - (i + 1) * (ya - yb) / n
            z = za - i * run
            k.box('tread', (x0 + 0.08, y - 0.05, z - run), (x1 - 0.08, y, z), skip=('bottom',))
            k.box('nosing', (x0 + 0.08, y - 0.03, z - run - 0.01), (x1 - 0.08, y + 0.004, z - run + 0.05))
            k.box('riser', (x0 + 0.08, y, z - 0.006), (x1 - 0.08, y + (ya - yb) / n - 0.05, z), skip=('bottom', 'top'))
        # White stringers.
        for x in (x0, x1 - 0.08):
            pts = [(za, ya - 0.0), (zb, yb), (zb, yb - 0.32), (za, ya - 0.32)]
            k.plate('white', (x, 0, 0), V((0, 0, 1)), V((0, 1, 0)), [(a, b) for a, b in pts], 0.08)
        # Handrails on both sides.
        for x in (x0 + 0.04, x1 - 0.04):
            k.cyl('white', (x, ya + 0.95, za), (x, yb + 0.95, zb), 0.025, 8)
            n2 = max(2, int((za - zb) / 1.2))
            for i in range(n2 + 1):
                z = za - (za - zb) * i / n2
                y = ya - (ya - yb) * i / n2
                k.box('white', (x - 0.02, y, z - 0.02), (x + 0.02, y + 0.95, z + 0.02))
            # Iron fence infill along the open side of each flight.
            k.quad('fence', [(x, ya + 0.08, za), (x, yb + 0.08, zb), (x, yb + 0.9, zb), (x, ya + 0.9, za)],
                   ((0, 0), ((za - zb) / 1.0, 0), ((za - zb) / 1.0, 1), (0, 1)))
    # Middle landing on posts.
    k.box('steel', (x0, 3.0, -9.0), (x1, 3.25, -7.5))
    k.box('tread', (x0, 3.25, -9.0), (x1, 3.3, -7.5), skip=('bottom',))
    for z in (-9.0, -7.5):
        for x in (x0 + 0.08, x1 - 0.08):
            k.box('white', (x - 0.07, 0.0, z - 0.07), (x + 0.07, 3.0, z + 0.07))
    for z in (-2.2, STAIR_TOP):
        for x in (x0 + 0.08, x1 - 0.08):
            k.box('white', (x - 0.07, 0.0, z - 0.07), (x + 0.07, DECK - 0.3, z + 0.07))
    # Corrugated roof following the stair, on light posts.
    rz0, rz1 = STAIR_FOOT - 0.4, STAIR_TOP + 0.4
    def roof_y(z):
        return stair_y(min(max(z, STAIR_FOOT), -2.2)) + 2.55
    zs = [rz0, STAIR_FOOT, -9.0, -7.5, -2.2, rz1]
    for a, b in zip(zs, zs[1:]):
        ya, yb = roof_y(a), roof_y(b)
        p = [(x0 - 0.15, ya, a), (x1 + 0.15, ya, a), (x1 + 0.15, yb, b), (x0 - 0.15, yb, b)]
        p = [V(q) for q in p]
        k.face('corrugated', [q + V((0, 0.03, 0)) for q in p], (0, 1, 0))
        k.face('corrugated', p, (0, -1, 0))
    for z in (STAIR_FOOT - 0.3, -9.0, -7.5, -4.8, STAIR_TOP + 0.3):
        y = stair_y(min(max(z, STAIR_FOOT), -2.2))
        for x in (x0 + 0.04, x1 - 0.04):
            k.box('white', (x - 0.04, y, z - 0.04), (x + 0.04, roof_y(z), z + 0.04))
    # Blue riser sign on the lowest flight: atlas row 3.
    if s < 0:
        y = 0.0
        z = STAIR_FOOT + 0.01
        k.quad('signs', [(x1 - 0.1, 0.04, z), (x0 + 0.1, 0.04, z), (x0 + 0.1, 0.16, z), (x1 - 0.1, 0.16, z)],
               ((0, 0.1875), (1, 0.1875), (1, 0.25), (0, 0.25)))


# --------------------------------------------------------------------- house
def inset(ring, d):
    """Offset a counter-clockwise (seen from above) ring inward by d."""
    out = []
    m = len(ring)
    area = sum(ring[i][0] * ring[(i + 1) % m][1] - ring[(i + 1) % m][0] * ring[i][1] for i in range(m))
    sgn = 1 if area > 0 else -1
    for i in range(m):
        p0, p1, p2 = V((*ring[i - 1], 0)), V((*ring[i], 0)), V((*ring[(i + 1) % m], 0))
        e0 = (p1 - p0).normalized()
        e1 = (p2 - p1).normalized()
        n0 = V((-e0.y, e0.x, 0)) * sgn
        n1 = V((-e1.y, e1.x, 0)) * sgn
        bis = (n0 + n1).normalized()
        out.append(tuple((p1 + bis * d / max(bis.dot(n0), 0.2)).to_2d()))
    return out


def wall_strip(k, mat, a, b, y0, y1, thick, outward):
    """Vertical wall slab from a to b (x, z), extruded outward by thick."""
    a, b = V((a[0], y0, a[1])), V((b[0], y0, b[1]))
    d = (b - a)
    L = d.length
    f = d / L
    n = V((f.z, 0, -f.x)) * outward
    rot = Matrix((f, V((0, 1, 0)), n)).transposed()
    c = (a + b) / 2 + n * thick / 2 + V((0, (y1 - y0) / 2, 0))
    k.obox(mat, c, (L, y1 - y0, thick), rot)


def house(k):
    ring = HOUSE
    inner = inset(ring, 0.42)
    H = HOUSE_H
    # Walls are built per edge so doors and windows can be cut in.
    edges = list(zip(ring, ring[1:] + ring[:1]))
    ins = list(zip(inner, inner[1:] + inner[:1]))
    for i, ((a, b), (ia, ib)) in enumerate(zip(edges, ins)):
        openings = []
        L = (V(b) - V(a)).length
        if i == 0:  # California Avenue front: bay in the middle, windows either side.
            mid = L / 2
            openings = [(mid - 2.7, mid + 2.7, 0.0, 3.6, 'bay')]
            for c in (2.3, 5.0, L - 5.0, L - 2.3):
                openings.append((c - 0.65, c + 0.65, 1.0, 3.5, 'window'))
        elif i == 3:  # rear wall: the door to the stairs area
            openings = [(2.6, 4.6, 0.0, 3.0, 'door')]
        elif i == 5:  # south wall windows
            for c in (3.0, 6.0, 9.0):
                openings.append((c - 0.6, c + 0.6, 1.0, 3.4, 'window'))
        brick_wall(k, a, b, ia, ib, H, openings)
    # Stone base course, terra-cotta parapet and lattice cornice.
    outer2 = inset(ring, -0.06)
    for (a, b) in zip(outer2, outer2[1:] + outer2[:1]):
        wall_strip(k, 'stone', a, b, 0.0, 0.55, 0.06, 1)
        wall_strip(k, 'terracotta', a, b, H - 0.75, H - 0.35, 0.1, 1)
        wall_strip(k, 'cornice', a, b, H - 0.35, H + 0.45, 0.04, 1)
        wall_strip(k, 'stone', a, b, H + 0.45, H + 0.62, 0.14, 1)
    # Roof slab and ceiling.
    k.prism('roofing', inner, H - 0.2, H + 0.4, top=True, bottom=False)
    k.prism('ceiling', inner, H - 0.6, H - 0.6 + 0.001, top=False, bottom=True)
    # Floor: tile inside.
    k.prism('tile', inner, -0.02, 0.0, top=True)
    # Quoins: smooth stone blocks at the corners.
    for (x, z) in ring:
        y = 0.55
        i = 0
        while y < H - 0.8:
            h = 0.32
            w = 0.55 if i % 2 else 0.38
            k.box('stone', (x - w / 2, y, z - w / 2), (x + w / 2, y + h - 0.02, z + w / 2))
            y += h
            i += 1
    bay(k)
    interior(k, inner)


def brick_wall(k, a, b, ia, ib, H, openings):
    """Brick wall between outer edge a-b and inner edge ia-ib with openings."""
    A, B = V((a[0], 0, a[1])), V((b[0], 0, b[1]))
    IA, IB = V((ia[0], 0, ia[1])), V((ib[0], 0, ib[1]))
    L = (B - A).length
    f = (B - A) / L
    # Cut the run into solid pieces around the openings.
    cuts = sorted(openings)
    t = 0.0
    pieces = []
    for o in cuts:
        pieces.append((t, o[0], 0.0, H))
        pieces.append((o[0], o[1], 0.0, o[2]))
        pieces.append((o[0], o[1], o[3], H))
        t = o[1]
    pieces.append((t, L, 0.0, H))
    li = (IB - IA).length
    for t0, t1, y0, y1 in pieces:
        if t1 - t0 < 0.01 or y1 - y0 < 0.01:
            continue
        p = [A + f * t0, A + f * t1]
        # Map onto the inner edge proportionally.
        q = [IA + (IB - IA) * (t0 / L), IA + (IB - IA) * (t1 / L)]
        bot = [p[0], p[1], q[1], q[0]]
        pts = [b + V((0, y0, 0)) for b in bot] + [b + V((0, y1, 0)) for b in bot]
        k.hexa([None, 'stone', 'brick', 'stone', 'plaster', 'stone'], pts)
    for o in cuts:
        t0, t1, y0, y1, kind = o
        if kind == 'window':
            window(k, A, f, IA, IB, L, t0, t1, y0, y1)
        elif kind == 'door':
            door(k, A, f, IA, IB, L, t0, t1, y1)


def window(k, A, f, IA, IB, L, t0, t1, y0, y1):
    n = V((f.z, 0, -f.x))
    mid = A + f * ((t0 + t1) / 2)
    depth = (IA - A).dot(-n) if False else 0.42
    c = mid - n * 0.12
    rot = Matrix((f, V((0, 1, 0)), n)).transposed()
    w = t1 - t0
    # White frame, mullion, sash bar and glass.
    for dy in (y0 + 0.04, y1 - 0.04):
        k.obox('sash', c + V((0, dy, 0)), (w, 0.08, 0.14), rot)
    for dt in (-w / 2 + 0.04, w / 2 - 0.04, 0.0):
        k.obox('sash', c + f * dt + V((0, (y0 + y1) / 2, 0)), (0.07 if dt else 0.05, y1 - y0, 0.12), rot)
    k.obox('sash', c + V((0, y0 + (y1 - y0) * 0.62, 0)), (w, 0.06, 0.12), rot)
    k.obox('glass', c + V((0, (y0 + y1) / 2, 0)), (w - 0.1, y1 - y0 - 0.1, 0.01), rot)
    # Stone sill and lintel.
    k.obox('stone', mid + n * 0.04 + V((0, y0 - 0.06, 0)), (w + 0.24, 0.12, 0.18), rot)
    k.obox('terracotta', mid + n * 0.02 + V((0, y1 + 0.16, 0)), (w + 0.3, 0.32, 0.1), rot)


def door(k, A, f, IA, IB, L, t0, t1, y1):
    n = V((f.z, 0, -f.x))
    rot = Matrix((f, V((0, 1, 0)), n)).transposed()
    mid = A + f * ((t0 + t1) / 2)
    w = t1 - t0
    k.obox('sash', mid - n * 0.2 + V((0, y1 - 0.06, 0)), (w, 0.12, 0.42), rot)
    for dt in (-w / 2 + 0.05, w / 2 - 0.05):
        k.obox('sash', mid + f * dt - n * 0.2 + V((0, y1 / 2, 0)), (0.1, y1, 0.42), rot)
    k.obox('terracotta', mid + n * 0.02 + V((0, y1 + 0.2, 0)), (w + 0.4, 0.4, 0.1), rot)


def bay(k):
    """Semicircular front bay with ENTRANCE / EXIT doors and a bracketed eave."""
    a, b = V(HOUSE[0]), V(HOUSE[1])
    L = (b - a).length
    f = (b - a) / L
    n = V((-f.y, f.x)) * -1  # outward normal in (x, z)
    # The ring is clockwise from above in (x, z), so outward is (f.y, -f.x).
    n = V((f.y, -f.x))
    c = a + f * (L / 2)
    R = 2.7
    seg = 16
    H = 4.1
    # Curved brick drum with two door openings and windows between.
    for i in range(seg):
        t0 = math.pi * i / seg
        t1 = math.pi * (i + 1) / seg
        def at(t, r):
            d = f * math.cos(t) * -1 + n * math.sin(t)
            p = c + d * r
            return V((p.x, 0, p.y))
        o0, o1 = at(t0, R), at(t1, R)
        i0, i1 = at(t0, R - 0.35), at(t1, R - 0.35)
        door_seg = i in (3, 4, 11, 12)
        glass_seg = i in (6, 7, 8, 9)
        y0 = 3.0 if door_seg else (2.9 if glass_seg else 0.0)
        quad = lambda p0, p1, ya, yb: [p0 + V((0, ya, 0)), p1 + V((0, ya, 0)), p1 + V((0, yb, 0)), p0 + V((0, yb, 0))]
        tm = (t0 + t1) / 2
        dm = f * math.cos(tm) * -1 + n * math.sin(tm)
        out = V((dm.x, 0, dm.y))
        k.face('brick', quad(o0, o1, y0, H), out)
        k.face('plaster', quad(i0, i1, y0, H), -out)
        if glass_seg:
            k.face('brick', quad(o0, o1, 0.0, 0.9), out)
            k.face('plaster', quad(i0, i1, 0.0, 0.9), -out)
            g0, g1 = at(t0, R - 0.15), at(t1, R - 0.15)
            k.face('glass', quad(g0, g1, 0.9, 2.9), out)
            k.face('sash', quad(at(t0, R + 0.01), at(t1, R + 0.01), 0.85, 0.95), out)
        if door_seg:
            g0, g1 = at(t0, R - 0.17), at(t1, R - 0.17)
            k.face('doorglass', quad(g0, g1, 0.0, 2.95), out)
        else:
            b0, b1 = at(t0, R + 0.06), at(t1, R + 0.06)
            k.face('stone', quad(b0, b1, 0.0, 0.45), out)
        # Top cap and terracotta band.
        top = [o0 + V((0, H, 0)), o1 + V((0, H, 0)), i1 + V((0, H, 0)), i0 + V((0, H, 0))]
        k.face('stone', top, (0, 1, 0))
        b0, b1 = at(t0, R + 0.06), at(t1, R + 0.06)
        k.face('terracotta', quad(b0, b1, 3.05, 3.55), out)
    # Bracketed eave with a blue edge band, wrapping the bay.
    for i in range(seg):
        t0 = math.pi * i / seg
        t1 = math.pi * (i + 1) / seg
        def at2(t, r):
            d = f * math.cos(t) * -1 + n * math.sin(t)
            p = c + d * r
            return V((p.x, 0, p.y))
        for r0, r1, y, mat in ((R, R + 1.2, 3.95, 'soffit'),):
            p = [at2(t0, r0), at2(t1, r0), at2(t1, r1), at2(t0, r1)]
            p = [q + V((0, y, 0)) for q in p]
            k.face(mat, p, (0, -1, 0))
            k.face('roof', [q + V((0, 0.12, 0)) for q in p], (0, 1, 0))
        e0, e1 = at2(t0, R + 1.2), at2(t1, R + 1.2)
        tm = (t0 + t1) / 2
        dm = f * math.cos(tm) * -1 + n * math.sin(tm)
        k.face('blue', [e0 + V((0, 3.85, 0)), e1 + V((0, 3.85, 0)), e1 + V((0, 4.12, 0)), e0 + V((0, 4.12, 0))], (dm.x, 0, dm.y))
        if i % 2 == 0:
            m = at2((t0 + t1) / 2, R)
            d = (at2((t0 + t1) / 2, R + 1.0) - m)
            k.beam('white', m + V((0, 3.2, 0)), m + d + V((0, 3.92, 0)), 0.06, 0.08)
    # Lettering on the terracotta: atlas rows from the sign texture.
    for t, u in ((math.pi * 0.22, 0.25), (math.pi * 0.78, 0.0)):
        d = f * math.cos(t) * -1 + n * math.sin(t)
        p = c + d * (R + 0.08)
        tan = V((-math.sin(t) * -f.x + math.cos(t) * n.x, 0, -math.sin(t) * -f.y + math.cos(t) * n.y))
        tan = V((f.x * math.sin(t) + n.x * math.cos(t), 0, f.y * math.sin(t) + n.y * math.cos(t)))
        P = V((p.x, 0, p.y))
        h = 0.8
        corners = [P - tan * h + V((0, 3.12, 0)), P + tan * h + V((0, 3.12, 0)), P + tan * h + V((0, 3.48, 0)), P - tan * h + V((0, 3.48, 0))]
        k.face('signs', corners, (d.x, 0, d.y), ((u, 0.125), (u + 0.25, 0.125), (u + 0.25, 0.1875), (u, 0.1875)))


def interior(k, inner):
    gx, _, gz = GATE
    # Dark wood wainscot all round.
    for a, b in zip(inner, inner[1:] + inner[:1]):
        wall_strip(k, 'wood', a, b, 0.0, 1.15, 0.03, -1)
        wall_strip(k, 'wood', a, b, 1.12, 1.2, 0.06, -1)
        wall_strip(k, 'wood', a, b, 4.1, 4.4, 0.05, -1)
    # Turnstile cabinets either side of each lane: brushed steel body on a
    # black plinth, a sloped console with the card target and a lit status
    # panel, and a blue band along each side.
    for i in range(7):
        x = gx + (i - 3) * 1.41
        k.box('black', (x - 0.16, 0.0, gz - 0.64), (x + 0.16, 0.08, gz + 0.64))
        k.box('stainless', (x - 0.14, 0.08, gz - 0.62), (x + 0.14, 0.9, gz + 0.62))
        for d in (-1, 1):
            k.box('blue', (x + d * 0.141 - 0.002, 0.62, gz - 0.6), (x + d * 0.141 + 0.002, 0.7, gz + 0.6))
        k.hexa(['black'] * 6, [(x - 0.15, 0.9, gz - 0.64), (x + 0.15, 0.9, gz - 0.64), (x + 0.15, 0.9, gz + 0.64),
                               (x - 0.15, 0.9, gz + 0.64), (x - 0.15, 1.0, gz - 0.64), (x + 0.15, 1.0, gz - 0.64),
                               (x + 0.15, 1.06, gz + 0.64), (x - 0.15, 1.06, gz + 0.64)])
        k.box('reader', (x - 0.11, 1.0, gz + 0.12), (x + 0.11, 1.07, gz + 0.42))
        k.box('screen', (x - 0.06, 1.071, gz + 0.18), (x + 0.06, 1.075, gz + 0.36))
        k.box('screen', (x - 0.07, 0.97, gz - 0.645), (x + 0.07, 1.0, gz - 0.641))
    k.box('stainless', (gx - 4.4, 0.0, gz - 0.05), (gx - 4.35, 1.05, gz + 0.05))
    # Paid-side railing from the last cabinet to the south wall.
    k.box('stainless', (gx + 4.25, 0.95, gz - 0.03), (21.2, 1.0, gz + 0.03))
    for x in (gx + 4.3, 18.0, 21.0):
        k.box('stainless', (x - 0.025, 0.0, gz - 0.025), (x + 0.025, 0.95, gz + 0.025))
    # Customer assistant booth in the south corner of the unpaid side.
    bx0, bx1, bz0, bz1 = 17.6, 20.0, 15.2, 17.4
    k.box('wood', (bx0, 0.0, bz0), (bx1, 1.05, bz1))
    k.box('stainless', (bx0 - 0.03, 1.05, bz0 - 0.03), (bx1 + 0.03, 1.1, bz1 + 0.03))
    k.box('glass', (bx0, 1.1, bz0), (bx1, 2.3, bz0 + 0.02))
    k.box('glass', (bx0, 1.1, bz1 - 0.02), (bx1, 2.3, bz1))
    k.box('glass', (bx0, 1.1, bz0), (bx0 + 0.02, 2.3, bz1))
    k.box('wood', (bx0 - 0.05, 2.3, bz0 - 0.05), (bx1 + 0.05, 2.55, bz1 + 0.05))
    # Posters above the wainscot on the north-east wall.
    for j, z in enumerate((11.6, 23.6, 25.9)):
        xw = 7.9 - 0.4 * (z - 9.1) / 19.5 + 0.4
        k.box('black', (xw - 0.01, 1.32, z - 0.34), (xw + 0.03, 2.58, z + 0.34))
        u0, u1 = (j + 1) / 6, (j + 2) / 6
        k.quad('posters', [(xw + 0.032, 1.36, z + 0.3), (xw + 0.032, 1.36, z - 0.3),
                           (xw + 0.032, 2.54, z - 0.3), (xw + 0.032, 2.54, z + 0.3)],
               ((u0, 0), (u1, 0), (u1, 1), (u0, 1)))
    # Fare machines on the north-east wall.
    for z in (18.4, 19.6, 20.8):
        k.box('vend', (8.25, 0.0, z - 0.5), (8.95, 1.85, z + 0.5))
        k.box('screen', (8.96, 1.1, z - 0.3), (8.97, 1.5, z + 0.3))
    # Central column and recessed ceiling lights.
    k.cyl('plaster', (16.6, 0.0, 19.6), (16.6, HOUSE_H - 0.6, 19.6), 0.22, 16)
    k.box('wood', (16.32, 0.0, 19.32), (16.88, 1.1, 19.88))
    for x in (9.5, 12.0, 14.5, 17.0, 19.5):
        for z in (10.5, 13.0, 17.0, 20.0, 23.0):
            if inside(inner, (x, z), 0.5):
                k.box('lightpanel', (x - 0.3, HOUSE_H - 0.61, z - 0.3), (x + 0.3, HOUSE_H - 0.6, z + 0.3))
    # Wayfinding sign above the gates: atlas row (texture band 0.5..0.75).
    k.quad('signs', [(gx + 2.0, 3.0, gz - 0.02), (gx - 2.0, 3.0, gz - 0.02), (gx - 2.0, 3.55, gz - 0.02), (gx + 2.0, 3.55, gz - 0.02)],
           ((0, 0.375), (1, 0.375), (1, 0.5), (0, 0.5)))
    k.box('signpost', (gx - 2.05, 2.97, gz), (gx + 2.05, 3.58, gz + 0.05))
    k.quad('signs', [(gx - 2.0, 3.0, gz + 0.07), (gx + 2.0, 3.0, gz + 0.07), (gx + 2.0, 3.55, gz + 0.07), (gx - 2.0, 3.55, gz + 0.07)],
           ((0, 0.25), (1, 0.25), (1, 0.375), (0, 0.375)))


def inside(ring, p, margin=0.0):
    x, z = p
    m = len(ring)
    c = False
    for i in range(m):
        x0, z0 = ring[i]
        x1, z1 = ring[(i + 1) % m]
        if (z0 > z) != (z1 > z):
            if x < x0 + (z - z0) * (x1 - x0) / (z1 - z0):
                c = not c
    if not c:
        return False
    for i in range(m):
        a, b = V(ring[i]), V(ring[(i + 1) % m])
        d = b - a
        t = max(0, min(1, (V(p) - a).dot(d) / d.length_squared))
        if (a + d * t - V(p)).length < margin:
            return False
    return True


# -------------------------------------------------------------------- ground
def ground(k):
    # Concrete apron under the tracks behind the house, with expansion joints
    # carried by the texture. The city ground plane covers everything else.
    k.box('apron', (-11.8, -0.12, -40.0), (19.0, 0.0, 8.6), skip=('bottom',))
    # Iron fence along the alley side and the far end.
    for (a, b) in (((-11.8, -40.0), (-11.8, 8.0)), ((-11.8, -40.0), (19.0, -40.0))):
        A, B = V((a[0], 0, a[1])), V((b[0], 0, b[1]))
        L = (B - A).length
        k.quad('fence', [A, B, B + V((0, 1.8, 0)), A + V((0, 1.8, 0))], ((0, 0), (L / 1.0, 0), (L / 1.0, 1.8), (0, 1.8)))
        n = int(L / 2.4)
        for i in range(n + 1):
            p = A + (B - A) * (i / n)
            k.box('black', (p.x - 0.04, 0, p.z - 0.04), (p.x + 0.04, 1.9, p.z + 0.04))
        k.beam('black', A + V((0, 1.78, 0)), B + V((0, 1.78, 0)), 0.04, 0.04)
    # Bollards and a bike rack near the house.
    for z in (-3.0, -1.5, 0.0, 1.5):
        k.cyl('black', (15.5, 0.0, z), (15.5, 0.95, z), 0.09, 12)
    for i in range(5):
        z = -8 - i * 0.9
        path = [(13.0, 0.0, z), (13.0, 0.75, z), (13.25, 0.95, z), (13.55, 0.95, z), (13.8, 0.75, z), (13.8, 0.0, z)]
        k.tube('galv', path, 0.025, 6)
