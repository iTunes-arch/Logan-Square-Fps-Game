import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Breakable, Frame } from '../level'
import { glass as paintedGlass } from '../art'

// Shared parts of the baked elevated stations (California, Western): the
// material table with lightmapped PBR, loading the Blender GLB, the sun and
// its camera-following shadow, and daylight versions of the train.

// Material table: texture set, tile size in metres and PBR response.
export type Spec = {
  set?: string
  tile?: number | [number, number]
  color?: number
  rough?: number
  metal?: number
  cut?: boolean
  emit?: number
  glow?: number
  glass?: boolean
  // Frosted glazing (skylights): brighter, slightly milky.
  frost?: boolean
  normal?: number
}

// Index URLs by file name without folder or extension ('deck-c'), the
// first map winning, so a station can override shared sets.
export function byName(...maps: Record<string, string>[]) {
  const out = new Map<string, string>()
  for (const m of maps)
    for (const [path, url] of Object.entries(m)) {
      const key = path.slice(path.lastIndexOf('/') + 1).replace(/\.(webp|avif)$/, '')
      if (!out.has(key)) out.set(key, url)
    }
  return out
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
  m.customProgramCacheKey = () => 'elevated-lightmap' + (reflect ? '-r' : '') + m.type
}

export type Surface = T.MeshStandardMaterial | T.MeshPhysicalMaterial | T.MeshLambertMaterial

export interface Materials {
  // A colour ('-c') or relief ('-n') texture set by name.
  load(name: string, color: boolean): T.Texture | undefined
  lightMap(atlas: string): T.Texture | undefined
  material(name: string, atlas: string): Surface
  spec(name: string): Spec | undefined
}

export function materials(opts: {
  textures: Map<string, string>
  lightmaps: Map<string, string>
  specs: Record<string, Spec>
  // Texture sets that get their relief map up close.
  bumpy: Set<string>
  anisotropy?: number
}): Materials {
  const loader = new T.TextureLoader()
  const sets = new Map<string, T.Texture>()
  function load(name: string, color: boolean) {
    const key = name + (color ? '-c' : '-n')
    let t = sets.get(key)
    if (!t) {
      const url = opts.textures.get(key)
      if (!url) return undefined
      t = loader.load(url)
      t.flipY = false
      t.wrapS = t.wrapT = T.RepeatWrapping
      t.colorSpace = color ? T.SRGBColorSpace : T.NoColorSpace
      t.anisotropy = opts.anisotropy ?? 4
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
  const lms = new Map<string, T.Texture>()
  function lightMap(atlas: string) {
    let t = lms.get(atlas)
    if (!t) {
      const url = opts.lightmaps.get('lm-' + atlas)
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
  const made = new Map<string, Surface>()
  function material(name: string, atlas: string) {
    const key = name + '|' + atlas
    let m = made.get(key)
    if (m) return m
    const s = opts.specs[name] ?? { color: 0x888888 }
    if (s.glass) {
      const g = new T.MeshPhysicalMaterial({
        color: s.frost ? 0xdfe8ea : 0x6f8489,
        roughness: s.frost ? 0.25 : 0.04,
        metalness: 0,
        transparent: true,
        opacity: s.frost ? 0.22 : 0.1,
        side: T.DoubleSide,
        depthWrite: false,
        envMapIntensity: 0.7,
      })
      made.set(key, g)
      return g
    }
    const lm = lightMap(atlas)
    const tile = s.tile ?? 1
    const reflect = (s.rough ?? 0.6) < 0.5 || (s.metal ?? 0) > 0
    const common = {
      color: s.color ?? 0xffffff,
      map: s.set ? tiled(load(s.set, true), tile) : null,
      normalMap: s.set && opts.bumpy.has(s.set) ? (tiled(load(s.set, false), tile) ?? null) : null,
      alphaTest: s.cut ? 0.5 : 0,
      side: s.cut ? T.DoubleSide : T.FrontSide,
    }
    // Rough, baked surfaces are most of the screen: Lambert shading gives the
    // same diffuse sun and lightmap for far less work per pixel. Glossy and
    // metal ones keep the full PBR model for their reflections.
    const out: T.MeshStandardMaterial | T.MeshLambertMaterial =
      lm && !reflect
        ? new T.MeshLambertMaterial(common)
        : new T.MeshStandardMaterial({ ...common, roughness: s.rough ?? 0.6, metalness: s.metal ?? 0 })
    out.normalScale.set(1, -1)
    if (s.normal) out.normalScale.multiplyScalar(s.normal)
    if (s.emit) {
      out.emissive.set(s.color ?? 0xffffff)
      out.emissiveIntensity = s.emit
    }
    if (s.glow && out.map) {
      out.emissiveMap = out.map
      out.emissive.set(0xffffff)
      out.emissiveIntensity = s.glow
    }
    if (lm) {
      out.lightMap = lm
      out.lightMapIntensity = Math.PI
      patch(out, reflect)
    }
    out.name = name
    made.set(key, out)
    return out
  }
  return { load, lightMap, material, spec: (n) => opts.specs[n] }
}

// Load the station GLB into `scenery`: assign materials, bake transforms
// into the geometry, merge static pieces per material (one draw call each)
// and collect the breakable props (tagged prop-* in Blender).
export function loadModel(
  url: string,
  mats: Materials,
  scenery: T.Group,
  props: Breakable[],
  hp: (tag: string) => number,
  // Optional fix-up of a piece's world-space geometry (by material name).
  trim?: (geometry: T.BufferGeometry, name: string) => void,
) {
  return new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .loadAsync(url)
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
        m.material = mats.material(name, atlas)
        // Static shadows are baked into the lightmap's alpha; only things
        // that move or break cast real-time shadows.
        m.castShadow = !!u.tag?.startsWith('prop-') && !mats.spec(name)?.glass
        m.receiveShadow = true
        m.updateMatrixWorld(true)
        m.geometry.applyMatrix4(m.matrixWorld)
        trim?.(m.geometry, name)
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
        const glass = tag.startsWith('prop-pane') || tag.startsWith('prop-wind')
        const h = hp(tag)
        props.push({ group: g, hit: new T.Box3().setFromObject(g), hp: h, max: h, glass })
      }
      gltf.scene.clear()
    })
}

// The real-time sun with a shadow map that follows the camera, snapped to
// its texels so static edges don't crawl.
export function sunlight(scene: T.Scene, dir: T.Vector3, color: T.Color, strength: number, reach = 30) {
  const sun = new T.DirectionalLight(color, strength)
  sun.position.copy(dir).multiplyScalar(80)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  const sc = sun.shadow.camera
  sc.left = sc.bottom = -reach
  sc.right = sc.top = reach
  sc.near = 1
  sc.far = 200
  sun.shadow.bias = -0.0004
  sun.shadow.normalBias = 0.03
  scene.add(sun, sun.target)
  let crowdShadows = false
  return {
    sun,
    frame(f: Frame) {
      // The crowd batches appear after attach(); let them cast sun shadows.
      if (!crowdShadows) {
        crowdShadows = true
        scene.traverse((o) => {
          if (o instanceof T.InstancedMesh && !(o.material as T.Material).alphaTest) o.castShadow = true
        })
      }
      // Ultra (1080p) gets a 4096 map: 1.5 cm texels over the 60 m it covers.
      const size = f.height > 1000 ? 4096 : f.height > 700 ? 2048 : 1024
      if (sun.shadow.mapSize.x !== size) {
        sun.shadow.mapSize.set(size, size)
        sun.shadow.map?.dispose()
        sun.shadow.map = null
      }
      const c = f.cam.position
      const step = (reach * 2) / size
      const tx = Math.round(c.x / step) * step,
        tz = Math.round(c.z / step) * step
      sun.target.position.set(tx, 0, tz)
      sun.position.set(tx, 0, tz).addScaledVector(dir, 90)
      sun.target.updateMatrixWorld()
    },
  }
}

// Daylight versions of the train's materials: the subway build bakes
// tunnel lighting into its vertex colours and shaders.
export function daylightTrain(train: T.Group) {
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
    o.material = new T.MeshStandardMaterial({
      color: old.color,
      map: old.map,
      vertexColors: old.vertexColors,
      roughness: stainless ? 0.3 : 0.6,
      metalness: stainless ? 0.85 : 0.3,
      envMapIntensity: stainless ? 1.3 : 1,
      side: old.side,
    })
    o.castShadow = true
    o.receiveShadow = true
  })
}

