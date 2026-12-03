// Mensageiro da ponte (D-73). Lê o snapshot do Artifact e o que já está no Postgres, funde, grava o Postgres
// e escreve os pedidos da caixa de entrada para o que o Artifact ainda não tem.
//
//   node --experimental-strip-types scripts/bridge/apply.ts snapshot.json
//
// No magalu: PGHOST=127.0.0.1 PGUSER=idiomas PGDATABASE=idiomas (senha no ~/.pgpass, nunca no repo).
// Pelo túnel do Mac: PGHOST=127.0.0.1 PGPORT=55433 PGUSER=idiomas PGDATABASE=idiomas.
// Sem PGDATABASE, ou com --dry, imprime o SQL e grava os pedidos. Não conecta.
import { readFileSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { inboxDocs, mergeSnaps, snapFrom, upsertSql, type BridgeSnap } from '../../src/lib/bridge.ts'

const file = process.argv[2]
const dry = process.argv.includes('--dry') || !process.env.PGDATABASE
if (!file) {
  console.error('uso: apply.ts <snapshot.json> [--dry]')
  process.exit(1)
}

function psql(sql: string, tuples = false): string {
  const args = ['-v', 'ON_ERROR_STOP=1', '-X', tuples ? '-tA' : '-q']
  const r = spawnSync('psql', args, { input: sql, encoding: 'utf8' })
  if (r.status !== 0) throw new Error(r.stderr || 'psql falhou')
  return r.stdout
}

function loadServer(): BridgeSnap {
  const raw = psql(`
    SELECT COALESCE(json_object_agg(lang, side), '{}'::json) FROM (
      SELECT lang, json_build_object(
        'cards', COALESCE((SELECT json_agg(body) FROM bridge_card c WHERE c.lang = l.lang), '[]'::json),
        'events', COALESCE((SELECT json_agg(body) FROM bridge_event e WHERE e.lang = l.lang), '[]'::json),
        'audio', COALESCE((SELECT json_agg(body) FROM bridge_audio a WHERE a.lang = l.lang), '[]'::json),
        'gone', COALESCE((SELECT json_agg(id) FROM bridge_gone g WHERE g.lang = l.lang), '[]'::json)
      ) AS side
      FROM (
        SELECT lang FROM bridge_card UNION SELECT lang FROM bridge_event
        UNION SELECT lang FROM bridge_audio UNION SELECT lang FROM bridge_gone
      ) l
    ) s;
  `, true)
  const langs = JSON.parse(raw || '{}')
  return { v: 1, at: 0, langs }
}

const artifact = snapFrom(JSON.parse(readFileSync(file, 'utf8')))
const server = dry ? { v: 1 as const, at: 0, langs: {} } : loadServer()
const merged = mergeSnaps(artifact, server)
const sql = upsertSql(merged)
const now = Date.now()
const docs = inboxDocs(artifact, merged, now)
const writes = docs.map(data => {
  const ids = data.payload.cards.map(c => c.lemma).sort().join('\n')
  const doc_id = 'ponte-' + data.lang + '-' + createHash('sha256').update(ids).digest('hex').slice(0, 12)
  return { doc_id, collection: `data/users/me/l-${data.lang}/inbox`, data }
})
const out = file.replace(/\.json$/, '') + '.inbox.json'
writeFileSync(out, JSON.stringify(writes, null, 2))
if (dry) {
  console.log(sql)
  console.error(`dry: ${docs.length} pedido(s) em ${out}`)
} else {
  psql(sql)
  console.error(`postgres atualizado; ${docs.length} pedido(s) para o Artifact em ${out}`)
}
