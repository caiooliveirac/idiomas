#!/usr/bin/env node
// Corpus Engine (W20): matriz mensurável dos 25 idiomas por fonte → docs/data/corpus.md.
//   node scripts/corpus/report.mjs                 lê o Postgres (DATABASE_URL ou PG*, do .env)
//   node scripts/corpus/report.mjs --from <url>    lê GET <url>/api/corpus/stats (ex.: https://idiomas.mnrs.com.br)
// A coluna Tatoeba vem do pacote (tx), que ainda é a fonte do card de frase real.
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadEnv } from './load.mjs'
import { STATS_EVAL_SQL, STATS_REC_SQL, STATS_SQL } from '../../server/corpus.mjs'

const root = fileURLToPath(new URL('../..', import.meta.url))
const LANGS = ['de', 'en', 'es', 'fr', 'it', 'zh', 'ja', 'ko', 'ar', 'ru', 'nl', 'sv', 'no', 'da', 'fi', 'sr', 'hu', 'cs', 'pl', 'tr', 'el', 'he', 'id', 'vi', 'th']

export function render(stats, tx, today) {
  const by = (rows, k = 'source') => {
    const m = new Map()
    for (const r of rows || []) { const key = `${r.lang}|${r[k]}`; m.set(key, r) }
    return m
  }
  const study = by(stats.study), rec = by(stats.recordings), ev = by(stats.eval)
  const srcs = [...new Set([...(stats.study || []), ...(stats.recordings || []), ...(stats.eval || [])].map(r => r.source))].sort()
  const n = x => (x ? Number(x).toLocaleString('pt-BR') : '—')
  const h = ms => (ms ? (Number(ms) / 3.6e6).toFixed(1).replace('.', ',') : '—')
  const mb = b => (b ? (Number(b) / 1048576).toFixed(0) : '—')
  let tot = { s: 0, r: 0, ms: 0, b: 0 }
  const lines = []
  for (const lang of LANGS) {
    const cells = [lang, n(tx[lang])]
    for (const s of srcs) {
      const a = study.get(`${lang}|${s}`), r = rec.get(`${lang}|${s}`), e = ev.get(`${lang}|${s}`)
      if (!a && !r && !e) { cells.push('—'); continue }
      const parts = []
      if (a) parts.push(`${n(a.sentences)} fr · ${n(a.translations)} trad · ${n(a.lemmas)} lemas · ${n(a.grammar)} estr.`)
      if (r) parts.push(`${n(r.recordings)} áudios${r.words ? ` (${n(r.words)} palavras)` : ''} · ${h(r.audio_ms)} h · ${mb(r.bytes)} MB · ${r.licenses}`)
      if (e) parts.push(`aval. ${n(e.eval)}`)
      cells.push(parts.join('<br>'))
      tot.s += Number(a?.sentences || 0); tot.r += Number(r?.recordings || 0); tot.ms += Number(r?.audio_ms || 0); tot.b += Number(r?.bytes || 0)
    }
    lines.push(`| ${cells.join(' | ')} |`)
  }
  return `# Corpus Engine: matriz por idioma e fonte

Gerado por \`scripts/corpus/report.mjs\` em ${today}. Fonte dos números: tabelas \`corpus_*\` do Postgres no magalu (D-78).
"fr" = frases de estudo; "trad" = traduções; "estr." = estruturas gramaticais distintas detectadas; "aval." = frases na
tabela de avaliação (separada, a API de estudo não lê). Tatoeba = frases reais no pacote (\`tx\`), uma por lema.
Licença e redistribuição de cada fonte: \`src/lib/corpus/sources.json\`.

Total: ${n(tot.s)} frases de estudo, ${n(tot.r)} gravações, ${h(tot.ms)} h de áudio, ${mb(tot.b)} MB de mídia.

| Idioma | Tatoeba (pacote) | ${srcs.join(' | ')} |
|${'--|'.repeat(srcs.length + 2)}
${lines.join('\n')}
`
}

function txCounts() {
  const out = {}
  for (const l of LANGS) {
    try { out[l] = (JSON.parse(readFileSync(join(root, 'src/data/lang/packs', `${l}.json`), 'utf8')).tx || []).length } catch { out[l] = 0 }
  }
  return out
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const i = process.argv.indexOf('--from')
  let stats
  if (i > 0) {
    stats = await (await fetch(`${process.argv[i + 1].replace(/\/$/, '')}/api/corpus/stats`)).json()
  } else {
    loadEnv()
    const { default: pg } = await import('pg')
    const pool = new pg.Pool(process.env.DATABASE_URL ? { connectionString: process.env.DATABASE_URL } : {})
    const [a, b, c] = await Promise.all([pool.query(STATS_SQL), pool.query(STATS_REC_SQL), pool.query(STATS_EVAL_SQL)])
    stats = { study: a.rows, recordings: b.rows, eval: c.rows }
    await pool.end()
  }
  const md = render(stats, txCounts(), new Date().toISOString().slice(0, 10))
  writeFileSync(join(root, 'docs/data/corpus.md'), md)
  console.log(md.split('\n').slice(0, 12).join('\n'))
}
