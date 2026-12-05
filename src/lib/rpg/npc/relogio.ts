// Relógio do jogo (RPG-03): hora do jogo = hora real do aparelho + avanço persistido em minutos.
// Puro e determinístico: a Date devolvida entra direto em ondeEsta/paradeiro/quemEstaEm (routines.ts)
// e nas funções de calendário (calendar.ts). Sem timers nem efeitos colaterais.
import { momento, type Momento } from '../calendar'
import type { AlvoHorario, RelogioEstado } from './types'

const MS_POR_MIN = 60_000
/** Teto de segurança para o avanço persistido (±365 dias), evita estouro de Date. */
export const MAX_AVANCO_MIN = 365 * 24 * 60

/** Horários canônicos usados por esperarAte('manha' | 'tarde' | 'noite'). */
export const HORARIOS_PERIODO: Readonly<Record<Momento, string>> = {
  manha: '09:00',
  tarde: '15:00',
  noite: '20:30',
}

export const relogioInicial = (): RelogioEstado => ({ avancoMin: 0 })

/** Saneia estado vindo do banco ou de fonte desconhecida. */
export function cleanRelogio(raw: unknown): RelogioEstado {
  const v = raw as Partial<RelogioEstado> | null | undefined
  if (!v || typeof v !== 'object' || typeof v.avancoMin !== 'number' || !Number.isFinite(v.avancoMin)) {
    return relogioInicial()
  }
  const n = Math.round(v.avancoMin)
  const clamped = Math.max(-MAX_AVANCO_MIN, Math.min(MAX_AVANCO_MIN, n))
  return { avancoMin: clamped === 0 ? 0 : clamped }
}

/** Calcula a Date do jogo a partir do estado do relógio e da hora real do aparelho. */
export function agoraDoJogo(estado: RelogioEstado, agoraReal: Date = new Date()): Date {
  const { avancoMin } = cleanRelogio(estado)
  return new Date(agoraReal.getTime() + avancoMin * MS_POR_MIN)
}

/**
 * Avança o relógio do jogo em `minutos` (valores <= 0 ou inválidos mantêm o estado atual).
 * Para voltar ao relógio do aparelho, use voltarAHoraReal().
 */
export function avancar(estado: RelogioEstado, minutos: number): RelogioEstado {
  const limpo = cleanRelogio(estado)
  if (!Number.isFinite(minutos) || minutos <= 0) return limpo
  const proximo = limpo.avancoMin + Math.round(minutos)
  return { avancoMin: Math.min(MAX_AVANCO_MIN, proximo) }
}

/** Interpreta 'manha' | 'tarde' | 'noite' | 'HH:MM' em [hora, minuto], ou null se inválido. */
export function parseHorario(alvo: AlvoHorario): [number, number] | null {
  if (typeof alvo !== 'string') return null
  const texto = alvo in HORARIOS_PERIODO ? HORARIOS_PERIODO[alvo as Momento] : alvo.trim()
  const m = /^(\d{1,2}):(\d{2})$/.exec(texto)
  if (!m) return null
  const hora = Number(m[1])
  const minuto = Number(m[2])
  if (hora < 0 || hora > 23 || minuto < 0 || minuto > 59) return null
  return [hora, minuto]
}

/**
 * Avança o relógio do jogo até a próxima ocorrência de 'manha' (09:00), 'tarde' (15:00),
 * 'noite' (20:30) ou 'HH:MM'. Se o horário já passou hoje (ou é exatamente agora),
 * avança até esse mesmo horário no dia seguinte.
 */
export function esperarAte(estado: RelogioEstado, agoraReal: Date, alvo: AlvoHorario): RelogioEstado {
  const parsed = parseHorario(alvo)
  if (!parsed) return cleanRelogio(estado)
  const atual = agoraDoJogo(estado, agoraReal)
  const [h, m] = parsed
  const destino = new Date(atual.getFullYear(), atual.getMonth(), atual.getDate(), h, m, 0, 0)
  if (destino.getTime() <= atual.getTime()) {
    destino.setDate(destino.getDate() + 1)
  }
  const deltaMin = Math.ceil((destino.getTime() - atual.getTime()) / MS_POR_MIN)
  return avancar(estado, deltaMin)
}

/** Reseta o avanço para 0, alinhando a hora do jogo à hora real do aparelho. */
export function voltarAHoraReal(): RelogioEstado {
  return relogioInicial()
}

/** Formata uma Date como 'HH:MM'. */
export function formatarHora(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

/** Devolve o período do dia ('manha' | 'tarde' | 'noite') usando a mesma regra de calendar.ts. */
export const periodoDoDia = (d: Date): Momento => momento(d)

/** Rótulo curto em português para mostrar o deslocamento atual na UI. */
export function descreverAvanco(avancoMin: number): string {
  const n = Math.round(Number.isFinite(avancoMin) ? avancoMin : 0)
  if (n === 0) return 'hora real'
  const sinal = n > 0 ? '+' : '-'
  const abs = Math.abs(n)
  const dias = Math.floor(abs / 1440)
  const horas = Math.floor((abs % 1440) / 60)
  const mins = abs % 60
  const partes: string[] = []
  if (dias > 0) partes.push(`${dias}d`)
  if (horas > 0) partes.push(`${horas}h`)
  if (mins > 0) partes.push(horas > 0 && dias === 0 ? String(mins).padStart(2, '0') : `${mins}min`)
  if (dias === 0 && horas > 0 && mins > 0) return `${sinal}${horas}h${String(mins).padStart(2, '0')}`
  return `${sinal}${partes.join(' ')}`
}
