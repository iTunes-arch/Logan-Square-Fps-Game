import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'

const read = (path) => readFileSync('dist/' + path, 'utf8')
test('Pages paths and PWA files resolve', () => {
  const html = read('index.html')
  const base = '/Logan-Square-Fps-Game/'
  const links = [...html.matchAll(/(?:href|src)="([^"]+)"/g)].map(
    (match) => match[1],
  )
  assert.ok(links.includes(base + 'manifest.webmanifest'))
  assert.ok(links.some((link) => link.endsWith('.js')))
  for (const link of links) {
    assert.ok(link.startsWith(base))
    assert.ok(existsSync('dist/' + link.slice(base.length)), link)
  }
  const manifest = JSON.parse(read('manifest.webmanifest'))
  assert.equal(manifest.start_url, base)
  for (const icon of manifest.icons) assert.ok(existsSync('dist/' + icon.src))
  assert.match(read('sw.js'), /index\.html/)
})

test('game launch controls and offline assets ship together', () => {
  const html = read('index.html')
  for (const id of [
    'world',
    'start',
    'team',
    'wave',
    'quality',
    'metrics',
    'keys',
  ]) {
    assert.ok(html.includes('id="' + id + '"'), id)
  }
  const sw = read('sw.js')
  const assets = [...html.matchAll(/assets\/[\w.-]+\.(?:js|css)/g)]
  assert.ok(assets.length >= 2)
  for (const asset of assets) assert.ok(sw.includes(asset[0]), asset[0])
  assert.match(sw, /\.woff2/)
})

test('offline cache includes all character and environment textures', () => {
  const sw = read('sw.js')
  for (const key of [
    'infected',
    'passengers',
    'jackets',
    'fabric',
    'surfaces',
    'canopy',
    'posters',
    'mosaic',
    'radiance',
    'chicago',
    'city',
    'heritage',
  ]) {
    const file = sw.match(
      new RegExp('assets/' + key + '-[a-zA-Z0-9_-]+\\.(?:webp|avif)'),
    )?.[0]
    assert.ok(file && existsSync('dist/' + file), key)
  }
})

test('V7 ships the complete foreground set, Ultra mode and the offline models', () => {
  const html = read('index.html')
  assert.match(html, /LOGAN SQUARE · V7/)
  assert.match(html, /value="1080"/)
  const file = read('sw.js').match(/assets\/heritage-[\w-]+\.glb/)?.[0]
  assert.ok(file)
  const model = readFileSync('dist/' + file)
  assert.equal(model.readUInt32LE(0), 0x46546c67)
  const json = JSON.parse(
    model.subarray(20, 20 + model.readUInt32LE(12)).toString(),
  )
  for (const name of ['sleeve', 'look0', 'look1', 'look2', 'look3']) {
    assert.ok(
      json.nodes.some((n) => n.name === name),
      name,
    )
  }
})

test('Blender scenery and cast keep their paired LODs and offline dependencies', () => {
  const sw = read('sw.js')
  for (const key of ['depot', 'cast']) {
    const file = sw.match(new RegExp('assets/' + key + '-[\\w-]+\\.glb'))?.[0]
    assert.ok(file, key)
    const bytes = readFileSync('dist/' + file)
    const gltf = JSON.parse(
      bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString(),
    )
    assert.ok(gltf.extensionsRequired.includes('EXT_meshopt_compression'))
    const names = new Set(gltf.nodes.map((n) => n.name))
    if (key === 'depot') {
      for (const name of [
        'Cab',
        'Sash',
        'Bay',
        'Fare',
        'Canopy',
        'Lip',
        'Gusset',
        'Settee',
        'Office',
        'Basket',
      ]) {
        assert.ok(names.has(name) && names.has(name + 'Low'), name)
      }
      for (const name of [
        'Bridge',
        'Return',
        'Crown',
        'DoorA',
        'DoorB',
        'Poster',
        'Call',
        'Trestle',
        'Pier',
        'Vend',
        'Flutes',
        'Junction',
        'Wear0',
        'Wear1',
        'Wear2',
        'Wear3',
        'Fascia',
      ])
        assert.ok(names.has(name), name)
    } else {
      const high = [...names].filter((n) => !n.endsWith('Far'))
      assert.equal(high.length, 44)
      for (const name of high) assert.ok(names.has(name + 'Far'), name)
    }
  }
  // The KTX2 transcoder ships once, bundled next to the loader.
  for (const kind of ['js', 'wasm']) {
    const file = sw.match(new RegExp('assets/basis_transcoder-[\\w-]+\\.' + kind))?.[0]
    assert.ok(file && existsSync('dist/' + file), kind)
  }
  assert.match(sw, /assets\/grain-[\w-]+\.ktx2/)
  for (const key of ['probe', 'hall'])
    assert.ok(sw.includes('assets/' + key + '-'))
})

test('comparison is separate from the offline game and has nine real pairs', () => {
  assert.doesNotMatch(read('sw.js'), /comparison\/\w+[67]\.jpg/)
  const page = read('compare.html')
  for (const view of [
    'reference',
    'platform',
    'car',
    'stairs',
    'exit',
    'hall',
    'gates',
    'people',
    'close',
  ]) {
    assert.ok(page.includes("'" + view + "'"))
    const pair = [6, 7].map((v) =>
      readFileSync('dist/comparison/' + view + v + '.jpg'),
    )
    assert.ok(pair.every((data) => data.readUInt16BE(0) === 0xffd8))
    assert.ok(!pair[0].equals(pair[1]), view)
  }
})

test('California ships its station model and lightmaps offline', () => {
  const sw = read('sw.js')
  for (const name of ['california', 'lm-core', 'lm-far', 'lm-ground'])
    assert.match(sw, new RegExp('assets/' + name + '-[\\w-]+\\.(?:glb|webp|avif)'), name)
})

test('Western ships its station model and lightmaps offline', () => {
  const sw = read('sw.js')
  for (const name of ['western', 'lm-core', 'lm-far', 'lm-ground', 'skyline-c', 'deco-c'])
    assert.match(sw, new RegExp('assets/' + name + '-[\\w-]+\\.(?:glb|webp|avif)'), name)
})

test('station switch and train ride overlay ship in the page', () => {
  const html = read('index.html')
  for (const id of ['station', 'fade', 'stamp', 'clock', 'unit'])
    assert.ok(html.includes('id="' + id + '"'), id)
})

test('offline readiness belongs to the worker for this build', () => {
  const { id } = JSON.parse(read('version.json'))
  const file = 'offline-status-' + id + '.js'
  assert.ok(read('sw.js').includes('importScripts("' + file + '")'))
  assert.ok(read(file).includes('LOGAN_OFFLINE_VERSION'))
  assert.ok(read(file).includes(JSON.stringify(id)))
  assert.match(read('index.html'), /id="offline-status"/)
  for (const station of ['logan', 'california', 'western'])
    assert.match(read('sw.js'), new RegExp('assets/' + station + '-[\\w-]+\\.js'))
})
