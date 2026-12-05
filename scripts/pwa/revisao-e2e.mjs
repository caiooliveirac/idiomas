// W22 parte C (issue #151): revisão independente completa do PWA no Chromium real.
// Uso:
//   PORT=3160 node server/static.mjs
//   CHROMIUM_EXECUTABLE=/opt/pw-browsers/chromium-1255/chrome-linux64/chrome \
//   PWA_EVIDENCIAS=docs/evidencias/issue-151 \
//   npx --yes -p playwright-core -c 'node scripts/pwa/revisao-e2e.mjs'
// Opcional: IDIOMAS_BUILD_A_DIR e IDIOMAS_BUILD_B_DIR para testar dois builds reais distintos.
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
const shots = process.env.PWA_EVIDENCIAS
const buildADir = process.env.IDIOMAS_BUILD_A_DIR || 'dist'
const buildBDir = process.env.IDIOMAS_BUILD_B_DIR || ''

const shellA = await readFile(join(buildADir, 'index.html'), 'utf8')
const swA = await readFile(join(buildADir, 'sw.js'), 'utf8')
const versionA = shellA.match(/<meta name="idiomas-build" content="([^"]+)">/)?.[1]
assert.ok(versionA, 'Build A sem <meta name="idiomas-build">')
const commitA = versionA.split('-')[0]

let shellB, swB, versionB, commitB
if (buildBDir) {
  shellB = await readFile(join(buildBDir, 'index.html'), 'utf8')
  swB = await readFile(join(buildBDir, 'sw.js'), 'utf8')
  versionB = shellB.match(/<meta name="idiomas-build" content="([^"]+)">/)?.[1]
  assert.ok(versionB && versionB !== versionA, 'Build B deve ter versão diferente do Build A')
  commitB = versionB.split('-')[0]
} else {
  commitB = 'b2e2e00'
  versionB = `${commitB}-${versionA.split('-')[1]}`
  // Troca tanto a versão do SW quanto o commit exibido no rodapé D-86
  shellB = shellA.replaceAll(versionA, versionB).replaceAll(`"${commitA}"`, `"${commitB}"`).replaceAll(`\`${commitA}\``, `\`${commitB}\``)
  swB = swA.replaceAll(versionA, versionB)
}

const MB = 1024 ** 2
const chunk18 = Buffer.alloc(Math.round(1.8 * MB), 0x41)
const chunk25 = Buffer.alloc(Math.round(2.5 * MB), 0x42)

const token = 'teste-pwa-revisao-token-123456'
const syncStore = memStore()
const syncPushes = []
let syncBackendOnline = false
let sync503Count = 0
let useBuildB = false

const server = createServer(async (req, res) => {
  const target = new URL(req.url, upstream)
  if (target.origin !== upstream.origin) { res.writeHead(400).end(); return }

  // /api/sync: quando syncBackendOnline=false, repassa ao static.mjs real (sem IDIOMAS_TOKEN -> 503 real!)
  if (target.pathname === '/api/sync' && req.method === 'POST' && syncBackendOnline) {
    try {
      assert.equal(req.headers.authorization, `Bearer ${token}`)
      const parts = []
      for await (const c of req) parts.push(c)
      const body = JSON.parse(Buffer.concat(parts).toString())
      const reviewIds = body.push.flatMap(item => item.data?.events?.filter(e => e.kind === 'review').map(e => e.id) ?? [])
      const result = await runSync(syncStore, body)
      if (reviewIds.length) syncPushes.push(reviewIds)
      res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
      res.end(JSON.stringify(result))
    } catch (error) {
      console.error('Erro no sync local:', error)
      res.writeHead(500).end()
    }
    return
  }

  // Áudio sintético para o teste de teto/LRU (72 MiB + 2,5 MiB)
  if (target.pathname.startsWith('/audio/de/stress/')) {
    const buf = target.pathname.endsWith('big.mp3') ? chunk25 : chunk18
    res.writeHead(200, {
      'content-type': 'audio/mpeg',
      'content-length': String(buf.length),
      'accept-ranges': 'bytes',
      'cache-control': 'public, max-age=86400',
    })
    res.end(buf)
    return
  }

  // Serve Build A ou Build B em / e /sw.js
  if (target.pathname === '/' || target.pathname === '/index.html') {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' })
    res.end(useBuildB ? shellB : shellA)
    return
  }
  if (target.pathname === '/sw.js') {
    res.writeHead(200, {
      'content-type': 'text/javascript; charset=utf-8',
      'cache-control': 'no-cache',
      'service-worker-allowed': '/',
    })
    res.end(useBuildB ? swB : swA)
    return
  }

  // Demais rotas vão para o server/static.mjs real
  const forward = httpRequest(target, { method: req.method, headers: req.headers }, source => {
    if (target.pathname === '/api/sync' && source.statusCode === 503) sync503Count++
    res.writeHead(source.statusCode, source.headers)
    source.pipe(res)
  })
  forward.on('error', () => res.writeHead(502).end())
  req.pipe(forward)
})

