import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import peopleURL from './cast.glb?url'
import { place } from './depot'
import * as T from 'three'
import { G, panel, shade, half, texture, noise } from './art'
import infected from './infected.webp'
import passengers from './passengers.webp'
import fabric from './fabric.webp'
import jackets from './jackets.webp'

// Atlas layout: faces above, garment fronts and cloth swatches below.
// One sampler for the whole crowd, including hands, shoes and hair.
const atlas = texture(2048, 2048, (c) => {
  c.fillStyle = '#77695a'
  c.fillRect(0, 0, 2048, 2048)
  c.fillStyle = '#aaa69d'
  c.fillRect(1024, 1024, 1024, 1024)
  for (let i = 1024; i < 2048; i += 3) {
    c.fillStyle = '#ffffff33'
    c.fillRect(i, 1024, 1, 1024)
    c.fillStyle = '#11161a27'
    c.fillRect(1024, i, 1024, 1)
  }
  noise(c, 74)
  c.fillStyle = '#fff'
  c.fillRect(1900, 1900, 148, 148)
})
const ctx = (atlas.image as HTMLCanvasElement).getContext('2d')!
export const portraits = Promise.all(
  [infected, passengers, jackets, fabric].map(async (src, i) => {
    const img = new Image()
    img.src = src
    await img.decode()
    ctx.drawImage(img, (i % 2) * 1024, Math.floor(i / 2) * 1024, 1024, 1024)
    if (i === 3) {
      ctx.fillStyle = '#fff'
      ctx.fillRect(1920, 1920, 128, 128)
    }
    atlas.needsUpdate = true
  }),
)
// Use a patch of the same weathered skin for the close-up fingers.
portraits.then(() => {
  ctx.drawImage(
    atlas.image as HTMLCanvasElement,
    154,
    46,
    135,
    91,
    1852,
    1920,
    152,
    110,
  )
  ctx.fillStyle = '#fff'
  ctx.fillRect(2005, 1920, 43, 128)
  atlas.needsUpdate = true
})
// Stations replace these: slope is the rise per metre in +z under a point,
// offset slides the blob shadow away from the dominant light.
export const terrain: {
  slope: (x: number, z: number, y: number) => number
  offset: (x: number, z: number) => number
} = {
  slope: (_x, z) => (z > 0 && z < 8 ? 0.5 : 0),
  offset: (_x, z) => (z > 10 ? -0.43 : 0.34 * Math.sin((z + 2) * 1.256)),
}
export const cloth = new T.MeshLambertMaterial({
  map: atlas,
  vertexColors: true,
  side: T.DoubleSide,
})
// Overhead light pools change the character tint and rim as each walks
// through the coffered bays. No screen-space pass or real-time shadow map.
export function expressive(shader: { vertexShader: string }) {
  // Each visible face has an independent jaw, brow and eye squeeze.
  shader.vertexShader =
    'attribute vec4 expression;\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
 #include <begin_vertex>
 if(abs(expression.w)>0.5){
   float front=smoothstep(.014,.077,position.z);
   float chin=(1.-smoothstep(.054,.107,position.y))*front;
   transformed.y-=chin*expression.x*.028;
   transformed.z+=chin*expression.x*.007;
   float brow=smoothstep(.17,.19,position.y)*(1.-smoothstep(.193,.224,position.y))*front;
   transformed.y+=brow*expression.y*(.012-.11*abs(position.x));
   float lids=(1.-smoothstep(.012,.038,abs(position.y-.174)))*front;
   transformed.y+=lids*(.174-position.y)*expression.z*.91;
 }
 `,
    )
}
cloth.onBeforeCompile = (shader) => {
  expressive(shader)
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <opaque_fragment>',
    `
   float sheen=pow(max(0.,dot(normal,normalize(vec3(.25,.63,.84)))),14.);
   outgoingLight+=vec3(.14,.115,.09)*sheen*min(1.,diffuseColor.g*8.);
   #include <opaque_fragment>
  `,
  )
  shader.vertexShader = shader.vertexShader.replace(
    '#include <project_vertex>',
    `
 #include <project_vertex>
 vec4 actorPoint=vec4(transformed,1.);
 #ifdef USE_INSTANCING
 actorPoint=instanceMatrix*actorPoint;
 #endif
 actorPoint=modelMatrix*actorPoint;
 float pool=.5+.5*cos((actorPoint.z+2.)*1.25664);
 float warm=pool*clamp(1.23-abs(actorPoint.x)*.24,0.,1.);
 float rim=1.-abs(dot(normalize(transformedNormal),normalize(mvPosition.xyz)));
 vColor.rgb*=mix(vec3(.85,.95,1.08),vec3(1.65,1.39,1.12),warm);
 vColor.rgb+=vec3(.17,.32,.46)*rim*rim*rim*min(1.,vColor.r*3.);
 float cool=smoothstep(.88,1.8,actorPoint.x)*smoothstep(-16.,-3.,actorPoint.z);
 vColor.rgb+=vec3(.19,.137,.074)*cool*max(0.,transformedNormal.y);
 vColor.rgb*=mix(.52,1.,smoothstep(.0,.48,actorPoint.y-clamp(actorPoint.z*.5,.0,4.)));

 `,
  )
}
export function lightCrowd(scene: T.Scene) {
  scene.add(new T.HemisphereLight(0xfffbf1, 0x93add0, 2.18))
  for (const [x, y, z, power, col] of [
    [-3, 6, 4, 2.34, 0xffe7c8],
    [4, 2, -3, 3.02, 0x96d7ff],
  ]) {
    const l = new T.DirectionalLight(col, power)
    l.position.set(x, y, z)
    scene.add(l)
  }
}
// The Blender control cages and clothing folds live under tools/.
// Rendering uses just two distance tiers and one character atlas.
const geometry = new Map<string, T.BufferGeometry>()
const cast = await new GLTFLoader()
  .setMeshoptDecoder(MeshoptDecoder)
  .loadAsync(peopleURL)
cast.scene.traverse((node) => {
  if (node instanceof T.Mesh) {
    geometry.set(node.name, node.geometry)
    node.material.dispose()
  }
})
export const lowerTier = new Map<T.BufferGeometry, T.BufferGeometry>()
function joint(i: number, group: number, n: number) {
  const key = 'P' + i + group + n + 'B'
  const near = geometry.get(key)!,
    far = geometry.get(key + 'Far')!
  if (!near || !far) throw Error('Missing joint ' + key)
  if (group === 0 && n === 1) near.userData.face = far.userData.face = true
  lowerTier.set(near, far)
  return new T.Mesh(near, cloth)
}
function body(i: number) {
  const root = G(),
    torso = G(),
    style = i % 4,
    enemy = i < 4
  torso.position.y = 0.889
  const head = joint(i, 0, 1)
  head.position.set(0, 0.553, 0.048)
  head.scale.set(0.966, 0.952, 0.98)
  torso.add(joint(i, 0, 0), head)
  if (!enemy || style !== 0) place(torso, 'Wear' + style)
  root.add(torso)
  for (const k of [-1, 1]) {
    const leg = G(),
      arm = G(),
      j = k === -1 ? 2 : 4
    leg.add(joint(0, 1, 0), joint(0, 1, 1))
    leg.position.set(k * 0.108, 0.886, 0)
    leg.children[1].position.set(0, -0.405, 0.014)
    arm.position.set(k * 0.228, 1.342, 0.017)
    arm.add(joint(i, j, 0), joint(i, j, 1))
    arm.children[1].position.y = -0.29
    root.add(leg, arm)
  }
  panel(root, shade, 0, 0.028, 0, 1.64, 1.28, 0, -half)
  panel(root, shade, 0, 0.026, 0, 0.79, 1.44, 0, -half)
  const w = [1, 1.075, 0.932, 1.037, 0.92, 0.887, 1.028][i]
  root.scale.set(w, [1, 0.965, 1.034, 0.982, 1.01, 0.949, 1.026][i], w)
  root.userData = { style, enemy }
  return root
}
const models = Array.from({ length: 7 }, (_, i) => body(i))
export function person(i: number) {
  return models[i].clone()
}

function groundShade(g: T.Group) {
  const cast = g.children[6]
  const { x, y, z } = g.position
  cast.rotation.y = -g.rotation.y
  const rise = terrain.slope(x, z, y)
  const stairs = rise !== 0
  cast.rotation.x = -half - Math.atan(rise)
  const offset = terrain.offset(x, z)
  cast.scale.y = 1.21 + Math.abs(offset) * 2
  cast.position.set(
    -Math.sin(g.rotation.y) * offset,
    stairs ? 0.115 + offset * 0.5 : 0.022,
    Math.cos(g.rotation.y) * offset,
  )
  cast.visible = Math.abs(g.rotation.x) < 0.2
}
export function animate(g: T.Group, phase: number, strike = 0) {
  const [torso, l, a, r, b, shadow] = g.children,
    skull = torso.children[1]
  groundShade(g)
  const rise = terrain.slope(g.position.x, g.position.z, g.position.y)
  shadow.rotation.y = -g.rotation.y
  shadow.rotation.x = -half - Math.atan(rise)
  shadow.position.y = rise ? 0.118 : 0.032
  g.userData.jaw = 0.31 * Math.sin(phase * 1.56) + strike * 0.95
  g.userData.brow = -0.8 + 0.34 * Math.sin(phase * 0.71)
  g.userData.squeeze = 0.24 * Math.max(0, Math.cos(phase))
  const sway = Math.cos(phase),
    step = Math.sin(phase),
    style = g.userData.style
  const limp = [0, 0.19, 0.077, 0.24][style],
    lurch = Math.sin(phase * 0.5 + style)
  torso.position.y =
    0.887 + 0.031 * Math.sin(2 * phase) - limp * 0.18 * Math.max(0, step)
  torso.position.x = 0.024 * sway + limp * 0.16 * lurch
  torso.rotation.set(
    0.17 + limp * 0.51 + 0.057 * step + 0.18 * strike,
    0.16 * sway + 0.06 * lurch,
    0.079 * step + limp * 0.34 * sway,
  )
  skull.rotation.set(
    -0.161 - limp * 0.41 + 0.083 * sway + 0.032 * Math.sin(3 * phase),
    -0.17 * sway + 0.075 * Math.sin(0.7 * phase),
    (style % 2 ? -0.13 : 0.129) + 0.055 * step,
  )
  // Gait by kind (userData.kind): runners lean in, take longer strides and
  // pump their arms; brutes stomp, wide and heavy, with a rolling torso.
  const kind = g.userData.kind ?? 0
  const run = kind === 1 ? 1 : 0,
    heavy = kind === 2 ? 1 : 0
  torso.rotation.x += 0.3 * run + 0.12 * heavy
  torso.rotation.z *= 1 + 0.9 * heavy
  torso.rotation.y *= 1 + 0.6 * heavy - 0.4 * run
  skull.rotation.x -= 0.24 * run + 0.08 * heavy
  // Two-link inverse kinematics with a grounded stance phase. Feet advance
  // on alternate half cycles, flexing the knee on the uphill swing.
  const stride = g.userData.stride ?? 1
  const climb = rise !== 0
  const sink = (climb ? 0.112 : 0.054) + strike * 0.054
  const hip =
    0.884 -
    sink -
    (0.021 + 0.03 * heavy + 0.012 * run) * Math.cos(2 * phase) * stride -
    0.022 * limp * step -
    0.04 * run -
    0.02 * heavy
  torso.position.y = hip
  for (const [i, leg] of [l, r].entries()) {
    const side = i ? 1 : -1
    const swing = Math.max(0, step * side)
    const reach =
      (climb ? 0.248 : 0.318) * (1 - (i ? limp : 0.0)) * stride * (1 + 0.28 * run - 0.1 * heavy)
    const forward = -side * reach * sway + (1 - stride) * side * 0.141
    const lift = (climb ? 0.165 : 0.091) * swing * swing * stride * (1 + 0.7 * run + 0.25 * heavy)
    const target = Math.min(
      0.878,
      Math.max(0.4, hip - lift - 0.98 * rise * forward),
    )
    const dist = Math.min(0.884, Math.hypot(target, forward))
    const thigh = 0.405,
      shin = 0.48
    const bend = Math.acos(
      T.MathUtils.clamp(
        (dist * dist - thigh * thigh - shin * shin) / (2 * thigh * shin),
        -1,
        1,
      ),
    )
    leg.position.y = hip
    leg.rotation.set(
      -Math.atan2(forward, target) -
        Math.atan2(shin * Math.sin(bend), thigh + shin * Math.cos(bend)),
      side * 0.082,
      side * (0.043 + 0.084 * (1 - stride) + 0.07 * heavy),
    )
    leg.children[1].rotation.x = bend
  }
  for (const [i, arm] of [a, b].entries()) {
    const sign = i ? 1 : -1
    // Move the shoulder girdle with the rib cage.
    arm.position
      .set(sign * 0.226, 0.442, 0.001)
      .applyEuler(torso.rotation)
      .add(torso.position)

    arm.rotation.set(
      [-0.88, -0.61, -1.04, -0.46][style] +
        (i === style % 2 ? 0.11 : 0) -
        strike * 0.91 +
        sign * sway * 0.44 +
        (i === style % 2 ? 0.181 : -0.135),
      -sign * 0.08,
      sign * (0.158 + 0.101 * step + limp * 0.23),
    )
    arm.children[1].rotation.x =
      -0.43 - 0.239 * Math.sin(phase + sign) - 0.17 * limp
    arm.children[1].rotation.z = 0.16 * sign * Math.cos(phase * 0.75)
    if (run) {
      // Sprinting arms: bent at the elbow, swinging opposite the legs.
      arm.rotation.x = -0.35 + sign * sway * 0.95 - strike * 0.9
      arm.rotation.z = sign * 0.2
      arm.children[1].rotation.x = -1.35 - 0.2 * Math.sin(phase)
    } else if (heavy) {
      // Brutes reach ahead, arms swinging slow and loose from the shoulder.
      arm.rotation.x = -0.95 + sign * sway * 0.18 - strike * 1.2
      arm.rotation.z = sign * (0.3 + 0.08 * step)
      arm.children[1].rotation.x = -0.25 - 0.15 * Math.sin(phase * 0.5 + sign)
    }
  }
}
export function idle(g: T.Group, t: number, fear = 0) {
  groundShade(g)
  const stress = (g.userData.stress = T.MathUtils.lerp(
    g.userData.stress || 0,
    fear,
    0.11,
  ))
  const breath = Math.sin(t * (3 + stress * 3))
  const glance = Math.max(0, Math.sin(t * 0.84 + g.userData.style * 2.1)) ** 4
  g.userData.jaw = 0.07 + 0.1 * breath + stress * (0.55 + 0.25 * breath)
  g.userData.brow = 0.63 + stress * 0.8
  g.userData.squeeze = Math.pow(Math.max(0, Math.sin(2.18 * t)), 170)

  const [torso, , a, , b] = g.children
  torso.position.y = 0.886 + 0.005 * Math.sin(t * 3)
  torso.children[1].rotation.set(
    0.02 + 0.026 * Math.cos(t * 1.4),
    0.167 * Math.sin(t) + 0.51 * glance - 0.18,
    0.03,
  )
  a.rotation.set(-0.42, 0.1, -0.164)
  b.rotation.set(-0.22, -0.1, 0.18)
  a.children[1].rotation.x = -0.85
  b.children[1].rotation.x = -0.19
  const style = g.userData.style
  if (style === 0) {
    a.rotation.x = -0.21
    a.children[1].rotation.x = -0.21
    b.rotation.z = 0.27
    b.children[1].rotation.x = -0.49
  } else if (style === 1) {
    b.rotation.set(-0.69, 0.49, 0.19)
    b.children[1].rotation.x = -1.41
    a.rotation.y = 0.47
    a.children[1].rotation.x = -1.25
  } else {
    a.rotation.set(-0.48, -0.65, -0.12)
    a.children[1].rotation.x = -1.67
    b.rotation.x = -0.12
  }
  const weight = Math.sin(t * 0.72 + style)
  torso.position.x = 0.024 * weight
  g.children[1].rotation.x = 0.075 * weight
  g.children[3].rotation.x = -0.079 * weight
  torso.rotation.y = 0.084 * weight
  torso.rotation.z = 0.043 * (style - 1) + 0.028 * breath
  torso.position.y -= stress * 0.115
  for (const [j, leg] of [g.children[1], g.children[3]].entries()) {
    const bend = 0.09 + stress * 0.95 + 0.045 * (j ? weight : -weight)
    leg.position.y = torso.position.y
    leg.rotation.x -= bend * 0.55
    leg.rotation.z = (j ? 1 : -1) * (0.076 + 0.1 * stress)
    leg.children[1].rotation.x = bend
  }
  torso.rotation.x = 0.08 + stress * 0.24
  torso.children[1].rotation.x -= stress * 0.31
  torso.children[1].rotation.y += 0.14 * Math.sin(6 * t) * stress
  for (const [i, arm] of [a, b].entries()) {
    arm.position
      .set(i ? 0.229 : -0.229, 0.444, 0.018)
      .applyEuler(torso.rotation)
      .add(torso.position)
    arm.rotation.x += 0.056 * breath - (i === style % 2 ? 0.39 : 0) * glance
    arm.rotation.y += Math.sin(t * 2.7 + i) * 0.04
    arm.children[1].rotation.z = (i ? 1 : -1) * (0.17 + 0.21 * glance)
    arm.rotation.x -= stress * (i ? 0.86 : 0.54)
    arm.rotation.z += (i ? -1 : 1) * stress * 0.46
    arm.children[1].rotation.x = Math.max(
      -2.04,
      arm.children[1].rotation.x - stress * (i ? 1.7 : 1.01),
    )
  }
}
