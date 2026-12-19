import { pack, updateKit } from './depot'
import { stationSound } from './ambience'
import { setBounce, lightHands, modelsReady, guns, arsenal, frag } from './props'
import { explosives, type Blast } from './explosives'
import { makeGates } from './gates'
import { portraits, terrain } from './people'
import './style.css'
import * as T from 'three'
import { halo, rnd } from './art'
import { buildTrain, train, openDoors } from './train'
import { person, animate, crowd } from './actors'
import { survivor, pose } from './survivors'
import { navGrid } from './nav'
import { flock } from './birds'
import { skyLife } from './skylife'
import { chosenStation, stationIds, stationNames, type Station } from './level'
import { WAVES_PER_STOP, arrivingDir, nextStation, saveRun, takeRun, carAt, aboard, seat, fitted } from './ride'
import { impacts, boxNormal, boxSurface, type Surface } from './impacts'
import { acoustics, type Acoustics } from './acoustics'
import { touchControls } from './touch'
import { versionBadge, checkVersion } from './version'
versionBadge(document.getElementById('build') as HTMLButtonElement)
const el = (id: string) => document.getElementById(id)!
const input = (id: string) => el(id) as HTMLInputElement
const canvas = el('world') as HTMLCanvasElement
const render = new T.WebGLRenderer({
  canvas,
  antialias: false,
  powerPreference: 'high-performance',
})
const scene = new T.Scene(),
  hands = new T.Scene(),
  cam = new T.PerspectiveCamera(64, 1, 0.04, 165),
  view = new T.PerspectiveCamera(62, 1, 0.01, 3)
render.autoClear = false
render.info.autoReset = false
cam.rotation.order = 'YXZ'
// Each station builds its own scene and render pipeline. Only the chosen
// one is downloaded and constructed.
const stationId = chosenStation()
const level: Station = (
  stationId === 'western'
    ? await import('./stations/western')
    : stationId === 'california'
      ? await import('./stations/california')
      : await import('./stations/logan')
).create(scene, render)
const pass = level.pipeline
const { walls, props, gate } = level
const gateZ = gate.z
terrain.slope = level.slope
const gates = makeGates(
  scene,
  () => {
    fx(920, 720, 0.095, 0.044)
    fx(380, 130, 0.13, 0.13, true, 0.14)
  },
  gate,
)
const laneX = gates.laneX
// Walk grid for the infected over everything between the train and the
// survivors (see nav.ts), and the flow fields they hunt the player with.
const nav = (() => {
  const xs: number[] = [level.train.x],
    zs: number[] = [level.train.stop, gate.z, level.start.at[2]]
  for (const [x, , z] of level.survivors) xs.push(x), zs.push(z)
  const o = new T.Vector3()
  for (let i = 0; i < 20; i++) {
    level.spawn(i, level.train.stop, o)
    xs.push(o.x)
    zs.push(o.z)
  }
  const box = {
    x0: Math.min(...xs) - 24,
    x1: Math.max(...xs) + 24,
    z0: Math.min(...zs) - 30,
    z1: Math.max(...zs) + 30,
  }
  const top = Math.max(level.train.y, gate.y, ...level.survivors.map((s) => s[1])) + 3
  const probes: number[] = []
  for (let y = -1; y <= top; y += 0.75) probes.push(y)
  const t0 = performance.now()
  const grid = navGrid(level, box, probes)
  if (import.meta.env.DEV)
    console.info('nav', grid.nodes, 'nodes', grid.edges, 'links', Math.round(performance.now() - t0), 'ms', box)
  return grid
})()
const hunt = nav.field(),
  flank = nav.field()
const walker = { gate: -1 }
const scratchFlank = new T.Vector3(),
  scratchRoute = new T.Vector3()
let flankIn = 0
// How many may hunt the player at once (more further down the line).
const huntCap = () => 4 + leg()
let vy = 0,
  onFloor = true,
  landing = 0
const { to: next, dir: nextDir } = nextStation(stationId, arrivingDir(stationId))
// The end of the line for now: heading downtown from the last station, the
// ride ends in the closing cutscene instead of the next stop.
const finalStop = stationIds.indexOf(stationId) === stationIds.length - 1 && arrivingDir(stationId) > 0
buildTrain(stationNames[next])
pack()
// Express trains run through on the far track during the waves, at the
// elevated stations (a copy of the station's train, turned round).
const express = level.id === 'logan' ? null : train.clone(true)
let expressAt = 22 + rnd() * 18
if (express) {
  express.rotation.y = Math.PI
  express.visible = false
  scene.add(express)
}
scene.add(train)
// Smoke from fires across the neighbourhood and a circling helicopter,
// seen from the elevated stations.
const city =
  level.id === 'logan'
    ? null
    : skyLife(scene, new T.Vector3(0, 0, level.train.stop), [
        [-160, level.train.stop - 140],
        [240, level.train.stop + 90],
        [-120, level.train.stop + 260],
      ])
// Pigeons over the elevated stations.
const pigeons = level.id === 'logan' ? null : flock(scene, new T.Vector3(0, level.train.y + 1.5, level.train.stop - 12), 20)
train.position.set(level.train.x, level.train.y, level.train.title)
level.attach({ train, gates })
if (level.far) {
  cam.far = level.far
  cam.updateProjectionMatrix()
}
hands.add(...guns.map((b) => b.g))
lightHands(hands, render)
const flash = halo(hands, 0, 0, 0, 0.48, 0.48, 0xffc46c)
const scopeEl = el('scope')
let scopeShown = -1
// The full-screen scope: fades in at full aim, sways with fast turns,
// breathing and recoil.
function scopeView(a: number) {
  if (Math.abs(a - scopeShown) > 0.002 || (a === 0) !== (scopeShown === 0)) {
    scopeEl.style.opacity = a.toFixed(3)
    scopeEl.style.visibility = a > 0 ? 'visible' : 'hidden'
    scopeShown = a
  }
  if (a > 0) {
    const dx = -3 * T.MathUtils.clamp(turn, -6, 6),
      dy = 16 * kick + 1.6 * Math.sin(time * 1.4)
    scopeEl.style.transform = `translate(${dx.toFixed(1)}px,${dy.toFixed(1)}px)`
  }
}
const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
let scale = 1,
  redraw = true
function resize() {
  redraw = true
  const w = innerWidth,
    h = innerHeight
  cam.aspect = view.aspect = w / h
  cam.updateProjectionMatrix()
  view.updateProjectionMatrix()
  const size = Math.min(
    mode !== 'title' && +input('quality').value === 1080
      ? 1080
      : h * devicePixelRatio,
    (mode === 'title' ? 900 : +input('quality').value) * scale,
  )
  render.setSize(Math.round((w / h) * size), Math.round(size), false)
}
type State = 'title' | 'play' | 'pause' | 'end' | 'ending'
let mode: State = 'title'
const settings = ['quality', 'adaptive', 'metrics', 'sensitivity', 'smooth']
for (const id of settings) {
  const node = input(id),
    saved = localStorage.getItem(id)
  if (saved !== null) {
    if (node.type === 'checkbox') node.checked = saved === 'true'
    else node.value = saved
  }
  node.onchange = () => {
    localStorage.setItem(
      id,
      node.type === 'checkbox' ? String(node.checked) : node.value,
    )
    scale = 1
    resize()
  }
}
// Recent large iPhones (6.1-inch Pro and up, 3x) start at Ultra; every
// other device starts at High until the player picks a preset.
if (
  localStorage.getItem('quality') === null &&
  /iPhone/.test(navigator.userAgent) &&
  devicePixelRatio >= 3 &&
  Math.max(screen.width, screen.height) >= 852
)
  input('quality').value = '1080'
// Quality links apply to this launch and leave the saved preference intact.
const options = new URLSearchParams(location.search)
const requested = options.get('quality')
const benchmark = options.get('benchmark') === '1'
if (benchmark) {
  input('adaptive').checked = false
  input('smooth').checked = true
  input('metrics').checked = true
  input('quality').value = '576'
}
if (requested === 'ultra' || requested === 'high') {
  input('quality').value = requested === 'ultra' ? '1080' : '768'
}
resize()
window.onresize = resize
let sound = localStorage.getItem('sound') !== 'off',
  ac: AudioContext | undefined
