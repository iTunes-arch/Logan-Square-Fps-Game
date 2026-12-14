// Original control meshes for the offline Blender character build.
import * as T from 'three'
const G = () => new T.Group()
const cloth = new T.MeshBasicMaterial()
type Ring = [number, number, number, number?, number?, number?] // height, half-width, depth, forward offset, side offset, occlusion
type UV = (x: number, y: number, z: number) => [number, number]
const clothUV: UV = (x, y) => [0.988 + x * 0.005, 0.028 + y * 0.012]
const handUV: UV = (x, t) => [0.943 + 0.035 * x, 0.015 + 0.043 * t]
const denim: UV = (x, t) => [0.56 + 0.048 * x, 0.26 + 0.206 * t]
const boots: UV = (x, t) => [0.83 + 0.065 * x, 0.042 + t * 0.146]
const calf: UV = (x, t) => [0.8125 + 0.05 * x, 0.26 + 0.227 * t]

const cell = (
  index: number,
  type: number,
  u: number,
  v: number,
): [number, number] => [
  ((type === 1 ? 2 : 0) + (index % 2) + u) / 4,
  1 - ((type === 2 ? 2 : 0) + Math.floor(index / 2) + v) / 4,
]
// Each section is a closed loop. Preserve creases with paired rings at
// shoe soles, hems and elbows. The front of a character is local +Z.
class Sculpt {
  pos: number[] = []
  uv: number[] = []
  colors: number[] = []
  tri: number[] = []
  section(
    rows: Ring[],
    color: number,
    paint: UV = clothUV,
    segments = 12,
    face = false,
  ) {
    const base = this.pos.length / 3,
      col = new T.Color(color),
      height = rows.at(-1)![0] - rows[0][0]
    rows.forEach(([y, w, d, front = 0, side = 0, ao = 1], i) => {
      for (let j = 0; j < segments; j++) {
        const angle = (2 * Math.PI * j) / segments,
          x = Math.sin(angle),
          z = Math.cos(angle),
          t = (y - rows[0][0]) / height
        let relief = 0
        if (face && z > 0) {
          const bump = (a: number, b: number, w: number, h: number) =>
            Math.exp(-(((Math.abs(x) - a) / w) ** 2 + ((t - b) / h) ** 2))
          relief =
            0.028 * bump(0, 0.456, 0.213, 0.081) +
            0.017 * bump(0, 0.547, 0.165, 0.148) -
            0.012 * bump(0.42, 0.62, 0.21, 0.05) +
            0.012 * bump(0.41, 0.69, 0.32, 0.056) +
            0.013 * bump(0.49, 0.515, 0.29, 0.063) +
            0.015 * bump(0, 0.272, 0.51, 0.12) -
            0.012 * bump(0, 0.261, 0.32, 0.062)
        }
        this.pos.push(side + x * w, y, front + z * d + relief)
        this.uv.push(...paint(x, t, z))
        const light = ao * (face ? 1 - 0.32 * Math.max(0, -z) : 1)
        this.colors.push(col.r * light, col.g * light, col.b * light)
        if (i > 0) {
          const a = base + (i - 1) * segments + j,
            b = base + (i - 1) * segments + ((j + 1) % segments)
          this.tri.push(a, b, a + segments, b, b + segments, a + segments)
        }
      }
    })
  }
  finish() {
    const geo = new T.BufferGeometry()
    for (const [key, values, n] of [
      ['position', this.pos, 3],
      ['color', this.colors, 3],
      ['uv', this.uv, 2],
    ] as const)
      geo.setAttribute(key, new T.Float32BufferAttribute(values, n))
    geo.setIndex(this.tri)
    geo.computeVertexNormals()
    return new T.Mesh(geo, cloth)
  }
}
function head(style: number, enemy: boolean) {
  const h = new Sculpt()
  const faceUV: UV = (x, t, z) => {
    // Match the skull silhouette to the photographed face, reserving the
    // temple region for the back seam and compressing the UVs under the chin.
    const span = enemy ? 0.324 : 0.415
    const outline = Math.min(
      1,
      0.38 + t * 2.65,
      1.05 - Math.max(0, t - 0.78) * 1.38,
    )
    const edge = 0.5 + x * span * outline
    const u =
      z >= 0
        ? edge
        : Math.abs(x) > 0.82
          ? 0.5 + Math.sign(x) * span * outline
          : 0.5 + 0.225 * Math.sign(x) * Math.abs(x)

    const v =
      z < 0
        ? Math.min(0.93, (1 - t) * (0.98 + 0.82 * z))
        : Math.max(
            0.024,
            Math.min(0.972, 1 - t + (enemy ? 0 : style === 1 ? 0.002 : -0.031)),
          )
    return cell(style, enemy ? 0 : 1, u, v)
  }
  h.section(
    [
      [0, 0.016, 0.022, 0.064, 0, 0.48],
      [0.009, 0.042, 0.046, 0.052, 0, 0.79],
      [0.03, 0.06, 0.063, 0.044],
      [0.056, 0.071, 0.081, 0.023],
      [0.073, 0.076, 0.088, 0.012],
      [0.088, 0.081, 0.092, 0.011],
      [0.108, 0.087, 0.098, 0.004],
      [0.124, 0.092, 0.104, 0],
      [0.137, 0.093, 0.106, 0],
      [0.153, 0.092, 0.109, 0],
      [0.165, 0.091, 0.112, 0.001],
      [0.179, 0.092, 0.113, 0.001],
      [0.193, 0.094, 0.112],
      [0.208, 0.095, 0.111, -0.003],
      [0.221, 0.093, 0.108, -0.004],
      [0.236, 0.089, 0.101, -0.005],
      [0.251, 0.081, 0.091, -0.005],
      [0.265, 0.066, 0.078, -0.004],
      [0.276, 0.042, 0.052, -0.005],
      [0.282, 0.002, 0.003, -0.006],
    ],
    0xffffff,
    faceUV,
    32,
    true,
  )
  for (const k of [-1, 1]) {
    h.section(
      [
        [0.094, 0.002, 0.003, 0, k * 0.089],
        [0.11, 0.012, 0.014, 0, k * 0.093],
        [0.152, 0.014, 0.018, -0.006, k * 0.096],
        [0.166, 0.003, 0.005, -0.007, k * 0.094],
      ],
      0xd5c5b2,
      (_, t) => cell(style, enemy ? 0 : 1, 0.76, 0.42 + 0.13 * t),
      8,
    )
  }
  if (enemy) {
    // Bright amber points are authored into the eye material so they shrink
    // naturally with distance instead of floating above the face.
    for (const sign of [-1, 1]) {
      const dx = sign * 0.041
      h.section(
        [
          [0.168, 0.003, 0.003, 0.094, dx],
          [0.173, 0.006, 0.006, 0.094, dx],
          [0.178, 0.003, 0.003, 0.094, dx],
        ],
        0xffffff,
        () => [0.988, 0.031],
        8,
      )
    }
    for (let i = h.colors.length - 144; i < h.colors.length; i += 3) {
      h.colors[i] = 7
      h.colors[i + 1] = 0.68
      h.colors[i + 2] = 0.035
    }
  }
  if (!enemy) {
    h.section(
      [
        [0.164, 0.095, 0.065, -0.051],
        [0.203, 0.102, 0.09, -0.035],
        [0.241, 0.096, 0.109, -0.005],
        [0.272, 0.075, 0.081, -0.004],
        [0.291, 0.022, 0.039, -0.006],
        [0.292, 0, 0],
      ],
      0x41342d,
      clothUV,
      20,
    )
    if (style === 1)
      h.section(
        [
          [0.117, 0.015, 0.026, -0.115],
          [0.15, 0.066, 0.069, -0.122],
          [0.211, 0.056, 0.064, -0.124],
          [0.24, 0.01, 0.014, -0.115],
        ],
        0x241d1c,
      )
  }
  if (enemy && style === 1) {
    // Ribbed knit cap and turned hem.
    h.section(
      [
        [0.192, 0.091, 0.105, -0.012],
        [0.202, 0.105, 0.112, -0.014],
        [0.238, 0.101, 0.113, -0.014],
        [0.269, 0.086, 0.097, -0.02],
        [0.303, 0.037, 0.049, -0.04],
        [0.311, 0.004, 0.008, -0.042],
      ],
      0x635960,
      denim,
      30,
    )
    h.section(
      [
        [0.194, 0.103, 0.112, -0.013],
        [0.198, 0.109, 0.119, -0.013],
        [0.228, 0.108, 0.119, -0.013],
        [0.233, 0.102, 0.111, -0.013],
      ],
      0x9c9192,
      denim,
      32,
    )
  }
  if (enemy && style === 3) {
    // Faded canvas baseball cap with a curved peak and top button.
    h.section(
      [
        [0.198, 0.093, 0.112, -0.012],
        [0.204, 0.103, 0.124, -0.008],
        [0.22, 0.104, 0.121, -0.007],
        [0.266, 0.089, 0.094, -0.011],
        [0.293, 0.041, 0.045, -0.009],
        [0.297, 0.006, 0.007],
      ],
      0x996844,
      denim,
      30,
    )
    h.section(
      [
        [0.192, 0.085, 0.079, 0.105],
        [0.197, 0.097, 0.093, 0.105],
        [0.202, 0.098, 0.095, 0.105],
        [0.207, 0.087, 0.079, 0.097],
      ],
      0x3d332e,
      clothUV,
      24,
    )
    h.section(
      [
        [0.295, 0.012, 0.012],
        [0.302, 0.01, 0.01],
        [0.305, 0.003, 0.003],
      ],
      0x473429,
      clothUV,
      12,
    )
  }
  if ((enemy && style === 2) || !enemy) {
    const shade = enemy ? 0x302522 : [0x291d15, 0x211916, 0x29201c][style]
    const tufts = style === 1 ? 24 : 16
    for (let i = 0; i < tufts; i++) {
      const a = (i * 6.283) / tufts,
        x = 0.084 * Math.sin(a),
        z = 0.086 * Math.cos(a) - 0.012
      const edge = 0.151 + 0.081 * Math.cos(a) + 0.009 * Math.sin(i * 3.1)
      h.section(
        [
          [edge, 0.006, 0.007, z, x],
          [edge + 0.029, 0.018, 0.02, z, x],
          [0.236, 0.023, 0.022, z * 0.92, x * 0.92],
          [0.276 + 0.009 * Math.sin(i * 11), 0.028, 0.029, z * 0.54, x * 0.62],
          [0.297 + 0.008 * Math.sin(i * 8), 0.004, 0.004, z * 0.18, x * 0.26],
        ],
        shade,
        clothUV,
        7,
      )
    }
  }
  const m = h.finish()
  m.geometry.userData.face = true
  return m
}
function body(style: number, enemy: boolean) {
  const s = new Sculpt(),
    chest = enemy ? style : [1, 2, 3][style]
  const skin = enemy
    ? [0x967965, 0x725140, 0xa88c79, 0x91715a][style]
    : [0xd5937b, 0x885438, 0xba8165][style]
  const coat: UV = (x, t, z) =>
    cell(
      chest,
      2,
      z >= 0 ? 0.5 + 0.47 * x : 0.13 + 0.085 * x,
      0.983 - 0.966 * t,
    )
  s.section(
    [
      [-0.095, 0.093, 0.082, 0, 0, 0.53],
      [-0.073, 0.185, 0.129, 0, 0, 0.62],
      [-0.025, 0.208, 0.145],
      [0.054, 0.195, 0.141],
      [0.103, 0.16, 0.117],
    ],
    0xeaf3ff,
    (x, t) => [0.625 + x * 0.113, 0.427 + 0.065 * t],
  )
  s.section(
    [
      [0.012, 0.184, 0.127],
      [0.022, 0.195, 0.143],
      [0.057, 0.194, 0.143],
      [0.065, 0.18, 0.128],
    ],
    0x322c28,
  )
  s.section(
    [
      [0.043, 0.159, 0.117, 0, 0, 0.44],
      [0.048, 0.209, 0.157, 0, 0, 0.61],
      [0.065, 0.212, 0.152],
      [0.083, 0.205, 0.141],
      [0.098, 0.193, 0.139, 0.01, 0, 0.65],
      [0.128, 0.207, 0.146],
      [0.155, 0.186, 0.143, 0.003, 0, 0.7],
      [0.234, 0.197, 0.142],
      [0.35, 0.232, 0.16, 0.01],
      [0.433, 0.239, 0.153, 0.01],
      [0.481, 0.251, 0.141, 0, 0, 0.91],
      [0.51, 0.236, 0.121, 0, 0, 0.85],
      [0.55, 0.12, 0.104, 0, 0, 0.72],
      [0.57, 0.075, 0.07, 0, 0, 0.44],
    ],
    0xffffff,
    coat,
    24,
  )
  s.section(
    [
      [0.495, 0.092, 0.079, 0, 0, 0.6],
      [0.55, 0.067, 0.071, 0.015],
      [0.609, 0.061, 0.051, 0.036, 0, 0.51],
      [0.677, 0.041, 0.042, 0.042, 0, 0.23],
    ],
    skin,
  )
  // Raise the collars off the painted cloth. The same torso batch carries
  // a commuter bag, canvas straps and the folds of a loose hood.
  const fabricColor = [0x733d37, 0x8191ab, 0x747158, 0xbb7641][chest]
  for (const k of [-1, 1]) {
    s.section(
      [
        [0.431, 0.006, 0.007, 0.15, k * 0.063],
        [0.481, 0.036, 0.019, 0.135, k * 0.083],
        [0.526, 0.047, 0.038, 0.096, k * 0.097],
        [0.565, 0.043, 0.055, 0.043, k * 0.086],
        [0.59, 0.026, 0.042, 0.021, k * 0.082],
      ],
      fabricColor,
      denim,
      10,
    )
  }
  if (chest === 1 || (!enemy && style === 2)) {
    s.section(
      [
        [0.138, 0.111, 0.037, -0.157],
        [0.159, 0.179, 0.086, -0.17],
        [0.205, 0.184, 0.099, -0.174],
        [0.38, 0.166, 0.111, -0.164],
        [0.454, 0.148, 0.093, -0.155],
        [0.486, 0.114, 0.067, -0.151],
        [0.489, 0.016, 0.023, -0.15],
      ],
      0x6e6359,
      calf,
      18,
    )
    for (const k of [-1, 1]) {
      const dx = k * 0.134
      s.section(
        [
          [0.156, 0.021, 0.018, 0.091, k * 0.163],
          [0.23, 0.024, 0.016, 0.123, k * 0.146],
          [0.36, 0.027, 0.019, 0.149, dx],
          [0.462, 0.028, 0.021, 0.142, dx],
          [0.512, 0.029, 0.029, 0.107, dx],
          [0.547, 0.032, 0.07, 0.018, dx],
          [0.532, 0.033, 0.052, -0.088, dx],
        ],
        0x5b4d45,
        clothUV,
        10,
      )
      s.section(
        [
          [0.303, 0.03, 0.022, 0.142, dx],
          [0.307, 0.033, 0.026, 0.142, dx],
          [0.34, 0.033, 0.027, 0.142, dx],
          [0.345, 0.023, 0.015, 0.142, dx],
        ],
        0x303237,
        clothUV,
        8,
      )
    }
  } else if (chest === 2) {
    s.section(
      [
        [0.327, 0.04, 0.015, -0.149],
        [0.383, 0.144, 0.056, -0.136],
        [0.461, 0.201, 0.081, -0.106],
        [0.524, 0.194, 0.097, -0.093],
        [0.575, 0.118, 0.071, -0.069],
        [0.588, 0.04, 0.013, -0.044],
      ],
      0x676957,
      denim,
      18,
    )
  }
  if (chest === 3) {
    for (const k of [-1, 1])
      s.section(
        [
          [0.211, 0.027, 0.013, 0.137, k * 0.103],
          [0.331, 0.027, 0.017, 0.145, k * 0.108],
          [0.453, 0.027, 0.015, 0.151, k * 0.118],
          [0.519, 0.025, 0.017, 0.096, k * 0.119],
        ],
        0xbcb8a4,
        clothUV,
        8,
      )
  }
  const torso = G()
  torso.add(s.finish())
  const skull = head(style, enemy)
  skull.position.set(0, 0.57, 0.068)
  torso.add(skull)
  const root = G()
  root.add(torso)
  torso.position.y = 0.889
  for (const k of [-1, 1]) {
    const leg = G()
    root.add(leg)
    leg.position.set(k * 0.102, 0.885, 0)
    const pants = 0xf2f7ff
    const thigh = new Sculpt()
    thigh.section(
      [
        [-0.433, 0.059, 0.064],
        [-0.397, 0.079, 0.081, 0.017],
        [-0.358, 0.073, 0.075, 0.011, 0, 0.59],
        [-0.342, 0.084, 0.08, 0.014],
        [-0.321, 0.08, 0.075, 0.013, 0, 0.63],
        [-0.28, 0.089, 0.096, 0.011],
        [-0.129, 0.099, 0.113],
        [0.009, 0.104, 0.115, -0.01, 0, 0.72],
        [0.044, 0.078, 0.08],
      ],
      pants,
      denim,
    )
    leg.add(thigh.finish())
    const shin = new Sculpt()
    shin.section(
      [
        [-0.404, 0.051, 0.061],
        [-0.384, 0.082, 0.081],
        [-0.349, 0.069, 0.061, 0, 0, 0.49],
        [-0.317, 0.078, 0.078, -0.01],
        [-0.292, 0.064, 0.067, -0.009, 0, 0.63],
        [-0.178, 0.079, 0.086, -0.023],
        [-0.11, 0.078, 0.083, -0.02],
        [-0.075, 0.074, 0.071, -0.01, 0, 0.64],
        [-0.053, 0.085, 0.084],
        [0.014, 0.078, 0.082, 0.01],
        [0.049, 0.065, 0.055],
      ],
      pants,
      calf,
    )
    shin.section(
      [
        [-0.476, 0.061, 0.138, 0.055],
        [-0.445, 0.069, 0.15, 0.059],
        [-0.434, 0.066, 0.148, 0.058, 0, 0.57],
        [-0.401, 0.067, 0.137, 0.055],
        [-0.376, 0.062, 0.085, 0.002],
        [-0.32, 0.063, 0.076],
      ],
      0xe8e8e8,
      boots,
    )
    shin.section(
      [
        [-0.48, 0.06, 0.14, 0.056],
        [-0.47, 0.069, 0.15, 0.06],
        [-0.453, 0.068, 0.151, 0.059],
      ],
      0x555558,
    )
    const knee = shin.finish()
    leg.add(knee)
    knee.position.set(0, -0.405, 0.014)
    const arm = G()
    root.add(arm)
    arm.position.set(k * 0.235, 1.342, 0.017)
    const sleeve: UV = (x, t) =>
      cell(chest, 2, 0.137 + 0.117 * x, 0.92 - 0.78 * t)
    const bicep = new Sculpt()
    bicep.section(
      [
        [-0.317, 0.057, 0.064],
        [-0.294, 0.076, 0.085],
        [-0.253, 0.068, 0.064, 0, 0, 0.51],
        [-0.221, 0.076, 0.074],
        [-0.162, 0.079, 0.078],
        [-0.099, 0.092, 0.087],
        [0, 0.097, 0.101],
        [0.044, 0.078, 0.081],
        [0.063, 0.05, 0.063],
        [0.069, 0.011, 0.013],
      ],
      0xffffff,
      sleeve,
    )
    arm.add(bicep.finish())
    const lower = new Sculpt()
    lower.section(
      [
        [-0.259, 0.048, 0.049],
        [-0.248, 0.055, 0.054],
        [-0.22, 0.045, 0.041, 0, 0, 0.63],
        [-0.206, 0.056, 0.055],
        [-0.139, 0.059, 0.066],
        [-0.082, 0.072, 0.071],
        [-0.05, 0.069, 0.067, 0, 0, 0.66],
        [-0.025, 0.076, 0.075],
        [0.022, 0.07, 0.069],
        [0.041, 0.055, 0.058],
      ],
      0xdddfe9,
      sleeve,
    )
    lower.section(
      [
        [-0.357, 0.043, 0.021, 0.014],
        [-0.316, 0.048, 0.028, 0.009],
        [-0.269, 0.037, 0.03],
        [-0.22, 0.034, 0.032, 0, 0, 0.62],
      ],
      enemy ? 0xc5bdab : 0xf0cbab,
      handUV,
    )
    for (let j = -2; j < 2; j++) {
      const dx = (j + 0.5) * 0.021
      lower.section(
        [
          [
            -0.421 + Math.abs(dx) * 0.74,
            0.003,
            0.004,
            0.062 + dx * 0.21,
            dx * 1.34,
          ],
          [
            -0.415 + Math.abs(dx) * 0.6,
            0.008,
            0.009,
            0.052 + dx * 0.32,
            dx * 1.34,
            0.72,
          ],
          [-0.396, 0.01, 0.011, 0.028 + dx * 0.2, dx * 1.23, 0.85],
          [-0.374, 0.01, 0.013, 0.016, dx * 1.23],
          [-0.333, 0.012, 0.014, 0.011, dx],
        ],
        enemy ? 0xb1a297 : 0xf6ccad,
        handUV,
        7,
      )
    }
    lower.section(
      [
        [-0.36, 0.009, 0.013, 0.069, -k * 0.051],
        [-0.331, 0.013, 0.017, 0.045, -k * 0.049],
        [-0.296, 0.017, 0.016, 0.014, -k * 0.03],
      ],
      enemy ? 0xb1a297 : 0xf6ccad,
      handUV,
      8,
    )
    const elbow = lower.finish()
    elbow.position.y = -0.29
    arm.add(elbow)
  }
  return root
}
const parts: Record<string, unknown> = {}
for (let i = 0; i < 7; i++) {
  const model = body(i % 4, i < 4)
  for (let j = 0; j < 5; j++) {
    if (j === 3 || (j === 1 && i > 0)) continue
    for (let k = 0; k < 2; k++) {
      const g = (model.children[j].children[k] as T.Mesh).geometry
      parts['P' + i + j + k] = {
        tri: Array.from(g.index!.array),
        v: Array.from(g.attributes.position.array),
        uv: Array.from(g.attributes.uv.array),
        col: Array.from(g.attributes.color.array),
      }
    }
  }
}
process.stdout.write(JSON.stringify(parts))
