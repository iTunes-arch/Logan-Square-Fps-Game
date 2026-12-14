import * as T from 'three'
import { Fabrication } from './metal'
import { box, panel, shade, half, white, label } from './art'

const nickel = 0xbab9b3,
  graphite = 0x25282b
export function balusters(s: T.Group) {
  const rail = new Fabrication(),
    glass = new Fabrication(true)
  for (const k of [-1, 1]) {
    // Continuous hand returns and clear laminated side panels.
    const x = k * 2.2
    rail.pipe(
      0x893b23,
      [
        [x, 0.49, 0],
        [x, 0.49, -0.27],
        [x, 0.57, -0.43],
        [x, 0.81, -0.456],
        [x, 1.01, -0.36],
        [x, 1.078, -0.21],
        [x, 1.09, 0],
        [x, 1.22, 0.26],
        [x, 4.99, 7.8],
        [x, 5.09, 8.04],
        [x, 5.09, 8.32],
        [x, 4.97, 8.47],
        [x, 4.65, 8.46],
        [x, 4.55, 8.28],
        [x, 4.55, 8],
      ],
      0.046,
      0.65,
      58,
      14,
    )
    for (let j = 0; j <= 8; j++) {
      rail.disc(nickel, x, 0.5 * j + 0.58, j, 0.032, 0.983, 0.93, 0)
      if (j !== 8)
        glass.add(
          new T.PlaneGeometry(1.074, 0.745).rotateY(half).rotateX(-0.463648),
          0x65939e,
          0.73,
          x,
          0.807 + j * 0.5,
          j + 0.5,
        )
    }
    for (const u of [2.42, 3.94]) {
      const a = u * k
      rail.round(nickel, a, 2.21, 4, 0.182, 0.48, 9.02, 0.056, 0.98, -0.463648)
      rail.round(0x5e5b53, a, 2.978, 4, 0.11, 0.09, 9.02, 0.038, 1, -0.463648)
      for (let j = 0; j < 6; j++) {
        const z = ((j + 0.5) * 8) / 6
        glass.add(
          new T.PlaneGeometry(1.466, 0.569).rotateY(half).rotateX(-0.463648),
          0x5990a0,
          0.85,
          a,
          0.676 + z * 0.5,
          z,
        )
      }
      rail.pipe(
        0x111722,
        [
          [a, 0.22, 0.12],
          [a, 0.22, -0.26],
          [a, 0.31, -0.54],
          [a, 0.55, -0.652],
          [a, 0.79, -0.618],
          [a, 1, -0.45],
          [a, 1.055, -0.27],
          [a, 1.064, 0],
          [a, 1.214, 0.31],
          [a, 4.92, 7.72],
          [a, 5.068, 8.05],
          [a, 5.065, 8.38],
          [a, 4.99, 8.54],
          [a, 4.775, 8.67],
          [a, 4.52, 8.65],
          [a, 4.29, 8.47],
          [a, 4.234, 8],
        ],
        0.069,
        0.26,
        64,
        12,
      )
      for (const end of [0, 8]) {
        const z = end + (end ? 0.24 : -0.24),
          y = end * 0.5 + 0.635
        rail.add(
          new T.CylinderGeometry(0.386, 0.386, 0.094, 32).rotateZ(half),
          0x888984,
          0.71,
          a,
          y,
          z,
        )
        rail.round(0x787a76, a, y - 0.486, z, 0.23, 0.37, 0.72, 0.085, 0.74)
      }
    }
    for (let i = 0; i < 36; i++) {
      const z = 1 + i * 0.2
      rail.disc(nickel, 4.05 * k, 4.44, z, 0.016, 0.97, 0.78, 0)
    }
    for (const y of [4.08, 4.94])
      rail.pipe(
        nickel,
        [
          [4.05 * k, y, 8],
          [4.05 * k, y, 1.33],
          [4.08 * k, y, 1.1],
          [4.25 * k, y, 1],
          [6.62 * k, y, 1],
        ],
        0.033,
        0.97,
        19,
      )
    for (let i = 0; i < 13; i++)
      rail.disc(nickel, (4.22 + i * 0.2) * k, 4.47, 1, 0.015, 0.94, 0.88, 0)
  }
  glass.finish(s)
  rail.finish(s)
}
export function benches(s: T.Group, x: number, z: number) {
  const f = new Fabrication(),
    k = Math.sign(x || 1)
  // The bucket is a continuously rolled profile, cupped across each seat.
  for (let j = -1; j <= 1; j++) {
    const p = z + j * 0.818
    const g = new T.PlaneGeometry(1, 1, 12, 20)
    const v = g.getAttribute('position')
    const section = new T.CatmullRomCurve3(
      [
        [-0.344, 0.401],
        [-0.346, 0.512],
        [-0.25, 0.54],
        [0.049, 0.49],
        [0.189, 0.517],
        [0.22, 0.605],
        [0.188, 0.771],
        [0.24, 1.01],
        [0.277, 1.065],
        [0.32, 1.036],
      ].map(([a, b]) => new T.Vector3(a, b, 0)),
    )
    for (let i = 0; i < v.count; i++) {
      const a = v.getX(i) * 2,
        t = v.getY(i) + 0.5,
        q = section.getPointAt(t)
      const lip = 0.066 * Math.pow(a, 4)
      v.setXYZ(
        i,
        k * (q.x - lip * t),
        q.y + lip * (1 - t),
        a * (0.376 - 0.04 * t - 0.05 * Math.pow(2 * t - 1, 6)),
      )
    }
    g.computeVertexNormals()
    f.add(g, 0x175578, 0.48, x, 0, p)
    for (const sign of [-1, 1]) {
      const pts = []
      for (let n = 0; n <= 20; n++) {
        const i = n * 13 + (sign > 0 ? 12 : 0)
        pts.push([v.getX(i), v.getY(i), v.getZ(i)])
      }
      f.pipe(0x153449, pts, 0.013, 0.33, 20, 6)
    }
  }
  f.round(0x4f5456, x, 0.381, z, 0.43, 0.107, 2.41, 0.044)
  for (const a of [-1, 1]) {
    const p = z + 1.203 * a
    f.pipe(
      nickel,
      [
        [x - k * 0.174, 0.36, p],
        [x - k * 0.25, 0.6, p],
        [x - k * 0.225, 0.738, p],
        [x - k * 0.09, 0.762, p],
        [x + k * 0.18, 0.767, p],
        [x + k * 0.215, 0.72, p],
        [x + k * 0.174, 0.364, p],
      ],
      0.025,
    )
    f.round(0x676563, x, 0.205, z + 0.84 * a, 0.37, 0.36, 0.18, 0.078)
    f.round(graphite, x, 0.038, z + 0.84 * a, 0.525, 0.076, 0.33, 0.036)
    panel(s, shade, x, 0.019, z + 0.84 * a, 1.4, 1.05, 0, -half)
  }
  f.finish(s)
}
const display = label(
  'Blue Line   /   In service',
  '#07222d',
  '#abf5e5',
  384,
  74,
)
export function concourse(s: T.Group) {
  const f = new Fabrication(),
    panes = new Fabrication(true)
  for (let j = -3; j <= 3; j++) {
    const x = j * 1.41,
      z = 15.55
    f.round(0x333536, x, 4.056, z, 0.433, 0.114, 1.53, 0.055)
    f.round(nickel, x, 4.554, z, 0.375, 1.006, 1.473, 0.148, 0.98, 0, 4)
    f.round(graphite, x, 5.023, z, 0.399, 0.136, 1.513, 0.066, 0.38)
    f.round(0xb6b5ad, x, 5.095, z, 0.36, 0.034, 1.417, 0.017)
    f.round(0x151c22, x, 5.141, 15.156, 0.254, 0.061, 0.26, 0.026, 0.21, -0.275)
    for (const side of [-1, 1]) {
      const p = z + side * 0.737
      f.disc(graphite, x, 4.88, p, 0.119, 0.079, 0.36)
      f.disc(0x090e12, x, 4.88, p + side * 0.044, 0.095, 0.034, 0.08)
      for (let n = 0; n < 6; n++)
        box(s, graphite, x, 4.243 + n * 0.033, p, 0.149, 0.012, 0.008)
      for (const h of [4.172, 4.551, 4.69])
        f.disc(0x64656a, x + 0.048 * side, h, p, 0.011, 0.013, 1)
    }
  }
  for (const k of [-1, 1]) {
    const x = 5.68 * k,
      z = 15.55
    f.round(0x868683, x, 4.545, z, 1.713, 1.107, 2.384, 0.186, 0.9)
    f.round(graphite, x, 5.088, z, 1.79, 0.111, 2.478, 0.055)
    f.round(0xb8b5aa, x, 5.136, 14.377, 1.77, 0.047, 0.49, 0.023)
    f.round(0x393e44, x, 6.536, z, 1.83, 0.302, 2.534, 0.147)
    f.round(nickel, x, 6.709, z, 1.879, 0.114, 2.543, 0.055)
    for (const d of [-1, 1]) {
      panes.add(
        new T.PlaneGeometry(1.556, 1.26),
        0x64a0b6,
        1,
        x,
        5.782,
        z + d * 1.136,
      )
      panes.add(
        new T.PlaneGeometry(2.29, 1.26).rotateY(half),
        0x64a0b6,
        1,
        x + d * 0.785,
        5.782,
        z,
      )
      for (const q of [-1, 1])
        f.disc(nickel, x + d * 0.78, 5.786, z + q * 1.133, 0.039, 1.31, 1, 0)
      box(s, nickel, x + d * 0.778, 5.78, z, 0.037, 1.275, 0.031)
      box(s, nickel, x + 0.409 * d, 5.78, z - 1.14, 0.024, 1.275, 0.037)
    }
    box(s, white, x, 6.364, z, 1.366, 0.051, 1.889)
    f.round(0x243239, x, 5.514, z + 0.44, 0.59, 0.82, 0.17, 0.082, 0.18, -0.139)
    f.disc(0x272e32, x, 5.355, z - 0.536, 0.036, 0.39, 0.43, 0)
    f.round(0x20252a, x, 5.555, z - 0.536, 0.664, 0.399, 0.072, 0.035, 0.22)
    panel(s, display, x, 5.617, z - 0.576, 0.606, 0.11, Math.PI)
    box(s, 0x588990, x, 5.44, z - 0.576, 0.572, 0.154, 0.013)
    for (let j = 0; j < 5; j++)
      box(
        s,
        0x4c5759,
        x + 0.488 * k,
        5.18 + 0.017 * j,
        z - 0.605,
        0.195,
        0.019,
        0.353,
      )
    for (let j = 0; j < 7; j++)
      box(s, 0xc4c3ba, x, 4.263 + j * 0.092, 14.349, 1.372, 0.015, 0.024)
  }
  f.finish(s)
  panes.finish(s)
}
