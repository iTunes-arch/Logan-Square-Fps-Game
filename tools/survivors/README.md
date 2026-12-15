# Survivors

`build.py` makes `src/survivors.glb`: three rigged survivors.

```bash
sh tools/survivors/fetch.sh /tmp/mh-cache
python3 tools/survivors/build.py /tmp/mh-cache
```

`fetch.sh` downloads the CC0 MakeHuman assets it needs (base mesh, default
skeleton and weights, macro targets, low-poly eyes) from the MakeHuman
repository on GitHub. `build.py` runs in Blender's Python (`pip install bpy`)
and needs `npx gltfpack` for the final compression.

How each survivor is made:

- **Body:** MakeHuman macro targets for sex, age, ancestry and weight.
- **Skeleton:** MakeHuman's default 163-bone rig, built from its joint
  helpers and skinned with its weights.
- **Face:** that person's portrait from `src/passengers.webp`, projected onto
  the head, aligned on the eyes and mouth and blended into an even skin tone.
- **Clothes:** the jacket and jeans are the body's own surface, cut with
  straight hems, smoothed, inflated and tucked at the edges. The shoes and the
  knit beanie are spheres shrink-wrapped onto the foot and skull hulls.
- **Size:** decimated to about 12k triangles a person.

At runtime `src/survivors.ts` poses the bones procedurally: arms down from
the A pose, breathing, weight shifts, glances, a hunch and raised arms under
fear, and the head turning toward the nearest threat.
