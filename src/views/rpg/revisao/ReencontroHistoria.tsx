// Costura do Diário: o pack dirige a cena; o adaptador escolhe o card vencido;
// Encontro e runtime são exatamente os mesmos da aba Pessoas. Nenhuma nota aqui.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { L, queueFor } from '../../../state'
import { idle } from '../../../lib/store'
import type { Inventory } from '../../../lib/rpg/items'
import type { Provenance } from '../../../lib/rpg/provenance'
import { encontrosPara, momentoCurado, type MomentoRevisao } from '../../../lib/rpg/revisao/adaptador'
import { Encontro } from './Encontro'
import { abrirEncontro, carregarRevisao, escolherReconhecimento, fecharEncontro, finalizarEncontro, pedirPista, type DadosRevisao } from './runtime'

type Momento = NonNullable<ReturnType<typeof momentoCurado>>
export function ReencontroHistoria({ lang, momento, inv, prov, onRota, onDireta, children }: {
  lang: string; momento: Momento; inv: Inventory; prov: Provenance
  onRota: (edge: string) => boolean; onDireta: () => void; children: ReactNode
}) {
  const [dados, setDados] = useState<DadosRevisao | null>(null)
  const [carregando, setCarregando] = useState(lang === momento.lingua)
  const [busy, setBusy] = useState(false)
  const [erro, setErro] = useState('')
  const vivo = useRef(true), travado = useRef(false)
  const raiz = useRef<HTMLDivElement>(null)
  const doMomento = (d: DadosRevisao) => d.estado.sessao?.encontro.momento?.id === momento.id
  useEffect(() => {
    vivo.current = true
    let atual = true
    const preparar = async () => {
      if (lang !== momento.lingua || !L(lang)?.loaded) return
      await idle()
      let d = await carregarRevisao(lang)
      if (!atual) return
      if (!d.estado.sessao) {
        const e = encontrosPara(lang, queueFor(lang), Date.now(), {
          nivel: L(lang).prof.level, estado: d.estado, historico: d.historico, inv, prov,
          momento: { quest: momento.quest, no: momento.no } satisfies MomentoRevisao,
        })[0]
        if (e) d = await abrirEncontro(e)
      } else if (!doMomento(d)) {
        setErro('Há outro pedido em andamento em Pessoas. Você pode retomá-lo lá ou seguir a história sem nota.')
      }
      if (atual) setDados(doMomento(d) ? d : null)
    }
    preparar().catch(() => {
      // Falha de storage ou encontro que deixou de vencer não bloqueia a carta.
      if (atual) setErro('Vamos continuar com a anotação da primeira visita. Seus cards continuam disponíveis para revisão direta.')
    }).finally(() => { if (atual) setCarregando(false) })
    return () => { atual = false; vivo.current = false }
  }, [lang, momento.id])
  const s = dados?.estado.sessao
  useEffect(() => { raiz.current?.closest('.hud-win-b')?.scrollTo({ top: 0 }) }, [s?.encontro.key, !!s?.resultado])
  const executar = async (f: () => Promise<void>) => {
    if (travado.current) return
    travado.current = true; setBusy(true); setErro('')
    try { await f() }
    catch {
      if (vivo.current) {
        setErro('Não consegui confirmar a tentativa. Você pode tentar novamente ou só continuar a conversa.')
        const d = await carregarRevisao(lang).catch(() => null)
        if (vivo.current && d) setDados(doMomento(d) ? d : null)
      }
    } finally { travado.current = false; if (vivo.current) setBusy(false) }
  }
  const mudar = (f: () => Promise<DadosRevisao['estado']>) => void executar(async () => {
    await f()
    const d = await carregarRevisao(lang)
    if (vivo.current) setDados(doMomento(d) ? d : null)
  })
  if (carregando) return <p role="status" className="text-muted">A Frau Sommer prepara o cartão…</p>
  if (!s) return <>{erro && <p className="text-[13px] text-muted">{erro}</p>}{children}</>
  const key = s.encontro.key
  const continuar = () => void executar(async () => {
    // Primeiro salva a passagem. Se fechar/recarregar antes dela, o recibo do
    // runtime ainda permite retomar; depois dela, momentoAtivo impede reabrir.
    const edge = s.resultado?.grade && s.resultado.grade !== 1 ? momento.rotas.recuperacao : momento.rotas.esquecimento
    if (vivo.current && onRota(edge)) {
      await idle()
      await fecharEncontro(lang, key)
    }
  })
  return <div ref={raiz} className="grid gap-3">
    {erro && <p role="alert" className="text-red text-[13px]">{erro}</p>}
    <Encontro key={key} s={s} busy={busy} historico={dados!.historico}
      onPista={() => mudar(() => pedirPista(lang, key))}
      onReconhecer={() => mudar(() => escolherReconhecimento(lang, key))}
      onResponder={(resposta, entrada) => void executar(async () => {
        const d = await finalizarEncontro(lang, key, resposta, entrada)
        if (vivo.current) setDados(doMomento(d) ? d : null)
      })}
      onSair={continuar} onDireta={() => void executar(async () => {
        // Cards pode exibir a resposta. Abandona a tentativa pendente antes de ir
        // para lá, para não contabilizar depois uma produção supostamente independente.
        if (!s.resultado) await fecharEncontro(lang, key)
        if (vivo.current) onDireta()
      })} />
  </div>
}
