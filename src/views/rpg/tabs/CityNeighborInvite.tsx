// Cartão do convite opcional da vizinha do dominó na aba Cidade (RPG-23/28, issue #304).
// Toda a lógica de estado, rotina, memória em dois encontros e persistência fica em
// `src/lib/rpg/vizinhoConvite.ts`; este componente só liga leitores estáveis à UI.
// Sem custo em euro, sem exigência de nível, sem XP (D-84) e áudio só via host/navegador (`semServidor: true`).
import { useEffect, useState } from 'react'
import { app } from '../../../state'
import { speak } from '../../../lib/claude'
import { glossForLine } from '../../../lib/rpg/curriculum'
import { DOMINO_OPONENTE, ultimaPartida, type UltimaPartidaDomino } from '../../../lib/rpg/domino'
import type { ResidentesSave } from '../../../lib/rpg/residentes'
import { quandoPt } from '../../../lib/rpg/routines'
import { WORLD_NPCS, type Fala } from '../../../lib/rpg/stories'
import {
  decidirConvite,
  destinoCurtoPt,
  loadVizinhoConvite,
  registrarSegundoEncontro,
  saveVizinhoConvite,
  visaoEncontro,
  type DecisaoConvite,
  type VizinhoConviteSave,
} from '../../../lib/rpg/vizinhoConvite'
import { TapText } from '../../WordSheet'
import { Icon } from '../../world3d/hud/icons'