el('audio').classList.toggle('off', !sound)
let ambience: ReturnType<typeof stationSound> | undefined
let room: Acoustics | undefined
let noiseBed: AudioBuffer | undefined
function initAudio() {
  ac ??= new AudioContext()
  const outdoor = level.id !== 'logan'
  room ??= acoustics(ac, outdoor)
  ambience ??= stationSound(ac, room.master, outdoor)
  if (!noiseBed) {
    noiseBed = ac.createBuffer(1, Math.ceil(ac.sampleRate * 7), ac.sampleRate)
    const data = noiseBed.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }
  void ac.resume()
}
function fx(
  freq: number,
  to: number,
  time: number,
  volume: number,
  noise = false,
  delay = 0,
) {
  if (!ac || !sound) return
  const t = ac.currentTime + delay,
    amp = ac.createGain()
  amp.gain.setValueAtTime(volume, t)
  amp.gain.exponentialRampToValueAtTime(0.0001, t + time)
  amp.connect(room!.master)
  amp.connect(room!.send)
  if (noise) {
    const src = ac.createBufferSource(),
      filter = ac.createBiquadFilter()
    src.buffer = noiseBed!
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(freq, t)
    filter.frequency.exponentialRampToValueAtTime(to, t + time)
    src.connect(filter)
    filter.connect(amp)
    src.start(t, Math.random() * 0.88, time)
  } else {
    const osc = ac.createOscillator()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(freq, t)
    osc.frequency.exponentialRampToValueAtTime(to, t + time)
    osc.connect(amp)
    osc.start(t)
    osc.stop(t + time)
  }
}
el('audio').onclick = () => {
  initAudio()
  sound = !sound
  if (!sound) ambience?.(false, 0, 0, 0)
  localStorage.setItem('sound', sound ? 'on' : 'off')
  el('audio').classList.toggle('off', !sound)
  fx(580, 780, 0.21, 0.16)
}
el('screen').onclick = () => {
  if (document.fullscreenElement) void document.exitFullscreen()
  else void document.documentElement.requestFullscreen()
}
function dialog(id: string) {
  el('panel').hidden = !id
  el('options').hidden = id !== 'options'
  el('keys').hidden = id !== 'keys'
}
el('settings').onclick = () => dialog('options')
el('help').onclick = () => dialog('keys')
// The station button cycles through the stations and reloads into the next.
el('station').textContent = level.name.toUpperCase() + ' \u25b8'
el('station').onclick = () => {
  const next = stationIds[(stationIds.indexOf(level.id) + 1) % stationIds.length]
  localStorage.setItem('station', next)
  const url = new URL(location.href)
  url.searchParams.set('station', next)
  location.href = url.toString()
}
el('close').onclick = () => dialog('')
const survivors = level.survivors.map(([x, y, z], i) => {
  const g = survivor(i)
  scene.add(g)
  g.position.set(x, y, z)
  g.rotation.y = Math.PI
  return { g, hp: 100, fear: 0 }
})
const extras = level.extras.map(([x, y, z], i) => {
  const g = person(i)
  scene.add(g)
  g.position.set(x, y, z)
  g.rotation.y = -0.025
  return g
})
const pool = Array.from({ length: 20 }, (_, i) => {
  const g = person((i + Math.floor(i / 4)) % 4)
  scene.add(g)
  g.visible = false
  return {
    g,
    lane: 0,
    target: 0,
    phase: 0,
    hp: 0,
    speed: 0,
    gate: -1,
    passage: 0,
    spawn: 0,
    hurt: 0,
    cool: 0,
    fall: 0,
    // 0 walker, 1 runner (fast, fragile), 2 brute (big, slow, tough).
    kind: 0,
    // Seconds left hunting the player instead of the survivors.
    alert: 0,
    // 1 = flanker: circles round behind the player instead of head-on.
    role: 0,
    // 1 = answers gunfire (about half of the walkers).
    temper: 0,
    // Lunge in progress, and the wait before the next one.
    lunge: 0,
    leap: 0,
    // Legs shot out: drags itself along the floor.
    crawl: 0,
  }
})
const updateCrowd = crowd(scene, [
  ...pool.map((e) => e.g),
  ...extras,
])
const pieces = new T.InstancedMesh(
  new T.IcosahedronGeometry(0.69),
  new T.MeshLambertMaterial({ flatShading: true }),
  70,
)
pieces.frustumCulled = false
scene.add(pieces)
const chips = Array.from({ length: 70 }, () => ({
  m: new T.Object3D(),
  color: new T.Color(),
  vel: v(),
  life: 0,
}))
function updatePieces() {
  pieces.count = 0
  for (const b of chips)
    if (b.life > 0) {
      b.m.updateMatrix()
      pieces.setColorAt(pieces.count, b.color)
      pieces.setMatrixAt(pieces.count++, b.m.matrix)
    }
  pieces.visible = pieces.count > 0
  if (pieces.instanceColor) pieces.instanceColor.needsUpdate = true
  pieces.instanceMatrix.needsUpdate = true
}
const impact = impacts(scene)
// How close the last explosion was (scales the shake), 0..1.
let blastNear = 0
const blasts = explosives(
  scene,
  frag,
  {
    floor: (x, z, y) => level.floor(x, z, y),
    ceiling: (x, z, y) => level.ceiling(x, z, y),
    walls,
    stop: level.bulletStop ? (o, d, max, n) => level.bulletStop!(o, d, max, n) : undefined,
  },
  (b) => onBlast(b),
)
let chipIndex = 0
function burst(p: T.Vector3, n: number, color: number, size = 1) {
  for (let j = 0; j < n; j++) {
    const b = chips[chipIndex++ % chips.length]
    b.m.position.copy(p)
    b.m.visible = true
    b.color.setHex(color)
    const debris = color !== 0x913124
    b.m.scale
      .set(0.013 + rnd() * 0.042, 0.024 + rnd() * (debris ? 0.129 : 0.038), debris ? 0.014 : 0.022)
      .multiplyScalar(size)
    b.m.rotation.set(rnd() * 4, rnd() * 4, rnd() * 4)
    b.life = 0.28 + rnd() * 0.54
    b.vel.set((rnd() - 0.5) * 4, rnd() * 4, (rnd() - 0.5) * 4)
  }
}
const keys = new Set<string>(),
  player = v(),
  waypoint = v(),
  // Scratch vectors for the walker loop: no garbage per enemy per frame.
  scratchDelta = v(),
  scratchOffset = v(),
  scratchNext = v(),
  handBase = v(),
  handTilt = new T.Vector2(),
  ray = new T.Ray(),
  point = v()
let lastFoot = 0
// Movement feel: momentum on the ground (less in the air), a lean into
// strafes, wider view when sprinting, view recoil that springs back and
// weapon lag behind fast turns.
const vel = new T.Vector2()
let roll = 0,
  sprintFov = 0,
  recoil = 0,
  recoilYaw = 0,
  turn = 0,
  lastYaw = 0,
  // Sprint slide: seconds left, and how far the view has dropped.
  slide = 0,
  duck = 0,
  // Crouched by choice (slides end standing).
  crouch = false,
  grenades = 3,
  // Seconds left in a grenade throw, and the current reload's length.
  throwing = 0,
  reloadTotal = 1.3,
  // Waves of credit toward weapon unlocks for a run started past Logan.
  unlockBase = 0
let yaw = 0,
  pitch = 0,
  time = 0,
  round = 0,
  hp = 100,
  kills = 0,
  timer = 0,
  move = 0,
  damage = 0,
  fire = false,
  right = false,
  aim = 0,
  weapon = 0,
  switchTime = 0,
  stride = 0,
  shot = 0,
  kick = 0,
  reload = 0,
  hit = 0,
  notice = 0
// What the last hit was, for the marker: 0 body, 1 head, 2 kill.
let hitKind = 0
let phase: 'inbound' | 'defend' | 'clear' | 'board' | 'ride' | 'arrive' = 'inbound'
// A run that arrived by train from the previous station.
let run = takeRun(stationId)
let leaving = false,
  called = false
const riding = () => phase === 'board' || phase === 'ride' || phase === 'arrive'
const doorsOpen = () => phase === 'board' || (phase === 'arrive' && timer > 8.6)
const caps = arsenal.map((a) => a.capacity),
  ammo = [...caps]
