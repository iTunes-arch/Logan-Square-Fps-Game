import { registerFloor } from './reflection'
import { polish } from './finish'
import * as T from 'three'
import atlasURL from './radiance.webp'

const size = 2048
// BoxGeometry and PlaneGeometry both use four independent vertices per face.
// Allocate the same lightmap charts in the game and the offline baker.
export function lightStation(
  station: T.Group,
  emitters: T.Material[],
  prints: T.Texture[],
) {
  const charts = []
  const exportBake =
    import.meta.env.DEV && location.search.includes('bakeStation')
  const triangles: number[][] = []
  const loaded = { value: 0 }
  const map = new T.TextureLoader().load(atlasURL, () => {
    loaded.value = 1
  })
  map.flipY = false
  map.generateMipmaps = false
  map.minFilter = T.LinearFilter
  for (const obj of station.children) {
    if (!(obj instanceof T.Mesh)) continue
    if (exportBake && obj.userData.castBake) {
      const g = obj.geometry,
        p = g.attributes.position,
        idx = g.index.array
      for (let j = 0; j < idx.length; j += 3) {
        const tri: number[] = []
        for (let k = j; k < j + 3; k++)
          tri.push(p.getX(idx[k]), p.getY(idx[k]), p.getZ(idx[k]))
        triangles.push(tri)
      }
    }
    const mat = obj.material
    if (
      !(mat instanceof T.MeshBasicMaterial) ||
      mat.transparent ||
      emitters.includes(mat)
    )
      continue
    const g: T.BufferGeometry = obj.geometry
    const ix = g.index?.array
    if (!ix) continue
    const p = g.getAttribute('position')
    const point = (i: number) => new T.Vector3().fromBufferAttribute(p, i)
    const coords = new T.BufferAttribute(new Float32Array(2 * p.count), 2)
    g.setAttribute('chart', coords)
    if (exportBake)
      for (let j = 0; j < ix.length; j += 3) {
        triangles.push([
          ...point(ix[j]).toArray(),
          ...point(ix[j + 1]).toArray(),
          ...point(ix[j + 2]).toArray(),
        ])
      }
    for (let j = 0; j < ix.length; j += 3) {
      const a = ix[j]
      if (
        ix[j + 1] !== a + 2 ||
        ix[j + 2] !== a + 1 ||
        ix[j + 3] !== a + 2 ||
        ix[j + 4] !== a + 3 ||
        ix[j + 5] !== a + 1
      )
        continue
      j += 3
      const o = point(a),
        u = point(a + 1).sub(o),
        v = point(a + 2).sub(o)
      if (
        Math.max(o.z, o.z + u.z, o.z + v.z) < -41 ||
        Math.max(u.length(), v.length()) > 35
      )
        continue
      const color = g.getAttribute('color')
      if (color && color.getY(a) > 0.91 && color.getZ(a) > 0.91) continue
      const width = Math.round(u.length() * 1000),
        height = Math.round(v.length() * 1000)
      if (width * height < 6800) continue
      const density = o.z < -28 ? 0.008 : 0.019
      const w = Math.ceil(width * density) + 1,
        h = Math.ceil(height * density) + 1
      charts.push({ a, o, u, v, w, h, coords })
    }
    const lit = mat.clone()
    lit.customProgramCacheKey = () => mat.customProgramCacheKey() + '-radiance'
    lit.onBeforeCompile = (shader, renderer) => {
      shader.uniforms.inkLimit = {
        value: mat.map && prints.includes(mat.map) ? 1.07 : 4,
      }
      shader.uniforms.loadedMap = loaded
      shader.uniforms.radiance = { value: map }
      shader.vertexShader =
        'attribute vec2 chart;varying vec2 atlasUV;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\n atlasUV=chart;',
        )
      shader.fragmentShader =
        'uniform float loadedMap,inkLimit; uniform sampler2D radiance; varying vec2 atlasUV;\n' +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
        vec3 lux=texture2D(radiance,atlasUV).rgb*2.;
        outgoingLight*=mix(vec3(1.),min(lux*lux,vec3(inkLimit)),loadedMap*step(.0001,atlasUV.x));
        #include <opaque_fragment>`,
        )
      mat.onBeforeCompile(shader, renderer)
    }
    obj.material = lit
    if (mat === polish) registerFloor(lit)
  }
  charts.sort((a, b) => b.h - a.h)
  let x = 1,
    y = 1,
    row = 0
  const data: number[][] = []
  for (const { a, o, u, v, w, h, coords } of charts) {
    if (x + w + 1 > size) {
      x = 1
      y += row + 2
      row = 0
    }
    if (y + h + 1 > size)
      throw new Error(
        'Station lightmap overflow at row ' +
          y +
          ' of ' +
          charts.length +
          ' charts',
      )
    row = Math.max(row, h)
    for (let i = 0; i < 4; i++)
      coords.setXY(
        a + i,
        (x + 0.5 + (i % 2) * (w - 1)) / size,
        (y + 0.5 + (i >> 1) * (h - 1)) / size,
      )
    if (exportBake)
      data.push([x, y, w, h, ...o.toArray(), ...u.toArray(), ...v.toArray()])
    x += w + 2
  }
  if (exportBake)
    Object.assign(window, {
      bakeData: [triangles.length, ...triangles, ...data]
        .map((v) =>
          Array.isArray(v)
            ? v.map((n) => Math.round(n * 10000) / 10000).join(' ')
            : v,
        )
        .join('\n'),
      rows: y + row,
    })
}
