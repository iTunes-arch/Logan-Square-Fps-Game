"""Western (Blue Line, O'Hare branch) station core, in game coordinates.

Layout from the City of Chicago footprints (tools/data/western-blocks.json,
shifted +1.5 m in x so the 2001 canopy is centred on x = 0) and the
Chicago-L.org / Wikipedia descriptions: two side platforms on timber decks
rebuilt in 2000-01, one canopy spanning both platforms and both tracks for
their whole length with skylights down the middle, a through-girder span
over Western Avenue, a stair from the north-east platform down to the west
sidewalk, and the Art Deco station house (Arthur U. Gerber, 1930s) on the
west side of Western: tan glazed terra cotta with green 'L - RAPID TRANSIT
- L' lettering, its 1895 north wall still red brick.

Gameplay contract (src/stations/western.ts mirrors these numbers): trains
stop at the north-east platform (x < 0); the infected walk to its north
end, down the stair to the sidewalk, under the tracks and in through the
station house front on Western, where the survivors wait past the gates.
"""

import importlib.util
import math
import os

from mathutils import Matrix, Vector as V

HERE = os.path.dirname(os.path.abspath(__file__))
_spec = importlib.util.spec_from_file_location('calstation', os.path.join(HERE, '..', 'california', 'station.py'))
cal = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(cal)

DECK = cal.DECK          # 6.6 platform walking surface
TIE = cal.TIE            # 5.25 top of track girders
RAIL = cal.RAIL          # 5.55 top of rail
TRACK = cal.TRACK        # 1.9 track centres at +-TRACK
EDGE = 3.7               # platform edge |x|
OUTER = 7.0              # platform outer edge |x|
PLAT = (-112.0, 15.5)    # platform z range
CANOPY = (-113.5, 16.2)  # canopy z range (eaves past the platform ends)
SPAN = (-230.0, 170.0)   # modelled viaduct z range
BRIDGE = (-25.0, 17.0)   # deck-girder span over Western Avenue
# North-east stair: top landing beside the platform end, two flights down
# toward +z to the west sidewalk of Western Avenue.
STAIR_X = (-9.4, -7.4)
STAIR_LAND = (13.6, 15.5)
STAIR_FOOT = 28.0
# Turnstile line inside the station house (x centre, floor, plane z).
GATE = (10.95, 0.03, 29.0)
# Station house (1912 N Western), moved 2.6 m clear of the tracks.
HOUSE = [(9.0, 18.8), (18.0, 29.5), (6.8, 38.9), (4.7, 41.1), (4.5, 23.1)]
HOUSE_H = 9.0
HALL_H = 6.2             # coffered ceiling inside
FLOOR = 0.03             # terrazzo floor level
# Western Avenue: centre line at data-frame east = 2.0, 21 m curb to curb.
NORTH = (-0.7672, 0.6414)
EAST = (-0.6414, -0.7672)
SHIFT = 1.5


def east(x, z):
    return (x - SHIFT) * EAST[0] + z * EAST[1]


def curb_z(x, e):
    """z where the line of constant east coordinate e crosses x."""
    return ((x - SHIFT) * EAST[0] - e) / -EAST[1]


# California's helpers read these from their own module.
cal.OUTER = OUTER
cal.EDGE = EDGE
cal.SPAN = SPAN
cal.ORIGINAL = (0.0, 0.0)  # modern picket railings everywhere


def near(z):
    return -70.0 < z < 50.0


cal.near = near


def stair_y(z):
    if z <= STAIR_LAND[1]:
        return DECK
    if z <= 21.0:
        return DECK - (z - STAIR_LAND[1]) * 3.3 / 5.5
    if z <= 22.5:
        return 3.3
    if z <= STAIR_FOOT:
        return 3.3 - (z - 22.5) * 3.3 / 5.5
    return 0.0


def roof_y(x):
    """Canopy roof line across the station (top of the ribs)."""
    return DECK + 3.25 + 1.15 * (1 - (x / 7.6) ** 2)


def build(k):
    k.atlas = 'core'
    viaduct(k)
    cal.track(k)
    for side in (-1, 1):
        platform(k, side)
    canopy(k)
    stair(k)
    elevator(k)
    house(k)
    ground(k)


# ----------------------------------------------------------------- viaduct
def bents():
    zs = []
    z = BRIDGE[0]
    while z > SPAN[0]:
        zs.append(z)
        z -= 12.0
    z = BRIDGE[1]
    while z < SPAN[1]:
        zs.append(z)
        z += 12.0
    return sorted(zs)


def wide(z):
    """Bents under the platforms carry both decks; past them only the tracks."""
    return PLAT[0] - 8 <= z <= BRIDGE[1] + 0.5


def viaduct(k):
    cap0, cap1 = 4.25, TIE - 0.02
    for z in bents():
        heavy = abs(z - BRIDGE[0]) < 1 or abs(z - BRIDGE[1]) < 1
        cx = 5.6 if wide(z) else 3.5
        reach = (7.0 if abs(z - BRIDGE[1]) < 1 else 8.1) if wide(z) else 4.1
        for x in (-cx, cx):
            cal.column(k, x, z, cap0, heavy)
            for s in (-1, 1):
                if abs(x + s * 1.55) < reach:
                    cal.knee(k, x + s * 0.2, z, cap0 - 1.25, cap0, 1.35, s)
        k.box('steel', (-reach, cap0, z - 0.012), (reach, cap1, z + 0.012))
        for y in (cap0, cap1 - 0.03):
            k.box('steel', (-reach, y, z - 0.19), (reach, y + 0.03, z + 0.19))
        n = int(reach * 2 / 1.2)
        for i in range(n + 1):
            x = -reach + 0.3 + i * (2 * reach - 0.6) / n
            if not near(z) and i % 3:
                continue
            for s in (-1, 1):
                k.box('steel', (x - 0.05, cap0 + 0.03, z + s * 0.012), (x + 0.05, cap1 - 0.03, z + s * 0.09))
    zs = bents()
    for a, b in zip(zs, zs[1:]):
        bridge = abs(a - BRIDGE[0]) < 1 and abs(b - BRIDGE[1]) < 1
        for t in (-TRACK, TRACK):
            for g in (-0.75, 0.75):
                if bridge:
                    deep_girder(k, t + g, a + 0.2, b - 0.2, 3.65, TIE, 0.4)
                else:
                    cal.girder(k, t + g, a + 0.2, b - 0.2, TIE - 1.25, TIE)
            m = (a + b) / 2
            for zz in ((m - 3, m + 3) if not bridge else [a + 4 + i * 4.5 for i in range(9)]):
                y0 = 3.75 if bridge else TIE - 1.15
                k.beam('steel', (t - 0.75, y0, zz), (t + 0.75, TIE - 0.15, zz), 0.07, 0.012, (0, 0, 1))
                k.beam('steel', (t - 0.75, TIE - 0.15, zz), (t + 0.75, y0, zz), 0.07, 0.012, (0, 0, 1))
        for s in (-1, 1):
            if a >= PLAT[0] - 12 and b <= BRIDGE[1] + 1:
                for x in (EDGE + 0.35, OUTER - 0.25):
                    if bridge:
                        deep_girder(k, s * x, a + 0.2, b - 0.2, 3.55 if x > 5 else 4.3, DECK - 0.36,
                                    0.42 if x > 5 else 0.3, fascia=(x > 5) * s)
                    else:
                        cal.girder(k, s * x, a + 0.2, b - 0.2, TIE - 0.55, DECK - 0.36, small=True)
        if bridge:
            # Floor beams tying the deck girders together, visible from the
            # street as a ribbed soffit.
            z = a + 1.5
            while z < b - 1.0:
                k.box('steel', (-OUTER + 0.3, 4.25, z - 0.1), (OUTER - 0.3, 4.55, z + 0.1))
                z += 3.0


