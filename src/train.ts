import { Fabrication } from './metal'
import { patina } from './city'
import { distress } from './finish'
import * as T from 'three'
import {
  G,
  box,
  rod,
  panel,
  half,
  dark,
  silver,
  glass,
  noise,
  texture,
  label,
  grad,
  bake,
  halo,
  batchHalos,
  mesh,
} from './art'

const metal = texture(256, 512, (c, w, h) => {
  grad(c, [
    '#434f5c',
    '#e1ebeb',
    '#838e99',
    '#4c5865',
    '#cfdbdc',
    '#828789',
    '#30353e',
  ])
  for (let i = 277; i < 490; i += 9) {
    c.fillStyle = '#131f26ba'
    c.fillRect(0, i, w, 3)
    c.fillStyle = '#fff9'
    c.fillRect(0, i + 3, w, 1)
  }
  noise(c, 18)
})
const logo = texture(256, 256, (c) => {
  grad(c, ['#096ed7', '#0060b4', '#0b508e'])
  c.fillStyle = '#fff'
  c.font = 'bold 148px Arial'
  c.textAlign = 'center'
  c.fillText('cta', 128, 173, 212)
  c.fillStyle = '#ff392e'
  c.fillRect(0, 196, 256, 19)
})
const windscreen = texture(512, 768, (c, w, h) => {
  grad(c, ['#080c0f', '#192023', '#2b3535', '#161c1d', '#202427', '#111417'])
  const tint = c.createLinearGradient(0, 0, w, 0)
  ;['#051429da', '#86b7d60a', '#dff8ff2a', '#18355511', '#030913a6'].forEach(
    (v, i) => tint.addColorStop(i / 4, v),
  )
  c.fillStyle = tint
  c.fillRect(0, 0, w, h)
  for (let i = 0; i < 16; i++) {
    c.fillStyle = i % 2 ? '#d3ecff28' : '#abd1e618'
    c.fillRect(i * 34, 40 + ((i * 73) % 263), 2, 376)
  }
  c.save()
  c.translate(0, 120)
  c.rotate(-0.28)
  for (let i = 0; i < 6; i++) {
    c.fillStyle = 'rgba(192,233,255,' + (0.088 - i * 0.011) + ')'
    c.fillRect(0, 52 * i, 520, 31 - i * 2)
  }
  c.restore()
  c.fillStyle = '#05101b60'
  c.fillRect(55, 635, 345, 133)
  noise(c, 10)
})
// Flat laminated glass with a radiused perimeter. Keep the generated UVs
// normalized so the screen print follows the curved gasket.
function windowPanel(
  p: number | T.Texture,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  r: number,
  yaw = 0,
) {
  const shape = new T.Shape(),
    a = w / 2,
    b = h / 2
  shape.moveTo(a - r, -b)
  shape.absarc(a - r, -b + r, r, -half, 0, false)
  shape.absarc(a - r, b - r, r, 0, half, false)
  shape.absarc(-a + r, b - r, r, half, Math.PI, false)
  shape.absarc(-a + r, -b + r, r, Math.PI, 3 * half, false)
  shape.closePath()
  const g = new T.ShapeGeometry(shape, 5)
  const uv = g.getAttribute('uv')
  for (let j = 0; j < uv.count; j++)
    uv.setXY(j, 0.5 + uv.getX(j) / w, 0.5 + uv.getY(j) / h)
  mesh(body, g, p, x, y, z).rotation.y = yaw
}
const dest = texture(384, 96, (c, w, h) => {
  c.fillStyle = '#011427'
  c.fillRect(0, 0, w, h)
  c.fillStyle = '#94eaff'
  c.font = 'bold 70px Arial'
  c.textAlign = 'center'
  c.fillText('FOREST PARK', 192, 74, 363)
  for (let i = 0; i < w; i += 5) {
    c.fillStyle = '#00133896'
    c.fillRect(i, 0, 1, h)
    c.fillRect(0, i, w, 1)
  }
})
const id = label('7016', '#172536', '#fefeee', 192, 82)
export const train = G(),
  doors = [G(), G()]
