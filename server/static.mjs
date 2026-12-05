// Página do app no magalu (D-74) e fonte única do progresso (W19, D-75).
//   GET  /, /lang/<c>.json      build do Vite e pacotes linguísticos
//   GET  /audio/<xx>/…          mp3 já gerados (D-76); não chama a ElevenLabs
//   GET  /world/…               modelos 3D da Campanha (D-85); IDIOMAS_WORLD_DIR antes de public/world
//   POST /api/sync               rodada de sincronização; Authorization: Bearer <IDIOMAS_TOKEN>
//   POST /mcp, /mcp/<token>      conector do claude.ai para o Artifact (mcp.mjs)
//   GET  /api/corpus/*            Corpus Engine, só leitura (corpus.mjs, W20)
//   GET  /api/speak?lang=&w=      voz ao vivo: Forvo (FORVO_KEY no .env) e Wikimedia; não grava o áudio (D-80)
//   GET  /api/tts?lang=&v=&t=     voz ElevenLabs com cache (tts.mjs, D-90); /api/tts/status diz se está ligada
//   /api/convai/{status,start,end} conversa por voz com NPCs (convai.mjs, D-93)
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
import { resolveWorld, worldType } from './worldPath.mjs'
import { runSync, pgStore, SyncError } from './sync.mjs'
import { corpusRoute, mediaKey, mediaPath } from './corpus.mjs'
import { parseRange } from '../src/sw/range.mjs'
import { speakRoute } from './speak.mjs'
import { ttsConfig, ttsRoute } from './tts.mjs'
import { convaiConfig, convaiRoute } from './convai.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const dist = join(root, 'dist')
const packs = join(root, 'src/data/lang/packs')
const lexs = join(root, 'src/data/lang/lex')
const audioRoot = join(root, 'audio')
// W21 (D-85): modelos do mundo 3D. IDIOMAS_WORLD_DIR (ex.: /dados/world) vem antes do public/world do repositório
const worldRoots = [process.env.IDIOMAS_WORLD_DIR, join(root, 'public/world')].filter(Boolean).map(p => normalize(p).replace(/\/$/, ''))
const host = '127.0.0.1'
const port = Number(process.env.PORT || 3160)
let commit = null
try { commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim() } catch { /* sem git */ }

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
// D-90: voz ElevenLabs com cache em disco; sem chave, /api/tts/status diz por quê e a página usa a voz de antes
const tts = ttsConfig(process.env, root)
// D-93: conversa por voz com NPCs (agentes ElevenLabs); a chave fica aqui, o navegador recebe só a URL assinada
const convai = convaiConfig(process.env, root)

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
  if (!TOKEN) return json(res, 503, { error: 'sincronização desligada no servidor' })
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
  '.webmanifest': 'application/manifest+json',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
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

