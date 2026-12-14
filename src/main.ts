import { stationSound } from './ambience'
import { setBounce } from './props'
import { capture } from './reflection'
import { cinema } from './cinema'
import { environmentTick } from './station'
import { updateReflections } from './finish'
import { arsenal, emitter, energyFX } from './energy'
import { makeGates, gateZ, laneX } from './gates'
import { portraits } from './people'
import './style.css'
import * as T from 'three'
import { halo, rnd } from './art'
import { station, props, surface, walls } from './station'
import { buildTrain, train, stops, openDoors } from './train'
import { person, animate, blaster, crowd, idle, lightCrowd } from './actors'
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
const pass = cinema(render, scene)
scene.background = new T.Color(0x071625)
scene.fog = new T.FogExp2(0x365575, 0.029)
cam.rotation.order = 'YXZ'
lightCrowd(scene)
station(scene)
const gates = makeGates(scene, () => {
  fx(920, 720, 0.095, 0.044)
  fx(380, 130, 0.13, 0.13, true, 0.14)
})
const walker = { gate: -1 }
let vy = 0,
  onFloor = true,
  landing = 0
buildTrain()
scene.add(train)
const energy = energyFX(scene)
const guns = [blaster(0), blaster(1), emitter(2), emitter(3)]
hands.add(...guns.map((b) => b.g))
const flash = halo(hands, 0, 0, 0, 0.48, 0.48, 0xffc46c)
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
    h * devicePixelRatio,
    (mode === 'title' ? 900 : +input('quality').value) * scale,
  )
  render.setSize(Math.round((w / h) * size), Math.round(size), false)
}
type State = 'title' | 'play' | 'pause' | 'end'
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
resize()
window.onresize = resize
let sound = localStorage.getItem('sound') !== 'off',
  ac: AudioContext | undefined
