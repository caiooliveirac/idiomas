import { useState } from 'react'
import { app } from '../../../state'
import { speak } from '../../../lib/claude'
import { glossForLine } from '../../../lib/rpg/curriculum'
import {
  ESCUTAS, PEDIDO, PEDIDO_OUTRA_COPIA, RESPOSTAS, VISITANTE, anotarEscuta, decidirFavor, reencontro,
  residenteAgora, visitanteAgora, visitarMoradora, type Fala, type ResidentesSave,
} from '../../../lib/rpg/residentes'
import { quandoPt } from '../../../lib/rpg/routines'
import { TapText } from '../../WordSheet'
import { Icon } from '../../world3d/hud/icons'

type Atualizar = (mudar: (st: ResidentesSave) => ResidentesSave) => Promise<ResidentesSave | null>
interface EncontroProps { st: ResidentesSave; agora: Date; ocupado: boolean; atualizar: Atualizar }

function FalaCidade({ fala, onAjuda }: { fala: Fala; onAjuda?: () => void }) {
  const [traducao, setTraducao] = useState(false)
  const [glosa, setGlosa] = useState('')
  const glossFor = glossForLine('de', fala.de)
  const frase = 'text-[15.5px] leading-snug'
  return <div className="grid gap-2 border-l-2 border-line pl-3">
    {app.global.current === 'de' ? <TapText text={fala.de} glossFor={glossFor} className={frase} onWord={w => {
      onAjuda?.()
      const g = glossFor(w)
      setGlosa(g?.gloss ?? '')
      if (!g) setTraducao(true)
    }} /> : <p className={frase} lang="de">{fala.de}</p>}
    {(traducao || glosa) && <p className="text-[13px] text-muted" lang="pt-BR">{traducao ? fala.pt : glosa}</p>}
    <div className="flex flex-wrap gap-2">
      <button type="button" className="btn sm ghost" onClick={() => speak([{ text: fala.de, language: 'de' }], 'de', 1, undefined, { semServidor: true })}>
        <Icon n="sound" size={16} /> Ouvir
      </button>
      <button type="button" className="btn sm ghost" aria-pressed={traducao} onClick={() => {
        if (!traducao) onAjuda?.()
        setGlosa('')
        setTraducao(!traducao)
      }}>Tradução</button>
    </div>
  </div>
}

export function MoradoraDaCidade({ st, agora, ocupado, atualizar }: EncontroProps) {
  const [cena, setCena] = useState<'encontro' | 'outra-copia' | 'feito' | 'recusado' | null>(null)
  const [assistida, setAssistida] = useState(false)
  const [ofertaAberta, setOfertaAberta] = useState(false)
  const { moradora, onde, volta, trabalho } = residenteAgora(st, agora)
  const retorno = reencontro(st)
  const emCasa = onde.lugar.id === 'casa'
  const resposta = cena === 'feito' || cena === 'recusado' ? RESPOSTAS[cena] : null
  const favorAberto = cena === 'outra-copia' || (cena === 'encontro' && !retorno)
  const fala = resposta ?? (cena === 'outra-copia' ? PEDIDO_OUTRA_COPIA : retorno?.fala ?? PEDIDO)
  const decidir = async (decisao: keyof typeof RESPOSTAS) => {
    const salvo = await atualizar(s => decidirFavor(s, decisao, agora, assistida))
    if (salvo?.favor) setCena(salvo.favor.decisao)
  }

  return <section className="grid gap-2" aria-labelledby="cidade-moradores">
    <h3 id="cidade-moradores" className="display text-[17px]">Moradores</h3>
    <article className="card grid gap-3 p-3" aria-labelledby="cidade-moradora-nome">
      <div>
        <h4 id="cidade-moradora-nome" className="display text-[20px] leading-snug">{moradora.nome}</h4>
        <p className="text-[13px] text-muted">{moradora.oficio} · {moradora.endereco}</p>
      </div>
      <div className="grid gap-1 text-[13px]">
        <p className="flex items-start gap-1.5"><Icon n="map" size={16} /><span><b>Agora</b> · {onde.faz}{!emCasa && `, ${onde.lugar.nome}`}{onde.ate ? `, até ${onde.ate.replace(':', 'h')}` : ''}.</span></p>
        <p className="text-muted">No ateliê de novo {quandoPt(volta, agora)}, em {trabalho.nome}.</p>
      </div>
      {cena ? <>
        <FalaCidade key={`${cena}/${fala.de}`} fala={fala} onAjuda={favorAberto ? () => setAssistida(true) : undefined} />
        {cena === 'encontro' && retorno && ofertaAberta && <FalaCidade key={retorno.rotulo} fala={retorno.oferta} />}
        <div className="flex flex-wrap gap-2">
          {favorAberto ? <>
            <button type="button" className="btn sm y" disabled={ocupado} onClick={() => decidir('feito')}>Segurar o quadro</button>
            <button type="button" className="btn sm ghost" disabled={ocupado} onClick={() => decidir('recusado')}>Recusar o favor</button>
          </> : cena === 'encontro' && retorno && <>
            <button type="button" className="btn sm" aria-pressed={ofertaAberta} onClick={() => setOfertaAberta(x => !x)}>{retorno.rotulo}</button>
            {st.favor?.decisao === 'recusado' && <button type="button" className="btn sm ghost" onClick={() => { setAssistida(false); setCena('outra-copia') }}>Oferecer ajuda agora</button>}
          </>}
          <button type="button" className="btn sm ghost" disabled={ocupado} onClick={() => { setCena(null); setOfertaAberta(false) }}>Encerrar conversa</button>
        </div>
      </> : <button type="button" className="btn sm justify-self-start" disabled={ocupado} onClick={async () => {
        const salvo = await atualizar(s => visitarMoradora(s, agora))
        if (salvo) { setAssistida(false); setCena('encontro') }
      }}><Icon n="chat" size={16} /> {emCasa ? 'Tocar a campainha' : 'Conversar com ela'}</button>}
    </article>
  </section>
}

