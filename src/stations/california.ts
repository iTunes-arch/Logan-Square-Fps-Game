import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Breakable, Station } from '../level'
import { stops } from '../train'
import { glass as paintedGlass } from '../art'
import { daylight, sky } from './daylight'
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

function inset(ring: [number, number][], d: number): [number, number][] {
  const m = ring.length
  let area = 0
  for (let i = 0; i < m; i++) {
    const [x0, z0] = ring[i],
      [x1, z1] = ring[(i + 1) % m]
    area += x0 * z1 - x1 * z0
  }
  const s = area > 0 ? 1 : -1
  return ring.map((p, i) => {
    const a = ring[(i + m - 1) % m],
      b = ring[(i + 1) % m]
    const e0 = new T.Vector2(p[0] - a[0], p[1] - a[1]).normalize()
    const e1 = new T.Vector2(b[0] - p[0], b[1] - p[1]).normalize()
    const n0 = new T.Vector2(-e0.y, e0.x).multiplyScalar(s)
    const n1 = new T.Vector2(-e1.y, e1.x).multiplyScalar(s)
    const bis = n0.clone().add(n1).normalize()
    const k = d / Math.max(bis.dot(n0), 0.2)
    return [p[0] + bis.x * k, p[1] + bis.y * k]
  })
}
function inside(ring: [number, number][], x: number, z: number) {
  let c = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i],
      [xj, zj] = ring[j]
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c
  }
  return c
}
const room = inset(HOUSE, 0.72)
// Faces of the station house walls that stop bullets: outside and inside
// of the brick, without the front on California Avenue (doors and glass).
const brick = [HOUSE, inset(HOUSE, 0.42)].flatMap((ring) =>
  ring
    .map((a, i) => [a, ring[(i + 1) % ring.length]] as const)
    .filter(([a, b]) => Math.max(a[1], b[1]) > 9.2),
)
const inHouse = (x: number, z: number) => inside(room, x, z)