el('audio').classList.toggle('off', !sound)
let ambience: ReturnType<typeof stationSound> | undefined
function initAudio() {
  ac ??= new AudioContext()
  ambience ??= stationSound(ac)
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
  amp.connect(ac.destination)
  if (noise) {
    const b = ac.createBuffer(
        1,
        Math.ceil(time * ac.sampleRate),
        ac.sampleRate,
      ),
      data = b.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    const src = ac.createBufferSource(),
      filter = ac.createBiquadFilter()
    src.buffer = b
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(freq, t)
    filter.frequency.exponentialRampToValueAtTime(to, t + time)
    src.connect(filter)
    filter.connect(amp)
    src.start(t)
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
el('close').onclick = () => dialog('')
const survivors = [-1, 0, 1].map((i) => {
  const g = person(i + 5)
  scene.add(g)
  g.position.set(i * 1.85, 4, 17.93 + Math.abs(i) * 0.29)
  g.rotation.y = Math.PI
  return { g, hp: 100, fear: 0 }
})
const extras = [
  [1.29, -3.36],
  [2.21, -7.5],
  [-0.23, -9.4],
  [0.53, -14],
].map(([x, z], i) => {
  const g = person(i)
  scene.add(g)
  g.position.set(x, 0, z)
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
    winter: 0,
    spawn: 0,
    hurt: 0,
    cool: 0,
    fall: 0,
  }
})
const updateCrowd = crowd(scene, [
  ...pool.map((e) => e.g),
  ...extras,
  ...survivors.map((s) => s.g),
])
const pieces = new T.InstancedMesh(
  new T.BoxGeometry(),
  new T.MeshBasicMaterial(),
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
let chipIndex = 0
function burst(p: T.Vector3, n: number, color: number) {
  for (let j = 0; j < n; j++) {
    const b = chips[chipIndex++ % chips.length]
    b.m.position.copy(p)
    b.m.visible = true
    b.color.setHex(color)
    b.m.scale.set(0.02 + rnd() * 0.045, 0.04 + rnd() * 0.105, 0.035)
    b.life = 0.28 + rnd() * 0.54
    b.vel.set((rnd() - 0.5) * 4, rnd() * 4, (rnd() - 0.5) * 4)
  }
}
const keys = new Set<string>(),
  player = v(),
  ray = new T.Ray(),
  point = v()
let lastFoot = 0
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
  shot = 0,
  kick = 0,
  reload = 0,
  hit = 0,
  notice = 0
let phase: 'inbound' | 'defend' | 'clear' = 'inbound'
const caps = arsenal.map((a) => a.capacity),
  ammo = [...caps]
let best = Number(localStorage.getItem('round') || 0)
function banner(s: string, t = 2) {
  el('notice').textContent = s
  notice = t
}
function arrival() {
  round++
  phase = 'inbound'
  timer = 0
  train.position.z = -75
  openDoors(0)
  banner('TRAIN INBOUND   /   WAVE ' + round, 3)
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
  const count = Math.min(pool.length, 4 + round * 2)
  pool.forEach((e, i) => {
    e.hp = i < count ? 2 + Math.floor(round / 5) : 0
    e.fall = 0
    e.g.visible = false
    e.lane =
      (i % 2 ? 1 : -1) *
      (0.24 + rnd() * 0.72) *
      (Math.floor(i / 4) % 2 ? 1 : -1)
    e.target = i % 3
    e.gate = -1
    e.passage = e.target * 2 + (Math.floor(i / 3) % 2)
    e.winter = 0
    e.phase = i
    e.cool = 0.7
    e.hurt = 0
    e.spawn = Math.floor(i / 4) * 1.28 + (i % 4) * 0.18 + 0.46
    e.g.scale.y = 0.93 + rnd() * 0.13
    e.g.rotation.set(0, -Math.PI / 2, 0)
    e.g.position.set(4.83, 0, train.position.z + stops[i % 4])
    e.speed = 1.32 + Math.min(round * 0.14, 1.74) + rnd() * 0.47
  })
}
function reset() {
  energy.tick(1)
  walker.gate = -1
  gates.reset()
  vy = landing = 0
  onFloor = true
  hp = 100
  kills = 0
  round = 0
  weapon = 0
  shot = kick = reload = aim = damage = hit = move = 0
  ammo.splice(0, caps.length, ...caps)
  player.set(0, 1.35, 2.7)
  yaw = -0.15
  pitch = -0.18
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
  arrival()
}
function release() {
  keys.clear()
  fire = right = false
}
function change(state: State) {
  const before = mode
  mode = state
  if (state !== 'play') ambience?.(false, 0, 0, 0)
  release()
  dialog('')
  resize()
  el('hud').hidden = state !== 'play'
  el('menu').hidden = state === 'play'
  extras.forEach((g) => (g.visible = state === 'title'))
  if (state === 'play') {
    initAudio()
    if (before !== 'pause') {
      reset()
      samples = []
      frames = 0
    }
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
    train.position.z = -6.16
    openDoors(0)
    survivors.forEach((s) => (s.g.visible = true))
  }
  el('tag').textContent = title
    ? 'ZOMBIE SURVIVAL'
    : 'WAVE ' + round + '   /   ' + kills + ' ELIMINATED'
  el('title').innerHTML = title
    ? 'LOGAN<br>SQUARE'
    : paused
      ? 'PAUSED'
      : 'SHIFT<br>OVER'
  el('desc').innerHTML =
    title || paused
      ? 'Hold the stairs. Protect the survivors<br>behind the turnstiles.'
      : hp <= 0
        ? 'You were overrun.'
        : 'The survivors were lost.'
  el('startText').textContent = title ? 'PLAY' : paused ? 'RESUME' : 'RETRY'
  el('quit').hidden = title
  el('best').textContent = best ? 'BEST WAVE   ' + best : ''
}
change('title')
el('start').onclick = () => change('play')
el('quit').onclick = () => change('title')
document.onpointerlockchange = () => {
  if (!document.pointerLockElement && mode === 'play') change('pause')
}
window.onblur = () => {
  if (mode === 'play') change('pause')
}
function look(dx: number, dy: number) {
  const m = +input('sensitivity').value * 0.000365 * (1 - aim * 0.44)
  yaw -= dx * m
  pitch = T.MathUtils.clamp(pitch - dy * m, -1.36, 1.36)
}
window.onmousemove = (e) => {
  if (mode === 'play' && document.pointerLockElement)
    look(e.movementX, e.movementY)
}
canvas.oncontextmenu = (e) => e.preventDefault()
canvas.onmousedown = (e) => {
  if (mode === 'play') {
    if (e.button === 0) {
      if (!fire && shot <= 0 && reload <= 0) shoot()
      fire = true
    }
    if (e.button === 2) right = true
  }
}
window.onmouseup = (e) => {
  if (e.button === 0) fire = false
  if (e.button === 2) right = false
}
function recharge() {
  if (reload <= 0 && ammo[weapon] < caps[weapon]) {
    reload = 1.3
    fx(240, 840, 0.57, 0.13)
    fx(450, 240, 0.22, 0.09, false, 1)
  }
}
window.onkeydown = (e) => {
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
    if (onFloor) {
      vy = 6.85
      onFloor = false
      fx(150, 68, 0.17, 0.14, true)
    }
  }
  if (['Escape', 'KeyP'].includes(e.code)) change('pause')
  if (e.code === 'KeyR') recharge()
  if (/^Digit[1-4]$/.test(e.code)) {
    weapon = Number(e.code.slice(-1)) - 1
    banner(arsenal[weapon].name, 0.82)
    reload = 0
    shot = 0.17
    fx(380, 160, 0.15, 0.12)
  }
}
window.onkeyup = (e) => keys.delete(e.code)
// Solid footprint for the stair boundaries, gate pedestals and props.
// A jump can clear a low bin. Descending onto it leaves a stable landing.
function footprint(x: number, z: number) {
  let height = surface(z)
  function check(b: T.Box3) {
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
  if (z < -36 || z > 21 || Math.abs(x) > (z >= 8 ? 6.2 : z > 0 ? 1.86 : 3.15))
    return true

  const h = footprint(x, z)
  return (
    h > Math.max(player.y + 0.02, surface(z) + 0.001) ||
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
  const vec = v(axis('KeyD', 'KeyA'), 0, axis('KeyS', 'KeyW'))
    .normalize()
    .applyAxisAngle(v(0, 1, 0), yaw)
  const dist = dt * (keys.has('ShiftLeft') ? 6.45 : 4.21) * (1 - 0.51 * aim)
  if (!blocked(player.x + vec.x * dist, player.z)) player.x += vec.x * dist
  if (!blocked(player.x, player.z + vec.z * dist)) player.z += vec.z * dist
  const ground = footprint(player.x, player.z)
  if (onFloor && player.y - ground > 0.24) onFloor = false
  if (!onFloor) {
    player.y += vy * dt - 10 * dt * dt
    vy -= 20 * dt
    const nearSign =
      Math.abs(player.x) < 2.08 &&
      (Math.abs(player.z + 12) < 0.25 || Math.abs(player.z + 23) < 0.25)
    const roof = nearSign
      ? 1.21
      : player.z < 0
        ? 3.78
        : player.z < 6
          ? 5.12
          : 5.31
    if (player.y > roof) {
      player.y = roof
      vy = Math.min(0, vy)
    }
    if (player.y <= ground) {
      landing = Math.min(0.105, Math.abs(vy) * 0.015)
      vy = 0
      onFloor = true
      fx(210, 54, 0.24, 0.27, true)
    }
  }
  if (onFloor) {
    player.y = ground
    move += vec.length() * dist * 2.75
  }
  landing *= Math.exp(-12 * dt)
  if (Math.floor(move / Math.PI) !== lastFoot) {
    lastFoot = Math.floor(move / Math.PI)
    fx(310, 90, 0.17, 0.21, true)
  }
  cam.position.copy(player)
  cam.position.y += 1.59 + Math.sin(move) * 0.03 - landing
  if (Math.abs(player.x) < 2.25 && Math.abs(player.z - gateZ) < 1.1) {
    const clear = 5.98 + Math.max(0, Math.abs(player.z - gateZ) - 0.26) * 1.2
    cam.position.y = Math.min(cam.position.y, clear)
  }
  cam.rotation.set(pitch + kick * 0.011, yaw, 0, 'YXZ')
  cam.fov = 68 - arsenal[weapon].zoom * aim
  cam.updateProjectionMatrix()
}
function shoot() {
  if (!ammo[weapon]) {
    recharge()
    return
  }
  ammo[weapon]--
  shot = arsenal[weapon].delay
  flash.material.color.setHex(arsenal[weapon].color)
  kick = 1
  if (weapon > 1) {
    fx(weapon === 2 ? 150 : 1770, weapon === 2 ? 1860 : 118, 0.52, 0.25)
    fx(3900, 450, 0.56, 0.35, true)
  } else {
    fx(190, 31, 0.24, 0.45)
    fx(5600, 280, 0.24, 0.44, true)
    fx(1400, 135, 0.42, 0.15, true, 0.058)
  }
  ray.origin.copy(cam.position)
  cam.getWorldDirection(ray.direction)
  let distance = 75,
    enemy: (typeof pool)[number] | undefined,
    prop: (typeof props)[number] | undefined
  const sphere = new T.Sphere()
  for (const e of pool) {
    if (!e.g.visible || e.hp <= 0) continue
    for (const h of [0.43, 0.93, 1.29, 1.58]) {
      sphere.center.copy(e.g.position)
      sphere.center.y += h
      sphere.radius = h === 1.58 ? 0.255 : 0.357
      if (
        ray.intersectSphere(sphere, point) &&
        point.distanceTo(cam.position) < distance
      ) {
        distance = point.distanceTo(cam.position)
        enemy = e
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
    }
  for (let d = 0.15; d < distance; d += 0.16) {
    ray.at(d, point)
    if (point.y < surface(point.z) - 0.08) {
      enemy = prop = undefined
      distance = d
      break
    }
  }
  ray.at(distance, point)
  const spec = arsenal[weapon]
  function hurt(e: (typeof pool)[number], amount: number, p: T.Vector3) {
    e.hp -= amount
    e.hurt = 0.12
    hit = 0.13
    if (weapon === 3) e.winter = 3.1
    burst(p, 6, weapon < 2 ? 0xae382b : spec.color)
    if (e.hp <= 0) {
      kills++
      e.fall = 0.64
      fx(150, 62, 0.38, 0.2)
    }
  }
  if (enemy) hurt(enemy, spec.power, point)
  if (prop) {
    prop.hp -= Math.min(3, spec.power)
    burst(point, prop.hp <= 0 ? 26 : 7, prop.glass ? 0xb1e5ff : 0xc79053)
    if (prop.hp <= 0) {
      prop.group.visible = false
      fx(prop.glass ? 12000 : 2200, 400, 0.63, 0.43, true)
    }
  } else if (!enemy && distance < 75) burst(point, 4, 0xebcc88)
  if (weapon >= 2) {
    energy.start(weapon, point)
    const start = v(0.18 * (1 - aim), -0.14, -0.69)
      .applyQuaternion(cam.quaternion)
      .add(cam.position)
    energy.link(start, point)
    const targets = pool.filter((e) => e !== enemy && e.hp > 0 && e.g.visible)
    let from = point
    const jumps = weapon === 2 ? 3 : targets.length
    for (let i = 0; i < jumps && targets.length; i++) {
      targets.sort(
        (a, b) =>
          a.g.position.distanceToSquared(from) -
          b.g.position.distanceToSquared(from),
      )
      const next = targets.shift()!,
        to = next.g.position.clone().add(v(0, 1, 0))
      if (to.distanceTo(from) > (weapon === 2 ? 4.5 : 3.6)) continue
      hurt(next, weapon === 2 ? 2 : 1, to)
      if (weapon === 2) {
        energy.link(from, to)
        from = to
      }
    }
  }
}
function updateWave(dt: number) {
  timer += dt
  if (phase === 'inbound') {
    train.position.z = -4.3 - 70.7 * Math.max(0, 1 - timer / 4.7) ** 2
    if (timer >= 4.7) spawn()
  } else if (phase === 'clear') {
    openDoors(Math.max(0, 1 - timer * 1.5))
    train.position.z = -4.3 + 5 * Math.max(0, timer - 0.78) ** 2
    if (timer > 5) arrival()
  } else {
    openDoors(Math.min(1, timer * 1.56))
    for (const e of pool) {
      if (e.fall > 0) {
        e.fall -= dt
        e.g.rotation.x = -Math.min(1.51, (0.64 - e.fall) * 4)
        if (e.fall <= 0) e.g.visible = false
        continue
      }
      if (e.hp <= 0 || timer < e.spawn) continue
      const p = e.g.position
      if (!e.g.visible) fx(156, 60, 0.8, 0.087, true)
      e.g.visible = true
      if (!survivors[e.target].hp)
        e.target = survivors.findIndex((s) => s.hp > 0)
      const survivor = survivors[e.target]
      if (!survivor) {
        change('end')
        return
      }
      e.winter = Math.max(0, e.winter - dt)
      const close =
        p.distanceTo(player) < 1.23 && (player.z - gateZ) * (p.z - gateZ) >= 0
      const goal = close ? player : survivor.g.position
      const passage = laneX(e.passage)
      const dest =
        p.x > 3.15 && p.z < 0
          ? v(2.9, 0, p.z)
          : close
            ? player
            : p.z < -3
              ? v(e.lane, 0, p.z + 0.42)
              : p.z < 8.25
                ? v(e.lane, 0, 8.5)
                : p.z < 13.7
                  ? v(passage, 0, 13.9)
                  : p.z < 16.65
                    ? v(passage, 0, 16.92)
                    : goal
      const delta = dest.clone().sub(p)
      delta.y = 0
      const facing = Math.atan2(delta.x, delta.z) - e.g.rotation.y
      e.g.rotation.y +=
        Math.atan2(Math.sin(facing), Math.cos(facing)) * Math.min(1, dt * 10)
      e.hurt -= dt
      e.cool -= dt
      const attacking = p.distanceTo(goal) < 1.14
      if (!attacking && e.hurt <= 0) {
        const step = delta
          .normalize()
          .multiplyScalar(dt * e.speed * (e.winter > 0 ? 0.24 : 1))
        for (const other of pool) {
          if (other === e || !other.g.visible || other.hp <= 0) continue
          const offset = p.clone().sub(other.g.position)
          const gap = offset.length()
          if (gap < 0.54 && gap > 0.001)
            step.x += (offset.x / gap) * (0.54 - gap) * dt * 5
        }
        if (p.z > 13.55 && p.z < 16.65 && !close) {
          step.x = T.MathUtils.clamp(passage - p.x, -dt * 2.5, dt * 2.5)
        }
        const next = p.clone().add(step)
        next.y = surface(next.z) + 0.68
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
        p.y = surface(p.z)
      } else if (attacking && e.cool <= 0) {
        e.cool = 0.89
        fx(270, 55, 0.34, 0.51, true)
        if (close) {
          hp = Math.max(0, hp - 12)
          damage = 1
        } else {
          survivor.fear = 1
          survivor.hp = Math.max(0, survivor.hp - 10)
          survivor.g.visible = !!survivor.hp
          banner(survivor.hp ? 'SURVIVORS UNDER ATTACK' : 'SURVIVOR LOST', 1.1)
        }
        if (hp <= 0 || !survivors.some((s) => s.hp)) {
          change('end')
          return
        }
      }
      e.phase +=
        dt * e.speed * (e.winter > 0 ? 0.24 : 1) * (attacking ? 7 : 4.4)
      animate(
        e.g,
        e.phase,
        attacking ? Math.max(0, Math.sin((e.cool - 0.46) * 7.2)) : 0,
      )
      e.g.userData.frost = e.winter > 0 ? 1 : 0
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
      banner('WAVE CLEAR   /   +25 HEALTH', 3)
      fx(485, 970, 0.65, 0.17)
      fx(56, 245, 4.7, 0.39)
    }
  }
}
function play(dt: number) {
  gates.tick(dt)
  energy.tick(dt)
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
    (right || keys.has('KeyQ')) && reload <= 0 ? 1 : 0,
    Math.min(1, dt * 18),
  )
  walk(dt)
  updateWave(dt)
  if (mode !== 'play') return
  if ((fire || keys.has('KeyF')) && shot <= 0 && reload <= 0) shoot()
  for (const [i, s] of survivors.entries()) {
    s.fear = Math.max(0, s.fear - dt * 0.55)
    const threat = pool.some(
      (e) =>
        e.hp > 0 && e.g.visible && e.g.position.distanceTo(s.g.position) < 4.5,
    )
    idle(s.g, time + i * 3, Math.max(s.fear, threat ? 0.76 : 0.03))
    s.g.rotation.y = Math.PI + Math.sin(time * 1.6 + i * 3) * 0.13
  }
  const waist = 1 - aim,
    dip = Math.sin((Math.max(0, reload) * Math.PI) / 1.3)
  guns.forEach(({ g }, i) => {
    g.visible = i === weapon
    g.position.set(
      (0.242 + 0.009 * Math.sin(move / 2) + 0.0017 * Math.sin(1.98 * time)) *
        waist,
      (-0.136 + 0.0035 * Math.sin(move) + 0.002 * Math.cos(time * 2)) * waist -
        0.24 * dip +
        0.012 * kick,
      -0.371 + 0.034 * aim + 0.026 * kick,
    )
    g.rotation.set(
      0.052 * kick + 0.075 * dip,
      0.142 * waist + 0.34 * dip,
      0.65 * dip + 0.008 * waist * Math.sin(move / 2),
    )
  })
  setBounce(player.x, player.z, kick)
  flash.visible = kick > 0.62
  flash.position
    .copy(guns[weapon].g.position)
    .add(v(-waist * 0.115, -0.113, -0.85))
  for (const b of chips)
    if (b.life > 0) {
      b.m.position.addScaledVector(b.vel, dt)
      b.vel.y -= 11 * dt
      b.m.rotation.x += dt * 13
      b.life -= dt
      b.m.visible = b.life > 0
    }
  el('hurt').style.opacity = String(damage)
  el('hit').innerText = hit > 0 ? '×' : ''
  el('notice').hidden = notice <= 0
  el('cross').hidden = aim > 0.3
  const update = (id: string, html: string) => {
    if (el(id).innerHTML !== html) el(id).innerHTML = html
  }
  update(
    'wave',
    'WAVE <strong>' +
      String(round).padStart(2, '0') +
      '</strong>   /   ' +
      kills +
      ' KILLS',
  )
  update(
    'team',
    'SURVIVORS  ' +
      survivors.filter((s) => s.hp > 0).length +
      '/3<br>' +
      survivors
        .map((s) => '<span><b style="width:' + s.hp + '%"></b></span>')
        .join(''),
  )
  update('health', '+ <strong>' + hp + '</strong>')
  update(
    'ammo',
    arsenal[weapon].name +
      ' &nbsp; ' +
      (reload > 0
        ? 'CHARGING'
        : '<strong>' + ammo[weapon] + '</strong> / ' + caps[weapon]),
  )
}
let last = 0,
  samples: number[] = [],
  frames = 0
function tick(now: number) {
  requestAnimationFrame(tick)
  const ms = now - last
  render.info.reset()
  last = now
  if (mode === 'pause' || mode === 'end') {
    if (!redraw) return
    redraw = false
    pass.begin(time, input('smooth').checked)
    render.render(scene, cam)
    pass.finish()
    return
  }
  const dt = Math.min(ms * 0.001, 0.06)
  time += dt
  if (mode === 'title') {
    cam.position.set(1.04, 1.27, 0.47)
    cam.rotation.set(0.073, -0.119 + Math.sin(time * 0.24) * 0.012, 0, 'YXZ')
    cam.fov = 58
    cam.updateProjectionMatrix()
    extras.forEach((g, i) => animate(g, time * 1.5 + i * 2))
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
  environmentTick(time, phase, round)
  updateReflections(train.position.z, time)
  updateCrowd(cam)
  capture(render, scene, cam, time, canvas.height > 600 && scale >= 0.88)
  pass.begin(time, input('smooth').checked)
  render.render(scene, cam)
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
        ? T.MathUtils.clamp(
            scale + (med > 36 ? -0.1 : med < 24 ? 0.05 : 0),
            0.74,
            1,
          )
        : 1
      if (next !== scale) {
        scale = next
        resize()
      }
    }
  }
  pass.finish()
}
portraits
  .then(() => requestAnimationFrame(tick))
  .catch(() => requestAnimationFrame(tick))
