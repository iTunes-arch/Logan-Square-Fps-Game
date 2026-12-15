import { glaze } from './glaze'
import { repeat, place } from './depot'
import { crossing } from './viaduct'
import { concourse, benches, balusters } from './fixtures'
import { patina, fittings, campaign, tubeLight } from './city'
import { architecture, luminous, wayfinding, print } from './architecture'
import { lightStation } from './lighting'
import canopyImage from './canopy.webp'
import posters from './posters.webp'
import adRules from './photos/ad-rules.webp'
import adNotices from './photos/ad-notices.webp'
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
export { STAIR, ESCALATOR, PORCH } from './kedzie'
import { STAIR, ESCALATOR, escalators } from './kedzie'
let runEscalators = (_t: number) => {}
const floor = texture(1024, 1024, (c, w, h) => {
  grad(
    c,
    [
      '#363941',
      '#72787a',
      '#979d9e',
      '#acb8be',
      '#adb2ae',
      '#949ba4',
      '#777778',
      '#363f4d',
    ],
    true,
  )
  for (let i = 0; i < 77000; i++) {
    c.fillStyle = rnd() < 0.5 ? '#1011242a' : '#fff7eb32'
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
    light.addColorStop(0, '#fff8de26')
    light.addColorStop(1, '#fff0d600')
    c.fillStyle = light
    c.fillRect(0, 0, w, h)
  }
  for (let i = 0; i < 1200; i++) {
    c.fillStyle = '#ffeecf1a'
    c.fillRect(w * 0.45 + (rnd() - 0.5) * 164, rnd() * h, rnd() * 135, 1)
  }
  noise(c, 26)
})
const edge = texture(256, 512, (c, w, h) => {
  grad(c, ['#366478', '#438fba', '#549fc1', '#488eb4', '#34748c'], true)
  for (let x = 10; x < w; x += 19.67)
    for (let y = 9; y < h; y += 19.67) {
      const g = c.createLinearGradient(x, y - 6, x, y + 6)
      ;['#a0cfde', '#73b4d2', '#529dc4', '#478bb1', '#23526c'].forEach((a, i) =>
        g.addColorStop(i / 4, a),
      )
      c.fillStyle = '#193f5477'
      c.beginPath()
      c.arc(x, y + 1, 6, 0, 7)
      c.fill()
      c.fillStyle = g
      c.beginPath()
      c.arc(x, y, 5.4, 0, 7)
      c.fill()
    }
  c.fillStyle = '#182732a8'
  c.fillRect(0, 0, w, 3)
  c.fillStyle = '#fff6'
  c.fillRect(0, 3, w, 1)
  noise(c, 20)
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
  for (let i = 0; i < 80; i++) {
    c.fillStyle = '#1f1b1608'
    c.fillRect(w * rnd(), 0, rnd() * 25, h * rnd())
  }
  noise(c, 21)
})
distress(floor, 0, 3, 0.36)
patina(brick, 1, 3, 0.38)
{
  const c = (brick.image as HTMLCanvasElement).getContext('2d')!
  for (let j = 0; j < 80; j++)
    for (let i = -1; i < 33; i++) {
      const x = (i + (j % 2) * 0.5) * 32,
        y = j * 13
      c.fillStyle = 'rgba(209,182,149,' + (0.12 + rnd() * 0.16) + ')'
      c.fillRect(x, y, 32, 13)
      c.fillStyle = '#30292380'
      c.fillRect(x, y, 32, 1.28)
      c.fillRect(x, y, 1.2, 13)
      c.fillStyle = '#fff1d373'
      c.fillRect(x + 1, y + 1, 31, 1)
      c.fillRect(x + 1, y + 1, 1, 11)
    }
}
patina(floor, 0, 3, 0.32, 'soft-light')
distress(steel, 3, 2, 0.34)
distress(edge, 2, 1, 0.26)
const ceramic = glaze(brick),
  tactile = glaze(edge, true)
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
const poster = campaign[0]
const canopy = new T.TextureLoader().load(canopyImage)
canopy.colorSpace = T.SRGBColorSpace
// Ads: a real CTA Rules of Conduct poster and the stainless notice board
// (photos by Eric Fischer, CC BY 2.0, see CREDITS.md), and one illustrated
// poster from the campaign sheet.
const sources: [string, number][] = [
  [adRules, -1],
  [adNotices, -1],
  [posters, 2],
]
sources.forEach(([url, cell], i) => {
  const im = new Image()
  im.src = url
  im.onload = () => {
    const c = (ads[i].image as HTMLCanvasElement).getContext('2d')!
    if (cell < 0) c.drawImage(im, 0, 0, 512, 768)
    else {
      const w = im.width / 3
      c.drawImage(im, w * cell + 4, 4, w - 8, im.height - 8, 0, 0, 512, 768)
    }
    ads[i].needsUpdate = true
  }
})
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
  runEscalators(t)
  const pulse =
    Math.pow(Math.max(0, Math.sin(1.74 * t)), 21) *
    (0.5 + 0.5 * Math.sin(t * 21))
  flicker.color.setRGB(
    0.91 - 0.34 * pulse,
    0.98 - 0.35 * pulse,
    1 - 0.23 * pulse,
  )
  const msg =
    phase === 'defend' || phase === 'board'
      ? 'DOORS OPEN'
      : phase === 'clear' || phase === 'ride'
        ? 'DEPARTING'
        : 'DUE'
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
const strip = label('Blue Line   •   O’Hare   ✈', '#09699d', '#ffffff', 512, 70)