def deep_girder(k, x, z0, z1, y0, y1, fl, fascia=0):
    """Riveted plate girder with stiffeners every 1.5 m. A fascia girder
    (outer edge over the street) gets a cover plate and a drip cap."""
    k.box('steel', (x - 0.014, y0 + 0.035, z0), (x + 0.014, y1 - 0.035, z1))
    for y in (y0, y1 - 0.035):
        k.box('steel', (x - fl / 2, y, z0), (x + fl / 2, y + 0.035, z1))
    n = int((z1 - z0) / 1.5)
    for i in range(n + 1):
        z = z0 + (z1 - z0) * i / n
        for s in (-1, 1):
            if fascia and s == fascia and 0 < i < n:
                continue
            k.box('steel', (x + s * 0.014, y0 + 0.035, z - 0.06), (x + s * (fl / 2 - 0.02), y1 - 0.035, z + 0.06))
    if fascia:
        xo = x + fascia * (fl / 2 + 0.01)
        k.box('steel', (min(x + fascia * 0.014, xo), y0 + 0.2, z0), (max(x + fascia * 0.014, xo), y0 + 0.24, z1))
        k.box('steel', (min(xo, xo + fascia * 0.06), y1 - 0.05, z0), (max(xo, xo + fascia * 0.06), y1 + 0.02, z1))
        # Rivet lines read as thin ribs along the web.
        for yy in (y0 + 0.55, y1 - 0.45):
            k.box('steel', (min(x, x + fascia * 0.024), yy, z0), (max(x, x + fascia * 0.024), yy + 0.03, z1))


# ----------------------------------------------------------------- platform
def platform(k, s):
    z0, z1 = PLAT
    e, o = s * EDGE, s * OUTER
    lo, hi = min(e, o), max(e, o)
    tac = 0.61
    if s < 0:
        k.box('deck', (lo, DECK - 0.07, z0), (hi - tac, DECK, z1), skip=('bottom',))
        k.box('tactile', (hi - tac, DECK - 0.07, z0), (hi, DECK + 0.004, z1), skip=('bottom',))
    else:
        k.box('deck', (lo + tac, DECK - 0.07, z0), (hi, DECK, z1), skip=('bottom',))
        k.box('tactile', (lo, DECK - 0.07, z0), (lo + tac, DECK + 0.004, z1), skip=('bottom',))
    k.box('timber', (e - s * 0.02, DECK - 0.42, z0), (e + s * 0.06, DECK - 0.07, z1))
    k.box('trim', (o - s * 0.03, DECK - 0.38, z0), (o + s * 0.03, DECK - 0.02, z1))
    for z in (z0, z1):
        k.box('trim', (lo, DECK - 0.38, z - 0.03), (hi, DECK - 0.02, z + 0.03))
    z = z0 + 0.3
    while z < z1:
        k.box('timber', (lo + 0.05, DECK - 0.36, z - 0.04), (hi - 0.05, DECK - 0.07, z + 0.04), skip=('top',))
        z += 0.6
    # Outer railing: open at the stair landing (north-east) and the
    # elevator (south-west); the north ends meet the stair and vestibule.
    if s < 0:
        cal.railing(k, o, z0, STAIR_LAND[0], s)
        cal.railing_x(k, z1, lo, hi)
    else:
        cal.railing(k, o, z0, -36.2, s)
        cal.railing(k, o, -29.8, z1, s)
        cal.railing_x(k, z1, lo, hi)
    cal.railing_x(k, z0, lo, hi)
    # Windbreak glass along the outer railing near the stair.
    for i, za in enumerate((-8.0, -20.0, -56.0)):
        k.tag = f'prop-wind-{i}' if s < 0 else None
        k.box('glass', (o - s * 0.09 - 0.006, DECK + 0.1, za), (o - s * 0.09 + 0.006, DECK + 2.1, za + 4.6))
        k.tag = None
        for zz in (za, za + 4.6):
            k.box('galv', (o - s * 0.09 - 0.03, DECK, zz - 0.03), (o - s * 0.09 + 0.03, DECK + 2.15, zz + 0.03))
    cal.shelter(k, s, -46.4)
    for i, z in enumerate((-2.5, 6.0, -26.0, -56.0, -70.0, -88.0)):
        k.tag = f'prop-bench-{i}' if s < 0 else None
        cal.bench(k, s * (OUTER - 0.55), z, s)
    for i, z in enumerate((2.4, -12.5, -31.0, -62.0, -95.0)):
        k.tag = f'prop-bin-{i}' if s < 0 else None
        cal.bin_(k, s * (OUTER - 0.4), z)
    k.tag = None
    for i, z in enumerate((-15.5, -52.0, -80.0)):
        cal.poster_case(k, s * (OUTER - 0.5), z, (0, 1), (i * 2 + (s > 0) * 3) % 6)
    for z in (-100.0, -64.0, -34.0 if s < 0 else -44.0, -4.0, 11.0):
        cal.sign(k, s, z)
    # Fire extinguisher cabinets and call boxes on a few columns' bases.
    for z in (column_zs()[10], column_zs()[5]):
        x = s * 5.35
        k.box('red', (x - 0.12, DECK + 0.9, z + 0.15), (x + 0.12, DECK + 1.4, z + 0.29))


# ------------------------------------------------------------------- canopy
# Signs and arrival boards hung from the canopy's column-line beams
# (California reuses this canopy with its own).
SIGNS = ((-6.8, 1), (-60.0, 1), (8.6, 2), (-33.0, 2))
TRACKERS = (-20.3, -78.5)


def column_xs():
    return (-5.35, 5.35)


def ribs():
    z0, z1 = CANOPY
    n = int(round((z1 - z0) / 4.5))
    return [z0 + i * (z1 - z0) / n for i in range(n + 1)]


def column_zs():
    return [z for j, z in enumerate(ribs()) if j % 2 == 0 and PLAT[0] + 1 < z < PLAT[1] - 0.5]