let best = Number(localStorage.getItem('round') || 0)
function banner(s: string, t = 2) {
  el('notice').textContent = s
  notice = t
}
// Pacing: each station's five waves build up, every station further down
// the line starts harder than the last, and the fifth wave is a final
// stand in two surges with brutes in the crowd.
const stopWave = () => ((round - 1) % WAVES_PER_STOP) + 1
const leg = () => Math.floor((round - 1) / WAVES_PER_STOP)
const finale = () => stopWave() === WAVES_PER_STOP
// When the final wave's second surge leaves the train (0: none pending).
let surge = 0
function arrival() {
  round++
  phase = 'inbound'
  timer = 0
  const fresh = arsenal.findIndex((a) => a.unlock === round + unlockBase && a.unlock > 0)
  if (fresh >= 0 && mode === 'play') {
    setTimeout(() => banner('NEW WEAPON   /   ' + arsenal[fresh].name + '   [' + (fresh + 1) + ']', 3), 3200)
  }
  train.position.z = level.train.stop - level.train.approach
  openDoors(0)
  banner(
    finale()
      ? 'FINAL WAVE   /   HOLD UNTIL THE TRAIN BOARDS'
      : 'TRAIN INBOUND   /   WAVE ' + stopWave() + ' OF ' + WAVES_PER_STOP,
    3,
  )
  if (mode !== 'play') return
  fx(152, 45, 5, 0.56)
  fx(620, 85, 6, 0.73, true)
  fx(1680, 550, 2.1, 0.069, false, 2.6)
}
function spawn() {
  phase = 'defend'
  timer = 0
  fx(785, 785, 0.4, 0.1)
  fx(605, 605, 0.41, 0.1, false, 0.25)
  fx(3600, 250, 0.8, 0.28, true)
  const w = stopWave(),
    l = leg(),
    last = finale()
  const count = Math.min(pool.length, 6 + w * 2 + l * 3 + (last ? 3 : 0))
  surge = 0
  // Seconds between groups of four, shorter further down the line.
  const gap = Math.max(0.55, 0.95 - l * 0.12)
  pool.forEach((e, i) => {
    e.hp = i < count ? 3 + l : 0
    e.fall = 0
    e.g.visible = false
    e.lane =
      (i % 2 ? 1 : -1) *
      (0.24 + rnd() * 0.72) *
      (Math.floor(i / 4) % 2 ? 1 : -1)
    e.target = i % 3
    e.gate = -1
    e.passage = e.target * 2 + (Math.floor(i / 3) % 2)
    e.phase = i
    e.g.userData.stride = 1
    e.cool = 0.7
    e.hurt = 0
    e.alert = 0
    e.lunge = 0
    e.leap = 1 + rnd() * 2
    e.crawl = 0
    e.temper = i % 2
    e.spawn = Math.floor(i / 4) * gap + (i % 4) * 0.18 + 0.46
    // The final wave's second half holds back and comes as a second surge.
    if (last && i >= count / 2) {
      e.spawn += 7
      if (i < count && (!surge || e.spawn < surge)) surge = e.spawn
    }
    const brute = (w >= 3 || l >= 1) && i % (last ? 4 : 5) === (last ? 3 : 4)
    const runner = (w >= 1 || l >= 1) && i % 3 === 2
    e.kind = brute ? 2 : runner ? 1 : 0
    e.role = e.kind === 0 && i % 4 === 1 ? 1 : 0
    e.g.userData.kind = e.kind
    const size = [1, 0.95, 1.17][e.kind]
    e.g.scale.set(size, size * (0.93 + rnd() * 0.13), size)
    e.g.children[5].visible = e.g.children[6].visible = true
    e.g.rotation.set(0, level.spawn(i, train.position.z, e.g.position), 0)
    e.speed = (1.62 + Math.min((w + l * 2) * 0.16, 1.9) + rnd() * 0.55) * [1, 1.5, 0.74][e.kind]
    if (e.hp) e.hp = [e.hp, Math.max(1, e.hp - 1), Math.ceil(e.hp * 2.5)][e.kind]
  })
}
function reset() {
  walker.gate = -1
  gates.reset()
  vy = landing = 0
  vel.set(0, 0)
  recoil = recoilYaw = roll = turn = slide = duck = throwing = 0
  crouch = false
  grenades = 3
  blasts.clear()
  unlockBase = stationIds.indexOf(stationId) * WAVES_PER_STOP
  onFloor = true
  hp = 100
  kills = 0
  round = 0
  weapon = 0
  switchTime = 0
  shot = kick = reload = aim = damage = hit = move = 0
  ammo.splice(0, caps.length, ...caps)
  player.fromArray(level.start.at)
  yaw = level.start.yaw
  pitch = level.start.pitch
  for (const e of pool) {
    e.g.visible = false
    e.fall = e.hp = 0
  }
  for (const s of survivors) {
    s.hp = 100
    s.fear = 0
    s.g.userData.stress = 0
    s.g.visible = true
  }
  for (const p of props) {
    p.hp = p.max
    p.group.visible = true
  }
  for (const b of chips) b.life = 0
  impact.clear()
  fade(0)
  if (run && mode === 'play') {
    // Arriving by train: the run carries on inside the car as it pulls in.
    round = run.round
    kills = run.kills
    hp = run.hp
    weapon = run.weapon
    grenades = run.grenades ?? 3
    unlockBase = 0
    if (run.ammo.length === caps.length) ammo.splice(0, caps.length, ...run.ammo)
    survivors.forEach((s, i) => {
      s.hp = run!.survivors[i] ?? 100
      s.g.visible = s.hp > 0
    })
    run = null
    phase = 'arrive'
    timer = 0
    train.position.z = level.train.stop - level.train.approach
    openDoors(0)
    seat(train, 0, 3.9, -0.45, player)
    yaw = Math.PI / 2
    pitch = -0.04
    fade(1)
    banner('NEXT STOP   /   ' + level.name.toUpperCase(), 4)
    return
  }
  arrival()
}
// The closing cutscene: the train leaves the last station for downtown,
// seen in three slow shots under a dusk grade while three verses appear.
let endT = 0
function startEnding() {
  mode = 'ending'
  endT = 0
  if (document.pointerLockElement) document.exitPointerLock()
  el('hud').hidden = true
  el('menu').hidden = true
  scopeView(0)
  const box = el('ending')
  const dust = box.querySelector('.dust')!
  dust.innerHTML = ''
  for (let i = 0; i < 46; i++) {
    const b = document.createElement('b')
    const size = 1.5 + Math.random() * 3
    b.style.cssText =
      `left:${Math.random() * 100}%;top:${20 + Math.random() * 70}%;width:${size}px;height:${size}px;` +
      `animation-duration:${9 + Math.random() * 10}s;animation-delay:${-Math.random() * 12}s;` +
      `--dx:${40 + Math.random() * 160}px;--dy:${-30 - Math.random() * 90}px`
    dust.appendChild(b)
  }
  const alive = survivors.filter((s) => s.hp > 0).length
  box.querySelector('.stats')!.textContent =
    'WAVES HELD ' + round + '   ·   INFECTED ' + kills + '   ·   SURVIVORS ' + alive + ' / ' + survivors.length
  box.hidden = false
  box.classList.remove('done')
  document.body.classList.add('ending')
  // A low drone under the shots, swelling with each verse.
  if (sound) {
    fx(55, 54, 12, 0.32)
    fx(82.5, 81, 12, 0.16, false, 0.4)
    fx(110, 109, 10, 0.08, false, 10)
    fx(41, 40, 14, 0.3, false, 19.5)
    fx(165, 164, 9, 0.05, false, 21)
  }
}
const endLook = v()
function endingCamera(t: number) {
  const { x, y, stop } = level.train
  const tz = train.position.z
  const ease = (a: number, b: number) => T.MathUtils.smoothstep(t, a, b)
  if (t < 10) {
    // Low on the far track past the canopy's end: the train comes out of
    // the station toward us and sweeps by.
    const k = ease(0, 10)
    cam.position.set(x + 3.8, y + 0.9 + 0.5 * k, stop + 52 - 3 * k)
    endLook.set(x, y + 1.4, Math.min(tz + 4, stop + 80))
  } else if (t < 20) {
    // On the empty platform, low, the train shrinking down the line.
    const k = ease(10, 20)
    cam.position.set(x + 3.3 - 0.4 * k, y + 0.9 + 0.7 * k, stop - 7 + 5 * k)
    endLook.set(x - 0.5, y + 2 + 1.5 * k, stop + 140)
  } else {
    // Crane up over the canopy and turn toward downtown's towers.
    const k = ease(20, 32)
    cam.position.set(x + 1, y + 3 + 26 * k, stop + 10 - 8 * k)
    endLook.set(x, y + 4 + 22 * k, stop - 420)
  }
  cam.lookAt(endLook)
  cam.fov = 50
  cam.updateProjectionMatrix()
  // Fade through black between shots and in at the start.
  const cut = Math.max(0, 1 - Math.abs(t - 10) / 0.7, 1 - Math.abs(t - 20) / 0.7, 1 - t / 1.6)
  fade(T.MathUtils.clamp(cut, 0, 1))
  overlay(t)
}
// The overlay runs on the cutscene clock, so it stays with the shots.
function overlay(t: number) {
  const box = el('ending')
  const s = T.MathUtils.smoothstep
  ;(box.querySelector('.grade') as HTMLElement).style.opacity = String(s(t, 0.5, 6))
  // Letterbox to 2.39:1 whatever the screen's shape (a little on a phone).
  const crop = Math.max(5, (1 - innerWidth / innerHeight / 2.39) * 50)
  for (const bar of box.querySelectorAll<HTMLElement>('.bars i'))
    bar.style.height = crop * s(t, 0, 2.2) + 'vh'
  box.querySelectorAll<HTMLElement>('.verse').forEach((verse, i) => {
    const start = 1.6 + i * 10,
      out = 9 + i * 10
    const lines = verse.querySelectorAll<HTMLElement>('p, cite')
    lines.forEach((line, j) => {
      const a = s(t, start + j * 1.6, start + j * 1.6 + 2.4) * (1 - s(t, out, out + 1.6))
      line.style.opacity = String(a)
      line.style.filter = `blur(${(1 - a) * 7}px)`
      line.style.transform = `translateY(${(1 - a) * 8}px)`
    })
  })
  const card = box.querySelector<HTMLElement>('.card')!
  const c = s(t, 31, 34)
  card.style.opacity = String(c)
  card.style.filter = `blur(${(1 - c) * 6}px)`
  box.classList.toggle('done', c > 0.6)
}
el('again').onclick = () => {
  el('ending').hidden = true
  document.body.classList.remove('ending')
  train.visible = true
  const url = new URL(location.href)
  url.searchParams.set('station', stationIds[0])
  location.href = url.toString()
}
function fade(a: number) {
  el('fade').style.opacity = String(a)
}
const pad = benchmark
  ? undefined
  : touchControls({
      look,
      jump: () => mode === 'play' && jump(),
      dash: () => mode === 'play' && trySlide(),
      crouch: () => mode === 'play' && crouchOrSlide(),
      grenade: () => throwGrenade(),
      reload: () => mode === 'play' && refill(),
      cycle: () => mode === 'play' && cycle(),
      pause: () => mode === 'play' && change('pause'),
    })
function release() {
  keys.clear()
  fire = right = false
  pad?.release()
}
function change(state: State) {
  const before = mode
  mode = state
  if (state !== 'play') ambience?.(false, 0, 0, 0)
  if (state !== 'play') scopeView(0)
  release()
  dialog('')
  resize()
  el('hud').hidden = state !== 'play'
  el('menu').hidden = state === 'play'
  pad?.show(state === 'play')
  extras.forEach((g) => (g.visible = state === 'title'))
  if (state === 'play') {
    if (!benchmark) initAudio()
    if (before !== 'pause') {
      reset()
      samples = []
      frames = 0
    }
    if (benchmark || pad?.active) return
    try {
      canvas.requestPointerLock()?.catch(() => banner('USE ARROW KEYS TO LOOK'))
    } catch {}
    return
  }
  if (document.pointerLockElement) document.exitPointerLock()
  if (state === 'end') {
    best = Math.max(best, round)
    localStorage.setItem('round', String(best))
    fx(180, 33, 1.1, 0.31)
  }
  const title = state === 'title',
    paused = state === 'pause'
  if (title) {
    reset()
    train.position.z = level.train.title
    openDoors(0)
    survivors.forEach((s) => (s.g.visible = true))
  }
  el('edition').textContent = level.footer
  if (title) checkVersion()
  if (!title) run = null
  el('tag').textContent = title
    ? run
      ? 'NEXT STOP   /   WAVE ' + String(run.round + 1).padStart(2, '0')
      : level.tagline
    : 'WAVE ' + round + '   /   ' + kills + ' ELIMINATED'
  el('title').innerHTML = title
    ? level.title
    : paused
      ? 'PAUSED'
      : 'SHIFT<br>OVER'
  el('desc').innerHTML =
    title && run
      ? 'Your train is pulling into ' + level.name + '. Hold the station for ' + WAVES_PER_STOP + ' more waves.'
      : title || paused
      ? level.objective
      : hp <= 0
        ? 'You were overrun.'
        : 'The survivors were lost.'
  el('startText').textContent = title ? (run ? 'CONTINUE' : 'PLAY') : paused ? 'RESUME' : 'RETRY'
  el('quit').hidden = title
  el('best').textContent = best ? 'BEST WAVE   ' + best : ''
}
change('title')
el('startText').textContent = 'LOADING'
el('start').onclick = () => {
  // Android browsers can go full screen and hold landscape from a tap;
  // iPhone gets the same from the Home Screen app.
  const root = document.documentElement
  if (pad?.active && !document.fullscreenElement && root.requestFullscreen)
    root
      .requestFullscreen({ navigationUI: 'hide' })
      .then(() => (screen.orientation as { lock?(o: string): Promise<void> }).lock?.('landscape'))
      .catch(() => {})
  change('play')
}
matchMedia('(orientation: portrait)').addEventListener('change', (e) => {
  if (e.matches && pad?.active && mode === 'play') change('pause')
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden && !benchmark && mode === 'play') change('pause')
})
el('quit').onclick = () => change('title')
document.onpointerlockchange = () => {
  if (!document.pointerLockElement && mode === 'play') change('pause')
}
window.onblur = () => {
  if (!benchmark && mode === 'play') change('pause')
}
function look(dx: number, dy: number) {
  const m = +input('sensitivity').value * 0.000365 * (1 - aim * Math.max(0.44, arsenal[weapon].zoom / 68))
  yaw -= dx * m
  pitch = T.MathUtils.clamp(pitch - dy * m, -1.36, 1.36)
}
window.onmousemove = (e) => {
  if (mode === 'play' && document.pointerLockElement)
    look(e.movementX, e.movementY)
}
canvas.oncontextmenu = (e) => e.preventDefault()
canvas.onmousedown = (e) => {
  if (benchmark) return
  // After a seamless arrival the pointer is not locked yet: a click locks it.
  if (mode === 'play' && !document.pointerLockElement && !pad?.active) {
    try {
      canvas.requestPointerLock()?.catch(() => {})
    } catch {}
  }
  if (mode === 'play') {
    if (e.button === 0) {
      if (!fire && shot <= 0 && reload <= 0) shoot()
      fire = true
    }
    if (e.button === 2) right = true
  }
}
// Audio cannot start without a gesture; the first touch or click wakes it.
window.addEventListener('pointerdown', () => void ac?.resume())
window.onmouseup = (e) => {
  if (e.button === 0) fire = false
  if (e.button === 2) right = false
}
function refill() {
  if (reload <= 0 && ammo[weapon] < caps[weapon]) {
    reload = reloadTotal = arsenal[weapon].reload
    fx(2650, 220, 0.17, 0.22, true, 0.12)
    fx(1200, 260, 0.15, 0.19, true, 0.69)
    fx(3380, 250, 0.105, 0.21, true, 0.94)
  }
}
window.onkeydown = (e) => {
  if (benchmark) return
  if (e.code === 'Space' && mode === 'play') e.preventDefault()
  if (e.repeat) return
  if (e.code === 'Escape' && !el('panel').hidden) {
    dialog('')
    return
  }
  if (mode !== 'play') {
    if (e.code === 'KeyP' && mode === 'pause') change('play')
    return
  }
  keys.add(e.code)
  if (e.code === 'Space') {
    e.preventDefault()
    jump()
  }
  if (['Escape', 'KeyP'].includes(e.code)) change('pause')
  if (e.code === 'KeyR') refill()
  if (e.code === 'KeyC' || e.code === 'ControlLeft') {
    e.preventDefault()
    crouchOrSlide()
  }
  if (e.code === 'KeyG') throwGrenade()
  if (/^Digit[0-9]$/.test(e.code)) pick((Number(e.code.slice(-1)) + 9) % 10)
}
window.addEventListener(
  'wheel',
  (e) => {
    if (mode === 'play' && !benchmark && Math.abs(e.deltaY) > 4) cycle(e.deltaY > 0 ? 1 : -1)
  },
  { passive: true },
)
const unlocked = (i: number) => arsenal[i].unlock <= round + unlockBase
function cycle(step = 1) {
  for (let k = 1; k <= arsenal.length; k++) {
    const i = (weapon + step * k + arsenal.length * 8) % arsenal.length
    if (unlocked(i)) return pick(i)
  }
}
// Crouch toggles; out of a sprint the same key slides instead.
function crouchOrSlide() {
  if (trySlide()) {
    crouch = false
    return true
  }
  crouch = !crouch
  fx(420, 160, 0.12, 0.08, true)
  return false
}
function throwGrenade() {
  if (mode !== 'play' || grenades <= 0 || throwing > 0 || riding()) return
  grenades--
  throwing = 0.6
  const dir = cam.getWorldDirection(v())
  const from = v(0.12, -0.12, -0.35).applyQuaternion(cam.quaternion).add(cam.position)
  const toss = dir.multiplyScalar(11.5).add(v(vel.x * 0.6, 3, vel.y * 0.6))
  setTimeout(() => {
    blasts.launch(from, toss, 2.2, false)
    fx(260, 120, 0.25, 0.12, true)
  }, 180)
  fx(1800, 900, 0.05, 0.05, true) // pin
}

