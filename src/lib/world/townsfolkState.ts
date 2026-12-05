// Adaptação de apresentação (não outro relógio nem outro save).
import { moradorPorId, saudacao, memoriaDe, registrarConversa, formatarHora, periodoDoDia, type MemoriaMundo } from '../rpg/npc'
import type { PresentTownsfolk } from './presence'
import type { Momento } from '../rpg/calendar'

export type FaixaHorario = Momento
export const FAIXAS_HORARIO = { manha: { label: 'Manhã' }, tarde: { label: 'Tarde' }, noite: { label: 'Noite' } } as const
export const formatarHoraJogo = (d: Date) => formatarHora(d).replace(':', 'h')
export const faixaDaHora = periodoDoDia

export function faseDaHoraDecimal(hour: number): 'manha' | 'tarde' | 'entardecer' | 'noite' {
  const h = ((hour % 24) + 24) % 24
  if (h >= 6 && h < 12) return 'manha'
  if (h >= 12 && h < 17) return 'tarde'
  if (h >= 17 && h < 19.5) return 'entardecer'
  return 'noite'
}
export const faseDoDia = (d: Date) => faseDaHoraDecimal(d.getHours() + d.getMinutes() / 60)
export const rotuloFasePt = (d: Date) => ({
  manha: 'Manhã', tarde: 'Tarde', entardecer: 'Entardecer', noite: 'Noite',
})[faseDoDia(d)]

export interface TownsfolkGreeting {
  de: string
  pt: string
  memoriaPt?: string
  jaConversou: boolean
}

export function saudacaoMorador(person: PresentTownsfolk, date: Date, memory: MemoriaMundo, lang: string): TownsfolkGreeting | null {
  const npc = moradorPorId(person.id, lang)
  if (!npc) return null
  const mem = memoriaDe(memory, npc.id)
  const s = saudacao(npc, mem, date)
  return { ...s, jaConversou: s.motivo !== 'primeira-vez',
    memoriaPt: s.motivo !== 'primeira-vez' ? 'Lembra de você.' : undefined }
}

export function registrarConversaMorador(memory: MemoriaMundo, person: PresentTownsfolk, date: Date): MemoriaMundo {
  return registrarConversa(memory, person.id, `Encontro em ${person.placeName}`, date)
}
