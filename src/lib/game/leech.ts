// W08 · Chefe das sanguessugas (fatia 4). Spec: docs/specs/W08-gamificacao.md (seção "Fatia 4").
//
// Segundo chefe, permanente: as palavras que viraram sanguessuga (I-96: suspensas depois de LEECH_RUN erros seguidos
// em revisão, ou com tantos lapsos quanto isso). Cada uma é "domada" só com evidência: depois do último erro, lembrar
// de primeira, sem pista, uma revisão vencida com pelo menos TAME_GAP dias de intervalo. Sem prazo, sem dano, sem
// punição: o chefe só mostra quais palavras ainda resistem (D-35). O card suspenso volta pela aba Cards ("Reativar");
// o chefe não reativa nada sozinho e não mexe no agendador. Puro.

import type { Card } from '../fsrs'
import { LEECH_RUN } from '../fsrs'
import type { LearningEvent } from '../events'

export const TAME_GAP = 7

export interface LeechView { state: 'none' | 'open' | 'defeated'; total: number; tamed: string[]; open: { id: string; lemma: string; pt?: string; suspended: boolean }[] }

/** Cards que são ou já foram sanguessuga. */
export const isLeech = (c: Card) => !!c.suspended || (c.lapses || 0) >= LEECH_RUN

/** Domado: depois do último erro, uma revisão vencida certa de primeira com ≥ TAME_GAP dias de intervalo. */
export function tamed(id: string, events: LearningEvent[]): boolean {
  const rs = events.filter(e => e.kind === 'review' && e.item === id && e.grade).sort((a, b) => a.t - b.t)
  let lastFail = -1
  rs.forEach((e, i) => { if (e.grade === 1) lastFail = i })
  return rs.slice(lastFail + 1).some(e => e.rv?.state === 2 && (e.rv.elapsed ?? 0) >= TAME_GAP && (e.grade || 0) >= 2 && !(e.hints && e.hints > 0))
}

export function leechBoss(cards: Card[], events: LearningEvent[]): LeechView {
  const ls = cards.filter(c => isLeech(c) && !c.needsReview)
  if (!ls.length) return { state: 'none', total: 0, tamed: [], open: [] }
  const done: string[] = [], open: LeechView['open'] = []
  for (const c of ls) {
    if (!c.suspended && tamed(c.id, events)) done.push(c.id)
    else open.push({ id: c.id, lemma: c.lemma, pt: c.pt, suspended: !!c.suspended })
  }
  return { state: open.length ? 'open' : 'defeated', total: ls.length, tamed: done, open }
}
