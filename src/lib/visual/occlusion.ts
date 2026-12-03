// Image occlusion: estados das máscaras por modo e plano de cards ao criar/editar um conjunto.
import type { Mask, OcclMode, OcclSet } from './types'
import { assignGroups, bigEnough, groupsOf } from './geometry'

export type MaskState = 'target' | 'hidden' | 'shown' | 'revealed'
/**
 * Frente/verso do card do grupo `g`, nos dois modos do image-occlusion-enhanced:
 * - ao (Hide All, Guess One): todas cobertas; a do grupo vira alvo; no verso o alvo se revela e as outras seguem cobertas.
 * - oa (Hide One, Guess One): só o alvo coberto; as outras ficam visíveis (contorno leve) dos dois lados.
 */
export function maskStates(masks: Mask[], g: number, mode: OcclMode, back: boolean): MaskState[] {
  return masks.map(m => m.g === g ? (back ? 'revealed' : 'target') : mode === 'ao' ? 'hidden' : 'shown')
}
/** Resposta do card: os rótulos do grupo, na ordem das máscaras, sem repetir. */
export const groupAnswer = (masks: Mask[], g: number) => [...new Set(masks.filter(m => m.g === g).map(m => m.label.trim()).filter(Boolean))].join(' · ')

/** Limpa um conjunto antes de gravar: descarta riscos minúsculos, preenche grupos, corta rótulos. */
export function cleanSet(set: OcclSet): OcclSet {
  const masks = assignGroups(set.masks.filter(bigEnough).map(m => ({ ...m, label: m.label.trim().slice(0, 80) })), set.maxG ?? 0)
  return { ...set, masks, maxG: Math.max(set.maxG ?? 0, ...masks.map(m => m.g)), title: set.title.trim().slice(0, 80) || 'Imagem' }
}
export function validateSet(set: OcclSet): string[] {
  const e: string[] = []
  if (!set.img || !/^data:image\/(jpeg|png|webp|svg\+xml)/.test(set.img)) e.push('imagem inválida')
  if (set.img && set.img.length > 230_000) e.push('imagem grande demais para o banco (máx. ~220 KB)')
  if (!set.masks.length) e.push('nenhuma máscara')
  set.masks.forEach((m, i) => {
    if (!m.label.trim()) e.push(`máscara ${i + 1} sem resposta`)
    if (m.x < 0 || m.y < 0 || m.x + m.w > 1.0001 || m.y + m.h > 1.0001) e.push(`máscara ${i + 1} fora da imagem`)
  })
  return e
}

/**
 * Plano de cards ao salvar (mesma ideia do updateNotes do IOE): grupos que continuam mantêm o card
 * (e o histórico FSRS), grupos novos criam card, grupos que sumiram apagam o card.
 */
export function planCards(masks: Mask[], existing: { id: string; g: number }[]) {
  const gs = groupsOf(masks), have = new Map(existing.map(c => [c.g, c.id]))
  return {
    keep: gs.filter(g => have.has(g)).map(g => ({ g, id: have.get(g)! })),
    create: gs.filter(g => !have.has(g)),
    remove: existing.filter(c => !gs.includes(c.g)).map(c => c.id),
  }
}
