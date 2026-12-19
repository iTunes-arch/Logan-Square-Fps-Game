import * as T from 'three'
import type { Breakable, Station } from '../level'
import { stops } from '../train'
import { daylight, sky } from './daylight'
import { byName, daylightTrain, inset, inside, loadModel, materials, sunlight, wallHit } from './elevated'
import { BUMPY, SPECS } from './cta'
import stationURL from '../assets/california/california.glb?url'
import treeSpots from '../assets/california/trees.json'
import skylineFrame from '../assets/california/tex/skyline.json'
import { backdrop } from './backdrop'
import ventraURL from '../photos/ventra.webp'

// California (Blue Line): an elevated station from 1895 on a steel viaduct
// over the Milwaukee Avenue corridor. The layout follows the City of
// Chicago footprints (see tools/data); the geometry and lightmaps come from
// tools/california/build.py. Trains stop at the north-east platform; the
// infected walk down the outboard stair, under the tracks and into the
// brick station house on California Avenue, where the survivors wait
// behind the turnstiles.

const textures = import.meta.glob('../assets/california/tex/*.{webp,avif}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>
const lightmaps = import.meta.glob('../assets/california/lm-*.{webp,avif}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>

const DECK = 6.6
// Roof line of the station house, for telling its walls from the steel.
const HOUSE_TOP = 4.6
const STAIR_TOP = -0.2
const STAIR_FOOT = -14.3
const STAIR_X0 = -9.4,
  STAIR_X1 = -7.4
const GATE = { x: 12.4, y: 0, z: 14.5 }
// Station house footprint (2209-2211 N California) and its interior.
const HOUSE: [number, number][] = [
  [24.0, 17.1],
  [10.1, 28.9],
  [7.5, 28.6],
  [7.9, 9.1],
  [14.6, 8.1],
  [15.8, 8.0],
]
// Toward the golden-hour sun (west-south-west, 14 degrees up). Matches
// SUN_DIR in tools/california/build.py, which bakes the lightmaps.
const SUN = new T.Vector3(0.789, 0.242, 0.565).normalize()
const SUN_STRENGTH = 4.2
const SUN_COLOR = new T.Color(1.0, 0.76, 0.52)

function stairY(z: number) {
  if (z >= -2.2) return DECK
  if (z >= -7.5) return DECK - ((-2.2 - z) * 3.3) / 5.3
  if (z >= -9) return 3.3
  if (z >= STAIR_FOOT) return 3.3 - ((-9 - z) * 3.3) / 5.3
  return 0
}
const onStair = (x: number, z: number) =>
  x > STAIR_X0 - 0.05 && x < STAIR_X1 + 0.05 && z > STAIR_FOOT - 0.2 && z < STAIR_TOP

const room = inset(HOUSE, 0.72)
// Faces of the station house walls that stop bullets: outside and inside
// of the brick, without the front on California Avenue (doors and glass).
const brick = [HOUSE, inset(HOUSE, 0.42)].flatMap((ring) =>
  ring
    .map((a, i) => [a, ring[(i + 1) % ring.length]] as const)
    .filter(([a, b]) => Math.max(a[1], b[1]) > 9.2),
)
const inHouse = (x: number, z: number) => inside(room, x, z)

// Western's canopy, laid over California (wide_canopy in station.py).
const CALIFORNIA: typeof SPECS = {
  ...SPECS,
  canopysteel: { set: 'paint', tile: 2, color: 0xf0f0ee, rough: 0.4 },
  alu: { set: 'brushed', tile: 1, color: 0xc9ccce, rough: 0.3, metal: 1 },
  roof: { set: 'seam', tile: 1.8, color: 0xe6e8e6, rough: 0.5 },
  perforated: { set: 'perforated', tile: 1.2, rough: 0.5 },
  fascia: { set: 'paint', tile: 2, color: 0xeef0ef, rough: 0.4 },
  skylight: { glass: true, frost: true },
  ledstrip: { color: 0xfff8ee, emit: 3 },
}
const mats = materials({ textures: byName(textures), lightmaps: byName(lightmaps), specs: CALIFORNIA, bumpy: new Set([...BUMPY, 'perforated']) })
const loader = new T.TextureLoader()

export function create(scene: T.Scene, render: T.WebGLRenderer): Station {
  render.shadowMap.enabled = true
  render.shadowMap.type = T.PCFShadowMap
  const skyMap = sky(SUN)
  scene.background = skyMap
  scene.backgroundIntensity = 1
  const pmrem = new T.PMREMGenerator(render)
  const env = pmrem.fromEquirectangular(skyMap).texture
  pmrem.dispose()
  scene.environment = env
  scene.environmentIntensity = 1
  scene.fog = new T.Fog(0xcfc3b4, 140, 760)

  const sun = sunlight(scene, SUN, SUN_COLOR, SUN_STRENGTH)
  // Sky fill for the unlit cast, train and hands (lightmapped surfaces
  // ignore it: their sky light is baked).
  const fill = new T.HemisphereLight(0xb9d4ff, 0x6e6252, 0.35)
  scene.add(fill)

  backdrop(
    scene,
    (name) => mats.load(name, true),
    treeSpots as [number, number, number, number][],
    skylineFrame,
  )
  const pipeline = daylight(render, SUN)
  const walls: T.Box3[] = []
  const props: Breakable[] = []
  const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) =>
    walls.push(new T.Box3(new T.Vector3(x0, y0, z0), new T.Vector3(x1, y1, z1)))

  // Columns of the bents under the tracks, the far stair and the space
  // under the near stair (only where it is too low to walk under).
  for (let z = 34; z > -60; z -= 12)
    for (const x of [-5.6, 5.6]) box(x - 0.6, 0, z - 0.6, x + 0.6, 4.2, z + 0.6)
  box(7.3, 0, -14.5, 9.5, 6.4, -0.1)
  for (let z = -12.3; z < -0.2; z += 1) {
    const h = stairY(z) - 0.7
    if (h > 1.2) box(STAIR_X0, 0, z, STAIR_X1, h, Math.min(z + 1, -0.2))
  }
  // Turnstile cabinets, the paid-side railing, booth, fare machines and the
  // central column in the station house.
  for (let i = 0; i < 7; i++) {
    const x = GATE.x + (i - 3) * 1.41
    box(x - 0.16, 0, GATE.z - 0.62, x + 0.16, 1.0, GATE.z + 0.62)
  }
  box(GATE.x + 4.2, 0, GATE.z - 0.05, 21.3, 1.0, GATE.z + 0.05)
  box(17.55, 0, 15.15, 20.05, 2.5, 17.45)
  box(8.2, 0, 17.9, 8.95, 1.9, 21.3)
  box(16.3, 0, 19.3, 16.9, 4.4, 19.9)
  // Benches and the windbreak shelter on the platform.
  for (const z of [4.5, 11, 17.5, 24, -33, -46]) box(-7.1, DECK, z - 0.95, -6.6, DECK + 0.85, z + 0.95)
  box(-7.35, DECK, -22.65, -5.7, DECK + 2.5, -22.5)
  box(-7.35, DECK, -17.5, -5.7, DECK + 2.5, -17.35)
  box(-7.4, DECK, -22.6, -7.2, DECK + 2.5, -17.4)
  // Advertising cases near the railing.
  for (const z of [-14.5, -42]) box(-7.3, DECK, z - 0.07, -6.5, DECK + 1.9, z + 0.07)
  // Canopy columns (ribs every ~4.5 m, a column on every other one, as
  // column_zs in tools/western/station.py over California's WIDE_CANOPY).
  {
    const z0 = -37,
      z1 = 30,
      n = Math.round((z1 - z0) / 4.5)
    for (let j = 0; j <= n; j += 2) {
      const z = z0 + (j * (z1 - z0)) / n
      if (z > -88 + 1 && z < 36 - 0.5)
        for (const x of [-5.35, 5.35]) box(x - 0.2, DECK, z - 0.2, x + 0.2, DECK + 3.0, z + 0.2)
    }
  }

  const scenery = new T.Group()
  scene.add(scenery)
  // Fronts of the three fare machines: a photo of a real Ventra machine
  // (Eric Fischer, CC BY 2.0, see CREDITS.md), lit like the station house.
  const vendMap = loader.load(ventraURL)
  vendMap.colorSpace = T.SRGBColorSpace
  vendMap.anisotropy = 4
  const vendMat = new T.MeshBasicMaterial({ map: vendMap, color: 0xc9c2b6 })
  // (World-space geometry: the static scenery is merged by material below.)
  for (const z of [18.4, 19.6, 20.8]) {
    const g = new T.PlaneGeometry(0.96, 1.82)
    g.rotateY(Math.PI / 2)
    g.translate(8.976, 0.93, z)
    scenery.add(new T.Mesh(g, vendMat))
  }
  const ready = loadModel(stationURL, mats, scenery, props, (tag) =>
    tag.startsWith('prop-pane') ? 1 : tag.startsWith('prop-bin') ? 3 : 2,
  )

  const v = (x: number, y: number, z: number, out: T.Vector3) => out.set(x, y, z)
  const lookAt = new T.Vector3()
  return {
    id: 'california',
    name: 'California',
    far: 900,
    title: 'CALIFORNIA',
    tagline: 'BLUE LINE · ELEVATED',
    objective:
      'Hold the platform and the stairs. Protect the survivors<br>in the station house on California Avenue.',
    unit: 'CTA BODY 4 X22110895',
    footer: 'CALIFORNIA · V8',
    walls,
    props,
    // The deck is timber, the street and stairs concrete, the station house
    // plaster; the rest (columns, railings, shelter, turnstiles) is steel.
    bulletStop(o, d, max, n) {
      return wallHit(brick, o, d, max, HOUSE_TOP, n)
    },
    surface(p, n, b) {
      if (n.y > 0.7) return p.y > DECK - 0.3 ? 'wood' : 'stone'
      if (!b) return undefined
      if (p.y > DECK - 0.1 && b.min.x > -7.15 && b.max.x < -6.55 && b.max.y < DECK + 0.9)
        return 'wood' // bench
      if (p.x > 7.6 && p.y < HOUSE_TOP && b.max.x - b.min.x > 0.5) return 'stone'
      return 'metal'
    },
    gate: GATE,
    train: { x: -1.9, y: DECK, stop: 30, title: 28.14, approach: 70.7 },
    survivors: [
      [10.2, 0, 20.4],
      [12.4, 0, 20.9],
      [14.6, 0, 20.4],
    ],
    extras: [
      [-5.0, DECK, 18.5],
      [-6.3, DECK, 12.6],
      [-4.7, DECK, 6.2],
      [-5.9, DECK, 23.4],
    ],
    start: { at: [-5.6, DECK, -6], yaw: Math.PI, pitch: -0.06 },
    benchmark: { at: [-5.5, DECK, 22], yaw: 0, pitch: -0.08 },
    floor(x, z, y) {
      if (onStair(x, z)) {
        const s = stairY(z)
        return y > s - 1.0 ? s : 0
      }
      return y > 4.5 ? DECK : 0
    },
    outside(x, z, y) {
      if (y > 4.5 || (onStair(x, z) && y > stairY(z) - 1.0)) {
        if (x > -7.22 && x < -3.88 && z > -87.6 && z < 35.6) return false
        if (x > -9.3 && x < -7.0 && z > -2.15 && z < -0.25) return false
        if (x > STAIR_X0 + 0.12 && x < STAIR_X1 - 0.12 && z > STAIR_FOOT - 0.3 && z < -0.3) return false
        return true
      }
      if (x > -11.45 && x < 17.7 && z > -39.5 && z < 8.25) return false
      if (x > 10.65 && x < 12.3 && z > 7.5 && z < 9.9) return false
      return !inHouse(x, z)
    },
    ceiling(x, z, y) {
      if (onStair(x, z)) return stairY(Math.min(z, -2.2)) + 0.75
      // Under the long canopy (WIDE_CANOPY in tools/california/station.py).
      if (y > 4.5) return x > -7.7 && x < 7.7 && z > -37.5 && z < 30.5 ? DECK + 3.2 : 99
      if (inHouse(x, z)) return 2.6
      return Math.abs(x) < 8 ? 2.4 : 99
    },
    slope(x, z, y) {
      if (!onStair(x, z) || y < 0.05 || y > DECK - 0.05) return 0
      return (z > -7.5 && z < -2.2) || (z > STAIR_FOOT && z < -9) ? 3.3 / 5.3 : 0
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
        if (p.z > 0.4) return v(lane, DECK, Math.max(p.z - 2.5, -1.2), out)
        return v(-8.4, DECK, -1.2, out)
      }
      // Down the steps, then sideways clear of the stair foot before turning
      // for the station house (a waypoint on the zone's edge would pull the
      // walker back onto the stair).
      if (onStair(p.x, p.z) && p.y > 0.25) return v(-8.4, 0, -16, out)
      if (p.x < -6.9 && p.z > -17 && p.z < 0) return v(-6.5, 0, Math.min(p.z, -15.2), out)
      if (!inHouse(p.x, p.z) && p.z < 8.6) {
        if (Math.abs(p.x - 11.45) < 0.8 && p.z > 6.6) return v(11.45, 0, 10.2, out)
        return v(11.45, 0, 7.2, out)
      }
      if (p.z < GATE.z - 1.85) return v(passage, 0, GATE.z - 1.65, out)
      if (p.z < GATE.z + 1.1) return v(passage, 0, GATE.z + 1.37, out)
      return out.copy(goal)
    },
    handLight(x, y, z, out, tilt) {
      if (inHouse(x, z)) out.set(0.78, 0.72, 0.62)
      else if (y > 4.5 && x > -7.7 && x < -3.4 && z > 0.6 && z < 26.8) out.set(0.86, 0.88, 0.92)
      else if (y < 4.5 && Math.abs(x) < 8) out.set(0.72, 0.74, 0.78)
      else out.set(1.18, 1.08, 0.94)
      tilt.set(0.3, -0.15)
    },
    titleCamera(cam, t) {
      cam.position.set(-6.4 + Math.sin(t * 0.11) * 0.35, DECK + 1.8 + Math.sin(t * 0.07) * 0.08, 38.5)
      lookAt.set(-3.0, DECK + 1.1, 12 + Math.sin(t * 0.09) * 1.5)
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
