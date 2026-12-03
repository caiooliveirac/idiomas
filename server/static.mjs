// Página do app no magalu (D-74). Só lê arquivos: o build do Vite e os pacotes lang/.
// Não fala com o Postgres. A ponte continua no mensageiro (scripts/bridge/apply.ts).
import { createReadStream, existsSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import { mcpRoute } from './mcp.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const dist = join(root, 'dist')
const packs = join(root, 'src/data/lang/packs')
const lexs = join(root, 'src/data/lang/lex')
const host = '127.0.0.1'
const port = 3160
let commit = null
try { commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: root }).toString().trim() } catch { /* sem git */ }

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
}

function inside(base, rel) {
  const full = normalize(join(base, rel))
  if (full !== base && !full.startsWith(base + '/')) return null
  return full
}

function send(res, status, body) {
  res.writeHead(status, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' })
  res.end(body)
}

function file(res, path, cache) {
  if (!path || !existsSync(path) || !statSync(path).isFile()) return false
  res.writeHead(200, {
    'content-type': types[extname(path)] || 'application/octet-stream',
    'cache-control': cache,
  })
  createReadStream(path).pipe(res)
  return true
}

createServer((req, res) => {
  // sonda MCP (W19, D-75): sem dado do aluno; rotas de progresso só com login
  if ((req.url || '').split('?')[0] === '/mcp') return mcpRoute(req, res, { commit })
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'método')
  const url = new URL(req.url || '/', 'http://127.0.0.1')
  if (url.pathname === '/health') return send(res, 200, 'ok')
  const lang = url.pathname.match(/^\/lang\/([a-z]{2})(\.lex)?\.json$/)
  if (lang) {
    const path = inside(lang[2] ? lexs : packs, `${lang[1]}.json`)
    if (file(res, path, 'public, max-age=86400')) return
    return send(res, 404, 'sem pacote')
  }
  let rel = 'index.html'
  if (url.pathname !== '/') {
    try { rel = decodeURIComponent(url.pathname.slice(1)) }
    catch { return send(res, 400, 'caminho') }
  }
  if (rel.includes('\0')) return send(res, 400, 'caminho')
  const asset = inside(dist, rel)
  const cache = rel === 'index.html' ? 'no-store' : 'public, max-age=31536000, immutable'
  if (file(res, asset, cache)) return
  if (file(res, join(dist, 'index.html'), 'no-store')) return
  send(res, 404, 'sem build')
}).listen(port, host, () => {
  console.log(`idiomas em http://${host}:${port}`)
})
