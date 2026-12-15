# Logan Square project guidance

The approved game brief is an underground Logan Square station defense game. Preserve the survivor objective upstairs, incoming train waves, breakable props and in-world red-dot sights.

Each station hosts 5 waves. After the fifth wave the train waits with its doors open; the player boards, rides to the next station on the line (Logan Square → California, then back) and steps off to start the next 5 waves. Health, ammo, weapon, kills, wave count and surviving survivors carry over. Stations are listed in `src/level.ts` (`stationIds`) and the ride lives in `src/ride.ts`. The title-screen station button still starts at any station directly.

## Art direction
Use the baked lighting of Mirror’s Edge (2008) as a reference for soft bounced color, strong daylight and readable shadows. Combine early Xbox 360-era silhouettes and economical geometry with modern material detail and deliberate color grading. Create original Chicago architecture and assets. Use bright coffered lighting, warm floor reflections and cool tunnel shadows.

## Baseline and provisional budgets
- ChromeOS, dual-core Celeron N4000, UHD 600, 4 GB shared RAM, 1366 × 768 panel. Use Three.js WebGL 2. Only add a WebGPU path after measuring a benefit.
- Target 30 FPS at 1024 × 576 (33.3 ms per frame). Try 854 × 480 for speed and 1366 × 768 for quality. Keep UI sharp. Measure on the Chromebook before claiming performance.
- Start with 75k–150k visible triangles, under 100 draw calls, 80–128 MiB resident textures, under 350 MiB overall, under 200 MB initial transfer (the owner raised it from 30 MB; runtime performance on the Chromebook — frame rate, draw calls, memory — comes before file size) and at most one shadow-casting dynamic light.
- Prefer baked GI and AO, reflection probes, selective normal maps, atlases, instancing, LOD, visibility culling and streaming. Export Blender work as GLB with KTX2 textures. Use 512–1024 px maps by default and reserve 2048 for prominent surfaces. Track licenses and dispose of unloaded resources.
- When game development starts, provide presets, dynamic resolution, fullscreen, frame timing and a repeatable benchmark. Compare median and 95th percentile frame times after warmup on the same route. Preserve visual quality where budgets allow.
- Keep TypeScript modular. Run npm run build and npm test after changes. Check the production preview, offline reload and project subpath. Offer a preview for visual review.
- Workflow: after finished work passes npm run build and npm test, commit, push the working branch and merge it into main (the owner has approved merging every time).
