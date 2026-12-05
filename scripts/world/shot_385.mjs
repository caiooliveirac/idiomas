// Capturas manhã/noite da Münsterplatz (de-altstadt) e medição de desempenho no modo Leve (#390 / #385).
// Segue o padrão de scripts/world/shot_165.mjs (Playwright + SwiftShader, perfis desktop e celular).
// Uso: node scripts/world/shot_385.mjs  (ou passe SHOT_ORIGIN=http://127.0.0.1:5173 para reutilizar um Vite aberto).
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'

const require = createRequire((process.env.PLAYWRIGHT_ROOT || '/usr/lib/node_modules/playwright') + '/package.json')
const { chromium } = require('playwright')

const externalOrigin = process.env.SHOT_ORIGIN || ''
const port = Number(process.env.SHOT_PORT || 5187)
const origin = externalOrigin || `http://127.0.0.1:${port}`
const output = process.env.SHOT_OUT || 'docs/evidencias/issue-385/mundo'
const selector = 'canvas[aria-label^="Mundo conectado"]'
const timeout = Number(process.env.SHOT_TIMEOUT || 180_000)
const trace = (...args) => { if (process.env.SHOT_TRACE) console.log(...args) }

// Sábado 05/12/2026: dia de Münstermarkt pela manhã (09h00) e ronda do guarda-noturno à noite (20h30).
const MORNING_ISO = new Date(2026, 11, 5, 9, 0, 0, 0).toISOString()

// Linha de base medida no commit 266584c (antes das mudanças da #390), mesmo perfil celular 390×760 modo Leve.
// Inclui medição isolada inicial e medição pareada no mesmo minuto (loadavg ~14–16 no servidor compartilhado).
const BASELINE_ANTES = {
  commit: '266584c',
  artifactBytes: 9142689,
  indexBytes: 3575563,
  celularLeve: {
    renderer: 'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)',
    canvas: { largura: 349, altura: 360, dpr: 1 },
    modos: ['leve'],
    quadrosMedidos: 15,
    duracaoMs: 3014.7,
    fpsMedio: 4.98,
    fpsP5: 3.36,
    mediaMs: 200.98,
    p50Ms: 216.9,
    p95Ms: 297.4,
    draws: 45,
    triangulos: 45082,
    geometrias: 49,
    texturas: 33,
    reduzido: true,
    loadavg: '14.27 16.81 13.44',
  },
  comparacaoPareadaMesmoMinuto: {
    nota: 'Medição pareada em sequência (worktree 266584c vs t3 #390 (histórico)) sob mesma carga do host compartilhado (4 vCPUs, loadavg 14–16).',
    antes: { loadavg: '14.27 16.81 13.44', fpsMedio: 4.98, fpsP5: 3.36, mediaMs: 200.98, p50Ms: 216.9, p95Ms: 297.4, draws: 45, triangulos: 45082, geometrias: 49, texturas: 33 },
    depois: { loadavg: '16.06 17.01 13.61', fpsMedio: 5.33, fpsP5: 3.69, mediaMs: 187.51, p50Ms: 183.9, p95Ms: 270.8, draws: 58, triangulos: 56230, geometrias: 57, texturas: 45 },
  },
}

