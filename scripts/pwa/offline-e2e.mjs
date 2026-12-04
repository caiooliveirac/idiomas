// PORT=3160 node server/static.mjs
// npx --yes -p playwright-core -c 'node scripts/pwa/offline-e2e.mjs'
import assert from 'node:assert/strict'
import { existsSync, realpathSync } from 'node:fs'
import { mkdir, readFile } from 'node:fs/promises'
import { createServer, request as httpRequest } from 'node:http'
import { once } from 'node:events'
import { createRequire } from 'node:module'
import { delimiter, dirname, join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { memStore, runSync } from '../../server/sync.mjs'

const require = createRequire(import.meta.url)
const cli = process.env.PATH.split(delimiter).map(dir => join(dir, 'playwright-core')).find(existsSync)
const { chromium } = cli ? require(dirname(realpathSync(cli))) : require('playwright-core')
const upstream = new URL(process.env.IDIOMAS_E2E_URL || 'http://127.0.0.1:3160')
const store = memStore()
const token = 'teste-pwa-local-sem-postgres'
const pushes = []
let dropAck = true
const originalShell = await readFile('dist/index.html', 'utf8')
const version = originalShell.match(/<meta name="idiomas-build" content="([^"]+)">/)[1]
let nextVersion = false
let emergencyWorker = false

// Mantém o servidor estático real e usa a fusão de produção sobre um banco em memória.
const server = createServer(async (req, res) => {
  if (req.url === '/api/sync' && req.method === 'POST') {
    try {
      assert.equal(req.headers.authorization, `Bearer ${token}`)
      const parts = []
      for await (const chunk of req) parts.push(chunk)
      const body = JSON.parse(Buffer.concat(parts).toString())
      const ids = body.push.flatMap(item => item.data?.events?.filter(e => e.kind === 'review').map(e => e.id) ?? [])
      const result = await runSync(store, body)
      if (ids.length) {
        pushes.push(ids)
        if (dropAck) {
          dropAck = false
          res.destroy()
          return
        }
      }
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' })
      res.end(JSON.stringify(result))
    } catch (error) {
      console.error(error)
      res.writeHead(500).end()
    }
    return
  }
  const target = new URL(req.url, upstream)
  if (target.origin !== upstream.origin) { res.writeHead(400).end(); return }
  if (emergencyWorker && target.pathname === '/sw.js') {
    res.writeHead(200, { 'content-type': 'text/javascript', 'cache-control': 'no-cache' })
    res.end(await readFile(new URL('../sw-kill.js', import.meta.url)))
    return
  }
  if (nextVersion && (target.pathname === '/' || target.pathname === '/sw.js')) {
    try {
      const source = await fetch(target)
      const body = (await source.text()).replaceAll(version, version + '-e2e')
      res.writeHead(source.status, { 'content-type': source.headers.get('content-type'), 'cache-control': 'no-cache' })
      res.end(body)
    } catch {
      res.writeHead(502).end()
    }
    return
  }
  const forward = httpRequest(target, { method: req.method, headers: req.headers }, source => {
    res.writeHead(source.statusCode, source.headers)
    source.pipe(res)
  })
  forward.on('error', () => res.writeHead(502).end())
  req.pipe(forward)
})
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const origin = `http://127.0.0.1:${server.address().port}`

