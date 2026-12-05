import { iso, worldNow } from '../calendar'
import { ROTINAS, paradeiro } from '../routines'
import { RESIDENTES } from '../residentes'
import { efetivos } from '../skills'
import type { Contexto, Requisitos, Slots, Recursos } from './types'
import type { PilotLevel } from '../pilot'

// Datas civis: UTC para aritmética, sem somar 24h ao relógio local (horário de verão).
export const dataValida = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s
export const diasEntre = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000)
export function somarDias(dia: string, dias: number) {
  const t = new Date(dia + 'T00:00:00Z')
  t.setUTCDate(t.getUTCDate() + dias)
  return t.toISOString().slice(0, 10)
}

export function contextoEm(d: Date, recursos: Recursos, lingua: string, nivel: PilotLevel, extra: Partial<Contexto> = {}): Contexto {
  return {
    dia: iso(d), hora: d.getHours(), lingua, nivel, regiao: lingua === 'de' ? 'de-altstadt' : lingua,
    eventos: worldNow(d),
    paradeiros: Object.fromEntries([...ROTINAS, ...RESIDENTES.map(r => r.rotina)].map(r => [r.npc, paradeiro(r, d).lugar.id])),
    itens: recursos.inv.items, skills: efetivos(recursos.skills, recursos.inv.items),
    fatos: {}, encontros: [], diaJogado: recursos.bonds.dia, ...extra,
  }
}

export function satisfaz(r: Requisitos | undefined, c: Contexto, s?: Slots): boolean {
  if (!r) return true
  if (r.lugares && !r.lugares.includes(c.lugar || '')) return false
  if (r.horas) {
    const { de, ate } = r.horas
    if (!(de < ate ? c.hora >= de && c.hora < ate : c.hora >= de || c.hora < ate)) return false
  }
  if (r.eventos?.some(e => !c.eventos.includes(e))) return false
  if (r.presencas?.some(p => c.paradeiros[p.npc] !== p.lugar)) return false
  if (r.pessoaNoLugar && (!s || c.paradeiros[s.pessoa.id] !== s.lugar.id)) return false
  if (Object.entries(r.itens || {}).some(([id, n]) => (c.itens[id] || 0) < n)) return false
  if (Object.entries(r.skills || {}).some(([id, n]) => (c.skills[id] || 0) < n)) return false
  if (r.fatos?.some(f => c.fatos[f.chave]?.valor !== f.valor)) return false
  if (r.encontros?.some(f => !c.encontros.includes(f))) return false
  return true
}
