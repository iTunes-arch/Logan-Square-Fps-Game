import * as T from 'three'
import type { Station } from '../level'
import { station, props, walls, surface, environmentTick } from '../station'
import { cinema } from '../cinema'
import { capture } from '../reflection'
import { updateReflections } from '../finish'
import { visibility } from '../visibility'
import { prepareFinish } from '../depot'
import { lightCrowd } from '../actors'
import { stops } from '../train'
import { STAIR, ESCALATOR, PORCH, belt } from '../kedzie'

// On a porch beside the escalators, level with the mezzanine.
const porch = (a: number, z: number) => a > PORCH && z > 0.9 && z < 8.2

// The original subway station: platform at y 0, the Kedzie stair rising to
// the mezzanine at y 4 and the fare line at z 15.55.
export function create(scene: T.Scene, render: T.WebGLRenderer): Station {
  scene.background = new T.Color(0x071625)
  scene.fog = new T.FogExp2(0x4e525a, 0.0207)
  lightCrowd(scene)
  station(scene)
  const pipeline = cinema(render, scene)
  let clipBatches: ReturnType<typeof visibility> = () => {}
  const gate = { x: 0, y: 4, z: 15.55 }
  const v = (x: number, y: number, z: number, out: T.Vector3) =>
    out.set(x, y, z)
  return {
    id: 'logan',
    name: 'Logan Square',
    title: 'LOGAN<br>SQUARE',
    tagline: 'ZOMBIE SURVIVAL',
    objective:
      'Hold the stairs. Protect the survivors<br>behind the turnstiles.',
    unit: 'CTA BODY 4 X26103107',
    footer: 'LOGAN SQUARE · V7',
    walls,
    props,
    gate,
    train: { x: 4.95, y: 0, stop: -4.3, title: -6.16, approach: 70.7 },
    survivors: [-1, 0, 1].map((i) => [i * 1.85, 4, 17.93 + Math.abs(i) * 0.29]),
    extras: [
      [1.29, 0, -3.36],
      [2.21, 0, -7.5],
      [-0.23, 0, -9.4],
      [0.53, 0, -14],
    ],
    start: { at: [0, 1.35, 2.7], yaw: -0.15, pitch: -0.18 },
    benchmark: { at: [0, 1.55, 3.1], yaw: 0, pitch: -0.155 },
    floor: (x, z) => (porch(Math.abs(x), z) ? 4 : surface(z)),
    // Platform, then the stair and its escalators (each lane walled in by
    // its balustrades), then the mezzanine and the porches beside it.
    outside(x, z, y) {
      if (z < -36 || z > 21) return true
      const a = Math.abs(x)
      if (z >= 8) return a > 6.2
      if (z < -0.35) return a > 3.15
      if (a < STAIR - 0.22) return false
      if (Math.abs(a - ESCALATOR) < 0.33) return false
      return !(y > 3.6 && a > PORCH + 0.22 && a < 6.3 && z > 1.25)
    },
    ceiling(x, z) {
      const nearSign =
        Math.abs(x) < 2.08 &&
        (Math.abs(z + 12) < 0.25 || Math.abs(z + 23) < 0.25)
      return nearSign ? 1.21 : z < 0 ? 3.78 : z < 6 ? 5.12 : 5.31
    },
    slope: (x, z) => (z > 0 && z < 8 && Math.abs(x) < PORCH ? 0.5 : 0),
    belt: (x, z, y) => belt(x, y, z),
    spawn(i, trainZ, out) {
      out.set(4.83, 0, trainZ + stops[i % 4])
      return -Math.PI / 2
    },
    steer(p, e, passage, close, goal, out) {
      if (p.x > 3.15 && p.z < 0) return v(2.9, 0, p.z, out)
      if (close) return out.copy(goal)
      if (p.z < -3) return v(e.lane, 0, p.z + 0.42, out)
      if (p.z < 8.25) return v(e.lane, 0, 8.5, out)
      if (p.z < gate.z - 1.85) return v(passage, 0, gate.z - 1.65, out)
      if (p.z < gate.z + 1.1) return v(passage, 0, gate.z + 1.37, out)
      return out.copy(goal)
    },
    handLight(x, _y, z, out, tilt) {
      const pool = 0.5 + 0.5 * Math.cos((z + 3.4) * 0.924)
      const day = T.MathUtils.smoothstep(z, 9, 19)
      const level = 0.72 + 0.54 * pool + 0.46 * day
      out.set(level, level + 0.09, level + 0.18)
      tilt.set(-0.08 * x, -0.27 * Math.sin(z))
    },
    titleCamera(cam, t) {
      cam.position.set(1.04, 1.27, 0.47)
      cam.rotation.set(0.073, -0.119 + Math.sin(t * 0.24) * 0.012, 0, 'YXZ')
      cam.fov = 58
    },
    pipeline,
    ready: prepareFinish(render),
    attach() {
      clipBatches = visibility(scene)
    },
    frame(f) {
      environmentTick(f.time, f.phase, f.round)
      updateReflections(f.trainZ, f.time)
      clipBatches(f.cam, f.height)
      capture(
        render,
        scene,
        f.cam,
        f.time,
        f.height > 600 && f.scale >= 0.88,
        f.prepareMirror,
      )
    },
  }
}
