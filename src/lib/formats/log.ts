// Eventos do W05 pelo log único do W01 (D-04). Revisões nos Cards saem como kind 'review' no próprio rate(),
// com meta.format; minijogos e exercícios fora do agendador saem aqui como kind 'drill'.
import { logEvent, type Result } from '../events'
import { MODALITY, type Format } from './rotation'
import type { Verdict } from './answer'

export const verdictResult = (v: Verdict | 'done'): Result => (v === 'done' ? 'done' : v === 'ok' ? 'ok' : v === 'near' ? 'partial' : 'fail')

export function logDrill(format: Format, item: string | undefined, verdict: Verdict | 'done', lang: string, extra: { ms?: number; hints?: number; n?: number } = {}) {
  logEvent({ kind: 'drill', modality: MODALITY[format], result: verdictResult(verdict), item, src: 'w05', ...extra, meta: { format, ...(verdict === 'done' ? {} : { verdict }) } }, lang)
}
