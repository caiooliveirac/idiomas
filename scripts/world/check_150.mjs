// Exercita o Mundo (beta) pela Campanha e grava as evidências da #150.
import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'

const require = createRequire((process.env.PLAYWRIGHT_ROOT || '/usr/lib/node_modules/playwright') + '/package.json')
const { chromium } = require('playwright')
const origin = process.env.SHOT_ORIGIN || 'http://127.0.0.1:5185'
const production = process.env.SHOT_ASSETS || 'http://127.0.0.1:3185'
const output = 'docs/evidencias/issue-150'
const selector = 'canvas[aria-label^="Mundo conectado"]'
const timeout = 85_000
const desktop = { viewport: { width: 1280, height: 720 } }
const mobile = { viewport: { width: 390, height: 760 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }
const chosen = process.argv.slice(2)
await mkdir(output, { recursive: true })
const reportFile = `${output}/campanha.json`
const report = JSON.parse(await readFile(reportFile, 'utf8').catch(error => {
  if (error.code !== 'ENOENT') throw error
  return '{}'
}))
process.env.PW_TEST_SCREENSHOT_NO_FONTS_READY ||= '1'

async function app(context, url = origin, compact = false) {
  await context.addInitScript(() => localStorage.setItem('idiomas.campanha.vista', '2d'))
  const page = await context.newPage()
  const errors = [], urls = [], workers = []
  page.on('worker', worker => workers.push(worker.url()))
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', e => { if (e.type() === 'error' && /WebGL|THREE/.test(e.text())) errors.push(e.text()) })
  page.on('request', request => {
    const path = new URL(request.url()).pathname
    if (path.startsWith('/world/')) urls.push(path)
  })
  await page.goto(url, { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Campanha', exact: true }).click()
  await page.getByRole('group', { name: 'Vista da cidade' }).waitFor({ timeout })
  assert.equal(await page.getByRole('button', { name: '2.5D', exact: true }).getAttribute('aria-pressed'), 'true')
  assert.deepEqual(urls, [])
  // A travessia avança em tempo de simulação. Limita o rasterizador de software ao testar um percurso inteiro.
  if (compact) await page.addStyleTag({ content: `${selector} { width: min(100%, 540px) !important; height: 326px !important; }` })
  const button = label => page.getByRole('button', { name: label, exact: true })
  await button('Mundo (beta)').click()
  const canvas = page.locator(selector)
  await canvas.waitFor({ timeout })
  await canvas.scrollIntoViewIfNeeded()
  await button('Estrada').waitFor({ timeout })
  return { page, errors, urls, workers, button, canvas }
}

async function snapshot(canvas) {
  return canvas.evaluate(c => {
    const d = c.__worldConnected
    return {
      visit: d.drawnVisit(), regiao: d.region()?.id, qualidade: d.quality(), reduzida: d.reduced(),
      ponto: d.point(), draws: d.info.render.calls, triangulos: d.info.render.triangles,
      geometrias: d.info.memory.geometries, texturas: d.info.memory.textures, dpr: c.width / c.clientWidth,
    }
  })
}

async function drawn(page, id, after = 0) {
  await page.waitForFunction(({ selector, id, after }) => {
    const d = document.querySelector(selector)?.__worldConnected
    return d?.drawnVisit() > after && d.region()?.id === id
  }, { selector, id, after }, { timeout })
}

async function project(canvas, point) {
  return canvas.evaluate((c, p) => {
    const camera = c.__worldConnected.camera, rect = c.getBoundingClientRect()
    const v = camera.position.clone().set(p.x, p.y, p.z).project(camera)
    return { x: rect.x + (v.x + 1) * rect.width / 2, y: rect.y + (1 - v.y) * rect.height / 2, depth: v.z }
  }, point)
}

async function shoot(page, name) {
  await page.screenshot({ path: `${output}/${name}.jpg`, type: 'jpeg', quality: 83, scale: 'css', timeout })
}

async function travel({ page, button, canvas }, first) {
  await button('Estrada').click()
  await canvas.scrollIntoViewIfNeeded()
  await drawn(page, 'de-landstrasse', first.visit)
  const road = await snapshot(canvas)
  await button('Voltar à Altstadt').click()
  await canvas.scrollIntoViewIfNeeded()
  await drawn(page, 'de-altstadt', road.visit)
  return { estrada: road, retorno: await snapshot(canvas) }
}

const studyData = page => page.evaluate(() => Object.entries(localStorage)
  .filter(([key]) => /^id:l-de\/(cards|events|game)\//.test(key)).sort(([a], [b]) => a.localeCompare(b)))

async function controls(browser, isMobile) {
  const context = await browser.newContext(isMobile ? mobile : desktop)
  try {
    const world = await app(context, origin, true)
    const { page, button, canvas, urls, errors } = world
    await drawn(page, 'de-altstadt')
    const start = await snapshot(canvas)
    const beforeStudy = await studyData(page)
    const walk = await project(canvas, { x: -2.6, y: 0, z: 3.8 })
    assert(walk.depth > -1 && walk.depth < 1)
    if (isMobile) await page.touchscreen.tap(walk.x, walk.y)
    else await page.mouse.click(walk.x, walk.y)
    await page.waitForFunction(({ selector, start }) => {
      const p = document.querySelector(selector).__worldConnected.point()
      return Math.hypot(p.x - start.x, p.z - start.z) > 1.05
    }, { selector, start: start.ponto }, { timeout })
    await page.waitForFunction(selector => document.querySelector(selector).__worldConnected.path().length === 0, selector, { timeout })
    const walked = await snapshot(canvas)
    if (!isMobile) {
      await page.keyboard.down('ArrowDown')
      await page.waitForFunction(({ selector, start }) => {
        const p = document.querySelector(selector).__worldConnected.point()
        return Math.hypot(p.x - start.x, p.z - start.z) > 0.60
      }, { selector, start: walked.ponto }, { timeout })
      await page.keyboard.up('ArrowDown')
    } else {
      const rect = await page.getByLabel('Controle de movimento').boundingBox()
      const cdp = await context.newCDPSession(page)
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [
        { x: rect.x + rect.width / 2 - 25, y: rect.y + rect.height / 2 },
      ] })
      await page.waitForFunction(({ selector, start }) => {
        const p = document.querySelector(selector).__worldConnected.point()
        return Math.hypot(p.x - start.x, p.z - start.z) > 0.60
      }, { selector, start: walked.ponto }, { timeout })
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    }
    const visit = await travel(world, start)
    assert.deepEqual(await studyData(page), beforeStudy)
    await shoot(page, isMobile ? 'campanha-celular-retorno' : 'campanha-desktop-retorno')

    await page.getByText('Lista de prédios e desafios', { exact: true }).click()
    const mission = page.getByRole('listitem').filter({ hasText: 'Dr. Weber · Notaufnahme' })
    await mission.getByRole('button', { name: 'Abrir', exact: true }).click()
    await page.getByRole('button', { name: 'Fechar a missão', exact: true }).waitFor({ timeout })
    assert(await page.getByText('Consulta no pronto-socorro', { exact: true }).filter({ visible: true }).count())
    await button('Fechar a missão').click()
    await page.getByRole('listitem').filter({ hasText: 'Arquivo · Cards em dia' }).getByRole('button', { name: 'Ir', exact: true }).click()
    assert.equal(await button('Cards').getAttribute('aria-current'), 'true')
    assert.deepEqual(errors, [])
    assert(urls.some(url => url.endsWith('manifest.json')))
    assert(urls.every(url => !url.startsWith('/world/hd/')))
    return {
      start, walked, ...visit, modoEntrada: isMobile ? 'toque + joystick' : 'clique + teclado',
      missao: 'Consulta no pronto-socorro', aba: 'Cards', dadosDeEstudoPreservados: true, pacoteRegionalAusente: true, urls: [...new Set(urls)],
    }
  } finally { await context.close() }
}

async function fala(browser) {
  const context = await browser.newContext(desktop)
  try {
    const { page, canvas, button, errors } = await app(context, origin, true)
    await drawn(page, 'de-altstadt')
    await canvas.focus()
    await page.keyboard.down('ArrowDown')
    await page.keyboard.down('ArrowLeft')
    await page.waitForFunction(selector => document.querySelector(selector).__worldConnected.point().z > 9.2, selector, { timeout })
    await page.keyboard.up('ArrowLeft')
    await page.keyboard.up('ArrowDown')
    const text = page.getByText('Morgen ist Demo Day, und uns fehlt noch ein Pitch.', { exact: false })
    const speaker = page.getByText('Lena · Gründerzentrum', { exact: true })
    await speaker.waitFor({ timeout })
    const talk = canvas.locator('xpath=..').getByRole('button', { name: 'Falar', exact: true })
    await talk.click({ timeout })
    await text.waitFor({ timeout })
    assert.equal(await text.getAttribute('lang'), 'de')
    await shoot(page, 'fala-de-lena')
    const cumprimento = await text.textContent()
    await button('Começar a missão').click()
    await button('Fechar a missão').waitFor({ timeout })
    assert.deepEqual(errors, [])
    return { fala: cumprimento, idioma: 'de', missaoDoMorador: 'pitch' }
  } finally { await context.close() }
}

async function cameraTelhado(browser) {
  const context = await browser.newContext(desktop)
  try {
    const { page, canvas, errors } = await app(context, origin, true)
    await drawn(page, 'de-altstadt')
    await canvas.focus()
    for (let i = 0; i < 3; i++) await page.keyboard.press('e')
    await page.waitForFunction(selector => {
      const d = document.querySelector(selector).__worldConnected
      return Math.abs(d.camera.position.z - d.point().z) < 0.01 && d.camera.position.x < -5
    }, selector, { timeout })
    const center = await project(canvas, { x: 0, y: 0, z: 7.5 })
    await page.mouse.move(center.x, center.y)
    for (let i = 0; i < 4; i++) await page.mouse.wheel(0, 100)
    await page.waitForFunction(selector => document.querySelector(selector).__worldConnected.camera.position.x < -17.5,
      selector, { timeout })
    // Do lado norte da fonte, o braço passa pela empena da Apotheke ao orbitar para o norte.
    const target = { x: 0, y: 0, z: -3 }
    const walk = await project(canvas, target)
    await page.mouse.click(walk.x, walk.y)
    await page.waitForFunction(({ selector, target }) => {
      const d = document.querySelector(selector).__worldConnected, p = d.point()
      return d.path().length === 0 && Math.hypot(p.x - target.x, p.z - target.z) < 0.4
    }, { selector, target }, { timeout })
    for (let i = 0; i < 2; i++) await page.keyboard.press('e')
    await page.waitForFunction(selector => {
      const d = document.querySelector(selector).__worldConnected, p = d.point()
      return d.camera.position.z < p.z - 5 && Math.abs(d.camera.position.x - p.x) < 0.05
    }, selector, { timeout })
    const { ponto, camera, braco } = await canvas.evaluate(c => {
      const d = c.__worldConnected, ponto = d.point(), camera = d.camera.position
      return { ponto, camera: camera.toArray(), braco: camera.distanceTo(camera.clone().set(ponto.x, ponto.y + 1.25, ponto.z)) }
    })
    await shoot(page, 'camera-telhado')
    assert(braco > 9 && braco < 12, `A câmera deve encurtar diante do telhado (braço de ${braco.toFixed(2)} m)`)
    assert.deepEqual(errors, [])
    return { lote: 'apotheke', ponto, camera, braco }
  } finally { await context.close() }
}

async function downgrade(browser) {
  const context = await browser.newContext(desktop)
  try {
    await context.addInitScript(() => {
      const native = window.requestAnimationFrame
      window.requestAnimationFrame = callback => native(time => {
        const end = performance.now() + 38
        while (performance.now() < end) { /* injeta um quadro lento repetível */ }
        callback(time)
      })
    })
    const { page, canvas, errors } = await app(context, origin, true)
    await drawn(page, 'de-altstadt')
    await page.waitForFunction(selector => {
      const d = document.querySelector(selector).__worldConnected
      return d.quality() === 'leve' && d.reduced()
    }, selector, { timeout })
    assert.deepEqual(errors, [])
    return { de: 'alta', para: 'leve', reducaoSecundaria: true, render: await snapshot(canvas) }
  } finally { await context.close() }
}

async function offline(browser) {
  const fragment = await readFile('dist/artifact.html', 'utf8')
  const url = `${origin}/__offline-artifact-150`
  const context = await browser.newContext(desktop)
  try {
    await context.route('**/*', route => route.request().url() === url
      ? route.fulfill({ contentType: 'text/html', body: '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' + fragment })
      : route.abort())
    const { page, button, canvas, urls, errors } = await app(context, url, true)
    await button('Estrada').click()
    await canvas.scrollIntoViewIfNeeded()
    await page.getByRole('heading', { name: 'Landstraße', exact: true }).waitFor({ timeout })
    await button('Voltar à Altstadt').click()
    await canvas.scrollIntoViewIfNeeded()
    await button('Estrada').waitFor({ timeout })
    await page.getByRole('heading', { name: 'Altstadt am Markt', exact: true }).waitFor({ timeout })
    await shoot(page, 'artifact-offline')
    assert.deepEqual(errors, [])
    assert.deepEqual(urls, [])
    return { bytes: Buffer.byteLength(fragment), idaEVolta: true, requisicoesWorld: urls.length }
  } finally { await context.close() }
}

async function built(browser) {
  const context = await browser.newContext(desktop)
  try {
    const { page, canvas, urls, errors, workers } = await app(context, production)
    await page.waitForFunction(() => document.querySelector('canvas[aria-label^="Mundo conectado"]')?.width > 300, null, { timeout })
    await shoot(page, 'site-pacote-externo')
    assert(workers.some(url => url.startsWith('blob:')))
    assert(urls.some(url => url.endsWith('.ktx2')))
    assert(urls.some(url => url.endsWith('.wasm')))
    assert(urls.some(url => url.includes('/regions/de/de-altstadt/linden.') && url.endsWith('.glb')))
    assert.equal(await canvas.count(), 1)
    assert.deepEqual(errors, [])
    const manifest = await context.request.head(production + '/world/regions/de/de-altstadt/manifest.json')
    assert.equal(manifest.status(), 200)
    assert.equal(manifest.headers()['cache-control'], 'no-cache')
    const texture = await context.request.head(production + urls.find(url => url.endsWith('.ktx2')))
    assert.equal(texture.headers()['content-type'], 'image/ktx2')
    assert.match(texture.headers()['cache-control'], /immutable/)
    const codec = await context.request.head(production + urls.find(url => url.endsWith('.wasm')))
    assert.equal(codec.headers()['content-type'], 'application/wasm')
    return { requisicoes: [...new Set(urls)], mimeECache: true, workersBasis: workers.filter(url => url.startsWith('blob:')).length, semErrosDaCena: true }
  } finally { await context.close() }
}

const scenarios = { desktop: b => controls(b, false), celular: b => controls(b, true), fala, cameraTelhado, downgrade, offline, site: built }
for (const [name, scenario] of Object.entries(scenarios)) {
  if (chosen.length && !chosen.includes(name)) continue
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-features=CDPScreenshotNewSurface'] })
  try {
    report.chromium = browser.version()
    report[name] = await scenario(browser)
    await writeFile(reportFile, JSON.stringify(report, null, 2) + '\n')
    console.log(name, report[name])
  } finally { await browser.close() }
}
