import * as T from 'three'

// Thrown frags and launcher shells: they fly, bounce off floors and walls,
// and burst into a fireball, a smoke column, flying sparks and a scorch
// on the ground. Everything is pooled and drawn with additive or soft
// sprites from canvas textures, so an explosion costs a handful of draw
// calls and no new shader programs.

export interface World {
  floor(x: number, z: number, y: number): number
  ceiling(x: number, z: number, y: number): number
  walls: T.Box3[]
  /** Optional extra solid geometry (raycast distance or Infinity). */
  stop?(o: T.Vector3, d: T.Vector3, max: number, n: T.Vector3): number
}

export interface Blast {
  at: T.Vector3
  radius: number
  power: number
}

function sprite(size: number, draw: (c: CanvasRenderingContext2D, s: number) => void) {
  const el = document.createElement('canvas')
  el.width = el.height = size
  draw(el.getContext('2d')!, size)
  const t = new T.CanvasTexture(el)
  t.colorSpace = T.SRGBColorSpace
  return t
}
// Lumpy fire: several hot cores inside a soft orange falloff.
const fireMap = sprite(128, (c, s) => {
  const h = s / 2
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4,
      r = i ? h * 0.32 : 0
    const x = h + Math.cos(a) * r,
      y = h + Math.sin(a) * r
    const g = c.createRadialGradient(x, y, 0, x, y, h * (i ? 0.55 : 0.8))
    g.addColorStop(0, 'rgba(255,240,200,0.9)')
    g.addColorStop(0.35, 'rgba(255,150,40,0.55)')
    g.addColorStop(1, 'rgba(160,30,0,0)')
    c.fillStyle = g
    c.fillRect(0, 0, s, s)
  }
})
const smokeMap = sprite(128, (c, s) => {
  const h = s / 2
  for (let i = 0; i < 14; i++) {
    const a = i * 2.1,
      r = h * (0.15 + 0.3 * ((i * 7) % 5) / 5)
    const x = h + Math.cos(a) * r,
      y = h + Math.sin(a) * r
    const g = c.createRadialGradient(x, y, 0, x, y, h * 0.5)
    g.addColorStop(0, 'rgba(255,255,255,0.32)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    c.fillStyle = g
    c.fillRect(0, 0, s, s)
  }
})
const scorchMap = sprite(128, (c, s) => {
  const h = s / 2
  const g = c.createRadialGradient(h, h, 0, h, h, h)
  g.addColorStop(0, 'rgba(8,6,5,0.95)')
  g.addColorStop(0.4, 'rgba(14,12,10,0.75)')
  g.addColorStop(0.75, 'rgba(24,20,16,0.3)')
  g.addColorStop(1, 'rgba(30,26,22,0)')
  c.fillStyle = g
  c.fillRect(0, 0, s, s)
  c.strokeStyle = 'rgba(6,5,4,0.6)'
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2
    c.lineWidth = 1 + (i % 3)
    c.beginPath()
    c.moveTo(h + Math.cos(a) * h * 0.3, h + Math.sin(a) * h * 0.3)
    c.lineTo(h + Math.cos(a + 0.1) * h * (0.7 + 0.25 * Math.sin(i * 5)), h + Math.sin(a + 0.1) * h * (0.7 + 0.25 * Math.sin(i * 5)))
    c.stroke()
  }
})

const FIRE = 9,
  SMOKE = 10,
  SPARKS = 40,
  SCORCH = 8

