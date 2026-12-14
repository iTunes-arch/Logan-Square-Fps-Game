import { finishProp, casing } from './props'
import { distress } from './finish'
import * as T from 'three'
import {
  box,
  G,
  rod,
  panel,
  label,
  oval,
  texture,
  grad,
  noise,
  mesh,
  halo,
} from './art'

export { person, animate, idle, lightCrowd } from './people'
const shell = texture(512, 256, (c, w, h) => {
  grad(c, ['#b6c5cf', '#59687a', '#344355', '#273343', '#435266', '#192537'])
  for (let j = 0; j < 340; j++) {
    c.fillStyle = 'rgba(255,255,255,.13)'
    c.fillRect(
      (j * 47) % w,
      (Math.sin(j * 65) * h) / 2 + h / 2,
      Math.sin(j) * 11,
      0.7,
    )
  }
  noise(c, 17)
})
const soft = texture(256, 256, (c, w, h) => {
  grad(c, ['#162531', '#384753', '#5b6872', '#242936', '#263242'], true)
  for (let i = 0; i < w; i += 4) {
    c.fillStyle = '#11141944'
    c.fillRect(i, 0, 2, h)
    c.fillRect(0, i, w, 1)
  }
  noise(c, 22)
})
distress(shell, 3, 1, 0.58)
distress(soft, 2, 1, 0.36)
export function blaster(index: number) {
  const g = G(),
    ink = 0x1c2532,
    trim = index ? 0xdea445 : 0x33baff,
    body = index ? 0x887969 : shell
  // Fictional energy projector. The sight and dot move with this model.
  box(g, ink, 0, -0.132, -0.287, 0.153, 0.169, 0.574)
  box(g, body, 0, -0.108, -0.307, 0.16, 0.115, 0.509)
  box(g, ink, 0, -0.059, -0.329, 0.128, 0.044, 0.552)
  box(g, 0x283034, 0, -0.119, -0.646, 0.129, 0.126, 0.241)
  box(g, ink, 0, -0.135, -0.041, 0.144, 0.158, 0.152)
  box(g, shell, 0, -0.132, 0.039, 0.14, 0.128, 0.022)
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
  for (let j = 0; j < 14; j++)
    box(g, 0x27333c, 0, -0.034, -0.061 - j * 0.039, 0.111, 0.014, 0.024)
  rod(g, ink, [0, -0.13, -0.66], [0, -0.13, -0.828], 0.045)
  rod(g, trim, [0, -0.13, -0.724], [0, -0.13, -0.745], 0.048)
  rod(g, soft, [-0.331, -0.391, 0.08], [-0.117, -0.196, -0.447], 0.085)
  oval(g, 0x191f2b, -0.094, -0.144, -0.439, 0.065, 0.081, 0.115)
  for (let i = 0; i < 4; i++)
    oval(g, 0x344352, -0.081, -0.116, -0.503 + i * 0.035, 0.043, 0.05, 0.023)
  rod(g, ink, [0.133, -0.287, 0.162], [0.074, -0.178, -0.104], 0.077)
  // Hand-painted industrial finishes on the fictional first-person props.
  const badge = label(
    index ? 'ARC  //  02' : 'PULSE  //  01',
    '#121a24',
    '#d0deeb',
    240,
    58,
  )
  panel(g, badge, -0.081, -0.123, -0.197, 0.175, 0.045, -Math.PI / 2)
  for (const k of [-1, 1]) {
    box(g, shell, k * 0.071, -0.067, -0.121, 0.021, 0.058, 0.246).rotation.z =
      k * 0.4
    box(g, trim, k * 0.079, -0.072, -0.126, 0.009, 0.012, 0.099)
    box(g, ink, k * 0.052, -0.052, -0.16, 0.037, 0.04, 0.108)
    for (let j = 0; j < 4; j++)
      box(g, shell, k * 0.053, -0.027, -0.126 - j * 0.019, 0.034, 0.008, 0.008)
    for (let j = 0; j < 2; j++) {
      const x = k * (0.039 + j * 0.023)
      rod(g, 0x9cabb4, [x, -0.065, 0.046], [x, -0.065, 0.059], 0.005)
    }
  }
  for (let i = 0; i < 4; i++) {
    const t = i / 4
    const x = -0.165 - t * 0.077,
      y = -0.236 - 0.07 * t,
      z = -0.342 + 0.171 * t
    rod(
      g,
      i === 0 ? 0x25282a : soft,
      [x, y, z],
      [x - 0.016, y - 0.012, z + 0.033],
      0.093,
    )
  }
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
  const lens = new T.MeshBasicMaterial({
    transparent: true,
    opacity: 0.095,
    color: index ? 0xffb872 : 0x65bfff,
    depthWrite: false,
  })
  mesh(
    g,
    index ? new T.CircleGeometry(0.055, 40) : new T.PlaneGeometry(0.118, 0.099),
    lens,
    0,
    0.011,
    z - 0.011,
  )
  for (const k of [-1, 1]) {
    box(g, shell, k * 0.066, -0.024, z, 0.023, 0.039, 0.05)
    rod(
      g,
      0x9aaaac,
      [k * 0.066, -0.023, z + 0.025],
      [k * 0.066, -0.023, z + 0.028],
      0.006,
    )
    rod(
      g,
      ink,
      [k * 0.066, -0.023, z + 0.027],
      [k * 0.066, -0.023, z + 0.03],
      0.003,
    )
    if (!index) box(g, shell, k * 0.064, 0.021, z + 0.019, 0.01, 0.058, 0.006)
  }
  const dot = oval(g, 0xff2612, 0, 0, z, 0.003, 0.003, 0.001)
  const glow = halo(g, 0, 0, z + 0.003, 0.023, 0.023, 0xff1000, 0.96)
  casing(g, !!index)
  finishProp(g)
  return { g, glow, dot }
}

