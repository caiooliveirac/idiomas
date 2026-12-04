/// <reference lib="webworker" />
// W22 (D-88) · Lembrete de estudo no service worker (camada 1).
// A página grava a agenda e a preferência no cache `idiomas-meta-v1`; o SW só lê, decide e mostra a notificação.
// Nada aqui muda card, evento ou caixa de entrada dos agentes.
import {
  ABRIR_URL, AGENDA_PATH, NOTIF_TAG, PREFS_PATH, SYNC_TAG, deveNotificar, diaLocal, lerAgenda, lerPrefs, notificacao,
} from '../lib/lembrete'
import { LANGS } from '../lib/languages'
import { META_CACHE } from './policy'

export interface LembreteDeps {
  read: (path: string) => Promise<unknown>
  write: (path: string, json: unknown) => Promise<void>
  permission: () => string
  show: (title: string, options: NotificationOptions) => Promise<void>
  now: () => number
}

const nome = (code: string) => (LANGS.find(l => l.code === code)?.pt || code).toLowerCase()

/** Confere e, se for o caso, notifica. Devolve o motivo (para teste e depuração). */
export async function conferirLembrete(deps: LembreteDeps) {
  const prefs = lerPrefs(await deps.read(PREFS_PATH))
  const agora = deps.now()
  const d = deveNotificar(prefs, lerAgenda(await deps.read(AGENDA_PATH)), agora, deps.permission())
  if (!d.notificar) return d.motivo
  const n = notificacao(d.vencidos, nome)
  await deps.show(n.title, n.options)
  await deps.write(PREFS_PATH, { ...prefs, ultimo: diaLocal(agora) })
  return d.motivo
}

function swDeps(worker: ServiceWorkerGlobalScope): LembreteDeps {
  return {
    read: async path => {
      const hit = await (await worker.caches.open(META_CACHE)).match(path)
      return hit ? hit.json().catch(() => null) : null
    },
    write: async (path, json) => { await (await worker.caches.open(META_CACHE)).put(path, Response.json(json)) },
    permission: () => (typeof Notification === 'undefined' ? 'denied' : Notification.permission),
    show: (title, options) => worker.registration.showNotification(title, options),
    now: () => Date.now(),
  }
}

export function onPeriodicSync(event: ExtendableEvent & { tag: string }) {
  if (event.tag !== SYNC_TAG) return
  event.waitUntil(conferirLembrete(swDeps(self as unknown as ServiceWorkerGlobalScope)).catch(() => {}))
}

interface ClientLike { url: string; focus?: () => Promise<unknown>; postMessage: (m: unknown) => void }

/** Toque na notificação: foca a janela aberta e pede a aba pelo app (sem recarregar); sem janela, abre /?aba=estudar. */
export async function abrirEstudar(clients: { matchAll: (o: { type: 'window'; includeUncontrolled: boolean }) => Promise<readonly ClientLike[]>; openWindow: (url: string) => Promise<unknown> }, origin: string) {
  const list = await clients.matchAll({ type: 'window', includeUncontrolled: true })
  const open = list.find(c => { try { return new URL(c.url).origin === origin } catch { return false } })
  if (!open) { await clients.openWindow(ABRIR_URL); return 'nova' }
  open.postMessage({ type: 'lembrete-abrir', aba: 'estudar' })
  await open.focus?.().catch(() => {})
  return 'foco'
}

export function onNotificationClick(event: NotificationEvent) {
  if (event.notification.tag !== NOTIF_TAG) return
  event.notification.close()
  const worker = self as unknown as ServiceWorkerGlobalScope
  event.waitUntil(abrirEstudar(worker.clients, worker.location.origin).catch(() => {}))
}
