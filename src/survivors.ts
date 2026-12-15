// The three survivors: rigged people built in Blender from the CC0
// MakeHuman base mesh (tools/survivors/build.py), posed here bone by bone.
// Each bone is aimed at a direction in the body's own space, so the poses
// read the same whatever the skeleton's rest axes are.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import * as T from 'three'
import url from './survivors.glb?url'

const file = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url)

const name = (s: string) => T.PropertyBinding.sanitizeNodeName(s)
const up = new T.Vector3(0, 1, 0)

// A soft contact shadow under the feet.
const blob = (() => {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')!
  const r = g.createRadialGradient(32, 32, 2, 32, 32, 31)
  r.addColorStop(0, 'rgba(0,0,0,0.55)')
  r.addColorStop(0.55, 'rgba(0,0,0,0.3)')
  r.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = r
  g.fillRect(0, 0, 64, 64)
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  return t
})()

for (const node of file.scene.children) {
  node.position.set(0, 0, 0)
  node.traverse((m) => {
    if (!(m instanceof T.Mesh)) return
    m.castShadow = true
    m.frustumCulled = false
    const mat = m.material as T.MeshStandardMaterial
    mat.envMapIntensity = 0.7
    // gltfpack keeps material names: s0_skin, s0_jacket, eye...
    if (mat.name === 'eye') mat.roughness = 0.12
    if (mat.name.endsWith('skin')) mat.roughness = 0.58
    // Open hems and collars: show the garment's inside, not the void.
    if (/jacket|pants/.test(mat.name)) mat.side = T.DoubleSide
  })
}

interface Rig {
  bones: Map<string, T.Bone>
  rest: Map<T.Bone, T.Quaternion>
  // Direction each bone points (head to child) in its own frame at rest.
  axis: Map<T.Bone, T.Vector3>
}

function rig(root: T.Object3D): Rig {
  const bones = new Map<string, T.Bone>()
  const rest = new Map<T.Bone, T.Quaternion>()
  const axis = new Map<T.Bone, T.Vector3>()
  root.traverse((b) => {
    if (!(b instanceof T.Bone)) return
    // The loader keeps names unique across the file: root, root_1, root_2.
    bones.set(b.name.replace(/_\d+$/, ''), b)
    rest.set(b, b.quaternion.clone())
  })
  for (const b of rest.keys()) {
    const child = b.children.find((c) => c instanceof T.Bone)
    axis.set(b, child ? child.position.clone().normalize() : up.clone())
  }
  return { bones, rest, axis }
}

const qa = new T.Quaternion(),
  qb = new T.Quaternion(),
  qc = new T.Quaternion(),
  va = new T.Vector3(),
  vb = new T.Vector3()

// Model-space rotation of a bone: product of its ancestors' local rotations.
function worldQ(b: T.Object3D, out: T.Quaternion) {
  out.identity()
  for (let p: T.Object3D | null = b; p && p instanceof T.Bone; p = p.parent)
    out.premultiply(p.quaternion)
  return out
}

// Turn a bone (from rest) so it points along dir in model space.
function aim(r: Rig, b: T.Bone | undefined, dir: T.Vector3, amount = 1) {
  if (!b) return
  b.quaternion.copy(r.rest.get(b)!)
  worldQ(b, qa)
  va.copy(r.axis.get(b)!).applyQuaternion(qa)
  qb.setFromUnitVectors(va, vb.copy(dir).normalize())
  qb.slerp(qc.identity(), 1 - amount)
  // local' = parent^-1 * delta * parent * local
  worldQ(b.parent!, qc)
  const inv = qc.clone().invert()
  b.quaternion.premultiply(qc).premultiply(qb).premultiply(inv)
}

// Rotate a bone about a model-space axis on top of its current pose.
function turn(b: T.Bone | undefined, ax: T.Vector3, angle: number) {
  if (!b) return
  worldQ(b.parent!, qc)
  qb.setFromAxisAngle(ax, angle)
  const inv = qc.clone().invert()
  b.quaternion.premultiply(qc).premultiply(qb).premultiply(inv)
}

const X = new T.Vector3(1, 0, 0),
  Y = new T.Vector3(0, 1, 0),
  Z = new T.Vector3(0, 0, 1)
const dir = (x: number, y: number, z: number) => new T.Vector3(x, y, z)

