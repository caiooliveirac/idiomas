// W15 · Fila de cards do dia = agenda do W02 (o quê e quantos novos o dia comporta) + construtor de sessão do W09
// (cota de ~20 % de novos, pré-requisito liberado, novos espalhados, intercalação por tópico). Puro.
// Antes (auditoria 2026-12-03) `buildSession` só rodava nos testes e a fila usava só `newAllowance` + `interleave`.
import { dueQueue, isNew, type Card } from '../fsrs'
import { buildSession, DEFAULT_SESSION } from './session'
import { prereqsOf, secured, type Graph } from './prereq'

export interface NodeInfo { p: number; n: number }

/** Construção que o card treina (nó do grafo), se houver: campo `cat` (recast desde o W15) ou, em cards antigos do recast, o `pt`, que guardava a categoria. */
export function cardCat(c: Pick<Card, 'domain' | 'pt'> & { cat?: string }, g: Graph): string | undefined {
  const nodes = new Set(g.nodes)
  if (c.cat && nodes.has(c.cat)) return c.cat
  if (c.domain === 'recast' && c.pt && nodes.has(c.pt)) return c.pt
  return undefined
}

/**
 * Pré-requisito trava só quando há evidência de que está frágil (n > 0 e maestria < 0,8).
 * [IDEIA ORIGINAL] "Sem evidência" não é "não sabe" (I-08): um B2 que nunca errou gênero não deve ter os cards de
 * concordância travados por falta de dados. Trade-off: quem nunca produziu a base passa direto; o diretor (W09)
 * continua sugerindo a base primeiro.
 */
export function prereqOk(g: Graph, cat: string | undefined, node: (n: string) => NodeInfo | undefined) {
  if (!cat) return { ok: true, missing: [] as string[] }
  const missing = prereqsOf(g, cat).filter(p => { const s = node(p); return !!s && s.n > 0 && !secured({ mastery: s.p }) })
  return { ok: missing.length === 0, missing }
}

export interface QueueOpts {
  now: number; w?: readonly number[] | null
  /** Teto de novos do dia pela agenda (newAllowance já descontando os feitos hoje). */
  allowance: number
  doneReviews: number; doneNew: number
  recent?: string[]
  graph: Graph; node: (n: string) => NodeInfo | undefined
}
export function sessionQueue(cards: Card[], o: QueueOpts) {
  const all = dueQueue(cards, Infinity, o.now, o.w)
  const items = all.map(c => ({ id: c.id, topic: c.domain || 'geral', isNew: isNew(c), prereqOk: isNew(c) ? prereqOk(o.graph, cardCat(c, o.graph), o.node).ok : undefined, c }))
  // newAllowance já desconta os novos de hoje; a cota de 20 % também: passamos maxNew como o que sobrou na agenda
  const s = buildSession(items, { ...DEFAULT_SESSION, maxNew: Math.max(0, o.allowance), doneReviews: o.doneReviews, doneNew: o.doneNew, recent: o.recent })
  return { queue: s.order.map(x => x.c), locked: s.locked.map(x => x.c), deferred: s.deferred.map(x => x.c) }
}
