// Partida de dominó de bloqueio na sala de casa com a vizinha Frau Keller (DC-8, RPG-04/23).
// Regras e oponente local determinístico ficam em src/lib/rpg/domino.ts; esta tela só desenha,
// captura toque/clique/teclado, salva a cada lance em `rpg/casa/domino` e avisa a memória do vínculo.
// Sem custo de euro/item (revanche gratuita), sem API paga (áudio só pelo `speak` do host) e sem XP (D-84).
import { useEffect, useMemo, useRef, useState } from 'react'
import { app } from '../../../state'
import { speak } from '../../../lib/claude'
import { Icon } from '../../world3d/hud/icons'
import { TapText } from '../../WordSheet'
import { glossForLine } from '../../../lib/rpg/curriculum'
import { WORLD_NPCS } from '../../../lib/rpg/stories'
import {
  DOMINO_OPONENTE,
  atualizarPersistido,
  encerrarNoMeio,
  fatoMemoriaDomino,
  iniciarOuRetomar,
  jogarPedra,
  lancesValidos,
  loadDomino,
  passarVez,
  pontas,
  pontasValidasPara,
  precisaEscolherPonta,
  revanche,
  saveDomino,
  simularPontas, teclaDoDomino,
  somaPontos,
  turnoOponente,
  type DominoPartida,
  type DominoPersistido,
  type Pedra,
  type Ponta,
  type ResultadoDomino,
} from '../../../lib/rpg/domino'
import './domino.css'

const today = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// Posições dos pontos (pips) numa metade 24×24 da pedra de dominó.
const PIPS_V: Record<number, [number, number][]> = {
  0: [],
  1: [[12, 12]],
  2: [[6.5, 6.5], [17.5, 17.5]],
  3: [[6.5, 6.5], [12, 12], [17.5, 17.5]],
  4: [[6.5, 6.5], [17.5, 6.5], [6.5, 17.5], [17.5, 17.5]],
  5: [[6.5, 6.5], [17.5, 6.5], [12, 12], [6.5, 17.5], [17.5, 17.5]],
  6: [[6.5, 5.5], [17.5, 5.5], [6.5, 12], [17.5, 12], [6.5, 18.5], [17.5, 18.5]],
}

const PIPS_H: Record<number, [number, number][]> = {
  ...PIPS_V,
  6: [[5.5, 6.5], [12, 6.5], [18.5, 6.5], [5.5, 17.5], [12, 17.5], [18.5, 17.5]],
}

function DominoTileSvg({
  a,
  b,
  orientation,
  size = 'hand',
}: {
  a: number
  b: number
  orientation: 'v' | 'h'
  size?: 'hand' | 'board' | 'mini'
}) {
  const horiz = orientation === 'h'
  const w = horiz ? 50 : 26
  const h = horiz ? 26 : 50
  const scale = size === 'hand' ? 1.55 : size === 'board' ? 1.0 : 0.84
  const pips = horiz ? PIPS_H : PIPS_V
  const pA = pips[a] || []
  const pB = pips[b] || []
  return (
    <svg
      className="dom-tile-svg"
      width={Math.round(w * scale)}
      height={Math.round(h * scale)}
      viewBox={`0 0 ${w} ${h}`}
      aria-hidden="true"
    >
      <rect x="0.75" y="0.75" width={w - 1.5} height={h - 1.5} rx="4.2" fill="#fffdf6" stroke="#c8bda7" strokeWidth="1.4" />
      <rect x="1.5" y={h - 2.4} width={w - 3} height="1.6" rx="0.8" fill="#dfd5c0" />
      {horiz ? (
        <>
          <line x1="25" y1="3.5" x2="25" y2="22.5" stroke="#b9ab90" strokeWidth="1.2" strokeLinecap="round" />
          <circle cx="25" cy="13" r="1.15" fill="#b48a3e" />
        </>
      ) : (
        <>
          <line x1="3.5" y1="25" x2="22.5" y2="25" stroke="#b9ab90" strokeWidth="1.2" strokeLinecap="round" />
          <circle cx="13" cy="25" r="1.15" fill="#b48a3e" />
        </>
      )}
      {pA.map(([cx, cy], i) => (
        <circle key={`a${i}`} cx={cx + 1} cy={cy + 1} r="2.25" fill="#1c1915" />
      ))}
      {pB.map(([cx, cy], i) => (
        <circle key={`b${i}`} cx={cx + (horiz ? 25 : 1)} cy={cy + (horiz ? 1 : 25)} r="2.25" fill="#1c1915" />
      ))}
    </svg>
  )
}

