// Publicar como /sw.js somente para retirar um service worker em emergência.
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()))
self.addEventListener('activate', event => event.waitUntil((async () => {
  const names = await caches.keys()
  await Promise.all(names.filter(name => name.startsWith('idiomas-')).map(name => caches.delete(name)))
  await new Promise(resolve => {
    try {
      const req = indexedDB.deleteDatabase('idiomas-sw')
      const timer = setTimeout(resolve, 1000)
      req.onsuccess = req.onerror = req.onblocked = () => { clearTimeout(timer); resolve() }
    } catch { resolve() }
  })
  await self.registration.unregister()
  const windows = await self.clients.matchAll({ type: 'window' })
  await Promise.allSettled(windows.map(client => {
    const url = new URL(client.url)
    url.searchParams.set('sw', '0')
    return client.navigate(url.href)
  }))
})()))
