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

export const respostaIgual = (a: string, b: string) => {
  const normalizar = (t: string) => t.normalize('NFC').toLocaleLowerCase('fr').replace(/[’‘]/g, "'").replace(/[.!?,;:]+$/, '').trim().replace(/\s+/g, ' ')
  return normalizar(a.trim()) === normalizar(b.trim())
}

export function Challenge({ edge, line, states, hasHelp, helpLevel, missionHelp, priorAssisted = false, priorErrors = 0, onAssist = () => {}, onWrong = () => {}, onDone, onBack }: { edge: Edge; line: PilotLine; states: Map<string, UnitState>; hasHelp: boolean; helpLevel: number; missionHelp?: { text: string; next: () => void }; priorAssisted?: boolean; priorErrors?: number; onAssist?: () => void; onWrong?: () => void; onDone: (assisted: boolean, tentativas: number, unidades: string[], formato?: 'digitada' | 'escolha') => void; onBack: () => void }) {
  const lvl = levelFor(line, app.global.langs[line.lingua]?.level, states)
  const v = line.nivel[lvl]
  const order = useMemo(() => shuffled(edge.id, v.opcoes.length), [edge.id, v.opcoes.length])
  const [baseErrors] = useState(priorErrors)
  const iniciante = !!missionHelp && lvl === 'A0'
  const [helped, setHelped] = useState(helpLevel >= 4 || iniciante)
  const [digitada, setDigitada] = useState('')
  const [digitouCerto, setDigitouCerto] = useState(false)
  const [erroDigitado, setErroDigitado] = useState(0)
  const [modelos, setModelos] = useState(false)
  const escolha = !line.respostaDigitada || modelos || helpLevel >= 5
  const glosado = helped || helpLevel >= 4
  useEffect(() => { if (iniciante) onAssist() }, [edge.id])
  const [showText, setShowText] = useState(line.modalidade !== 'ouvir' || helpLevel >= 4)
  const [wrong, setWrong] = useState<number[]>([])
  const [right, setRight] = useState(false)
  const [tapped, setTapped] = useState(false)
  const who = line.npc ? WORLD_NPCS[line.npc] : null
  const play = () => speak([{ text: v.fala, voice: line.npc ? `npc:${line.npc}` : undefined, language: line.lingua }], line.lingua).catch(() => {})
  useEffect(() => { if (line.modalidade === 'ouvir' || line.modalidade === 'falar') play() }, [edge.id])
  // em escuta, ver o texto já é ajuda: a evidência sai como assistida
  // abrir o painel de uma palavra (tradução, IA) também é ajuda; o registro persiste se o jogador voltar ou recarregar
  const assisted = priorAssisted || glosado || (line.respostaDigitada && escolha && !digitouCerto) || tapped || (line.modalidade === 'ouvir' && showText)
  // tocar na palavra abre o painel do Ler (tradução, IA, raio-X) só quando a fala é da língua atual,
  // para não gravar palavra francesa no léxico alemão
  const tappable = line.lingua === app.global.current
  const glossFor = useMemo(() => glossForLine(line.lingua, v.fala, v.ensina), [line.lingua, v.fala])
  const last = wrong[wrong.length - 1]
  const units = v.ensina.map(unitById).filter(Boolean)

  return (
    <div className="grid gap-3">
      <p className="text-[13px] text-muted">{who ? `${who.nome}, ${who.papel}` : line.modalidade === 'ler' ? 'Texto' : line.modalidade === 'escrever' ? 'Recado escrito' : line.modalidade === 'ouvir' ? 'Escuta' : 'Você fala'} · {byCode(line.lingua).pt.toLowerCase()} · {line.modalidade} · {lvl}</p>
      <div className="card p-3">
        {showText ? (tappable ? <div onClickCapture={e => { if ((e.target as HTMLElement).closest?.('.w')) { setTapped(true); onAssist() } }} onKeyDownCapture={e => { if ((e.key === 'Enter' || e.key === ' ') && (e.target as HTMLElement).closest?.('.w')) { setTapped(true); onAssist() } }}><TapText text={v.fala} glossFor={glossFor as any} className="text-[17px] leading-snug" /></div> : <p lang={line.lingua} className="text-[17px] leading-snug">{v.fala}</p>)
          : <p className="text-muted">Escute com atenção.</p>}
        {glosado && <p className="text-[13.5px] text-muted mt-1">{v.glosa}</p>}
        <div className="flex flex-wrap gap-2 mt-2">
          {(line.modalidade === 'falar' || line.modalidade === 'ouvir') && <button className="btn sm" onClick={play}><Icon n="sound" size={16} /> Ouvir de novo</button>}
          {!showText && <button className="btn sm ghost" onClick={() => { setShowText(true); if (line.modalidade === 'ouvir') onAssist() }}>Ver o texto</button>}
          {!glosado && hasHelp && <button className="btn sm ghost" onClick={() => { setHelped(true); setShowText(true); onAssist() }}>Mostrar tradução</button>}
        </div>
        {showText && tappable && <p className="text-[12px] text-muted mt-1.5">Toque numa palavra para ver a tradução e pedir a explicação (conta como ajuda).</p>}
      </div>
      {missionHelp && <div className="grid gap-1 text-[13px] rounded-lg border px-3 py-2">
        {helpLevel > 0 && <p><b>Ajuda {helpLevel}/5:</b> {missionHelp.text}</p>}
        {helpLevel < 5 && <button className="btn sm ghost justify-self-start" onClick={missionHelp.next}>Pedir ajuda {Math.min(5, helpLevel + 1)}/5</button>}
      </div>}
      <p className="text-[15px]"><b>{v.pergunta}</b></p>
      {line.respostaDigitada && !escolha && <>
        <form className="grid gap-2" onSubmit={e => {
          e.preventDefault()
          if (right || !digitada.trim()) return
          if (respostaIgual(digitada, v.opcoes[v.certa])) { setDigitouCerto(true); setRight(true) }
          else { setErroDigitado(n => n + 1); onWrong() }
        }}>
          <label className="text-[13px] font-semibold" htmlFor="recado-resposta">Sua resposta em francês</label>
          <input id="recado-resposta" className="inp w-full" lang="fr" autoComplete="off" autoCapitalize="none" spellCheck={false} value={digitada} disabled={right} onChange={e => setDigitada(e.target.value)} />
          {!right && <button className="btn justify-self-start" disabled={!digitada.trim()} type="submit">Conferir recado</button>}
        </form>
        {!right && erroDigitado > 0 && <p role="status" className="text-[13px] text-muted">Ainda não é a forma pedida. Confira o sentido e a concordância ou use o modelo guiado.</p>}
        {!right && <button className="btn sm ghost justify-self-start" onClick={() => { setModelos(true); onAssist() }}>Ver modelos (com ajuda)</button>}
      </>}
      {escolha && <div className="grid gap-2">
        {order.map(i => (
          <button key={i} lang={line.modalidade === 'falar' || line.modalidade === 'escrever' ? line.lingua : undefined} style={{ whiteSpace: 'normal' }} className={'btn text-left justify-start min-w-0' + (right && i === v.certa ? ' y' : '')} disabled={(right && i !== v.certa) || wrong.includes(i)} aria-pressed={right && i === v.certa}
            onClick={() => { if (right) return; if (i === v.certa) setRight(true); else { setWrong([...wrong, i]); onWrong() } }}>
            <span>{v.opcoes[i]}{glosado && v.opcoesGlosa && <span className="block text-[12.5px] text-muted">{v.opcoesGlosa[i]}</span>}</span>
          </button>
        ))}
      </div>}
      {!right && last !== undefined && <p className="text-[14px] rounded-lg px-3 py-2 border"><b>Não foi isso.</b> {v.porque[last]} Tente de novo{hasHelp && !helped ? ' ou peça a tradução' : ''}: errar aqui não tira nada.</p>}
      {right && (
        <div className="grid gap-2">
          <p className="text-[14px] rounded-lg px-3 py-2" style={{ background: 'var(--soft, #f4efe6)' }}><b>Certo.</b> {v.porque[v.certa]}</p>
          {units.length > 0 && <div className="text-[13.5px] grid gap-1">
            <b>Você praticou</b>
            {units.map(u => <p key={u!.id}>Eu consigo {u!.consigo}: {u!.chunks.slice(0, 3).map(c => `${c.t} (${c.pt})`).join(', ')}.{u!.gramatica ? <span className="block text-muted">{u!.gramatica}</span> : null}</p>)}
          </div>}
          <button className="btn justify-self-start" onClick={() => onDone(!!assisted, baseErrors + wrong.length + erroDigitado + 1, v.ensina, digitouCerto ? 'digitada' : 'escolha')}>Continuar</button>
        </div>
      )}
      {!right && <button className="btn sm ghost justify-self-start" onClick={onBack}>Voltar</button>}
    </div>
  )
}
