// Evidência da #134 no app. Requer Vite local, npm run build e Chromium do Playwright.
import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'

const require = createRequire((process.env.PLAYWRIGHT_ROOT || '/usr/lib/node_modules/playwright') + '/package.json')
const { chromium } = require('playwright')
const origin = process.env.SHOT_ORIGIN || 'http://127.0.0.1:5173'
const out = 'docs/evidencias/issue-122/motor'
const reportFile = process.env.SHOT_REPORT || 'docs/evidencias/issue-134/medidas.json'
process.env.PW_TEST_SCREENSHOT_NO_FONTS_READY ||= '1'
const launch = () => chromium.launch({
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-features=CDPScreenshotNewSurface'],
})
const only = process.env.SHOTS?.split(',')
const reports = { chromium: '', desktop: null, celular: null, fallback: null, artifact: null }
if (only) {
  const previous = await readFile(reportFile, 'utf8').catch(error => {
    if (error.code !== 'ENOENT') throw error
    return '{}'
  })
  Object.assign(reports, JSON.parse(previous))
}
const world = 'canvas[aria-label^="Mundo conectado"]'
const altstadt = 'de-altstadt', road = 'de-landstrasse'
const timeout = 85_000

await mkdir(out, { recursive: true })
await mkdir('docs/evidencias/issue-134', { recursive: true })

function watchErrors(page) {
  const errors = []
  page.on('pageerror', error => errors.push(String(error)))
  return errors
}

