// Habilidades na aba Casa (frente "skills e classes que mudam o mundo").
import { NIVEIS, SKILLS, nivel, proximo, type SkillLog } from '../../../lib/rpg/skills'

export function SkillsPanel({ skills }: { skills: SkillLog }) {
  return (
    <section>
        <h3 className="display text-[17px] mb-1">Habilidades</h3>
        <p className="text-[12.5px] text-muted mb-2">Sobem fazendo coisas diferentes no mundo, não estudando nem pagando. Cada nível abre rotas a mais; nenhuma história exige skill.</p>
        <ul className="grid gap-2">
          {SKILLS.map(sk => {
            const n = nivel(skills, sk.id), feito = skills[sk.id]?.length || 0, prox = proximo(skills, sk.id)
            return <li key={sk.id}><p className="text-[14.5px]"><b>{sk.nome} {n}</b> <span className="text-muted text-[12.5px]">· {prox ? `${feito}/${prox} ações para o nível ${n + 1}` : `nível máximo (${NIVEIS.length})`}</span></p>
              <p className="text-[13px] text-muted">Serve: {sk.quando.replace(/[.?]$/, m => m === '?' ? '?' : '')}{sk.quando.endsWith('?') ? '' : '.'} Abre: {sk.muda}.</p></li>
          })}
        </ul>
      </section>
  )
}
