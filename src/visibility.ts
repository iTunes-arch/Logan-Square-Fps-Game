import * as T from 'three'

// Large merged meshes stretch past both ends of the playable platform.
// Group triangles in local space once and retain one draw per material.
// For low settings, repack only the indices when the visible cells change.
export function visibility(scene: T.Scene) {
  const jobs: ((trim: boolean) => void)[] = []
  const frustum = new T.Frustum(),
    clip = new T.Matrix4(),
    view = new T.Matrix4()
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3()
  scene.traverse((m) => {
    if (
      !(m instanceof T.Mesh) ||
      m instanceof T.InstancedMesh ||
      !m.frustumCulled
    )
      return
    const geo: T.BufferGeometry = m.geometry
    const index = geo.index,
      p = geo.attributes.position
    if (
      !index ||
      index.count < 8500 ||
      geo.groups.length > 1 ||
      geo.attributes.uv1
    )
      return
    geo.computeBoundingBox()
    if (geo.boundingBox!.getSize(a).length() < 6) return
    const cells = new Map<
      number,
      { box: T.Box3; idx: number[]; active: boolean }
    >()
    for (let j = 0; j < index.count; j += 3) {
      a.fromBufferAttribute(p, index.getX(j))
      b.fromBufferAttribute(p, index.getX(j + 1))
      c.fromBufferAttribute(p, index.getX(j + 2))
      const key =
        Math.floor((a.x + b.x + c.x) / 6) +
        256 * Math.floor((a.y + b.y + c.y) / 6) +
        65536 * Math.floor((a.z + b.z + c.z) / 8)
      let cell = cells.get(key)
      if (!cell) {
        cell = { box: new T.Box3(), idx: [], active: true }
        cells.set(key, cell)
      }
      cell.box.expandByPoint(a).expandByPoint(b).expandByPoint(c)
      cell.idx.push(index.getX(j), index.getX(j + 1), index.getX(j + 2))
    }
    const chunks = [...cells.values()]
    index.setUsage(T.DynamicDrawUsage)
    jobs.push((trim) => {
      if (trim) {
        m.updateWorldMatrix(true, false)
        frustum.setFromProjectionMatrix(
          clip.multiplyMatrices(view, m.matrixWorld),
        )
      }
      let changed = false
      for (const part of chunks) {
        const active = !trim || frustum.intersectsBox(part.box)
        if (part.active !== active) changed = true
        part.active = active
      }
      if (!changed) return
      let length = 0
      for (const part of chunks)
        if (part.active) {
          index.array.set(part.idx, length)
          length += part.idx.length
        }
      geo.setDrawRange(0, length)
      index.needsUpdate = true
    })
  })
  return (cam: T.Camera, height: number) => {
    cam.updateMatrixWorld()
    view.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)
    for (const job of jobs) job(height <= 600)
  }
}