function file(req, res, path, cache, { ranges = false, worker = false, type = '' } = {}) {
  if (!path || !existsSync(path)) return false
  const info = statSync(path)
  if (!info.isFile()) return false
  const headers = {
    'content-type': type || types[extname(path)] || 'application/octet-stream',
    'content-length': info.size,
    'cache-control': cache,
    'x-content-type-options': 'nosniff',
  }
  if (worker) headers['service-worker-allowed'] = '/'
  if (ranges) headers['accept-ranges'] = 'bytes'
  const requested = ranges && req.method === 'GET' && !req.headers['if-range'] && req.headers.range
  const range = requested ? parseRange(requested, info.size) : null
  if (requested && !range) {
    res.writeHead(416, { ...headers, 'content-range': `bytes */${info.size}`, 'content-length': 0 })
    res.end()
    return true
  }
  if (range) {
    headers['content-range'] = `bytes ${range.start}-${range.end}/${info.size}`
    headers['content-length'] = range.end - range.start + 1
  }
  res.writeHead(range ? 206 : 200, headers)
  if (req.method === 'HEAD') { res.end(); return true }
  createReadStream(path, range ?? undefined).pipe(res)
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
  if (pathname.startsWith('/api/convai/')) return convaiRoute(req, res, new URL(req.url || '/', 'http://127.0.0.1'), json, convai, readJson)
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'método')
  const url = new URL(req.url || '/', 'http://127.0.0.1')
  if (url.pathname.startsWith('/api/corpus/')) return corpusRoute(req, res, url, corpusDb, json)
  if (url.pathname === '/api/speak') return speakRoute(req, res, url, json)
  if (url.pathname === '/api/tts' || url.pathname === '/api/tts/status') return ttsRoute(req, res, url, json, tts)
  if (url.pathname.startsWith('/media/')) {
    const key = mediaKey(url.pathname)
    if (file(req, res, key && mediaPath(mediaDir, key), 'public, max-age=31536000, immutable', { ranges: true })) return
    return send(res, 404, 'sem mídia')
  }
  if (url.pathname === '/health') return send(res, 200, 'ok')
  const lang = url.pathname.match(/^\/lang\/([a-z]{2})(\.lex)?\.json$/)
  if (lang) {
    const path = inside(lang[2] ? lexs : packs, `${lang[1]}.json`)
    if (file(req, res, path, 'public, max-age=86400')) return
    return send(res, 404, 'sem pacote')
  }
  if (url.pathname.startsWith('/world/')) {
    // Pacotes regionais do Mundo (beta), W24/D-94: nomes com hash, só os formatos do manifesto.
    if (url.pathname.startsWith('/world/regions/')) {
      let rel = ''
      try { rel = decodeURIComponent(url.pathname.slice('/world/'.length)) } catch { return send(res, 400, 'caminho') }
      const region = /^regions\/[a-z]{2}\/[a-z0-9-]+\/(manifest\.json|[a-z0-9-]+\.[a-f0-9]{64}\.(?:glb|ktx2)|basis-js\.[a-f0-9]{64}\.js|basis-wasm\.[a-f0-9]{64}\.wasm|basis-license\.[a-f0-9]{64}\.txt)$/.exec(rel)
      if (!region) return send(res, 404, 'sem arquivo regional')
      const cache = region[1] === 'manifest.json' ? 'no-cache' : 'public, max-age=31536000, immutable'
      for (const base of worldRoots) if (file(req, res, inside(base, rel), cache)) return
      return send(res, 404, 'sem pacote regional')
    }
    // extensões e content-types em worldPath.mjs (glb, webp das peles, ktx2…)
    const rel = resolveWorld(url.pathname)
    if (!rel) return send(res, 404, 'sem modelo')
    for (const base of worldRoots) if (file(req, res, inside(base, rel), 'public, max-age=604800', { type: worldType(rel) })) return
    return send(res, 404, 'sem modelo')
  }
  if (url.pathname === '/audio' || url.pathname.startsWith('/audio/')) {
    const rel = resolveAudio(url.pathname)
    const path = rel && inside(audioRoot, rel)
    const cache = rel && rel.endsWith('.mp3') ? 'public, max-age=86400' : 'no-store'
    if (file(req, res, path, cache, { ranges: !!rel?.endsWith('.mp3') })) return
    return send(res, 404, 'sem áudio')
  }
  let rel = 'index.html'
  if (url.pathname !== '/') {
    try { rel = decodeURIComponent(url.pathname.slice(1)) }
    catch { return send(res, 400, 'caminho') }
  }
  if (rel.includes('\0')) return send(res, 400, 'caminho')
  const asset = inside(dist, rel)
  if (rel === 'sw.js' || rel === 'manifest.webmanifest') {
    if (file(req, res, asset, 'no-cache', { worker: rel === 'sw.js' })) return
    return send(res, 404, 'sem arquivo')
  }
  const pwaAsset = /^(?:icone-[^/]+\.png|apple-touch-icon\.png|splash\/|atalhos\/)/.test(rel)
  const cache = rel === 'index.html' ? 'no-store' : pwaAsset ? 'public, max-age=86400' : 'public, max-age=31536000, immutable'
  if (file(req, res, asset, cache)) return
  if (pwaAsset) return send(res, 404, 'sem imagem')
  if (file(req, res, join(dist, 'index.html'), 'no-store')) return
  send(res, 404, 'sem build')
}).listen(port, host, function () {
  console.log(`idiomas em http://${host}:${this.address().port}`)
})
