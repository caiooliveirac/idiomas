// #401 / #317 — Prova real da jornada completa no Mundo (beta), antes/depois da
// Münsterplatz (main vs branch), dois finais (celular com toque + desktop) e
// medições simples de transição, FPS médio e memória JS nas duas regiões.
//
// Uso:
//   export NODE_PATH=/usr/lib/node_modules/playwright/node_modules
//   export CHROMIUM_PATH=/opt/pw-browsers/chromium-1255/chrome-linux64/chrome
//   BEFORE_URL=http://127.0.0.1:5402 node scripts/world/jornada-317.mjs http://127.0.0.1:5401 docs/evidencias/issue-401
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { createRequire } from 'node:module'

const { chromium } = createRequire(import.meta.url)('playwright-core')
const [origin = 'http://127.0.0.1:5401', out = 'docs/evidencias/issue-401'] = process.argv.slice(2)
const beforeOrigin = process.env.BEFORE_URL || ''
assert(/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(origin), 'usar app local')
if (beforeOrigin) assert(/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(beforeOrigin), 'BEFORE_URL local')

const CANVAS = 'canvas[aria-label^="Mundo conectado"]'
const RUN_KEY = 'rpg/quest-relogio-esquecido'
const POSTAL_KEY = 'rpg/quest-relogio-esquecido-postal'
const INV_KEY = 'rpg/inv'
const BONDS_KEY = 'rpg/bonds'
const LOC_KEY = 'l-de/game/world-location'
const DE = 'de-altstadt'
const FR = 'fr-saint-claire'
const WORKSHOP = `${DE}/werkstatt`
const READING = `${DE}/antiquariat-archiv`
const ARCHIVES = `${FR}/fr-archives`
const LIBRARY = `${FR}/fr-bibliotheque`
const BAKERY = `${FR}/fr-boulangerie`
const PLAZA_VIEW = { camera: [-10, 22, 28], target: [0, 4.5, -5] }
const TIMEOUT = Number(process.env.JOURNEY_TIMEOUT_MS || 150_000)
const DESKTOP_DPR = Number(process.env.JOURNEY_DESKTOP_DPR || 1)
const equalPoint = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) < 0.02

process.env.PW_TEST_SCREENSHOT_NO_FONTS_READY ||= '1'
await mkdir(out, { recursive: true })

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium-1255/chrome-linux64/chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--enable-precise-memory-info', '--no-sandbox'],
})

const summary = {
  ambiente: {
    chromium: browser.version(),
    renderer: 'Chromium WebGL/SwiftShader por software (sem GPU física)',
    viewportCelular: '390x844 (toque, DPR 1)',
    viewportDesktop: `1280x800 (mouse/teclado, DPR ${DESKTOP_DPR})`,
  },
  antesDepois: {},
  metricas: { celular: {}, desktop: {} },
  jornadas: {},
  capturas: [],
  erros: [],
}

async function openContext({ mobile, dateMs, levels, allowedOrigin, storageState }) {
  const context = await browser.newContext({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 },
    deviceScaleFactor: mobile ? 1 : DESKTOP_DPR,
    hasTouch: mobile,
    isMobile: mobile,
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
    ...(storageState ? { storageState } : {}),
  })
  await context.addInitScript(({ ms, levels }) => {
    const RealDate = Date
    class FixedDate extends RealDate {
      constructor(...args) { super(...(args.length ? args : [ms])) }
      static now() { return ms }
    }
    Object.setPrototypeOf(FixedDate, RealDate)
    window.Date = FixedDate
    if (!localStorage.getItem('id:local/global')) {
      localStorage.setItem('id:local/global', JSON.stringify({
        current: 'de',
        langs: { de: { status: 'focus', level: levels.de }, fr: { status: 'focus', level: levels.fr } },
      }))
    }
    localStorage.setItem('l-de/game/world-view', 'beta')
  }, { ms: dateMs, levels })
  await context.route('**/*', r => new URL(r.request().url()).origin === allowedOrigin ? r.continue() : r.abort())
  const page = await context.newPage()
  page.setDefaultTimeout(TIMEOUT)
  page.on('pageerror', e => { summary.erros.push(e.message); console.error('PAGE ERROR:', e.message) })
  return { context, page }
}

async function waitRegion(page, id, after = 0) {
  const t0 = Date.now()
  await page.waitForFunction(({ id, after, sel }) => {
    const d = document.querySelector(sel)?.__worldConnected
    return d?.region()?.id === id && d.drawnVisit() > after
  }, { id, after, sel: CANVAS }, { polling: 100 })
  await page.locator('.connected-transition[aria-hidden="true"]').waitFor({ state: 'attached' }).catch(() => {})
  return Date.now() - t0
}

