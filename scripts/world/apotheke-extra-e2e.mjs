// Regra de visita (#327) e Artifact offline após build.
// NODE_PATH=/usr/lib/node_modules/playwright/node_modules CHROMIUM_PATH=…/chrome
// node scripts/world/apotheke-extra-e2e.mjs visita|artifact [origem] [evidencias]
import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { join } from 'node:path'

const require = createRequire(import.meta.url)
const { chromium } = require('playwright-core')
const [mode = 'artifact', origin = 'http://127.0.0.1:5167', output = 'docs/evidencias/issue-327'] = process.argv.slice(2)
assert(['visita', 'artifact'].includes(mode))
const offline = mode === 'artifact', code = offline ? 'de' : 'fr'
const key = `l-${code}/game/world-location`
const foreign = offline ? 'fr' : 'de'
const room = 'de-altstadt/apotheke', street = 'de-altstadt', france = 'fr-saint-claire'
const selector = 'canvas[aria-label^="Mundo conectado"]'
const artifactUrl = `${origin}/__apotheke_offline_327`
const artifact = offline ? await readFile('dist/artifact.html', 'utf8') : null
const artifactBytes = artifact ? Buffer.byteLength(artifact) : null
if (offline) assert(artifactBytes <= 16_000_000)
await mkdir(output, { recursive: true })
process.env.PW_TEST_SCREENSHOT_NO_FONTS_READY ||= '1'

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH,
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-dev-shm-usage'] })
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' })
  await context.addInitScript(({ code, foreign }) => {
    if (!localStorage.getItem('id:local/global')) localStorage.setItem('id:local/global', JSON.stringify({
      current: code, langs: { de: { status: code === 'de' ? 'focus' : 'later', level: 'A2' },
        fr: { status: code === 'fr' ? 'focus' : 'later', level: 'A1' }, en: { status: 'later', level: 'B2' } },
    }))
    if (!localStorage.getItem(`l-${code}/game/world-view`)) localStorage.setItem(`l-${code}/game/world-view`, 'beta')
    window.foreignAccess = []
    for (const method of ['getItem', 'setItem', 'removeItem']) {
      const original = Storage.prototype[method]
      Storage.prototype[method] = function (k, ...args) {
        const lang = k.match(/(?:^|\/)l-([a-z]{2})\//)?.[1]
        if (lang === foreign) window.foreignAccess.push([method, k])
        return original.call(this, k, ...args)
      }
    }
  }, { code, foreign })
  const page = await context.newPage()
  page.setDefaultTimeout(75_000)
  const errors = [], blocked = [], foreignAccess = []
  page.on('pageerror', e => errors.push(e.message))
  await page.route('**/*', route => {
    const url = new URL(route.request().url())
    if (offline && url.href === artifactUrl) return route.fulfill({ contentType: 'text/html; charset=utf-8', body: '<!doctype html><html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' + artifact + '</html>' })
    if (!offline && url.origin === new URL(origin).origin) return route.continue()
    blocked.push(url.href)
    return route.abort()
  })
  const button = name => page.getByRole('button', { name, exact: typeof name === 'string' })
  const prompt = id => page.locator(`.connected-world-prompt[data-target="${id}"]`)
  const save = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), key)
  async function storageCheck() {
    const seen = await page.evaluate(() => window.foreignAccess)
    foreignAccess.push(...seen)
    assert.deepEqual(seen, [])
  }
  async function ready(id) {
    await page.locator(selector).waitFor()
    if (!offline) await page.locator(selector).scrollIntoViewIfNeeded()
    await page.waitForFunction(({ key, id }) =>
      document.querySelector('.connected-transition')?.getAttribute('data-phase') === 'ready' &&
      JSON.parse(localStorage.getItem(key) || 'null')?.regionId === id, { key, id })
    await page.waitForFunction(() => Number(getComputedStyle(document.querySelector('.connected-transition')).opacity) < .01)
  }
  const photo = name => page.screenshot({ path: join(output, `${mode}-${name}.jpg`), quality: 83, scale: 'css' })
  const goto = offline ? `${artifactUrl}#jogar` : `${origin}/#campanha`
  await page.goto(goto, { waitUntil: 'domcontentloaded' })
  await ready(offline ? street : france)
  if (await button('Leve').getAttribute('aria-pressed') === 'false') await button('Leve').click()
  const original = await save()
  const study = await page.evaluate(() => Object.entries(localStorage).filter(([k]) => /\/(?:cards|events)\//.test(k)).sort())
  if (!offline) {
    await button('Mapa-múndi').click()
    const atlas = page.getByRole('dialog', { name: 'Mapa-múndi' })
    await atlas.getByRole('list', { name: 'Regiões' }).getByRole('button', { name: 'Alemanha', exact: true }).click()
    await atlas.getByRole('button', { name: 'Viajar', exact: true }).click()
    await ready(street)
  }
  await button(/Ir à .*Apotheke/).click()
  await prompt('door-apotheke').getByRole('button', { name: 'Entrar', exact: true }).click()
  await ready(room)
  const inside = await save()
  assert.equal(inside.placeId, room)
  assert.equal(inside.returns.at(-1).kind, 'door')
  if (!offline) assert.deepEqual(inside.returns.map(r => r.kind), ['visit', 'door'])
  await page.locator(selector).focus()
  await page.keyboard.down('d')
  try { await prompt('frau-vogel').getByRole('button', { name: 'Falar', exact: true }).waitFor() }
  finally { await page.keyboard.up('d') }
  await prompt('frau-vogel').getByRole('button', { name: 'Falar', exact: true }).click()
  const dialogue = page.getByRole('dialog', { name: 'Atendimento na Apotheke' })
  await dialogue.getByText('Guten Tag! Was kann ich für Sie tun?', { exact: true }).waitFor()
  await dialogue.getByRole('button', { name: /Eine Packung Taschentücher/ }).click()
  await dialogue.getByText('Gerne. Hier, bitte!', { exact: true }).waitFor()
  await dialogue.getByText('Claro. Aqui está!', { exact: true }).waitFor()
  if (!offline) await dialogue.getByText(/Visita cultural sem compra/).waitFor()
  const rect = await dialogue.boundingBox()
  assert(rect.y >= 0 && rect.y + rect.height <= 801, 'Painel precisa ficar no viewport, também na Campanha')
  await photo('atendimento')
  await page.keyboard.press('Escape')
  await dialogue.waitFor({ state: 'hidden' })
  const before = await save()
  await storageCheck()
  await page.reload({ waitUntil: 'domcontentloaded' })
  await ready(room)
  const restored = await save()
  assert.deepEqual(restored, before)
  await page.locator('.connected-arrival').waitFor({ state: 'hidden' })
  await photo('reload')
  if (offline) {
    await button('Ir à saída').click()
    await prompt('street').getByRole('button', { name: 'Sair', exact: true }).click()
    await ready(street)
    assert.deepEqual((await save()).point, restored.returns.at(-1).point)
  } else {
    await button('Voltar ao meu caderno').click()
    await ready(france)
    assert.deepEqual((await save()).point, original.point)
  }
  const final = await save()
  assert.deepEqual(final.returns, [])
  await storageCheck()
  assert.deepEqual(await page.evaluate(() => Object.entries(localStorage).filter(([k]) => /\/(?:cards|events)\//.test(k)).sort()), study)
  assert.equal(await page.evaluate(foreign => Object.keys(localStorage).includes(`l-${foreign}/game/world-location`), foreign), false)
  if (offline) assert(!blocked.some(url => /\/(?:world|src|assets)\//.test(new URL(url).pathname)), 'Kit ou painel pediu arquivo externo no Artifact')
  assert.deepEqual(errors, [])
  await writeFile(join(output, `${mode}.json`), JSON.stringify({ mode, code, artifactBytes, chromium: browser.version(),
    original, inside, before, restored, final, foreignAccess, errors, blocked: [...new Set(blocked)] }, null, 2) + '\n')
  console.log(mode, 'passou: atendimento offline, reload e retorno sem alterar dados de estudo')
  await context.close()
} finally { if (browser.isConnected()) await browser.close() }
