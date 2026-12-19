import * as T from 'three'

// The city beyond the station is not quiet: smoke columns rise from fires
// across the neighbourhood and a helicopter circles overhead with its
// beacon blinking. Two instanced smoke meshes and a handful of helicopter
// parts; all of it far away, unlit by the station's lightmaps.

const PUFFS = 34 // per column

function smokeTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')!
  const grad = g.createRadialGradient(32, 32, 2, 32, 32, 31)
  grad.addColorStop(0, 'rgba(255,255,255,0.9)')
  grad.addColorStop(0.45, 'rgba(255,255,255,0.45)')
  grad.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grad
  g.fillRect(0, 0, 64, 64)
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  return t
}

export function skyLife(scene: T.Scene, centre: T.Vector3, fires: [number, number][]) {
  const quad = new T.PlaneGeometry(1, 1)
  const mat = new T.MeshBasicMaterial({
    map: smokeTexture(),
    color: 0x6e6964,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    // Hazed by hand (a lighter grey), so the fog does not wash it out.
    fog: false,
  })
  const smoke = new T.InstancedMesh(quad, mat, PUFFS * fires.length)
  smoke.frustumCulled = false
  smoke.renderOrder = -1
  scene.add(smoke)
  const puffs = fires.flatMap(([x, z], f) =>
    Array.from({ length: PUFFS }, (_, i) => ({ x, z, f, t: i / PUFFS, spin: Math.random() * 6, drift: 0.6 + Math.random() * 0.8 })),
  )

  // Helicopter: fuselage, tail boom, skids and a blurred rotor disc.
  const heli = new T.Group()
  const dark = new T.MeshLambertMaterial({ color: 0x1d2328 })
  const body = new T.Mesh(new T.SphereGeometry(1.4, 12, 8), dark)
  body.scale.set(1, 0.9, 2)
  const boom = new T.Mesh(new T.CylinderGeometry(0.25, 0.4, 6, 8), dark)
  boom.rotation.x = Math.PI / 2
  boom.position.set(0, 0.4, -4.4)
  const fin = new T.Mesh(new T.BoxGeometry(0.15, 1.6, 0.9), dark)
  fin.position.set(0, 1.1, -7.2)
  const rotor = new T.Mesh(
    new T.CircleGeometry(5.5, 24),
    new T.MeshBasicMaterial({ color: 0x111111, transparent: true, opacity: 0.28, depthWrite: false, side: T.DoubleSide }),
  )
  rotor.rotation.x = -Math.PI / 2
  rotor.position.y = 1.5
  const beacon = new T.Mesh(new T.SphereGeometry(0.22, 6, 4), new T.MeshBasicMaterial({ color: 0xff2a1a }))
  beacon.position.set(0, -1.2, 0)
  heli.add(body, boom, fin, rotor, beacon)
  heli.traverse((o) => (o.frustumCulled = false))
  scene.add(heli)

  const m = new T.Matrix4(),
    q = new T.Quaternion(),
    p = new T.Vector3(),
    s = new T.Vector3()
  let time = Math.random() * 100
  return {
    tick(dt: number, cam: T.Camera) {
      time += dt
      // Smoke: puffs rise, swell, lean downwind and thin out, then start
      // again at the fire. Each faces the camera.
      cam.getWorldQuaternion(q)
      for (const [i, puff] of puffs.entries()) {
        puff.t = (puff.t + dt * 0.018 * puff.drift) % 1
        const t = puff.t
        const h = t * 150
        p.set(puff.x + t * t * 70 + Math.sin(puff.spin + t * 4) * 3, h, puff.z + t * t * 25)
        const size = 22 + t * 95
        const fade = Math.min(1, t * 12) * (1 - t)
        s.set(size, size, 1).multiplyScalar(0.25 + 0.75 * fade)
        m.compose(p, q, s)
        smoke.setMatrixAt(i, m)
      }
      smoke.instanceMatrix.needsUpdate = true
      // Helicopter: a slow wide orbit with a little wander.
      const a = time * 0.045
      const r = 170 + Math.sin(time * 0.07) * 50
      heli.position.set(centre.x + Math.cos(a) * r, 85 + Math.sin(time * 0.13) * 10, centre.z + Math.sin(a) * r)
      heli.rotation.set(0.08, -a, 0.18)
      rotor.rotation.z += dt * 40
      beacon.visible = time % 1.2 < 0.12
    },
  }
}
