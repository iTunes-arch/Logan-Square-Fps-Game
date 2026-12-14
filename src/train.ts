import { repeat } from './depot'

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
const ironTrim = 0x313942
const runSign = label('017', '#14130f', '#ffb854', 192, 72)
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
const tint = texture(256, 256, (c, w, h) => {
  grad(c, ['#071326', '#3e5f7e', '#182a43', '#07142a', '#010818'])
  c.fillStyle = '#d4f0fe5a'
  for (let i = 0; i < 7; i++) c.fillRect(0, 40 + i * 8, w, 3)
  noise(c, 8)
})
distress(brushed, 3, 1, 0.33)
patina(brushed, 3, 1, 0.68)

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
export function buildTrain(next: string) {
  const interiorLED = label('NEXT   •   ' + next.toUpperCase(), '#100e0d', '#ff9f21', 576, 62)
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
    repeat(body, 'Crown', 0, 0, z)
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
        repeat(d, i ? 'DoorA' : 'DoorB', -1.397, 0, wz, -half)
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
      repeat(body, 'Flutes', -1.397, 0, cz, -half, len)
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
        }
        repeat(body, 'Sash', -1.406, 0, wz, -half, w - 0.134)
        panel(body, tint, -1.41, 1.84, wz, w - 0.195, 1.007, -half)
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
        repeat(body, 'Settee', 0, 0, wz, 0)
      }
    }
    panel(body, id, -1.405, 2.61, z + 6.6, 0.51, 0.23, -half)
    windowPanel(logo, -1.412, 0.69, z + 6.68, 0.47, 0.47, 0.234, -half)
    panel(body, dest, -1.406, 2.61, z, 1.27, 0.26, -half)
    box(body, ironTrim, -1.392, 0.043, z, 0.05, 0.077, 14.59)
  }
  repeat(body, 'Cab', 0, 0, 0)
  panel(body, dest, 0, 2.796, 0.199, 0.821, 0.221)
  panel(body, id, 0, 0.852, 0.226, 0.356, 0.143)
  panel(body, runSign, -0.819, 2.289, 0.201, 0.379, 0.154)
  halo(train, 0, 2.8, 0.26, 1.15, 0.61, 0x64bcff, 0.42)
  for (const k of [-1, 1]) {
    halo(train, k * 0.664, 0.713, 0.276, 2.02, 2.02, 0xffb35d, 0.55)
    halo(train, k * 0.664, 0.713, 0.274, 0.645, 0.645, 0xffedbc, 0.99)
    halo(train, k * 1.096, 2.75, 0.234, 0.42, 0.42, 0xff3020, 0.7)
  }
  batchHalos(train)
  bake(body)
  doors.forEach(bake)
  body.parent!.traverse((m) => {
    if (m instanceof T.Mesh && [brushed, tint].includes(m.material.map)) {
      m.material.customProgramCacheKey = () => 'side-finish'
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
        float fresnel=pow(1.-abs(eye.x),3.);
        float bands=.5+.5*cos((carPos.z-eye.z*3.7)*5.546);
        float shine=pow(bands,5.)*(.5+.5*sin(7.*eye.y));
        float station=1./(1.+pow(abs(mod(carPos.z+eye.z*1.5,6.8)-3.4)*.68,2.));
        float edge=1.-smoothstep(.04,.53,abs(carPos.y-.23+.22*eye.y));
        diffuseColor.rgb=diffuseColor.rgb*(.65+.16*bands+.21*station)+vec3(1.,.9,.76)*(.071*fresnel+.078*shine);
        diffuseColor.rgb+=vec3(.005,.155,.275)*edge*(.38+fresnel*.61);
        diffuseColor.rgb+=vec3(.17,.106,.067)*station*smoothstep(.6,2.8,carPos.y);
        float roof=sin(eye.y*9.+carPos.y*2.1+eye.x*1.74);
        float glint=smoothstep(.87,1.,roof)*(.02+.14*bands);
        diffuseColor.rgb+=vec3(1.,.94,.86)*glint;
        diffuseColor.rgb*=.73+.27*smoothstep(-28.,-21.,carPos.z);

        `,
          )
      }
    }
    if (m instanceof T.Mesh && m.material.map === tint) {
      m.material.transparent = true
      m.material.opacity = 0.32
      m.material.depthWrite = false
    }
  })
}
