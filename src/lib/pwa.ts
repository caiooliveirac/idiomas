import { META_CACHE, strategy } from '../sw/policy'
import { flushEvents } from './events'
import { persistSyncState } from './sync'
import { idle } from './store'

export interface PwaState {
  controlled: boolean
  waiting: boolean
  atual: string
  nova: string
}

export const pwaState: PwaState = { controlled: false, waiting: false, atual: '', nova: '' }
const subscribers = new Set<(state: PwaState) => void>()
function emit() {
  for (const callback of subscribers) callback({ ...pwaState })
}

export function onUpdate(callback: (state: PwaState) => void) {
  subscribers.add(callback)
  callback({ ...pwaState })
  return () => { subscribers.delete(callback) }
}

interface Environment {
  dev: boolean
  artifact: boolean
  kit: boolean
  topLevel: boolean
  secure: boolean
  url: URL
  serviceWorker: boolean
}

function eligible(env: Environment) {
  return !env.dev && !env.artifact && !env.kit && env.topLevel && env.secure && env.serviceWorker &&
    (env.url.protocol === 'https:' ||
      (env.url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(env.url.hostname)))
}

export const canRegisterPwa = (env: Environment) => eligible(env) && env.url.searchParams.get('sw') !== '0'

let registration: ServiceWorkerRegistration | undefined
let requested: ServiceWorker | undefined
let beforeReload: (() => void | Promise<void>) | undefined
let applying = false
let reloadMarkerUnavailable = false
let started = false
const RELOAD_KEY = 'idiomas:sw-update'

export function setBeforeReload(callback: typeof beforeReload) {
  beforeReload = callback
}

export async function applyUpdate() {
  const waiting = registration?.waiting
  if (!waiting || waiting === requested || applying || !navigator.serviceWorker.controller) return
  applying = true
  try {
    await beforeReload?.()
    await flushEvents()
    await idle()
    await persistSyncState()
    if (registration?.waiting !== waiting) return
    requested = waiting
    saveReloadMarker(true)
    try { waiting.postMessage({ type: 'SKIP_WAITING' }) }
    catch (error) {
      requested = undefined
      saveReloadMarker(false)
      throw error
    }
  } finally {
    applying = false
  }
}
export const aplicarAtualizacao = applyUpdate

function saveReloadMarker(pending: boolean) {
  try {
    if (pending) sessionStorage.setItem(RELOAD_KEY, '1')
    else sessionStorage.removeItem(RELOAD_KEY)
  } catch { reloadMarkerUnavailable = true }
}

function hasReloadMarker() {
  try { return reloadMarkerUnavailable || sessionStorage.getItem(RELOAD_KEY) !== null }
  catch { return true }
}

function versionOf(worker: ServiceWorker) {
  return new Promise<string>(resolve => {
    const channel = new MessageChannel()
    const finish = (version: string) => {
      clearTimeout(timer)
      channel.port1.close()
      resolve(version)
    }
    const timer = setTimeout(() => finish(''), 2000)
    channel.port1.onmessage = event => finish(typeof event.data === 'string' ? event.data : '')
    try { worker.postMessage({ type: 'VERSION' }, [channel.port2]) }
    catch { finish('') }
  })
}

// Na primeira visita, o HTML e alguns recursos já carregaram antes de o SW assumir.
function retainLoadedResources() {
  const seen = new Set<string>()
  const observer = new PerformanceObserver(list => {
    for (const entry of list.getEntries() as PerformanceResourceTiming[]) {
      if (entry.workerStart || seen.has(entry.name) || !/^https?:/.test(entry.name)) continue
      seen.add(entry.name)
      const request = new Request(entry.name, { cache: 'force-cache' })
      const kind = strategy(request, location.origin)
      if (kind === 'lang' || kind === 'font-css' || kind === 'fontes') {
        fetch(request).then(response => response.body?.cancel()).catch(() => {})
      }
    }
  })
  observer.observe({ type: 'resource', buffered: true })
  addEventListener('pagehide', () => observer.disconnect(), { once: true })
}

