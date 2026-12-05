// Regressão da revisão #359: ocultar tradução não faz a escuta voltar a
// ser independente. UI real, save limpo, caminhada pelo guia do palco.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'

const { chromium } = createRequire(import.meta.url)('playwright-core')
const origin = process.argv[2] || 'http://127.0.0.1:5359'
assert(/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(origin), 'usar somente app local')
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, headless: true,
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--no-sandbox'] })
try {
  const context = await browser.newContext({ viewport: { width: 1000, height: 700 },
    deviceScaleFactor: 1, reducedMotion: 'reduce', serviceWorkers: 'block' })
  await context.addInitScript(() => {
    if (!localStorage.getItem('id:local/global')) localStorage.setItem('id:local/global', JSON.stringify({
      current: 'de', langs: { de: { status: 'focus', level: 'A1' } },
    }))
    localStorage.setItem('l-de/game/world-view', 'beta')
  })
  await context.route('**/*', r => new URL(r.request().url()).origin === origin ? r.continue() : r.abort())
  const page = await context.newPage()
  page.setDefaultTimeout(120_000)
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  const dialog = page.getByRole('dialog')
  const button = name => dialog.getByRole('button', { name, exact: true })
  const click = async locator => {
    await locator.waitFor({ state: 'visible' })
    await locator.click({ force: true }) // evita a espera de estabilidade do compositor SwiftShader
  }
  async function walk(id, action) {
    await click(page.getByRole('button', { name: 'Pistas e Bolsa', exact: true }))
    await click(dialog.locator(`[data-walk="${id}"]`))
    await click(button(action))
  }

  const quest = 'relogio-esquecido'
  async function evidence(edge, tipo, unit) {
    // Ler Run e log efetivamente gravados (fila durável ou lote W01).
    await page.waitForFunction(({ quest, edge }) => {
      const run = JSON.parse(localStorage.getItem('id:local/rpg/quest-' + quest) || 'null')
      return run?.evidencias.some(e => e.edge === edge || e.edge === edge + '-ajuda')
    }, { quest, edge })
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
    console.log(edge, 'Run:', saved.run[0].edge, saved.run[0].tipo, 'evento:', JSON.stringify(saved.events[0].meta), 'hints:', saved.events[0].hints)
    assert.equal(saved.run[0].tipo, tipo)
    assert.equal(saved.run[0].edge, tipo === 'assistida' ? edge + '-ajuda' : edge)
    const event = saved.events[0]
    assert.equal(event.lang, 'de')
    assert.equal(event.meta.tipo, tipo)
    assert.equal(event.meta.tentativas, 1)
    assert.equal(event.meta.unidades, unit)
    assert.equal(event.hints, tipo === 'assistida' ? 1 : 0)
  }

  await page.clock.setFixedTime(new Date(2026, 11, 5, 10, 50))
  await page.goto(origin + '/#jogar', { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => document.querySelector('canvas[aria-label^="Mundo conectado"]')?.__worldConnected?.region()?.id === 'de-altstadt')
  const light = page.getByRole('button', { name: 'Leve', exact: true })
  if (await light.getAttribute('aria-pressed') === 'false') await click(light)
  console.log('Mundo (beta) pronto; Chromium', browser.version(), 'SwiftShader por software')
  await walk('alto-falante-chegada', 'Escutar o anúncio de chegada')
  await click(button('Ler com tradução e seguir'))
  const gloss = dialog.getByText('Freiburg. Por favor, desçam aqui. Não esqueçam sua bagagem.', { exact: true })
  await gloss.waitFor({ state: 'visible' })
  await click(button('Tentar sem tradução'))
  await gloss.waitFor({ state: 'hidden' })
  if (process.env.RESELECT === '1') {
    await click(button('Voltar'))
    await click(button('Escutar o anúncio de chegada'))
    await gloss.waitFor({ state: 'hidden' })
    console.log('Voltou à lista e reabriu a mesma ação sem tradução visível')
  }
  await click(button('Descer e não esquecer a bagagem'))
  await click(button('Continuar'))
  await click(button('Voltar ao mundo'))
  await evidence('re-anuncio', 'assistida', 'de.A1.trem')

  // Controle negativo: uma nova interação sem ajuda continua independente.
  await walk('re-canhoto-47', 'Pegar e ler o canhoto no banco')
  await click(button('Na oficina Sommer'))
  await click(button('Continuar'))
  await click(button('Voltar ao mundo'))
  await evidence('re-canhoto', 'independente', 'de.A1.relogio')
  assert.deepEqual(errors, [])
  console.log('OK: ajuda preservada; nova leitura independente; sem erros de página.')
} finally {
  await browser.close()
}
