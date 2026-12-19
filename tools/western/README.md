# Western station pipeline

Western (Blue Line, O'Hare branch) is the next stop toward downtown from
California. It is built by California's pipeline: the scripts here import
`tools/california` and override its layout, palette, sun and atlas sizes.

| Step | Command | Output |
| --- | --- | --- |
| Footprints | `python3 tools/data/prepare.py <raw json> western` | `tools/data/western-blocks.json` |
| Textures | `python3 tools/western/textures.py` | `src/assets/western/tex/*.webp` |
| Skyline cards | `python3 tools/western/skyline.py western` and `... california` | `src/assets/<station>/tex/skyline-c.webp`, `skyline.json` |
| Street ground | `python3 tools/western/ground.py` | `src/assets/western/tex/cityground-c.webp` |
| Preview renders | `python3 tools/western/build.py preview [view…]` | Cycles stills in the scratch folder |
| Lightmaps + model | `QUALITY=1 python3 tools/western/build.py bake` | `src/assets/western/lm-*`, `western.glb`, `trees.json` |

Anything not in `src/assets/western/tex` (paint, concrete, timber, the
rooftop ring and tree cards) comes from California's texture sets.

- `station.py`: the viaduct with its deck-girder span over Western Avenue,
  two side platforms under one canopy with a skylight down the middle
  (tree columns, perforated soffit, LED strips), the stair from the
  north-east platform to the west sidewalk, the lift on the south-west
  side and the Art Deco station house: glazed terra-cotta fronts with
  fluted pylons and a lettered tower, a granite plinth, a bronze portal and
  marquee on Western, and inside a terrazzo hall with a coffered ceiling,
  chandeliers, turnstiles and fare machines. Its 1895 north wall stays red
  brick.
- `city.py`: Western's streets and blocks for California's city builder.
- `skyline.py`: downtown's towers at their real bearings and heights from
  Western, drawn as one haze-graded card.
- `build.py`: the overrides (sun 38 degrees up in the south-south-west,
  afternoon sky, skylight and windows let light into the bake).

## Gameplay contract

`src/stations/western.ts` mirrors the numbers in `station.py`: deck height,
stair flights, the house footprint and portal, the gate line and the
canopy column positions. Keep `SUN_DIR` and the sun strength in `build.py`
and `western.ts` in step.

## Sources and licences

- Layout: City of Chicago Data Portal building footprints and CTA 'L'
  datasets (see `tools/data/README.md`), used under the portal's terms.
- Architecture: Chicago-L.org (Graham Garfield) and Wikipedia descriptions
  of the station and its 2001 rebuild, used as reference only; no
  photographs of Western ship. The lettering, mosaic and murals are
  original designs.
- Tower positions and heights: public building data (Wikipedia).