async function openCampaign(page, url = origin) {
  await page.goto(url, { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Campanha', exact: true }).click()
  await page.getByRole('group', { name: 'Vista da cidade' }).waitFor({ timeout })
}

async function enable(page) {
  await page.getByRole('button', { name: 'Mundo (beta)', exact: true }).click()
}

async function scrollToWorld(page) {
  await page.locator(world).evaluate(canvas => {
    const top = canvas.closest('section').getBoundingClientRect().top
    const header = document.querySelector('header').getBoundingClientRect().height
    window.scrollTo(0, window.scrollY + top - header - 10)
  })
}

async function point(page) {
  return page.locator(world).evaluate(canvas => canvas.__worldConnected.point())
}

async function waitRegion(page, id, after = 0) {
  await page.waitForFunction(({ selector, id, after }) => {
    const debug = document.querySelector(selector)?.__worldConnected
    return debug?.drawnVisit() > after && debug.region()?.id === id
  }, { selector: world, id, after }, { timeout })
}

async function waitMoved(page, from, meters) {
  await page.waitForFunction(({ selector, from, meters }) => {
    const p = document.querySelector(selector).__worldConnected.point()
    return Math.hypot(p.x - from.x, p.z - from.z) > meters
  }, { selector: world, from, meters }, { timeout })
}

async function waitStopped(page) {
  await page.waitForFunction(selector => document.querySelector(selector).__worldConnected.path().length === 0, world, { timeout })
}

async function snapshot(page) {
  return page.locator(world).evaluate(canvas => {
    const d = canvas.__worldConnected
    return {
      visit: d.drawnVisit(), region: d.region().id, position: d.point(), quality: d.quality(),
      geometries: d.info.memory.geometries, textures: d.info.memory.textures,
      drawCalls: d.info.render.calls, triangles: d.info.render.triangles,
      canvas: { width: canvas.clientWidth, height: canvas.clientHeight, dpr: canvas.width / canvas.clientWidth },
    }
  })
}

async function project(page, x, z, y = 0) {
  return page.locator(world).evaluate((canvas, { x, y, z }) => {
    const camera = canvas.__worldConnected.camera
    const screen = camera.position.clone().set(x, y, z).project(camera)
    const area = canvas.getBoundingClientRect()
    const sx = area.x + (screen.x + 1) * area.width / 2
    const sy = area.y + (1 - screen.y) * area.height / 2
    const usable = screen.z > -1 && screen.z < 1 && document.elementFromPoint(sx, sy) === canvas
    return { x: sx, y: sy, usable }
  }, { x, y, z })
}

async function tapGround(page, mobile, x, z) {
  const screen = await project(page, x, z)
  assert(screen.usable, `Ponto fora da área visível: ${JSON.stringify({ x, z, screen })}`)
  if (mobile) await page.touchscreen.tap(screen.x, screen.y)
  else await page.mouse.click(screen.x, screen.y)
}

async function shoot(page, file) {
  await page.screenshot({ path: `${out}/${file}.jpg`, type: 'jpeg', quality: 84 })
}

async function evidence(browser, mobile) {
  const name = mobile ? 'celular' : 'desktop'
  const viewport = mobile ? { width: 390, height: 760 } : { width: 1280, height: 720 }
  const context = await browser.newContext({ viewport, hasTouch: mobile, isMobile: mobile, deviceScaleFactor: 1 })
  try {
    await context.addInitScript(() => { if (location.protocol.startsWith('http')) localStorage.setItem('idiomas.campanha.vista', '2d') })
    const page = await context.newPage(), errors = watchErrors(page)
    const assets = []
    page.on('request', req => { if (new URL(req.url()).pathname.startsWith('/world/')) assets.push(new URL(req.url()).pathname) })
    await openCampaign(page)
    assert.equal(await page.getByRole('button', { name: '2.5D', exact: true }).getAttribute('aria-pressed'), 'true')
    assert.deepEqual(assets, [])
    await enable(page)
    await page.locator(world).waitFor({ timeout })
    await scrollToWorld(page)
    await waitRegion(page, altstadt)
    const gl = await page.locator(world).evaluate(canvas => {
      const context = canvas.getContext('webgl2')
      const info = context.getExtension('WEBGL_debug_renderer_info')
      return info ? context.getParameter(info.UNMASKED_RENDERER_WEBGL) : context.getParameter(context.RENDERER)
    })
    const first = await snapshot(page)
    const before = await point(page)

    // Clique/toque enviado ao canvas da Campanha, usando a projeção da câmera em execução.
    await tapGround(page, mobile, -2.6, 3.8)
    await waitMoved(page, before, 0.6)
    await shoot(page, `${name}-andando`)
    await waitStopped(page)
    const afterTap = await point(page)
    assert(Math.hypot(afterTap.x - before.x, afterTap.z - before.z) > 1)
    console.log(name, 'clique/toque', afterTap)

    if (mobile) {
      const cdp = await context.newCDPSession(page)
      const rect = await page.getByLabel('Controle de movimento').boundingBox()
      const p = { x: rect.x + rect.width / 2 - 25, y: rect.y + rect.height / 2 }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [p] })
      await waitMoved(page, afterTap, 0.65)
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    } else {
      await page.keyboard.down('ArrowUp')
      await waitMoved(page, afterTap, 0.65)
      await page.keyboard.up('ArrowUp')
      const camera = () => page.locator(world).evaluate(canvas => canvas.__worldConnected.camera.position.toArray())
      const initialCamera = await camera()
      await page.keyboard.press('q')
      await page.waitForFunction(({ selector, initial }) => {
        const p = document.querySelector(selector).__worldConnected.camera.position
        return Math.hypot(p.x - initial[0], p.z - initial[2]) > 0.8
      }, { selector: world, initial: initialCamera }, { timeout })
      await page.keyboard.press('e')
    }

    const door = page.getByRole('button', { name: 'Estrada', exact: true })
    await door.click()
    try {
      await page.waitForFunction(selector => document.querySelector(selector).__worldConnected.point().x < -19.5, world, { timeout })
    } catch (error) {
      console.log('Travessia interrompida', await snapshot(page), await page.locator(world).evaluate(canvas => canvas.__worldConnected.path()))
      throw error
    }
    await shoot(page, `${name}-portal`)
    await waitRegion(page, road, first.visit)
    const measurements = [await snapshot(page)]
    assert(Math.abs(measurements[0].position.x - 6.5) < 0.1)
    await shoot(page, `${name}-chegada`)
    console.log(name, 'chegou à estrada')

    // Dez travessias no desktop, duas no celular. Compara contadores por região na chegada.
    const rounds = mobile ? 1 : 5
    for (let i = 0; i < rounds; i++) {
      await page.getByRole('button', { name: 'Voltar à Altstadt', exact: true }).click()
      await waitRegion(page, altstadt, measurements.at(-1).visit)
      measurements.push(await snapshot(page))
      console.log(name, 'volta', i + 1, measurements.at(-1).geometries, measurements.at(-1).textures)
      assert(Math.abs(measurements.at(-1).position.x + 20.5) < 0.1)
      if (i + 1 < rounds) {
        await door.click()
        await waitRegion(page, road, measurements.at(-1).visit)
        measurements.push(await snapshot(page))
      }
    }
    for (const id of [altstadt, road]) {
      const visits = measurements.filter(m => m.region === id)
      const counts = visits.map(m => [m.geometries, m.textures])
      assert(counts.every(([g, t]) => g === counts[0][0] && t === counts[0][1]), JSON.stringify(visits))
    }

    await page.getByText('Lista de prédios e desafios', { exact: true }).click()
    await page.getByRole('listitem').filter({ hasText: 'Arquivo · Cards em dia' }).getByRole('button', { name: 'Ir', exact: true }).click()
    assert.equal(await page.getByRole('button', { name: 'Cards', exact: true }).getAttribute('aria-current'), 'true')
    assert.deepEqual(errors, [])
    return {
      viewport, renderer: gl, first, fromTap: before, afterTap, measurements, errors,
      kitUrls: [...new Set(assets)].sort(),
      finalStudyView: 'Cards',
    }
  } finally { if (browser.isConnected()) await context.close() }
}

