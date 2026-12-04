// Publicar como /sw.js somente para retirar um service worker em emergência.
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()))
self.addEventListener('activate', event => event.waitUntil((async () => {
  const names = await caches.keys()
  await Promise.all(names.filter(name => name.startsWith('idiomas-')).map(name => caches.delete(name)))
  await self.registration.unregister()
  const windows = await self.clients.matchAll({ type: 'window' })
  await Promise.allSettled(windows.map(client => client.navigate(client.url)))
})()))
