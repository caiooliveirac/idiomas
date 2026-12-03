// Agenda inteligente do W02: prova-prazo, dias de plantão, easy days, teto diário e balanceamento de carga.
// Bases: Anki rslib/scheduler/states/load_balancer.rs e fuzz.rs (pesos e faixas), fsrs4anki-helper
// (easy_days, schedule_break), Etude (capToDeadline). Spec: docs/specs/W02-fsrs-agenda.md.
// Tudo em números de dia de estudo (dayNo do fsrs.ts). Funções puras e determinísticas.
import { dayOfDate } from '../fsrs'

export type DayMode = 'off' | 'light' | 'normal'
export interface Block { from: string; to: string; mode: 'off' | 'light'; note?: string }
export interface AgendaCfg {
  /** Intervalo máximo em dias. */
  maxIvl: number
  /** Teto diário de revisões somando idiomas (0 = sem teto). */
  cap: number
  /** Peso por dia da semana (0 = domingo): 1 normal, 0.5 leve, 0 folga. */
  easy: number[]
  /** Plantões, viagens: datas bloqueadas (off) ou de carga reduzida (light). */
  blocked: Block[]
}
export const defaultAgenda = (): AgendaCfg => ({ maxIvl: 36500, cap: 0, easy: [1, 1, 1, 1, 1, 1, 1], blocked: [] })
export const agendaOf = (x?: Partial<AgendaCfg> | null): AgendaCfg => {
  const d = defaultAgenda()
  return { ...d, ...(x || {}), easy: Array.isArray(x?.easy) && x!.easy.length === 7 ? x!.easy : d.easy, blocked: Array.isArray(x?.blocked) ? x!.blocked : [] }
}

/** Dia da semana (0 = domingo) de um número de dia (1970-01-01 foi quinta). */
export const weekday = (day: number) => (((day + 4) % 7) + 7) % 7

/** Modo do dia: bloqueio explícito vence; senão easy day 0 vira leve-mínimo (como o Anki, não proíbe). */
export function dayMode(cfg: AgendaCfg, day: number): DayMode {
  let m: DayMode = 'normal'
  for (const b of cfg.blocked) {
    const a = dayOfDate(b.from), z = dayOfDate(b.to || b.from)
    if (a == null || z == null || day < a || day > z) continue
    if (b.mode === 'off') return 'off'
    m = 'light'
  }
  return m
}
/** Fator de carga do dia (Anki EasyDay): 1 normal, 0.5 leve, ~0 folga. */
function easyLoad(cfg: AgendaCfg, day: number) {
  const mode = dayMode(cfg, day)
  if (mode === 'light') return 0.5
  const e = cfg.easy[weekday(day)] ?? 1
  return e >= 1 ? 1 : e <= 0 ? 0 : 0.5
}

/** Faixa de fuzz do Anki (fuzz.rs): ±(1 + 15 % de 2,5–7 d + 10 % de 7–20 d + 5 % acima de 20 d). */
export function fuzzRange(ivl: number, maxIvl = 36500): [number, number] {
  if (ivl < 2.5) { const i = Math.min(Math.max(1, Math.round(ivl)), maxIvl); return [i, i] }
  let delta = 1
  for (const [s, e, f] of [[2.5, 7, 0.15], [7, 20, 0.1], [20, Infinity, 0.05]]) delta += f * Math.max(Math.min(ivl, e) - s, 0)
  const i = Math.min(ivl, maxIvl)
  const lo = Math.max(2, Math.round(i - delta)), hi = Math.min(Math.round(i + delta), maxIvl)
  return [Math.min(lo, hi), hi]
}

// RNG determinístico (FNV-1a + Mulberry32, como o fuzz do ts-fsrs 6): a prévia do botão é igual ao resultado.
export function rng(seed: string) {
  let h = 0x811c9dc5
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 0x01000193) }
  let a = h >>> 0
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}

