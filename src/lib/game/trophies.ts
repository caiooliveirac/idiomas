// W08 · Conquistas por maestria (fatia 4). Spec: docs/specs/W08-gamificacao.md (seção "Fatia 4").
//
// [INSPIRADO EM: askesis-project, packages/core/src/gamification.ts, troféus recalculados do histórico, licença do repo]
// Cada conquista é um critério de EVIDÊNCIA lido do log (W01) e dos cards: lembrar depois de um mês, resgatar uma
// palavra esquecida, derrubar o chefe com reavaliação, entender um áudio com perguntas. Nenhuma conquista conta
// lição concluída, minutos, cards vistos ou dias abertos (D-03, D-35; I-119 "conquistas por volume ficam fora").
// Conquistada uma vez, fica: a data da primeira vez vai para `l-<lang>/game/trophies` (askesis: "não dá para perder").
// Puro: não toca em db, DOM nem relógio.

import type { Card } from '../fsrs'
import type { LearningEvent } from '../events'
import type { BossRec } from './boss'
import type { TrackView } from './tracks'
import { mature, missionSpeak, READ_COVER, COMP_N, COMP_MIN } from './tracks'
import { LEECH_RUN } from '../fsrs'

export type TrophyGroup = 'memoria' | 'ouvir' | 'ler' | 'falar' | 'escrever' | 'chefe' | 'campanha'
export const GROUP_PT: Record<TrophyGroup, string> = { memoria: 'Memória', ouvir: 'Ouvir', ler: 'Ler', falar: 'Falar', escrever: 'Escrever', chefe: 'Chefes', campanha: 'Campanha' }

export interface TrophyCtx { events: LearningEvent[]; cards: Card[]; bosses: BossRec[]; views: TrackView[]; target: number }
export interface TrophyCheck { ok: boolean; at?: number; have: number; need: number }
export interface TrophyDef { id: string; group: TrophyGroup; label: string; desc: string; check: (x: TrophyCtx) => TrophyCheck }
export interface Trophy extends TrophyDef, TrophyCheck { first?: number }

/** Retenção real: janela de 30 dias com pelo menos este número de revisões vencidas. */
export const RET_WIN_DAYS = 30, RET_WIN_N = 100
const DAY = 864e5
const num = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? x : null)
const byTime = (evs: LearningEvent[]) => [...evs].sort((a, b) => a.t - b.t || (a.id < b.id ? -1 : 1))

/** Revisão de card que já estava em Review (memória de verdade, não passo de aprendizagem). */
const dueReview = (e: LearningEvent) => e.kind === 'review' && !!e.grade && e.rv?.state === 2 && e.rv.elapsed >= 0
/** Acerto honesto de 1ª tentativa: nota ≥ 2 e sem pista. */
const cleanOk = (e: LearningEvent) => !!e.grade && e.grade >= 2 && !(e.hints && e.hints > 0)

const first = (evs: LearningEvent[], f: (e: LearningEvent) => boolean): TrophyCheck => {
  const e = byTime(evs).find(f)
  return e ? { ok: true, at: e.t, have: 1, need: 1 } : { ok: false, have: 0, need: 1 }
}

/** Lembrou de primeira um card cuja última revisão foi há pelo menos `days` dias. */
export function recalledAfter(evs: LearningEvent[], days: number): TrophyCheck {
  const r = first(evs, e => dueReview(e) && cleanOk(e) && e.rv!.elapsed >= days)
  if (r.ok) return r
  const best = evs.filter(e => dueReview(e) && cleanOk(e)).reduce((m, e) => Math.max(m, e.rv!.elapsed), 0)
  return { ok: false, have: Math.floor(best), need: days }
}

/**
 * Palavra resgatada: um card que caiu (erro em revisão) e depois foi lembrado de primeira com pelo menos
 * `gap` dias de intervalo. `run` = quantos erros seguidos antes (LEECH_RUN = sanguessuga domada).
 */
export function rescued(evs: LearningEvent[], run: number, gap: number): TrophyCheck {
  const fails = new Map<string, number>(), peak = new Map<string, number>()
  for (const e of byTime(evs)) {
    if (e.kind !== 'review' || !e.item || !e.grade) continue
    if (e.grade === 1 && e.rv?.state === 2) { const n = (fails.get(e.item) || 0) + 1; fails.set(e.item, n); peak.set(e.item, Math.max(peak.get(e.item) || 0, n)); continue }
    if ((peak.get(e.item) || 0) >= run && dueReview(e) && cleanOk(e) && e.rv!.elapsed >= gap) return { ok: true, at: e.t, have: 1, need: 1 }
    if (dueReview(e)) fails.set(e.item, 0)
  }
  return { ok: false, have: 0, need: 1 }
}