async function fallback(browser) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } })
  try {
    await context.addInitScript(() => {
      const getContext = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (name, options) {
        if (window.blockWorldGL && name.startsWith('webgl')) return null
        return getContext.call(this, name, options)
      }
      if (location.protocol.startsWith('http')) localStorage.setItem('idiomas.campanha.vista', '2d')
    })
    const page = await context.newPage(), errors = watchErrors(page)
    await openCampaign(page)
    await page.addStyleTag({ content: 'canvas { width: 420px !important; height: 300px !important; }' })
    await page.getByRole('button', { name: '3D', exact: true }).click()
    const legacy = page.locator('canvas[aria-label*="cidade em 3D"]')
    await legacy.waitFor({ timeout })
    await legacy.scrollIntoViewIfNeeded()
    await page.waitForFunction(() => document.querySelector('canvas[aria-label*="cidade em 3D"]')?.__w3d?.info.render.calls > 0, {}, { timeout })
    await page.getByRole('button', { name: '2.5D', exact: true }).click()

    await page.evaluate(() => { window.blockWorldGL = true })
    await enable(page)
    await page.getByText('O Mundo (beta) não abriu neste aparelho. Mostrando a vista disponível.', { exact: true }).waitFor({ timeout })
    await page.getByText(/Este aparelho não abriu o 3D/).waitFor({ timeout })
    assert.equal(await page.getByRole('button', { name: '2.5D', exact: true }).getAttribute('aria-pressed'), 'true')
    assert.equal(await page.evaluate(() => localStorage.getItem('l-de/game/world-view')), 'beta')

    await page.evaluate(() => { window.blockWorldGL = false })
    await enable(page)
    await page.locator(world).waitFor({ timeout })
    await scrollToWorld(page)
    await waitRegion(page, altstadt)
    console.log('fallback: nova tentativa abriu a Altstadt')
    const lang = page.getByRole('button', { name: 'Idioma aberto: Alemão. Trocar', exact: true })
    await lang.click()
    // SwiftShader pode atrasar a animação do seletor. Dispara o clique no controle real assim que ele entra no DOM.
    await page.getByRole('button', { name: /English.*Inglês/ }).evaluate(button => button.click())
    await page.waitForFunction(() => document.querySelector('main')?.lang === 'en' &&
      document.querySelector('button[aria-pressed="true"]')?.textContent, {}, { timeout })
    await page.getByRole('group', { name: 'Vista da cidade' }).getByRole('button', { name: '2.5D', exact: true }).waitFor({ timeout })
    assert.equal(await page.getByRole('button', { name: '2.5D', exact: true }).getAttribute('aria-pressed'), 'true')
    assert.equal(await page.evaluate(() => localStorage.getItem('l-en/game/world-view')), null)
    assert.equal(await page.evaluate(() => localStorage.getItem('l-de/game/world-view')), 'beta')
    await page.evaluate(() => {
      window.blockWorldGL = true
      const setItem = Storage.prototype.setItem
      Storage.prototype.setItem = function (key, value) {
        if (key === 'l-en/game/world-view') throw new DOMException('Bloqueado para o ensaio', 'SecurityError')
        return setItem.call(this, key, value)
      }
    })
    await enable(page)
    await page.getByText(/ainda não tem uma região para este idioma/).waitFor({ timeout })
    await page.getByRole('button', { name: 'Hoje', exact: true }).click()
    await page.getByRole('group', { name: 'Vista da cidade' }).waitFor({ state: 'detached', timeout })
    await page.getByRole('button', { name: 'Campanha', exact: true }).click()
    await page.getByText(/ainda não tem uma região para este idioma/).waitFor({ timeout })
    assert.equal(await page.evaluate(() => localStorage.getItem('l-en/game/world-view')), null)
    assert.deepEqual(errors, [])
    return { legacy3d: true, legacy25d: true, betaFallbackUnderFailure: true, retry: true, preferenceByLanguage: true, storageBlocked: true }
  } finally { if (browser.isConnected()) await context.close() }
}

