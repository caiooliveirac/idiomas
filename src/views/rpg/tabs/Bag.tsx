// Aba Bolsa: inventário, carteira e coleção (frente "coleções, loot e economia").
import { Icon } from '../../world3d/hud/icons'
import type { Inventory } from '../../../lib/rpg/items'
import { progress } from '../../../lib/rpg/collections'
import { MAP_COLLECTION } from '../../../lib/rpg/pilot'
import { WORLD_CATALOG } from '../../../lib/rpg/stories'

import type { Provenance } from '../../../lib/rpg/provenance'

export function Bag({ inv, provenance }: { inv: Inventory; provenance: Provenance }) {
  const items = Object.entries(inv.items)
  const col = progress(inv, MAP_COLLECTION)
  return (
    <div className="grid gap-4">
      <section>
        <h3 className="display text-[17px] mb-2">Bolsa</h3>
        {items.length === 0 ? <p className="text-muted">Vazia. Explore e converse para encontrar coisas.</p> : (
          <ul className="grid gap-1.5">
            {items.map(([id, n]) => {
              const d = WORLD_CATALOG.get(id)
              const origin = provenance[id]
              return <li key={id} className="flex gap-2 items-baseline"><b>{id === 'euro' ? `€ ${n}` : n > 1 ? `${n}×` : '·'}</b><span>{d?.nome ?? id}{origin && <small className="block text-muted">{origin.lugar} · {origin.quando.split('-').reverse().join('/')}</small>}</span><span className="text-muted text-[13px]">{d?.glosa}{d?.protegido ? ' · item de missão' : ''}</span></li>
            })}
          </ul>
        )}
      </section>
      <section>
        <h3 className="display text-[17px] mb-2">Coleção: {MAP_COLLECTION.nome}</h3>
        <ul className="grid gap-1.5">
          {MAP_COLLECTION.pecas.map(p => {
            const tem = col.tem.includes(p.item)
            return <li key={p.item} className="flex gap-2 items-baseline"><Icon n={tem ? 'check' : 'lock'} size={16} /><span>{tem ? WORLD_CATALOG.get(p.item)?.glosa : `Falta · ${p.pista}`}</span></li>
          })}
        </ul>
        {col.completa && <p className="mt-2 text-[13.5px]">Coleção completa. O mapa montado está na bolsa.</p>}
      </section>
    </div>
  )
}
