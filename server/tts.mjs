// Voz ElevenLabs no servidor, com cache (D-90, W19).
//   GET /api/tts/status            {on, model, day, month, why?}
//   GET /api/tts?lang=de&v=<id>&t=<frase>   audio/mpeg
// A chave fica só no .env do servidor (ELEVENLABS_API_KEY). A página nunca a vê.
// Cada frase é paga uma vez: o mp3 fica em <IDIOMAS_MEDIA_DIR>/tts/<lang>/<aa>/<sha256>.mp3,
// com a chave = sha256(modelo, voz, idioma, ajustes, texto). Acerto no cache não conta no teto.
// Teto diário e mensal em caracteres pagos, gravado em disco para sobreviver a um restart.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync, createReadStream } from 'node:fs'
import { join } from 'node:path'
import { LANGS } from './speakLang.mjs'

export const MODELS = new Set(['eleven_v4', 'eleven_v3', 'eleven_multilingual_v2', 'eleven_flash_v2_5', 'eleven_turbo_v2_5'])
// Modelos que aceitam language_code. O multilingual_v2 recusa o campo.
const LANG_CODE = new Set(['eleven_v4', 'eleven_v3', 'eleven_flash_v2_5', 'eleven_turbo_v2_5'])
const VOICE = /^[A-Za-z0-9]{20}$/
const MAX_TEXT = 450 // 400 de fala + a tag de humor do morador
// Ajustes fixos. Mudar aqui muda a chave do cache (versão s1), de propósito.
export const SETTINGS = { v: 's2', stability: 0.5, similarity_boost: 0.75, style: 0, use_speaker_boost: true }
// v4 e v3 não têm style nem speaker boost; estabilidade mais baixa deixa as tags de emoção ([excited], [sighs]) agirem.
const EXPRESSIVE = new Set(['eleven_v4', 'eleven_v3'])
export function voiceSettings(model) {
  return EXPRESSIVE.has(model)
    ? { stability: 0.4, similarity_boost: SETTINGS.similarity_boost }
    : { stability: SETTINGS.stability, similarity_boost: SETTINGS.similarity_boost, style: SETTINGS.style, use_speaker_boost: SETTINGS.use_speaker_boost }
}

export function ttsConfig(env, root) {
  const key = String(env.ELEVENLABS_API_KEY || '').trim()
  const model = MODELS.has(env.ELEVENLABS_MODEL) ? env.ELEVENLABS_MODEL : 'eleven_v4'
  const media = env.IDIOMAS_TTS_DIR || (env.IDIOMAS_MEDIA_DIR ? join(env.IDIOMAS_MEDIA_DIR, 'tts') : '')
  const num = (v, d) => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? n : d }
  let why = ''
  if (!/^[A-Za-z0-9_-]{20,128}$/.test(key)) why = 'sem ELEVENLABS_API_KEY no .env do servidor'
  else if (!media) why = 'sem IDIOMAS_MEDIA_DIR (ou IDIOMAS_TTS_DIR) para o cache'
  return {
    on: !why, why, key, model, dir: media,
    dayCap: num(env.ELEVENLABS_DAILY_CHARS, 20000),
    monthCap: num(env.ELEVENLABS_MONTHLY_CHARS, 200000),
    voices: allowedVoices(root),
  }
}

/** Vozes que o servidor aceita: as candidatas e o elenco de cada idioma em voices.json. */
export function allowedVoices(root) {
  const out = new Map()
  try {
    const d = JSON.parse(readFileSync(join(root, 'src/data/voices.json'), 'utf8'))
    for (const [lang, e] of Object.entries(d.langs || {})) {
      const s = new Set([...(e.candidates || []), ...(e.cast || [])].map(v => v.id).filter(id => VOICE.test(id)))
      out.set(lang, s)
    }
  } catch { /* sem catálogo: nenhuma voz */ }
  return out
}

export function parseTts(sp, voices) {
  const lang = sp.get('lang') || ''
  const voice = sp.get('v') || ''
  const text = (sp.get('t') || '').normalize('NFC').replace(/\s+/g, ' ').trim()
  if (!LANGS.has(lang)) throw new Error('lang')
  if (!VOICE.test(voice) || !voices.get(lang)?.has(voice)) throw new Error('voz')
  if (!text || text.length > MAX_TEXT || !/\p{L}/u.test(text)) throw new Error('texto')
  return { lang, voice, text }
}

export function cacheKey({ model, voice, lang, text }) {
  return createHash('sha256').update(JSON.stringify([model, voice, lang, SETTINGS.v, text])).digest('hex')
}

export const cachePath = (dir, lang, hash) => join(dir, lang, hash.slice(0, 2), `${hash}.mp3`)

// ---------- teto
const today = (now = new Date()) => now.toISOString().slice(0, 10)
export function readLedger(dir, now = new Date()) {
  let l = { day: '', chars: 0, month: '', mchars: 0, misses: 0 }
  try { l = { ...l, ...JSON.parse(readFileSync(join(dir, 'ledger.json'), 'utf8')) } } catch { /* novo */ }
  const d = today(now), m = d.slice(0, 7)
  if (l.day !== d) { l.day = d; l.chars = 0 }
  if (l.month !== m) { l.month = m; l.mchars = 0 }
  return l
}
export function canSpend(l, n, cfg) { return l.chars + n <= cfg.dayCap && l.mchars + n <= cfg.monthCap }
function writeLedger(dir, l) {
  mkdirSync(dir, { recursive: true })
  const tmp = join(dir, `ledger.json.${process.pid}.tmp`)
  writeFileSync(tmp, JSON.stringify(l))
  renameSync(tmp, join(dir, 'ledger.json'))
}

