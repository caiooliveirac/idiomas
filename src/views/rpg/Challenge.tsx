// Desafio da janela Aventura, compartilhado pelas histórias estáticas e pelo Diretor de Mundo.
import { useEffect, useMemo, useState } from 'react'
import { app } from '../../state'
import { speak } from '../../lib/claude'
import { TapText } from '../WordSheet'
import { Icon } from '../world3d/hud/icons'
import { glossForLine, unitById, type UnitState } from '../../lib/rpg/curriculum'
import { levelFor, shuffled, type PilotLine } from '../../lib/rpg/pilotLines'
import type { Edge } from '../../lib/rpg/quest'
import { WORLD_NPCS } from '../../lib/rpg/stories'
import { byCode } from '../../lib/languages'

// Não confundir remontagem da janela/aba com nova compreensão independente.
// Vale no mesmo dia da sessão (Diário e palco), sem criar outro save de RPG.
const aid = new Map<string, string>()
const aidKey = (quest: string, edge: string) => quest + ':' + edge.replace(/-ajuda$/, '')
export const rememberChallengeAid = (quest: string, edge: string) => aid.set(aidKey(quest, edge), new Date().toDateString())
export const hadChallengeAid = (quest: string, edge: string) => aid.get(aidKey(quest, edge)) === new Date().toDateString()

