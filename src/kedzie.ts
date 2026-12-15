import * as T from 'three'
import { texture, noise, grad } from './art'

// Kedzie stair at Logan Square: a 3.6 m stair between two escalators, all
// inside the platform edge (|x| 3.15), rising 4 m over z 0..8. The porches
// beside the escalators are walkable balconies off the mezzanine.
export const STAIR = 1.8,
  ESCALATOR = 2.55,
  PORCH = 3.19,
  RISE = 4,
  RUN = 8

// Left escalator runs up, right one down, at a real 0.5 m/s along the
// incline (0.45 m/s over the ground).
const SPEED = 0.45
export const direction = (x: number) => (x < 0 ? 1 : -1)

// Belt speed along z for a walker standing on an escalator, else 0.
export function belt(x: number, y: number, z: number) {
  const a = Math.abs(x)
  if (Math.abs(a - ESCALATOR) > 0.5 || z < -0.3 || z > RUN + 0.1) return 0
  if (Math.abs(y - Math.max(0, Math.min(RISE, z / 2))) > 0.35) return 0
  return direction(x) * SPEED
}

const STEPS = 25,
  PITCH = 1 / 3,
  WIDTH = 1.0

// Tread (top half of the texture) and riser cleats (bottom half): grooved
// aluminium with yellow demarcation along the sides and the back edge.
const skin = texture(256, 256, (c, w) => {
  grad(c, ['#3d454c', '#2a3036', '#2f363d', '#4d5862'])
  for (let i = 0; i < w; i += 6) {
    c.fillStyle = '#0b131b'
    c.fillRect(i, 0, 3, 128)
    c.fillStyle = '#8d9aa6'
    c.fillRect(i + 3, 0, 1, 128)
  }
  c.fillStyle = '#e3b23c'
  c.fillRect(0, 0, 18, 128)
  c.fillRect(w - 18, 0, 18, 128)
  c.fillRect(0, 0, w, 12)
  c.fillStyle = '#1a2026'
  c.fillRect(0, 128, w, 128)
  for (let i = 0; i < w; i += 6) {
    c.fillStyle = '#5c6874'
    c.fillRect(i, 128, 2, 128)
  }
  noise(c, 14)
})
skin.wrapS = skin.wrapT = T.ClampToEdgeWrapping

function stepGeometry() {
  // Tread: z from -PITCH/2 (front, downhill) to +PITCH/2; riser hangs below
  // the front edge and is scaled per instance near the landings.
  const tread = new T.PlaneGeometry(WIDTH, PITCH).rotateX(-Math.PI / 2)
  const uv = tread.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) uv.setY(i, 0.5 + uv.getY(i) * 0.5)
  // Riser across the front edge, facing downhill (-z) toward a climber.
  const riser = new T.PlaneGeometry(WIDTH, 1 / 6)
    .rotateY(Math.PI)
    .translate(0, -1 / 12, -PITCH / 2)
  const ru = riser.getAttribute('uv')
  for (let i = 0; i < ru.count; i++) ru.setY(i, ru.getY(i) * 0.5)
  const g = new T.BufferGeometry()
  const pos: number[] = [],
    uvs: number[] = [],
    shade: number[] = [],
    idx: number[] = []
  for (const [part, light] of [
    [tread, 0.86],
    [riser, 0.55],
  ] as const) {
    const p = part.getAttribute('position'),
      u = part.getAttribute('uv'),
      base = pos.length / 3
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i))
      uvs.push(u.getX(i), u.getY(i))
      shade.push(light, light, light * 1.04)
    }
    const ix = part.index!.array
    for (let i = 0; i < ix.length; i++) idx.push(base + ix[i])
  }
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
  g.setAttribute('color', new T.Float32BufferAttribute(shade, 3))
  g.setIndex(idx)
  return g
}

// Moving steps for both escalators; call the returned function every frame.
export function escalators(parent: T.Object3D) {
  const material = new T.MeshBasicMaterial({ map: skin, vertexColors: true })
  const geometry = stepGeometry()
  const sets = [-1, 1].map((k) => {
    const m = new T.InstancedMesh(geometry, material, STEPS)
    m.frustumCulled = false
    m.instanceMatrix.setUsage(T.DynamicDrawUsage)
    m.userData.moving = true
    parent.add(m)
    return { k, m }
  })
  const at = new T.Matrix4(),
    scale = new T.Vector3(),
    place = new T.Vector3(),
    turn = new T.Quaternion()
  return (time: number) => {
    for (const { k, m } of sets) {
      const shift = (((time * SPEED * direction(k)) / PITCH) % 1 + 1) % 1
      for (let j = 0; j < STEPS; j++) {
        // Step centres run from the lower landing (-PITCH/2, flush with the
        // platform) to the upper one (RUN - PITCH/2, flush with the mezzanine).
        const z = (j + shift) * PITCH - PITCH
        const y = Math.max(0, Math.min(RISE, z / 2 + 1 / 12)) + 0.004
        // Risers fold flat as steps reach the landings.
        const fold = Math.max(0, Math.min(1, (y - 0.01) * 6, (RISE - y) * 6))
        place.set(k * ESCALATOR, y, z)
        scale.set(1, Math.max(0.001, fold), 1)
        at.compose(place, turn, scale)
        m.setMatrixAt(j, at)
      }
      m.instanceMatrix.needsUpdate = true
    }
  }
}
