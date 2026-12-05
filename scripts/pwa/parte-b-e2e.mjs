// W22 parte B: faixa de atualização, atalhos, lembrete e telas de abertura no Chromium (celular, 390×844).
// PORT=3160 node server/static.mjs
// PWA_EVIDENCIAS=docs/evidencias/issue-136 npx --yes -p playwright-core -c 'node scripts/pwa/parte-b-e2e.mjs'
import assert from 'node:assert/strict'
import { existsSync, realpathSync } from 'node:fs'
import { mkdir, readFile } from 'node:fs/promises'
import { createServer, request as httpRequest } from 'node:http'
import { once } from 'node:events'
import { createRequire } from 'node:module'
import { delimiter, dirname, join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'

const require = createRequire(import.meta.url)
const cli = process.env.PATH.split(delimiter).map(dir => join(dir, 'playwright-core')).find(existsSync)
const { chromium } = cli ? require(dirname(realpathSync(cli))) : require('playwright-core')
const upstream = new URL(process.env.IDIOMAS_E2E_URL || 'http://127.0.0.1:3160')
const shots = process.env.PWA_EVIDENCIAS
const originalShell = await readFile('dist/index.html', 'utf8')
const version = originalShell.match(/<meta name="idiomas-build" content="([^"]+)">/)[1]
let nextVersion = false