function tituloResultado(r: ResultadoDomino | null, nomeOp: string): string {
  switch (r) {
    case 'jogador-bateu': return 'Você bateu e venceu a partida!'
    case 'oponente-bateu': return `${nomeOp} bateu e venceu esta rodada.`
    case 'bloqueio-jogador': return 'Bloqueio! Você venceu com menos pontos.'
    case 'bloqueio-oponente': return `Bloqueio! ${nomeOp} venceu com menos pontos.`
    case 'bloqueio-empate': return 'Bloqueio com empate exato nos pontos!'
    case 'saiu': return 'Partida encerrada antes do fim.'
    default: return ''
  }
}

export function Domino({
  onVoltar,
  onLembrar,
}: {
  onVoltar: () => void
  onLembrar?: (npc: string, fato: string) => void
}) {
  const [pers, setPers] = useState<DominoPersistido | null>(null)
  const [selecionada, setSelecionada] = useState<string | null>(null)
  const [mostrarTrad, setMostrarTrad] = useState(false)
  const [aviso, setAviso] = useState<string | null>(null)
  const lembradoRef = useRef<string | null>(null)
  const pickerLeftRef = useRef<HTMLButtonElement | null>(null)
  const handRefs = useRef<(HTMLButtonElement | null)[]>([])

  const nomeOp = WORLD_NPCS[DOMINO_OPONENTE]?.nome || 'Frau Keller'
  const deOp = nomeOp.startsWith('Frau ') ? `da ${nomeOp}` : nomeOp.startsWith('Herr ') ? `do ${nomeOp}` : `de ${nomeOp}`
  const tappable = app.global.current === 'de'

  // Carrega ou inicia partida ao abrir (se havia partida em andamento, retoma exatamente de onde parou).
  useEffect(() => {
    let ativo = true
    loadDomino().then(d0 => {
      if (!ativo) return
      const d = iniciarOuRetomar(d0, today())
      if (d !== d0) saveDomino(d)
      setPers(d)
    })
    return () => { ativo = false }
  }, [])

  const atual = pers?.atual || null

  // Grava e registra memória do vizinho sempre que a partida termina (bater, bloqueio ou saída no meio).
  const aplicarPartida = (base: DominoPersistido, p2: DominoPartida) => {
    const next = atualizarPersistido(base, p2, today())
    setPers(next)
    saveDomino(next)
    if (p2.fase === 'encerrada' && p2.resultado) {
      const chave = `${p2.seed}:${p2.rodada}:${p2.resultado}`
      if (lembradoRef.current !== chave) {
        lembradoRef.current = chave
        onLembrar?.(p2.oponente, fatoMemoriaDomino(p2.resultado))
      }
    }
  }

  // Turno automático e determinístico da Frau Keller após uma breve pausa natural.
  useEffect(() => {
    if (!pers || !atual || atual.fase !== 'jogando' || atual.vez !== 'oponente') return
    const timer = setTimeout(() => {
      const p2 = turnoOponente(atual)
      aplicarPartida(pers, p2)
    }, 450)
    return () => clearTimeout(timer)
  }, [pers, atual?.fase, atual?.vez, atual?.turno])

  // Move foco para a escolha de ponta quando o jogador seleciona pedra que serve nas duas pontas.
  useEffect(() => {
    if (selecionada) pickerLeftRef.current?.focus()
  }, [selecionada])

  const abertas = useMemo(() => (atual ? pontas(atual.mesa) : null), [atual?.mesa])
  const validos = useMemo(() => (atual && atual.vez === 'jogador' ? lancesValidos(atual, 'jogador') : []), [atual])
  const validosPorPedra = useMemo(() => {
    const m = new Map<string, Ponta[]>()
    if (atual && atual.fase === 'jogando' && atual.vez === 'jogador') {
      for (const p of atual.maoJogador) m.set(p.id, pontasValidasPara(atual, p.id, 'jogador'))
    }
    return m
  }, [atual])

  const pedraSel: Pedra | null = useMemo(
    () => (selecionada && atual ? atual.maoJogador.find(p => p.id === selecionada) || null : null),
    [selecionada, atual?.maoJogador],
  )

  const podePassar = !!atual && atual.fase === 'jogando' && atual.vez === 'jogador' && validos.length === 0

  const executarLance = (pedraId: string, ponta: Ponta) => {
    if (!pers || !atual || atual.fase !== 'jogando' || atual.vez !== 'jogador') return
    const r = jogarPedra(atual, pedraId, ponta)
    if (r.ok === false) { setAviso(r.motivo); return }
    setSelecionada(null)
    setAviso(null)
    aplicarPartida(pers, r.st)
  }

  const tocarPedra = (pedra: Pedra) => {
    if (!atual || atual.fase !== 'jogando' || atual.vez !== 'jogador') return
    const pts = validosPorPedra.get(pedra.id) || []
    if (!pts.length) return
    if (precisaEscolherPonta(atual, pedra.id)) {
      setSelecionada(cur => (cur === pedra.id ? null : pedra.id))
      setAviso(null)
      return
    }
    executarLance(pedra.id, pts[0])
  }

  const executarPasse = () => {
    if (!pers || !atual || !podePassar) return
    const r = passarVez(atual)
    if (r.ok === false) { setAviso(r.motivo); return }
    setSelecionada(null)
    setAviso(null)
    aplicarPartida(pers, r.st)
  }

  const encerrarAgora = () => {
    if (!pers || !atual || atual.fase !== 'jogando') return
    setSelecionada(null)
    setAviso(null)
    aplicarPartida(pers, encerrarNoMeio(atual))
  }

  const pedirRevanche = () => {
    if (!pers) return
    setSelecionada(null)
    setAviso(null)
    const next = revanche(pers, today())
    setPers(next)
    saveDomino(next)
  }

  // Atalhos de teclado: E/← (ponta esquerda), D/→ (ponta direita), Esc (cancelar seleção), P (passar), 1-7 (pedra da mão).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      const k = e.key.toLowerCase()
      // Com a mesa aberta, as teclas do dominó não chegam ao HUD do mundo (1–5 abriam a sala de treino por trás).
      if (teclaDoDomino(k)) e.stopPropagation()
      if (!atual || atual.fase !== 'jogando' || atual.vez !== 'jogador') return
      if (e.repeat) return
      if (selecionada && pedraSel) {
        if (k === 'escape') { e.preventDefault(); e.stopPropagation(); setSelecionada(null); return }
        if (k === 'e' || k === 'arrowleft') { e.preventDefault(); executarLance(pedraSel.id, 'esq'); return }
        if (k === 'd' || k === 'arrowright') { e.preventDefault(); executarLance(pedraSel.id, 'dir'); return }
      }
      if (k === 'p' && podePassar) {
        e.preventDefault()
        executarPasse()
        return
      }
      if (/^[1-7]$/.test(k)) {
        const ix = Number(k) - 1
        const pedra = atual.maoJogador[ix]
        if (pedra && (validosPorPedra.get(pedra.id)?.length || 0) > 0) {
          e.preventDefault()
          tocarPedra(pedra)
        }
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  })

  if (!pers || !atual) return <p className="text-muted">Arrumando a mesa de dominó…</p>

  // semServidor: só a voz do host ou do navegador; as falas com contagem nunca viram frase paga no servidor.
  const ouvir = (de: string) => speak([{ text: de, voice: `npc:${atual.oponente}`, language: 'de' }], 'de', 1, undefined, { semServidor: true }).catch(() => {})
  const simEsq = pedraSel ? simularPontas(atual.mesa, pedraSel, 'esq') : null
  const simDir = pedraSel ? simularPontas(atual.mesa, pedraSel, 'dir') : null
  const ultimaJogadaId = atual.ultimoEvento.tipo === 'jogou' ? atual.ultimoEvento.pedra : null
  const pontosJog = somaPontos(atual.maoJogador)
  const pontosOp = somaPontos(atual.maoOponente)
  const monteFechado = 28 - atual.maoJogador.length - atual.maoOponente.length - atual.mesa.length

  const moverFocoMao = (ix: number, delta: number) => {
    const n = atual.maoJogador.length
    if (!n) return
    for (let step = 1; step <= n; step++) {
      const next = (ix + delta * step + n) % n
      const el = handRefs.current[next]
      if (el && !el.disabled) { el.focus(); return }
    }
  }

  return (
    <div className="dom-wrap" data-testid="domino-view">
      <div className="dom-head">
        <button type="button" className="btn sm ghost" onClick={onVoltar}>← Casa</button>
        <div className="dom-score" aria-label="Placar da sessão">
          <span>Você <b>{pers.placar.jogador}</b></span>
          <span className="text-muted">×</span>
          <span><b>{pers.placar.oponente}</b> {nomeOp}</span>
          {pers.placar.empates > 0 && <span className="text-muted">· {pers.placar.empates} emp.</span>}
        </div>
        {atual.fase === 'jogando' && (
          <button type="button" className="btn sm ghost" onClick={encerrarAgora}>Encerrar</button>
        )}
      </div>

      {/* Oponente: contagem de pedras + fala natural em alemão com tradução opcional */}
      <section className="dom-npc" aria-label={`Oponente: ${nomeOp}`}>
        <div className="dom-npc-top">
          <div>
            <b className="text-[14.5px]">{nomeOp}</b>
            <span className="text-[12.5px] text-muted"> · dominó de bloqueio · rodada {atual.rodada}</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="dom-backs" aria-hidden="true">
              {atual.maoOponente.map(p => <span key={p.id} className="dom-back" />)}
            </div>
            <span className="text-[12.5px] font-semibold num" data-testid="domino-op-count">
              {atual.maoOponente.length} {atual.maoOponente.length === 1 ? 'pedra' : 'pedras'}
            </span>
          </div>
        </div>

        <div>
          {tappable
            ? <TapText text={atual.fala.de} glossFor={glossForLine('de', atual.fala.de) as any} className="text-[15.5px] leading-snug" />
            : <p lang="de" className="text-[15.5px] leading-snug">{atual.fala.de}</p>}
          {mostrarTrad && <p className="text-[13px] text-muted mt-1">{atual.fala.pt}</p>}
          <div className="flex flex-wrap gap-2 mt-2">
            <button type="button" className="btn sm" onClick={() => ouvir(atual.fala.de)}>
              <Icon n="sound" size={15} /> Ouvir
            </button>
            <button
              type="button"
              className="btn sm ghost"
              aria-pressed={mostrarTrad}
              onClick={() => setMostrarTrad(v => !v)}
            >
              {mostrarTrad ? 'Ocultar tradução' : 'Mostrar tradução'}
            </button>
          </div>
        </div>
      </section>

      {/* Mesa com a cadeia e as duas pontas */}
      <section className="dom-table" aria-label="Mesa do dominó">
        <div className="dom-table-bar">
          {abertas ? (
            pedraSel ? (
              <button
                type="button"
                className="dom-end-pill pick"
                onClick={() => executarLance(pedraSel.id, 'esq')}
              >
                ← Ponta esq: {abertas.esq}
              </button>
            ) : (
              <span className="dom-end-pill" data-testid="domino-end-left">← Ponta esq: {abertas.esq}</span>
            )
          ) : (
            <span className="dom-end-pill">Mesa vazia</span>
          )}

          <span className="dom-table-status">
            {atual.fase === 'encerrada'
              ? (atual.resultado?.startsWith('bloqueio-') ? 'Mesa travada (bloqueio)' : 'Partida encerrada')
              : atual.vez === 'jogador'
                ? (podePassar ? 'Sem lance · passe obrigatório' : 'Sua vez')
                : `Vez ${deOp}…`}
            {` · ${monteFechado} fechadas (sem compra)`}
          </span>

          {abertas && (
            pedraSel ? (
              <button
                type="button"
                className="dom-end-pill pick"
                onClick={() => executarLance(pedraSel.id, 'dir')}
              >
                Ponta dir: {abertas.dir} →
              </button>
            ) : (
              <span className="dom-end-pill" data-testid="domino-end-right">Ponta dir: {abertas.dir} →</span>
            )
          )}
        </div>

        {atual.ultimoEvento.tipo === 'passou' && atual.fase === 'jogando' && (
          <div className="dom-banner" role="status" data-testid="domino-pass-banner">
            {atual.ultimoEvento.por === 'oponente'
              ? `${nomeOp} passou a vez (sem pedra para ${atual.ultimoEvento.pontas[0]} ou ${atual.ultimoEvento.pontas[1]}).`
              : `Você passou a vez (sem pedra para ${atual.ultimoEvento.pontas[0]} ou ${atual.ultimoEvento.pontas[1]}).`}
          </div>
        )}

        <div className="dom-chain" data-testid="domino-chain">
          {atual.mesa.length === 0 ? (
            <p className="dom-chain-empty">
              {atual.quemAbre === 'jogador'
                ? `Você abre com a pedra ${atual.pedraAbertura.replace('-', '|')}.`
                : `${nomeOp} abre a mesa com ${atual.pedraAbertura.replace('-', '|')}…`}
            </p>
          ) : (
            <>
              {pedraSel && abertas ? (
                <button
                  type="button"
                  className="dom-anchor pick"
                  onClick={() => executarLance(pedraSel.id, 'esq')}
                  aria-label={`Encaixar na ponta esquerda (${abertas.esq})`}
                >
                  ← ESQ ({abertas.esq})
                </button>
              ) : (
                <span className="dom-anchor" aria-hidden="true">ESQ</span>
              )}

              {atual.mesa.map(m => {
                const dupla = m.esq === m.dir
                return (
                  <span
                    key={m.id}
                    className="dom-mesa-tile"
                    data-last={m.id === ultimaJogadaId ? 'true' : undefined}
                    title={`${m.esq}|${m.dir} (${m.por === 'jogador' ? 'você' : nomeOp})`}
                  >
                    <DominoTileSvg a={m.esq} b={m.dir} orientation={dupla ? 'v' : 'h'} size="board" />
                  </span>
                )
              })}

              {pedraSel && abertas ? (
                <button
                  type="button"
                  className="dom-anchor pick"
                  onClick={() => executarLance(pedraSel.id, 'dir')}
                  aria-label={`Encaixar na ponta direita (${abertas.dir})`}
                >
                  DIR ({abertas.dir}) →
                </button>
              ) : (
                <span className="dom-anchor" aria-hidden="true">DIR</span>
              )}
            </>
          )}
        </div>
      </section>

      {/* Escolha da ponta quando a pedra encaixa nas duas */}
      {atual.fase === 'jogando' && pedraSel && abertas && simEsq && simDir && (
        <section className="dom-picker" role="region" aria-label="Escolher ponta" data-testid="domino-end-picker">
          <p className="text-[14px]">
            <b>Escolha a ponta para [{pedraSel.a}|{pedraSel.b}]:</b> esta pedra encaixa nos dois lados.
          </p>
          <div className="dom-picker-btns">
            <button
              ref={pickerLeftRef}
              type="button"
              className="btn sm"
              onClick={() => executarLance(pedraSel.id, 'esq')}
            >
              ← Ponta esquerda (cobre {abertas.esq} → fica {simEsq.esq} e {simEsq.dir})
            </button>
            <button
              type="button"
              className="btn sm"
              onClick={() => executarLance(pedraSel.id, 'dir')}
            >
              Ponta direita (cobre {abertas.dir} → fica {simDir.esq} e {simDir.dir}) →
            </button>
            <button type="button" className="btn sm ghost" onClick={() => setSelecionada(null)}>Cancelar</button>
          </div>
        </section>
      )}

      {/* Resultado final e revanche sem custo */}
      {atual.fase === 'encerrada' ? (
        <section className="dom-result" role="status" data-testid="domino-result">
          <div>
            <h3 className="display text-[19px]">{tituloResultado(atual.resultado, nomeOp)}</h3>
            <p className="text-[13.5px] text-muted mt-0.5">
              {atual.resultado?.startsWith('bloqueio-')
                ? `Ninguém tinha lance válido. Contagem das pedras restantes: você ${pontosJog} × ${pontosOp} ${nomeOp}.`
                : atual.resultado === 'saiu'
                  ? `${nomeOp} guardou as pedras na caixa e vai lembrar que vocês pararam no meio.`
                  : `Pontos que sobraram na mão: você ${pontosJog} · ${nomeOp} ${pontosOp}.`}
            </p>
          </div>

          <div className="dom-reveal-grid">
            <div className="dom-reveal-col">
              <p className="text-[12.5px] font-semibold">Sua mão · {pontosJog} {pontosJog === 1 ? 'ponto' : 'pontos'}</p>
              <div className="dom-reveal-tiles">
                {atual.maoJogador.length === 0
                  ? <span className="text-[12.5px] text-muted">Nenhuma pedra restante (bateu).</span>
                  : atual.maoJogador.map(p => (
                    <span key={p.id} title={`${p.a}|${p.b}`}>
                      <DominoTileSvg a={p.a} b={p.b} orientation="h" size="mini" />
                    </span>
                  ))}
              </div>
            </div>
            <div className="dom-reveal-col">
              <p className="text-[12.5px] font-semibold">Mão {deOp} · {pontosOp} {pontosOp === 1 ? 'ponto' : 'pontos'}</p>
              <div className="dom-reveal-tiles">
                {atual.maoOponente.length === 0
                  ? <span className="text-[12.5px] text-muted">Nenhuma pedra restante (bateu).</span>
                  : atual.maoOponente.map(p => (
                    <span key={p.id} title={`${p.a}|${p.b}`}>
                      <DominoTileSvg a={p.a} b={p.b} orientation="h" size="mini" />
                    </span>
                  ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="btn y" onClick={pedirRevanche}>Revanche (grátis)</button>
            <button type="button" className="btn ghost" onClick={onVoltar}>Voltar à Casa</button>
            <span className="text-[12px] text-muted">Sem custo: nenhum euro nem item é cobrado.</span>
          </div>
        </section>
      ) : (
        /* Mão do jogador */
        <section className="dom-hand-box" aria-label="Sua mão">
          <div className="dom-hand-head">
            <p className="text-[14px]">
              <b>Sua mão</b>{' '}
              <span className="text-muted text-[12.5px] num">
                · {atual.maoJogador.length} {atual.maoJogador.length === 1 ? 'pedra' : 'pedras'} · {pontosJog} {pontosJog === 1 ? 'ponto' : 'pontos'}
              </span>
            </p>
            <span className="dom-kbd-hint">Teclado: 1–7 ou setas + Enter · E/D: ponta · P: passar</span>
          </div>

          {podePassar && abertas && (
            <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg border" style={{ background: 'var(--ysoft)' }}>
              <span className="text-[13.5px]">
                Nenhuma pedra da sua mão encaixa em <b>{abertas.esq}</b> ou <b>{abertas.dir}</b>.
              </span>
              <button type="button" className="btn sm y" onClick={executarPasse} data-testid="domino-pass-btn">
                Passar a vez (P)
              </button>
            </div>
          )}

          <div className="dom-hand" role="group" aria-label="Pedras da sua mão">
            {atual.maoJogador.map((pedra, ix) => {
              const pts = validosPorPedra.get(pedra.id) || []
              const jogavel = atual.vez === 'jogador' && pts.length > 0
              const duasPontas = jogavel && precisaEscolherPonta(atual, pedra.id)
              const sel = selecionada === pedra.id
              const labelPonta = !jogavel
                ? 'não encaixa agora'
                : atual.mesa.length === 0
                  ? 'pedra de abertura'
                  : duasPontas
                    ? 'encaixa nas duas pontas — escolher lado'
                    : pts[0] === 'esq'
                      ? 'encaixa na ponta esquerda'
                      : 'encaixa na ponta direita'
              return (
                <button
                  key={pedra.id}
                  ref={el => { handRefs.current[ix] = el }}
                  type="button"
                  disabled={!jogavel}
                  aria-pressed={sel}
                  aria-label={`Pedra ${pedra.a} e ${pedra.b}: ${labelPonta}`}
                  data-tile={pedra.id}
                  className={`dom-hand-btn${jogavel ? ' playable' : ''}${sel ? ' selected' : ''}`}
                  onClick={() => tocarPedra(pedra)}
                  onKeyDown={e => {
                    if (e.key === 'ArrowRight') { e.preventDefault(); moverFocoMao(ix, 1) }
                    else if (e.key === 'ArrowLeft') { e.preventDefault(); moverFocoMao(ix, -1) }
                  }}
                >
                  <DominoTileSvg a={pedra.a} b={pedra.b} orientation="v" size="hand" />
                  {duasPontas
                    ? <span className="dom-hand-tag">2 pontas</span>
                    : <span className="dom-hand-num">{pedra.a}|{pedra.b}</span>}
                </button>
              )
            })}
          </div>

          {aviso && <p className="text-[13px]" role="status">{aviso}</p>}
        </section>
      )}
    </div>
  )
}
