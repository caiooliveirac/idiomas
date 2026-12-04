// W08 · Fatia 6: stats 1–99, Base Lv, árvore de skills e Job Lv, ancorados em evidência (D-84).
// Spec: docs/specs/W08-gamificacao.md (seção "Fatia 6").
//
// [INSPIRADO EM: mentor-residencia (repo do Caio), src/lib/rpg.ts depois de 771aa12: stats cumulativos 1–99 com regra
//  de subida escrita, árvore de 12 skills com pré-requisitos e ultimate, Base Lv e Job Lv]
// [MELHORIA: no mentor a Base Lv sobe a cada 40 XP em linha reta; aqui a curva é crescente (Ragnarok de verdade) e o
//  XP que a alimenta já é o de maestria (só 1ª tentativa, pesado pela incerteza, anti-farm). Por isso a I-114 continua
//  valendo: o que ela proíbe é nível por pontos de VOLUME. Base Lv por XP de evidência é aceito (D-84).]
// Regras (D-03, D-35):
//   - Stat = 1 + (XP de maestria da trilha / passo)^0,8, teto 99. Retenção usa erros recuperados e lembranças ≥ 21 d.
//     Tudo cumulativo: nada desce quando a semana falha.
//   - Skill só destrava com pré-requisito de evidência visível (stat, territórios, contagem de acertos de um tipo).
//     Nenhuma skill começa grátis. O nível da skill sai da mesma evidência.
//   - Job Lv = 1 + soma dos níveis de skill. Não há ponto para distribuir: nada se compra.
// Puro.

import type { LearningEvent } from '../events'
import { xpFor, trackOf, dayOf, TRACKS, RECAST_DAY, type Track } from './economy'
import type { Attr } from './hero'
import { recoveredIn, longRecalls } from './rpg'

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))

// ---------- Contagem de evidência (mesma regra de 1ª tentativa do xpLedger) ----------

export interface Evidence {
  xp: Record<Track, number>
  total: number
  /** Eventos que pagaram, por tipo de evento (review, listen, dictation…). */
  byKind: Record<string, number>
  /** Só os acertos limpos (result 'ok', sem pista): o parcial paga XP mas não conta como "sem erro". */
  clean: Record<string, number>
  recovered: number
  longRecalls: number
}

export function evidence(events: LearningEvent[], target = 0.9, w?: readonly number[] | null): Evidence {
  const xp = Object.fromEntries(TRACKS.map(t => [t, 0])) as Record<Track, number>
  const byKind: Record<string, number> = {}, clean: Record<string, number> = {}
  const seen = new Set<string>(), recasts = new Map<string, number>()
  const sorted = [...events].sort((a, b) => a.t - b.t || (a.id < b.id ? -1 : 1))
  for (const e of sorted) {
    const day = dayOf(e.t)
    if (e.kind !== 'review' && e.item && e.result !== 'done') {
      const k = day + '|' + e.kind + '|' + e.item
      if (seen.has(k)) continue
      seen.add(k)
    }
    const x = xpFor(e, target, w)
    if (!x) continue
    if (e.kind === 'output_recast' && !e.item) {
      const n = recasts.get(day) || 0
      if (n >= RECAST_DAY) continue
      recasts.set(day, n + 1)
    }
    xp[trackOf(e)] += x
    byKind[e.kind] = (byKind[e.kind] || 0) + 1
    if (e.result === 'ok' && !(e.hints && e.hints > 0)) clean[e.kind] = (clean[e.kind] || 0) + 1
  }
  const all = new Set(sorted.map(e => dayOf(e.t)))
  const total = TRACKS.reduce((s, t) => s + xp[t], 0)
  return { xp, total, byKind, clean, recovered: recoveredIn(sorted, all).length, longRecalls: longRecalls(sorted, all) }
}

// ---------- Stats 1–99 ----------

