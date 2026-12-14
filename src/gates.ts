import { finishMaterial } from './metal'
import * as T from 'three'
import { G, bake, rod, dark, silver } from './art'

const travel = (2 * Math.PI) / 3
// Six rotating arms on one line. The origin is the centre of the line at
// floor level; actors cross it travelling in +z.
export function makeGates(
  scene: T.Scene,
  chime: () => void,
  origin: { x: number; y: number; z: number },
) {
  const gateZ = origin.z
  const laneX = (i: number) => origin.x + (i - 2.5) * 1.41
  const lanes = Array.from({ length: 6 }, (_, i) => {
    const axis = G(),
      wheel = G()
    axis.position.set(laneX(i) - 0.44, origin.y + 0.8, gateZ)
    axis.rotation.z = -0.715
    axis.add(wheel)

    rod(wheel, 0x616d7a, [-0.105, 0, 0], [0.092, 0, 0], 0.156)
    rod(wheel, dark, [0.09, 0, 0], [0.118, 0, 0], 0.117)
    for (let j = 0; j < 3; j++) {
      const a = j * travel
      const pt = (d: number) => [
        d * 0.755,
        d * 0.656 * Math.cos(a),
        d * 0.656 * Math.sin(a),
      ]
      rod(wheel, 0xe0e9ed, pt(0.04), pt(0.837), 0.035)
      rod(wheel, dark, pt(0.746), pt(0.832), 0.038)
      rod(wheel, silver, pt(0.05), pt(0.236), 0.055)
    }
    bake(wheel)
    const signal = new T.Color(0x54ffbb)
    return { axis, wheel, signal, angle: 0, dir: 1, progress: 1 }
  })
  const template = lanes[0].wheel.children[0] as T.Mesh
  const arms = new T.InstancedMesh(
    template.geometry,
    finishMaterial(false, true),
    6,
  )
  const indicators = new T.InstancedMesh(
    new T.CircleGeometry(0.073, 32),
    new T.MeshBasicMaterial({ side: T.DoubleSide }),
    12,
  )
  for (let i = 0; i < 6; i++)
    for (let j = 0; j < 2; j++)
      indicators.setMatrixAt(
        i * 2 + j,
        new T.Matrix4().makeTranslation(
          laneX(i) - 0.705,
          origin.y + 0.88,
          gateZ + (j ? 1 : -1) * 0.804,
        ),
      )
  scene.add(arms, indicators)
  let dirty = true
  function draw() {
    if (!dirty) return
    lanes.forEach((l, i) => {
      l.axis.updateMatrixWorld()
      arms.setMatrixAt(i, l.wheel.matrixWorld)
      indicators.setColorAt(i * 2, l.signal)
      indicators.setColorAt(i * 2 + 1, l.signal)
    })
    arms.instanceMatrix.needsUpdate = true
    indicators.instanceColor!.needsUpdate = true
    arms.computeBoundingSphere()
    dirty = false
  }
  function reset() {
    for (const l of lanes) {
      l.angle = l.wheel.rotation.x = 0
      l.progress = 1
      dirty = true
      l.signal.setHex(0x54ffbb)
    }
  }
  draw()
  function tick(dt: number) {
    for (const l of lanes) {
      if (l.progress === 1) continue
      dirty = true
      l.progress = Math.min(1, l.progress + dt * 2.4)
      const t = l.progress
      l.wheel.rotation.x = l.angle + l.dir * travel * (t * t * (3 - 2 * t))
      if (t === 1) {
        l.angle = l.wheel.rotation.x
        l.signal.setHex(0x54ffbb)
      }
    }
  }
  // A short crossing zone couples each actor's passage to a single turn.
  // The latch belongs to the actor so a queue can share a lane.
  function pass(actor: T.Vector3, next: T.Vector3, tag: { gate: number }) {
    const d = next.z - gateZ
    if (Math.abs(d) > 0.67) {
      tag.gate = -1
      return true
    }
    if (actor.y > origin.y + 0.94) return true
    const i = Math.round((next.x - origin.x) / 1.41 + 2.5),
      l = lanes[i]
    if (!l || Math.abs(next.x - laneX(i)) > 0.31) return false
    if (tag.gate === i) return true
    if (Math.abs(d) >= Math.abs(actor.z - gateZ)) return true
    if (l.progress === 1) {
      l.dir = next.z > actor.z ? 1 : -1
      l.progress = 0
      l.signal.setHex(0xffb132)
      chime()
    }
    if (l.progress < 0.31 || l.dir !== Math.sign(next.z - actor.z)) return false
    tag.gate = i
    return true
  }
  return { tick, pass, reset, lanes, draw, laneX, arms: [arms, indicators] }
}
