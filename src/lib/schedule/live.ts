// Liga o FSRS-6 e a agenda ao estado do app (W02). Lógica pura fica em fsrs.ts e agenda.ts; aqui só a cola.
import { app, L, saveCard, saveGlobal, bump } from '../../state'
import { dayNo, dayStart, dayOfDate, effectiveW, type Card, type Grade, type SchedOpts } from '../fsrs'
import { agendaOf, planDay, reconcile, loadMap, type AgendaCfg } from './agenda'

export const weightsFor = (code: string): number[] => effectiveW(L(code)?.prof, app.global)
export const agenda = (): AgendaCfg => agendaOf(app.global.agenda)
export const examDay = (code: string) => { const s = L(code)?.prof.examDate; return s ? dayOfDate(s) : null }

/** Vencimentos de revisão por dia de estudo, somando todos os idiomas carregados (a carga é da pessoa). */
export function loadAll(except?: string) {
  const days: number[] = []
  for (const d of Object.values(app.data)) for (const c of d.cards) if (c.state === 'review' && c.due && c.id !== except) days.push(dayNo(c.due))
  return loadMap(days)
}

/** Opções de agendamento do idioma: retenção, pesos, intervalo máximo e o planejador de dias. */
export function schedOpts(code: string): SchedOpts {
  const cfg = agenda(), exam = examDay(code), w = weightsFor(code)
  let load: Map<number, number> | null = null
  return {
    ret: L(code).prof.retention || 0.9, w, maxIvl: cfg.maxIvl,
    plan: (c: Card, ivl: number, now: number, g: Grade) => {
      load ||= loadAll(c.id)
      return planDay({ ivl, today: dayNo(now), seed: `${c.id}:${(c.reps || 0) + 1}:${g}`, load: d => load!.get(d) || 0, cfg, exam }).day
    },
  }
}

/** Revisões previstas para hoje somando idiomas (vencidas + feitas hoje). */
export function loadToday() {
  const now = Date.now(); let n = 0
  for (const d of Object.values(app.data)) {
    n += d.cards.filter(c => c.state === 'review' && (c.due || 0) <= now).length
    const k = Object.keys(d.days).sort().at(-1); if (k) n += d.days[k]?.reviews || 0
  }
  return n
}

/** Replaneja os cards já agendados (todos os idiomas) para fora de plantões e para antes das provas. Devolve quantos mudaram. */
export function applyAgenda(): number {
  const cfg = agenda(), today = dayNo(Date.now())
  let load = loadAll(), moved = 0
  for (const [code, d] of Object.entries(app.data)) {
    const rev = d.cards.filter(c => c.state === 'review' && c.due)
    const moves = reconcile(rev.map(c => ({ id: c.id, due: dayNo(c.due!), last: c.last ? dayNo(c.last) : null })), cfg, today, examDay(code), load)
    const byId = new Map(rev.map(c => [c.id, c]))
    for (const m of moves) {
      const c = byId.get(m.id)!; c.due = dayStart(m.to); if (c.last) c.sched = m.to - dayNo(c.last); saveCard(c, code); moved++
    }
    if (moves.length) load = loadAll()
  }
  if (moved) bump()
  return moved
}

/** Grava a agenda global e replaneja. */
export function setAgenda(next: AgendaCfg) {
  ;app.global.agenda = next; saveGlobal()
  const n = applyAgenda(); bump(); return n
}
