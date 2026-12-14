# California station source data

`california-blocks.json` holds building footprints within 320 m of the CTA
California (Blue Line) stop, converted to the game frame: metres, x toward
the southwest, z toward the northwest along the Blue Line viaduct (bearing
309.4°), origin 1.5 m southeast of the CTA stop coordinate (41.921939,
-87.69689). Each entry keeps the stories, year built and street address.

Sources (retrieved December 2026):

- City of Chicago Data Portal, Building Footprints (dataset syp8-uezg) and
  CTA 'L' (Rail) Lines (xbyr-jnvx) and 'L' Stops (8pix-ypme).
  https://data.cityofchicago.org — provided under the portal's terms of use.
- Station layout, materials and history: Chicago-L.org California station
  page by Graham Garfield and the Wikipedia article on the station. Their
  photographs were used only as modelling references and are not shipped.

Regenerate with `python3 tools/data/prepare.py <raw building json>`.
