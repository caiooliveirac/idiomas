import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { L, queueFor, useApp } from '../../../state'
import { Mic } from '../../../ui'
import { caps, speak, stopSpeaking } from '../../../lib/claude'
import { byCode } from '../../../lib/languages'
import { WORLD_NPCS } from '../../../lib/rpg/stories'
import { lembrar, type BondWorld } from '../../../lib/rpg/bonds'
import type { Provenance } from '../../../lib/rpg/provenance'
import type { Inventory } from '../../../lib/rpg/items'
import { encontrosPara, type Encontro as Pedido } from '../../../lib/rpg/revisao/adaptador'
import { MAX_DIA, contagem, estagio, type Sessao } from '../../../lib/rpg/revisao/registro'
import type { Entrada } from '../../../lib/rpg/revisao/avaliar'
import {
  abrirEncontro, carregarRevisao, escolherReconhecimento, fecharEncontro, finalizarEncontro, pedirPista,
  EncontroIndisponivel, type DadosRevisao,
} from './runtime'
import { Icon } from '../../world3d/hud/icons'
import { FiguraItem } from '../inventario/FiguraItem'

const NOTAS = { 1: 'De novo · Again', 2: 'Difícil · Hard', 3: 'Bom · Good', 4: 'Fácil · Easy' }
const ESTAGIOS = { apresentado: 'Apresentado', compreendido: 'Compreendido', recuperado: 'Recuperado', automatizado: 'Automatizado' }
const PISTAS: readonly string[] = ['Pista de contexto', 'Primeira letra', 'Mostrar resposta']
const MODALIDADES = { 'pedido-falado': 'Um recado falado', 'pedido-escrito': 'Um bilhete', identificar: 'Identificação', descrever: 'Uma descrição', 'compra-entrega': 'Uma entrega', escuta: 'Um recado de ouvido' }
const falar = (e: Pedido, text = e.cena.fala) => void speak([{ text, language: e.lang, voice: 'npc:' + e.npc }], e.lang, e.cena.nivel === 'A0/A1' ? 0.85 : 1).catch(() => {})

