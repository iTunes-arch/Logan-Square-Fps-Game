import assert from 'node:assert/strict'
import { test } from 'node:test'
import { chromium } from 'playwright'
import { createServer, preview } from 'vite'

const flags = ['--enable-unsafe-swiftshader', '--use-angle=swiftshader']
const launch = () => chromium.launch({ args: flags, executablePath: process.env.CHROMIUM_EXECUTABLE })
const path = '/Logan-Square-Fps-Game/'
const wait = { timeout: 120_000 }
const initialSettings = () => {
  localStorage.setItem('quality', '480')
  localStorage.setItem('sound', 'off')
  localStorage.setItem('controls', 'keys')
}
const origin = (server) => 'http://127.0.0.1:' + server.httpServer.address().port + path

test('production cache supports replay and a saved arrival while fully offline', { timeout: 240_000 }, async (t) => {
  const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
  t.after(() => server.httpServer.close())
  const browser = await launch()
  t.after(() => browser.close())
  const context = await browser.newContext({ viewport: { width: 800, height: 450 } })
  await context.addInitScript(initialSettings)
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))

  const url = origin(server)
  await page.goto(url + '?station=logan')
  await page.locator('#start:enabled').waitFor(wait)
  await page.waitForFunction(() => document.querySelector('#offline-status').dataset.state === 'ready', null, wait)
  console.log('Offline pack ready with the network on')
  await context.setOffline(true)
  await page.reload()
  await page.locator('#start:enabled').waitFor(wait)
  await page.locator('#start').click()
  await page.waitForFunction(() => !document.querySelector('#hud').hidden && /WAVE/.test(document.querySelector('#wave').textContent), null, wait)
  console.log('Logan Square reloaded and entered play offline')

  for (const [to, round] of [['california', 5], ['western', 10]]) {
    // Seed the same session payload the departing train writes. Use the
    // production page only; it has no development test hooks.
    await page.evaluate(([to, round]) => {
      sessionStorage.setItem('ride', JSON.stringify({
        to, dir: 1, round, kills: 14, hp: 73, weapon: 0, grenades: 2,
        ammo: Array(13).fill(7), survivors: [75, 0, 62],
      }))
    }, [to, round])
    await page.goto(url + '?station=' + to)
    await page.waitForFunction(() => {
      const text = (id) => document.getElementById(id).textContent
      return !document.querySelector('#hud').hidden && !document.documentElement.classList.contains('arriving') &&
        /HP 073/.test(text('health')) && /2\/3/.test(text('team')) &&
        /075 000 062/.test(text('team')) && /07\//.test(text('ammo'))
    }, null, wait)
    await page.waitForFunction(() => /STEP OFF THE TRAIN/.test(document.querySelector('#notice').textContent), null, wait)
    console.log(to + ': offline arrival frames reached the open doors; health, ammo and survivors carried')
  }
  assert.deepEqual(errors, [])
})

test('return to title after boarding resets the survivor transforms', { timeout: 180_000 }, async (t) => {
  // Vite preview can set NODE_ENV=production for this process. The reset
  // check deliberately uses the dev-only state hook.
  const previousEnv = process.env.NODE_ENV
  process.env.NODE_ENV = 'development'
  t.after(() => {
    if (previousEnv === undefined) delete process.env.NODE_ENV
    else process.env.NODE_ENV = previousEnv
  })
  const server = await createServer({ server: { host: '127.0.0.1', port: 0 } })
  await server.listen()
  t.after(() => server.close())
  const browser = await launch()
  t.after(() => browser.close())
  const context = await browser.newContext({ viewport: { width: 800, height: 450 } })
  await context.addInitScript(initialSettings)
  const page = await context.newPage()
  // Freeze the visual clock. The dev hook advances the actual game state.
  await page.addInitScript(() => { window.__hold = true })
  await page.goto(origin(server) + '?station=logan')
  await page.waitForFunction(() => window.game && !document.querySelector('#start').disabled, null, wait)
  const result = await page.evaluate(() => window.game.run(`
    (() => {
      change('play');
      phase = 'board';
      train.position.z = level.train.stop;
      seat(train, 0, 0, 0, player);
      trip();
      const boarded = phase === 'ride' && survivors.every(s => s.g.userData.riding);
      change('title');
      change('play');
      return {
        boarded,
        reset: survivors.every((s, i) =>
          !s.g.userData.riding && s.hp === 100 &&
          s.g.position.toArray().every((value, j) => value === level.survivors[i][j]))
      };
    })()
  `))
  assert.deepEqual(result, { boarded: true, reset: true })
})
