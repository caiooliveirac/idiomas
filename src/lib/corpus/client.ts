// Leitura do Corpus Engine pelo servidor do site (GET /api/corpus/*). No Artifact não há rede para o
// servidor: as funções devolvem [] e a tela some, sem erro.
import type { CorpusSentence, WordRecording } from './types'

export interface CorpusQuery { lang: string; lemma?: string[]; grammar?: string[]; audio?: boolean; maxRank?: number; maxWords?: number; maxDifficulty?: number; exclude?: string[]; limit?: number; source?: string }

export function corpusQueryString(q: CorpusQuery): string {
  const p = new URLSearchParams({ lang: q.lang })
  if (q.lemma?.length) p.set('lemma', q.lemma.join(','))
  if (q.grammar?.length) p.set('grammar', q.grammar.join(','))
  if (q.audio) p.set('audio', '1')
  if (q.maxRank) p.set('maxRank', String(q.maxRank))
  if (q.maxWords) p.set('maxWords', String(q.maxWords))
  if (q.maxDifficulty !== undefined) p.set('maxDifficulty', String(q.maxDifficulty))
  if (q.exclude?.length) p.set('exclude', q.exclude.slice(-20).join(','))
  if (q.limit) p.set('limit', String(q.limit))
  if (q.source) p.set('source', q.source)
  return p.toString()
}

type Get = (u: string) => Promise<any>
async function defaultGet(u: string) {
  if (typeof fetch !== 'function' || typeof location === 'undefined' || !/^https?:$/.test(location.protocol)) return null
  const r = await fetch(u, { headers: { accept: 'application/json' } })
  const ct = r.headers.get('content-type') || ''
  return r.ok && ct.includes('json') ? r.json() : null
}

const okSentence = (x: any): x is CorpusSentence => !!x && typeof x.id === 'string' && typeof x.text === 'string' && Array.isArray(x.recordings) && Array.isArray(x.translations)
const okSrc = (s: unknown) => typeof s === 'string' && /^\/media\/corpus\/[a-z]{2}\/[a-z0-9_]+\/[0-9a-f]{2}\/[0-9a-f]{64}\.(mp3|ogg|wav)$/.test(s)

export async function searchCorpus(q: CorpusQuery, get: Get = defaultGet): Promise<CorpusSentence[]> {
  try {
    const j = await get(`/api/corpus/sentences?${corpusQueryString(q)}`)
    return (Array.isArray(j?.items) ? j.items : []).filter(okSentence)
      .map((s: CorpusSentence) => ({ ...s, recordings: s.recordings.filter(r => okSrc(r.src) && !!r.license) }))
  } catch { return [] }
}

const wordCache = new Map<string, Promise<WordRecording[]>>()
export function wordAudio(lang: string, w: string, get: Get = defaultGet): Promise<WordRecording[]> {
  const k = `${lang}:${w.toLocaleLowerCase()}`
  if (!wordCache.has(k)) {
    wordCache.set(k, get(`/api/corpus/word?lang=${encodeURIComponent(lang)}&w=${encodeURIComponent(w)}`)
      .then(j => (Array.isArray(j?.items) ? j.items : []).filter((r: WordRecording) => okSrc(r.src) && !!r.license))
      .catch(() => []))
  }
  return wordCache.get(k)!
}
export const forgetWordAudio = () => wordCache.clear()

const LIVE_HOSTS = new Set(['apifree.forvo.com', 'apicommercial.forvo.com', 'audio.forvo.com', 'upload.wikimedia.org', 'tatoeba.org', 'www.tatoeba.org'])
const PAGE_HOSTS = new Set(['forvo.com', 'www.forvo.com', 'commons.wikimedia.org', 'tatoeba.org', 'www.tatoeba.org', 'en.openrussian.org'])
const LIVE_PROV = new Set(['forvo', 'wikimedia', 'tatoeba', 'shtooka', 'en-audio'])
const SHTOOKA_PATH = /^\/openrussian\/audio\/shtooka\/[a-f0-9]{16,64}\.mp3$/i

export interface LiveClip { provider: 'forvo' | 'wikimedia' | 'tatoeba' | 'shtooka' | 'en-audio'; url: string; user: string; lic: string; page: string }
export interface LiveProvider { id: string; ok: boolean; detail: string }

/** URL de áudio que a página pode tocar. S3 e o dicionário só no caminho da gravação, sem query. */
export function liveUrlOk(u: string): boolean {
  try {
    const x = new URL(u)
    if (x.protocol !== 'https:' || x.username || x.password) return false
    if (x.hostname === 's3.eu-central-1.amazonaws.com') return x.search === '' && SHTOOKA_PATH.test(x.pathname)
    if (x.hostname === 'api.dictionaryapi.dev') {
      return x.search === '' && x.pathname.startsWith('/media/pronunciations/en/') && x.pathname.endsWith('.mp3') && !x.pathname.includes('..')
    }
    return LIVE_HOSTS.has(x.hostname)
  } catch { return false }
}

export function speakHere(): boolean {
  if (typeof location === 'undefined') return false
  const h = location.hostname
  return h === 'idiomas.mnrs.com.br' || h === '127.0.0.1' || h === 'localhost'
}

const pageOk = (u: string) => {
  try { const x = new URL(u); return x.protocol === 'https:' && PAGE_HOSTS.has(x.hostname) } catch { return false }
}

/** Provedores ao vivo, no clique. Sem cache: o link do Forvo expira e o termo proíbe guardar o áudio. */
export async function liveVoices(lang: string, w: string, get: Get = defaultGet): Promise<{ items: LiveClip[]; providers: LiveProvider[] }> {
  const empty = { items: [] as LiveClip[], providers: [] as LiveProvider[] }
  try {
    const j = await get(`/api/speak?lang=${encodeURIComponent(lang)}&w=${encodeURIComponent(w)}`)
    if (!j) return empty
    const items = (Array.isArray(j.items) ? j.items : []).filter((c: LiveClip) => LIVE_PROV.has(c?.provider) && liveUrlOk(c.url) && !!c.lic)
      .map((c: LiveClip) => ({ provider: c.provider, url: c.url, user: String(c.user || ''), lic: String(c.lic), page: pageOk(c.page) ? c.page : '' }))
    const providers = (Array.isArray(j.providers) ? j.providers : []).filter((p: LiveProvider) => p && typeof p.id === 'string')
    return { items, providers }
  } catch { return empty }
}

/** Nota do ditado: fração de palavras da frase que o aluno escreveu na ordem (LCS por palavra, sem pontuação/caixa). */
export function dictationScore(target: string, typed: string): { score: number; missed: string[] } {
  const w = (s: string) => s.normalize('NFC').toLocaleLowerCase().replace(/[^\p{L}\p{M}\p{N}\s'’-]/gu, ' ').split(/\s+/).filter(Boolean)
  const a = w(target), b = w(typed)
  if (!a.length) return { score: 0, missed: [] }
  const dp = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0))
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1])
  const missed: string[] = []
  let i = 0, j = 0
  while (i < a.length) {
    if (j < b.length && a[i] === b[j]) { i++; j++ } else if (j < b.length && dp[i][j + 1] >= dp[i + 1][j]) j++
    else { missed.push(a[i]); i++ }
  }
  return { score: dp[0][0] / a.length, missed }
}
