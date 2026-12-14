import * as T from 'three'
import {
  box,
  G,
  rod,
  panel,
  shade,
  half,
  oval,
  rnd,
  dark,
  silver,
  bake,
  mesh,
  halo,
} from './art'

function model(style: number, enemy: boolean) {
  const root = G(),
    body = G()
  const cloth = (
    enemy
      ? [0x724339, 0x384e57, 0x69725e, 0x51404a]
      : [0xe9982d, 0x14b4aa, 0x4286e1]
  )[style]
  const skin = enemy ? 0x9a9b88 : [0xd59b73, 0x985941, 0xe4ac95][style],
    trousers = 0x313945,
    stain = 0x51191a
  root.add(body)
  body.position.y = 0.86
  oval(body, cloth, 0, 0.295, 0, 0.256, 0.357, 0.16)
  oval(body, cloth, 0, 0.108, -0.012, 0.195, 0.256, 0.144)
  oval(body, trousers, 0, -0.015, 0, 0.198, 0.121, 0.141)
  box(body, 0x221f21, 0, 0.036, 0, 0.364, 0.046, 0.277)
  box(body, silver, 0, 0.038, 0.143, 0.065, 0.036, 0.009)
  rod(body, skin, [0, 0.52, 0], [0, 0.68, 0.04], 0.081)
  const face = enemy ? 0.133 : 0.04
  oval(body, skin, 0, 0.743, face, 0.128, 0.165, 0.134)
  oval(body, skin, 0, 0.683, face + 0.059, 0.099, 0.113, 0.087)
  oval(
    body,
    0x252125,
    0,
    0.63,
    face + 0.139,
    0.057,
    enemy ? 0.038 : 0.006,
    0.008,
  )
  if (!enemy || style !== 2)
    oval(
      body,
      style === 1 ? 0x1b1717 : 0x34292a,
      0,
      0.833,
      face - 0.028,
      0.13,
      0.102,
      0.134,
    )
  if (enemy) {
    for (let i = 0; i < 6; i++) {
      const x = (i - 2.5) * 0.013
      box(
        body,
        0xe1c49a,
        x,
        0.645 - rnd() * 0.006,
        face + 0.15,
        0.011,
        rnd() * 0.013 + 0.009,
        0.007,
      )
    }
    oval(body, 0x3f2020, 0.054, 0.692, face + 0.132, 0.011, 0.035, 0.01)
    oval(body, 0x3c1513, -0.036, 0.59, face + 0.112, 0.012, 0.041, 0.019)
    for (const k of [-1, 1]) {
      oval(body, skin, k * 0.125, 0.729, face, 0.027, 0.044, 0.019)
      box(body, cloth, k * 0.076, 0.57, 0.115, 0.055, 0.145, 0.041).rotation.z =
        k * 0.57
    }
    for (let i = 0; i < 4; i++)
      box(body, 0x221d1b, 0, 0.149 + 0.083 * i, 0.155, 0.016, 0.016, 0.011)
    if (style === 1 || style === 3) {
      oval(body, 0x191d26, 0, 0.814, face, 0.145, 0.111, 0.157)
      oval(body, 0x232731, 0, 0.809, face + 0.118, 0.163, 0.023, 0.158)
    }
  }

  oval(body, skin, 0, 0.699, face + 0.148, 0.02, 0.032, 0.023)
  for (const k of [-1, 1]) {
    oval(
      body,
      0x2a2322,
      k * 0.052,
      0.743,
      face + 0.12,
      0.047,
      0.03,
      0.014,
    ).rotation.z = k * 0.23
    oval(
      body,
      enemy ? 0xff5120 : dark,
      k * 0.052,
      0.742,
      face + 0.134,
      0.021,
      0.011,
      0.009,
    )
    oval(
      body,
      enemy ? 0xffde6f : dark,
      k * 0.052,
      0.741,
      face + 0.143,
      0.009,
      0.008,
      0.007,
    )
    rod(body, cloth, [0, 0.431, 0.04], [k * 0.202, 0.525, 0], 0.091)
    rod(body, dark, [k * 0.195, 0.574, 0.041], [k * 0.113, 0.288, 0.135], 0.026)
  }
  if (enemy) {
    body.rotation.x = 0.23
    body.rotation.z = ((style % 3) - 1) * 0.141
    for (let i = 0; i < 25; i++) {
      const x = rnd() * 0.26 - 0.13,
        y = 0.17 + rnd() * 0.36
      oval(
        body,
        stain,
        x,
        y,
        0.148 - Math.abs(x) * 0.16,
        0.009 + rnd() * 0.038,
        rnd() * 0.056,
        0.011,
      )
    }
    oval(body, stain, -0.066, 0.66, face + 0.118, 0.019, 0.064, 0.012)
  } else {
    box(body, 0x413b35, 0, 0.331, -0.174, 0.314, 0.41, 0.177)
    box(body, 0xfef3bb, 0, 0.36, 0.16, 0.25, 0.051, 0.017)
  }
  bake(body)
  for (const k of [-1, 1]) {
    const leg = G()
    leg.position.set(k * 0.107, 0.856, 0)
    rod(leg, trousers, [0, 0, 0], [0, -0.398, 0.051], 0.098)
    oval(leg, trousers, 0, -0.408, 0.047, 0.088, 0.11, 0.095)
    rod(leg, 0x29303c, [0, -0.391, 0.054], [0, -0.746, 0], 0.076)
    oval(leg, 0x1f2026, 0, -0.783, 0.043, 0.088, 0.088, 0.156)
    box(leg, 0x151820, 0, -0.838, 0.043, 0.164, 0.031, 0.266)
    const arm = G()
    arm.position.set(k * 0.233, 1.344, 0.08)
    oval(arm, cloth, 0, -0.04, 0, 0.11, 0.141, 0.11)
    rod(arm, cloth, [0, 0, 0], [k * 0.079, -0.323, 0.02], 0.082)
    rod(arm, skin, [k * 0.079, -0.31, 0.02], [k * 0.055, -0.58, 0.151], 0.058)
    oval(arm, skin, k * 0.052, -0.61, 0.161, 0.063, 0.103, 0.061)
    for (let i = -1; i <= 2; i++)
      rod(
        arm,
        skin,
        [k * 0.05 + i * 0.022, -0.651, 0.17],
        [k * 0.053 + i * 0.026, -0.741, 0.168],
        0.012,
      )
    if (enemy)
      rod(
        arm,
        stain,
        [k * 0.068, -0.408, 0.064],
        [k * 0.065, -0.464, 0.1],
        0.061,
      )
    root.add(bake(leg), bake(arm))
  }
  panel(root, shade, 0, 0.027, 0, 1.61, 1.05, 0, -half)
  return root
}
const actors = Array.from({ length: 7 }, (_, i) => model(i % 4, i < 4))
export function person(style: number) {
  return actors[style].clone()
}
export function animate(g: T.Group, phase: number, enemy = true) {
  const [torso, l, a, r, b] = g.children
  torso.position.y = 0.858 + 0.029 * Math.sin(phase * 2)
  torso.rotation.y = 0.16 * Math.sin(phase)
  torso.rotation.z = 0.09 * Math.cos(phase)
  l.rotation.x = 0.51 * Math.cos(phase)
  r.rotation.x = -l.rotation.x
  a.rotation.x = enemy ? -1.26 + 0.24 * Math.sin(phase) : -0.3
  b.rotation.x = enemy ? -0.93 - 0.36 * Math.sin(phase) : -0.4
}
export function blaster(index: number) {
  const g = G(),
    ink = 0x101923,
    trim = index ? 0xdea445 : 0x33baff,
    body = index ? 0x887969 : 0x475568
  // Fictional energy projector. The sight and dot move with this model.
  box(g, ink, 0, -0.132, -0.287, 0.153, 0.169, 0.574)
  box(g, body, 0, -0.108, -0.307, 0.16, 0.115, 0.509)
  box(g, ink, 0, -0.059, -0.329, 0.128, 0.044, 0.552)
  box(g, 0x283034, 0, -0.119, -0.646, 0.129, 0.126, 0.241)
  box(g, ink, 0, -0.135, -0.041, 0.144, 0.158, 0.152)
  box(g, 0x333f49, 0, -0.132, 0.039, 0.14, 0.128, 0.022)
  box(g, 0x101a25, 0, -0.136, 0.052, 0.046, 0.095, 0.007)
  for (let j = 0; j < 4; j++) {
    box(g, body, 0, -0.118 - 0.013 * j, 0.057, 0.032, 0.007, 0.006)
  }
  for (let j = 0; j < 2; j++)
    for (let k of [-1, 1])
      oval(
        g,
        0x737d89,
        k * 0.059,
        -0.079 - 0.106 * j,
        0.051,
        0.005,
        0.005,
        0.003,
      )
  for (const k of [-1, 1]) {
    box(g, trim, k * 0.076, -0.092, -0.221, 0.015, 0.017, 0.232)
    for (let j = 0; j < 8; j++)
      box(
        g,
        ink,
        k * 0.082,
        -0.137,
        -0.332 - j * 0.024,
        0.014,
        0.047,
        0.012,
      ).rotation.x = 0.27
    for (let j = 0; j < 3; j++)
      box(g, trim, k * 0.046, -0.105 - j * 0.023, 0.052, 0.032, 0.01, 0.006)
    rod(
      g,
      0x36404d,
      [k * 0.077, -0.045, -0.51],
      [k * 0.077, -0.045, -0.1],
      0.012,
    )
  }
  for (let j = 0; j < 22; j++)
    box(g, 0x27333c, 0, -0.034, -0.055 - j * 0.024, 0.119, 0.014, 0.012)
  rod(g, ink, [0, -0.13, -0.66], [0, -0.13, -0.828], 0.045)
  rod(g, trim, [0, -0.13, -0.724], [0, -0.13, -0.745], 0.048)
  rod(g, 0x263344, [-0.331, -0.391, 0.08], [-0.117, -0.196, -0.447], 0.085)
  oval(g, 0x191f2b, -0.094, -0.144, -0.439, 0.065, 0.081, 0.115)
  for (let i = 0; i < 4; i++)
    oval(g, 0x344352, -0.081, -0.116, -0.503 + i * 0.035, 0.043, 0.05, 0.023)
  rod(g, ink, [0.133, -0.287, 0.162], [0.074, -0.178, -0.104], 0.077)
  const z = -0.201
  if (index) {
    for (const d of [0, 0.077])
      mesh(g, new T.TorusGeometry(0.063, 0.009, 8, 32), ink, 0, 0, z - d)
  } else {
    for (const k of [-1, 1]) {
      box(g, ink, k * 0.064, 0.009, z, 0.012, 0.094, 0.041)
      box(g, ink, k * 0.054, 0.06, z, 0.013, 0.036, 0.041).rotation.z =
        k * 0.785
    }
    box(g, ink, 0, 0.071, z, 0.094, 0.013, 0.042)
  }
  const dot = oval(g, 0xff2612, 0, 0, z, 0.003, 0.003, 0.001)
  const glow = halo(g, 0, 0, z + 0.003, 0.023, 0.023, 0xff1000, 0.96)
  bake(g)
  return { g, glow, dot }
}