// Material table: texture set, tile size in metres and PBR response.
type Spec = {
  set?: string
  tile?: number | [number, number]
  color?: number
  rough?: number
  metal?: number
  cut?: boolean
  emit?: number
  glow?: number
  glass?: boolean
  normal?: number
}
const paintWhite: Spec = { set: 'paint', tile: 2, color: 0xf2f1ec, rough: 0.42 }
const SPECS: Record<string, Spec> = {
  steel: { set: 'paint', tile: 2, color: 0xcf9f3a, rough: 0.5 }, // CTA repainted the viaduct gold in 2014
  white: paintWhite,
  trim: paintWhite,
  rafter: paintWhite,
  soffit: { set: 'corrugated', tile: 0.6, color: 0xf2f1ec, rough: 0.55 },
  sash: paintWhite,
  lattice: { set: 'lattice', tile: 0.4, color: 0xf2f1ec, rough: 0.45, cut: true },
  ironwork: { set: 'ironwork', tile: 1, rough: 0.42, cut: true },
  pickets: { set: 'pickets', tile: [1.22, 0.79], rough: 0.45, cut: true },
  fence: { set: 'fence', tile: 1, rough: 0.5, cut: true },
  concrete: { set: 'concrete', tile: 3, rough: 0.9 },
  apron: { set: 'concrete', tile: 3, rough: 0.88 },
  ground: { set: 'concrete', tile: 6, color: 0xd8d4cc, rough: 0.92 },
  tread: { set: 'concrete', tile: 1.5, color: 0xb8b6b0, rough: 0.8 },
  nosing: { set: 'grime', tile: 1, color: 0xe3b81f, rough: 0.5 },
  riser: { set: 'paint', tile: 2, color: 0x1b5ab8, rough: 0.5 },
  ties: { set: 'ties', tile: 1, rough: 0.85 },
  timber: { set: 'ties', tile: 1, color: 0xc4a47e, rough: 0.8 },
  rail: { set: 'grime', tile: 1, color: 0x5b4434, rough: 0.75, metal: 0.4 },
  railhead: { set: 'brushed', tile: 1, color: 0xc8c8c8, rough: 0.22, metal: 1 },
  cover: { set: 'grime', tile: 1, color: 0xc9b47a, rough: 0.7 },
  insulator: { set: 'grime', tile: 1, color: 0xd9d2c2, rough: 0.5 },
  deck: { set: 'deck', tile: 2, rough: 0.82 },
  tactile: { set: 'tactile', tile: 0.6, rough: 0.55 },
  black: { set: 'grime', tile: 1, color: 0x1d1e20, rough: 0.5 },
  bench: { set: 'benchwood', tile: 1, rough: 0.6 },
  galv: { set: 'galv', tile: 1, rough: 0.38, metal: 0.85 },
  stainless: { set: 'brushed', tile: 1, rough: 0.28, metal: 1 },
  roof: { set: 'seam', tile: 1.8, rough: 0.5 },
  corrugated: { set: 'corrugated', tile: 0.6, rough: 0.45, metal: 0.5 },
  signpost: { set: 'grime', tile: 1, color: 0x26292c, rough: 0.5 },
  signs: { set: 'signs', tile: 1, rough: 0.35, glow: 0.18 },
  brick: { set: 'brick', tile: 1, rough: 0.85 },
  stone: { set: 'stone', tile: 2, rough: 0.7 },
  terracotta: { set: 'terracotta', tile: 0.8, rough: 0.65 },
  cornice: { set: 'terracotta', tile: 0.8, rough: 0.65 },
  roofing: { set: 'grime', tile: 2, color: 0x2e2d2b, rough: 0.95 },
  ceiling: { set: 'plaster', tile: 2, rough: 0.9 },
  plaster: { set: 'plaster', tile: 2, rough: 0.9 },
  tile: { set: 'tile', tile: 1.2, rough: 0.16 },
  wood: { set: 'wood', tile: 1, rough: 0.35 },
  blue: { set: 'paint', tile: 2, color: 0x1b5ab8, rough: 0.45 },
  reader: { color: 0x121314, rough: 0.3 },
  vend: { set: 'grime', tile: 1, color: 0xa3a6a8, rough: 0.35 },
  glass: { glass: true },
  doorglass: { glass: true },
  bulb: { color: 0xfff1d2, emit: 2.5 },
  lightpanel: { color: 0xfff4e2, emit: 2.2 },
  heater: { color: 0xff6a24, emit: 3 },
  screen: { color: 0x58b4ff, emit: 1.4 },
  valance: { set: 'valance', tile: 1, color: 0xf2f1ec, rough: 0.5, cut: true },
  posters: { set: 'posters', tile: 1, rough: 0.25, glow: 0.35 },
  tracker: { set: 'tracker', tile: 1, rough: 0.3, glow: 2.2 },
  // The blocks around the station (tools/california/city.py).
  cityground: { set: 'cityground', tile: 1, rough: 0.9 },
  storefront: { set: 'storefront', tile: [12.4, 4.2], rough: 0.4 },
  garage: { set: 'garage', tile: [3.1, 3.0], rough: 0.7 },
  coping: { set: 'stone', tile: 2, rough: 0.7 },
  ...Object.fromEntries(
    ['brick_red', 'brick_brown', 'brick_cream', 'brick_dark', 'greystone', 'siding'].flatMap((st) => [
      ['fac_' + st, { set: 'fac_' + st, tile: [6.2, 7.1], rough: 0.8 } as Spec],
      ['wall_' + st, { set: 'wall_' + st, tile: 2, rough: 0.85 } as Spec],
    ]),
  ),
}

const BUMPY = new Set([
  'deck', 'brick', 'stone', 'terracotta', 'tactile', 'corrugated', 'seam', 'tile', 'benchwood', 'ties', 'ironwork',
])
const loader = new T.TextureLoader()
const sets = new Map<string, T.Texture>()
function load(name: string, color: boolean) {
  const key = name + (color ? '-c' : '-n')
  let t = sets.get(key)
  if (!t) {
    const base = '../assets/california/tex/' + key
    const url = textures[base + '.avif'] ?? textures[base + '.webp']
    if (!url) return undefined
    t = loader.load(url)
    t.flipY = false
    t.wrapS = t.wrapT = T.RepeatWrapping
    t.colorSpace = color ? T.SRGBColorSpace : T.NoColorSpace
    t.anisotropy = 4
    sets.set(key, t)
  }
  return t
}
function tiled(t: T.Texture | undefined, tile: number | [number, number]) {
  if (!t) return undefined
  const [tu, tv] = typeof tile === 'number' ? [tile, tile] : tile
  if (tu === 1 && tv === 1) return t
  const c = t.clone()
  c.repeat.set(1 / tu, 1 / tv)
  c.needsUpdate = true
  return c
}

