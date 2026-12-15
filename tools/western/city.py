"""Blocks around Western (Bucktown), from the City of Chicago footprints in
tools/data/western-blocks.json, built with California's city code.

Importing this module returns California's city module reconfigured for
Western: the data frame is shifted by +1.5 m in x so the viaduct centre
line (the 2001 canopy footprint, 1885 N Winnebago) is x = 0. Streets were
placed from the building lines along each street (see tools/data).
"""

import importlib.util
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
_spec = importlib.util.spec_from_file_location('city', os.path.join(HERE, '..', 'california', 'city.py'))
base = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(base)

base.SHIFT = 1.5
base.NORTH = (-0.7672, 0.6414)
base.EAST = (-0.6414, -0.7672)
base.DATA = os.path.join(HERE, '..', 'data', 'western-blocks.json')
# (name, kind, offset in the data frame, curb-to-curb width)
base.STREETS = [
    ('Western', 'ns', 2.0, 21.0),
    ('Milwaukee', 'z', -52.5, 13.0),
    ('Winnebago', 'z', 33.0, 11.0),
    ('Wilmot', 'z', -137.0, 9.8),
    ('Artesian', 'ns', -75.5, 9.8),
    ('Campbell', 'ns', -182.0, 9.8),
    ('Oakley', 'ns', 185.0, 9.8),
    ('Homer', 'ew', 61.0, 9.8),
    ('Cortland', 'ew', -66.0, 9.8),
    ('Moffat', 'ew', -142.0, 9.8),
    ('Armitage', 'ew', 173.0, 13.0),
    ('Bloomingdale', 'ew', -224.0, 9.8),
]
base.EXTENT = (-200.0, 220.0, -230.0, 190.0)
base.SHOPS = ('Milwaukee', 'Western')
base.NO_TREES = ('Milwaukee', 'Winnebago', 'Wilmot')
base.CENTER = (0.0, -20.0)

STATION = ('1912 N WESTERN AVE', '1885 N WINNEBAGO AVE')


def skip(b):
    return b['address'] in STATION


def adjust(ring):
    """Keep the blocks clear of the viaduct: the footprints along the
    alley overlap the platforms by a metre or so."""
    xs = [p[0] for p in ring]
    zs = [p[1] for p in ring]
    cx = sum(xs) / len(xs)
    cz = sum(zs) / len(zs)
    if cz < -125 or cz > 160:
        return ring
    clear = 8.6 if cz < 16 else 4.6
    if cx > 0 and min(xs) < clear:
        return [(max(x, clear), z) for x, z in ring]
    if cx < 0 and max(xs) > -clear:
        return [(min(x, -clear), z) for x, z in ring]
    return ring


def reserved(x, z):
    if abs(x) < 12 and -130 < z < 60:
        return True
    # The station house and its plaza on the west side of Western.
    return 2 < x < 30 and 0 < z < 48


def under(X, Z):
    import numpy as np
    # Walks under the viaduct and the plaza south of the station house.
    m = (np.abs(X) < 10.5) & (Z > -125) & (Z < 160)
    m |= (X > 4) & (X < 30) & (Z > 2) & (Z < 46)
    return m.astype(float)


_trees = base.trees


def trees(seed=7):
    # Street trees plus the two in the plaza planters.
    return _trees(seed) + [(19.0, 14.0, 0.8, 1), (23.5, 20.0, 0.75, 2)]


base.trees = trees
base.skip = skip
base.adjust = adjust
base.reserved = reserved
base.under = under
sys.modules[__name__] = base
