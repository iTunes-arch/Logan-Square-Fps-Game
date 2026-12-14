import * as T from 'three'
import surfaces from './surfaces.webp'
import { texture, grad, noise, rnd } from './art'

// Blend the material scans into the original light maps once, off the render loop.
const sheet = new Image()
sheet.src = surfaces
const ready = sheet.decode().catch(() => null)
export function distress(
  target: T.Texture,
  index: number,
  count: number,
  strength: number,
) {
  ready.then((result) => {
    if (result === null) return
    const cv = target.image as HTMLCanvasElement
    const c = cv.getContext('2d')!
    c.save()
    c.globalAlpha = strength
    c.globalCompositeOperation = 'multiply'
    const tile = sheet.width / 2
    for (let j = 0; j < count; j++)
      for (let i = 0; i < count; i++) {
        const w = cv.width / count,
          h = cv.height / count
        c.save()
        c.translate((i + (i % 2)) * w, (j + (j % 2)) * h)
        c.scale(i % 2 ? -1 : 1, j % 2 ? -1 : 1)
        c.drawImage(
          sheet,
          (index % 2) * tile + 6,
          Math.floor(index / 2) * tile + 6,
          tile - 12,
          tile - 12,
          0,
          0,
          w + 0.2,
          h + 0.2,
        )
        c.restore()
      }
    c.restore()
    target.needsUpdate = true
  })
}
export const concrete = texture(512, 512, (c) => {
  grad(c, ['#79889a', '#aec7ce', '#e5e0d3', '#c1bcb2', '#6e7781'], true)
  noise(c, 13)
})
distress(concrete, 2, 1, 0.58)
export const timber = texture(512, 96, (c, w, h) => {
  grad(c, ['#473528', '#bd8758', '#cba376', '#bc8854', '#8b532d', '#382419'])
  for (let i = 0; i < 500; i++) {
    c.fillStyle = 'rgba(54,17,9,' + rnd() * 0.21 + ')'
    c.fillRect(rnd() * w - 125, rnd() * h, 50 + rnd() * 277, 0.25 + rnd() * 1.2)
  }
  noise(c, 30)
})
distress(timber, 2, 1, 0.48)
export const alloy = texture(512, 512, (c) => {
  grad(
    c,
    ['#526475', '#e0e9ef', '#677684', '#344357', '#92afc1', '#485564'],
    true,
  )
  noise(c, 22)
})
distress(alloy, 3, 1, 0.44)
export const cladding = texture(256, 128, (c) => {
  grad(c, ['#b7c0c6', '#d9e4e7', '#798991'])
  noise(c, 10)
})
distress(cladding, 2, 1, 0.46)

// Project a softened image of the fluorescent bays onto polished terrazzo.
// This has no second camera or offscreen scene render.
export const polish = new T.MeshBasicMaterial()
polish.onBeforeCompile = (s) => {
  s.vertexShader =
    'varying vec3 surfacePoint;\n' +
    s.vertexShader.replace(
      '#include <project_vertex>',
      '#include <project_vertex>\n surfacePoint=(modelMatrix*vec4(transformed,1.)).xyz;',
    )
  s.fragmentShader =
    'varying vec3 surfacePoint;\n' +
    s.fragmentShader.replace(
      '#include <map_fragment>',
      `
 #include <map_fragment>
 vec3 eye=cameraPosition-surfacePoint;
 float scatter=diffuseColor.g-.29;
 vec2 ceiling=surfacePoint.xz-eye.xz*(surfacePoint.y>2.0?3.12:5.74)/max(.25,eye.y);
 float strip=abs(fract(ceiling.y/1.133+scatter*.24)-.5);
 float panel=1.-smoothstep(1.6,3.2,abs(ceiling.x+scatter*.6));
 float pass=1.-smoothstep(24.,30.,abs(ceiling.y));
 float light=mix(.14,1.,smoothstep(.04,.33,strip));
 float angle=1.-clamp(normalize(eye).y,0.,1.);
 float scuff=clamp(.73+scatter*2.1,.05,1.);
 diffuseColor.rgb+=vec3(.55,.76,.98)*panel*light*pass*scuff*(.045+.25*angle*angle);
 diffuseColor.rgb+=vec3(.09,.036,.01)*scuff;
 `,
    )
}
