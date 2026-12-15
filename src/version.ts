// Title-screen build badge: which build is running and whether it is the
// newest one published. version.json is fetched straight from the server
// (it is never precached), and a downloaded update is applied only when the
// player taps the badge, so nobody is reloaded in the middle of a wave.
import { registerSW } from 'virtual:pwa-register'

declare const __BUILD__: { id: string; time: string }

const build = typeof __BUILD__ === 'undefined' ? { id: 'dev', time: '' } : __BUILD__
let badge: HTMLButtonElement | null = null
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

export function versionBadge(node: HTMLButtonElement) {
  badge = node
  node.addEventListener('click', () => {
    if (!ready) return
    node.disabled = true
    node.textContent = 'UPDATING…'
    if (apply) apply(true)
    else location.reload()
  })
  if (!import.meta.env.DEV && 'serviceWorker' in navigator)
    apply = registerSW({
      immediate: true,
      onNeedRefresh() {
        ready = true
        show('ready')
      },
      onRegisteredSW(_url, r) {
        reg = r
      },
    })
  addEventListener('online', checkVersion)
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) checkVersion()
  })
  checkVersion()
}
