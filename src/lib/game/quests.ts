// W08 · Missões do dia (quest log, fatia 4). Spec: docs/specs/W08-gamificacao.md (seção "Fatia 4").
//
// [INSPIRADO EM: askesis-project, missões diárias com semente determinística pela data e meta limitada pela capacidade do dia]
// [MELHORIA: as missões saem do estado da campanha (patrulha, atraso, fronteira mais próxima, chefe, palavras que
//  caíram), não de uma lista fixa; e cada uma só se cumpre com evidência do log do dia.]
// Regras (D-03, D-35):
//   - Missão não paga XP nem nada que se troque. A evidência que a cumpre já paga o XP de maestria normal; a missão só
//     aponta para onde a evidência vale mais hoje. Assim não existe recompensa por "completar tarefa".
//   - No máximo 3 por dia; dia de plantão, 1 (a meta do dia cai para o mínimo, como no diretor).
//   - Sorteio determinístico por (idioma, dia): a mesma lista em qualquer aparelho. A seleção do dia fica gravada
//     para não mudar quando o estado muda (cumprir "zere o atraso" não pode fazer a missão sumir).
// Puro.

import type { Card } from '../fsrs'
import { isNew } from '../fsrs'
import type { LearningEvent } from '../events'
import type { TrackView } from './tracks'
import { missionSpeak, READ_COVER, SPEAK_MIN, COMP_MIN } from './tracks'
import { dayOf } from './economy'

export type QuestKind = 'patrulha' | 'atraso' | 'chefe' | 'escuta' | 'resgate' | 'ler' | 'falar' | 'escrever'
export interface Quest { kind: QuestKind; label: string; why: string; need: number; go: string }
export interface QuestDay { v: 1; day: string; lang: string; quests: Quest[] }
export interface QuestCheck extends Quest { have: number; done: boolean }

export const QUESTS_MAX = 3, QUESTS_SHIELD = 1, PATROL_N = 10, RESCUE_N = 3

/** Estado que decide quais missões fazem sentido hoje. */
export interface QuestCtx {
  day: string; lang: string; cards: Card[]; events: LearningEvent[]; views: TrackView[]; now: number
  boss: 'locked' | 'ready' | 'wounded' | 'defeated' | 'escaped'; bossCanPlay: boolean; shield: boolean
}

const num = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? x : null)
const clean = (e: LearningEvent) => !!e.grade && e.grade >= 2 && !(e.hints && e.hints > 0)
const dueReview = (e: LearningEvent) => e.kind === 'review' && e.rv?.state === 2

/** Semente estável por texto (FNV-1a 32 bits) e gerador simples (mulberry32). */
export function seedOf(s: string) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) } return h >>> 0 }
export function rng(seed: number) { let a = seed; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }

/** Itens com erro em revisão nos 7 dias antes de `day`. */
function fellThisWeek(evs: LearningEvent[], day: string, now: number) {
  const from = now - 7 * 864e5, s = new Set<string>()
  for (const e of evs) if (e.kind === 'review' && e.grade === 1 && e.item && e.t >= from && dayOf(e.t) < day) s.add(e.item)
  return s
}

const frontier = (v: TrackView) => v.nodes.find(n => n.state !== 'won')

/** Candidatas do dia, já em ordem de prioridade (a 1ª é a mais urgente). */
export function candidates(x: QuestCtx): { q: Quest; pri: number }[] {
  const out: { q: Quest; pri: number }[] = []
  const due = x.cards.filter(c => !isNew(c) && !c.suspended && !c.needsReview && (c.due || 0) <= x.now).length
  const vocab = x.views.find(v => v.id === 'vocab')
  if (vocab?.nodes.some(n => n.state === 'patrol'))
    out.push({ pri: 0, q: { kind: 'patrulha', label: `Patrulha: acerte de primeira ${PATROL_N} cards vencidos`, why: 'Um território de vocabulário perdeu cards firmes. Revisar no prazo é o que devolve a bandeira.', need: PATROL_N, go: 'cards' } })
  else if (due > 0 && x.boss === 'locked')
    out.push({ pri: 1, q: { kind: 'atraso', label: 'Zere o atraso de cards', why: `O chefe da semana só abre com o atraso zerado (agora ${due}).`, need: 1, go: 'cards' } })
  if (x.bossCanPlay) out.push({ pri: 1, q: { kind: 'chefe', label: x.boss === 'wounded' ? 'Volte ao chefe: a reavaliação abriu' : 'Enfrente o chefe da semana', why: 'Frases inéditas, sem pista: é a melhor prova de que a palavra ficou.', need: 1, go: 'campanha' } })
  const fell = fellThisWeek(x.events, x.day, x.now)
  if (fell.size >= RESCUE_N) out.push({ pri: 2, q: { kind: 'resgate', label: `Resgate ${RESCUE_N} palavras que caíram nesta semana`, why: `Você errou ${fell.size} cards nos últimos 7 dias. Acertar de primeira quando voltarem é o que firma.`, need: RESCUE_N, go: 'cards' } })
  const ouvir = x.views.find(v => v.id === 'ouvir')
  if (ouvir?.nodes.some(n => n.state === 'evidence'))
    out.push({ pri: 2, q: { kind: 'escuta', label: 'Uma escuta com perguntas', why: 'As horas de Ouvir você já tem; falta compreensão medida para conquistar o território.', need: 1, go: 'ouvir' } })
  // fronteira mais próxima entre Ler, Falar e Escrever (menor fração que falta)
  const front = (['ler', 'falar', 'escrever'] as const).map(id => {
    const v = x.views.find(t => t.id === id), n = v && frontier(v)
    return n ? { id, gap: (n.need - n.have) / n.need } : null
  }).filter(Boolean) as { id: 'ler' | 'falar' | 'escrever'; gap: number }[]
  front.sort((a, b) => a.gap - b.gap || (a.id < b.id ? -1 : 1))
  const FRONT: Record<'ler' | 'falar' | 'escrever', Quest> = {
    ler: { kind: 'ler', label: `Leia um texto real com ${READ_COVER * 100} % de cobertura`, why: 'É o território de Ler mais perto de cair.', need: 1, go: 'ler' },
    falar: { kind: 'falar', label: 'Uma fala reconhecida pela voz', why: `Shadowing com ${SPEAK_MIN * 100} % ou um objetivo de missão cumprido falando: o território de Falar está perto.`, need: 1, go: 'missoes' },
    escrever: { kind: 'escrever', label: 'Um ditado ou texto sem erro', why: 'É o território de Escrever mais perto de cair.', need: 1, go: 'produzir' },
  }
  front.forEach((f, i) => out.push({ pri: 3 + i, q: FRONT[f.id] }))
  return out
}

