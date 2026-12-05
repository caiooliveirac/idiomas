// Smoke de entrada pelo Mundo conectado (render por software). Não é benchmark de FPS.
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'
const require = createRequire((process.env.PLAYWRIGHT_ROOT || '/usr/lib/node_modules/playwright') + '/package.json')
const { chromium } = require('playwright')
const origin = process.env.SHOT_ORIGIN || 'http://127.0.0.1:5426'
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 })
  await ctx.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort())
  await ctx.addInitScript(() => {
    localStorage.setItem('id:local/global', JSON.stringify({ current: 'fr', langs: { fr: { status: 'focus', level: 'B1' } } }))
    localStorage.setItem('l-fr/game/world-view', 'beta')
    Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 4 })
  })
  const p = await ctx.newPage()
  p.setDefaultTimeout(60000)
  const erros = []
  p.on('pageerror', e => erros.push(e.message))
  await p.goto(origin + '/#hoje', { waitUntil: 'domcontentloaded' })
  await p.getByRole('button', { name: 'Jogar', exact: true }).click()
  await p.locator('.connected-game-scene canvas').waitFor()
  await p.getByRole('button', { name: 'Aventura', exact: true }).click()
  await p.getByRole('heading', { name: 'Missões de Saint-Claire', exact: true }).waitFor()
  assert.equal(await p.locator('[data-missao^="ms-fr-"]').count(), 5)
  assert.deepEqual(erros, [])
  console.log('Mundo (beta) → Aventura → Diário: 5 missões francesas, sem erro JS.')
} finally { await browser.close() }
