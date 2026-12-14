import canopyImage from './canopy.webp'
import posters from './posters.webp'
import { distress, concrete, timber, alloy, cladding, polish } from './finish'
import * as T from 'three'
import {
  G,
  box,
  rod,
  panel,
  half,
  blue,
  silver,
  dark,
  white,
  steel,
  glass,
  noise,
  rnd,
  texture,
  label,
  grad,
  bake,
  halo,
  shade,
  glow,
  batchHalos,
} from './art'
export const props: {
  group: T.Group
  hit: T.Box3
  hp: number
  max: number
  glass: boolean
}[] = []
export const walls: T.Box3[] = []
export const surface = (z: number) => Math.max(0, Math.min(4, z / 2))
const floor = texture(1024, 1024, (c, w, h) => {
  grad(
    c,
    [
      '#363941',
      '#72787a',
      '#978f82',
      '#a5a39c',
      '#a5a094',
      '#88867d',
      '#777778',
      '#363f4d',
    ],
    true,
  )
  for (let i = 0; i < 77000; i++) {
    c.fillStyle = rnd() < 0.5 ? '#10112440' : '#fff7eb49'
    c.fillRect(rnd() * w, rnd() * h, rnd() * 4, 2)
  }
  for (let i = 0; i < 1024; i += 256) {
    c.fillStyle = '#191d22aa'
    c.fillRect(0, i, w, 2)
    c.fillRect(i, 0, 2, h)
    c.fillStyle = '#def3ff88'
    c.fillRect(i + 2, 0, 1, h)
    c.fillRect(0, i + 2, w, 1)
  }
  for (let i = 0; i < 850; i++) {
    c.fillStyle = '#fff9de0b'
    c.fillRect(w * 0.5 + (rnd() - 0.5) * 240, rnd() * h, rnd() * 100, 3)
  }
  for (let j = 0; j < 2; j++) {
    const light = c.createRadialGradient(
      512,
      256 + j * 512,
      0,
      512,
      256 + j * 512,
      433,
    )
    light.addColorStop(0, '#fff8d95f')
    light.addColorStop(1, '#ffe4bc00')
    c.fillStyle = light
    c.fillRect(0, 0, w, h)
  }
  for (let i = 0; i < 1200; i++) {
    c.fillStyle = '#ffeecf1a'
    c.fillRect(w * 0.45 + (rnd() - 0.5) * 164, rnd() * h, rnd() * 135, 1)
  }
  noise(c, 37)
})
const edge = texture(128, 256, (c, w, h) => {
  grad(c, ['#004c95', '#0b9dee', '#118ce2', '#0360bb'], true)
  for (let i = 8; i < w; i += 16)
    for (let j = 8; j < h; j += 16) {
      c.fillStyle = '#003070'
      c.beginPath()
      c.arc(i, j + 1, 4, 0, 7)
      c.fill()
      c.fillStyle = '#7ad1ff'
      c.fillRect(i - 2, j - 3, 4, 2)
    }
  noise(c, 32)
})
const brick = texture(1024, 1024, (c, w, h) => {
  grad(c, [
    '#383f4d',
    '#7e8588',
    '#a4a6a2',
    '#aaa8a1',
    '#958e82',
    '#575653',
    '#242731',
    '#10141f',
  ])
  for (let y = 0; y < h; y += 14)
    for (let x = y % 28 ? -30 : 0; x < w; x += 44) {
      c.fillStyle = 'rgba(230,218,192,' + rnd() * 0.13 + ')'
      c.fillRect(x, y, 43, 13)
      c.fillStyle = '#1918204f'
      c.fillRect(x, y, 44, 1)
      c.fillRect(x, y, 1, 14)
    }
  for (let i = 0; i < 80; i++) {
    c.fillStyle = '#1f1b1608'
    c.fillRect(w * rnd(), 0, rnd() * 25, h * rnd())
  }
  const light = c.createRadialGradient(512, 435, 1, 512, 435, 450)
  light.addColorStop(0, '#fffef4bb')
  light.addColorStop(0.48, '#c1eeff40')
  light.addColorStop(1, '#9be6ff00')
  c.fillStyle = light
  c.fillRect(0, 0, w, h)
  noise(c, 21)
})
distress(floor, 0, 3, 0.62)
distress(brick, 1, 4, 0.59)
distress(steel, 3, 2, 0.34)
distress(edge, 2, 1, 0.26)
polish.map = floor
const sign = texture(1024, 144, (c, w, h) => {
  c.fillStyle = '#091522'
  c.fillRect(0, 0, w, h)
  c.fillStyle = '#0674c6'
  c.fillRect(0, 0, 248, h)
  c.fillRect(776, 0, 248, h)
  c.fillStyle = '#fff'
  c.font = 'bold 40px Arial'
  c.fillText('← Spaulding', 7, 87, 231)
  c.fillText('Kedzie  →', 800, 87)
  c.font = 'bold 75px Arial'
  c.fillText('Logan Square', 265, 96, 405)
  c.font = 'bold 30px Arial'
  c.fillText('3200W', 680, 68)
  c.fillText('2600N', 680, 100)
  noise(c, 10)
})
const route = texture(768, 246, (c, w, h) => {
  c.fillStyle = '#dadfdc'
  c.fillRect(0, 0, w, h)
  c.fillStyle = '#006bc6'
  c.fillRect(0, 0, w, 57)
  c.fillRect(28, 187, 696, 8)
  c.fillStyle = 'white'
  c.font = 'bold 35px Arial'
  c.fillText('cta Blue Line trains to O’Hare  ✈', 100, 42)
  ;[
    'O’Hare',
    'Rosemont',
    'Cumberland',
    'Harlem',
    'Jefferson Park',
    'Montrose',
    'Irving Park',
    'Addison',
    'Belmont',
    'Logan Square',
  ].forEach((s, i) => {
    c.save()
    c.translate(30 + 74 * i, 191)
    c.fillStyle = 'white'
    c.beginPath()
    c.arc(0, 0, 6, 0, 7)
    c.fill()
    c.rotate(-0.79)
    c.fillStyle = '#081427'
    c.font = 'bold 18px Arial'
    c.fillText(s, 9, 0)
    c.restore()
  })
})
const ads = [0, 1, 2].map(() =>
  texture(512, 768, (c) => grad(c, ['#ffffff', '#007acc'])),
)
const poster = ads[0]
const canopy = new T.TextureLoader().load(canopyImage)
canopy.colorSpace = T.SRGBColorSpace
const printed = new Image()
printed.src = posters
printed.onload = () => {
  const w = printed.width / 3
  ads.forEach((t, i) => {
    const c = (t.image as HTMLCanvasElement).getContext('2d')!
    c.drawImage(
      printed,
      w * i + 4,
      4,
      w - 8,
      printed.height - 8,
      0,
      0,
      512,
      768,
    )
    t.needsUpdate = true
  })
}
const granite = texture(256, 256, (c) => {
  grad(c, ['#b3afa5', '#bcb3ae', '#928889'])
  for (let i = 0; i < 16900; i++) {
    c.fillStyle = rnd() > 0.5 ? '#fff6' : '#1d1e2977'
    c.fillRect(rnd() * 256, rnd() * 256, 2, 2)
  }
  noise(c, 52)
})
const amber = texture(768, 114, () => {})
let lastBoard = ''