export function explosives(scene: T.Scene, model: T.Object3D, world: World, burst: (b: Blast) => void) {
  const g = new T.Vector3(0, -15, 0)
  const tmp = new T.Vector3(),
    n = new T.Vector3()
  // Live projectiles.
  const live: { m: T.Object3D; p: T.Vector3; v: T.Vector3; fuse: number; contact: boolean; spin: T.Vector3 }[] = []
  const spare: T.Object3D[] = []
  const shell = new T.Mesh(
    new T.CylinderGeometry(0.02, 0.02, 0.07, 10).rotateX(Math.PI / 2),
    new T.MeshLambertMaterial({ color: 0x3f4632, emissive: 0x1a1a10 }),
  )

  const fires = Array.from({ length: FIRE }, () => {
    const s = new T.Sprite(
      new T.SpriteMaterial({ map: fireMap, blending: T.AdditiveBlending, depthWrite: false, transparent: true }),
    )
    s.visible = false
    scene.add(s)
    return { s, t: 1, size: 4, rise: 0 }
  })
  const flashes = Array.from({ length: FIRE }, () => {
    const s = new T.Sprite(
      new T.SpriteMaterial({ map: fireMap, color: 0xfff1d0, blending: T.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true }),
    )
    s.visible = false
    s.renderOrder = 5
    scene.add(s)
    return s
  })
  const smoke = Array.from({ length: SMOKE }, () => {
    const s = new T.Sprite(new T.SpriteMaterial({ map: smokeMap, color: 0x5b5650, depthWrite: false, transparent: true }))
    s.visible = false
    scene.add(s)
    return { s, t: 1, life: 1, v: new T.Vector3(), spin: 0 }
  })
  const sparkGeo = new T.BoxGeometry(0.02, 0.02, 0.22)
  const sparks = new T.InstancedMesh(
    sparkGeo,
    new T.MeshBasicMaterial({ color: 0xffc870, blending: T.AdditiveBlending, depthWrite: false, transparent: true }),
    SPARKS,
  )
  sparks.frustumCulled = false
  sparks.count = 0
  scene.add(sparks)
  const sparkState = Array.from({ length: SPARKS }, () => ({ p: new T.Vector3(), v: new T.Vector3(), t: 0 }))
  const scorch = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({
      map: scorchMap,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
    SCORCH,
  )
  scorch.count = 0
  scorch.frustumCulled = false
  scene.add(scorch)
  let nextFire = 0,
    nextSmoke = 0,
    nextSpark = 0,
    nextScorch = 0,
    shake = 0,
    glow = 0
  const m4 = new T.Matrix4(),
    q = new T.Quaternion(),
    s3 = new T.Vector3()

  function launch(from: T.Vector3, vel: T.Vector3, fuse: number, contact: boolean) {
    const m = contact ? shell.clone() : spare.pop() ?? model.clone()
    m.position.copy(from)
    scene.add(m)
    live.push({
      m,
      p: from.clone(),
      v: vel.clone(),
      fuse,
      contact,
      spin: new T.Vector3(Math.random() * 14 - 7, Math.random() * 8, Math.random() * 14 - 7),
    })
  }

  function explode(p: T.Vector3, radius: number, power: number) {
    // A cluster of fire lobes that billow out and up, over one bright flash.
    for (let i = 0; i < 3; i++) {
      const f = fires[nextFire++ % FIRE]
      f.s.position.copy(p).add(tmp.set(Math.random() - 0.5, 0.3 + Math.random() * 0.5, Math.random() - 0.5).multiplyScalar(i ? 0.9 : 0))
      f.s.visible = true
      f.t = -i * 0.04
      f.size = i ? 3.2 : 4.6
      f.rise = 0.6 + Math.random() * 0.8
    }
    const fl = flashes[nextFire % FIRE]
    fl.position.copy(p)
    fl.visible = true
    for (let i = 0; i < 7; i++) {
      const s = smoke[nextSmoke++ % SMOKE]
      s.s.position.copy(p).add(tmp.set(Math.random() - 0.5, Math.random() * 0.5, Math.random() - 0.5).multiplyScalar(0.9))
      s.v.set(Math.random() - 0.5, 0.8 + Math.random() * 0.9, Math.random() - 0.5)
      s.t = 0
      s.life = 3.2 + Math.random() * 2
      s.spin = (Math.random() - 0.5) * 0.8
      s.s.visible = true
    }
    for (let i = 0; i < 28; i++) {
      const s = sparkState[nextSpark++ % SPARKS]
      s.p.copy(p)
      s.v.set(Math.random() - 0.5, Math.random() * 0.9, Math.random() - 0.5).normalize().multiplyScalar(7 + Math.random() * 9)
      s.t = 0.5 + Math.random() * 0.5
    }
    const ground = world.floor(p.x, p.z, p.y + 0.4)
    if (p.y - ground < 1.2) {
      m4.compose(
        tmp.set(p.x, ground + 0.012, p.z),
        q.setFromAxisAngle(s3.set(0, 1, 0), Math.random() * 6.28),
        s3.setScalar(radius * 0.75),
      )
      scorch.setMatrixAt(nextScorch++ % SCORCH, m4)
      scorch.count = Math.min(SCORCH, nextScorch)
      scorch.instanceMatrix.needsUpdate = true
    }
    shake = 1
    glow = 1
    burst({ at: p.clone(), radius, power })
  }

  function collide(o: (typeof live)[number], dt: number) {
    const p = o.p,
      v = o.v
    const next = tmp.copy(p).addScaledVector(v, dt)
    // Walls: bounce off the face crossed.
    for (const b of world.walls) {
      if (!b.containsPoint(next)) continue
      if (o.contact) return true
      const ax = p.x < b.min.x || p.x > b.max.x,
        az = p.z < b.min.z || p.z > b.max.z,
        ay = p.y > b.max.y || p.y < b.min.y
      if (ay) v.y *= -0.35
      else if (ax) v.x *= -0.45
      else if (az) v.z *= -0.45
      v.multiplyScalar(0.7)
      next.copy(p)
      break
    }
    if (world.stop) {
      const len = v.length() * dt
      if (len > 1e-4) {
        const d = n.copy(v).normalize()
        const hitN = new T.Vector3()
        const at = world.stop(p, d, len + 0.05, hitN)
        if (at < len + 0.05) {
          if (o.contact) return true
          v.reflect(hitN).multiplyScalar(0.5)
          next.copy(p)
        }
      }
    }
    const floor = world.floor(next.x, next.z, p.y + 0.1)
    if (next.y < floor + 0.04) {
      if (o.contact) return true
      next.y = floor + 0.04
      if (v.y < 0) v.y *= -0.32
      v.x *= 0.72
      v.z *= 0.72
      o.spin.multiplyScalar(0.6)
    }
    const roof = world.ceiling(next.x, next.z, p.y)
    if (next.y > roof - 0.05) {
      if (o.contact) return true
      next.y = roof - 0.05
      if (v.y > 0) v.y *= -0.3
    }
    p.copy(next)
    return false
  }

  function tick(dt: number, cam: T.Camera) {
    for (let i = live.length - 1; i >= 0; i--) {
      const o = live[i]
      o.v.addScaledVector(g, dt)
      const hit = collide(o, dt)
      o.fuse -= dt
      o.m.position.copy(o.p)
      if (o.contact) o.m.lookAt(tmp.copy(o.p).add(o.v))
      else {
        o.m.rotation.x += o.spin.x * dt
        o.m.rotation.y += o.spin.y * dt
        o.m.rotation.z += o.spin.z * dt
      }
      if (hit || o.fuse <= 0) {
        scene.remove(o.m)
        if (!o.contact) spare.push(o.m)
        live.splice(i, 1)
        explode(o.p, o.contact ? 4.2 : 5.2, o.contact ? 9 : 11)
      }
    }
    for (const f of fires) {
      if (!f.s.visible) continue
      f.t += dt
      const k = Math.max(0, f.t) / 0.85
      f.s.scale.setScalar((1 + f.size * Math.sqrt(Math.min(1, k * 1.6))) * (f.t < 0 ? 0 : 1))
      f.s.position.y += f.rise * dt
      f.s.material.opacity = Math.max(0, 1 - k * k) * 1.4
      // Hot white-yellow at first, cooling to deep orange.
      f.s.material.color.setRGB(1, 1 - 0.45 * k, 1 - 0.8 * k)
      f.s.material.rotation = f.t * 0.8
      if (k >= 1) f.s.visible = false
    }
    for (const fl of flashes) {
      if (!fl.visible) continue
      fl.material.opacity -= dt * 6
      fl.scale.setScalar(12 * (1.25 - fl.material.opacity))
      if (fl.material.opacity <= 0) {
        fl.visible = false
        fl.material.opacity = 1
      }
    }
    for (const s of smoke) {
      if (!s.s.visible) continue
      s.t += dt
      const k = s.t / s.life
      s.s.position.addScaledVector(s.v, dt)
      s.v.multiplyScalar(Math.exp(-0.6 * dt))
      s.s.scale.setScalar(1.8 + 5.2 * Math.sqrt(k))
      s.s.material.opacity = 0.95 * Math.min(1, k * 6) * (1 - k)
      s.s.material.rotation += s.spin * dt
      if (k >= 1) s.s.visible = false
    }
    let count = 0
    for (const s of sparkState) {
      if (s.t <= 0) continue
      s.t -= dt
      s.v.addScaledVector(g, dt * 0.6)
      s.p.addScaledVector(s.v, dt)
      const floor = world.floor(s.p.x, s.p.z, s.p.y + 0.3)
      if (s.p.y < floor) {
        s.p.y = floor
        s.v.y *= -0.3
      }
      m4.lookAt(s.p, tmp.copy(s.p).add(s.v), cam.up)
      q.setFromRotationMatrix(m4)
      m4.compose(s.p, q, s3.set(1, 1, 0.4 + s.v.length() * 0.05))
      sparks.setMatrixAt(count++, m4)
    }
    sparks.count = count
    if (count) sparks.instanceMatrix.needsUpdate = true
    shake = Math.max(0, shake - dt * 2.4)
    glow = Math.max(0, glow - dt * 3)
  }

  function clear() {
    for (const o of live) scene.remove(o.m)
    live.length = 0
    for (const f of fires) f.s.visible = false
    for (const f of flashes) f.visible = false
    for (const s of smoke) s.s.visible = false
    for (const s of sparkState) s.t = 0
    sparks.count = 0
    scorch.count = 0
    nextScorch = 0
    shake = glow = 0
  }

  return {
    launch,
    tick,
    clear,
    get shake() {
      return shake
    },
    get glow() {
      return glow
    },
    /** Projectiles in flight (positions), for tests and HUD hints. */
    get flying() {
      return live.map((o) => o.p)
    },
  }
}