const profiles = {
  desktop: { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 },
  celular: { viewport: { width: 390, height: 760 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
}

process.env.PW_TEST_SCREENSHOT_NO_FONTS_READY ||= '1'
await mkdir(output, { recursive: true })

async function startViteIfNeeded() {
  if (externalOrigin) return null
  const child = spawn('./node_modules/.bin/vite', ['--host', '127.0.0.1', '--port', String(port), '--strictPort', '--bypass-lock'], {
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  child.stderr.on('data', chunk => {
    if (process.env.SHOT_TRACE) process.stderr.write(chunk)
  })
  for (let i = 0; i < 80; i++) {
    try {
      const res = await fetch(origin)
      if (res.ok) return child
    } catch { /* aguardando subir */ }
    await new Promise(r => setTimeout(r, 250))
  }
  child.kill('SIGTERM')
  throw new Error('Vite não respondeu em ' + origin)
}

const button = (page, name) => page.getByRole('button', { name, exact: true })
const canvas = page => page.locator(selector)

async function align(page, element, offset = 8) {
  await element.evaluate((node, off) => {
    const header = document.querySelector('header')
    const h = header ? header.getBoundingClientRect().height : 0
    window.scrollBy(0, node.getBoundingClientRect().top - h - off)
  }, offset)
}

async function openWorld(context, lang, fixedIso = MORNING_ISO) {
  await context.addInitScript(({ langCode, legacyClock, isoStr }) => {
    const langs = {
      de: { status: 'later', level: 'B2.1' },
      en: { status: 'later', level: 'B2' },
      [langCode]: { status: 'focus', level: langCode === 'de' ? 'B2.1' : 'A0' },
    }
    localStorage.setItem('id:local/global', JSON.stringify({ current: langCode, langs }))
    localStorage.setItem(`l-${langCode}/game/world-view`, '2d')
    if (legacyClock) localStorage.setItem('id:local/rpg/world-clock', JSON.stringify({ offsetMs: 0, fixedIso: isoStr }))
    if (!localStorage.getItem('id:local/l-' + langCode + '/rpg/npc/relogio'))
      localStorage.setItem('id:local/l-' + langCode + '/rpg/npc/relogio', JSON.stringify({ avancoMin: 0 }))
  }, { langCode: lang, legacyClock: process.env.SHOT_LEGACY_CLOCK === "1", isoStr: fixedIso })

  const page = await context.newPage()
  await page.clock.setFixedTime(new Date(fixedIso))
  page.setDefaultTimeout(timeout)
  const errors = []
  page.on('pageerror', err => errors.push(err.message))
  page.on('console', msg => {
    if (msg.type() === 'error' && /WebGL|THREE/.test(msg.text())) errors.push(msg.text())
  })

  await page.goto(`${origin}/#campanha`, { waitUntil: 'domcontentloaded' })
  await page.getByRole('group', { name: 'Vista da Campanha' }).waitFor()
  await button(page, 'Mundo (beta)').click()
  await canvas(page).waitFor()
  return { page, errors }
}

async function waitDrawn(page, regionId) {
  await page.waitForFunction(({ sel, id }) => {
    const d = document.querySelector(sel)?.__worldConnected
    return d?.drawnVisit() > 0 && d.region()?.id === id
  }, { sel: selector, id: regionId }, { timeout, polling: 120 })
}

async function waitPhase(page, phase, minVisible = 1) {
  await page.waitForFunction(({ sel, ph, min }) => {
    const t = document.querySelector(sel)?.__townsfolk?.snapshot()
    return !!t && t.phase === ph && t.visible.filter(v => v.badgeVisible).length >= min
  }, { sel: selector, ph: phase, min: minVisible }, { timeout, polling: 120 })
  // Aguarda alguns quadros após a troca para o shader e a etiqueta estabilizarem no framebuffer.
  await canvas(page).evaluate(async () => {
    for (let i = 0; i < 4; i++) await new Promise(r => requestAnimationFrame(r))
  })
}

async function readSceneState(page) {
  return canvas(page).evaluate(c => {
    const d = c.__worldConnected
    const t = c.__townsfolk
    const cam = d.camera
    return {
      visit: d.drawnVisit(),
      region: d.region()?.id,
      quality: d.quality(),
      camera: {
        pos: [cam.position.x, cam.position.y, cam.position.z].map(n => Math.round(n * 100) / 100),
        rot: [cam.rotation.x, cam.rotation.y, cam.rotation.z].map(n => Math.round(n * 1000) / 1000),
      },
      hourLabel: t.hourLabel(),
      townsfolk: t.snapshot(),
    }
  })
}

async function measure(page) {
  return canvas(page).evaluate(async c => {
    const gl = c.getContext('webgl2'), d = c.__worldConnected, t = c.__townsfolk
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
        ms: now - last,
        draws: d.info.render.calls,
        triangulos: d.info.render.triangles,
        geometrias: d.info.memory.geometries,
        texturas: d.info.memory.textures,
        reduzido: d.reduced(),
      })
      last = now
    } while (frames.length < 10 || last - start < 3000)
    const times = frames.map(f => f.ms).sort((a, b) => a - b)
    const fpsList = frames.map(f => 1000 / Math.max(f.ms, 0.001)).sort((a, b) => a - b)
    const round = n => Math.round(n * 100) / 100
    const mediaMs = times.reduce((s, x) => s + x, 0) / times.length
    const snap = t.snapshot()
    return {
      renderer,
      canvas: { largura: c.clientWidth, altura: c.clientHeight, dpr: c.width / c.clientWidth },
      modos: [...new Set(within)],
      quadrosMedidos: frames.length,
      duracaoMs: round(last - start),
      fpsMedio: round(frames.length * 1000 / (last - start)),
      fpsP5: round(fpsList[Math.max(0, Math.floor(fpsList.length * 0.05))]),
      mediaMs: round(mediaMs),
      p50Ms: round(times[Math.ceil(times.length * 0.50) - 1]),
      p95Ms: round(times[Math.ceil(times.length * 0.95) - 1]),
      draws: frames.at(-1).draws,
      triangulos: frames.at(-1).triangulos,
      geometrias: frames.at(-1).geometrias,
      texturas: frames.at(-1).texturas,
      poolSize: snap.poolSize,
      moradoresVisiveis: snap.visible.length,
      reduzido: frames.some(f => f.reduzido),
    }
  })
}

async function clickWorldPoint(page, pt, touch = false) {
  const pixel = await canvas(page).evaluate((c, { x, y, z }) => {
    const cam = c.__worldConnected.camera, bounds = c.getBoundingClientRect()
    const proj = cam.position.clone().set(x, y, z).project(cam)
    return {
      x: bounds.left + (proj.x + 1) * bounds.width / 2,
      y: bounds.top + (1 - proj.y) * bounds.height / 2,
    }
  }, pt)
  if (touch) await page.touchscreen.tap(pixel.x, pixel.y)
  else await page.mouse.click(pixel.x, pixel.y)
}

async function shotScene(page, filename) {
  const container = canvas(page).locator('xpath=ancestor::div[contains(@class,"relative")][1]')
  await container.screenshot({ path: `${output}/${filename}`, scale: 'css', timeout })
}

// Medição pareada sem recapturar desktop. SHOT_LEGACY_CLOCK=1 só para o worktree
// anterior à integração, cujo relógio temporário ainda usava rpg/world-clock.
async function benchmarkOnly(browser) {
  const ctx = await browser.newContext(profiles.celular)
  try {
    const load = async () => (await readFile('/proc/loadavg', 'utf8')).trim().split(' ').slice(0, 3).join(' ')
    const { page, errors } = await openWorld(ctx, 'de')
    await waitDrawn(page, 'de-altstadt')
    await align(page, canvas(page).locator('xpath=ancestor::section[1]'))
    await waitPhase(page, 'manha', 3)
    const loadManha = await load()
    const manha = await measure(page)
    trace('pareado manhã', manha)
    await page.getByRole('group', { name: 'Hora do jogo' }).getByRole('button', { name: 'Noite', exact: true }).click()
    await waitPhase(page, 'noite', 3)
    const loadNoite = await load()
    const noite = await measure(page)
    trace('pareado noite', noite)
    assert.deepEqual(errors, [])
    await writeFile(`${output}/benchmark.json`, JSON.stringify({ origin, chromium: browser.version(), loadManha, loadNoite, manha, noite }, null, 2) + '\n')
  } finally { await ctx.close() }
}

const vite = await startViteIfNeeded()
try {
  const browser = await chromium.launch({
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  })
  try {
    if (process.env.SHOT_BENCH_ONLY === '1') await benchmarkOnly(browser)
    else {
    // 1) Desktop: capturas manhã e noite com a mesma câmera + teste de conversa com memória.
    const deskCtx = await browser.newContext(profiles.desktop)
    let desktopInfo
    let memoryCheck
    try {
      const { page, errors } = await openWorld(deskCtx, 'de', MORNING_ISO)
      await page.getByRole('heading', { name: 'Altstadt am Markt', exact: true }).waitFor()
      await waitDrawn(page, 'de-altstadt')
      trace('região desenhada')
      await align(page, canvas(page).locator('xpath=ancestor::section[1]'))
      await waitPhase(page, 'manha', 3)
      const manha = await readSceneState(page)
      await shotScene(page, 'praca-manha-desktop.png')
      trace('desktop manhã capturada', manha.hourLabel)

      // Muda para a noite sem recarregar a região.
      await page.getByRole('group', { name: 'Hora do jogo' }).getByRole('button', { name: 'Noite', exact: true }).click()
      trace('clicou Noite')
      await waitPhase(page, 'noite', 3)
      const noite = await readSceneState(page)
      await shotScene(page, 'praca-noite-desktop.png')
      trace('desktop noite capturada', noite.hourLabel)

      assert.equal(noite.visit, manha.visit, 'Mudar a hora do jogo não deve recarregar a região')
      assert.deepEqual(noite.camera, manha.camera, 'A câmera da manhã e da noite deve permanecer idêntica')
      const nomesManha = manha.townsfolk.visible.filter(v => v.badgeVisible).map(v => v.name)
      const nomesNoite = noite.townsfolk.visible.filter(v => v.badgeVisible).map(v => v.name)
      assert(nomesManha.length >= 3, 'Deve haver etiquetas visíveis de manhã')
      assert(nomesNoite.length >= 3, 'Deve haver etiquetas visíveis à noite')
      assert.notDeepEqual(nomesManha, nomesNoite, 'Os nomes na praça devem mudar entre manhã e noite')
      assert(noite.townsfolk.poolSize <= 12, 'Pool não deve carregar 20 rigs de uma vez')

      // Testa tocar num morador à noite -> abre saudação DE + resumo PT, grava na memória
      // e consome o toque ANTES de engine.ts (avatar não anda nem abre rota atrás do morador/etiqueta).
      const alvo = noite.townsfolk.visible.find(v => v.id === 'cidade-res-ruf') || noite.townsfolk.visible[0]
      const readNav = () => canvas(page).evaluate(async c => {
        for (let i = 0; i < 4; i++) await new Promise(r => requestAnimationFrame(r))
        const d = c.__worldConnected
        return { point: d.point(), path: d.path() }
      })
      const navAntes = await readNav()
      await clickWorldPoint(page, { x: alvo.at.x, y: 1.1, z: alvo.at.z })
      const card = page.locator('div[aria-live="polite"]').filter({ hasText: alvo.name })
      await card.waitFor()
      trace('desktop toca corpo')
      const navCorpo = await readNav()
      assert.equal(navCorpo.path.length, 0, 'Tocar no corpo do morador de rotina não deve iniciar rota no engine')
      assert.equal(Math.hypot(navCorpo.point.x - navAntes.point.x, navCorpo.point.z - navAntes.point.z) < 0.01, true, 'Avatar não deve se mover ao tocar no morador')
      const fala1 = (await card.textContent()) || ''
      await card.getByRole('button', { name: 'Fechar diálogo' }).click()

      // Segundo toque na etiqueta (badge) do morador -> também consome o tap e reflete memória.
      await clickWorldPoint(page, { x: alvo.at.x, y: 2.12, z: alvo.at.z })
      await card.waitFor()
      trace('desktop toca etiqueta')
      const navBadge = await readNav()
      assert.equal(navBadge.path.length, 0, 'Tocar na etiqueta do morador não deve iniciar rota no engine')
      assert.equal(Math.hypot(navBadge.point.x - navAntes.point.x, navBadge.point.z - navAntes.point.z) < 0.01, true, 'Avatar não deve se mover ao tocar na etiqueta')
      const fala2 = (await card.textContent()) || ''
      assert.notEqual(fala1, fala2, 'A segunda conversa com o morador deve refletir a memória registrada')
      assert.match(fala2, /Lembra/i)
      await card.getByRole('button', { name: 'Fechar diálogo' }).click()

      // Toque subsequente no chão aberto (longe da fonte e de moradores) deve continuar navegando
      // normalmente (input.ts limpo) e tocar no morador durante a caminhada deve cancelar a rota em curso.
      await clickWorldPoint(page, { x: -5.5, y: 0, z: -3.2 })
      const navChao = await canvas(page).evaluate(c => c.__worldConnected.path())
      assert(navChao.length > 0, 'Clique no chão após conversar deve continuar iniciando caminho normalmente')
      await clickWorldPoint(page, { x: alvo.at.x, y: 1.1, z: alvo.at.z })
      await card.waitFor()
      const navAposInterromper = await readNav()
      assert.equal(navAposInterromper.path.length, 0, 'Tocar no morador durante caminhada deve cancelar a rota em curso')
      assert.deepEqual(errors, [])

      desktopInfo = {
        horaManha: manha.hourLabel,
        horaNoite: noite.hourLabel,
        cameraIgual: true,
        semRecarregarRegiao: true,
        nomesManha,
        nomesNoite,
        poolSizeNoite: noite.townsfolk.poolSize,
      }
      memoryCheck = {
        morador: alvo.name,
        mudouComMemoria: fala1 !== fala2,
        consumiuToqueSemAndar: true,
        chaoFuncionaDepois: navChao.length > 0,
        cancelouRotaAoConversar: navAposInterromper.path.length === 0,
      }
    } catch (e) {
      const page = deskCtx.pages()[0]
      await page?.screenshot({ path: '/tmp/413-mundo-desktop-falha.png', timeout: 10000 }).catch(() => {})
      if (process.env.SHOT_TRACE) console.error(await page?.locator('body').innerText({ timeout: 10000 }).catch(() => ''))
      throw e
    } finally {
      await deskCtx.close()
    }

    // 2) Celular 390×760 modo Leve: capturas manhã e noite + medições de FPS/draw calls/triângulos.
    const mobCtx = await browser.newContext(profiles.celular)
    let celularManha
    let celularNoite
    let celularInfo
    try {
      const { page, errors } = await openWorld(mobCtx, 'de', MORNING_ISO)
      await page.getByRole('heading', { name: 'Altstadt am Markt', exact: true }).waitFor()
      await waitDrawn(page, 'de-altstadt')
      trace('região desenhada')
      const leveBtn = button(page, 'Leve')
      if (await leveBtn.getAttribute('aria-pressed') === 'false') await leveBtn.click()
      await align(page, canvas(page).locator('xpath=ancestor::section[1]'))
      await waitPhase(page, 'manha', 3)
      const manha = await readSceneState(page)
      await shotScene(page, 'praca-manha-celular.png')
      trace('celular manhã capturada', manha.hourLabel)
      celularManha = await measure(page)
      trace('celular manhã medida', celularManha)
      assert(celularManha.modos.every(m => m === 'leve'))
      assert(celularManha.poolSize <= 6, 'Modo Leve deve limitar corpos de rotina a até 6')
      assert(celularManha.draws <= 80, `Draw calls no Leve (${celularManha.draws}) acima do orçamento de 80`)
      assert(celularManha.triangulos <= 60000, `Triângulos no Leve (${celularManha.triangulos}) acima do orçamento de 60000`)

      await page.getByRole('group', { name: 'Hora do jogo' }).getByRole('button', { name: 'Noite', exact: true }).click()
      trace('clicou Noite')
      await waitPhase(page, 'noite', 3)
      const noite = await readSceneState(page)
      await shotScene(page, 'praca-noite-celular.png')
      trace('celular noite capturada', noite.hourLabel)
      celularNoite = await measure(page)
      trace('celular noite medida', celularNoite)
      assert.equal(noite.visit, manha.visit)
      assert.deepEqual(noite.camera, manha.camera)
      assert(celularNoite.poolSize <= 6, 'Pool no Leve deve reutilizar rigs sem ultrapassar 6')
      assert(celularNoite.draws <= 80, `Draw calls à noite no Leve (${celularNoite.draws}) acima do orçamento de 80`)
      assert(celularNoite.triangulos <= 60000, `Triângulos à noite no Leve (${celularNoite.triangulos}) acima do orçamento de 60000`)
      const alvo = noite.townsfolk.visible.find(v => v.id === 'cidade-res-ruf') || noite.townsfolk.visible[0]
      await clickWorldPoint(page, { x: alvo.at.x, y: 1.1, z: alvo.at.z }, true)
      const card = page.locator('div[aria-live="polite"]').filter({ hasText: alvo.name })
      await card.waitFor()
      await card.getByRole('button', { name: 'Fechar diálogo' }).click()
      // Alternar várias vezes avança dias (inclusive domingo→segunda), com o mesmo pool.
      const sizes = []
      for (const f of ['Manhã', 'Noite', 'Manhã', 'Noite']) {
        await page.getByRole('group', { name: 'Hora do jogo' }).getByRole('button', { name: f, exact: true }).click()
        await waitPhase(page, f === 'Manhã' ? 'manha' : 'noite', 1)
        trace('troca repetida', f)
        sizes.push(await canvas(page).evaluate(c => ({
          pool: c.__townsfolk.snapshot().poolSize, geo: c.__worldConnected.info.memory.geometries,
          tex: c.__worldConnected.info.memory.textures,
        })))
      }
      assert(sizes.every(s => s.pool <= 6 && s.geo <= celularNoite.geometrias + 2 && s.tex <= celularNoite.texturas + 1), JSON.stringify(sizes))
      assert.deepEqual(errors, [])

      celularInfo = {
        toqueRealNoMorador: true,
        poolAposTrocas: sizes,
        horaManha: manha.hourLabel,
        horaNoite: noite.hourLabel,
        nomesManha: manha.townsfolk.visible.filter(v => v.badgeVisible).map(v => v.name),
        nomesNoite: noite.townsfolk.visible.filter(v => v.badgeVisible).map(v => v.name),
      }
    } catch (e) {
      const page = mobCtx.pages()[0]
      await page?.screenshot({ path: '/tmp/413-mundo-celular-falha.png', timeout: 10000 }).catch(() => {})
      if (process.env.SHOT_TRACE) console.error(await page?.locator('body').innerText({ timeout: 10000 }).catch(() => ''))
      throw e
    } finally {
      await mobCtx.close()
    }

    // 3) Regressão em outra região/idioma (fr-saint-claire): sem moradores de rotina e sem erro.
    const frCtx = await browser.newContext(profiles.celular)
    let francaCheck
    try {
      const { page, errors } = await openWorld(frCtx, 'fr', MORNING_ISO)
      await page.getByRole('heading', { name: 'Quartier Saint-Claire', exact: true }).waitFor()
      await waitDrawn(page, 'fr-saint-claire')
      const frState = await readSceneState(page)
      assert.equal(frState.townsfolk.visible.length, 0)
      assert.equal(frState.townsfolk.poolSize, 0)
      assert.deepEqual(errors, [])
      francaCheck = { regiao: frState.region, moradoresRotina: frState.townsfolk.visible.length, poolSize: frState.townsfolk.poolSize, erros: errors.length }
    } finally {
      await frCtx.close()
    }

    const artifactDepois = (await stat('dist/artifact.html').catch(() => ({ size: 0 }))).size
    const indexDepois = (await stat('dist/index.html').catch(() => ({ size: 0 }))).size
    const deltaArtifact = artifactDepois ? artifactDepois - BASELINE_ANTES.artifactBytes : 0
    const deltaArtifactPct = artifactDepois ? Math.round((deltaArtifact / BASELINE_ANTES.artifactBytes) * 10000) / 100 : 0
    const hostLoad = (await readFile('/proc/loadavg', 'utf8').catch(() => '')).trim().split(' ').slice(0, 3).join(' ')

    const medicao = {
      notaAmbiente: 'Medição em Chromium headless com WebGL por software (SwiftShader, sem GPU) em host compartilhado. FPS absoluto varia com a carga de CPU e não representa aparelho real (D-100/G4); a linha de base pareada é histórica de #390; compare os contadores determinísticos renderer.info (draw calls e triângulos) contra o orçamento do modo Leve (<= 80 draws, <= 60.000 triângulos).',
      loadavgExecucao: hostLoad || undefined,
      perfil: 'celular 390x760 dpr 2 · modo Leve · de-altstadt',
      antes: BASELINE_ANTES,
      depois: {
        artifactBytes: artifactDepois,
        indexBytes: indexDepois,
        deltaArtifactBytes: deltaArtifact,
        deltaArtifactPct,
        celularLeveManha: celularManha,
        celularLeveNoite: celularNoite,
      },
      orcamentoLeve: {
        limiteDraws: 80,
        limiteTriangulos: 60000,
        manhaOk: celularManha.draws <= 80 && celularManha.triangulos <= 60000,
        noiteOk: celularNoite.draws <= 80 && celularNoite.triangulos <= 60000,
      },
      capturas: {
        desktop: desktopInfo,
        celular: celularInfo,
      },
      verificacoes: {
        memoriaConversa: memoryCheck,
        francaSemRotina: francaCheck,
      },
    }

    await writeFile(`${output}/medicao.json`, JSON.stringify(medicao, null, 2) + '\n')
    console.log(JSON.stringify(medicao, null, 2))
    }
  } finally {
    await browser.close()
  }
} finally {
  vite?.kill('SIGTERM')
}