// Lightmapped materials: RGB holds the baked sky and bounce light encoded
// as sqrt(L / 4), A holds the baked sun visibility. Diffuse IBL is replaced
// by the lightmap; reflections are dimmed where the lightmap is dark; the
// real-time sun uses the darker of its shadow map and the baked mask.
const bakedSun = `
float bakedSun = 1.0;
#ifdef USE_LIGHTMAP
  bakedSun = texture2D( lightMap, vLightMapUv ).a;
#endif
`
function lightsBegin() {
  let chunk = T.ShaderChunk.lights_fragment_begin
  const start = chunk.indexOf('getDirectionalLightInfo( directionalLight, directLight );')
  const end = chunk.indexOf('RE_Direct(', start)
  let body = chunk.slice(start, end)
  body = body.replace(
    'directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow(',
    'rtShadow = ( directLight.visible && receiveShadow ) ? getShadow(',
  )
  body = body.replace(
    'getDirectionalLightInfo( directionalLight, directLight );',
    'getDirectionalLightInfo( directionalLight, directLight );\n\t\tfloat rtShadow = 1.0;',
  )
  body += 'directLight.color *= min( rtShadow, bakedSun );\n\t\t'
  chunk = chunk.slice(0, start) + body + chunk.slice(end)
  return bakedSun + chunk
}
const lightsMaps = `
#if defined( RE_IndirectDiffuse )
  #ifdef USE_LIGHTMAP
    vec4 lmTexel = texture2D( lightMap, vLightMapUv );
    vec3 lightMapIrradiance = lmTexel.rgb * lmTexel.rgb * 4.0 * lightMapIntensity;
    irradiance += lightMapIrradiance;
  #elif defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_PMREM )
    iblIrradiance += getIBLIrradiance( geometryNormal );
  #endif
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular ) && defined( REFLECT )
  float specOcclusion = 1.0;
  #ifdef USE_LIGHTMAP
    specOcclusion = clamp( dot( lightMapIrradiance, vec3( .2126, .7152, .0722 ) ) / 2.6, .03, 1. );
  #endif
  radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness ) * specOcclusion;
#endif
`
function patch(m: T.MeshStandardMaterial | T.MeshLambertMaterial, reflect: boolean) {
  // Only glossy and metal surfaces sample the sky for reflections.
  if (reflect) m.defines = { REFLECT: '' }
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <lights_fragment_begin>', lightsBegin())
      .replace('#include <lights_fragment_maps>', lightsMaps)
  }
  m.customProgramCacheKey = () => 'california-lightmap' + (reflect ? '-r' : '') + m.type
}

