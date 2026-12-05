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
            <h3 className="display text-[17px] mb-1">{l === 'de' ? 'Alemão' : 'Francês'} · {done}/{us.length} reconhecidas em dois dias</h3>
            <p className="text-[12.5px] text-muted mb-2">O caderno acompanha as expressões que você reconhece ao ler ou ouvir. Acertar sem ajuda em dois dias permite avançar a conversa.</p>
            <ul className="grid gap-1.5">
              {us.map(u => {
                const s = st.get(u.id) || 'nova'
                return <li key={u.id} className="flex gap-2 items-baseline"><Icon n={s === 'dominada' ? 'star' : s === 'nova' ? 'lock' : 'check'} size={15} />
                  <span><b className="text-[12px] text-muted mr-1">{u.faixa}</b>Expressões para {u.consigo} <span className="text-muted text-[12.5px]">· {s === 'dominada' ? 'reconhecida em dois dias' : STATE_NAME[s]}</span></span></li>
              })}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
