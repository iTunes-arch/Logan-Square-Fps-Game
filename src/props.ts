import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { bake, box, panel, rod, texture, grad, noise, half } from './art'

// Close-up models get rounded highlights. Keep these materials private to
// the view scene, since the world and train share the flat-color batches.
const grain = texture(512, 512, (c, w, h) => {
  grad(c, ['#b2b2b2', '#bcbcbc', '#bababa'])
  let s = 937
  function rand() {
    s = (s * 16807) % 2147483647
    return s / 2147483647
  }
  for (let i = 0; i < 330; i++) {
    c.strokeStyle = i % 2 ? '#ffffff46' : '#151d27a0'
    c.lineWidth = 0.2 + rand() * 0.8
    const x = rand() * w,
      y = rand() * h
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(x + (rand() - 0.5) * 57, y + rand() * 17)
    c.stroke()
  }
  noise(c, 64)
})
const response = { value: new T.Vector3(1, 1, 1) }
export function setBounce(x: number, z: number, flash: number) {
  const pool = 0.5 + 0.5 * Math.cos((z + 3.4) * 0.924)
  const day = T.MathUtils.smoothstep(z, 9, 19)
  const level = 0.68 + 0.41 * pool + 0.47 * day
  response.value.set(
    level + flash * 0.73,
    level + 0.09 + flash * 0.44,
    level + 0.22 + 0.24 * Math.min(1, Math.abs(x) / 3),
  )
}
export function finishProp(g: T.Group) {
  for (const m of g.children) {
    if (!(m instanceof T.Mesh) || !(m.geometry instanceof T.BoxGeometry))
      continue
    const { x, y, z } = m.scale
    const smallest = Math.min(x, y, z)
    if (smallest < 0.006) continue
    const curved = new RoundedBoxGeometry(
      x,
      y,
      z,
      smallest > 0.045 ? 2 : 1,
      Math.min(0.016, smallest * 0.24),
    )
    m.geometry = mergeVertices(curved)
    m.scale.setScalar(1)
    curved.dispose()
  }
  bake(g)
  for (const m of g.children) {
    if (!(m instanceof T.Mesh) || m.material.transparent) continue
    const paint = m.material.clone()
    m.material = paint
    paint.onBeforeCompile = (shader: T.WebGLProgramParametersWithUniforms) => {
      shader.uniforms.coat = { value: grain }
      shader.uniforms.bounce = response
      shader.vertexShader =
        'varying vec3 pos,norm,localPos;\n' +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          `
      #include <project_vertex>
      pos=mvPosition.xyz;
      norm=normalMatrix*normal;
      localPos=position;
    `,
        )
      shader.fragmentShader =
        'uniform sampler2D coat;uniform vec3 bounce;varying vec3 pos,norm,localPos;\n' +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
      vec3 n=normalize(norm),v=normalize(-pos);
      vec2 p=vec2(localPos.x+localPos.z*.74,localPos.y+localPos.z*.38);
      float wear=texture2D(coat,p*3.5).r;
      vec3 r=reflect(-v,n);
      float edge=pow(1.-max(dot(v,n),0.),3.);
      float softbox=smoothstep(.48,.85,r.y)*(.35+.65*pow(.5+.5*cos(r.z*25.),6.));
      float strip=pow(max(0.,dot(r,normalize(vec3(-.85,.45,-.4)))),24.);
      float fresnel=.018+.24*edge;
      float gloss=(softbox+strip)*(.14+fresnel)*wear;
      vec3 base=outgoingLight;
      float glow=smoothstep(.52,1.,max(max(base.r,base.g),base.b));
      vec3 reflected=vec3(.69,.86,1.)*(gloss+edge*.054);
      outgoingLight=mix((base*(.57+.93*wear)+reflected)*bounce,base,glow);
      #include <opaque_fragment>`,
        )
    }
  }
}
const decal = texture(512, 112, (c, w, h) => {
  c.fillStyle = '#0a1421'
  c.fillRect(0, 0, w, h)
  c.fillStyle = '#fbb241'
  for (let i = 0; i < 6; i++) {
    c.beginPath()
    c.moveTo(i * 20, 8)
    c.lineTo(i * 20 + 14, 8)
    c.lineTo(i * 20 + 4, 32)
    c.lineTo(i * 20 - 10, 32)
    c.fill()
  }
  c.fillStyle = '#c7d2de'
  c.font = 'bold 18px monospace'
  c.fillText('FIELD SERIES    •    CHI  07', 142, 26)
  for (let i = 0; i < 60; i++)
    c.fillRect(8 + i * 5, 44, 1 + (((i * i) % 7) % 4), 42)
  c.font = 'bold 37px monospace'
  c.fillText('LS 043', 339, 81)
  noise(c, 13)
})
export function casing(g: T.Group, arc: boolean) {
  const bright = arc ? 0xff9b2a : 0x49d9ff,
    base = arc ? 0x743c18 : 0x273344
  for (const k of [-1, 1]) {
    box(g, base, 0.071 * k, -0.114, -0.248, 0.042, 0.125, 0.284)
    box(g, 0x101822, 0.094 * k, -0.124, -0.234, 0.009, 0.091, 0.241)
    box(g, bright, 0.098 * k, -0.089, -0.227, 0.006, 0.007, 0.218)
    panel(g, decal, k * 0.099, -0.152, -0.22, 0.152, 0.032, k * half)
    for (let j = 0; j < 5; j++)
      box(
        g,
        0x5c6975,
        k * 0.099,
        -0.113,
        -0.281 + 0.026 * j,
        0.009,
        0.019,
        0.013,
      ).rotation.x = 0.31
    if (arc) {
      for (let j = 0; j < 4; j++)
        rod(
          g,
          j % 2 ? 0xe99843 : 0x253141,
          [k * 0.095, -0.113, -0.5 + j * 0.041],
          [k * 0.095, -0.113, -0.476 + j * 0.041],
          0.051,
        )
    } else {
      box(g, 0x415061, 0.076 * k, -0.075, -0.482, 0.033, 0.063, 0.201)
      for (let j = 0; j < 3; j++)
        box(
          g,
          bright,
          0.094 * k,
          -0.069,
          -0.462 - j * 0.026,
          0.006,
          0.008,
          0.017,
        )
    }
  }
}
