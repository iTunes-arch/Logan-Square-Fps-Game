import { lowerTier } from './people'
import * as T from 'three'
export { person, animate, idle, lightCrowd } from './people'

// Reuse limb and torso geometry across waves. Keep the articulated groups
// as transform hierarchies, submitting only visible parts to the GPU.
export function crowd(scene: T.Scene, people: T.Group[]) {
  const groups = new Map<T.BufferGeometry, { batch: T.InstancedMesh }>()
  const visibility = new T.Frustum(),
    projection = new T.Matrix4(),
    bounds = new T.Sphere()
  function instance(geo: T.BufferGeometry, m: T.Mesh) {
    let row = groups.get(geo)
    if (!row) {
      const batch = new T.InstancedMesh(geo, m.material, people.length * 2)
      if (m.material instanceof T.MeshLambertMaterial) {
        geo.setAttribute(
          'expression',
          new T.InstancedBufferAttribute(
            new Float32Array(people.length * 8),
            4,
          ).setUsage(T.DynamicDrawUsage),
        )
      }
      batch.frustumCulled = false
      batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
      scene.add(batch)
      row = { batch }
      groups.set(geo, row)
    }
    return row.batch
  }
  const sources = people.map((root) => {
    scene.remove(root)
    const parts: { m: T.Mesh; near: T.InstancedMesh; far: T.InstancedMesh }[] =
      []
    root.traverse((m) => {
      if (!(m instanceof T.Mesh)) return
      const near = instance(m.geometry, m)
      const geo = lowerTier.get(m.geometry)
      parts.push({ m, near, far: geo ? instance(geo, m) : near })
    })
    return { root, parts }
  })
  return (cam: T.PerspectiveCamera, mirror = false) => {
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
      const distance = cam.position.distanceTo(bounds.center)
      for (const { m, near, far } of parts) {
        if (
          !m.visible ||
          ((mirror || distance > 16) && m.material instanceof T.ShaderMaterial)
        )
          continue
        const batch =
          !mirror && distance < (near.geometry.userData.face ? 5.25 : 3.85)
            ? near
            : far
        const pose = batch.geometry.getAttribute('expression')
        const { jaw, brow, squeeze } = root.userData
        if (pose)
          pose.setXYZW(
            batch.count,
            jaw || 0,
            brow || 0,
            squeeze || 0,
            batch.geometry.userData.face ? 1 : 0.1,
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
