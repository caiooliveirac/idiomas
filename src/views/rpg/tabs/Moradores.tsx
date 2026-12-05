// Vida dos moradores na aba Cidade (RPG-03 / #385): relógio do jogo, elenco agrupado por lugar
// (recolhível para caber bem em 390 px), ficha completa do morador e encontro em alemão A1–A2
// com glosa por toque (TapText), áudio (speak), memória persistida, fofoca entre conhecidos e
// entrega de itens do inventário único rpg/inv. Sem medidor de afeto, sem compra de afeto e sem XP.
import { useMemo, useState, type FormEvent } from 'react'
import { app } from '../../../state'
import { speak } from '../../../lib/claude'
import { Icon } from '../../world3d/hud/icons'
import { TapText } from '../../WordSheet'
import { glossForLine, type ChunkGloss } from '../../../lib/rpg/curriculum'
import { DIAS_PT, quandoPt } from '../../../lib/rpg/routines'
import { WORLD_CATALOG } from '../../../lib/rpg/stories'
import type { Inventory } from '../../../lib/rpg/items'
import {
  apresentar, registrarConversa, registrarFavor, comentaSobre, memoriaDe, saudacao,
  formatarHora, periodoDoDia, type Morador, type MemoriaMundo, type RelogioEstado,
} from '../../../lib/rpg/npc'
import { agendaDoDia, agruparCidade, encontroDe, itensPresenteaveis, PERIODO_PT, presencaDe, type PresencaMorador } from '../../../lib/rpg/npc/interacoes'
import type { Momento } from '../../../lib/rpg/calendar'

type FalaGlosa = { de: string; pt: string }
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const dataPt = (d: Date) => d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })

// Glosas curtas em português (até A2) complementando curriculum.ts para falas cotidianas dos moradores.
const GLOSA_EXTRA: Record<string, string> = {
  guten: 'bom / boa',
  tag: 'dia',
  abend: 'noite (começo da noite)',
  morgen: 'manhã / amanhã',
  hallo: 'olá / oi',
  heißen: 'chamar-se (Sie)',
  heißt: 'chama-se (du/er/sie)',
  kenne: 'conheço',
  kennen: 'conhecemos / conhecer',
  kennenzulernen: 'conhecer (pela 1ª vez)',
  wiederzusehen: 'ver novamente',
  schön: 'bom, bonito',
  freut: 'alegra (Freut mich = prazer)',
  freue: 'fico feliz (sich freuen)',
  immer: 'sempre',
  noch: 'ainda',
  mal: 'uma vez / de novo',
  über: 'sobre / com',
  geschenk: 'presente',
  geschenkt: 'dado de presente',
  überraschung: 'surpresa',
  hilfe: 'ajuda',
  geholfen: 'ajudou / ajudado',
  helfe: 'ajudo',
  helfen: 'ajudar',
  erzählt: 'contou',
  vielen: 'muito(s)',
  herzlichen: 'cordial / muito',
  dank: 'agradecimento (Vielen Dank = muito obrigado)',
  danke: 'obrigado(a)',
  name: 'nome',
  namen: 'nome (acusativo)',
  merke: 'guardo na memória (sich merken)',
  neulich: 'outro dia / recentemente',
  eigentlich: 'afinal / na verdade',
  frisch: 'fresco(a)',
  frische: 'frescas / frescos',
  markt: 'feira / mercado',
  marktstand: 'banca da feira',
  platz: 'praça',
  bächle: 'canalzinho d’água de Freiburg',
  stadtgarten: 'parque municipal (Stadtgarten)',
  weinstube: 'taberna de vinhos / restaurante típico',
  apotheke: 'farmácia',
  bäckerei: 'padaria',
  werkstatt: 'oficina',
  laterne: 'lanterna',
  fernrohr: 'luneta / telescópio',
  mond: 'Lua',
  himmel: 'céu',
  musik: 'música',
  lied: 'canção',
  zeitung: 'jornal',
  kaffee: 'café',
  tee: 'chá',
  brot: 'pão',
  käse: 'queijo',
  blumen: 'flores',
  kisten: 'caixas',
  boot: 'barquinho / barco',
  leinen: 'guias',
  leine: 'guia (coleira)',
  gerne: 'com prazer',
  gern: 'com prazer',
  sofort: 'imediatamente / já',
  klar: 'claro',
  natürlich: 'claro / naturalmente',
  wunderbar: 'maravilhoso',
  perfekt: 'perfeito',
  super: 'ótimo',
}

