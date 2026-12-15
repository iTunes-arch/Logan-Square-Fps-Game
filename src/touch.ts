// Touch controls for phones and tablets: a floating thumb stick on the left,
// drag-to-look on the right, and a cluster of large translucent buttons by
// the right thumb. Hidden until the screen is touched; a key press or mouse
// click hands control back to the keyboard and mouse.

export interface TouchActions {
  look(dx: number, dy: number): void
  jump(): void
  /** Sprint button pressed: slide if moving fast enough, else toggle run. */
  dash(): boolean
  /** Toggle crouch (slides instead when sprinting). */
  crouch(): void
  grenade(): void
  reload(): void
  cycle(): void
  pause(): void
}

export interface TouchPad {
  /** True while touch is the active input. */
  active: boolean
  /** Analog stick: x right, y forward, length 0..1. */
  x: number
  y: number
  fire: boolean
  aim: boolean
  /** Running: run toggled on, or the stick pushed past its ring. */
  sprint: boolean
  show(play: boolean): void
  release(): void
  /** Per frame: label the dash button and weapon chip. */
  status(canSlide: boolean, weapon: string, crouched: boolean, grenades: number): void
  /** Input choice from settings: auto-detect, always touch, or never. */
  prefer(choice: 'auto' | 'touch' | 'keys'): void
}

const LOOK_GAIN = 2.6

const glyphs: Record<string, string> = {
  fire: '<circle cx="12" cy="12" r="6.5"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/>',
  aim: '<rect x="3" y="8" width="18" height="8" rx="1"/><circle cx="12" cy="12" r="2"/>',
  jump: '<path d="M5 15l7-7 7 7"/><path d="M5 20h14"/>',
  dash: '<path d="M4 17l6-5-6-5M12 17l6-5-6-5"/>',
  reload: '<path d="M19 12a7 7 0 1 1-2.1-5"/><path d="M19 4v4h-4"/>',
  cycle: '<path d="M4 9h13l-3-3M20 15H7l3 3"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  crouch: '<path d="M6 9l6 6 6-6"/><path d="M5 20h14"/>',
  grenade: '<ellipse cx="12" cy="14" rx="5.5" ry="6.5"/><path d="M10 7.5V5h4v2.5M14 5l3.5 2.5"/>',
}

function button(id: string, label: string) {
  const b = document.createElement('div')
  b.className = 'tb'
  b.id = 't-' + id
  b.innerHTML =
    '<svg viewBox="0 0 24 24">' + glyphs[id] + '</svg><span>' + label + '</span>'
  return b
}