export function Encontro({ s, busy, historico, onPista, onReconhecer, onResponder, onSair, onDireta }: {
  s: Sessao; busy: boolean; historico: DadosRevisao['historico']; onPista: () => void; onReconhecer: () => void
  onResponder: (resposta: string, entrada: Entrada) => void; onSair: () => void; onDireta: () => void
}) {
  const { encontro: e, pistas, resultado: r } = s
  const cena = e.cena, npc = WORLD_NPCS[e.npc]
  const historia = !!e.momento
  const [resposta, setResposta] = useState('')
  const [entrada, setEntrada] = useState<Entrada>('texto')
  const [escolha, setEscolha] = useState('')
  const temOpcoes = s.modo === 'reconhecimento'
  // Texto é fallback permanente; o ditado do host só aparece quando a capacidade existe.
  useEffect(() => () => { stopSpeaking(); if (caps.dict?.active?.()) caps.dict.stop().catch(() => {}) }, [])
  const atual = temOpcoes ? escolha : resposta
  const pararDitado = () => { if (caps.dict?.active?.()) caps.dict.stop().catch(() => {}) }
  return (
    <article className="grid gap-2.5" aria-label={historia ? "Conversa com Frau Sommer" : "Pedido de revisão por NPC"}>
      <header className="grid gap-1">
        {!historia && <div className="text-[12px] text-muted uppercase tracking-wider">{MODALIDADES[cena.modalidade]} · {cena.nivel}</div>}
        <h3 className="display text-[23px] leading-tight">{npc.nome}</h3>
        {!historia && <p className="flex items-baseline gap-1.5 text-[13px] text-muted"><Icon n="map" size={14} />{e.lugar}</p>}
      </header>
      {!r && <>
        <p className={historia ? "text-[13.5px] text-muted italic" : "text-[13.5px] leading-snug"}>{cena.motivo}</p>
        <div className="card p-2.5 grid gap-1.5 border-l-4" style={{ borderLeftColor: 'var(--y)' }}>
          <p lang={e.lang} className="font-read text-[18px] leading-snug">„{cena.fala}“</p>
          {cena.glosa && <p className="text-muted text-[13px] leading-snug">{cena.glosa}</p>}
          <button className="btn sm ghost justify-self-start" onClick={() => falar(e)}><Icon n="sound" size={16} /> {historia ? 'Ouvir a Frau Sommer' : 'Ouvir de novo'}</button>
        </div>
      </>}
      {r && historia ? (
        <RespostaSommer s={s} historico={historico} busy={busy} onSair={onSair} />
      ) : r ? (
        <section role="status" className="card p-4 grid gap-2" style={{ borderTop: `3px solid var(--${r.grade === 1 ? 'red' : 'ok'})` }}>
          <div className="flex gap-2 flex-wrap items-baseline">
            <b className="text-[17px]" style={{ color: r.grade === 1 ? 'var(--red)' : 'var(--ok)' }}>
              {r.grade === 1 ? (pistas === 3 ? 'Resposta revelada' : s.consultouFonte ? 'Fonte consultada' : 'Vamos corrigir') : r.independente ? 'Você lembrou!' : 'Termo correto, com apoio'}
            </b>
            <span className="tag">{NOTAS[r.grade]}</span>
          </div>
          <p className="text-[13px] text-muted">Sua resposta: {s.resposta || '—'}</p>
          <div>
            <div className="text-[12px] text-muted">Forma de referência</div>
            <b lang={e.lang} className="font-read text-[24px]">{r.correcao}</b>
            <button className="btn sm ghost ml-2" aria-label="Ouvir resposta" onClick={() => falar(e, r.correcao)}><Icon n="sound" size={16} /></button>
          </div>
          {!r.correta && <p className="text-[13px] text-muted">Sentido procurado: {cena.pedido}.</p>}
          {r.correta && r.grade !== 1 && <p className="text-[13px]">Forma aceita. O artigo é opcional nesta recuperação.</p>}
          <p className="text-[14px]">{r.grade === 1 ? cena.reparo : cena.sucesso} {npc.nome} vai lembrar da sua ajuda.</p>
          <p className="text-muted text-[12.5px]">Agenda de Cards atualizada · {ESTAGIOS[estagio(e.lang, e.cardId, historico)]}</p>
          <button className="btn y" disabled={busy} onClick={onSair}>Voltar às Pessoas</button>
          <details className="text-[13px] text-muted">
            <summary className="cursor-pointer">Reler o pedido</summary>
            <p lang={e.lang} className="font-read text-[16px] mt-1">{cena.fala}</p>
          </details>
        </section>
      ) : (
        <form className="grid gap-2.5" onSubmit={ev => { ev.preventDefault(); if (!busy && (atual.trim() || pistas === 3)) { pararDitado(); onResponder(atual, temOpcoes ? 'escolha' : entrada) } }}>
          {!historia && <div>
            <p className="text-[14px] leading-snug">{cena.acao}</p>
            {(cena.glosa || !cena.fala.includes(cena.pedido)) && <p className="text-[16px] font-semibold">{cena.pedido}</p>}
          </div>}
          {pistas > 0 && <div className="rounded-lg border p-3 grid gap-1.5 text-[13.5px]" style={{ background: 'var(--soft)' }}>
            {historia ? <>
              <p className="text-[12.5px] text-muted italic">Sommer aproxima a fotografia.</p>
              <div className="flex gap-2 items-center">
                <FiguraItem figura="foto" size={64} />
                <p lang={e.lang} className="font-read text-[17px] leading-snug">„{cena.pistas[0]}“</p>
              </div>
            </> : cena.pistas.slice(0, pistas).map((h, i) => <p key={i}><b>{i + 1}/3 · {PISTAS[i]}:</b> <span lang={i === 2 ? e.lang : undefined}>{h}</span></p>)}
            {historia && cena.pistaGlosa && <p className="text-muted">{cena.pistaGlosa}</p>}
            {historia && <button type="button" className="btn sm ghost justify-self-start" onClick={() => falar(e, cena.pistas[0])}><Icon n="sound" size={16} /> Ouvir a pista</button>}
            {pistas === 3 && <p className="text-muted">A resposta está visível. Se concluir, a nota será De novo; sair não muda o agendamento.</p>}
          </div>}
          {s.consultouFonte && <p className="text-[13px] text-muted">Você voltou à fonte da gravação nesta conversa. Se responder agora, será uma tentativa com a solução consultada; você também pode seguir sem nota.</p>}
          {temOpcoes ? (
            <fieldset disabled={busy} className="grid gap-1.5">
              <legend className="text-muted text-[12.5px] mb-1">{historia ? 'O que a frase queria dizer? (reconhecimento, sem produção em alemão)' : 'Reconhecimento (não conta como produção)'}</legend>
              {cena.opcoes!.map(o => <label key={o} className="card p-2 flex items-center gap-2" lang={cena.reconhecimentoAceita ? "pt" : e.lang}>
                <input type="radio" name="reconhecer" value={o} checked={escolha === o} onChange={() => setEscolha(o)} />{o}
              </label>)}
            </fieldset>
          ) : (
            <div>
              <label htmlFor="npc-resposta" className="block text-[13px] font-semibold mb-1">{historia ? 'O que você diria a Sommer? (em alemão)' : `Sua resposta em ${byCode(e.lang).pt.toLowerCase()}`}</label>
              <div className="flex items-stretch gap-2" lang={e.lang}>
                <input id="npc-resposta" className="input min-w-0 flex-1" type="text" autoComplete="off" autoCorrect="off" spellCheck={false} maxLength={300}
                  placeholder={historia ? "A frase que você lembra…" : "Termo (artigo opcional)"} disabled={busy} value={resposta} onChange={ev => { setResposta(ev.target.value); setEntrada('texto') }} />
                {!busy && <Mic value={resposta} onText={t => { setResposta(t.slice(0, 300)); setEntrada('ditado') }} />}
              </div>
            </div>
          )}
          <button type="submit" className="btn y w-full" disabled={busy || (!atual.trim() && pistas < 3)}>{busy ? 'Aguarde…' : pistas === 3 ? 'Concluir com ajuda' : historia ? 'Responder à Frau Sommer' : 'Entregar resposta'}</button>
          <div className={'flex flex-wrap gap-2' + (historia ? ' rpg-reencontro-acoes' : '')}>
            {pistas < (historia ? 1 : 3) && <button type="button" className="btn sm ghost flex-1" disabled={busy} onClick={onPista}>{historia ? 'Olhar a foto' : `${PISTAS[pistas]} (${pistas + 1}/3)`}</button>}
            {historia && <button type="button" className="btn sm ghost" disabled={busy} onClick={() => { pararDitado(); onResponder('Não lembro', 'texto') }}>Não lembrei (com nota)</button>}
            <button type="button" className="btn sm ghost" disabled={busy} onClick={onSair}>{historia ? 'Ver a anotação juntos (sem nota)' : 'Agora não'}</button>
          </div>
          {(historia || pistas > 0) && pistas < 3 && !temOpcoes && cena.opcoes && <button type="button" className="text-[13px] underline justify-self-start" disabled={busy} onClick={() => { pararDitado(); onReconhecer() }}>{historia ? 'Lembro do sentido, não das palavras' : 'Prefiro reconhecer entre opções'}</button>}
        </form>
      )}
      {historia ? <details className="text-[13px] text-muted">
        <summary className="cursor-pointer">Opções de estudo</summary>
        <p className="mt-1">Responder ou dizer que não lembra registra uma tentativa na sua revisão. Ver a anotação sem responder não dá nota.</p>
        <button className="btn sm ghost mt-2" disabled={busy} onClick={onDireta}>Revisar direto →</button>
      </details> : <button className="btn sm ghost justify-self-start" disabled={busy} onClick={onDireta}>Revisar direto →</button>}
    </article>
  )
}