export function Challenge({ quest, edge, line, states, hasHelp, helpLevel, priorAssisted = false, priorErrors = 0, onAssist, onWrong, onDone, onBack }: { quest?: string; edge: Edge; line: PilotLine; states: Map<string, UnitState>; hasHelp: boolean; helpLevel: number; priorAssisted?: boolean; priorErrors?: number; onAssist?: () => void; onWrong?: () => void; onDone: (assisted: boolean, tentativas: number, unidades: string[]) => void; onBack: () => void }) {
  const lvl = levelFor(line, app.global.langs[line.lingua]?.level, states)
  const v = line.nivel[lvl]
  const order = useMemo(() => shuffled(edge.id, v.opcoes.length), [edge.id, v.opcoes.length])
  // ajuda e erros de antes de um Voltar/recarga chegam por priorAssisted/priorErrors (quem chama persiste)
  const [baseErrors] = useState(priorErrors)
  const [helped, setHelped] = useState(helpLevel >= 4)
  const [showText, setShowText] = useState(line.modalidade !== 'ouvir' || helpLevel >= 4)
  const [wrong, setWrong] = useState<number[]>([])
  const [right, setRight] = useState(false)
  const [tapped, setTapped] = useState(false)
  const who = line.npc ? WORLD_NPCS[line.npc] : null
  const play = () => speak([{ text: v.fala, voice: line.npc ? `npc:${line.npc}` : undefined, language: line.lingua }], line.lingua).catch(() => {})
  useEffect(() => { if (line.modalidade !== 'ler') play() }, [edge.id])
  // em escuta, ver o texto já é ajuda: a evidência sai como assistida
  // abrir o painel de uma palavra (tradução, IA) também é ajuda; o registro persiste se o jogador voltar ou recarregar
  const markAid = () => {
    if (quest !== undefined) rememberChallengeAid(quest, edge.id)
    onAssist?.()
  }
  const assisted = (quest !== undefined && hadChallengeAid(quest, edge.id)) || priorAssisted || helped || tapped || (line.modalidade === 'ouvir' && showText)
  // tocar na palavra abre o painel do Ler (tradução, IA, raio-X) só quando a fala é da língua atual,
  // para não gravar palavra francesa no léxico alemão
  const tappable = line.lingua === app.global.current
  const glossFor = useMemo(() => glossForLine(line.lingua, v.fala, v.ensina), [line.lingua, v.fala])
  const last = wrong[wrong.length - 1]
  const units = v.ensina.map(unitById).filter(Boolean)

  return (
    <div className="grid gap-3">
      <p className="text-[13px] text-muted">{who ? `${who.nome}, ${who.papel}` : line.modalidade === 'ler' ? 'Texto' : line.modalidade === 'ouvir' ? 'Escuta' : 'Você fala'} · {byCode(line.lingua).pt.toLowerCase()} · {line.modalidade} · {lvl}</p>
      <div className="card p-3">
        {showText ? (tappable ? <div onClickCapture={e => { if ((e.target as HTMLElement).closest?.('.w')) { setTapped(true); markAid() } }} onKeyDownCapture={e => { if ((e.key === 'Enter' || e.key === ' ') && (e.target as HTMLElement).closest?.('.w')) { setTapped(true); markAid() } }}><TapText text={v.fala} glossFor={glossFor as any} className="text-[17px] leading-snug" /></div> : <p lang={line.lingua} className="text-[17px] leading-snug">{v.fala}</p>)
          : <p className="text-muted">Escute com atenção.</p>}
        {helped && <p className="text-[13.5px] text-muted mt-1">{v.glosa}</p>}
        <div className="flex flex-wrap gap-2 mt-2">
          {line.modalidade !== 'ler' && <button className="btn sm" onClick={play}><Icon n="sound" size={16} /> Ouvir de novo</button>}
          {!showText && <button className="btn sm ghost" onClick={() => { setShowText(true); if (line.modalidade === 'ouvir') markAid() }}>Ver o texto</button>}
          {!helped && hasHelp && <button className="btn sm ghost" onClick={() => { setHelped(true); setShowText(true); markAid() }}>Mostrar tradução</button>}
        </div>
        {showText && tappable && <p className="text-[12px] text-muted mt-1.5">Toque numa palavra para ver a tradução e pedir a explicação (conta como ajuda).</p>}
      </div>
      <p className="text-[15px]"><b>{v.pergunta}</b></p>
      <div className="grid gap-2">
        {order.map(i => (
          <button key={i} lang={line.modalidade === 'falar' ? line.lingua : undefined} style={{ whiteSpace: 'normal' }} className={'btn text-left justify-start min-w-0' + (right && i === v.certa ? ' y' : '')} disabled={(right && i !== v.certa) || wrong.includes(i)} aria-pressed={right && i === v.certa}
            onClick={() => { if (right) return; if (i === v.certa) setRight(true); else { if (quest !== undefined) rememberChallengeAid(quest, edge.id); setWrong([...wrong, i]); onWrong?.() } }}>
            <span>{v.opcoes[i]}{helped && v.opcoesGlosa && <span className="block text-[12.5px] text-muted">{v.opcoesGlosa[i]}</span>}</span>
          </button>
        ))}
      </div>
      {!right && last !== undefined && <p className="text-[14px] rounded-lg px-3 py-2 border"><b>Não foi isso.</b> {v.porque[last]} Tente de novo{hasHelp && !helped ? ' ou peça a tradução' : ''}: errar aqui não tira nada.</p>}
      {right && (
        <div className="grid gap-2">
          <p className="text-[14px] rounded-lg px-3 py-2" style={{ background: 'var(--soft, #f4efe6)' }}><b>Certo.</b> {v.porque[v.certa]}</p>
          {units.length > 0 && <div className="text-[13.5px] grid gap-1">
            <b>Você praticou</b>
            {units.map(u => <p key={u!.id}>Eu consigo {u!.consigo}: {u!.chunks.slice(0, 3).map(c => `${c.t} (${c.pt})`).join(', ')}.{u!.gramatica ? <span className="block text-muted">{u!.gramatica}</span> : null}</p>)}
          </div>}
          <button className="btn justify-self-start" onClick={() => onDone(assisted, baseErrors + wrong.length + 1, v.ensina)}>Continuar</button>
        </div>
      )}
      {!right && <button className="btn sm ghost justify-self-start" onClick={onBack}>Voltar</button>}
    </div>
  )
}
