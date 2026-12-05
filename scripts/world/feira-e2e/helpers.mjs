// Helpers compartilhados pelos cenários E2E da Feira de Freiburg.
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, readFileSync, realpathSync } from 'node:fs'
import { createRequire } from 'node:module'
import { delimiter, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
export const FIXTURES_DIR = join(HERE, 'fixtures')

export class SkipScenarioError extends Error {
  constructor(motivo) {
    super(motivo)
    this.name = 'SkipScenarioError'
    this.motivo = motivo
  }
}

export class KnownRuntimeFailureError extends Error {
  constructor({ id, resumo, passos, esperado, observado }) {
    super(`${resumo} | Esperado: ${esperado} | Observado: ${observado}`)
    this.name = 'KnownRuntimeFailureError'
    this.bug = { id, resumo, passos, esperado, observado }
  }
}

export function loadChromium() {
  const require = createRequire(import.meta.url)
  const pathDirs = (process.env.PATH || '').split(delimiter).filter(Boolean)
  for (const bin of ['playwright-core', 'playwright']) {
    const cli = pathDirs.map(dir => join(dir, bin)).find(existsSync)
    if (cli) {
      try {
        const mod = require(dirname(realpathSync(cli)))
        if (mod?.chromium) return mod.chromium
      } catch { /* tenta próximo candidato */ }
    }
  }
  const candidates = [
    'playwright-core',
    'playwright',
    '/usr/lib/node_modules/playwright/node_modules/playwright-core',
    '/usr/lib/node_modules/playwright-core',
    '/usr/lib/node_modules/playwright',
  ]
  for (const candidate of candidates) {
    try {
      const mod = require(candidate)
      if (mod?.chromium) return mod.chromium
    } catch { /* tenta próximo candidato */ }
  }
  throw new Error('Não encontrei playwright-core. Execute com `npx -p playwright-core -c ...` ou instale playwright-core.')
}

export async function launchBrowser(chromium, { webgl = false } = {}) {
  const args = webgl
    ? ['--enable-unsafe-swiftshader', '--use-angle=swiftshader']
    : ['--disable-webgl']
  return chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args })
}

export async function withContext(browser, opts, fn) {
  const {
    viewport = { width: 390, height: 844 },
    isMobile = true,
    hasTouch = true,
    deviceScaleFactor = 1,
    permissions = [],
    ...rest
  } = opts || {}
  const context = await browser.newContext({ viewport, isMobile, hasTouch, deviceScaleFactor, permissions, ...rest })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', err => errors.push(err.message))
  try {
    return await fn({ context, page, errors })
  } finally {
    await context.close()
  }
}

export const button = (page, name) => page.getByRole('button', { name, exact: typeof name === 'string' })
export const click = (page, name, opts) => button(page, name).click(opts)

export function loadFixture(name) {
  const file = join(FIXTURES_DIR, name.endsWith('.json') ? name : `${name}.json`)
  return JSON.parse(readFileSync(file, 'utf8'))
}

// Semeia localStorage apenas na primeira carga da aba (preserva alterações após page.reload()).
export async function seedStorageOnce(page, entries) {
  await page.addInitScript(items => {
    if (sessionStorage.getItem('__e2e_seeded')) return
    sessionStorage.setItem('__e2e_seeded', '1')
    for (const [key, value] of Object.entries(items)) {
      localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value))
    }
  }, entries)
}

export async function installThreeHook(page) {
  await page.addInitScript(() => {
    window.__THREE_DEVTOOLS__ = new EventTarget()
    window.fairScenes = []
    window.__THREE_DEVTOOLS__.addEventListener('observe', e => {
      if (e.detail?.isScene) window.fairScenes.push(e.detail)
    })
  })
}

export async function readSave(page) {
  return page.evaluate(() => {
    const raw = localStorage.getItem('id:local/rpg/aventura')
    return raw ? JSON.parse(raw) : null
  })
}

export async function readDeEvents(page, { includeQueue = true } = {}) {
  return page.evaluate(withQueue => {
    const flushed = Object.keys(localStorage)
      .filter(k => k.includes('l-de/events/'))
      .flatMap(k => JSON.parse(localStorage.getItem(k) || '{}').events || [])
    if (!withQueue) return flushed
    const queued = JSON.parse(localStorage.getItem('id:evq:local') || '[]').filter(e => e.lang === 'de')
    const byId = new Map()
    for (const ev of [...flushed, ...queued]) byId.set(ev.id, ev)
    return [...byId.values()]
  }, includeQueue)
}

