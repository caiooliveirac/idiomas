// A nota de um card, igual para a aba Cards, o duelo no mundo 3D (W23) e os pedidos dos NPCs: diário do dia, FSRS, evento de
// revisão (W01) e registro do formato (W05). Ninguém mais grava revisão por fora daqui.
import { L, day, saveDay, saveCard, bump } from '../state'
import { schedule, isNew, type Grade, type Card } from '../lib/fsrs'
import { schedOpts } from '../lib/schedule/live'
import { logEvent, reviewEvent, type LearningEvent } from '../lib/events'
import { recordFx, MODALITY, type Format } from '../lib/formats/rotation'
import type { DrillResult } from './DrillCard'

export interface RateIn {
  code: string; card: Card; grade: Grade; format: Format; res: DrillResult | null
  /** O aluno virou o card antes de dar a nota (frente e verso). */
  flipped: boolean
  /** Quando o card apareceu na tela (ms), para o review_duration do FSRS. */
  shownAt: number
  /** Onde a revisão aconteceu, só para análise ('mundo' no duelo do 3D). */
  where?: string
  /** Contexto de uma revisão situada; incorporado ao MESMO evento W01, nunca um segundo review. */
  evidence?: LearningEvent['meta']
  /** Revisões com chave estável (ex.: encontro NPC card:vencimento). */
  eventId?: string
  /** Modalidade observada, quando o formato não descreve sozinho a interação (ex.: ditado do termo). */
  modality?: LearningEvent['modality']
}

export function rateCard(x: RateIn) {
  const { code, card: c, grade: g, format: fmt, res } = x
  const d = L(code)
  const dd = day(code); if (isNew(c)) dd.newCards++; dd.reviews++; if (g === 1) dd.again++; saveDay(code)
  const t = Date.now(), o = schedOpts(code), before = { ...c }, after = schedule(c, g, t, o)
  const ok = fmt === 'flip' ? g >= 3 : res?.verdict === 'ok'
  const fm = fmt === 'flip' ? {} : { format: fmt, verdict: res?.verdict || 'none', tries: res?.tries || 0 }
  const event = logEvent(reviewEvent(before, after, g, t, o.ret ?? d.prof.retention, { ms: Math.min(12e5, t - x.shownAt), id: x.eventId, modality: x.modality || MODALITY[fmt], ...(res?.hints ? { hints: res.hints } : {}), meta: { ...x.evidence, flipped: x.flipped, model: 6, ...fm, ...(x.where ? { where: x.where } : {}) } }), code)
  after.fx = recordFx(c.fx, fmt, ok, t)
  Object.assign(c, after); saveCard(c, code); bump()
  return { ok, before, after: c, event }
}
