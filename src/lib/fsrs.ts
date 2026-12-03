// FSRS-6 (Free Spaced Repetition Scheduler), porte fiel do modelo FSRS-6 do ts-fsrs (open-spaced-repetition).
// Paridade conferida em src/lib/schedule/fsrs.test.ts contra a fixture gerada pelo ts-fsrs (scripts/fsrs/fixture.mjs).
// Spec: docs/specs/W02-fsrs-agenda.md. A agenda (prova, plantão, carga) fica em src/lib/schedule/agenda.ts e entra pelo hook `plan`.
import type { MineCtx } from './mining/types'
export const MIN = 6e4, DAY = 864e5

/** Pesos padrão do FSRS-6 (ts-fsrs / fsrs-rs). */
export const FSRS6_W: readonly number[] = Object.freeze([0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001, 1.8722, 0.1666, 0.796, 1.4835, 0.0614, 0.2629, 1.6483, 0.6014, 1.8729, 0.5425, 0.0912, 0.0658, 0.1542])
/** Pesos FSRS-5 que o app usou até 2026-12-03. Em FSRS-6 equivalem a estes 19 + [0, 0.5]. */
export const FSRS5_W: readonly number[] = Object.freeze([0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192, 1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621, 0, 0.5])
export const S_MIN = 0.001, S_MAX = 36500
/** Limites dos 21 pesos (ts-fsrs FSRS6ParameterBounds, com relearning de 1 passo). */
export const W_BOUNDS: readonly [number, number][] = [
  [S_MIN, 100], [S_MIN, 100], [S_MIN, 100], [S_MIN, 100], [1, 10], [0.001, 4], [0.001, 4], [0.001, 0.75], [0, 4.5], [0, 0.8], [0.001, 3.5],
  [0.001, 5], [0.001, 0.25], [0.001, 0.9], [0, 4], [0, 1], [1, 6], [0, 2], [0, 2], [0.01, 0.8], [0.1, 0.8],
]
export const LEARN_STEPS = [1, 10], RELEARN_STEPS = [10]   // minutos, como o DefaultScheduler do ts-fsrs

import type { VisRef } from './visual/types'

export type Grade = 1 | 2 | 3 | 4
export type Phase = 'new' | 'learning' | 'review' | 'relearning'
/**
 * Memória/agendamento do card (adendo Meta, W02): o agendador só lê e escreve isto e ignora o conteúdo.
 * No db os dois continuam no mesmo documento `l-<lang>/cards/<id>` (D-15): separar é nos tipos e nas funções.
 */
export interface CardState {
  state?: Phase; due?: number; S?: number; D?: number; reps?: number; lapses?: number; last?: number
  /** Versão do modelo que produziu S/D (ausente = 5, cards anteriores ao W02). */
  v?: 5 | 6
  /** Passo atual de (re)aprendizagem. */
  step?: number
  /** Dias agendados na última revisão (0 = passo em minutos). */
  sched?: number
  /** Erros seguidos em revisão (Again vindo de review); zera com acerto em revisão. */
  lapseRun?: number
  /** Sanguessuga (leech): fora da fila até reativar. */
  suspended?: { at: number; why: string }
}
/** Conteúdo do card (o que se estuda). */
export interface CardContent {
  id: string; word: string; lemma: string; front: string; de?: string; pt?: string; why?: string; translit?: string
  domain?: string; source?: string; created: number
  /** W15: construção do grafo de pré-requisitos que o card treina (categoria do recast). */
  cat?: string
  /** W07: card visual (objeto numa cena ou grupo de oclusão numa imagem). */
  vis?: VisRef
  /** W04: contexto da frase minerada de mídia real (fonte, tempo, vizinhas, tradução, clipe) */
  ctx?: MineCtx
  /** W12: criado por agente; fica fora da fila até o Caio aprovar. */
  needsReview?: boolean
  /** W05: evidência por formato de exercício (n, acertos, último, sequência). Só informa a rotação; o agendador ignora. */
  fx?: import('./formats/rotation').Fx
}
export const STATE_KEYS = ['state', 'due', 'S', 'D', 'reps', 'lapses', 'last', 'v', 'step', 'sched', 'lapseRun', 'suspended'] as const
export const stateOf = (c: CardState): CardState => { const o: any = {}; for (const k of STATE_KEYS) if ((c as any)[k] !== undefined) o[k] = (c as any)[k]; return o }
export const LEECH_RUN = 3
export interface Card extends CardContent, CardState {}

const round8 = (x: number) => Math.round(x * 1e8) / 1e8
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))

