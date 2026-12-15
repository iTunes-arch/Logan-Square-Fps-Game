// Decode the shipped viewmodels (meshopt) to plain JSON so the Blender
// arsenal build can line new weapons up with the existing hands and sights.
import { readFileSync, writeFileSync } from 'fs'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
const [src, out] = process.argv.slice(2)
const buf = readFileSync(src)
await MeshoptDecoder.ready
new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length), '', (g) => {
  const meshes = {}
  g.scene.traverse((o) => {
    if (!o.isMesh) return
    const geo = o.geometry
    const get = (a, n) => Array.from({ length: a.count * n }, (_, i) => a.getComponent(Math.floor(i / n), i % n))
    meshes[o.name] = {
      position: get(geo.attributes.position, 3),
      color: get(geo.attributes.color, 4),
      index: Array.from(geo.index.array),
    }
  })
  writeFileSync(out, JSON.stringify(meshes))
})