def canopy(k):
    z0, z1 = CANOPY
    rz = ribs()
    xs = [-7.6 + i * 15.2 / 24 for i in range(25)]
    for j, z in enumerate(rz):
        rib(k, z, xs, heavy=(j % 2 == 0))
    for z in column_zs():
        for cx in column_xs():
            canopy_column(k, cx, z)
    # Longitudinal members: eave beams, column-line beams and purlins.
    for x in (-7.55, -5.35, -2.5, 2.5, 5.35, 7.55):
        y = roof_y(x) - 0.05
        d = 0.3 if abs(x) in (5.35, 7.55) else 0.18
        k.box('canopysteel', (x - 0.07, y - d, z0 - 0.2), (x + 0.07, y, z1 + 0.2))
    # Roof sheets on each side of the skylight, perforated soffit below.
    for i in range(len(xs) - 1):
        xa, xb = xs[i], xs[i + 1]
        if -2.45 < (xa + xb) / 2 < 2.45:
            continue
        ya, yb = roof_y(xa), roof_y(xb)
        top = [(xa, ya + 0.06, z0 - 0.3), (xb, yb + 0.06, z0 - 0.3), (xb, yb + 0.06, z1 + 0.3), (xa, ya + 0.06, z1 + 0.3)]
        k.face('roof', top, (0, 1, 0), uv=[(z0 - 0.3, xa), (z0 - 0.3, xb), (z1 + 0.3, xb), (z1 + 0.3, xa)])
        bot = [(xa, ya - 0.002, z0 - 0.3), (xb, yb - 0.002, z0 - 0.3), (xb, yb - 0.002, z1 + 0.3), (xa, ya - 0.002, z1 + 0.3)]
        k.face('perforated', bot, (0, -1, 0), uv=[(z0, xa), (z0, xb), (z1, xb), (z1, xa)])
    # Skylight down the middle: glass over aluminium glazing bars.
    sk = [x for x in xs if -2.6 < x < 2.6]
    sk = [-2.5] + [x for x in sk if -2.45 < x < 2.45] + [2.5]
    for xa, xb in zip(sk, sk[1:]):
        ya, yb = roof_y(xa) + 0.12, roof_y(xb) + 0.12
        k.face('skylight', [(xa, ya, z0 - 0.3), (xb, yb, z0 - 0.3), (xb, yb, z1 + 0.3), (xa, ya, z1 + 0.3)], (0, -1, 0))
    for x in [-2.5 + i * 1.25 for i in range(5)]:
        y = roof_y(x) + 0.1
        k.box('alu', (x - 0.025, y - 0.08, z0 - 0.3), (x + 0.025, y + 0.02, z1 + 0.3))
    for z in [z0 + i * 1.5 for i in range(int((z1 - z0) / 1.5) + 1)]:
        prev = None
        for x in sk:
            p = (x, roof_y(x) + 0.08, z)
            if prev:
                k.beam('alu', prev, p, 0.04, 0.06, (0, 1, 0))
            prev = p
    # Upstand curbs either side of the skylight and the fascia at the eaves.
    for s in (-1, 1):
        x = s * 2.5
        k.box('canopysteel', (x - 0.06, roof_y(x) - 0.05, z0 - 0.3), (x + 0.06, roof_y(x) + 0.22, z1 + 0.3))
        xe = s * 7.62
        ye = roof_y(7.6)
        k.box('fascia', (min(xe, xe + s * 0.05), ye - 0.55, z0 - 0.35), (max(xe, xe + s * 0.05), ye + 0.12, z1 + 0.35))
        k.box('blue', (min(xe + s * 0.05, xe + s * 0.07), ye - 0.4, z0 - 0.35), (max(xe + s * 0.05, xe + s * 0.07), ye - 0.28, z1 + 0.35))
        # Gutter and downpipes at every other column.
        k.box('alu', (min(xe, xe - s * 0.18), ye - 0.12, z0 - 0.35), (max(xe, xe - s * 0.18), ye + 0.05, z1 + 0.35))
    for z in (z0 - 0.35, z1 + 0.35):
        prof = [(x, roof_y(x)) for x in xs]
        for (xa, ya), (xb, yb) in zip(prof, prof[1:]):
            k.face('fascia', [(xa, ya - 0.5, z), (xb, yb - 0.5, z), (xb, yb + 0.12, z), (xa, ya + 0.12, z)], (0, 0, 1 if z > 0 else -1))
    # Lighting: a continuous LED strip over each platform, speakers and
    # cameras on the column-line beams, signs and the arrival boards.
    for s in (-1, 1):
        x = s * 4.55
        y = roof_y(x) - 0.62
        for zz in rz[1:-1:2]:
            k.cyl('black', (x, roof_y(x) - 0.3, zz), (x, y + 0.06, zz), 0.008, 5)
        la, lb = max(PLAT[0], z0) + 2, min(PLAT[1], z1) - 1
        k.box('alu', (x - 0.09, y, la), (x + 0.09, y + 0.07, lb))
        k.box('ledstrip', (x - 0.07, y - 0.004, la), (x + 0.07, y, lb))
        for zz in rz[2:-1:4]:
            xs_ = s * 5.35
            k.box('black', (xs_ - 0.09, roof_y(xs_) - 0.62, zz + 1.0), (xs_ + 0.09, roof_y(xs_) - 0.35, zz + 1.3))
            k.lathe('black', (xs_, roof_y(xs_) - 0.36, zz - 1.0), [(0.0, 0.0), (0.06, 0.0), (0.07, -0.08), (0.05, -0.14), (0.0, -0.15)], 10)
        yh = roof_y(s * 5.35) - 0.36
        for zz, row in SIGNS:
            cal.hang_sign(k, s * 5.35, yh, zz, row)
        for zz in TRACKERS:
            cal.tracker(k, s * 5.35, yh, zz)


def rib(k, z, xs, heavy):
    """Curved I-section rib: flanges and web following the roof line, the
    web deepening toward the columns."""
    prev = None
    for x in xs:
        d = 0.24 + (0.26 if heavy else 0.14) * math.exp(-((abs(x) - 5.35) / 1.6) ** 2)
        yt = roof_y(x) - 0.05
        cur = (x, yt, yt - d)
        if prev:
            (x0, t0, b0), (x1, t1, b1) = prev, cur
            k.beam('canopysteel', (x0, t0, z), (x1, t1, z), 0.18, 0.022, (0, 1, 0))
            k.beam('canopysteel', (x0, b0, z), (x1, b1, z), 0.18, 0.022, (0, 1, 0))
            k.face('canopysteel', [(x0, b0, z), (x1, b1, z), (x1, t1, z), (x0, t0, z)], (0, 0, 1))
            k.face('canopysteel', [(x0, b0, z), (x1, b1, z), (x1, t1, z), (x0, t0, z)], (0, 0, -1))
        prev = cur


def canopy_column(k, x, z):
    """Tapered round column on a cast base, forking near the top into two
    raking arms that pick up the rib either side of the column line."""
    top = roof_y(x) - 0.55
    fork = top - 1.15
    k.lathe('canopysteel', (x, DECK, z), [(0.0, 0.0), (0.26, 0.0), (0.26, 0.03), (0.2, 0.06), (0.2, 0.09),
                                         (0.16, 0.14), (0.15, 0.22), (0.0, 0.22)], 16)
    k.cyl('canopysteel', (x, DECK + 0.2, z), (x, fork + 0.2, z), 0.15, 12, r1=0.12)
    for d in (-1, 1):
        xa = x + d * 1.3
        k.cyl('canopysteel', (x, fork, z), (xa, roof_y(xa) - 0.32, z), 0.075, 10, r1=0.06)
    k.cyl('canopysteel', (x, fork, z), (x, top + 0.3, z), 0.12, 12, r1=0.1)
    k.lathe('canopysteel', (x, fork - 0.02, z), [(0.0, 0.0), (0.16, 0.0), (0.16, 0.3), (0.0, 0.3)], 12)


