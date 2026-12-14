import * as T from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'

// Capture one of the two terrazzo levels. Project the last capture in world
// space between updates, so turning the camera doesn't drag the image.
const mirror = new Reflector(new T.PlaneGeometry(), {
  textureWidth: 512,
  textureHeight: 288,
  multisample: 0,
  clipBias: 0.0003,
})
mirror.rotation.x = -Math.PI / 2
const target = mirror.getRenderTarget()
target.texture.type = T.UnsignedByteType
target.texture.colorSpace = T.SRGBColorSpace
const shader = mirror.material as T.ShaderMaterial
export const reflection = {
  floorView: shader.uniforms.tDiffuse,
  floorMatrix: shader.uniforms.textureMatrix,
  floorHeight: { value: -1 },
}
const mirrorGroup = new T.Group()
let last = -1
let floor: T.Material
export function registerFloor(m: T.Material) {
  floor = m
}
export function capture(
  renderer: T.WebGLRenderer,
  scene: T.Scene,
  camera: T.PerspectiveCamera,
  t: number,
  high: boolean,
  prepareMirror: () => void,
) {
  const y = camera.position.z > 7.8 ? 4 : 0
  if (!high || camera.position.y < y + 0.15) {
    reflection.floorHeight.value = -1
    return
  }
  if (y === reflection.floorHeight.value && t >= last && t - last < 0.048)
    return
  prepareMirror()
  last = t
  reflection.floorHeight.value = y
  camera.updateMatrixWorld()
  mirror.position.y = y
  mirror.updateMatrixWorld()
  floor.visible = false
  try {
    mirror.onBeforeRender(
      renderer,
      scene,
      camera,
      mirror.geometry,
      shader,
      mirrorGroup,
    )
  } finally {
    floor.visible = true
  }
}