type Surface = T.MeshStandardMaterial | T.MeshPhysicalMaterial | T.MeshLambertMaterial
const materials = new Map<string, Surface>()
function material(name: string, atlas: string, lightMap?: T.Texture) {
  const key = name + '|' + atlas
  let m = materials.get(key)
  if (m) return m
  const s = SPECS[name] ?? { color: 0x888888 }
  if (s.glass) {
    const g = new T.MeshPhysicalMaterial({
      color: 0x6f8489,
      roughness: 0.04,
      metalness: 0,
      transparent: true,
      opacity: 0.1,
      side: T.DoubleSide,
      depthWrite: false,
      envMapIntensity: 0.7,
    })
    materials.set(key, g)
    return g
  }
  const tile = s.tile ?? 1
  const reflect = (s.rough ?? 0.6) < 0.5 || (s.metal ?? 0) > 0
  const common = {
    color: s.color ?? 0xffffff,
    map: s.set ? tiled(load(s.set, true), tile) : null,
    // Relief maps only where the surface reads up close.
    normalMap: s.set && BUMPY.has(s.set) ? (tiled(load(s.set, false), tile) ?? null) : null,
    alphaTest: s.cut ? 0.5 : 0,
    side: s.cut ? T.DoubleSide : T.FrontSide,
  }
  // Rough, baked surfaces are most of the screen: Lambert shading gives the
  // same diffuse sun and lightmap for far less work per pixel. Glossy and
  // metal ones keep the full PBR model for their reflections.
  const lm: T.MeshStandardMaterial | T.MeshLambertMaterial =
    lightMap && !reflect
      ? new T.MeshLambertMaterial(common)
      : new T.MeshStandardMaterial({ ...common, roughness: s.rough ?? 0.6, metalness: s.metal ?? 0 })
  lm.normalScale.set(1, -1)
  if (s.emit) {
    lm.emissive.set(s.color ?? 0xffffff)
    lm.emissiveIntensity = s.emit
  }
  if (s.glow && lm.map) {
    lm.emissiveMap = lm.map
    lm.emissive.set(0xffffff)
    lm.emissiveIntensity = s.glow
  }
  if (lightMap) {
    lm.lightMap = lightMap
    lm.lightMapIntensity = Math.PI
    patch(lm, reflect)
  }
  m = lm
  m.name = name
  materials.set(key, m)
  return m
}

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

  const sun = new T.DirectionalLight(SUN_COLOR, SUN_STRENGTH)
  sun.position.copy(SUN).multiplyScalar(80)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  const sc = sun.shadow.camera
  sc.left = sc.bottom = -30
  sc.right = sc.top = 30
  sc.near = 1
  sc.far = 200
  sun.shadow.bias = -0.0004
  sun.shadow.normalBias = 0.03
  scene.add(sun, sun.target)
  // Sky fill for the unlit cast, train and hands (lightmapped surfaces
  // ignore it: their sky light is baked).
  const fill = new T.HemisphereLight(0xb9d4ff, 0x6e6252, 0.35)
  scene.add(fill)

  backdrop(
    scene,
    (name) => load(name, true),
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
  // Canopy columns.
  for (let i = 0; i < 5; i++) {
    const z = 1.8 + (i * (26.4 - 1 - 1.6)) / 4
    box(-5.65, DECK, z - 0.12, -5.45, DECK + 2.8, z + 0.12)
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
  const lms = new Map<string, T.Texture>()
  const lightMap = (atlas: string) => {
    let t = lms.get(atlas)
    if (!t) {
      const lm = '../assets/california/lm-' + atlas
      const url = lightmaps[lm + '.webp'] ?? lightmaps[lm + '.avif']
      if (!url) return undefined
      t = loader.load(url)
      t.flipY = false
      t.channel = 1
      t.colorSpace = T.NoColorSpace
      t.generateMipmaps = true
      lms.set(atlas, t)
    }
    return t
  }
  const ready = new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .loadAsync(stationURL)
    .then((gltf) => {
      const meshes: T.Mesh[] = []
      gltf.scene.traverse((o) => {
        if (o instanceof T.Mesh) meshes.push(o)
      })
      const breakables = new Map<string, T.Group>()
      for (const m of meshes) {
        const u = m.userData as { atlas?: string; mat?: string; tag?: string }
        const name = u.mat ?? (m.material as T.Material).name
        const atlas = u.atlas ?? 'core'
        ;(m.material as T.Material).dispose()
        m.material = material(name, atlas, lightMap(atlas))
        // Static shadows are baked into the lightmap's alpha; only things
        // that move or break cast real-time shadows.
        m.castShadow = !!u.tag?.startsWith('prop-') && !SPECS[name]?.glass
        m.receiveShadow = true
        m.updateMatrixWorld(true)
        const g = m.geometry
        g.applyMatrix4(m.matrixWorld)
        m.position.set(0, 0, 0)
        m.rotation.set(0, 0, 0)
        m.scale.set(1, 1, 1)
        m.updateMatrix()
        if (u.tag?.startsWith('prop-')) {
          let grp = breakables.get(u.tag)
          if (!grp) {
            grp = new T.Group()
            breakables.set(u.tag, grp)
            scenery.add(grp)
          }
          grp.add(m)
        } else scenery.add(m)
      }
      // One draw call per material: merge the static pieces that share one.
      const byMaterial = new Map<T.Material, T.Mesh[]>()
      for (const m of [...scenery.children])
        if (m instanceof T.Mesh) {
          const list = byMaterial.get(m.material as T.Material) ?? []
          list.push(m)
          byMaterial.set(m.material as T.Material, list)
        }
      for (const [mat, list] of byMaterial) {
        if (list.length < 2) continue
        const merged = mergeGeometries(list.map((m) => m.geometry))
        if (!merged) continue
        const one = new T.Mesh(merged, mat)
        one.castShadow = list[0].castShadow
        one.receiveShadow = true
        for (const m of list) {
          m.geometry.dispose()
          scenery.remove(m)
        }
        scenery.add(one)
      }
      for (const [tag, g] of breakables) {
        const glass = tag.startsWith('prop-pane')
        const hp = glass ? 1 : tag.startsWith('prop-bin') ? 3 : 2
        props.push({ group: g, hit: new T.Box3().setFromObject(g), hp, max: hp, glass })
      }
      gltf.scene.clear()
    })

  const v = (x: number, y: number, z: number, out: T.Vector3) => out.set(x, y, z)
  const lookAt = new T.Vector3()
  let crowdShadows = false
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
      let best = max
      for (const [a, b] of brick) {
        const ex = b[0] - a[0],
          ez = b[1] - a[1]
        const den = d.x * ez - d.z * ex
        if (Math.abs(den) < 1e-6) continue
        const ax = a[0] - o.x,
          az = a[1] - o.z
        const t = (ax * ez - az * ex) / den
        const u = (ax * d.z - az * d.x) / den
        if (t <= 0.05 || t >= best || u < 0 || u > 1) continue
        const y = o.y + d.y * t
        if (y < 0 || y > HOUSE_TOP) continue
        best = t
        n.set(-ez, 0, ex).normalize()
        if (n.dot(d) > 0) n.negate()
      }
      return best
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
      if (y > 4.5) return x > -7.7 && x < -3.4 && z > 0.6 && z < 26.8 ? DECK + 1.0 : 99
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
      if (onStair(p.x, p.z) || (p.x < -7 && p.z > -16 && p.z < 0)) return v(-8.4, 0, -16, out)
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
      // Daylight versions of the train's materials: the subway build bakes
      // tunnel lighting into its vertex colours and shaders.
      train.traverse((o) => {
        if (!(o instanceof T.Mesh)) return
        const old = o.material as T.MeshBasicMaterial
        if (!(old instanceof T.MeshBasicMaterial)) return
        if (old.map === paintedGlass) {
          // The subway build paints the far-side windows dark; out here
          // they should show the street through them.
          o.material = new T.MeshStandardMaterial({
            color: 0x1b2833,
            roughness: 0.06,
            metalness: 0.1,
            transparent: true,
            opacity: 0.4,
            depthWrite: false,
            envMapIntensity: 1.6,
            side: T.DoubleSide,
          })
          return
        }
        if (old.transparent) {
          // Tinted windows: dark glass that mirrors the sky and the station.
          if (old.map && !old.depthWrite) {
            o.material = new T.MeshStandardMaterial({
              color: 0x22323d,
              map: old.map,
              roughness: 0.06,
              metalness: 0.1,
              transparent: true,
              opacity: 0.5,
              depthWrite: false,
              envMapIntensity: 1.6,
              side: T.DoubleSide,
            })
          }
          return
        }
        // The car body takes the sun: stainless sides and dark trim. The
        // interior keeps its painted fluorescent lighting, so it doesn't
        // glow like an outdoor surface behind the glass.
        const stainless = old.customProgramCacheKey?.() === 'side-finish'
        const l = old.color.r * 0.3 + old.color.g * 0.59 + old.color.b * 0.11
        if (!stainless && (l > 0.12 || old.map)) {
          old.color.multiplyScalar(0.8)
          return
        }
        const m = new T.MeshStandardMaterial({
          color: old.color,
          map: old.map,
          vertexColors: old.vertexColors,
          roughness: stainless ? 0.3 : 0.6,
          metalness: stainless ? 0.85 : 0.3,
          envMapIntensity: stainless ? 1.3 : 1,
          side: old.side,
        })
        o.material = m
        o.castShadow = true
        o.receiveShadow = true
      })
    },
    frame(f) {
      // The crowd batches appear after attach(); let them cast sun shadows.
      if (!crowdShadows) {
        crowdShadows = true
        scene.traverse((o) => {
          if (o instanceof T.InstancedMesh && !(o.material as T.Material).alphaTest) o.castShadow = true
        })
      }
      // Keep the shadow frustum around the camera, snapped to texels.
      const size = f.height > 700 ? 2048 : 1024
      if (sun.shadow.mapSize.x !== size) {
        sun.shadow.mapSize.set(size, size)
        sun.shadow.map?.dispose()
        sun.shadow.map = null
      }
      const c = f.cam.position
      const step = 60 / size
      const tx = Math.round(c.x / step) * step,
        tz = Math.round(c.z / step) * step
      sun.target.position.set(tx, 0, tz)
      sun.position.set(tx, 0, tz).addScaledVector(SUN, 90)
      sun.target.updateMatrixWorld()
    },
  }
}
