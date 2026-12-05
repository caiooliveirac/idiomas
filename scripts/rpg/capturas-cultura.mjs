// Evidência da #347, contra o aplicativo real, sem servidor de produção.
// npm run dev -- --host 127.0.0.1 --port 4175 --strictPort
// PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers node scripts/rpg/capturas-cultura.mjs
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { mkdir, writeFile } from 'node:fs/promises'

const require = createRequire((process.env.PLAYWRIGHT_ROOT || '/usr/lib/node_modules/playwright') + '/package.json')
const { chromium } = require('playwright')
const origem = process.env.SHOT_ORIGIN || 'http://127.0.0.1:4175'
const saida = process.env.SHOT_OUT || 'docs/evidencias/issue-347'
await mkdir(saida, { recursive: true })

const browser = await chromium.launch({ headless: true })
try {
  const ctx = await browser.newContext({ viewport: { width: 1100, height: 950 }, deviceScaleFactor: 1, timezoneId: 'UTC', serviceWorkers: 'block' })
  // Somente servidor local: nada de chamadas a provedores de voz, produção ou outros serviços.
  await ctx.route('**/*', route => route.request().url().startsWith(origem + '/') ? route.continue() : route.abort())
  await ctx.addInitScript(() => {
    localStorage.setItem('l-de/game/world-view', '2d')
    if (!localStorage.getItem('id:local/global')) {
      localStorage.setItem('id:local/global', JSON.stringify({ current: 'de', langs: { de: { status: 'focus', level: 'A2' } }, minutes: 60 }))
    }
    // Verifica a chamada de áudio sem exigir vozes instaladas no Chromium headless.
    window.culturaAudio = []
    speechSynthesis.speak = utterance => {
      window.culturaAudio.push({ texto: utterance.text, idioma: utterance.lang })
      utterance.onstart?.()
      utterance.onend?.()
    }
  })
  const page = await ctx.newPage()
  const erros = []
  page.on('pageerror', e => erros.push(e.message))
  const abrir = async iso => {
    await page.clock.setFixedTime(new Date(iso))
    if (page.url().startsWith(origem + '/')) await page.reload({ waitUntil: 'domcontentloaded' })
    else await page.goto(origem + '/#jogar', { waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: 'Aventura', exact: true }).click()
    await page.getByRole('button', { name: 'Cidade', exact: true }).click()
    const cultura = page.getByRole('region', { name: 'Freiburg: fatos e lendas' })
    await cultura.waitFor()
    await page.waitForFunction(d => {
      const save = JSON.parse(localStorage.getItem('id:local/rpg/cultura/vistos') || 'null')
      return save?.cidades?.['de-freiburg']?.dia === d
    }, iso.slice(0, 10))
    const ids = await cultura.locator('article').evaluateAll(xs => xs.map(x => x.dataset.fatoId))
    assert.equal(ids.length, 2)
    assert.equal(await cultura.getByRole('button', { name: 'Ouvir' }).count(), 2)
    assert.ok(await cultura.locator('a[href^="https://"]').count() >= 2)
    assert.equal(await cultura.locator('article > div[lang="de"]').count(), 2)
    for (const artigo of await cultura.locator('article').all()) {
      assert.match(await artigo.innerText(), /Fato documentado|Tradição|Lenda|Hipótese/)
      assert.ok(await artigo.locator('p.text-muted').count() >= 1)
    }
    return { cultura, ids }
  }
  const a = await abrir('2026-12-05T10:30:00Z')
  assert.ok(a.ids.some(id => id.startsWith('fato-fr-advento-')))
  await page.getByText('Freiburg, sábado, 5 de dezembro', { exact: false }).waitFor()
  await page.screenshot({ path: saida + '/advento-2026-12-05.png', animations: 'disabled' })
  assert.deepEqual((await abrir('2026-12-05T14:00:00Z')).ids, a.ids)

  const b = await abrir('2027-02-08T10:30:00Z')
  assert.ok(b.ids.some(id => id.startsWith('fato-fr-fasnet-')))
  assert.ok(b.ids.every(id => !a.ids.includes(id)))
  // Reabre no mesmo dia para a foto mostrar as duas entradas inteiras, sem o
  // bloco de novidades da primeira visita depois de dois meses de ausência.
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('id:local/rpg/cidade/visto') || 'null')?.data === '2027-02-08')
  const b2 = await abrir('2027-02-08T10:30:00Z')
  assert.deepEqual(b2.ids, b.ids)
  await page.getByText('Freiburg, segunda, 8 de fevereiro', { exact: false }).waitFor()
  await b2.cultura.scrollIntoViewIfNeeded()
  await page.screenshot({ path: saida + '/fasnet-2027-02-08.png', animations: 'disabled' })

  // Palavra tocável e botão de escuta usam a mesma interface do resto da Cidade.
  const card = b2.cultura.locator('article').first()
  const frase = await card.locator('p[lang="de"]').innerText()
  await card.getByRole('button', { name: 'Ouvir' }).click()
  await page.waitForFunction(() => window.culturaAudio.length > 0)
  const audio = await page.evaluate(() => window.culturaAudio.at(-1))
  assert.equal(audio.idioma, 'de-DE')
  assert.equal(audio.texto, frase)
  await card.locator('span.w').first().click()
  await page.getByRole('button', { name: 'Explicar rápido' }).waitFor()

  const save = await page.evaluate(() => JSON.parse(localStorage.getItem('id:local/rpg/cultura/vistos')))
  assert.deepEqual(save.cidades['de-freiburg'].hoje, b.ids)
  assert.ok([...a.ids, ...b.ids].every(id => save.cidades['de-freiburg'].vistos.includes(id)))
  assert.deepEqual(erros, [])
  const resultado = { advento: a.ids, fasnet: b.ids, mesmosIdsAoReabrir: true, palavraTocavel: true,
    audio: { idioma: audio.idioma, chamadaSimulada: true }, persistencia: save, errosJS: erros }
  await writeFile(saida + '/resultado.json', JSON.stringify(resultado, null, 2) + '\n')
  console.log(JSON.stringify(resultado, null, 2))
} finally {
  await browser.close()
}