// Reuse limb and torso geometry across waves. Keep the articulated groups
// as transform hierarchies, submitting only visible parts to the GPU.
export function crowd(scene: T.Scene, people: T.Group[]) {
  const groups = new Map<T.BufferGeometry, { batch: T.InstancedMesh }>()
  const visibility = new T.Frustum(),
    projection = new T.Matrix4(),
    bounds = new T.Sphere()
  const legs = [1, 3].map(
    (i) => (people[0].children[i].children[0] as T.Mesh).geometry,
  )
  const sources = people.map((root) => {
    scene.remove(root)
    const parts: { m: T.Mesh; batch: T.InstancedMesh }[] = []
    root.children.forEach((node, i) =>
      node.traverse((m) => {
        if (!(m instanceof T.Mesh)) return
        const geo = i === 1 ? legs[0] : i === 3 ? legs[1] : m.geometry
        let row = groups.get(geo)
        if (!row) {
          const batch = new T.InstancedMesh(geo, m.material, people.length)
          batch.frustumCulled = false
          batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
          scene.add(batch)
          row = { batch }
          groups.set(geo, row)
        }
        parts.push({ m, batch: row.batch })
      }),
    )
    return { root, parts }
  })
  return (cam: T.PerspectiveCamera) => {
    cam.updateMatrixWorld()
    visibility.setFromProjectionMatrix(
      projection.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse),
    )
    for (const { batch } of groups.values()) batch.count = 0
    for (const { root, parts } of sources) {
      if (!root.visible) continue
      bounds.center.copy(root.position)
      bounds.center.y += 0.87
      bounds.radius = 2
      if (!visibility.intersectsSphere(bounds)) continue
      root.updateMatrixWorld()
      for (const { m, batch } of parts)
        batch.setMatrixAt(batch.count++, m.matrixWorld)
    }
    for (const { batch } of groups.values()) {
      batch.visible = batch.count > 0
      if (batch.visible) batch.instanceMatrix.needsUpdate = true
    }
  }
}
