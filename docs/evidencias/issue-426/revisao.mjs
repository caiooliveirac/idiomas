// Regressões da revisão do PR #426, pela UI real e pelos saves locais.
// Rodar contra Vite em desenvolvimento: o diagnóstico de posição do canvas
// (__townsfolk / __worldConnected) só existe em DEV.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
const require = createRequire((process.env.PLAYWRIGHT_ROOT || '/usr/lib/node_modules/playwright') + '/package.json')
const { chromium } = require('playwright')
const origin = process.env.SHOT_ORIGIN || 'http://127.0.0.1:5426'
assert.match(origin, /^http:\/\/(127\.0\.0\.1|localhost):\d+$/)
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })

async function scenario(name, hour, run) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce', timezoneId: 'UTC', serviceWorkers: 'block' })
  await context.route('**/*', r => new URL(r.request().url()).origin === origin ? r.continue() : r.abort())
  await context.addInitScript(() => {
    localStorage.setItem('id:local/global', JSON.stringify({ current: 'de', langs: { de: { status: 'focus', level: 'A1' } } }))
    localStorage.setItem('l-de/game/world-view', 'beta')
    localStorage.setItem('id:local/rpg/inv', JSON.stringify({ items: { erdbeeren: 1 }, ops: ['seed-revisao-426'] }))
    Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 4 })
  })
  const page = await context.newPage()
  await page.clock.setFixedTime(new Date(`2026-12-05T${hour}:00Z`))
  page.setDefaultTimeout(90000)
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  try {
    await page.goto(origin + '/#jogar', { waitUntil: 'domcontentloaded' })
    await page.waitForFunction(() => document.querySelector('canvas[aria-label^="Mundo conectado"]')?.__worldConnected?.region()?.id === 'de-altstadt')
    console.log(name + ' · praça carregada')
    await run(page)
    assert.deepEqual(errors, [])
    console.log(name + ': OK (sem erro JS)')
  } catch (e) {
    console.error(name, await page.locator('body').innerText().catch(() => ''))
    throw e
  } finally { await context.close() }
}
const button = (page, name) => page.getByRole('button', { name, exact: true })
const click = async (locator) => {
  await locator.waitFor({ state: 'visible' })
  await locator.click({ force: true })
}

async function walk(page, target, action) {
  await click(button(page, 'Pistas e Bolsa'))
  await click(page.getByRole('dialog').locator(`[data-walk="${target}"]`))
  await click(button(page.getByRole('dialog'), action))
}

async function evidence(page, edge, tipo, attempts) {
  const quest = 'relogio-esquecido'
  await page.waitForFunction(edge => {
    const run = JSON.parse(localStorage.getItem('id:local/rpg/quest-relogio-esquecido') || 'null')
    return run?.evidencias.some(e => e.edge === edge || e.edge === edge + '-ajuda')
  }, edge)
  const saved = await page.evaluate(({ quest, edge }) => {
    const run = JSON.parse(localStorage.getItem('id:local/rpg/quest-' + quest))
    const pending = JSON.parse(localStorage.getItem('id:evq:local') || '[]')
    const chunks = Object.keys(localStorage).filter(k => k.startsWith('id:local/l-de/events/'))
      .flatMap(k => JSON.parse(localStorage.getItem(k)).events)
    const events = [...new Map([...chunks, ...pending].map(e => [e.id, e])).values()]
    return { run: run.evidencias.filter(e => e.edge === edge || e.edge === edge + '-ajuda'),
      events: events.filter(e => e.kind === 'roleplay_turn' && e.item === quest + '/' + edge) }
  }, { quest, edge })
  assert.equal(saved.run.length, 1)
  assert.equal(saved.events.length, 1)
  assert.equal(saved.run[0].tipo, tipo)
  assert.equal(saved.run[0].edge, tipo === 'assistida' ? edge + '-ajuda' : edge)
  assert.equal(saved.events[0].meta.tipo, tipo)
  assert.equal(saved.events[0].meta.tentativas, attempts)
  assert.equal(saved.events[0].hints, tipo === 'assistida' ? 1 : 0)
  console.log(edge, saved.run[0].edge, JSON.stringify(saved.events[0].meta))
}