export type StatId = 'MEM' | 'OUV' | 'LEI' | 'VOZ' | 'PEN' | 'RET'
export interface StatDef { id: StatId; name: string; track: Track | null; step: number; rule: string }
export const STATS: StatDef[] = [
  { id: 'MEM', name: 'Memória', track: 'vocab', step: 100, rule: 'XP de cards revisados no prazo, de primeira' },
  { id: 'OUV', name: 'Ouvido', track: 'ouvir', step: 40, rule: 'XP de escutas com perguntas e ditados certos' },
  { id: 'LEI', name: 'Leitura', track: 'ler', step: 40, rule: 'XP de leitura com evidência medida' },
  { id: 'VOZ', name: 'Voz', track: 'falar', step: 40, rule: 'XP de fala comparada por voz e objetivos de cena falando' },
  { id: 'PEN', name: 'Pena', track: 'escrever', step: 40, rule: 'XP de ditado e produção sem erro' },
  { id: 'RET', name: 'Retenção', track: null, step: 3, rule: '3 pontos por erro recuperado em outro dia, 1 por lembrança com ≥ 21 dias' },
]
export const STAT_EXP = 0.8, STAT_MAX = 99

/** Pontos para chegar ao nível `lv` (inversa da curva). */
export const statNeed = (lv: number, step: number) => (lv <= 1 ? 0 : step * Math.pow(lv - 1, 1 / STAT_EXP))
export function statLevel(points: number, step: number): number {
  const lv = clamp(1 + Math.floor(Math.pow(Math.max(0, points) / step, STAT_EXP) + 1e-9), 1, STAT_MAX)
  return lv
}

export interface Stat extends StatDef { points: number; level: number; next: number | null; frac: number }
export function stats(ev: Evidence): Stat[] {
  return STATS.map(d => {
    const points = d.track ? ev.xp[d.track] : ev.recovered * 3 + ev.longRecalls
    const level = statLevel(points, d.step)
    const lo = statNeed(level, d.step), hi = level >= STAT_MAX ? null : statNeed(level + 1, d.step)
    return { ...d, points: Math.round(points * 10) / 10, level, next: hi === null ? null : Math.ceil(hi - points), frac: hi === null ? 1 : clamp((points - lo) / (hi - lo), 0, 1) }
  })
}

// ---------- Base Lv ----------

export const BASE_K = 50, BASE_EXP = 1.6, BASE_MAX = 99
/** XP de maestria total para chegar ao nível `lv`. */
export const baseNeed = (lv: number) => (lv <= 1 ? 0 : Math.round(BASE_K * Math.pow(lv - 1, BASE_EXP)))
export interface BaseLv { level: number; xp: number; need: number | null; frac: number }
export function baseLv(totalXp: number): BaseLv {
  let lv = 1
  while (lv < BASE_MAX && totalXp >= baseNeed(lv + 1)) lv++
  const lo = baseNeed(lv), hi = lv >= BASE_MAX ? null : baseNeed(lv + 1)
  return { level: lv, xp: Math.round(totalXp), need: hi === null ? null : Math.ceil(hi - totalXp), frac: hi === null ? 1 : clamp((totalXp - lo) / (hi - lo), 0, 1) }
}

// ---------- Árvore de skills e Job Lv ----------

export interface Req { label: string; have: number; need: number; ok: boolean }
export interface Skill {
  id: string; track: Track; tier: 1 | 2 | 3; kind: 'passiva' | 'ativa' | 'ultimate'; name: string
  state: 'locked' | 'open' | 'mastered'; level: number; max: number; effect: string; reqs: Req[]; after: string | null
  /** Bônus de dano na fera (fração) quando a classe é o foco da semana. */
  bonus: number
}
export const CLASS_PT: Record<Track, string> = { vocab: 'Memorista', ouvir: 'Ouvinte', ler: 'Leitor', falar: 'Orador', escrever: 'Escriba' }
/** Bônus por nível: passiva 3 %, ativa 4 %, ultimate 10 %. */
export const SKILL_BONUS = { passiva: 0.03, ativa: 0.04, ultimate: 0.1 } as const

