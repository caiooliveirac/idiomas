// Capturas e benchmark da #150. Usa as fábricas reais e uma câmera fixa por vista.
import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'

const require = createRequire((process.env.PLAYWRIGHT_ROOT || '/usr/lib/node_modules/playwright') + '/package.json')
const { chromium } = require('playwright')
const origin = process.env.SHOT_ORIGIN || 'http://127.0.0.1:5185'
const assetOrigin = process.env.SHOT_ASSETS
const output = process.env.SHOT_OUT || 'docs/evidencias/issue-122/alemanha'
const phase = process.argv[2] || 'depois'
const reportFile = process.env.SHOT_REPORT || `${output}/medidas.json`
const modes = process.env.SHOT_MODES?.split(',') || ['leve', 'alta']
const profiles = {
  desktop: { width: 1280, height: 720, dpr: 1, touch: false },
  celular: { width: 390, height: 660, dpr: 2, touch: true },
}
const views = {
  praca: { point: { x: 0, z: 7.5 }, target: [0, 2.45, 0.5], offset: [13.8, 14.2, 19.6] },
  estrada: { point: { x: -19, z: 4.4 }, target: [-25.5, 1.8, 1.8], offset: [15.5, 11.8, 15.5] },
}
if (process.env.SHOT_EXTRA) {
  views.vale = { point: { x: -26, z: 1.8 }, target: [-34, 2.7, -7], offset: [11, 9, 14] }
  views.fachadas = { point: { x: 0, z: 5 }, target: [-3.2, 4.55, -5.5], offset: [9.4, 12.6, 21] }
}
const commit = process.env.SHOT_REF || (await import('node:child_process')).execFileSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim()
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const report = JSON.parse(await readFile(reportFile, 'utf8').catch(error => {
  if (error.code !== 'ENOENT') throw error
  return '{}'
}))
report.metodo = {
  chromium: browser.version(),
  descricao: 'Fábrica real, câmera fixa, rajada requestAnimationFrame por vista, sincronização gl.finish + readPixels 1×1. Contadores incluem todos os passes. Sem ajuste automático durante a comparação.',
  duracaoMinimaMs: 1900, views, perfis: profiles,
}
report[phase] = process.env.SHOT_PROFILE && report[phase] || { commit, perfis: {} }
await mkdir(output, { recursive: true })
try {
  for (const [name, profile] of Object.entries(profiles)) {
    if (process.env.SHOT_PROFILE && process.env.SHOT_PROFILE !== name) continue
    const viewport = { width: profile.width, height: profile.height }
    const context = await browser.newContext({ viewport, deviceScaleFactor: profile.dpr, hasTouch: profile.touch, isMobile: profile.touch })
    const page = await context.newPage()
    const errors = [], assets = []
    page.on('pageerror', e => errors.push(e.message))
    page.on('console', e => {
      if (e.type() === 'error' && /THREE|WebGL/i.test(e.text())) errors.push(e.text())
      if (process.env.SHOT_TRACE && (e.type() === 'warning' || e.type() === 'error')) console.log(e.text())
    })
    page.on('response', async res => {
      const url = new URL(res.url()).pathname
      if (url.startsWith('/world/')) assets.push({ url, status: res.status(), bytes: Number(res.headers()['content-length'] || 0) })
    })
    await page.route('**/__shot150', route => route.fulfill({ contentType: 'text/html', body: `
      <!doctype html><meta name="viewport" content="width=device-width, initial-scale=1">
      <style>html,body{margin:0}canvas{display:block;width:100vw;height:100vh}</style><canvas></canvas>` }))
    if (assetOrigin) await page.route(url => url.pathname.startsWith('/world/regions/'), async route => {
      const path = new URL(route.request().url()).pathname
      const res = await route.fetch({ url: assetOrigin + path })
      await route.fulfill({ response: res })
    })
    await page.goto(origin + '/__shot150')
    const setup = await page.evaluate(async ({ phase, profile }) => {
      const { createShot } = await import('/scripts/world/shot_150.browser.ts')
      window.shot150 = await createShot(phase === 'antes', profile)
      return { renderer: window.shot150.renderer }
    }, { phase, profile })
    const data = report[phase].perfis[name] = { ...setup, modos: {}, assets: [] }
    for (const mode of modes) {
      const shots = data.modos[mode] = {}
      await page.evaluate(mode => window.shot150.start(mode), mode)
      for (const [view, camera] of Object.entries(views)) {
        if (process.env.SHOT_VIEW && process.env.SHOT_VIEW !== view) continue
        const measure = !process.env.SHOT_QUICK, reduced = !!process.env.SHOT_REDUCED
        shots[view] = await page.evaluate(({ camera, mode, measure, reduced }) =>
          window.shot150.measure(camera, mode, measure, reduced), { camera, mode, measure, reduced })
        if (process.env.SHOT_JPG !== '0') {
          const jpg = await page.evaluate(() => window.shot150.jpeg())
          await writeFile(`${output}/${phase}-${name}-${mode}-${view}.jpg`, Buffer.from(jpg, 'base64'))
        }
        console.log(phase, name, mode, view, shots[view])
      }
    }
    await page.evaluate(() => window.shot150.dispose())
    data.assets = [...new Map(assets.map(a => [a.url, a])).values()].sort((a, b) => a.url.localeCompare(b.url))
    assert.deepEqual(errors, [])
    await context.close()
    await writeFile(reportFile, JSON.stringify(report, null, 2) + '\n')
  }
} finally { await browser.close() }
