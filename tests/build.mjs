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
  ]) {
    const file = sw.match(
      new RegExp('assets/' + key + '-[a-zA-Z0-9_-]+\\.webp'),
    )?.[0]
    assert.ok(file && existsSync('dist/' + file), key)
  }
})
