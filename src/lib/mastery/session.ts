// W09 · Construtor de sessão (I-99 do Meta) e métrica de acerto na 1ª tentativa (I-100).
// [INSPIRADO EM: Math Academy, https://mathacademy.com/how-our-ai-works (produto fechado; ideias públicas de
// intercalação e pré-requisitos)] e na evidência de prática intercalada resumida em *Make It Stick* (Brown,
// Roediger e McDaniel, 2014; livro). [IDEIA ORIGINAL] o limite de 5 seguidos é aplicado como reordenação estável:
// a prioridade da agenda (vencidos mais antigos primeiro) é preservada o máximo possível. Trade-off: um item muito
// atrasado pode descer algumas posições para quebrar uma sequência longa do mesmo tópico.

export interface SessionItem { id: string; topic: string; isNew: boolean; prereqOk?: boolean }
export interface SessionOpts {
  maxRun: number; newShare: number; minNew: number
  /** Teto vindo da agenda do W02 (`newAllowance`): plantão, dia leve, teto diário. Sem ele, só a cota de ~20 %. */
  maxNew?: number
  /** Revisões e novos já feitos hoje: a cota vale para o dia, não para o que resta da fila (a tela recalcula a cada nota). */
  doneReviews?: number; doneNew?: number
  /** Tópicos já mostrados antes deste cálculo, para o limite de seguidos valer entre notas. */
  recent?: string[]
}
export const DEFAULT_SESSION: SessionOpts = { maxRun: 5, newShare: 0.2, minNew: 5 }

/** Reordena para que nunca haja mais de `maxRun` itens seguidos do mesmo tópico (quando há alternativa). Estável. */
export function interleave<T extends { topic: string }>(xs: T[], maxRun = 5, recent: string[] = []): T[] {
  const pool = [...xs], out: T[] = []
  const topics = () => [...recent, ...out.map(x => x.topic)]
  while (pool.length) {
    const tail = topics().slice(-maxRun).map(topic => ({ topic }))
    const blocked = tail.length === maxRun && tail.every(x => x.topic === tail[0].topic) ? tail[0].topic : null
    const k = blocked == null ? 0 : pool.findIndex(x => x.topic !== blocked)
    out.push(pool.splice(k < 0 ? 0 : k, 1)[0])
  }
  return out
}

/**
 * Monta a sessão: revisões na ordem da agenda, novos só com pré-requisitos liberados e no máximo ~20 % da sessão
 * (com piso de `minNew` para quem está começando e não tem revisões), novos espalhados entre as revisões, e tudo
 * intercalado por tópico.
 */
export function buildSession<T extends SessionItem>(items: T[], o: SessionOpts = DEFAULT_SESSION) {
  const reviews = items.filter(x => !x.isNew)
  const eligible = items.filter(x => x.isNew && x.prereqOk !== false)
  const locked = items.filter(x => x.isNew && x.prereqOk === false)
  const doneR = o.doneReviews || 0, doneN = o.doneNew || 0
  const share = Math.max(o.minNew, Math.floor(((reviews.length + doneR) * o.newShare) / (1 - o.newShare)))
  const cap = Math.max(0, Math.min(share - doneN, eligible.length, o.maxNew ?? Infinity))
  const fresh = eligible.slice(0, cap), deferred = eligible.slice(cap)
  const merged: T[] = []
  const every = fresh.length ? Math.max(1, Math.floor(reviews.length / fresh.length)) : Infinity
  let r = 0, f = 0
  while (r < reviews.length || f < fresh.length) {
    for (let k = 0; k < every && r < reviews.length; k++) merged.push(reviews[r++])
    if (f < fresh.length) merged.push(fresh[f++])
    if (every === Infinity) break
  }
  return { order: interleave(merged, o.maxRun, o.recent || []), deferred, locked }
}

/** Acerto na 1ª tentativa por tópico: só a primeira resposta de cada item em cada dia conta (sem dica = tentativa limpa). */
export interface Attempt { t: number; item: string; topic: string; ok: boolean; hints?: number }
export function firstTry(xs: Attempt[], dayOf = (t: number) => new Date(t).toISOString().slice(0, 10)) {
  const seen = new Set<string>(), by: Record<string, { n: number; ok: number }> = {}
  for (const a of [...xs].sort((p, q) => p.t - q.t)) {
    const k = a.item + '@' + dayOf(a.t)
    if (seen.has(k)) continue
    seen.add(k)
    const b = by[a.topic] || (by[a.topic] = { n: 0, ok: 0 })
    b.n++; if (a.ok && !a.hints) b.ok++
  }
  return Object.fromEntries(Object.entries(by).map(([k, v]) => [k, { ...v, rate: v.ok / v.n }]))
}
