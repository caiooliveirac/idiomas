// Capturas e regressões da #165 na Campanha. Use Vite em 5165 e o servidor com pacote W22 em 3165.
import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import kit from '../../src/lib/world/kit.json' with { type: 'json' }

const require = createRequire((process.env.PLAYWRIGHT_ROOT || '/usr/lib/node_modules/playwright') + '/package.json')
const { chromium } = require('playwright')
const origin = process.env.SHOT_ORIGIN || 'http://127.0.0.1:5165'
const assetOrigin = process.env.SHOT_ASSETS || 'http://127.0.0.1:3165'
const output = process.env.SHOT_OUT || 'docs/evidencias/issue-122/franca'
const checks = process.env.SHOT_CHECKS || 'docs/evidencias/issue-165'
const selector = 'canvas[aria-label^="Mundo conectado"]'
// O HUD de lugares mostra o nome local do bairro; região e atlas incluem Freiburg.
const germany = { id: 'de-altstadt', name: 'Münsterplatz', road: 'Estrada para a França' }
const france = { id: 'fr-saint-claire', name: 'Quartier Saint-Claire', road: 'Estrada para a Alemanha' }
const profiles = {
  desktop: { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 },
  celular: { viewport: { width: 390, height: 760 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
}
const timeout = 100_000
process.env.PW_TEST_SCREENSHOT_NO_FONTS_READY ||= '1'
await mkdir(output, { recursive: true })
await mkdir(checks, { recursive: true })

const browser = await chromium.launch({
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
})
const button = (page, name) => page.getByRole('button', { name, exact: true })
const canvas = page => page.locator(selector)
const write = (file, data) => writeFile(file, JSON.stringify(data, null, 2) + '\n')
const shot = (page, name) => page.screenshot({ path: `${output}/${name}.jpg`, quality: 84, scale: 'css', timeout })
const compactScene = page => page.addStyleTag({ content: `${selector}{width:min(100%,370px)!important;height:238px!important}` })

async function openCampaign(context, lang, { url = origin, compact = false, pack = false } = {}) {
  await context.addInitScript(({ lang }) => {
    const langs = { de: { status: 'later', level: 'B2.1' }, en: { status: 'later', level: 'B2' },
      [lang]: { status: 'focus', level: lang === 'de' ? 'B2.1' : 'A0' } }
    localStorage.setItem('id:local/global', JSON.stringify({ current: lang, langs }))
    localStorage.setItem(`l-${lang}/game/world-view`, '2d')
    window.worldStorage = []
    for (const name of ['getItem', 'setItem', 'removeItem']) {
      const original = Storage.prototype[name]
      Storage.prototype[name] = function (key, ...args) {
        window.worldStorage.push([name, key])
        return original.call(this, key, ...args)
      }
    }
  }, { lang })
  const page = await context.newPage()
  page.setDefaultTimeout(timeout)
  const requests = [], responses = new Map(), errors = [], workers = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => {
    if (message.type() === 'error' && /WebGL|THREE/.test(message.text())) errors.push(message.text())
    if (process.env.SHOT_TRACE && message.type() === 'error') console.log('Chromium', message.text())
  })
  page.on('request', request => requests.push(new URL(request.url()).pathname))
  page.on('response', response => {
    const path = new URL(response.url()).pathname
    if (path.startsWith('/world/') && response.ok()) responses.set(path, Number(response.headers()['content-length'] || 0))
  })
  page.on('worker', worker => workers.push(worker.url()))
  if (pack) await page.route(url => url.pathname.startsWith('/world/regions/'), async route => {
    try {
      const response = await route.fetch({ url: assetOrigin + new URL(route.request().url()).pathname, timeout: 10_000 })
      await route.fulfill({ response })
    } catch (error) {
      errors.push(error.message)
      await route.abort()
    }
  })
  // A página sem hash abre Jogar (W23); este roteiro testa a Campanha.
  const campaignUrl = new URL(url)
  campaignUrl.hash = 'campanha'
  await page.goto(campaignUrl.href, { waitUntil: 'domcontentloaded' })
  await button(page, 'Campanha').click()
  await page.getByRole('group', { name: 'Vista da Campanha' }).waitFor()
  assert.equal(await button(page, 'Cidade 2.5D').getAttribute('aria-pressed'), 'true')
  if (compact) await compactScene(page)
  return { page, requests, responses, errors, workers }
}

async function align(page, element, offset = 8) {
  await element.evaluate((node, offset) => {
    const header = document.querySelector('header').getBoundingClientRect().height
    window.scrollBy(0, node.getBoundingClientRect().top - header - offset)
  }, offset)
}

async function enable(page, region, dev = true) {
  await button(page, 'Mundo (beta)').click()
  await canvas(page).waitFor()
  await align(page, canvas(page).locator('xpath=ancestor::section[1]'))
  if (process.env.SHOT_TRACE) console.log('canvas alinhado', region.id)
  await arrived(page, region)
  if (process.env.SHOT_TRACE) console.log('placas no HUD', region.id)
  if (dev) await drawn(page, region)
}

async function arrived(page, region) {
  await page.getByRole('heading', { name: region.name, exact: true }).waitFor()
  await button(page, region.road).waitFor()
}

async function drawn(page, region, after = 0) {
  await page.waitForFunction(({ selector, id, after }) => {
    const debug = document.querySelector(selector)?.__worldConnected
    return debug?.drawnVisit() > after && debug.region()?.id === id
  }, { selector, id: region.id, after }, { timeout, polling: 120 })
}

async function snapshot(page) {
  return canvas(page).evaluate(c => {
    const d = c.__worldConnected
    return {
      regiao: d.region().id, visita: d.drawnVisit(), ponto: d.point(),
      geometria: d.info.memory.geometries, texturas: d.info.memory.textures, qualidade: d.quality(), reduzido: d.reduced(),
    }
  })
}

async function clickScene(page, point) {
  const pixel = await canvas(page).evaluate((c, { x, y, z }) => {
    const camera = c.__worldConnected.camera, bounds = c.getBoundingClientRect()
    const hit = camera.position.clone().set(x, y, z).project(camera)
    return { x: bounds.left + (hit.x + 1) * bounds.width / 2, y: bounds.top + (1 - hit.y) * bounds.height / 2 }
  }, point)
  if (await page.evaluate(() => matchMedia('(pointer: coarse)').matches)) await page.touchscreen.tap(pixel.x, pixel.y)
  else await page.mouse.click(pixel.x, pixel.y)
}

async function walkTo(page, point) {
  await clickScene(page, { ...point, y: 0.02 })
  await page.waitForFunction(({ selector, point }) => {
    const d = document.querySelector(selector).__worldConnected
    const p = d.point()
    return Math.hypot(p.x - point.x, p.z - point.z) < 0.5 && d.path().length === 0
  }, { selector, point }, { timeout, polling: 130 })
}

async function chooseOnAtlas(page, name) {
  await button(page, 'Mapa-múndi').click()
  const modal = page.getByRole('dialog', { name: 'Mapa-múndi' })
  await modal.getByRole('list', { name: 'Regiões' }).getByRole('button', { name }).click()
  return modal
}

async function takeRoad(page, origin, dest, dev = true) {
  const before = dev && await snapshot(page)
  await button(page, origin.road).click()
  await canvas(page).scrollIntoViewIfNeeded()
  try {
    await arrived(page, dest)
    if (dev) await drawn(page, dest, before.visita)
  } catch (error) {
    if (dev && await canvas(page).count()) console.log('Travessia interrompida', await snapshot(page), await canvas(page).evaluate(c => c.__worldConnected.path()))
    throw error
  }
}

async function measure(page) {
  return canvas(page).evaluate(async c => {
    const gl = c.getContext('webgl2'), d = c.__worldConnected
    const debug = gl.getExtension('WEBGL_debug_renderer_info')
    const renderer = debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)
    const frames = [], within = [], pixel = new Uint8Array(4)
    const wait = () => new Promise(resolve => requestAnimationFrame(() => {
      gl.finish()
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
      resolve(performance.now())
    }))
    for (let i = 0; i < 4; i++) await wait()
    let last = await wait()
    const start = last
    do {
      const now = await wait()
      within.push(d.quality())
      frames.push({
        ms: now - last, draws: d.info.render.calls, triangulos: d.info.render.triangles,
        geometrias: d.info.memory.geometries, texturas: d.info.memory.textures, reduzido: d.reduced(),
      })
      last = now
    } while (frames.length < 6 || last - start < 2500)
    const times = frames.map(entry => entry.ms).sort((a, b) => a - b)
    const round = number => Math.round(number * 100) / 100
    return {
      renderer, canvas: { largura: c.clientWidth, altura: c.clientHeight, dpr: c.width / c.clientWidth },
      modos: [...new Set(within)], fps: round(frames.length * 1000 / (last - start)), duracaoMs: round(last - start),
      p50Ms: round(times[Math.ceil(times.length * 0.50) - 1]), p95Ms: round(times[Math.ceil(times.length * 0.95) - 1]),
      quadros: frames.map(result => ({ ...result, ms: round(result.ms) })),
    }
  })
}

