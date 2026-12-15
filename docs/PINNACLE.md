# The pinnacle pass

The owner's brief (December 2026): make every station much more beautiful,
smooth and realistic; recreate the blocks around each station faithfully
from photos and let the player move around them; make the city backdrop
beautiful under the blue sky; better rails and models; smarter zombies; a
more dynamic world; more guns, modelled less blocky and closer to life; and
research the next station toward downtown. Style-wise this is the pinnacle.

What the owner already likes, and we keep and push further:

- **Western's platform canopy.** One long white canopy with a skylight down
  the middle, tree columns, perforated soffit and LED strips. That design
  language becomes the house style for every station (see below).
- **The ink outlines** on models (the `ink` term in `daylight.ts` and
  `cinema.ts`). Keep them, make them depth-aware and slightly coloured.
- **The × hit marker** (body, head, kill). Keep it exactly.
- **Fidelity target:** PS4-generation and modern: baked GI, PBR detail,
  soft shadows, AO, bloom, graded colour, readable silhouettes.

## Visual language

One look across the line, adapted per station:

| Element | Rule |
| --- | --- |
| Canopies | Western's: white standing-seam roof, central skylight strip, tapered tree columns, perforated soft-white soffit, warm LED lines. California's canopy is rebuilt this way; Damen's follows. Logan Square (underground) gets the same vocabulary inside: white coffered ceiling bands, continuous light lines, the same column profile. |
| Light | Baked lightmaps for GI and AO, dynamic sun for shadows on moving things, cool blue sky fill, warm bounce off pavement and brick (Mirror's Edge 2008 as reference). |
| Outlines | Depth- and normal-based ink, thinner and lighter with distance, tinted by the surface colour rather than flat black, off the first-person gun. |
| Materials | 1024 px PBR sets with normal and roughness for hero surfaces (platform, canopy, brick, steel, concrete), 512 px elsewhere, detail normal tiling up close, edge wear masks. |
| Geometry | Bevelled edges and weighted normals on everything the player can touch or stand next to. No visible 90° box edges on hero props. |
| Sky | The blue gradient sky stays. Add slow moving cloud layers, a sun glow, and aerial perspective that turns distance blue. |

## Phases

Each phase ends with `npm run build`, `npm test`, the offline check,
screenshots from the same camera positions as the previous build, a merge to
`main` and a publish. Performance is checked against the budgets in
`AGENTS.md` on the same benchmark route.

### 1. Smarter zombies

- **Perception:** each infected hears gunfire (range by weapon), sees the
  player along a clear line, and remembers the last place it saw them.
- **Roles:** walkers press on the survivors; runners hunt the player and
  flank; brutes push through barricades and lead pushes. A new **crawler**
  appears when legs are shot out.
- **Routes:** several routes per station (stairs, street, other platform,
  track bed). The pack splits so not everything funnels into one choke.
- **Movement:** smooth steering with separation and queuing, lunges at short
  range, staggers on heavy hits, stumbles on stairs, vaults turnstiles and
  low barriers, scatters from a thrown grenade and from a train.
- **Pacing:** a director that reads player health and kill speed and spaces
  surges, so waves feel tense rather than flat.

### 2. More guns, better models

- Rebuild every weapon in Blender with real proportions: receivers with
  chamfers and cuts, rails with slots, knurling, screws, ejection ports,
  separate magazines that drop on reload, moving bolts and slides.
  Bevel modifiers, weighted normals, baked AO and curvature for edge wear.
- New weapons (original designs, Chicago street names as now): a revolver,
  a compact SMG, a lever-action rifle, a belt-fed LMG, a double-barrel
  shotgun, a bullpup carbine. Unlocks spread across the whole run.
- Better feel: recoil patterns, sight picture per weapon, shell ejection,
  muzzle light, distinct sound layers.

### 3. Stations made beautiful

- California's canopy rebuilt in Western's style; platform furniture and
  signs brought to Western's level.
- Logan Square's mezzanine and platform re-lit with the same ceiling and
  light-line vocabulary; better tile, stone and steel materials.
- **Rails everywhere:** a shared track kit from the research: running rails
  on tie plates, open-deck ties at real spacing, the covered third rail,
  guard timbers, walkways and signal heads; ballast and drainage in the
  subway.
- Higher-detail railcars (7000-series and 2600-series references), and
  people with better clothes and hair.

### 4. Walkable, faithful surroundings

- Each station gets a street-level area of about 80 m around it, built
  from the photo research: the real corners, storefronts, signage styles,
  lamp posts, trees and the elevated structure overhead.
- The edges are closed with things that belong in a zombie outbreak:
  wrecked cars, a jack-knifed bus, police barriers, fencing. They are also
  routes the infected can come over.
- Logan Square: up the exit stairs to the plaza, the Illinois Centennial
  Monument, Milwaukee and Kedzie, the boulevard.
- Collision, floors and enemy routes are updated with each area, and the
  baked lighting covers the new ground.

### 5. City backdrop and a living world

- Skyline: more towers at their real bearings and heights, modelled as
  low-poly massing with window light patterns instead of one flat card, and
  layered haze.
- Moving clouds, flocks of birds, other trains passing on the far track,
  cars and buses that stop at the barricades, flickering lights, wind in the
  trees, paper and leaves blowing, sparks from damaged signs, water drips in
  the subway.

### 6. Damen

The next stop toward downtown after Western, the last elevated station
before the line dives into the Milwaukee-Dearborn subway. Built from the
research in `docs/research/`, with the house canopy style, its six-way
Milwaukee/North/Damen intersection and the Wicker Park towers around it,
and the subway portal beyond it. Added to `stationIds` and the ride.

## Order of work

1 and 2 are mostly code and Blender and need no new data, so they come
first while the research completes. 3 follows the research, then 4
station by station (Western, California, Logan Square), then 5, then 6.
