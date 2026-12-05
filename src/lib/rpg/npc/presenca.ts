// Presença determinística dos moradores nos lugares (RPG-03, DC-20).
// Mesma entrada (lang, d) -> mesma saída, sempre. Reaproveita paradeiro() de routines.ts.
import { eventById, inWindow } from '../calendar'
import { LUGARES, paradeiro } from '../routines'
import { elenco, moradorPorId } from './elenco'
import type { Morador, PresencaNpc } from './types'

/** Calcula onde um morador específico está na data/hora `d`. Sempre devolve um lugar válido (DC-20). */
export function ondeEstaMorador(morador: Morador, d: Date): PresencaNpc {
  const p = paradeiro(morador.rotina, d)
  let naCidade = true
  if (morador.visitanteEvento) {
    const ev = eventById(morador.visitanteEvento)
    naCidade = !!ev && inWindow(ev, d)
  }
  if (!naCidade) return {
    npc: morador.id, morador, naCidade, lugar: LUGARES.casa,
    faz: `fora da cidade; volta no ${eventById(morador.visitanteEvento!)?.nome || 'próximo evento'}`,
    trabalhando: false,
  }
  return { ...p, morador, naCidade }
}

/** Onde está cada morador do elenco de `lang` (e opcionalmente `regiao`) na data/hora `d`. */
export function ondeEstao(lang: string, d: Date, regiao?: string): PresencaNpc[] {
  return elenco(lang, regiao).map(m => ondeEstaMorador(m, d))
}

/** Quais moradores estão no lugar `lugarId` na data/hora `d`. Padrão `lang = 'de'`. */
export function quemEstaNo(lugarId: string, d: Date, lang = 'de', regiao?: string): PresencaNpc[] {
  return ondeEstao(lang, d, regiao).filter(p => p.lugar.id === lugarId)
}

/** Agrupa todo o elenco de `lang` pelo id do lugar em que cada pessoa está na data/hora `d`. */
export function agruparPorLugar(lang: string, d: Date, regiao?: string): Record<string, PresencaNpc[]> {
  const out: Record<string, PresencaNpc[]> = {}
  for (const p of ondeEstao(lang, d, regiao)) {
    ;(out[p.lugar.id] ||= []).push(p)
  }
  return out
}

/**
 * Próxima entrada (nos próximos 8 dias) no lugar solicitado em bloco ativo. Considera
 * tanto o início quanto o fim de todos os blocos: um bloco prioritário (ex.: almoço
 * na praça) pode esconder outro até terminar, inclusive perto da meia-noite.
 */
export function proximaAparicao(
  moradorOuId: Morador | string,
  lugarId: string,
  d: Date,
  lang?: string,
): Date | null {
  const m = typeof moradorOuId === 'string' ? moradorPorId(moradorOuId, lang) : moradorOuId
  if (!m) return null
  const limites = new Set(['00:00', ...m.rotina.blocos.flatMap(b => [b.de, b.ate])])
  const horarios = [...limites].sort()
  const estaLa = (t: Date) => {
    const p = ondeEstaMorador(m, t)
    return p.naCidade && p.trabalhando && p.lugar.id === lugarId
  }
  for (let i = 0; i < 8; i++) {
    for (const horario of horarios) {
      const [h, min] = horario.split(':').map(Number)
      const t = new Date(d.getFullYear(), d.getMonth(), d.getDate() + i, h, min)
      if (t.getTime() < d.getTime()) continue
      if (estaLa(t) && !estaLa(new Date(t.getTime() - 1))) return t
    }
  }
  return null
}
