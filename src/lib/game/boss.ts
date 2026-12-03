// W08 · Chefe semanal. Spec: docs/specs/W08-gamificacao.md (seção "Chefe semanal").
//
// Máquina de estados por idioma e semana. O chefe só cai com evidência:
//   - itens INÉDITOS (frases novas com os lemas da semana, nunca a frase do card);
//   - SEM PISTA (item com pista conta como erro para o chefe);
//   - REAVALIAÇÃO ≥ 48 h depois, com outras frases dos mesmos lemas.
// Libera só com o atraso de cards zerado. Fugir no fim da semana não tira nada (D-35).
// O Claude só escreve as frases; quem valida e decide é este código (D-02, D-34). Puro.

import { norm } from '../text'
import type { Card } from '../fsrs'
import type { LearningEvent } from '../events'
import { weekStart, weekDays } from './week'
import { dayOf } from './economy'

export const P1_N = 12, P2_N = 8, P1_PASS = 0.8, P2_PASS = 0.7, GAP_MS = 48 * 3600e3, MIN_LEMMAS = 6

export type BossState = 'ready' | 'wounded' | 'defeated' | 'escaped'
export interface BossItem { lemma: string; text: string; answer: string; pt?: string; translit?: string }
export interface BossAnswer { ok: boolean; hint: boolean; given?: string }
export interface BossPhase { at: number; items: BossItem[]; answers?: BossAnswer[]; done?: number; score?: number }
export interface BossRec { v: 1; week: string; lang: string; state: BossState; lemmas: string[]; p1?: BossPhase; p2?: BossPhase; tries: { p1: number; p2: number }; old?: BossItem[] }

export type BossAction =
  | { type: 'start1'; items: BossItem[]; seen: Set<string> }
  | { type: 'finish1'; answers: BossAnswer[] }
  | { type: 'start2'; items: BossItem[]; seen: Set<string> }
  | { type: 'finish2'; answers: BossAnswer[] }
  | { type: 'expire' }

export class BossError extends Error {}

const sentKey = (s: string) => s.split(/\s+/).map(norm).filter(Boolean).join(' ')

/** Lemas da semana: cards criados ou revistos nesta semana, em ordem estável. */
export function weekLemmas(events: LearningEvent[], cards: Card[], week: string): string[] {
  const days = new Set(weekDays(week)), byId = new Map(cards.map(c => [c.id, c]))
  const out: string[] = [], seen = new Set<string>()
  for (const e of [...events].sort((a, b) => a.t - b.t)) {
    if (!days.has(dayOf(e.t)) || !e.item || (e.kind !== 'review' && e.kind !== 'card_add')) continue
    const c = byId.get(e.item); if (!c) continue
    const k = norm(c.lemma); if (!k || seen.has(k)) continue
    seen.add(k); out.push(c.lemma)
  }
  return out
}

/** Frases que o aluno já viu (cards): o chefe não pode reaproveitá-las. */
export const seenSentences = (cards: Card[]) => new Set(cards.map(c => sentKey(c.front.replace(/\*\*/g, ''))))

/** Novo registro da semana (estado inicial 'ready'). */
export const newBoss = (lang: string, week: string, lemmas: string[]): BossRec => ({ v: 1, week, lang, state: 'ready', lemmas: lemmas.slice(0, 24), tries: { p1: 0, p2: 0 } })

/** Valida itens: lemas da semana, frase com lacuna, inédita e sem repetir a outra fase. */
export function checkItems(items: BossItem[], rec: BossRec, seen: Set<string>, n: number, avoid: BossItem[] = []): string[] {
  const err: string[] = []
  const lem = new Set(rec.lemmas.map(norm)), prev = new Set([...avoid, ...(rec.old || [])].map(i => sentKey(i.text))), batch = new Set<string>()
  if (!Array.isArray(items) || items.length < n) err.push(`precisa de ${n} itens`)
  for (const it of items || []) {
    if (!it || !it.text || !it.answer || !it.lemma) { err.push('item incompleto'); continue }
    if (!lem.has(norm(it.lemma))) err.push(`lema fora da semana: ${it.lemma}`)
    if (!it.text.includes('___')) err.push('frase sem lacuna')
    const k = sentKey(it.text.replace('___', it.answer))
    if (seen.has(k)) err.push('frase já vista num card')
    if (prev.has(sentKey(it.text))) err.push('frase repetida de uma fase anterior')
    if (batch.has(sentKey(it.text))) err.push('frase repetida no mesmo lote')
    batch.add(sentKey(it.text))
  }
  return err
}

/** Nota da fase: item com pista conta como erro. */
export const phaseScore = (a: BossAnswer[]) => (a.length ? a.filter(x => x.ok && !x.hint).length / a.length : 0)