let browser
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE })
  const context = await browser.newContext({ viewport: { width: 1090, height: 870 }, locale: 'pt-BR' })
  await context.addInitScript(seedToken => {
    if (location.pathname === '/artifact.html' || localStorage.getItem('pwa-e2e:seeded')) return
    localStorage.setItem('pwa-e2e:seeded', '1')
    localStorage.setItem('idiomas:sync-token', seedToken)
    const card = { id: 'teste-pwa', lemma: 'Wohnung', word: 'Wohnung', front: 'Die **Wohnung** ist hell.', pt: 'apartamento', state: 'new', created: Date.now() }
    localStorage.setItem('id:local/l-de/cards/' + card.id, JSON.stringify(card))
  }, token)

  const page = await context.newPage()
  await page.goto(origin + '/#cards')
  await page.waitForFunction(() => !!navigator.serviceWorker.controller)
  const cacheHas = async (path, name) => {
    const deadline = Date.now() + 12000
    while (Date.now() < deadline) {
      if (await page.evaluate(async ({ path, name }) => !!(await caches.match(path, { cacheName: name })), { path, name })) return
      await delay(100)
    }
    throw new Error(`Recurso ausente no cache ${name}: ${path}`)
  }
  await cacheHas('/lang/de.json', 'idiomas-lang-v1')
  const audio = '/audio/de/eleven/01-wohnung.mp3'
  const world = '/world/kit/alt.glb'
  const prime = await page.evaluate(async ({ audio, world }) => {
    const part = await fetch(audio, { headers: { Range: 'bytes=0-1' } })
    const model = await fetch(world)
    return [part.status, (await part.arrayBuffer()).byteLength, (await model.arrayBuffer()).byteLength]
  }, { audio, world })
  assert.deepEqual(prime.slice(0, 2), [206, 2])
  assert.ok(prime[2] > 0)
  await cacheHas(audio, 'idiomas-audio-v1')
  await cacheHas(world, 'idiomas-mundo-v1')

  await context.setOffline(true)
  const shell = await page.reload({ waitUntil: 'domcontentloaded' })
  assert.equal(shell.fromServiceWorker(), true)
  const virar = page.getByRole('button', { name: 'Virar', exact: true })
  await virar.waitFor()
  const offline = await page.evaluate(async ({ audio, world }) => {
    const pack = await (await fetch('/lang/de.json')).json()
    const part = await fetch(audio, { headers: { Range: 'bytes=-2' } })
    const model = await fetch(world)
    return { lang: pack.lang, words: pack.top, range: part.status,
      bytes: (await part.arrayBuffer()).byteLength, model: (await model.arrayBuffer()).byteLength }
  }, { audio, world })
  assert.equal(offline.lang, 'de')
  assert.ok(offline.words > 0)
  assert.deepEqual([offline.range, offline.bytes, offline.model], prime)

  await virar.click()
  const grade = page.getByRole('button', { name: /^Bom/ })
  await grade.waitFor()
  if (process.env.PWA_SCREENSHOT) {
    await mkdir(dirname(process.env.PWA_SCREENSHOT), { recursive: true })
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.screenshot({ path: process.env.PWA_SCREENSHOT, animations: 'disabled', quality: 82, type: 'jpeg' })
  }
  await grade.click()
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })))
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('id:evq:local') || '[]').some(event => event.kind === 'review') ||
    Object.keys(localStorage).some(key => key.includes('/events/') && JSON.parse(localStorage.getItem(key)).events.some(event => event.kind === 'review')))
  await page.waitForFunction(() => Object.keys(
    JSON.parse(localStorage.getItem('id:local/sync/state') || '{}').dirty ?? {},
  ).some(path => path.includes('/events/')))
  assert.equal(pushes.length, 0)
  await context.setOffline(false)
  const deadline = Date.now() + 16000
  while (pushes.length < 2 && Date.now() < deadline) {
    // O primeiro envio grava no servidor e perde o ACK. Simula nova volta do bfcache.
    if (pushes.length === 1) await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })))
    await delay(1000)
  }
  assert.equal(pushes.length, 2)
  assert.deepEqual(pushes[0], pushes[1])
  const reviews = [...store.docs.values()].flatMap(doc => doc.data?.events?.filter(e => e.kind === 'review') ?? [])
  assert.equal(reviews.length, 1)
  assert.deepEqual(reviews.map(e => e.id), pushes[0])
  await page.waitForFunction(() => {
    const state = JSON.parse(localStorage.getItem('id:local/sync/state') || 'null')
    return state && !Object.keys(state.dirty).some(path => path.includes('/events/'))
  })
  const cachedPaths = await page.evaluate(async () => (await Promise.all((await caches.keys()).map(async name =>
    (await (await caches.open(name)).keys()).map(request => new URL(request.url).pathname)))).flat())
  assert.ok(cachedPaths.every(path => !/^\/(?:api|mcp)/.test(path)))
  console.log('Site offline: shell controlado, pacote de alemão, Range 206 de áudio e modelo do mundo disponíveis.')
  console.log(`Sync: ${pushes.length} envios do mesmo ID, ${reviews.length} revisão no servidor, fila limpa e /api fora do cache.`)

  const secondTab = await context.newPage()
  await secondTab.goto(origin + '/#cards')
  const currentVersion = tab => tab.locator('meta[name="idiomas-build"]').getAttribute('content')
  nextVersion = true
  await page.evaluate(async () => (await navigator.serviceWorker.ready).update().then(() => {}))
  const waitingVersion = async () => page.evaluate(async () => !!(await navigator.serviceWorker.ready).waiting)
  for (let i = 0; i < 100 && !(await waitingVersion()); i++) await delay(100)
  assert.equal(await waitingVersion(), true)
  assert.equal(await currentVersion(page), version)
  assert.equal(await currentVersion(secondTab), version)
  await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.ready
    const changed = new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('O novo worker não assumiu o controle.')), 10000)
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        clearTimeout(timer)
        resolve()
      }, { once: true })
    })
    reg.waiting.postMessage({ type: 'SKIP_WAITING' })
    await changed
  })
  assert.equal(await currentVersion(secondTab), version)
  await page.reload({ waitUntil: 'domcontentloaded' })
  assert.equal(await currentVersion(page), version + '-e2e')
  const shellCaches = await page.evaluate(async () => (await caches.keys()).filter(name => name.startsWith('idiomas-shell-')))
  assert.deepEqual(shellCaches, [`idiomas-shell-${version}-e2e`])
  console.log('Atualização: versão nova aguardou o comando, a segunda aba ficou aberta e o reload trouxe o shell novo.')

  const isolated = await browser.newContext()
  const artifact = await isolated.newPage()
  const pageErrors = []
  const workerRequests = []
  artifact.on('pageerror', error => pageErrors.push(error.message))
  isolated.on('request', request => {
    if (new URL(request.url()).pathname === '/sw.js') workerRequests.push(request.url())
  })
  const html = await readFile('dist/artifact.html', 'utf8')
  assert.doesNotMatch(html.slice(0, html.indexOf('<script')), /rel=["'](?:manifest|apple-touch-startup-image)["']/)
  await artifact.goto(origin + '/artifact.html')
  await artifact.getByRole('navigation').first().waitFor()
  assert.deepEqual(await artifact.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).map(r => r.scope)), [])
  assert.deepEqual(workerRequests, [])
  assert.deepEqual(pageErrors, [])
  console.log('Artifact: app carregado sem registro, requisição do SW ou exceção JavaScript.')

  const emergencyUrl = new URL('/?aba=estudar&sw=1#cards', origin)
  await secondTab.goto(emergencyUrl.href)
  await secondTab.waitForFunction(() => !!navigator.serviceWorker.controller)
  emergencyWorker = true
  await secondTab.evaluate(async () => (await navigator.serviceWorker.ready).update().then(() => {}))
  emergencyUrl.searchParams.set('sw', '0')
  await secondTab.waitForURL(emergencyUrl.href)
  await page.waitForURL(url => url.searchParams.get('sw') === '0')
  await secondTab.getByRole('navigation').first().waitFor()
  const emergencyUrls = []
  context.on('request', request => {
    if (new URL(request.url()).pathname === '/sw.js') emergencyUrls.push(request.url())
  })
  await secondTab.reload()
  assert.deepEqual(await secondTab.evaluate(async () => ({
    controlled: !!navigator.serviceWorker.controller,
    registrations: (await navigator.serviceWorker.getRegistrations()).length,
    caches: (await caches.keys()).filter(name => name.startsWith('idiomas-')),
  })), { controlled: false, registrations: 0, caches: [] })
  assert.deepEqual(emergencyUrls, [])
  console.log('Emergência: as duas abas voltaram com sw=0 e o reload manteve o app sem worker.')
} finally {
  await browser?.close()
  server.close()
}