function jump() {
  if (!onFloor) return
  vy = 6.85
  onFloor = false
  fx(150, 68, 0.17, 0.14, true)
}
const canSlide = () => onFloor && slide <= 0 && Math.hypot(vel.x, vel.y) > 5
function trySlide() {
  // Slide out of a sprint: a burst of speed that bleeds off, low view.
  if (!canSlide()) return false
  slide = 0.8
  vel.multiplyScalar(8.6 / Math.hypot(vel.x, vel.y))
  fx(900, 180, 0.7, 0.16, true)
  return true
}
function pick(i: number) {
  if (!unlocked(i) || i === weapon) return
  switchTime = 0.25
  weapon = i
  banner(arsenal[weapon].name, 0.82)
  reload = 0
  shot = 0.17
  fx(380, 160, 0.15, 0.12)
}
const padForward = () => (pad?.active ? pad.y : 0)
{
  const choice = el('controls') as HTMLSelectElement
  choice.value = localStorage.getItem('controls') ?? 'auto'
  const apply = () => pad?.prefer(choice.value as 'auto' | 'touch' | 'keys')
  apply()
  choice.onchange = () => {
    localStorage.setItem('controls', choice.value)
    apply()
  }
}
window.onkeyup = (e) => keys.delete(e.code)
// Solid footprint for the stair boundaries, gate pedestals and props.
// A jump can clear a low bin. Descending onto it leaves a stable landing.
function footprint(x: number, z: number) {
  const y = player.y
  if (riding() && carAt(train, x, z, doorsOpen()) >= 0) return train.position.y
  let height = level.floor(x, z, y)
  function check(b: T.Box3) {
    // Ignore structure overhead or on a lower level.
    if (b.min.y > y + 1.6 || b.max.y < y - 0.6) return
    if (
      x > b.min.x - 0.218 &&
      x < b.max.x + 0.218 &&
      z > b.min.z - 0.218 &&
      z < b.max.z + 0.218
    )
      height = Math.max(height, b.max.y)
  }
  for (const b of walls) check(b)
  for (const p of props) if (p.hp > 0) check(p.hit)
  return height
}
function blocked(x: number, z: number) {
  if (riding()) {
    // Aboard, the car is the floor: move within it, or out through an
    // open door onto the platform.
    const open = doorsOpen()
    const here = carAt(train, player.x, player.z, open),
      there = carAt(train, x, z, open)
    if (there >= 0) return (here >= 0 && here !== there) || fitted(train, x, z)
    if (here >= 0 && !open) return true
  }
  if (level.outside(x, z, player.y)) return true
  const h = footprint(x, z)
  return (
    h > Math.max(player.y + 0.02, level.floor(x, z, player.y) + 0.001) ||
    !gates.pass(player, v(x, player.y, z), walker)
  )
}
function walk(dt: number) {
  const axis = (a: string, b: string) =>
    Number(keys.has(a)) - Number(keys.has(b))
  look(
    axis('ArrowRight', 'ArrowLeft') * dt * 750,
    axis('ArrowDown', 'ArrowUp') * dt * 580,
  )
  const vec = v(
    axis('KeyD', 'KeyA') + (pad?.active ? pad.x : 0),
    0,
    axis('KeyS', 'KeyW') - padForward(),
  )
  // Keys give full speed; the stick is analog up to full speed.
  if (vec.lengthSq() > 1) vec.normalize()
  vec.applyAxisAngle(v(0, 1, 0), yaw)
  const sprinting =
    (keys.has('ShiftLeft') && axis('KeyS', 'KeyW') < 0) ||
    (!!pad?.sprint && padForward() > 0.3)
  if (sprinting) crouch = false
  const speed = (sprinting ? 6.45 : 4.21) * (1 - 0.51 * aim) * (crouch ? 0.55 : 1)
  // Quick to start, a little slower to stop, little steering in the air.
  const want = vec.length() > 0
  slide = Math.max(0, slide - dt)
  duck = T.MathUtils.lerp(duck, slide > 0.12 ? 1 : crouch ? 0.72 : 0, 1 - Math.exp(-(slide > 0 ? 14 : 9) * dt))
  if (slide > 0 && onFloor) {
    // Little steering and slow friction while sliding.
    vel.multiplyScalar(Math.exp(-1.1 * dt))
  } else {
    const rate = onFloor ? (want ? 13 : 10) : 2.2
    const k = 1 - Math.exp(-rate * dt)
    vel.x += (vec.x * speed - vel.x) * k
    vel.y += (vec.z * speed - vel.y) * k
  }
  const dx = vel.x * dt,
    dz = vel.y * dt
  // An escalator carries whoever stands on it.
  const carried = onFloor && level.belt ? level.belt(player.x, player.z, player.y) * dt : 0
  if (!blocked(player.x + dx, player.z)) player.x += dx
  else vel.x = 0
  if (!blocked(player.x, player.z + dz + carried)) player.z += dz + carried
  else vel.y = 0
  const dist = Math.hypot(dx, dz)
  const ground = footprint(player.x, player.z)
  if (onFloor && player.y - ground > 0.24) onFloor = false
  if (!onFloor) {
    player.y += vy * dt - 10 * dt * dt
    vy -= 20 * dt
    const roof = level.ceiling(player.x, player.z, player.y)
    if (player.y > roof) {
      player.y = roof
      vy = Math.min(0, vy)
    }
    if (player.y <= ground) {
      landing = Math.min(0.105, Math.abs(vy) * 0.015)
      vy = 0
      onFloor = true
      fx(210, 54, 0.24, 0.27, true)
      step(1.4)
    }
  }
  if (onFloor) {
    player.y = ground
    move += dist * 2.75
  }
  landing *= Math.exp(-12 * dt)
  if (Math.floor(move / Math.PI) !== lastFoot && slide <= 0) {
    lastFoot = Math.floor(move / Math.PI)
    step(0.6 + 0.6 * Math.min(1, dist / dt / 6.45))
  }
  // Bob grows with speed: a side sway every stride, a dip every step.
  const pace = Math.min(1, Math.hypot(vel.x, vel.y) / 6.45)
  const sideways = Math.cos(yaw) * vel.x - Math.sin(yaw) * vel.y
  cam.position.copy(player)
  cam.position.y += 1.59 + Math.sin(move) * (0.012 + 0.03 * pace) * (1 - 0.7 * aim) * (1 - duck) - landing - 0.62 * duck
  cam.position.x += Math.cos(yaw) * Math.sin(move / 2) * 0.018 * pace * (1 - aim)
  cam.position.z -= Math.sin(yaw) * Math.sin(move / 2) * 0.018 * pace * (1 - aim)
  if (
    Math.abs(player.x - gate.x) < 2.25 &&
    Math.abs(player.z - gateZ) < 1.1 &&
    Math.abs(player.y - gate.y) < 1
  ) {
    const clear =
      gate.y + 1.9 + Math.max(0, Math.abs(player.z - gateZ) - 0.58) * 1.8
    cam.position.y = Math.min(cam.position.y, clear)
  }
  roll = T.MathUtils.lerp(roll, -sideways * 0.0055 * (1 - 0.6 * aim), 1 - Math.exp(-8 * dt))
  sprintFov = T.MathUtils.lerp(sprintFov, sprinting && pace > 0.75 ? 5 : 0, 1 - Math.exp(-5 * dt))
  recoil *= Math.exp(-11 * dt)
  recoilYaw *= Math.exp(-11 * dt)
  turn = T.MathUtils.lerp(turn, (yaw - lastYaw) / Math.max(dt, 1e-3), 1 - Math.exp(-14 * dt))
  lastYaw = yaw
  const quake = blasts ? blasts.shake * blastNear : 0
  cam.rotation.set(
    pitch + kick * 0.011 + recoil - landing * 0.28 + quake * 0.03 * Math.sin(time * 71),
    yaw + recoilYaw + quake * 0.022 * Math.sin(time * 53),
    roll + Math.sin(move / 2) * 0.004 * pace * (1 - duck) + 0.045 * duck * (slide > 0 ? 1 : 0.15),
    'YXZ',
  )
  cam.fov = 68 + sprintFov + 4 * duck * (slide > 0 ? 1 : 0.2) - arsenal[weapon].zoom * aim
  cam.updateProjectionMatrix()
}
// A footstep (or a landing, louder) that sounds like what is underfoot:
// hollow knocks on the timber deck, ringing steel, a gritty scuff on stone.
function step(loud: number) {
  const under = level.surface?.(player, v(0, 1, 0)) ?? 'stone'
  if (under === 'wood') {
    fx(180, 70, 0.16, 0.2 * loud)
    fx(700, 160, 0.09, 0.07 * loud, true, 0.01)
  } else if (under === 'metal') {
    fx(1400 + Math.random() * 300, 900, 0.12, 0.04 * loud)
    fx(2600, 600, 0.08, 0.07 * loud, true, 0.01)
  } else {
    fx(310, 90, 0.17, 0.21 * loud, true)
    fx(920 + Math.random() * 240, 240, 0.117, 0.093 * loud, true, 0.023)
  }
  if (level.slope(player.x, player.z, player.y)) fx(127, 74, 0.24, 0.056 * loud, false, 0.032)
}
function shoot() {
  if (!ammo[weapon]) {
    refill()
    return
  }
  const spec = arsenal[weapon]
  ammo[weapon]--
  shot = spec.delay
  pigeons?.scare(0.5)
  // Gunfire carries: the hot-tempered ones nearby come for the shooter.
  let hunting = pool.filter((e) => e.hp > 0 && e.g.visible && e.alert > 0).length
  for (const e of pool)
    if (e.temper && e.kind !== 2 && e.hp > 0 && e.g.visible && e.g.position.distanceTo(player) < 13 && (e.alert > 0 || hunting < huntCap())) {
      if (!e.alert) hunting++
      e.alert = Math.max(e.alert, 3)
    }
  flash.material.color.setHex(spec.color)
  kick = 1
  // View kick that springs back, plus a little climb that stays.
  const punch = 0.018 * spec.kick * (1 - 0.45 * aim) * (crouch ? 0.75 : 1)
  recoil += punch
  recoilYaw += (rnd() - 0.5) * punch * 0.6
  pitch = Math.min(1.36, pitch + punch * 0.18)
  const [tone, level0] = spec.sound
  fx(170 * tone, 34, 0.28, 0.37 * level0)
  fx(95 * tone, 38, 0.16 + 0.1 * (spec.kick > 2 ? 1 : 0), 0.42 * level0) // chest thump
  fx(6400 * tone, 320, 0.245 / tone, 0.49 * level0, true)
  fx(1280, 120, 0.49, 0.14 * level0, true, 0.062)
  fx(510, 64, 0.65, 0.092 * level0, true, 0.135)
  if (spec.model === 'look-union') fx(900, 300, 0.12, 0.12, true, 0.32) // pump rack
  if (spec.shell) {
    const dir = cam.getWorldDirection(v())
    const from = v(0.09, -0.08, -0.6).applyQuaternion(cam.quaternion).add(cam.position)
    blasts.launch(from, dir.multiplyScalar(36).add(v(0, 1.2, 0)), 8, true)
    return
  }
  // Hip fire spreads; aiming, crouching and standing still tighten it.
  const scoped = spec.sight?.kind === 'scope'
  const moving = Math.min(1, Math.hypot(vel.x, vel.y) / 4.5)
  const cone =
    spec.spread *
      T.MathUtils.lerp(1, spec.pellets > 1 ? 0.65 : scoped ? 0.03 : 0.22, aim) *
      (crouch ? 0.7 : 1) +
    0.014 * moving * (1 - aim * 0.7)
  const forward = cam.getWorldDirection(v()),
    side = v(1, 0, 0).applyQuaternion(cam.quaternion),
    up = v(0, 1, 0).applyQuaternion(cam.quaternion)
  for (let i = 0; i < spec.pellets; i++) {
    const r = cone * Math.sqrt(rnd()),
      a = rnd() * Math.PI * 2
    const dir = forward.clone().addScaledVector(side, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r).normalize()
    bullet(cam.position, dir, spec.pierce, i < 3, new Set())
  }
}
function bullet(
  origin: T.Vector3,
  dir: T.Vector3,
  pierce: number,
  trace: boolean,
  skip: Set<(typeof pool)[number]>,
) {
  ray.origin.copy(origin)
  ray.direction.copy(dir)
  let distance = 75,
    enemy: (typeof pool)[number] | undefined,
    prop: (typeof props)[number] | undefined,
    wall: T.Box3 | undefined,
    ground = false
  const sphere = new T.Sphere()
  let head = false,
    leg = false
  for (const e of pool) {
    if (!e.g.visible || e.hp <= 0 || skip.has(e)) continue
    for (const h of [0.43, 0.93, 1.29, 1.58]) {
      // Hit volumes follow the body's size (brutes are bigger).
      // Along the body's up axis, so a crawler's hit volumes lie low.
      sphere.center.set(0, h * e.g.scale.y, 0).applyQuaternion(e.g.quaternion).add(e.g.position)
      sphere.radius = (h === 1.58 ? 0.255 : 0.357) * e.g.scale.x
      if (
        ray.intersectSphere(sphere, point) &&
        point.distanceTo(cam.position) < distance
      ) {
        distance = point.distanceTo(cam.position)
        enemy = e
        head = h === 1.58
        leg = h === 0.43
      }
    }
  }
  for (const b of walls)
    if (
      ray.intersectBox(b, point) &&
      point.distanceTo(cam.position) < distance
    ) {
      distance = point.distanceTo(cam.position)
      enemy = undefined
      wall = b
    }
  for (const p of props)
    if (
      p.hp > 0 &&
      ray.intersectBox(p.hit, point) &&
      point.distanceTo(cam.position) < distance
    ) {
      distance = point.distanceTo(cam.position)
      enemy = undefined
      prop = p
      wall = undefined
    }
  const face = v()
  const stop = level.bulletStop?.(ray.origin, ray.direction, distance, face) ?? distance
  let solid = false
  if (stop < distance) {
    distance = stop
    enemy = prop = wall = undefined
    solid = true
  }
  for (let d = 0.15; d < distance; d += 0.16) {
    ray.at(d, point)
    if (point.y < level.floor(point.x, point.z, point.y + 0.5) - 0.08) {
      enemy = prop = wall = undefined
      ground = true
      solid = false
      distance = d
      break
    }
  }
  ray.at(distance, point)
  if (ground) point.y = level.floor(point.x, point.z, point.y + 0.5)
  // Tracer from just under and right of the eye, where the muzzle is.
  if (trace) {
    const muzzle = v(0.09, -0.08, -0.55).applyQuaternion(cam.quaternion).add(cam.position)
    impact.tracer(muzzle, point)
  }
  const spec = arsenal[weapon]
  function hurt(e: (typeof pool)[number], amount: number, p: T.Vector3) {
    e.hp -= amount
    e.hurt = head ? 0.2 : 0.12
    hit = 0.13
    hitKind = head ? 1 : 0
    burst(p, head ? 12 : 6, 0x913124)
    // Stagger: the hit shoves the body back along the shot.
    const push = Math.min(0.32, 0.06 * amount) * (head ? 1.4 : 1)
    const back = e.g.position.clone()
    back.x += ray.direction.x * push
    back.z += ray.direction.z * push
    // Only where it stays on the same floor and clear of walls (no shoving
    // anyone off the elevated platform or through a partition).
    if (
      Math.abs(level.floor(back.x, back.z, e.g.position.y) - e.g.position.y) < 0.2 &&
      !walls.some((b) => b.distanceToPoint(back) < 0.19)
    )
      e.g.position.copy(back)
    if (head) fx(2600, 180, 0.16, 0.22, true) // sharp crack on a headshot
    // Shot: it turns on whoever shot it.
    e.alert = Math.max(e.alert, e.kind === 2 ? 4 : 7)
    // Legs shot out: down on the floor, still coming.
    if (leg && e.hp > 0 && e.kind !== 2 && !e.crawl && rnd() < 0.55) {
      e.crawl = 1
      e.speed *= 0.42
      e.lunge = 0
      fx(130, 48, 0.5, 0.25, true)
    }
    if (e.hp <= 0) {
      kills++
      e.fall = 0.64
      hit = 0.32
      hitKind = 2
      fx(150, 62, 0.38, 0.2)
    }
  }
  if (enemy) {
    hurt(enemy, spec.power * (head ? 2.2 : 1), point)
    // Heavy rounds carry on through the body into whoever is behind.
    if (pierce > 0) {
      skip.add(enemy)
      bullet(point.clone(), dir, pierce - 1, false, skip)
    }
  }
  if (prop) {
    prop.hp -= Math.min(3, spec.power)
    burst(point, prop.hp <= 0 ? 26 : 7, prop.glass ? 0xb1e5ff : 0xc79053)
    if (prop.hp <= 0) {
      prop.group.visible = false
      fx(prop.glass ? 12000 : 2200, 400, 0.63, 0.43, true)
    }
  } else if (!enemy && distance < 75)
    strike(point, ground, wall, distance, solid ? face : undefined)
}
// A grenade or shell went off: hurt and throw back everything in range,
// break props, shake the view and boom through the station.
function onBlast(b: Blast) {
  pigeons?.scare(1)
  const eye = cam.position
  const d = b.at.distanceTo(eye)
  blastNear = T.MathUtils.clamp(1 - d / 18, 0.12, 1)
  const loud = 0.25 + 0.75 * blastNear
  fx(52, 26, 1.9, 0.95 * loud)
  fx(110, 40, 0.9, 0.6 * loud)
  fx(1100, 70, 1.5, 0.55 * loud, true)
  fx(4200, 500, 0.35, 0.28 * loud, true)
  fx(1600, 300, 0.9, 0.12 * loud, true, 0.32) // falling debris
  recoil += 0.03 * blastNear
  burst(v().copy(b.at).setY(level.floor(b.at.x, b.at.z, b.at.y + 0.4) + 0.1), 24, 0x6d675e, 0.9)
  const at = v()
  for (const e of pool) {
    if (!e.g.visible || e.hp <= 0) continue
    at.copy(e.g.position)
    at.y += 0.9 * e.g.scale.y
    const dist = at.distanceTo(b.at)
    if (dist > b.radius) continue
    const k = 1 - dist / b.radius
    e.hp -= b.power * Math.pow(k, 0.6)
    e.hurt = 0.3
    e.alert = Math.max(e.alert, 6)
    burst(at, 8, 0x913124)
    const away = at.sub(b.at).setY(0).normalize().multiplyScalar(1.4 * k)
    const back = e.g.position.clone().add(away)
    if (
      Math.abs(level.floor(back.x, back.z, e.g.position.y) - e.g.position.y) < 0.2 &&
      !walls.some((w) => w.distanceToPoint(back) < 0.19)
    )
      e.g.position.copy(back)
    if (e.hp <= 0) {
      kills++
      e.fall = 0.64
      hit = 0.32
      hitKind = 2
    }
  }
  for (const p of props) {
    if (p.hp <= 0 || p.hit.distanceToPoint(b.at) > b.radius * 0.8) continue
    p.hp -= 4
    if (p.hp <= 0) {
      p.group.visible = false
      burst(p.hit.getCenter(at), 22, p.glass ? 0xb1e5ff : 0xc79053)
    }
  }
  const self = b.at.distanceTo(v(player.x, player.y + 0.9, player.z))
  if (self < b.radius * 0.85) {
    const k = 1 - self / (b.radius * 0.85)
    hp = Math.max(0, Math.round(hp - 55 * k))
    damage = Math.min(1, damage + 0.4 + k)
  }
}
const CHIP: Record<Surface, number> = {
  metal: 0x2a2b2d,
  stone: 0x8f877a,
  wood: 0x4a3422,
  glass: 0xb1e5ff,
}
// A bullet hit the station itself: a hole, sparks or dust by material,
// chips and a sound that arrives a moment later from far away.
function strike(
  p: T.Vector3,
  ground: boolean,
  wall: T.Box3 | undefined,
  distance: number,
  face?: T.Vector3,
) {
  const n = ground
    ? v(0, 1, 0)
    : wall
      ? boxNormal(wall, p, v())
      : (face ?? ray.direction.clone().negate())
  const surface =
    level.surface?.(p, n, wall) ?? (ground ? 'stone' : wall ? boxSurface(wall) : 'stone')
  impact.hit(p, n, surface)
  burst(v().copy(p).addScaledVector(n, 0.05), surface === 'metal' ? 2 : 5, CHIP[surface], 0.4)
  const late = distance / 340
  if (surface === 'metal') {
    fx(3600 + rnd() * 900, 1900, 0.16, 0.05, false, late)
    fx(6000, 1200, 0.05, 0.09, true, late)
  } else if (surface === 'wood') fx(900, 220, 0.08, 0.11, true, late)
  else fx(1500, 260, 0.09, 0.1, true, late)
}
// Between stations: the train waits for the player, carries them out of
// the station and, on the next page, into the next one.
const DEPART = 11
function carry(z: number) {
  const dz = z - train.position.z
  if (carAt(train, player.x, player.z, true) >= 0) player.z += dz
  for (const s of survivors) if (s.g.userData.riding) s.g.position.z += dz
  train.position.z = z
}
function trip() {
  const NEXT = stationNames[next].toUpperCase()
  if (phase === 'board') {
    openDoors(1)
    if (notice <= 0) banner('BOARD THE TRAIN   /   NEXT STOP ' + NEXT, 3)
    const car = carAt(train, player.x, player.z, false)
    if (car < 0 || !aboard(train, player.x, player.z)) return
    phase = 'ride'
    timer = 0
    // The survivors come aboard with the player.
    survivors.forEach((s, i) => {
      if (!s.hp) return
      seat(train, car, [-1.6, 0.4, 1.9][i], [0.55, 0.2, 0.6][i], s.g.position)
      s.g.userData.riding = true
    })
    banner('DOORS CLOSING   /   NEXT STOP ' + NEXT, 4)
    fx(785, 785, 0.4, 0.1)
    fx(605, 605, 0.41, 0.1, false, 0.25)
    return
  }
  if (phase === 'ride') {
    openDoors(Math.max(0, 1 - timer * 1.5))
    const t = Math.max(0, timer - 1.4)
    if (t > 0 && t < 0.1) {
      fx(152, 45, 5, 0.56)
      fx(620, 85, 6, 0.73, true)
    }
    // Pull away gently (no jolt), then settle into steady acceleration.
    carry(level.train.stop + (0.6 * t * t * t) / (t + 1))
    if (finalStop) {
      if (mode === 'play' && timer > 2.4) startEnding()
      if (train.position.z > level.train.stop + 170) train.visible = false
      return
    }
    fade(T.MathUtils.smoothstep(timer, DEPART - 2.6, DEPART - 0.3))
    if (timer > DEPART && !leaving) {
      leaving = true
      saveRun({
        to: next,
        dir: nextDir,
        round,
        kills,
        hp,
        weapon,
        grenades,
        ammo: [...ammo],
        survivors: survivors.map((s) => s.hp),
      })
      const url = new URL(location.href)
      url.searchParams.set('station', next)
      location.href = url.toString()
    }
    return
  }
  // Arriving: the train brakes into the platform with the player aboard.
  const k = Math.min(1, timer / 8)
  carry(level.train.stop - level.train.approach * (1 - k) ** 2)
  fade(1 - T.MathUtils.smoothstep(timer, 0.2, 1.6))
  openDoors(T.MathUtils.clamp((timer - 8.4) * 1.56, 0, 1))
  if (timer > 8.4 && !called) {
    called = true
    banner(level.name.toUpperCase() + '   /   STEP OFF THE TRAIN', 4)
    fx(785, 785, 0.4, 0.1)
  }
  if (timer > 9.2 && carAt(train, player.x, player.z, true) < 0) {
    phase = 'clear'
    timer = 0
  }
}
function updateWave(dt: number) {
  timer += dt
  if (riding()) {
    trip()
    return
  }
  if (phase === 'inbound') {
    train.position.z =
      level.train.stop -
      level.train.approach * Math.max(0, 1 - timer / 4.7) ** 2
    if (timer >= 4.7) spawn()
  } else if (phase === 'clear') {
    openDoors(Math.max(0, 1 - timer * 1.5))
    train.position.z = level.train.stop + 5 * Math.max(0, timer - 0.78) ** 2
    if (timer > 5) arrival()
  } else {
    openDoors(Math.min(1, timer * 1.56))
    if (surge && timer >= surge) {
      surge = 0
      banner('SECOND SURGE   /   MORE COMING OFF THE TRAIN', 2.5)
      fx(120, 40, 1.2, 0.3, true)
    }
    // Flow fields toward the player and toward a spot behind them, for the
    // ones hunting (see nav.ts). Re-seeded only when the target cell moves.
    const live = pool.some((e) => e.hp > 0 && e.g.visible)
    if (live) {
      nav.toward(hunt, player, 40)
      flankIn -= dt
      if (flankIn <= 0) {
        flankIn = 0.6
        const behind = scratchFlank.set(player.x + Math.sin(yaw) * 3.5, player.y, player.z + Math.cos(yaw) * 3.5)
        nav.toward(flank, nav.snap(behind, behind) ?? player, 40)
      }
    }
    const flying = blasts.flying
    // Only a pack hunts the player at once; the rest press on to the
    // survivors unless they are shot.
    let hunting = pool.filter((e) => e.hp > 0 && e.g.visible && e.alert > 0).length
    // Pacing: when the player is hurting and already swarmed, the rest of
    // the wave holds back a little longer.
    if (hp < 35 && pool.filter((e) => e.hp > 0 && e.g.visible).length >= 4)
      for (const e of pool) if (e.hp > 0 && timer < e.spawn) e.spawn += dt * 0.6
    for (const e of pool) {
      if (e.fall > 0) {
        e.fall -= dt
        const drop = T.MathUtils.smoothstep(0.64 - e.fall, 0, 0.52)
        const side = e.g.userData.style % 2 ? 1 : -1
        e.g.rotation.order = 'YXZ'
        e.g.rotation.x = -1.32 * drop
        e.g.rotation.z = side * 0.39 * drop
        const [body, left, a, right, b] = e.g.children
        body.rotation.x = 0.14 + 0.26 * drop
        body.rotation.z = side * 0.19 * drop
        left.rotation.x = -0.54 * drop
        right.rotation.x = -0.27 * drop
        a.rotation.x *= Math.exp(-dt * 6)
        b.rotation.x *= Math.exp(-dt * 5)
        a.rotation.z = -0.82 * drop
        b.rotation.z = 0.55 * drop
        if (e.fall < 0.23 && e.fall + dt >= 0.23) fx(156, 39, 0.31, 0.225, true)
        e.g.children[5].visible = e.g.children[6].visible = drop < 0.22
        if (e.fall <= 0) e.g.visible = false
        continue
      }
      if (e.hp <= 0 || timer < e.spawn) continue
      const p = e.g.position
      if (!e.g.visible) {
        fx(156, 60, 0.8, 0.087, true)
        fx(590, 114, 0.57, 0.063, true, 0.24)
      }
      e.g.visible = true
      if (!survivors[e.target]?.hp)
        e.target = survivors.findIndex((s) => s.hp > 0)
      const survivor = survivors[e.target]
      if (!survivor) {
        change('end')
        return
      }
      // Perception: same side of the gates, then how far by foot.
      const side = (player.z - gateZ) * (p.z - gateZ) >= 0
      const path = side ? nav.distance(hunt, p) : Infinity
      const sense = [7, 14, 4][e.kind]
      if (path < sense && (e.alert > 0 || hunting < huntCap())) {
        if (!e.alert) hunting++
        e.alert = Math.max(e.alert, 1.2)
      }
      e.alert = Math.max(0, e.alert - dt)
      const close =
        side &&
        p.distanceTo(player) < 2.4 &&
        Math.abs(player.y - p.y) < 1.4
      const chase = close || (side && path < Infinity && e.alert > 0)
      const goal = chase ? player : survivor.g.position
      const passage = laneX(e.passage)
      let dest: T.Vector3
      if (chase && !close && path > 1.6) {
        // Hunting: walk the flow field; flankers take the long way round
        // to come in from behind while they are still far off.
        const route = e.role && path > 5 && nav.distance(flank, p) < Infinity ? flank : hunt
        dest = nav.next(route, p, scratchRoute) ? scratchRoute : level.steer(p, e, passage, true, goal, waypoint)
      } else dest = level.steer(p, e, passage, chase, goal, waypoint)
      const delta = scratchDelta.copy(dest).sub(p)
      delta.y = 0
      // Live grenades: scatter away from them (brutes do not care).
      if (e.kind !== 2)
        for (const g of flying) {
          const ax = p.x - g.x,
            az = p.z - g.z,
            d = Math.hypot(ax, az)
          if (d < 4.5 && d > 0.01 && Math.abs(g.y - p.y) < 3) {
            delta.normalize()
            delta.x += (ax / d) * (4.5 - d) * 0.7
            delta.z += (az / d) * (4.5 - d) * 0.7
          }
        }
      // Lunge: a short burst at the player from a few metres out.
      e.leap -= dt
      e.lunge = Math.max(0, e.lunge - dt)
      const reach = goal === player ? p.distanceTo(player) : Infinity
      if (chase && !e.crawl && e.kind !== 2 && e.leap <= 0 && reach > 1.4 && reach < 3.4 && Math.abs(player.y - p.y) < 0.5) {
        e.lunge = 0.34
        e.leap = 2.2 + rnd() * 1.6
        fx(220, 70, 0.32, 0.3, true)
      }
      const facing = Math.atan2(delta.x, delta.z) - e.g.rotation.y
      e.g.rotation.y +=
        Math.atan2(Math.sin(facing), Math.cos(facing)) * Math.min(1, dt * 10)
      e.hurt -= dt
      e.cool -= dt
      const attacking = p.distanceTo(goal) < (e.crawl ? 1.0 : 1.14)
      const oldX = p.x,
        oldZ = p.z
      if (!attacking && e.hurt <= 0) {
        const step = delta.normalize().multiplyScalar(dt * e.speed * (e.lunge > 0 ? 2.7 : 1))
        for (const other of pool) {
          if (other === e || !other.g.visible || other.hp <= 0) continue
          const offset = scratchOffset.copy(p).sub(other.g.position)
          offset.y = 0
          const gap = offset.length()
          if (gap < 0.58 && gap > 0.001) {
            step.x += (offset.x / gap) * (0.58 - gap) * dt * 5
            step.z += (offset.z / gap) * (0.58 - gap) * dt * 3
          }
        }
        if (
          p.z > gateZ - 2 &&
          p.z < gateZ + 1.1 &&
          Math.abs(p.y - gate.y) < 0.5 &&
          !chase
        ) {
          step.x = T.MathUtils.clamp(passage - p.x, -dt * 2.5, dt * 2.5)
        }
        const next = scratchNext.copy(p).add(step)
        next.y = level.floor(next.x, next.z, p.y) + 0.68
        const cover = props.find(
          (obj) => obj.hp > 0 && obj.hit.distanceToPoint(next) < 0.19,
        )
        if (cover) {
          if (e.cool <= 0) {
            cover.hp--
            e.cool = 0.5
            burst(next, 9, 0xa99579)
            if (cover.hp <= 0) cover.group.visible = false
          }
        } else if (gates.pass(p, next, e)) {
          if (!walls.some((b) => b.distanceToPoint(next) < 0.19)) p.add(step)
          else p.x += step.x
        }
        p.y = level.floor(p.x, p.z, p.y)
      } else if (attacking && e.cool <= 0) {
        e.cool = 0.62
        fx(270, 55, 0.34, 0.51, true)
        if (goal === player) {
          hp = Math.max(0, hp - (e.kind === 2 ? 26 : e.crawl ? 10 : 16))
          damage = 1
        } else {
          survivor.fear = 1
          survivor.hp = Math.max(0, survivor.hp - 14)
          survivor.g.visible = !!survivor.hp
          banner(survivor.hp ? 'SURVIVORS UNDER ATTACK' : 'SURVIVOR LOST', 1.1)
        }
        if (hp <= 0 || !survivors.some((s) => s.hp)) {
          change('end')
          return
        }
      }
      const travel = Math.hypot(p.x - oldX, p.z - oldZ)
      e.g.userData.stride = T.MathUtils.damp(
        e.g.userData.stride,
        Math.min(1, travel / Math.max(0.0001, dt * e.speed)),
        12,
        dt,
      )
      e.phase +=
        travel * (level.slope(p.x, p.z, p.y) ? 5.64 : 4.67) +
        (1 - e.g.userData.stride) * dt * 2.19
      animate(
        e.g,
        e.phase,
        attacking ? Math.max(0, Math.sin((e.cool - 0.46) * 7.2)) : 0,
      )
      if (e.crawl) {
        // Down on its chest, dragging itself on its arms.
        e.g.rotation.order = 'YXZ'
        e.g.rotation.x = T.MathUtils.damp(e.g.rotation.x, 1.3, 8, dt)
        const [, l, a, r, b] = e.g.children
        l.rotation.x = -0.2 + 0.1 * Math.sin(e.phase)
        r.rotation.x = -0.2 - 0.1 * Math.sin(e.phase)
        a.rotation.x = -2.4 + 0.5 * Math.sin(e.phase)
        b.rotation.x = -2.4 - 0.5 * Math.sin(e.phase)
      } else if (e.lunge > 0) e.g.rotation.x = 0.25 * Math.sin((e.lunge / 0.34) * Math.PI)
      else if (e.g.rotation.x) e.g.rotation.x = 0
      if (e.hurt > 0) {
        e.g.children[0].rotation.x -= e.hurt * 2.2
        e.g.children[0].children[1].rotation.z += e.hurt * 1.7
      }
    }
    if (!pool.some((e) => e.hp > 0 || e.fall > 0)) {
      phase = 'clear'
      timer = 0
      hp = Math.min(100, hp + 25)
      ammo.splice(0, caps.length, ...caps)
      reload = 0
      grenades = Math.min(5, grenades + 1)
      banner('WAVE CLEAR   /   +25 HEALTH   +1 GRENADE', 3)
      fx(485, 970, 0.65, 0.17)
      fx(56, 245, 4.7, 0.39)
      if (round % WAVES_PER_STOP === 0 && !benchmark) phase = 'board'
    }
  }
}
function runExpress(dt: number) {
  if (!express) return
  if (!express.visible) {
    expressAt -= dt
    if (expressAt <= 0 && phase === 'defend') {
      express.visible = true
      express.position.set(-level.train.x, level.train.y, level.train.stop + 280)
      // Horn far off, then the roar as it sweeps through the station.
      fx(311, 311, 1.1, 0.05, false, 6)
      fx(392, 392, 1.1, 0.04, false, 6)
      fx(75, 42, 9, 0.32, true, 11)
      fx(1500, 300, 7, 0.06, true, 12)
    }
    return
  }
  express.position.z -= dt * 19
  if (express.position.z < level.train.stop - 300) {
    express.visible = false
    expressAt = 45 + rnd() * 35
  }
}
function play(dt: number) {
  gates.tick(dt)
  runExpress(dt)
  pigeons?.tick(dt)
  city?.tick(dt, cam)
  shot -= dt
  hit -= dt
  damage = Math.max(0, damage - dt * 1.9)
  notice -= dt
  kick = Math.max(0, kick - dt * 8)
  if (reload > 0) {
    reload -= dt
    if (reload <= 0) ammo[weapon] = caps[weapon]
  }
  aim = T.MathUtils.lerp(
    aim,
    (right || keys.has('KeyQ') || pad?.aim) && reload <= 0 ? 1 : 0,
    Math.min(1, dt * 18),
  )
  // Move the train (and whoever rides it) before placing the camera, so the
  // view never trails the car by a frame.
  updateWave(dt)
  walk(dt)
  if (mode !== 'play') return
  if (hp <= 0) {
    change('end')
    return
  }
  throwing = Math.max(0, throwing - dt)
  blasts.tick(dt, cam)
  if ((fire || keys.has('KeyF') || pad?.fire) && shot <= 0 && reload <= 0 && throwing <= 0) shoot()
  pad?.status(canSlide(), String(weapon + 1), crouch, grenades)
  for (const [i, s] of survivors.entries()) {
    s.fear = Math.max(0, s.fear - dt * 0.55)
    const threat = pool.some(
      (e) =>
        e.hp > 0 && e.g.visible && e.g.position.distanceTo(s.g.position) < 4.5,
    )
    const attention =
      pool.find(
        (e) =>
          e.hp > 0 &&
          e.g.visible &&
          e.g.position.distanceToSquared(s.g.position) < 16,
      )?.g.position ?? player
    const look = Math.atan2(
      s.g.position.x - attention.x,
      Math.max(0.88, s.g.position.z - attention.z),
    )
    s.g.rotation.y = T.MathUtils.damp(
      s.g.rotation.y,
      Math.PI + 0.31 * look,
      5,
      dt,
    )
    pose(s.g, time + i * 3, Math.max(s.fear, threat ? 0.76 : 0.03), 0.6 * look)
  }
  switchTime = Math.max(0, switchTime - dt)
  const pace =
    onFloor &&
    (keys.has('KeyW') ||
      keys.has('KeyS') ||
      keys.has('KeyA') ||
      keys.has('KeyD') ||
      Math.hypot(pad?.x ?? 0, pad?.y ?? 0) > 0.2)
  stride = T.MathUtils.lerp(
    stride,
    pace ? (keys.has('ShiftLeft') || pad?.sprint ? 1 : 0.45) : 0,
    1 - Math.exp(-9 * dt),
  )
  const waist = 1 - aim,
    dip =
      Math.sin((Math.max(0, reload) * Math.PI) / reloadTotal) +
      Math.sin(Math.max(0, throwing) * Math.PI / 0.6) * 0.9 +
      0.83 * (switchTime / 0.25) ** 2
  // Fully aimed through a scope, the scope view replaces the gun model.
  const glass =
    arsenal[weapon].sight?.kind === 'scope' && throwing <= 0
      ? T.MathUtils.smoothstep(aim, 0.78, 0.97)
      : 0
  scopeView(glass)
  guns.forEach(({ g, pump }, i) => {
    g.visible = i === weapon && throwing < 0.45 && glass < 0.98
    if (!g.visible) return
    const hold = arsenal[i].hold
    if (pump) {
      // Rack the pump back and forward between shots.
      const k = shot > 0 ? 1 - shot / arsenal[i].delay : 1
      pump.position.z = 0.085 * Math.sin(Math.PI * T.MathUtils.clamp((k - 0.25) / 0.5, 0, 1))
    }
    g.position.set(
      (hold.x +
        (0.003 + 0.016 * stride) * Math.sin(move / 2) +
        0.0017 * Math.sin(1.98 * time)) *
        waist,
      (-0.121 +
        (0.002 + 0.014 * stride) * Math.sin(move) -
        stride * 0.029 +
        landing * 0.34 +
        0.002 * Math.cos(time * 2)) *
        waist +
        hold.aimY * aim -
        0.24 * dip +
        0.012 * kick * Math.min(2, arsenal[i].kick) -
        0.05 * duck * (slide > 0 ? 0 : 1) * waist,
      hold.z +
        hold.aimZ * aim +
        0.027 * kick * Math.min(2, arsenal[i].kick),
    )
    // Lag behind fast turns (turn is the view's yaw rate).
    const lag = T.MathUtils.clamp(turn, -6, 6) * (1 - 0.7 * aim)
    g.position.x += lag * 0.0045
    g.rotation.set(
      0.052 * kick * Math.min(2.2, arsenal[i].kick) + 0.075 * dip,
      (0.188 + 0.13 * stride) * waist + 0.34 * dip + lag * 0.012,
      -0.48 * dip +
        (0.035 - 0.155 * stride) * waist +
        0.008 * waist * Math.sin(move / 2),
    )
  })
  level.handLight(player.x, player.y, player.z, handBase, handTilt)
  setBounce(handBase, kick, yaw, aim, handTilt.x, handTilt.y, pitch)
  flash.visible = kick > 0.62 && glass < 0.5
  flash.position
    .copy(guns[weapon].g.position)
    .add(
      v(0, arsenal[weapon].muzzle[0], -arsenal[weapon].muzzle[1]).applyQuaternion(
        guns[weapon].g.quaternion,
      ),
    )
  impact.tick(dt, cam)
  for (const b of chips)
    if (b.life > 0) {
      b.m.position.addScaledVector(b.vel, dt)
      b.vel.y -= 11 * dt
      const base =
        level.floor(b.m.position.x, b.m.position.z, b.m.position.y + 0.3) +
        0.022
      if (b.m.position.y < base && b.vel.y < 0) {
        b.m.position.y = base
        b.vel.y *= -0.29
        b.vel.x *= 0.68
        b.vel.z *= 0.68
      }
      b.m.rotation.x += dt * 13
      b.life -= dt
      b.m.visible = b.life > 0
    }
  el('hurt').style.opacity = String(damage)
  el('hit').innerText = hit > 0 ? '×' : ''
  el('hit').className = hit > 0 ? ['body', 'head', 'kill'][hitKind] : ''
  el('notice').hidden = notice <= 0
  el('cross').hidden = aim > 0.3
  const update = (id: string, html: string) => {
    if (el(id).innerHTML !== html) el(id).innerHTML = html
  }
  update(
    'wave',
    'WAVE ' + String(round).padStart(2, '0') + '  ' + String(kills).padStart(3, '0') + ' KILLS',
  )
  update(
    'team',
    'SURVIVORS ' +
      survivors.filter((s) => s.hp > 0).length +
      '/3  ' +
      survivors.map((s) => String(Math.max(0, Math.round(s.hp))).padStart(3, '0')).join(' '),
  )
  const bars = Math.round(Math.max(0, hp) / 10)
  update(
    'health',
    '<span' +
      (hp > 35 ? '' : ' class="low"') +
      '>HP ' +
      String(Math.max(0, hp)).padStart(3, '0') +
      '  ' +
      '\u258c'.repeat(bars) +
      '<span style="opacity:.35">' +
      '\u258c'.repeat(10 - bars) +
      '</span></span>',
  )
  update(
    'ammo',
    arsenal[weapon].name.toUpperCase() +
      '  ' +
      (reload > 0
        ? 'RELOADING'
        : String(ammo[weapon]).padStart(2, '0') + '/' + caps[weapon]) +
      '\nGRENADE ' +
      grenades +
      (crouch ? '   CROUCHED' : ''),
  )
  stamp()
}
// Body-camera timestamp in Chicago time with its UTC offset, as on a
// recording overlay. The unit line is per station.
const clockFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Chicago',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
  timeZoneName: 'longOffset',
})
let lastStamp = ''
function stamp() {
  const parts: Record<string, string> = {}
  for (const p of clockFormat.formatToParts(new Date())) parts[p.type] = p.value
  const offset = (parts.timeZoneName || 'GMT-06:00').replace('GMT', '').replace(':', '') || '+0000'
  const text =
    parts.year + '-' + parts.month + '-' + parts.day + ' ' +
    parts.hour + ':' + parts.minute + ':' + parts.second + ' ' + offset
  if (text === lastStamp) return
  lastStamp = text
  el('clock').textContent = text
}
el('unit').textContent = level.unit
stamp()
setInterval(stamp, 1000)
let last = 0,
  samples: number[] = [],
  frames = 0