async function franceViews(name, profile, photos) {
  const context = await browser.newContext(profile)
  try {
    const { page, responses, errors, workers } = await openCampaign(context, 'fr', { pack: true })
    if (photos) {
      await align(page, page.getByRole('group', { name: 'Vista da Campanha' }), 28)
      await shot(page, `${name}-campanha`)
    }
    console.log(name, 'abrindo o bairro francês')
    await enable(page, france)
    const loaded = [...responses].filter(([url]) => url.startsWith('/world/regions/fr/') || /\/kit\/(adventurer|worker)\.glb$/.test(url))
    assert(loaded.some(([url]) => url.endsWith('.ktx2')))
    assert(workers.some(url => url.startsWith('blob:')))
    if (await button(page, 'Leve').getAttribute('aria-pressed') === 'false') await button(page, 'Leve').click()
    console.log(name, 'medindo a praça')
    const praca = await measure(page)
    assert(praca.modos.every(mode => mode === 'leve'))
    const metrics = {
      viewport: profile.viewport, praca,
      primeiraMontagem: { modo: name === 'desktop' ? 'alto' : 'leve', bytes: loaded.reduce((sum, [, bytes]) => sum + bytes, 0), arquivos: Object.fromEntries(loaded) },
    }
    if (!photos) { assert.deepEqual(errors, []); return metrics }
    console.log(name, 'capturando a praça', praca.fps)
    await shot(page, `${name}-franca`)

    const modal = await chooseOnAtlas(page, 'Espanha')
    assert.equal(await modal.getByRole('button', { name: 'Viajar' }).count(), 0)
    assert.equal(await modal.getByText('Em breve', { exact: true }).count(), 4)
    await modal.getByRole('list', { name: 'Regiões' }).getByRole('button', { name: 'Alemanha' }).click()
    await modal.getByRole('button', { name: 'Viajar', exact: true }).waitFor()
    assert.match(await modal.locator('[aria-current="location"]').textContent(), /França/)
    await shot(page, `${name}-mapa`)
    await page.keyboard.press('Escape')
    await modal.waitFor({ state: 'hidden' })

    // A caminhada com SwiftShader usa um canvas menor. A foto mantém a largura da Campanha.
    const small = await compactScene(page)
    await button(page, 'Girar a câmera para a direita').click()
    await button(page, 'Girar a câmera para a direita').click()
    await button(page, france.road).click()
    await canvas(page).scrollIntoViewIfNeeded()
    await page.waitForFunction(selector => document.querySelector(selector)?.__worldConnected.point().x > 18.8, selector, { timeout, polling: 100 })
    await page.keyboard.press('ArrowUp')
    await small.evaluate(style => style.remove())
    await align(page, canvas(page).locator('xpath=ancestor::section[1]'))
    await shot(page, `${name}-estrada`)
    await compactScene(page)
    await takeRoad(page, france, germany)
    await takeRoad(page, germany, france)
    assert.equal((await snapshot(page)).ponto.x.toFixed(1), '28.3')
    assert.deepEqual(errors, [])
    return { ...metrics, idaEVoltaPelaEstrada: true }
  } finally { await context.close() }
}

