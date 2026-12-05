// #427/#424: o app real, com perfil limpo e relógio fixo. Nada injeta Run,
// inventário, NPC, posição ou transição. Todas as ações vêm da UI; os
// hooks DEV são somente sondas de leitura (checkpoint, região, render).
// NODE_PATH=/tmp/playwright/node_modules PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers \
// node scripts/world/travessia-424-e2e.mjs http://127.0.0.1:5427 docs/evidencias/issue-427
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { createRequire } from 'node:module'

const { chromium } = createRequire(import.meta.url)('playwright-core')
const [origin = 'http://127.0.0.1:5427', out = 'docs/evidencias/issue-427'] = process.argv.slice(2)
assert(/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(origin), 'usar app local')
const id = 'travessia-saint-claire'
const runKey = 'rpg/quest-' + id, invKey = 'rpg/inv', locKey = 'l-de/game/world-location'
const caixa = 'tsc-caixote-odile', pote = 'tsc-pote-mirabelles'
const de = 'de-altstadt', fr = 'fr-saint-claire'
const canvas = 'canvas[aria-label^="Mundo conectado"]'
const timeout = 300_000
process.env.PW_TEST_SCREENSHOT_NO_FONTS_READY ||= '1'
await mkdir(out, { recursive: true })
// Cada perfil abre um Chromium próprio. O compositor software às vezes
// demora para fechar um contexto; encerrar o servidor local é limitado e
// evita deixar o navegador de uma prova consumindo CPU na outra.
async function bounded(promise, ms = 6000) {
  let timer
  try { await Promise.race([promise.catch(() => {}), new Promise(resolve => { timer = setTimeout(resolve, ms) })]) }
  finally { clearTimeout(timer) }
}
const profiles = process.env.PROFILE ? [process.env.PROFILE] : ['celular', 'desktop']
for (const profile of profiles) {
  const server = await chromium.launchServer({
    executablePath: process.env.CHROMIUM_PATH, headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--no-sandbox'],
  })
  const browser = await chromium.connect(server.wsEndpoint())
  try { await play(profile, browser) }
  finally {
    await bounded(browser.close())
    await bounded(server.close())
    if (server.process().exitCode === null && server.process().signalCode === null) await bounded(server.kill())
  }
}