// Point-in-polygon and polygon inset for the station-house footprints.
export function inside(ring: [number, number][], x: number, z: number) {
  let c = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i],
      [xj, zj] = ring[j]
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c
  }
  return c
}
export function inset(ring: [number, number][], d: number): [number, number][] {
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
// Nearest hit of a ray (origin o, direction d) with wall segments in the
// (x, z) plane between heights 0 and top, writing the outward normal.
export function wallHit(
  segs: (readonly [[number, number], [number, number]])[],
  o: T.Vector3,
  d: T.Vector3,
  max: number,
  top: number,
  n: T.Vector3,
) {
  let best = max
  for (const [a, b] of segs) {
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
    if (y < 0 || y > top) continue
    best = t
    n.set(-ez, 0, ex).normalize()
    if (n.dot(d) > 0) n.negate()
  }
  return best
}

// Drop the triangles for which drop(a, b, c) is true (world positions).
export function dropTriangles(g: T.BufferGeometry, drop: (a: T.Vector3, b: T.Vector3, c: T.Vector3) => boolean) {
  const pos = g.getAttribute('position')
  const index = g.index
  const count = index ? index.count : pos.count
  const keep: number[] = []
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3()
  const at = (i: number) => (index ? index.getX(i) : i)
  for (let i = 0; i < count; i += 3) {
    const i0 = at(i),
      i1 = at(i + 1),
      i2 = at(i + 2)
    a.fromBufferAttribute(pos, i0)
    b.fromBufferAttribute(pos, i1)
    c.fromBufferAttribute(pos, i2)
    if (!drop(a, b, c)) keep.push(i0, i1, i2)
  }
  if (keep.length < count) g.setIndex(keep)
}
