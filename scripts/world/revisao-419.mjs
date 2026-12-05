// #419: passada independente, percorrendo a UI real. Não semeia Run, itens,
// posição, flags ou memória; só o perfil de idioma e a hora do calendário.
// Desktop: teclado (WASD, F/Enter, ativação de controles focados).
// Celular: eventos touchscreen e joystick por CDP. Diagnóstico somente leitura.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { createRequire } from 'node:module'

const { chromium } = createRequire(import.meta.url)('playwright-core')
const [origin = 'http://127.0.0.1:5419', out = 'docs/evidencias/issue-419'] = process.argv.slice(2)
assert(/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(origin), 'usar apenas app local')
const mobile = process.env.PROFILE === 'celular'
const prefix = mobile ? 'celular' : 'desktop'
const repro = process.env.REPRO || ''
const no = 'rpg/quest-relogio-esquecido', inv = 'rpg/inv', bonds = 'rpg/bonds'
const locKey = 'l-de/game/world-location'
const de = 'de-altstadt', fr = 'fr-saint-claire'
const room = de + '/werkstatt', fair = de + '/antiquariat-archiv'
const lib = fr + '/fr-bibliotheque', archive = fr + '/fr-archives', bakery = fr + '/fr-boulangerie'
const sel = 'canvas[aria-label^="Mundo conectado"]'
const timeout = 240_000
const dpr = Number(process.env.REVIEW_DPR || (mobile ? 1 : .7))
const samePoint = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) < .02
process.env.PW_TEST_SCREENSHOT_NO_FONTS_READY ||= '1'
await mkdir(out, { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium-1255/chrome-linux64/chrome',
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--no-sandbox'],
  headless: true,
})
const context = await browser.newContext({
  viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 },
  deviceScaleFactor: dpr, hasTouch: mobile, isMobile: mobile,
  reducedMotion: 'reduce', serviceWorkers: 'block',
})
await context.addInitScript(() => {
  if (!localStorage.getItem('id:local/global')) localStorage.setItem('id:local/global', JSON.stringify({
    current: 'de', langs: { de: { status: 'focus', level: 'A1' }, fr: { status: 'focus', level: 'B1' } },
  }))
  localStorage.setItem('l-de/game/world-view', 'beta')
})
await context.route('**/*', r => new URL(r.request().url()).origin === origin ? r.continue() : r.abort())
const page = await context.newPage()
page.setDefaultTimeout(timeout)
const errors = []
page.on('pageerror', e => { errors.push(e.message); console.error('PAGE ERROR', e.message) })
const report = { perfil: prefix, chromium: browser.version(), viewport: page.viewportSize(),
  gpu: 'SwiftShader (software, sem GPU física)', dpr, calendario: mobile ? '10/01/2027 22h → 11/01 11h (fora do evento)' : '05/12/2026 11h → 22h → 11h', passos: [], capturas: [], erros: errors }