# -------------------------------------------------------------------- stair
def stair(k):
    x0, x1 = STAIR_X
    zl0, zl1 = STAIR_LAND
    k.box('steel', (x0, DECK - 0.3, zl0), (OUTER * -1 + 0.01, DECK - 0.07, zl1))
    k.box('deck', (x0, DECK - 0.07, zl0), (-OUTER + 0.01, DECK, zl1), skip=('bottom',))
    flights = [(zl1, 21.0, DECK, 3.3), (22.5, STAIR_FOOT, 3.3, 0.0)]
    for za, zb, ya, yb in flights:
        n = round((ya - yb) / 0.18)
        run = (zb - za) / n
        for i in range(n):
            y = ya - (i + 1) * (ya - yb) / n
            z = za + i * run
            k.box('tread', (x0 + 0.08, y - 0.05, z), (x1 - 0.08, y, z + run), skip=('bottom',))
            k.box('nosing', (x0 + 0.08, y - 0.03, z + run - 0.05), (x1 - 0.08, y + 0.004, z + run + 0.01))
            k.box('riser', (x0 + 0.08, y, z + run), (x1 - 0.08, y + (ya - yb) / n - 0.05, z + run + 0.006), skip=('bottom', 'top'))
        for x in (x0, x1 - 0.08):
            pts = [(za, ya), (zb, yb), (zb, yb - 0.32), (za, ya - 0.32)]
            k.plate('canopysteel', (x, 0, 0), V((0, 0, 1)), V((0, 1, 0)), pts, 0.08)
        for x in (x0 + 0.04, x1 - 0.04):
            k.cyl('white', (x, ya + 0.95, za), (x, yb + 0.95, zb), 0.025, 8)
            n2 = max(2, int((zb - za) / 1.2))
            for i in range(n2 + 1):
                z = za + (zb - za) * i / n2
                y = ya + (yb - ya) * i / n2
                k.box('white', (x - 0.02, y, z - 0.02), (x + 0.02, y + 0.95, z + 0.02))
            k.quad('pickets', [(x, ya + 0.08, za), (x, yb + 0.08, zb), (x, yb + 0.9, zb), (x, ya + 0.9, za)],
                   ((0, 0), ((zb - za) / 1.22, 0), ((zb - za) / 1.22, 1), (0, 1)))
    k.box('steel', (x0, 3.0, 21.0), (x1, 3.25, 22.5))
    k.box('tread', (x0, 3.25, 21.0), (x1, 3.3, 22.5), skip=('bottom',))
    for z in (21.0, 22.5):
        for x in (x0 + 0.08, x1 - 0.08):
            k.box('canopysteel', (x - 0.07, 0.0, z - 0.07), (x + 0.07, 3.0, z + 0.07))
    for z in (zl0, zl1):
        k.box('canopysteel', (x0 + 0.01, 0.0, z - 0.07), (x0 + 0.15, DECK - 0.3, z + 0.07))
    # Landing railings: outer side and the south end.
    cal.railing(k, x0, zl0, zl1, -1)
    cal.railing_x(k, zl0, x0, -OUTER)
    # Curved roof over the stair, a smaller cousin of the platform canopy.
    rz0, rz1 = zl0 - 0.3, STAIR_FOOT + 0.5
    def ry(z):
        return stair_y(min(max(z, zl1), STAIR_FOOT)) + 2.7
    zs = [rz0, zl1, 21.0, 22.5, STAIR_FOOT, rz1]
    for a, b in zip(zs, zs[1:]):
        ya, yb = ry(a), ry(b)
        p = [V(q) for q in [(x0 - 0.2, ya, a), (x1 + 0.2, ya, a), (x1 + 0.2, yb, b), (x0 - 0.2, yb, b)]]
        k.face('roof', [q + V((0, 0.04, 0)) for q in p], (0, 1, 0))
        k.face('perforated', p, (0, -1, 0))
    for z in (zl0, zl1, 18.3, 21.0, 22.5, 25.2, STAIR_FOOT):
        y = stair_y(min(max(z, zl1), STAIR_FOOT))
        for x in (x0 + 0.04, x1 - 0.04):
            k.box('canopysteel', (x - 0.04, y, z - 0.04), (x + 0.04, ry(z), z + 0.04))
    k.quad('signs', [(x0 + 0.1, 0.04, STAIR_FOOT + 0.012), (x1 - 0.1, 0.04, STAIR_FOOT + 0.012),
                     (x1 - 0.1, 0.16, STAIR_FOOT + 0.012), (x0 + 0.1, 0.16, STAIR_FOOT + 0.012)],
           ((1, 0.1875), (0, 0.1875), (0, 0.25), (1, 0.25)))
    # Mosaic panels on the screen wall below the upper flight.
    k.quad('mural', [(x0 - 0.02, 0.0, 22.6), (x0 - 0.02, 0.0, 27.6), (x0 - 0.02, 2.5, 27.6), (x0 - 0.02, 2.5, 22.6)],
           ((0.0, 0), (0.5, 0), (0.5, 1), (0.0, 1)))


# ----------------------------------------------------------------- elevator
def elevator(k):
    """Glass lift shaft beside the south-west platform (the 2001 rebuild
    added elevators), with a machine-room cap and its own small canopy."""
    x0, x1, z0, z1 = OUTER + 0.2, OUTER + 2.6, -35.8, -30.2
    top = DECK + 3.4
    for x in (x0, x1):
        for z in (z0, z1):
            k.box('canopysteel', (x - 0.08, 0.0, z - 0.08), (x + 0.08, top + 0.6, z + 0.08))
    for y in (0.9, DECK, DECK + 2.4, top):
        k.box('canopysteel', (x0, y - 0.06, z0), (x1, y + 0.06, z0 + 0.1))
        k.box('canopysteel', (x0, y - 0.06, z1 - 0.1), (x1, y + 0.06, z1))
        k.box('canopysteel', (x1 - 0.1, y - 0.06, z0), (x1, y + 0.06, z1))
    for i, (a, b) in enumerate((((x0 + 0.1, 0.9, z0 + 0.02), (x1 - 0.1, top, z0 + 0.04)),
                                ((x0 + 0.1, 0.9, z1 - 0.04), (x1 - 0.1, top, z1 - 0.02)),
                                ((x1 - 0.04, 0.9, z0 + 0.1), (x1 - 0.02, top, z1 - 0.1)))):
        k.box('glass', a, b)
    k.box('steel', (x0, 0.0, z0), (x1, 0.9, z1))
    k.box('fascia', (x0 - 0.1, top + 0.6, z0 - 0.1), (x1 + 0.1, top + 1.5, z1 + 0.1))
    k.box('roof', (x0 - 0.15, top + 1.5, z0 - 0.15), (x1 + 0.15, top + 1.58, z1 + 0.15))
    # Car inside at platform level, doors facing the platform.
    k.box('stainless', (x0 + 0.25, DECK, z0 + 0.35), (x1 - 0.3, DECK + 2.3, z1 - 0.35))
    k.box('stainless', (x0 - 0.02, DECK, z0 + 0.6), (x0 + 0.04, DECK + 2.2, z1 - 0.6))
    k.box('black', (x0 + 0.04, DECK + 2.2, z0 + 0.6), (x0 + 0.06, DECK + 2.4, z1 - 0.6))


# --------------------------------------------------------------------- house
def edge_frame(a, b):
    A, B = V((a[0], 0, a[1])), V((b[0], 0, b[1]))
    L = (B - A).length
    f = (B - A) / L
    n = V((f.z, 0, -f.x))  # outward for this ring's winding
    rot = Matrix((f, V((0, 1, 0)), n)).transposed()
    return A, f, n, L, rot


def on_edge(A, f, n, t, y, out=0.0):
    return A + f * t + n * out + V((0, y, 0))


def house(k):
    ring = HOUSE
    inner = cal.inset(ring, 0.42)
    H = HOUSE_H
    edges = list(zip(ring, ring[1:] + ring[:1]))
    ins = list(zip(inner, inner[1:] + inner[:1]))
    plans = {
        # edge index: (outer material, openings (t0, t1, y0, y1, kind))
        0: ('deco', [(c - 0.95, c + 0.95, 1.0, 7.6, 'window') for c in (2.45, 5.25, 8.05, 10.85)]),
        1: ('deco', [(3.6, 7.4, 0.0, 3.3, 'doors')] + [(c - 0.9, c + 0.9, 1.0, 7.6, 'window') for c in (1.7, 9.6, 12.4)]),
        2: ('brick', []),
        3: ('brick', [(c - 0.7, c + 0.7, 4.2, 7.4, 'blind') for c in (3.0, 7.0, 11.0, 15.0)]),
        4: ('deco', [(1.4, 4.8, 0.0, 3.4, 'portal')]),
    }
    for i, ((a, b), (ia, ib)) in enumerate(zip(edges, ins)):
        mat, openings = plans[i]
        wall(k, a, b, ia, ib, H, openings, mat)
    # Plinth of polished green granite, cornice frieze, coping and parapet.
    outer2 = cal.inset(ring, -0.05)
    for i, (a, b) in enumerate(zip(outer2, outer2[1:] + outer2[:1])):
        deco = plans[i][0] == 'deco'
        cut = [o for o in plans[i][1] if o[4] in ('doors', 'portal')]
        A, f, n, L, rot = edge_frame(a, b)
        t = 0.0
        for o in sorted(cut) + [(L, L, 0, 0, '')]:
            if o[0] - t > 0.05:
                cal.wall_strip(k, 'granite' if deco else 'stone', (A + f * t).xz, (A + f * o[0]).xz, 0.0, 0.75, 0.08, 1)
            t = o[1]
        if deco:
            frieze(k, A, f, n, L, H - 1.0, H - 0.35)
        cal.wall_strip(k, 'stone' if not deco else 'decostone', a, b, H - 0.35, H + 0.25, 0.12, 1)
        cal.wall_strip(k, 'decostone', a, b, H + 0.25, H + 0.42, 0.18, 1)
    pylons(k)
    tower(k)
    k.prism('roofing', inner, H - 0.2, H + 0.25, top=True, bottom=False)
    hvac(k)
    marquee(k)
    blade(k)
    interior(k, inner)