export const MAX_BALANCE_IVL = 90
export interface PlanArgs {
  /** Intervalo ideal do modelo, em dias. */
  ivl: number
  /** Dia de estudo de hoje. */
  today: number
  /** Semente estável (id do card + reps). */
  seed: string
  /** Revisões já marcadas para um dia (todos os idiomas). */
  load: (day: number) => number
  cfg: AgendaCfg
  /** Dia da prova deste idioma, se houver. */
  exam?: number | null
}
export interface PlanResult { day: number; why: string[] }

/** Faixa permitida pela prova: nada vence depois de prova−1; se o intervalo passaria dela, a revisão final cai na semana anterior. */
export function examWindow(lo: number, hi: number, today: number, exam?: number | null): [number, number, string | null] {
  if (exam == null || exam <= today) return [lo, hi, null]
  const last = Math.max(1, exam - 1 - today)          // prova amanhã: vence no próprio dia (não há antes)
  if (lo > last) { const a = Math.max(1, exam - 7 - today); return [Math.min(a, last), last, 'revisão final na semana da prova'] }
  if (hi > last) return [lo, last, 'cortado para antes da prova']
  return [lo, hi, null]
}

/** Escolhe o dia de vencimento de uma revisão. */
export function planDay(a: PlanArgs): PlanResult {
  const why: string[] = []
  const ivl = Math.max(1, Math.min(a.ivl, a.cfg.maxIvl || 36500))
  let [lo, hi] = fuzzRange(ivl, a.cfg.maxIvl || 36500)
  const ex = examWindow(lo, hi, a.today, a.exam); lo = ex[0]; hi = ex[1]; if (ex[2]) why.push(ex[2])
  let cands: number[] = []
  for (let i = lo; i <= hi; i++) if (dayMode(a.cfg, a.today + i) !== 'off') cands.push(i)
  if (!cands.length) {
    // faixa toda bloqueada: antecipa para o último dia livre antes (revisão antecipada perde pouco), senão adia
    for (let i = lo - 1; i >= 1; i--) if (dayMode(a.cfg, a.today + i) !== 'off') { cands = [i]; why.push('antecipado por plantão'); break }
    if (!cands.length) for (let i = hi + 1; i <= hi + 60; i++) if (dayMode(a.cfg, a.today + i) !== 'off') { cands = [i]; why.push('adiado por plantão'); break }
    if (!cands.length) cands = [lo]
  } else if (cands.length < hi - lo + 1) why.push('evitou plantão')
  const r = rng(a.seed)
  if (cands.length === 1) return { day: a.today + cands[0], why }
  if (hi > MAX_BALANCE_IVL) return { day: a.today + cands[Math.floor(r() * cands.length)], why }
  // pesos do Anki: dia vazio 1; senão (1/carga)^2.15 · (1/intervalo)^3
  const loads = cands.map(i => a.load(a.today + i))
  const base = cands.map((i, k) => (loads[k] === 0 ? 1 : Math.pow(1 / loads[k], 2.15) * Math.pow(1 / i, 3)))
  // easy days (Anki calculate_easy_days_modifiers): dia leve só recebe se estiver abaixo da sua cota
  const pct = cands.map(i => easyLoad(a.cfg, a.today + i))
  const total = loads.reduce((x, y) => x + y, 0), totalPct = pct.reduce((x, y) => x + Math.max(y, 1e-4), 0)
  const easyMod = pct.map((p, k) => {
    if (p >= 1) return 1
    if (p <= 0) return 1e-4
    const others = total - loads[k], othersPct = totalPct - p
    return loads[k] / p > (othersPct > 0 ? others / othersPct : 0) ? 1e-4 : 1
  })
  const capMod = loads.map(l => (a.cfg.cap > 0 && l >= a.cfg.cap ? 1e-4 : 1))
  const wts = base.map((b, k) => b * easyMod[k] * capMod[k])
  const sum = wts.reduce((x, y) => x + y, 0)
  let x = r() * sum, k = 0
  for (; k < wts.length - 1; k++) { x -= wts[k]; if (x <= 0) break }
  return { day: a.today + cands[k], why }
}