// Só muda o tom do recibo do reencontro. A correção, nota e evidência são as
// que o runtime já decidiu; nenhum texto desta fala passa pelo avaliador.
function RespostaSommer({ s, historico, busy, onSair }: {
  s: Sessao; historico: DadosRevisao['historico']; busy: boolean; onSair: () => void
}) {
  const e = s.encontro, r = s.resultado!
  const inicial = e.cena.nivel === 'A0/A1'
  const [traducao, setTraducao] = useState(inicial)
  const fala = r.grade === 1
    ? inicial
      ? { de: `Moment, hier steht es: ${r.correcao}. Ich musste auch nachsehen.`, pt: 'Um instante, está aqui: há um lugar livre. Eu também precisei conferir.' }
      : { de: `Warten Sie, ich habe unsere alte Notiz noch. Da steht es: ${r.correcao}. Gut, dass wir es damals aufgeschrieben haben.`, pt: 'Espere, ainda tenho nossa antiga anotação. Está aqui: há um lugar livre. Ainda bem que anotamos naquela vez.' }
    : s.modo === 'reconhecimento'
      ? { de: `Ja, so war es gemeint. Ich schreibe es auf: ${r.correcao}.`, pt: 'Sim, era esse o sentido. Vou anotar: há um lugar livre.' }
      : r.independente
        ? { de: `Ja, genau! ${r.correcao}. Danke. So kommt es wieder ans Fenster.`, pt: 'Sim, isso mesmo! Há um lugar livre. Obrigada. Assim volta para a janela.' }
        : { de: `Ach ja, jetzt weiß ich es auch wieder: ${r.correcao}. Danke.`, pt: 'Ah, sim, agora me lembro também: há um lugar livre. Obrigada.' }

  return <section role="status" className="grid gap-2.5">
    <p className="text-[13.5px] text-muted italic">{r.grade === 1 ? 'Ela procura a anotação entre os papéis da gaveta e sorri ao encontrá-la.' : 'Ela assente e escreve devagar, com a letra de quem anota consertos há muitos anos.'}</p>
    <div className="card p-3 grid gap-2 border-l-4" style={{ borderLeftColor: 'var(--y)' }}>
      <p lang={e.lang} className="font-read text-[18px] leading-snug">„{fala.de}“</p>
      {traducao && <p className="text-[13px] text-muted">{fala.pt}</p>}
      <div className="flex flex-wrap gap-2">
        <button className="btn sm ghost" onClick={() => falar(e, fala.de)}><Icon n="sound" size={16} /> Ouvir a Frau Sommer</button>
        <button className="btn sm ghost" aria-expanded={traducao} onClick={() => setTraducao(t => !t)}>{traducao ? 'Ocultar tradução' : 'Mostrar tradução'}</button>
      </div>
    </div>
    <p className="text-[13.5px] text-muted italic">O lápis volta para a bancada, ao lado do envelope.</p>
    <button className="btn y" disabled={busy} onClick={onSair}>Continuar a conversa</button>
    <details className="text-[12.5px] text-muted">
      <summary className="cursor-pointer">Registro da revisão</summary>
      <div className="grid gap-1.5 mt-2">
        <p><span className="tag">{NOTAS[r.grade]}</span> · {ESTAGIOS[estagio(e.lang, e.cardId, historico)]}</p>
        <p>Sua resposta: {s.resposta || '—'}</p>
        <p>{r.grade === 1 ? 'A forma de referência está na fala de Sommer.' : s.modo === 'reconhecimento' ? 'Sentido reconhecido, sem produção em alemão.' : r.independente ? 'Forma aceita da gravação, sem pista.' : 'Forma aceita da gravação, com apoio.'}</p>
        <p>Agenda de Cards atualizada.</p>
      </div>
    </details>
  </section>
}

