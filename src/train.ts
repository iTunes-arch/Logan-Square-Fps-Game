import * as T from 'three'
import {
  G,
  box,
  oval,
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
  mesh,
} from './art'
const cobalt = 0x0864de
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
const enamel = texture(512, 512, (c) => {
  grad(
    c,
    ['#459aff', '#0756cc', '#044699', '#0873d9', '#073893', '#042256'],
    true,
  )
  noise(c, 10)
})
const logo = texture(128, 128, (c) => {
  c.fillStyle = '#0076ce'
  c.fillRect(0, 0, 128, 128)
  c.fillStyle = 'white'
  c.font = 'bold 77px Arial'
  c.fillText('cta', 9, 88)
  c.fillStyle = '#e43841'
  c.fillRect(0, 105, 128, 12)
})
const dest = texture(384, 96, (c, w, h) => {
  c.fillStyle = '#011427'
  c.fillRect(0, 0, w, h)
  c.fillStyle = '#94eaff'
  c.font = 'bold 70px Arial'
  c.textAlign = 'center'
  c.fillText("O'HARE", 192, 74)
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
export const lamps: T.Sprite[] = []
export function buildTrain() {
  for (let n = 0; n < 4; n++) {
    const z = -7.32 - n * 14.84
    box(body, 0x1c2836, 0, 1.44, z, 2.55, 2.88, 14.6)
    box(body, 0x909fa7, 0, 2.98, z, 2.5, 0.23, 14.6)
    box(body, 0x121b27, 0, -0.19, z, 2.46, 0.41, 14.4)
    for (const a of [-1, 1]) {
      const dz = z + a * 3.9
      for (const q of [-1, 1]) {
        const wz = dz + q * 0.9
        rod(body, 0x35404c, [-1.32, -0.31, wz], [1.32, -0.31, wz], 0.32)
        rod(body, 0x161821, [-1.33, -0.31, wz], [1.33, -0.31, wz], 0.18)
      }
      box(body, 0xc5a875, -1.281, 1.28, dz, 0.018, 2.45, 1.32)
      panel(body, glass, -1.297, 1.62, dz, 1.25, 1.9, -half)
      box(body, 0xeafff5, -1.31, 2.52, dz, 0.025, 0.075, 1.25)
      for (let i = 0; i < 2; i++) {
        const d = doors[i],
          wz = dz + (i - 0.5) * 0.646
        box(d, silver, -1.343, 1.29, wz, 0.042, 2.59, 0.633)
        box(d, dark, -1.37, 1.82, wz, 0.02, 1.13, 0.47)
        panel(d, glass, -1.385, 1.82, wz, 0.403, 1.03, -half)
        box(d, 0x606874, -1.372, 0.19, wz, 0.01, 0.21, 0.57)
      }
    }
    for (const [pos, len, count] of [
      [-5.92, 2.67, 2],
      [0, 6.49, 4],
      [5.92, 2.67, 2],
    ]) {
      const cz = z + pos
      box(body, metal, -1.328, 1.45, cz, 0.117, 2.9, len)
      for (let j = 0; j < count; j++) {
        const wz = cz + len * ((j + 0.5) / count - 0.5)
        box(body, 0x222833, -1.395, 1.84, wz, 0.034, 1.05, len / count - 0.2)
        panel(body, glass, -1.415, 1.84, wz, len / count - 0.28, 0.96, -half)
        box(body, 0x91bcca, -1.422, 2.147, wz, 0.011, 0.022, len / count - 0.31)
      }
    }
    panel(body, id, -1.405, 2.61, z + 6.6, 0.51, 0.23, -half)
    panel(body, logo, -1.41, 0.69, z + 6.68, 0.47, 0.47, -half)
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
  box(body, cobalt, 0, 1.5, 0.01, 2.54, 2.92, 0.26)
  panel(body, enamel, 0, 1.5, 0.147, 2.54, 2.92)
  oval(body, cobalt, 0, 2.83, 0.02, 1.335, 0.32, 0.146)
  box(body, dark, 0, 0.02, 0.1, 2.57, 0.16, 0.32)
  box(body, 0x292e35, 0, -0.21, 0.26, 0.46, 0.22, 0.58)
  box(body, 0xefbb36, 0, -0.19, 0.56, 0.38, 0.059, 0.03)
  box(body, 0x041a40, 0, 1.38, 0.164, 0.73, 2.56, 0.04)
  box(body, cobalt, 0, 1.37, 0.19, 0.67, 2.49, 0.02)
  box(body, dark, 0, 1.88, 0.215, 0.556, 1.058, 0.02)
  panel(body, glass, 0, 1.88, 0.229, 0.481, 0.976)
  panel(body, dest, 0, 2.79, 0.194, 0.88, 0.232)
  halo(train, 0, 2.79, 0.27, 1.28, 0.52, 0x40caff, 0.55)
  panel(body, id, -0.87, 1.273, 0.23, 0.359, 0.15)
  for (const k of [-1, 1]) {
    const x = 0.858 * k
    rod(body, cobalt, [k * 1.24, 0.17, 0.028], [k * 1.24, 2.84, 0.028], 0.138)
    box(body, 0x05172b, x, 2.12, 0.173, 0.825, 1.44, 0.045)
    panel(body, glass, x, 2.088, 0.204, 0.727, 1.186)
    for (let j = 0; j < 4; j++)
      box(
        body,
        0x657181,
        x,
        2.173 + j * 0.155,
        0.208,
        0.687,
        0.015,
        0.007,
      ).rotation.z = k * 0.12
    rod(body, dark, [x - 0.24, 1.565, 0.224], [x + 0.253, 2.28, 0.224], 0.017)
    rod(body, 0x0d141b, [x - 0.26, 1.8, 0.23], [x + 0.27, 2.35, 0.23], 0.022)
    oval(body, 0x132238, x, 0.899, 0.18, 0.391, 0.252, 0.085)
    oval(body, 0xd2dce4, x, 0.899, 0.202, 0.375, 0.227, 0.084)
    for (const j of [-1, 1]) {
      const lx = x - j * k * 0.151
      oval(body, dark, lx, 0.9, 0.263, 0.161, 0.157, 0.043)
      oval(
        body,
        j === 1 ? 0xfffbee : 0x79312a,
        lx,
        0.9,
        0.29,
        0.118,
        0.118,
        0.044,
      )
      if (j === 1) {
        lamps.push(halo(train, lx, 0.9, 0.36, 2.96, 2.96, 0xffcf8f, 0.61))
        halo(train, lx, 0.9, 0.36, 1.55, 1.55, 0xffedd1, 1)
        halo(train, lx, 0.9, 0.36, 5.2, 0.19, 0xfef0d1, 0.77)
      }
      oval(
        body,
        j === 1 ? 0xff4c25 : dark,
        x + j * 0.134,
        2.775,
        0.208,
        0.067,
        0.058,
        0.023,
      )
    }
    for (let j = 0; j < 3; j++)
      rod(
        body,
        0x1a2130,
        [0, 0.36 + j * 0.27, 0.257],
        [k * 0.39, 0.65 + j * 0.27, 0.239],
        0.023,
      )
    rod(body, silver, [k * 0.326, 0.34, 0.242], [k * 0.326, 1.37, 0.242], 0.014)
  }
  bake(body)
  doors.forEach(bake)
}