export function clipW(w: readonly number[]): number[] {
  const m = migrateW(w)
  return m.map((x, i) => clamp(Number.isFinite(x) ? x : FSRS6_W[i], W_BOUNDS[i][0], W_BOUNDS[i][1]))
}
/** 19 pesos (FSRS-5) viram 21 sem mudar o comportamento; 21 passam direto. */
export function migrateW(w?: readonly number[] | null): number[] {
  if (!w || !w.length) return [...FSRS6_W]
  if (w.length === 21) return [...w]
  if (w.length === 19) return [...w, 0, 0.5]
  throw new Error('pesos FSRS inválidos: ' + w.length)
}

export interface Mem { S: number; D: number }
export interface Metrics { n: number; logLoss: number; rmseBins: number; auc: number | null }
/** Resultado do otimizador guardado no perfil do idioma (prof.fsrs) ou no global (global.fsrs). */
export interface FsrsFit { w: number[]; at: string; n: number; scope: 'lang' | 'global'; mode: 'default' | 's0' | 'full'; before?: Metrics; after?: Metrics }

/**
 * Valida pesos vindos de fora (agente via inbox, W12) antes de usar: null = ok, senão o motivo.
 * clipW só prende nos limites; aqui recusa o que indica erro de cópia ou de modelo (tamanho, NaN, vários fora
 * dos limites, S0 fora de ordem).
 */
export function checkW(w: unknown): string | null {
  if (!Array.isArray(w) || (w.length !== 19 && w.length !== 21)) return 'precisa de 19 ou 21 números'
  if (!w.every(x => typeof x === 'number' && Number.isFinite(x))) return 'há valores que não são números'
  const out = w.filter((x, i) => x < W_BOUNDS[i][0] - 1e-9 || x > W_BOUNDS[i][1] + 1e-9).length
  if (out > 2) return `${out} pesos fora dos limites do FSRS-6`
  if (!(w[0] <= w[1] && w[1] <= w[2] && w[2] <= w[3])) return 'estabilidade inicial fora de ordem (Errei ≤ Difícil ≤ Bom ≤ Fácil)'
  return null
}

/** Pesos efetivos: o ajuste mais recente do idioma (no app ou de um agente via inbox, W12), senão o global, senão o padrão. */
export function effectiveW(prof?: { fsrs?: FsrsFit; fsrsParams?: { w: number[]; date: number } } | null, global?: { fsrs?: FsrsFit } | null): number[] {
  const opts: { w: number[]; t: number }[] = []
  if (prof?.fsrs?.w) opts.push({ w: prof.fsrs.w, t: Date.parse(prof.fsrs.at) || 0 })
  if (prof?.fsrsParams?.w && !checkW(prof.fsrsParams.w)) opts.push({ w: prof.fsrsParams.w, t: +prof.fsrsParams.date || 0 })
  if (!opts.length && global?.fsrs?.w) opts.push({ w: global.fsrs.w, t: 0 })
  if (!opts.length) return [...FSRS6_W]
  try { return clipW(opts.sort((a, b) => b.t - a.t)[0].w) } catch { return [...FSRS6_W] }
}

/** Modelo FSRS-6 puro (sem datas): mesmas fórmulas e arredondamentos do ts-fsrs. */
export function model(wIn: readonly number[] = FSRS6_W) {
  const w = wIn.length === 21 ? wIn : migrateW(wIn)
  const decay = -w[20]
  const factor = round8(Math.exp(Math.log(0.9) / decay) - 1)
  const R = (t: number, s: number) => round8(Math.pow(1 + factor * t / s, decay))
  const ivl = (s: number, ret: number, max = S_MAX) => clamp(Math.round(s / factor * (Math.pow(ret, 1 / decay) - 1)), 1, max)
  const D0 = (g: number) => round8(w[4] - Math.exp((g - 1) * w[5]) + 1)
  const nextD = (d: number, g: number) => {
    const nd = d + round8((-w[6] * (g - 3)) * (10 - d) / 9)
    return clamp(round8(w[7] * D0(4) + (1 - w[7]) * nd), 1, 10)
  }
  const recallS = (d: number, s: number, r: number, g: number) => round8(clamp(
    s * (1 + Math.exp(w[8]) * (11 - d) * Math.pow(s, -w[9]) * (Math.exp((1 - r) * w[10]) - 1) * (g === 2 ? w[15] : 1) * (g === 4 ? w[16] : 1)), S_MIN, S_MAX))
  const forgetS = (d: number, s: number, r: number) => round8(clamp(w[11] * Math.pow(d, -w[12]) * (Math.pow(s + 1, w[13]) - 1) * Math.exp((1 - r) * w[14]), S_MIN, S_MAX))
  const shortS = (s: number, g: number) => {
    const sinc = Math.pow(s, -w[19]) * Math.exp(w[17] * (g - 3 + w[18]))
    return round8(clamp(s * (g >= 2 ? Math.max(sinc, 1) : sinc), S_MIN, S_MAX))
  }
  /** Um passo do modelo: t em dias inteiros desde a revisão anterior (0 = mesmo dia). */
  function step(m: Mem | null, t: number, g: Grade): Mem {
    if (!m || (!m.S && !m.D)) return { S: clamp(w[g - 1], S_MIN, S_MAX), D: clamp(D0(g), 1, 10) }
    const r = R(t, m.S)
    let S: number
    if (t === 0) S = shortS(m.S, g)
    else if (g === 1) S = clamp(round8(m.S / Math.exp(w[17] * w[18])), S_MIN, forgetS(m.D, m.S, r))
    else S = recallS(m.D, m.S, r, g)
    return { S, D: nextD(m.D, g) }
  }
  return { w, decay, factor, R, ivl, D0, nextD, step }
}
export type Model = ReturnType<typeof model>

