# Logan Square • Last Train

[Play the browser build](https://itunes-arch.github.io/Logan-Square-Fps-Game/)

An unofficial, fictional survival game set at the Kedzie end of Chicago’s Logan Square Blue Line station. Keep at least one of three survivors alive upstairs. Every cleared wave restores up to 25 health, restocks all four weapons and sends another train.

## Controls

Use WASD to move, Shift to sprint, mouse or arrows to look, Space to jump, left click or F to fire, right click or Q for the sight, R to reload, 1–4 to switch and P or Escape to pause. Keyboard and mouse are recommended. Settings include resolution, adaptive scaling, anti-aliasing, sensitivity and frame times.

The three survivors stand on the street side of the mezzanine gates. Walk into any of six lanes to push the arm through one turn in either direction. Each lane rotates independently. The infected choose lanes and can break obstructions on their way upstairs.

## V7 • Station reconstruction

[Play Ultra](https://itunes-arch.github.io/Logan-Square-Fps-Game/?quality=ultra&v=7) · [Compare nine V6 and V7 views](https://itunes-arch.github.io/Logan-Square-Fps-Game/compare.html) · [Run the device benchmark](https://itunes-arch.github.io/Logan-Square-Fps-Game/?benchmark=1) · [Test results and limitations](docs/v7/README.md)

![V7 platform looking toward the stairs](public/comparison/reference7.jpg)

The coffered platform ceiling, cab, steel train skins, door surrounds, molded seats, arch fittings, stair edges, ticket offices, vending machines, fare line and breakable furnishings now come from a modular Blender library. The actors use subdivided character meshes, clothing accessories, two tiers of detail and a new stride and attention system. The previous face and clothing art and four original first-person models carry over.

A 192-sample station bake, separate reflection probes at each level, tile relief, tactile paving and brushed metal grain give the overhead and wall lights different colors and surface responses. Balanced and Performance use cheaper shading and cull sections of merged meshes outside the view. High and Ultra add the full reflection treatment when the render resolution allows. Adaptive resolution can lower the internal dimensions under load. High targets up to 768p. Ultra can render at 1080p on a lower-resolution display.

[Earlier V6 gallery](docs/v6/README.md) · [V5 foreground models](docs/v5/README.md)

## Visual references and scope

- [CTA station listing](https://www.transitchicago.com/travel-information/rail-station/?StopId=94) for the Milwaukee Avenue address. [Platform lights and arrival board](https://www.chicago-l.org/stations/images/Ohare/logansquare13.jpg) and [bench photo](https://www.chicago-l.org/stations/images/Ohare/logansquare14.jpg) informed the stairs and platform detailing. The board displays simulated service information.
- [CTA 7000-series interior rendering](https://www.chicago-l.org/trains/gallery/images/7000/cta7000s_rendering_rev2017-Int01.jpg) for the hybrid seating, yellow grips, glass dividers and aisle markings. The street visible above the exits and the poster art are original generated textures.


- [Chicago-L.org station history and photographs](https://www.chicago-l.org/stations/logan_sq2.html) and the [platform from Kedzie](https://www.chicago-l.org/stations/images/Ohare/logansquare15.jpg) informed the column-free island, stairs, mezzanine, lighting, brickwork, tactile strips and blue arch. The [wall signs](https://www.chicago-l.org/stations/images/Ohare/logansquare16.jpg) informed the wayfinding.
- [7000-series specifications](https://www.chicago-l.org/trains/roster/7000.html) and the [7010 photo](https://www.chicago-l.org/trains/gallery/images/7000/cta7010-09_20210805a.jpg) informed the approximately 14.6 m car bodies, steel ribbing, lamps and windows. The silver front in V7 is a fictional blend of those proportions and the older look in the concept imagery. The four-car train, track usage, spawn timing and doors are simplified for play.
- Original procedural geometry, signs, generated image textures and synthesized audio. The WebP atlases for faces, clothing, and surfaces were created for this project using image generation. Photographs are references only. Colors use vertex shading, gradients, contact shadows, directional lighting, projected ceiling reflections and glow. This is a stylized interpretation. The real 1,025-foot platform is truncated. The mezzanine, props, exits and dimensions are estimates. The stairs connect the two playable levels. Escalators, train interiors and street exits are scenery. Breakable objects include boards, ad displays, glass and bins.
- Three.js (MIT) and Barlow Condensed (SIL OFL) are distributed via npm. The Basis Universal transcoder comes from the Three.js distribution and uses the [Apache 2.0 license](public/basis/LICENSE.txt).

## Development

Use Node 24. Run `npm ci`, then `npm run dev`. Follow the printed URL including `/Logan-Square-Fps-Game/`. Run `npm run build && npm test` for type checks, production bundling and Pages/PWA checks. Run `npm run preview` to serve dist. For offline play, open the game once on localhost or HTTPS while online and stay on the page until **Offline ready · all three stations** appears. The download starts after the station loads and saves the full campaign (about 51 MiB). You can then reload offline and take the train between stations. On a new build, wait for its offline pack again; clearing site data removes the pack.

To verify real play and offline station arrivals in Chromium, run `npx playwright install --only-shell chromium` once, then `npm run test:browser` after the build. The browser test takes a saved run into California and Western with the network disabled and checks that the arrival reaches open doors with progress intact.

Open the benchmark link above in the foreground. It stages wave one at the stairs, disables adaptive scaling for this launch, warms up for 45 frames and measures the next 120. Add `&quality=high` or `&quality=ultra` to the benchmark URL for the higher settings. In normal play, enable Frame statistics in Settings to follow the rolling median and P95. See [AGENTS.md](AGENTS.md) for hardware targets.

## Releases

Run Build and verify manually on main to publish to GitHub Pages. Setting the Actions variable PAGES_ENABLED to true also enables automatic deployments on main pushes. The public site exposes only the built app. The workflow also uploads Logan-Square-web. Extract the ZIP into a directory named Logan-Square-Fps-Game and serve its parent directory over localhost. Direct file opening is unsupported.

### Lighting and materials

The platform, mezzanine and stairwell use an offline 2048² lightmap. The baker traces soft area shadows and ambient occlusion and estimates the color of indirect illumination. The mural is original generated artwork. The street diagrams and assistance points are illustrative scenery. High resolution adds a reduced-resolution planar reflection and a soft glow filter. Only the nearest floor is reflected, with updates spread across frames. At lower resolutions the floor uses analytical highlights. Frame Stats includes the extra draw calls on frames with captures.

The atlas is checked in. After changing fixed station geometry, regenerate it with the Vite dev server running. The optional baker needs Embree 4 development headers, GCC with OpenMP, ImageMagick, Python Playwright and Chromium at /usr/bin/chromium. Adjust the local URL to match the port Vite printed.

```sh
g++ -std=c++17 -O3 -fopenmp tools/light.cpp -lembree4 -o /tmp/logan-light
python tools/export.py http://localhost:5173 > /tmp/logan-scene.txt
/tmp/logan-light 192 < /tmp/logan-scene.txt > /tmp/logan-light.rgb
convert -size 2048x2048 -depth 8 rgb:/tmp/logan-light.rgb -define webp:lossless=true src/radiance.webp
```

### Rebuilding the V7 assets

The generated runtime files are in `src`. Normal development and Pages builds use those files directly. The optional commands below use Blender 4.3.2, Node 24, gltfpack 1.3.0 and basisu 1.16.3 on the PATH. The generators start with an empty Blender scene. Work in background mode.

```sh
blender -b -t 2 -P tools/depot.py -- /tmp/depot.glb
gltfpack -i /tmp/depot.glb -o src/depot.glb -kn -cc -noq -kv
node tools/sculpt.ts > /tmp/performers.json
blender -b -t 2 -P tools/performers.py -- /tmp/performers.json /tmp/performers.glb
gltfpack -i /tmp/performers.glb -o src/cast.glb -kn -cc -kv -vpf -vp 14 -vtf -vnf
g++ -O3 tools/grain.cpp -o /tmp/grain
/tmp/grain | convert -size 512x512 -depth 8 rgb:- /tmp/grain.png
basisu -file /tmp/grain.png -output_file src/grain.ktx2 -ktx2 -linear -mipmap -uastc -uastc_level 1
```

After baking light, capture both probe locations with the dev server running. The filename selects the floor. These tools instrument a local development tab and do not add test access to the published game.

```sh
python tools/probe.py http://localhost:5173 /tmp/probe.webp
python tools/probe.py http://localhost:5173 /tmp/hall.webp
cp /tmp/probe.webp /tmp/hall.webp src/
```
