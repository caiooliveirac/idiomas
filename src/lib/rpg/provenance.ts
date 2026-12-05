// Procedência (direção §11): o inventário e a casa contam a história das aventuras. A primeira vez que o
// jogador recebe um objeto ou lembrança, fica registrado quando, onde, em que história, em que evento e
// com quem. Idempotente: receber de novo não reescreve a origem.
import type { Catalog, Inventory } from './items'

export interface Origin {
  quando: string // AAAA-MM-DD (data real)
  lugar: string
  regiao: string
  quest: string
  titulo: string
  evento?: string
  com?: string // id do NPC
}

export type Provenance = Readonly<Record<string, Origin>>

const GUARDA = new Set(['objeto', 'lembranca', 'documento'])

export function registrar(prov: Provenance, antes: Inventory, depois: Inventory, cat: Catalog, origem: Origin): Provenance {
  let out = prov
  for (const [id, n] of Object.entries(depois.items)) {
    if (n <= (antes.items[id] || 0) || out[id]) continue
    const d = cat.get(id)
    if (!d || !GUARDA.has(d.kind)) continue
    out = { ...out, [id]: origem }
  }
  return out
}

export function cleanProvenance(x: unknown): Provenance {
  if (!x || typeof x !== 'object') return {}
  const out: Record<string, Origin> = {}
  for (const [k, v] of Object.entries(x as Record<string, Origin>)) if (v && typeof v.quando === 'string' && typeof v.quest === 'string') out[k] = v
  return out
}