def wall(k, a, b, ia, ib, H, openings, mat):
    """Wall between outer edge a-b and inner edge ia-ib, cut around its
    openings; the opening reveals are terra cotta."""
    A, f, n, L, rot = edge_frame(a, b)
    IA, IB = V((ia[0], 0, ia[1])), V((ib[0], 0, ib[1]))
    cuts = sorted(openings)
    t = 0.0
    pieces = []
    for o in cuts:
        pieces.append((t, o[0], 0.0, H))
        if o[2] > 0:
            pieces.append((o[0], o[1], 0.0, o[2]))
        pieces.append((o[0], o[1], o[3], H))
        t = o[1]
    pieces.append((t, L, 0.0, H))
    blinds = [o for o in cuts if o[4] == 'blind']
    for t0, t1, y0, y1 in pieces:
        if t1 - t0 < 0.01 or y1 - y0 < 0.01:
            continue
        p = [A + f * t0, A + f * t1]
        q = [IA + (IB - IA) * (t0 / L), IA + (IB - IA) * (t1 / L)]
        bot = [p[0], p[1], q[1], q[0]]
        pts = [c + V((0, y0, 0)) for c in bot] + [c + V((0, y1, 0)) for c in bot]
        rev = 'decostone' if mat == 'deco' else 'stone'
        k.hexa([None, rev, mat, rev, 'plaster', rev], pts)
    for t0, t1, y0, y1, kind in cuts:
        if kind == 'window':
            deco_window(k, A, f, n, rot, t0, t1, y0, y1)
        elif kind == 'doors':
            doors(k, A, f, n, rot, t0, t1, y1, closed=True)
        elif kind == 'portal':
            doors(k, A, f, n, rot, t0, t1, y1, closed=False)
        elif kind == 'blind':
            # Bricked-up 1895 arches: a recessed panel with a stone arch.
            mid = A + f * ((t0 + t1) / 2)
            w = t1 - t0
            k.obox('brick', mid - n * 0.06 + V((0, (y0 + y1) / 2, 0)), (w, y1 - y0, 0.02), rot)
            arc = [(math.cos(math.pi * i / 10) * w / 2, math.sin(math.pi * i / 10) * w * 0.35) for i in range(11)]
            for (u0, v0), (u1, v1) in zip(arc, arc[1:]):
                p0 = mid + f * u0 + V((0, y1 + v0, 0)) + n * 0.02
                p1 = mid + f * u1 + V((0, y1 + v1, 0)) + n * 0.02
                k.beam('stone', p0, p1, 0.12, 0.16, n)
            k.obox('stone', mid + n * 0.04 + V((0, y0 - 0.06, 0)), (w + 0.2, 0.12, 0.12), rot)


def deco_window(k, A, f, n, rot, t0, t1, y0, y1):
    """Tall steel window: a grid of small panes, a chevron spandrel at the
    floor line and a fluted terra-cotta head."""
    mid = A + f * ((t0 + t1) / 2)
    w = t1 - t0
    c = mid - n * 0.16
    for dy in (y0 + 0.04, y1 - 0.04):
        k.obox('bronze', c + V((0, dy, 0)), (w, 0.08, 0.1), rot)
    for dt in (-w / 2 + 0.04, w / 2 - 0.04):
        k.obox('bronze', c + f * dt + V((0, (y0 + y1) / 2, 0)), (0.08, y1 - y0, 0.1), rot)
    cols = 3
    for i in range(1, cols):
        dt = -w / 2 + w * i / cols
        k.obox('bronze', c + f * dt + V((0, (y0 + y1) / 2, 0)), (0.035, y1 - y0, 0.06), rot)
    sp0, sp1 = 3.7, 4.35  # spandrel band between the lower and upper lights
    y = y0 + 0.55
    while y < y1 - 0.2:
        if not (sp0 - 0.1 < y < sp1 + 0.1):
            k.obox('bronze', c + V((0, y, 0)), (w, 0.035, 0.06), rot)
        y += 0.55
    k.obox('glass', c + V((0, (y0 + sp0) / 2, 0)), (w - 0.08, sp0 - y0 - 0.06, 0.01), rot)
    k.obox('glass', c + V((0, (sp1 + y1) / 2, 0)), (w - 0.08, y1 - sp1 - 0.06, 0.01), rot)
    # Spandrel: chevron terra cotta, u over the panel width.
    p0 = mid - n * 0.1 + f * (-w / 2) + V((0, sp0, 0))
    p1 = mid - n * 0.1 + f * (w / 2) + V((0, sp0, 0))
    k.face('decotrim', [p0, p1, p1 + V((0, sp1 - sp0, 0)), p0 + V((0, sp1 - sp0, 0))], n,
           uv=[(0, 0.64), (w / 2.4, 0.64), (w / 2.4, 1.0), (0, 1.0)])
    # Sill and fluted head.
    k.obox('decostone', mid + n * 0.03 + V((0, y0 - 0.07, 0)), (w + 0.2, 0.14, 0.2), rot)
    h0 = mid + n * 0.015 + f * (-w / 2 - 0.1) + V((0, y1, 0))
    h1 = mid + n * 0.015 + f * (w / 2 + 0.1) + V((0, y1, 0))
    k.face('decotrim', [h0, h1, h1 + V((0, 0.5, 0)), h0 + V((0, 0.5, 0))], n,
           uv=[(0, 0.08), ((w + 0.2) / 2.4, 0.08), ((w + 0.2) / 2.4, 0.5), (0, 0.5)])


def doors(k, A, f, n, rot, t0, t1, y1, closed):
    """Bronze doors under a grilled transom. The front portal on Western
    stands open (the infected come in here); the plaza doors are shut."""
    mid = A + f * ((t0 + t1) / 2)
    w = t1 - t0
    c = mid - n * 0.18
    k.obox('bronze', c + V((0, y1 - 0.07, 0)), (w, 0.14, 0.3), rot)
    for dt in (-w / 2 + 0.06, w / 2 - 0.06):
        k.obox('bronze', c + f * dt + V((0, y1 / 2, 0)), (0.12, y1, 0.3), rot)
    k.obox('bronze', c + V((0, 2.5, 0)), (w, 0.1, 0.22), rot)
    pairs = 2
    leaf = (w - 0.12) / (pairs * 2)
    for i in range(pairs * 2):
        u = -w / 2 + 0.06 + leaf * (i + 0.5)
        if closed:
            p = c + f * u
            k.obox('bronze', p + V((0, 1.25, 0)), (leaf - 0.02, 2.45, 0.05), rot)
            k.obox('doorglass', p + V((0, 1.35, 0)) + n * 0.03, (leaf - 0.24, 1.7, 0.01), rot)
            k.obox('brass', p + f * (0.3 if i % 2 == 0 else -0.3) * (leaf / 0.8) + V((0, 1.05, 0)) + n * 0.05, (0.03, 0.4, 0.03), rot)
        else:
            # Leaves swung in against the reveals.
            side = -1 if i < pairs else 1
            hinge = c + f * (side * (w / 2 - 0.12)) - n * 0.05
            j = i if i < pairs else pairs * 2 - 1 - i
            p = hinge - n * (leaf * (j + 0.5)) - f * side * 0.06 * (j + 1)
            r2 = Matrix((n, V((0, 1, 0)), -f)).transposed()
            k.obox('bronze', p + V((0, 1.25, 0)), (leaf - 0.02, 2.45, 0.05), r2)
            k.obox('doorglass', p + V((0, 1.35, 0)), (leaf - 0.24, 1.7, 0.012), r2)
    # Transom grille: sunburst in bronze.
    tc = c + V((0, 2.55, 0))
    for i in range(9):
        a = math.pi * (i + 0.5) / 9
        p1 = tc + f * (math.cos(a) * (w / 2 - 0.1)) + V((0, math.sin(a) * (y1 - 2.65), 0))
        k.beam('bronze', tc, p1, 0.03, 0.04, n)
    k.obox('glass', tc + V((0, (y1 - 2.55) / 2, 0)), (w - 0.1, y1 - 2.6, 0.01), rot)
    # Fluted terra-cotta surround.
    for dt in (-w / 2 - 0.22, w / 2 + 0.22):
        k.obox('decostone', mid + f * dt + n * 0.06 + V((0, (y1 + 0.75) / 2, 0)), (0.4, y1 - 0.75, 0.14), rot)
    k.obox('decostone', mid + n * 0.06 + V((0, y1 + 0.2, 0)), (w + 0.84, 0.4, 0.14), rot)


