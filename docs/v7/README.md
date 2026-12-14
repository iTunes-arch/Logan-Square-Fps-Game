# Logan Square V7 · visual review

[Play V7](https://itunes-arch.github.io/Logan-Square-Fps-Game/?quality=ultra&v=7) · [Move the divider between builds](https://itunes-arch.github.io/Logan-Square-Fps-Game/compare.html) · [Benchmark this device](https://itunes-arch.github.io/Logan-Square-Fps-Game/?benchmark=1)

## What changed on screen

The supplied station stills and video influenced the broad blue arch, soft wall lights, silver front, repeated ceiling panels, blue edge and view into the mezzanine. The clear overhead light and cool shadow contrast are a nod to the baked lighting of *Mirror’s Edge*. These are original station assets for the existing first-person game.

| From V6 | In V7 |
| --- | --- |
| ![V6 arch](../../public/comparison/reference6.jpg) | ![V7 arch](../../public/comparison/reference7.jpg) |
| ![V6 train](../../public/comparison/car6.jpg) | ![V7 train](../../public/comparison/car7.jpg) |
| ![V6 landing](../../public/comparison/exit6.jpg) | ![V7 landing](../../public/comparison/exit7.jpg) |
| ![V6 fare hall](../../public/comparison/hall6.jpg) | ![V7 fare hall](../../public/comparison/hall7.jpg) |
| ![V6 infected](../../public/comparison/close6.jpg) | ![V7 infected](../../public/comparison/close7.jpg) |

The [full gallery](../../public/comparison) contains nine pairs of Chromium screenshots. Both builds used a 1366 × 768 viewport, Ultra at 1080p internally, no adaptive scaling and the same camera script. Most views use fixed positions. The close-up follows a moving actor. Character pose, position, particles and animation can differ. The frames come from the game, with no retouching. The earlier build is [f2867df](https://github.com/iTunes-arch/Logan-Square-Fps-Game/tree/f2867df).

## Review checklist

| Area | Evidence and limits |
| --- | --- |
| Station | The modular Blender library contains 27 named designs and ten additional distance meshes. It supplies the light bays, balcony aprons, arch stiffeners, junctions, stair lips, upper canopy, fare line, offices, vending machines, breakable furnishings, cab and interior details. The existing station footprint, collision volumes and some procedural construction remain. |
| Train | The bowed front, lights, chains, corner stanchions, window gaskets, crown, flutes, door edges and seats have new geometry. The four-car train uses a fictional combination of older stainless styling and newer proportions. Its arrivals and service information are simulated. |
| Cast and animation | Seven character variants share 44 Blender-refined pieces, each with two detail levels. The close models use rounded profiles, sculpted cloth and vertex occlusion. Stride responds to distance, knee bend follows the ascent, shoulders track torso motion and survivors watch nearby threats. The face and garment textures carry over. Limbs still use linked pieces and can show seams or slide. |
| Surfaces and lighting | The 2048² station atlas was recomputed with 192 hemisphere samples per texel. Area lights, local occlusion, approximate bounce, two room probes and projected floor reflections share the work. The KTX2 detail map adds surface variation. Static shadows and limited reflection updates can disagree with moving objects. |
| Visual revisions | Moved the lane lamps below the text, removed conduit overlap, reduced washed-out train highlights, changed the floor tint and glare, corrected visibility on the moving train, separated the stair edges and inset lights, and checked eight successive poses as a passenger stepped onto the platform. |
| Gameplay | The player crossed all six turnstiles both ways. A controlled stress test held the survivors alive while 20 infected reached their side. A separate run advanced from wave one to the next inbound train. The checks also covered jump and landing, all four slots, pause and resume, and breakable cover. The existing first-person assets and aiming system remain. These checks do not exhaust every wave and input combination. |
| Delivery | Production preview served under the repository subpath. Reloading with the network disabled after service worker activation reached a playable Ultra frame. The gallery is separate from the game cache. |

## Performance

The cloud browser uses Chromium with ANGLE Vulkan SwiftShader, a CPU implementation. These measurements do not establish performance on the N4000 Chromebook. The provisional goals of 30 FPS, 100 calls and 150k triangles need device validation. Resident memory and sustained thermals on the Chromebook are unmeasured.

| 576p scene | Median time | P95 time | Median scene calls | Median triangles |
| --- | ---: | ---: | ---: | ---: |
| [V6](perf6.json) | 774.1 ms | 1,049.6 ms | 128 | 169,459 |
| [V7 before culling and simplified shading](pre-optimization.json) | 917.7 ms | 1,382.4 ms | 122 | 194,105 |
| [V7 published settings](perf7.json) | 749.0 ms | 1,002.0 ms | 122 | 172,273 |

The test uses a fixed 1024 × 576 buffer, adaptive scaling off, wave one on the stairs, 12 warm-up frames and 30 recorded frames. Each step advances simulation by 1/60 second. A one-pixel readback forces the renderer to finish before the timer stops. The JSON arrays contain all 42 samples in order, each with time in milliseconds, scene calls, triangles and buffer height. The measurements include the browser and synchronous readback overhead. The counts are recorded before the final screen composite. P95 uses sample 29 of the sorted 30. Single runs in a shared environment have timing variability.

At Ultra, the stair view on a floor-reflection frame submitted 348,503 triangles and 233 scene calls, including the reflection. Before simplifying the reflection, it submitted 426,083 triangles. This is a workload count, not a hardware frame rate.

To reproduce the matched captures, run a clean V6 checkout on Vite port 5296 and V7 on 5199. Use Python Playwright and Chromium at `/usr/bin/chromium`. Run `python tools/compare.py 7 perf` or `python tools/compare.py 7 all` from a scratch copy with the appropriate script path. Replace 7 with 6 for the baseline. Each writes to the current directory.

The [device test](https://itunes-arch.github.io/Logan-Square-Fps-Game/?benchmark=1) uses real browser frame intervals, a fixed simulation step, 45 warm-up frames and 120 measured frames. Keep the tab in front and the window size fixed. It reports median frame time, its FPS equivalent and P95. It leaves the saved game settings alone. Also available on [High](https://itunes-arch.github.io/Logan-Square-Fps-Game/?benchmark=1&quality=high) and [Ultra](https://itunes-arch.github.io/Logan-Square-Fps-Game/?benchmark=1&quality=ultra).

## Remaining visual gap

The clearest differences are overhead, on the train and above the turnstiles. The long platform still has V6's silhouette. The art remains stylized, especially the faces, rigid joint transitions and repeated materials. Some structure uses procedural boxes, rails and textured planes. The set is shorter than the real station and is not survey-accurate. The walkable route stops at the ticket hall. The result falls short of the reference stills in character realism, fine prop variation and fully dynamic light transport.