const body = G()
train.add(body, ...doors)
train.position.x = 4.95
export const stops = [-3.4, -11.2, -18.24, -26.04]
export function openDoors(t: number) {
  doors[0].position.z = -0.65 * t
  doors[1].position.z = 0.65 * t
}

const ad = label('Blue Line   •   Chicago', '#064b93', '#ffffff', 512, 90)
const warning = label('Do not lean on doors', '#ffc444', '#191922', 384, 75)
const brushed = texture(256, 128, (c, w, h) => {
  grad(c, ['#605c58', '#aaa398', '#e4ded3', '#b4b1ab', '#736f69'])
  for (let i = 0; i < h; i++) {
    c.fillStyle = 'rgba(12,24,40,' + Math.random() * 0.075 + ')'
    c.fillRect(0, i, w, 1)
  }
  noise(c, 13)
})
const ribbed = texture(512, 256, (c, w, h) => {
  grad(c, ['#afa99e', '#b1aea7', '#797776', '#949697', '#646a6f', '#363a3d'])
  for (let i = 21; i < h - 21; i += 17) {
    c.fillStyle = '#17141577'
    c.fillRect(0, i, w, 3)
    c.fillStyle = '#fff9e7a1'
    c.fillRect(0, i + 3, w, 2)
  }
  noise(c, 22)
})
const tint = texture(256, 256, (c, w, h) => {
  grad(c, ['#071326', '#3e5f7e', '#182a43', '#07142a', '#010818'])
  c.fillStyle = '#d4f0fe5a'
  for (let i = 0; i < 7; i++) c.fillRect(0, 40 + i * 8, w, 3)
  noise(c, 8)
})
distress(brushed, 3, 1, 0.33)
distress(ribbed, 3, 2, 0.21)
patina(brushed, 3, 1, 0.68)
patina(ribbed, 3, 1, 0.52)