def frieze(k, A, f, n, L, y0, y1):
    p0 = A + n * 0.06 + V((0, y0, 0))
    p1 = A + f * L + n * 0.06 + V((0, y0, 0))
    k.face('decotrim', [p0, p1, p1 + V((0, y1 - y0, 0)), p0 + V((0, y1 - y0, 0))], n,
           uv=[(0, 0.64), (L / 2.4, 0.64), (L / 2.4, 1.0), (0, 1.0)])


# Note: the 'letters' faces below come out with u running right to left
# as seen from outside; western.ts mirrors the texture (tile [-1, 1]).
# Flip both together if these UVs are ever corrected.
def pylons(k):
    """Fluted piers between the bays of the two terra-cotta fronts, rising
    past the parapet in stepped tops: the Deco skyline of the house."""
    ring = HOUSE
    for i, ts in ((0, (0.0, 1.05, 3.85, 6.65, 9.45, 12.25, 14.0)), (4, (0.0, 0.6, 5.6, 6.2))):
        a, b = ring[i], ring[(i + 1) % len(ring)]
        A, f, n, L, rot = edge_frame(a, b)
        for j, t in enumerate(ts):
            t = min(max(t, 0.3), L - 0.3)
            corner = j in (0, len(ts) - 1)
            w = 0.7 if corner else 0.5
            top = HOUSE_H + (1.7 if corner else 0.9)
            p = A + f * t + n * 0.12
            k.obox('flutes', p + V((0, (0.75 + top) / 2, 0)), (w, top - 0.75, 0.3), rot)
            for s, (dy, dw) in enumerate(((0.0, 0.16), (0.32, 0.08))):
                k.obox('decostone', p + V((0, top + dy + 0.16, 0)), (w + dw, 0.32, 0.3 + dw), rot)
    # The corner tower at Western and the plaza: taller, with lettering.
    A, f, n, L, rot = edge_frame(ring[4], ring[0])
    k.obox('deco', V((ring[0][0], 0, ring[0][1])) + V((0, HOUSE_H + 1.4, 0)) - f * 0.2, (1.4, 2.8, 1.4), rot)
    for dy, s in ((HOUSE_H + 2.8, 1.6), (HOUSE_H + 3.05, 1.25), (HOUSE_H + 3.3, 0.9)):
        k.obox('decostone', V((ring[0][0], 0, ring[0][1])) + V((0, dy + 0.12, 0)) - f * 0.2, (s, 0.25, s), rot)
    # Lettering over the portal and along the plaza front.
    def band(i, t0, t1, y0, y1, v0, v1, d=0.13):
        a, b = ring[i], ring[(i + 1) % len(ring)]
        A, f, n, L, rot = edge_frame(a, b)
        p0 = A + f * t0 + n * d + V((0, y0, 0))
        p1 = A + f * t1 + n * d + V((0, y0, 0))
        k.face('letters', [p0, p1, p1 + V((0, y1 - y0, 0)), p0 + V((0, y1 - y0, 0))], n,
               uv=[(0, v0), (1, v0), (1, v1), (0, v1)])
    band(4, 0.62, 5.58, 5.0, 5.62, 0.75, 1.0)


def tower(k):
    """The front on Western rises into a stepped tower over the portal,
    WESTERN across its face: what the platform sees past the tracks."""
    a, b = HOUSE[4], HOUSE[0]
    A, f, n, L, rot = edge_frame(a, b)
    D = 3.4
    y0, y1 = HOUSE_H - 0.2, HOUSE_H + 3.4
    foot = [A, A + f * L, A + f * L - n * D, A - n * D]
    ring = [(p.x, p.z) for p in foot]
    for (p0, p1) in zip(foot, foot[1:] + foot[:1]):
        d = p1 - p0
        out = V((d.z, 0, -d.x)).normalized()
        k.face('deco', [p0 + V((0, y0, 0)), p1 + V((0, y0, 0)), p1 + V((0, y1, 0)), p0 + V((0, y1, 0))], out)
    k.prism('roofing', ring, y1, y1 + 0.01, top=True)
    # Two setbacks with fluted fins, a lettering panel and a crown.
    for i, (dy, inset_) in enumerate(((y1, 0.5), (y1 + 0.9, 1.1))):
        p = [A + f * inset_ - n * 0.2, A + f * (L - inset_) - n * 0.2, A + f * (L - inset_) - n * (D - 0.4), A + f * inset_ - n * (D - 0.4)]
        r2 = [(q.x, q.z) for q in p]
        k.prism('decostone', r2, dy, dy + 0.9, top=True)
    for t in (0.35, L - 0.35):
        p = A + f * t + n * 0.14
        k.obox('flutes', p + V((0, (HOUSE_H + y1 + 1.9) / 2, 0)), (0.62, y1 + 1.9 - HOUSE_H, 0.34), rot)
        k.obox('decostone', p + V((0, y1 + 2.05, 0)), (0.78, 0.3, 0.46), rot)
    p0 = A + f * 0.75 + n * 0.02 + V((0, HOUSE_H + 0.75, 0))
    p1 = A + f * (L - 0.75) + n * 0.02 + V((0, HOUSE_H + 0.75, 0))
    hgt = (L - 1.5) / 5.33
    k.face('letters', [p0, p1, p1 + V((0, hgt, 0)), p0 + V((0, hgt, 0))], n,
           uv=[(0, 0.375), (1, 0.375), (1, 0.75), (0, 0.75)])
    for y in (HOUSE_H + 0.6, HOUSE_H + 0.9 + hgt):
        k.obox('decostone', A + f * (L / 2) + n * 0.06 + V((0, y, 0)), (L - 1.3, 0.14, 0.14), rot)


def marquee(k):
    """Sidewalk canopy over the Western portal: a slab on bronze rods with
    downlights, its fascia carrying the open-hours band."""
    a, b = HOUSE[4], HOUSE[0]
    A, f, n, L, rot = edge_frame(a, b)
    t0, t1 = 0.6, L - 0.6
    d0, d1 = 0.1, 2.3
    y0, y1 = 3.75, 4.0
    corners = [A + f * t0 + n * d0, A + f * t1 + n * d0, A + f * t1 + n * d1, A + f * t0 + n * d1]
    k.face('soffitpanel', [c + V((0, y0, 0)) for c in corners], (0, -1, 0))
    k.face('roof', [c + V((0, y1, 0)) for c in corners], (0, 1, 0))
    p0, p1 = corners[3], corners[2]
    k.face('letters', [p0 + V((0, y0 - 0.1, 0)), p1 + V((0, y0 - 0.1, 0)), p1 + V((0, y1 + 0.05, 0)), p0 + V((0, y1 + 0.05, 0))], n,
           uv=[(0, 0.25), (1, 0.25), (1, 0.375), (0, 0.375)])
    for c0, c1 in ((corners[0], corners[3]), (corners[1], corners[2])):
        k.face('bronze', [c0 + V((0, y0 - 0.1, 0)), c1 + V((0, y0 - 0.1, 0)), c1 + V((0, y1 + 0.05, 0)), c0 + V((0, y1 + 0.05, 0))], f)
    for t in (t0 + 0.4, t1 - 0.4):
        k.cyl('bronze', A + f * t + n * (d1 - 0.15) + V((0, y1, 0)), A + f * t + n * 0.05 + V((0, 6.2, 0)), 0.02, 6)
    for i in range(5):
        t = t0 + 0.5 + i * (t1 - t0 - 1.0) / 4
        for d in (0.8, 1.7):
            p = A + f * t + n * d + V((0, y0 - 0.005, 0))
            k.obox('lightpanel', p, (0.22, 0.01, 0.22), rot)


