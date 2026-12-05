import { useEffect, useRef, useState } from 'react'
import { speak, stopSpeaking } from '../../lib/claude'
import { logEvent } from '../../lib/events'
import { count } from '../../lib/rpg/items'
import { ajuda, ASSISTED_FROM, nodeOf } from '../../lib/rpg/quest'
import type { StoryVisitProps } from '../../lib/rpg/stories'
import {
  ACOES_1845, CANHOTO_1845, FATO_1845, FICCAO_1845, FONTES_1845, NOS_1845, OBSERVACAO_1845, RECUSA_1845, REGISTRO_1845,
  acaoVisita1845, evento1845, loadVisita1845, novaVisita1845, opcoes1845, saveVisita1845, type Visita1845,
} from '../../lib/rpg/packs/historia-1845'
import { TapText } from '../WordSheet'
import { GameWindow } from '../world3d/hud/Hud'
import { Icon } from '../world3d/hud/icons'

function FatoHistorico() {
  return <aside className="rounded-lg border p-3 grid gap-1 text-sm">
    <h3 className="font-semibold">Fato real</h3>
    <p>{FATO_1845.texto}</p>
    <p><a className="underline" href={FATO_1845.url} target="_blank" rel="noreferrer">{FATO_1845.fonte}</a></p>
  </aside>
}

function registrarLeitura(visita: Visita1845) {
  const evento = evento1845(visita)
  if (evento) logEvent(evento, 'de')
}

