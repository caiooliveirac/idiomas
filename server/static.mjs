// Página do app no magalu (D-74) e fonte única do progresso (W19, D-75).
//   GET  /, /lang/<c>.json      build do Vite e pacotes linguísticos
//   GET  /audio/<xx>/…          mp3 já gerados (D-76); não chama a ElevenLabs
//   GET  /world/…               modelos 3D da Campanha (D-85); IDIOMAS_WORLD_DIR antes de public/world
//   POST /api/sync               rodada de sincronização; Authorization: Bearer <IDIOMAS_TOKEN>
//   POST /mcp, /mcp/<token>      conector do claude.ai para o Artifact (mcp.mjs)
//   GET  /api/corpus/*            Corpus Engine, só leitura (corpus.mjs, W20)
//   GET  /api/speak?lang=&w=      voz ao vivo: Forvo (FORVO_KEY no .env) e Wikimedia; não grava o áudio (D-80)
//   GET  /media/corpus/…          áudio do corpus, de IDIOMAS_MEDIA_DIR (fora do git)
// Configuração no .env da raiz (fora do git): IDIOMAS_TOKEN (≥ 24 caracteres) e DATABASE_URL ou PGHOST/PGUSER/
// PGDATABASE/PGPASSWORD. Sem eles a sincronização responde 503 e a página segue só com o navegador.
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs'
import { timingSafeEqual } from 'node:crypto'
import { createServer } from 'node:http'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import { mcpRoute, readJson } from './mcp.mjs'
import { resolveAudio } from './audioPath.mjs'
import { runSync, pgStore, SyncError } from './sync.mjs'
import { corpusRoute, mediaKey, mediaPath } from './corpus.mjs'
import { speakRoute } from './speak.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const dist = join(root, 'dist')
const packs = join(root, 'src/data/lang/packs')
const lexs = join(root, 'src/data/lang/lex')
const audioRoot = join(root, 'audio')
// W21 (D-85): modelos do mundo 3D. IDIOMAS_WORLD_DIR (ex.: /dados/world) vem antes do public/world do repositório
const worldRoots = [process.env.IDIOMAS_WORLD_DIR, join(root, 'public/world')].filter(Boolean).map(p => normalize(p).replace(/\/$/, ''))
const host = '127.0.0.1'
const port = Number(process.env.PORT) || 3160
let commit = null
try { commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: root }).toString().trim() } catch { /* sem git */ }

// .env simples: CHAVE=valor por linha; não sobrescreve o que já veio do ambiente
try {
  for (const line of readFileSync(join(root, '.env'), 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*?)\s*$/)
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2')
  }
} catch { /* sem .env */ }

const TOKEN = (process.env.IDIOMAS_TOKEN || '').length >= 24 ? process.env.IDIOMAS_TOKEN : ''
const hasDb = !!(process.env.DATABASE_URL || process.env.PGDATABASE)
let storeP = null
async function store() {
  if (!TOKEN || !hasDb) { const e = new Error('sync_off'); e.code = 'sync_off'; throw e }
  storeP ||= import('pg').then(({ default: pg }) => pgStore(new pg.Pool(process.env.DATABASE_URL ? { connectionString: process.env.DATABASE_URL, max: 4 } : { max: 4 })))
  return storeP
}
const sync = async body => runSync(await store(), body)

// Corpus (W20): só precisa do banco, não do token (conteúdo aberto, só leitura).
let corpusPool = null
async function corpusDb() {
  if (!hasDb) throw new Error('sem banco')
  corpusPool ||= import('pg').then(({ default: pg }) => new pg.Pool(process.env.DATABASE_URL ? { connectionString: process.env.DATABASE_URL, max: 3 } : { max: 3 }))
  return corpusPool
}
const mediaDir = process.env.IDIOMAS_MEDIA_DIR || ''

function tokenOk(given) {
  if (!TOKEN || typeof given !== 'string') return false
  const a = Buffer.from(given), b = Buffer.from(TOKEN)
  return a.length === b.length && timingSafeEqual(a, b)
}

function json(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
  res.end(JSON.stringify(body))
}

async function apiSync(req, res) {
  if (req.method !== 'POST') return json(res, 405, { error: 'método' })
  const auth = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '')
  if (!tokenOk(auth)) return json(res, 401, { error: 'token' })
  let body
  try { body = await readJson(req, 2 * 1024 * 1024) }
  catch (e) { if (e.message !== 'aborted') json(res, e.message === 'too_big' ? 413 : 400, { error: e.message }); return }
  try { json(res, 200, await sync(body)) }
  catch (e) {
    if (e instanceof SyncError) return json(res, 400, { error: e.message })
    if (e?.code === 'sync_off') return json(res, 503, { error: 'sincronização desligada no servidor' })
    console.warn('sync falhou', e?.message)
    json(res, 500, { error: 'erro no servidor' })
  }
}

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.glb': 'model/gltf-binary',
  '.hdr': 'image/vnd.radiance',
  '.ktx2': 'image/ktx2',
  '.wasm': 'application/wasm',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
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

