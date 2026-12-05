// Vitrine de arte (D-105, Art Bible §12): captura a praça do jogo rodando (pacote HD real) só com a cena,
// sem HUD nem rótulos HTML, no computador (1440x900) e no celular (iPhone 13), e monta cada uma lado a lado
// com o conceito A. SwiftShader no magalu: FPS não é medida de aparelho; uma captura por vez (trava + teto de memória abaixo).
// VW/VH mudam o tamanho do computador (o perfil Alto em 1440x900 passa de 25 min no SwiftShader; 1120x700 é o padrão prático).
// Uso: NODE_PATH=<node_modules com playwright> node scripts/world/arte_vitrine.cjs <url> <pasta-saída> [espera-ms]
// Ex.: PORT=3197 IDIOMAS_WORLD_DIR=/dados/world node server/static.mjs  e  node scripts/world/arte_vitrine.cjs http://127.0.0.1:3197/ docs/capturas/visual/AAAA-MM-DD-tema
const { chromium, devices } = require('playwright')
const { execFileSync, spawnSync } = require('child_process')
const { mkdirSync, openSync, writeFileSync, readFileSync, unlinkSync, closeSync } = require('fs')
const { join, resolve } = require('path')
const [, , url = 'http://127.0.0.1:3160/', out = 'vitrine', wait = '40000'] = process.argv
const concept = resolve(__dirname, '../../docs/arte/conceitos/A-diorama-pintado.jpg')
const HIDE = 'body *:not(canvas){visibility:hidden!important} canvas{visibility:visible!important}'
// Uma captura por vez no servidor e no máximo ~3 GB: em 05/12 várias sessões capturando juntas (1,5 a 1,7 GB por
// Chromium no SwiftShader) encheram RAM e swap, o OOM killer matou navegadores e sessões caíram. Fora de um escopo
// do systemd, o script se relança dentro de um (MemoryMax); a trava em /tmp/idiomas-arte-vitrine.lock faz as outras esperarem.
if (!process.env.VITRINE_ESCOPO && spawnSync('systemd-run', ['--version']).status === 0) {
  const r = spawnSync('systemd-run', ['--user', '--scope', '--quiet', '-p', `MemoryMax=${process.env.VITRINE_MEM || '3G'}`, '-p', 'MemorySwapMax=0',
    process.execPath, ...process.argv.slice(1)], { stdio: 'inherit', env: { ...process.env, VITRINE_ESCOPO: '1' } })
  if (r.status !== null || !r.error) process.exit(r.status ?? 1)
}
const LOCK = '/tmp/idiomas-arte-vitrine.lock'
const alive = pid => { try { process.kill(pid, 0); return true } catch { return false } }
async function lock() {
  for (let i = 0; ; i++) {
    try { const fd = openSync(LOCK, 'wx'); writeFileSync(fd, String(process.pid)); closeSync(fd); break } catch {
      let pid = 0; try { pid = +readFileSync(LOCK, 'utf8') } catch {}
      if (pid && !alive(pid)) { try { unlinkSync(LOCK) } catch {} continue }
      if (i % 12 === 0) console.log('esperando outra captura terminar (pid ' + pid + ')')
      await new Promise(r => setTimeout(r, 5000))
    }
  }
  const free = () => { try { if (+readFileSync(LOCK, 'utf8') === process.pid) unlinkSync(LOCK) } catch {} }
  process.on('exit', free); for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(130))
}
mkdirSync(out, { recursive: true })
;(async () => {
  await lock()
  for (const mode of (process.env.MODOS || 'desktop,celular').split(',')) {
    const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
    const ctx = mode === 'celular' ? await b.newContext({ ...devices['iPhone 13'] }) : await b.newContext({ viewport: { width: +(process.env.VW || 1440), height: +(process.env.VH || 900) }, deviceScaleFactor: 1 })
    const p = await ctx.newPage(); p.setDefaultTimeout(+(process.env.TIMEOUT_MS || 1500000))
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
    const h = mode === 'celular' ? 1688 : +(process.env.VH || 900)
    execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', join(out, `${mode}-cena.png`), '-i', concept, '-filter_complex',
      `[0]scale=-2:${h}[a];[1]scale=-2:${h}[b];[a][b]hstack`, '-q:v', '4', join(out, `${mode}-vs-conceito.jpg`)])
    console.log('ok', mode)
  }
})()
