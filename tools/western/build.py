"""Build the Western station in Blender (bpy module), with California's
pipeline (tools/california/build.py) and Western's station and city.

  python3 tools/western/build.py preview [view…]   # Cycles stills
  QUALITY=1 python3 tools/western/build.py bake    # lightmaps + GLB

Western is lit at early afternoon in late spring: the sun high in the
south-south-west (azimuth 200, elevation 38 degrees), so the skylight
throws a bright band across the north-east platform and the canopy ribs
stripe it with shadow.
"""

import importlib.util

import bpy  # noqa: F401  (provides mathutils)
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
CAL = os.path.join(HERE, '..', 'california')
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
sys.path.insert(0, CAL)
sys.path.insert(0, HERE)
import station  # noqa: E402,F401  (Western's)
import city  # noqa: E402,F401  (California's code, Western's data)

_spec = importlib.util.spec_from_file_location('calbuild', os.path.join(CAL, 'build.py'))
b = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(b)

b.NAME = 'western'
b.OUT = os.environ.get('OUT', os.path.join(ROOT, 'src', 'assets', 'western'))
b.SUN_DIR = (0.741, 0.616, -0.268)
b.SUN_COLOR = (1.0, 0.93, 0.84)
b.SUN_STRENGTH = 5.0
b.SKY = ((0.17, 0.155, 0.13), (0.74, 0.79, 0.86), (0.14, 0.33, 0.86))
b.APRON = None
b.CLEAR = {'skylight', 'glass', 'doorglass'}
b.GLASS = {'glass', 'doorglass'}
b.ATLAS_SIZE = {'core': 4096, 'far': 2048, 'ground': 2048, 'city': 2048}
b.ALBEDO.update({
    'steel': (0.42, 0.3, 0.12), 'canopysteel': (0.78, 0.78, 0.77), 'alu': (0.6, 0.62, 0.63),
    'roof': (0.7, 0.71, 0.7), 'perforated': (0.66, 0.67, 0.67), 'fascia': (0.7, 0.71, 0.71),
    'skylight': (0.9, 0.93, 0.94), 'ledstrip': (1.0, 0.98, 0.94), 'red': (0.5, 0.03, 0.02),
    'deco': (0.8, 0.76, 0.66), 'decostone': (0.78, 0.74, 0.64), 'decotrim': (0.76, 0.72, 0.62),
    'flutes': (0.8, 0.76, 0.66), 'granite': (0.02, 0.035, 0.028), 'letters': (0.74, 0.72, 0.64),
    'blade': (0.55, 0.45, 0.28), 'bronze': (0.12, 0.07, 0.035), 'brass': (0.5, 0.36, 0.14),
    'terrazzo': (0.6, 0.53, 0.42), 'coffer': (0.72, 0.68, 0.6), 'glow': (1.0, 0.92, 0.75),
    'clock': (0.8, 0.78, 0.72), 'mural': (0.5, 0.45, 0.4), 'curb': (0.5, 0.49, 0.46),
    'soil': (0.08, 0.06, 0.04), 'soffitpanel': (0.7, 0.7, 0.68), 'brick': (0.3, 0.09, 0.05),
})
b.EMIT.update({'ledstrip': 3.0, 'glow': 5.0, 'lightpanel': 5.0})
b.BEVEL |= {'decostone', 'flutes', 'bronze', 'brass'}


def zone(atlas, c):
    if atlas == 'core' and not (-62.0 < c.z < 52.0 and -14.0 < c.x < 32.0):
        return 'far'
    return atlas


b.zone = zone
b.VIEWS = {
    'platform': ((-5.0, 8.2, 12.0), (-4.6, 7.6, -20.0)),
    'skyline': ((-4.4, 8.2, 8.0), (-1.0, 8.4, -120.0)),
    'house': ((-5.6, 8.2, 9.0), (9.0, 6.0, 26.0)),
    'front': ((-6.0, 1.7, 14.0), (7.0, 4.0, 22.0)),
    'stair': ((-8.4, 1.7, 33.0), (-8.4, 4.0, 18.0)),
    'under': ((-4.0, 1.7, 36.0), (6.0, 2.5, 20.0)),
    'hall': ((8.6, 1.65, 23.2), (12.0, 2.4, 32.0)),
    'gates': ((11.0, 1.65, 33.5), (11.0, 1.2, 24.0)),
    'street': ((-14.0, 1.7, -10.0), (6.0, 5.0, 10.0)),
    'aerial': ((-40.0, 34.0, 50.0), (4.0, 4.0, -10.0)),
    'high': ((-130.0, 95.0, 120.0), (0.0, 0.0, -30.0)),
}

if __name__ == '__main__':
    mode = sys.argv[1] if len(sys.argv) > 1 else 'preview'
    if mode == 'preview':
        b.preview(sys.argv[2:] or list(b.VIEWS))
    elif mode == 'bake':
        b.bake(sys.argv[2:] or None, float(os.environ.get('QUALITY', '1')))