export default function Historia1845({ story, level, skills, onLeave, onProgress }: StoryVisitProps) {
  const { def } = story
  const [visita, setVisita] = useState<Visita1845 | null>(null)
  const [passado, setPassado] = useState(false)
  const [ocupada, setOcupada] = useState(false)
  const [erro, setErro] = useState('')
  const [tentativa, setTentativa] = useState(0)
  const titulo = useRef<HTMLHeadingElement>(null)
  const foco = passado || visita?.run.terminada ? visita?.run.no : NOS_1845.arquivo

  useEffect(() => {
    let aberta = true
    loadVisita1845(def).then(saved => {
      if (!aberta) return
      if (saved) registrarLeitura(saved)
      setVisita(saved || novaVisita1845(def, level))
    }).catch(() => { if (aberta) setErro('O Diário não conseguiu ler esta visita. Tente abrir de novo.') })
    return () => { aberta = false; void stopSpeaking() }
  }, [def, level, tentativa])
  useEffect(() => { titulo.current?.focus() }, [foco, !!visita])

  const salvar = async (proxima: Visita1845) => {
    setOcupada(true)
    setErro('')
    try {
      const { visita: salva, atualizada } = await saveVisita1845(def, proxima)
      setVisita(salva)
      setPassado(salva.run.no !== def.inicio && !salva.run.terminada)
      onProgress(salva.run.terminada)
      registrarLeitura(salva)
      if (!atualizada) setErro('A visita avançou em outra janela. O Diário abriu o último passo salvo.')
    } catch {
      setErro('O Diário não conseguiu salvar. Tente a mesma ação para continuar do último passo salvo.')
    } finally { setOcupada(false) }
  }
  const agir = (id: string) => {
    if (!visita || ocupada) return
    void stopSpeaking()
    try { void salvar(acaoVisita1845(def, visita, id, { skills })) }
    catch (e) { setErro(e instanceof Error ? e.message : 'Esta ação está indisponível.') }
  }
  const erroVisivel = erro && <p role="alert" className="rounded-lg border p-3 text-sm">{erro}</p>

  if (!visita) return <GameWindow title={def.titulo} icon="scroll" onClose={onLeave}>
    {erroVisivel || <p role="status">Abrindo o Diário…</p>}
    {erro && <button className="btn sm mt-3" onClick={() => { setErro(''); setTentativa(n => n + 1) }}>Tentar de novo</button>}
  </GameWindow>

  const { run } = visita
  const no = nodeOf(def, run.no)
  const fonte = FONTES_1845[no.id]
  const nivelAjuda = run.ajuda[no.id] || 0
  const reg = visita.prov[REGISTRO_1845]
  const podeRetomar = run.no !== def.inicio && !run.terminada
  const fontesAnotadas = Object.values(FONTES_1845).filter(f => run.flags.includes(f.pista))
  const mostrarTraducao = () => {
    if (!ocupada && nivelAjuda < ASSISTED_FROM) {
      void salvar({ ...visita, run: { ...run, ajuda: { ...run.ajuda, [no.id]: ASSISTED_FROM } } })
    }
  }
  const fonteVisivel = (f: typeof fonte) => {
    const fala = f.falas[visita.level]
    return <article key={f.pista} className="card p-3 grid gap-2">
      <h3 className="text-sm font-semibold">{f.titulo}<span className="font-normal text-muted"> · ficção · {visita.level}</span></h3>
      <TapText text={fala.de} code="de" onWord={mostrarTraducao} className="text-[17px] leading-snug" />
      {nivelAjuda >= ASSISTED_FROM && <p className="text-sm text-muted" lang="pt">{fala.pt}</p>}
      <div className="flex flex-wrap gap-2">
        <button className="btn sm ghost" onClick={() => void speak([{ text: fala.de }], 'de', visita.level === 'A0' ? 0.85 : 1, undefined, { semServidor: true })}><Icon n="sound" size={16} />Ouvir</button>
        {nivelAjuda < ASSISTED_FROM && <button className="btn sm ghost" disabled={ocupada} onClick={mostrarTraducao}>Mostrar tradução</button>}
      </div>
    </article>
  }

  return <GameWindow title={def.titulo} icon="scroll" sub={passado ? 'Freiburg · agosto de 1845' : 'Freiburg · presente'} wide onClose={onLeave}>
    <div className="grid gap-3">
      {!passado ? <>
        <h2 ref={titulo} tabIndex={-1} className="display text-[22px] leading-tight outline-none">{run.terminada ? 'De volta ao presente' : 'Uma carta no arquivo'}</h2>
        {run.terminada ? <section className="card p-3 grid gap-1" aria-label="Registro do Diário">
          <h3 className="font-semibold">Registro do Diário · ficção</h3>
          <p>{no.objetivo}</p>
          {reg && <p className="text-sm text-muted">Procedência · {reg.lugar}, anotado ao voltar da visita a 1845.</p>}
        </section> : <p>No Arquivo de Freiburg, uma carta de porte rasgada descreve a remessa nº 27. Na margem, alguém anotou que duas caixas perderam as etiquetas. A carta abre uma visita ao dia do despacho.</p>}
        <FatoHistorico />
        <p className="text-sm text-muted"><b>Ficção.</b> {FICCAO_1845}</p>
        {erroVisivel}
        {!run.terminada && <button className="btn y justify-self-start" disabled={ocupada} onClick={() => podeRetomar ? setPassado(true) : agir(ACOES_1845.entrar)}>
          <Icon n="map" size={18} className="shrink-0" /><span className="whitespace-normal">{podeRetomar ? 'Retomar a visita de onde parei' : 'Entrar em Freiburg de 1845'}</span>
        </button>}
        <button className="btn sm ghost justify-self-start" onClick={onLeave}>Voltar ao Diário</button>
      </> : <>
        <div className="flex flex-wrap justify-between items-center gap-2">
          <p className="text-[13px] text-muted">Reconstituição · ficção</p>
          <button className="btn sm ghost" onClick={onLeave}>Pausar e voltar ao presente</button>
        </div>
        <h2 ref={titulo} tabIndex={-1} className="display text-[22px] leading-tight outline-none">{no.lugar}</h2>
        <p>{no.objetivo}</p>
        {no.id === NOS_1845.despacho && run.flags.includes(RECUSA_1845) && <p role="status" className="rounded-lg border p-3 text-sm">A caixa 72 voltou à mesa. As pistas anotadas continuam no caderno.</p>}
        {fonte && fonteVisivel(fonte)}
        {no.id === NOS_1845.observar && <ol className="card p-3 pl-8 list-decimal grid gap-2">{OBSERVACAO_1845.map(p => <li key={p}>{p}</li>)}</ol>}
        {no.id === NOS_1845.decisao && fontesAnotadas.length > 0 && <details className="rounded-lg border p-3">
          <summary>Rever as fontes anotadas</summary>
          <div className="grid gap-2 mt-2">{fontesAnotadas.map(fonteVisivel)}</div>
        </details>}
        {erroVisivel}
        <div className="grid gap-2">
          {opcoes1845(def, visita, { skills }).filter(({ edge, bloqueio }) => !bloqueio || edge.id === ACOES_1845.cruzar || edge.skill).map(({ edge, bloqueio }) => {
            const proximaFonte = FONTES_1845[edge.para]
            const pistas = edge.flags || []
            return <button key={edge.id} className="btn text-left justify-start" disabled={ocupada || !!bloqueio} onClick={() => agir(edge.id)}>
              <Icon n={edge.viagem ? 'map' : proximaFonte ? 'book' : 'door'} size={18} className="shrink-0" />
              <span className="min-w-0 whitespace-normal py-2 leading-tight">{edge.texto}
                {proximaFonte && run.flags.includes(proximaFonte.pista) && <span className="block text-[12.5px] font-normal opacity-80">{edge.para === NOS_1845.porte && !count(visita.inv, CANHOTO_1845) ? 'Pista anotada · canhoto perdido' : 'Pista anotada'}</span>}
                {bloqueio && <span className="block text-[12.5px] font-normal">{edge.id === ACOES_1845.cruzar ? `${pistas.filter(f => run.flags.includes(f)).length}/${pistas.length} pistas anotadas` : bloqueio}</span>}
              </span>
            </button>
          })}
        </div>
        {!!nivelAjuda && <p role="status" className="rounded-lg border px-3 py-2 text-sm"><b>Ajuda {nivelAjuda}/5</b> · {no.ajuda?.[nivelAjuda - 1]}</p>}
        {no.ajuda && <button className="btn sm ghost justify-self-start" disabled={ocupada || nivelAjuda === 5} onClick={() => void salvar({ ...visita, run: ajuda(def, run).run })}>Pedir ajuda</button>}
      </>}
    </div>
  </GameWindow>
}
