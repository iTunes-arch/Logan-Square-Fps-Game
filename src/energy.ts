import { finishProp } from './props'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import * as T from 'three'
import {
  G,
  box,
  rod,
  oval,
  halo,
  panel,
  label,
  mesh,
  dark,
  white,
  steel,
} from './art'

export const arsenal = [
  {
    name: 'PULSE 01',
    capacity: 30,
    delay: 0.116,
    power: 1,
    zoom: 17,
    color: 0xffc46c,
  },
  {
    name: 'ARC 02',
    capacity: 14,
    delay: 0.31,
    power: 4,
    zoom: 26,
    color: 0xff993e,
  },
  {
    name: 'RELAY 03',
    capacity: 9,
    delay: 0.46,
    power: 2,
    zoom: 14,
    color: 0xe183ff,
  },
  {
    name: 'RIME 04',
    capacity: 7,
    delay: 0.65,
    power: 3,
    zoom: 19,
    color: 0x4ffaff,
  },
]
export function emitter(slot: number) {
  const g = G(),
    cold = slot === 3,
    light = arsenal[slot].color
  const paint = cold ? 0xf6fbff : 0x563987
  const strip = new T.MeshBasicMaterial({ color: light })
  const band = (
    z: number,
    r: number,
    t: number,
    p: number | T.Material,
    n = 24,
  ) => mesh(g, new T.TorusGeometry(r, t, 7, n), p, 0, -0.138, z)
  rod(g, 0x213b53, [0.24, -0.34, 0.21], [0.026, -0.21, -0.124], 0.066)
  rod(g, 0x34465b, [-0.281, -0.32, 0.11], [-0.092, -0.174, -0.428], 0.079)
  oval(g, 0x141829, -0.096, -0.169, -0.411, 0.061, 0.074, 0.133)
  for (let i = 0; i < 4; i++)
    oval(g, 0x364358, -0.094, -0.121, -0.465 + i * 0.037, 0.037, 0.045, 0.019)
  if (cold) {
    box(g, paint, 0, -0.15, -0.288, 0.179, 0.175, 0.589)
    for (const k of [-1, 1]) {
      box(g, dark, k * 0.094, -0.152, -0.28, 0.018, 0.111, 0.541)
      box(g, strip, k * 0.105, -0.114, -0.278, 0.01, 0.015, 0.409)
      for (let i = 0; i < 6; i++)
        box(
          g,
          0x98acbb,
          k * 0.104,
          -0.154,
          -0.16 - i * 0.041,
          0.016,
          0.038,
          0.015,
        ).rotation.x = -0.4
    }
    band(-0.49, 0.095, 0.022, dark, 6)
    for (let i = 0; i < 5; i++)
      band(-0.55 - i * 0.04, 0.091 - i * 0.006, 0.015, i % 2 ? strip : paint, 6)
    band(0.007, 0.091, 0.022, 0x354861, 6)
    band(0.014, 0.073, 0.009, strip, 6)
    mesh(
      g,
      mergeVertices(new T.OctahedronGeometry(0.06)),
      strip,
      0,
      -0.138,
      0.008,
      1,
      1,
      0.36,
    )
  } else {
    rod(g, 0x241436, [0, -0.138, -0.588], [0, -0.138, 0.016], 0.094)
    for (let j = 0; j < 9; j++)
      band(
        -0.034 - j * 0.062,
        0.093,
        j % 2 ? 0.009 : 0.018,
        j % 2 ? strip : 0x9170ad,
      )
    for (const k of [-1, 1]) {
      rod(
        g,
        paint,
        [k * 0.086, -0.136, -0.124],
        [k * 0.14, -0.131, -0.73],
        0.042,
      )
      for (let j = 0; j < 4; j++)
        rod(
          g,
          j % 2 ? strip : dark,
          [k * 0.14, -0.131, -0.72 + j * 0.032],
          [k * 0.14, -0.131, -0.688 + j * 0.032],
          0.044,
        )
    }
    band(0.021, 0.078, 0.019, 0x53496c)
    band(0.033, 0.056, 0.007, strip)
    oval(g, 0xb167ff, 0, -0.138, 0.017, 0.044, 0.044, 0.031)
  }
  box(g, dark, 0, -0.047, -0.18, 0.13, 0.03, 0.23)
  panel(
    g,
    label(arsenal[slot].name, '#142130', '#fff', 256, 52),
    0,
    -0.057,
    -0.055,
    0.103,
    0.022,
  )
  for (const z of [-0.147, -0.21]) {
    mesh(
      g,
      new T.TorusGeometry(0.066, 0.009, 6, cold ? 6 : 32),
      0x172636,
      0,
      0,
      z,
    )
  }
  const dot = oval(g, 0xff2612, 0, 0, -0.19, 0.003, 0.003, 0.002)
  const glow = halo(g, 0, 0, -0.175, 0.027, 0.027, 0xff2000)
  finishProp(g)
  return { g, dot, glow }
}

export function energyFX(scene: T.Scene) {
  const pos = new T.BufferAttribute(new Float32Array(720), 3)
  const geo = new T.BufferGeometry().setAttribute('position', pos)
  const line = new T.LineSegments(
    geo,
    new T.LineBasicMaterial({
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  )
  const wave = mesh(
    scene,
    new T.IcosahedronGeometry(1, 1),
    new T.MeshBasicMaterial({
      wireframe: true,
      transparent: true,
      color: 0x58e8ff,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
    0,
    0,
    0,
  )
  line.visible = wave.visible = false
  line.frustumCulled = false
  scene.add(line)
  let life = 0,
    count = 0
  function start(slot: number, p: T.Vector3) {
    life = 0.27
    count = 0
    line.material.color.setHex(arsenal[slot].color)
    wave.visible = slot === 3
    wave.position.copy(p)
    wave.scale.setScalar(0.1)
  }
  function link(a: T.Vector3, b: T.Vector3) {
    for (let j = 0; j < 2; j++) {
      let last = a
      for (let i = 1; i <= 12; i++) {
        const q = a.clone().lerp(b, i / 12)
        if (i < 12) q.addScaledVector(new T.Vector3().randomDirection(), 0.088)
        pos.setXYZ(count++, last.x, last.y, last.z)
        pos.setXYZ(count++, q.x, q.y, q.z)
        last = q
      }
    }
    line.visible = true
    pos.needsUpdate = true
    geo.setDrawRange(0, count)
  }
  function tick(dt: number) {
    life -= dt
    if (life <= 0) {
      line.visible = wave.visible = false
      return
    }
    line.material.opacity = life * 3.6
    wave.material.opacity = life * 0.91
    wave.scale.setScalar(3.6 * (1 - life / 0.27))
  }
  return { start, link, tick }
}
