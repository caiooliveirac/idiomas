// Jornada real W22 #327 (Vite, Chromium com WebGL por software).
// NODE_PATH=/usr/lib/node_modules/playwright/node_modules CHROMIUM_PATH=…/chrome \
//   node scripts/world/apotheke-e2e.mjs http://127.0.0.1:5167 docs/evidencias/issue-327
import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { join } from 'node:path'

const require = createRequire(import.meta.url)
const { chromium } = require('playwright-core')
const [origin = 'http://127.0.0.1:5167', output = 'docs/evidencias/issue-327'] = process.argv.slice(2)
const key = 'l-de/game/world-location'
const canvas = 'canvas[aria-label^="Mundo conectado"]'
const roomId = 'de-altstadt/apotheke', streetId = 'de-altstadt'
const timeout = 60_000
const closeEnough = (a, b, epsilon = 0.001) => Math.hypot(a.x - b.x, a.z - b.z) <= epsilon
const profiles = {
  desktop: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, reducedMotion: 'no-preference' },
  celular: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'reduce' },
}
await mkdir(output, { recursive: true })
process.env.PW_TEST_SCREENSHOT_NO_FONTS_READY ||= '1'

async function play(browser, name, profile) {
  const context = await browser.newContext(profile)
  const page = await context.newPage()
  page.setDefaultTimeout(timeout)
  const errors = [], requests = [], foreignAccess = []
  const isMobile = !!profile.hasTouch
  const button = name => page.getByRole('button', { name, exact: true })
  const prompt = target => page.locator(`.connected-world-prompt[data-target="${target}"]`)
  async function photo(suffix) {
    await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 250)))
    await page.screenshot({ path: join(output, `${name}-${suffix}.jpg`), quality: 84, scale: 'css' })
  }
  const snapshot = () => page.locator(canvas).evaluate(c => {
    const d = c.__worldConnected
    return { regionId: d.region().id, point: d.point(), yaw: d.yaw(), visit: d.drawnVisit(),
      saved: d.checkpoint(), geometries: d.info.memory.geometries, textures: d.info.memory.textures, quality: d.quality() }
  })
  const waitRegion = (id, after = 0) => page.waitForFunction(({ canvas, id, after }) => {
    const d = document.querySelector(canvas)?.__worldConnected
    return d?.region()?.id === id && d.drawnVisit() > after
  }, { canvas, id, after })
  const waitPath = () => page.waitForFunction(canvas => document.querySelector(canvas)?.__worldConnected?.path().length === 0, canvas)
  const stored = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), key)
  const action = locator => isMobile ? locator.tap() : locator.click()
  async function tapGround(point) {
    const px = await page.locator(canvas).evaluate((c, p) => {
      const camera = c.__worldConnected.camera, rect = c.getBoundingClientRect()
      const hit = camera.position.clone().set(p.x, p.y || 0.02, p.z).project(camera)
      return { x: rect.x + (hit.x + 1) * rect.width / 2, y: rect.y + (1 - hit.y) * rect.height / 2,
        visible: Math.abs(hit.x) < 1 && Math.abs(hit.y) < 1 }
    }, point)
    assert(px.visible, `Ponto fora da câmera: ${JSON.stringify({ point, px })}`)
    if (isMobile) await page.touchscreen.tap(px.x, px.y)
    else await page.mouse.click(px.x, px.y)
  }
  async function walkTo(point) {
    await tapGround(point)
    await page.waitForFunction(({ canvas, point }) => {
      const d = document.querySelector(canvas)?.__worldConnected, p = d?.point()
      return p && Math.hypot(p.x - point.x, p.z - point.z) < 0.35 && !d.path().length
    }, { canvas, point })
  }
  async function measure() {
    return page.locator(canvas).evaluate(async c => {
      const d = c.__worldConnected, samples = []
      let calls = 0, triangles = 0, last = performance.now(), start = last
      await new Promise(resolve => {
        const frame = now => {
          samples.push(now - last); last = now
          calls = Math.max(calls, d.info.render.calls); triangles = Math.max(triangles, d.info.render.triangles)
          if (now - start >= 3000) resolve()
          else requestAnimationFrame(frame)
        }
        requestAnimationFrame(frame)
      })
      samples.shift()
      const ordered = samples.slice().sort((a, b) => a - b)
      return { metodo: 'intervalos requestAnimationFrame, cena real parada, SwiftShader por software',
        durationMs: last - start, frames: samples.length,
        fps: samples.length * 1000 / samples.reduce((sum, n) => sum + n, 0),
        p50Ms: ordered[Math.floor(ordered.length * .5)], p95Ms: ordered[Math.floor(ordered.length * .95)],
        callsMax: calls, trianglesMax: triangles, geometries: d.info.memory.geometries,
        textures: d.info.memory.textures, quality: d.quality(), dpr: c.width / c.clientWidth }
    })
  }
  async function checkForeignStorage() {
    const access = await page.evaluate(() => window.worldStorage.filter(([, k]) => /(?:^|\/)l-fr\//.test(k)))
    foreignAccess.push(...access)
    assert.deepEqual(access, [])
  }
  const checkNoStudyChanges = async baseline => {
    const after = await page.evaluate(() => Object.entries(localStorage).filter(([k]) => /l-(?:de|fr)\/(?:cards|events)\//.test(k)).sort())
    assert.deepEqual(after, baseline)
  }

  // O único dado preparado é a preferência de vista e o nível do caderno.
  await context.addInitScript(() => {
    if (!localStorage.getItem('id:local/global')) localStorage.setItem('id:local/global', JSON.stringify({
      current: 'de', langs: { de: { status: 'focus', level: 'A2' }, en: { status: 'later', level: 'B2' } },
    }))
    if (!localStorage.getItem('l-de/game/world-view')) localStorage.setItem('l-de/game/world-view', 'beta')
    window.worldStorage = []
    for (const method of ['getItem', 'setItem', 'removeItem']) {
      const original = Storage.prototype[method]
      Storage.prototype[method] = function (k, ...args) { window.worldStorage.push([method, k]); return original.call(this, k, ...args) }
    }
  })
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', message => {
    if (message.type() === 'error' && /WebGL|THREE/.test(message.text())) errors.push(message.text())
  })
  page.on('request', request => requests.push(new URL(request.url()).pathname))
  // Sem chamadas externas. Atrasamos apenas o GLB local da farmacêutica até a
  // captura do estado de carregamento; nunca adulteramos a cena nem as posições.
  await page.route(url => url.origin !== new URL(origin).origin, route => route.abort())
  let releaseKit, delayWoman = false
  const kitGate = new Promise(resolve => { releaseKit = resolve })
  await page.route('**/world/kit/woman.glb', async route => { if (delayWoman) await kitGate; await route.continue() })
  try {
    await page.goto(origin + '/#jogar', { waitUntil: 'domcontentloaded' })
    await waitRegion(streetId)
    // Sommer também usa woman na praça desde #359; atrasar apenas a preparação da sala.
    delayWoman = true
    assert.equal(await page.locator('section.connected-game').count(), 1)
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
    if (await button('Leve').getAttribute('aria-pressed') === 'false') await action(button('Leve'))
    const baseline = await page.evaluate(() => Object.entries(localStorage).filter(([k]) => /l-(?:de|fr)\/(?:cards|events)\//.test(k)).sort())
    const door = await page.locator(canvas).evaluate(c => {
      const region = c.__worldConnected.region(), e = region.exits.find(exit => exit.toRegion === 'de-altstadt/apotheke')
      return { sign: e.sign, at: e.at, back: region.spawns['return-apotheke'], yaw: region.lots.find(l => l.id === e.lotId).bounds.yaw, radius: e.radius }
    })
    console.log(name, 'praça', door)
    await action(button(`Ir à ${door.sign}`))
    await prompt('door-apotheke').getByRole('button', { name: 'Entrar', exact: true }).waitFor()
    await waitPath()
    await photo('01-porta')
    const before = await snapshot()
    assert(closeEnough(before.point, door.at))
    const start = Date.now()
    if (isMobile) await prompt('door-apotheke').getByRole('button', { name: 'Entrar', exact: true }).tap()
    else await page.keyboard.press('f')
    await page.locator('.connected-transition[data-phase="loading"]').getByText('Carregando…', { exact: true }).waitFor()
    await page.waitForFunction(() => Number(getComputedStyle(document.querySelector('.connected-transition')).opacity) >= 0.99)
    await photo('02-transicao')
    releaseKit()
    await waitRegion(roomId, before.visit)
    const entered = await snapshot()
    const transitionMs = Date.now() - start
    assert.equal(entered.saved.returns.at(-1).kind, 'door')
    assert(closeEnough(entered.saved.returns.at(-1).point, door.back))
    assert.equal((await stored()).regionId, roomId)
    await page.waitForFunction(() => Number(getComputedStyle(document.querySelector('.connected-transition')).opacity) <= 0.01)
    await photo('03-chegada')
    await page.waitForFunction(canvas => document.activeElement === document.querySelector(canvas), canvas)
    await page.locator('.connected-arrival').waitFor({ state: 'hidden' })
    await photo('04-interior')
    const interiorPerf = await measure()
    console.log(name, 'interior', entered)
    // Aproximação a pé pelo chão; não há API de teleport no ensaio.
    await walkTo({ x: 1.65, z: 0.55 })
    await prompt('frau-vogel').getByRole('button', { name: 'Falar', exact: true }).waitFor()
    await action(prompt('frau-vogel').getByRole('button', { name: 'Falar', exact: true }))
    const conversation = page.getByRole('dialog', { name: 'Atendimento na Apotheke' })
    await conversation.getByText('Guten Tag! Was kann ich für Sie tun?', { exact: true }).waitFor()
    await conversation.getByText('Bom dia! O que posso fazer por você?', { exact: true }).waitFor()
    await action(conversation.getByRole('button', { name: /Eine Packung Taschentücher/ }))
    await conversation.getByText('Gerne. Hier, bitte!', { exact: true }).waitFor()
    await photo('05-atendimento')
    await action(conversation.getByRole('button', { name: 'Fechar (Esc)' }))
    // Desloca-se até a placa de horários e abre a segunda atividade.
    await walkTo({ x: 2.25, z: 2.6 })
    await prompt('oeffnungszeiten').getByRole('button', { name: 'Ler placa', exact: true }).waitFor()
    await action(prompt('oeffnungszeiten').getByRole('button', { name: 'Ler placa', exact: true }))
    const hours = page.getByRole('dialog', { name: 'Horários e plantão' })
    await hours.getByText('Notdienst: siehe Aushang', { exact: true }).waitFor()
    await photo('06-horarios')
    await action(hours.getByRole('button', { name: 'Fechar (Esc)' }))
    await checkNoStudyChanges(baseline)
    await photo('07-interior-antes-reload')
    const interiorBeforeReload = await snapshot()
    await checkForeignStorage()
    await page.reload({ waitUntil: 'domcontentloaded' })
    await waitRegion(roomId)
    const interiorAfterReload = await snapshot()
    assert(closeEnough(interiorAfterReload.point, interiorBeforeReload.point, 0.001))
    assert.deepEqual(interiorAfterReload.saved.returns, interiorBeforeReload.saved.returns)
    await page.locator('.connected-arrival').waitFor({ state: 'hidden' })
    await photo('08-interior-depois-reload')
    await action(button('Ir à saída'))
    await prompt('street').getByRole('button', { name: 'Sair', exact: true }).waitFor()
    await waitPath()
    const leave = await snapshot()
    const exitStart = Date.now()
    if (isMobile) await prompt('street').getByRole('button', { name: 'Sair', exact: true }).tap()
    else await page.keyboard.press('f')
    await waitRegion(streetId, leave.visit)
    const exitMs = Date.now() - exitStart
    const exited = await snapshot()
    assert(closeEnough(exited.point, door.back), JSON.stringify({ exited, door }))
    assert(Math.abs(Math.sin((exited.yaw - door.yaw) / 2)) < 1e-6)
    assert(Math.hypot(exited.point.x - door.at.x, exited.point.z - door.at.z) > door.radius + 0.35)
    assert.deepEqual(exited.saved.returns, [])
    await page.locator('.connected-arrival').waitFor({ state: 'hidden' })
    assert.equal((await snapshot()).regionId, streetId)
    await photo('09-saida-na-calcada')
    // Outro ponto da praça, não o spawn original nem o retorno da porta.
    const dismiss = button('Dispensar aviso de desempenho')
    if (await dismiss.isVisible()) await action(dismiss)
    const away = { x: door.back.x + 1.5 * Math.cos(door.yaw) + 1.8 * Math.sin(door.yaw),
      z: door.back.z + 1.8 * Math.cos(door.yaw) - 1.5 * Math.sin(door.yaw) }
    await tapGround(away)
    await page.waitForFunction(({ canvas, origin }) => {
      const d = document.querySelector(canvas)?.__worldConnected, p = d?.point()
      return p && Math.hypot(p.x - origin.x, p.z - origin.z) > .6 && !d.path().length
    }, { canvas, origin: door.back })
    const outdoorBeforeReload = await snapshot()
    await photo('10-praca-antes-reload')
    await checkForeignStorage()
    await page.reload({ waitUntil: 'domcontentloaded' })
    await waitRegion(streetId)
    const outdoorAfterReload = await snapshot()
    assert(closeEnough(outdoorAfterReload.point, outdoorBeforeReload.point, 0.001))
    await page.locator('.connected-arrival').waitFor({ state: 'hidden' })
    await photo('11-praca-depois-reload')
    console.log(name, 'reloads e saída confirmados')

    // Visita estrangeira com o mesmo caderno, inclusive reload e retorno.
    await action(button('Mapa-múndi'))
    const atlas = page.getByRole('dialog', { name: 'Mapa-múndi' })
    await action(atlas.getByRole('list', { name: 'Regiões' }).getByRole('button', { name: 'França', exact: true }))
    await action(atlas.getByRole('button', { name: 'Viajar', exact: true }))
    await waitRegion('fr-saint-claire', outdoorAfterReload.visit)
    await button('Voltar ao meu caderno').waitFor()
    const visited = await snapshot()
    assert.equal(visited.saved.returns[0].kind, 'visit')
    await checkForeignStorage()
    await page.reload({ waitUntil: 'domcontentloaded' })
    await waitRegion('fr-saint-claire')
    const visitReload = await snapshot()
    assert(closeEnough(visitReload.point, visited.point))
    await photo('12-visita-depois-reload')
    await action(button('Voltar ao meu caderno'))
    await waitRegion(streetId, visitReload.visit)
    const returned = await snapshot()
    assert(closeEnough(returned.point, outdoorBeforeReload.point))
    assert.equal(await page.evaluate(() => Object.keys(localStorage).includes('l-fr/game/world-location')), false)
    await checkNoStudyChanges(baseline)
    await checkForeignStorage()
    // Segunda travessia sem atraso artificial: amostra de latência com kit já em cache.
    await action(button(`Ir à ${door.sign}`))
    await prompt('door-apotheke').getByRole('button', { name: 'Entrar', exact: true }).waitFor()
    await waitPath()
    const warmStart = Date.now()
    await action(prompt('door-apotheke').getByRole('button', { name: 'Entrar', exact: true }))
    await waitRegion(roomId, returned.visit)
    const warmEntryMs = Date.now() - warmStart
    const warm = await snapshot()
    await action(button('Ir à saída'))
    await prompt('street').getByRole('button', { name: 'Sair', exact: true }).waitFor()
    await waitPath()
    await action(prompt('street').getByRole('button', { name: 'Sair', exact: true }))
    await waitRegion(streetId, warm.visit)
    assert(closeEnough((await snapshot()).point, door.back))
    await checkNoStudyChanges(baseline)
    await checkForeignStorage()
    assert.deepEqual(errors, [])
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
    return { profile, renderer: await page.locator(canvas).evaluate(c => {
      const gl = c.getContext('webgl2'), ext = gl.getExtension('WEBGL_debug_renderer_info')
      return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)
    }), door, entered, interiorPerf, interiorBeforeReload, interiorAfterReload, exited, outdoorBeforeReload, outdoorAfterReload,
      visited, visitReload, returned, transitionMsComAtrasoControlado: transitionMs, exitMs, warmEntryMs, foreignAccess, errors,
      assets: [...new Set(requests.filter(p => p.startsWith('/world/kit/')))] }
  } catch (error) {
    console.error(name, 'falhou', error, await snapshot().catch(() => null))
    await page.screenshot({ path: join(output, `${name}-falha.jpg`), quality: 80, timeout: 10_000 }).catch(() => {})
    throw error
  } finally {
    releaseKit()
    if (browser.isConnected()) await context.close()
  }
}

const file = join(output, 'jornada.json')
const results = process.env.PROFILE ? JSON.parse(await readFile(file, 'utf8').catch(() => '{"profiles":{}}')) : { profiles: {} }
for (const [name, profile] of Object.entries(profiles)) {
  if (process.env.PROFILE && process.env.PROFILE !== name) continue
  // Processo separado por perfil: SwiftShader consome CPU/RAM no servidor compartilhado.
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH,
    args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-dev-shm-usage'] })
  try {
    results.chromium = browser.version()
    results.profiles[name] = await play(browser, name, profile)
    await writeFile(file, JSON.stringify(results, null, 2) + '\n')
    console.log(name, 'passou: porta, diálogo, placa, dois reloads, saída, visita/reload/retorno, segunda travessia')
  } finally { if (browser.isConnected()) await browser.close() }
}
