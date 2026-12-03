// W08 · Constância semanal e escudo de plantão. Spec: docs/specs/W08-gamificacao.md
//
// Sessões na semana (0–7) no lugar da sequência diária (adendo Meta; Boot.dev conta 7 dias).
// - Semana ISO (segunda a domingo).
// - 1 congelamento semanal automático cobre 1 dia; não acumula.
// - Dia de escudo de plantão (marcado antes) conta como dia de estudo.
// - Meta semanal adaptativa: sobe 1 depois de 4 semanas cumpridas seguidas, desce 1 depois de 3 falhadas.
// - Semana falhada não apaga nada nem tira XP: só não soma à série de semanas (D-35).
// Puro: recebe os dias ativos como conjunto de chaves yyyy-mm-dd.

import { dkey } from '../text'
import type { Block } from '../schedule/agenda'

export const WEEK_GOAL0 = 5
export const WEEK_GOAL_MIN = 2
export const SHIELD_MONTH_MAX = 12
/** Minutos do plano do dia (diretor do W09) num dia de plantão: o mínimo que mantém o hábito. */
export const SHIELD_MIN = 10

const parse = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d) }
const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x }

/** Segunda-feira (yyyy-mm-dd) da semana do dia. */
export function weekStart(day: string): string {
  const d = parse(day), wd = (d.getDay() + 6) % 7
  return dkey(addDays(d, -wd))
}
/** Os 7 dias da semana que começa em `start`. */
export const weekDays = (start: string) => Array.from({ length: 7 }, (_, i) => dkey(addDays(parse(start), i)))

export interface WeekRec { start: string; days: number; shield: number; freeze: boolean; credited: number; goal: number; met: boolean; partial: boolean }

/**
 * Uma semana: `days` dias de estudo real, `shield` dias de plantão, `credited` = days + shield + 1 congelamento
 * se faltar. `partial` = semana corrente (ainda não terminou, nunca conta como falha).
 */
export function weekRec(start: string, active: Set<string>, shield: Set<string>, goal: number, today: string): WeekRec {
  const ds = weekDays(start)
  const partial = ds.includes(today)
  let days = 0, sh = 0
  for (const d of ds) { if (d > today) continue; if (active.has(d)) days++; else if (shield.has(d)) sh++ }
  const base = days + sh
  const freeze = !partial && base > 0 && base < goal && base + 1 >= goal
  const credited = Math.min(7, base + (freeze ? 1 : 0))
  return { start, days, shield: sh, freeze, credited, goal, met: credited >= goal, partial }
}

export interface WeekState { weeks: WeekRec[]; goal: number; run: number; best: number; current: WeekRec }

/** Histórico de semanas desde a primeira com estudo, a meta vigente e a série de semanas cumpridas. */
export function weekState(active: Set<string>, shield: Set<string>, today: string, goal0 = WEEK_GOAL0): WeekState {
  const all = [...active, ...shield].filter(d => d <= today).sort()
  const first = weekStart(all[0] || today), cur = weekStart(today)
  const weeks: WeekRec[] = []
  let goal = goal0, metRun = 0, missRun = 0, run = 0, best = 0
  for (let s = first; s <= cur; s = dkey(addDays(parse(s), 7))) {
    const w = weekRec(s, active, shield, goal, today)
    weeks.push(w)
    if (w.partial) break
    if (w.met) { run++; best = Math.max(best, run); metRun++; missRun = 0 } else { run = 0; missRun++; metRun = 0 }
    if (metRun >= 4 && goal < 7) { goal++; metRun = 0 }
    if (missRun >= 3 && goal > WEEK_GOAL_MIN) { goal--; missRun = 0 }
  }
  const current = weeks[weeks.length - 1]
  // a semana corrente já cumprida entra na série
  if (current.partial && current.met) { run++; best = Math.max(best, run) }
  return { weeks, goal, run, best, current }
}

/** Escudos de plantão no mês (yyyy-mm). */
export const shieldsInMonth = (shield: Iterable<string>, month: string) => [...shield].filter(d => d.startsWith(month)).length

/**
 * Marca ou desmarca um dia de plantão. Só hoje ou adiante (escudo é plano, não desculpa retroativa),
 * no máximo SHIELD_MONTH_MAX por mês. Devolve a lista nova ou um motivo de recusa.
 */
export function toggleShield(list: string[], day: string, today: string): { list: string[] } | { error: string } {
  if (list.includes(day)) {
    if (day < today) return { error: 'Dia passado não muda.' }
    return { list: list.filter(d => d !== day) }
  }
  if (day < today) return { error: 'O escudo se marca antes do plantão, não depois.' }
  if (shieldsInMonth(list, day.slice(0, 7)) >= SHIELD_MONTH_MAX) return { error: `No máximo ${SHIELD_MONTH_MAX} dias de plantão por mês.` }
  return { list: [...list, day].sort() }
}

// ---------- escudo = plantão da agenda do W02 (uma fonte só) ----------

export const SHIELD_NOTE = 'plantão'

/** Dias cobertos por bloqueios da agenda (plantão, viagem), off ou leve. */
export function blockDays(blocks: Block[]): string[] {
  const out: string[] = []
  for (const b of blocks) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(b.from)) continue
    const z = b.to && /^\d{4}-\d{2}-\d{2}$/.test(b.to) ? b.to : b.from
    for (let d = parse(b.from), i = 0; dkey(d) <= z && i < 370; d = addDays(d, 1), i++) out.push(dkey(d))
  }
  return [...new Set(out)].sort()
}

/**
 * Marca/desmarca um dia de plantão como bloqueio "leve" de um dia na agenda do W02. Assim a agenda
 * reduz a carga de cards, o diretor reduz a meta e a semana conta o dia, tudo da mesma lista.
 * Bloqueio de vários dias (feito na Agenda) não se desmarca daqui.
 */
export function toggleShieldBlock(blocks: Block[], day: string, today: string): { blocks: Block[] } | { error: string } {
  const covered = blockDays(blocks)
  if (covered.includes(day)) {
    const single = blocks.find(b => b.from === day && (!b.to || b.to === day))
    if (!single) return { error: 'Este dia faz parte de um bloqueio maior: edite na Agenda.' }
    if (day < today) return { error: 'Dia passado não muda.' }
    return { blocks: blocks.filter(b => b !== single) }
  }
  const r = toggleShield(covered, day, today)
  if ('error' in r) return r
  return { blocks: [...blocks, { from: day, to: day, mode: 'light', note: SHIELD_NOTE }] }
}
