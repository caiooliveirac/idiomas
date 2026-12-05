// A escrita da pequena etiqueta é prática guiada (uma formulação conhecida).
// Não há LLM, XP ou avaliação de proficiência livre; a passagem e a evidência
// continuam sendo controladas pelo Diretor.
import { useState } from 'react'
import { app } from '../../../state'
import { levelFor, type PilotLine } from '../../../lib/rpg/pilotLines'
import { type UnitState } from '../../../lib/rpg/curriculum'
import { etiquetaConfere } from '../../../lib/rpg/diretor/historia/etiqueta'

export function Etiqueta({ line, states, hasHelp, helpLevel, onDone, onBack }: {
  line: PilotLine
  states: Map<string, UnitState>
  hasHelp: boolean
  helpLevel: number
  onDone: (assisted: boolean, tentativas: number, unidades: string[]) => void
  onBack: () => void
}) {
  const lvl = levelFor(line, app.global.langs[line.lingua]?.level, states)
  const v = line.nivel[lvl], modelo = v.opcoes[v.certa]
  const [texto, setTexto] = useState('')
  const [ajuda, setAjuda] = useState(helpLevel >= 4)
  const [tentativas, setTentativas] = useState(0)
  const [ok, setOk] = useState(false)
  return <div className="grid gap-3">
    <p className="text-[13px] text-muted">Etiqueta da mostra (ficção do jogo) · alemão · escrever · {lvl}</p>
    <div className="card p-3 grid gap-2">
      <p lang={line.lingua} className="text-[17px]">{v.fala}</p>
      <p className="text-[13px] text-muted">{v.glosa}</p>
      <p><b>{v.pergunta}</b></p>
      <p className="text-[13px] text-muted">Reconstitua a frase-modelo com os termos das duas pistas. Pontuação e maiúsculas não bloqueiam o avanço. Se preferir, use a outra solução da aventura.</p>
    </div>
    <label className="grid gap-1" htmlFor="dir-etiqueta">Sua etiqueta em alemão
      <textarea id="dir-etiqueta" rows={3} lang={line.lingua} className="w-full rounded-lg border p-3" value={texto} onChange={e => setTexto(e.target.value)} disabled={ok} maxLength={500} autoComplete="off" spellCheck={false} />
    </label>
    {ajuda && <div className="card p-3 grid gap-2">
      <b>Modelo sugerido</b>
      <p lang={line.lingua}>{modelo}</p>
      {v.opcoesGlosa?.[v.certa] && <p className="text-[13px] text-muted">{v.opcoesGlosa[v.certa]}</p>}
      {!ok && <button className="btn sm ghost justify-self-start" onClick={() => setTexto(modelo)}>Usar modelo</button>}
    </div>}
    {ok ? <div className="grid gap-2">
      <p className="dir-notice"><b>Etiqueta pronta.</b> {v.porque[v.certa]} A curadoria da mostra fictícia pode receber seu texto.</p>
      <button className="btn justify-self-start" onClick={() => onDone(ajuda || tentativas > 1, tentativas, v.ensina)}>Continuar</button>
    </div> : <>
      {tentativas > 0 && <p role="status" className="dir-notice">Ainda não corresponde à frase-modelo. Confira a ordem, a data e o estatuto da peça; você pode usar o modelo sem perder a recompensa.</p>}
      <div className="flex flex-wrap gap-2">
        <button className="btn" disabled={!texto.trim()} onClick={() => { setTentativas(n => n + 1); setOk(etiquetaConfere(texto, modelo)) }}>Conferir etiqueta</button>
        {!ajuda && hasHelp && <button className="btn sm ghost" onClick={() => setAjuda(true)}>Mostrar modelo</button>}
        <button className="btn sm ghost" onClick={onBack}>Voltar</button>
      </div>
    </>}
  </div>
}
