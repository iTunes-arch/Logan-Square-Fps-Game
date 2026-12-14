import * as T from 'three'
import materials from './city.webp'
import culture from './chicago.webp'
import {
  texture,
  box,
  panel,
  rod,
  mesh,
  grad,
  noise,
  dark,
  steel,
  white,
  half,
  shade,
  halo,
} from './art'

// Compose the photographic material samples once at load, retaining the
// authored shadowing and the joint layout of the station surfaces.
const tile = new Image()
tile.src = materials
const loaded = tile.decode()
export function patina(
  t: T.Texture,
  i: number,
  repeat: number,
  opacity: number,
  mode: GlobalCompositeOperation = 'multiply',
) {
  loaded.then(() => {
    const canvas = t.image as HTMLCanvasElement
    const c = canvas.getContext('2d')!
    const s = tile.width / 2
    c.save()
    c.globalAlpha = opacity
    c.globalCompositeOperation = mode
    const w = canvas.width / repeat,
      h = canvas.height / repeat
    for (let u = 0; u < repeat; u++)
      for (let v = 0; v < repeat; v++) {
        c.save()
        c.translate(w * (u + (u % 2)), h * (v + (v % 2)))
        c.scale(u % 2 ? -1 : 1, v % 2 ? -1 : 1)
        c.drawImage(
          tile,
          s * (i % 2) + 7,
          s * Math.floor(i / 2) + 7,
          s - 14,
          s - 14,
          0,
          0,
          w + 0.15,
          h + 0.15,
        )
        c.restore()
      }
    c.restore()
    t.needsUpdate = true
  })
}
export const campaign = [0, 1, 2].map(() =>
  texture(512, 768, (c) => grad(c, ['#0d2631', '#f1e9d9'])),
)
const press = new Image()
press.src = culture
press.decode().then(() =>
  campaign.forEach((t, i) => {
    const ctx = (t.image as HTMLCanvasElement).getContext('2d')!
    const w = press.width / 3
    ctx.drawImage(press, i * w + 5, 4, w - 10, press.height - 8, 0, 0, 512, 768)
    t.needsUpdate = true
  }),
)
const ballast = texture(512, 512, (c) =>
  grad(c, ['#516479', '#7c8691', '#363e48'], true),
)
patina(ballast, 2, 1, 0.94)
const weathered = texture(512, 512, (c) => {
  grad(c, ['#111e29', '#655f59', '#535459', '#252934', '#131f2a'])
  noise(c, 34)
})
patina(weathered, 2, 1, 0.48)
const paper = texture(384, 512, (c, w, h) => {
  c.fillStyle = '#d6d2c3'
  c.fillRect(0, 0, w, h)
  c.fillStyle = '#273649'
  c.fillRect(9, 13, w - 18, 74)
  c.fillStyle = '#eee8db'
  c.font = 'bold 52px Georgia'
  c.fillText('City Journal', 21, 69, 340)
  c.fillStyle = '#231d1d'
  c.font = 'bold 34px Arial'
  c.fillText('BLUE LINE DELAYS', 14, 129, 348)
  c.fillStyle = '#4a5967'
  c.fillRect(13, 152, 232, 129)
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 44; i++) {
      if (j < 2 && i < 17) continue
      c.fillStyle = '#424246'
      c.fillRect(13 + 122 * j, 149 + i * 8, 107 - (i % 6 === 0 ? 32 : 0), 3)
    }
  noise(c, 44)
})
const perforated = texture(512, 256, (c, w, h) => {
  grad(
    c,
    ['#1c2531', '#77838a', '#30383e', '#151c25', '#47525b', '#17202d'],
    true,
  )
  for (let y = 0; y < h; y += 9)
    for (let x = 0; x < w; x += 10) {
      c.fillStyle = '#a0acb2'
      c.beginPath()
      c.arc(x + (y % 2) * 5, y + 1.4, 3, 0, 7)
      c.fill()
      c.fillStyle = '#091019'
      c.beginPath()
      c.arc(x + (y % 2) * 5, y, 3.3, 0, 7)
      c.fill()
    }
  noise(c, 12)
})
const rib = texture(512, 64, (c, w, h) => {
  grad(c, ['#4d5860', '#262c32', '#28313a', '#64717a'])
  for (let i = 0; i < w; i += 7) {
    c.fillStyle = '#0a1622'
    c.fillRect(i, 0, 3, h)
    c.fillStyle = '#9eabba'
    c.fillRect(i + 3, 0, 1, h)
  }
  noise(c, 17)
})
export function bin(g: T.Group) {
  const shell = (t: T.Texture | number, r: number, y: number, h: number) =>
    mesh(g, new T.CylinderGeometry(r, r, h, 40), t, 0, y, 0)
  shell(perforated, 0.313, 0.46, 0.88)
  for (const y of [0.045, 0.172, 0.763, 0.876]) shell(steel, 0.33, y, 0.053)
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6
    box(
      g,
      0x485763,
      Math.cos(a) * 0.319,
      0.473,
      Math.sin(a) * 0.319,
      0.022,
      0.79,
      0.034,
    ).rotation.y = -a
  }
  const cap = new T.LatheGeometry(
    [
      [0.323, 0.86],
      [0.347, 0.88],
      [0.355, 0.921],
      [0.351, 0.949],
      [0.333, 0.982],
      [0.306, 0.995],
      [0.223, 1.005],
      [0.207, 0.984],
      [0.196, 0.96],
      [0.195, 0.896],
    ].map(([x, y]) => new T.Vector2(x, y)),
    48,
  )
  mesh(g, cap, steel, 0, 0, 0)
  shell(0x080f18, 0.207, 0.9, 0.01)
  panel(g, shade, 0, 0.018, 0, 1.22, 1.22, 0, -half)
}
const machine = texture(512, 1024, (c, w, h) => {
  grad(c, ['#21334b', '#434e5b', '#0d243a', '#0f1821'], true)
  c.fillStyle = '#009bc4'
  c.fillRect(0, 0, w, 139)
  c.fillStyle = 'white'
  c.font = 'italic bold 84px Arial'
  c.fillText('Ventra', 32, 93)
  c.font = 'bold 32px Arial'
  c.fillText('Tickets & passes', 39, 205)
  c.fillStyle = '#040711'
  c.fillRect(23, 245, 319, 264)
  c.fillStyle = '#c9f0ff'
  c.fillRect(38, 267, 288, 217)
  c.fillStyle = '#0066a8'
  c.fillRect(43, 271, 278, 62)
  c.fillStyle = '#fff'
  c.fillText('Welcome', 57, 315)
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 2; j++) {
      c.fillStyle = j ? '#1b97ac' : '#0c6596'
      c.fillRect(49 + j * 135, 342 + i * 43, 125, 37)
      c.fillStyle = '#fff'
      c.font = 'bold 17px Arial'
      c.fillText(
        ['Single ride', 'Day pass', 'Add value', 'Balance', 'Tickets', 'Help'][
          2 * i + j
        ],
        55 + j * 135,
        365 + i * 43,
      )
    }
  for (let i = 0; i < 5; i++) {
    c.fillStyle = '#11171c'
    c.fillRect(360, 249 + i * 84, 132, 73)
    c.fillStyle = '#7b92ae'
    c.fillRect(369, 255 + i * 84, 114, 9)
    c.fillStyle = '#4bffbf'
    c.fillRect(376, 282 + i * 84, 96, 8)
  }
  for (let i = 0; i < 8; i++)
    for (let j = 0; j < 3; j++) {
      c.fillStyle = '#8392a1'
      c.fillRect(41 + i * 36, 541 + j * 29, 31, 21)
    }
  c.fillStyle = '#c7deef'
  c.fillRect(40, 738, 429, 107)
  c.fillStyle = '#141f2b'
  c.fillRect(54, 759, 403, 68)
  noise(c, 14)
})
export const tubeLight = new T.MeshBasicMaterial({ color: 0xfff3d5 })
tubeLight.userData.emitter = true
export function fittings(s: T.Group) {
  for (const k of [-1, 1]) {
    for (let j = 0; j < 13; j++) {
      const z = 1.7 - 3.4 * j
      panel(s, ballast, 4.98 * k, -0.831, z, 3.15, 3.4, 0, -half)
      for (const q of [-1, 1]) {
        box(s, weathered, 4.95 * k + 0.73 * q, -0.7, z, 0.177, 0.11, 3.4)
        box(s, 0x141b21, 4.95 * k + 0.73 * q, -0.753, z, 0.257, 0.052, 3.4)
      }
      box(s, 0x192229, 6.18 * k, -0.481, z, 0.17, 0.087, 3.4)
      box(s, 0x6c7880, 6.18 * k, -0.427, z, 0.229, 0.037, 3.4)
    }
    for (let j = 0; j < 10; j++) {
      const z = 2.8 - j * 3.4
      box(s, weathered, 6.54 * k, 4.1, z, 0.067, 2.38, 0.121)
      box(s, steel, 6.48 * k, 5.26, z, 0.14, 0.08, 0.28)
      box(s, 0x4e4740, 6.56 * k, 1.35, z, 0.051, 2.78, 0.05)
      box(s, 0x564f47, 6.545 * k, 1.93, z, 0.076, 0.178, 0.145)
    }
    for (let j = 0; j < 24; j++) {
      const z = (j + 0.5) / 3
      panel(s, rib, 3.18 * k, (j + 1) / 6 + 0.003, z, 1.321, 0.274, 0, -half)
      box(s, 0xddac48, 2.536 * k, (j + 1) / 6 + 0.004, z, 0.04, 0.012, 0.305)
      box(s, steel, 2.2 * k, j / 6 + 0.121, z, 0.119, 0.056, 0.328)
    }
    for (let j = 0; j < 9; j++) {
      box(s, steel, 2.199 * k, 0.5 * j + 0.186, j, 0.126, 0.068, 0.134)
      box(s, steel, 2.199 * k, 0.5 * j + 0.933, j, 0.108, 0.052, 0.103)
    }
    for (const z of [12.91, 13.8]) {
      box(s, 0x1b2d3c, 6.365 * k, 5.025, z, 0.479, 2.05, 0.841)
      panel(s, machine, k * 6.116, 5.025, z, 0.807, 2.001, -k * half)
      box(s, steel, 6.11 * k, 4.604, z, 0.15, 0.072, 0.768)
      box(s, white, 6.061 * k, 5.925, z, 0.046, 0.026, 0.81)
      halo(s, k * 6.01, 5.91, z, 1.39, 0.96, 0x99dfff, 0.36)
      for (const d of [-0.4, 0.4])
        box(s, steel, k * 6.12, 5.018, z + d, 0.066, 2.024, 0.026)
    }
    for (let j = 0; j < 4; j++) {
      const z = -j * 6.8 - 3.4
      for (let m = 0; m < 2; m++) {
        rod(
          s,
          tubeLight,
          [6.423 * k, 2.8 + m * 0.07, z - 1],
          [6.423 * k, 2.8 + m * 0.07, z + 1],
          0.042,
        )
        box(s, steel, k * 6.42, 2.833, z + (m ? 1 : -1), 0.135, 0.167, 0.058)
      }
    }
  }
  for (const [x, z, a] of [
    [-1, -3.5, 0.94],
    [1.65, -7.85, -0.32],
    [-2.2, -15.5, 0.24],
    [0.46, -24, 2.1],
    [3, 13.5, 0.68],
    [-3, 17.23, 1.4],
  ]) {
    const y = z > 0 ? 4 : 0
    const m = panel(s, paper, x, y + 0.015, z, 0.306, 0.417, a, -half)
    m.geometry = new T.PlaneGeometry(1, 1, 5, 1)
    const pos = m.geometry.getAttribute('position')
    for (let i = 0; i < pos.count; i++)
      pos.setZ(i, 0.025 * Math.abs(pos.getX(i)) + (i % 6 === 0 ? 0.028 : 0))
    panel(s, shade, x, y + 0.01, z, 0.46, 0.61, a, -half)
  }
}
