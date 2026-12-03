// W08 · Economia: XP de maestria (uma moeda só). Spec: docs/specs/W08-gamificacao.md
//
// xp = base × peso
//   base: só a 1ª tentativa paga. 10 sem pista, 3 com pista, 0 no erro (adendo Meta; Boot.dev).
//         Hard/Good/Easy pagam igual: a nota que o aluno dá nunca multiplica XP (anti-padrão Carden).
//   peso: o quanto o acerto era incerto.
//         Card em revisão: (1 − R) / (1 − alvo), R = retrievabilidade prevista pelo FSRS no momento.
//         No prazo ≈ 1; card fácil adiantado ≈ 0 (corrige o Retention Royale, que paga retenção média).
//         Item inédito avaliado (compreensão, ditado, fala comparada, produção sem erro): 1 × fator de modalidade.
// Volume (minutos, cards vistos, abrir o app, autoavaliação) não paga nada (D-03, D-35).
// Puro: não toca em db, DOM nem relógio.

import type { LearningEvent } from '../events'
import { modelFor, FSRS5_W } from '../fsrs'
import { dkey } from '../text'

export const XP_FIRST = 10
export const XP_HINT = 3
export const W_MAX = 3
/** Folga acima do alvo: revisão com R maior que alvo + EARLY é adiantada e não paga. */
export const EARLY = 0.03
/** Produções sem identidade (recast) que pagam por dia. */
export const RECAST_DAY = 5
export const MOD_FACTOR: Record<string, number> = { recall: 1, read: 1, listen: 1.25, speak: 1.5, write: 1.5 }

export type Track = 'vocab' | 'ouvir' | 'ler' | 'falar' | 'escrever'
export const TRACKS: Track[] = ['vocab', 'ouvir', 'ler', 'falar', 'escrever']
export const TRACK_PT: Record<Track, string> = { vocab: 'Vocabulário', ouvir: 'Ouvir', ler: 'Ler', falar: 'Falar', escrever: 'Escrever' }

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))

/** Retrievabilidade prevista no instante da revisão (só cards em Review com S conhecido). */
export function predictedR(e: LearningEvent, w?: readonly number[] | null): number | null {
  const rv = e.rv
  if (!rv || rv.state !== 2 || !rv.before?.S || rv.elapsed < 0) return null
  // revisão gravada pelo FSRS-6 (W02) traz meta.model = 6; antes disso, FSRS-5
  const M = modelFor(e.meta?.model === 6 ? w : FSRS5_W)
  return Math.pow(1 + M.factor * rv.elapsed / rv.before.S, M.decay)
}

/** Peso de uma revisão de card. 0 para novo, aprendendo, reaprendendo ou adiantado. */
export function reviewWeight(e: LearningEvent, target = 0.9, w?: readonly number[] | null): number {
  const R = predictedR(e, w)
  if (R === null || R > target + EARLY) return 0
  return clamp((1 - R) / (1 - target), 0, W_MAX)
}

const baseOf = (ok: boolean, hints?: number) => (!ok ? 0 : hints && hints > 0 ? XP_HINT : XP_FIRST)
const score = (e: LearningEvent) => (typeof e.meta?.score === 'number' ? (e.meta.score as number) : null)

/**
 * XP de um evento isolado (sem olhar se é 1ª tentativa; quem garante isso é xpLedger).
 * Só eventos com evidência objetiva pagam.
 */
export function xpFor(e: LearningEvent, target = 0.9, w?: readonly number[] | null): number {
  if (e.kind === 'review') {
    if (!e.grade) return 0
    const k = reviewWeight(e, target, w)
    return Math.round(baseOf(e.grade >= 2, e.hints) * k * 10) / 10
  }
  if (e.result === 'done' || e.result === 'fail') return 0
  // autoavaliação não é evidência
  if (e.meta && 'self' in e.meta && e.meta.asr !== true) return 0
  const ok = e.result === 'ok'
  const f = MOD_FACTOR[e.modality] ?? 1
  switch (e.kind) {
    case 'listen':
      // só o questionário de compreensão; "entendi" sem pergunta é autoavaliação
      if (e.meta?.comprehension !== true) return 0
      return ok ? XP_FIRST * f : 0
    case 'dictation':
      return ok ? baseOf(true, e.hints) * f : 0
    case 'shadowing':
      // fala só paga quando foi comparada pelo reconhecimento de voz (score medido)
      if (score(e) === null || (e.meta?.cycle === true && e.meta?.asr !== true)) return 0
      return ok ? baseOf(true, e.hints) * f : 0
    case 'output_recast': {
      if (ok) return baseOf(true, e.hints) * f
      // parcial: poucos erros por palavra ainda é evidência (até 2 por 100 palavras)
      const errs = Number(e.meta?.errors ?? NaN), words = e.n || 0
      return words >= 20 && errs / words <= 0.02 ? XP_HINT * f : 0
    }
    case 'drill':
    case 'roleplay_turn':
      return ok ? baseOf(true, e.hints) * f : 0
    default:
      return 0
  }
}

/** Trilha que o evento alimenta. */
export function trackOf(e: LearningEvent): Track {
  if (e.kind === 'review') return 'vocab'
  if (e.modality === 'listen') return 'ouvir'
  if (e.modality === 'speak') return 'falar'
  if (e.modality === 'write') return 'escrever'
  if (e.modality === 'read') return 'ler'
  return 'vocab'
}

/** Dia local yyyy-mm-dd (o relógio do aparelho define o dia, como em `today()`). */
export const dayOf = (t: number) => dkey(new Date(t))

export interface Ledger { total: number; byDay: Record<string, number>; byTrack: Record<Track, number>; paid: number }

/**
 * Soma o XP do log. 1ª tentativa: para itens não-card, só o primeiro evento de (tipo, item) no dia
 * paga; repetir a mesma frase do ditado no mesmo dia rende 0. Cards já têm a regra embutida:
 * depois de um erro o card sai de Review e pesa 0 até voltar a vencer.
 */
export function xpLedger(events: LearningEvent[], target = 0.9, w?: readonly number[] | null): Ledger {
  const L: Ledger = { total: 0, byDay: {}, byTrack: { vocab: 0, ouvir: 0, ler: 0, falar: 0, escrever: 0 }, paid: 0 }
  const seen = new Set<string>(), recasts = new Map<string, number>()
  for (const e of [...events].sort((a, b) => a.t - b.t || (a.id < b.id ? -1 : 1))) {
    const day = dayOf(e.t)
    // só eventos avaliados ocupam a 1ª tentativa (tocar o episódio antes das perguntas não conta)
    if (e.kind !== 'review' && e.item && e.result !== 'done') {
      const k = day + '|' + e.kind + '|' + e.item
      if (seen.has(k)) continue
      seen.add(k)
    }
    // produção sem item (recast): no máximo RECAST_DAY pagas por dia, para não farmar reenviando o mesmo texto
    if (e.kind === 'output_recast' && !e.item && xpFor(e, target, w) > 0) {
      const n = recasts.get(day) || 0
      if (n >= RECAST_DAY) continue
      recasts.set(day, n + 1)
    }
    const x = xpFor(e, target, w)
    if (!x) continue
    L.total += x; L.paid++
    L.byDay[day] = (L.byDay[day] || 0) + x
    L.byTrack[trackOf(e)] += x
  }
  const r = (n: number) => Math.round(n * 10) / 10
  L.total = r(L.total)
  for (const k of Object.keys(L.byDay)) L.byDay[k] = r(L.byDay[k])
  for (const k of TRACKS) L.byTrack[k] = r(L.byTrack[k])
  return L
}
