// Ações da ficha da Cidade. Nenhum XP/vínculo é alterado (D-84/RPG-23).
import { ENCONTROS_DE } from '../../../data/rpg/npcs/de-encontros'
import { applyOp, count, type Catalog, type Inventory } from '../items'
import { iso, type Momento } from '../calendar'
import { LUGARES } from '../routines'
import { elenco } from './elenco'
import { ondeEstaMorador, proximaAparicao } from './presenca'
import type { Morador, MemoriaMundo, PresencaNpc } from './types'
import { registrarPresente } from './memoria'

export const encontroDe = (npc: Morador) => npc.lingua === 'de' ? ENCONTROS_DE[npc.id] : undefined

export const PERIODO_PT: Record<Momento, string> = { manha: 'manhã', tarde: 'tarde', noite: 'noite' }

export function presencaDe(npc: Morador, d: Date) {
  const p = ondeEstaMorador(npc, d)
  const acessivel = p.naCidade && (p.trabalhando || p.lugar.id !== 'casa')
  const proximas = acessivel ? [] : [...new Set(npc.rotina.blocos.map(b => b.lugar))]
    .map(lugar => proximaAparicao(npc, lugar, d))
    .filter((t): t is Date => !!t)
    .sort((a, b) => a.getTime() - b.getTime())
  return { ...p, acessivel, proximaAcessivel: acessivel ? null : proximas[0] ?? null }
}
export type PresencaMorador = ReturnType<typeof presencaDe>

export function agendaDoDia(npc: Morador, d: Date) {
  // Projeta blocos reais para o dia (incluindo a madrugada de um bloco do dia anterior).
  // Usa os limites dos blocos para combinar precedência/evento exatamente como a presença; não inventa
  // horários de trabalho numa amostra de 3 períodos nem omite blocos curtos.
  const slots: { de: string; ate: string; p: PresencaNpc }[] = []
  const hora = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}h${String(m % 60).padStart(2, '0')}`
  const boundaries = new Set([0, 1440])
  for (const b of npc.rotina.blocos) for (const h of [b.de, b.ate]) {
    const [hh, mm] = h.split(':').map(Number)
    boundaries.add(hh * 60 + mm)
  }
  const minutes = [...boundaries].sort((a, b) => a - b)
  for (let i = 0; i < minutes.length - 1; i++) {
    const m = minutes[i]
    const p = ondeEstaMorador(npc, new Date(d.getFullYear(), d.getMonth(), d.getDate(), Math.floor(m / 60), m % 60))
    const prev = slots.at(-1)
    if (prev && prev.p.lugar.id === p.lugar.id && prev.p.faz === p.faz && prev.p.trabalhando === p.trabalhando)
      prev.ate = hora(minutes[i + 1])
    else slots.push({ de: hora(m), ate: hora(minutes[i + 1]), p })
  }
  return slots
}

const ORDEM = ['muensterplatz', 'cafe', 'weinstube', 'antiquariat', 'werkstatt', 'gerberau', 'stadtgarten', 'archiv', 'tierarzt', 'dreisam', 'schlossberg', 'rathausplatz', 'seepark', 'schule', 'casa']
export function agruparCidade(lang: string, d: Date) {
  const grupos = new Map<string, PresencaMorador[]>()
  for (const npc of elenco(lang)) {
    const p = presencaDe(npc, d)
    const g = grupos.get(p.lugar.id) || []
    g.push(p)
    grupos.set(p.lugar.id, g)
  }
  const rank = (id: string) => { const i = ORDEM.indexOf(id); return i < 0 ? ORDEM.length : i }
  return [...grupos.entries()].sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b)).map(([id, pessoas]) => {
    pessoas.sort((a, b) => Number(b.acessivel) - Number(a.acessivel) || a.morador.nome.localeCompare(b.morador.nome, 'pt'))
    return { lugar: LUGARES[id], pessoas }
  })
}

export function itensPresenteaveis(inv: Inventory, cat: Catalog) {
  return [...cat.values()].filter(def => def.id !== 'euro' && !def.protegido && count(inv, def.id) >= 1)
    .map(def => ({ def, qty: count(inv, def.id) }))
    .sort((a, b) => a.def.glosa.localeCompare(b.def.glosa, 'pt'))
}

/** O ID estável da operação é persistido antes de remover; a repetição NÃO gera outra lembrança. */
export interface EntregaNpc { npcId: string; itemId: string; opId: string; dia: string }
export const idEntrega = (inv: Inventory, npcId: string, itemId: string) => `npc-gift:${npcId}:${itemId}:${inv.ops.length}`
export function prepararPresente(inv: Inventory, npc: Morador, itemId: string, d: Date): EntregaNpc {
  return { npcId: npc.id, itemId, opId: idEntrega(inv, npc.id, itemId), dia: iso(d) }
}
export function aplicarPresente(memoria: MemoriaMundo, inv: Inventory, cat: Catalog, npc: Morador, entrega: EntregaNpc) {
  const def = cat.get(entrega.itemId)
  if (entrega.npcId !== npc.id || !def || def.protegido || def.id === 'euro')
    return { ok: false as const, motivo: 'Este item não pode ser dado.' }
  const op = applyOp(inv, { id: entrega.opId, kind: 'trocar', remove: { [def.id]: 1 } }, cat)
  if (op.ok === false) return { ok: false as const, motivo: op.motivo }
  // Memória no estado ANTES do presente (journal); se o op já foi aplicado, falta só a memória.
  const next = registrarPresente(memoria, npc.id, { item: def.id, rotulo: `${def.glosa} (${def.nome})` }, entrega.dia, npc)
  return { ok: true as const, inv: op.inv, memoria: next }
}
