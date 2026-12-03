// W15 · Pares que confundem para o formato contrastivo (I-89). Junta três fontes, nesta ordem de prioridade:
// 1. misconceptions ativas do W09 (confusão repetida no recast, vizinhos em que os dois já falharam);
// 2. vizinhos confundíveis do baralho (forma parecida, aviso preventivo, W09 neighbors.ts);
// 3. pares soltos do recast (gapEx), como antes.
// O formato usa até 3 distratores por item; a ordem garante que a confusão com evidência entra primeiro. Puro.
import { core, detect, type GapEx } from '../mastery/misconceptions'
import { neighborPairs, type Lemmaish } from '../mastery/neighbors'
import type { Snapshot } from '../mastery'

export interface ConfuserSrc {
  gapEx?: GapEx[] | { orig: string; fix: string }[]
  interf?: Record<string, number>
  cards?: (Lemmaish & { last?: number; state?: string })[]
  snap?: Snapshot
  today?: string; now?: number
}

const add = (m: Record<string, string[]>, a: string, b: string) => {
  a = a.trim(); b = b.trim()
  if (!a || !b || a === b || a.length > 24 || b.length > 24) return
  if (!(m[a] ||= []).includes(b)) m[a].push(b)
  if (!(m[b] ||= []).includes(a)) m[b].push(a)
}

/** Pares do recast no recorte mínimo do motor de misconceptions. */
export function confusersFrom(gapEx: { orig: string; fix: string }[] = []): Record<string, string[]> {
  const m: Record<string, string[]> = {}
  for (const e of gapEx) { const [x, y] = core(e.orig, e.fix); add(m, x, y) }
  return m
}

export function confusersFor(s: ConfuserSrc): Record<string, string[]> {
  const m: Record<string, string[]> = {}
  const now = s.now ?? Date.now(), today = s.today ?? new Date(now).toISOString().slice(0, 10)
  const gap = (s.gapEx || []).filter((e: any) => e && typeof e.orig === 'string' && typeof e.fix === 'string')
  // vizinhos: recência pela falha; sem log, só quem está reaprendendo agora conta como falha recente
  const cards = (s.cards || []).map(c => ({ lemma: c.lemma, lapses: c.lapses, last: c.state === 'relearning' ? c.last : undefined }))
  const dated = gap.filter((e: any) => typeof e.cat === 'string' && typeof e.date === 'string') as GapEx[]
  for (const x of detect(dated, s.interf, today, s.snap, now, cards)) {
    if (x.state !== 'ativa') continue
    if (x.kind === 'confusao') { const [a, b] = x.id.slice(5).split(' ↔ '); add(m, a || '', b || '') }
    if (x.kind === 'vizinhos') { const [a, b] = x.id.slice(4).split(' ~ '); add(m, a || '', b || '') }
  }
  for (const p of neighborPairs(cards)) add(m, p.a, p.b)
  for (const e of gap) { const [x, y] = core(e.orig, e.fix); add(m, x, y) }
  return m
}
