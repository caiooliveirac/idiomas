// Fios soltos do diário. O progresso vem do mesmo snapshot da bolsa e das missões.
import { Icon } from '../world3d/hud/icons'
import type { OpenThread } from '../../lib/rpg/arcos'

export function Threads({ fios, atual, onPlay }: { fios: OpenThread[]; atual: string; onPlay: (quest: string) => void }) {
  if (!fios.length) return null
  return (
    <section className="grid gap-1.5">
      <h3 className="text-[13px] text-muted uppercase tracking-wide">Fios soltos</h3>
      {fios.map(f => f.quest ? (
        <button key={f.titulo} className="btn text-left justify-start" aria-pressed={atual === f.quest} onClick={() => onPlay(f.quest!)}>
          <Icon n={f.tipo === 'continuar' ? 'scroll' : 'star'} size={18} />
          <span>{f.titulo}<span className="block text-[12.5px] text-muted">{f.texto}</span></span>
        </button>
      ) : (
        <p key={f.titulo} className="text-[13.5px] rounded-lg px-3 py-2 border flex gap-2"><Icon n="lock" size={16} /><span><b>{f.titulo}</b><span className="block text-muted">{f.texto}</span></span></p>
      ))}
    </section>
  )
}
