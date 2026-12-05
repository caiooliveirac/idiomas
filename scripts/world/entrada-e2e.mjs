// NODE_PATH apontando para playwright-core e CHROMIUM_PATH são opcionais.
// node scripts/world/entrada-e2e.mjs http://localhost:4173 [diretorio-das-capturas]
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'

const require = createRequire(import.meta.url)
const { chromium } = require('playwright-core')
const [origin = 'http://127.0.0.1:4173', captures] = process.argv.slice(2)
if (captures) mkdirSync(captures, { recursive: true })

async function play(mobile) {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH,
    args: mobile ? ['--disable-webgl'] : ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] })
  try {
    const viewport = mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 }
    const context = await browser.newContext({ viewport, hasTouch: mobile, isMobile: mobile, reducedMotion: 'reduce' })
    // Usa o perfil gráfico leve do motor quando o Chromium do CI renderiza por software.
    await context.addInitScript(() => Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 2 }))
    const page = await context.newPage()
    page.setDefaultTimeout(45_000)
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    const menu = page.getByRole('button', { name: 'Menu do jogo', exact: true })
    const dialog = name => page.getByRole('dialog', { name, exact: true })
    const open = async name => {
      await menu.click()
      await dialog('Menu do jogo').getByRole('button', { name }).click()
    }
    await page.goto(origin)
    await menu.waitFor()
    const world = page.locator(mobile ? '.game-fallback' : 'section.hud-full').first()
    await world.waitFor()
    const rect = await world.boundingBox()
    assert.deepEqual([rect.x, rect.y, rect.width, rect.height], [0, 0, viewport.width, viewport.height])
    assert.equal(await page.getByRole('navigation', { name: 'Seções' }).count(), 0)
    if (!mobile) await page.getByText('Montando a cidade…', { exact: true }).waitFor({ state: 'hidden' })
    if (captures && !mobile) await page.screenshot({ path: join(captures, 'cidade.png') })
    await open(/^Árvore de habilidades/)
    const tree = dialog('Árvore de habilidades')
    await tree.getByRole('tab', { name: 'Ouvir' }).click()
    await tree.getByRole('button', { name: /Estágio 3/ }).click()
    await tree.getByRole('heading', { name: 'Sem Legenda' }).waitFor()
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
    if (mobile && captures) await page.screenshot({ path: join(captures, 'habilidades-mobile.png') })
    await tree.getByRole('button', { name: /Fechar/ }).click()
    await open(/^Níveis e ficha/)
    await dialog('Ficha do personagem').waitFor()
    await page.keyboard.press('Escape')
    await open(/^Mapa\b/)
    await page.getByRole('dialog').waitFor()
    await page.keyboard.press('Escape')
    await open(/^Meu caderno/)
    await page.waitForURL(/#hoje$/)
    await page.getByRole('banner').getByRole('button', { name: 'Jogar', exact: true }).click()
    await menu.waitFor()
    await open(/^Sair para a Campanha/)
    await page.waitForURL(/#campanha$/)
    await page.getByRole('heading', { name: 'Campanha', exact: true }).waitFor()
    await page.reload()
    await page.getByRole('heading', { name: 'Campanha', exact: true }).waitFor()
    await page.goto(new URL('/?aba=estudar', origin).href)
    await page.waitForURL(/#hoje$/)
    assert.deepEqual(errors, [])
    console.log(mobile ? '390 × 844, WebGL indisponível: passou.' : '1280 × 800, mundo 3D: passou.')
  } finally { await browser.close() }
}
await play(true)
await play(false)
