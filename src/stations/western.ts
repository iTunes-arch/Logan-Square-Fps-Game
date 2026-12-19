import * as T from 'three'
import type { Breakable, Station } from '../level'
import { stops } from '../train'
import { AFTERNOON, daylight, sky } from './daylight'
import { byName, daylightTrain, dropTriangles, inset, inside, loadModel, materials, sunlight, wallHit, type Spec } from './elevated'
import { BUMPY, SPECS } from './cta'
import stationURL from '../assets/western/western.glb?url'
import treeSpots from '../assets/western/trees.json'
import skylineFrame from '../assets/western/tex/skyline.json'
import { backdrop } from './backdrop'
import ventraURL from '../photos/ventra.webp'

// Western (Blue Line), one stop toward downtown from California: two side
// platforms under one long white canopy with a skylight down the middle,
// a deck-girder span over Western Avenue and the 1930s Art Deco station
// house in tan glazed terra cotta on the west side of the avenue. The
// layout follows the City of Chicago footprints (tools/data); geometry and
// lightmaps come from tools/western/build.py, which reuses California's
// builder. Trains stop at the north-east platform; the infected walk to
// its north end, down the stair to the sidewalk, under the tracks and in
// through the open bronze doors on Western, where the survivors wait past
// the turnstiles.

// Western's own textures first, then California's shared sets.
const textures = import.meta.glob(['../assets/western/tex/*.{webp,avif}', '../assets/california/tex/*.{webp,avif}'], {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>
const lightmaps = import.meta.glob('../assets/western/lm-*.{webp,avif}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>
const own = Object.fromEntries(Object.entries(textures).filter(([k]) => k.includes('/western/')))
const shared = Object.fromEntries(Object.entries(textures).filter(([k]) => !k.includes('/western/')))

const DECK = 6.6
const HOUSE_H = 9.0
const HALL_H = 6.2
const FLOOR = 0.03
const STAIR_X0 = -9.4,
  STAIR_X1 = -7.4
const STAIR_LAND = 15.5
const STAIR_FOOT = 28.0
const GATE = { x: 10.95, y: FLOOR, z: 29.0 }
// Station house (1912 N Western), counter-clockwise from the plaza corner:
// south front, west front on the plaza, notch, the 1895 brick wall, and
// the front on Western Avenue with the open portal.
const HOUSE: [number, number][] = [
  [9.0, 18.8],
  [18.0, 29.5],
  [6.8, 38.9],
  [4.7, 41.1],
  [4.5, 23.1],
]
// Game frame: x toward the south-west, z toward the north-west.
const NORTH = new T.Vector2(-0.7672, 0.6414)
const EAST = new T.Vector2(-0.6414, -0.7672)
// East coordinate of the data frame (Western's centre line is at +2).
const east = (x: number, z: number) => (x - 1.5) * EAST.x + z * EAST.y
const curbZ = (x: number, e: number) => ((x - 1.5) * EAST.x - e) / -EAST.y
// Toward the early-afternoon sun (south-south-west, 38 degrees up).
// Matches SUN_DIR in tools/western/build.py, which bakes the lightmaps.
const SUN = new T.Vector3(0.741, 0.616, -0.268).normalize()
const SUN_STRENGTH = 5.0
const SUN_COLOR = new T.Color(1.0, 0.93, 0.84)

function stairY(z: number) {
  if (z <= STAIR_LAND) return DECK
  if (z <= 21) return DECK - ((z - STAIR_LAND) * 3.3) / 5.5
  if (z <= 22.5) return 3.3
  if (z <= STAIR_FOOT) return 3.3 - ((z - 22.5) * 3.3) / 5.5
  return 0
}
const onStair = (x: number, z: number) =>
  x > STAIR_X0 - 0.05 && x < STAIR_X1 + 0.05 && z > STAIR_LAND - 0.2 && z < STAIR_FOOT + 0.2

const room = inset(HOUSE, 0.72)
const hull = inset(HOUSE, -0.38)
const inHouse = (x: number, z: number) => inside(room, x, z)
// The portal in the front on Western: edge 4, from HOUSE[4] to HOUSE[0].
const PA = new T.Vector2(...HOUSE[4])
const PF = new T.Vector2(HOUSE[0][0] - PA.x, HOUSE[0][1] - PA.y).normalize()
const PN = new T.Vector2(PF.y, -PF.x) // outward
const PORTAL = [1.75, 4.45] // clear width between the swung leaves
const along = (x: number, z: number) => (x - PA.x) * PF.x + (z - PA.y) * PF.y
const depth = (x: number, z: number) => -((x - PA.x) * PN.x + (z - PA.y) * PN.y)
const portalAt = (t: number, d: number) =>
  new T.Vector3(PA.x + PF.x * t - PN.x * d, 0, PA.y + PF.y * t - PN.y * d)
const OUTSIDE = portalAt(3.1, -1.25)
const INSIDE = portalAt(3.1, 1.05)
// Sidewalk, the walk under the tracks and the plaza: the apron in
// tools/western/station.py, kept back from the curb and the far edges.
const WALK: [number, number][] = [
  [-10.1, curbZ(-10.1, -9.3)],
  [9.0, curbZ(9.0, -9.3)],
  [27.6, curbZ(9.0, -9.3)],
  [27.6, 39.6],
  [-10.1, 43.5],
]
// Wall faces that stop bullets: both faces of the masonry, with the
// portal left open.
const masonry = [HOUSE, inset(HOUSE, 0.42)].flatMap((ring) => {
  const segs: (readonly [[number, number], [number, number]])[] = []
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]
    if (i < 4) segs.push([a, b])
    else {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1])
      const at = (t: number): [number, number] => [a[0] + ((b[0] - a[0]) * t) / L, a[1] + ((b[1] - a[1]) * t) / L]
      segs.push([a, at(1.4)], [at(4.8), b])
    }
  })
  return segs
})