function file(res, path, cache, method = 'GET') {
  if (!path || !existsSync(path) || !statSync(path).isFile()) return false
  res.writeHead(200, {
    'content-type': types[extname(path)] || 'application/octet-stream',
    'content-length': statSync(path).size,
    'cache-control': cache,
    'x-content-type-options': 'nosniff',
  })
  if (method === 'HEAD') { res.end(); return true }
  createReadStream(path).pipe(res)
  return true
}

createServer((req, res) => {
  const pathname = (req.url || '').split('?')[0]
  // W19, D-75: /mcp sem token só tem o ping; com token (no caminho, porque o conector não manda cabeçalho) sincroniza
  if (pathname === '/mcp') return mcpRoute(req, res, { commit })
  if (pathname.startsWith('/mcp/')) {
    let given = ''
    try { given = decodeURIComponent(pathname.slice(5)) } catch { /* caminho malformado */ }
    if (!tokenOk(given)) return json(res, 404, { error: 'não encontrado' })
    return mcpRoute(req, res, { commit, sync })
  }
  if (pathname === '/api/sync') return apiSync(req, res)
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'método')
  const url = new URL(req.url || '/', 'http://127.0.0.1')
  if (url.pathname.startsWith('/api/corpus/')) return corpusRoute(req, res, url, corpusDb, json)
  if (url.pathname === '/api/speak') return speakRoute(req, res, url, json)
  if (url.pathname.startsWith('/media/')) {
    const key = mediaKey(url.pathname)
    if (file(res, key && mediaPath(mediaDir, key), 'public, max-age=31536000, immutable', req.method)) return
    return send(res, 404, 'sem mídia')
  }
  if (url.pathname === '/health') return send(res, 200, 'ok')
  const lang = url.pathname.match(/^\/lang\/([a-z]{2})(\.lex)?\.json$/)
  if (lang) {
    const path = inside(lang[2] ? lexs : packs, `${lang[1]}.json`)
    if (file(res, path, 'public, max-age=86400', req.method)) return
    return send(res, 404, 'sem pacote')
  }
  if (url.pathname.startsWith('/world/')) {
    let rel = ''
    try { rel = decodeURIComponent(url.pathname.slice('/world/'.length)) } catch { return send(res, 400, 'caminho') }
    if (rel.startsWith('regions/')) {
      const region = /^regions\/[a-z]{2}\/[a-z0-9-]+\/(manifest\.json|[a-z0-9-]+\.[a-f0-9]{64}\.(?:glb|ktx2)|basis-js\.[a-f0-9]{64}\.js|basis-wasm\.[a-f0-9]{64}\.wasm|basis-license\.[a-f0-9]{64}\.txt)$/.exec(rel)
      if (!region) return send(res, 404, 'sem arquivo regional')
      const cache = region[1] === 'manifest.json' ? 'no-cache' : 'public, max-age=31536000, immutable'
      for (const base of worldRoots) if (file(res, inside(base, rel), cache, req.method)) return
      return send(res, 404, 'sem pacote regional')
    }
    if (rel.includes('\0') || !/\.(glb|png|jpg|hdr|json|md)$/.test(rel)) return send(res, 404, 'sem modelo')
    for (const base of worldRoots) if (file(res, inside(base, rel), 'public, max-age=604800', req.method)) return
    return send(res, 404, 'sem modelo')
  }
  if (url.pathname === '/audio' || url.pathname.startsWith('/audio/')) {
    const rel = resolveAudio(url.pathname)
    const path = rel && inside(audioRoot, rel)
    const cache = rel && rel.endsWith('.mp3') ? 'public, max-age=86400' : 'no-store'
    if (file(res, path, cache, req.method)) return
    return send(res, 404, 'sem áudio')
  }
  let rel = 'index.html'
  if (url.pathname !== '/') {
    try { rel = decodeURIComponent(url.pathname.slice(1)) }
    catch { return send(res, 400, 'caminho') }
  }
  if (rel.includes('\0')) return send(res, 400, 'caminho')
  const asset = inside(dist, rel)
  const cache = rel === 'index.html' ? 'no-store' : 'public, max-age=31536000, immutable'
  if (file(res, asset, cache, req.method)) return
  if (file(res, join(dist, 'index.html'), 'no-store', req.method)) return
  send(res, 404, 'sem build')
}).listen(port, host, () => {
  console.log(`idiomas em http://${host}:${port}`)
})