/** Cards novos permitidos hoje: zero em dia bloqueado, metade em dia leve, zero se a carga prevista já passou do teto. */
/**
 * Novos liberados hoje. `quota` é a cota diária inteira e `done` os novos já introduzidos hoje: a metade do dia
 * leve vale sobre a cota, não sobre o que sobrou (revisão do Codex no #27: com cota 10 e 5 feitos, sobram 0).
 */
export function newAllowance(quota: number, today: number, loadToday: number, cfg: AgendaCfg, done = 0) {
  const m = dayMode(cfg, today)
  if (m === 'off') return 0
  const e = cfg.easy[weekday(today)] ?? 1
  if (e <= 0 && m !== 'light') return 0
  const cap = m === 'light' || e < 1 ? Math.ceil(quota / 2) : quota
  if (cfg.cap > 0 && loadToday >= cfg.cap) return 0
  return Math.max(0, cap - done)
}

export interface Move { id: string; from: number; to: number; why: string }
/**
 * Replaneja revisões já marcadas quando a agenda ou a prova mudam: tira de dias bloqueados (antecipando para o
 * dia livre menos carregado antes; se não der, adia) e puxa para a semana da prova o que venceria depois dela.
 * Só mexe em dias futuros (> hoje) e no máximo `horizon` dias à frente para plantões.
 */
export function reconcile(cards: { id: string; due: number; last: number | null }[], cfg: AgendaCfg, today: number, exam: number | null | undefined, loadIn: Map<number, number>, horizon = 120): Move[] {
  const load = new Map(loadIn), moves: Move[] = []
  const get = (d: number) => load.get(d) || 0
  const bump = (d: number, k: number) => load.set(d, get(d) + k)
  const sorted = [...cards].sort((x, y) => x.due - y.due)
  for (const c of sorted) {
    if (c.due <= today) continue
    const lastDay = c.last ?? today
    let to: number | null = null, why = ''
    if (exam != null && exam > today && c.due > exam - 1) {
      const [lo, hi] = examWindow(c.due - today, c.due - today, today, exam)
      to = bestDay(today + lo, today + hi); why = 'semana da prova'
    } else if (c.due - today <= horizon && dayMode(cfg, c.due) === 'off') {
      // antecipa só o necessário: o dia livre mais próximo antes do bloqueio, com folga de ~15 % do intervalo para balancear
      const floor = Math.max(today + 1, lastDay + 1)
      let near = c.due - 1
      while (near >= floor && dayMode(cfg, near) === 'off') near--
      to = near >= floor ? bestDay(Math.max(floor, near - Math.max(2, Math.ceil(0.15 * (c.due - lastDay)))), near, true) : null
      why = 'antecipado por plantão'
      if (to == null) {
        // adia espalhando (como o schedule_break do helper): primeiro dia livre + folga de ~15 % do intervalo, o menos carregado
        let free = c.due + 1
        while (free <= c.due + 60 && dayMode(cfg, free) === 'off') free++
        to = free <= c.due + 60 ? bestDay(free, free + Math.max(2, Math.ceil(0.15 * (c.due - lastDay)))) ?? free : null
        why = 'adiado por plantão'
      }
    }
    if (to != null && to !== c.due) { bump(c.due, -1); bump(to, 1); moves.push({ id: c.id, from: c.due, to, why }) }
  }
  return moves
  /** Dia livre menos carregado na faixa; com `late`, desempata pelo mais tarde (antecipar o mínimo). */
  function bestDay(a: number, z: number, late = false): number | null {
    let best: number | null = null, bl = Infinity
    for (let d = late ? z : a; late ? d >= a : d <= z; late ? d-- : d++) {
      if (dayMode(cfg, d) === 'off') continue
      const l = get(d) / Math.max(easyLoad(cfg, d), 0.25) + (cfg.cap > 0 && get(d) >= cfg.cap ? 1e6 : 0)
      if (l < bl) { bl = l; best = d }
    }
    return best
  }
}

/** Carga por dia de estudo a partir dos vencimentos (todos os idiomas). */
export function loadMap(dueDays: number[]) {
  const m = new Map<number, number>()
  for (const d of dueDays) m.set(d, (m.get(d) || 0) + 1)
  return m
}