/** Retenção real de 1ª tentativa ≥ alvo numa janela de 30 dias com ≥ 100 revisões vencidas. */
export function retentionOnTarget(evs: LearningEvent[], target: number): TrophyCheck {
  const rs = byTime(evs.filter(dueReview))
  let lo = 0, ok = 0, best = 0
  for (let hi = 0; hi < rs.length; hi++) {
    if (cleanOk(rs[hi])) ok++
    while (rs[hi].t - rs[lo].t > RET_WIN_DAYS * DAY) { if (cleanOk(rs[lo])) ok--; lo++ }
    const n = hi - lo + 1
    best = Math.max(best, Math.min(n, RET_WIN_N))
    if (n >= RET_WIN_N && ok / n >= target) return { ok: true, at: rs[hi].t, have: RET_WIN_N, need: RET_WIN_N }
  }
  return { ok: false, have: best, need: RET_WIN_N }
}

/** Constelação acesa: um tópico (domínio) com pelo menos `n` cards, todos maduros. */
export function constellation(cards: Card[], n: number): TrophyCheck {
  const by = new Map<string, Card[]>()
  for (const c of cards) if (!c.needsReview) { const k = c.domain || 'geral'; (by.get(k) || by.set(k, []).get(k)!).push(c) }
  let best = 0
  for (const cs of by.values()) {
    const m = cs.filter(mature).length
    if (cs.length >= n && m === cs.length) return { ok: true, have: n, need: n }
    if (cs.length >= n) best = Math.max(best, Math.round(m / cs.length * n))
  }
  return { ok: false, have: best, need: n }
}

/** Compreensão medida: as `COMP_N` primeiras escutas com perguntas que, juntas, deram média ≥ 0,8. */
function earOk(evs: LearningEvent[]): TrophyCheck {
  const cs = byTime(evs.filter(e => e.kind === 'listen' && e.meta?.comprehension === true))
  for (let i = COMP_N - 1; i < cs.length; i++) {
    const w = cs.slice(i - COMP_N + 1, i + 1), avg = w.reduce((s, e) => s + (num(e.meta?.score) ?? (e.result === 'ok' ? 1 : 0)), 0) / COMP_N
    if (avg >= COMP_MIN) return { ok: true, at: cs[i].t, have: COMP_N, need: COMP_N }
  }
  return { ok: false, have: Math.min(cs.length, COMP_N - 1), need: COMP_N }
}

const defeated = (bs: BossRec[]) => bs.filter(b => b.state === 'defeated').sort((a, b) => (a.p2?.done || 0) - (b.p2?.done || 0))
function bossCount(bs: BossRec[], n: number): TrophyCheck {
  const d = defeated(bs)
  return d.length >= n ? { ok: true, at: d[n - 1].p2?.done, have: n, need: n } : { ok: false, have: d.length, need: n }
}

const wonIn = (v: TrackView) => v.nodes.some(n => n.state === 'won' || n.state === 'patrol')