server.listen(0, '127.0.0.1')
await once(server, 'listening')
const origin = `http://127.0.0.1:${server.address().port}`

const shot = async (page, name) => {
  if (!shots) return
  await mkdir(shots, { recursive: true })
  await page.screenshot({ path: join(shots, name + '.jpg'), animations: 'disabled', quality: 82, type: 'jpeg' })
}
const waitUntil = async (fn, timeout = 15000, label = 'condição') => {
  const deadline = Date.now() + timeout
  while (Date.now() < deadline) {
    const value = await fn()
    if (value) return value
    await delay(100)
  }
  throw new Error(`Tempo esgotado esperando ${label}`)
}

let browser
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_EXECUTABLE || '/opt/pw-browsers/chromium-1255/chrome-linux64/chrome',
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  })

  // ---------- 1. Primeira visita, SW, fontes na 1ª abertura, pacote e offline ----------
  const context = await browser.newContext({ viewport: { width: 1200, height: 860 }, locale: 'pt-BR' })
  await context.grantPermissions(['notifications'], { origin })
  await context.addInitScript(seedToken => {
    if (typeof Notification !== 'undefined') {
      const asked = () => +(sessionStorage.getItem('rev:asked') || 0)
      Object.defineProperty(Notification, 'permission', { get: () => (asked() ? 'granted' : 'default') })
      Notification.requestPermission = async () => { sessionStorage.setItem('rev:asked', String(asked() + 1)); return 'granted' }
    }
    if (localStorage.getItem('rev:seeded')) return
    localStorage.setItem('rev:seeded', '1')
    localStorage.setItem('idiomas:sync-token', seedToken)
    const now = Date.now(), day = 86400000
    const card = (id, lemma, front, pt) => localStorage.setItem('id:local/l-de/cards/' + id, JSON.stringify({
      id, lemma, word: lemma, front, pt, state: 'review', S: 10, D: 5, reps: 3, lapses: 0, last: now - 11 * day, due: now - day, created: now - 30 * day,
    }))
    card('rev-1', 'Wohnung', 'Die **Wohnung** ist hell.', 'apartamento')
    card('rev-2', 'Termin', 'Ich habe einen **Termin**.', 'compromisso')
    card('rev-3', 'Rechnung', 'Die **Rechnung**, bitte.', 'conta')
    localStorage.setItem('id:local/global', JSON.stringify({ current: 'de', minutes: 60, langs: { de: { status: 'focus', level: 'B2.1' } } }))
  }, token)

  const page = await context.newPage()
  const pageErrors = []
  page.on('pageerror', e => pageErrors.push(e.message))

  // Cabeçalhos reais do static.mjs (manifest e sw.js)
  const swRes = await page.request.get(origin + '/sw.js')
  assert.equal(swRes.status(), 200)
  assert.equal(swRes.headers()['content-type'], 'text/javascript; charset=utf-8')
  assert.equal(swRes.headers()['cache-control'], 'no-cache')
  assert.equal(swRes.headers()['service-worker-allowed'], '/')
  const manRes = await page.request.get(origin + '/manifest.webmanifest')
  assert.equal(manRes.status(), 200)
  assert.equal(manRes.headers()['content-type'], 'application/manifest+json')
  assert.equal(manRes.headers()['cache-control'], 'no-cache')

  // 1ª abertura (sem reload online!)
  await page.goto(origin + '/#cards', { waitUntil: 'load' })
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 15000 })
  await page.getByRole('button', { name: 'Virar', exact: true }).waitFor()

  // Espera o SW reter pacote de alemão + CSS e woff2 das fontes na 1ª visita
  await waitUntil(() => page.evaluate(async () => {
    const langOk = !!(await caches.match('/lang/de.json', { cacheName: 'idiomas-lang-v1' }))
    const fc = await caches.open('idiomas-fontes-v1')
    const fKeys = (await fc.keys()).map(k => k.url)
    const hasCss = fKeys.some(u => u.startsWith('https://fonts.googleapis.com/'))
    const hasWoff2 = fKeys.some(u => u.startsWith('https://fonts.gstatic.com/') && u.endsWith('.woff2'))
    return langOk && hasCss && hasWoff2
  }), 15000, 'pacote de alemão e fontes na 1ª visita')

  const firstLoadFonts = await page.evaluate(async () => {
    const fc = await caches.open('idiomas-fontes-v1')
    return Promise.all((await fc.keys()).map(async k => {
      const r = await fc.match(k)
      return { url: k.url, type: r?.type, ct: r?.headers.get('content-type') }
    }))
  })
  assert.ok(firstLoadFonts.every(f => f.type === 'cors'), 'todas as fontes no cache devem ser CORS (nunca opacas)')

  // Baixa explicitamente outro pacote de idioma (es) + lex de alemão
  await page.evaluate(async () => {
    const r1 = await fetch('/lang/es.json')
    const r2 = await fetch('/lang/de.lex.json')
    if (!r1.ok || !r2.ok) throw new Error('Falha ao baixar pacotes extras')
    await r1.json(); await r2.json()
  })
  await waitUntil(() => page.evaluate(async () =>
    !!(await caches.match('/lang/es.json', { cacheName: 'idiomas-lang-v1' })) &&
    !!(await caches.match('/lang/de.lex.json', { cacheName: 'idiomas-lang-v1' })),
  ), 15000, 'pacotes es e de.lex no cache')

  // Validação do manifest e instalabilidade pelo CDP
  const cdp = await context.newCDPSession(page)
  const manifestCdp = await cdp.send('Page.getAppManifest')
  assert.deepEqual(manifestCdp.errors, [])
  const manifestJson = JSON.parse(manifestCdp.data)
  assert.deepEqual(manifestJson.shortcuts.map(s => s.url), ['/?aba=estudar', '/?aba=campanha', '/?aba=mundo'])
  const installErrors = (await cdp.send('Page.getInstallabilityErrors')).installabilityErrors
  assert.deepEqual(installErrors.map(e => e.errorId).filter(id => id !== 'in-incognito'), [])

  // Conferir metas iPhone e 22 telas de abertura
  const iphoneMeta = await page.evaluate(() => ({
    mobile: document.querySelector('meta[name="mobile-web-app-capable"]')?.getAttribute('content'),
    apple: document.querySelector('meta[name="apple-mobile-web-app-capable"]')?.getAttribute('content'),
    statusBar: document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]')?.getAttribute('content'),
    splashes: document.querySelectorAll('link[rel="apple-touch-startup-image"]').length,
  }))
  assert.deepEqual(iphoneMeta, { mobile: 'yes', apple: 'yes', statusBar: 'default', splashes: 22 })
  console.log(`1. Primeira visita e manifest: SW ativo (${versionA}), ${firstLoadFonts.length} entradas CORS em idiomas-fontes-v1 (CSS + woff2 já na 1ª visita), pacotes de/es/lex cacheados, manifest sem erro e instalável, 22 telas de abertura.`)

  // ---------- 2. Offline real: reload, pacotes, fontes e 3 revisões ----------
  await context.setOffline(true)
  const offlineNav = await page.reload({ waitUntil: 'domcontentloaded' })
  assert.equal(offlineNav.fromServiceWorker(), true)
  const virar = page.getByRole('button', { name: 'Virar', exact: true })
  await virar.waitFor()

  const offlineCheck = await page.evaluate(async () => {
    await document.fonts.ready
    const loadedFonts = [...new Set([...document.fonts].filter(f => f.status === 'loaded').map(f => f.family))]
    const de = await (await fetch('/lang/de.json')).json()
    const es = await (await fetch('/lang/es.json')).json()
    return { loadedFonts, deTop: de.top, esTop: es.top }
  })
  assert.ok(offlineCheck.deTop > 0 && offlineCheck.esTop > 0)
  assert.ok(offlineCheck.loadedFonts.some(f => /Schibsted Grotesk/i.test(f)), 'Schibsted Grotesk offline')
  assert.ok(offlineCheck.loadedFonts.some(f => /Literata/i.test(f)), 'Literata offline')

  // Captura do app aberto offline nos cards
  await virar.click()
  await page.getByRole('button', { name: /^Bom/ }).waitFor()
  await shot(page, 'offline-aberto')

  // Faz 3 revisões offline
  for (let i = 0; i < 3; i++) {
    if (i > 0) await virar.click()
    await page.getByRole('button', { name: /^Bom/ }).click()
  }
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })))
  await page.waitForFunction(() => {
    const dirty = JSON.parse(localStorage.getItem('id:local/sync/state') || '{}').dirty ?? {}
    return Object.keys(dirty).some(p => p.includes('/events/'))
  })
  assert.equal(syncPushes.length, 0)
  console.log(`2. Offline real: shell servido pelo SW, pacotes (de=${offlineCheck.deTop}, es=${offlineCheck.esTop}) e fontes (${offlineCheck.loadedFonts.join(', ')}) abertos offline; 3 revisões gravadas na fila local.`)

  // ---------- 3. Servidor fora (503 real sem IDIOMAS_TOKEN) → fila espera → volta online sem duplicar ----------
  await context.setOffline(false)
  await page.goto(origin + '/#progresso', { waitUntil: 'load' })
  await page.reload({ waitUntil: 'load' })
  const syncSection = page.locator('section', { has: page.getByRole('heading', { name: 'Sincronização' }) })
  await syncSection.waitFor()
  await syncSection.getByRole('button', { name: 'Sincronizar agora' }).click()
  await syncSection.getByText('A sincronização está desligada no servidor.').waitFor({ timeout: 10000 })
  assert.ok(sync503Count >= 1, 'static.mjs real deve responder 503 sem IDIOMAS_TOKEN')
  const dirtyAfter503 = await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('id:local/sync/state') || '{}').dirty ?? {}))
  assert.ok(dirtyAfter503.some(p => p.includes('/events/')), 'fila deve permanecer suja após 503')

  // Agora o servidor de sync volta ao ar
  syncBackendOnline = true
  await syncSection.getByRole('button', { name: 'Sincronizar agora' }).click()
  await page.waitForFunction(() => {
    const state = JSON.parse(localStorage.getItem('id:local/sync/state') || 'null')
    return state && Object.keys(state.dirty).length === 0
  }, null, { timeout: 15000 })
  await delay(1000)
  assert.equal(syncPushes.length, 1, 'a fila deve ser enviada exatamente uma vez')
  assert.equal(syncPushes[0].length, 3, 'o envio único deve levar os 3 eventos de revisão')
  const storedReviews = [...syncStore.docs.values()].flatMap(doc => doc.data?.events?.filter(e => e.kind === 'review') ?? [])
  assert.equal(storedReviews.length, 3)
  assert.equal(new Set(storedReviews.map(e => e.id)).size, 3)

  // Verifica idempotência: novo sync agora não reenvia revisões
  await syncSection.getByRole('button', { name: 'Sincronizar agora' }).click()
  await delay(800)
  assert.equal(syncPushes.length, 1)

  // Confere que /api/* e /mcp nunca entraram no Cache Storage
  const allCachedPaths = await page.evaluate(async () => (await Promise.all((await caches.keys()).map(async n =>
    (await (await caches.open(n)).keys()).map(k => new URL(k.url).pathname)))).flat())
  assert.ok(allCachedPaths.every(p => !/^\/(?:api|mcp)/.test(p)), '/api e /mcp nunca no Cache Storage')
  console.log(`3. Sincronização: 503 real (${sync503Count}x) manteve fila esperando; ao voltar online, fila esvaziou em 1 envio com 3 eventos únicos (0 duplicados) e /api fora do cache.`)

  // ---------- 4. Lembrete de estudo: nunca pede permissão sem toque ----------
  const remPanel = page.locator('section', { has: page.getByRole('heading', { name: 'Lembrete de estudo' }) })
  await remPanel.scrollIntoViewIfNeeded()
  await remPanel.getByText('Desligado.').waitFor()
  assert.equal(await page.evaluate(() => +(sessionStorage.getItem('rev:asked') || 0)), 0, 'nenhum pedido de permissão antes do toque')
  assert.equal(await page.evaluate(async () => (await (await caches.open('idiomas-meta-v1')).match('/__sw/agenda.json')) ?? null), null)
  await remPanel.getByRole('button', { name: 'Ativar lembrete' }).click()
  await remPanel.getByText('Ligado. Todo dia às 19:00').waitFor()
  assert.equal(await page.evaluate(() => +(sessionStorage.getItem('rev:asked') || 0)), 1, 'exatamente 1 pedido de permissão no toque')
  await remPanel.getByRole('button', { name: 'Desligar lembrete' }).click()
  await remPanel.getByText('Desligado.').waitFor()
  console.log('4. Lembrete: 0 pedidos de permissão antes do toque, ativação só no clique e desligamento limpo.')

  // ---------- 5. Áudio offline (tocado antes toca, novo falha com aviso) + Range 206 + LRU 72 MiB ----------
  await page.goto(origin + '/#ouvir', { waitUntil: 'load' })
  await page.reload({ waitUntil: 'load' })
  const hv = page.locator('section', { has: page.getByRole('heading', { name: 'Vozes humanas' }) })
  await hv.waitFor()
  await hv.getByRole('button', { name: '▶ Ouvir' }).first().click()
  const cachedAudioPath = await waitUntil(() => page.evaluate(async () => {
    const keys = await (await caches.open('idiomas-audio-v1')).keys()
    return keys[0] ? new URL(keys[0].url).pathname : ''
  }), 10000, 'áudio no cache idiomas-audio-v1')

  // Fica offline e testa áudio cacheado (toca) vs áudio novo (falha com aviso)
  await context.setOffline(true)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await hv.waitFor()
  const rangeOffline = await page.evaluate(async path => {
    const r = await fetch(path, { headers: { Range: 'bytes=0-1' } })
    return { status: r.status, len: (await r.arrayBuffer()).byteLength, cr: r.headers.get('content-range') }
  }, cachedAudioPath)
  assert.equal(rangeOffline.status, 206)
  assert.equal(rangeOffline.len, 2)
  await hv.getByRole('button', { name: '▶ Ouvir' }).first().click()
  await delay(800)
  assert.equal(await hv.getByText('O áudio não carregou.').count(), 0, 'áudio já tocado deve tocar offline sem aviso de erro')
  await hv.getByRole('button', { name: '▶ Ouvir' }).nth(1).click()
  await hv.getByText('O áudio não carregou.').waitFor({ timeout: 8000 })

  // Volta online e força 72 MiB (40 × 1,8 MiB) + 2,5 MiB (> 2 MiB) para provar teto de 60 MiB e LRU
  await context.setOffline(false)
  const stress = await page.evaluate(async () => {
    for (let i = 0; i < 40; i++) {
      const r = await fetch(`/audio/de/stress/a-${String(i).padStart(2, '0')}.mp3`)
      await r.arrayBuffer()
    }
    const big = await fetch('/audio/de/stress/big.mp3')
    await big.arrayBuffer()
    await new Promise(r => setTimeout(r, 800))
    const cache = await caches.open('idiomas-audio-v1')
    const keys = (await cache.keys()).map(k => new URL(k.url).pathname).sort()
    let totalCacheBytes = 0
    for (const k of await cache.keys()) totalCacheBytes += (await (await cache.match(k)).blob()).size
    const db = await new Promise((res, rej) => { const r = indexedDB.open('idiomas-sw', 1); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error) })
    const idb = await new Promise((res, rej) => { const r = db.transaction('lru').objectStore('lru').index('cache').getAll('idiomas-audio-v1'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error) })
    db.close()
    return {
      bigOk: big.ok,
      cacheCount: keys.length,
      idbCount: idb.length,
      totalCacheBytes,
      hasBig: keys.includes('/audio/de/stress/big.mp3'),
      has00: keys.includes('/audio/de/stress/a-00.mp3'),
      has39: keys.includes('/audio/de/stress/a-39.mp3'),
    }
  })
  assert.equal(stress.bigOk, true)
  assert.equal(stress.hasBig, false, 'arquivo > 2 MiB fica fora do cache')
  assert.equal(stress.has00, false, 'entrada mais antiga despejada por LRU')
  assert.equal(stress.has39, true, 'entrada mais recente preservada')
  assert.ok(stress.totalCacheBytes <= 60 * MB, `totalCacheBytes ${stress.totalCacheBytes} <= 60 MiB`)
  assert.equal(stress.cacheCount, stress.idbCount, 'Cache Storage e IndexedDB LRU sincronizados')
  console.log(`5. Áudio e LRU: ${cachedAudioPath} tocou offline (206 ${rangeOffline.cr}), áudio novo falhou com aviso; após 72 MiB forçados, cache=${(stress.totalCacheBytes / MB).toFixed(1)} MiB (${stress.cacheCount} itens, IDB=${stress.idbCount}), 2,5 MiB fora do cache.`)

  // ---------- 6. Mundo 3D aberto antes abre offline ----------
  await page.goto(origin + '/#campanha', { waitUntil: 'load' })
  await page.reload({ waitUntil: 'load' })
  await page.locator('canvas').first().waitFor({ timeout: 20000 })
  await page.getByText('Montando a cidade').waitFor({ state: 'hidden', timeout: 30000 })
  const worldCount = await waitUntil(() => page.evaluate(async () => {
    const n = (await (await caches.open('idiomas-mundo-v1')).keys()).length
    return n >= 10 ? n : 0
  }), 15000, 'assets do mundo 3D no cache')
  await context.setOffline(true)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.locator('canvas').first().waitFor({ timeout: 20000 })
  await page.getByText('Montando a cidade').waitFor({ state: 'hidden', timeout: 30000 })
  await delay(800)
  assert.equal(await page.locator('text=Mostrando a cidade 2.5D').count(), 0, 'Mundo 3D deve abrir offline sem cair para 2.5D')
  assert.equal(await page.locator('text=Modelos 3D indisponíveis').count(), 0, 'Modelos GLB devem carregar offline do cache')
  await page.locator('canvas').first().scrollIntoViewIfNeeded()
  await shot(page, 'mundo-3d-offline')
  await context.setOffline(false)
  console.log(`6. Mundo 3D offline: ${worldCount} assets em idiomas-mundo-v1; cidade 3D (SwiftShader) montou completa offline sem fallback 2.5D.`)

  // ---------- 7. Atualização segura: Build A → Build B com revisão em andamento e rodapé D-86 ----------
  // Semeia 2 cards novos vencidos para testar sessão em andamento
  await page.evaluate(() => {
    const now = Date.now(), day = 86400000
    for (const [id, w, fr, pt] of [
      ['upd-1', 'Brücke', 'Die **Brücke** ist alt.', 'ponte'],
      ['upd-2', 'Schlüssel', 'Wo ist der **Schlüssel**?', 'chave'],
    ]) {
      localStorage.setItem('id:local/l-de/cards/' + id, JSON.stringify({
        id, lemma: w, word: w, front: fr, pt, state: 'review', S: 8, D: 5, reps: 2, lapses: 0, last: now - 9 * day, due: now - day, created: now - 20 * day,
      }))
    }
  })
  await page.goto(origin + '/#cards', { waitUntil: 'load' })
  await page.reload({ waitUntil: 'load' })
  await virar.waitFor()
  const footerA = await page.locator('footer').innerText()
  assert.ok(footerA.includes(`versão ${commitA}`), `Rodapé A esperava versão ${commitA}, veio: ${footerA}`)

  await page.evaluate(() => { window.__revAlive = true })
  useBuildB = true
  await page.evaluate(async () => (await navigator.serviceWorker.ready).update().then(() => {}))
  const faixa = page.getByRole('button', { name: 'Nova versão disponível. Toque para atualizar.' })
  await faixa.waitFor({ timeout: 15000 })
  await delay(2000)
  assert.equal(await page.evaluate(() => window.__revAlive === true), true, 'não recarrega sozinho')
  await shot(page, 'aviso-atualizacao')

  // Inicia revisão (vira o 1º card) e toca na faixa: deve adiar até terminar a sessão
  await virar.click()
  await page.getByRole('button', { name: /^Bom/ }).waitFor()
  await faixa.click()
  await page.getByText('Atualizo quando você terminar esta sessão.').waitFor()
  await delay(2000)
  assert.equal(await page.evaluate(() => window.__revAlive === true), true, 'não recarrega no meio da revisão')

  // Termina os 2 cards da fila -> recarrega para o Build B
  await page.getByRole('button', { name: /^Bom/ }).click()
  assert.equal(await page.evaluate(() => window.__revAlive === true), true, 'não recarrega entre um card e o próximo')
  await virar.click()
  await page.getByRole('button', { name: /^Bom/ }).click()

  await page.waitForFunction(() => window.__revAlive !== true, null, { timeout: 15000 })
  await page.getByRole('navigation').first().waitFor()
  const metaB = await page.locator('meta[name="idiomas-build"]').getAttribute('content')
  const footerB = await page.locator('footer').innerText()
  assert.equal(metaB, versionB)
  assert.ok(footerB.includes(`versão ${commitB}`), `Rodapé B esperava versão ${commitB}, veio: ${footerB}`)
  const savedAfterUpdate = await page.evaluate(() => ['upd-1', 'upd-2'].map(id => JSON.parse(localStorage.getItem('id:local/l-de/cards/' + id))).filter(c => c.reps === 3).length)
  assert.equal(savedAfterUpdate, 2, 'respostas dadas antes da atualização devem persistir')
  const shellsAfterUpdate = await page.evaluate(async () => (await caches.keys()).filter(n => n.startsWith('idiomas-shell-')))
  assert.deepEqual(shellsAfterUpdate, [`idiomas-shell-${versionB}`])
  console.log(`7. Atualização segura: Build A (${commitA}) → Build B (${commitB}) adiou durante a revisão, atualizou ao terminar sem perder os 2 cards, rodapé D-86 atualizou para "${footerB.trim()}" e limpou shell antigo.`)

  // ---------- 8. Saída de emergência (/?sw=0) limpa SW, caches e IndexedDB idiomas-sw ----------
  await page.goto(origin + '/?sw=0', { waitUntil: 'load' })
  await delay(1000)
  const afterEmergency = await page.evaluate(async () => {
    const regs = (await navigator.serviceWorker.getRegistrations()).length
    const cs = (await caches.keys()).filter(n => n.startsWith('idiomas-'))
    const dbs = (await indexedDB.databases?.())?.map(d => d.name) ?? []
    return { regs, cs, hasSwDb: dbs.includes('idiomas-sw') }
  })
  assert.deepEqual(afterEmergency, { regs: 0, cs: [], hasSwDb: false })
  console.log('8. Emergência /?sw=0: SW desregistrado, caches idiomas-* apagados e IndexedDB idiomas-sw removido.')

  // ---------- 9. dist/artifact.html sem SW e sem erro de console ----------
  const artHtml = await readFile(join(buildADir, 'artifact.html'), 'utf8')
  assert.doesNotMatch(artHtml.slice(0, artHtml.indexOf('<script')), /rel=["'](?:manifest|apple-touch-startup-image)["']/)
  const artCtx = await browser.newContext({ viewport: { width: 1200, height: 860 }, locale: 'pt-BR' })
  const artPage = await artCtx.newPage()
  const artErrors = []
  const artConsole = []
  const artSwReqs = []
  artPage.on('pageerror', e => artErrors.push(e.message))
  artPage.on('console', m => { if (['error', 'warning'].includes(m.type())) artConsole.push(`[${m.type()}] ${m.text()}`) })
  artCtx.on('request', r => { if (new URL(r.url()).pathname === '/sw.js') artSwReqs.push(r.url()) })
  await artPage.goto(origin + '/artifact.html', { waitUntil: 'load' })
  await artPage.getByRole('navigation').first().waitFor()
  await delay(1500)
  assert.deepEqual(await artPage.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length), 0)
  assert.deepEqual([artSwReqs, artErrors, artConsole], [[], [], []])
  await artCtx.close()
  console.log('9. Artifact: abriu sem registro/requisição de SW, sem pageerror e com 0 erros/avisos no console.')

  assert.deepEqual(pageErrors, [])
  console.log('OK: revisão E2E completa do PWA aprovada.')
} finally {
  await browser?.close()
  server.close()
}