async function artifact(browser) {
  const fragment = await readFile('dist/artifact.html', 'utf8')
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } })
  try {
    const blocked = []
    const url = `${origin}/__offline-artifact-134`
    await context.addInitScript(() => { if (location.protocol.startsWith('http')) localStorage.setItem('idiomas.campanha.vista', '2d') })
    await context.route('**/*', route => {
      if (route.request().url() === url) return route.fulfill({
        contentType: 'text/html; charset=utf-8',
        body: '<!DOCTYPE html><html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' + fragment + '</html>',
      })
      blocked.push(new URL(route.request().url()).pathname)
      return route.abort()
    })
    const page = await context.newPage(), errors = watchErrors(page)
    await openCampaign(page, url)
    await page.addStyleTag({ content: 'canvas { width: 420px !important; height: 300px !important; }' })
    await enable(page)
    await page.locator(world).waitFor({ timeout })
    await page.getByRole('button', { name: 'Estrada', exact: true }).waitFor({ timeout })
    await scrollToWorld(page)
    await page.locator(world).scrollIntoViewIfNeeded()
    await page.waitForFunction(selector => document.querySelector(selector).width === 420, world, { timeout })
    await page.getByRole('button', { name: 'Estrada', exact: true }).click({ timeout })
    await page.locator(world).scrollIntoViewIfNeeded()
    await page.getByRole('heading', { name: 'Landstraße', exact: true }).waitFor({ timeout })
    await page.getByRole('button', { name: 'Voltar à Altstadt', exact: true }).click()
    await page.getByRole('button', { name: 'Estrada', exact: true }).waitFor({ timeout })
    await page.getByRole('heading', { name: 'Altstadt am Markt', exact: true }).waitFor({ timeout })
    assert.deepEqual(blocked.filter(url => url.startsWith('/world/')), [])
    assert.deepEqual(errors, [])
    return { bytes: Buffer.byteLength(fragment), offlineRoundTrip: true, externalWorldRequests: 0 }
  } finally { if (browser.isConnected()) await context.close() }
}

const scenarios = {
  fallback,
  artifact,
  desktop: browser => evidence(browser, false),
  celular: browser => evidence(browser, true),
}
for (const [name, run] of Object.entries(scenarios)) {
  if (only && !only.includes(name)) continue
  console.log('Iniciando', name)
  const browser = await launch()
  try {
    reports.chromium = browser.version()
    reports[name] = await run(browser)
    await writeFile(reportFile, JSON.stringify(reports, null, 2) + '\n')
    console.log('Concluído', name)
  } catch (error) {
    process.exitCode = 1
    console.error(name, error)
  } finally {
    if (browser.isConnected()) await browser.close()
  }
}
