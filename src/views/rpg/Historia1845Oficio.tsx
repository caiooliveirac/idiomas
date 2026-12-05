import { useEffect, useMemo, useRef, useState } from 'react'
import { speak } from '../../lib/claude'
import type { PilotLevel } from '../../lib/rpg/pilot'
import { shuffled } from '../../lib/rpg/pilotLines'
import {
  DICA_TREINO_1845, FATO_1845_OFICIO, FONTES_1845_OFICIO, NOS_1845_OFICIO, TAREFA_1845_OFICIO,
  consequencia1845,
} from '../../lib/rpg/packs/historia-1845-oficio'
import type { Visita1845 } from '../../lib/rpg/packs/historia-1845'
import { TapText } from '../WordSheet'
import { Icon } from '../world3d/hud/icons'

interface TarefaProps {
  level: PilotLevel
  traducao: boolean
  jaErrou: boolean
  ocupada: boolean
  onMostrarTraducao: () => void
  onErro: () => Promise<boolean>
  onConfirmar: (assistida: boolean) => void
}

export function TarefaOficio1845({ level, traducao, jaErrou, ocupada, onMostrarTraducao, onErro, onConfirmar }: TarefaProps) {
  const v = TAREFA_1845_OFICIO.nivel[level]
  const ordem = useMemo(() => shuffled(TAREFA_1845_OFICIO.id, v.opcoes.length), [v.opcoes.length])
  const [erradas, setErradas] = useState<number[]>([])
  const [acertou, setAcertou] = useState(false)
  const montada = useRef(true)
  useEffect(() => () => { montada.current = false }, [])
  const livro = FONTES_1845_OFICIO[NOS_1845_OFICIO.livro]
  const falaLivro = livro.falas[level]
  const velocidade = level === 'A0' ? 0.85 : 1
  const ouvir = (texto: string) => void speak([{ text: texto }], 'de', velocidade, undefined, { semServidor: true })
  const ultimoErro = erradas[erradas.length - 1]

  return (
    <div className="grid gap-3">
      <article className="card p-3 grid gap-2">
        <h3 className="text-sm font-semibold">Selma Reinacher · ofício de Investigador<span className="font-normal text-muted"> · ficção · {level}</span></h3>
        <TapText text={v.fala} code="de" onWord={onMostrarTraducao} className="text-[17px] leading-snug" />
        {traducao && <p className="text-sm text-muted" lang="pt">{v.glosa}</p>}
        <div className="flex flex-wrap gap-2">
          <button className="btn sm ghost" onClick={() => ouvir(v.fala)}><Icon n="sound" size={16} />Ouvir</button>
          {!traducao && <button className="btn sm ghost" disabled={ocupada} onClick={onMostrarTraducao}>Mostrar tradução</button>}
        </div>
      </article>

      <details className="rounded-lg border p-3">
        <summary>Rever o livro de carga de 1845</summary>
        <div className="grid gap-2 mt-2">
          <TapText text={falaLivro.de} code="de" onWord={onMostrarTraducao} className="text-[16px] leading-snug" />
          {traducao && <p className="text-sm text-muted" lang="pt">{falaLivro.pt}</p>}
          <button className="btn sm ghost justify-self-start" onClick={() => ouvir(falaLivro.de)}><Icon n="sound" size={16} />Ouvir o registro</button>
        </div>
      </details>

      <p className="text-[15px] font-semibold">{v.pergunta}</p>
      <div className="grid gap-2">
        {ordem.map(i => (
          <button
            key={i}
            lang="de"
            className={'btn text-left justify-start' + (acertou && i === v.certa ? ' y' : '')}
            disabled={ocupada || (acertou && i !== v.certa) || erradas.includes(i)}
            aria-pressed={acertou && i === v.certa}
            onClick={() => {
              if (acertou || ocupada) return
              if (i === v.certa) { setAcertou(true); return }
              void onErro().then(salvo => {
                if (salvo && montada.current) setErradas(xs => xs.includes(i) ? xs : [...xs, i])
              })
            }}
          >
            <Icon n={acertou && i === v.certa ? 'check' : 'pen'} size={18} className="shrink-0" />
            <span className="min-w-0 whitespace-normal py-2 leading-tight">
              {v.opcoes[i]}
              {traducao && v.opcoesGlosa && <span className="block text-[12.5px] font-normal text-muted mt-0.5" lang="pt">{v.opcoesGlosa[i]}</span>}
            </span>
          </button>
        ))}
      </div>

      {!acertou && ultimoErro !== undefined && (
        <p role="status" className="rounded-lg border p-3 text-sm">
          <b>Não foi isso.</b> {v.porque[ultimoErro]} Tente de novo{!traducao ? ' ou peça a tradução' : ''}: errar aqui não bloqueia nada.
        </p>
      )}

      {!acertou && ultimoErro === undefined && jaErrou && (
        <p role="status" className="rounded-lg border p-3 text-sm">
          <b>Tentativa anterior registrada.</b> Você pode tentar de novo{!traducao ? ' ou pedir a tradução' : ''} sem bloqueio; esta conclusão contará como assistida.
        </p>
      )}

      {acertou && (
        <div className="grid gap-2">
          <p role="status" className="rounded-lg border p-3 text-sm"><b>Certo.</b> {v.porque[v.certa]}</p>
          <button className="btn y justify-self-start" disabled={ocupada} onClick={() => onConfirmar(traducao || jaErrou || erradas.length > 0)}>
            <Icon n="scroll" size={18} className="shrink-0" />
            <span className="whitespace-normal">Confirmar guia e encaminhar as duas caixas</span>
          </button>
        </div>
      )}
    </div>
  )
}

