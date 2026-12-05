// Fios soltos do diário (frente de mistérios e histórias): o capítulo que já dá para jogar, o que está em
// andamento e o gancho do que abre num próximo dia. A regra mora em src/lib/rpg/arcos.ts; aqui só desenha.
import { useEffect, useMemo, useState } from 'react'
import { Icon } from '../world3d/hud/icons'
import { concluirCapitulo, fiosSoltos, type ArcLog, type OpenThread } from '../../lib/rpg/arcos'
import { loadArcos, saveArcLog, type ChapterRun } from '../../lib/rpg/arcosSave'
import { ARCOS } from '../../lib/rpg/stories'

// `dia` = dias jogados (bonds.ts); null enquanto não carregou
export function useArcos(dia: number | null) {
  const [log, setLog] = useState<ArcLog | null>(null)
  const [estado, setEstado] = useState<Record<string, ChapterRun>>({})
  useEffect(() => { loadArcos().then(x => { setLog(x.log); setEstado(e => ({ ...x.estado, ...e })) }).catch(() => setLog({})) }, [])
  const fios = useMemo<OpenThread[]>(() => {
    if (!log || dia === null) return []
    const ids = Object.entries(estado)
    return fiosSoltos(ARCOS, log, dia, new Set(ids.filter(([, s]) => s === 'feita').map(([k]) => k)), new Set(ids.filter(([, s]) => s === 'ativa').map(([k]) => k)))
  }, [log, dia, estado])
  // a Aventura avisa a cada passo de um capítulo; terminar anota o dia jogado (idempotente)
  const passo = (quest: string, terminada: boolean) => {
    if (!ARCOS.some(a => a.capitulos.some(c => c.quest === quest))) return
    setEstado(e => e[quest] === 'feita' || e[quest] === (terminada ? 'feita' : 'ativa') ? e : { ...e, [quest]: terminada ? 'feita' : 'ativa' })
    if (terminada && log && dia !== null) {
      const l = concluirCapitulo(log, quest, dia)
      if (l !== log) { setLog(l); saveArcLog(l) }
    }
  }
  return { fios, passo }
}

export function Threads({ fios, atual, onPlay }: { fios: OpenThread[]; atual: string; onPlay: (quest: string) => void }) {
  if (!fios.length) return null
  return (
    <section className="grid gap-1.5">
      <h3 className="text-[13px] text-muted uppercase tracking-wide">Fios soltos</h3>
      {fios.map(f => f.quest ? (
        <button key={f.titulo} className="btn text-left justify-start" aria-pressed={atual === f.quest} onClick={() => onPlay(f.quest!)}>
          <Icon n={f.tipo === 'continuar' ? 'scroll' : 'star'} size={18} className="shrink-0" />
          <span className="min-w-0 whitespace-normal py-2 leading-tight">{f.titulo}<span className="block text-[12.5px] font-normal opacity-80">{f.texto}</span></span>
        </button>
      ) : (
        <p key={f.titulo} className="text-[13.5px] rounded-lg px-3 py-2 border flex gap-2"><Icon n="lock" size={16} /><span><b>{f.titulo}</b><span className="block text-muted">{f.texto}</span></span></p>
      ))}
    </section>
  )
}
