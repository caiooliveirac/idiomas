// W08 · Trilhas da campanha por habilidade. Spec: docs/specs/W08-gamificacao.md (seção "Campanha").
//
// Cada território só se conquista com evidência medida. Minutos sozinhos nunca conquistam nada:
// na trilha Ouvir as horas de input (exposição) abrem o território, mas ele só fica conquistado
// com compreensão medida (questionário ≥ 0,8). Território que já foi conquistado e cuja evidência
// envelheceu (ex.: maduros caíram) fica "patrulha": não some, pede revisão. Puro.

import type { Card } from '../fsrs'
import type { LearningEvent } from '../events'
import { MARKS } from '../input'
import type { Track } from './economy'

export type NodeState = 'locked' | 'evidence' | 'won' | 'patrol'
export interface TNode { id: string; label: string; need: number; have: number; state: NodeState; hint?: string }
export interface TrackView { id: Track; label: string; unit: string; nodes: TNode[] }
export type Best = Partial<Record<string, number>>

export const VOCAB_STEPS = [50, 150, 300, 600, 1000, 2000, 4000]
export const READ_STEPS = [1, 5, 15, 40, 100]
export const SPEAK_STEPS = [10, 30, 100, 300]
export const WRITE_STEPS = [10, 30, 100, 300]
export const READ_COVER = 0.97, SPEAK_MIN = 0.85, COMP_MIN = 0.8, COMP_N = 5

/** Card maduro: em revisão, estabilidade ≥ 21 dias e sem lapso pendente. */
export const mature = (c: Card) => c.state === 'review' && (c.S || 0) >= 21

const num = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? x : null)

/**
 * Objetivo de missão cumprido por voz (W15, D-42): `roleplay_turn` de objetivo aceito pelo motor do W06, que só aceita
 * com citação literal da fala do aluno (D-11) conferida em código. Conta como uma fala reconhecida na trilha Falar,
 * no lugar do `meta.score` que a missão não tem (a nota da missão é por objetivo, não por comparação com um alvo).
 */
export const missionSpeak = (e: LearningEvent) =>
  e.kind === 'roleplay_turn' && e.modality === 'speak' && e.meta?.w06 === 'objective' && typeof e.meta?.quote === 'string' && e.meta.quote.trim().length > 0

export interface TrackInput { cards: Card[]; events: LearningEvent[]; inputHours: number; best?: Best }

/** Contagens de evidência por trilha. */
export function evidence(x: TrackInput) {
  const ev = x.events
  const texts = new Set<string>()
  for (const e of ev) if (e.kind === 'read_done' && e.item && e.meta?.real === true && (num(e.meta?.coverage) ?? 0) >= READ_COVER) texts.add(e.item)
  const speak = ev.filter(e => missionSpeak(e) || ((e.kind === 'shadowing' || e.kind === 'roleplay_turn') && e.modality === 'speak' && (num(e.meta?.score) ?? 0) >= SPEAK_MIN && !(e.meta && 'self' in e.meta && e.meta.asr !== true))).length
  const write = ev.filter(e => (e.kind === 'dictation' && e.result === 'ok') || (e.kind === 'output_recast' && e.result === 'ok') || (e.kind === 'drill' && e.src === 'boss' && e.result === 'ok')).length
  const comp = ev.filter(e => e.kind === 'listen' && e.meta?.comprehension === true).sort((a, b) => a.t - b.t).slice(-COMP_N)
  const compAvg = comp.length ? comp.reduce((s, e) => s + (num(e.meta?.score) ?? (e.result === 'ok' ? 1 : 0)), 0) / comp.length : 0
  return { vocab: x.cards.filter(mature).length, ler: texts.size, falar: speak, escrever: write, comp: comp.length >= COMP_N ? compAvg : comp.length ? compAvg : null, compN: comp.length }
}

function steps(id: Track, unit: string, have: number, list: number[], best: number, label: (n: number) => string): TNode[] {
  return list.map((n, i) => ({ id: `${id}-${i}`, label: label(n), need: n, have, state: have >= n ? 'won' : best >= n ? 'patrol' : 'locked' }))
}

/** Trilhas com o estado de cada território. `best` guarda o melhor já atingido (para "patrulha"). */
export function tracks(x: TrackInput): { views: TrackView[]; best: Best } {
  const e = evidence(x), b = x.best || {}
  const best: Best = { vocab: Math.max(b.vocab || 0, e.vocab) }
  const vocab = steps('vocab', 'cards maduros', e.vocab, VOCAB_STEPS, b.vocab || 0, n => `${n} palavras firmes`)
  const ler = steps('ler', 'textos reais a ≥97 %', e.ler, READ_STEPS, 0, n => `${n} ${n === 1 ? 'texto' : 'textos'} no seu nível`)
  const falar = steps('falar', 'falas comparadas ≥85 % ou objetivos de missão por voz', e.falar, SPEAK_STEPS, 0, n => `${n} falas reconhecidas`)
  const escrever = steps('escrever', 'produções certas', e.escrever, WRITE_STEPS, 0, n => `${n} produções sem erro`)
  const compOk = e.compN >= COMP_N && (e.comp ?? 0) >= COMP_MIN
  const ouvir: TNode[] = MARKS.map((m, i) => {
    const hoursOk = x.inputHours >= m.h
    const state: NodeState = !hoursOk ? 'locked' : compOk ? 'won' : 'evidence'
    return {
      id: `ouvir-${i}`, label: m.t, need: m.h, have: Math.floor(x.inputHours), state,
      hint: state === 'evidence' ? `As horas você já tem. Falta mostrar compreensão: ${COMP_N} escutas com perguntas, média ≥ ${COMP_MIN * 100} % (agora ${e.compN} ${e.compN === 1 ? 'escuta' : 'escutas'}${e.comp !== null ? `, ${Math.round(e.comp * 100)} %` : ''}).` : m.p,
    }
  })
  return {
    best,
    views: [
      { id: 'vocab', label: 'Vocabulário', unit: 'cards maduros (≥ 21 dias)', nodes: vocab },
      { id: 'ouvir', label: 'Ouvir', unit: 'horas de input + compreensão medida', nodes: ouvir },
      { id: 'ler', label: 'Ler', unit: 'textos reais lidos com ≥ 97 % de cobertura', nodes: ler },
      { id: 'falar', label: 'Falar', unit: 'falas comparadas por voz com ≥ 85 % e objetivos de missão cumpridos falando', nodes: falar },
      { id: 'escrever', label: 'Escrever', unit: 'ditados e produções sem erro', nodes: escrever },
    ],
  }
}

export interface Star { id: string; label: string; n: number; lit: number; mature: number }

/** Galáxia: uma estrela por tópico (domínio dos cards). Brilho = fração de cards maduros. */
export function galaxy(cards: Card[]): Star[] {
  const by = new Map<string, Card[]>()
  for (const c of cards) { const k = c.domain || 'geral'; (by.get(k) || by.set(k, []).get(k)!).push(c) }
  return [...by.entries()].map(([k, cs]) => { const m = cs.filter(mature).length; return { id: k, label: k, n: cs.length, mature: m, lit: cs.length ? m / cs.length : 0 } }).sort((a, b) => b.n - a.n || (a.id < b.id ? -1 : 1))
}
