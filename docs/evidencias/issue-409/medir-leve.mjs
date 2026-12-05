// Sonda do motor 3D legado no modo Leve, como scripts/world/shot_114.mjs.
// As missões não acrescentam nenhum asset ao mundo; o teste de UI está em capturar.mjs.
import { createRequire } from 'node:module'
import { writeFile, readdir, stat } from 'node:fs/promises'
const require = createRequire((process.env.PLAYWRIGHT_ROOT || '/usr/lib/node_modules/playwright') + '/package.json')
const { chromium } = require('playwright')
const origin = process.env.SHOT_ORIGIN || 'http://127.0.0.1:5409'
const out = 'docs/evidencias/issue-409'
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] })
const kit = 'public/world/kit'
const kitBytes = (await Promise.all((await readdir(kit)).map(f => stat(kit + '/' + f)))).reduce((s, f) => s + f.size, 0)
const report = { viewport: [390, 844], dpr: 1, hardwareConcurrency: 4, software: 'SwiftShader, sem GPU física', kitBytes, erros: [], assets: [] }
const assets = new Map()
try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true })
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort())
  await context.addInitScript(() => Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 4 }))
  const page = await context.newPage()
  page.setDefaultTimeout(60_000)
  page.on('pageerror', e => report.erros.push(e.message))
  page.on('response', r => {
    const path = new URL(r.url()).pathname
    if (path.startsWith('/world/') && r.ok()) assets.set(path, Number(r.headers()['content-length'] || 0))
  })
  await page.route(origin + '/__shot409', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><style>html,body{margin:0}canvas{display:block;width:100vw;height:100vh}</style><canvas></canvas>' }))
  await page.goto(origin + '/__shot409')
  // Mesma cena em Freiburg, sem os custos do restante da aplicação nem do HUD.
  const sample = await page.evaluate(async () => {
    const [{ createEngine }, world, city] = await Promise.all([
      import('/src/views/world3d/engine.ts'), import('/src/lib/world/worlds.ts'), import('/src/lib/game/city.ts'),
    ])
    const input = { due: 0, newCards: 0, beast: null, quests: null, combos: [], leech: null }
    const canvas = document.querySelector('canvas')
    const engine = await createEngine({
      canvas, world: world.DE_WORLD, stations: city.stations(input),
      placed: world.placeNpcs(world.DE_WORLD, city.npcs('de', input)),
      avatar: 'man', accent: '#8e3b2a', base: '/', beastAlive: false,
      onNear: () => {}, onInteract: () => {},
    })
    engine.setQuality('leve')
    const debug = canvas.__w3d
    const gl = debug.renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info')
    const renderer = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)
    await new Promise(resolve => setTimeout(resolve, 1500))
    const frames = [], t0 = performance.now()
    debug.view = () => frames.push(performance.now())
    await new Promise(resolve => setTimeout(resolve, 6000))
    const ms = performance.now() - t0
    const tempos = frames.slice(1).map((x, i) => x - frames[i]).sort((a, b) => a - b)
    const result = { renderer, ms: Math.round(ms), frames: frames.length, fps: +(frames.length * 1000 / ms).toFixed(2),
      p95_ms: tempos.length ? +tempos[Math.ceil(.95 * tempos.length) - 1].toFixed(2) : null,
      qualidade: engine.quality(), posProcessamento: debug.post(), sombras: debug.renderer.shadowMap.enabled,
      resolucao: [canvas.width, canvas.height] }
    engine.dispose()
    return result
  })
  report.motor = sample
  console.log(sample)
  await context.close()
} catch (e) {
  report.erros.push(String(e))
  console.error(String(e))
  process.exitCode = 1
} finally {
  report.assets = [...assets].map(([path, bytes]) => ({ path, bytes }))
  report.bytesWorld = report.assets.reduce((s, a) => s + a.bytes, 0)
  await browser.close()
  await writeFile(out + '/leve.json', JSON.stringify(report, null, 2) + '\n')
}