async function storageTrace(page, reset = false) {
  return page.evaluate(reset => {
    if (reset) window.worldStorage.length = 0
    return window.worldStorage.filter(([action, key]) => action !== 'getItem' || /(?:^|\/)l-[a-z]{2}(?:\/|$)/.test(key))
  }, reset)
}

async function studyData(page, lang) {
  return page.evaluate(lang => Object.entries(localStorage).filter(([key]) =>
    ['cards', 'events', 'game'].some(area => key.startsWith(`id:local/l-${lang}/${area}/`))).sort(), lang)
}

async function routes(lang, profile) {
  const ours = lang === 'fr' ? france : germany, other = lang === 'fr' ? germany : france
  const context = await browser.newContext(profile)
  try {
    const { page, requests, errors } = await openCampaign(context, lang, { compact: true })
    // Quests, domínio e resumo inicial pertencem ao boot da Campanha.
    await page.waitForFunction(lang => {
      const prefix = `id:local/l-${lang}/`
      return localStorage.getItem(prefix + 'agent/summary') && localStorage.getItem(prefix + 'meta/mastery') &&
        Object.keys(localStorage).some(key => key.startsWith(prefix + 'game/quests-'))
    }, lang, { timeout })
    const baseline = await studyData(page, lang)
    await storageTrace(page, true)
    const requestStart = requests.length
    await enable(page, ours)
    await button(page, 'Leve').waitFor()
    if (await button(page, 'Leve').getAttribute('aria-pressed') === 'false') await button(page, 'Leve').click()
    const home = (await snapshot(page)).ponto
    if (lang === 'de') {
      await canvas(page).focus()
      await page.keyboard.down('w')
      await page.waitForFunction(({ selector, home }) => {
        const p = document.querySelector(selector).__worldConnected.point()
        return Math.hypot(p.x - home.x, p.z - home.z) > 0.8
      }, { selector, home }, { timeout })
      await page.keyboard.up('w')
    } else await walkTo(page, { x: 2.4, z: 5.1 })
    if (process.env.SHOT_TRACE) console.log(lang, 'movimento inicial concluído')

    const paused = await chooseOnAtlas(page, lang === 'de' ? 'França' : 'Alemanha')
    const beforeKeys = await snapshot(page)
    await page.keyboard.press('ArrowUp')
    assert.deepEqual((await snapshot(page)).ponto, beforeKeys.ponto)
    await paused.getByRole('button', { name: 'Ver saída', exact: true }).click()
    assert.equal(await paused.isVisible(), false)
    assert.equal(await button(page, ours.road).evaluate(node => !node.classList.contains('ghost')), true)

    const atlas = await chooseOnAtlas(page, lang === 'de' ? 'França' : 'Alemanha')
    await atlas.getByRole('button', { name: 'Viajar', exact: true }).click()
    await arrived(page, other)
    await drawn(page, other, beforeKeys.visita)
    await button(page, 'Voltar ao meu caderno').waitFor()
    await page.getByText(`Visitando · ${lang === 'de' ? 'Alemão' : 'Francês'} é seu idioma de estudo`).waitFor()
    if (process.env.SHOT_TRACE) console.log(lang, 'chegou pelo atlas')
    if (lang === 'de') {
      await clickScene(page, { x: 1.8, y: 1.05, z: -5.65 })
      const talk = page.getByText('Bonjour ! En terrasse ou à l’intérieur ?', { exact: true })
      await talk.waitFor()
      assert.equal(await talk.getAttribute('lang'), 'fr')
      const panel = canvas(page).locator('xpath=..')
      for (const action of ['Ouvir a fala', 'Aceitar', 'Entrar', 'Começar a missão'])
        assert.equal(await panel.getByRole('button', { name: action, exact: true }).count(), 0)
      // O prédio oferece a placa local durante a visita.
      const plate = panel.getByText('Radio Saint-Claire', { exact: true })
      await walkTo(page, { x: 9.0, z: 0 })
      await clickScene(page, { x: 15.2, y: 1.4, z: -10.7 })
      await plate.waitFor()
      assert.equal(await panel.getByRole('button', { name: 'Entrar', exact: true }).count(), 0)
    }

    const beforeReturn = await snapshot(page)
    await button(page, 'Voltar ao meu caderno').click()
    await arrived(page, ours)
    await drawn(page, ours, beforeReturn.visita)
    assert.deepEqual((await snapshot(page)).ponto, beforeKeys.ponto)
    if (process.env.SHOT_TRACE) console.log(lang, 'voltou ao caderno')

    const returns = []
    if (lang === 'de') {
      for (let i = 0; i < 5; i++) {
        await takeRoad(page, ours, other)
        const arrival = await snapshot(page)
        assert.equal(arrival.ponto.x.toFixed(1), '28.3')
        await takeRoad(page, other, ours)
        const back = await snapshot(page)
        assert.equal(back.ponto.x.toFixed(1), '-20.5')
        returns.push({ chegada: arrival, volta: back })
        console.log('travessia', i + 1, [arrival.geometria, arrival.texturas], [back.geometria, back.texturas])
      }
      const counts = returns.slice(1).map(({ chegada, volta }) => [chegada.geometria, chegada.texturas, volta.geometria, volta.texturas])
      assert(counts.every(count => count.every((value, i) => value === counts[0][i])), JSON.stringify(returns))
    }
    assert.equal(await page.evaluate(() => document.querySelector('main').lang), lang)

    const trace = await storageTrace(page)
    const writes = trace.filter(([action]) => action !== 'getItem').map(([, key]) => key)
    assert(trace.every(([, key]) => key.match(/(?:^|\/)l-([a-z]{2})(?:\/|$)/)?.[1] === lang), JSON.stringify(trace))
    assert(writes.includes(`l-${lang}/game/world-view`))
    assert.deepEqual(await studyData(page, lang), baseline)
    assert(writes.includes(`l-${lang}/game/world-location`))
    assert(!writes.some(key => /\/(?:cards|events|game)\//.test(key) &&
      ![`l-${lang}/game/world-view`, `l-${lang}/game/world-location`].includes(key)), JSON.stringify(writes))
    const foreignPack = '/lang/' + (lang === 'fr' ? 'de' : 'fr') + '.'
    assert(!requests.slice(requestStart).some(url => url.startsWith('/api/speak') || url.startsWith(foreignPack)))
    if (lang === 'fr') {
      await walkTo(page, { x: -7, z: -0.1 })
      if (process.env.SHOT_TRACE) console.log(lang, 'aproximou-se das Archives')
      await walkTo(page, { x: -12.95, z: -6.9 })
      const panel = canvas(page).locator('xpath=..')
      // #381: a fachada agora tem porta real. A atividade antiga permanece
      // na placa da sala de consulta, sem usar a porta como atalho a Cards.
      await panel.getByText('Archives · Saint-Claire', { exact: true }).waitFor()
      await panel.getByRole('button', { name: 'Entrar', exact: true }).click()
      await drawn(page, { id: 'fr-saint-claire/fr-archives' })
      await walkTo(page, { x: -3.40, z: -1.75 })
      await panel.getByText('Archives · Lecture', { exact: true }).waitFor()
      await panel.getByRole('button', { name: 'Olhar', exact: true }).click()
      await panel.getByRole('button', { name: 'Entrar', exact: true }).click()
      await page.waitForURL('**/#cards')
      assert.equal(await page.evaluate(() => document.querySelector('main').lang), 'fr')
    }
    assert.deepEqual(errors, [])
    return {
      idioma: lang, viagemPeloAtlas: true, retornaAoPonto: true, mutacoes: [...new Set(writes)],
      leiturasEstrangeiras: 0, estacao: lang === 'fr' ? 'Archives → sala de consulta → Cards' : null, travessias: returns,
    }
  } finally { await context.close() }
}

