import * as T from 'three'

// Bullet impacts: holes that stay on walls and floors, sparks off steel,
// dust off masonry and concrete, splinters off wood, and a short tracer
// from the gun. Everything is pooled: one draw call each for holes, sparks
// and the tracer, and a handful of dust sprites.

export type Surface = 'metal' | 'stone' | 'wood' | 'glass'

const HOLES = 64
const SPARKS = 48
const PUFFS = 6

function canvas(size: number, draw: (c: CanvasRenderingContext2D, s: number) => void) {
  const el = document.createElement('canvas')
  el.width = el.height = size
  draw(el.getContext('2d')!, size)
  const t = new T.CanvasTexture(el)
  t.colorSpace = T.SRGBColorSpace
  return t
}

// A dark crater with a ragged rim of chipped material around it.
const holeMap = canvas(64, (c, s) => {
  const h = s / 2
  const g = c.createRadialGradient(h, h, 0, h, h, h)
  g.addColorStop(0, 'rgba(6,5,4,1)')
  g.addColorStop(0.3, 'rgba(10,9,8,1)')
  g.addColorStop(0.42, 'rgba(40,36,32,0.85)')
  g.addColorStop(0.62, 'rgba(70,64,58,0.4)')
  g.addColorStop(1, 'rgba(90,84,76,0)')
  c.fillStyle = g
  c.fillRect(0, 0, s, s)
  // Radial cracks.
  c.strokeStyle = 'rgba(10,9,8,0.55)'
  c.lineWidth = 1.2
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + Math.sin(i * 12.9) * 0.4
    const r = h * (0.45 + 0.35 * Math.abs(Math.sin(i * 7.3)))
    c.beginPath()
    c.moveTo(h + Math.cos(a) * h * 0.15, h + Math.sin(a) * h * 0.15)
    c.lineTo(h + Math.cos(a + 0.15) * r, h + Math.sin(a + 0.15) * r)
    c.stroke()
  }
})

