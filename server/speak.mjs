// Voz ao vivo (D-80, D-82, D-83): GET /api/speak?lang=de&w=Hund
// O servidor pergunta aos provedores e devolve o link. Não grava o áudio.
// Forvo: o link vale cerca de 2 h e a chave fica só no .env (FORVO_KEY). Cache do mp3 é proibido pelo termo deles.
// Wikimedia: arquivo do Commons (nome convencional, os que o Wiktionary lista para a mesma palavra, e Lingua Libre).
// Tatoeba (D-82): frase curta com gravação. Licença vazia fica de fora. O mp3 continua no Tatoeba.
// Shtooka (D-87): russo, pelo OpenRussian. A licença é a que está no arquivo. O mp3 continua no S3 deles.
// Inglês UK/US (D-87): o dictionaryapi.dev aponta a gravação do Wiktionary, com a licença de cada arquivo.
import { LANGS, PREFIX, ISO3 } from './speakLang.mjs'

const WORD = /^[\p{L}\p{M}][\p{L}\p{M}\p{N}'’ .-]{0,39}$/u
const FORVO_AUDIO = new Set(['apifree.forvo.com', 'apicommercial.forvo.com', 'audio.forvo.com'])
const WIKI_AUDIO = new Set(['upload.wikimedia.org'])
const TATOEBA_AUDIO = new Set(['tatoeba.org', 'www.tatoeba.org'])
const SHTOOKA_AUDIO = new Set(['s3.eu-central-1.amazonaws.com'])
const EN_AUDIO = new Set(['api.dictionaryapi.dev'])
// Mesma ordem da D-77: licença mais aberta primeiro. Vazio e "Licensing issue" não entram.
const TATOEBA_LIC = {
  'CC0': 0,
  'CC BY 4.0': 1, 'CC BY 3.0': 2,
  'CC BY-SA 4.0': 3, 'CC BY-SA 3.0': 4,
  'CC BY-NC 4.0': 5, 'CC BY-NC 3.0': 6,
  'CC BY-NC-SA 4.0': 7, 'CC BY-NC-SA 3.0': 8,
  'CC BY-ND 4.0': 9, 'CC BY-ND 3.0': 10,
  'CC BY-NC-ND 4.0': 11, 'CC BY-NC-ND 3.0': 12,
}
const UA = 'idiomas-speak/1.0 (+https://idiomas.mnrs.com.br)'

const hits = []
export function resetSpeakLimit() { hits.length = 0 }
export function allowSpeak(now = Date.now(), limit = 40) {
  while (hits.length && now - hits[0] > 60_000) hits.shift()
  if (hits.length >= limit) return false
  hits.push(now)
  return true
}

/** URL https de um host permitido, sem usuário na URL. */
export function safeAudioUrl(raw, hosts) {
  if (typeof raw !== 'string' || raw.length > 800) return null
  let u
  try { u = new URL(raw) } catch { return null }
  if (u.protocol !== 'https:' || u.username || u.password || !hosts.has(u.hostname)) return null
  return u.toString()
}

export function parseSpeak(sp) {
  const lang = sp.get('lang') || ''
  const word = (sp.get('w') || '').normalize('NFC').trim()
  if (!LANGS.has(lang)) throw new Error('lang')
  if (!WORD.test(word) || word.length > 40 || !/\p{L}/u.test(word)) throw new Error('w')
  return { lang, word }
}

export function forvoKey(env) {
  const k = String(env?.FORVO_KEY || '').trim()
  return /^[A-Za-z0-9_-]{8,128}$/.test(k) ? k : ''
}

export function forvoHost(env) {
  const h = String(env?.FORVO_HOST || '').trim()
  return h === 'apicommercial.forvo.com' ? h : 'apifree.forvo.com'
}

/** A chave entra só nesta URL, que nunca volta na resposta. */
export function forvoRequest(key, host, lang, word) {
  const w = encodeURIComponent(word)
  return `https://${host}/key/${encodeURIComponent(key)}/format/json/action/word-pronunciations/word/${w}/language/${lang}/order/rate-desc/limit/3`
}

const clip = (provider, url, user, lic, page) => ({ provider, url, user: String(user || '').replace(/\s+/g, ' ').trim().slice(0, 80), lic: String(lic || '').slice(0, 80), page })

export function tatoebaRequest(iso, word) {
  const p = new URLSearchParams({ lang: iso, q: `=${word}`, has_audio: 'yes', include: 'audios', sort: 'words', limit: '8' })
  return `https://api.tatoeba.org/v1/sentences?${p}`
}

/** Frases com gravação reutilizável. A URL é a do download público, não a do CSV antigo. */
export function parseTatoeba(body) {
  const rows = Array.isArray(body?.data) ? body.data : []
  const out = []
  for (const s of rows) {
    if (!s || !Number.isInteger(s.id) || typeof s.text !== 'string') continue
    const audios = (Array.isArray(s.audios) ? s.audios : [])
      .filter(a => a && TATOEBA_LIC[a.license] !== undefined && Number.isInteger(a.id))
    if (!audios.length) continue
    audios.sort((a, b) => TATOEBA_LIC[a.license] - TATOEBA_LIC[b.license] || a.id - b.id)
    const a = audios[0]
    const url = `https://tatoeba.org/en/audio/download/${a.id}`
    if (!safeAudioUrl(url, TATOEBA_AUDIO)) continue
    const text = s.text.replace(/\s+/g, ' ').trim().slice(0, 42)
    out.push(clip('tatoeba', url, `${a.author || 'anônimo'} · ${text}`, a.license, `https://tatoeba.org/sentences/show/${s.id}`))
    if (out.length >= 3) break
  }
  return out
}

export function parseForvo(body, word, lang) {
  const items = Array.isArray(body?.items) ? body.items : []
  const page = `https://forvo.com/word/${encodeURIComponent(word)}/#${lang}`
  const out = []
  for (const it of items) {
    const url = safeAudioUrl(it?.pathmp3 || it?.pathogg, FORVO_AUDIO)
    if (!url) continue
    out.push(clip('forvo', url, it.username, 'Forvo', page))
    if (out.length >= 3) break
  }
  return out
}

function wordForms(lang, word) {
  let cap = word
  try { cap = word.replace(/^\p{L}/u, c => c.toLocaleUpperCase(lang)) } catch { /* locale desconhecida: fica a forma original */ }
  return [...new Set([word, cap])]
}

function prefixes(lang) {
  if (!PREFIX[lang]) return []
  return lang === 'en' ? ['En-us', 'En-uk', 'En'] : [PREFIX[lang]]
}

export function fileTitles(lang, word) {
  const prefs = prefixes(lang)
  if (!prefs.length) return []
  const out = []
  for (const p of prefs) for (const f of wordForms(lang, word)) for (const ext of ['ogg', 'mp3']) out.push(`File:${p}-${f}.${ext}`)
  return out.slice(0, 8)
}

/** Uma página por forma (Hund e hund). O host é o código do idioma, já fechado na lista. */
export function wiktionaryRequests(lang, word) {
  if (!prefixes(lang).length) return []
  return wordForms(lang, word).map(f => `https://${lang}.wiktionary.org/api/rest_v1/page/media-list/${encodeURIComponent(f)}`)
}

const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Áudios da página que são a palavra neste idioma. Frase de exemplo e outro idioma ficam de fora. */
export function wiktAudioTitles(lang, word, bodies) {
  const prefs = prefixes(lang)
  if (!prefs.length || !word) return []
  const re = new RegExp(`^(?:${prefs.map(escRe).join('|')})-(?:[a-z]{2}-)?${escRe(word)}(?:[-_ ]?\\d{1,2})?\\.(?:ogg|mp3|oga|wav|opus)$`, 'i')
  const lists = Array.isArray(bodies) ? bodies : [bodies]
  const out = []
  for (const body of lists) {
    for (const it of (Array.isArray(body?.items) ? body.items : [])) {
      if (!it || it.type !== 'audio') continue
      const raw = String(it.title || '')
      const i = raw.indexOf(':')
      const name = (i >= 0 ? raw.slice(i + 1) : raw).trim()
      if (!re.test(name)) continue
      out.push(`File:${name}`)
    }
  }
  return [...new Set(out)].slice(0, 8)
}

const textOf = html => String(html || '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim()

export function licenseOk(name) {
  const s = String(name || '').toLowerCase()
  if (!s || /all rights|fair use|non-free|copyright only/.test(s)) return false
  return /cc0|cc by|public domain|\bpd\b|gfdl/.test(s)
}

export function parseWikimedia(body) {
  const pages = body?.query?.pages
  if (!pages || typeof pages !== 'object') return []
  const out = []
  for (const p of Object.values(pages)) {
    if (!p || p.missing !== undefined) continue
    const info = p.imageinfo?.[0]
    const url = safeAudioUrl(info?.url, WIKI_AUDIO)
    const meta = info?.extmetadata || {}
    const lic = textOf(meta.LicenseShortName?.value)
    if (!url || !licenseOk(lic)) continue
    const title = String(p.title || '')
    const page = title.startsWith('File:') ? `https://commons.wikimedia.org/wiki/${encodeURIComponent(title).replace(/%3A/g, ':')}` : 'https://commons.wikimedia.org/'
    const user = info.user || textOf(meta.Artist?.value)
    out.push(clip('wikimedia', url, user, lic, page))
  }
  return out
}

async function getJson(fetchImpl, url, signal) {
  const r = await fetchImpl(url, { signal, headers: { accept: 'application/json', 'user-agent': UA } })
  if (!r.ok) { const e = new Error('http'); e.status = r.status; throw e }
  return r.json()
}

async function lookupForvo(q, env, fetchImpl, signal) {
  const key = forvoKey(env)
  if (!key) return { status: { id: 'forvo', ok: false, detail: 'sem chave no servidor' }, items: [] }
  try {
    const body = await getJson(fetchImpl, forvoRequest(key, forvoHost(env), q.lang, q.word), signal)
    const items = parseForvo(body, q.word, q.lang)
    return { status: { id: 'forvo', ok: items.length > 0, detail: items.length ? '' : 'sem gravação' }, items }
  } catch (e) {
    const detail = e?.status === 401 || e?.status === 403 ? 'chave recusada' : 'fora do ar'
    return { status: { id: 'forvo', ok: false, detail }, items: [] }
  }
}

function commonsByTitles(titles, fetchImpl, signal) {
  if (!titles.length) return Promise.resolve(null)
  const p = new URLSearchParams({ action: 'query', titles: titles.join('|'), prop: 'imageinfo', iiprop: 'url|user|extmetadata', format: 'json' })
  return getJson(fetchImpl, `https://commons.wikimedia.org/w/api.php?${p}`, signal)
}

function takeClips(bodies, seen, into, limit) {
  for (const b of bodies) for (const it of parseWikimedia(b)) {
    if (seen.has(it.url) || into.length >= limit) continue
    seen.add(it.url)
    into.push(it)
  }
}

async function lookupWiki(q, fetchImpl, signal) {
  const titles = fileTitles(q.lang, q.word)
  const iso = ISO3[q.lang]
  const ll = iso
    ? getJson(fetchImpl, `https://commons.wikimedia.org/w/api.php?${new URLSearchParams({
      action: 'query', generator: 'search', gsrnamespace: '6', gsrlimit: '2', prop: 'imageinfo', iiprop: 'url|user|extmetadata', format: 'json',
      gsrsearch: `incategory:"Lingua_Libre_pronunciation-${iso}" intitle:"${q.word}"`,
    })}`, signal).catch(() => null)
    : Promise.resolve(null)
  const wikt = Promise.all(wiktionaryRequests(q.lang, q.word).map(u => getJson(fetchImpl, u, signal).catch(() => null)))
  try {
    const [guess, llBody, wiktBodies] = await Promise.all([
      commonsByTitles(titles, fetchImpl, signal).catch(() => null),
      ll,
      wikt,
    ])
    const wiktOk = Array.isArray(wiktBodies) && wiktBodies.some(Boolean)
    if (!guess && !llBody && !wiktOk) return { status: { id: 'wikimedia', ok: false, detail: 'fora do ar' }, items: [] }
    const seen = new Set()
    const items = []
    takeClips([guess], seen, items, 3)
    const listed = wiktAudioTitles(q.lang, q.word, wiktBodies)
    const extra = (guess ? listed.filter(t => !titles.includes(t)) : listed).slice(0, 8)
    if (extra.length && items.length < 3) takeClips([await commonsByTitles(extra, fetchImpl, signal).catch(() => null)], seen, items, 3)
    // A Lingua Libre vem depois das gravações da palavra, e não no lugar delas.
    takeClips([llBody], seen, items, 5)
    return { status: { id: 'wikimedia', ok: items.length > 0, detail: items.length ? '' : 'sem gravação' }, items }
  } catch {
    return { status: { id: 'wikimedia', ok: false, detail: 'fora do ar' }, items: [] }
  }
}

const SHTOOKA_PATH = /^\/openrussian\/audio\/shtooka\/[a-f0-9]{16,64}\.mp3$/i

/** O OpenRussian responde 302 para o mp3 do Shtooka. Outro host ou outro caminho não entra. */
export function shtookaAudioUrl(status, location) {
  if (status !== 301 && status !== 302 && status !== 303 && status !== 307 && status !== 308) return null
  const url = safeAudioUrl(location, SHTOOKA_AUDIO)
  if (!url) return null
  const u = new URL(url)
  if (u.search || !SHTOOKA_PATH.test(u.pathname)) return null
  return url
}

function synchsafe(b, o) {
  return ((b[o] & 127) << 21) | ((b[o + 1] & 127) << 14) | ((b[o + 2] & 127) << 7) | (b[o + 3] & 127)
}

function id3Text(data) {
  if (!data.length) return ''
  const enc = data[0]
  const rest = data.subarray(1)
  if (enc === 1 || enc === 2) {
    const be = rest[0] === 0xFE && rest[1] === 0xFF
    const body = (be || (rest[0] === 0xFF && rest[1] === 0xFE)) ? rest.subarray(2) : rest
    return new TextDecoder(be ? 'utf-16be' : 'utf-16le').decode(body)
  }
  return new TextDecoder('latin1').decode(rest)
}

/** "Creative Commons BY" e as variantes. Sem essa frase no arquivo, a gravação fica de fora. */
export function shtookaLicense(s) {
  const t = String(s || '').toLowerCase().replace(/\s+/g, ' ')
  if (!t.includes('creative commons') && !t.includes('cc0') && !t.includes('cc by')) return ''
  if (t.includes('by-nc-sa') || t.includes('by nc sa')) return 'CC BY-NC-SA'
  if (t.includes('by-nc-nd') || t.includes('by nc nd')) return 'CC BY-NC-ND'
  if (t.includes('by-nc') || t.includes('by nc')) return 'CC BY-NC'
  if (t.includes('by-sa') || t.includes('by sa')) return 'CC BY-SA'
  if (t.includes('by-nd') || t.includes('by nd')) return 'CC BY-ND'
  if (t.includes('cc0') || t.includes('public domain')) return 'CC0'
  if (t.includes(' by') || t.endsWith('by')) return 'CC BY'
  return ''
}

/** Lê a licença e o falante no começo do mp3. Não guarda o arquivo. */
export function parseShtookaId3(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || [])
  if (b.length < 10 || String.fromCharCode(b[0], b[1], b[2]) !== 'ID3' || (b[3] !== 3 && b[3] !== 4)) return null
  const end = Math.min(b.length, 10 + synchsafe(b, 6))
  let i = 10
  let lic = ''
  let user = ''
  while (i + 10 <= end) {
    const id = String.fromCharCode(b[i], b[i + 1], b[i + 2], b[i + 3])
    if (id === '\0\0\0\0' || !/^[A-Z0-9]{4}$/.test(id)) break
    const sz = b[3] === 4 ? synchsafe(b, i + 4) : ((b[i + 4] << 24) | (b[i + 5] << 16) | (b[i + 6] << 8) | b[i + 7]) >>> 0
    if (!sz || i + 10 + sz > b.length) break
    if (id === 'TXXX') {
      const parts = id3Text(b.subarray(i + 10, i + 10 + sz)).split('\0').map(s => s.trim()).filter(Boolean)
      const desc = (parts[0] || '').toUpperCase()
      const val = parts.slice(1).join(' ').trim()
      if (desc === 'LICENSE' || desc === 'SWAC_COLL_LICENSE') lic = shtookaLicense(val) || lic
      if (desc === 'SWAC_SPEAK_NAME' && val) user = val
      if (desc === 'SWAC_COLL_AUTHORS' && !user && val) user = val.split(',')[0].trim()
    }
    i += 10 + sz
  }
  if (!lic) return null
  return { lic, user: (user || 'Shtooka').replace(/\s+/g, ' ').trim().slice(0, 80) }
}

function headerGet(headers, name) {
  if (!headers) return ''
  if (typeof headers.get === 'function') return headers.get(name) || headers.get(name.toLowerCase()) || ''
  return headers[name] || headers[name.toLowerCase()] || ''
}

/** Só os primeiros bytes. O resto do mp3 não entra na memória. */
async function firstBytes(res, max) {
  const reader = res?.body?.getReader?.()
  if (!reader) {
    const all = new Uint8Array(await res.arrayBuffer())
    return all.subarray(0, max)
  }
  const chunks = []
  let n = 0
  try {
    while (n < max) {
      const { done, value } = await reader.read()
      if (done || !value) break
      chunks.push(value)
      n += value.length
    }
  } finally {
    try { await reader.cancel() } catch { /* corpo já fechado */ }
  }
  const out = new Uint8Array(Math.min(n, max))
  let o = 0
  for (const c of chunks) {
    const take = Math.min(c.length, out.length - o)
    if (take > 0) out.set(c.subarray(0, take), o)
    o += take
  }
  return out
}

async function lookupShtooka(q, fetchImpl, signal) {
  if (q.lang !== 'ru') return null
  const page = `https://en.openrussian.org/ru/${encodeURIComponent(q.word)}`
  try {
    const redir = await fetchImpl(`https://api.openrussian.org/read/ru/${encodeURIComponent(q.word)}`, { signal, redirect: 'manual', headers: { 'user-agent': UA } })
    const audio = shtookaAudioUrl(redir?.status, headerGet(redir?.headers, 'location'))
    if (!audio) return { status: { id: 'shtooka', ok: false, detail: redir?.status >= 500 ? 'fora do ar' : 'sem gravação' }, items: [] }
    const head = await fetchImpl(audio, { signal, headers: { 'user-agent': UA, range: 'bytes=0-16383' } })
    if (!head?.ok) return { status: { id: 'shtooka', ok: false, detail: 'fora do ar' }, items: [] }
    const meta = parseShtookaId3(await firstBytes(head, 16384))
    if (!meta) return { status: { id: 'shtooka', ok: false, detail: 'sem gravação' }, items: [] }
    return { status: { id: 'shtooka', ok: true, detail: '' }, items: [clip('shtooka', audio, meta.user, meta.lic, page)] }
  } catch {
    return { status: { id: 'shtooka', ok: false, detail: 'fora do ar' }, items: [] }
  }
}

export function enLicense(name) {
  const s = String(name || '').trim()
  const t = s.toLowerCase()
  if (!s || /all rights|non-free|fair use/.test(t)) return ''
  if (t.includes('public domain') || t === 'pd') return 'Public domain'
  if (t.includes('cc0')) return 'CC0'
  if (!/(^|[^a-z])by/.test(t)) return ''
  return t.startsWith('cc') ? s : `CC ${s}`
}

/** Pronúncia UK/US que o dictionaryapi.dev tira do Wiktionary. Sem licença, fica de fora. */
export function parseEnAudio(body) {
  const rows = Array.isArray(body) ? body : []
  const out = []
  const seen = new Set()
  for (const e of rows) {
    for (const ph of (Array.isArray(e?.phonetics) ? e.phonetics : [])) {
      const url = safeAudioUrl(ph?.audio, EN_AUDIO)
      if (!url) continue
      const u = new URL(url)
      if (u.search || !u.pathname.startsWith('/media/pronunciations/en/') || !u.pathname.endsWith('.mp3') || u.pathname.includes('..')) continue
      const lic = enLicense(ph?.license?.name)
      if (!lic || seen.has(url)) continue
      seen.add(url)
      const region = u.pathname.includes('-uk.') ? 'Reino Unido' : u.pathname.includes('-us.') ? 'Estados Unidos' : 'inglês'
      const page = safeAudioUrl(ph?.sourceUrl, new Set(['commons.wikimedia.org'])) || ''
      out.push(clip('en-audio', url, region, lic, page))
      if (out.length >= 2) return out
    }
  }
  return out
}

async function lookupEnAudio(q, fetchImpl, signal) {
  if (q.lang !== 'en') return null
  try {
    const body = await getJson(fetchImpl, `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(q.word)}`, signal)
    const items = parseEnAudio(body)
    return { status: { id: 'en-audio', ok: items.length > 0, detail: items.length ? '' : 'sem gravação' }, items }
  } catch (e) {
    return { status: { id: 'en-audio', ok: false, detail: e?.status === 404 ? 'sem gravação' : 'fora do ar' }, items: [] }
  }
}

async function lookupTatoeba(q, fetchImpl, signal) {
  const iso = ISO3[q.lang]
  if (!iso) return { status: { id: 'tatoeba', ok: false, detail: 'sem gravação' }, items: [] }
  try {
    const body = await getJson(fetchImpl, tatoebaRequest(iso, q.word), signal)
    const items = parseTatoeba(body)
    return { status: { id: 'tatoeba', ok: items.length > 0, detail: items.length ? '' : 'sem gravação' }, items }
  } catch {
    return { status: { id: 'tatoeba', ok: false, detail: 'fora do ar' }, items: [] }
  }
}

/** Consulta os provedores. A resposta não contém a chave nem o URL que a carrega. */
export async function speakLookup(q, env, fetchImpl, signal) {
  const parts = (await Promise.all([
    lookupForvo(q, env, fetchImpl, signal),
    lookupWiki(q, fetchImpl, signal),
    lookupTatoeba(q, fetchImpl, signal),
    lookupShtooka(q, fetchImpl, signal),
    lookupEnAudio(q, fetchImpl, signal),
  ])).filter(Boolean)
  return { word: q.word, lang: q.lang, providers: parts.map(p => p.status), items: parts.flatMap(p => p.items) }
}

export async function speakRoute(req, res, url, json, env = process.env, fetchImpl = globalThis.fetch) {
  if (req.method !== 'GET') return json(res, 405, { error: 'método' })
  let q
  try { q = parseSpeak(url.searchParams) } catch (e) { return json(res, 400, { error: e.message }) }
  if (!allowSpeak()) return json(res, 429, { error: 'muitas buscas' })
  let signal
  // 12 s: o Tatoeba, nesta rede, passou de 8 s e a frase sumia como "fora do ar".
  try { signal = AbortSignal.timeout(12000) } catch { signal = undefined }
  try {
    return json(res, 200, await speakLookup(q, env, fetchImpl, signal))
  } catch (e) {
    console.warn('speak falhou', e?.message)
    return json(res, 500, { error: 'erro no servidor' })
  }
}