export const TROPHIES: TrophyDef[] = [
  { id: 'lembra-30', group: 'memoria', label: 'Um mês depois', desc: 'Lembrou de primeira, sem pista, uma palavra revista pela última vez há 30 dias ou mais.', check: x => recalledAfter(x.events, 30) },
  { id: 'lembra-90', group: 'memoria', label: 'Três meses depois', desc: 'Lembrou de primeira uma palavra depois de 90 dias sem vê-la nos cards.', check: x => recalledAfter(x.events, 90) },
  { id: 'lembra-180', group: 'memoria', label: 'Meio ano depois', desc: 'Lembrou de primeira uma palavra depois de 180 dias.', check: x => recalledAfter(x.events, 180) },
  { id: 'resgate', group: 'memoria', label: 'Palavra resgatada', desc: 'Errou um card em revisão e, depois, lembrou dele de primeira com 21 dias ou mais de intervalo.', check: x => rescued(x.events, 1, 21) },
  { id: 'sanguessuga', group: 'memoria', label: 'Sanguessuga domada', desc: `Um card que você errou ${LEECH_RUN} vezes seguidas voltou e foi lembrado de primeira com 7 dias ou mais de intervalo.`, check: x => rescued(x.events, LEECH_RUN, 7) },
  { id: 'retencao', group: 'memoria', label: 'Retenção no alvo', desc: `Em 30 dias, ${RET_WIN_N} revisões vencidas com acerto de primeira igual ou acima da sua retenção desejada.`, check: x => retentionOnTarget(x.events, x.target) },
  { id: 'constelacao', group: 'memoria', label: 'Constelação acesa', desc: 'Um tópico com 10 cards ou mais, todos firmes (≥ 21 dias).', check: x => constellation(x.cards, 10) },
  { id: 'ouvido', group: 'ouvir', label: 'Ouvido medido', desc: `${COMP_N} escutas com perguntas seguidas com média de ${COMP_MIN * 100} % ou mais.`, check: x => earOk(x.events) },
  { id: 'ouvido-pleno', group: 'ouvir', label: 'Todas as perguntas', desc: 'Acertou todas as perguntas de compreensão de um áudio.', check: x => first(x.events, e => e.kind === 'listen' && e.meta?.comprehension === true && (num(e.meta?.score) ?? 0) >= 1) },
  { id: 'leitor-real', group: 'ler', label: 'Texto real', desc: `Leu um texto real (não gerado) com ${READ_COVER * 100} % de cobertura ou mais.`, check: x => first(x.events, e => e.kind === 'read_done' && e.meta?.real === true && (num(e.meta?.coverage) ?? 0) >= READ_COVER) },
  { id: 'voz-missao', group: 'falar', label: 'Missão pela voz', desc: 'Cumpriu um objetivo de missão falando, aceito com a citação da sua fala.', check: x => first(x.events, missionSpeak) },
  { id: 'voz-precisa', group: 'falar', label: 'Pronúncia reconhecida', desc: 'Uma fala comparada pelo reconhecimento de voz com 95 % ou mais.', check: x => first(x.events, e => (e.kind === 'shadowing' || e.kind === 'roleplay_turn') && e.modality === 'speak' && (num(e.meta?.score) ?? 0) >= 0.95 && !(e.meta && 'self' in e.meta && e.meta.asr !== true) && !(e.meta?.cycle === true && e.meta?.asr !== true)) },
  { id: 'ditado-limpo', group: 'escrever', label: 'Ditado limpo', desc: 'Escreveu um ditado sem erro e sem pista.', check: x => first(x.events, e => e.kind === 'dictation' && e.result === 'ok' && (num(e.meta?.score) ?? 1) >= 1 && !(e.hints && e.hints > 0)) },
  { id: 'producao-limpa', group: 'escrever', label: 'Texto sem correção', desc: 'Uma produção sua de 50 palavras ou mais voltou do recast sem erro.', check: x => first(x.events, e => e.kind === 'output_recast' && e.result === 'ok' && (e.n || 0) >= 50) },
  { id: 'chefe-1', group: 'chefe', label: 'Primeiro chefe', desc: 'Derrubou um chefe semanal: frases inéditas, sem pista e reavaliação 48 h depois.', check: x => bossCount(x.bosses, 1) },
  { id: 'chefe-4', group: 'chefe', label: 'Quatro chefes', desc: 'Derrubou quatro chefes semanais.', check: x => bossCount(x.bosses, 4) },
  { id: 'chefe-limpo', group: 'chefe', label: 'Sem um erro', desc: 'Derrubou um chefe acertando todas as frases das duas fases.', check: x => { const b = defeated(x.bosses).find(b => b.p1?.score === 1 && b.p2?.score === 1); return b ? { ok: true, at: b.p2?.done, have: 1, need: 1 } : { ok: false, have: 0, need: 1 } } },
  { id: 'bandeiras', group: 'campanha', label: 'Bandeira em todas', desc: 'Pelo menos um território conquistado em cada uma das cinco trilhas.', check: x => { const n = x.views.filter(wonIn).length; return { ok: n >= 5 && x.views.length >= 5, have: n, need: 5 } } },
]

/**
 * Junta o que o log mostra agora com o que já foi conquistado antes (`stored`: id → data da 1ª vez).
 * Conquista registrada nunca volta a "não conquistada", mesmo que a evidência envelheça (cards caíram).
 * Devolve também as novas, para gravar.
 */
export function trophies(x: TrophyCtx, stored: Record<string, number> = {}, now: number): { list: Trophy[]; fresh: Record<string, number> } {
  const fresh: Record<string, number> = {}
  const list = TROPHIES.map(d => {
    const c = d.check(x)
    const keep = stored[d.id]
    if (keep) return { ...d, ...c, ok: true, have: c.need, first: keep }
    if (c.ok) { fresh[d.id] = c.at ?? now; return { ...d, ...c, first: c.at ?? now } }
    return { ...d, ...c }
  })
  return { list, fresh }
}
