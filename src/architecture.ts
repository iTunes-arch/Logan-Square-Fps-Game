import * as T from 'three'
import {
  box,
  rod,
  panel,
  mesh,
  texture,
  grad,
  noise,
  half,
  halo,
  steel,
  dark,
  white,
  shade,
} from './art'
import { alloy, cladding, distress } from './finish'
import mosaic from './mosaic.webp'

const art = new T.TextureLoader().load(mosaic)
art.colorSpace = T.SRGBColorSpace
const enamel = texture(1024, 128, (c, w, h) => {
  grad(c, [
    '#e4f9ff',
    '#1caeff',
    '#0681db',
    '#0077d4',
    '#0860b5',
    '#064582',
    '#112539',
  ])
  for (let i = 0; i < w; i += 32) {
    c.fillStyle = '#03132969'
    c.fillRect(i, 0, 1, h)
    c.fillStyle = '#ffffff73'
    c.fillRect(i + 1, 0, 1, h)
  }
  noise(c, 10)
})
const vault = texture(1024, 512, (c, w, h) => {
  grad(
    c,
    [
      '#162a44',
      '#3a6082',
      '#76b4de',
      '#f2ffff',
      '#9fbdd1',
      '#657e90',
      '#9fbdd1',
      '#f2ffff',
      '#76b4de',
      '#3a6082',
      '#162a44',
    ],
    true,
  )
  for (let i = 0; i < w; i += 32) {
    c.fillStyle = '#08132245'
    c.fillRect(i, 0, 1, h)
  }
  for (let y = 0; y < h; y += 128) {
    c.fillStyle = '#07112866'
    c.fillRect(0, y, w, 3)
    c.fillStyle = '#ffffff55'
    c.fillRect(0, y + 3, w, 2)
  }
  noise(c, 16)
})
distress(vault, 2, 3, 0.38)
const portal = texture(1024, 256, (c, w, h) => {
  grad(c, ['#31394a', '#a0b6bf', '#fff6e0', '#c6d8df', '#728597', '#232f41'])
  for (let j = 0; j < h; j += 14)
    for (let i = 0; i < w; i += 34) {
      c.fillStyle = '#18233836'
      c.fillRect(i, j, 34, 1)
      c.fillRect(i, j, 1, 14)
    }
  noise(c, 19)
})
distress(portal, 1, 3, 0.28)
const diffuser = texture(512, 128, (c, w, h) => {
  grad(
    c,
    [
      '#98b5ce',
      '#ecfbff',
      '#ffffff',
      '#fffefa',
      '#ffffff',
      '#def5ff',
      '#93b6d2',
    ],
    true,
  )
  const shadow = c.createLinearGradient(0, 0, 0, h)
  ;['#19406288', '#53687800', '#fbffff00', '#53687800', '#19406288'].forEach(
    (q, i) => shadow.addColorStop(i / 4, q),
  )
  c.fillStyle = shadow
  c.fillRect(0, 0, w, h)
  for (let i = 0; i < w; i += 4) {
    c.fillStyle = '#fff5'
    c.fillRect(i, 0, 1, h)
  }
  noise(c, 6)
})
export const luminous = new T.MeshBasicMaterial({ map: diffuser })
// A continuous section through the lower barrel vault and tiled portal.
// The tracks need clearance out to x=6.35 m on both sides.
export function architecture(s: T.Group) {
  const arch = (x: number) => 4.16 - 0.0235 * x * x
  function ribbon(
    map: T.Texture,
    z: number,
    end: number,
    low: number,
    high: number,
    flat = false,
  ) {
    const g = new T.PlaneGeometry(1, 1, 64, 1)
    const p = g.getAttribute('position')
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) * 13.34,
        top = i < 65
      p.setXYZ(
        i,
        x,
        flat && top ? 6.01 : arch(x) + (top ? high : low),
        top ? z : end,
      )
    }
    g.computeVertexNormals()
    mesh(s, g, map, 0, 0, 0)
  }
  ribbon(portal, -27.2, -27.2, 0.27, 0, true)
  ribbon(enamel, -26.93, -26.93, -0.07, 0.36)
  ribbon(vault, -27.2, -26.93, 0.36, 0.36)
  ribbon(vault, -26.93, -27.35, -0.07, -0.07)
  for (let i = 0; i < 8; i++) {
    const z = -27.35 - 6.8 * i
    ribbon(vault, z, z - 6.81, 0, 0)
    for (const k of [-1, 1]) {
      box(s, dark, k * 2.35, 3.96, z - 3.4, 0.29, 0.081, 6.8)
      box(s, white, k * 2.35, 3.903, z - 3.4, 0.171, 0.039, 6.42)
      if (i < 3) halo(s, k * 2.35, 3.81, z - 3.4, 3.7, 1.4, 0x90d8ff, 0.52)
    }
  }
  // Divided ceiling panels and long recessed reveals
  for (const k of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const z = -3.4 - 6.8 * i
      box(s, 0x37506b, k * 6.49, 5.71, z, 0.34, 0.22, 6.8)
      box(s, steel, k * 6.42, 5.573, z, 0.46, 0.068, 6.8)
      box(s, white, k * 6.47, 5.513, z, 0.118, 0.042, 6.71)
      box(s, 0x182b3a, k * 6.55, 0.285, z, 0.15, 0.085, 6.77)
      box(s, steel, k * 6.48, 0.31, z, 0.048, 0.033, 6.72)
      box(s, 0x151e26, k * 2.688, 0.004, z, 0.053, 0.007, 6.8)
      box(s, steel, k * 2.645, 0.005, z, 0.036, 0.008, 6.8)
      for (let j = 0; j < 6; j++) {
        box(
          s,
          0x657888,
          k * 1.57,
          5.742,
          z + (j - 2.5) * 1.133,
          0.027,
          0.024,
          0.96,
        )
      }
    }
    for (let i = 0; i < 5; i++) {
      box(s, alloy, k * 6.48, 3.99, -0.16 - i * 6.8, 0.27, 3.24, 0.22)
      box(s, 0x263545, k * 6.445, 5.32, -0.16 - i * 6.8, 0.43, 0.22, 0.31)
    }
  }
  // A recessed mosaic at the upper landing, lit by continuous gallery strips.
  box(s, 0x101f2b, 0, 5.52, 21.19, 5.53, 2.86, 0.15)
  panel(s, art, 0, 5.47, 21.098, 5.38, 2.19, Math.PI)
  box(s, steel, 0, 4.32, 21.04, 5.49, 0.068, 0.17)
  box(s, white, 0, 6.66, 21, 5.33, 0.047, 0.096)
  for (const k of [-1, 1]) {
    box(s, cladding, k * 2.78, 5.56, 20.93, 0.23, 3.17, 0.65)
    box(s, 0xca2519, k * 2.665, 5.51, 20.85, 0.064, 3.05, 0.45)
    box(s, 0x222d39, k * 5.55, 6.94, 14.82, 1.96, 0.22, 14.21)
    for (let j = 0; j < 15; j++) {
      box(s, alloy, k * 5.55, 6.791, 8.25 + j * 0.913, 1.91, 0.095, 0.127)
    }
    box(s, white, k * 4.59, 6.97, 14.78, 0.088, 0.134, 13.9)
    // Window returns and red steel jambs.
    for (const side of [-1, 1]) {
      box(s, 0x23334c, 4.2 * k + side * 1.258, 5.64, 20.64, 0.145, 3.12, 0.42)
      box(s, 0xec2816, 4.2 * k + side * 1.258, 5.64, 20.413, 0.069, 3.13, 0.047)
      box(s, steel, 4.2 * k + side * 0.745, 5.64, 20.79, 0.039, 2.65, 0.034)
    }
    for (let j = 0; j < 4; j++) {
      box(s, 0x2d455a, k * 6.49, 5.53, 8.08 + 3.73 * j, 0.33, 3.1, 0.235)
      box(s, white, k * 6.295, 5.52, 8.08 + 3.73 * j, 0.043, 2.61, 0.053)
    }
  }
  for (let j = -1; j <= 1; j++) {
    halo(s, j * 1.85, 6.55, 20.51, 3.62, 1.09, 0xf9c997, 0.31)
  }
}
export function seating(s: T.Group, x: number, z: number) {
  const k = Math.sign(x || 1)
  for (let i = -1; i <= 1; i++) {
    const p = z + 0.83 * i
    box(s, 0x142535, x, 0.562, p, 0.61, 0.073, 0.79)
    box(s, enamel, x, 0.607, p, 0.598, 0.045, 0.765)
    box(s, 0x193e58, x + k * 0.262, 0.83, p, 0.089, 0.527, 0.791).rotation.z =
      -k * 0.125
    panel(s, enamel, x + k * 0.213, 0.851, p, 0.763, 0.441, -k * half)
  }
  for (const a of [-1, 1]) {
    const p = z + 1.205 * a
    rod(s, steel, [x - k * 0.255, 0.54, p], [x - k * 0.255, 0.812, p], 0.032)
    rod(s, 0x9aaab5, [x - k * 0.26, 0.81, p], [x + k * 0.26, 0.81, p], 0.034)
    box(s, 0x142330, x, 0.047, z + 0.87 * a, 0.556, 0.094, 0.316)
    panel(s, shade, x, 0.019, z + 0.87 * a, 1.42, 1.05, 0, -half)
  }
}