const cache = new Map<string, Model>()
export function modelFor(w?: readonly number[] | null): Model {
  const k = w ? w.join(',') : ''
  let m = cache.get(k)
  if (!m) { m = model(w || FSRS6_W); if (cache.size > 20) cache.clear(); cache.set(k, m) }
  return m
}

// ---------- dias de calendário (virada às 4 h locais, como o Anki) ----------
export const ROLLOVER_H = 4
/** Número do dia local de estudo de um instante (dias desde 1970-01-01, com virada às 4 h locais). */
export function dayNo(ts: number) {
  const d = new Date(ts - ROLLOVER_H * 36e5)
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY)
}
/** Instante em que o dia de estudo `n` começa (4 h locais). */
export function dayStart(n: number) {
  const d = new Date(n * DAY)
  return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), ROLLOVER_H).getTime()
}
/** Dia de estudo de uma data 'aaaa-mm-dd' (ex.: examDate). */
export const dayOfDate = (s: string) => (/^\d{4}-\d{2}-\d{2}$/.test(s) ? Math.round(Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / DAY) : null)
export const elapsedDays = (last: number | undefined, now: number) => (last ? Math.max(0, dayNo(now) - dayNo(last)) : 0)

// ---------- agendador ----------
/** Decide o dia de vencimento de um intervalo em dias (agenda: prova, plantão, carga). Devolve o número do dia. */
export type Planner = (c: CardState & { id: string }, ivlDays: number, now: number, g: Grade) => number
export interface SchedOpts { ret?: number; w?: readonly number[] | null; maxIvl?: number; plan?: Planner | null; leech?: number }
const optsOf = (o?: number | SchedOpts): SchedOpts => (typeof o === 'number' ? { ret: o } : o || {})

export const isNew = (c: CardState) => !c.state || c.state === 'new'
const mem = (c: CardState): Mem | null => (c.S && c.D ? { S: c.S, D: c.D } : null)

/**
 * Scheduler puro (adendo Meta): próximo estado de memória para cada nota, sem olhar o conteúdo.
 * `id` só serve de semente para o planejador (balanceamento determinístico).
 */