function normPalavra(w: string): string {
  return w.toLowerCase().normalize('NFC').replace(/^[„"“'‘(]+|[”"“'’),.!?;:]+$/g, '')
}

/** Combina as glosas do currículo com o vocabulário cotidiano A1–A2 dos encontros. */
export function glossForMorador(text: string): (w: string) => ChunkGloss | undefined {
  const base = glossForLine('de', text)
  return (w: string) => {
    const hit = base(w)
    if (hit) return hit
    const pt = GLOSA_EXTRA[normPalavra(w)]
    return pt ? { w, pt, gloss: `${w} = ${pt}` } : undefined
  }
}

function FalaAlemao({
  fala,
  voiceId,
  tappable,
  mostrarGlosaInicial = false,
}: {
  fala: FalaGlosa
  voiceId?: string
  tappable: boolean
  mostrarGlosaInicial?: boolean
}) {
  const [verPt, setVerPt] = useState(mostrarGlosaInicial)
  const glossFor = useMemo(() => glossForMorador(fala.de), [fala.de])
  return (
    <div className="grid gap-1.5">
      {tappable
        ? <TapText text={fala.de} glossFor={glossFor as any} className="text-[15.5px] leading-snug" />
        : <p lang="de" className="text-[15.5px] leading-snug">{fala.de}</p>}
      {verPt && <p className="text-[13px] text-muted">{fala.pt}</p>}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="btn sm ghost"
          onClick={() => speak([{ text: fala.de, voice: voiceId ? `npc:${voiceId}` : undefined, language: 'de' }], 'de').catch(() => {})}
        >
          <Icon n="sound" size={16} /> Ouvir
        </button>
        <button
          type="button"
          className="btn sm ghost"
          aria-pressed={verPt}
          onClick={() => setVerPt(v => !v)}
        >
          {verPt ? 'Ocultar glosa' : 'Glosa em PT'}
        </button>
      </div>
    </div>
  )
}

export interface RelogioJogoProps {
  agora: Date
  clock: RelogioEstado
  onEsperarHora: () => void
  onEsperarPeriodo: (p: Momento) => void
  onVoltarReal: () => void
  busy?: boolean
}

/** Barra do relógio do jogo na aba Cidade: mostra dia, hora e período + botões de passagem de tempo. */
export function RelogioJogo({ agora, clock, onEsperarHora, onEsperarPeriodo, onVoltarReal, busy }: RelogioJogoProps) {
  const real = clock.avancoMin === 0
  const periodo = periodoDoDia(agora)
  const cls = 'btn sm ghost text-[13px] px-2.5'
  const st = { minHeight: 34 }
  return (
    <section className="panel p-3 grid gap-2" aria-label="Relógio do jogo">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-[14px] leading-snug">
          <b>Freiburg</b> · {DIAS_PT[agora.getDay()]}, {dataPt(agora)} ·{' '}
          <b className="num">{formatarHora(agora).replace(':', 'h')}</b> · {PERIODO_PT[periodo]}
        </p>
        <span className="tag">{real ? 'Hora real' : 'Hora do jogo'}</span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        <button type="button" className={cls} style={st} disabled={busy} onClick={onEsperarHora}>Esperar 1 hora</button>
        <button type="button" className={cls} style={st} disabled={busy} onClick={() => onEsperarPeriodo('manha')}>Esperar até a manhã</button>
        <button type="button" className={cls} style={st} disabled={busy} onClick={() => onEsperarPeriodo('tarde')}>Esperar até a tarde</button>
        <button type="button" className={cls} style={st} disabled={busy} onClick={() => onEsperarPeriodo('noite')}>Esperar até a noite</button>
        <button type="button" className={cls} style={st} disabled={real || busy} onClick={onVoltarReal}>Voltar à hora real</button>
      </div>
    </section>
  )
}

export interface MoradoresProps {
  lang: string
  agora: Date
  elenco: readonly Morador[]
  memory: MemoriaMundo
  inv: Inventory
  onMemory: (next: MemoriaMundo) => Promise<boolean>
  onGift?: (npc: Morador, item: string) => Promise<boolean>
  busy?: boolean
  /** Avisa a aba Cidade quando uma ficha ou conversa está aberta, para focar a tela no morador. */
  onFocusChange?: (focused: boolean) => void
  /** Usado por testes para montar diretamente na ficha ou no encontro de um morador. */
  initialSelectedId?: string | null
  initialTalking?: boolean
}

export function Moradores({
  lang,
  agora,
  elenco,
  memory,
  inv,
  onMemory,
  onGift,
  busy,
  onFocusChange,
  initialSelectedId = null,
  initialTalking = false,
}: MoradoresProps) {
  const [selectedId, setSelectedId] = useState<string | null>(initialSelectedId)
  const [talking, setTalking] = useState(initialTalking)
  const [busca, setBusca] = useState('')
  const [todosAbertos, setTodosAbertos] = useState(false)

  const tappable = lang === 'de' && app.global.current === 'de'
  const grupos = useMemo(() => agruparCidade(lang, agora), [lang, agora])

  const buscaNorm = busca.trim().toLowerCase()
  const gruposFiltrados = useMemo(() => {
    if (!buscaNorm) return grupos
    return grupos
      .map(g => ({
        ...g,
        pessoas: g.pessoas.filter(p =>
          p.morador.nome.toLowerCase().includes(buscaNorm)
          || p.morador.profissao.toLowerCase().includes(buscaNorm)
          || g.lugar.nome.toLowerCase().includes(buscaNorm),
        ),
      }))
      .filter(g => g.pessoas.length > 0)
  }, [grupos, buscaNorm])

  const acessiveisCount = useMemo(
    () => grupos.reduce((s, g) => s + g.pessoas.filter(p => p.acessivel).length, 0),
    [grupos],
  )

  const selecionado = selectedId ? elenco.find(m => m.id === selectedId) || null : null
  const presencaSel = useMemo(() => (selecionado ? presencaDe(selecionado, agora) : null), [selecionado, agora])

  const scrollWinTop = () => {
    if (typeof document !== 'undefined') {
      const el = document.querySelector('.hud-win-b')
      if (el) el.scrollTop = 0
    }
  }

  const abrirFicha = (id: string) => {
    setSelectedId(id)
    setTalking(false)
    onFocusChange?.(true)
    scrollWinTop()
  }

  const voltarLista = () => {
    setSelectedId(null)
    setTalking(false)
    onFocusChange?.(false)
    scrollWinTop()
  }

  if (selecionado && presencaSel && talking && presencaSel.acessivel) {
    return (
      <MoradorEncontro
        npc={selecionado}
        presenca={presencaSel}
        agora={agora}
        memory={memory}
        inv={inv}
        tappable={tappable}
        onMemory={onMemory}
        onGift={onGift}
        busy={busy}
        onBack={() => { setTalking(false); scrollWinTop() }}
        onOpenNpc={abrirFicha}
      />
    )
  }

  if (selecionado && presencaSel) {
    return (
      <MoradorFicha
        npc={selecionado}
        presenca={presencaSel}
        agora={agora}
        elenco={elenco}
        memory={memory}
        onBack={voltarLista}
        onOpenNpc={abrirFicha}
        onTalk={() => { setTalking(true); scrollWinTop() }}
      />
    )
  }

  return (
    <section className="grid gap-2.5" aria-label="Onde está cada um agora">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="display text-[17px]">Onde está cada um agora</h3>
        <span className="text-[12.5px] text-muted">{elenco.length} moradores · {acessiveisCount} acessíveis</span>
      </div>

      <div className="flex flex-wrap gap-2 items-center">
        <input
          type="search"
          className="input flex-1 min-w-[180px]"
          style={{ minHeight: 38, padding: '6px 10px', fontSize: 14 }}
          placeholder="Buscar morador, profissão ou lugar…"
          aria-label="Buscar morador, profissão ou lugar"
          value={busca}
          onChange={e => setBusca(e.target.value)}
        />
        <button
          type="button"
          className="btn sm ghost"
          onClick={() => setTodosAbertos(v => !v)}
        >
          {todosAbertos ? 'Recolher lugares' : 'Abrir todos'}
        </button>
      </div>

      {gruposFiltrados.length === 0 && (
        <p className="text-[14px] text-muted">Nenhum morador encontrado para “{busca}”.</p>
      )}

      <div className="grid gap-2">
        {gruposFiltrados.map(g => {
          const abrirPadrao = todosAbertos || !!buscaNorm || g.lugar.id === 'muensterplatz'
          return (
            <details
              key={`${g.lugar.id}-${todosAbertos ? 'all' : 'def'}-${buscaNorm ? 'q' : 'n'}`}
              open={abrirPadrao}
              className="rounded-lg border border-line bg-raise"
            >
              <summary className="cursor-pointer list-none px-3 py-2.5 flex items-center justify-between gap-2 select-none">
                <span className="text-[14.5px] font-semibold leading-snug">
                  {g.lugar.nome}
                  <span className="block text-[12px] font-normal text-muted">{g.lugar.de}</span>
                </span>
                <span className="tag shrink-0">{g.pessoas.length} {g.pessoas.length === 1 ? 'pessoa' : 'pessoas'}</span>
              </summary>
              <ul className="grid divide-y divide-line border-t border-line px-3">
                {g.pessoas.map(p => {
                  const mem = memoriaDe(memory, p.morador.id)
                  const conhece = !!mem.nomeJogador || !!mem.ultimaConversa || mem.favores.length > 0 || mem.presentes.length > 0
                  return (
                    <li key={p.morador.id} className="py-2 flex flex-wrap items-start justify-between gap-1.5">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                          <button
                            type="button"
                            className="text-left font-semibold text-[14.5px] underline decoration-dotted underline-offset-4 hover:text-blue cursor-pointer"
                            onClick={() => abrirFicha(p.morador.id)}
                          >
                            {p.morador.nome}
                          </button>
                          <span className="text-[12.5px] text-muted">({p.morador.profissao})</span>
                          {conhece && <span className="tag">lembra você</span>}
                        </div>
                        <p className="text-[13px] text-muted mt-0.5 leading-snug">
                          {cap(p.faz)}{p.ate ? `, até ${p.ate.replace(':', 'h')}` : ''}.
                        </p>
                      </div>
                      <button
                        type="button"
                        className="btn sm ghost shrink-0"
                        onClick={() => abrirFicha(p.morador.id)}
                        aria-label={`Abrir ficha de ${p.morador.nome}`}
                      >
                        Ficha
                      </button>
                    </li>
                  )
                })}
              </ul>
            </details>
          )
        })}
      </div>
    </section>
  )
}

export interface MoradorFichaProps {
  npc: Morador
  presenca: PresencaMorador
  agora: Date
  elenco: readonly Morador[]
  memory: MemoriaMundo
  onBack: () => void
  onOpenNpc: (id: string) => void
  onTalk: () => void
}

/** Ficha completa de um morador: profissão, personalidade, objetivos, relações, agenda e memória. */
export function MoradorFicha({ npc, presenca, agora, elenco, memory, onBack, onOpenNpc, onTalk }: MoradorFichaProps) {
  const mem = memoriaDe(memory, npc.id)
  const agenda = useMemo(() => agendaDoDia(npc, agora), [npc, agora])
  const comentario = comentaSobre(npc, memory)
  const temMemoria = !!mem.nomeJogador
    || !!mem.ultimaConversa
    || mem.favores.length > 0
    || mem.presentes.length > 0
    || Boolean(comentario)

  const memoriaSection = (
    <section className="panel p-3.5 grid gap-1.5" aria-label="O que ele(a) lembra de você">
      <h4 className="display text-[16px]">O que ele(a) lembra de você</h4>
      {!temMemoria ? (
        <p className="text-[13.5px] text-muted">
          Ainda não conversaram. Ao se apresentar, fazer um favor ou dar um item, ele(a) guarda na memória.
        </p>
      ) : (
        <ul className="grid gap-1 text-[13.5px]">
          {mem.nomeJogador && <li><b>Seu nome:</b> {mem.nomeJogador}</li>}
          {mem.favores.length > 0 && (
            <li><b>Favor feito:</b> {mem.favores.map(f => f.descricao).join('; ')}</li>
          )}
          {mem.presentes.length > 0 && (
            <li>
              <b>Itens que você deu:</b>{' '}
              {mem.presentes.map(it => it.rotulo || it.item).join(', ')}
            </li>
          )}
          {mem.ultimaConversa && (
            <li><b>Última conversa:</b> {mem.ultimaConversa.assunto}</li>
          )}
          {comentario && <li className="text-muted"><b>Ouviu de conhecidos:</b> {comentario.pt}</li>}
        </ul>
      )}
    </section>
  )

  return (
    <article className="grid gap-3" aria-label={`Ficha de ${npc.nome}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button type="button" className="btn sm ghost" onClick={onBack}>← Onde está cada um</button>
        <span className="tag">{presenca.acessivel ? 'Acessível agora' : 'Indisponível agora'}</span>
      </div>

      <div className="panel p-3.5 grid gap-2.5">
        <div>
          <h3 className="display text-[20px]">{npc.nome}</h3>
          <p className="text-[13.5px] text-muted">{cap(npc.profissao)}</p>
        </div>

        <p className="text-[14px] leading-snug">{npc.personalidade.join(', ')}</p>

        {presenca.acessivel ? (
          <div className="rounded-lg border border-line bg-panel px-3 py-2.5 grid gap-2">
            <p className="text-[13.5px]">
              <b>Agora:</b> {presenca.lugar.nome} — {presenca.faz}{presenca.ate ? `, até ${presenca.ate.replace(':', 'h')}` : ''}.
            </p>
            <div>
              <button type="button" className="btn sm" onClick={onTalk}>
                <Icon n="chat" size={16} /> Conversar
              </button>
            </div>
          </div>
        ) : (
          <div className="rounded-lg border border-line bg-panel px-3 py-2.5 grid gap-1" role="status">
            <p className="text-[13.5px]">
              <b>Onde está agora:</b> {presenca.lugar.nome} — {presenca.faz}.
            </p>
            <p className="text-[13px] text-muted">
              {presenca.proximaAcessivel
                ? `Volta a ficar acessível ${quandoPt(presenca.proximaAcessivel, agora)}.`
                : npc.visitanteEvento && !presenca.naCidade ? 'Volta à cidade no próximo evento da temporada.' : 'Ainda não há outro horário previsto.'}
            </p>
          </div>
        )}
      </div>

      {temMemoria && memoriaSection}

      <section className="grid gap-1.5">
        <h4 className="display text-[16px]">Objetivos</h4>
        <ul className="grid gap-1 pl-4 list-disc text-[14px]">
          {npc.objetivos.map((o, i) => <li key={i}>{o}</li>)}
        </ul>
      </section>

      {npc.relacoes.length > 0 && (
        <section className="grid gap-1.5">
          <h4 className="display text-[16px]">Relações</h4>
          <div className="flex flex-wrap gap-1.5">
            {npc.relacoes.map(r => {
              const alvo = elenco.find(m => m.id === r.com)
              return (
                <button
                  key={r.com}
                  type="button"
                  className="btn sm ghost whitespace-normal text-left h-auto py-1.5 max-w-full"
                  onClick={() => alvo && onOpenNpc(alvo.id)}
                  disabled={!alvo}
                >
                  <Icon n="person" size={14} /> {alvo?.nome || r.com} · {r.nota}
                </button>
              )
            })}
          </div>
        </section>
      )}

      <section className="grid gap-1.5">
        <h4 className="display text-[16px]">Agenda de hoje ({DIAS_PT[agora.getDay()]})</h4>
        <ul className="grid gap-1.5">
          {agenda.map(slot => (
            <li key={slot.de} className="rounded-lg border border-line px-3 py-2 text-[13.5px]">
              <b className="num">{slot.de}–{slot.ate}</b> · {slot.p.lugar.nome} — {slot.p.faz}.
            </li>
          ))}
        </ul>
      </section>

      {!temMemoria && memoriaSection}
    </article>
  )
}

export interface MoradorEncontroProps {
  npc: Morador
  presenca: PresencaMorador
  agora: Date
  memory: MemoriaMundo
  inv: Inventory
  tappable: boolean
  onMemory: (next: MemoriaMundo) => Promise<boolean>
  onGift?: (npc: Morador, item: string) => Promise<boolean>
  busy?: boolean
  onBack: () => void
  onOpenNpc: (id: string) => void
}

/** Encontro interativo em alemão A1–A2: saudação por memória, nome, assuntos, favor e dar item. */
export function MoradorEncontro({
  npc,
  presenca,
  agora,
  memory,
  inv,
  tappable,
  onMemory,
  onGift,
  busy,
  onBack,
  onOpenNpc,
}: MoradorEncontroProps) {
  const mem = memoriaDe(memory, npc.id)
  const saud = useMemo(() => saudacao(npc, memory, agora), [memory, npc, agora])
  const comentario = comentaSobre(npc, memory)
  const encontro = encontroDe(npc)
  const [nomeInput, setNomeInput] = useState(mem.nomeJogador || '')
  const [resposta, setResposta] = useState<{ rotulo: string; fala: FalaGlosa; aviso?: string } | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const presenteaveis = useMemo(() => onGift ? itensPresenteaveis(inv, WORLD_CATALOG) : [], [inv, onGift])
  const favor = encontro?.favor
  const favorJaFeito = mem.favores.some(f => f.id === favor?.id)
  const podeFavor = !!favor && presenca.trabalhando && presenca.lugar.id === favor.lugar

  const enviarNome = async (e: FormEvent) => {
    e.preventDefault()
    setErro(null)
    const next = apresentar(memory, npc.id, nomeInput)
    if (next === memory) { setErro('Digite um nome curto antes de se apresentar.'); return }
    if (!await onMemory(next)) return
    const nome = memoriaDe(next, npc.id).nomeJogador
    setResposta({
      rotulo: `${npc.nome} responde`,
      fala: { de: `Freut mich, ${nome}! Ich merke mir ${npc.tratamento === 'du' ? 'deinen' : 'Ihren'} Namen.`, pt: `Prazer, ${nome}! Vou lembrar do seu nome.` },
      aviso: `Memória atualizada: ${npc.nome} agora sabe que você se chama ${nome}.`,
    })
  }

  const falarAssunto = async (assuntoId: string) => {
    const assunto = encontro?.assuntos.find(a => a.id === assuntoId)
    if (!assunto) return
    if (await onMemory(registrarConversa(memory, npc.id, assunto.tituloPt, agora)))
      setResposta({ rotulo: `${npc.nome} responde`, fala: { de: assunto.respostaDe, pt: assunto.respostaPt } })
  }

  const concluirFavor = async () => {
    if (!favor || favorJaFeito || !podeFavor) return
    if (await onMemory(registrarFavor(memory, npc.id, { id: favor.id, descricao: favor.tituloPt }, agora)))
      setResposta({ rotulo: 'Favor concluído', fala: { de: favor.agradecimentoDe, pt: favor.agradecimentoPt }, aviso: `Salvo na memória de ${npc.nome}. Conhecidos podem comentar depois.` })
  }

  const entregarItem = async (itemId: string) => {
    if (!onGift || !await onGift(npc, itemId)) return
    const def = WORLD_CATALOG.get(itemId)
    setResposta({
      rotulo: 'Presente entregue',
      fala: { de: 'Vielen Dank für das Geschenk!', pt: 'Muito obrigado(a) pelo presente!' },
      aviso: `${def ? `${cap(def.glosa)} (${def.nome})` : itemId} saiu da sua bolsa e ficou na memória de ${npc.nome}. Conhecidos podem comentar depois.`,
    })
  }

  return (
    <section className="grid gap-3" aria-label={`Conversa com ${npc.nome}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button type="button" className="btn sm ghost" disabled={busy} onClick={onBack}>← Voltar para a ficha</button>
        <span className="text-[12.5px] text-muted">{presenca.lugar.nome}</span>
      </div>

      <div className="panel p-3.5 grid gap-2.5">
        <p className="text-[13px] text-muted">
          <b>{npc.nome}</b> ({npc.profissao}) · toque numa palavra em alemão para ver a glosa
        </p>
        <FalaAlemao fala={saud} voiceId={npc.id} tappable={tappable} mostrarGlosaInicial />

        {comentario && (
          <div className="rounded-lg border border-line bg-panel px-3 py-2 grid gap-1.5">
            <p className="text-[12.5px] text-muted">
              Comentário sobre{' '}
              <button
                type="button"
                className="underline font-semibold cursor-pointer"
                disabled={busy} onClick={() => onOpenNpc(comentario!.sobreNpc)}
              >
                {comentario.sobreNome}
              </button>
              :
            </p>
            <FalaAlemao
              fala={{ de: comentario.de, pt: comentario.pt }}
              voiceId={npc.id}
              tappable={tappable}
              mostrarGlosaInicial
            />
          </div>
        )}
      </div>

      {erro && <p className="text-[13.5px] status bad" role="alert">{erro}</p>}

      {resposta && (
        <div className="rounded-lg border border-line bg-panel p-3 grid gap-2" role="status">
          <p className="text-[12.5px] font-semibold text-muted">{resposta.rotulo}</p>
          <FalaAlemao fala={resposta.fala} voiceId={npc.id} tappable={tappable} mostrarGlosaInicial />
          {resposta.aviso && <p className="text-[12.5px] text-muted">{resposta.aviso}</p>}
        </div>
      )}

      {/* 1. Dizer o nome */}
      <form className="rounded-lg border border-line bg-raise p-3 grid gap-2" onSubmit={enviarNome}>
        <label className="text-[13.5px] font-semibold" htmlFor={`nome-npc-${npc.id}`}>
          {mem.nomeJogador ? `Seu nome para ${npc.nome} (atual: ${mem.nomeJogador})` : 'Dizer seu nome'}
        </label>
        <div className="flex flex-wrap gap-2">
          <input
            id={`nome-npc-${npc.id}`}
            type="text"
            maxLength={40}
            disabled={busy}
            className="input flex-1 min-w-[160px]"
            style={{ minHeight: 38, padding: '6px 10px', fontSize: 15 }}
            placeholder="Ex.: Ana, Lucas…"
            value={nomeInput}
            onChange={e => setNomeInput(e.target.value)}
          />
          <button type="submit" disabled={busy} className="btn sm">
            {mem.nomeJogador ? 'Atualizar nome' : 'Dizer meu nome'}
          </button>
        </div>
      </form>

      {/* 2. Conversar sobre um assunto (2–3 opções em alemão A1–A2) */}
      <div className="rounded-lg border border-line bg-raise p-3 grid gap-2">
        <h4 className="display text-[15.5px]">Conversar sobre um assunto</h4>
        <div className="grid gap-1.5">
          {encontro?.assuntos.map(a => (
            <button
              key={a.id}
              type="button"
              className="btn sm ghost text-left justify-start whitespace-normal h-auto py-2"
              disabled={busy} onClick={() => { void falarAssunto(a.id) }}
            >
              <span className="grid gap-0.5 text-left">
                <span lang="de" className="font-semibold leading-snug">{a.falaJogadorDe}</span>
                <span className="text-[12px] font-normal text-muted">{a.falaJogadorPt}</span>
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* 3. Favor ligado a um objetivo, no local onde faz sentido */}
      {favor && (podeFavor || favorJaFeito) && <div className="rounded-lg border border-line bg-raise p-3 grid gap-2">
        <div className="flex flex-wrap items-baseline justify-between gap-1">
          <h4 className="display text-[15.5px]">Fazer um favor</h4>
          {favorJaFeito && <span className="tag">Já feito</span>}
        </div>
        <p className="text-[12.5px] text-muted">
          Objetivo: {npc.objetivos[favor.objetivoIdx]}
        </p>
        <FalaAlemao
          fala={{ de: favor.pedidoDe, pt: favor.pedidoPt }}
          voiceId={npc.id}
          tappable={tappable}
          mostrarGlosaInicial
        />
        <button
          type="button"
          className="btn sm text-left justify-start whitespace-normal h-auto py-2"
          disabled={busy || favorJaFeito || !podeFavor} onClick={() => { void concluirFavor() }}
        >
          <span className="grid gap-0.5 text-left">
            <span lang="de" className="leading-snug">{favor.acaoJogadorDe}</span>
            <span className="text-[12px] font-normal opacity-80">{favor.acaoJogadorPt} · {favor.tituloPt}</span>
          </span>
        </button>
      </div>}

      {/* 4. Dar um item do inventário único rpg/inv */}
      <div className="rounded-lg border border-line bg-raise p-3 grid gap-2">
        <h4 className="display text-[15.5px]">Dar um item da bolsa</h4>
        {presenteaveis.length === 0 ? (
          <p className="text-[13px] text-muted">
            Sua bolsa não tem itens livres para presentear agora (itens de missão e euros ficam protegidos). Você pode achar objetos e lembranças na aba Bolsa ou nas histórias do Diário.
          </p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {presenteaveis.map(({ def, qty }) => (
              <button
                key={def.id}
                type="button"
                className="btn sm ghost whitespace-normal text-left h-auto py-1.5 max-w-full"
                disabled={busy} onClick={() => { void entregarItem(def.id) }}
              >
                <Icon n="bag" size={14} /> Dar {def.glosa} ({def.nome}){qty > 1 ? ` ×${qty}` : ''}
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