def blade(k):
    """Vertical blade sign at the corner, reading WESTERN down its length."""
    a, b = HOUSE[4], HOUSE[0]
    A, f, n, L, rot = edge_frame(a, b)
    c = V((HOUSE[0][0], 0, HOUSE[0][1])) + n * 1.05 - f * 0.25
    y0, y1 = 4.6, 9.9
    k.obox('bronze', c + V((0, (y0 + y1) / 2, 0)), (0.22, y1 - y0, 1.0), Matrix((n, V((0, 1, 0)), -f)).transposed())
    for s in (-1, 1):
        q = c + f * (s * 0.115)
        p = [q + n * (-0.42) + V((0, y0 + 0.15, 0)), q + n * 0.42 + V((0, y0 + 0.15, 0)),
             q + n * 0.42 + V((0, y1 - 0.15, 0)), q + n * (-0.42) + V((0, y1 - 0.15, 0))]
        k.face('blade', p, f * s, uv=[(0, 0), (1, 0), (1, 1), (0, 1)] if s > 0 else [(1, 0), (0, 0), (0, 1), (1, 1)])
    for y in (y0 + 0.05, y1 - 0.05):
        k.beam('bronze', c - n * 0.8 + V((0, y, 0)), c + V((0, y, 0)), 0.06, 0.06)


def hvac(k):
    for (x, z) in ((12.0, 28.0), (8.5, 33.0)):
        y = HOUSE_H - 0.2
        k.box('galv', (x - 0.9, y, z - 0.7), (x + 0.9, y + 1.0, z + 0.7))
        k.box('signpost', (x - 0.8, y + 1.0, z - 0.6), (x + 0.8, y + 1.05, z + 0.6))


def interior(k, inner):
    gx, gy, gz = GATE
    room = cal.inset(HOUSE, 0.44)
    # Floor, glazed tile wainscot, plaster above with a frieze.
    k.prism('terrazzo', room, FLOOR - 0.03, FLOOR, top=True)
    # The wainscot stops either side of the open portal (edge 4).
    A4, f4, n4, L4, _ = edge_frame(HOUSE[4], HOUSE[0])
    for i, (a, b) in enumerate(zip(room, room[1:] + room[:1])):
        runs = [(a, b)]
        if i == 4:
            P, Q = V((a[0], 0, a[1])), V((b[0], 0, b[1]))
            L = (Q - P).length
            def at(t):
                u = (A4 + f4 * t - P).dot((Q - P) / L)
                p = P + (Q - P) * (u / L)
                return (p.x, p.z)
            runs = [(a, at(1.4)), (at(4.8), b)]
        for a, b in runs:
            cal.wall_strip(k, 'deco', a, b, FLOOR, 2.4, 0.02, -1)
            cal.wall_strip(k, 'granite', a, b, FLOOR, 0.18, 0.04, -1)
            cal.wall_strip(k, 'decostone', a, b, 2.4, 2.55, 0.05, -1)
        cal.wall_strip(k, 'decostone', a, b, HALL_H - 0.5, HALL_H - 0.35, 0.08, -1)
    # Coffered ceiling: beams on a 1.8 m grid clipped to the room.
    k.prism('plaster', room, HALL_H + 0.3, HALL_H + 0.301, top=False, bottom=True)
    step = 1.8
    xs = [i * step + 4.0 for i in range(8)]
    zs = [i * step + 19.5 for i in range(13)]
    for x in xs:
        for za, zb in spans(room, x, axis='z'):
            k.box('coffer', (x - 0.12, HALL_H, za), (x + 0.12, HALL_H + 0.3, zb))
    for z in zs:
        for xa, xb in spans(room, z, axis='x'):
            k.box('coffer', (xa, HALL_H, z - 0.12), (xb, HALL_H + 0.3, z + 0.12))
    for xa, xb in zip(xs, xs[1:]):
        for za, zb in zip(zs, zs[1:]):
            cx, cz = (xa + xb) / 2, (za + zb) / 2
            if cal.inside(room, (cx, cz), 0.9):
                k.box('lightpanel', (cx - 0.42, HALL_H + 0.29, cz - 0.42), (cx + 0.42, HALL_H + 0.295, cz + 0.42))
    # Two stepped Deco chandeliers.
    for (x, z) in ((10.2, 24.0), (9.0, 33.2)):
        k.cyl('bronze', (x, HALL_H, z), (x, HALL_H - 1.2, z), 0.02, 6)
        k.lathe('bronze', (x, HALL_H - 1.2, z), [(0.0, 0.0), (0.3, 0.0), (0.32, -0.06), (0.5, -0.1), (0.52, -0.18), (0.0, -0.2)], 20)
        k.lathe('glow', (x, HALL_H - 1.4, z), [(0.0, 0.0), (0.5, 0.0), (0.42, -0.3), (0.3, -0.5), (0.0, -0.55)], 20)
        k.lathe('bronze', (x, HALL_H - 1.95, z), [(0.0, 0.0), (0.12, 0.0), (0.05, -0.15), (0.0, -0.2)], 10)
    # Turnstile cabinets (as at California) on the plane z = gz.
    for i in range(7):
        x = gx + (i - 3) * 1.41
        k.box('black', (x - 0.16, FLOOR, gz - 0.64), (x + 0.16, FLOOR + 0.08, gz + 0.64))
        k.box('stainless', (x - 0.14, FLOOR + 0.08, gz - 0.62), (x + 0.14, FLOOR + 0.9, gz + 0.62))
        for d in (-1, 1):
            k.box('blue', (x + d * 0.141 - 0.002, FLOOR + 0.62, gz - 0.6), (x + d * 0.141 + 0.002, FLOOR + 0.7, gz + 0.6))
        k.hexa(['black'] * 6, [(x - 0.15, FLOOR + 0.9, gz - 0.64), (x + 0.15, FLOOR + 0.9, gz - 0.64), (x + 0.15, FLOOR + 0.9, gz + 0.64),
                               (x - 0.15, FLOOR + 0.9, gz + 0.64), (x - 0.15, FLOOR + 1.0, gz - 0.64), (x + 0.15, FLOOR + 1.0, gz - 0.64),
                               (x + 0.15, FLOOR + 1.06, gz + 0.64), (x - 0.15, FLOOR + 1.06, gz + 0.64)])
        k.box('reader', (x - 0.11, FLOOR + 1.0, gz + 0.12), (x + 0.11, FLOOR + 1.07, gz + 0.42))
        k.box('screen', (x - 0.06, FLOOR + 1.071, gz + 0.18), (x + 0.06, FLOOR + 1.075, gz + 0.36))
        k.box('screen', (x - 0.07, FLOOR + 0.97, gz - 0.645), (x + 0.07, FLOOR + 1.0, gz - 0.641))
    # Railings from the end cabinets to the walls.
    xa, xb = spans(room, gz, axis='x')[0]
    for r0, r1 in ((xa, gx - 4.4), (gx + 4.4, xb)):
        k.box('brass', (r0, FLOOR + 0.95, gz - 0.03), (r1, FLOOR + 1.0, gz + 0.03))
        n = max(1, int((r1 - r0) / 0.9))
        for i in range(n + 1):
            x = r0 + 0.1 + (r1 - r0 - 0.2) * i / n
            k.box('brass', (x - 0.025, FLOOR, gz - 0.025), (x + 0.025, FLOOR + 0.95, gz + 0.025))
    # Fare machines on the north-east wall of the unpaid hall.
    xw = spans(room, 32.0, axis='x')[0][0]
    for z in (31.4, 32.6, 33.8):
        k.box('vend', (xw, FLOOR, z - 0.5), (xw + 0.7, FLOOR + 1.85, z + 0.5))
        k.box('screen', (xw + 0.71, FLOOR + 1.1, z - 0.3), (xw + 0.72, FLOOR + 1.5, z + 0.3))
    # Wayfinding signs over the gates, both faces.
    k.box('signpost', (gx - 2.05, 2.97, gz), (gx + 2.05, 3.58, gz + 0.05))
    k.quad('signs', [(gx + 2.0, 3.0, gz - 0.02), (gx - 2.0, 3.0, gz - 0.02), (gx - 2.0, 3.55, gz - 0.02), (gx + 2.0, 3.55, gz - 0.02)],
           ((0, 0.375), (1, 0.375), (1, 0.5), (0, 0.5)))
    k.quad('signs', [(gx - 2.0, 3.0, gz + 0.07), (gx + 2.0, 3.0, gz + 0.07), (gx + 2.0, 3.55, gz + 0.07), (gx - 2.0, 3.55, gz + 0.07)],
           ((0, 0.25), (1, 0.25), (1, 0.375), (0, 0.375)))
    for dx in (-1.6, 1.6):
        k.cyl('black', (gx + dx, 3.58, gz + 0.025), (gx + dx, HALL_H, gz + 0.025), 0.01, 5)
    # A Deco clock over the paid lobby, on the north-east wall.
    xw2 = spans(room, 25.0, axis='x')[0][0]
    k.cyl('bronze', (xw2 - 0.01, 4.4, 25.0), (xw2 + 0.08, 4.4, 25.0), 0.62, 32)
    k.quad('clock', [(xw2 + 0.085, 3.86, 25.54), (xw2 + 0.085, 3.86, 24.46), (xw2 + 0.085, 4.94, 24.46), (xw2 + 0.085, 4.94, 25.54)])
    # Posters above the wainscot along the north-east wall.
    for j, z in enumerate((21.0, 36.0)):
        xw3 = spans(room, z, axis='x')[0][0]
        k.box('black', (xw3, 2.75, z - 0.36), (xw3 + 0.04, 4.0, z + 0.36))
        u0, u1 = (j + 3) / 6, (j + 4) / 6
        k.quad('posters', [(xw3 + 0.042, 2.79, z + 0.32), (xw3 + 0.042, 2.79, z - 0.32),
                           (xw3 + 0.042, 3.96, z - 0.32), (xw3 + 0.042, 3.96, z + 0.32)],
               ((u0, 0), (u1, 0), (u1, 1), (u0, 1)))
    # Benches along the plaza-side wall of the unpaid hall.
    for i, (x, z) in enumerate(((13.6, 31.2),)):
        k.tag = 'prop-bench-h'
        for dz in (-0.7, 0.7):
            k.box('bronze', (x - 0.6 + dz, FLOOR, z - 0.22), (x - 0.55 + dz, FLOOR + 0.42, z + 0.22))
        k.box('bench', (x - 1.4, FLOOR + 0.42, z - 0.24), (x + 0.2, FLOOR + 0.48, z + 0.24))
        k.tag = None


