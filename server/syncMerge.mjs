// Regras de fusão da fonte única (W19, D-75). Puro: sem banco, sem relógio. Usado pelo servidor (sync.mjs)
// e testado em src/lib/syncMerge.test.ts.
//
// Cada documento chega com `t` (quando o aparelho o gravou). Por tipo de caminho:
//   card   l-xx/cards/<id>        quem tem mais revisões (reps, depois last) leva o agendamento; apagar vence
//                                 (lápide, como o `gone` da D-73); o outro lado só preenche campo vazio.
//   dia    l-xx/days/<data>       contadores pelo maior valor de cada lado, `sec` por chave; nada se perde
//                                 quando os dois aparelhos estudaram no mesmo dia.
//   eventos l-xx/events/<id>      união por id do evento (log imutável, W01).
//   resto                         o que foi gravado por último (`t`) vence.

const PATH_RE = /^[A-Za-z0-9][A-Za-z0-9_.~-]*(\/[A-Za-z0-9_.~-]+)*$/

/** Caminho relativo aceito: sem `..`, sem barra no começo, até 300 caracteres, nada em sync/ (estado local). */
export function pathOk(p) {
  return typeof p === 'string' && p.length <= 300 && PATH_RE.test(p) && !p.split('/').some(s => s === '.' || s === '..') && !p.startsWith('sync/')
}

export function kindOf(path) {
  if (/^l-[a-z]{2}\/cards\/[^/]+$/.test(path)) return 'card'
  if (/^l-[a-z]{2}\/days\/[^/]+$/.test(path)) return 'day'
  if (/^l-[a-z]{2}\/events\/[^/]+$/.test(path)) return 'events'
  return 'doc'
}

const num = v => (typeof v === 'number' && Number.isFinite(v) ? v : 0)
const isObj = v => v && typeof v === 'object' && !Array.isArray(v)

function fill(keep, other) {
  const o = { ...keep }
  for (const [k, v] of Object.entries(other)) if ((o[k] === undefined || o[k] === null || o[k] === '') && v !== undefined) o[k] = v
  return o
}

export function mergeCard(a, b) {
  const ka = [num(a.reps), num(a.last)], kb = [num(b.reps), num(b.last)]
  const bWins = kb[0] > ka[0] || (kb[0] === ka[0] && kb[1] > ka[1])
  return bWins ? fill(b, a) : fill(a, b)
}

export function mergeDay(a, b) {
  const o = { ...a }
  for (const [k, v] of Object.entries(b)) {
    if (typeof v === 'number') o[k] = Math.max(num(a[k]), v)
    else if (k === 'sec' && isObj(v)) {
      const s = { ...(isObj(a.sec) ? a.sec : {}) }
      for (const [sk, sv] of Object.entries(v)) s[sk] = Math.max(num(s[sk]), num(sv))
      o.sec = s
    } else if (o[k] === undefined) o[k] = v
  }
  return o
}

export function mergeEvents(a, b) {
  const seen = new Map()
  for (const e of [...(Array.isArray(a.events) ? a.events : []), ...(Array.isArray(b.events) ? b.events : [])]) {
    const id = e && typeof e === 'object' ? e.id : undefined
    if (id === undefined) continue
    if (!seen.has(id)) seen.set(id, e)
  }
  const events = [...seen.values()].sort((x, y) => num(x.t) - num(y.t))
  return { ...a, ...b, events }
}

/**
 * Decide o que fica gravado quando chega `inc` para um caminho que hoje tem `cur`.
 * cur: { data, deleted, at } | null · inc: { data, deleted, t }
 * Devolve { data, deleted, at } para gravar, ou null quando o servidor fica como está.
 */
export function resolve(path, cur, inc) {
  const t = num(inc.t)
  const incoming = { data: inc.deleted ? null : inc.data ?? null, deleted: !!inc.deleted, at: t }
  if (!cur) return incoming
  const at = Math.max(num(cur.at), t)
  const kind = kindOf(path)
  if (kind === 'card') {
    if (cur.deleted) return null
    if (incoming.deleted) return { data: null, deleted: true, at }
    if (!isObj(cur.data) || !isObj(incoming.data)) return t >= num(cur.at) ? incoming : null
    const data = mergeCard(cur.data, incoming.data)
    return same(data, cur.data) ? null : { data, deleted: false, at }
  }
  if ((kind === 'day' || kind === 'events') && !cur.deleted && !incoming.deleted && isObj(cur.data) && isObj(incoming.data)) {
    const data = kind === 'day' ? mergeDay(cur.data, incoming.data) : mergeEvents(cur.data, incoming.data)
    return same(data, cur.data) ? null : { data, deleted: false, at }
  }
  if (t < num(cur.at)) return null
  if (incoming.deleted === cur.deleted && same(incoming.data, cur.data)) return null
  return incoming
}

function same(a, b) {
  return JSON.stringify(a) === JSON.stringify(b)
}