const snap = page => page.locator(CANVAS).evaluate(c => {
  const d = c.__worldConnected
  return {
    region: d.region()?.id,
    point: d.point(),
    yaw: d.yaw ? d.yaw() : 0,
    visit: d.drawnVisit(),
    draws: d.info.render.calls,
    tris: d.info.render.triangles,
    quality: d.quality(),
  }
})

const doc = (page, key) => page.evaluate(k => JSON.parse(localStorage.getItem('id:local/' + k) || 'null'), key)
const loc = page => page.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null'), LOC_KEY)

async function hit(page, locator, mobile) {
  await locator.waitFor({ state: 'visible' })
  const until = Date.now() + TIMEOUT
  while (!await locator.isEnabled()) {
    if (Date.now() > until) throw Error('botão desabilitado')
    await page.waitForTimeout(100)
  }
  await locator.evaluate(el => el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' }))
  for (let i = 0; i < 15; i++) {
    const p = await locator.evaluate(el => {
      const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2
      return { x, y, ok: el.contains(document.elementFromPoint(x, y)) }
    })
    if (p.ok) {
      if (mobile) await page.touchscreen.tap(p.x, p.y)
      else await page.mouse.click(p.x, p.y)
      return
    }
    await page.waitForTimeout(300)
  }
  throw Error('elemento encoberto')
}

async function dismissSlow(page, mobile) {
  const b = page.getByRole('button', { name: 'Dispensar aviso de desempenho', exact: true })
  if (await b.isVisible().catch(() => false)) await hit(page, b, mobile)
}

async function shot(page, name) {
  const file = join(out, name + '.jpg')
  await page.screenshot({ path: file, quality: 84, scale: 'css', animations: 'disabled', timeout: 25_000 })
  summary.capturas.push(file)
  console.log('SHOT', name)
}

async function frameCamera(page, view) {
  await page.locator(CANVAS).evaluate((c, { camera, target, fov }) => {
    const cam = c.__worldConnected.camera
    const origLook = cam.__origLook || cam.lookAt
    cam.__origLook = origLook
    if (!cam.__origProj) cam.__origProj = cam.updateProjectionMatrix
    const lens = fov ?? (c.clientWidth < c.clientHeight ? 38 : 34)
    cam.updateProjectionMatrix = function () { this.fov = lens; return this.__origProj() }
    cam.updateProjectionMatrix()
    cam.lookAt = function () { this.position.set(...camera); return origLook.call(this, ...target) }
  }, view)
  await page.waitForFunction(({ sel, pos }) => {
    const p = document.querySelector(sel).__worldConnected.camera.position
    return Math.hypot(p.x - pos[0], p.y - pos[1], p.z - pos[2]) < 0.01
  }, { sel: CANVAS, pos: view.camera }, { polling: 80 })
  await page.waitForTimeout(250)
}

async function restoreCamera(page) {
  await page.locator(CANVAS).evaluate(c => {
    const cam = c.__worldConnected.camera
    if (cam.__origLook) cam.lookAt = cam.__origLook
    if (cam.__origProj) cam.updateProjectionMatrix = cam.__origProj
    delete cam.__origLook
    delete cam.__origProj
  })
}

async function measureRegion(page) {
  return page.locator(CANVAS).evaluate(async c => {
    const gl = c.getContext('webgl2'), d = c.__worldConnected
    const pixel = new Uint8Array(4)
    const tick = () => new Promise(res => requestAnimationFrame(() => {
      gl.finish()
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
      res(performance.now())
    }))
    for (let i = 0; i < 3; i++) await tick()
    const start = await tick()
    let last = start
    let frames = 0, maxDraws = 0, maxTris = 0
    while (frames < 10 || last - start < 2500) {
      last = await tick()
      frames++
      maxDraws = Math.max(maxDraws, d.info.render.calls)
      maxTris = Math.max(maxTris, d.info.render.triangles)
    }
    const mem = performance.memory
    return {
      regiao: d.region()?.id,
      qualidade: d.quality(),
      fpsMedio: Number((frames * 1000 / (last - start)).toFixed(2)),
      maxDraws,
      maxTriangulos: maxTris,
      jsHeapMB: mem ? Number((mem.usedJSHeapSize / 1048576).toFixed(1)) : null,
      jsHeapTotalMB: mem ? Number((mem.totalJSHeapSize / 1048576).toFixed(1)) : null,
      geometrias: d.info.memory.geometries,
      texturas: d.info.memory.textures,
    }
  })
}

// 1. Par antes/depois da praça (origin/main vs branch) no mesmo enquadramento norte.
async function capturePlazaPair(label, url, mobile) {
  const { context, page } = await openContext({
    mobile,
    dateMs: new Date(2026, 11, 5, 11, 0).getTime(),
    levels: { de: 'A1', fr: 'B1' },
    allowedOrigin: url,
  })
  await page.goto(url + '/', { waitUntil: 'domcontentloaded' })
  await waitRegion(page, DE)
  await dismissSlow(page, mobile)
  await frameCamera(page, PLAZA_VIEW)
  const info = await snap(page)
  const file = `00-${label}-praca-${mobile ? 'celular' : 'desktop'}`
  await shot(page, file)
  await context.close()
  return { arquivo: join(out, file + '.jpg'), draws: info.draws, triangulos: info.tris, qualidade: info.quality }
}

if (beforeOrigin) {
  summary.antesDepois.antesDesktop = await capturePlazaPair('antes-main', beforeOrigin, false)
  summary.antesDepois.antesCelular = await capturePlazaPair('antes-main', beforeOrigin, true)
}
summary.antesDepois.depoisDesktop = await capturePlazaPair('depois-branch', origin, false)
summary.antesDepois.depoisCelular = await capturePlazaPair('depois-branch', origin, true)

// Helpers da jornada jogada
const btn = (page, name) => page.getByRole('button', { name, exact: typeof name === 'string' })
const dlg = page => page.getByRole('dialog')
const prm = (page, id) => page.locator(`.connected-world-prompt[data-target="${id}"]`)

async function guideWalk(page, id, mobile) {
  await hit(page, btn(page, 'Pistas e Bolsa'), mobile)
  await hit(page, dlg(page).locator(`[data-walk="${id}"]`), mobile)
}
async function enterDoor(page, walkId, doorId, dest, mobile, label = 'Entrar') {
  const before = (await snap(page)).visit
  if (walkId) await guideWalk(page, walkId, mobile)
  await prm(page, doorId).waitFor()
  await hit(page, prm(page, doorId).getByRole('button', { name: label, exact: true }), mobile)
  return waitRegion(page, dest, before)
}
async function exitRoom(page, dest, mobile, doorId = 'street') {
  const before = (await snap(page)).visit
  await hit(page, btn(page, 'Ir à saída'), mobile)
  await prm(page, doorId).waitFor()
  await hit(page, prm(page, doorId).getByRole('button', { name: 'Sair', exact: true }), mobile)
  return waitRegion(page, dest, before)
}
async function solveWithHelp(page, actionName, mobile) {
  await hit(page, btn(page, actionName), mobile)
  await hit(page, btn(page, 'Ler com tradução e seguir'), mobile)
  await hit(page, btn(page, 'Continuar com tradução'), mobile)
}

// 2. JORNADA COMPLETA 1 — CELULAR (toque), 05/12/2026 11h, feira aberta, final VITRINE + 4 acréscimos + postal + ganchos
{
  const mobile = true
  const { context, page } = await openContext({
    mobile,
    dateMs: new Date(2026, 11, 5, 11, 0).getTime(),
    levels: { de: 'A1', fr: 'B1' },
    allowedOrigin: origin,
  })
  const transicoes = {}
  await page.goto(origin + '/', { waitUntil: 'domcontentloaded' })
  transicoes.bootFreiburgMs = await waitRegion(page, DE)
  await dismissSlow(page, mobile)
  summary.metricas.celular.freiburg = await measureRegion(page)
  await shot(page, '01-celular-rua-freiburg')

  // Canhoto na Haltestelle — verifica rubrica cênica e resposta viva (nunca "Feito.")
  await guideWalk(page, 're-canhoto-47', mobile)
  await dlg(page).waitFor({ state: 'visible' })
  const canhotoIntro = await dlg(page).innerText()
  assert(canhotoIntro.includes('papel amarelo'), 'rubrica cênica ausente antes do desafio do canhoto')
  await solveWithHelp(page, 'Pegar e ler o canhoto no banco', mobile)
  assert((await dlg(page).innerText()).includes('Uhrenwerkstatt Sommer'), 'resposta viva ausente após o canhoto')
  await hit(page, btn(page, 'Voltar ao mundo'), mobile)

  // Reconhecer a fachada da Uhrenwerkstatt Sommer e entrar
  const v0 = (await snap(page)).visit
  await guideWalk(page, 'door-werkstatt', mobile)
  await prm(page, 'door-werkstatt').waitFor()
  await dismissSlow(page, mobile)
  await shot(page, '02-celular-fachada-oficina')
  await hit(page, prm(page, 'door-werkstatt').getByRole('button', { name: 'Entrar', exact: true }), mobile)
  transicoes.entrarOficinaMs = await waitRegion(page, WORKSHOP, v0)
  await shot(page, '03-celular-interior-oficina')

  // Falar com Frau Sommer
  await guideWalk(page, 'frau-sommer', mobile)
  await dlg(page).waitFor({ state: 'visible' })
  await solveWithHelp(page, 'Perguntar sobre o relógio nº 47', mobile)
  await hit(page, btn(page, 'Voltar ao mundo'), mobile)

  // Acréscimo 1: objeto com história no interior — Caderno de bancada de Hanna (gravado no save!)
  await page.locator(CANVAS).evaluate(c => c.__worldConnected)
  // Caminha ao caderno clicando na cena ou usando o motor via alvo visível: vamos pela porta/props?
  // Vamos abrir o alvo hannas-lupe caminhando até ele pelo canvas real (projeta ponto da mesa)
  const hannaWalk = await page.evaluate(async () => {
    const c = document.querySelector('canvas[aria-label^="Mundo conectado"]')
    const d = c.__worldConnected
    const r = c.getBoundingClientRect()
    const v = d.camera.position.clone().set(3.1, 0.9, -2.9).project(d.camera)
    return { x: r.left + (v.x + 1) * r.width / 2, y: r.top + (1 - v.y) * r.height / 2 }
  })
  await page.touchscreen.tap(hannaWalk.x, hannaWalk.y)
  await dlg(page).waitFor({ state: 'visible' })
  assert((await dlg(page).innerText()).includes('14. Mai 1987'), 'caderno de Hanna não abriu')
  await hit(page, btn(page, 'Anotar esta lembrança de Hanna'), mobile)
  await shot(page, '04-celular-caderno-hanna')
  await hit(page, btn(page, 'Voltar ao mundo'), mobile)

  // Sair na calçada exata da Uhrenwerkstatt Sommer
  transicoes.sairOficinaMs = await exitRoom(page, DE, mobile)
  const saidaPt = (await snap(page)).point
  assert(equalPoint(saidaPt, { x: -28.5, z: -10.1 }), `saída fora da calçada: ${JSON.stringify(saidaPt)}`)
  await dismissSlow(page, mobile)
  await shot(page, '05-celular-saida-calcada')

  // Porta da feira aberta (Leseraum · Ausstellungsraum, sem duplicação!)
  transicoes.entrarLeseraumMs = await enterDoor(page, 'brandt-leseraum-porta', 'brandt-leseraum-porta', READING, mobile)
  const headingLeseraum = await page.locator('.connected-place h2').innerText()
  assert(!headingLeseraum.includes('Leseraum · Leseraum'), `título duplicado: ${headingLeseraum}`)
  await shot(page, '06-celular-leseraum-feira')

  // Ler Reparaturbuch 1987 e sair livremente
  await guideWalk(page, 'reparaturbuch-1987', mobile)
  await dlg(page).waitFor({ state: 'visible' })
  await solveWithHelp(page, 'Ler o registro nº 47', mobile)
  await hit(page, btn(page, 'Voltar ao mundo'), mobile)
  transicoes.sairLeseraumMs = await exitRoom(page, DE, mobile, 'saida-leseraum')

  // Painel de partidas com gancho linha 03 (Plaza Mayor · Demnächst) + embarque
  await guideWalk(page, 'painel-partidas', mobile)
  await dlg(page).waitFor({ state: 'visible' })
  const painelTxt = await dlg(page).innerText()
  assert(painelTxt.includes('Plaza Mayor') && painelTxt.includes('Demnächst'), 'gancho Plaza Mayor ausente no painel')
  await shot(page, '07-celular-painel-partidas-gancho')
  await solveWithHelp(page, 'Ler o painel e embarcar', mobile)

  // Vagão do trem -> falar com passageiro -> anúncio -> desembarque
  await page.locator('.rail-cabin').waitFor({ state: 'visible' })
  await hit(page, btn(page, 'Falar com passageiro'), mobile)
  await page.waitForFunction(() => !document.querySelector('.rail-footer button:last-child')?.disabled, null, { polling: 150 })
  await shot(page, '08-celular-trem-vagao')
  const vTrain = (await snap(page)).visit
  await hit(page, btn(page, 'Desembarcar'), mobile)
  transicoes.tremParaFrancaMs = await waitRegion(page, FR, vTrain)
  await dismissSlow(page, mobile)
  summary.metricas.celular.saintClaire = await measureRegion(page)
  await shot(page, '09-celular-chegada-saint-claire')

  // RECARGA DA PÁGINA NO MEIO DA JORNADA! Confirma região, posição, Run, inventário e memórias salvas.
  const beforeReload = { loc: await loc(page), run: await doc(page, RUN_KEY), inv: await doc(page, INV_KEY), bonds: await doc(page, BONDS_KEY) }
  await page.reload({ waitUntil: 'domcontentloaded' })
  await waitRegion(page, FR)
  const afterReload = { loc: await loc(page), run: await doc(page, RUN_KEY), inv: await doc(page, INV_KEY), bonds: await doc(page, BONDS_KEY) }
  assert.equal(afterReload.loc.regionId, FR)
  assert(equalPoint(afterReload.loc.point, beforeReload.loc.point), 'posição mudou após reload em Saint-Claire')
  assert.deepEqual(afterReload.run, beforeReload.run)
  assert.deepEqual(afterReload.inv, beforeReload.inv)
  assert(afterReload.bonds.bonds['frau-sommer'].memoria.some(m => m.fato === 're-caderno-hanna'), 'memória do caderno de Hanna perdida no reload')

  // Exploração voluntária na Bibliothèque (foto secreta no verso)
  const vLib = (await snap(page)).visit
  await hit(page, btn(page, 'Ir à Bibliothèque'), mobile)
  await prm(page, 'door-bibliotheque').waitFor()
  await hit(page, prm(page, 'door-bibliotheque').getByRole('button', { name: 'Entrar', exact: true }), mobile)
  await waitRegion(page, LIBRARY, vLib)
  await guideWalk(page, 'album-fotos', mobile)
  await dlg(page).waitFor({ state: 'visible' })
  await hit(page, btn(page, 'Visitar a biblioteca e o álbum'), mobile)
  await hit(page, btn(page, 'Voltar ao mundo'), mobile)
  await guideWalk(page, 'photo-quai-verso', mobile)
  await dlg(page).waitFor({ state: 'visible' })
  await solveWithHelp(page, 'Virar a foto e levar uma cópia', mobile)
  await hit(page, btn(page, 'Voltar ao mundo'), mobile)
  await exitRoom(page, FR, mobile)

  // Archives -> Nadia
  await enterDoor(page, 'door-archives', 'door-archives', ARCHIVES, mobile)
  await guideWalk(page, 'nadia', mobile)
  await dlg(page).waitFor({ state: 'visible' })
  await solveWithHelp(page, 'Perguntar a Nadia por Élise', mobile)
  await hit(page, btn(page, 'Voltar ao mundo'), mobile)
  await exitRoom(page, FR, mobile)

  // Boulangerie -> Lucie -> Carta -> Escolha Empréstimo (vitrine)
  await enterDoor(page, 'door-boulangerie', 'door-boulangerie', BAKERY, mobile)
  await guideWalk(page, 'lucie', mobile)
  await dlg(page).waitFor({ state: 'visible' })
  await solveWithHelp(page, 'Pedir licença para ler a carta', mobile)
  await hit(page, btn(page, 'Voltar ao mundo'), mobile)
  await guideWalk(page, 're-lettre-elise', mobile)
  await dlg(page).waitFor({ state: 'visible' })
  await solveWithHelp(page, 'Ler a carta de Élise', mobile)
  await hit(page, btn(page, 'Voltar ao mundo'), mobile)
  await guideWalk(page, 'mesa-choix', mobile)
  await dlg(page).waitFor({ state: 'visible' })
  await hit(page, btn(page, /Empréstimo a Sommer/), mobile)
  await hit(page, btn(page, 'Voltar ao mundo'), mobile)
  await exitRoom(page, FR, mobile)

  // Volta de trem para Freiburg (confirma gancho Plaza Mayor no painel francês)
  await guideWalk(page, 'alto-falante-volta', mobile)
  await dlg(page).waitFor({ state: 'visible' })
  assert((await dlg(page).innerText()).includes('Plaza Mayor'), 'gancho Plaza Mayor ausente em Saint-Claire')
  await solveWithHelp(page, 'Ouvir a partida e voltar a Freiburg', mobile)
  await page.locator('.rail-cabin').waitFor({ state: 'visible' })
  const vBack = (await snap(page)).visit
  await hit(page, btn(page, 'Pular viagem'), mobile)
  transicoes.tremVoltaFreiburgMs = await waitRegion(page, DE, vBack)

  // Reencontro com Frau Sommer na Uhrenwerkstatt Sommer
  await enterDoor(page, 'door-werkstatt', 'door-werkstatt', WORKSHOP, mobile)
  await guideWalk(page, 'frau-sommer', mobile)
  await dlg(page).waitFor({ state: 'visible' })
  await solveWithHelp(page, 'Entregar carta e relógio', mobile)
  const climaxTxt = await dlg(page).innerText()
  assert(climaxTxt.includes('Reencontro concluído') && climaxTxt.includes('Plaza Mayor'), `clímax incompleto: ${climaxTxt}`)
  assert(!climaxTxt.includes('Feito.'), 'clímax ainda exibe Feito.')
  await shot(page, '10-celular-reencontro-climax')
  await hit(page, btn(page, 'Voltar ao mundo'), mobile)

  // Acréscimo 4a: segunda cena na segunda cadeira com Frau Sommer (gravada no save!)
  await guideWalk(page, 'zweiter-stuhl', mobile)
  await dlg(page).waitFor({ state: 'visible' })
  await hit(page, btn(page, 'Sentar para o café com Frau Sommer'), mobile)
  assert((await dlg(page).innerText()).includes('Kaufhaus'), 'café na segunda cadeira não reagiu com gancho')
  await shot(page, '11-celular-cafe-segunda-cadeira')
  await hit(page, btn(page, 'Voltar ao mundo'), mobile)

  // Sai à calçada, captura a vitrine com o relógio de Élise, confere Acréscimo 2 (segredo Weihnachtsmarkt) e Acréscimo 3 (vizinho comentando a vitrine)!
  await exitRoom(page, DE, mobile)
  await dismissSlow(page, mobile)
  await frameCamera(page, { camera: [-30.7, 2.3, -9.2], target: [-30.74, 1.35, -12.3], fov: 44 })
  await shot(page, '13-celular-vitrine-relogio')
  await restoreCamera(page)

  await guideWalk(page, 'advent-zettel', mobile)
  await dlg(page).waitFor({ state: 'visible' })
  await hit(page, btn(page, 'Guardar este segredo da feira de Natal'), mobile)
  await hit(page, btn(page, 'Voltar ao mundo'), mobile)

  await guideWalk(page, 'baeckerei-verkauf', mobile)
  await dlg(page).waitFor({ state: 'visible' })
  const baeckerTxt = await dlg(page).innerText()
  assert(baeckerTxt.includes('Une minute encore'), `vizinho não comentou o relógio na vitrine: ${baeckerTxt}`)
  await hit(page, btn(page, 'Falar sobre o relógio na vitrine'), mobile)
  await shot(page, '12-celular-vizinho-vitrine')
  await hit(page, btn(page, 'Voltar ao mundo'), mobile)

  const stateAfterReunion = await context.storageState()
  const finalSave1 = {
    run: await doc(page, RUN_KEY),
    inv: await doc(page, INV_KEY),
    bonds: await doc(page, BONDS_KEY),
    transicoes,
  }
  await context.close()

  // Acréscimo 4b: voltar dois dias JOGADOS depois -> postal de Saint-Claire na segunda cadeira -> guardar e reler na Bolsa!
  // Dia jogado 2 (07/12) + Dia jogado 3 (08/12)
  const day2 = await openContext({ mobile, dateMs: new Date(2026, 11, 7, 10, 0).getTime(), levels: { de: 'A1', fr: 'B1' }, allowedOrigin: origin, storageState: stateAfterReunion })
  await day2.page.goto(origin + '/', { waitUntil: 'domcontentloaded' })
  await waitRegion(day2.page, DE)
  await day2.page.waitForTimeout(400)
  const stateDay2 = await day2.context.storageState()
  await day2.context.close()

  const day3 = await openContext({ mobile, dateMs: new Date(2026, 11, 8, 10, 0).getTime(), levels: { de: 'A1', fr: 'B1' }, allowedOrigin: origin, storageState: stateDay2 })
  await day3.page.goto(origin + '/', { waitUntil: 'domcontentloaded' })
  await waitRegion(day3.page, DE)
  await hit(day3.page, btn(day3.page, 'Pistas e Bolsa'), mobile)
  const guidePostalTxt = await dlg(day3.page).innerText()
  assert(guidePostalTxt.includes('Chegou um postal de Saint-Claire') && guidePostalTxt.includes('Próximas portas'), 'convite do postal ou próximas portas ausentes')
  await shot(day3.page, '14-celular-pistas-postal-e-ganchos')
  await hit(day3.page, dlg(day3.page).locator('[data-walk="door-werkstatt"]'), mobile)
  await prm(day3.page, 'door-werkstatt').waitFor()
  const vP = (await snap(day3.page)).visit
  await hit(day3.page, prm(day3.page, 'door-werkstatt').getByRole('button', { name: 'Entrar', exact: true }), mobile)
  await waitRegion(day3.page, WORKSHOP, vP)
  await guideWalk(day3.page, 're-carte-postale', mobile)
  await dlg(day3.page).waitFor({ state: 'visible' })
  await solveWithHelp(day3.page, 'Ler e guardar o postal de Lucie', mobile)
  await hit(day3.page, btn(day3.page, 'Voltar ao mundo'), mobile)
  // Recarrega e confirma que o postal continua na Bolsa e pode ser relido!
  await day3.page.reload({ waitUntil: 'domcontentloaded' })
  await waitRegion(day3.page, WORKSHOP)
  await hit(day3.page, btn(day3.page, 'Pistas e Bolsa'), mobile)
  const postalBtn = dlg(day3.page).locator('li', { hasText: 'Carte postale de Lucie' }).getByRole('button', { name: 'Examinar na Bolsa' })
  await hit(day3.page, postalBtn, mobile)
  assert((await dlg(day3.page).innerText()).includes('Le pain est encore chaud'), 'postal não pode ser relido na Bolsa')
  await shot(day3.page, '15-celular-postal-relido-bolsa')

  const postalRun = await doc(day3.page, POSTAL_KEY)
  const postalInv = await doc(day3.page, INV_KEY)
  const finalBonds = await doc(day3.page, BONDS_KEY)
  assert.equal(postalRun.terminada, true)
  assert.equal(postalInv.items['re-carte-postale'], 1)
  assert(finalBonds.bonds['frau-sommer'].memoria.some(m => m.fato === 're-caderno-hanna'))
  assert(finalBonds.bonds['frau-sommer'].memoria.some(m => m.fato === 're-cafe-tomado'))
  assert(finalBonds.bonds['herr-brandt'].memoria.some(m => m.fato === 're-segredo-natal'))
  assert(finalBonds.bonds['baeckerei-verkauf'].memoria.some(m => m.fato === 're-vitrine-comentada-vitrine'))
  summary.jornadas.celularVitrine = {
    final: finalSave1.run.no,
    reloadEmSaintClaire: 'ok (região, coordenadas, Run, inventário e memórias preservados)',
    acrescimosGravadosNoSave: ['re-caderno-hanna', 're-segredo-natal', 're-vitrine-comentada-vitrine', 're-cafe-tomado', 're-carte-postale'],
    transicoes,
  }
  await day3.context.close()
}

// 3. JORNADA COMPLETA 2 — DESKTOP (mouse/teclado), 05/12/2026 22h, feira FECHADA, final FAMÍLIA + métricas desktop!
{
  const mobile = false
  const { context, page } = await openContext({
    mobile,
    dateMs: new Date(2026, 11, 5, 22, 0).getTime(),
    levels: { de: 'B1', fr: 'A0' },
    allowedOrigin: origin,
  })
  const transicoes = {}
  await page.goto(origin + '/', { waitUntil: 'domcontentloaded' })
  transicoes.bootFreiburgMs = await waitRegion(page, DE)
  await dismissSlow(page, mobile)
  summary.metricas.desktop.freiburg = await measureRegion(page)

  // Anúncio de chegada (verifica correção 'Escuta' em vez de 'Você fala'!)
  console.log('DESKTOP 1: inicio')
  await guideWalk(page, 'alto-falante-chegada', mobile)
  await dlg(page).waitFor({ state: 'visible' })
  await hit(page, btn(page, 'Escutar o anúncio de chegada'), mobile)
  const challengeHead = await dlg(page).innerText()
  assert(challengeHead.includes('Escuta · alemão · ouvir'), `rótulo de escuta incorreto: ${challengeHead.slice(0, 120)}`)
  await hit(page, btn(page, 'Ver o texto'), mobile)
  await hit(page, btn(page, 'Descer e não esquecer a bagagem'), mobile)
  await hit(page, btn(page, 'Continuar'), mobile)
  assert((await dlg(page).innerText()).includes('gelber Zettel'), 'resposta viva ausente após anúncio')
  await hit(page, btn(page, 'Voltar ao mundo'), mobile)

  // Canhoto -> campainha noturna de Sommer -> aviso da porta fechada -> caixa externa
  await guideWalk(page, 're-canhoto-47', mobile)
  await dlg(page).waitFor({ state: 'visible' })
  await hit(page, btn(page, 'Pegar e ler o canhoto no banco'), mobile)
  await hit(page, btn(page, 'Na oficina Sommer'), mobile)
  await hit(page, btn(page, 'Continuar'), mobile)
  await hit(page, btn(page, 'Voltar ao mundo'), mobile)

  await guideWalk(page, 'campainha', mobile)
  await dlg(page).waitFor({ state: 'visible' })
  await hit(page, btn(page, 'Tocar a campainha dos fundos'), mobile)
  await hit(page, btn(page, 'Voltar ao mundo'), mobile)

  await guideWalk(page, 'brandt-leseraum-porta', mobile)
  await prm(page, 'brandt-leseraum-porta').waitFor()
  await hit(page, prm(page, 'brandt-leseraum-porta').getByRole('button'), mobile)
  await dlg(page).waitFor({ state: 'visible' })
  assert((await dlg(page).innerText()).includes('Leseraum geschlossen'))
  await hit(page, btn(page, 'Ir à caixa externa'), mobile)
  await dlg(page).waitFor({ state: 'visible' })
  await hit(page, btn(page, 'Ler a cópia na caixa externa (nº 47)'), mobile)
  await hit(page, btn(page, 'Saint-Claire, na França'), mobile)
  await hit(page, btn(page, 'Continuar'), mobile)
  await hit(page, btn(page, 'Voltar ao mundo'), mobile)

  // Trem para Saint-Claire
  console.log('DESKTOP 2: trem -> Saint-Claire')
  await guideWalk(page, 'painel-partidas', mobile)
  await dlg(page).waitFor({ state: 'visible' })
  await hit(page, btn(page, 'Ler o painel e embarcar'), mobile)
  await hit(page, btn(page, 'Plataforma 2, para Saint-Claire'), mobile)
  await hit(page, btn(page, 'Continuar'), mobile)
  await page.locator('.rail-cabin').waitFor({ state: 'visible' })
  await page.waitForFunction(() => !document.querySelector('.rail-footer button:last-child')?.disabled, null, { polling: 150 })
  const vFr = (await snap(page)).visit
  await hit(page, btn(page, 'Desembarcar'), mobile)
  transicoes.tremParaFrancaMs = await waitRegion(page, FR, vFr)
  await dismissSlow(page, mobile)
  summary.metricas.desktop.saintClaire = await measureRegion(page)

  // Ficha externa -> Boulangerie -> envelope -> carta -> Fica com Lucie (familia)
  console.log('DESKTOP 3: Saint-Claire -> padaria -> familia')
  await guideWalk(page, 'ficha-contact', mobile)
  await dlg(page).waitFor({ state: 'visible' })
  await hit(page, btn(page, 'Consultar a ficha de contato de Élise'), mobile)
  await hit(page, btn(page, 'Voltar ao mundo'), mobile)
  transicoes.entrarPadariaMs = await enterDoor(page, 'door-boulangerie', 'door-boulangerie', BAKERY, mobile)
  await guideWalk(page, 'enveloppe-messager', mobile)
  await dlg(page).waitFor({ state: 'visible' })
  await hit(page, btn(page, 'Pegar o envelope separado por Lucie'), mobile)
  await hit(page, btn(page, 'Voltar ao mundo'), mobile)
  await guideWalk(page, 're-lettre-elise', mobile)
  await dlg(page).waitFor({ state: 'visible' })
  await solveWithHelp(page, 'Ler a carta de Élise', mobile)
  await hit(page, btn(page, 'Voltar ao mundo'), mobile)
  await guideWalk(page, 'mesa-choix', mobile)
  await dlg(page).waitFor({ state: 'visible' })
  await hit(page, btn(page, /Fica com Lucie/), mobile)
  await hit(page, btn(page, 'Voltar ao mundo'), mobile)
  transicoes.sairPadariaMs = await exitRoom(page, FR, mobile)

  // Volta de trem para Freiburg -> entrega na caixa de recados -> reload -> vitrine com foto de Hanna + vizinho + Kaufhaus!
  console.log('DESKTOP 4: volta -> Freiburg -> reencontro familia')
  await guideWalk(page, 'alto-falante-volta', mobile)
  await dlg(page).waitFor({ state: 'visible' })
  await solveWithHelp(page, 'Ouvir a partida e voltar a Freiburg', mobile)
  await page.locator('.rail-cabin').waitFor({ state: 'visible' })
  const vDe = (await snap(page)).visit
  await hit(page, btn(page, 'Pular viagem'), mobile)
  transicoes.tremVoltaFreiburgMs = await waitRegion(page, DE, vDe)

  await guideWalk(page, 'caixa-recados', mobile)
  await dlg(page).waitFor({ state: 'visible' })
  await hit(page, btn(page, 'Deixar carta na caixa de recados'), mobile)
  assert((await dlg(page).innerText()).includes('Reencontro concluído'))
  await shot(page, '16-desktop-familia-reencontro')
  await hit(page, btn(page, 'Voltar ao mundo'), mobile)

  // Recarrega diante da oficina -> vitrine com foto de Hanna preservada após reload -> vizinho comenta o final familia!
  await page.reload({ waitUntil: 'domcontentloaded' })
  await waitRegion(page, DE)
  await dismissSlow(page, mobile)
  await frameCamera(page, { camera: [-30.7, 2.3, -9.2], target: [-30.74, 1.35, -12.3], fov: 44 })
  await shot(page, '17-desktop-vitrine-hanna-reload')
  await restoreCamera(page)

  await guideWalk(page, 'baeckerei-verkauf', mobile)
  await dlg(page).waitFor({ state: 'visible' })
  assert((await dlg(page).innerText()).includes('Bild ihrer Mutter'))
  await hit(page, btn(page, 'Falar sobre a foto de Hanna na vitrine'), mobile)
  await hit(page, btn(page, 'Voltar ao mundo'), mobile)

  const run2 = await doc(page, RUN_KEY)
  const bonds2 = await doc(page, BONDS_KEY)
  assert.equal(run2.no, 'fim-familia')
  assert.equal(run2.terminada, true)
  assert(bonds2.bonds['baeckerei-verkauf'].memoria.some(m => m.fato === 're-vitrine-comentada-familia'))
  summary.jornadas.desktopFamilia = {
    final: run2.no,
    feiraFechadaNoite: 'ok (campainha, aviso fechado, cópia externa, ficha, envelope e caixa de recados)',
    transicoes,
  }
  await context.close()
}

await browser.close()
assert.equal(summary.erros.length, 0, 'erros de página: ' + summary.erros.join('; '))
await writeFile(join(out, 'jornada-317.json'), JSON.stringify(summary, null, 2))
console.log('JORNADA-317 OK!', JSON.stringify(summary.metricas))
