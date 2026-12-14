"""Convert City of Chicago building footprints to the California game frame."""
import json, math, sys

LAT0, LON0 = 41.921939, -87.69689
KX = 111320 * math.cos(math.radians(LAT0))
KY = 110950
BEARING = math.radians(309.4)  # viaduct toward the northwest
NW = (math.sin(BEARING), math.cos(BEARING))
SW = (math.sin(BEARING - math.pi / 2), math.cos(BEARING - math.pi / 2))


def game(lon, lat):
    e, n = (lon - LON0) * KX, (lat - LAT0) * KY
    return (round(e * SW[0] + n * SW[1], 2), round(e * NW[0] + n * NW[1] - 1.5, 2))


def main(path):
    out = []
    for b in json.load(open(path)):
        for poly in b['the_geom']['coordinates']:
            ring = [game(*c) for c in poly[0]]
            if ring[0] == ring[-1]:
                ring = ring[:-1]
            out.append(
                {
                    'ring': ring,
                    'stories': int(float(b.get('stories') or 0)),
                    'year': int(b.get('year_built') or 0),
                    'address': ' '.join(
                        x for x in (b.get('f_add1'), b.get('pre_dir1'), b.get('st_name1'), b.get('st_type1')) if x and x != '0'
                    ),
                    'name': b.get('bldg_name1') or '',
                }
            )
    json.dump(
        {
            'frame': 'x southwest, z northwest along the viaduct, metres',
            'north': [round(-NW[0] * 0 + SW[1], 4), round(NW[1], 4)],
            'buildings': out,
        },
        open('tools/data/california-blocks.json', 'w'),
        separators=(',', ':'),
    )
    print(len(out), 'footprints')


main(sys.argv[1])
