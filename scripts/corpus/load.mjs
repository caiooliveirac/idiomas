#!/usr/bin/env node
// Corpus Engine (W20, D-78): põe um lote de importador no Postgres e a mídia no armazenamento.
//   node scripts/corpus/load.mjs <pasta-do-lote> [<outra>…]
// Precisa de DATABASE_URL ou PG* (o mesmo .env do servidor) e IDIOMAS_MEDIA_DIR (pasta fora do git; a chave do
// objeto é o caminho relativo, então trocar por um bucket não muda o banco). Rodar de novo não duplica nada:
// frases, traduções e gravações têm id estável e entram com ON CONFLICT.
import { copyFileSync, createReadStream, existsSync, mkdirSync, readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { dirname, join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'
import { checkRecording, checkSentence, checkEval, mediaPath } from '../../server/corpus.mjs'

const root = fileURLToPath(new URL('../..', import.meta.url))

export function loadEnv() {
  try {
    for (const line of readFileSync(join(root, '.env'), 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*?)\s*$/)
      if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2')
    }
  } catch { /* sem .env */ }
}

async function* rows(path) {
  if (!existsSync(path)) return
  const rl = createInterface({ input: createReadStream(path, 'utf8'), crlfDelay: Infinity })
  for await (const line of rl) if (line.trim()) yield JSON.parse(line)
}

const sha256 = p => createHash('sha256').update(readFileSync(p)).digest('hex')

export async function upsertSources(q) {
  const reg = JSON.parse(readFileSync(join(root, 'src/lib/corpus/sources.json'), 'utf8')).sources
  for (const s of reg) {
    await q(`INSERT INTO corpus_source (id, name, url, license, redistribute, terms_note, role) VALUES ($1,$2,$3,$4,$5,$6,$7)
      ON CONFLICT (id) DO UPDATE SET name=$2, url=$3, license=$4, redistribute=$5, terms_note=$6, role=$7`,
    [s.id, s.name, s.url, s.license, s.redistribute, s.terms, s.role])
  }
  return new Map(reg.map(s => [s.id, s]))
}

export async function loadBundle(dir, q, mediaDir) {
  const man = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'))
  const reg = await upsertSources(q)
  const src = reg.get(man.source)
  if (!src) throw new Error(`fonte desconhecida: ${man.source}`)
  await q(`INSERT INTO corpus_import (id, source_id, lang, version, params) VALUES ($1,$2,$3,$4,$5)
    ON CONFLICT (id) DO UPDATE SET started_at=now(), finished_at=NULL`, [man.import_id, man.source, man.lang, man.version, man.params])
  const n = { sentences: 0, eval: 0, translations: 0, recordings: 0, media_copied: 0, rejected: 0, leak_removed: 0 }

  for await (const r of rows(join(dir, 'eval.jsonl'))) {
    const e = checkEval(r)
    if (!e) { n.rejected++; continue }
    await q(`INSERT INTO corpus_eval_sentence (id, lang, text, norm, source_id, source_item, license, data) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
      ON CONFLICT (id) DO UPDATE SET text=$3, norm=$4, data=$8`, [e.id, e.lang, e.text, e.norm, e.source_id, e.source_item, e.license, e.data])
    n.eval++
  }
  for await (const r of rows(join(dir, 'sentences.jsonl'))) {
    const s = checkSentence(r)
    if (!s) { n.rejected++; continue }
    await q(`INSERT INTO corpus_sentence (id, lang, text, norm, n_words, lemmas, max_rank, unknown, grammar, cefr, difficulty, quality, register, domain)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
      ON CONFLICT (id) DO UPDATE SET n_words=$5, lemmas=$6, max_rank=$7, unknown=$8, grammar=$9, cefr=$10, difficulty=$11,
        quality=GREATEST(corpus_sentence.quality, $12), register=COALESCE(corpus_sentence.register, $13), domain=COALESCE(corpus_sentence.domain, $14), updated_at=now()`,
    [s.id, s.lang, s.text, s.norm, s.n_words, s.lemmas, s.max_rank, s.unknown, s.grammar, s.cefr, s.difficulty, s.quality, s.register, s.domain])
    for (const p of s.provenance) {
      await q(`INSERT INTO corpus_provenance (sentence_id, source_id, source_item, import_id, license, author, url, kind) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
        ON CONFLICT (sentence_id, source_id, source_item) DO UPDATE SET import_id=$4, license=$5, author=$6, url=$7`,
      [s.id, p.source_id, p.source_item, man.import_id, p.license, p.author, p.url, p.kind])
    }
    for (const t of s.translations) {
      await q(`INSERT INTO corpus_translation (id, sentence_id, lang, text, source_id, source_item, license, author, kind) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
        ON CONFLICT (id) DO NOTHING`, [t.id, s.id, t.lang, t.text, t.source_id, t.source_item, t.license, t.author, t.kind])
      n.translations++
    }
    n.sentences++
  }
  // Separação física (sem vazamento): texto que está na avaliação sai do estudo, venha de que fonte vier.
  const del = await q(`DELETE FROM corpus_sentence s USING corpus_eval_sentence e WHERE s.lang = $1 AND e.lang = $1 AND s.norm = e.norm`, [man.lang])
  n.leak_removed = del?.rowCount || 0

  for await (const r of rows(join(dir, 'recordings.jsonl'))) {
    const g = checkRecording(r)
    if (!g || !src.redistribute) { n.rejected++; continue }
    const from = join(dir, 'media', g.object_key)
    const to = mediaPath(mediaDir, g.object_key)
    if (!to || !existsSync(from)) { n.rejected++; continue }
    if (sha256(from) !== g.id) throw new Error(`sha diferente em ${g.object_key}`)
    if (!existsSync(to)) { mkdirSync(dirname(to), { recursive: true }); copyFileSync(from, to); n.media_copied++ }
    else if (sha256(to) !== g.id) throw new Error(`arquivo publicado diferente em ${g.object_key}: não substituo`)
    const res = await q(`INSERT INTO corpus_recording (id, lang, sentence_id, word, source_id, source_item, import_id, license, author, url, speaker, gender,
        duration_ms, bytes, mime, object_key, kind)
      SELECT $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17
      WHERE $3::text IS NULL OR EXISTS (SELECT 1 FROM corpus_sentence WHERE id = $3)
      ON CONFLICT (id) DO UPDATE SET import_id=$7, license=$8, author=$9`,
    [g.id, g.lang, g.sentence_id, g.word, g.source_id, g.source_item, man.import_id, g.license, g.author, g.url, g.speaker, g.gender,
      g.duration_ms, g.bytes, g.mime, g.object_key, g.kind])
    if (res?.rowCount) n.recordings++
    else n.rejected++
  }
  await q('UPDATE corpus_import SET counts=$2, finished_at=now() WHERE id=$1', [man.import_id, { ...man.counts, loaded: n }])
  return { import_id: man.import_id, ...n }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  loadEnv()
  const mediaDir = process.env.IDIOMAS_MEDIA_DIR
  if (!mediaDir) { console.error('defina IDIOMAS_MEDIA_DIR (pasta da mídia, fora do git)'); process.exit(2) }
  const { default: pg } = await import('pg')
  const pool = new pg.Pool(process.env.DATABASE_URL ? { connectionString: process.env.DATABASE_URL, max: 2 } : { max: 2 })
  const q = (sql, params) => pool.query(sql, params)
  try {
    for (const dir of process.argv.slice(2)) console.log(JSON.stringify(await loadBundle(resolve(dir), q, resolve(mediaDir))))
  } finally { await pool.end() }
}
