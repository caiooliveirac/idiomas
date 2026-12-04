// Coleções e fabricação (RPG-16/17/19 do backlog): conjuntos com peças, pistas das faltantes
// e montagem atômica que consome as peças e entrega uma recompensa concreta (objeto exposto em casa,
// receita, rota nova). Sem sorteio: cada peça diz onde procurar.
import { applyOp, count, type Catalog, type Inventory, type OpResult } from './items'

export interface CollectionDef {
  id: string
  nome: string
  pecas: { item: string; pista: string }[]
  // o que a montagem entrega: um item (ex.: o mapa inteiro) e o que ele destrava no mundo
  produto: string
  desbloqueia: string[]
}

export interface Progress {
  tem: string[]
  faltam: { item: string; pista: string }[]
  completa: boolean
}

export function progress(inv: Inventory, col: CollectionDef): Progress {
  // depois de montada, as peças viraram o produto: a coleção continua completa
  if (count(inv, col.produto) > 0) return { tem: col.pecas.map(p => p.item), faltam: [], completa: true }
  const tem = col.pecas.filter(p => count(inv, p.item) > 0).map(p => p.item)
  const faltam = col.pecas.filter(p => count(inv, p.item) === 0)
  return { tem, faltam, completa: faltam.length === 0 }
}

// Montar é uma operação 'usar' com id fixo por coleção: repetir não monta duas vezes.
export function montar(inv: Inventory, col: CollectionDef, cat: Catalog): OpResult {
  const opId = `montar:${col.id}`
  if (inv.ops.includes(opId)) return { ok: true, inv, repetida: true }
  const p = progress(inv, col)
  if (!p.completa) return { ok: false, inv, motivo: `faltam ${p.faltam.length} peça(s): ${p.faltam.map(f => f.pista).join(' · ')}` }
  const remove: Record<string, number> = {}
  for (const x of col.pecas) remove[x.item] = (remove[x.item] || 0) + 1
  return applyOp(inv, { id: opId, kind: 'usar', remove, add: { [col.produto]: 1 } }, cat)
}
