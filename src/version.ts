// Title-screen build badge: which build is running and whether it is the
// newest one published. version.json is fetched straight from the server
// (it is never precached), and a downloaded update is applied only when the
// player taps the badge, so nobody is reloaded in the middle of a wave.
import { registerSW } from 'virtual:pwa-register'

declare const __BUILD__: { id: string; time: string }

const build = typeof __BUILD__ === 'undefined' ? { id: 'dev', time: '' } : __BUILD__
let badge: HTMLButtonElement | null = null
let offline: HTMLElement | null = null
let offlineStarted = false
let offlineProbe = 0
let ready = false
let newer = ''
let reg: ServiceWorkerRegistration | undefined
let asking = false
let apply: ((reload?: boolean) => Promise<void>) | null = null

const when = (iso: string) =>
  iso
    ? new Date(iso)
        .toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
        .toUpperCase()
    : ''
const label = () => `BUILD ${build.id}` + (build.time ? ' · ' + when(build.time) : '')

function show(state: 'checking' | 'latest' | 'downloading' | 'ready' | 'offline' | 'dev') {
  if (!badge) return
  badge.dataset.state = state
  badge.disabled = state !== 'ready'
  badge.textContent = {
    checking: `${label()} · CHECKING FOR UPDATES`,
    latest: `✓ LATEST VERSION · ${label()}`,
    downloading: `NEW VERSION ${newer} DOWNLOADING · YOU HAVE ${build.id}`,
    ready: `↻ NEW VERSION READY · TAP TO UPDATE · YOU HAVE ${build.id}`,
    offline: `OFFLINE · ${label()}`,
    dev: 'DEV BUILD',
  }[state]
}

export async function checkVersion() {
  if (!badge) return
  if (ready) return show('ready')
  if (import.meta.env.DEV) return show('dev')
  // Keep the last answer on screen while asking again.
  if (!badge.dataset.state || badge.dataset.state === 'offline') show('checking')
  if (asking) return
  asking = true
  try {
    const r = await fetch(import.meta.env.BASE_URL + 'version.json?t=' + Date.now(), { cache: 'no-store' })
    if (!r.ok) throw new Error(String(r.status))
    const live = (await r.json()) as { id: string }
    if (ready) return show('ready')
    if (live.id === build.id) return show('latest')
    newer = live.id
    show('downloading')
    reg?.update().catch(() => {})
  } catch {
    show(ready ? 'ready' : 'offline')
  } finally {
    asking = false
  }
}

const offlineLabels = {
  preparing: 'Preparing all three stations for offline play…',
  ready: 'Offline ready · all three stations',
  update: 'Offline pack belongs to a different build. Reload online to sync.',
  unavailable: 'Offline pack not ready. Reopen online to retry.',
} as const

function showOffline(state: keyof typeof offlineLabels) {
  if (!offline) return
  offline.hidden = false
  offline.dataset.state = state
  offline.textContent = offlineLabels[state]
}

function checkOffline() {
  if (!reg) return
  const probe = ++offlineProbe
  const worker = reg.active
  if (!worker || worker.state !== 'activated') {
    showOffline(reg.installing || reg.waiting ? 'preparing' : 'unavailable')
    return
  }
  if (reg.installing) {
    showOffline('preparing')
    return
  }
  const channel = new MessageChannel()
  const timeout = window.setTimeout(() => {
    channel.port1.close()
    if (probe === offlineProbe) showOffline('update')
  }, 2000)
  channel.port1.onmessage = (event) => {
    window.clearTimeout(timeout)
    channel.port1.close()
    if (probe === offlineProbe) showOffline(event.data === build.id ? 'ready' : 'update')
  }
  worker.postMessage({ type: 'LOGAN_OFFLINE_VERSION' }, [channel.port2])
}

// Let the station's foreground assets load and its first frame run before
// fetching the full offline pack. Skip this during device benchmarks.
export function prepareOffline() {
  if (import.meta.env.DEV || offlineStarted) return
  offlineStarted = true
  if (!('serviceWorker' in navigator)) return showOffline('unavailable')
  showOffline('preparing')
  window.setTimeout(() => {
    apply = registerSW({
      immediate: true,
      onNeedRefresh() {
        ready = true
        show('ready')
        checkOffline()
      },
      onRegisteredSW(_url, r) {
        reg = r
        if (!r) return showOffline('unavailable')
        const watch = (worker: ServiceWorker | null) => {
          worker?.addEventListener('statechange', () => {
            if (worker.state === 'redundant' && !r.active) showOffline('unavailable')
            else checkOffline()
          })
        }
        watch(r.installing)
        watch(r.waiting)
        watch(r.active)
        r.addEventListener('updatefound', () => {
          watch(r.installing)
          checkOffline()
        })
        checkOffline()
        checkVersion()
      },
      onRegisterError() {
        showOffline('unavailable')
      },
    })
    navigator.serviceWorker.addEventListener('controllerchange', checkOffline)
    addEventListener('online', checkOffline)
  }, 750)
}

export function versionBadge(node: HTMLButtonElement, offlineStatus: HTMLElement) {
  badge = node
  offline = offlineStatus
  node.addEventListener('click', () => {
    if (!ready) return
    node.disabled = true
    node.textContent = 'UPDATING…'
    if (apply) apply(true)
    else location.reload()
  })
  addEventListener('online', checkVersion)
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) checkVersion()
  })
  checkVersion()
}