const step = texture(1024, 64, (c, w, h) => {
  grad(c, ['#473f36', '#aeafa6', '#ccc7bb', '#b4b0a5', '#a2a29d', '#838787'])
  for (let i = 0; i < 4; i++) {
    c.fillStyle = '#292e3088'
    c.fillRect(256 * i, 0, 2, h)
    c.fillStyle = '#fffc'
    c.fillRect(256 * i + 2, 0, 1, h)
  }
  for (const x of [41, w - 41]) {
    const g = c.createRadialGradient(x, 32, 2, x, 32, 84)
    g.addColorStop(0, '#fffcdfdd')
    g.addColorStop(1, '#fffae000')
    c.fillStyle = g
    c.fillRect(x - 84, 0, 168, h)
  }
  noise(c, 29)
})
distress(step, 0, 3, 0.32)
export function station(scene: T.Scene) {
  const s = G()
  scene.add(s)
  const spill = new T.MeshBasicMaterial({
    map: glow,
    transparent: true,
    blending: T.AdditiveBlending,
    color: 0xffc173,
    depthWrite: false,
    opacity: 0.13,
  })
  for (let i = 0; i < 5; i++) {
    const z = -2 - i * 5
    halo(s, 0, 5.43, z, 7.1, 3.3, i % 2 ? 0xfff1cf : 0xffe2be, 0.25)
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
      place(g, 'Poster')
      panel(g, x > 0 ? ads[1] : poster, 0, 1.19, 0.075, 1.12, 1.62)
      panel(
        g,
        x > 0 ? ads[2] : ads[0],
        0,
        1.19,
        -0.075,
        1.12,
        1.6,
        Math.PI,
      )
    } else if (kind === 'bin') {
      place(g, 'Basket')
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
      place(g, 'Trestle')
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
      box(s, dark, k * 6.55, 2.828, z, 0.084, 0.342, 2.17)
      box(s, 0x868e90, k * 6.46, 2.94, z, 0.14, 0.042, 2.09)
      box(s, 0x4b545b, k * 6.47, 2.712, z, 0.118, 0.036, 2.05)
      box(s, 0x091724, k * 6.591, 2.13, z, 0.085, 0.542, 3.71)
      if (i % 2 !== 0) box(s, 0x111720, k * 6.594, 1, z, 0.034, 1.35, 3.45)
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
          tactile,
          3.143 * k,
          0.008,
          z - 2.72 + j * 1.36,
          0.514,
          1.36,
          0,
          -half,
        )
      panel(s, ceramic, k * 6.64, 2.34, z, 6.8, 7.8, -k * half)
      box(s, dark, k * 6.61, 2.25, z + 3.38, 0.06, 6.8, 0.04)
      panel(s, sign, k * 6.54, 2.13, z, 3.65, 0.512, -k * half)
      if (i % 2 !== 0) {
        if ((i + (k > 0 ? 1 : 0)) % 3 !== 0)
          panel(s, route, k * 6.57, 1.02, z, 3.4, 1.14, -k * half)
        else
          for (let n = -1; n <= 1; n++)
            panel(
              s,
              (i > 1 ? campaign : ads)[n + 1],
              k * 6.57,
              1.02,
              z + 1.13 * n,
              1.04,
              1.36,
              -k * half,
            )
      }
      box(s, 0xfff4d7, k * 6.53, 2.83, z, 0.14, 0.19, 1.95)
      if (i < 4) halo(s, k * 6.35, 2.83, z, 4.2, 1.55, 0xffce8e, 0.39)
      if (i < 4 && i >= 0) {
        box(s, concrete, 4.5 * k, 6.04, z, 4.5, 0.35, 6.8)
      }
    }
    if (i < 4 && i >= 0) {
      box(s, 0xbcb09f, 0, 6.16, z, 4.6, 0.25, 6.8)
      for (const a of [-1, 1]) repeat(s, 'Bay', 0, 0, z + 1.7 * a)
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
  }
  for (const k of [-1, 1]) {
    repeat(s, 'Fascia', k * 4.93, 3.8, 0.92, Math.PI, 1.328)
    repeat(s, 'Office', k * 5.68, 4, 15.55)
    repeat(s, 'Pier', k * 2.768, 5.524, 20.85)
    for (const z of [12.91, 13.8]) repeat(s, 'Vend', 6.365 * k, 4, z, -k * half)
  }
  for (let j = -3; j <= 3; j++) repeat(s, 'Fare', j * 1.41, 4, 15.55)
  fittings(s)
  architecture(s)
  crossing(s, -6.8, true)
  crossing(s, -27.12, false)
  balusters(s)
  concourse(s)
  wayfinding(s)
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
  // Keep the seat and help-point footprints aligned with navigation.
  for (const [x, z] of [
    [-1.87, -12.25],
    [1.89, -20.1],
    [0, -42],
  ]) {
    benches(s, x, z)
    panel(s, shade, x, 0.025, z, 1.8, 4.5, 0, -half)
    obstacle(x, 0.52, z, 0.72, 1.06, 2.53)
  }
  for (const k of [-1, 1])
    box(s, steel, k * 0.99, 5.17, -18, 0.041, 1.36, 0.041)
  box(s, 0x060909, 0, 4.57, -18, 2.86, 0.51, 0.178)
  panel(s, amber, 0, 4.57, -17.905, 2.74, 0.433)
  suspended(3.43, -18, name)

  suspended(5.38, 2, exit)
  panel(s, name, 0, 5.45, 2.103, 3.65, 0.65)
  panel(s, name, 0, 6.89, 21.074, 2.56, 0.373, Math.PI)
  box(s, 0x071625, 0, 2, -81, 14, 9, 1)
  // End wall under the mezzanine between the tracks; the trains run on into
  // two dark tunnels (lit by passing strip lights) instead of a wall.
  box(s, 0x222633, 0, 1, 13.61, 6.6, 5, 0.3)
  for (const k of [-1, 1]) {
    const far = 13.6,
      len = 120,
      mid = far + len / 2
    box(s, 0x15191e, k * 3.4, 1.2, mid, 0.2, 4.8, len)
    box(s, 0x15191e, k * 6.75, 1.2, mid, 0.2, 4.8, len)
    box(s, 0x101317, k * 5.05, 3.62, mid, 3.5, 0.16, len)
    box(s, 0x1c2631, 4.99 * k, -1.05, mid + 4, 3.4, 0.4, len - 8)
    for (const q of [-1, 1]) {
      box(s, 0x555e65, 4.95 * k + q * 0.73, -0.69, mid + 4, 0.12, 0.2, len - 8)
      box(s, silver, 4.95 * k + q * 0.73, -0.58, mid + 4, 0.075, 0.025, len - 8)
    }
    for (let z = far + 6; z < far + len; z += 9)
      box(s, tubeLight, k * 6.6, 2.5, z, 0.05, 0.07, 1.4)
  }
  // Kedzie stair between two working escalators, all inside the platform
  // edge (|x| 3.15), with walkable porches off the mezzanine beside them.
  const tread = STAIR * 2 + 0.04
  for (let i = 0; i < 24; i++) {
    const h = (i + 1) / 6,
      z = i / 3 + 1 / 6
    box(s, cladding, 0, h - 0.096, z, tread, 0.19, 0.34)
    panel(s, step, 0, h + 0.001, z, tread - 0.02, 0.33, 0, -half)
    panel(s, step, 0, h - 0.084, z - 0.171, tread, 0.17, Math.PI)
    repeat(s, 'Lip', 0, h, z, 0, tread / 4.394)
  }
  for (const k of [-1, 1]) {
    // Escalator truss and its skirt, under the moving steps.
    box(s, 0x586571, k * ESCALATOR, 1.62, 4.07, 1.16, 0.39, 9.011).rotation.x =
      -0.464
    box(s, 0x1d2329, k * ESCALATOR, 1.86, 4.07, 1.02, 0.05, 9.011).rotation.x =
      -0.464
    // Folded stainless trim between the stair stringer and escalator.
    box(s, steel, k * 1.94, 2.036, 4, 0.2, 0.14, 8.944).rotation.x = -0.463648
    // Porch slab, flush with the mezzanine floor.
    box(s, 0x222f3c, k * 4.905, 3.78, 4.5, 3.43, 0.44, 7)
    panel(s, polish, k * 4.905, 4.002, 4.5, 3.43, 7, 0, -half)
  }
  box(s, 0x515b62, 0, 3.77, 15, 13.3, 0.44, 14)
  for (let i = 0; i < 2; i++)
    for (const k of [-1, 1]) {
      panel(s, polish, k * 3.33, 4, 11.4 + 6.8 * i, 6.65, 6.8, 0, -half)
      panel(s, ceramic, k * 6.64, 5.4, 10.57 + 7.54 * i, 7.54, 5, -k * half)
    }
  box(s, 0x898f94, 0, 7.35, 3.4, 13.4, 0.3, 6.8)
  box(s, 0x969c9f, 0, 6.6, -0.02, 13.3, 1.2, 0.15)
  for (const k of [-1, 1]) {
    box(s, 0x848b95, 6.65 * k, 6.66, 3.4, 0.18, 1.07, 6.8)
    box(s, 0x444c55, 5 * k, 1.6, 12.9, 3.3, 4.5, 1.4)
  }
  box(s, concrete, 0, 7.35, 14.25, 13.4, 0.3, 15.5)
  for (let j = 0; j < 13; j++) repeat(s, 'Canopy', 0, 0, 0.84 + 1.68 * j)
  repeat(s, 'Bridge', 0, 0, 15.55)
  const arrow = texture(128, 128, (c) => {
    c.lineWidth = 14
    c.strokeStyle = '#66ffd1'
    c.beginPath()
    c.moveTo(18, 49)
    c.lineTo(64, 90)
    c.lineTo(110, 49)
    c.stroke()
  })
  const icon = new T.MeshBasicMaterial({
    map: arrow,
    transparent: true,
    depthWrite: false,
  })
  for (let j = 0; j < 6; j++)
    for (const k of [-1, 1]) {
      panel(
        s,
        icon,
        (j - 2.5) * 1.41,
        6.047,
        15.55 + k * 0.247,
        0.258,
        0.258,
        k === 1 ? 0 : Math.PI,
      )
    }
  box(s, 0x98928a, 0, 5.47, 21.45, 13.5, 3, 0.3)
  for (let i = -3; i <= 3; i++) {
    const x = i * 1.41
    obstacle(x, 4.6, 15.55, 0.43, 1.2, 1.51)
  }
  for (const k of [-1, 1]) {
    panel(
      s,
      k === 1 ? gates : exit,
      0,
      6.388,
      15.55 + k * 0.202,
      3.59,
      0.327,
      k === 1 ? 0 : Math.PI,
    )
    const direction = label(
      k === 1 ? 'Exit  •  Kedzie Ave' : 'Blue Line   /   Trains',
      '#0b1c28',
      '#f8feff',
      620,
      86,
    )
    panel(s, direction, 3.47 * k, 6.384, 15.344, 1.84, 0.256, Math.PI)
  }
  for (const k of [-1, 1]) {
    obstacle(k * 5.68, 5, 15.55, 1.72, 2.7, 2.4)
    obstacle(6.35 * k, 5.02, 13.36, 0.49, 2.05, 1.76)
    prop(5.68 * k, 4, 12, 'pane')
    prop(1.88 * k, 4, 11.1, 'wood')
    prop(k * 2.47, 0, -17, 'bin')
  }
  obstacle(-2.13, 1.5, -11.18, 0.33, 3, 0.25)
  obstacle(2.15, 1.5, -19.04, 0.33, 3, 0.25)
  prop(-2.55, 0, -5, 'ad')
  prop(2.35, 0, -13, 'ad')
  prop(-1.6, 0, -22, 'wood')
  prop(-2.75, 0, -7.4, 'bin')
  for (const k of [-1, 1]) {
    panel(
      s,
      label('Customer Assistance', '#0b1f30', '#ffffff', 560, 91),
      k * 5.68,
      6.477,
      14.307,
      1.38,
      0.217,
      Math.PI,
    )
    box(s, 0xbb1c15, 6.48 * k, 5.26, 17.2, 0.21, 1.4, 0.61)
    for (let i = 0; i < 5; i++) {
      box(s, 0xd9180b, k * 4.18, 4.014, 10.44 + i * 0.519, 0.174, 0.015, 0.38)
    }
    halo(s, k * 4.19, 6.19, 19.92, 6.7, 4.6, 0xccedff, 0.17)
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
  // Isolate debris placement from the random stream for material grain.
  let litterSeed = 707
  function debris() {
    litterSeed = (litterSeed * 16807) % 2147483647
    return litterSeed / 2147483647
  }
  for (let j = 0; j < 21; j++) {
    const z = -debris() * 30,
      x = (debris() - 0.5) * 6
    box(
      s,
      j % 4 ? 0x413b39 : 0xeee1ba,
      x,
      0.014,
      z,
      0.03 + debris() * 0.12,
      0.01,
      0.024 + debris() * 0.12,
    ).rotation.y = debris() * 5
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

    box(s, 0x1d2d3a, 4.82 * k, 5.2, 12, 0.09, 2.4, 0.12)
    box(s, 0x1d2d3a, 5.66 * k, 6.37, 12, 1.75, 0.12, 0.12)
  }
  panel(s, ceramic, 0, 5.62, 21.285, 13.29, 4.9, Math.PI)
  for (let j = 0; j < 2; j++) {
    const x = (j ? 1 : -1) * 4.2
    box(s, dark, x, 5.45, 20.94, 2.56, 2.9, 0.21)
    panel(s, canopy, x, 5.51, 20.82, 2.42, 2.64, Math.PI)
    for (let i = 0; i < 7; i++) {
      box(s, granite, x, 4 + i * 0.118, 18.79 + i * 0.295, 2.39, 0.17, 0.308)
      box(s, white, x, 4.083 + i * 0.118, 18.66 + i * 0.295, 2.32, 0.015, 0.045)
    }
    repeat(s, 'Return', x, 4, 19.84)
    obstacle(x, 5, 19.95, 2.69, 2.48, 2.55)
    panel(s, exit, x, 6.62, 20.73, 2.33, 0.39, Math.PI)
    halo(s, x, 6.37, 20.26, 4.1, 3.3, 0xfce9c3, 0.2)
  }
  for (const p of props) {
    const m = panel(p.group, shade, 0, 0.021, 0, 2.35, 1.35, 0, -half)
    m.renderOrder = -1
  }
  if (import.meta.env.DEV && location.search.includes('bakeStation')) {
    const occluder = new T.ShaderMaterial()
    for (const [x, y, z, w, h, d] of [
      ...Array.from({ length: 7 }, (_, i) => [
        (i - 3) * 1.41,
        4.531,
        15.55,
        0.362,
        1.061,
        1.426,
      ]),
      ...[-1, 1].flatMap((k) => [
        [5.68 * k, 4.55, 15.55, 1.7, 1.1, 2.326],
        [5.68 * k, 6.516, 15.55, 1.773, 0.32, 2.351],
        [6.359 * k, 5.01, 13.34, 0.46, 2.02, 1.756],
        [2.755 * k, 5.5, 20.85, 0.398, 2.97, 0.599],
      ]),
      [0, 6.381, 15.55, 9.54, 0.444, 0.354],
    ]) {
      const proxy = new T.Mesh(
        new T.BoxGeometry(w, h, d).translate(x, y, z),
        occluder,
      )
      proxy.userData.castBake = true
      s.add(proxy)
    }
  }
  batchHalos(s)
  bake(s)
  // Moving steps live outside the baked, lightmapped station group.
  runEscalators = escalators(scene)
  lightStation(
    s,
    [flicker, luminous, tubeLight],
    [route, print, ...ads, ...campaign, sign],
  )
}
