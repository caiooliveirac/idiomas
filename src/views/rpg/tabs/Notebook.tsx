// Aba Aprendi: o que o jogador já consegue fazer em cada língua (curriculum.ts).
import { Icon } from '../../world3d/hud/icons'
import { STATE_NAME, UNITS, type UnitState } from '../../../lib/rpg/curriculum'

export function Notebook({ statesOf }: { statesOf: (l: string) => Map<string, UnitState> }) {
  return (
    <div className="grid gap-4">
      {(['de', 'fr'] as const).map(l => {
        const st = statesOf(l)
        const us = UNITS.filter(u => u.lingua === l)
        const done = us.filter(u => st.get(u.id) === 'dominada').length
        return (
          <section key={l}>
            <h3 className="display text-[17px] mb-1">{l === 'de' ? 'Alemão' : 'Francês'} · {done}/{us.length} dominadas</h3>
            <p className="text-[12.5px] text-muted mb-2">Dominar = resolver sem ajuda em dois dias diferentes. Quando você domina o básico de uma conversa, o mesmo morador passa a falar com você de um jeito mais natural.</p>
            <ul className="grid gap-1.5">
              {us.map(u => {
                const s = st.get(u.id) || 'nova'
                return <li key={u.id} className="flex gap-2 items-baseline"><Icon n={s === 'dominada' ? 'star' : s === 'nova' ? 'lock' : 'check'} size={15} />
                  <span><b className="text-[12px] text-muted mr-1">{u.faixa}</b>Eu consigo {u.consigo} <span className="text-muted text-[12.5px]">· {STATE_NAME[s]}</span></span></li>
              })}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
