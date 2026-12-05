// Capturas da frente luz e render (2026-12-05): app real no Vite dev (127.0.0.1:5173), celular (iPhone 13) ou desktop. SwiftShader: sem GPU, FPS não é medida de aparelho.
// Uso: NODE_PATH=$(npm root -g) node scripts/world/shot_luz.cjs saida.png mobile|desktop
const { chromium, devices } = require('playwright')
const [,, out, mode] = process.argv
;(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
  const ctx = mode === 'mobile'
    ? await b.newContext({ ...devices['iPhone 13'] })
    : await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
  const p = await ctx.newPage(); p.setDefaultTimeout(120000)
  p.on('pageerror', e => console.log('ERR', String(e)))
  await p.goto('http://127.0.0.1:5173/', { waitUntil: 'domcontentloaded' })
  await p.waitForTimeout(25000)
  await p.screenshot({ path: out })
  console.log(await p.evaluate(() => { const c = document.querySelector('canvas'); return c ? [c.width, c.height, c.clientWidth, c.clientHeight, devicePixelRatio] : 'no canvas' }))
  await b.close()
})()