/**
 * Escolhe as missões do dia: as de prioridade 0–1 entram primeiro; o resto é sorteado com a semente do dia, para
 * variar sem perder o determinismo. Teto: 3, ou 1 em dia de plantão.
 */
export function pickQuests(x: QuestCtx): QuestDay {
  const cs = candidates(x), cap = x.shield ? QUESTS_SHIELD : QUESTS_MAX
  const must = cs.filter(c => c.pri <= 1).map(c => c.q)
  const rest = cs.filter(c => c.pri > 1)
  const r = rng(seedOf(x.lang + '|' + x.day))
  // embaralha mantendo um viés para as mais prioritárias (chave menor = entra antes)
  const keyed = rest.map(c => ({ c, k: r() * (c.pri - 1) })).sort((a, b) => a.k - b.k).map(z => z.c.q)
  return { v: 1, day: x.day, lang: x.lang, quests: [...must, ...keyed].slice(0, cap) }
}

/** Quanto do dia já cumpre a missão, lendo só os eventos daquele dia (e os cards, para o atraso). */
export function checkQuest(q: Quest, x: { day: string; events: LearningEvent[]; cards: Card[]; now: number }): QuestCheck {
  const today = x.events.filter(e => dayOf(e.t) === x.day)
  let have = 0
  switch (q.kind) {
    case 'patrulha': have = today.filter(e => dueReview(e) && clean(e)).length; break
    case 'atraso': {
      const due = x.cards.filter(c => !isNew(c) && !c.suspended && !c.needsReview && (c.due || 0) <= x.now).length
      have = due === 0 && today.some(e => e.kind === 'review') ? 1 : 0; break
    }
    case 'chefe': have = today.some(e => e.kind === 'drill' && e.src === 'boss') ? 1 : 0; break
    case 'resgate': {
      const fell = fellThisWeek(x.events, x.day, x.now)
      have = new Set(today.filter(e => dueReview(e) || e.rv?.state === 3).filter(e => clean(e) && e.item && fell.has(e.item)).map(e => e.item)).size; break
    }
    case 'escuta': have = today.some(e => e.kind === 'listen' && e.meta?.comprehension === true && (num(e.meta?.score) ?? (e.result === 'ok' ? 1 : 0)) >= COMP_MIN) ? 1 : 0; break
    case 'ler': have = today.some(e => e.kind === 'read_done' && e.meta?.real === true && (num(e.meta?.coverage) ?? 0) >= READ_COVER) ? 1 : 0; break
    case 'falar': have = today.some(e => missionSpeak(e) || ((e.kind === 'shadowing' || e.kind === 'roleplay_turn') && e.modality === 'speak' && (num(e.meta?.score) ?? 0) >= SPEAK_MIN && !(e.meta && 'self' in e.meta && e.meta.asr !== true) && !(e.meta?.cycle === true && e.meta?.asr !== true))) ? 1 : 0; break
    case 'escrever': have = today.some(e => (e.kind === 'dictation' || e.kind === 'output_recast') && e.result === 'ok') ? 1 : 0; break
  }
  return { ...q, have: Math.min(have, q.need), done: have >= q.need }
}

/** A seleção gravada vale se for do mesmo dia e idioma; senão sorteia de novo. */
export const questsFor = (saved: QuestDay | null, x: QuestCtx): { day: QuestDay; isNew: boolean } =>
  saved && saved.v === 1 && saved.day === x.day && saved.lang === x.lang && Array.isArray(saved.quests) ? { day: saved, isNew: false } : { day: pickQuests(x), isNew: true }