const button = name => page.getByRole('button', { name, exact: typeof name === 'string' })
const dialog = page.getByRole('dialog')
const prompt = id => page.locator(`.connected-world-prompt[data-target="${id}"]`)
const doc = k => page.evaluate(k => JSON.parse(localStorage.getItem('id:local/' + k) || 'null'), k)
const location = () => page.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null'), locKey)
const snapshot = () => page.locator(sel).evaluate(c => {
  const d = c.__worldConnected
  return { region: d.region()?.id, point: d.point(), yaw: d.yaw(), checkpoint: d.checkpoint(), visit: d.drawnVisit(),
    remaining: d.path().length, quality: d.quality(), calls: d.info.render.calls, tris: d.info.render.triangles }
})
async function note(step, extra = {}) {
  const s = await snapshot()
  const r = await doc(no)
  const i = await doc(inv)
  report.passos.push({ step, region: s.region, point: s.point, checkpoint: s.checkpoint, run: r?.no || 'chegada (sem save)',
    flags: r?.flags || [], items: i?.items || {}, quality: s.quality, calls: s.calls, tris: s.tris, ...extra })
  if (process.env.REVIEW_STATE_OUT) await context.storageState({ path: process.env.REVIEW_STATE_OUT })
  console.log(prefix, step, s.region, r?.no || 'chegada')
}
async function activate(l) {
  await l.waitFor({ state: 'visible' })
  console.log(prefix, 'controle', (await l.innerText()).trim().slice(0, 100))
  const end = Date.now() + timeout
  while (!await l.isEnabled()) {
    if (Date.now() > end) throw Error('controle não habilitou')
    await page.waitForTimeout(120)
  }
  await l.evaluate(el => el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' }))
  if (!mobile) {
    await l.focus()
    assert(await l.evaluate(el => el === document.activeElement), 'controle não recebeu foco')
    await page.keyboard.press('Enter')
    return
  }
  for (let tries = 0; tries < 20; tries++) {
    const p = await l.evaluate(el => {
      const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2
      return { x, y, ok: el.contains(document.elementFromPoint(x, y)) }
    })
    if (p.ok) { await page.touchscreen.tap(p.x, p.y); return }
    await page.waitForTimeout(180)
  }
  throw Error('controle encoberto')
}
const hit = name => activate(button(name))
async function waitRegion(id, after = 0) {
  await page.waitForFunction(({ id, after, sel }) => {
    const d = document.querySelector(sel)?.__worldConnected
    return d?.region()?.id === id && d.drawnVisit() > after
  }, { id, after, sel }, { polling: 100 })
}
async function waitRun(node) {
  await page.waitForFunction(({ k, node }) => JSON.parse(localStorage.getItem('id:local/' + k) || 'null')?.no === node,
    { k: no, node }, { polling: 120 })
}
async function photo(name) {
  const file = prefix + '-' + name + '.jpg'
  // O compositor pode não entregar screenshot da página enquanto SwiftShader
  // está desenhando. Para vistas desktop ao vivo, registrar o próprio frame
  // WebGL (API DEV já existente); diálogos e celular incluem o HUD.
  if (!mobile && !await dialog.isVisible()) {
    const encoded = await page.locator(sel).evaluate(c => c.__worldConnected?.captureScene())
    assert(encoded?.startsWith('data:image/jpeg;base64,'))
    await writeFile(join(out, file), Buffer.from(encoded.split(',')[1], 'base64'))
    ;(report.framesCanvas ||= []).push(file)
  } else {
    await page.screenshot({ path: join(out, file), quality: 83, scale: 'css', animations: 'disabled', timeout: 45_000 })
  }
  report.capturas.push(file)
  console.log('SHOT', file)
}
async function windowDetail(name) {
  const file = prefix + '-' + name + '.jpg'
  // Close diagnóstico do próprio cenário (mesma câmera antes/depois).
  // Não altera avatar, colisão, estado ou interação; restaura câmera em seguida.
  const encoded = await page.locator(sel).evaluate(c => {
    const d = c.__worldConnected, cam = d.camera
    const old = { pos: cam.position.clone(), q: cam.quaternion.clone(), fov: cam.fov }
    try {
      cam.position.set(-29.6, 2.65, -9.1)
      cam.lookAt(-30.74, 1.35, -12.28)
      cam.fov = c.clientWidth < c.clientHeight ? 58 : 39
      cam.updateProjectionMatrix()
      return d.captureScene()
    } finally {
      cam.position.copy(old.pos); cam.quaternion.copy(old.q); cam.fov = old.fov
      cam.updateProjectionMatrix()
    }
  })
  assert(encoded?.startsWith('data:image/jpeg;base64,'))
  await writeFile(join(out, file), Buffer.from(encoded.split(',')[1], 'base64'))
  report.capturas.push(file)
  ;(report.detalhesDiagnosticos ||= []).push(file)
}
async function dismissSlow() {
  const b = button('Dispensar aviso de desempenho')
  if (await b.isVisible()) await activate(b)
}
async function walk(id) {
  await hit('Pistas e Bolsa')
  await activate(dialog.locator(`[data-walk="${id}"]`))
  await page.getByRole('dialog', { name: 'Pistas e Bolsa' }).waitFor({ state: 'hidden' })
  console.log(prefix, 'caminho iniciado', id)
}
async function talk(id) {
  console.log(prefix, 'ir ao alvo', id)
  await walk(id)
  await dialog.waitFor({ state: 'visible' })
}
async function close() {
  await hit('Voltar ao mundo')
  await dialog.waitFor({ state: 'hidden' })
}
async function interactDoor(id, label) {
  await prompt(id).waitFor({ state: 'visible' })
  // Esperar que a caminhada pela UI pare na soleira: o prompt então
  // representa de fato a porta, não um vizinho durante a aproximação.
  await page.waitForFunction(sel => document.querySelector(sel)?.__worldConnected?.path().length === 0, sel, { polling: 100 })
  if (mobile) await activate(prompt(id).getByRole('button', { name: label, exact: true }))
  else {
    await page.locator(sel).focus()
    await page.keyboard.press('f')
  }
}
async function door(label, id, dest, leave = false) {
  const v = (await snapshot()).visit
  await hit(label)
  console.log(prefix, 'caminhando', label)
  await interactDoor(id, leave ? 'Sair' : 'Entrar')
  await waitRegion(dest, v)
}
async function leave(dest, id = 'street') { await door('Ir à saída', id, dest, true) }
async function solve(action, next, response, keep = false) {
  await hit(action)
  await hit('Ler com tradução e seguir')
  await hit('Continuar com tradução')
  if (next) await waitRun(next)
  if (response) await dialog.getByText(response).first().waitFor()
  if (!keep) await close()
}
async function gesture(action, next, keep = false) {
  await hit(action)
  if (next) await waitRun(next)
  if (!keep) await close()
}
async function clock(hour, day = mobile ? 11 : 5, month = mobile ? 0 : 11, year = mobile ? 2027 : 2026) {
  await page.clock.setFixedTime(new Date(year, month, day, hour, 0))
  // O palco checa relógio a cada cinco segundos, sem alterar rotina/save.
  await page.waitForTimeout(5400)
}
async function reload(id, caption) {
  const before = (await snapshot()).checkpoint, r = await doc(no), i = await doc(inv), b = await doc(bonds)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await waitRegion(id)
  const after = await location()
  assert.equal(after.regionId, id)
  assert(samePoint(after.point, before.point), JSON.stringify({ before, after }))
  assert.deepEqual(after.returns, before.returns)
  assert.deepEqual(await doc(no), r)
  assert.deepEqual(await doc(inv), i)
  assert.deepEqual(await doc(bonds), b)
  await note(caption, { reload: true })
  await photo(caption)
}
async function movement() {
  const before = (await snapshot()).point
  if (!mobile) {
    await page.locator(sel).focus()
    await page.keyboard.down('w')
    try {
      await page.waitForFunction(({ before, sel }) => {
        const p = document.querySelector(sel).__worldConnected.point()
        return Math.hypot(p.x - before.x, p.z - before.z) >= .45
      }, { before, sel }, { polling: 100, timeout: 20_000 })
    } finally { await page.keyboard.up('w') }
  } else {
    const box = await page.locator('[aria-label="Controle de movimento"]').boundingBox()
    const cdp = await context.newCDPSession(page)
    const x = box.x + box.width / 2, y = box.y + box.height / 2
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: y - 28 }] })
    try {
      await page.waitForFunction(({ before, sel }) => {
        const p = document.querySelector(sel).__worldConnected.point()
        return Math.hypot(p.x - before.x, p.z - before.z) >= .45
      }, { before, sel }, { polling: 100, timeout: 20_000 })
    } finally {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await cdp.detach()
    }
  }
  const after = (await snapshot()).point
  assert(!samePoint(before, after), 'movimento manual não deslocou o avatar')
  await note('movimento-manual', { before, after, input: mobile ? 'joystick toque' : 'W' })
}
async function inspectEvents() {
  await page.evaluate(async () => { const m = await import('/src/lib/events.ts'); await m.flushEvents() })
  return page.evaluate(() => Object.entries(localStorage)
    .filter(([k]) => /^id:local\/l-(de|fr)\/events\//.test(k))
    .flatMap(([key, v]) => (JSON.parse(v).events || []).filter(e => e.meta?.rpg === 'relogio-esquecido')
      .map(e => ({ key, item: e.item, lang: e.lang, hints: e.hints, meta: e.meta }))))
}
async function studyDocs(lingua = 'de') {
  return page.evaluate(lingua => Object.fromEntries(Object.keys(localStorage)
    .filter(k => k.startsWith('id:local/l-' + lingua + '/') && !k.includes('/agent/summary') && !k.includes('/events/'))
    .sort().map(k => [k, localStorage.getItem(k)])), lingua)
}
async function rail(to, narrative, reloadCar = false) {
  await hit('Ir à estação')
  await dialog.locator('.rail-departures').waitFor()
  await photo((to === fr ? 'painel-ida' : 'painel-volta') + (narrative ? '-historia' : '-livre'))
  if (narrative) await solve(to === fr ? 'Ler o painel e embarcar' : 'Ouvir a partida e voltar a Freiburg',
    to === fr ? 'archives' : 'reencontro', null, true)
  else await hit('Embarcar para ' + (to === fr ? 'Saint-Claire' : 'Freiburg'))
  await page.locator('.rail-cabin').waitFor({ state: 'visible' })
  await dialog.getByText('Próxima parada · anúncio', { exact: true }).waitFor()
  await hit('Falar com passageiro')
  await page.waitForFunction(k => JSON.parse(localStorage.getItem(k) || 'null')?.rail?.trip?.detail === 'passenger', locKey)
  await photo((to === fr ? 'vagao-ida' : 'vagao-volta') + (narrative ? '-historia' : '-livre'))
  if (reloadCar) {
    const prev = await location(), r = await doc(no), i = await doc(inv)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.locator('.rail-cabin').waitFor()
    await page.waitForFunction(() => ![...document.querySelectorAll('.rail-footer button')].at(-1)?.disabled)
    assert.deepEqual((await location()).rail, prev.rail)
    assert.equal(await button('Falar com passageiro').getAttribute('aria-pressed'), 'true')
    assert.deepEqual(await doc(no), r)
    assert.deepEqual(await doc(inv), i)
    await note('reload-vagao')
    await photo('reload-vagao')
  }
  const before = (await snapshot()).visit
  await hit('Desembarcar')
  await waitRegion(to, before)
  const expected = to === fr ? { x: -2, z: 18.4 } : { x: -26, z: 9.5 }
  assert(samePoint((await snapshot()).point, expected))
  assert.equal((await location()).rail.trip, undefined)
  assert.equal((await doc('global')).current, 'de')
  await note(narrative ? 'trem-narrativo' : 'trem-livre')
  await photo((to === fr ? 'gare' : 'haltestelle-retorno') + (narrative ? '-historia' : '-livre'))
}
async function assistRegression() {
  // A leitura da transcrição de uma escuta é ajuda, mesmo se voltarmos à
  // lista de ações e abrirmos novamente a mesma escuta antes de responder.
  await talk('alto-falante-chegada')
  await hit('Escutar o anúncio de chegada')
  await hit('Ver o texto')
  await photo('anuncio-transcricao')
  await hit('Voltar')
  await hit('Escutar o anúncio de chegada')
  await hit('Descer e não esquecer a bagagem')
  await hit('Continuar')
  await waitRun('chegada')
  await dialog.getByText(/Auf der Bank/).waitFor()
  const events = await inspectEvents()
  const evidence = (await doc(no)).evidencias.find(e => e.edge.startsWith('re-anuncio'))
  const ev = events.find(e => e.item.endsWith('/re-anuncio'))
  report.ajuda = { evidence, ev }
  console.log('EVIDÊNCIA ANÚNCIO', JSON.stringify(report.ajuda))
  assert.equal(evidence.tipo, 'assistida', 'transcrição vista, mas Run registrou independente')
  assert.equal(ev.meta.tipo, 'assistida')
  assert.equal(ev.hints, 1)
  await close()
}

try {
  await page.clock.setFixedTime(mobile ? new Date(2027, 0, 10, 22, 0) : new Date(2026, 11, 5, 11, 0))
  await page.goto(origin + '/#jogar', { waitUntil: 'domcontentloaded' })
  await waitRegion(de)
  await dismissSlow()
  await movement()
  if (!repro) await photo('rua-inicial')
  if (!mobile || repro === 'ajuda') await assistRegression()
  if (repro === 'ajuda') { report.resultado = 'ok'; console.log('regressão de ajuda aprovada') }
  else {
    if (mobile) {
      const r = await doc(no), i = await doc(inv)
      await rail(fr, false, true)
      assert.deepEqual(await doc(no), r)
      assert.deepEqual(await doc(inv), i)
      const originPt = (await location()).returns.find(x => x.kind === 'visit')
      assert(originPt)
      await door('Ir à Archives · Saint-Claire', 'door-archives', archive)
      await reload(archive, 'reload-arquivo-visita')
      await hit('Voltar ao meu caderno')
      await waitRegion(de)
      assert(samePoint((await snapshot()).point, originPt.point), 'retorno ao caderno não restaurou a origem')
      assert.deepEqual(await doc(no), r)
      assert.deepEqual(await doc(inv), i)
      await note('visita-livre-retorno-exato', { origem: originPt })
    }
    await talk('re-canhoto-47')
    if (mobile) await solve('Pegar e ler o canhoto no banco', 'oficina')
    else {
      await hit('Pegar e ler o canhoto no banco')
      await hit('Na oficina Sommer')
      await hit('Continuar')
      await waitRun('oficina')
      assert.equal((await doc(no)).evidencias.at(-1).tipo, 'independente')
      await close()
    }
    // Abrir e conferir a mesma quest/janela, sem save de fixture.
    await hit('Pistas e Bolsa')
    await hit('Abrir Diário completo')
    await dialog.getByText(/Há relógios demais para contar/).waitFor()
    await hit('Bolsa')
    await hit('Inventário')
    await dialog.getByText('Abholschein Nr. 47', { exact: false }).first().waitFor()
    await photo('diario-mesmo-canhoto')
    await activate(dialog.getByRole('button', { name: 'Fechar (Esc)' }))
    await dialog.waitFor({ state: 'hidden' })
    await door('Ir à Uhrenwerkstatt Sommer', 'door-werkstatt', room)
    await photo('oficina-entrada')
    await movement()
    await reload(room, 'reload-oficina')
    if (!mobile) {
      await talk('frau-sommer')
      await solve('Perguntar sobre o relógio nº 47', 'porta')
      const r = await doc(no), i = await doc(inv), ev = await inspectEvents()
      // Repetir a conversa, agora que o objetivo mudou: pelo prompt local
      // (teclado F), sem reiniciar a quest nem receber outro relógio.
      // Aproximar mais um pouco por teclado se outra prop da bancada
      // ficou mais próxima que Sommer no ponto de conversa.
      for (let tries = 0; tries < 12 && !await prompt('frau-sommer').isVisible(); tries++) {
        const from = await snapshot()
        const { at, yaw } = await page.locator(sel).evaluate(c => {
          const r = c.__worldConnected.region()
          return { at: r.residents.find(n => n.id === 'frau-sommer').at, yaw: r.view.yaw }
        })
        const dx = at.x - from.point.x, dz = at.z - from.point.z
        const x = dx * Math.cos(yaw) - dz * Math.sin(yaw), z = -dx * Math.sin(yaw) - dz * Math.cos(yaw)
        const key = Math.abs(x) > Math.abs(z) ? (x > 0 ? 'd' : 'a') : (z > 0 ? 'w' : 's')
        await page.locator(sel).focus()
        await page.keyboard.down(key)
        try { await page.waitForTimeout(300) } finally { await page.keyboard.up(key) }
      }
      await prompt('frau-sommer').waitFor()
      await page.locator(sel).focus()
      await page.keyboard.press('f')
      await dialog.waitFor()
      assert.equal(await button('Perguntar sobre o relógio nº 47').count(), 0)
      await photo('sommer-repetida')
      await close()
      assert.deepEqual(await doc(no), r)
      assert.deepEqual(await doc(inv), i)
      assert.deepEqual(await inspectEvents(), ev)
      await note('repeticao-sem-recompensa')
    }
    await leave(de)
    assert(samePoint((await snapshot()).point, { x: -28.5, z: -10.1 }))
    await photo('oficina-calcada')
    await windowDetail('vitrine-antes')
    if (mobile) {
      await talk('campainha')
      await gesture('Tocar a campainha dos fundos', 'porta')
    }
    // Completar a inscrição no Diário e verificar a ponte Diário -> palco.
    await hit('Pistas e Bolsa')
    await hit('Abrir Diário completo')
    await hit('Ler a inscrição sob a tampa')
    await hit('Mostrar tradução')
    await hit('Voltar')
    await hit('Ler a inscrição sob a tampa')
    await hit('Mais um minuto')
    await hit('Continuar')
    await page.waitForFunction(k => JSON.parse(localStorage.getItem('id:local/' + k) || 'null')?.flags.includes('re-gravura-lida'), no)
    assert.equal((await doc(no)).evidencias.find(e => e.edge.startsWith('re-gravura')).tipo, 'assistida')
    await activate(dialog.getByRole('button', { name: 'Fechar (Esc)' }))
    await dialog.waitFor({ state: 'hidden' })
    await hit('Pistas e Bolsa')
    await hit('Examinar na Bolsa')
    await dialog.getByText('Une minute encore', { exact: true }).waitFor()
    assert.equal(await button('Ler a inscrição sob a tampa').count(), 0)
    await photo('gravura-compartilhada')
    await close()

    await hit('Ir à Leseraum')
    await prompt('brandt-leseraum-porta').waitFor()
    await photo('porta-feira')
    if (mobile) {
      const r = await doc(no), before = (await snapshot()).visit
      await interactDoor('brandt-leseraum-porta', 'Ler aviso · fechada')
      await dialog.getByText(/Leseraum geschlossen/).waitFor()
      assert.equal((await snapshot()).visit, before)
      assert.deepEqual(await doc(no), r)
      await photo('feira-fechada-aviso')
      await hit('Ir à caixa externa')
      await dialog.waitFor()
      await solve('Ler a cópia na caixa externa (nº 47)', 'trem')
      await note('rota-copia-fechada')
      await clock(11)
    } else {
      const before = (await snapshot()).visit
      await interactDoor('brandt-leseraum-porta', 'Entrar')
      await waitRegion(fair, before)
      await waitRun('leseraum')
      await photo('sala-feira-aberta')
      await clock(22)
      await talk('reparaturbuch-1987')
      await solve('Ler o registro nº 47', 'trem')
      await leave(de, 'saida-leseraum')
      await note('feira-encerrou-dentro-saida-livre')
      await clock(11)
    }
    assert.equal((await doc(inv)).items['re-canhoto-47'], undefined)
    assert.equal((await doc(inv)).items['re-registro-47'], 1)
    await rail(fr, true, !mobile)
    await reload(fr, 'reload-saint-claire')
    await dismissSlow()
    const deBefore = await studyDocs(), deEvents = (await inspectEvents()).filter(e => e.lang === 'de')
    const frLoc = await page.evaluate(() => localStorage.getItem('l-fr/game/world-location'))
    const profile = (await doc('global')).langs
    await page.waitForTimeout(16_000)
    assert.deepEqual(await studyDocs(), deBefore)
    // Exploração opcional: abrir álbum, sair SEM virar a foto, depois
    // reentrar e descobrir. O objetivo deve voltar ao arquivo na saída.
    await door('Ir à Bibliothèque', 'door-bibliotheque', lib)
    await talk('album-fotos')
    await gesture('Visitar a biblioteca e o álbum', 'album')
    await leave(fr)
    assert.equal((await doc(no)).no, 'archives', 'sair fisicamente do álbum opcional não voltou ao arquivo')
    await note('album-opcional-saida')
    if (!mobile) {
      await door('Ir à Bibliothèque', 'door-bibliotheque', lib)
      await talk('album-fotos')
      await gesture('Visitar a biblioteca e o álbum', 'album')
      await talk('photo-quai-verso')
      await solve('Virar a foto e levar uma cópia', 'archives')
      await leave(fr)
    }
    await door('Ir à Archives · Saint-Claire', 'door-archives', archive)
    await photo('arquivo')
    await talk('nadia')
    await solve('Perguntar a Nadia por Élise', 'boulangerie')
    await leave(fr)
    await door('Ir à Boulangerie', 'door-boulangerie', bakery)
    await photo('padaria')
    await talk('lucie')
    await solve('Pedir licença para ler a carta', 'carta')
    await talk('re-lettre-elise')
    await solve('Ler a carta de Élise', 'carta')
    await talk('mesa-choix')
    await photo('escolha')
    await gesture(mobile ? /Empréstimo a Sommer/ : /Fica com Lucie/, 'retour')
    await leave(fr)
    assert.deepEqual(await studyDocs(), deBefore)
    assert.deepEqual((await inspectEvents()).filter(e => e.lang === 'de'), deEvents)
    assert.deepEqual((await doc('global')).langs, profile)
    assert.equal(await page.evaluate(() => localStorage.getItem('l-fr/game/world-location')), frLoc)
    report.isolamento = { documentosDe: Object.keys(deBefore), eventosDeIguais: deEvents, perfilIgual: true, locFrIgual: true }
    await rail(de, true)
    assert.deepEqual((await inspectEvents()).filter(e => e.lang === 'de'), deEvents)
    await door('Ir à Uhrenwerkstatt Sommer', 'door-werkstatt', room)
    await talk('frau-sommer')
    const ending = mobile ? 'vitrine' : 'familia'
    await solve(mobile ? 'Entregar carta e relógio' : 'Entregar a carta de Élise', 'fim-' + ending, 'Reencontro concluído', true)
    await photo('reencontro-' + ending)
    await close()
    const r = await doc(no), i = await doc(inv)
    assert(r.terminada)
    assert.equal(i.items['re-taschenuhr-47'], undefined)
    assert.equal(i.items['re-lettre-elise'], undefined)
    assert.equal(i.items['re-fahrkarte'], undefined)
    assert(r.flags.includes(mobile ? 're-emprestimo-vitrine' : 're-devolucao-familia'))
    assert(!r.flags.includes(mobile ? 're-devolucao-familia' : 're-emprestimo-vitrine'))
    await note('conclusao-' + ending)
    // O café é opcional e exige a presença de Sommer: à noite a cadeira
    // continua sendo visita livre, mas não cria um encontro inexistente.
    await clock(22)
    await hit('Pistas e Bolsa')
    await dialog.locator('[data-walk="zweiter-stuhl"]').waitFor({ state: 'detached', timeout: 20_000 })
    await activate(dialog.getByRole('button', { name: 'Fechar (Esc)' }))
    await clock(11)
    await talk('zweiter-stuhl')
    await gesture('Sentar para o café com Frau Sommer', null)
    assert((await doc(bonds)).bonds['frau-sommer'].memoria.some(m => m.fato === 're-cafe-tomado'))
    await leave(de)
    assert(samePoint((await snapshot()).point, { x: -28.5, z: -10.1 }))
    await windowDetail('vitrine-depois')
    await talk('vitrine-sommer')
    await dialog.getByText(mobile ? /Une minute encore/ : /Hanna/).first().waitFor()
    await photo('vitrine-' + ending)
    await close()
    await reload(de, 'reload-vitrine')
    assert.deepEqual(await doc(no), r)
    assert.deepEqual(await doc(inv), i)
    report.eventos = await inspectEvents()
    assert(report.eventos.some(e => e.lang === 'fr' && e.item.endsWith('/re-carta')))
    assert(report.eventos.every(e => e.key.startsWith('id:local/l-' + e.lang + '/')))
    assert.deepEqual(errors, [])
    report.resultado = 'ok'
  }
} catch (e) {
  report.resultado = 'falhou'
  report.erro = String(e.stack || e)
  console.error(e)
  if (process.env.REVIEW_STATE_OUT) await context.storageState({ path: process.env.REVIEW_STATE_OUT }).catch(() => {})
  try { console.error('UI', await page.locator('body').innerText({ timeout: 3000 })); await note('falha'); await photo('falha') } catch {}
  process.exitCode = 1
} finally {
  await writeFile(join(out, prefix + (repro ? '-' + repro : '') + '-revisao.json'), JSON.stringify(report, null, 2) + '\n')
  await browser.close()
}