export function RetornoOficio1845({ visita, objetivo }: { visita: Visita1845; objetivo: string }) {
  const conseq = consequencia1845(visita.run.no, visita.prov)
  const doc = conseq.documento
  const velocidade = visita.level === 'A0' ? 0.85 : 1
  const [traducao, setTraducao] = useState(false) // tradução opcional, como nas demais falas da visita

  return (
    <div className="grid gap-3">
      <section className="card p-3 grid gap-1.5" aria-label="Registro do Diário">
        <h3 className="font-semibold">{conseq.cabecalho}</h3>
        <p>{objetivo}</p>
        <p className="text-sm">
          <b>Documento guardado:</b> <span lang="de">{doc.nome}</span> · {doc.glosa}
          {conseq.rotaOficio && <span className="text-muted"> ({doc.raridade})</span>}
        </p>
        {doc.procedencia && (
          <p className="text-sm text-muted">
            Procedência · {doc.procedencia.lugar}, {conseq.rotaOficio ? 'catalogado pela rota de Investigação em 1845.' : 'anotado ao voltar da visita a 1845.'}
          </p>
        )}
      </section>

      {conseq.memoria && (
        <section className="card p-3 grid gap-2" aria-label="Memória no arquivo">
          <h3 className="text-sm font-semibold">Dr. Lenz · Arquivo da cidade<span className="font-normal text-muted"> · lembra deste desfecho</span></h3>
          <TapText text={conseq.memoria.fala.de} code="de" className="text-[16px] leading-snug" />
          {traducao && <p className="text-sm text-muted" lang="pt">{conseq.memoria.fala.pt}</p>}
          <div className="flex flex-wrap gap-2">
            <button
              className="btn sm ghost"
              onClick={() => void speak([{ text: conseq.memoria!.fala.de }], 'de', velocidade, undefined, { semServidor: true })}
            >
              <Icon n="sound" size={16} />Ouvir
            </button>
            <button className="btn sm ghost" aria-pressed={traducao} onClick={() => setTraducao(x => !x)}>{traducao ? 'Ocultar tradução' : 'Mostrar tradução'}</button>
          </div>
        </section>
      )}

      {conseq.rotaOficio ? (
        <aside className="rounded-lg border p-3 grid gap-1 text-sm">
          <h3 className="font-semibold">Fato real · conexão para Basel em 1845</h3>
          <p>{FATO_1845_OFICIO.texto}</p>
          <p><a className="underline" href={FATO_1845_OFICIO.url} target="_blank" rel="noreferrer">{FATO_1845_OFICIO.fonte}</a></p>
        </aside>
      ) : (
        <aside className="rounded-lg border p-3 grid gap-1 text-sm">
          <h3 className="font-semibold">Outra rota com ofício (Investigação 1)</h3>
          <p>Com Investigação 1, o livro de carga de 1845 abre um segundo caminho para a caixa 72 e gera um extrato próprio no Arquivo. {DICA_TREINO_1845} Depois, use "Visitar 1845 de novo" aqui embaixo.</p>
        </aside>
      )}
    </div>
  )
}
