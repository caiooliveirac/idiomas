// Voz ao vivo (D-80): GET /api/speak?lang=de&w=Hund
// O servidor pergunta aos provedores e devolve o link. Não grava o áudio.
// Forvo: o link vale cerca de 2 h e a chave fica só no .env (FORVO_KEY). Cache do mp3 é proibido pelo termo deles.
// Wikimedia: arquivo do Commons (Wiktionary e Lingua Libre), servido por eles, com a licença do próprio arquivo.
import { LANGS, PREFIX, ISO3 } from './speakLang.mjs'

const WORD = /^[\p{L}\p{M}][\p{L}\p{M}\p{N}'’ .-]{0,39}$/u
const FORVO_AUDIO = new Set(['apifree.forvo.com', 'apicommercial.forvo.com', 'audio.forvo.com'])
const WIKI_AUDIO = new Set(['upload.wikimedia.org'])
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

export function fileTitles(lang, word) {
  const pref = PREFIX[lang]
  if (!pref) return []
  let cap = word
  try { cap = word.replace(/^\p{L}/u, c => c.toLocaleUpperCase(lang)) } catch { /* locale desconhecida: fica a forma original */ }
  const forms = [...new Set([word, cap])]
  const prefs = lang === 'en' ? ['En-us', 'En-uk', 'En'] : [pref]
  const out = []
  for (const p of prefs) for (const f of forms) for (const ext of ['ogg', 'mp3']) out.push(`File:${p}-${f}.${ext}`)
  return out.slice(0, 8)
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

async function lookupWiki(q, fetchImpl, signal) {
  const titles = fileTitles(q.lang, q.word)
  const iso = ISO3[q.lang]
  const calls = []
  if (titles.length) {
    const p = new URLSearchParams({ action: 'query', titles: titles.join('|'), prop: 'imageinfo', iiprop: 'url|user|extmetadata', format: 'json' })
    calls.push(getJson(fetchImpl, `https://commons.wikimedia.org/w/api.php?${p}`, signal))
  }
  if (iso) {
    const qy = `incategory:"Lingua_Libre_pronunciation-${iso}" intitle:"${q.word}"`
    const p = new URLSearchParams({ action: 'query', generator: 'search', gsrsearch: qy, gsrnamespace: '6', gsrlimit: '2', prop: 'imageinfo', iiprop: 'url|user|extmetadata', format: 'json' })
    calls.push(getJson(fetchImpl, `https://commons.wikimedia.org/w/api.php?${p}`, signal))
  }
  if (!calls.length) return { status: { id: 'wikimedia', ok: false, detail: 'sem gravação' }, items: [] }
  try {
    const bodies = await Promise.all(calls.map(c => c.catch(() => null)))
    if (bodies.every(b => !b)) return { status: { id: 'wikimedia', ok: false, detail: 'fora do ar' }, items: [] }
    const seen = new Set()
    const items = []
    for (const b of bodies) for (const it of parseWikimedia(b)) {
      if (seen.has(it.url)) continue
      seen.add(it.url)
      items.push(it)
      if (items.length >= 3) break
    }
    return { status: { id: 'wikimedia', ok: items.length > 0, detail: items.length ? '' : 'sem gravação' }, items }
  } catch {
    return { status: { id: 'wikimedia', ok: false, detail: 'fora do ar' }, items: [] }
  }
}

/** Consulta os provedores. A resposta não contém a chave nem o URL que a carrega. */
export async function speakLookup(q, env, fetchImpl, signal) {
  const [a, b] = await Promise.all([
    lookupForvo(q, env, fetchImpl, signal),
    lookupWiki(q, fetchImpl, signal),
  ])
  return { word: q.word, lang: q.lang, providers: [a.status, b.status], items: [...a.items, ...b.items] }
}

export async function speakRoute(req, res, url, json, env = process.env, fetchImpl = globalThis.fetch) {
  if (req.method !== 'GET') return json(res, 405, { error: 'método' })
  let q
  try { q = parseSpeak(url.searchParams) } catch (e) { return json(res, 400, { error: e.message }) }
  if (!allowSpeak()) return json(res, 429, { error: 'muitas buscas' })
  let signal
  try { signal = AbortSignal.timeout(8000) } catch { signal = undefined }
  try {
    return json(res, 200, await speakLookup(q, env, fetchImpl, signal))
  } catch (e) {
    console.warn('speak falhou', e?.message)
    return json(res, 500, { error: 'erro no servidor' })
  }
}