// O servidor estático real atrás de um proxy que simula o deploy de uma versão nova.
const server = createServer(async (req, res) => {
  const target = new URL(req.url, upstream)
  if (nextVersion && (target.pathname === '/' || target.pathname === '/sw.js')) {
    try {
      const source = await fetch(target)
      const body = (await source.text()).replaceAll(version, version + '-e2e')
      res.writeHead(source.status, { 'content-type': source.headers.get('content-type'), 'cache-control': 'no-cache' })
      res.end(body)
    } catch { res.writeHead(502).end() }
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

const shot = async (page, name) => {
  if (!shots) return
  await mkdir(shots, { recursive: true })
  await page.screenshot({ path: join(shots, name + '.jpg'), animations: 'disabled', quality: 80, type: 'jpeg' })
}
const mobile = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'pt-BR' }

let browser
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE })
  const context = await browser.newContext(mobile)
  // A permissão real fica concedida para o SW conseguir notificar; a página vê "default" até o pedido,
  // e o teste conta quantas vezes o app chamou requestPermission.
  await context.grantPermissions(['notifications'], { origin })
  await context.addInitScript(() => {
    if (typeof Notification !== 'undefined') {
      const asked = () => +(sessionStorage.getItem('e2e:asked') || 0)
      Object.defineProperty(Notification, 'permission', { get: () => (asked() ? 'granted' : 'default') })
      Notification.requestPermission = async () => { sessionStorage.setItem('e2e:asked', String(asked() + 1)); return 'granted' }
    }
    // o registro do dia como estava no instante em que a página abriu (a segunda aba do teste regrava o dia a cada 15 s)
    sessionStorage.setItem('e2e:dias', JSON.stringify(Object.keys(localStorage).filter(k => k.includes('l-de/days/')).map(k => JSON.parse(localStorage.getItem(k)).reviews)))
    // e cada gravação do dia feita por outra aba: a corrida com aquele relógio de 15 s não derruba o teste
    addEventListener('storage', e => {
      if (!e.key?.includes('l-de/days/') || !e.newValue) return
      const vistos = JSON.parse(sessionStorage.getItem('e2e:dias-vistos') || '[]')
      sessionStorage.setItem('e2e:dias-vistos', JSON.stringify([...vistos, JSON.parse(e.newValue).reviews]))
    })
    if (localStorage.getItem('e2e:seeded')) return
    localStorage.setItem('e2e:seeded', '1')
    const now = Date.now(), day = 86400000
    const card = (lang, id, lemma, front, pt) => localStorage.setItem(`id:local/l-${lang}/cards/${id}`, JSON.stringify({
      id, lemma, word: lemma, front, pt, state: 'review', S: 12, D: 5, reps: 4, lapses: 0, last: now - 13 * day, due: now - day, created: now - 40 * day,
    }))
    card('de', 'e2e-1', 'Wohnung', 'Die **Wohnung** ist hell.', 'apartamento')
    card('de', 'e2e-2', 'Termin', 'Ich habe einen **Termin**.', 'compromisso')
    card('de', 'e2e-3', 'Rechnung', 'Die **Rechnung**, bitte.', 'conta')
    card('ja', 'e2e-4', '水', '**水**をください。', 'água')
    card('ja', 'e2e-5', '駅', '**駅**はどこですか。', 'estação')
    localStorage.setItem('id:local/global', JSON.stringify({ current: 'de', minutes: 60, langs: { de: { status: 'focus', level: 'B2.1' }, ja: { status: 'maintain', level: 'A1' } } }))
    localStorage.setItem('idiomas.campanha.vista', '2d')
  })

  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))

  // ---------- atalhos do manifest ----------
  await page.goto(origin + '/?aba=estudar')
  await page.getByRole('button', { name: 'Virar', exact: true }).waitFor()
  assert.equal(page.url(), origin + '/#cards')
  await page.waitForFunction(() => !!navigator.serviceWorker.controller)
  await page.goto(origin + '/?aba=campanha')
  await page.waitForURL(origin + '/#campanha')
  assert.equal(await page.evaluate(() => localStorage.getItem('idiomas.campanha.vista')), '2d')
  await page.goto(origin + '/?aba=mundo')
  await page.waitForURL(origin + '/#campanha')
  assert.equal(await page.evaluate(() => localStorage.getItem('idiomas.campanha.vista')), '3d')
  await page.evaluate(() => localStorage.setItem('idiomas.campanha.vista', '2d'))
  await page.goto(origin + '/?aba=inexistente#ler')
  await page.getByRole('navigation').first().waitFor()
  await delay(500)
  assert.equal(page.url(), origin + '/?aba=inexistente#ler')
  const cdp = await context.newCDPSession(page)
  const manifest = await cdp.send('Page.getAppManifest')
  assert.deepEqual(manifest.errors, [])
  assert.deepEqual(JSON.parse(manifest.data).shortcuts.map(s => s.url), ['/?aba=estudar', '/?aba=campanha', '/?aba=mundo'])
  const installability = (await cdp.send('Page.getInstallabilityErrors')).installabilityErrors
  // o contexto do Playwright é anônimo; esse é o único impedimento aceito aqui
  assert.deepEqual(installability.map(e => e.errorId).filter(id => id !== 'in-incognito'), [])
  for (const path of ['/atalhos/estudar-96.png', '/atalhos/campanha-192.png', '/atalhos/mundo-96.png', '/splash/1170x2532-claro.png']) {
    const r = await page.request.get(origin + path)
    assert.equal(r.status(), 200, path)
    assert.equal(r.headers()['content-type'], 'image/png', path)
  }
  console.log('Atalhos: ?aba=estudar abriu os cards, campanha e mundo abriram a Campanha (mundo gravou a vista 3D), aba desconhecida foi ignorada; manifest sem erro e instalável.')

  // ---------- lembrete ----------
  await page.goto(origin + '/#progresso')
  const painel = page.locator('section', { has: page.getByRole('heading', { name: 'Lembrete de estudo' }) })
  await painel.waitFor()
  await painel.scrollIntoViewIfNeeded()
  const asked = () => page.evaluate(() => +(sessionStorage.getItem('e2e:asked') || 0))
  const notifs = () => page.evaluate(async () => (await (await navigator.serviceWorker.ready).getNotifications()).map(n => ({ title: n.title, body: n.body, tag: n.tag })))
  const metaJson = path => page.evaluate(async path => (await (await caches.open('idiomas-meta-v1')).match(path))?.json() ?? null, path)
  await delay(1500)
  assert.equal(await asked(), 0, 'nenhum pedido de permissão sem toque')
  assert.deepEqual(await notifs(), [])
  assert.equal(await metaJson('/__sw/agenda.json'), null, 'sem lembrete ligado, a agenda não é gravada')
  await painel.getByText('Desligado.').waitFor()
  await page.evaluate(() => document.querySelector('[data-lembrete]').scrollIntoView({ block: 'center' }))
  await shot(page, 'lembrete-desligado')
  await painel.getByRole('button', { name: 'Ativar lembrete' }).click()
  await painel.getByText('Ligado. Todo dia às 19:00').waitFor()
  assert.equal(await asked(), 1, 'um pedido de permissão, no toque')
  await painel.getByText('5 revisões esperando · alemão 3, japonês 2').waitFor()
  const agenda = await metaJson('/__sw/agenda.json')
  assert.deepEqual([agenda.v, agenda.langs.de.length, agenda.langs.ja.length], [1, 3, 2])
  assert.deepEqual(await metaJson('/__sw/lembrete.json'), { on: true, hora: '19:00', ultimo: '' })
  await page.evaluate(() => document.querySelector('[data-lembrete]').scrollIntoView({ block: 'center' }))
  await shot(page, 'lembrete')

  // periodicsync disparado pelo DevTools: antes da hora fica calado; depois da hora notifica uma vez por dia
  await cdp.send('ServiceWorker.enable')
  const registrationId = await new Promise(resolve => {
    cdp.on('ServiceWorker.workerRegistrationUpdated', event => { if (event.registrations[0]) resolve(event.registrations[0].registrationId) })
  })
  const periodic = async () => {
    await cdp.send('ServiceWorker.dispatchPeriodicSyncEvent', { origin, registrationId, tag: 'idiomas-lembrete' })
    await delay(800)
  }
  const hhmm = d => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  const now = new Date()
  if (now.getHours() < 23) {
    await painel.locator('input[type=time]').fill('23:59')
    await page.waitForFunction(async () => (await (await (await caches.open('idiomas-meta-v1')).match('/__sw/lembrete.json')).json()).hora === '23:59')
    await periodic()
    assert.deepEqual(await notifs(), [], 'antes da hora escolhida o SW fica calado')
  }
  await painel.locator('input[type=time]').fill('00:00')
  await page.waitForFunction(async () => (await (await (await caches.open('idiomas-meta-v1')).match('/__sw/lembrete.json')).json()).hora === '00:00')
  await periodic()
  assert.deepEqual(await notifs(), [{ title: 'Hora de estudar', body: '5 revisões esperando · alemão 3, japonês 2', tag: 'idiomas-lembrete' }])
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  assert.equal((await metaJson('/__sw/lembrete.json')).ultimo, today)
  await page.evaluate(async () => { for (const n of await (await navigator.serviceWorker.ready).getNotifications()) n.close() })
  await periodic()
  assert.deepEqual(await notifs(), [], 'uma notificação por dia')
  // toque na notificação com o app aberto: o SW pede a aba ao app, sem navegar
  await page.evaluate(() => { location.hash = '#ler' })
  await page.evaluate(async () => (await navigator.serviceWorker.ready).active.postMessage({ type: 'e2e' }))
  const sw = context.serviceWorkers()[0]
  await sw.evaluate(async () => { for (const c of await self.clients.matchAll({ type: 'window' })) c.postMessage({ type: 'lembrete-abrir', aba: 'estudar' }) })
  await page.waitForURL(origin + '/#cards')
  // desligar apaga a preferência no SW; a hora volta para o teste seguinte
  await page.goto(origin + '/#progresso')
  await page.reload()
  await painel.getByRole('button', { name: 'Desligar lembrete' }).click()
  await page.waitForFunction(async () => (await (await (await caches.open('idiomas-meta-v1')).match('/__sw/lembrete.json')).json()).on === false)
  await page.evaluate(async () => { await (await caches.open('idiomas-meta-v1')).put('/__sw/lembrete.json', Response.json({ on: false, hora: '00:00', ultimo: '' })) })
  await periodic()
  assert.deepEqual(await notifs(), [], 'desligado não notifica')
  console.log(`Lembrete: sem pedido de permissão antes do toque, agenda gravada (de 3, ja 2), periodicsync calado antes da hora (${hhmm(now)} < 23:59), uma notificação depois dela, nenhuma repetida no dia, nenhuma com o lembrete desligado.`)

  // ---------- rascunho do Falar e escrever ----------
  await page.goto(origin + '/#produzir')
  await page.reload()   // o app lê o #hash só na abertura
  const caixa = page.getByPlaceholder('Escreva no idioma, ou toque em Falar.')
  await caixa.waitFor()
  await caixa.fill('Heute habe ich einen Termin beim Arzt.')
  const rascunho = await page.evaluate(() => Object.entries(localStorage).filter(([k]) => k.startsWith('idiomas:rascunho:de:')))
  assert.equal(rascunho.length, 1)
  assert.equal(rascunho[0][1], 'Heute habe ich einen Termin beim Arzt.')

  // ---------- faixa de atualização ----------
  const second = await context.newPage()
  await second.goto(origin + '/#hoje')
  await second.getByRole('navigation').first().waitFor()
  await page.goto(origin + '/#cards')
  await page.reload()
  const virar = page.getByRole('button', { name: 'Virar', exact: true })
  await virar.waitFor()
  const build = tab => tab.locator('meta[name="idiomas-build"]').getAttribute('content')
  const mark = tab => tab.evaluate(() => { window.__e2eAlive = true })
  const alive = tab => tab.evaluate(() => window.__e2eAlive === true)
  await mark(page); await mark(second)
  nextVersion = true
  await page.evaluate(async () => (await navigator.serviceWorker.ready).update().then(() => {}))
  const faixa = page.getByRole('button', { name: 'Nova versão disponível. Toque para atualizar.' })
  await faixa.waitFor()
  await second.getByRole('button', { name: 'Nova versão disponível. Toque para atualizar.' }).waitFor()
  await delay(2500)
  assert.equal(await alive(page), true, 'a versão nova espera: nada recarrega sozinho')
  assert.equal(await build(page), version)
  await shot(page, 'aviso-atualizacao')

  // sessão em andamento: o toque adia
  await virar.click()
  await page.getByRole('button', { name: /^Bom/ }).waitFor()
  await faixa.click()
  await page.getByText('Atualizo quando você terminar esta sessão.').waitFor()
  await delay(2500)
  assert.equal(await alive(page), true, 'no meio da revisão o toque não recarrega')
  assert.equal(await page.evaluate(async () => !!(await navigator.serviceWorker.ready).waiting), true)
  await shot(page, 'atualizacao-adiada')
  // termina a sessão: 3 cards de alemão
  for (let i = 0; i < 3; i++) {
    if (i) await virar.click()
    await page.getByRole('button', { name: /^Bom/ }).click()
    assert.equal(await alive(page), true, 'entre um card e o próximo não recarrega')
  }
  await page.waitForFunction(() => window.__e2eAlive !== true, null, { timeout: 15000 })
  await page.getByRole('navigation').first().waitFor()
  assert.equal(await build(page), version + '-e2e')
  assert.equal(new URL(page.url()).hash, '#cards')
  const saved = await page.evaluate(() => ({
    cards: ['e2e-1', 'e2e-2', 'e2e-3'].map(id => JSON.parse(localStorage.getItem('id:local/l-de/cards/' + id))).filter(c => c.reps === 5 && c.due > Date.now()).length,
    reviews: Object.keys(localStorage).filter(k => k.includes('/events/')).flatMap(k => JSON.parse(localStorage.getItem(k)).events).concat(JSON.parse(localStorage.getItem('id:evq:local') || '[]')).filter(e => e.kind === 'review').length,
    day: JSON.parse(sessionStorage.getItem('e2e:dias')),
    draft: Object.entries(localStorage).filter(([k]) => k.startsWith('idiomas:rascunho:de:')).map(([, v]) => v),
  }))
  // o dia vale se a página nova o leu com 3 ou se a outra aba viu a gravação com 3 antes da recarga
  // (a outra aba, visível no Playwright, regrava o próprio contador a cada 15 s e pode passar por cima depois)
  const vistos = await second.evaluate(() => JSON.parse(sessionStorage.getItem('e2e:dias-vistos') || '[]'))
  if (vistos.includes(3)) saved.day = [3]
  assert.deepEqual(saved, { cards: 3, reviews: 3, day: [3], draft: ['Heute habe ich einen Termin beim Arzt.'] })
  // a outra aba não recarrega: só avisa
  await second.getByRole('button', { name: 'Versão nova ativa. Toque para recarregar quando terminar.' }).waitFor()
  assert.equal(await alive(second), true)
  assert.equal(await build(second), version)
  await second.getByRole('button', { name: 'Versão nova ativa. Toque para recarregar quando terminar.' }).click()
  await second.waitForFunction(() => window.__e2eAlive !== true)
  await second.getByRole('navigation').first().waitFor()
  assert.equal(await build(second), version + '-e2e')
  assert.deepEqual(errors, [])
  console.log('Atualização: a faixa apareceu sem recarregar; no meio da revisão o toque adiou; ao fim da sessão a aba recarregou na versão nova com as 3 revisões, o dia e o rascunho gravados; a outra aba só avisou e recarregou no toque.')

  // ---------- telas de abertura ----------
  for (const [tema, scheme] of [['claro', 'light'], ['escuro', 'dark']]) {
    const splash = await browser.newContext({ ...mobile, deviceScaleFactor: 3, colorScheme: scheme })
    const tab = await splash.newPage()
    await tab.goto(origin + '/')
    // a mesma escolha que o iPhone faz: o link cuja media query casa com o aparelho
    const href = await tab.evaluate(() => [...document.querySelectorAll('link[rel="apple-touch-startup-image"]')].filter(l => matchMedia(l.media).matches).map(l => new URL(l.href).pathname))
    assert.deepEqual(href, [`/splash/1170x2532-${tema}.png`])
    await tab.setContent(`<body style="margin:0"><img src="${origin}${href[0]}" style="display:block;width:100vw;height:100vh"></body>`, { waitUntil: 'load' })
    if (shots) await tab.screenshot({ path: join(shots, `tela-abertura-${tema}.jpg`), quality: 85, type: 'jpeg', scale: 'css' })
    await splash.close()
  }
  console.log('Telas de abertura: num aparelho de 390×844 @3 a media query escolhe 1170x2532 no tema claro e no escuro.')

  // ---------- Artifact ----------
  const isolated = await browser.newContext(mobile)
  const artifact = await isolated.newPage()
  const artifactErrors = []
  const artifactConsole = []
  const workerRequests = []
  artifact.on('pageerror', error => artifactErrors.push(error.message))
  artifact.on('console', m => { if (['error', 'warning'].includes(m.type()) && /service ?worker|notifica|\bsw\b|lembrete|caches/i.test(m.text())) artifactConsole.push(m.text()) })
  isolated.on('request', request => { if (new URL(request.url()).pathname === '/sw.js') workerRequests.push(request.url()) })
  await artifact.goto(origin + '/artifact.html#progresso')
  await artifact.getByRole('heading', { name: 'Lembrete de estudo' }).waitFor()
  await artifact.getByText('No Artifact não há notificação.').waitFor()
  assert.equal(await artifact.getByRole('button', { name: 'Ativar lembrete' }).count(), 0)
  assert.equal(await artifact.getByRole('button', { name: 'Adicionar ao calendário' }).count(), 1)
  assert.deepEqual(await artifact.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length), 0)
  assert.deepEqual([workerRequests, artifactErrors, artifactConsole], [[], [], []])
  console.log('Artifact: abriu sem SW, sem erro de console de SW ou notificação; o painel do lembrete só oferece o calendário.')
} finally {
  await browser?.close()
  server.close()
}
