import * as T from 'three'

// A flock of pigeons circling over an elevated station: three instanced
// meshes (bodies and both wings), so the whole flock costs three draw calls.
// Gunfire and blasts scatter them wider and higher; they settle back after.

const N = 16

export function flock(scene: T.Scene, centre: T.Vector3, spread = 16) {
  const body = new T.SphereGeometry(0.11, 8, 6)
  body.scale(0.8, 0.75, 1.6)
  const head = new T.SphereGeometry(0.06, 6, 5)
  head.translate(0, 0.05, 0.17)
  const tail = new T.ConeGeometry(0.06, 0.16, 4)
  tail.rotateX(-Math.PI / 2)
  tail.translate(0, 0, -0.2)
  const bodyGeo = mergeSimple([body, head, tail])
  // A wing is a tapered plate hinged at the body's side (x = 0).
  const wing = new T.BufferGeometry()
  wing.setAttribute(
    'position',
    new T.Float32BufferAttribute([0, 0, 0.09, 0.34, 0, 0.02, 0.3, 0, -0.07, 0, 0, -0.08, 0.34, 0, 0.02, 0.3, 0, -0.07], 3),
  )
  wing.setIndex([0, 1, 3, 1, 2, 3])
  wing.computeVertexNormals()
  const grey = new T.MeshStandardMaterial({ color: 0x8a8f99, roughness: 0.85, side: T.DoubleSide })
  const bodies = new T.InstancedMesh(bodyGeo, grey, N)
  const left = new T.InstancedMesh(wing, grey, N)
  const right = new T.InstancedMesh(wing, grey, N)
  for (const m of [bodies, left, right]) {
    m.frustumCulled = false
    m.castShadow = false
    scene.add(m)
  }
  const birds = Array.from({ length: N }, (_, i) => ({
    angle: (i / N) * Math.PI * 2 + Math.random(),
    radius: spread * (0.45 + Math.random() * 0.6),
    height: 2 + Math.random() * 4,
    speed: (0.32 + Math.random() * 0.2) * (i % 2 ? 1 : -1),
    flap: Math.random() * 6,
    bob: Math.random() * 6,
  }))
  let alarm = 0
  const m4 = new T.Matrix4(),
    q = new T.Quaternion(),
    e = new T.Euler(),
    p = new T.Vector3(),
    s = new T.Vector3(1, 1, 1),
    wingM = new T.Matrix4(),
    tmp = new T.Matrix4(),
    flip = new T.Matrix4().makeScale(-1, 1, 1)
  return {
    /** A shot or blast went off: the flock bolts. */
    scare(amount = 1) {
      alarm = Math.min(1, alarm + amount)
    },
    tick(dt: number) {
      alarm = Math.max(0, alarm - dt * 0.12)
      const fast = 1 + alarm * 2.2
      for (const [i, b] of birds.entries()) {
        b.angle += (b.speed * fast * dt * 8) / b.radius
        b.flap += dt * (alarm > 0.2 ? 16 : 9 + Math.sin(b.bob) * 3)
        b.bob += dt * 0.7
        const r = b.radius * (1 + alarm * 0.9)
        p.set(
          centre.x + Math.cos(b.angle) * r,
          centre.y + b.height + alarm * 9 + Math.sin(b.bob) * 1.2,
          centre.z + Math.sin(b.angle) * r * 1.6,
        )
        // Facing along the circle, banked into the turn.
        const heading = Math.atan2(-Math.sin(b.angle) * Math.sign(b.speed), Math.cos(b.angle) * Math.sign(b.speed) * 1.6)
        e.set(Math.sin(b.bob * 2) * 0.1, heading, -Math.sign(b.speed) * 0.35)
        q.setFromEuler(e)
        m4.compose(p, q, s)
        bodies.setMatrixAt(i, m4)
        // Flap, with a glide now and then while calm.
        const glide = alarm < 0.2 && Math.sin(b.bob * 1.3) > 0.4
        const a = glide ? 0.12 : Math.sin(b.flap) * 0.75
        wingM.makeRotationZ(a)
        left.setMatrixAt(i, tmp.copy(m4).multiply(wingM))
        right.setMatrixAt(i, tmp.copy(m4).multiply(flip).multiply(wingM))
      }
      bodies.instanceMatrix.needsUpdate = left.instanceMatrix.needsUpdate = right.instanceMatrix.needsUpdate = true
    },
  }
}

// Merge a few non-indexed-compatible geometries (position and normal only).
function mergeSimple(parts: T.BufferGeometry[]) {
  const pos: number[] = [],
    nor: number[] = []
  for (const g0 of parts) {
    const g = g0.index ? g0.toNonIndexed() : g0
    pos.push(...(g.getAttribute('position').array as Float32Array))
    nor.push(...(g.getAttribute('normal').array as Float32Array))
  }
  const out = new T.BufferGeometry()
  out.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  out.setAttribute('normal', new T.Float32BufferAttribute(nor, 3))
  return out
}
