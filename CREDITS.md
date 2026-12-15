# Credits

## Photographs

Real CTA signage in the game comes from freely licensed photos on Wikimedia
Commons. `tools/photos/make.py` turns them into flat textures (perspective
correction, crop, slight contrast grade). The source photos are kept in
`tools/photos/src/`.

| Used for | Photo | Author | License |
| --- | --- | --- | --- |
| Rules of Conduct poster (California poster cases and station house, Logan Square ad cases) | [CTA Rules of Conduct (37852315304).jpg](https://commons.wikimedia.org/wiki/File:CTA_Rules_of_Conduct_(37852315304).jpg) | Eric Fischer | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) |
| Stainless notice board (California poster cases, Logan Square ad cases) | [Board of various CTA signs (38389601672).jpg](https://commons.wikimedia.org/wiki/File:Board_of_various_CTA_signs_(38389601672).jpg) | Eric Fischer | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) |
| Ventra fare machine fronts (California and Western station houses) | [CTA Ventra ticket vending machines (37921150402).jpg](https://commons.wikimedia.org/wiki/File:CTA_Ventra_ticket_vending_machines_(37921150402).jpg) | Eric Fischer | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) |

These photos were used only as reference. The signs were redrawn, not copied:

| Reference for | Photo | Author | License |
| --- | --- | --- | --- |
| California platform name sign | [California CTA Blue Line.jpg](https://commons.wikimedia.org/wiki/File:California_CTA_Blue_Line.jpg) | Zol87 | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/) |
| California platform name sign, ironwork railing | [California Station at Night.jpg](https://commons.wikimedia.org/wiki/File:California_Station_at_Night.jpg) | Astacoid | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| California entrance under the viaduct | [California CTA Blue Line station (37970886694).jpg](https://commons.wikimedia.org/wiki/File:California_CTA_Blue_Line_station_(37970886694).jpg) | Eric Fischer | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) |
| Logan Square platform and overhead "Board here" sign | [O'Hare and Forest Park platforms at Logan Square (37852348094).jpg](https://commons.wikimedia.org/wiki/File:O%27Hare_and_Forest_Park_platforms_at_Logan_Square_(37852348094).jpg) | Eric Fischer | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) |
| Logan Square wall name sign | [Logan Square El Stop CTA Chicago Blue Line 3087639973 o.jpg](https://commons.wikimedia.org/wiki/File:Logan_Square_El_Stop_CTA_Chicago_Blue_Line_3087639973_o.jpg) | Tony Webster | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) |
| Logan Square "Out" sign and exit stair | [Logan Square exit escalator (26792795429).jpg](https://commons.wikimedia.org/wiki/File:Logan_Square_exit_escalator_(26792795429).jpg) | Eric Fischer | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) |

The textures made from the photos (`src/photos/*.webp`, and the poster faces in
`src/assets/california/tex/posters-c.webp`) are released under CC BY 2.0,
with the same attribution. The CTA name and logo that appear on the
photographed signs belong to the Chicago Transit Authority. The game is not
affiliated with or endorsed by the CTA.

## Other sources

See `tools/california/README.md` and `tools/western/README.md` for the
map data, survey references and procedural textures behind the elevated
stations.

## Survivors

The survivors (`src/survivors.glb`) are built from the MakeHuman base mesh,
default skeleton and skin weights, macro shape targets and low-poly eyes,
released as [CC0](https://creativecommons.org/publicdomain/zero/1.0/) by the
MakeHuman team (Data Collection AB, Joel Palmius, Jonas Hauquier). See
`tools/survivors/README.md`.
