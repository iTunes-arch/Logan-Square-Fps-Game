// Scripted playtest against the dev server (npm run dev).
//
//   node tools/playtest.mjs tools/playtest/california.json [out-dir]
//
// Each step: { "name", "code", "frames", "shot", "log" }. `code` runs inside
// main.ts (dev builds expose it as window.game), `frames` advances the game
// loop, `shot` saves a screenshot and `log` prints an expression. The page
// runs on its own clock: requestAnimationFrame is disabled and frames are
// stepped explicitly, so a run is repeatable on any machine.
import { createRequire } from 'node:module'
import fs from 'node:fs'
import path from 'node:path'

// Playwright is not a project dependency: use the copy installed on the machine.
const { chromium } = createRequire(import.meta.url)('playwright')

const [file, outDir = 'playtest-out'] = process.argv.slice(2)
const plan = JSON.parse(fs.readFileSync(file, 'utf8'))
const base = plan.url ?? 'http://localhost:5173/Logan-Square-Fps-Game/'
const [w, h] = plan.size ?? [1366, 768]
fs.mkdirSync(outDir, { recursive: true })
const browser = await chromium.launch({
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'],
})
const page = await browser.newPage({ viewport: { width: w, height: h } })
page.on('pageerror', (e) => console.log('pageerror', e.message))
page.on('console', (m) => {
  if (m.type() === 'error') console.log('console', m.text().slice(0, 400))
})
await page.addInitScript('window.requestAnimationFrame = () => 0')
await page.goto(base + (plan.query ?? ''))
await page.waitForFunction("window.game && !document.querySelector('#start').disabled", null, {
  timeout: 300000,
  polling: 250, // the default polls on animation frames, which are disabled
})
const run = (code) => page.evaluate((c) => window.game.run(c), code)
for (const step of plan.steps) {
  if (step.code) await run(step.code + ';void 0')
  for (let i = 0; i < (step.frames ?? 2); i++) await page.evaluate(() => window.game.frame())
  if (step.shot !== false) {
    const out = path.join(outDir, step.name + '.png')
    await page.screenshot({ path: out, timeout: 180000 }) // software GL can be slow
    console.log('shot', out)
  }
  if (step.log) console.log(step.name, JSON.stringify(await run(step.log)))
}
await browser.close()
