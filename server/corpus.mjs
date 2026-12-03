// Corpus Engine (W20, D-78): leitura pública do corpus de estudo e da mídia.
//   GET /api/corpus/stats                      matriz idioma × fonte (frases, traduções, gravações, horas, bytes)
//   GET /api/corpus/sentences?lang=de&…        frases de estudo com tradução, gravação e proveniência
//   GET /api/corpus/word?lang=de&w=Hund        pronúncia de palavra (Lingua Libre)
//   GET /media/corpus/<lang>/<fonte>/<aa>/<sha>.<ext>   arquivo de IDIOMAS_MEDIA_DIR
// Só lê. Conteúdo com licença aberta, por isso sem token. A tabela de avaliação nunca é lida aqui.
import { join, normalize } from 'node:path'

const LANG = /^[a-z]{2}$/
const SHA = /^[0-9a-f]{64}$/
const KEY = /^corpus\/([a-z]{2})\/([a-z0-9_]{2,24})\/([0-9a-f]{2})\/([0-9a-f]{64})\.(mp3|ogg|wav)$/
const KINDS = new Set(['original', 'derived', 'synthetic'])
const str = (x, max = 4000) => (typeof x === 'string' ? x.slice(0, max) : '')

/** Caminho do objeto dentro da pasta de mídia; null se a chave não tem a forma esperada. */
export function mediaPath(base, key) {
  if (!base || typeof key !== 'string') return null
  const m = KEY.exec(key)
  if (!m || m[3] !== m[4].slice(0, 2)) return null
  const full = normalize(join(base, key))
  return full.startsWith(normalize(base) + '/') ? full : null
}

/** /media/corpus/… → chave do objeto, ou null. */
export function mediaKey(pathname) {
  if (typeof pathname !== 'string' || !pathname.startsWith('/media/')) return null
  const key = pathname.slice(7)
  return KEY.test(key) ? key : null
}

export const mediaUrl = key => `/media/${key}`

const prov = p => p && typeof p.source_id === 'string' && typeof p.source_item === 'string' && typeof p.license === 'string' && p.license
  ? { source_id: p.source_id, source_item: str(p.source_item, 300), license: str(p.license, 80), author: str(p.author, 120), url: str(p.url, 500), kind: KINDS.has(p.kind) ? p.kind : 'original' }
  : null

export function checkSentence(r) {
  if (!r || !LANG.test(r.lang) || typeof r.id !== 'string' || !r.id.startsWith(r.lang + ':') || !str(r.text).trim() || !str(r.norm)) return null
  const provenance = (Array.isArray(r.provenance) ? r.provenance : []).map(prov).filter(Boolean)
  if (!provenance.length) return null // sem origem, não entra
  const translations = (Array.isArray(r.translations) ? r.translations : []).filter(t => t && LANG.test(t.lang) && str(t.text).trim() && t.license && typeof t.id === 'string')
    .map(t => ({ id: t.id, lang: t.lang, text: str(t.text), source_id: str(t.source_id, 40), source_item: str(t.source_item, 300), license: str(t.license, 80), author: str(t.author, 120), kind: KINDS.has(t.kind) ? t.kind : 'original' }))
  const num = (x, lo, hi) => (Number.isFinite(x) && x >= lo && x <= hi ? x : null)
  return {
    id: r.id, lang: r.lang, text: str(r.text), norm: str(r.norm), n_words: num(r.n_words, 0, 10000) ?? 0,
    lemmas: (Array.isArray(r.lemmas) ? r.lemmas : []).filter(x => typeof x === 'string').slice(0, 200),
    max_rank: num(r.max_rank, 1, 1e7), unknown: num(r.unknown, 0, 10000) ?? 0,
    grammar: (Array.isArray(r.grammar) ? r.grammar : []).filter(x => typeof x === 'string').slice(0, 40),
    cefr: /^(A1|A2|B1|B2|C1|C2)$/.test(r.cefr) ? r.cefr : null, difficulty: num(r.difficulty, 0, 1), quality: num(r.quality, 0, 1),
    register: str(r.register, 40) || null, domain: str(r.domain, 40) || null, provenance, translations,
  }
}

export function checkEval(r) {
  if (!r || !LANG.test(r.lang) || typeof r.id !== 'string' || !str(r.text).trim() || !str(r.norm) || !r.source_id || !r.source_item || !r.license) return null
  return { id: r.id, lang: r.lang, text: str(r.text), norm: str(r.norm), source_id: str(r.source_id, 40), source_item: str(r.source_item, 300), license: str(r.license, 80), data: r.data && typeof r.data === 'object' ? r.data : {} }
}

