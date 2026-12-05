// O forno na aba Ofício. O estado da encomenda não depende da montagem desta tela nem da rede;
// pedido, ficha de preparo, opções, prova e resposta são conteúdo autoral do motor/casos.
import { useEffect, useRef, useState } from 'react'
import { logEvent, type LearningEvent } from '../../../lib/events'
import { count, type Inventory } from '../../../lib/rpg/items'
import type { PilotLevel } from '../../../lib/rpg/pilot'
import { WORLD_CATALOG, WORLD_NPCS, type Fala } from '../../../lib/rpg/stories'
import { ENCOMENDAS } from '../../../lib/rpg/fornoCasos'
import {
  abrirEncomenda, assar, BONUS_AVENTAL, comparar, conferir, CUSTO_REFAZER, desfechoNome,
  encomendasDoDia, escolher, entregar, fatoForno, fornadaCerta, lerPedido, nivelAjuda, operacaoForno, pagamento,
  pedirAjuda, provasDaFornada, recuperar, renovarForno, voltarAoForno,
  type Encomenda, type AndamentoForno, type AlvoAjuda, type NivelAjuda, type Forno, type ResultadoForno,
} from '../../../lib/rpg/forno'
import { gravarEfeitosForno, loadForno, saveForno } from '../../../lib/rpg/fornoSave'

interface Props {
  inv: Inventory
  dia: number
  nivel: PilotLevel
  onInv: (inv: Inventory, c: Encomenda, resultado: ResultadoForno) => Promise<boolean>
  onLembrar: (npc: string, fato: string, dia: number) => Promise<boolean>
  onEvidencia: (e: LearningEvent) => void
}
const nomesEtapa: Record<AndamentoForno['etapa'], string> = {
  pedido: 'Ler pedido', escolher: 'Preparar', assar: 'Assar', assada: 'Fornada pronta',
  conferir: 'Conferir', conferida: 'Fornada conferida', entregue: 'Entrega',
}
const nomesAjuda = ['', 'dica em português', 'glosa', 'Frau Hug aponta a resposta'] as const
const nomeAlvo = (alvo: AlvoAjuda) => alvo === 'conferencia' ? 'Conferência' : alvo === 'recuperacao' ? 'Recuperação' : `Decisão ${alvo + 1}`

function Texto({ fala, glosa }: { fala: Fala; glosa: boolean }) {
  return <div className="grid gap-0.5 min-w-0">
    <p lang="de" className="text-[16px] leading-snug">{fala.de}</p>
    {glosa && <p className="text-[13px] text-muted">{fala.pt}</p>}
  </div>
}