async function missions() {
  const context = await browser.newContext({ ...profiles.celular, reducedMotion: 'reduce' })
  try {
    const { page, errors } = await openCampaign(context, 'fr', { compact: true })
    await enable(page, france)
    const list = canvas(page).locator('xpath=ancestor::section[1]').locator('details').filter({ hasText: 'Lista de prédios e desafios' })
    await list.getByText('Lista de prédios e desafios', { exact: true }).click()
    const titles = ['Consulta no pronto-socorro', 'Pitch para investidora', 'Feira com orçamento']
    const shortcuts = list.getByRole('button', { name: 'Abrir', exact: true })
    assert.equal(await shortcuts.count(), titles.length)
    await storageTrace(page, true)
    for (const title of titles) {
      const row = list.getByRole('listitem').filter({ hasText: title })
      await row.getByRole('button', { name: 'Abrir', exact: true }).click()
      await page.getByRole('heading', { name: title, exact: true }).waitFor()
    }
    await button(page, 'Fechar a missão').click()
    assert.equal(await page.getByRole('heading', { name: titles.at(-1), exact: true }).count(), 0)
    assert.equal(await page.evaluate(() => document.querySelector('main').lang), 'fr')
    const scenarioAccesses = (await storageTrace(page)).filter(([, key]) => key.includes('/scn/'))
    assert(scenarioAccesses.length > 0)
    assert(scenarioAccesses.every(([action, key]) => action === 'getItem' && key.startsWith('id:local/l-fr/scn/')), JSON.stringify(scenarioAccesses))
    assert.deepEqual(errors, [])
    return { idioma: 'fr', regiao: france.id, missoesAbertas: titles, acessosAoCenario: scenarioAccesses }
  } finally { await context.close() }
}

