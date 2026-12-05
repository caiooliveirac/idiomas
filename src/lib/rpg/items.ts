// Núcleo do RPG (RPG-16): catálogo de itens e inventário sem combate.
// Puro e determinístico: nada aqui grava, chama rede ou paga XP (D-84). As operações são atômicas
// (tudo ou nada) e idempotentes pelo id da operação, para que recarregar, repetir um clique ou
// reenviar depois de cair a rede não duplique item nem recompensa.

export type ItemKind = 'objeto' | 'fragmento' | 'documento' | 'receita' | 'materia' | 'lembranca'
// Raridade vem de descoberta ou cadeia de ações, nunca de sorteio (backlog, "Loot sem combate").
export type Rarity = 'comum' | 'incomum' | 'raro'

export interface ItemDef {
  id: string
  kind: ItemKind
  nome: string // na língua da região de origem; a glosa em português fica na UI até o A2
  glosa: string
  origem: string // id do lugar ou do NPC onde se obtém
  usos: string[] // ids de coleção, receita ou quest onde serve; vazio só para lembranças
  raridade: Rarity
  protegido?: boolean // item crítico de missão: não se vende nem se descarta
  unico?: boolean // no máximo 1 no inventário
}

export type Catalog = ReadonlyMap<string, ItemDef>

export function catalog(defs: readonly ItemDef[]): Catalog {
  const m = new Map<string, ItemDef>()
  for (const d of defs) {
    if (m.has(d.id)) throw new Error(`item duplicado no catálogo: ${d.id}`)
    m.set(d.id, d)
  }
  return m
}

export interface Inventory {
  items: Readonly<Record<string, number>>
  ops: readonly string[] // ids de operações já aplicadas (idempotência)
}

export const emptyInventory = (): Inventory => ({ items: {}, ops: [] })

// Por que o item mudou de mão. 'vender' e 'descartar' não podem tirar item protegido;
// 'usar' (receita, entrega de quest) pode.
export type OpKind = 'obter' | 'usar' | 'trocar' | 'comprar' | 'vender' | 'descartar' | 'recuperar'

export interface Op {
  id: string
  kind: OpKind
  add?: Record<string, number>
  remove?: Record<string, number>
}

export type OpResult = { ok: true; inv: Inventory; repetida: boolean } | { ok: false; inv: Inventory; motivo: string }

export function count(inv: Inventory, id: string): number {
  return inv.items[id] || 0
}

export function applyOp(inv: Inventory, op: Op, cat: Catalog): OpResult {
  if (inv.ops.includes(op.id)) return { ok: true, inv, repetida: true }
  const next: Record<string, number> = { ...inv.items }
  for (const [id, n] of Object.entries(op.remove || {})) {
    const def = cat.get(id)
    if (!def) return { ok: false, inv, motivo: `item desconhecido: ${id}` }
    if (def.protegido && (op.kind === 'vender' || op.kind === 'descartar'))
      return { ok: false, inv, motivo: `${def.glosa} é item de missão e não pode ser ${op.kind === 'vender' ? 'vendido' : 'descartado'}` }
    if (!(n > 0) || (next[id] || 0) < n) return { ok: false, inv, motivo: `falta ${def.glosa}` }
    next[id] -= n
    if (next[id] === 0) delete next[id]
  }
  for (const [id, n] of Object.entries(op.add || {})) {
    const def = cat.get(id)
    if (!def) return { ok: false, inv, motivo: `item desconhecido: ${id}` }
    if (!(n > 0)) return { ok: false, inv, motivo: `quantidade inválida de ${id}` }
    const total = (next[id] || 0) + n
    // item único já possuído: a operação vale (não duplica), o excedente some
    next[id] = def.unico ? 1 : total
  }
  return { ok: true, inv: { items: next, ops: [...inv.ops, op.id] }, repetida: false }
}