export function FornoView({ inv, dia, nivel, onInv, onLembrar, onEvidencia }: Props) {
  const [f, setF] = useState<Forno | null>(null)
  const [msg, setMsg] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const entregando = useRef(false)
  const montado = useRef(false)
  const foco = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    let vivo = true
    montado.current = true
    loadForno().then(x => {
      if (!vivo) return
      const n = renovarForno(ENCOMENDAS, x, dia)
      setF(n)
      if (n !== x) void saveForno(n)
    })
    return () => { vivo = false; montado.current = false }
  }, [dia])
  const c = ENCOMENDAS.find(x => x.id === f?.ativa)
  const a = c && f?.andamento[c.id]
  // Ao trocar etapa/decisão, concluir a gravação ou revelar nova ajuda, restaura o foco no conteúdo.
  // Também ao voltar à lista, para não deixar o teclado no mundo 3D atrás do diálogo.
  const pronto = f !== null
  useEffect(() => { if (pronto) foco.current?.focus() }, [pronto, f?.ativa, a?.etapa, a?.escolhas.length, a?.ajudas, a?.resultado?.confirmada])
  if (!f) return <p className="text-muted" role="status">Abrindo o forno…</p>
  const avental = count(inv, 'pad-schuerze') > 0
  const pendente = ENCOMENDAS.find(x => {
    const r = f.andamento[x.id]?.resultado
    return r && !r.confirmada
  })
  const gravar = (n: Forno) => {
    if (n === f || entregando.current) return
    setMsg('')
    setF(n)
    void saveForno(n).then(ok => { if (!ok) setMsg('Não foi possível gravar a etapa. Confira o armazenamento do jogo.') })
  }

  async function fechar(caso: Encomenda) {
    if (!f || entregando.current) return
    const r = entregar(f, inv, WORLD_CATALOG, caso, dia)
    if (r.ok === false) { setMsg(r.motivo); return }
    if (r.resultado.confirmada) return
    entregando.current = true
    setOcupado(true)
    setMsg('')
    const n = r.f.andamento[caso.id]
    // Primeiro grava a intenção de entrega; depois carteira, memória e evidência. Se a página
    // fechar entre documentos, a intenção não muda e "Retomar entrega" usa a mesma operação.
    setF(r.f)
    try {
      const final = await gravarEfeitosForno(r.f, caso, async () => {
        // Se saiu do forno enquanto a intenção gravava, retoma com o inventário atual ao voltar.
        if (!montado.current) return false
        // Mesmo se a operação já estiver aplicada em memória, a gravação anterior pode ter falhado.
        const ok = await Promise.all([
          onInv(r.inv, caso, r.resultado),
          onLembrar(caso.cliente, fatoForno(caso, r.resultado.desfecho), r.resultado.dia),
        ])
        return ok.every(Boolean)
      }, () => {
        const e = logEvent({
          id: operacaoForno(r.f, caso, 'evidencia'),
          kind: 'roleplay_turn', result: 'done', modality: 'read', src: 'rpg',
          item: `forno/${caso.id}`, hints: n.ajudas.reduce((total, h) => total + h.nivel, 0),
          meta: {
            rpg: 'forno', tipo: r.resultado.evidencia, nivel: n.nivel,
            desfecho: r.resultado.desfecho, tentativas: n.recuperou ? 2 : 1,
            unidades: r.resultado.desfecho === 'ruim-entregue' ? '' : caso.unidades.join(','),
          },
        }, 'de')
        if (!e) return false
        onEvidencia(e)
        return true
      })
      if (final) setF(final)
      else setMsg('Ainda não foi possível registrar a entrega. Você pode retomar sem pagar ou receber duas vezes.')
    } catch {
      setMsg('Ainda não foi possível registrar a entrega. Você pode retomar sem pagar ou receber duas vezes.')
    } finally {
      entregando.current = false
      setOcupado(false)
    }
  }

  const aviso = msg && <p className="text-[13px] rounded-lg border p-2" role="status">{msg}</p>
  if (pendente) return <section className="card p-3 grid gap-2" aria-busy={ocupado}>
    <h3 className="display text-[17px]" tabIndex={-1} ref={foco}>Registrando a entrega</h3>
    <p className="text-[14px]" role="status">A encomenda de {WORLD_NPCS[pendente.cliente].nome} já tem um resultado. Falta confirmar o registro da entrega.</p>
    {!ocupado && <button className="btn" onClick={() => void fechar(pendente)}>Retomar entrega</button>}
    {aviso}
  </section>

  if (!c || !a) return <section className="grid gap-3">
    <div>
      <h3 className="display text-[19px]" tabIndex={-1} ref={foco}>Encomenda no forno</h3>
      <p className="text-[13.5px]">Leia os pedidos em alemão, prepare a fornada pela receita da Frau Hug e confira antes de entregar. Se algo sair errado, a padaria tem massa de reserva: você pode assar de novo sem gastar nada.</p>
    </div>
    <p className="text-[12.5px] text-muted">
      Rodada {f.rodada} · {ENCOMENDAS.filter(x => f.andamento[x.id]?.resultado).length}/{ENCOMENDAS.length} entregas. O trabalho espera você: outra rodada abre em um novo dia jogado após concluir estas encomendas.
    </p>
    <p className="text-[12.5px] border rounded-lg p-2">{avental
      ? `Seu avental da padaria garante +${BONUS_AVENTAL} € por entrega aceita.`
      : `O avental da história “Uma madrugada na padaria” aumenta o salário em ${BONUS_AVENTAL} €, mas não é necessário.`}</p>
    <div className="grid gap-2">
      <h4 className="text-[14px] font-semibold">Encomendas do dia</h4>
      {encomendasDoDia(ENCOMENDAS, dia, f).map(x => {
        const st = f.andamento[x.id]
        return <button key={x.id} className="btn ghost text-left justify-start min-w-0 !whitespace-normal py-2" onClick={() => gravar(abrirEncomenda(f, x, nivel))}>
          <span className="min-w-0">
            <b>{WORLD_NPCS[x.cliente].nome}</b> · <span lang="de">{x.titulo.de}</span>
            <span className="block text-[12.5px] text-muted">{x.titulo.pt} · {st?.resultado ? `${desfechoNome[st.resultado.desfecho]} · ${st.resultado.paga} €` : st ? nomesEtapa[st.etapa] : `${pagamento(x, 'certa', avental)} € se aceita`}</span>
          </span>
        </button>
      })}
    </div>
    {aviso}
  </section>

  const idx = a.escolhas.length
  const d = c.decisoes[a.etapa === 'pedido' ? 0 : idx]
  const alvo = a.etapa === 'pedido' ? 0 : idx
  const ajuda = d ? nivelAjuda(a, alvo) : 0
  const glosaReceita = a.ajudas.some(h => typeof h.alvo === 'number' && h.nivel >= 2)
  const conferindo = a.etapa === 'conferir' || a.etapa === 'conferida'
  const certa = fornadaCerta(c, a)
  const r = a.resultado
  const ajudaProva = nivelAjuda(a, 'conferencia')
  const proximaAjuda = (alvo: AlvoAjuda, n: number) => gravar(pedirAjuda(f, c, alvo, Math.min(3, n + 1) as NivelAjuda))
  const mostrarGlosa = a.etapa === 'pedido' || a.etapa === 'escolher'
  const ajudaBtn = (alvo: AlvoAjuda, n: number) => n < (a.etapa === 'pedido' ? 2 : 3) && <button className="btn sm ghost justify-self-start" onClick={() => proximaAjuda(alvo, n)}>
    {n === 0 ? 'Ajuda 1 · Dica em português' : n === 1 ? 'Ajuda 2 · Mostrar glosa' : 'Ajuda 3 · Perguntar à Frau Hug'}
  </button>

  return <section className="grid gap-3 min-w-0">
    <button className="btn sm ghost justify-self-start" onClick={() => gravar(voltarAoForno(f))}>← Encomendas do dia</button>
    <div>
      <h3 className="display text-[19px]" tabIndex={-1} ref={foco}>{WORLD_NPCS[c.cliente].nome} · {c.titulo.pt}</h3>
      <p className="text-[12.5px] text-muted" role="status">{nomesEtapa[a.etapa]}{a.etapa === 'escolher' ? ` · ${idx + 1}/${c.decisoes.length}` : ''} · Alemão {a.nivel}</p>
    </div>
    {!r && <>
      <div className="card p-3 grid gap-2">
        <h4 className="text-[14px] font-semibold">Pedido do cliente</h4>
        <Texto fala={c.pedido[a.nivel]} glosa={glosaReceita || ajudaProva >= 2} />
        {a.etapa !== 'pedido' && <>
          <h4 className="text-[14px] font-semibold mt-1">Cartão de instruções da Frau Hug</h4>
          <Texto fala={c.instrucao[a.nivel]} glosa={glosaReceita || ajudaProva >= 2} />
        </>}
        {mostrarGlosa && ajuda >= 1 && <p className="text-[13px] border rounded-lg p-2" role="status">{a.etapa === 'pedido' ? 'Leia os números e as palavras do pedido. O cartão da padaria vai indicar como preparar.' : d?.dica}</p>}
        {a.etapa === 'escolher' && d && ajuda >= 3 && <div className="rounded-lg border p-2 text-[13px]" role="status">
          <b>Frau Hug aponta: </b><span lang="de">{d.opcoes[d.certa].de}</span> · {d.opcoes[d.certa].pt}
        </div>}
        {mostrarGlosa && ajudaBtn(alvo, ajuda)}
        {a.etapa === 'pedido' && <button className="btn justify-self-start" onClick={() => gravar(lerPedido(f, c))}>Ler cartão e preparar</button>}
      </div>
      {a.escolhas.length > 0 && !a.recuperou && <div className="text-[13px]">
        <b>Você separou:</b> <span lang="de">{a.escolhas.map((o, i) => c.decisoes[i].opcoes[o].de).join(' · ')}</span>
      </div>}
      {a.etapa === 'escolher' && d && <div className="card p-3 grid gap-2">
        <h4 className="text-[15px] font-semibold">{d.pergunta}</h4>
        <div className="grid grid-cols-2 gap-2">
          {d.opcoes.map((o, i) => <button key={i} className="btn ghost min-w-0 !whitespace-normal !px-2 min-h-[48px]" onClick={() => gravar(escolher(f, c, idx, i === 0 ? 0 : 1))}>
            <span className="min-w-0"><span lang="de">{o.de}</span>{glosaReceita && <span className="block text-[12.5px] text-muted">{o.pt}</span>}</span>
          </button>)}
        </div>
      </div>}
      {a.etapa === 'assar' && <button className="btn justify-self-start" onClick={() => gravar(assar(f, c))}>Assar a fornada</button>}
      {a.recuperou && <div className="card p-3 grid gap-1">
        <b className="text-[14px]">Uma segunda fornada, da reserva</b>
        <Texto fala={c.recuperacao[a.nivel]} glosa />
        <p className="text-[12.5px] text-muted">Tempo de trabalho extra: −{CUSTO_REFAZER} € do salário, nada da sua carteira.</p>
      </div>}
      {a.etapa === 'assada' && <div className="card p-3 grid gap-2">
        <p className="text-[14px]">A fornada saiu do forno. Compare a contagem e a ficha com o pedido antes de entregá-la.</p>
        <button className="btn" onClick={() => gravar(conferir(f, c))}>Conferir a fornada</button>
        <button className="btn ghost" onClick={() => void fechar(c)}>Entregar sem conferir</button>
        <p className="text-[12.5px] text-muted">O cliente pode recusar uma entrega sem conferência.</p>
      </div>}
      {conferindo && <div className="card p-3 grid gap-2">
        <h4 className="text-[15px] font-semibold">Conferência da fornada {a.recuperou ? 'de reserva' : ''}</h4>
        {provasDaFornada(c, a).map((p, i) => <Texto key={i} fala={p} glosa={ajudaProva >= 2 || a.etapa === 'conferida'} />)}
        {a.etapa === 'conferir' ? <>
          {ajudaProva >= 1 && <p className="text-[13px] border rounded-lg p-2">Compare cada número e ingrediente da ficha com o pedido e o cartão.</p>}
          {ajudaProva >= 3 && <p className="text-[13px]"><b>Frau Hug:</b> {certa ? 'Está de acordo com o pedido.' : 'Algo na fornada não corresponde ao pedido.'}</p>}
          {ajudaBtn('conferencia', ajudaProva)}
          <p className="text-[14px]">A fornada corresponde ao pedido e às instruções?</p>
          <div className="grid grid-cols-2 gap-2">
            <button className="btn min-w-0 !whitespace-normal" onClick={() => gravar(comparar(f, c, true))}>Sim, corresponde</button>
            <button className="btn min-w-0 !whitespace-normal" onClick={() => gravar(comparar(f, c, false))}>Não corresponde</button>
          </div>
        </> : <>
          <p className="text-[14px]" role="status"><b>{certa ? 'A fornada está certa.' : 'A fornada não corresponde à encomenda.'}</b>{a.comparou !== certa ? ' A Frau Hug corrigiu sua comparação.' : ' Sua conferência está correta.'}</p>
          {c.decisoes.map((dec, i) => <div key={i} className="text-[13px]"><span>{dec.pergunta} </span><b lang="de">{dec.porque[a.nivel].de}</b><span className="block text-muted">{dec.porque[a.nivel].pt}</span></div>)}
          {certa ? <button className="btn" onClick={() => void fechar(c)}>Entregar ({pagamento(c, a.recuperou ? 'recuperada' : 'certa', avental)} €)</button> : <>
            <button className="btn !whitespace-normal" onClick={() => gravar(recuperar(f, c))}>Refazer com a reserva da Frau Hug (0 € de custo)</button>
            <p className="text-[12.5px] text-muted">A nova fornada leva mais tempo de trabalho: −{CUSTO_REFAZER} € do salário. Nenhum insumo da sua bolsa.</p>
            <button className="btn ghost" onClick={() => void fechar(c)}>Entregar mesmo assim</button>
          </>}
        </>}
      </div>}
    </>}
    {r && <div className="card p-3 grid gap-2">
      <h4 className="display text-[18px]" aria-live="polite">{desfechoNome[r.desfecho]} · {r.paga} €</h4>
      <Texto fala={c.respostas[r.desfecho][a.nivel]} glosa />
      <p className="text-[13px]">{r.desfecho === 'ruim-entregue'
        ? 'O cliente recusou e a Frau Hug assumiu o pedido. Você pode seguir para a próxima encomenda.'
        : `Entrega aceita. ${r.avental ? `+${BONUS_AVENTAL} € do avental. ` : ''}${a.recuperou ? `−${CUSTO_REFAZER} € pelo tempo extra. ` : ''}O cartão da padaria fica na Bolsa.`}</p>
      <p className="text-[13px] font-semibold">Evidência {r.evidencia} · {a.ajudas.length ? 'Ajuda registrada' : 'Sem ajuda solicitada'}</p>
      {a.ajudas.length > 0 && <ul className="grid gap-1 text-[13px]">{a.ajudas.map(h => <li key={h.alvo}>{nomeAlvo(h.alvo)}: nível {h.nivel} — {h.alvo === 'recuperacao' ? 'Frau Hug orienta a nova fornada' : nomesAjuda[h.nivel]}</li>)}</ul>}
      {(a.comparouErrado || r.desfecho === 'ruim-entregue' || a.recuperou) && <p className="text-[12.5px] text-muted">Houve erro, falta de conferência ou nova fornada: não conta como acerto independente.</p>}
      <div className="grid gap-1 border-t pt-2">
        <b className="text-[13px]">Primeira fornada e o porquê</b>
        {c.decisoes.map((dec, i) => <div key={i} className="text-[13px]">
          <span lang="de">{dec.opcoes[a.escolhas[i]].de}</span> — {a.escolhas[i] === dec.certa ? 'certo' : 'incorreto'}. <span lang="de">{dec.porque[a.nivel].de}</span><span className="block text-muted">{dec.porque[a.nivel].pt}</span>
        </div>)}
      </div>
      <p className="text-[12.5px] text-muted">O cliente lembra desta entrega na aba Pessoas.</p>
      <button className="btn justify-self-start" onClick={() => gravar(voltarAoForno(f))}>Voltar à padaria</button>
    </div>}
    {aviso}
  </section>
}
