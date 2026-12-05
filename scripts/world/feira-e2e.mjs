// Com um preview local: npx -p playwright-core -c 'node scripts/world/feira-e2e.mjs http://localhost:4173'
// O segundo argumento, opcional, recebe uma captura. Com --praca, percorre o mundo em WebGL até a vitrine.
import assert from 'node:assert/strict'
import { existsSync, realpathSync } from 'node:fs'
import { createRequire } from 'node:module'
import { delimiter, dirname, join } from 'node:path'

const require = createRequire(import.meta.url)
const cli = process.env.PATH.split(delimiter).map(dir => join(dir, 'playwright-core')).find(existsSync)
const { chromium } = cli ? require(dirname(realpathSync(cli))) : require('playwright-core')
const args = process.argv.slice(2)
const plaza = args.includes('--praca')
const [url = 'http://127.0.0.1:4173', capture] = args.filter(arg => arg !== '--praca')
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH,
  args: plaza ? ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] : ['--disable-webgl'] })

async function visitWorkshop() {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  const button = name => page.getByRole('button', { name, exact: typeof name === 'string' })
  const click = name => button(name).click()
  const save = () => page.evaluate(() => JSON.parse(localStorage.getItem('id:local/rpg/aventura')))
  const openFair = async () => {
    await click('Campanha')
    await click('Visitar a feira das descobertas')
    await page.getByRole('dialog', { name: 'A feira das descobertas' }).waitFor()
  }

  await page.goto(url)
  await openFair()
  await click(/Receber o estojo/)
  assert(await button(/Comprar o visor/).isDisabled())
  await click(/Virar a ficha/)
  await click('Traduzir')
  await click(/Guardar a medida/)
  await click(/Procurar B 17/)
  await click(/Guardar a anotação/)
  await click(/Comparar as três/)
  await click('38 mm · gewölbt')
  await click(/Devolver o vidro ao molde/)
  await page.reload()
  await openFair()
  await click('38 mm · flach')

  await context.setOffline(true)
  await click('Girar o estojo com o calço')
  await click('Voltar à posição inicial e puxar o calço')
  await click('Girar o estojo um quarto de volta')
  await button('Encaixar o visor no aro').waitFor()
  if (capture) await page.getByRole('dialog').screenshot({ path: capture })
  await click('Encaixar o visor no aro')
  await click(/Ceder a bússola/)
  await click('Bolsa')
  await page.getByText('1 × Ausstellungskatalog').waitFor()
  await click('Diário')
  await click(/Abrir o arquivo fotográfico/)
  await click(/Abrir o envelope/)
  await click('71 B · Riss links unten')
  await click(/Recolocar a prova/)
  await click('B 17 · Riss rechts unten')
  await page.getByText(/segunda tiragem/).waitFor()
  await click('Conversar com Brandt')
  await page.getByText(/Ausstellung/).first().waitFor()
  await context.setOffline(false)
  await page.reload()
  await openFair()
  await click(/Abrir o arquivo fotográfico/)
  await page.getByText(/segunda tiragem/).waitFor()
  const s = await save()
  assert.equal(s.runs['feira-bussola'].no, 'exposta')
  assert.equal(s.runs['feira-fotografia'].no, 'catalogada')
  assert.equal(s.inv.items['foto-b17'], 1)
  assert.equal(s.inv.items['catalogo-b17'], 1)
  assert.equal(s.inv.items['bussola-b17'], undefined)
  assert.equal(s.provenance['foto-b17'].regiao, 'de-altstadt')
  assert.equal(s.provenance['catalogo-b17'].quest, 'feira-bussola')
  // O log de eventos é gravado em lotes. Verifica a entrega na fila persistente do W01.
  const fairEvents = () => Object.keys(localStorage).filter(k => k.includes('l-de/events/'))
    .flatMap(k => JSON.parse(localStorage.getItem(k)).events || []).filter(e => e.meta?.rpg?.startsWith('feira-'))
  await page.waitForFunction(() => Object.keys(localStorage).some(k => k.includes('l-de/events/') &&
    JSON.parse(localStorage.getItem(k)).events?.some(e => e.meta?.rpg === 'feira-fotografia')))
  const events = await page.evaluate(fairEvents)
  assert.equal(events.length, 2)
  assert(events.every(e => e.modality === 'read' && e.meta.tipo === 'assistida' && e.result === 'done'))

  await click('Voltar à praça')
  await click('Visitar a feira das descobertas')
  await click('Visitar a banca do relógio cuco')
  await page.getByRole('dialog', { name: 'O relógio cuco do Herr Brandt' }).waitFor()
  await click('Bolsa')
  await page.getByRole('listitem').filter({ hasText: 'Ausstellungskatalog' }).waitFor()
  assert.deepEqual(errors, [])
  console.log('Feira, arquivo e relógio compartilham a coleção. Duas leituras assistidas, retomada e restauração offline verificadas.')
}

async function visitPlaza() {
  const page = await browser.newPage({ viewport: { width: 820, height: 560 }, hasTouch: true })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  await page.addInitScript(() => {
    // A interface de observação do Three permite verificar a própria peça desenhada na banca.
    window.__THREE_DEVTOOLS__ = new EventTarget()
    window.fairScenes = []
    window.__THREE_DEVTOOLS__.addEventListener('observe', e => {
      if (e.detail.isScene) window.fairScenes.push(e.detail)
    })
  })
  await page.goto(url)
  await page.getByRole('button', { name: 'Campanha', exact: true }).click()
  await page.getByRole('button', { name: /^Jogar/ }).first().click()
  await page.getByRole('button', { name: /Minimapa/ }).click()
  await page.getByRole('button', { name: /Herr Brandt · Antiquário/ }).click()
  await page.getByRole('button', { name: 'Visitar a feira', exact: true }).click({ timeout: 125_000 })
  assert(await page.evaluate(() => window.fairScenes.some(scene => scene.getObjectByName('B 17')?.visible === false)))
  for (const name of [/Receber o estojo/, /Trocar o broche/, /^Puxar o calço/, /^Girar o estojo um quarto/,
    /Encaixar o visor/, /Ceder a bússola/, /Voltar à praça/]) {
    await page.getByRole('button', { name }).click()
  }
  await page.waitForFunction(() => window.fairScenes.some(scene => scene.getObjectByName('B 17')?.visible))
  if (capture) await page.screenshot({ path: capture })
  assert.deepEqual(errors, [])
  console.log('Percurso pelo minimapa e vitrine 3D verificados. A bússola passou a aparecer na banca após a exposição.')
}

try {
  if (plaza) await visitPlaza()
  else await visitWorkshop()
} finally {
  await browser.close()
}