try {
  await scenario('4810947535 · memória após fechar Diário', '20:30', async page => {
    const canvas = page.locator('canvas[aria-label^="Mundo conectado"]')
    const hud = page.getByRole('group', { name: 'Hora do jogo' })
    await hud.getByRole('button', { name: 'Noite' }).waitFor()
    await page.waitForFunction(() => {
      const c = document.querySelector('canvas[aria-label^="Mundo conectado"]')
      return c?.__townsfolk?.snapshot()?.visible.some(v => v.id === 'hannah-becker')
        && !document.querySelector('[aria-label="Hora do jogo"] button[disabled]')
    })

    // O mundo já carregou a memória vazia. Nome, favor e presente são escritos
    // pelo Diário; não recarregar o app nem alternar modo/região antes de conversar.
    await click(button(page, 'Pistas e Bolsa'))
    await click(button(page.getByRole('dialog'), 'Abrir Diário completo'))
    await button(page.getByRole('dialog'), 'Cidade').click()
    await page.getByRole('dialog').getByRole('button', { name: 'Herr Ruf', exact: true }).first().click()
    const ficha = page.getByRole('article', { name: 'Ficha de Herr Ruf' })
    await button(ficha, 'Conversar').click()
    const conversa = page.locator('section[aria-label="Conversa com Herr Ruf"]')
    await conversa.getByPlaceholder('Ex.: Ana, Lucas…').fill('Helena')
    await button(conversa, 'Dizer meu nome').click()
    await conversa.getByText('Memória atualizada:', { exact: false }).waitFor()
    await conversa.getByRole('button', { name: /Ist der Münsterplatz abends ruhig/ }).click()
    await conversa.getByText('Herr Ruf responde').waitFor()
    await conversa.getByRole('button', { name: /Man sieht das Licht/ }).click()
    await conversa.getByText('Favor concluído').waitFor()
    await conversa.getByRole('button', { name: /Dar morangos/ }).click()
    await conversa.getByText('Presente entregue').waitFor()
    const readSave = () => page.evaluate(() => ({
      npcs: JSON.parse(localStorage.getItem('id:local/l-de/rpg/npc/memoria')).npcs,
      inv: JSON.parse(localStorage.getItem('id:local/rpg/inv')),
    }))
    const before = await readSave()
    const npcBefore = before.npcs['cidade-res-ruf']
    assert.equal(npcBefore.nomeJogador, 'Helena')
    assert.equal(npcBefore.presentes.length, 1)
    assert.equal(npcBefore.favores.length, 1)
    assert.equal(before.inv.items.erdbeeren ?? 0, 0)
    console.log('Nome, favor e presente gravados no Diário; fechando sem reload.')
    await button(page.getByRole('dialog'), 'Fechar (Esc)').click()
    await page.getByRole('dialog').waitFor({ state: 'hidden' })
    await page.waitForFunction(() => !document.querySelector('[aria-label="Hora do jogo"] button[disabled]') &&
      !document.querySelector('canvas[aria-label^="Mundo conectado"]').closest('[inert]'))
    // Conversar com outra moradora da praça: a escrita do documento inteiro
    // não pode apagar os fatos de Herr Ruf. A projeção 3D do
    // diagnóstico DEV só calcula o pixel do clique no corpo da Hannah.
    await canvas.scrollIntoViewIfNeeded()
    const pixel = await canvas.evaluate(c => {
      const p = c.__townsfolk.snapshot().visible.find(v => v.id === 'hannah-becker')
      const cam = c.__worldConnected.camera, rect = c.getBoundingClientRect()
      const q = cam.position.clone().set(p.at.x, 1.1, p.at.z).project(cam)
      return { x: rect.left + (q.x + 1) * rect.width / 2, y: rect.top + (1 - q.y) * rect.height / 2 }
    })
    await page.mouse.click(pixel.x, pixel.y)
    const card = page.locator('div[aria-live="polite"]').filter({ hasText: 'Hannah Becker' }).filter({ has: page.getByRole('button', { name: 'Fechar diálogo' }) })
    await card.waitFor()
    const greeting = await card.innerText()
    const after = await readSave()
    assert.deepEqual(after.npcs['cidade-res-ruf'], npcBefore)
    assert.equal(after.npcs['hannah-becker'].encontros, 1)
    assert.match(after.npcs['hannah-becker'].ultimaConversa.assunto, /Encontro em/)
    assert.deepEqual(after.inv, before.inv)
    console.log('Nome, favor, presente e Bolsa preservados; novo encontro gravado. Saudação:', greeting.replace(/\n/g, ' '))
  })

  const annonce = 'Escutar o anúncio de chegada'
  const canhoto = 'Pegar e ler o canhoto no banco'
  await scenario('4810947540 · tradução dentro de Challenge', '10:50', async page => {
    const b = name => button(page.getByRole('dialog'), name)
    await walk(page, 'alto-falante-chegada', annonce)
    await click(b('Mostrar tradução'))
    await page.getByRole('dialog').getByText('Freiburg. Por favor, desçam aqui. Não esqueçam sua bagagem.', { exact: true }).waitFor()
    await click(b('Voltar')); await click(b(annonce))
    await click(b('Descer e não esquecer a bagagem')); await click(b('Continuar'))
    await click(b('Voltar ao mundo'))
    await evidence(page, 're-anuncio', 'assistida', 1)

    // Controle negativo: outra ação não herda marcas da anterior.
    await walk(page, 're-canhoto-47', canhoto)
    await click(b('Na oficina Sommer')); await click(b('Continuar')); await click(b('Voltar ao mundo'))
    await evidence(page, 're-canhoto', 'independente', 1)
  })

  await scenario('4810947540 · transcrição e erros em reaberturas', '10:50', async page => {
    const b = name => button(page.getByRole('dialog'), name)
    await walk(page, 'alto-falante-chegada', annonce)
    await click(b('Ver o texto')); await click(b('Voltar')); await click(b(annonce))
    await click(b('Descer e não esquecer a bagagem')); await click(b('Continuar')); await click(b('Voltar ao mundo'))
    await evidence(page, 're-anuncio', 'assistida', 1)
    await walk(page, 're-canhoto-47', canhoto)
    for (const wrong of ['No arquivo da prefeitura', 'Na estação de trem']) {
      await click(b(wrong)); await click(b('Voltar')); await click(b(canhoto))
    }
    await click(b('Na oficina Sommer')); await click(b('Continuar')); await click(b('Voltar ao mundo'))
    await evidence(page, 're-canhoto', 'assistida', 3)
  })

  await scenario('4810947540 · erro seguido da tradução do painel', '10:50', async page => {
    const b = name => button(page.getByRole('dialog'), name)
    await walk(page, 'alto-falante-chegada', annonce)
    await click(b('Ficar no trem com a bagagem')); await click(b('Voltar')); await click(b(annonce))
    await b('Ler com tradução e seguir').click()
    await b('Continuar com tradução').click()
    await click(b('Voltar ao mundo'))
    await evidence(page, 're-anuncio', 'assistida', 2)
  })
} finally { await browser.close() }