function FalaVizinho({
  fala,
  oponente,
  onAjuda,
}: {
  fala: Fala
  oponente: string
  onAjuda?: () => void
}) {
  const [traducao, setTraducao] = useState(false)
  const [glosa, setGlosa] = useState('')
  const glossFor = glossForLine('de', fala.de)
  const frase = 'text-[15.5px] leading-snug'
  return (
    <div className="grid gap-2 border-l-2 border-line pl-3">
      {app.global.current === 'de' ? (
        <TapText
          text={fala.de}
          code="de"
          glossFor={glossFor}
          className={frase}
          onWord={w => {
            onAjuda?.()
            const g = glossFor(w)
            setGlosa(g?.gloss ?? '')
            if (!g) setTraducao(true)
          }}
        />
      ) : (
        <p className={frase} lang="de">{fala.de}</p>
      )}
      {(traducao || glosa) && (
        <p className="text-[13px] text-muted" lang="pt-BR">
          {traducao ? fala.pt : glosa}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="btn sm ghost"
          onClick={() =>
            speak([{ text: fala.de, voice: `npc:${oponente}`, language: 'de' }], 'de', 1, undefined, { semServidor: true }).catch(() => {})
          }
        >
          <Icon n="sound" size={16} /> Ouvir
        </button>
        <button
          type="button"
          className="btn sm ghost"
          aria-pressed={traducao}
          onClick={() => {
            if (!traducao) onAjuda?.()
            setGlosa('')
            setTraducao(v => !v)
          }}
        >
          Tradução
        </button>
      </div>
    </div>
  )
}

function notaAposDecisao(decisao: DecisaoConvite): string {
  if (decisao === 'aceitar') return 'Combinado! Na próxima vez que encontrar Frau Keller, ela vai lembrar do passeio e da partida.'
  if (decisao === 'adiar') return 'Ficou para depois, sem pressa. Na próxima vez que conversarem, ela vai lembrar.'
  return 'Recusa respeitada, sem custo nem insistência. Na próxima vez que conversarem, ela vai lembrar.'
}

export function ConviteVizinhoCidade({
  residentes,
  agora: relogio,
}: {
  residentes: ResidentesSave | null
  agora: Date
}) {
  const [ultima, setUltima] = useState<UltimaPartidaDomino | null>(null)
  const [salvo, setSalvo] = useState<VizinhoConviteSave | null>(null)
  const [cena, setCena] = useState<'encontro' | 'respondeu' | null>(null)
  const [resposta, setResposta] = useState<{ decisao: DecisaoConvite; fala: Fala } | null>(null)
  const [assistida, setAssistida] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState('')
  // A conversa aberta fica no instante em que começou: o relógio da Cidade anda a cada minuto e trocava o
  // destino (café × Weinstube às 18h) e a fala com a conversa na tela.
  const [momento, setMomento] = useState<Date | null>(null)
  const agora = cena && momento ? momento : relogio

  useEffect(() => {
    let ativo = true
    Promise.all([ultimaPartida().catch(() => null), loadVizinhoConvite().catch(() => null)]).then(([u, st]) => {
      if (!ativo) return
      setUltima(u)
      setSalvo(st)
    })
    return () => { ativo = false }
  }, [])

  if (!ultima || !salvo) return null
  const visao = visaoEncontro(salvo, ultima, residentes, agora)
  if (!visao) return null

  const npc = WORLD_NPCS[visao.oponente]
  const nome = npc?.nome || 'Frau Keller'
  const papel = npc?.papel || 'sua vizinha'
  const { onde, emCasa, proximaSaida } = visao.rotina
  const destinoPt = visao.destino === 'cafe' ? 'ao café' : 'à Weinstube'

  const abrirConversa = async () => {
    setMomento(relogio)
    setErro('')
    setAssistida(false)
    setResposta(null)
    if (visao.fase === 'encontro-2') {
      setOcupado(true)
      try {
        const atualizado = await saveVizinhoConvite(st => registrarSegundoEncontro(st, ultima, relogio))
        setSalvo(atualizado)
        setCena('encontro')
      } catch {
        setErro('Não foi possível salvar a conversa. Tente de novo.')
      } finally {
        setOcupado(false)
      }
      return
    }
    setCena('encontro')
  }

  const decidir = async (decisao: DecisaoConvite) => {
    setOcupado(true)
    setErro('')
    try {
      let falaResposta: Fala | null = null
      const atualizado = await saveVizinhoConvite(st => {
        const res = decidirConvite(st, decisao, ultima, residentes, agora, assistida)
        falaResposta = res.resposta
        return res.st
      })
      setSalvo(atualizado)
      if (falaResposta) setResposta({ decisao, fala: falaResposta })
      setCena('respondeu')
    } catch {
      setErro('Não foi possível salvar sua resposta. Tente de novo.')
    } finally {
      setOcupado(false)
    }
  }

  const statusResumo = visao.fase === 'encontro-1'
    ? 'Ela quer conversar sobre a última partida de dominó e tem um convite gratuito na cidade.'
    : visao.decisao === 'aceitar'
      ? `Convite aceito · ${destinoCurtoPt(visao.destino)}.${visao.houveNovaPartida ? ' Nova partida registrada: a memória dela atualizou.' : ''}`
      : visao.decisao === 'adiar'
        ? `Convite deixado para depois · ${destinoCurtoPt(visao.destino)} (sem pressa).${visao.houveNovaPartida ? ' Nova partida registrada: a memória dela atualizou.' : ''}`
        : `Convite recusado · ela respeitou sua escolha e não insiste.${visao.houveNovaPartida ? ' Nova partida registrada: a memória dela atualizou.' : ''}`

  return (
    <section
      className="grid gap-2"
      aria-labelledby="cidade-vizinho-titulo"
      data-testid="cidade-vizinho-convite"
      data-fase={visao.fase}
    >
      <h3 id="cidade-vizinho-titulo" className="display text-[17px]">Vizinha na cidade</h3>
      <article className="card grid gap-3 p-3" aria-labelledby="cidade-vizinho-nome">
        <div>
          <h4 id="cidade-vizinho-nome" className="display text-[20px] leading-snug">{nome}</h4>
          <p className="text-[13px] text-muted">{papel} · {visao.resumoPartidaPt}</p>
        </div>

        <div className="grid gap-1 text-[13px]">
          <p className="flex items-start gap-1.5">
            <Icon n="map" size={16} />
            <span>
              <b>Agora</b> · {onde.faz}{!emCasa && `, ${onde.lugar.nome}`}{onde.ate ? `, até ${onde.ate.replace(':', 'h')}` : ''}.
            </span>
          </p>
          {proximaSaida && (
            <p className="text-muted">
              Pela cidade de novo {quandoPt(proximaSaida.data, agora)}, em {proximaSaida.lugar.nome}.
            </p>
          )}
          <p className="text-muted" role="status" data-testid="vizinho-convite-status">{statusResumo}</p>
        </div>

        {erro && <p className="text-[13px]" role="alert">{erro}</p>}

        {cena === 'respondeu' && resposta ? (
          <>
            <FalaVizinho
              key={`resp/${resposta.decisao}/${resposta.fala.de}`}
              fala={resposta.fala}
              oponente={visao.oponente || DOMINO_OPONENTE}
            />
            <p className="text-[13px] text-muted" role="status" data-testid="vizinho-convite-confirmacao">
              {notaAposDecisao(resposta.decisao)}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="btn sm ghost"
                disabled={ocupado}
                data-testid="vizinho-convite-fechar"
                onClick={() => { setCena(null); setResposta(null) }}
              >
                Encerrar conversa
              </button>
            </div>
          </>
        ) : cena === 'encontro' ? (
          <>
            <FalaVizinho
              key={`${visao.fase}/${visao.fala.de}`}
              fala={visao.fala}
              oponente={visao.oponente || DOMINO_OPONENTE}
              onAjuda={visao.opcoes.length > 0 ? () => setAssistida(true) : undefined}
            />
            <div className="flex flex-wrap gap-2">
              {visao.opcoes.includes('aceitar') && (
                <button
                  type="button"
                  className="btn sm y"
                  disabled={ocupado}
                  data-testid="vizinho-btn-aceitar"
                  onClick={() => decidir('aceitar')}
                >
                  {visao.fase === 'encontro-1' ? `Aceitar: ir ${destinoPt}` : `Aceitar agora: ir ${destinoPt}`}
                </button>
              )}
              {visao.opcoes.includes('adiar') && (
                <button
                  type="button"
                  className="btn sm"
                  disabled={ocupado}
                  data-testid="vizinho-btn-adiar"
                  onClick={() => decidir('adiar')}
                >
                  Deixar para depois
                </button>
              )}
              {visao.opcoes.includes('recusar') && (
                <button
                  type="button"
                  className="btn sm ghost"
                  disabled={ocupado}
                  data-testid="vizinho-btn-recusar"
                  onClick={() => decidir('recusar')}
                >
                  Recusar convite
                </button>
              )}
              {visao.podeProporPorIniciativa && (
                <button
                  type="button"
                  className="btn sm ghost"
                  disabled={ocupado}
                  data-testid="vizinho-btn-iniciativa"
                  onClick={() => decidir('aceitar')}
                >
                  Propor você mesmo ir {destinoPt}
                </button>
              )}
              <button
                type="button"
                className="btn sm ghost"
                disabled={ocupado}
                data-testid="vizinho-convite-fechar"
                onClick={() => setCena(null)}
              >
                Encerrar conversa
              </button>
            </div>
          </>
        ) : (
          <button
            type="button"
            className="btn sm justify-self-start"
            disabled={ocupado}
            data-testid="vizinho-convite-abrir"
            onClick={abrirConversa}
          >
            <Icon n="chat" size={16} /> {emCasa ? `Tocar a campainha (${nome})` : `Conversar com ${nome}`}
          </button>
        )}
      </article>
    </section>
  )
}
