// Presença determinística dos moradores nos lugares (RPG-03, DC-20).
// Mesma entrada (lang, d) -> mesma saída, sempre. Reaproveita paradeiro() de routines.ts.
import { eventById, inWindow } from '../calendar'
import { paradeiro } from '../routines'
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
 * Próxima vez (nos próximos 8 dias) em que o morador estará em `lugarId` em bloco ativo.
 * Funciona para todo o elenco (âncoras, residentes e novos moradores).
 */
export function proximaAparicao(
  moradorOuId: Morador | string,
  lugarId: string,
  d: Date,
  lang?: string,
): Date | null {
  const m = typeof moradorOuId === 'string' ? moradorPorId(moradorOuId, lang) : moradorOuId
  if (!m) return null
  const r = m.rotina
  const base = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  for (let i = 0; i < 8; i++) {
    const dia = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i)
    const cands = r.blocos
      .filter(b => b.lugar === lugarId && b.dias.includes(dia.getDay()))
      .map(b => b.de)
      .sort()
    for (const de of cands) {
      const [h, min] = de.split(':').map(Number)
      const t = new Date(dia.getFullYear(), dia.getMonth(), dia.getDate(), h, min)
      if (t.getTime() >= d.getTime() && paradeiro(r, t).lugar.id === lugarId) return t
    }
  }
  return null
}