const flicker = new T.MeshBasicMaterial({
  map: texture(8, 8, (c) => grad(c, ['#fff', '#fff'])),
  color: 0xdeefff,
})
export function environmentTick(t: number, phase: string, round: number) {
  const pulse =
    Math.pow(Math.max(0, Math.sin(1.74 * t)), 21) *
    (0.5 + 0.5 * Math.sin(t * 21))
  flicker.color.setRGB(
    0.91 - 0.34 * pulse,
    0.98 - 0.35 * pulse,
    1 - 0.23 * pulse,
  )
  const msg =
    phase === 'defend' ? 'DOORS OPEN' : phase === 'clear' ? 'DEPARTING' : 'DUE'
  const content = round + msg
  if (lastBoard === content) return
  lastBoard = content
  const c = (amber.image as HTMLCanvasElement).getContext('2d')!
  c.fillStyle = '#110d0b'
  c.fillRect(0, 0, 768, 114)
  c.fillStyle = '#ffb039'
  c.shadowColor = '#ff7d00'
  c.shadowBlur = 9
  c.font = 'bold 53px monospace'
  c.fillText('1 Forest Park', 18, 53, 364)
  c.fillText(msg, 407, 53, 346)
  c.font = 'bold 39px monospace'
  c.fillText('2  O’Hare               9 min', 20, 101, 724)
  c.shadowBlur = 0
  c.fillStyle = '#1c0c0099'
  for (let x = 0; x < 768; x += 5) {
    c.fillRect(x, 0, 1, 114)
    c.fillRect(0, x, 768, 1)
  }
  amber.needsUpdate = true
}
const exit = label('↑  Exit   Kedzie Ave', '#0a1321', '#ffffff', 640, 112)
const name = label('Logan Square', '#091420')
const gates = label('Enter here for trains  ↓', '#142030')
const strip = label('Blue Line   •   O’Hare   ✈', '#0069c9', '#ffffff', 512, 70)
const step = texture(512, 64, (c) => {
  grad(c, ['#d2be7d', '#9f9a87', '#6b6b65', '#484b51', '#202732'])
  noise(c, 30)
})
distress(step, 0, 1, 0.46)
export function station(scene: T.Scene) {
  const s = G()
  scene.add(s)
  const spill = new T.MeshBasicMaterial({
    map: glow,
    transparent: true,
    blending: T.AdditiveBlending,
    color: 0xffc173,
    depthWrite: false,
    opacity: 0.29,
  })
  for (let i = 0; i < 5; i++) {
    const z = -2 - i * 5
    halo(s, 0, 5.43, z, 7.1, 3.3, i % 2 ? 0x90dcff : 0xffe2be, 0.52)
    panel(s, spill, 0, 0.011, z, 3.6, 6, 0, -half)
  }
  for (let i = 0; i < 3; i++) halo(s, 0, 6.89, 9 + 4 * i, 9, 3, 0xffdfba, 0.38)
  const stain = texture(256, 256, (c, w, h) => {
    for (let j = 0; j < 230; j++) {
      const scale = rnd(),
        theta = rnd() * 6.28
      c.fillStyle = j % 3 ? '#2e1210ad' : '#551b159f'
      c.beginPath()
      c.ellipse(
        w / 2 + Math.cos(theta) * scale * 119,
        h / 2 + Math.sin(theta) * scale * 111,
        rnd() * 11 * (1 - scale) + 0.5,
        rnd() * 19 * (1 - scale) + 0.6,
        0,
        0,
        7,
      )
      c.fill()
    }
  })
  const mess = new T.MeshBasicMaterial({
    map: stain,
    transparent: true,
    depthWrite: false,
  })
  for (const [x, z] of [
    [1.23, -2.9],
    [-1.4, -6],
    [0.08, -18.2],
    [2, -25],
    [2, 12],
  ]) {
    panel(s, mess, x, surface(z) + 0.017, z, 1.45, 2.45, 0, -half)
  }

  function obstacle(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    walls.push(
      new T.Box3().setFromCenterAndSize(
        new T.Vector3(x, y, z),
        new T.Vector3(w, h, d),
      ),
    )
  }
  function prop(x: number, y: number, z: number, kind: string) {
    const g = G()
    s.add(g)
    g.position.set(x, y, z)
    if (kind === 'ad') {
      box(g, dark, 0, 1.19, 0, 1.2, 1.72, 0.14)
      panel(g, x > 0 ? ads[1] : poster, 0, 1.19, 0.075, 1.12, 1.62)
      panel(g, ads[2], 0, 1.19, -0.075, 1.12, 1.6, Math.PI)
      for (const i of [-1, 1])
        box(g, silver, 0.51 * i, 0.22, 0, 0.07, 0.44, 0.13)
    } else if (kind === 'bin') {
      rod(g, 0x747d82, [0, 0, 0], [0, 1, 0], 0.33)
      for (let i = 0; i < 16; i++)
        box(
          g,
          0xe1e5e2,
          Math.cos(i * 0.393) * 0.33,
          0.45,
          Math.sin(i * 0.393) * 0.33,
          0.04,
          0.86,
          0.04,
        )
      for (const y of [0.09, 0.19, 0.72, 0.86])
        rod(g, 0xf6f4ea, [0, y, 0], [0, y + 0.03, 0], 0.355)
      rod(g, silver, [0, 0.9, 0], [0, 0.99, 0], 0.355)
      rod(g, dark, [0, 0.998, 0], [0, 1.01, 0], 0.265)
    } else if (kind === 'pane') {
      box(
        g,
        new T.MeshBasicMaterial({
          color: 0x7dcce4,
          transparent: true,
          opacity: 0.26,
          depthWrite: false,
        }),
        0,
        1.15,
        0,
        1.65,
        2.3,
        0.04,
      )
      box(g, 0x91b4c3, 0, 1.22, 0, 1.65, 0.045, 0.05)
    } else {
      for (let i = 0; i < 6; i++)
        box(g, timber, 0, 0.12 + 0.21 * i, 0, 1.6, 0.2, 0.12)
      for (const k of [-1, 1])
        box(g, alloy, 0.64 * k, 0.66, 0, 0.105, 1.32, 0.23)
    }
    if (kind === 'wood') {
      for (const k of [-1, 1]) {
        box(g, alloy, k * 0.64, 0.045, 0, 0.25, 0.075, 0.42)
        for (let j = 0; j < 6; j++)
          for (const side of [-1, 1])
            box(
              g,
              dark,
              k * 0.64,
              0.12 + 0.21 * j,
              side * 0.122,
              0.037,
              0.034,
              0.023,
            )
      }
    }
    bake(g)
    const hp = kind === 'pane' ? 1 : kind === 'bin' ? 3 : 2
    props.push({
      group: g,
      hit: new T.Box3().setFromObject(g),
      max: hp,
      hp,
      glass: kind === 'pane' || kind === 'ad',
    })
  }
  // Recessed light housings, pipe brackets, drain lines and panel joints.
  for (const k of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const z = -i * 6.8 - 3.4
      for (let j = 0; j < 3; j++) {
        const x = k * (2.54 + j * 0.116)
        rod(
          s,
          j === 1 ? dark : 0x8e99a6,
          [x, 5.61, 0 - i * 6.8],
          [x, 5.61, -6.8 - i * 6.8],
          0.043,
        )
        box(s, 0x364252, k * 2.6, 5.53, z + 2.26 * j - 2.26, 0.73, 0.056, 0.091)
      }
      for (let j = 0; j < 6; j++) {
        const p = z + j * 1.133 - 2.83
        box(s, 0x495966, 2.211 * k, 5.69, p, 0.16, 0.105, 1.118)
        box(s, 0x9eadb7, 2.13 * k, 5.636, p, 0.051, 0.02, 1.117)
        box(s, 0x394249, 2.595 * k, 5.614, p, 0.4, 0.055, 0.082)
      }
      box(s, dark, k * 6.55, 2.828, z, 0.084, 0.342, 2.17)
      box(s, 0x868e90, k * 6.46, 2.94, z, 0.14, 0.042, 2.09)
      box(s, 0x4b545b, k * 6.47, 2.712, z, 0.118, 0.036, 2.05)
      box(s, 0x091724, k * 6.591, 2.13, z, 0.085, 0.67, 4.61)
      box(s, 0x111720, k * 6.594, 1, z, 0.034, 1.35, 3.45)
      for (const y of [0.12, -0.06, -0.37]) {
        rod(s, 0x263540, [k * 6.44, y, z - 3.4], [k * 6.44, y, z + 3.4], 0.044)
      }
      rod(
        s,
        0x454b52,
        [k * 6.55, -0.6, z + 3.31],
        [k * 6.55, 5.89, z + 3.31],
        0.086,
      )
      for (let j = 0; j < 6; j++)
        box(s, dark, k * 6.53, j - 0.25, z + 3.31, 0.23, 0.058, 0.223)
    }
    for (let j = 0; j < 50; j++) {
      const z = -j * 0.63
      for (const dx of [-0.73, 0.73])
        box(s, 0x141a20, 4.95 * k + dx, -0.756, z, 0.33, 0.081, 0.217)
    }
  }
  for (let i = -1; i < 12; i++) {
    const z = -i * 6.8 - 3.4
    panel(s, polish, 0, 0, z, 6.8, 6.8, 0, -half)
    for (const k of [-1, 1]) {
      for (let j = 0; j < 5; j++)
        panel(
          s,
          edge,
          3.06 * k,
          0.008,
          z - 2.72 + j * 1.36,
          0.68,
          1.36,
          0,
          -half,
        )
      panel(s, brick, k * 6.64, 2.34, z, 6.8, 7.8, -k * half)
      box(s, dark, k * 6.61, 2.25, z + 3.38, 0.06, 6.8, 0.04)
      panel(s, sign, k * 6.54, 2.13, z, 4.55, 0.64, -k * half)
      if (i % 3 !== 0) panel(s, route, k * 6.57, 1.02, z, 3.4, 1.14, -k * half)
      else
        for (let n = -1; n <= 1; n++)
          panel(
            s,
            ads[n + 1],
            k * 6.57,
            1.02,
            z + 1.13 * n,
            1.04,
            1.36,
            -k * half,
          )
      box(s, white, k * 6.53, 2.83, z, 0.14, 0.19, 1.95)
      if (i < 4) halo(s, k * 6.35, 2.83, z, 4.2, 1.55, 0x94ceff, 0.79)
      if (i < 4 && i >= 0) {
        box(s, concrete, 4.5 * k, 6.04, z, 4.5, 0.35, 6.8)
        for (let j = 0; j < 6; j++)
          box(s, cladding, 4.5 * k, 5.78, z - 3.4 + j * 1.133, 4.5, 0.23, 0.15)
      }
    }
    if (i < 4 && i >= 0) {
      box(s, 0xb7ced8, 0, 6.16, z, 4.6, 0.25, 6.8)
      for (let j = 0; j < 6; j++) {
        box(
          s,
          j === 3 ? flicker : 0xfbffff,
          0,
          5.813,
          z - 2.83 + j * 1.133,
          4.32,
          0.124,
          0.94,
        )
        box(s, 0x8f9da6, 0, 5.86, z - 3.4 + j * 1.133, 4.61, 0.235, 0.18)
      }
    } else if (i >= 4) {
      for (let j = -6; j <= 6; j++) {
        const a = j * 0.116
        box(
          s,
          concrete,
          9.58 * Math.sin(a),
          -5.26 + 9.58 * Math.cos(a),
          z,
          1.16,
          0.13,
          6.81,
        ).rotation.z = -a
      }
      for (const k of [-1, 1]) box(s, white, k * 1.92, 3.97, z, 0.12, 0.15, 6.4)
    }
  }
  for (const k of [-1, 1]) {
    box(s, 0x1c2631, 4.99 * k, -1.05, -67, 3.4, 0.4, 177)
    box(s, 0x27313a, 3.24 * k, -0.52, -34, 0.32, 1, 95)
    for (const q of [-1, 1]) {
      box(s, 0x555e65, 4.95 * k + q * 0.73, -0.69, -66, 0.12, 0.2, 175)
      box(s, silver, 4.95 * k + q * 0.73, -0.58, -66, 0.075, 0.025, 175)
    }
    for (let i = -21; i < 130; i++)
      box(s, 0x473d37, k * 5, -0.85, -i * 0.63, 2.47, 0.13, 0.19)
    for (let j = 0; j < 3; j++)
      box(
        s,
        j === 1 ? dark : silver,
        k * (2.18 + j * 0.07),
        5.65,
        -13.55,
        0.06,
        0.08,
        27.1,
      )
    box(s, 0x696862, 5.2 * k, 4.92, -27.2, 3.1, 2, 0.55)
  }
  for (let j = -10; j <= 10; j++) {
    const x = j * 0.63,
      y = 4.18 - x * x * 0.049
    box(s, concrete, x, (y + 6.15) / 2, -27.2, 0.65, 6.15 - y, 0.45)
    box(s, blue, x, y, -26.95, 0.69, 0.44, 0.15).rotation.z = -x * 0.098
  }
  function suspended(y: number, z: number, p: T.Texture) {
    for (const k of [-1, 1])
      box(s, 0x64717d, k * 1.38, (y + 5.8) / 2, z, 0.04, 5.8 - y, 0.04)
    box(s, silver, 0, y + 0.412, z, 3.77, 0.048, 0.21)
    box(s, dark, 0, y, z, 3.72, 0.85, 0.17)
    for (const k of [-1, 1]) {
      panel(s, p, 0, y + 0.07, z + 0.09 * k, 3.65, 0.65, k === 1 ? 0 : Math.PI)
      box(s, blue, 0, y - 0.318, z + k * 0.09, 3.65, 0.105, 0.02)
    }
  }
  // Freestanding speckled benches and suspended double-row arrival display.
  for (const [x, z] of [
    [-1.87, -12.25],
    [1.89, -20.1],
    [0, -42],
  ]) {
    box(s, granite, x, 0.48, z, 0.72, 0.13, 2.53)
    box(s, granite, x + Math.sign(x || 1) * 0.295, 0.77, z, 0.124, 0.61, 2.53)
    for (const d of [-0.87, 0.87])
      box(s, granite, x, 0.204, z + d, 0.47, 0.42, 0.165)
    panel(s, shade, x, 0.025, z, 1.8, 4.5, 0, -half)
    obstacle(x, 0.52, z, 0.72, 1.06, 2.53)
  }
  for (const k of [-1, 1])
    box(s, steel, k * 0.99, 4.99, -12, 0.041, 1.36, 0.041)
  box(s, 0x060909, 0, 4.21, -12, 2.86, 0.51, 0.178)
  panel(s, amber, 0, 4.21, -11.905, 2.74, 0.433)
  for (const z of [-7.45, -16.48, -25.51]) {
    for (const k of [-1, 1]) {
      box(s, steel, 4.55 * k, 5.682, z, 3.08, 0.116, 0.27)
      box(s, white, 4.55 * k, 5.61, z, 2.95, 0.046, 0.193)
      halo(s, 4.55 * k, 5.48, z, 5.4, 1.6, 0x9ddfff, 0.66)
    }
  }
  suspended(3.43, -12, name)
  suspended(3.32, -23, strip)
  suspended(5.38, 2, exit)
  box(s, 0x071625, 0, 2, -81, 14, 9, 1)
  box(s, 0x222633, 0, 1, 13.61, 14, 5, 0.3)
  // Kedzie stair and cantilevered mezzanine
  for (const k of [-1, 1]) {
    box(s, 0x667783, k * 3.02, 3.75, 7.45, 1.58, 0.36, 1.1)
    box(s, dark, k * 2.92, 4.42, 8.06, 1.51, 1.02, 0.1)
    obstacle(k * 2.92, 4.42, 8.06, 1.51, 1.02, 0.1)
  }
  for (let i = 0; i < 24; i++) {
    const h = (i + 1) / 6,
      z = i / 3 + 1 / 6
    box(s, cladding, 0, h - 0.096, z, 4.44, 0.19, 0.34)
    panel(s, step, 0, h + 0.001, z, 4.42, 0.33, 0, -half)
    panel(s, step, 0, h - 0.084, z - 0.17, 4.44, 0.17, Math.PI)
    box(s, 0xe0be60, 0, h + 0.003, z - 0.146, 4.4, 0.01, 0.045)
  }
  for (const k of [-1, 1]) {
    for (let j = 0; j <= 8; j++)
      box(s, silver, k * 2.2, j / 2 + 0.53, j, 0.065, 1.06, 0.065)
    for (let j = 1; j <= 4; j++)
      rod(
        s,
        j === 4 ? dark : silver,
        [k * 2.2, j * 0.27, 0],
        [k * 2.2, j * 0.27 + 4, 8],
        j === 4 ? 0.064 : 0.025,
      )
    box(s, 0x586571, k * 3.32, 2.15, 4.14, 1.76, 0.6, 9.28).rotation.x = -0.464
    for (let j = 0; j < 24; j++) {
      const y = (j + 1) / 6,
        z = (j + 0.5) / 3
      box(s, 0x2c343a, k * 3.18, y - 0.11, z, 1.35, 0.215, 0.337)
      box(s, 0xbbb8a1, k * 3.18, y - 0.01, z - 0.14, 1.35, 0.022, 0.038)
    }
    for (const x of [2.42, 3.94]) {
      box(s, steel, k * x, 2.5, 4, 0.17, 1.05, 8.93).rotation.x = -0.464
      rod(s, dark, [k * x, 1.1, 0], [k * x, 5.1, 8], 0.088)
    }
    box(s, 0x222f3c, k * 5.44, 3.7, 4.5, 2.86, 0.4, 7)
    for (let i = 0; i <= 7; i++)
      box(s, silver, k * 4.05, 4.47, i + 1, 0.05, 1, 0.05)
    for (let i = 0; i < 3; i++)
      box(s, silver, k * 4.05, 4.28 + i * 0.32, 4.5, 0.05, 0.055, 7)
    box(s, silver, k * 5.4, 4.94, 1, 2.8, 0.06, 0.06)
  }
  box(s, 0x515b62, 0, 3.77, 15, 13.3, 0.44, 14)
  for (let i = 0; i < 2; i++)
    for (const k of [-1, 1]) {
      panel(s, polish, k * 3.33, 4, 11.4 + 6.8 * i, 6.65, 6.8, 0, -half)
      panel(s, brick, k * 6.64, 5.4, 10.57 + 7.54 * i, 7.54, 5, -k * half)
    }
  box(s, 0x898f94, 0, 7.35, 3.4, 13.4, 0.3, 6.8)
  box(s, 0x969c9f, 0, 6.6, -0.02, 13.3, 1.2, 0.15)
  for (const k of [-1, 1]) {
    box(s, 0x848b95, 6.65 * k, 6.66, 3.4, 0.18, 1.07, 6.8)
    box(s, 0x444c55, 5 * k, 1.6, 12.9, 3.3, 4.5, 1.4)
  }
  for (let j = 0; j < 6; j++)
    box(s, white, 0, 7.14, 0.58 + j * 1.13, 5, 0.084, 0.92)
  box(s, concrete, 0, 7.35, 14.25, 13.4, 0.3, 15.5)
  for (let j = 0; j < 7; j++)
    for (let i = -2; i <= 2; i++)
      box(s, white, 2.52 * i, 7.17, 9 + j * 2, 2.23, 0.09, 1.64)
  box(s, 0x98928a, 0, 5.47, 21.45, 13.5, 3, 0.3)
  for (let j = -2; j <= 2; j++)
    panel(
      s,
      j === 0 ? name : ads[j + 2 === 3 ? 2 : 0],
      j * 2.5,
      5.56,
      21.27,
      j === 0 ? 3.6 : 1.28,
      j === 0 ? 0.72 : 1.8,
      Math.PI,
    )
  for (let i = -3; i <= 3; i++) {
    const x = i * 1.41
    box(s, steel, x, 4.52, 15.55, 0.36, 1.04, 1.42)
    box(s, dark, x, 5.05, 15.55, 0.39, 0.095, 1.46)
    box(s, alloy, x, 4.5, 14.83, 0.32, 0.926, 0.049)
    box(s, dark, x, 4.876, 14.79, 0.26, 0.2, 0.06)
    box(s, 0x475158, x, 5.143, 15.17, 0.255, 0.12, 0.264).rotation.x = 0.16
    box(s, 0x43ffaf, x, 5.214, 15.17, 0.195, 0.017, 0.202).rotation.x = 0.16
    for (let j = 0; j < 6; j++)
      box(s, 0x233047, x, 4.167 + j * 0.037, 14.799, 0.245, 0.013, 0.01)
    rod(s, dark, [x + 0.16, 4.7, 15.55], [x + 0.27, 4.7, 15.55], 0.154)
    box(s, dark, x, 4.044, 15.55, 0.42, 0.094, 1.51)
    obstacle(x, 4.6, 15.55, 0.43, 1.2, 1.51)
  }
  box(s, dark, 0, 6.53, 15.5, 4, 0.74, 0.26)
  panel(s, gates, 0, 6.53, 15.64, 4, 0.72)
  panel(s, exit, 0, 6.53, 15.36, 4, 0.72, Math.PI)
  for (const k of [-1, 1]) {
    box(s, steel, k * 5.68, 4.6, 15.55, 1.72, 1.2, 2.4)
    obstacle(k * 5.68, 5, 15.55, 1.72, 2.7, 2.4)
    for (const j of [-1, 1])
      box(s, alloy, k * 5.68 + j * 0.433, 5.93, 14.329, 0.04, 1.46, 0.045)
    for (const y of [5.25, 6.343])
      box(s, alloy, k * 5.68, y, 14.313, 1.72, 0.058, 0.039)
    box(s, glass, k * 5.68, 5.93, 15.55, 1.65, 1.46, 2.38)
    box(s, dark, k * 5.68, 6.71, 15.55, 1.8, 0.15, 2.5)
    prop(5.68 * k, 4, 12, 'pane')
    prop(1.88 * k, 4, 11.1, 'wood')
    prop(k * 2.47, 0, -17, 'bin')
  }
  prop(-2.55, 0, -5, 'ad')
  prop(2.35, 0, -13, 'ad')
  prop(-1.6, 0, -22, 'wood')
  prop(-2.2, 0, -1, 'bin')
  for (const k of [-1, 1]) {
    // Accent handrails and stair marker bands
    rod(s, 0xf03722, [2.2 * k, 1.145, 0], [2.2 * k, 5.145, 8], 0.031)
    for (let i = 0; i < 24; i++) {
      box(
        s,
        0xee3623,
        1.96 * k,
        (i + 1) / 6 + 0.007,
        (i + 0.5) / 3,
        0.25,
        0.012,
        0.318,
      )
    }
  }
  const address = label(
    '2620 N Milwaukee Ave   •   Chicago',
    '#0e2439',
    '#f0faff',
    704,
    78,
  )
  panel(s, address, 0, 5.016, 21.234, 3.9, 0.42, Math.PI)
  for (const k of [-1, 1]) {
    // Glazed ticket booth detailing and red wayfinding accents.
    for (let i = 0; i < 7; i++) {
      box(s, 0xbcc7cb, k * 5.68, 4.17 + i * 0.11, 14.338, 1.667, 0.023, 0.041)
    }
    box(s, 0xe63227, k * 5.68, 5.26, 14.28, 1.64, 0.075, 0.034)
    box(s, 0x243544, k * 5.68, 5.12, 14.221, 1.74, 0.061, 0.356)
    panel(
      s,
      label('Customer Assistance', '#0b1f30', '#ffffff', 560, 91),
      k * 5.68,
      5.84,
      14.28,
      1.38,
      0.217,
      Math.PI,
    )
    box(s, 0xbb1c15, 6.48 * k, 5.26, 17.2, 0.21, 1.4, 0.61)
    for (let i = 0; i < 5; i++) {
      box(s, 0xd9180b, k * 4.18, 4.014, 10.44 + i * 0.519, 0.174, 0.015, 0.38)
    }
    halo(s, k * 4.19, 6.19, 19.92, 6.7, 4.6, 0xccedff, 0.28)
  }
  const closed = label('PLATFORM CLOSED', '#271815', '#ffd886', 512, 72)
  for (let j = -3; j <= 3; j++) {
    box(s, 0xfad372, j * 1.03, 0.63, -36.34, 0.06, 1.25, 0.06)
    box(s, dark, j * 1.03, 0.05, -36.34, 0.38, 0.12, 0.38)
  }
  for (let j = -15; j < 15; j++) {
    box(s, j % 2 ? dark : 0xffbf51, j * 0.214, 0.98, -36.34, 0.218, 0.12, 0.044)
  }
  panel(s, closed, 0, 1.31, -36.29, 2.1, 0.31)
  for (let j = 0; j < 145; j++) {
    const z = -rnd() * 30,
      x = (rnd() - 0.5) * 6
    box(
      s,
      j % 4 ? 0x413b39 : 0xeee1ba,
      x,
      0.014,
      z,
      0.03 + rnd() * 0.12,
      0.01,
      0.024 + rnd() * 0.12,
    ).rotation.y = rnd() * 5
  }
  for (let i = -3; i <= 3; i++)
    panel(s, shade, i * 1.41, 4.025, 15.55, 1.86, 3.57, 0, -half)
  for (const k of [-1, 1]) {
    for (let i = 0; i < 4; i++)
      box(
        s,
        0x455562,
        5.67 * k + (i % 2 ? 1 : -1) * 0.795,
        5.96,
        15.55 + (i < 2 ? 1 : -1) * 1.18,
        0.075,
        1.62,
        0.075,
      )
    panel(s, strip, k * 5.69, 6.59, 14.35, 1.59, 0.24, Math.PI)
    box(s, 0x1d2d3a, 4.82 * k, 5.2, 12, 0.09, 2.4, 0.12)
    box(s, 0x1d2d3a, 5.66 * k, 6.37, 12, 1.75, 0.12, 0.12)
  }
  panel(s, brick, 0, 5.62, 21.285, 13.29, 4.9, Math.PI)
  for (let j = 0; j < 2; j++) {
    const x = (j ? 1 : -1) * 4.2
    box(s, dark, x, 5.45, 20.94, 2.56, 2.9, 0.21)
    panel(s, canopy, x, 5.51, 20.82, 2.42, 2.64, Math.PI)
    for (let i = 0; i < 7; i++) {
      box(s, granite, x, 4 + i * 0.118, 18.79 + i * 0.295, 2.39, 0.17, 0.308)
      box(s, white, x, 4.083 + i * 0.118, 18.66 + i * 0.295, 2.32, 0.015, 0.045)
    }
    for (let k of [-1, 1]) {
      box(s, cladding, x + 1.23 * k, 4.72, 19.84, 0.1, 1.49, 2.44)
      for (let j = 0; j < 5; j++)
        box(
          s,
          silver,
          x + 1.1 * k,
          4.55 + 0.115 * j,
          18.68 + j * 0.47,
          0.042,
          1.06,
          0.042,
        )
      rod(
        s,
        0xef2922,
        [x + k * 1.1, 5, 18.5],
        [x + k * 1.1, 5.75, 20.72],
        0.038,
      )
    }
    obstacle(x, 5, 19.95, 2.69, 2.48, 2.55)
    panel(s, exit, x, 6.62, 20.73, 2.33, 0.39, Math.PI)
    halo(s, x, 6.37, 20.26, 4.1, 3.3, 0xfce9c3, 0.35)
  }
  for (const p of props) {
    const m = panel(p.group, shade, 0, 0.021, 0, 2.35, 1.35, 0, -half)
    m.renderOrder = -1
  }
  batchHalos(s)
  bake(s)
}
