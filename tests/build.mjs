import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'

const read = path => readFileSync('dist/' + path, 'utf8')
test('Pages paths and PWA files resolve', () => {
  const html = read('index.html')
  const base = '/Logan-Square-Fps-Game/'
  const links = [...html.matchAll(/(?:href|src)="([^"]+)"/g)].map(match => match[1])
  assert.ok(links.includes(base + 'manifest.webmanifest'))
  assert.ok(links.some(link => link.endsWith('.js')))
  for (const link of links) {
    assert.ok(link.startsWith(base))
    assert.ok(existsSync('dist/' + link.slice(base.length)), link)
  }
  const manifest = JSON.parse(read('manifest.webmanifest'))
  assert.equal(manifest.start_url, base)
  for (const icon of manifest.icons) assert.ok(existsSync('dist/' + icon.src))
  assert.match(read('sw.js'), /index\.html/)
})