export function nextStates(c: CardState, now: number, o?: number | SchedOpts, id = ''): Record<Grade, CardState> {
  const { ret = 0.9, w, maxIvl = S_MAX, plan, leech = LEECH_RUN } = optsOf(o)
  const M = modelFor(w)
  const t = isNew(c) ? 0 : elapsedDays(c.last, now)
  const base: CardState = { ...stateOf(c), reps: (c.reps || 0) + 1, last: now, v: 6 }
  const st = c.state || 'new'
  const out = {} as Record<Grade, CardState>
  const memNext = (g: Grade) => M.step(isNew(c) ? null : mem(c), t, g)
  const mins = (g: Grade, m: number, stepN: number, state: Phase): CardState => ({ ...base, ...memNext(g), state, step: stepN, sched: 0, due: now + Math.round(m * MIN) })
  // intervalos em dias para as notas que vão para revisão, mantidos monotônicos (ts-fsrs monotonic-interval)
  const reviewIvl: Partial<Record<Grade, number>> = {}
  const grades: Grade[] = [1, 2, 3, 4]
  for (const g of grades) {
    const goesReview = st === 'review' ? g > 1
      : st === 'new' || st === 'learning' ? (g === 4 || (g === 3 && (c.step || 0) + (st === 'new' ? 0 : 1) >= LEARN_STEPS.length))
      : g >= 3
    if (goesReview) reviewIvl[g] = M.ivl(memNext(g).S, ret, maxIvl)
  }
  let prev = 0
  for (const g of grades) if (reviewIvl[g] != null) { reviewIvl[g] = Math.min(Math.max(reviewIvl[g]!, prev ? prev + 1 : 0), maxIvl); prev = reviewIvl[g]! }
  let prevDay = 0
  for (const g of grades) {
    if (reviewIvl[g] != null) {
      const m = memNext(g), d = reviewIvl[g]!
      // o planejador sorteia cada nota com semente própria; a data final continua monotônica (Bom nunca antes de Difícil).
      // prevDay já respeitou prova e plantão, então subir até ele não fura nenhuma restrição.
      const day = Math.max(plan ? plan({ ...stateOf(c), ...m, id }, d, now, g) : dayNo(now) + d, prevDay)
      prevDay = day
      out[g] = { ...base, ...m, state: 'review', step: 0, sched: Math.max(1, day - dayNo(now)), due: dayStart(day), lapses: c.lapses || 0 }
      if (st === 'review') out[g].lapseRun = 0
      continue
    }
    if (st === 'review') {
      const run = (c.lapseRun || 0) + 1
      out[g] = { ...mins(g, RELEARN_STEPS[0], 0, 'relearning'), lapses: (c.lapses || 0) + 1, lapseRun: run }
      if (leech > 0 && run >= leech) out[g].suspended = { at: now, why: `${run} erros seguidos em revisão` }
      continue
    }
    const steps = st === 'relearning' ? RELEARN_STEPS : LEARN_STEPS
    const s = st === 'new' ? 0 : c.step || 0
    const state: Phase = st === 'relearning' ? 'relearning' : 'learning'
    if (g === 1) out[g] = mins(g, steps[0], 0, state)
    else if (g === 2) out[g] = mins(g, steps.length > 1 ? (steps[0] + steps[1]) / 2 : steps[0] * 1.5, s, state)
    else out[g] = mins(g, steps[Math.min(s + 1, steps.length - 1)], s + 1, state)
  }
  return out
}
/** Scheduler puro para uma nota: `nextState(state, rating, now, params)`. */
export const nextState = (c: CardState, g: Grade, now: number, o?: number | SchedOpts, id = '') => nextStates(c, now, o, id)[g]

/** Próximo card para cada nota (o que os botões mostram). */
export function preview(c: Card, now: number, o?: number | SchedOpts): Record<Grade, Card> {
  const n = nextStates(c, now, o, c.id)
  return { 1: { ...c, ...n[1] }, 2: { ...c, ...n[2] }, 3: { ...c, ...n[3] }, 4: { ...c, ...n[4] } }
}

/** Agenda o card com a nota dada. `o` pode ser só a retenção (assinatura antiga, usada pelo W01) ou opções. */
export function schedule(c: Card, g: Grade, now: number, o?: number | SchedOpts): Card {
  return { ...c, ...nextState(c, g, now, o, c.id) }
}

/** R atual do card (tempo fracionário, para exibir e ordenar). */
export function retrievability(c: Card, now: number, w?: readonly number[] | null) {
  if (isNew(c) || !c.S || !c.last) return null
  const M = modelFor(c.v === 6 ? w : FSRS5_W)
  return Math.pow(1 + M.factor * Math.max(0, now - c.last) / DAY / c.S, M.decay)
}

export const fmtInterval = (ms: number) => {
  const m = ms / MIN
  if (m < 60) return Math.max(1, Math.round(m)) + ' min'
  if (m < 1440) return Math.round(m / 60) + ' h'
  const d = Math.round(m / 1440)
  if (d < 31) return d + ' d'
  if (d < 365) return Math.round(d / 30) + ' m'
  return (d / 365).toFixed(1) + ' a'
}
/** Intervalo exibido nos botões: dias de calendário para revisões, minutos para passos. */
export const fmtNext = (c: Card, now: number) => (c.sched ? fmtInterval(c.sched * DAY) : fmtInterval((c.due || now) - now))

/**
 * Fila do dia: passos de aprendizagem vencidos primeiro, depois revisões vencidas das mais esquecidas
 * (menor R em relação à retenção-alvo; padrão do Anki), depois novos até o limite.
 */
export function dueQueue(cards: Card[], newLeft: number, now = Date.now(), w?: readonly number[] | null) {
  const due = cards.filter(c => !isNew(c) && !c.suspended && (c.due || 0) <= now)
  const learn = due.filter(c => c.state !== 'review').sort((a, b) => (a.due || 0) - (b.due || 0))
  const rev = due.filter(c => c.state === 'review').map(c => [c, retrievability(c, now, w) ?? 1] as const).sort((a, b) => a[1] - b[1]).map(x => x[0])
  const fresh = cards.filter(c => isNew(c) && !c.suspended).sort((a, b) => a.created - b.created).slice(0, Math.max(0, newLeft))
  return [...learn, ...rev, ...fresh]
}
