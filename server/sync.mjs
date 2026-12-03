// Fonte única do progresso (W19, D-75): uma rodada de sincronização. O aparelho manda o que mudou
// (`push`) e recebe tudo o que mudou no servidor desde o seu cursor (`since`).
// O banco fica atrás de uma interface pequena para os testes rodarem sem Postgres (memStore).
import { pathOk, resolve } from './syncMerge.mjs'

export const MAX_PUSH = 200
export const MAX_DOC = 260 * 1024

export class SyncError extends Error {
  constructor(msg) { super(msg); this.code = 'bad_request' }
}

/** Valida o corpo. Lança SyncError com uma frase em português. */
export function checkBody(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new SyncError('corpo tem de ser um objeto')
  const device = typeof body.device === 'string' ? body.device.slice(0, 64) : ''
  const since = Number.isSafeInteger(body.since) && body.since >= 0 ? body.since : 0
  const push = body.push === undefined ? [] : body.push
  if (!Array.isArray(push)) throw new SyncError('push tem de ser uma lista')
  if (push.length > MAX_PUSH) throw new SyncError(`no máximo ${MAX_PUSH} documentos por rodada`)
  const items = push.map((p, i) => {
    if (!p || typeof p !== 'object') throw new SyncError(`push[${i}] inválido`)
    if (!pathOk(p.path)) throw new SyncError(`push[${i}]: caminho inválido`)
    const deleted = !!p.deleted
    if (!deleted && (p.data === null || typeof p.data !== 'object')) throw new SyncError(`push[${i}]: data tem de ser um objeto`)
    if (!deleted && JSON.stringify(p.data).length > MAX_DOC) throw new SyncError(`push[${i}]: documento grande demais`)
    const t = Number.isFinite(p.t) ? Math.max(0, Math.floor(p.t)) : 0
    return { path: p.path, data: deleted ? null : p.data, deleted, t }
  })
  const maxBytes = Number.isSafeInteger(body.maxBytes) ? Math.min(Math.max(body.maxBytes, 16 * 1024), 1536 * 1024) : 1024 * 1024
  return { device, since, push: items, maxBytes }
}

/**
 * store: { tx(fn) } onde fn recebe { get(path), put(path, rec, device) } e
 *        changes(since, limit) → [{ path, data, deleted, rev }], head() → maior rev, rows(paths) → as linhas atuais.
 * As transações de escrita são em fila (uma por vez): a revisão nasce na ordem do commit, então um leitor
 * nunca vê a revisão 11 antes de a 10 existir, e dois aparelhos que criam o mesmo caminho se fundem.
 */
export async function runSync(store, raw) {
  const { device, since, push, maxBytes } = checkBody(raw)
  let written = 0
  // Caminhos mandados que perderam a fusão: o aparelho recebe a versão do servidor para não ficar divergente,
  // mesmo que o cursor dele já tenha passado dessa revisão.
  const kept = []
  if (push.length) {
    await store.tx(async t => {
      for (const p of push) {
        const cur = await t.get(p.path)
        const r = resolve(p.path, cur, p)
        if (r) { await t.put(p.path, r, device); written++ }
        else if (cur) kept.push(p.path)
      }
    })
  }
  const rows = await store.changes(since, 500)
  const changes = []
  let size = 0
  let rev = since
  for (const r of rows) {
    const n = JSON.stringify(r.data).length + r.path.length + 40
    if (changes.length && size + n > maxBytes) break
    changes.push(r); size += n; rev = r.rev
  }
  const head = await store.head()
  const have = new Set(changes.map(c => c.path))
  const extra = kept.length ? (await store.rows(kept.filter(p => !have.has(p)))) : []
  return { rev, head, more: rev < head, written, changes: [...changes, ...extra] }
}

/** Banco em memória com a mesma semântica do Postgres, para os testes. */
export function memStore() {
  const docs = new Map()
  let seq = 0
  return {
    docs,
    async tx(fn) {
      await fn({
        get: async p => { const d = docs.get(p); return d ? { data: d.data, deleted: d.deleted, at: d.at } : null },
        put: async (p, r, device) => { docs.set(p, { ...r, rev: ++seq, device }) },
      })
    },
    async changes(since, limit) {
      return [...docs.entries()].filter(([, d]) => d.rev > since).sort((a, b) => a[1].rev - b[1].rev).slice(0, limit)
        .map(([path, d]) => ({ path, data: d.data, deleted: d.deleted, rev: d.rev }))
    },
    async head() { return seq },
    async rows(paths) {
      return paths.filter(p => docs.has(p)).map(p => { const d = docs.get(p); return { path: p, data: d.data, deleted: d.deleted, rev: d.rev } })
    },
  }
}

/** Banco de verdade: tabela sync_doc da migration 002. `pool` é um pg.Pool. */
export function pgStore(pool) {
  return {
    async tx(fn) {
      const c = await pool.connect()
      try {
        await c.query('BEGIN')
        // uma escrita por vez no banco inteiro: revisões em ordem de commit e fusão contra a linha que venceu
        await c.query('SELECT pg_advisory_xact_lock(7460019)')
        await fn({
          get: async p => {
            const r = await c.query('SELECT data, deleted, at_ms FROM sync_doc WHERE path = $1 FOR UPDATE', [p])
            return r.rows[0] ? { data: r.rows[0].data, deleted: r.rows[0].deleted, at: Number(r.rows[0].at_ms) } : null
          },
          put: async (p, rec, device) => {
            await c.query(
              `INSERT INTO sync_doc (path, data, deleted, rev, at_ms, device) VALUES ($1, $2, $3, nextval('sync_rev'), $4, $5)
               ON CONFLICT (path) DO UPDATE SET data = EXCLUDED.data, deleted = EXCLUDED.deleted, rev = EXCLUDED.rev,
               at_ms = EXCLUDED.at_ms, device = EXCLUDED.device`,
              [p, rec.data === null ? null : JSON.stringify(rec.data), rec.deleted, rec.at, device],
            )
          },
        })
        await c.query('COMMIT')
      } catch (e) {
        await c.query('ROLLBACK').catch(() => {})
        throw e
      } finally {
        c.release()
      }
    },
    async changes(since, limit) {
      const r = await pool.query('SELECT path, data, deleted, rev FROM sync_doc WHERE rev > $1 ORDER BY rev LIMIT $2', [since, limit])
      return r.rows.map(x => ({ path: x.path, data: x.data, deleted: x.deleted, rev: Number(x.rev) }))
    },
    async head() {
      const r = await pool.query('SELECT COALESCE(MAX(rev), 0) AS h FROM sync_doc')
      return Number(r.rows[0].h)
    },
    async rows(paths) {
      if (!paths.length) return []
      const r = await pool.query('SELECT path, data, deleted, rev FROM sync_doc WHERE path = ANY($1)', [paths])
      return r.rows.map(x => ({ path: x.path, data: x.data, deleted: x.deleted, rev: Number(x.rev) }))
    },
  }
}