// Até 20 gerações novas por minuto, para um laço da página não esvaziar a conta.
const hits = []
export function resetTtsLimit() { hits.length = 0 }
export function allowMiss(now = Date.now(), limit = 20) {
  while (hits.length && now - hits[0] > 60_000) hits.shift()
  if (hits.length >= limit) return false
  hits.push(now)
  return true
}

export function elevenRequest(cfg, { voice, lang, text }) {
  const body = {
    text, model_id: cfg.model,
    voice_settings: voiceSettings(cfg.model),
  }
  if (LANG_CODE.has(cfg.model)) body.language_code = lang
  return {
    url: `https://api.elevenlabs.io/v1/text-to-speech/${voice}?output_format=mp3_44100_128`,
    init: { method: 'POST', headers: { 'xi-api-key': cfg.key, 'content-type': 'application/json', accept: 'audio/mpeg' }, body: JSON.stringify(body) },
  }
}

const inflight = new Map()
let reserved = 0 // caracteres de gerações em andamento, ainda fora do ledger

/** Devolve o caminho do mp3, gerando se preciso. Lança {status, msg}. */
export async function synth(cfg, q, fetchImpl = fetch, now = new Date()) {
  const hash = cacheKey({ model: cfg.model, ...q })
  const path = cachePath(cfg.dir, q.lang, hash)
  if (existsSync(path) && statSync(path).size > 0) return { path, hit: true }
  if (inflight.has(hash)) return inflight.get(hash)
  const p = (async () => {
    // Reserva os caracteres antes do primeiro await: frases diferentes ao mesmo tempo não passam juntas do teto.
    const l = readLedger(cfg.dir, now)
    if (!canSpend({ ...l, chars: l.chars + reserved, mchars: l.mchars + reserved }, q.text.length, cfg)) throw { status: 429, msg: 'teto de caracteres da ElevenLabs atingido' }
    if (!allowMiss(now.getTime())) throw { status: 429, msg: 'muitas frases novas por minuto' }
    reserved += q.text.length
    try {
    const { url, init } = elevenRequest(cfg, q)
    let r
    try { r = await fetchImpl(url, { ...init, signal: AbortSignal.timeout(30_000) }) }
    catch { throw { status: 502, msg: 'ElevenLabs não respondeu' } }
    if (!r.ok) {
      let detail = ''
      try { const j = await r.json(); detail = j?.detail?.status || j?.detail?.code || '' } catch { /* corpo não é JSON */ }
      throw { status: r.status === 401 ? 502 : r.status === 429 ? 429 : 502, msg: `ElevenLabs ${r.status}${detail ? ` (${detail})` : ''}` }
    }
    const buf = Buffer.from(await r.arrayBuffer())
    if (buf.length < 200) throw { status: 502, msg: 'áudio vazio' }
    mkdirSync(join(cfg.dir, q.lang, hash.slice(0, 2)), { recursive: true })
    const tmp = `${path}.${process.pid}.tmp`
    writeFileSync(tmp, buf)
    renameSync(tmp, path)
    const l2 = readLedger(cfg.dir, now)
    l2.chars += q.text.length; l2.mchars += q.text.length; l2.misses += 1
    writeLedger(cfg.dir, l2)
    return { path, hit: false }
    } finally { reserved -= q.text.length }
  })()
  inflight.set(hash, p)
  try { return await p } finally { inflight.delete(hash) }
}

export async function ttsRoute(req, res, url, json, cfg, fetchImpl = fetch) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return json(res, 405, { error: 'método' })
  if (url.pathname === '/api/tts/status') {
    const l = cfg.on ? readLedger(cfg.dir) : null
    return json(res, 200, { on: cfg.on, why: cfg.why || undefined, model: cfg.model, day: l ? { used: l.chars, cap: cfg.dayCap } : undefined, month: l ? { used: l.mchars, cap: cfg.monthCap } : undefined })
  }
  if (!cfg.on) return json(res, 503, { error: cfg.why })
  let q
  try { q = parseTts(url.searchParams, cfg.voices) } catch (e) { return json(res, 400, { error: e.message }) }
  try {
    const { path, hit } = await synth(cfg, q, fetchImpl)
    res.writeHead(200, {
      'content-type': 'audio/mpeg', 'content-length': statSync(path).size,
      'cache-control': 'private, max-age=604800', 'x-content-type-options': 'nosniff', 'x-tts-cache': hit ? 'hit' : 'miss',
    })
    if (req.method === 'HEAD') return res.end()
    createReadStream(path).pipe(res)
  } catch (e) {
    if (e?.status) return json(res, e.status, { error: e.msg })
    console.warn('tts falhou', e?.message)
    json(res, 500, { error: 'erro no servidor' })
  }
}
