import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
export const G = () => new T.Group()
export type Parent = T.Object3D
export type Paint = number | T.Texture | T.Material
let seed = 214
export function rnd() {
  seed = (seed * 16807) % 2147483647
  return seed / 2147483647
}
export function texture(
  w: number,
  h: number,
  draw: (c: CanvasRenderingContext2D, w: number, h: number) => void,
  rx = 1,
  ry = 1,
) {
  const cv = document.createElement('canvas')
  cv.width = w
  cv.height = h
  draw(cv.getContext('2d')!, w, h)
  const t = new T.CanvasTexture(cv)
  t.colorSpace = T.SRGBColorSpace
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.repeat.set(rx, ry)
  t.anisotropy = 4
  return t
}
export function noise(c: CanvasRenderingContext2D, n: number) {
  const { width: w, height: h } = c.canvas
  const pixels = c.getImageData(0, 0, w, h),
    d = pixels.data
  for (let i = 0; i < d.length; i += 4) {
    const a = (rnd() - 0.5) * n
    for (let j = 0; j < 3; j++) d[i + j] += a
  }
  c.putImageData(pixels, 0, 0)
}
export function grad(
  c: CanvasRenderingContext2D,
  colors: string[],
  hor = false,
) {
  const { width: w, height: h } = c.canvas
  const g = c.createLinearGradient(0, 0, hor ? w : 0, hor ? 0 : h)
  colors.forEach((s, i) => g.addColorStop(i / (colors.length - 1), s))
  c.fillStyle = g
  c.fillRect(0, 0, w, h)
}
export function label(
  s: string,
  bg = '#0a1724',
  color = '#fff',
  w = 512,
  h = 96,
) {
  return texture(w, h, (c, w, h) => {
    c.fillStyle = bg
    c.fillRect(0, 0, w, h)
    c.fillStyle = color
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = 'bold ' + h * 0.68 + 'px Arial'
    c.fillText(s, w / 2, h * 0.54, w * 0.94)
    noise(c, 8)
  })
}
const materials = new Map<Paint, T.Material>()
function material(p: Paint) {
  if (p instanceof T.Material) return p
  if (!materials.has(p))
    materials.set(
      p,
      new T.MeshBasicMaterial(
        typeof p === 'number' ? { color: p } : { map: p },
      ),
    )
  return materials.get(p)!
}
const cube = new T.BoxGeometry(),
  plane = new T.PlaneGeometry()