// At 512 x 288 the blurred reflection needs silhouettes, not small fittings.
function prepareMirror() {
  updateCrowd(cam, true)
  updateKit(cam, 0, time)
}
// Dev tests can hold the real loop and step frames themselves.
let stepping = false
function tick(now: number) {
  if (!stepping) requestAnimationFrame(tick)
  if (import.meta.env.DEV && !stepping && (window as { __hold?: boolean }).__hold) return
  const ms = now - last
  render.info.reset()
  last = now
  if (mode === 'pause' || mode === 'end') {
    if (!redraw) return
    redraw = false
    pass.begin(time, input('smooth').checked)
    render.render(scene, cam)
    pass.shade(cam)
    pass.finish()
    return
  }
  const dt = benchmark ? 1 / 60 : Math.min(ms * 0.001, 0.06)
  time += dt
  if (mode === 'title') {
    level.titleCamera(cam, time)
    cam.updateProjectionMatrix()
    extras.forEach((g, i) => animate(g, time * 1.5 + i * 2))
  } else if (mode === 'ending') {
    endT += dt
    updateWave(dt)
    endingCamera(endT)
    pigeons?.tick(dt)
    city?.tick(dt, cam)
  } else {
    const lastCab = train.position.z
    play(dt)
    if (mode === 'play' && sound)
      ambience?.(
        true,
        player.z,
        train.position.z,
        Math.min(
          32,
          Math.abs(train.position.z - lastCab) / Math.max(dt, 0.001),
        ),
      )
  }
  gates.draw()
  updatePieces()
  level.frame({
    time,
    phase,
    round,
    cam,
    height: canvas.height,
    trainZ: train.position.z,
    scale,
    playing: mode === 'play',
    prepareMirror,
  })
  updateCrowd(cam)
  updateKit(cam, canvas.height, time)
  pass.begin(time, input('smooth').checked)
  render.render(scene, cam)
  pass.shade(cam)
  if (mode === 'play') {
    render.clearDepth()
    render.render(hands, view)
    samples.push(ms)
    if (samples.length > 120) samples.shift()
    el('stats').hidden = !input('metrics').checked
    if (++frames % 45 === 0) {
      const sorted = [...samples].sort((a, b) => a - b),
        med = sorted[Math.floor(sorted.length / 2)]
      el('stats').textContent =
        Math.round(1000 / med) +
        ' FPS · ' +
        Math.round(med) +
        ' ms · P95 ' +
        Math.round(sorted[Math.floor(0.95 * sorted.length)]) +
        ' ms · ' +
        (render.info.render.calls + pass.compositeCalls()) +
        ' calls · ' +
        Math.round(render.info.render.triangles / 1000) +
        'k tris · ' +
        canvas.height +
        'p'
      const next = input('adaptive').checked
        ? adapt(med, sorted[Math.floor(0.95 * sorted.length)], now)
        : 1
      if (next !== scale) {
        scale = next
        resize()
      }
    }
  }
  pass.finish()

  if (benchmark) {
    if (frames === 165) {
      const ordered = samples.slice().sort((a, b) => a - b)
      const median = (ordered[59] + ordered[60]) * 0.5
      const p95 = ordered[113]
      const result =
        canvas.height + 'p · ' + (1000 / median).toFixed(1) + ' FPS'
      const timing =
        median.toFixed(1) + ' ms median · ' + p95.toFixed(1) + ' ms P95'
      mode = 'pause'
      redraw = false
      el('hud').hidden = true
      el('menu').hidden = false
      el('tag').textContent = 'BENCHMARK   /   120 FRAMES'
      el('title').textContent = result
      el('title').style.fontSize = 'clamp(40px, 7vw, 114px)'
      el('desc').textContent = timing
      el('startText').textContent = run ? 'CONTINUE' : 'PLAY'
      el('start').onclick = () => {
        const url = new URL(location.href)
        url.searchParams.delete('benchmark')
        location.replace(url)
      }
      el('help').textContent = 'RUN AGAIN'
      el('help').onclick = () => location.reload()
    } else {
      el('stats').textContent =
        frames <= 45 ? 'WARMING UP' : 'BENCHMARK   ' + (frames - 45) + ' / 120'
    }
  }
}