function deleteSwIndex() {
  return new Promise<void>(resolve => {
    try {
      if (typeof indexedDB === 'undefined') { resolve(); return }
      const req = indexedDB.deleteDatabase('idiomas-sw')
      const timer = setTimeout(resolve, 1000)
      req.onsuccess = req.onerror = req.onblocked = () => { clearTimeout(timer); resolve() }
    } catch { resolve() }
  })
}

export async function registerPwa() {
  const env = {
    dev: import.meta.env.DEV,
    artifact: 'claude' in globalThis,
    kit: '__IDIOMAS_KIT' in window,
    topLevel: window.top === window,
    secure: isSecureContext,
    url: new URL(location.href),
    serviceWorker: 'serviceWorker' in navigator,
  }
  if (!eligible(env) || started) return
  started = true
  const workers = navigator.serviceWorker
  if (!canRegisterPwa(env)) {
    await Promise.all((await workers.getRegistrations())
      .filter(item => item.scope === new URL('/', location.href).href)
      .map(item => item.unregister()))
    await Promise.all((await caches.keys()).filter(name => name.startsWith('idiomas-')).map(name => caches.delete(name)))
    await deleteSwIndex()
    return
  }

  if (document.readyState !== 'complete') {
    await new Promise<void>(resolve => window.addEventListener('load', () => resolve(), { once: true }))
  }
  pwaState.atual = document.querySelector<HTMLMetaElement>('meta[name="idiomas-build"]')?.content ?? ''
  pwaState.controlled = !!workers.controller
  saveReloadMarker(false)

  let lastCandidate: ServiceWorker | undefined
  async function refresh(version?: string) {
    const controller = workers.controller
    const waiting = controller ? registration?.waiting : undefined
    const candidate = waiting ?? controller ?? undefined
    pwaState.controlled = !!controller
    pwaState.waiting = !!waiting
    if (candidate !== lastCandidate) {
      lastCandidate = candidate
      pwaState.nova = ''
    }
    emit()
    if (!candidate) return
    const next = waiting || version === undefined ? await versionOf(candidate) : version
    if (candidate !== (workers.controller && (registration?.waiting ?? workers.controller))) return
    const nova = next === pwaState.atual ? '' : next
    if (nova !== pwaState.nova) {
      pwaState.nova = nova
      emit()
    }
  }

  workers.addEventListener('controllerchange', () => {
    if (requested && workers.controller === requested && hasReloadMarker()) {
      saveReloadMarker(false)
      location.reload()
      return
    }
    if (!pwaState.controlled && workers.controller) retainLoadedResources()
    void refresh()
  })
  workers.addEventListener('message', event => {
    if (event.source === workers.controller && event.data?.type === 'sw-ativo') void refresh(event.data.ver)
  })

  registration = await workers.register('/sw.js', { scope: '/', updateViaCache: 'none' })
  function watchInstalling() {
    registration?.installing?.addEventListener('statechange', () => { void refresh() })
  }
  registration.addEventListener('updatefound', watchInstalling)
  watchInstalling()
  void refresh()

  let lastCheck = 0
  function checkUpdate(interval: number) {
    if (document.visibilityState !== 'visible' || Date.now() - lastCheck < interval) return
    lastCheck = Date.now()
    registration?.update().catch(() => {})
  }
  checkUpdate(0)
  document.addEventListener('visibilitychange', () => checkUpdate(30 * 60_000))
  setInterval(() => checkUpdate(60 * 60_000), 60_000)

  if (matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone) {
    try {
      if (!localStorage.getItem('idiomas:sw-persist')) {
        localStorage.setItem('idiomas:sw-persist', '1')
        await navigator.storage?.persist?.()
      }
    } catch { /* armazenamento persistente pode estar indisponível */ }
  }
}

export async function writeMeta(path: '/__sw/agenda.json' | '/__sw/lembrete.json', json: unknown) {
  const cache = await caches.open(META_CACHE)
  await cache.put(path, Response.json(json))
}