export function mesh(
  g: Parent,
  geo: T.BufferGeometry,
  p: Paint,
  x: number,
  y: number,
  z: number,
  a = 1,
  b = 1,
  d = 1,
) {
  const m = new T.Mesh(geo, material(p))
  m.scale.set(a, b, d)
  m.position.set(x, y, z)
  g.add(m)
  return m
}
export const box = (
  g: Parent,
  p: Paint,
  x: number,
  y: number,
  z: number,
  a: number,
  b: number,
  d: number,
) => mesh(g, cube, p, x, y, z, a, b, d)
export function panel(
  g: Parent,
  p: Paint,
  x: number,
  y: number,
  z: number,
  a: number,
  b: number,
  yaw = 0,
  tilt = 0,
) {
  const m = mesh(g, plane, p, x, y, z, a, b)
  m.rotation.set(tilt, yaw, 0, 'YXZ')
  return m
}
const cyl = new T.CylinderGeometry(1, 1, 1, 9)
export function rod(g: Parent, p: Paint, a: number[], b: number[], r: number) {
  const v = new T.Vector3().fromArray(a),
    d = new T.Vector3().fromArray(b).sub(v)
  v.addScaledVector(d, 0.5)
  const m = mesh(g, cyl, p, v.x, v.y, v.z, r, d.length(), r)
  m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize())
  return m
}
const egg = new T.SphereGeometry(1, 9, 7)
export const oval = (
  g: Parent,
  p: Paint,
  x: number,
  y: number,
  z: number,
  a: number,
  b: number,
  d: number,
) => mesh(g, egg, p, x, y, z, a, b, d)
const solid = new T.MeshBasicMaterial({ vertexColors: true })
// Bake directional shading into vertices and batch each painted surface type.
export function bake(group: T.Group) {
  const batches = new Map<T.Material, T.BufferGeometry[]>()
  for (const child of [...group.children]) {
    if (
      !(child instanceof T.Mesh) ||
      !(child.material instanceof T.MeshBasicMaterial) ||
      (child.material.transparent && !child.material.map) ||
      child.material.vertexColors
    )
      continue
    child.updateMatrix()
    const geo = child.geometry
      .clone()
      .applyMatrix4(child.matrix) as T.BufferGeometry
    let mat = child.material
    if (!mat.map && !mat.userData.emitter) {
      const normal = geo.getAttribute('normal'),
        colors = []
      for (let i = 0; i < normal.count; i++) {
        const brightness =
          mat.color.r > 0.87 && mat.color.g > 0.85
            ? 1
            : Math.max(
                0.17,
                0.61 +
                  normal.getY(i) * 0.39 -
                  normal.getX(i) * 0.2 +
                  normal.getZ(i) * 0.1,
              )
        colors.push(...mat.color.clone().multiplyScalar(brightness).toArray())
      }
      geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
      mat = solid
    }
    if (!batches.has(mat)) batches.set(mat, [])
    batches.get(mat)!.push(geo)
    group.remove(child)
  }
  for (const [mat, geos] of batches) {
    const merged = mergeGeometries(geos)
    group.add(new T.Mesh(merged, mat))
    geos.forEach((o) => o.dispose())
  }
  return group
}
function glowMap(colors: string[]) {
  return texture(128, 128, (c) => {
    const r = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    colors.forEach((v, i) => r.addColorStop(i / (colors.length - 1), v))
    c.fillStyle = r
    c.fillRect(0, 0, 128, 128)
  })
}
export const glow = glowMap([
  '#fff',
  '#ffffff77',
  '#ffffff26',
  '#ffffff0a',
  '#fff0',
])
export const shade = new T.MeshBasicMaterial({
  map: glowMap(['#03080ceb', '#06121ab0', '#03081150', '#03081115', '#0000']),
  transparent: true,
  depthWrite: false,
})
export function halo(
  g: Parent,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  color = 0x9ddaff,
  opacity = 0.5,
) {
  const m = new T.Sprite(
    new T.SpriteMaterial({
      map: glow,
      color,
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      opacity,
    }),
  )
  m.position.set(x, y, z)
  m.scale.set(w, h, 1)
  g.add(m)
  return m
}
export const steel = texture(128, 256, (c) => {
  grad(c, [
    '#607481',
    '#bdc8d0',
    '#576572',
    '#dae3e6',
    '#9aa8b4',
    '#435263',
    '#abb6ba',
  ])
  noise(c, 18)
})
export const glass = texture(256, 256, (c, w, h) => {
  grad(c, ['#0f1725', '#45647a', '#243748', '#0d1f31', '#0a131f'])
  for (let i = 0; i < 12; i++) {
    c.fillStyle = 'rgba(160,220,255,' + rnd() * 0.09 + ')'
    c.fillRect(rnd() * w, 0, rnd() * 34, h)
  }
  noise(c, 12)
})
export const blue = 0x087fe6,
  white = 0xf5ffff,
  dark = 0x152333,
  silver = 0xb5c6ce,
  half = Math.PI / 2

// Combine stationary light halos into one camera-facing batch, preserving the
// original color, depth test, and relative scale for every light.
export function batchHalos(group: T.Group) {
  const centers: number[] = [],
    corners: number[] = [],
    tints: number[] = [],
    uv: number[] = [],
    indices: number[] = []
  for (const item of [...group.children]) {
    if (!(item instanceof T.Sprite) || item.material.map !== glow) continue
    const first = centers.length / 3
    for (const [x, y] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]) {
      centers.push(...item.position.toArray())
      corners.push((x - 0.5) * item.scale.x, (y - 0.5) * item.scale.y)
      tints.push(...item.material.color.toArray(), item.material.opacity)
      uv.push(x, y)
    }
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3)
    group.remove(item)
  }
  if (!indices.length) return
  const geo = new T.BufferGeometry()
  for (const [key, data, n] of [
    ['position', centers, 3],
    ['offsetXY', corners, 2],
    ['tint', tints, 4],
    ['uv', uv, 2],
  ] as const)
    geo.setAttribute(key, new T.Float32BufferAttribute(data, n))
  geo.setIndex(indices)
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { sprite: { value: glow } },
    vertexShader: `
 attribute vec2 offsetXY;
 attribute vec4 tint;
 varying vec4 colorAlpha;
 varying vec2 vUv;
 void main(){
 vec4 p=modelViewMatrix*vec4(position,1.);
 p.xy+=offsetXY;
 gl_Position=projectionMatrix*p;
 colorAlpha=tint;
 vUv=uv;
 }`,
    fragmentShader: `
 varying vec2 vUv;
 varying vec4 colorAlpha;
 uniform sampler2D sprite;
 void main(){
 gl_FragColor=texture2D(sprite,vUv)*colorAlpha;
 #include <colorspace_fragment>
 }`,
  })
  const lights = new T.Mesh(geo, mat)
  lights.frustumCulled = false
  group.add(lights)
}
