// Ponte para o log único do W01 (D-04): cada evidência da missão vira um LearningEvent `roleplay_turn`.
// O id é o mesmo da evidência, então reenviar não duplica (o log do W01 é idempotente por id).
import type { EventInput, Result } from '../events'
import type { EvidenceEvent } from './types'

const RESULT: Record<string, Result> = { success: 'ok', partial: 'partial', fail: 'fail' }

export function toEventInput(e: EvidenceEvent, promptV?: number): EventInput {
  const result: Result = e.result === 'turn' ? 'done' : e.result === 'end' ? RESULT[e.detail || ''] || 'done' : 'ok'
  const meta: Record<string, string | number | boolean> = { w06: e.result }
  if (e.detail && e.result !== 'end') meta.quote = e.detail.slice(0, 160)
  if (promptV) meta.promptV = promptV
  return { id: e.id, t: e.t, lang: e.lang, kind: 'roleplay_turn', item: e.item, modality: e.modality, result, src: 'missoes', meta }
}