async function play(profile, browser) {
  const atlasRound = profile === 'atlas' // par complementar: ida pelo atlas, volta de trem
  const mobile = profile !== 'desktop'
  const level = mobile ? 'A1' : 'B1'
  const prefix = atlasRound ? 'atlas' : mobile ? 'celular' : 'desktop'
  const context = await browser.newContext({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 },
    deviceScaleFactor: 1, hasTouch: mobile, isMobile: mobile, reducedMotion: 'reduce', serviceWorkers: 'block',
  })
  await context.addInitScript(level => {
    if (!localStorage.getItem('id:local/global')) localStorage.setItem('id:local/global', JSON.stringify({
      current: 'de', langs: { de: { status: 'focus', level }, fr: { status: 'focus', level } },
    }))
    if (!localStorage.getItem('l-de/game/world-view')) localStorage.setItem('l-de/game/world-view', 'beta')
  }, level)
  await context.route('**/*', r => new URL(r.request().url()).origin === origin ? r.continue() : r.abort())
  const page = await context.newPage()
  page.setDefaultTimeout(timeout)
  const errors = []
  const report = {
    perfil: prefix, cefr: level, navegador: browser.version(), renderer: 'Chromium SwiftShader / WebGL por software, sem GPU física',
    ida: atlasRound ? 'atlas' : mobile ? 'pé' : 'trem', volta: atlasRound ? 'trem' : mobile ? 'atlas' : 'pé',
    viewport: mobile ? '390×844' : '1280×800', captura: 'quadro real do WebGL congelado temporariamente e página Chromium, sem mudar câmera ou save', passos: [], capturas: [], fps: null, erros: errors,
  }
  page.on('pageerror', e => { errors.push(e.message); console.error('PAGE ERROR', e.stack) })
  const btn = name => page.getByRole('button', { name, exact: typeof name === 'string' })
  const dialog = page.getByRole('dialog')
  const doc = key => page.evaluate(k => JSON.parse(localStorage.getItem('id:local/' + k) || 'null'), key)
  const location = () => page.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null'), locKey)
  const snapshot = () => page.locator(canvas).evaluate(c => {
    const d = c.__worldConnected
    return { region: d.region()?.id, point: d.point(), visit: d.drawnVisit(), checkpoint: d.checkpoint(), quality: d.quality(), draws: d.info.render.calls, triangles: d.info.render.triangles }
  })
  async function tapLocator(l) {
    await l.waitFor({ state: 'visible' })
    const until = Date.now() + timeout
    while (!await l.isEnabled()) {
      if (Date.now() > until) throw Error('controle não habilitado')
      await page.waitForTimeout(150)
    }
    for (let attempt = 0; attempt < 18; attempt++) {
      await l.evaluate(el => el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' }))
      const hit = await l.evaluate(el => {
        const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2
        return { x, y, ok: el.contains(document.elementFromPoint(x, y)), top: document.elementFromPoint(x, y)?.outerHTML?.slice(0, 200) }
      })
      if (hit.ok) {
        if (mobile) await page.touchscreen.tap(hit.x, hit.y)
        else await page.mouse.click(hit.x, hit.y)
        return
      }
      if (attempt === 17) throw Error('Controle coberto: ' + JSON.stringify(hit))
      await page.waitForTimeout(500)
    }
  }
  async function click(name) {
    console.log(prefix, 'AÇÃO', String(name))
    await tapLocator(btn(name))
    console.log(prefix, 'RECEBIDA', String(name))
  }
  async function waitRegion(region, after = 0) {
    await page.waitForFunction(({ region, after, canvas }) => {
      const d = document.querySelector(canvas)?.__worldConnected
      return d?.region()?.id === region && d.drawnVisit() > after
    }, { region, after, canvas }, { polling: 120 })
    await page.locator('.connected-transition[aria-hidden="true"]').waitFor({ state: 'attached' })
    console.log(prefix, 'REGIÃO', region)
  }
  async function waitNo(no) {
    await page.waitForFunction(({ runKey, no }) => {
      const r = JSON.parse(localStorage.getItem('id:local/' + runKey) || 'null')
      return r?.no === no && !r.entregaPendente
    }, { runKey, no }, { polling: 120 })
  }
  async function mark(name, no, box, jam) {
    if (no !== 'pedido') await waitNo(no)
    const r = await doc(runKey), inv = await doc(invKey), loc = await location()
    assert.equal(r?.no ?? 'pedido', no)
    assert.equal(inv?.items[caixa] ?? 0, box)
    assert.equal(inv?.items[pote] ?? 0, jam)
    assert.equal((await doc('global')).current, 'de')
    assert.equal(await page.evaluate(() => localStorage.getItem('l-fr/game/world-location')), null)
    assert.equal(await page.locator('.aventura-tabs').count(), 0, 'sem abrir Aventura')
    const shot = { nome: name, local: loc, run: r, itens: inv?.items ?? {}, ops: inv?.ops.filter(op => op.startsWith('quest:' + id)) || [], render: await snapshot() }
    report.passos.push(shot)
    console.log(prefix, 'PASSO', name, loc?.regionId, no)
  }
  async function photo(name) {
    if (process.env.SHOTS === '0') return
    const path = join(out, prefix + '-' + name + '.jpg')
    // Em SwiftShader o compositor pode nunca liberar o canvas WebGL para
    // Page.captureScreenshot. Congele o quadro REAL do próprio renderer
    // num img temporário de dimensões idênticas, sem tocar em câmera,
    // avatar, UI ou save; o restante da captura é a página como jogada.
    const frozen = await page.locator(canvas).evaluate(async c => {
      const frame = c.__worldConnected?.captureScene()
      if (!frame) return false
      const box = c.getBoundingClientRect()
      const img = document.createElement('img')
      img.dataset.travessiaFrame = 'true'
      img.alt = ''
      img.style.cssText = `display:block;width:${box.width}px;height:${box.height}px;max-width:none;pointer-events:none`
      img.src = frame
      await img.decode()
      c.after(img)
      c.dataset.travessiaDisplay = c.style.display
      c.style.display = 'none'
      return true
    }).catch(() => false)
    try {
      await page.waitForTimeout(250)
      await page.screenshot({ path, quality: 78, scale: 'css', animations: 'disabled', timeout: 35_000 })
      report.capturas.push(path)
      console.log(prefix, 'CAPTURA', name)
    } catch (e) {
      ;(report.errosCaptura ||= []).push({ nome: name, erro: String(e.message) })
      console.warn(prefix, 'Captura falhou', name, e.message)
    } finally {
      if (frozen) await page.locator(canvas).evaluate(c => {
        c.style.display = c.dataset.travessiaDisplay || ''
        delete c.dataset.travessiaDisplay
        c.parentElement.querySelector('[data-travessia-frame]')?.remove()
      })
    }
  }
  async function close() {
    await click('Voltar ao mundo')
    await dialog.waitFor({ state: 'hidden' })
  }
  async function guideTo(target) {
    await click('Pistas e Bolsa')
    await tapLocator(dialog.locator(`[data-walk="${target}"]`))
    await dialog.waitFor({ state: 'hidden' })
    await dialog.waitFor({ state: 'visible' })
  }
  async function challenge(label, answer, next, assisted = mobile, fiveHints = false) {
    await click(label)
    if (assisted) {
      if (fiveHints) {
        for (let i = 0; i < 5; i++) {
          await click(`Pedir ajuda (${i}/5)`)
          await dialog.getByText(new RegExp('Ajuda ' + (i + 1) + '/5:')).waitFor()
        }
      } else await click('Ler com tradução e seguir')
      if (fiveHints) await photo('05-ajuda-5')
      await click('Continuar com tradução')
    } else {
      await btn(answer).waitFor()
      if (label === 'Entregar pelo Café de Marcel') await photo('05-desafio-b1')
      await click(answer)
      await click('Continuar')
    }
    await waitNo(next)
  }
  async function reload(region, no, box, jam, name) {
    const before = await location(), r = await doc(runKey), inv = await doc(invKey)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await waitRegion(region)
    await page.waitForFunction(sel => !!document.querySelector(sel)?.__worldConnected?.checkpoint(), canvas)
    const after = await location()
    assert.equal(after.regionId, before.regionId)
    assert.deepEqual(await doc(runKey), r)
    assert.deepEqual(await doc(invKey), inv)
    assert(Math.hypot(after.point.x - before.point.x, after.point.z - before.point.z) < 1.5, 'checkpoint seguro após reload')
    await mark(name, no, box, jam)
  }
  async function unchanged(run, inventory) {
    assert.deepEqual(await doc(runKey), run)
    assert.deepEqual(await doc(invKey), inventory)
  }
  async function atlas(to, reason, name) {
    const r = await doc(runKey), inv = await doc(invKey), before = (await snapshot()).visit
    await click('Mapa-múndi')
    await tapLocator(dialog.getByRole('list', { name: 'Regiões' }).getByRole('button', { name: to === fr ? 'França' : 'Alemanha', exact: true }))
    if (reason) {
      await dialog.getByText(reason, { exact: false }).first().waitFor()
      if (name) await photo(name + '-atlas')
    }
    await click('Viajar')
    await waitRegion(to, before)
    await unchanged(r, inv)
    if (name) await photo(name)
  }
  async function atlasPreview(to, reason, name) {
    const r = await doc(runKey), inventory = await doc(invKey)
    await click('Mapa-múndi')
    await tapLocator(dialog.getByRole('list', { name: 'Regiões' }).getByRole('button', { name: to === fr ? 'França' : 'Alemanha', exact: true }))
    await dialog.getByText(reason, { exact: false }).first().waitFor()
    await photo(name)
    await click('Fechar')
    await unchanged(r, inventory)
  }
  async function road(from, to, no, box, jam, name, reloadBorder = true) {
    const r = await doc(runKey), inv = await doc(invKey), before = await snapshot()
    const label = from === de ? 'Estrada para a França' : 'Estrada para a Alemanha'
    await click(label)
    if (reloadBorder) {
      // Aguarde um checkpoint na estrada antes do gatilho, não injete a posição.
      await page.waitForFunction(({ canvas, from }) => {
        const w = document.querySelector(canvas)?.__worldConnected, c = w?.checkpoint()
        if (c?.regionId !== from || c.rail?.trip) return false
        const e = w.region()?.exits.find(e => e.kind === 'road')
        const distance = e && Math.hypot(c.point.x - e.at.x, c.point.z - e.at.z)
        return distance > 9 && distance < 15 && w.path().length > 0
      }, { canvas, from }, { polling: 100 })
      await click('Mapa-múndi') // pausa e descarrega o ponto seguro, sem viajar
      await click('Fechar')
      await reload(from, no, box, jam, name + '-reload-estrada')
      await page.locator('.connected-arrival').waitFor({state:'hidden'})
      await photo(name + '-fronteira')
      await click(label)
      await waitRegion(to)
    } else await waitRegion(to, before.visit)
    await unchanged(r, inv)
    await mark(name, no, box, jam)
    await page.locator('.connected-arrival').waitFor({state:'hidden'})
    await photo(name + '-chegada')
  }
  async function rail(from, to, no, box, jam, name) {
    const r = await doc(runKey), inv = await doc(invKey)
    await click('Ir à estação')
    await dialog.locator('.rail-departures').waitFor()
    await click('Embarcar para ' + (to === fr ? 'Saint-Claire' : 'Freiburg'))
    await page.locator('dialog.rail-dialog').waitFor({ state: 'visible' })
    await btn('Desembarcar').waitFor()
    await photo(name + '-trem')
    // Recarregue a viagem no vagão, não avance a quest ao desembarcar.
    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.locator('dialog.rail-dialog').waitFor({ state: 'visible' })
    await unchanged(r, inv)
    await click('Desembarcar')
    await waitRegion(to)
    await unchanged(r, inv)
    await mark(name + (from === de ? '-ida-trem' : '-volta-trem'), no, box, jam)
    await photo(name + (to === fr ? '-chegada-gare' : '-chegada-haltestelle'))
  }
  try {
    await page.clock.setFixedTime(new Date(2026, 11, 5, 10, 0))
    await page.goto(origin + '/#jogar', { waitUntil: 'domcontentloaded' })
    await waitRegion(de)
    const roster = await page.evaluate(async () => {
      const n = await import('/src/lib/rpg/npc/index.ts')
      const odile = n.moradorPorId('sc-odile', 'fr')
      if (!odile) return { canonical: false }
      const work = odile.rotina.trabalho
      const next = work && n.proximaAparicao(odile, work, new Date(2026, 11, 5, 0))
      return { canonical: true, next: next?.getTime() }
    })
    report.elencoFrances = roster.canonical ? 'canônico #425' : 'base anterior à #425; ponto físico de Odile'
    if (roster.next) {
      await page.clock.setFixedTime(new Date(roster.next + 1000))
      await page.reload({ waitUntil: 'domcontentloaded' })
      await waitRegion(de)
    }
    if (await btn('Leve').getAttribute('aria-pressed') === 'false') await click('Leve')
    await btn('◆ Encomenda na feira').waitFor()
    await mark('01-save-limpo', 'pedido', 0, 0)
    await photo('01-gancho')
    await click('◆ Encomenda na feira')
    await btn('Aceitar a encomenda de Frau Yilmaz').waitFor()
    await photo('01-banca')
    await challenge('Aceitar a encomenda de Frau Yilmaz', 'O caixote chegou à banca errada e deve ser entregue a Odile', 'entrega')
    await photo('02-caixote-na-bolsa')
    await close()
    await reload(de, 'entrega', 1, 0, '02-reload-freiburg')
    if (atlasRound) await atlas(fr, 'Odile espera a encomenda', '03-chegada-atlas')
    else if (mobile) {
      // A razão aparece antes de caminhar, sem usar o teleporte. A primeira
      // chegada a pé é a entrega, sem desvio de transporte no caminho.
      await atlasPreview(fr, 'Odile espera a encomenda', '02-motivo-atlas')
      await road(de, fr, 'entrega', 1, 0, '03-ida-pe')
    } else await rail(de, fr, 'entrega', 1, 0, '03')
    await reload(fr, 'entrega', 1, 0, '04-reload-saint-claire')
    if (!mobile) {
      await guideTo('ardoise-pain')
      await challenge('Seguir a etiqueta antiga até a padaria', 'O quiosque era um antigo depósito; o destino não é a padaria', 'pista', false)
      await photo('04-contratempo')
      await close()
      await guideTo('tsc-endereco-corrigido')
      await challenge('Ler o endereço corrigido de Odile', 'Receber a encomenda e entregar o pote para Yilmaz', 'entrega', false)
      await close()
      await guideTo('tsc-casier-cafe')
      await photo('05-marcel')
      await challenge('Entregar pelo Café de Marcel', 'Pôr a caixa no armário do café e retirar o pote de cima', 'volta', false)
    } else {
      await guideTo('tsc-banca-odile')
      await photo('05-odile')
      await challenge('Entregar o caixote a Odile', '', 'volta', true, true)
    }
    await photo('05-entrega-pot-de-mirabelles')
    await close()
    await reload(fr, 'volta', 0, 1, '05-reload-com-pote')
    if (atlasRound) await rail(fr, de, 'volta', 0, 1, '06')
    else if (mobile) await atlas(de, 'Frau Yilmaz espera o pote de Odile', '06-volta-atlas')
    else await road(fr, de, 'volta', 0, 1, '06-volta-pe')
    await guideTo('tsc-encomenda-banca')
    await challenge('Entregar o pote a Frau Yilmaz', 'O pote chegou e a encomenda encontrou a destinatária', 'fim')
    await photo('07-fecho-freiburg')
    await close()
    await reload(de, 'fim', 0, 0, '07-reload-concluida')
    assert.equal((await doc(runKey)).terminada, true)
    await atlas(fr, null, '08-chegada-atlas')
    await guideTo('tsc-banca-odile')
    await dialog.getByText(/Merci encore pour mes étiquettes/).waitFor()
    await photo('08-odile-lembra')
    await close()
    await mark('08-segunda-visita', 'fim', 0, 0)
    const frMemory = await doc('l-fr/rpg/npc/memoria'), deMemory = await doc('l-de/rpg/npc/memoria')
    assert.equal(frMemory.npcs['sc-odile'].favores.filter(f => f.id === id).length, 1)
    assert.equal(deMemory.npcs['frau-yilmaz'].favores.filter(f => f.id === id).length, 1)
    assert.equal(frMemory.npcs['frau-yilmaz'], undefined)
    assert.equal(deMemory.npcs['sc-odile'], undefined)
    if (!mobile) assert.equal(frMemory.npcs['sc-marcel'].favores.filter(f => f.id === id).length, 1)
    await page.evaluate(async () => { const m = await import('/src/lib/events.ts'); await m.flushEvents() })
    const events = await page.evaluate(id => Object.entries(localStorage).filter(([k]) => /^id:local\/l-(de|fr)\/events\//.test(k)).flatMap(([k, v]) =>
      (JSON.parse(v).events || []).filter(e => e.meta?.rpg === id).map(e => ({ key: k, id: e.id, item: e.item, lang: e.lang, hints: e.hints, meta: e.meta }))), id)
    assert.equal(new Set(events.map(e => e.id)).size, events.length)
    assert.equal(events.length, mobile ? 3 : 5)
    for (const e of events) {
      assert(e.key.startsWith('id:local/l-' + e.lang + '/'))
      assert.equal(e.lang, /tsc-retirar|tsc-fechar/.test(e.item) ? 'de' : 'fr')
      assert.equal(e.hints, mobile ? 1 : 0)
    }
    report.evidencias = events
    report.memoria = { de: deMemory, fr: frMemory }
    assert.equal(await doc('rpg/quest-relogio-esquecido'), null)
    assert.equal((await doc(invKey)).ops.filter(x => x.startsWith('quest:' + id)).length, 3)
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
    // Amostra local, não certificação física: compositor SwiftShader.
    report.fps = await page.locator(canvas).evaluate(async c => {
      const w = c.__worldConnected, start = performance.now(), frameStart = w.info.render.frame
      const intervals = []
      let last = start, lastFrame = frameStart, elapsed
      await new Promise(resolve => {
        const tick = t => {
          const n = w.info.render.frame
          if (n !== lastFrame) { intervals.push(t - last); last = t; lastFrame = n }
          elapsed = t - start
          if (elapsed < 6000) requestAnimationFrame(tick); else resolve()
        }
        requestAnimationFrame(tick)
      })
      const sorted = intervals.sort((a, b) => a - b), renderizados = w.info.render.frame - frameStart
      return { modo: w.quality(), segundos: elapsed / 1000, renderizados, fpsMedio: renderizados * 1000 / elapsed,
        p50ms: sorted[Math.floor(sorted.length * .5)] ?? null, p95ms: sorted[Math.floor(sorted.length * .95)] ?? null,
        medicao: 'delta de renderer.info.render.frame no Leve (amostra parada, software)' }
    })
    assert.deepEqual(errors, [])
    report.ok = true
    console.log(prefix, 'OK: jornada, memória, guarda de itens e cadernos verificados')
  } catch (e) {
    report.ok = false
    report.falha = String(e.stack || e)
    report.ultimoRender = await snapshot().catch(() => null)
    await photo('falha').catch(() => {})
    throw e
  } finally {
    await writeFile(join(out, prefix + '-jornada.json'), JSON.stringify(report, null, 2))
    await bounded(context.close())
  }
}