const glazed = (set: string, tile: number | [number, number], rough: number): Spec => ({ set, tile, rough })
const WESTERN: Record<string, Spec> = {
  ...SPECS,
  // CTA's butterscotch viaduct steel (repainted 2014-15), white canopy steel.
  steel: { set: 'paint', tile: 2, color: 0xcf9f3a, rough: 0.5 },
  canopysteel: { set: 'paint', tile: 2, color: 0xf0f0ee, rough: 0.4 },
  alu: { set: 'brushed', tile: 1, color: 0xc9ccce, rough: 0.3, metal: 1 },
  roof: { set: 'seam', tile: 1.8, color: 0xe6e8e6, rough: 0.5 },
  perforated: { set: 'perforated', tile: 1.2, rough: 0.5 },
  fascia: { set: 'paint', tile: 2, color: 0xeef0ef, rough: 0.4 },
  skylight: { glass: true, frost: true },
  ledstrip: { color: 0xfff8ee, emit: 3 },
  red: { set: 'paint', tile: 2, color: 0xb81c12, rough: 0.4 },
  // The station house: glazed terra cotta, green granite and bronze.
  deco: glazed('deco', 1.2, 0.32),
  decostone: glazed('deco', 1.2, 0.36),
  decotrim: glazed('decotrim', 1, 0.32),
  flutes: glazed('flutes', 0.5, 0.34),
  granite: glazed('granite', 2, 0.18),
  // The lettering faces in western.glb run u right to left; a negative
  // repeat reads them the right way round (see letters in station.py).
  letters: glazed('letters', [-1, 1], 0.3),
  blade: { set: 'blade', tile: 1, rough: 0.35, glow: 0.25 },
  bronze: { set: 'brushed', tile: 1, color: 0x7a5a3c, rough: 0.35, metal: 1 },
  brass: { set: 'brushed', tile: 1, color: 0xd2b06a, rough: 0.25, metal: 1 },
  terrazzo: glazed('terrazzo', 2.4, 0.15),
  coffer: { set: 'plaster', tile: 2, color: 0xf4ede0, rough: 0.85 },
  glow: { color: 0xffeccc, emit: 2.6 },
  clock: { set: 'clock', tile: 1, rough: 0.3 },
  mural: glazed('mural', 1, 0.3),
  curb: { set: 'concrete', tile: 2, color: 0xc8c4bc, rough: 0.9 },
  soil: { set: 'grime', tile: 1, color: 0x3a2c20, rough: 1 },
  soffitpanel: { set: 'plaster', tile: 2, color: 0xe8e8e4, rough: 0.6 },
}
const RELIEF = new Set([
  ...BUMPY, 'deco', 'decotrim', 'flutes', 'granite', 'letters', 'terrazzo', 'mural', 'perforated',
])
const mats = materials({
  textures: byName(own, shared),
  lightmaps: byName(lightmaps),
  specs: WESTERN,
  bumpy: RELIEF,
})
const loader = new T.TextureLoader()