export function checkRecording(r) {
  if (!r || !SHA.test(r.id) || !LANG.test(r.lang) || !r.license || !r.source_id || !r.source_item) return null
  if (!r.sentence_id && !r.word) return null
  const m = KEY.exec(r.object_key || '')
  if (!m || m[1] !== r.lang || m[4] !== r.id) return null
  if (!Number.isSafeInteger(r.bytes) || r.bytes <= 0 || r.bytes > 20 * 1024 * 1024) return null
  return {
    id: r.id, lang: r.lang, sentence_id: r.sentence_id || null, word: r.word ? str(r.word, 120) : null, source_id: str(r.source_id, 40),
    source_item: str(r.source_item, 300), license: str(r.license, 80), author: str(r.author, 120), url: str(r.url, 500),
    speaker: str(r.speaker, 120), gender: str(r.gender, 16), duration_ms: Number.isSafeInteger(r.duration_ms) ? r.duration_ms : null,
    bytes: r.bytes, mime: { mp3: 'audio/mpeg', ogg: 'audio/ogg', wav: 'audio/wav' }[m[5]], object_key: r.object_key, kind: KINDS.has(r.kind) ? r.kind : 'original',
  }
}

/** Filtros da busca pedagógica, validados. Lança Error('…') com mensagem curta. */
export function parseQuery(sp) {
  const lang = sp.get('lang') || ''
  if (!LANG.test(lang)) throw new Error('lang')
  const int = (k, lo, hi, d) => { const v = Number(sp.get(k)); return sp.has(k) && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.floor(v))) : d }
  const list = k => (sp.get(k) || '').split(',').map(s => s.trim()).filter(Boolean).slice(0, 20)
  return {
    lang, lemmas: list('lemma').map(s => s.slice(0, 80)), grammar: list('grammar').map(s => s.slice(0, 40)),
    audio: sp.get('audio') === '1', source: /^[a-z0-9_]{2,24}$/.test(sp.get('source') || '') ? sp.get('source') : null,
    maxRank: int('maxRank', 1, 1e7, null), maxWords: int('maxWords', 1, 200, null),
    maxDifficulty: sp.has('maxDifficulty') && Number.isFinite(Number(sp.get('maxDifficulty'))) ? Math.min(1, Math.max(0, Number(sp.get('maxDifficulty')))) : null,
    exclude: list('exclude').filter(s => s.startsWith(lang + ':')), limit: int('limit', 1, 50, 10),
  }
}

/** SQL da busca (só corpus_sentence: a avaliação não entra). Pura, para testar. */
export function sentencesSql(f) {
  const p = [f.lang]
  const where = ['s.lang = $1', "s.review_status <> 'rejected'"]
  const add = (sql, v) => { p.push(v); where.push(sql.replace('$?', '$' + p.length)) }
  if (f.lemmas.length) add('s.lemmas && $?::text[]', f.lemmas)
  if (f.grammar.length) add('s.grammar && $?::text[]', f.grammar)
  if (f.maxRank) add('s.max_rank <= $?', f.maxRank)
  if (f.maxWords) add('s.n_words <= $?', f.maxWords)
  if (f.maxDifficulty !== null) add('s.difficulty <= $?', f.maxDifficulty)
  if (f.exclude.length) add('NOT (s.id = ANY($?::text[]))', f.exclude)
  if (f.source) add('EXISTS (SELECT 1 FROM corpus_provenance x WHERE x.sentence_id = s.id AND x.source_id = $?)', f.source)
  if (f.audio) where.push('EXISTS (SELECT 1 FROM corpus_recording r WHERE r.sentence_id = s.id)')
  p.push(f.limit)
  const sql = `SELECT s.id, s.lang, s.text, s.n_words, s.lemmas, s.max_rank, s.grammar, s.cefr, s.difficulty, s.register, s.domain,
  COALESCE((SELECT json_agg(json_build_object('lang', t.lang, 'text', t.text, 'license', t.license, 'source', t.source_id, 'kind', t.kind) ORDER BY t.lang)
    FROM corpus_translation t WHERE t.sentence_id = s.id), '[]') AS translations,
  COALESCE((SELECT json_agg(json_build_object('id', r.id, 'key', r.object_key, 'license', r.license, 'author', r.author, 'source', r.source_id,
    'gender', r.gender, 'duration_ms', r.duration_ms, 'url', r.url) ORDER BY r.id) FROM corpus_recording r WHERE r.sentence_id = s.id), '[]') AS recordings,
  COALESCE((SELECT json_agg(json_build_object('source', v.source_id, 'item', v.source_item, 'license', v.license, 'author', v.author, 'url', v.url, 'kind', v.kind))
    FROM corpus_provenance v WHERE v.sentence_id = s.id), '[]') AS provenance
FROM corpus_sentence s WHERE ${where.join(' AND ')} ORDER BY random() LIMIT $${p.length}`
  return { sql, params: p }
}