// Reuse limb and torso geometry across waves. Keep the articulated groups
// as transform hierarchies, submitting only visible parts to the GPU.
export function crowd(scene: T.Scene, people: T.Group[]) {
  const groups = new Map<T.BufferGeometry, { batch: T.InstancedMesh }>()
  const visibility = new T.Frustum(),
    projection = new T.Matrix4(),
    bounds = new T.Sphere()
  const sources = people.map((root) => {
    scene.remove(root)
    const parts: { m: T.Mesh; batch: T.InstancedMesh }[] = []
    root.children.forEach((node, i) =>
      node.traverse((m) => {
        if (!(m instanceof T.Mesh)) return
        const geo =
          i === 1 || i === 3
            ? (
                people[0].children[1].children[
                  node.children.indexOf(m)
                ] as T.Mesh
              ).geometry
            : m.geometry
        let row = groups.get(geo)
        if (!row) {
          const batch = new T.InstancedMesh(geo, m.material, people.length * 2)
          if (m.material instanceof T.MeshLambertMaterial)
            geo.setAttribute(
              'expression',
              new T.InstancedBufferAttribute(
                new Float32Array(people.length * 8),
                4,
              ).setUsage(T.DynamicDrawUsage),
            )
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
      for (const { m, batch } of parts) {
        const pose = batch.geometry.getAttribute('expression')
        const { jaw, brow, squeeze, frost } = root.userData
        if (pose)
          pose.setXYZW(
            batch.count,
            jaw || 0,
            brow || 0,
            squeeze || 0,
            (batch.geometry.userData.face ? 1 : 0.1) * (frost ? -1 : 1),
          )
        batch.setMatrixAt(batch.count++, m.matrixWorld)
      }
    }
    for (const { batch } of groups.values()) {
      batch.visible = batch.count > 0
      if (batch.visible) {
        batch.instanceMatrix.needsUpdate = true
        const pose = batch.geometry.getAttribute('expression')
        if (pose) pose.needsUpdate = true
      }
    }
  }
}
