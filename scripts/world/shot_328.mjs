// Capturas e contadores da aplicação real em Vite (sem pacote HD opcional).
// NODE_PATH=.../node_modules CHROMIUM_PATH=... node scripts/world/shot_328.mjs antes|depois
import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'

const { chromium } = createRequire(import.meta.url)('playwright-core')
const phase = process.argv[2]
assert(['antes', 'depois'].includes(phase))
const origin = process.env.SHOT_ORIGIN || 'http://127.0.0.1:5328'
const output = process.env.SHOT_OUT || 'docs/evidencias/issue-317/t2'
const selector = 'canvas[aria-label^="Mundo conectado"]'
const timeout = 120_000
await mkdir(output, { recursive: true })
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH,
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] })
const profiles = {
  desktop: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 },
  celular: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true },
}
const metricsFile = output + '/medidas.json'
const report = JSON.parse(await readFile(metricsFile, 'utf8').catch(() => '{}'))
report.ambiente = { chromium: browser.version(), renderer: 'SwiftShader (software, sem GPU física)',
  metodo: 'Campanha real, Leve, DPR 1; 4 quadros de aquecimento; rAF + gl.finish/readPixels; quadros completos do three.js. Enquadramento fixo para comparação.' }
const shots = {
  norte: { camera: [-10, 22, 28], target: [0, 4.5, -5] },
  sul: { camera: [-12, 22, -27], target: [0, 4.5, 7] },
}
const button = (page, name) => page.getByRole('button', { name, exact: true })
async function frame(page, view) {
  await page.locator(selector).evaluate((c, { camera, target }) => {
    const cam = c.__worldConnected.camera
    // Mantém o render e a geometria da aplicação; só fixa a câmera para fotos equivalentes.
    const original = cam.__originalLookAt || cam.lookAt
    cam.__originalLookAt = original
    cam.lookAt = function () { this.position.set(...camera); return original.call(this, ...target) }
  }, view)
  await page.waitForTimeout(700)
}
async function photo(page, name) {
  await page.screenshot({ path: output + '/' + phase + '-' + name + '.jpg', quality: 86, scale: 'css', timeout })
}
async function measure(page) {
  return page.locator(selector).evaluate(async c => {
    const gl = c.getContext('webgl2'), d = c.__worldConnected
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    const renderer = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)
    const pixel = new Uint8Array(4)
    const wait = () => new Promise(resolve => requestAnimationFrame(() => {
      gl.finish(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); resolve(performance.now())
    }))
    for (let i = 0; i < 4; i++) await wait()
    const start = await wait()
    let last = start
    const frames = []
    do {
      const now = await wait()
      frames.push({ ms: now - last, draws: d.info.render.calls, triangulos: d.info.render.triangles,
        qualidade: d.quality(), reduzido: d.reduced(), geometrias: d.info.memory.geometries, texturas: d.info.memory.textures })
      last = now
    } while (frames.length < 8 || last - start < 3500)
    const times = frames.map(f => f.ms).sort((a, b) => a - b)
    return { renderer, canvas: { largura: c.clientWidth, altura: c.clientHeight, dpr: c.width / c.clientWidth },
      fps: frames.length * 1000 / (last - start), duracaoMs: last - start, p50Ms: times[Math.ceil(times.length * .5) - 1],
      p95Ms: times[Math.ceil(times.length * .95) - 1], maxDraws: Math.max(...frames.map(f => f.draws)),
      maxTriangulos: Math.max(...frames.map(f => f.triangulos)), quadros: frames }
  })
}
try {
  report[phase] = {}
  for (const [name, profile] of Object.entries(profiles)) {
    const context = await browser.newContext(profile)
    try {
      await context.addInitScript(() => {
        Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 2 })
        localStorage.setItem('id:local/global', JSON.stringify({ current: 'de', langs: { de: { status: 'focus', level: 'A1' } } }))
        localStorage.setItem('l-de/game/world-view', '2d')
      })
      const page = await context.newPage()
      page.setDefaultTimeout(timeout)
      const errors = []
      page.on('pageerror', e => errors.push(e.message))
      page.on('console', msg => { if (msg.type() === 'error' && /WebGL|THREE/.test(msg.text())) errors.push(msg.text()) })
      await page.goto(origin + '/?aba=estudar#campanha', { waitUntil: 'domcontentloaded' })
      await button(page, 'Campanha').click()
      await button(page, 'Mundo (beta)').click()
      const canvas = page.locator(selector)
      await canvas.waitFor()
      await page.waitForFunction(selector => document.querySelector(selector)?.__worldConnected?.drawnVisit() > 0, selector, { timeout })
      await canvas.evaluate(c => {
        const header = document.querySelector('header').getBoundingClientRect().height
        window.scrollBy(0, c.closest('section').getBoundingClientRect().top - header - 5)
      })
      if (await button(page, 'Leve').getAttribute('aria-pressed') === 'false') await button(page, 'Leve').click()
      await page.waitForTimeout(800)
      const home = await measure(page)
      await photo(page, name + '-home')
      const overview = {}
      for (const [key, view] of Object.entries(shots)) {
        await frame(page, view)
        overview[key] = { view, ...await measure(page) }
        await photo(page, name + '-' + key)
      }
      assert.deepEqual(errors, [])
      report[phase][name] = { viewport: profile.viewport, home, ...overview }
      console.log(phase, name, 'home', home.fps, home.maxDraws, home.maxTriangulos, 'norte', overview.norte.maxDraws, overview.norte.maxTriangulos)
      await writeFile(metricsFile, JSON.stringify(report, null, 2) + '\n')
    } finally { await context.close() }
  }
} finally { await browser.close() }
