// Capturas e benchmark da #150. Usa as fábricas reais e uma câmera fixa por vista.
import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'

const require = createRequire((process.env.PLAYWRIGHT_ROOT || '/usr/lib/node_modules/playwright') + '/package.json')
const { chromium } = require('playwright')
const origin = process.env.SHOT_ORIGIN || 'http://127.0.0.1:5185'
const assetOrigin = process.env.SHOT_ASSETS
const output = 'docs/evidencias/issue-122/alemanha'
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
report[phase] = { commit, perfis: {} }
await mkdir(output, { recursive: true })
try {
  for (const [name, profile] of Object.entries(profiles)) {
    if (process.env.SHOT_PROFILE && process.env.SHOT_PROFILE !== name) continue
    const viewport = { width: profile.width, height: profile.height }
    const context = await browser.newContext({ viewport, deviceScaleFactor: profile.dpr, hasTouch: profile.touch, isMobile: profile.touch })
    const page = await context.newPage()
    const errors = [], assets = []
    page.on('pageerror', e => errors.push(e.message))
    page.on('console', e => { if (e.type() === 'error' && /THREE|WebGL/i.test(e.text())) errors.push(e.text()) })
    page.on('response', async res => {
      const url = new URL(res.url()).pathname
      if (url.startsWith('/world/')) assets.push({ url, status: res.status(), bytes: Number(res.headers()['content-length'] || 0) })
    })
    await page.route('**/__shot150', route => route.fulfill({ contentType: 'text/html', body: `
      <!doctype html><meta name="viewport" content="width=device-width, initial-scale=1">
      <style>html,body{margin:0}canvas{display:block;width:100vw;height:100vh}</style><canvas></canvas>` }))
    if (assetOrigin) await page.route('**/world/regions/**', async route => {
      const path = new URL(route.request().url()).pathname
      const res = await route.fetch({ url: assetOrigin + path })
      await route.fulfill({ response: res })
    })
    await page.goto(origin + '/__shot150')
    const setup = await page.evaluate(async ({ phase, profile }) => {
      const [{ ALTSTADT, LANDSTRASSE }, { DE_WORLD }, { heightAt }, { prototypeFactory }, THREE] = await Promise.all([
        import('/src/lib/world/regions/de-altstadt.ts'), import('/src/lib/world/worlds.ts'),
        import('/src/lib/world/region.ts'), import('/src/views/worldConnected/prototype.ts'),
        import('/node_modules/three/build/three.module.js'),
      ])
      const regions = new Map([[ALTSTADT.id, ALTSTADT], [LANDSTRASSE.id, LANDSTRASSE]])
      const canvas = document.querySelector('canvas')
      const before = phase === 'antes'
      const renderer = new THREE.WebGLRenderer({ canvas, antialias: before && !profile.touch, preserveDrawingBuffer: true })
      renderer.outputColorSpace = THREE.SRGBColorSpace
      renderer.toneMapping = THREE.AgXToneMapping
      renderer.info.autoReset = false
      const factory = before
        ? prototypeFactory(regions, new Map([[ALTSTADT.id, DE_WORLD]]))
        : (await import('/src/views/worldConnected/visual/index.ts')).worldVisualFactory(regions, renderer)
      const gl = renderer.getContext()
      const ext = gl.getExtension('WEBGL_debug_renderer_info')
      window.shot150 = { factory, renderer, canvas, region: ALTSTADT, heightAt, gl, THREE }
      return { renderer: gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) }
    }, { phase, profile })
    const data = report[phase].perfis[name] = { ...setup, modos: {}, assets: [] }
    for (const mode of modes) {
      const shots = data.modos[mode] = {}
      await page.evaluate(async ({ mode, profile, phase }) => {
        const s = window.shot150
        s.visual?.dispose()
        s.renderer.setPixelRatio(Math.min(profile.dpr, mode === 'alta' ? 1.5 : 1))
        s.renderer.setSize(profile.width, profile.height, false)
        const signal = new AbortController().signal
        const variant = phase === 'antes' ? 'local' : mode === 'alta' ? 'hd' : 'light'
        const loaded = await s.factory.prepare(s.region, variant, signal).catch(error => {
          if (phase === 'depois' && !location.pathname.includes('offline')) throw error
          return s.factory.prepare(s.region, 'local', signal)
        })
        s.visual = await s.factory.mount(s.region, loaded, signal)
      }, { mode, profile, phase })
      for (const [view, camera] of Object.entries(views)) {
        if (process.env.SHOT_VIEW && process.env.SHOT_VIEW !== view) continue
        shots[view] = await page.evaluate(async ({ camera, mode, profile, measure }) => {
          const { renderer, visual, region, heightAt, gl, THREE, canvas } = window.shot150
          const eye = new THREE.PerspectiveCamera(profile.touch ? 38 : 34, profile.width / profile.height, 0.1, 125)
          eye.position.set(...camera.target).add(new THREE.Vector3(...camera.offset))
          eye.lookAt(...camera.target)
          const pose = { ...camera.point, y: heightAt(region, camera.point), yaw: Math.PI, speed: 0 }
          const pixel = new Uint8Array(4)
          const counts = []
          function render(dt) {
            renderer.info.reset()
            visual.update(pose, null, dt)
            if (visual.render) visual.render(eye, mode, false)
            else renderer.render(visual.scene, eye)
            gl.finish()
            gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
            counts.push([renderer.info.render.calls, renderer.info.render.triangles])
          }
          for (let i = 0; i < 4; i++) {
            await new Promise(requestAnimationFrame)
            render(1 / 60)
          }
          const times = []
          counts.length = 0
          const start = await new Promise(requestAnimationFrame)
          let now = start
          do {
            const next = await new Promise(requestAnimationFrame)
            times.push(next - now)
            now = next
            render(0)
          } while (measure && (now - start < 1900 || times.length < 5))
          times.sort((a, b) => a - b)
          const quantile = q => times[Math.ceil(q * times.length) - 1]
          return {
            fps: +(times.length * 1000 / (now - start)).toFixed(2),
            p50Ms: +quantile(0.5).toFixed(2), p95Ms: +quantile(0.95).toFixed(2), quadros: times.length,
            drawCalls: Math.max(...counts.map(c => c[0])), triangulos: Math.max(...counts.map(c => c[1])),
            geometrias: renderer.info.memory.geometries, texturas: renderer.info.memory.textures,
            canvas: [canvas.width, canvas.height],
          }
        }, { camera, mode, profile, measure: !process.env.SHOT_QUICK })
        if (process.env.SHOT_JPG !== '0') await page.screenshot({ path: `${output}/${phase}-${name}-${mode}-${view}.jpg`, type: 'jpeg', quality: 86, scale: 'css' })
        console.log(phase, name, mode, view, shots[view])
      }
    }
    data.assets = [...new Map(assets.map(a => [a.url, a])).values()].sort((a, b) => a.url.localeCompare(b.url))
    assert.deepEqual(errors, [])
    await context.close()
    await writeFile(reportFile, JSON.stringify(report, null, 2) + '\n')
  }
} finally { await browser.close() }