export function survivor(i: number) {
  const g = new T.Group()
  const body = clone(file.scene.children[i % file.scene.children.length])
  g.add(body)
  const shadow = new T.Mesh(
    new T.PlaneGeometry(0.95, 0.75),
    new T.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false }),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = 0.012
  shadow.renderOrder = -1
  g.add(shadow)
  g.userData = { rig: rig(body), style: i % 3, stress: 0, look: 0 }
  return g
}

const tmp = new T.Vector3()
function bone(r: Rig, n: string) {
  return r.bones.get(name(n)) ?? r.bones.get(n)
}

// Breathing, weight shifts, glances and fear. look is a head turn in radians.
export function pose(g: T.Group, t: number, fear: number, look = 0) {
  const r: Rig = g.userData.rig
  const style: number = g.userData.style
  const stress = (g.userData.stress = T.MathUtils.lerp(g.userData.stress, fear, 0.08))
  const breath = Math.sin(t * (2.6 + stress * 3.2))
  const weight = Math.sin(t * 0.6 + style * 1.7)
  const glance = Math.max(0, Math.sin(t * 0.8 + style * 2.1)) ** 4

  // Spine: a slow sway, a hunch under stress, the chest rising with breath.
  for (const [k, n] of ['spine05', 'spine04', 'spine03', 'spine02', 'spine01'].entries()) {
    const b = bone(r, n)
    if (!b) continue
    b.quaternion.copy(r.rest.get(b)!)
    turn(b, X, 0.012 * breath + stress * 0.06 + (k === 4 ? 0.02 : 0))
    turn(b, Z, 0.012 * weight)
    turn(b, Y, 0.02 * weight)
  }
  // Arms down from the A pose, with a pose per person.
  const hug = style === 1 ? 1 : 0
  const guard = Math.min(1, stress * 1.15)
  for (const s of [1, -1]) {
    const L = s > 0 ? '.L' : '.R'
    const sh = bone(r, 'shoulder01' + L)
    if (sh) {
      sh.quaternion.copy(r.rest.get(sh)!)
      turn(sh, Z, s * (0.02 * breath - 0.06 * guard))
    }
    aim(r, bone(r, 'upperarm01' + L), dir(s * (0.16 + 0.06 * hug), -1, 0.05 + 0.28 * hug + 0.32 * guard))
    const up2 = bone(r, 'upperarm02' + L)
    if (up2) up2.quaternion.copy(r.rest.get(up2)!)
    const fore = hug
      ? dir(-s * 0.85, 0.2, 0.55)
      : dir(s * 0.08, -0.85 + 0.03 * breath, 0.42 + (style === 2 && s < 0 ? 0.3 : 0))
    const scared = dir(-s * 0.35, 0.8, 0.5)
    aim(r, bone(r, 'lowerarm01' + L), tmp.copy(fore).lerp(scared, guard))
    const lo2 = bone(r, 'lowerarm02' + L)
    if (lo2) lo2.quaternion.copy(r.rest.get(lo2)!)
    // Relax the splayed fingers into a loose fist.
    for (let f = 1; f <= 5; f++)
      for (let j = 1; j <= 3; j++) {
        const b = bone(r, `finger${f}-${j}${L}`)
        if (!b) continue
        b.quaternion.copy(r.rest.get(b)!)
        b.rotateX(f === 1 ? 0.25 : 0.45 + 0.35 * guard)
      }
    // Knees give a little under fear.
    const leg = bone(r, 'upperleg01' + L)
    const shin = bone(r, 'lowerleg01' + L)
    if (leg && shin) {
      leg.quaternion.copy(r.rest.get(leg)!)
      shin.quaternion.copy(r.rest.get(shin)!)
      const bend = 0.04 + stress * 0.22 + 0.04 * s * weight
      turn(leg, X, -bend)
      turn(shin, X, bend * 2)
    }
  }
  // Head: look where told, glance about, flinch under fear.
  const neck = bone(r, 'neck01')
  const head = bone(r, 'head')
  if (neck) {
    neck.quaternion.copy(r.rest.get(neck)!)
    turn(neck, Y, 0.4 * look)
    turn(neck, X, 0.05 + stress * 0.12)
  }
  if (head) {
    head.quaternion.copy(r.rest.get(head)!)
    turn(head, Y, 0.5 * look + 0.35 * glance * (style === 1 ? -1 : 1) + 0.12 * Math.sin(5 * t) * stress)
    turn(head, X, -0.04 + 0.02 * Math.cos(t * 1.3))
  }
  // Sink a little at the knees.
  g.children[0].position.y = -stress * 0.05
}