// Adaptive resolution. High and Ultra aim for 60 FPS (the phone's
// target), Performance and Balanced for 30 (older laptops). A missed
// budget drops the resolution at once; it climbs back only after a calm
// spell that doubles after each drop (up to a minute), so a hot phone
// settles on a size it can hold instead of see-sawing.
let calmUntil = 0,
  calm = 4000
function adapt(med: number, p95: number, now: number) {
  const fast = +input('quality').value >= 768
  const budget = fast ? 1000 / 60 : 1000 / 30
  const floor = fast ? 0.6 : 0.74
  if (med > budget * 1.12 || p95 > budget * 1.7) {
    calmUntil = now + calm
    calm = Math.min(60000, calm * 2)
    return Math.max(floor, scale - 0.08)
  }
  if (now > calmUntil && med < budget * 1.05 && p95 < budget * 1.3) {
    calmUntil = now + 3000
    return Math.min(1, scale + 0.04)
  }
  return scale
}

function ready() {
  input('start').disabled = false
  el('startText').textContent = run ? 'CONTINUE' : 'PLAY'
  // Arriving by train: straight back into the run, no title screen.
  if (run && !benchmark) {
    change('play')
    document.documentElement.classList.remove('arriving')
    return
  }
  document.documentElement.classList.remove('arriving')
  if (benchmark) {
    sound = false
    change('play')
    time = 0
    for (let i = 0; i < 115; i++) play(0.05)
    player.fromArray(level.benchmark.at)
    yaw = level.benchmark.yaw
    pitch = level.benchmark.pitch
  }
  requestAnimationFrame(tick)
}
Promise.all([portraits, modelsReady, level.ready])
  .catch((err) => console.error(err))
  .then(ready)
// Development builds expose the game loop to automated playtests
// (tools/playtest.mjs). The production bundle drops this block.
if (import.meta.env.DEV)
  Object.assign(window, {
    game: {
      run: (code: string) => eval(code),
      frame: () => {
        stepping = true
        tick(last + 1000 / 60)
        stepping = false
      },
    },
  })
