# California station pipeline

The California (Blue Line) station is generated, not hand-modelled, so it
can be rebuilt from the real-world data in `tools/data`.

| Step | Command | Output |
| --- | --- | --- |
| Textures | `python3 tools/california/textures.py` | `src/assets/california/tex/*.webp` |
| Preview renders | `python3 tools/california/build.py preview [view…]` | Cycles stills in the scratch folder |
| Lightmaps + model | `QUALITY=1 python3 tools/california/build.py bake` | `src/assets/california/lm-*.webp`, `california.glb` |

Requirements: Python 3.13 with the `bpy` wheel (Blender 5.3 as a module,
`pip install bpy`), numpy and Pillow; Node for `gltfpack` (run through npx).

- `kit.py`: mesh helpers. Geometry is authored in game coordinates and
  merged per material, per lightmap atlas and per breakable prop.
- `station.py`: viaduct, track (shared with Western: running rails, inner
  guard rails, outer guard timbers, tie plates near the station, third rail
  on insulators under its cover board), side platforms, stairs, station
  house and the apron under the tracks. The canopy is Western's
  (`wide_canopy` runs `tools/western/station.py`'s `canopy` over
  `WIDE_CANOPY`); `src/stations/california.ts` mirrors its column lines.
- `city.py`: building massing and inferred streets for the blocks around
  the station (not built into the game yet).
- `build.py`: bevels, UVs in metres, lightmap UVs, three Cycles bakes per
  atlas (sky and lamps, sun bounce, sun shadow mask), denoising, GLB export
  and meshopt compression.

## Lighting contract

Lightmap RGB holds the sky and bounce irradiance as `sqrt(L / 4)`; alpha
holds the baked sun visibility. The game adds the sun in real time
(strength 4.5, direction `SUN_DIR`) and multiplies it by the darker of the
shadow map and the baked mask, so near shadows stay sharp and far ones are
still correct. Keep `SUN_DIR` and the sun strength in `build.py` and
`src/stations/california.ts` in step.

## Sources and licences

- Layout: City of Chicago Data Portal building footprints and CTA 'L'
  datasets (see `tools/data/README.md`), used under the portal's terms.
- Architecture and details: Chicago-L.org (Graham Garfield) and Wikipedia
  descriptions of the station, used as reference only; no photographs ship.
- CTA station header photos (transitchicago.com, station pages `calb` and
  `logs`), reference only: they settled the viaduct's gold paint, the
  house's brick, doors and canopy, and the blue-and-white name sign layout.
  The sign is redrawn, with a generic train glyph instead of the CTA mark.
- Neighbourhood: building heights and footprints as above; facades, roof
  clutter, trees and the downtown skyline (real tower bearings and heights)
  are procedural (`city.py`, `citytex.py`).
- All textures are procedural (this folder). Sign lettering uses Liberation
  Sans (SIL Open Font License 1.1).
- HUD type: Roboto Mono via Fontsource (SIL Open Font License 1.1).