const puffMap = canvas(64, (c, s) => {
  const h = s / 2
  const g = c.createRadialGradient(h, h, 0, h, h, h)
  g.addColorStop(0, 'rgba(255,255,255,0.9)')
  g.addColorStop(0.45, 'rgba(255,255,255,0.45)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  c.fillStyle = g
  c.fillRect(0, 0, s, s)
})

// Hole size and tint by surface.
const HOLE: Record<Surface, [number, number]> = {
  metal: [0.07, 0x9a9a9a],
  stone: [0.12, 0xffffff],
  wood: [0.1, 0xb08a66],
  glass: [0, 0],
}
const DUST: Record<Surface, number> = {
  metal: 0x9a958c,
  stone: 0xcbbfa9,
  wood: 0xa88d6c,
  glass: 0xdde9ee,
}

export function impacts(scene: T.Scene) {
  const up = new T.Vector3(0, 1, 0)
  const m4 = new T.Matrix4()
  const q = new T.Quaternion()
  const s3 = new T.Vector3()
  const tmp = new T.Vector3()

  const holes = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({
      map: holeMap,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
      fog: true,
    }),
    HOLES,
  )
  holes.count = 0
  holes.frustumCulled = false
  holes.renderOrder = 2
  holes.instanceColor = new T.InstancedBufferAttribute(new Float32Array(HOLES * 3), 3)
  scene.add(holes)
  let nextHole = 0

  const sparkMesh = new T.InstancedMesh(
    new T.BoxGeometry(1, 1, 1).translate(0, 0, -0.5),
    new T.MeshBasicMaterial({
      color: 0xffc070,
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      fog: false,
    }),
    SPARKS,
  )
  sparkMesh.frustumCulled = false
  sparkMesh.count = 0
  scene.add(sparkMesh)
  const sparks = Array.from({ length: SPARKS }, () => ({
    p: new T.Vector3(),
    v: new T.Vector3(),
    life: 0,
    max: 1,
  }))
  let nextSpark = 0

  const puffs = Array.from({ length: PUFFS }, () => {
    const s = new T.Sprite(
      new T.SpriteMaterial({ map: puffMap, transparent: true, depthWrite: false, opacity: 0 }),
    )
    s.visible = false
    scene.add(s)
    return { s, v: new T.Vector3(), life: 0, max: 1, size: 0.3 }
  })
  let nextPuff = 0

  // Tracer: a thin bright streak that runs from the muzzle toward the hit.
  const tracer = new T.Mesh(
    new T.BoxGeometry(1, 1, 1).translate(0, 0, -0.5),
    new T.MeshBasicMaterial({
      color: 0xffe0a0,
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      opacity: 0.8,
      fog: false,
    }),
  )
  tracer.visible = false
  tracer.frustumCulled = false
  scene.add(tracer)
  const from = new T.Vector3(),
    to = new T.Vector3()
  let tracerLife = 0

  function hole(p: T.Vector3, n: T.Vector3, surface: Surface) {
    const [size, tint] = HOLE[surface]
    if (!size) return
    q.setFromUnitVectors(new T.Vector3(0, 0, 1), n)
    // Random roll so the cracks do not all line up.
    q.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), Math.random() * 6.28))
    const k = size * (0.8 + Math.random() * 0.5)
    m4.compose(tmp.copy(p).addScaledVector(n, 0.004), q, s3.set(k, k, k))
    const i = nextHole++ % HOLES
    holes.setMatrixAt(i, m4)
    holes.setColorAt(i, new T.Color(tint))
    holes.count = Math.min(HOLES, nextHole)
    holes.instanceMatrix.needsUpdate = true
    holes.instanceColor!.needsUpdate = true
  }

  function spark(p: T.Vector3, n: T.Vector3, count: number, speed: number) {
    for (let j = 0; j < count; j++) {
      const s = sparks[nextSpark++ % SPARKS]
      s.p.copy(p).addScaledVector(n, 0.02)
      // Mostly along the reflected direction, spread out in a cone.
      s.v
        .set(Math.random() - 0.5, Math.random() - 0.3, Math.random() - 0.5)
        .multiplyScalar(1.4)
        .add(n)
        .normalize()
        .multiplyScalar(speed * (0.5 + Math.random()))
      s.max = s.life = 0.1 + Math.random() * 0.22
    }
  }

  function puff(p: T.Vector3, n: T.Vector3, surface: Surface, size: number) {
    const d = puffs[nextPuff++ % PUFFS]
    d.s.position.copy(p).addScaledVector(n, 0.06)
    d.v.copy(n).multiplyScalar(0.55).add(up.clone().multiplyScalar(0.18))
    d.max = d.life = 0.55 + Math.random() * 0.3
    d.size = size
    d.s.material.color.setHex(DUST[surface])
    d.s.visible = true
  }

  return {
    // A bullet struck a surface at p with outward normal n.
    hit(p: T.Vector3, n: T.Vector3, surface: Surface) {
      hole(p, n, surface)
      if (surface === 'metal') {
        spark(p, n, 7 + Math.floor(Math.random() * 5), 6)
        puff(p, n, surface, 0.12)
      } else if (surface === 'stone') {
        puff(p, n, surface, 0.32)
        spark(p, n, 2, 3)
      } else if (surface === 'wood') puff(p, n, surface, 0.22)
      else puff(p, n, surface, 0.18)
    },
    tracer(a: T.Vector3, b: T.Vector3) {
      from.copy(a)
      to.copy(b)
      tracerLife = 0.06
    },
    tick(dt: number, camera: T.Camera) {
      let n = 0
      for (const s of sparks) {
        if (s.life <= 0) continue
        s.life -= dt
        s.v.y -= 9.8 * dt
        s.p.addScaledVector(s.v, dt)
        const len = Math.min(0.16, s.v.length() * 0.018) * (s.life / s.max + 0.3)
        tmp.copy(s.p).sub(s.v)
        m4.lookAt(s.p, tmp, up)
        q.setFromRotationMatrix(m4)
        m4.compose(s.p, q, s3.set(0.008, 0.008, len))
        sparkMesh.setMatrixAt(n++, m4)
      }
      sparkMesh.count = n
      sparkMesh.visible = n > 0
      if (n) sparkMesh.instanceMatrix.needsUpdate = true
      for (const d of puffs) {
        if (d.life <= 0) continue
        d.life -= dt
        const t = 1 - d.life / d.max
        d.s.position.addScaledVector(d.v, dt)
        d.v.multiplyScalar(1 - dt * 3)
        d.s.scale.setScalar(d.size * (0.6 + t * 1.6))
        d.s.material.opacity = 0.55 * (1 - t) * (1 - t)
        d.s.visible = d.life > 0
      }
      tracerLife -= dt
      tracer.visible = tracerLife > 0
      if (tracer.visible) {
        // The streak covers the far part of the path as it fades.
        const len = from.distanceTo(to)
        const t = 1 - tracerLife / 0.06
        tmp.copy(from).lerp(to, 0.15 + 0.5 * t)
        m4.lookAt(tmp, to, up)
        q.setFromRotationMatrix(m4)
        const w = 0.012 + 0.0006 * camera.position.distanceTo(tmp)
        tracer.matrixAutoUpdate = false
        tracer.matrix.compose(tmp, q, s3.set(w, w, Math.min(6, len * (0.85 - 0.5 * t))))
        tracer.matrixWorldNeedsUpdate = true
      }
    },
    clear() {
      holes.count = nextHole = 0
      for (const s of sparks) s.life = 0
      for (const d of puffs) {
        d.life = 0
        d.s.visible = false
      }
      tracerLife = 0
    },
  }
}

// Outward normal of the box face nearest to p (p is on the box surface).
export function boxNormal(b: T.Box3, p: T.Vector3, out: T.Vector3) {
  const d = [
    [Math.abs(p.x - b.min.x), -1, 0, 0],
    [Math.abs(p.x - b.max.x), 1, 0, 0],
    [Math.abs(p.y - b.min.y), 0, -1, 0],
    [Math.abs(p.y - b.max.y), 0, 1, 0],
    [Math.abs(p.z - b.min.z), 0, 0, -1],
    [Math.abs(p.z - b.max.z), 0, 0, 1],
  ].sort((a, b) => a[0] - b[0])[0]
  return out.set(d[1], d[2], d[3])
}

// A guess at what a collision box is made of: thin boxes are columns,
// posts and railings (steel), big ones are walls (masonry).
export function boxSurface(b: T.Box3): Surface {
  const w = Math.min(b.max.x - b.min.x, b.max.z - b.min.z)
  return w < 0.45 ? 'metal' : 'stone'
}
