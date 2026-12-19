import * as T from 'three'

// What lies past the modelled blocks around California: parkway trees as
// instanced cards, a ring of low roofs and water tanks in the middle
// distance, downtown's towers at their real bearings, and a far ground
// plane that fades into the haze. Nothing here is walkable or collidable.

// Game frame at California: x toward the south-west, z toward the
// north-west. Other stations pass their own north (the east axis is
// north turned a right angle clockwise seen from above).
const CALIFORNIA_NORTH = new T.Vector2(-0.7727, 0.6347)
let NORTH = CALIFORNIA_NORTH
let EAST = new T.Vector2(-0.6347, -0.7727)
function bearing(deg: number) {
  const a = T.MathUtils.degToRad(deg)
  return new T.Vector2().addScaledVector(NORTH, Math.cos(a)).addScaledVector(EAST, Math.sin(a))
}

// A vertical band on a circle around the station, from bearing b0 to b1
// (degrees), between heights y0 and y1, UV u running with the bearing.
function band(r: number, b0: number, b1: number, y0: number, y1: number, segs: number) {
  const pos: number[] = [],
    uv: number[] = [],
    idx: number[] = []
  for (let i = 0; i <= segs; i++) {
    const t = i / segs
    const d = bearing(b0 + (b1 - b0) * t)
    pos.push(d.x * r, y0, d.y * r, d.x * r, y1, d.y * r)
    uv.push(t, 1, t, 0)
    if (i < segs) {
      const k = i * 2
      idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  return g
}

function card(tex: T.Texture, tint: number, strength: number) {
  const m = new T.MeshBasicMaterial({
    map: tex,
    color: new T.Color(tint).multiplyScalar(strength),
    transparent: true,
    depthWrite: false,
    fog: false,
    side: T.DoubleSide,
  })
  return m
}

export function backdrop(
  scene: T.Scene,
  tex: (name: string) => T.Texture | undefined,
  trees: [number, number, number, number][],
  skyline: { b0: number; b1: number; e1: number },
  north: T.Vector2 = CALIFORNIA_NORTH,
) {
  NORTH = north
  EAST = new T.Vector2(-north.y, north.x)
  const group = new T.Group()
  scene.add(group)

  // Downtown, 600 m out (angular sizes kept from 6-8 km).
  const sky = tex('skyline')
  if (sky) {
    const r = 600
    const top = r * Math.tan(T.MathUtils.degToRad(skyline.e1))
    const m = new T.Mesh(band(r, skyline.b0, skyline.b1, 0, top, 24), card(sky, 0xffffff, 1.25))
    m.renderOrder = -2
    group.add(m)
  }
  // Low roofs all the way round at 420 m: the texture spans 4 degrees.
  const roofs = tex('rooftops')
  if (roofs) {
    roofs.wrapS = T.RepeatWrapping
    const r = 420
    const top = r * Math.tan(T.MathUtils.degToRad(4))
    const g = band(r, 0, 360, 0, top, 72)
    const uv = g.getAttribute('uv')
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 3)
    const m = new T.Mesh(g, card(roofs, 0xffffff, 1.35))
    m.renderOrder = -1
    group.add(m)
  }
  // Far ground under the ring, fading into the fog.
  const far = new T.Mesh(
    new T.RingGeometry(150, 900, 64, 1).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: new T.Color(0x575349) }),
  )
  far.position.y = -0.3
  group.add(far)

  // Parkway trees: two crossed cards each, one draw call.
  const leaf = tex('tree')
  if (leaf && trees.length) {
    const quad = new T.PlaneGeometry(1, 1).translate(0, 0.5, 0)
    const cross = new T.BufferGeometry()
    const a = quad.clone(),
      b = quad.clone().rotateY(Math.PI / 2)
    const merged = [a, b]
    const pos: number[] = [],
      nrm: number[] = [],
      uvs: number[] = [],
      idx: number[] = []
    let base = 0
    for (const q of merged) {
      const p = q.getAttribute('position'),
        u = q.getAttribute('uv')
      for (let i = 0; i < p.count; i++) {
        pos.push(p.getX(i), p.getY(i), p.getZ(i))
        nrm.push(0, 1, 0)
        uvs.push(u.getX(i), 1 - u.getY(i))
      }
      const ix = q.getIndex()!
      for (let i = 0; i < ix.count; i++) idx.push(ix.getX(i) + base)
      base += p.count
    }
    cross.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    cross.setAttribute('normal', new T.Float32BufferAttribute(nrm, 3))
    cross.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
    cross.setIndex(idx)
    const mat = new T.MeshLambertMaterial({
      map: leaf,
      alphaTest: 0.5,
      side: T.DoubleSide,
    })
    const mesh = new T.InstancedMesh(cross, mat, trees.length)
    const mtx = new T.Matrix4(),
      q = new T.Quaternion(),
      s = new T.Vector3(),
      p = new T.Vector3(),
      c = new T.Color()
    trees.forEach(([x, z, k, v], i) => {
      q.setFromAxisAngle(new T.Vector3(0, 1, 0), (i * 2.39996) % Math.PI)
      s.set(8.5 * k, 9.5 * k, 8.5 * k)
      p.set(x, -0.13, z)
      mtx.compose(p, q, s)
      mesh.setMatrixAt(i, mtx)
      c.setHSL(0.16 + v * 0.06, 0.3, 0.78 + 0.1 * ((i * 7) % 5) / 5)
      mesh.setColorAt(i, c)
    })
    // Their shadows are baked into the street lightmap (trees.json).
    group.add(mesh)
  }
  return group
}