async function fallback() {
  const context = await browser.newContext(profiles.desktop)
  try {
    const { page, errors } = await openCampaign(context, 'es', { compact: true })
    await storageTrace(page, true)
    await enable(page, germany)
    await page.getByText('Visitando · Espanhol é seu idioma de estudo').waitFor()
    await button(page, 'Voltar ao meu caderno').click()
    await page.getByRole('heading', { name: 'Plaza Mayor', exact: true }).waitFor()
    assert.equal(await button(page, '3D atual').getAttribute('aria-pressed'), 'true')
    await button(page, 'Cidade 2.5D').click()
    assert.equal(await button(page, 'Cidade 2.5D').getAttribute('aria-pressed'), 'true')
    const trace = await storageTrace(page)
    assert(trace.every(([, key]) => key.match(/(?:^|\/)l-es(?:\/|$)/)), JSON.stringify(trace))
    assert.deepEqual(errors, [])
    return { espanholVisita: true, voltouAo3dAtual: true, cidade25d: true }
  } finally { await context.close() }
}

async function noWebGL() {
  const context = await browser.newContext(profiles.celular)
  try {
    await context.addInitScript(() => {
      const getContext = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        return /webgl/i.test(type) ? null : getContext.call(this, type, ...args)
      }
    })
    const { page } = await openCampaign(context, 'fr')
    await button(page, 'Mundo (beta)').click()
    await page.getByText('O Mundo (beta) não abriu neste aparelho.', { exact: false }).waitFor()
    await page.getByText('Este aparelho não abriu o 3D (sem WebGL).', { exact: false }).waitFor()
    assert.equal(await button(page, 'Cidade 2.5D').getAttribute('aria-pressed'), 'true')
    assert.equal(await page.evaluate(() => localStorage.getItem('l-fr/game/world-view')), 'beta')
    return { betaPara3dPara25d: true, preferenciaPreservada: true }
  } finally { await context.close() }
}