export function RevisaoPessoas({ lang, w, prov, inv, onChange, onDireta, onHistoria, children }: {
  lang: string; w: BondWorld; prov: Provenance; inv: Inventory
  onChange: (w: BondWorld) => void; onDireta: () => void; onHistoria: (quest: string) => void; children: ReactNode
}) {
  useApp()
  const [dados, setDados] = useState<DadosRevisao | null>(null)
  const [busy, setBusy] = useState(false)
  const [erro, setErro] = useState('')
  const vivo = useRef(true)
  const travado = useRef(false)
  const raiz = useRef<HTMLDivElement>(null)
  useEffect(() => {
    vivo.current = true
    carregarRevisao(lang).then(d => { if (vivo.current) setDados(d) }).catch(() => { if (vivo.current) setErro('Não consegui ler os pedidos agora. A revisão direta continua disponível.') })
    return () => { vivo.current = false }
  }, [lang])
  const s = dados?.estado.sessao
  useLayoutEffect(() => {
    raiz.current?.closest('.hud-win-b')?.scrollTo({ top: 0 })
  }, [s?.encontro.key, !!s?.resultado])
  // Consequência narrativa, não linguística, no vínculo que já existe. O termo,
  // a nota e a evidência ficam só no documento/log do idioma. Idempotente por dia.
  useEffect(() => {
    if (!s?.resultado || s.encontro.momento) return
    const fato = s.resultado.grade === 1 ? 'pedido-npc:reparado' : 'pedido-npc:atendido'
    const next = lembrar(w, s.encontro.npc, fato)
    if (next !== w) onChange(next)
  }, [s?.resultado, w])
  const acao = async (f: () => Promise<DadosRevisao>, depois?: (d: DadosRevisao) => void) => {
    if (travado.current) return
    travado.current = true; setBusy(true); setErro('')
    try {
      const d = await f()
      if (vivo.current) { setDados(d); depois?.(d) }
    } catch (x) {
      if (vivo.current) {
        setErro(x instanceof EncontroIndisponivel ? x.message : 'Não consegui salvar este pedido. Tente novamente ou revise direto.')
        await carregarRevisao(lang).then(d => { if (vivo.current) setDados(d) }).catch(() => {})
      }
    } finally { travado.current = false; if (vivo.current) setBusy(false) }
  }
  const direto = () => { stopSpeaking(); onDireta() }
  const mutarCena = (f: () => Promise<DadosRevisao['estado']>) => acao(async () => ({ historico: dados?.historico || [], estado: await f() }))
  const fechar = () => { if (s) void mutarCena(() => fecharEncontro(lang, s.encontro.key)); stopSpeaking() }
  const perfil = L(lang)?.prof, fila = perfil && !s ? queueFor(lang) : [], agora = Date.now()
  // Uma conversa que pertence ao Diário continua lá: não mostra o gabarito
  // nem muda de contexto ao visitar a aba Pessoas durante a recuperação.
  if (s?.encontro.momento && s.encontro.lang === lang) return (
    <div className="grid gap-3">
      <section className="card p-3 grid gap-2">
        <p>Frau Sommer está com a carta sobre a bancada da oficina.</p>
        <button className="btn" onClick={() => onHistoria(s.encontro.momento!.quest)}>Retomar a conversa no Diário</button>
        {!s.resultado && <button className="btn sm ghost" disabled={busy} onClick={fechar}>Deixar este pedido para Cards</button>}
        {erro && <p role="alert" className="text-red text-[13px]">{erro}</p>}
      </section>
      {children}
    </div>
  )
  if (s && s.encontro.lang === lang) return (
    <div ref={raiz} className="grid gap-3">
      {erro && <p role="alert" className="text-red text-[13px]">{erro}</p>}
      <Encontro key={s.encontro.key} s={s} busy={busy} historico={dados!.historico}
        onPista={() => void mutarCena(() => pedirPista(lang, s.encontro.key))}
        onReconhecer={() => void mutarCena(() => escolherReconhecimento(lang, s.encontro.key))}
        onResponder={(r, entrada) => void acao(() => finalizarEncontro(lang, s.encontro.key, r, entrada))}
        onSair={fechar} onDireta={() => { void fecharEncontro(lang, s.encontro.key).catch(() => {}); direto() }} />
    </div>
  )
  const pedidos = dados && perfil ? encontrosPara(lang, fila, agora, { nivel: perfil.level, estado: dados.estado, historico: dados.historico, bonds: w, prov, inv }) : []
  const pessoas = [...new Set(pedidos.map(e => e.npc))]
  const feitas = contagem(dados?.estado, agora).total
  return (
    <div ref={raiz} className="grid gap-4">
      <section className="grid gap-2.5" aria-label="Pedidos de hoje">
        <header className="flex items-baseline justify-between gap-2 flex-wrap">
          <h3 className="display text-[18px]">Encontros de hoje</h3>
          <span className="text-muted text-[12.5px]">{feitas}/{MAX_DIA} pedidos iniciados</span>
        </header>
        {erro && <p role="alert" className="text-red text-[13px]">{erro}</p>}
        {!dados && !erro ? <p className="text-muted text-[13px]">Consultando os pedidos…</p> : !pedidos.length ? <p className="text-muted text-[13px]">Nenhum pedido combina com os cards vencidos e a rotina dos moradores agora.</p> : null}
        {pessoas.map(npc => {
          const ps = pedidos.filter(e => e.npc === npc), e = ps[0], p = WORLD_NPCS[npc]
          return <div key={npc} className="card p-3 grid gap-2" style={{ borderLeft: '3px solid var(--y)' }}>
            <div className="flex items-start gap-2">
              <Icon n="chat" size={23} />
              <div className="min-w-0"><p className="font-semibold">{p.nome} tem um pedido para você</p><p className="text-muted text-[12.5px]">{p.papel}</p></div>
            </div>
            <p className="flex gap-1.5 items-baseline text-[13px]"><Icon n="map" size={14} />{e.lugar} · {e.rotina}</p>
            {ps.length > 1 && <p className="text-muted text-[12px]">{ps.length} recados possíveis; um por vez.</p>}
            <button className="btn y" disabled={busy} onClick={() => void acao(() => abrirEncontro(e), d => { if (d.estado.sessao && !d.estado.sessao.resultado) falar(d.estado.sessao.encontro) })}>Ouvir o pedido</button>
          </div>
        })}
        <div className="card p-3 grid gap-2">
          <p className="font-semibold text-[14px]">{Math.max(0, fila.length - pedidos.length)} na revisão direta</p>
          <p className="text-[12.5px] text-muted">Os encontros são opcionais. Todos os cards da fila, inclusive os pedidos, continuam disponíveis em Cards.</p>
          <button className="btn sm ghost justify-self-start" onClick={direto}>Revisar direto →</button>
        </div>
        {Object.entries(w.bonds).filter(([npc, b]) => WORLD_NPCS[npc]?.lingua === lang && b.memoria.some(m => m.fato.startsWith('pedido-npc:'))).map(([npc]) =>
          <p key={npc} className="text-muted text-[12.5px] flex gap-1.5 items-baseline"><Icon n="check" size={14} /><span>{WORLD_NPCS[npc].nome} lembra que você ajudou com um recado.</span></p>)}
      </section>
      {children}
    </div>
  )
}
