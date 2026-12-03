// Converte o log do W01 em históricos para o otimizador (W02). Puro.
import type { LearningEvent } from '../events'
import type { Grade } from '../fsrs'
import type { History } from './optimize'

export interface HistorySet { complete: History[]; ids: string[]; incomplete: number; reviews: number }
/**
 * Só entram cards cujo primeiro evento de revisão é de um card novo (rv.state === 0): o otimizador
 * precisa do histórico desde o começo (fsrs-rs e guia do ts-fsrs). Cards anteriores ao log ficam de fora e são contados.
 */
export function historiesFromEvents(events: LearningEvent[]): HistorySet {
  const by = new Map<string, LearningEvent[]>()
  for (const e of events) if (e.kind === 'review' && e.item && e.grade && e.grade >= 1 && e.grade <= 4) (by.get(e.item) || by.set(e.item, []).get(e.item)!).push(e)
  const complete: History[] = [], ids: string[] = []
  let incomplete = 0, reviews = 0
  for (const [id, list] of [...by.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    list.sort((a, b) => a.t - b.t)
    if (list[0].rv?.state !== 0) { incomplete++; continue }
    complete.push(list.map(e => ({ t: e.t, g: e.grade as Grade }))); ids.push(id); reviews += list.length
  }
  return { complete, ids, incomplete, reviews }
}

/** Quantos encontros (EncounterLog) cada forma teve depois de `since`. */
export function encountersSince(events: LearningEvent[], form: string, since: number) {
  let n = 0
  for (const e of events) if (e.kind === 'encounter' && e.t > since && e.items?.includes(form)) n++
  return n
}

/**
 * EXPERIMENTAL (adendo Meta, atrás de chave `prof.encounterR`): encontrar a palavra lendo/ouvindo depois da
 * última revisão conta como reforço parcial. Só muda a lembrança exibida e a ordem da fila, nunca S, D ou o vencimento,
 * até o W13 medir o efeito. Cada encontro reduz o esquecimento previsto em 15 %.
 */
export const encounterR = (R: number, n: number, k = 0.15) => 1 - (1 - R) * Math.pow(1 - k, Math.max(0, n))