async function offline() {
  const source = await readFile('dist/artifact.html', 'utf8')
  const url = origin + '/__artifact-165'
  const context = await browser.newContext(profiles.desktop)
  try {
    await context.route('**/*', route => route.request().url() === url
      ? route.fulfill({ contentType: 'text/html', body: '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' + source })
      : route.abort())
    const { page, errors, requests } = await openCampaign(context, 'de', { url, compact: true })
    await enable(page, germany, false)
    await takeRoad(page, germany, france, false)
    await takeRoad(page, france, germany, false)
    const bytes = Buffer.byteLength(source)
    assert(bytes < 16_000_000)
    assert.deepEqual(requests.filter(url => url.startsWith('/world/')), [])
    assert.deepEqual(errors, [])
    return { artifactBytes: bytes, requisicoesWorld: 0, idaEVolta: true, redeExternaBloqueada: true }
  } finally { await context.close() }
}

async function packageSizes() {
  const path = '/world/regions/fr/fr-saint-claire/'
  const wire = await fetch(assetOrigin + path + 'manifest.json')
  assert.equal(wire.status, 200)
  assert.equal(wire.headers.get('cache-control'), 'no-cache')
  const body = await wire.text()
  const manifest = JSON.parse(body)
  const appBytes = kit.filter(entry => ['adventurer', 'worker'].includes(entry.id)).reduce((sum, entry) => sum + entry.bytes, 0)
  const checks = await Promise.all(manifest.entries.map(async entry => {
    const response = await fetch(assetOrigin + path + entry.file, { method: 'HEAD' })
    assert.equal(response.status, 200)
    assert.match(response.headers.get('cache-control'), /immutable/)
    assert.equal(Number(response.headers.get('content-length')), entry.bytes)
    return entry
  }))
  const manifestBytes = Buffer.byteLength(body)
  const sum = entries => entries.reduce((bytes, entry) => bytes + entry.bytes, 0)
  const light = checks.filter(entry => entry.variant === 'light' && entry.type !== 'license')
  const high = checks.filter(entry => entry.type !== 'license')
  return {
    manifestBytes, instaladoBytes: manifestBytes + sum(checks), artifactReferenciadosBytes: appBytes, novosBinariosNoArtifact: 0,
    siteLeveBytes: manifestBytes + appBytes + sum(light), siteAltoBytes: manifestBytes + appBytes + sum(high),
    revisao: manifest.revision,
  }
}