export async function waitForFlushedDeEvents(page, minCount, filterPrefix = 'feira-', timeout = 12_000, requiredItem = null) {
  await page.waitForFunction(
    ([min, prefix, reqItem]) => {
      const evs = Object.keys(localStorage)
        .filter(k => k.includes('l-de/events/'))
        .flatMap(k => JSON.parse(localStorage.getItem(k) || '{}').events || [])
        .filter(e => !prefix || e.meta?.rpg?.startsWith(prefix))
      return evs.length >= min && (!reqItem || evs.some(e => e.item === reqItem))
    },
    [minCount, filterPrefix, requiredItem],
    { timeout },
  )
  return readDeEvents(page, { includeQueue: false })
}

export async function openFairShortcut(page) {
  await click(page, 'Campanha')
  await click(page, 'Visitar a feira das descobertas')
  await page.getByRole('dialog', { name: 'A feira das descobertas' }).waitFor()
}

// Entra em Campanha alemã em 3D. Se o WebGL não abrir no headless, falha/pula explicitamente sem usar atalho 2.5D.
export async function enterPlaza3D(page, url) {
  await installThreeHook(page)
  await page.goto(url)
  await page.getByText('Deutsch').first().waitFor({ timeout: 15_000 })
  await click(page, 'Campanha')
  const playBtn = page.getByRole('button', { name: /^Jogar/ }).first()
  const fallbackNote = page.getByText(/não abriu (o 3D|neste aparelho)|sem WebGL/i)
  const outcome = await Promise.race([
    playBtn.waitFor({ state: 'visible', timeout: 60_000 }).then(() => '3d'),
    fallbackNote.waitFor({ state: 'visible', timeout: 60_000 }).then(() => 'fallback'),
  ]).catch(() => 'timeout')
  if (outcome !== '3d') {
    const why = outcome === 'fallback'
      ? await fallbackNote.innerText()
      : 'tempo esgotado aguardando a inicialização WebGL/SwiftShader da cena 3D'
    throw new SkipScenarioError(`3D não abriu no Chromium headless (${why}); não foi trocado pelo atalho 2.5D.`)
  }
  await playBtn.click()
  await page.getByRole('button', { name: /Minimapa/ }).waitFor({ timeout: 30_000 })
}

export async function walkToBrandt(page, { timeout = 180_000 } = {}) {
  await page.getByRole('button', { name: /Minimapa/ }).click()
  await page.getByRole('button', { name: /Herr Brandt · Antiquário/ }).click()
  await page.getByRole('button', { name: 'Visitar a feira', exact: true }).waitFor({ state: 'visible', timeout })
}

export async function measureSwiftShaderFps(page, sampleMs = 2000) {
  return page.evaluate(ms => new Promise(resolve => {
    let frames = 0
    const start = performance.now()
    const tick = () => {
      frames++
      const elapsed = performance.now() - start
      if (elapsed >= ms) resolve(Number((frames / (elapsed / 1000)).toFixed(2)))
      else requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  }), sampleMs)
}

export async function getExhibitVisibility(page) {
  return page.evaluate(() => {
    const scenes = window.fairScenes || []
    for (let i = scenes.length - 1; i >= 0; i--) {
      const obj = scenes[i].getObjectByName('B 17')
      if (obj) return obj.visible
    }
    return null
  })
}

export async function playWorkbench(page, { wrongFirst = false, capturePath } = {}) {
  if (wrongFirst) {
    await click(page, 'Girar o estojo com o calço')
    await click(page, 'Voltar à posição inicial e puxar o calço')
  } else {
    await click(page, 'Puxar o calço de papel')
  }
  await click(page, 'Girar o estojo um quarto de volta')
  await button(page, 'Encaixar o visor no aro').waitFor()
  if (capturePath) {
    mkdirSync(dirname(capturePath), { recursive: true })
    await page.getByRole('dialog').screenshot({ path: capturePath, animations: 'disabled', timeout: 90_000 })
  }
  await click(page, 'Encaixar o visor no aro')
}

export async function saveCapture(target, captureDir, filename) {
  if (!captureDir) return null
  mkdirSync(captureDir, { recursive: true })
  const out = join(captureDir, filename)
  await target.screenshot({ path: out, animations: 'disabled', timeout: 90_000 })
  return out
}

export function assertNoPageErrors(errors) {
  assert.deepEqual(errors, [], `Erros de página inesperados: ${errors.join('; ')}`)
}