def spans(ring, c, axis):
    """Intervals inside the ring along the line x = c (axis 'z') or z = c."""
    hits = []
    m = len(ring)
    for i in range(m):
        (x0, z0), (x1, z1) = ring[i], ring[(i + 1) % m]
        if axis == 'z':
            if (x0 - c) * (x1 - c) < 0:
                hits.append(z0 + (c - x0) * (z1 - z0) / (x1 - x0))
        else:
            if (z0 - c) * (z1 - c) < 0:
                hits.append(x0 + (c - z0) * (x1 - x0) / (z1 - z0))
    hits.sort()
    return [(hits[i], hits[i + 1]) for i in range(0, len(hits) - 1, 2)]


# -------------------------------------------------------------------- ground
APRON = [(-10.5, curb_z(-10.5, -8.5)), (9.0, curb_z(9.0, -8.5)), (28.0, curb_z(9.0, -8.5)), (28.0, 40.0), (-10.5, 44.0)]


def ground(k):
    """The west sidewalk of Western, the walk under the tracks and the plaza
    south of the house, raised a curb above the street."""
    k.prism('apron', APRON, -0.13, 0.0, top=True)
    # Curb face along Western.
    a, b = APRON[0], APRON[1]
    k.face('curb', [(a[0], -0.13, a[1]), (b[0], -0.13, b[1]), (b[0], 0.0, b[1]), (a[0], 0.0, a[1])], (-0.64, 0, -0.77))
    # Mosaic wall at the foot of 2403 W Homer, facing the tracks.
    k.box('stone', (-10.6, 0.0, 30.0), (-10.3, 2.7, 42.0))
    k.quad('mural', [(-10.29, 0.15, 42.0), (-10.29, 0.15, 30.0), (-10.29, 2.55, 30.0), (-10.29, 2.55, 42.0)],
           ((0.5, 0), (1.0, 0), (1.0, 1), (0.5, 1)))
    # Bollards along the curb, bike racks, a bus shelter and street lights.
    for i in range(7):
        x = -8.0 + i * 2.6
        z = curb_z(x, -9.3)
        k.cyl('black', (x, 0.0, z), (x, 0.95, z), 0.09, 12)
    for i in range(5):
        z = 34.0 + i * 0.9
        path = [(-2.5, 0.0, z), (-2.5, 0.75, z), (-2.25, 0.95, z), (-1.95, 0.95, z), (-1.7, 0.75, z), (-1.7, 0.0, z)]
        k.tube('galv', path, 0.025, 6)
    bus_shelter(k, 15.5, curb_z(15.5, -11.5))
    for x in (-6.0, 20.0):
        street_light(k, x, curb_z(x, -9.0))
    # Plaza: planters with benches, south of the house.
    for (x, z) in ((19.0, 14.0), (23.5, 20.0)):
        k.box('decostone', (x - 1.2, 0.0, z - 1.2), (x + 1.2, 0.55, z + 1.2))
        k.box('soil', (x - 1.05, 0.5, z - 1.05), (x + 1.05, 0.52, z + 1.05))


def bus_shelter(k, x, z):
    """Glass bus shelter on the west sidewalk, open toward the street."""
    A = V((x, 0, z))
    f = V((NORTH[0], 0, NORTH[1]))  # along Western
    n = V((-EAST[0], 0, -EAST[1]))  # away from the street
    rot = Matrix((f, V((0, 1, 0)), n)).transposed()
    L, D, H = 3.6, 1.4, 2.4
    for t in (-L / 2, L / 2):
        for d in (0.0, D):
            k.obox('galv', A + f * t + n * d + V((0, H / 2, 0)), (0.07, H, 0.07), rot)
    k.obox('roof', A + n * (D / 2) + V((0, H + 0.05, 0)), (L + 0.3, 0.1, D + 0.5), rot)
    k.tag = 'prop-pane-bus'
    k.obox('glass', A + n * D + V((0, 1.25, 0)), (L - 0.1, 2.1, 0.012), rot)
    k.tag = None
    for t in (-L / 2, L / 2):
        k.obox('glass', A + f * t + n * (D / 2) + V((0, 1.25, 0)), (0.012, 2.1, D - 0.1), rot)
    k.obox('black', A + f * (L / 2 - 0.05) + n * (D / 2) + V((0, 1.2, 0)), (0.16, 1.9, 1.15), rot)
    k.obox('bench', A + n * (D - 0.3) + V((0, 0.45, 0)), (2.0, 0.05, 0.4), rot)


def street_light(k, x, z):
    n = V((EAST[0], 0, EAST[1]))  # toward the street
    base = V((x, 0, z))
    k.cyl('galv', base, base + V((0, 8.0, 0)), 0.11, 10, r1=0.07)
    arm = [base + V((0, 7.6, 0)), base + n * 1.2 + V((0, 8.2, 0)), base + n * 2.4 + V((0, 8.3, 0))]
    k.tube('galv', arm, 0.045, 6)
    head = base + n * 2.6 + V((0, 8.25, 0))
    rot = Matrix((n, V((0, 1, 0)), n.cross(V((0, 1, 0))))).transposed()
    k.obox('galv', head, (0.75, 0.16, 0.34), rot)
    k.obox('bulb', head - V((0, 0.085, 0)), (0.55, 0.01, 0.24), rot)
