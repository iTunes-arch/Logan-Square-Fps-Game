import { repeat } from './depot'
import * as T from 'three'
import { box, mesh, noise, texture, grad, halo, panel, dark } from './art'
import { Fabrication } from './metal'
import { distress } from './finish'

// Double-sided riveted girder over the island. The web, underside, cap,
// and lower flange are concentric sweeps of a shallow parabolic section.
const blue = texture(2048, 128, (c, w, h) => {
  grad(c, [
    '#101e28',
    '#18354c',
    '#2c678b',
    '#3d779b',
    '#4688ad',
    '#2f5570',
    '#142e44',
  ])
  for (let j = 0; j <= 8; j++) {
    const x = (j * w) / 8
    const wash = c.createLinearGradient(x - 58, 0, x + 60, 0)
    wash.addColorStop(0, '#06111b00')
    wash.addColorStop(0.43, '#03131ea6')
    wash.addColorStop(1, '#14232d00')
    c.fillStyle = wash
    c.fillRect(x - 58, 0, 118, h)
    for (const k of [-1, 1])
      for (let i = 0; i < 6; i++) {
        const cx = x + k * 13,
          cy = i * 18 + 18
        const stud = c.createRadialGradient(cx - 1.4, cy - 2, 0, cx, cy, 5)
        stud.addColorStop(0, '#91a8b2')
        stud.addColorStop(0.53, '#26435b')
        stud.addColorStop(0.92, '#0f202e')
        stud.addColorStop(1, '#0f202e00')
        c.fillStyle = stud
        c.fillRect(cx - 6, cy - 6, 12, 12)
      }
  }
  noise(c, 16)
})
distress(blue, 3, 1, 0.21)
const lintel = texture(2048, 512, (c, w, h) => {
  grad(c, ['#463b34', '#867666', '#a09482', '#857c6e', '#514940', '#231f1f'])
  for (let j = 0; j < 32; j++)
    for (let i = -1; i < 64; i++) {
      const x = (i + (j % 2) * 0.5) * 32,
        y = j * 16
      c.fillStyle =
        'rgba(51,30,17,' + ((i * 13 + j * 17 + 42) % 23) * 0.004 + ')'
      c.fillRect(x, y, 32, 16)
      c.fillStyle = '#241f1b6e'
      c.fillRect(x, y, 32, 1)
      c.fillRect(x, y, 1, 16)
      c.fillStyle = '#ffefca58'
      c.fillRect(x + 1, y + 1, 31, 1)
      c.fillRect(x + 1, y + 1, 1, 15)
    }
  const light = c.createRadialGradient(1024, 122, 5, 1024, 122, 800)
  light.addColorStop(0, '#fff9e6c1')
  light.addColorStop(0.5, '#fff4e056')
  light.addColorStop(1, '#ffedcc00')
  c.fillStyle = light
  c.fillRect(0, 0, w, h)
  noise(c, 15)
})
distress(lintel, 1, 2, 0.38)
const direction = texture(1536, 216, (c, w, h) => {
  grad(c, ['#28678f', '#318ec3', '#1f78ab', '#175782'])
  c.fillStyle = '#162029'
  c.fillRect(593, 0, 328, h)
  c.fillStyle = '#fffaf0'
  c.textAlign = 'center'
  c.font = 'bold 80px Arial'
  c.fillText('← Logan Square', 298, 136, 548)
  c.fillText('O’Hare   ✈  →', 1230, 136, 528)
  c.font = 'bold 74px Arial'
  c.fillText('Forest', 757, 96)
  c.fillText('Park', 757, 178)
  noise(c, 5)
})
export function crossing(s: T.Group, z: number, sign: boolean) {
  const f = new Fabrication()
  const rise = (x: number) => 4.21 - 0.0222 * x * x
  function strip(
    material: T.Texture | number,
    a: number,
    b: number,
    za: number,
    zb: number,
    wall = false,
  ) {
    const g = new T.PlaneGeometry(1, 1, 72, 1)
    const p = g.getAttribute('position'),
      uv = g.getAttribute('uv')
    for (let i = 0; i < p.count; i++) {
      const top = i < 73
      const reverse = (za || zb) < 0
      const x = p.getX(i) * 13.3 * (reverse ? -1 : 1)
      const y = wall && top ? 5.92 : rise(x) + (top ? b : a)
      p.setXYZ(i, x, y, z + (top ? zb : za))
      if (wall) uv.setY(i, (y - 2.59) / 3.33)
    }
    g.computeVertexNormals()
    mesh(s, g, material, 0, 0, 0)
  }
  for (const k of [-1, 1]) {
    strip(lintel, 0.492, 0, 0.137 * k, 0.137 * k, true)
    strip(blue, 0, 0.55, 0.189 * k, 0.189 * k)
    for (const h of [0, 0.545]) {
      strip(0x5484a1, h - 0.025, h + 0.025, 0.302 * k, 0.302 * k)
      strip(0x192d39, h - 0.026, h - 0.026, 0, 0.302 * k)
      strip(0x416682, h + 0.025, h + 0.025, 0.302 * k, 0)
    }
    for (let j = -4; j <= 4; j++) {
      const x = j * 1.637
      repeat(
        s,
        'Gusset',
        x,
        rise(x) + 0.272,
        z + 0.189 * k,
        k === 1 ? 0 : Math.PI,
        1,
        -x * 0.044 * k,
      )
    }
    // Galvanized conduit with a continuous return into the deck.
    const p = z + k * 0.349
    repeat(s, 'Junction', 0, 4.208, p, k === 1 ? 0 : Math.PI)
    for (const x of [-0.16, 0.0, 0.16]) {
      f.pipe(
        0x988f80,
        [
          [x, 4.04, p],
          [x, 4.48, p],
          [x, 5.34, p],
          [x, 5.49, p + 0.07 * k],
          [x, 5.566, p + 0.23 * k],
          [x, 5.566, p + 1.05 * k],
        ],
        0.018,
        0.66,
        10,
        8,
      )
    }
    for (const side of [-1, 1]) {
      const x = side * 6.5
      f.pipe(
        0x504f49,
        [
          [x, 0.19, p],
          [x, 2.89, p],
          [side * 6.46, 3.06, p],
          [side * 6.31, 3.16, p],
          [side * 4.8, 3.555, p],
          [side * 2.6, 3.915, p],
          [0, 4.065, p],
        ],
        0.037,
        0.53,
        26,
      )
      const q = side * 2.15
      f.pipe(
        0xaea590,
        [
          [q, 4.035, p],
          [q, 5.27, p],
          [q, 5.46, p],
          [q, 5.575, p + 0.1 * k],
          [q, 5.598, p + 1.32 * k],
        ],
        0.031,
        0.66,
        12,
      )
      for (const y of [4.17, 4.975])
        box(s, 0x554f4b, q, y, p, 0.136, 0.047, 0.094)
      box(s, 0x68625a, x, 3.105, p, 0.31, 0.125, 0.185)
    }
    f.round(0x8b8273, -2.137, 4.29, p, 0.406, 0.39, 0.157, 0.026, 0.5)
    if (sign) {
      panel(
        s,
        direction,
        0,
        3.255,
        z + k * 0.088,
        3.81,
        0.553,
        k === 1 ? 0 : Math.PI,
      )
      halo(s, 0, 3.34, z + 0.18 * k, 3.9, 0.94, 0xffe0b0, 0.117)
    }
  }
  if (sign) {
    f.round(0x7f7c75, 0, 3.255, z, 3.94, 0.668, 0.166, 0.038)
    for (const x of [-1.41, 1.41]) box(s, dark, x, 3.89, z, 0.036, 0.748, 0.045)
  }
  f.finish(s)
}