// One print sheet for small details that repeat around the station.
export const print = texture(1024, 1024, (c) => {
  c.fillStyle = '#091526'
  c.fillRect(0, 0, 1024, 1024)
  // Platform information panel, enamel call point and slotted speaker.
  c.fillStyle = '#f13c25'
  c.fillRect(0, 0, 256, 1024)
  c.fillStyle = '#fff'
  c.font = 'bold 72px Arial'
  c.fillText('HELP', 23, 91, 206)
  c.fillRect(0, 118, 256, 13)
  c.font = 'bold 25px Arial'
  c.fillText('CUSTOMER ASSISTANCE', 16, 176, 222)
  const steel = c.createLinearGradient(0, 0, 256, 0)
  ;['#576577', '#e4e7e5', '#8d9fa9', '#eaeff3', '#617181'].forEach((v, i) =>
    steel.addColorStop(i / 4, v),
  )
  c.fillStyle = steel
  c.fillRect(23, 225, 210, 644)
  c.fillStyle = '#1d2b3a'
  for (let i = 0; i < 18; i++) c.fillRect(51, 264 + i * 14, 154, 8)
  c.font = 'bold 25px Arial'
  c.fillText('PUSH TO TALK', 42, 603, 176)
  c.fillRect(92, 774, 72, 7)
  c.fillStyle = '#fff'
  c.font = 'bold 39px Arial'
  c.fillText('LS  •  02', 41, 971)
  // Geometric local street grid and interchange diagram.
  c.fillStyle = '#eae8df'
  c.fillRect(264, 116, 760, 908)
  c.fillStyle = '#daecc8'
  c.fillRect(402, 204, 143, 117)
  c.fillRect(782, 700, 142, 160)
  for (let i = 0; i < 13; i++)
    for (let j = 0; j < 17; j++) {
      c.fillStyle = '#bbcad1'
      c.fillRect(269 + i * 59, 124 + j * 53, 49, 43)
      c.fillStyle = '#e1e1dc'
      c.fillRect(271 + i * 59, 126 + j * 53, 45, 39)
    }
  c.lineCap = 'round'
  for (const [width, col] of [
    [32, '#faf9ee'],
    [11, '#1278c3'],
  ] as const) {
    c.lineWidth = width
    c.strokeStyle = col
    c.beginPath()
    c.moveTo(607, 130)
    c.lineTo(607, 421)
    c.quadraticCurveTo(611, 513, 652, 552)
    c.lineTo(1009, 930)
    c.stroke()
  }
  for (const [x, y, r] of [
    [607, 246, 12],
    [639, 532, 31],
    [843, 755, 12],
  ]) {
    c.beginPath()
    c.fillStyle = '#fff'
    c.strokeStyle = r > 20 ? '#f13017' : '#092440'
    c.lineWidth = 9
    c.arc(x, y, r, 0, 7)
    c.fill()
    c.stroke()
  }
  c.font = 'bold 23px Arial'
  c.fillStyle = '#0d2440'
  c.fillText('Belmont', 639, 250)
  c.fillText('California', 708, 762)
  c.font = 'bold 38px Arial'
  c.fillText('Logan Square', 684, 536, 290)
  c.fillStyle = 'white'
  c.font = 'bold 60px Arial'
  c.fillText('Neighborhood map', 300, 77, 666)
  c.fillStyle = '#1d3857'
  c.fillRect(256, 902, 768, 122)
  c.fillStyle = 'white'
  c.font = 'bold 33px Arial'
  c.fillText('Milwaukee   •   Kedzie   •   Diversey', 300, 979, 674)
  noise(c, 9)
})
const reader = texture(384, 288, (c) => {
  grad(c, ['#142535', '#07131d', '#060b13'])
  c.lineWidth = 8
  c.strokeStyle = '#66ffcf'
  for (let i = 0; i < 4; i++) {
    c.beginPath()
    c.arc(170, 113, 16 + i * 19, -0.72, 0.72)
    c.stroke()
  }
  c.strokeStyle = '#e8ffff'
  c.strokeRect(90, 67, 58, 92)
  c.font = 'bold 47px Arial'
  c.fillStyle = '#f0ffff'
  c.fillText('Tap here', 84, 239)
})
function printed(
  s: T.Group,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  map: boolean,
  yaw: number,
) {
  const m = panel(s, print, x, y, z, w, h, yaw)
  m.geometry = m.geometry.clone()
  const uv = m.geometry.getAttribute('uv')
  for (let i = 0; i < 4; i++)
    uv.setX(i, (map ? 0.26 : 0.002) + uv.getX(i) * (map ? 0.739 : 0.245))
}
export function wayfinding(s: T.Group) {
  for (const [x, z] of [
    [-1.87, -11.18],
    [1.89, -19.04],
  ]) {
    // Keep the uprights entirely inside the existing bench footprints.
    const q = x + 0.26 * Math.sign(x)
    box(s, 0xc4251c, q, 1.5, z, 0.324, 2.96, 0.243)
    box(s, steel, q, 2.984, z, 0.349, 0.07, 0.268)
    box(s, white, q, 2.86, z, 0.332, 0.125, 0.256)
    halo(s, q, 2.86, z + 0.155, 1.15, 0.79, 0xff5637, 0.61)
    for (const k of [-1, 1]) {
      printed(
        s,
        q,
        1.924,
        z + k * 0.124,
        0.313,
        1.382,
        false,
        k === 1 ? 0 : Math.PI,
      )
      rod(s, dark, [q, 1.705, z + 0.126 * k], [q, 1.705, z + 0.142 * k], 0.053)
      rod(
        s,
        0xfc4934,
        [q, 1.705, z + 0.14 * k],
        [q, 1.705, z + 0.155 * k],
        0.04,
      )
      box(s, 0x602121, q + 0.155 * k, 1.48, z, 0.02, 2.72, 0.258)
    }
  }
  for (const k of [-1, 1]) {
    // Printed area maps with illuminated headers near the fare booths.
    for (const z of [10.01, 18.12]) {
      box(s, 0x131e2e, 6.555 * k, 5.48, z, 0.123, 2.16, 1.67)
      printed(s, 6.487 * k, 5.48, z, 1.556, 2.06, true, -k * half)
      box(s, steel, 6.464 * k, 6.584, z, 0.27, 0.086, 1.762)
      box(s, white, 6.373 * k, 6.533, z, 0.082, 0.026, 1.634)
      halo(s, 6.309 * k, 6.52, z, 1.55, 1.28, 0xacf0ff, 0.35)
    }
    box(s, steel, 1.63 * k, 6.957, 15.5, 0.036, 0.581, 0.046)
    box(s, steel, 1.38 * k, 6.48, 2, 0.042, 1.41, 0.044)
    for (let i = 0; i < 4; i++) {
      const z = 1.65 + 1.78 * i
      box(s, alloy, 5.43 * k, 3.748, z, 2.77, 0.35, 0.093)
      box(s, white, 4.357 * k, 3.512, z, 0.17, 0.039, 1.68)
      box(s, 0xe62d1a, 4.021 * k, 4.86, z, 0.061, 0.072, 1.776)
    }
  }
  for (let j = -3; j <= 3; j++) {
    const x = j * 1.41
    panel(s, reader, x, 5.228, 15.167, 0.214, 0.188, 0, -half + 0.16)
    for (const k of [-1, 1]) {
      box(s, 0x6c8291, x + k * 0.152, 4.496, 14.796, 0.014, 0.838, 0.032)
      box(s, steel, x + k * 0.148, 5.101, 15.58, 0.017, 0.016, 1.386)
    }
    for (const y of [4.25, 4.61, 4.95]) {
      for (const k of [-1, 1])
        box(s, 0x1d2531, x + k * 0.126, y, 14.798, 0.013, 0.013, 0.018)
    }
  }
}
