/// <reference lib="webworker" />

import { createHandlers } from './handlers'
import { openIndex } from './index'
import { onNotificationClick, onPeriodicSync } from './lembrete'
import { strategy } from './policy'

declare const __SW_VERSION__: string
const worker = self as unknown as ServiceWorkerGlobalScope
const handlers = createHandlers({
  origin: worker.location.origin,
  version: __SW_VERSION__,
  fetch: request => worker.fetch(request),
  caches: worker.caches,
  index: openIndex(),
  quota: async () => (await worker.navigator.storage?.estimate())?.quota,
  lock: worker.navigator.locks && ((bucket, action) =>
    worker.navigator.locks.request(`idiomas:sw:${bucket}`, action)),
})

worker.addEventListener('install', event => event.waitUntil(handlers.install()))
worker.addEventListener('activate', event => event.waitUntil((async () => {
  await handlers.activate()
  await worker.clients.claim()
  for (const client of await worker.clients.matchAll({ type: 'window' })) {
    client.postMessage({ type: 'sw-ativo', ver: __SW_VERSION__ })
  }
})()))

worker.addEventListener('fetch', event => {
  const kind = strategy(event.request, worker.location.origin)
  if (!kind) return
  const background: Promise<unknown>[] = []
  const response = handlers.handle(event.request, kind, task => background.push(task))
  event.respondWith(response)
  event.waitUntil(response.then(async () => {
    // A revalidação do CSS também pode iniciar uma gravação depois de devolver a cópia local.
    for (const task of background) await task
  }, () => {}))
})

worker.addEventListener('message', event => {
  if (event.data?.type === 'SKIP_WAITING') event.waitUntil(worker.skipWaiting())
  if (event.data?.type === 'VERSION') event.ports[0]?.postMessage(__SW_VERSION__)
})
worker.addEventListener('notificationclick', onNotificationClick)
worker.addEventListener('periodicsync', onPeriodicSync as EventListener)