const withUrls = row => ({ ...row, recordings: (row.recordings || []).map(r => ({ ...r, src: mediaUrl(r.key) })) })

export const STATS_SQL = `WITH sp AS (SELECT DISTINCT s.id, s.lang, v.source_id FROM corpus_sentence s JOIN corpus_provenance v ON v.sentence_id = s.id)
SELECT sp.lang, sp.source_id AS source, count(*)::int AS sentences, sum(t.n)::int AS translations, sum(r.n)::int AS recordings,
  sum(r.ms)::bigint AS audio_ms,
  (SELECT count(DISTINCT l)::int FROM sp x JOIN corpus_sentence s ON s.id = x.id, unnest(s.lemmas) l WHERE x.lang = sp.lang AND x.source_id = sp.source_id) AS lemmas,
  (SELECT count(DISTINCT g)::int FROM sp x JOIN corpus_sentence s ON s.id = x.id, unnest(s.grammar) g WHERE x.lang = sp.lang AND x.source_id = sp.source_id) AS grammar
FROM sp
LEFT JOIN LATERAL (SELECT count(*) AS n FROM corpus_translation t WHERE t.sentence_id = sp.id) t ON true
LEFT JOIN LATERAL (SELECT count(*) AS n, COALESCE(sum(duration_ms), 0) AS ms FROM corpus_recording r WHERE r.sentence_id = sp.id) r ON true
GROUP BY 1, 2 ORDER BY 1, 2`
export const STATS_REC_SQL = `SELECT lang, source_id AS source, count(*)::int AS recordings, count(DISTINCT word)::int AS words,
  COALESCE(sum(duration_ms), 0)::bigint AS audio_ms, sum(bytes)::bigint AS bytes, string_agg(DISTINCT license, ', ') AS licenses
FROM corpus_recording GROUP BY 1, 2 ORDER BY 1, 2`
export const STATS_EVAL_SQL = 'SELECT lang, source_id AS source, count(*)::int AS eval FROM corpus_eval_sentence GROUP BY 1, 2'

/** Responde às rotas /api/corpus/*. `pool()` devolve um pg.Pool (ou lança se não houver banco). */
export async function corpusRoute(req, res, url, pool, json) {
  if (req.method !== 'GET') return json(res, 405, { error: 'método' })
  let db
  try { db = await pool() } catch { return json(res, 503, { error: 'corpus desligado no servidor' }) }
  try {
    if (url.pathname === '/api/corpus/stats') {
      const [a, b, c] = await Promise.all([db.query(STATS_SQL), db.query(STATS_REC_SQL), db.query(STATS_EVAL_SQL)])
      return json(res, 200, { study: a.rows, recordings: b.rows, eval: c.rows })
    }
    if (url.pathname === '/api/corpus/sentences') {
      let f
      try { f = parseQuery(url.searchParams) } catch (e) { return json(res, 400, { error: e.message }) }
      const { sql, params } = sentencesSql(f)
      const r = await db.query(sql, params)
      return json(res, 200, { items: r.rows.map(withUrls) })
    }
    if (url.pathname === '/api/corpus/word') {
      const lang = url.searchParams.get('lang') || ''
      const w = (url.searchParams.get('w') || '').trim().toLocaleLowerCase().slice(0, 120)
      if (!LANG.test(lang) || !w) return json(res, 400, { error: 'lang ou w' })
      const r = await db.query(`SELECT id, object_key AS key, license, author, speaker, url, source_id AS source FROM corpus_recording
        WHERE lang = $1 AND lower(word) = $2 ORDER BY id LIMIT 3`, [lang, w])
      return json(res, 200, { items: r.rows.map(x => ({ ...x, src: mediaUrl(x.key) })) })
    }
    return json(res, 404, { error: 'não encontrado' })
  } catch (e) {
    console.warn('corpus falhou', e?.message)
    return json(res, 500, { error: 'erro no servidor' })
  }
}
