# Logan Square project guidance

The approved game brief is an underground Logan Square station defense game. Preserve the survivor objective upstairs, incoming train waves, breakable props and in-world red-dot sights.

Each station hosts 5 waves. After the fifth wave the train waits with its doors open; the player boards, rides to the next station on the line (Logan Square → California → Western, then back toward Logan Square; `dir` in the saved run) and steps off to start the next 5 waves. Health, ammo, weapon, grenades, kills, wave count and surviving survivors carry over. Weapons unlock by wave across the run (`unlock` in `src/props.ts`). Stations are listed in `src/level.ts` (`stationIds`) and the ride lives in `src/ride.ts`. The title-screen station button still starts at any station directly.

## Art direction
The owner's references are BioShock, Mirror's Edge, Hello Neighbor and GTA V: take their mood, readability and arsenal feel, never their assets, characters or levels. Use the baked lighting of Mirror’s Edge (2008) as a reference for soft bounced color, strong daylight and readable shadows. Combine early Xbox 360-era silhouettes and economical geometry with modern material detail and deliberate color grading. Create original Chicago architecture and assets. Use bright coffered lighting, warm floor reflections and cool tunnel shadows.

## Target device and budgets
- Primary target (set by the owner): iPhone 16 Pro (A18 Pro, 8 GB, 120 Hz ProMotion panel), played in landscape from the Home Screen in mobile Safari with touch controls. It runs console-class games, so aim for console-class fidelity: richer lighting, materials, shadows, effects and world detail. Use Three.js WebGL 2 within mobile Safari limits (check MAX_TEXTURE_SIZE, uniform and varying counts, and memory). Only add a WebGPU path after measuring a benefit.
- Target a steady 60 FPS on the phone at the top preset; hold frame pacing before adding cost. Keep UI sharp at device pixel ratio 3. Measure on the phone before claiming performance.
- Touch is the main way to play. Keep keyboard and mouse fully working for computers; the Controls setting switches automatically or can be forced.
- Adaptive resolution (`adapt` in `src/main.ts`) aims for 60 FPS at High and Ultra and 30 FPS at the lower presets; after a missed budget it waits a calm period that doubles each time (up to a minute) before climbing back, so a hot phone settles instead of see-sawing. Recent large iPhones default to Ultra.
- Keep the lower presets and adaptive resolution so older machines (the ChromeOS Celeron N4000 laptop, 1366 × 768) still run the game at 30 FPS at 576p.
- Budgets at the top preset: up to about 500k visible triangles, under 300 draw calls, up to 512 MiB resident textures, under 1.5 GiB overall, under 200 MB initial transfer. Runtime frame rate and memory come before file size. Dynamic shadows are allowed where they pay off; keep lower presets near the old limits (150k triangles, 100 draw calls, one shadow-casting light).
- Prefer baked GI and AO, reflection probes, selective normal maps, atlases, instancing, LOD, visibility culling and streaming. Export Blender work as GLB with KTX2 textures. Use 512–1024 px maps by default and reserve 2048 for prominent surfaces. Track licenses and dispose of unloaded resources.
- When game development starts, provide presets, dynamic resolution, fullscreen, frame timing and a repeatable benchmark. Compare median and 95th percentile frame times after warmup on the same route. Preserve visual quality where budgets allow.
- Keep TypeScript modular. Run npm run build and npm test after changes. Check the production preview, offline reload and project subpath. Offer a preview for visual review.
- Workflow: after finished work passes npm run build and npm test, commit, push the working branch and merge it into main (the owner has approved merging every time).