/** Transição validada. Lança BossError se a ação não vale no estado atual. Não muda `rec`. */
export function bossNext(rec: BossRec, a: BossAction, now: number): BossRec {
  const r: BossRec = JSON.parse(JSON.stringify(rec))
  const fail = (m: string): never => { throw new BossError(m) }
  if (rec.state === 'defeated' || rec.state === 'escaped') fail('o chefe desta semana já terminou')
  switch (a.type) {
    case 'start1': {
      if (rec.state !== 'ready') fail('fase 1 só no estado pronto')
      if (rec.p1 && !rec.p1.answers) fail('fase 1 já em andamento')
      const e = checkItems(a.items, rec, a.seen, P1_N, rec.p1?.items || []); if (e.length) fail(e[0])
      if (rec.p1) r.old = [...(rec.old || []), ...rec.p1.items].slice(-200)
      r.p1 = { at: now, items: a.items.slice(0, P1_N) }; r.tries.p1++
      return r
    }
    case 'finish1': {
      if (rec.state !== 'ready' || !rec.p1 || rec.p1.answers) fail('não há fase 1 em andamento')
      if (a.answers.length !== rec.p1!.items.length) fail('respostas incompletas')
      const s = phaseScore(a.answers)
      r.p1 = { ...r.p1!, answers: a.answers, done: now, score: s }
      if (s >= P1_PASS) r.state = 'wounded'
      return r
    }
    case 'start2': {
      if (rec.state !== 'wounded' || !rec.p1?.done) fail('fase 2 só depois de passar a fase 1')
      if (now - rec.p1!.done! < GAP_MS) fail('a reavaliação só vale 48 h depois da fase 1')
      if (rec.p2 && !rec.p2.answers) fail('fase 2 já em andamento')
      const e = checkItems(a.items, rec, a.seen, P2_N, rec.p1!.items); if (e.length) fail(e[0])
      r.p2 = { at: now, items: a.items.slice(0, P2_N) }; r.tries.p2++
      return r
    }
    case 'finish2': {
      if (rec.state !== 'wounded' || !rec.p2 || rec.p2.answers) fail('não há fase 2 em andamento')
      if (a.answers.length !== rec.p2!.items.length) fail('respostas incompletas')
      const s = phaseScore(a.answers)
      r.p2 = { ...r.p2!, answers: a.answers, done: now, score: s }
      if (s >= P2_PASS) r.state = 'defeated'
      else { r.old = [...(rec.old || []), ...rec.p2!.items].slice(-200); delete r.p2 }   // nova tentativa com frases novas, sem penalidade
      return r
    }
    case 'expire':
      r.state = 'escaped'
      return r
  }
}

export interface BossView { status: 'locked' | BossState; why: string; canStart1: boolean; canStart2: boolean; nextAt?: number }

/** O que mostrar. `backlog` = cards vencidos agora. Semana passada sem vitória vira 'escaped'. */
export function bossView(rec: BossRec | null, o: { week: string; today: string; backlog: number; lemmas: number; now: number }): BossView {
  const over = weekStart(o.today) !== o.week
  if (rec?.state === 'defeated') return { status: 'defeated', why: 'Caiu com itens inéditos, sem pista e reavaliação 48 h depois.', canStart1: false, canStart2: false }
  if (over || rec?.state === 'escaped') return { status: 'escaped', why: 'A semana acabou. Nada se perde; o chefe da semana nova já espera.', canStart1: false, canStart2: false }
  if (!rec || rec.state === 'ready') {
    if (o.backlog > 0) return { status: 'locked', why: `Zere o atraso de cards para abrir o chefe (faltam ${o.backlog}).`, canStart1: false, canStart2: false }
    if (o.lemmas < MIN_LEMMAS) return { status: 'locked', why: `Precisa de pelo menos ${MIN_LEMMAS} palavras estudadas nesta semana (tem ${o.lemmas}).`, canStart1: false, canStart2: false }
    const tried = rec?.p1?.answers ? ` Última tentativa: ${Math.round((rec.p1.score || 0) * 100)} %.` : ''
    return { status: 'ready', why: `Fase 1: ${P1_N} frases novas, sem pista, ${P1_PASS * 100} % para ferir.` + tried, canStart1: !rec?.p1 || !!rec.p1.answers, canStart2: false }
  }
  const at = (rec.p1?.done || 0) + GAP_MS
  if (o.now < at) return { status: 'wounded', why: 'Ferido. A reavaliação abre 48 h depois da fase 1, para medir o que ficou.', canStart1: false, canStart2: false, nextAt: at }
  return { status: 'wounded', why: `Fase 2: ${P2_N} frases diferentes com os mesmos lemas, ${P2_PASS * 100} % para derrubar.`, canStart1: false, canStart2: !rec.p2 }
}

/** Confere a resposta digitada (ignora maiúsculas, pontuação e espaços). */
export const isRight = (given: string, answer: string) => {
  const g = given.split(/\s+/).map(norm).filter(Boolean).join(' '), a = answer.split(/\s+/).map(norm).filter(Boolean).join(' ')
  return !!g && g === a
}