try {
  const scenarios = process.argv.slice(2)
  const run = name => !scenarios.length || scenarios.includes(name)
  const photos = run('capturas')
  if (photos || run('medir')) {
    const saved = await readFile(`${output}/medidas.json`, 'utf8').catch(error => {
      if (error.code !== 'ENOENT') throw error
      return '{}'
    })
    const metrics = {
      ambiente: { chromium: browser.version(), anotacao: 'SwiftShader, WebGL por software. FPS não representa aparelho físico.',
        metodo: 'Canvas da Campanha em home. Cinco quadros de aquecimento e amostra com requestAnimationFrame, gl.finish e readPixels de um pixel. O modo auto-reduzido e todos os passes do three.js são registrados por quadro.' },
      peso: await packageSizes(), perfis: JSON.parse(saved).perfis || {},
    }
    for (const [name, profile] of Object.entries(profiles)) {
      if (process.env.SHOT_PROFILE && process.env.SHOT_PROFILE !== name) continue
      metrics.perfis[name] = { ...metrics.perfis[name], ...await franceViews(name, profile, photos) }
      console.log(photos ? 'capturas' : 'medição', name, metrics.perfis[name].praca.fps)
      await write(`${output}/medidas.json`, metrics)
    }
  }
  const verification = {
    escritorio: () => routes('de', profiles.desktop), celular: () => routes('fr', profiles.celular), fallback, semWebGL: noWebGL,
    missoes: missions,
  }
  const selected = Object.entries(verification).filter(([name]) => run('visitas') || scenarios.includes(name))
  if (selected.length) {
    const saved = await readFile(`${checks}/travessias.json`, 'utf8').catch(error => {
      if (error.code !== 'ENOENT') throw error
      return '{}'
    })
    const report = { ...JSON.parse(saved), chromium: browser.version() }
    for (const [name, verify] of selected) {
      report[name] = await verify()
      await write(`${checks}/travessias.json`, report)
    }
  }
  if (run('artifact')) await write(`${checks}/artifact.json`, await offline())
} finally { await browser.close() }
