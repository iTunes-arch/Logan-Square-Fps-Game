# Arsenal

Original first-person weapons, built in Blender from side profiles (corners
rounded by `fillet`), bent bars (`pipe`), pins, rails, tubes and boxes with
bevels and baked ambient occlusion. Iron-sighted guns cut their stocks
closer (`Gun(name, cut=...)`) so the comb never fills the aimed view.

| Step | Command | Output |
| --- | --- | --- |
| Build | `python3 tools/arsenal/build.py` | `src/arsenal.glb` |
| Reference renders | `node tools/arsenal/decode.mjs src/heritage.glb heritage.json` then `python3 tools/arsenal/view.py -- arsenal.json outdir heritage.json` (`build.py preview` writes `arsenal.json`) | Cycles stills |

Finish ids live in the red vertex channel (id / 10), baked occlusion in
green; `src/props.ts` maps them onto the shared heritage texture tiles.
The pistol (WABASH) and the shared sleeve come from `src/heritage.glb`.
Weapon stats, unlock waves, sights and muzzles are in `arsenal` in
`src/props.ts`.