const dataPt = (d: Date) => d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })
const locais = Object.keys(ESCUTAS) as (keyof typeof ESCUTAS)[]

export function VisitanteDaCidade({ st, agora, ocupado, atualizar, aberto, onAbrir }: EncontroProps & { aberto: boolean; onAbrir: (aberto: boolean) => void }) {
  const [escolha, setEscolha] = useState<keyof typeof ESCUTAS | null>(null)
  const [assistida, setAssistida] = useState(false)
  const visita = visitanteAgora(st, agora)
  const presente = visita.tipo === 'presente'
  const anotacao = st.visita.anotacao
  const escuta = anotacao?.escuta ?? escolha
  const convite = presente ? VISITANTE.convite : VISITANTE.recado
  const iniciar = (abrir: boolean) => { setEscolha(null); setAssistida(false); onAbrir(abrir) }

  return <section id="cidade-visitante" tabIndex={-1} className="grid gap-2 scroll-mt-3" aria-labelledby="cidade-visitante-titulo">
    <h3 id="cidade-visitante-titulo" className="display text-[17px]">Visitante</h3>
    <article className="card grid gap-3 p-3" aria-labelledby="cidade-visitante-nome">
      <div>
        <h4 id="cidade-visitante-nome" className="display text-[20px] leading-snug">{VISITANTE.nome}</h4>
        <p className="text-[13px] text-muted">{VISITANTE.motivo}</p>
      </div>
      <div className="grid gap-1 text-[13px]">
        <p className="flex items-start gap-1.5"><Icon n="map" size={16} /><span>{presente ? <><b>Na cidade até {dataPt(visita.data)}</b> · {VISITANTE.lugar.nome}.</> : <><b>De volta em {dataPt(visita.data)}</b> · o caderno fica no {VISITANTE.lugar.nome}.</>}</span></p>
        {anotacao && <p role="status" className="text-muted">Sua anotação ficou no caderno de Silvan.</p>}
      </div>
      {aberto ? <>
        {!anotacao && <>
          <FalaCidade key={convite.de} fala={convite} onAjuda={() => setAssistida(true)} />
          <div className="flex flex-wrap gap-2" role="group" aria-label="Onde escutar">
            {locais.map(local => <button key={local} type="button" className="btn sm" aria-pressed={escolha === local} disabled={ocupado} onClick={() => setEscolha(local)}>{ESCUTAS[local].rotulo}</button>)}
          </div>
        </>}
        {escuta && <FalaCidade key={escuta} fala={ESCUTAS[escuta].fala} onAjuda={anotacao ? undefined : () => setAssistida(true)} />}
        <div className="flex flex-wrap gap-2">
          {escolha && !anotacao && <button type="button" className="btn sm y" disabled={ocupado} onClick={() => atualizar(s => anotarEscuta(s, escolha, assistida))}>Anotar no caderno</button>}
          <button type="button" className="btn sm ghost" disabled={ocupado} onClick={() => iniciar(false)}>Fechar</button>
        </div>
      </> : <button type="button" className="btn sm justify-self-start" onClick={() => iniciar(true)}>
        <Icon n={presente && !anotacao ? 'chat' : 'book'} size={16} /> {anotacao ? 'Reler a anotação' : presente ? 'Conversar com Silvan' : 'Ler recado no café'}
      </button>}
    </article>
  </section>
}