const interiorLED = label(
  'NEXT   •   CALIFORNIA',
  '#100e0d',
  '#ff9f21',
  576,
  62,
)
const seats = texture(256, 256, (c, w, h) => {
  grad(
    c,
    ['#688bb4', '#295588', '#154273', '#1d3365', '#3362a0', '#0a2557'],
    true,
  )
  noise(c, 32)
  c.strokeStyle = '#97bceb87'
  c.lineWidth = 3
  c.strokeRect(12, 9, w - 24, h - 18)
  for (let j = 0; j < 9; j++)
    for (let k = 0; k < 8; k++) {
      c.fillStyle = (j + k) % 2 ? '#759dcc91' : '#dddeff60'
      c.fillRect(29 + j * 24, 31 + k * 27, 5, 12)
    }
})
const aisle = texture(256, 512, (c, w, h) => {
  grad(
    c,
    ['#1b2327', '#75787a', '#cdbfaa', '#949899', '#23313a', '#111722'],
    true,
  )
  c.fillStyle = '#171d2055'
  for (let i = 0; i < 4; i++) c.fillRect(0, (i * h) / 4, w, 2)
  noise(c, 46)
})
const lineMap = texture(512, 96, (c, w, h) => {
  c.fillStyle = '#efede2'
  c.fillRect(0, 0, w, h)
  c.fillStyle = '#0b63bb'
  c.fillRect(14, 58, 484, 6)
  c.font = 'bold 24px Arial'
  c.fillText('Blue Line   •   Forest Park', 14, 34)
  for (let i = 0; i < 17; i++) {
    c.beginPath()
    c.arc(16 + i * 30, 61, 7, 0, 7)
    c.fill()
  }
})
export function buildTrain() {
  for (let n = 0; n < 4; n++) {
    const z = -7.32 - n * 14.84
    // Full-depth car with a linoleum aisle, back windows, seats and ceiling rails.
    box(body, 0x555f67, 0, -0.028, z, 2.76, 0.096, 14.6)
    panel(body, aisle, 0, 0.024, z, 2.68, 14.51, 0, -half)
    for (const k of [-1, 1]) {
      box(body, dark, 1.207, 1.286, z + k * 3.9, 0.125, 2.57, 1.36)
      for (const j of [-1, 1]) {
        const dz = z + k * 3.9 + j * 0.326
        box(body, brushed, 1.123, 1.26, dz, 0.081, 2.51, 0.63)
        box(body, dark, 1.07, 1.75, dz, 0.057, 1.23, 0.498)
        panel(body, glass, 1.035, 1.75, dz, 0.415, 1.146, -half)
        panel(body, warning, 1.072, 1.01, dz, 0.43, 0.085, -half)
      }
    }
    box(body, 0xfff1ce, 0, 2.76, z, 2.74, 0.14, 14.59)
    box(body, 0xccc6b1, 1.32, 1.34, z, 0.13, 2.72, 14.55)
    for (const k of [-1, 1]) {
      box(body, 0x7e7e7a, 0, 1.39, z + k * 7.28, 2.72, 2.78, 0.065)
      box(body, 0xfffdeb, k * 0.8, 2.66, z, 0.24, 0.057, 14.4)
      rod(
        body,
        silver,
        [k * 0.63, 2.28, z - 7.2],
        [k * 0.63, 2.28, z + 7.2],
        0.028,
      )
      for (let i = 0; i < 6; i++) {
        const p = z - 6.35 + i * 2.52
        rod(body, silver, [k * 0.63, 0.03, p], [k * 0.63, 2.65, p], 0.025)
        if (n < 2)
          for (const shift of [0.4, 1.13]) {
            const zGrip = p + shift
            rod(
              body,
              0xffbe1d,
              [k * 0.63, 2.32, zGrip],
              [k * 0.63, 2.18, zGrip],
              0.013,
            )
            mesh(
              body,
              new T.TorusGeometry(0.083, 0.013, 5, 12),
              0xffc51e,
              k * 0.63,
              2.107,
              zGrip,
              1,
              1.13,
              1,
            ).rotation.y = half
          }
      }
    }
    box(body, 0x909fa7, 0, 2.98, z, 2.5, 0.23, 14.6)
    box(body, 0x121b27, 0, -0.19, z, 2.46, 0.41, 14.4)
    for (const a of [-1, 1]) {
      const dz = z + a * 3.9
      for (const side of [-1, 1]) {
        const divider = dz + side * 0.85
        panel(
          body,
          tint,
          0.893,
          1.13,
          divider,
          0.69,
          1.98,
          side === 1 ? Math.PI : 0,
        )
        rod(body, silver, [0.55, 0.03, divider], [0.55, 2.26, divider], 0.024)
        rod(body, silver, [0.55, 2.26, divider], [1.21, 2.26, divider], 0.022)
      }
      panel(body, interiorLED, 1.021, 2.527, dz, 1.47, 0.158, -half)
      for (const k of [-1, 1]) {
        box(body, 0xf9d864, k * 0.68, 0.037, dz, 0.027, 0.01, 1.61)
        box(body, 0xf9d864, 0, 0.037, dz + k * 0.813, 1.38, 0.01, 0.029)
      }
      for (const k of [-1, 1]) {
        box(body, 0x1f2732, -1.402, 1.29, dz + k * 0.658, 0.043, 2.58, 0.051)
        rod(
          body,
          0x939eaa,
          [-1.446, 0.72, dz + k * 0.79],
          [-1.446, 1.219, dz + k * 0.79],
          0.018,
        )
      }
      box(body, 0xbac7d1, -1.412, 2.59, dz, 0.093, 0.041, 1.47)
      box(body, 0xffc661, -1.42, 0.033, dz, 0.083, 0.045, 1.33)
      for (const q of [-1, 1]) {
        const wz = dz + q * 0.9
        rod(body, 0x35404c, [-1.32, -0.31, wz], [1.32, -0.31, wz], 0.32)
        rod(body, 0x161821, [-1.33, -0.31, wz], [1.33, -0.31, wz], 0.18)
      }
      box(body, metal, -1.32, 2.74, dz, 0.17, 0.36, 1.36)
      box(body, 0xf7cb5e, -1.321, 0.032, dz, 0.16, 0.035, 1.48)
      box(body, dark, -1.428, 2.669, dz, 0.02, 0.068, 0.289)
      box(body, 0xffae2e, -1.449, 2.668, dz, 0.022, 0.043, 0.12)
      box(body, 0xeafff5, -1.31, 2.52, dz, 0.025, 0.075, 1.25)
      for (let i = 0; i < 2; i++) {
        const d = doors[i],
          wz = dz + (i - 0.5) * 0.646
        box(d, brushed, -1.343, 0.61, wz, 0.042, 1.23, 0.633)
        box(d, brushed, -1.343, 2.466, wz, 0.042, 0.246, 0.633)
        for (const side of [-1, 1]) {
          box(d, brushed, -1.343, 1.787, wz + side * 0.27, 0.04, 1.16, 0.1)
          box(d, dark, -1.368, 1.787, wz + side * 0.219, 0.024, 1.16, 0.036)
          box(d, dark, -1.37, 1.787 + side * 0.548, wz, 0.026, 0.054, 0.451)
        }
        panel(d, tint, -1.373, 1.787, wz, 0.428, 1.056, -half)
        box(
          d,
          dark,
          -1.367,
          1.26,
          wz + (i === 0 ? 0.31 : -0.31),
          0.01,
          2.52,
          0.022,
        )
        panel(d, warning, -1.371, 1.06, wz, 0.4, 0.07, -half)
        box(d, 0x606874, -1.372, 0.19, wz, 0.01, 0.21, 0.57)
      }
    }
    for (const [pos, len, count] of [
      [-5.92, 2.67, 2],
      [0, 6.49, 4],
      [5.92, 2.67, 2],
    ]) {
      const cz = z + pos
      panel(body, ribbed, -1.398, 0.658, cz, len, 1.316, -half)
      box(body, 0x576671, -1.32, 0.652, cz, 0.12, 1.294, len)
      panel(body, brushed, -1.399, 2.642, cz, len, 0.551, -half)
      box(body, silver, -1.33, 2.636, cz, 0.12, 0.548, len)
      for (let j = 0; j < count; j++) {
        const w = len / count,
          wz = cz + len * ((j + 0.5) / count - 0.5)
        for (const k of [-1, 1]) {
          box(
            body,
            brushed,
            -1.338,
            1.84,
            wz + k * (w * 0.5 - 0.05),
            0.129,
            1.08,
            0.1,
          )
          box(
            body,
            dark,
            -1.41,
            1.84,
            wz + k * (w * 0.5 - 0.12),
            0.04,
            1.062,
            0.052,
          )
          box(body, dark, -1.417, 1.84 + k * 0.492, wz, 0.044, 0.071, w - 0.244)
          box(body, silver, -1.42, 1.84 + k * 0.543, wz, 0.036, 0.032, w - 0.19)
        }
        // Curved, recessed corners in the rubber window seals.
        for (const u of [-1, 1])
          for (const v of [-1, 1]) {
            const points = new T.Shape()
            points.moveTo(0, 0)
            points.lineTo(0.138 * u, 0)
            points.quadraticCurveTo(0, 0, 0, 0.138 * v)
            points.closePath()
            mesh(
              body,
              new T.ShapeGeometry(points, 6),
              dark,
              -1.433,
              1.84 - v * 0.469,
              wz - u * (w * 0.5 - 0.135),
            ).rotation.y = -half
          }
        panel(body, tint, -1.41, 1.84, wz, w - 0.26, 0.938, -half)
        box(body, dark, 1.24, 1.794, wz, 0.04, 1.09, w - 0.14)
        panel(body, glass, 1.212, 1.794, wz, w - 0.22, 0.956, -half)
        box(body, 0x455b67, 1.201, 2.501, wz, 0.041, 0.248, w - 0.16)
        panel(
          body,
          j % 2 ? ad : lineMap,
          1.175,
          2.501,
          wz,
          w - 0.21,
          0.205,
          -half,
        )
        for (const offset of [-0.24, 0.24]) {
          if (pos === 0 && (j === 1 || j === 2)) {
            const x = 0.828 + offset
            box(body, seats, x, 0.521, wz, 0.453, 0.11, 0.51)
            box(body, silver, x, 0.26, wz, 0.409, 0.44, 0.36)
            box(body, silver, x, 0.91, wz - 0.227, 0.473, 0.8, 0.122)
            box(body, seats, x, 0.913, wz - 0.18, 0.449, 0.748, 0.075)
            continue
          }
          const seatZ = wz + offset
          box(body, seats, 0.927, 0.512, seatZ, 0.586, 0.113, 0.46)
          box(body, 0x354458, 0.692, 0.477, seatZ, 0.036, 0.034, 0.467)
          box(
            body,
            silver,
            1.187,
            0.87,
            seatZ,
            0.133,
            0.738,
            0.475,
          ).rotation.z = -0.099
          box(body, seats, 1.146, 0.868, seatZ, 0.106, 0.722, 0.46).rotation.z =
            -0.099
          box(body, 0x5b7184, 0.963, 0.256, seatZ, 0.446, 0.415, 0.415)
        }
      }
    }
    panel(body, id, -1.405, 2.61, z + 6.6, 0.51, 0.23, -half)
    windowPanel(logo, -1.412, 0.69, z + 6.68, 0.47, 0.47, 0.234, -half)
    panel(body, dest, -1.406, 2.61, z, 1.27, 0.26, -half)
    for (const i of [-1, 1])
      rod(
        body,
        0x9dabb7,
        [i * 1.21, 2.87, z - 7.3],
        [i * 1.21, 2.87, z + 7.3],
        0.174,
      )
  }
  // Pressed stainless front shell and radiused trim. The center door sits
  // forward of the shell, in front of a recessed black perimeter gasket.
  const cab = new Fabrication()
  cab.round(0x928d85, 0, 1.526, -0.055, 2.798, 3.132, 0.419, 0.196, 0.87, 0, 7)
  cab.round(0x262321, 0, 1.337, 0.153, 0.817, 2.559, 0.045, 0.021, 0.18)
  cab.round(0x847f76, 0, 1.333, 0.169, 0.72, 2.48, 0.058, 0.028, 0.74)
  cab.round(0x27292a, 0, 0.018, 0.109, 2.643, 0.145, 0.292, 0.066, 0.41)
  cab.round(0x65625e, 0, 0.098, 0.222, 2.636, 0.05, 0.068, 0.021)
  cab.round(0x312f2e, 0, -0.221, 0.233, 0.418, 0.266, 0.63, 0.076)
  windowPanel(0x5c574f, 0, 2.786, 0.167, 0.892, 0.292, 0.073)
  windowPanel(0x151617, 0, 2.786, 0.175, 0.841, 0.259, 0.06)
  windowPanel(0x151719, 0, 1.962, 0.205, 0.6, 1.079, 0.112)
  windowPanel(0x9c9c95, 0, 1.962, 0.209, 0.554, 1.021, 0.093)
  windowPanel(windscreen, 0, 1.962, 0.214, 0.508, 0.972, 0.076)
  panel(body, dest, 0, 2.789, 0.18, 0.764, 0.187)
  halo(train, 0, 2.79, 0.27, 1.04, 0.472, 0xaceaff, 0.38)
  panel(body, id, 0, 0.865, 0.208, 0.351, 0.16)
  for (const k of [-1, 1]) {
    const x = 0.828 * k
    windowPanel(0x635f56, x, 1.879, 0.159, 0.764, 1.437, 0.136)
    windowPanel(0x161616, x, 1.879, 0.168, 0.735, 1.398, 0.123)
    windowPanel(windscreen, x, 1.876, 0.177, 0.642, 1.312, 0.105)
    // Flush rubber seals, exterior blade and pivot.
    cab.disc(0x282928, x + 0.247 * k, 1.226, 0.193, 0.03, 0.049, 0.41)
    cab.pipe(
      0x1e2121,
      [
        [x + 0.247 * k, 1.226, 0.22],
        [x + 0.196 * k, 1.53, 0.222],
        [x - 0.069 * k, 1.91, 0.228],
      ],
      0.011,
      0.32,
      7,
      6,
    )
    cab.pipe(
      0x151819,
      [
        [x + 0.048 * k, 1.538, 0.232],
        [x - 0.17 * k, 2.327, 0.232],
      ],
      0.016,
      0.33,
      1,
      8,
    )
    for (const y of [0.183, 0.267])
      cab.pipe(
        0x716e66,
        [
          [x - 0.282, y, 0.159],
          [x + 0.283, y, 0.159],
        ],
        0.009,
        0.72,
        1,
        6,
      )
    cab.pipe(
      0x343434,
      [
        [x - 0.257, 1.082, 0.168],
        [x - 0.232, 1.082, 0.219],
        [x + 0.218, 1.082, 0.219],
        [x + 0.257, 1.082, 0.168],
      ],
      0.017,
      0.78,
      10,
    )
    cab.pipe(
      0x787268,
      [
        [1.21 * k, 0.316, 0.13],
        [1.232 * k, 0.393, 0.22],
        [1.232 * k, 1.175, 0.22],
        [1.21 * k, 1.232, 0.13],
      ],
      0.021,
      0.92,
      11,
    )
    for (let j = 0; j < 4; j++) {
      const a = (0.59 + 0.165 * j) * k
      cab.disc(0x4a4745, a, 2.761, 0.158, 0.082, 0.031)
      cab.disc(0x13191c, a, 2.761, 0.181, 0.067, 0.02, 0.25)
      cab.disc(
        [0x54554f, 0x384946, 0x944e0a, 0xdb3426][j],
        a,
        2.761,
        0.196,
        0.049,
        0.02,
        0.18,
      )
      if (j === 3) halo(train, a, 2.761, 0.217, 0.38, 0.38, 0xff2c1b, 0.49)
    }
    for (const j of [-1, 1]) {
      const lx = x - j * k * 0.155
      cab.disc(0x504b48, lx, 0.717, 0.157, 0.141, 0.027)
      cab.disc(0xd1c5ae, lx, 0.717, 0.18, 0.131, 0.035)
      cab.disc(0x211f1d, lx, 0.717, 0.2, 0.109, 0.021, 0.22)
      cab.disc(
        j === 1 ? 0xfff4c8 : 0x692d20,
        lx,
        0.717,
        0.224,
        0.092,
        0.028,
        0.14,
      )
      if (j === 1) {
        halo(train, lx, 0.717, 0.263, 1.97, 1.97, 0xffc584, 0.45)
        halo(train, lx, 0.717, 0.263, 0.694, 0.694, 0xffe6ac, 0.92)
      }
    }
    for (let h = 0; h < 3; h++) {
      const y = 0.601 + h * 0.304
      cab.disc(0x534f4d, 0.397 * k, y, 0.192, 0.038, 0.081, 0.82)
      cab.pipe(
        0x69655e,
        [
          [0, y - 0.203, 0.291],
          [k * 0.171, y - 0.16, 0.285],
          [k * 0.394, y, 0.242],
        ],
        0.012,
        0.75,
        10,
        6,
      )
    }
    for (let j = 0; j < 4; j++)
      cab.disc(0x676058, k * 0.333, 0.27 + j * 0.655, 0.205, 0.013, 0.021)
  }
  cab.finish(body, 'cab')
  // Reflective sill, fluted roof, small roof seams and corner trim.
  for (let i = 0; i < 4; i++) {
    const z = -7.3 - 14.6 * i
    for (const k of [-1, 1]) {
      box(body, brushed, k * 1.265, 2.94, z, 0.136, 0.112, 14.26)
      box(body, 0x182337, k * 1.373, 0.045, z, 0.074, 0.142, 14.15)
      for (let j = 0; j < 6; j++)
        box(
          body,
          0x9eacb6,
          k * (0.37 + 0.142 * j),
          3.014,
          z,
          0.052,
          0.048,
          14.12,
        )
      for (let j = 0; j < 10; j++)
        box(
          body,
          0x405261,
          k * 0.755,
          3.023,
          z + 1.4 * (j - 4.5),
          1.122,
          0.014,
          0.032,
        )
    }
    box(body, brushed, 0, 3.028, z, 0.58, 0.08, 13.99)
  }
  batchHalos(train)
  bake(body)
  doors.forEach(bake)
  body.parent!.traverse((m) => {
    if (
      m instanceof T.Mesh &&
      [ribbed, brushed, tint, windscreen].includes(m.material.map)
    ) {
      const front = m.material.map === windscreen
      m.material.customProgramCacheKey = () =>
        front ? 'front-windscreen' : 'side-finish'
      m.material.onBeforeCompile = (
        shader: T.WebGLProgramParametersWithUniforms,
      ) => {
        shader.vertexShader =
          'varying vec3 carPos;\n' +
          shader.vertexShader.replace(
            '#include <project_vertex>',
            '#include <project_vertex>\n carPos=(modelMatrix*vec4(transformed,1.)).xyz;',
          )
        shader.fragmentShader =
          'varying vec3 carPos;\n' +
          shader.fragmentShader.replace(
            '#include <map_fragment>',
            `
        #include <map_fragment>
        vec3 eye=normalize(cameraPosition-carPos);
        #if ${front ? 1 : 0}
          float sky=sin(eye.y*10.+carPos.y*2.7+eye.x*2.);
          float veil=smoothstep(.89,.96,sky)*.048;
          float edgeLight=pow(1.-abs(eye.z),3.);
          diffuseColor.rgb=diffuseColor.rgb*.76+vec3(.83,.92,1.)*(veil+.067*edgeLight);
        #else
        float fresnel=pow(1.-abs(eye.x),3.);
        float bands=.5+.5*cos((carPos.z-eye.z*3.7)*5.546);
        float shine=pow(bands,5.)*(.5+.5*sin(7.*eye.y));
        float station=1./(1.+pow(abs(mod(carPos.z+eye.z*1.5,6.8)-3.4)*.68,2.));
        float edge=1.-smoothstep(.04,.53,abs(carPos.y-.23+.22*eye.y));
        diffuseColor.rgb=diffuseColor.rgb*(.65+.16*bands+.21*station)+vec3(1.,.9,.76)*(.071*fresnel+.078*shine);
        diffuseColor.rgb+=vec3(.007,.122,.214)*edge*(.38+fresnel*.61);
        diffuseColor.rgb+=vec3(.17,.106,.067)*station*smoothstep(.6,2.8,carPos.y);
        float roof=sin(eye.y*9.+carPos.y*2.1+eye.x*1.74);
        float glint=smoothstep(.87,1.,roof)*(.02+.14*bands);
        diffuseColor.rgb+=vec3(1.,.94,.86)*glint;
        diffuseColor.rgb*=.73+.27*smoothstep(-28.,-21.,carPos.z);
        #endif

        `,
          )
      }
    }
    if (m instanceof T.Mesh && m.material.map === tint) {
      m.material.transparent = true
      m.material.opacity = 0.46
      m.material.depthWrite = false
    }
  })
}
