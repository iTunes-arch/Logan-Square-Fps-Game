# Logan Square • Last Train

[Play the browser build](https://itunes-arch.github.io/Logan-Square-Fps-Game/)

An unofficial, fictional survival game set at the Kedzie end of Chicago’s Logan Square Blue Line station. Keep at least one of three survivors alive upstairs. Every cleared wave restores up to 25 health, restocks all four weapons and sends another train.

## Controls

Use WASD to move, Shift to sprint, mouse or arrows to look, Space to jump, left click or F to fire, right click or Q for the sight, R to reload, 1–4 to switch and P or Escape to pause. Keyboard and mouse are recommended. Settings include resolution, adaptive scaling, anti-aliasing, sensitivity and frame times.

The three survivors stand on the street side of the mezzanine gates. Walk into any of six lanes to push the arm through one turn in either direction. Each lane rotates independently. The infected choose lanes and can break obstructions on their way upstairs.

## V6 gallery and graphics

[Play on Ultra](https://itunes-arch.github.io/Logan-Square-Fps-Game/?quality=ultra&v=6) · [Station views](docs/v6/README.md) · [V5 model gallery](docs/v5/README.md)

![Logan Square V6 on the stairs](docs/v6/platform.jpg)

V6 takes cues from the supplied concept stills and video. A riveted blue span frames the stair approach. Warm fixtures pick out the glazed blockwork and terrazzo. The stainless cab, curved seating, glass stair rails, fare cabinets and staffed-area booths use smooth geometry with highlights that move as the player turns.

Keys 1–4 select Ashland, Ridge, Union and Wabash. All four are original fictional models made in Blender with a shared material atlas and baked vertex occlusion. The first two have in-world red dots. The camera models are exported together as a meshopt-compressed GLB. The walnut, steel, leather, canvas, station materials and new local poster art use original generated textures. Track and gate details, the new fare machines and hats are procedural geometry.

Ultra renders up to 1080p, including on lower-resolution screens. High targets up to 768p. Adaptive resolution can reduce either target when frame times rise. The higher settings include depth-based contact shading, planar reflections and light bloom. The quality links set the initial mode for that launch without changing saved preferences.

## Visual references and scope

- [CTA station listing](https://www.transitchicago.com/travel-information/rail-station/?StopId=94) for the Milwaukee Avenue address. [Platform lights and arrival board](https://www.chicago-l.org/stations/images/Ohare/logansquare13.jpg) and [bench photo](https://www.chicago-l.org/stations/images/Ohare/logansquare14.jpg) informed the stairs and platform detailing. The board displays simulated service information.
- [CTA 7000-series interior rendering](https://www.chicago-l.org/trains/gallery/images/7000/cta7000s_rendering_rev2017-Int01.jpg) for the hybrid seating, yellow grips, glass dividers and aisle markings. The street visible above the exits and the poster art are original generated textures.


- [Chicago-L.org station history and photographs](https://www.chicago-l.org/stations/logan_sq2.html) and the [platform from Kedzie](https://www.chicago-l.org/stations/images/Ohare/logansquare15.jpg) informed the column-free island, stairs, mezzanine, lighting, brickwork, tactile strips and blue arch. The [wall signs](https://www.chicago-l.org/stations/images/Ohare/logansquare16.jpg) informed the wayfinding.
- [7000-series specifications](https://www.chicago-l.org/trains/roster/7000.html) and the [7010 photo](https://www.chicago-l.org/trains/gallery/images/7000/cta7010-09_20210805a.jpg) informed the approximately 14.6 m car bodies, steel ribbing, lamps and windows. The silver front in V6 is a fictional blend of those proportions and the older look in the concept imagery. The four-car train, track usage, spawn timing and doors are simplified for play.
- Original procedural geometry, signs, generated image textures and synthesized audio. The WebP atlases for faces, clothing, and surfaces were created for this project using image generation. Photographs are references only. Colors use vertex shading, gradients, contact shadows, directional lighting, projected ceiling reflections and glow. This is a stylized interpretation. The real 1,025-foot platform is truncated. The mezzanine, props, exits and dimensions are estimates. The stairs connect the two playable levels. Escalators, train interiors and street exits are scenery. Breakable objects include boards, ad displays, glass and bins.
- Three.js (MIT) and Barlow Condensed (SIL OFL) are distributed via npm.

## Development

Use Node 24. Run `npm ci`, then `npm run dev`. Follow the printed URL including `/Logan-Square-Fps-Game/`. Run `npm run build && npm test` for type checks, production bundling and Pages/PWA checks. Run `npm run preview` to serve dist. With localhost or HTTPS, load once online, wait for the service worker to activate, then reload offline.

To compare performance on the target device, enable Frame statistics, disable adaptive scaling and choose Balanced. Start a fresh run, leave the camera in the starting position through the first arrival and record median and P95 frame times as the first pair reaches the stairs. Repeat from the same position at each resolution. See [AGENTS.md](AGENTS.md) for hardware targets.

## Releases

Run Build and verify manually on main to publish to GitHub Pages. Setting the Actions variable PAGES_ENABLED to true also enables automatic deployments on main pushes. The public site exposes only the built app. The workflow also uploads Logan-Square-web. Extract the ZIP into a directory named Logan-Square-Fps-Game and serve its parent directory over localhost. Direct file opening is unsupported.

### Lighting and materials

The platform, mezzanine and stairwell use an offline 2048² lightmap. The baker traces soft area shadows and ambient occlusion and estimates the color of indirect illumination. The mural is original generated artwork. The street diagrams and assistance points are illustrative scenery. High resolution adds a reduced-resolution planar reflection and a soft glow filter. Only the nearest floor is reflected, with updates spread across frames. At lower resolutions the floor uses analytical highlights. Frame Stats includes the extra draw calls on frames with captures.

The atlas is checked in. After changing fixed station geometry, regenerate it with the Vite dev server running. The optional baker needs Embree 4 development headers, GCC with OpenMP, ImageMagick, Python Playwright and Chromium at /usr/bin/chromium. Adjust the local URL to match the port Vite printed.

```sh
g++ -std=c++17 -O3 -fopenmp tools/light.cpp -lembree4 -o /tmp/logan-light
python tools/export.py http://localhost:5173 > /tmp/logan-scene.txt
/tmp/logan-light 128 < /tmp/logan-scene.txt > /tmp/logan-light.rgb
convert -size 2048x2048 -depth 8 rgb:/tmp/logan-light.rgb -define webp:lossless=true src/radiance.webp
```
