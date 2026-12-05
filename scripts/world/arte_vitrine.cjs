// Vitrine de arte (D-105, Art Bible §12): captura a praça do jogo rodando (pacote HD real) só com a cena,
// sem HUD nem rótulos HTML, no computador (1440x900) e no celular (iPhone 13), e monta cada uma lado a lado
// com o conceito A. SwiftShader no magalu: FPS não é medida de aparelho; um navegador por vez.
// Uso: NODE_PATH=<node_modules com playwright> node scripts/world/arte_vitrine.cjs <url> <pasta-saída> [espera-ms]
// Ex.: PORT=3197 IDIOMAS_WORLD_DIR=/dados/world node server/static.mjs  e  node scripts/world/arte_vitrine.cjs http://127.0.0.1:3197/ docs/capturas/visual/AAAA-MM-DD-tema
const { chromium, devices } = require('playwright')
const { execFileSync } = require('child_process')
const { mkdirSync } = require('fs')
const { join, resolve } = require('path')
const [, , url = 'http://127.0.0.1:3160/', out = 'vitrine', wait = '40000'] = process.argv
const concept = resolve(__dirname, '../../docs/arte/conceitos/A-diorama-pintado.jpg')
const HIDE = 'body *:not(canvas){visibility:hidden!important} canvas{visibility:visible!important}'
mkdirSync(out, { recursive: true })
;(async () => {
  for (const mode of (process.env.MODOS || 'desktop,celular').split(',')) {
    const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
    const ctx = mode === 'celular' ? await b.newContext({ ...devices['iPhone 13'] }) : await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
    const p = await ctx.newPage(); p.setDefaultTimeout(400000)
    p.on('pageerror', e => console.log('ERR', String(e)))
    await p.goto(url, { waitUntil: 'domcontentloaded' })
    await p.waitForTimeout(+wait)
    for (const [name, css] of [['jogo', ''], ['cena', HIDE]]) {
      if (css) await p.addStyleTag({ content: css })
      await p.waitForTimeout(1500)
      await p.screenshot({ path: join(out, `${mode}-${name}.png`) })
    }
    await b.close()
    // cena ao lado do conceito, mesma altura
    const h = mode === 'celular' ? 1688 : 900
    execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', join(out, `${mode}-cena.png`), '-i', concept, '-filter_complex',
      `[0]scale=-2:${h}[a];[1]scale=-2:${h}[b];[a][b]hstack`, '-q:v', '4', join(out, `${mode}-vs-conceito.jpg`)])
    console.log('ok', mode)
  }
})()
