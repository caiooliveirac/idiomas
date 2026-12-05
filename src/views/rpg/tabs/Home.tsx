// Aba Casa (frentes "casa, imóveis e patrimônio" e "skills e classes").
import type { Inventory } from '../../../lib/rpg/items'
import { eventById } from '../../../lib/rpg/calendar'
import type { Provenance } from '../../../lib/rpg/provenance'
import type { SkillLog } from '../../../lib/rpg/skills'
import { SkillsPanel } from './Skills'
import { WORLD_CATALOG, WORLD_NPCS } from '../../../lib/rpg/stories'

// Casa (direção §11): a estante conta a história das aventuras, com a procedência de cada objeto; e as
// skills mostram o que cada uma já abre e quanto falta.
export function Home({ inv, prov, skills }: { inv: Inventory; prov: Provenance; skills: SkillLog }) {
  const guardados = Object.keys(inv.items).filter(id => ['objeto', 'lembranca'].includes(WORLD_CATALOG.get(id)?.kind || '') && prov[id])
  const fmt = (d: string) => d.split('-').reverse().join('/')
  return (
    <div className="grid gap-4">
      <section>
        <h3 className="display text-[17px] mb-2">Estante</h3>
        {guardados.length === 0 ? <p className="text-muted">Vazia por enquanto. Objetos e lembranças das suas aventuras aparecem aqui, com a história de cada um.</p> : (
          <ul className="grid gap-2">
            {guardados.map(id => {
              const d = WORLD_CATALOG.get(id)!
              const o = prov[id]
              return <li key={id} className="card p-3">
                <p className="text-[15px]"><b lang="de">{d.nome}</b> <span className="text-muted text-[13px]">· {d.raridade}</span></p>
                <p className="text-[13.5px]">{d.glosa}</p>
                <p className="text-[12.5px] text-muted mt-1">{fmt(o.quando)} · {o.lugar} · {o.titulo}{o.evento ? ` · ${eventById(o.evento)?.de || o.evento}` : ''}{o.com ? ` · com ${WORLD_NPCS[o.com]?.nome || o.com}` : ''}</p>
              </li>
            })}
          </ul>
        )}
      </section>
      <SkillsPanel skills={skills} />
    </div>
  )
}