export function create(scene: T.Scene, render: T.WebGLRenderer): Station {
  render.shadowMap.enabled = true
  render.shadowMap.type = T.PCFShadowMap
  const skyMap = sky(SUN, 1024, 512, AFTERNOON)
  scene.background = skyMap
  scene.backgroundIntensity = 1
  const pmrem = new T.PMREMGenerator(render)
  const env = pmrem.fromEquirectangular(skyMap).texture
  pmrem.dispose()
  scene.environment = env
  scene.environmentIntensity = 1
  scene.fog = new T.Fog(0xc4cfd9, 150, 820)

  const sun = sunlight(scene, SUN, SUN_COLOR, SUN_STRENGTH)
  const fill = new T.HemisphereLight(0xc2d8ff, 0x6b6456, 0.38)
  scene.add(fill)

  backdrop(
    scene,
    (name) => mats.load(name, true),
    treeSpots as [number, number, number, number][],
    skylineFrame,
    NORTH,
  )
  const pipeline = daylight(render, SUN)
  const walls: T.Box3[] = []
  const props: Breakable[] = []
  const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) =>
    walls.push(new T.Box3(new T.Vector3(x0, y0, z0), new T.Vector3(x1, y1, z1)))

  // Under the tracks: the columns of the bents on the sidewalk side.
  for (const [x, z] of [
    [5.6, 17],
    [-5.6, 17],
    [-3.5, 29],
    [3.5, 29],
    [-3.5, 41],
    [3.5, 41],
  ])
    box(x - 0.6, 0, z - 0.6, x + 0.6, 4.2, z + 0.6)
  // Posts under the stair landings.
  for (const z of [21, 22.5]) for (const x of [STAIR_X0 + 0.08, STAIR_X1 - 0.08]) box(x - 0.08, 0, z - 0.08, x + 0.08, 3.0, z + 0.08)
  for (const z of [13.6, 15.5]) box(STAIR_X0, 0, z - 0.08, STAIR_X0 + 0.16, DECK - 0.3, z + 0.08)
  // Street furniture: a street light, bike racks and the plaza planters.
  box(-6.15, 0, curbZ(-6, -9) - 0.15, -5.85, 8, curbZ(-6, -9) + 0.15)
  box(-2.55, 0, 33.9, -1.65, 0.95, 37.7)
  for (const [x, z] of [
    [19, 14],
    [23.5, 20],
  ])
    box(x - 1.2, 0, z - 1.2, x + 1.2, 0.55, z + 1.2)

  // Station house: turnstile cabinets, brass railings to the walls, fare
  // machines and the bench in the unpaid hall.
  for (let i = 0; i < 7; i++) {
    const x = GATE.x + (i - 3) * 1.41
    box(x - 0.16, FLOOR, GATE.z - 0.64, x + 0.16, FLOOR + 1.06, GATE.z + 0.64)
  }
  box(4.9, FLOOR, GATE.z - 0.05, GATE.x - 4.4, FLOOR + 1.0, GATE.z + 0.05)
  box(GATE.x + 4.4, FLOOR, GATE.z - 0.05, 17.2, FLOOR + 1.0, GATE.z + 0.05)
  box(5.0, FLOOR, 30.9, 5.76, FLOOR + 1.85, 34.3)
  box(12.2, FLOOR, 30.96, 13.8, FLOOR + 0.48, 31.44)

  // Platform: canopy columns, benches, the windbreak shelter, poster cases
  // and the windbreak glass along the railing.
  for (let m = 1; m <= 14; m++) {
    const z = -113.5 + (m * (16.2 + 113.5)) / 29 * 2
    box(-5.55, DECK, z - 0.2, -5.15, DECK + 3.0, z + 0.2)
  }
  for (const z of [-2.5, 6, -26, -56, -70, -88]) box(-6.69, DECK, z - 0.95, -6.21, DECK + 0.85, z + 0.95)
  {
    const z0 = -49.0,
      z1 = -43.8,
      h = DECK + 2.45
    box(-6.92, DECK, z0, -6.84, h, z1)
    box(-6.88, DECK, z0 - 0.05, -5.35, h, z0 + 0.05)
    box(-6.88, DECK, z1 - 0.05, -5.35, h, z1 + 0.05)
    box(-5.39, DECK, z0, -5.31, h, z0 + 1.1)
    box(-5.39, DECK, z1 - 1.1, -5.31, h, z1)
    box(-6.77, DECK, -47.35, -6.29, DECK + 0.85, -45.45)
  }
  for (const z of [-15.5, -52, -80]) box(-6.9, DECK, z - 0.07, -6.1, DECK + 1.9, z + 0.07)
  for (const z of [-8, -20, -56]) box(-6.95, DECK, z, -6.87, DECK + 2.15, z + 4.6)

  const scenery = new T.Group()
  scene.add(scenery)
  // Fronts of the three fare machines: a photo of a real Ventra machine
  // (Eric Fischer, CC BY 2.0, see CREDITS.md), lit like the hall.
  const vendMap = loader.load(ventraURL)
  vendMap.colorSpace = T.SRGBColorSpace
  vendMap.anisotropy = 4
  const vendMat = new T.MeshBasicMaterial({ map: vendMap, color: 0xd2c8b8 })
  for (const z of [31.4, 32.6, 33.8]) {
    const g = new T.PlaneGeometry(0.96, 1.82)
    g.rotateY(Math.PI / 2)
    g.translate(5.775, FLOOR + 0.93, z)
    scenery.add(new T.Mesh(g, vendMat))
  }
  // The first bake ran the hall's wainscot straight across the inside of
  // the open portal; take those strips out where they cross it. (Fixed in
  // station.py for the next bake, after which nothing matches here.)
  const strip = (p: T.Vector3) => {
    const d = depth(p.x, p.z)
    return d > 0.4 && d < 0.5 && p.y < 2.7
  }
  const ready = loadModel(
    stationURL,
    mats,
    scenery,
    props,
    (tag) => (tag.startsWith('prop-pane') || tag.startsWith('prop-wind') ? 1 : tag.startsWith('prop-bin') ? 3 : 2),
    (g, name) => {
      if (name !== 'deco' && name !== 'granite' && name !== 'decostone') return
      dropTriangles(g, (a, b, c) => {
        if (!strip(a) || !strip(b) || !strip(c)) return false
        const ts = [a, b, c].map((p) => along(p.x, p.z))
        return Math.min(...ts) < PORTAL[1] + 0.3 && Math.max(...ts) > PORTAL[0] - 0.3
      })
    },
  )

  const v = (x: number, y: number, z: number, out: T.Vector3) => out.set(x, y, z)
  const lookAt = new T.Vector3()
  const underCanopy = (x: number, z: number) => x > -7.4 && x < 7.4 && z > -113.5 && z < 16.2
  return {
    id: 'western',
    name: 'Western',
    far: 900,
    title: 'WESTERN',
    tagline: 'BLUE LINE · ELEVATED',
    objective:
      'Hold the platform and the stairs. Protect the survivors<br>in the station house on Western Avenue.',
    unit: 'CTA BODY 4 X24001930',
    footer: 'WESTERN · V1',
    walls,
    props,
    bulletStop(o, d, max, n) {
      return wallHit(masonry, o, d, max, HOUSE_H, n)
    },
    // Deck timber up top, terra cotta and terrazzo in the house, concrete
    // on the street; columns, railings and turnstiles are steel.
    surface(p, n, b) {
      if (n.y > 0.7) return p.y > DECK - 0.3 ? 'wood' : 'stone'
      if (!b) return inside(hull, p.x, p.z) ? 'stone' : undefined
      if (p.y > DECK - 0.1 && b.min.x > -6.8 && b.max.x < -6.1 && b.max.y < DECK + 0.9) return 'wood'
      if (inHouse(p.x, p.z) && b.max.y - b.min.y < 0.6) return 'wood'
      return 'metal'
    },
    gate: GATE,
    train: { x: -1.9, y: DECK, stop: 0, title: -1.8, approach: 70.7 },
    survivors: [
      [7.4, FLOOR, 32.8],
      [9.6, FLOOR, 32.2],
      [8.4, FLOOR, 35.2],
    ],
    extras: [
      [-5.0, DECK, 2.0],
      [-6.2, DECK, -6.4],
      [-4.7, DECK, -13.6],
      [-5.9, DECK, -21.8],
    ],
    start: { at: [-5.6, DECK, 9.5], yaw: 0, pitch: -0.04 },
    benchmark: { at: [-5.5, DECK, 8], yaw: 0, pitch: -0.08 },
    floor(x, z, y) {
      if (onStair(x, z)) {
        const s = stairY(z)
        return y > s - 1.0 ? s : 0
      }
      if (y > 4.5) return DECK
      return inHouse(x, z) ? FLOOR : 0
    },
    outside(x, z, y) {
      if (y > 4.5 || (onStair(x, z) && y > stairY(z) - 1.0)) {
        if (x > -6.85 && x < -3.88 && z > -111.6 && z < 15.4) return false
        if (x > -9.3 && x < -6.6 && z > 13.7 && z < 15.4) return false
        if (x > STAIR_X0 + 0.12 && x < STAIR_X1 - 0.12 && z > 15.2 && z < STAIR_FOOT + 0.3) return false
        return true
      }
      // Too low to stand under the lower flight, and the strip behind it.
      if (onStair(x, z) && z > 23.6) return true
      if (x < STAIR_X0 + 0.05 && z > 21.8 && z < 28.2) return true
      const t = along(x, z),
        d = depth(x, z)
      const inPortal = t > PORTAL[0] && t < PORTAL[1] && d > -0.6 && d < 1.2
      if (inPortal) return false
      // The open door leaves stand against the reveals inside.
      if (d > 0 && d < 1.95 && t > 1.2 && t < 5.0) return true
      if (inHouse(x, z)) return false
      if (inside(hull, x, z)) return true
      return !inside(WALK, x, z) || east(x, z) > -9.3
    },
    ceiling(x, z, y) {
      if (onStair(x, z)) return stairY(Math.min(Math.max(z, STAIR_LAND), STAIR_FOOT)) + 2.6
      if (y > 4.5) return underCanopy(x, z) ? DECK + 3.2 : DECK + 2.6
      if (inHouse(x, z)) return HALL_H - 0.4
      if (Math.abs(x) < 7.2 && z < 46) return 4.0
      const d = depth(x, z),
        t = along(x, z)
      if (d < 0 && d > -2.4 && t > 0.6 && t < 5.6) return 3.6
      return 99
    },
    slope(x, z, y) {
      if (!onStair(x, z) || y < 0.05 || y > DECK - 0.05) return 0
      return (z > STAIR_LAND && z < 21) || (z > 22.5 && z < STAIR_FOOT) ? -3.3 / 5.5 : 0
    },
    spawn(i, trainZ, out) {
      out.set(-1.95, DECK, trainZ + stops[i % 4])
      return -Math.PI / 2
    },
    steer(p, e, passage, close, goal, out) {
      if (close) return out.copy(goal)
      const lane = -4.4 - (e.lane % 4) * 0.62
      if (p.y > 5.4 && !onStair(p.x, p.z)) {
        if (p.x > -3.95) return v(-4.6, DECK, p.z, out)
        if (p.x > -6.8 && p.z < 12.8) return v(lane, DECK, Math.min(p.z + 2.5, 14.4), out)
        if (p.x > -7.6) return v(-8.4, DECK, 14.6, out)
        return v(-8.4, DECK, 16.4, out)
      }
      // Down the steps, then sideways clear of the stair foot.
      if (onStair(p.x, p.z) && p.y > 0.25) return v(-8.4, 0, 29.2, out)
      if (p.x < -6.9 && p.z > 23 && p.z < 30.5) return v(-6.5, 0, Math.max(p.z, 29.0), out)
      if (!inHouse(p.x, p.z)) {
        const t = along(p.x, p.z),
          d = depth(p.x, p.z)
        // Within reach of the doorway: straight in (OUTSIDE is at d = -1.25).
        if (d > -1.7 && t > PORTAL[0] - 0.3 && t < PORTAL[1] + 0.3) return v(INSIDE.x, FLOOR, INSIDE.z, out)
        if (p.x < -1.5 && p.z > 23.4) return v(-1, 0, 24.3, out)
        return v(OUTSIDE.x, 0, OUTSIDE.z, out)
      }
      if (p.z < GATE.z - 1.85) return v(passage, FLOOR, GATE.z - 1.65, out)
      if (p.z < GATE.z + 1.1) return v(passage, FLOOR, GATE.z + 1.37, out)
      return out.copy(goal)
    },
    handLight(x, y, z, out, tilt) {
      if (inHouse(x, z)) out.set(0.84, 0.74, 0.6)
      else if (y > 4.5 && underCanopy(x, z)) out.set(0.92, 0.94, 0.98)
      else if (y < 4.5 && Math.abs(x) < 7.2 && z < 46) out.set(0.7, 0.73, 0.78)
      else out.set(1.2, 1.13, 1.02)
      tilt.set(-0.2, 0.25)
    },
    titleCamera(cam, t) {
      cam.position.set(-6.1 + Math.sin(t * 0.11) * 0.3, DECK + 1.75 + Math.sin(t * 0.07) * 0.08, 14.2)
      lookAt.set(-3.2 + Math.sin(t * 0.05) * 0.6, DECK + 1.9, -24 + Math.sin(t * 0.09) * 1.5)
      cam.lookAt(lookAt)
    },
    pipeline,
    ready,
    attach({ train }) {
      daylightTrain(train)
    },
    frame(f) {
      sun.frame(f)
    },
  }
}