export interface SkillIn { ev: Evidence; stats: Stat[]; attrs: Attr[] }

const req = (label: string, have: number, need: number): Req => ({ label, have: Math.floor(have), need, ok: have >= need })

interface SkillSpec { id: string; track: Track; tier: 1 | 2 | 3; kind: Skill['kind']; name: string; max: number; reqs: Req[]; prog: number; step: number; effect: (lv: number) => string }

function make(s: SkillSpec, prev: Skill | null): Skill {
  const ok = (!prev || prev.state !== 'locked') && s.reqs.every(r => r.ok)
  const level = ok ? clamp(1 + Math.floor(Math.max(0, s.prog) / s.step), 1, s.max) : 0
  return {
    id: s.id, track: s.track, tier: s.tier, kind: s.kind, name: s.name, max: s.max, reqs: s.reqs, after: prev ? prev.name : null,
    state: !ok ? 'locked' : level >= s.max ? 'mastered' : 'open', level, effect: s.effect(Math.max(1, level)), bonus: level * SKILL_BONUS[s.kind],
  }
}

function chain(specs: SkillSpec[]): Skill[] {
  const out: Skill[] = []
  for (const s of specs) out.push(make(s, out[out.length - 1] || null))
  return out
}

export function skillTree(x: SkillIn): Record<Track, Skill[]> {
  const st = (id: StatId) => x.stats.find(s => s.id === id)?.level || 1
  const won = (t: Track) => x.attrs.find(a => a.id === t)?.won || 0
  const k = (kind: string) => x.ev.clean[kind] || 0
  const pct = (b: number) => (lv: number) => `+${Math.round(lv * b * 100)} % de dano na fera com o foco nesta classe`
  return {
    vocab: chain([
      { id: 'mem-palacio', track: 'vocab', tier: 1, kind: 'passiva', name: 'Palácio da Memória', max: 5, reqs: [req('Memória', st('MEM'), 3)], prog: st('MEM') - 3, step: 4, effect: pct(SKILL_BONUS.passiva) },
      { id: 'mem-repescagem', track: 'vocab', tier: 2, kind: 'ativa', name: 'Repescagem', max: 5, reqs: [req('erros recuperados em outro dia', x.ev.recovered, 5)], prog: x.ev.recovered - 5, step: 5, effect: pct(SKILL_BONUS.ativa) },
      { id: 'mem-elefante', track: 'vocab', tier: 3, kind: 'ultimate', name: 'Memória de Elefante', max: 3, reqs: [req('lembranças com ≥ 21 dias', x.ev.longRecalls, 20), req('territórios de Vocabulário', won('vocab'), 3)], prog: x.ev.longRecalls - 20, step: 40, effect: pct(SKILL_BONUS.ultimate) },
    ]),
    ouvir: chain([
      { id: 'ouv-atento', track: 'ouvir', tier: 1, kind: 'passiva', name: 'Ouvido Atento', max: 5, reqs: [req('Ouvido', st('OUV'), 3)], prog: st('OUV') - 3, step: 4, effect: pct(SKILL_BONUS.passiva) },
      { id: 'ouv-ditado', track: 'ouvir', tier: 2, kind: 'ativa', name: 'Ditado Relâmpago', max: 5, reqs: [req('ditados certos', k('dictation'), 10)], prog: k('dictation') - 10, step: 10, effect: pct(SKILL_BONUS.ativa) },
      { id: 'ouv-sem-legenda', track: 'ouvir', tier: 3, kind: 'ultimate', name: 'Sem Legenda', max: 3, reqs: [req('escutas com perguntas certas', k('listen'), 15), req('territórios de Ouvir', won('ouvir'), 2)], prog: k('listen') - 15, step: 15, effect: pct(SKILL_BONUS.ultimate) },
    ]),
    ler: chain([
      { id: 'lei-corrida', track: 'ler', tier: 1, kind: 'passiva', name: 'Leitura Corrida', max: 5, reqs: [req('Leitura', st('LEI'), 3)], prog: st('LEI') - 3, step: 4, effect: pct(SKILL_BONUS.passiva) },
      { id: 'lei-contexto', track: 'ler', tier: 2, kind: 'ativa', name: 'Caçador de Contexto', max: 5, reqs: [req('territórios de Ler', won('ler'), 1)], prog: won('ler') - 1, step: 1, effect: pct(SKILL_BONUS.ativa) },
      { id: 'lei-biblioteca', track: 'ler', tier: 3, kind: 'ultimate', name: 'Biblioteca Viva', max: 3, reqs: [req('territórios de Ler', won('ler'), 3)], prog: won('ler') - 3, step: 1, effect: pct(SKILL_BONUS.ultimate) },
    ]),
    falar: chain([
      { id: 'voz-primeira', track: 'falar', tier: 1, kind: 'passiva', name: 'Primeira Fala', max: 5, reqs: [req('Voz', st('VOZ'), 3)], prog: st('VOZ') - 3, step: 4, effect: pct(SKILL_BONUS.passiva) },
      { id: 'voz-sombra', track: 'falar', tier: 2, kind: 'ativa', name: 'Sombra Fiel', max: 5, reqs: [req('falas comparadas por voz', k('shadowing'), 10)], prog: k('shadowing') - 10, step: 10, effect: pct(SKILL_BONUS.ativa) },
      { id: 'voz-interprete', track: 'falar', tier: 3, kind: 'ultimate', name: 'Intérprete', max: 3, reqs: [req('turnos de cena certos', k('roleplay_turn'), 10), req('territórios de Falar', won('falar'), 2)], prog: k('roleplay_turn') - 10, step: 15, effect: pct(SKILL_BONUS.ultimate) },
    ]),
    escrever: chain([
      { id: 'pen-mao', track: 'escrever', tier: 1, kind: 'passiva', name: 'Mão Firme', max: 5, reqs: [req('Pena', st('PEN'), 3)], prog: st('PEN') - 3, step: 4, effect: pct(SKILL_BONUS.passiva) },
      { id: 'pen-recast', track: 'escrever', tier: 2, kind: 'ativa', name: 'Recast Limpo', max: 5, reqs: [req('produções sem erro', k('output_recast'), 5)], prog: k('output_recast') - 5, step: 5, effect: pct(SKILL_BONUS.ativa) },
      { id: 'pen-ouro', track: 'escrever', tier: 3, kind: 'ultimate', name: 'Pena de Ouro', max: 3, reqs: [req('territórios de Escrever', won('escrever'), 3)], prog: won('escrever') - 3, step: 1, effect: pct(SKILL_BONUS.ultimate) },
    ]),
  }
}

export const JOB_MAX = 1 + TRACKS.length * (5 + 5 + 3)
export const jobLv = (tree: Record<Track, Skill[]>) => 1 + TRACKS.reduce((s, t) => s + tree[t].reduce((a, k) => a + k.level, 0), 0)
/** Bônus de dano da classe em foco (soma dos bônus das skills da trilha). */
export const classBonus = (tree: Record<Track, Skill[]>, t: Track | null) => (t ? Math.round(tree[t].reduce((s, k) => s + k.bonus, 0) * 100) / 100 : 0)

export interface Sheet { ev: Evidence; stats: Stat[]; base: BaseLv; tree: Record<Track, Skill[]>; job: number }
export function sheet(events: LearningEvent[], attrs: Attr[], target = 0.9, w?: readonly number[] | null): Sheet {
  const ev = evidence(events, target, w), ss = stats(ev), tree = skillTree({ ev, stats: ss, attrs })
  return { ev, stats: ss, base: baseLv(ev.total), tree, job: jobLv(tree) }
}