export function touchControls(act: TouchActions): TouchPad {
  const root = document.createElement('div')
  root.id = 'touch'
  root.hidden = true
  const base = document.createElement('div')
  base.id = 't-stick'
  const knob = document.createElement('div')
  base.append(knob)
  root.append(base)
  const ids = ['fire', 'aim', 'jump', 'dash', 'crouch', 'grenade', 'reload', 'cycle', 'pause'] as const
  const labels = {
    fire: 'FIRE',
    aim: 'AIM',
    jump: 'JUMP',
    dash: 'RUN',
    crouch: 'CROUCH',
    grenade: '3',
    reload: 'RELOAD',
    cycle: '1',
    pause: '',
  }
  const btn = Object.fromEntries(ids.map((id) => [id, button(id, labels[id])])) as Record<
    (typeof ids)[number],
    HTMLDivElement
  >
  ids.forEach((id) => root.append(btn[id]))
  document.body.append(root)

  const pad: TouchPad = {
    active: false,
    x: 0,
    y: 0,
    fire: false,
    aim: false,
    sprint: false,
    show,
    release,
    status,
    prefer,
  }
  let choice: 'auto' | 'touch' | 'keys' = 'auto'
  function prefer(c: typeof choice) {
    choice = c
    if (c !== 'auto') {
      pad.active = c === 'touch'
      if (!pad.active) release()
      show(playing)
    }
  }
  let playing = false,
    runLock = false,
    edge = false
  // Pointer id → role. Each finger keeps the role it started with.
  const roles = new Map<number, { role: string; x: number; y: number }>()
  let stickId = -1,
    sx = 0,
    sy = 0

  function radius() {
    return Math.min(innerWidth, innerHeight) * 0.14
  }
  function idleStick() {
    base.classList.remove('on')
    base.style.transform = ''
    knob.style.transform = ''
  }
  function show(play: boolean) {
    playing = play
    root.hidden = !(play && pad.active)
    document.body.classList.toggle('touch', pad.active)
  }
  function release() {
    roles.clear()
    stickId = -1
    pad.x = pad.y = 0
    pad.fire = pad.aim = pad.sprint = false
    runLock = edge = false
    idleStick()
    for (const id of ids) btn[id].classList.remove('on')
  }
  let lastDash = '',
    lastWeapon = '',
    lastNades = ''
  function status(canSlide: boolean, weapon: string, crouched: boolean, grenades: number) {
    btn.crouch.classList.toggle('on', crouched)
    btn.grenade.classList.toggle('empty', grenades <= 0)
    if (String(grenades) !== lastNades)
      btn.grenade.querySelector('span')!.textContent = lastNades = String(grenades)
    pad.sprint = runLock || edge
    btn.dash.classList.toggle('on', pad.sprint)
    btn.aim.classList.toggle('on', pad.aim)
    const dash = canSlide ? 'SLIDE' : 'RUN'
    if (dash !== lastDash) btn.dash.querySelector('span')!.textContent = lastDash = dash
    if (weapon !== lastWeapon) btn.cycle.querySelector('span')!.textContent = lastWeapon = weapon
  }
  function engage(on: boolean) {
    if (choice !== 'auto' || pad.active === on) return
    pad.active = on
    if (!on) release()
    show(playing)
  }

  root.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return
    e.preventDefault()
    const t = (e.target as Element).closest('.tb')
    const id = t?.id.slice(2) ?? ''
    if (t) {
      t.classList.add('on')
      if (id === 'fire') pad.fire = true
      else if (id === 'aim') pad.aim = !pad.aim
      else if (id === 'jump') act.jump()
      else if (id === 'dash') {
        if (!act.dash()) runLock = !runLock
      } else if (id === 'crouch') act.crouch()
      else if (id === 'grenade') act.grenade()
      else if (id === 'reload') act.reload()
      else if (id === 'cycle') act.cycle()
      else if (id === 'pause') return act.pause()
      roles.set(e.pointerId, { role: id, x: e.clientX, y: e.clientY })
      return
    }
    if (e.clientX < innerWidth * 0.42 && stickId < 0) {
      // The stick appears under the thumb, wherever it lands.
      stickId = e.pointerId
      sx = e.clientX
      sy = e.clientY
      base.classList.add('on')
      base.style.transform = `translate(${sx}px, ${sy}px)`
      roles.set(e.pointerId, { role: 'stick', x: sx, y: sy })
      return
    }
    roles.set(e.pointerId, { role: 'look', x: e.clientX, y: e.clientY })
  })
  addEventListener('pointermove', (e) => {
    const r = roles.get(e.pointerId)
    if (!r) return
    if (r.role === 'stick') {
      const R = radius()
      let dx = e.clientX - sx,
        dy = e.clientY - sy
      const d = Math.hypot(dx, dy)
      // Drag well past the ring to run, as on a console stick click.
      edge = d > R * 1.35 && -dy > Math.abs(dx) * 0.7
      if (d > R) {
        // Let the base trail the thumb so the stick never runs out.
        const pull = d - R * (edge ? 1.6 : 1)
        if (pull > 0) {
          sx += (dx / d) * pull
          sy += (dy / d) * pull
          base.style.transform = `translate(${sx}px, ${sy}px)`
          dx = e.clientX - sx
          dy = e.clientY - sy
        }
      }
      const k = Math.min(1, R / Math.max(1e-6, Math.hypot(dx, dy)))
      knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`
      const m = Math.min(1, Math.hypot(dx, dy) / R)
      const live = m < 0.12 ? 0 : (m - 0.12) / 0.88
      const n = Math.max(1e-6, Math.hypot(dx, dy))
      pad.x = (dx / n) * live
      pad.y = (-dy / n) * live
      return
    }
    if (r.role === 'look' || r.role === 'fire') {
      // The fire button also steers, so you can track while shooting.
      act.look((e.clientX - r.x) * LOOK_GAIN, (e.clientY - r.y) * LOOK_GAIN)
      r.x = e.clientX
      r.y = e.clientY
    }
  })
  const lift = (e: PointerEvent) => {
    const r = roles.get(e.pointerId)
    if (!r) return
    roles.delete(e.pointerId)
    if (r.role === 'stick') {
      stickId = -1
      pad.x = pad.y = 0
      edge = false
      runLock = false
      idleStick()
    } else if (r.role in btn) {
      if (r.role === 'fire') pad.fire = false
      if (r.role !== 'aim' && r.role !== 'dash' && r.role !== 'crouch')
        btn[r.role as 'fire'].classList.remove('on')
    }
  }
  addEventListener('pointerup', lift)
  addEventListener('pointercancel', lift)
  root.addEventListener('contextmenu', (e) => e.preventDefault())

  // Touch takes over on the first touch anywhere; keys or a mouse hand back.
  addEventListener(
    'pointerdown',
    (e) => {
      if (e.pointerType === 'touch' || e.pointerType === 'pen') engage(true)
      else if (e.pointerType === 'mouse') engage(false)
    },
    { capture: true },
  )
  addEventListener('keydown', () => engage(false), { capture: true })
  if (matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches)
    engage(true)
  return pad
}
