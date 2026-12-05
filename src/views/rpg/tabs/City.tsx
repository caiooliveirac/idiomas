// Aba Cidade (frente "calendário, festivais e cidade viva" + RPG-03 / #385): Freiburg agora.
// Em idiomas com elenco de moradores (alemão/Freiburg), mostra o relógio do jogo com avanço de tempo,
// o elenco completo agrupado por lugar com ficha e encontro em alemão (Moradores.tsx) e alinha a agenda
// da aba (feira aberta, o que se ouve, mural, eventos) à hora do jogo. Idiomas sem elenco seguem como antes.
// Os residentes de moradores.ts, os encontros do Diretor e a leitura cultural gravam por data e por isso
// seguem a hora real do aparelho, mesmo com o relógio do jogo adiantado.
// As regras ficam em calendar.ts, routines.ts, acontecimentos.ts, residentes.ts, moradores.ts e npc/. Nada aqui paga XP (D-84).
import { useEffect, useMemo, useRef, useState } from 'react'
import { app } from '../../../state'
import { speak } from '../../../lib/claude'
import { Icon } from '../../world3d/hud/icons'
import { TapText } from '../../WordSheet'
import { glossForLine } from '../../../lib/rpg/curriculum'
import { MOMENTOS, WORLD_EVENTS, abertoAgora, horasDoDia, inWindow, iso, momento, proximos } from '../../../lib/rpg/calendar'
import { DIAS_PT, LUGARES, ROTINAS, paradeiro, proximaVez, quandoPt } from '../../../lib/rpg/routines'
import { loadVisto, mural, novidades, novidadesDiretor, saveVisto, type Aviso, type Novidade } from '../../../lib/rpg/acontecimentos'
import { ouvidos } from '../../../lib/rpg/residentes'
import { emptyInventory, type Inventory } from '../../../lib/rpg/items'
import { INV_PATH, cleanInventory, loadRun } from '../../../lib/rpg/save'
import { minkaQuest } from '../../../lib/rpg/packs/cidade-minka'
import { VISITANTES_MUNDO, WORLD_NPCS } from '../../../lib/rpg/stories'
import {
  avancar, agoraDoJogo, elenco as elencoDoIdioma, esperarAte, formatarHora,
  loadEstadoNpc, memoriaVazia, relogioInicial, saveRelogio, saveMemoria, salvarPresente,
  periodoDoDia, voltarAHoraReal, type RelogioEstado, type MemoriaMundo, type Morador,
} from '../../../lib/rpg/npc'
import { PERIODO_PT } from '../../../lib/rpg/npc/interacoes'
import type { Momento } from '../../../lib/rpg/calendar'
import { Moradores, RelogioJogo } from './Moradores'
import { rotulo, type FatoCultural } from '../../../lib/rpg/cultura'
import { chaveCultura, fatosDoDia, limparDiario, VISTOS_CULTURA_PATH } from '../../../lib/rpg/cultura/diario'
import { ROTINAS_CIDADE, ROTINAS_DIRETOR } from '../../../lib/rpg/diretor/rotinas'
import { encontrosNaRua } from '../../../lib/rpg/diretor/rua'
import { fatosDe } from '../../../lib/rpg/diretor/estado'
import './aventuras.css'
import type { SessaoDiretor } from '../useSessaoDiretor'
import type { Level } from '../../../lib/languages'
import * as db from '../../../lib/store'
import { VISITANTE, loadResidentes, saveResidentes, visitanteAgora, type ResidentesSave } from '../../../lib/rpg/moradores'
import { MoradoraDaCidade, VisitanteDaCidade } from './CityResidents'
import { ConviteVizinhoCidade } from './CityNeighborInvite'

const REGIAO = 'de-altstadt'
const hm = (d: Date) => `${d.getHours()}h${String(d.getMinutes()).padStart(2, '0')}`
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const dataPt = (d: Date) => d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })

// Uma vez por dia, na primeira visita: o calendário e as rotinas daquele momento
// escolhem as lembranças. Reabrir a aba não rerrola o dia; não há pontos por ler.
function CulturaCidade({ agora, lugares, lingua, nivel }: { agora: Date; lugares: string[]; lingua: string; nivel: Level }) {
  const dia = iso(agora), cidade = 'freiburg'
  const chave = chaveCultura(lingua, cidade)
  const [leitura, setLeitura] = useState<{ chave: string; dia: string; fatos: FatoCultural[] } | null>(null)
  useEffect(() => {
    if (lingua !== 'de') return
    let ativa = true
    db.get(VISTOS_CULTURA_PATH).then(raw => {
      if (!ativa) return
      const diario = limparDiario(raw)
      const antes = diario.cidades[chave]
      const { fatos, registro } = fatosDoDia({ lingua, cidade, data: agora, lugares, nivel }, antes)
      setLeitura({ chave, dia, fatos })
      // O mesmo documento mantém listas separadas para cada idioma/cidade.
      if (registro !== antes && fatos.length) db.put(VISTOS_CULTURA_PATH, { cidades: { ...diario.cidades, [chave]: registro } })
    }).catch(() => {
      // A leitura cultural continua offline; se o banco falhou, não sobrescrever a memória.
      if (ativa) setLeitura({ chave, dia, fatos: fatosDoDia({ lingua, cidade, data: agora, lugares, nivel }).fatos })
    })
    return () => { ativa = false }
    // A fotografia da rotina é a da primeira abertura, não de cada minuto.
  }, [chave, dia, nivel])
  if (lingua !== 'de' || leitura?.chave !== chave || leitura.dia !== dia || !leitura.fatos.length) return null
  const comGlosa = ['A0', 'A1', 'A2'].includes(nivel)
  return <section className="grid gap-2" aria-labelledby="cultura-freiburg">
    <div>
      <h3 id="cultura-freiburg" className="display text-[17px]">Freiburg: fatos e lendas</h3>
      <p className="text-[12.5px] text-muted">Um olhar sobre a cidade real, a partir dos lugares e do calendário de hoje. Os moradores do jogo são fictícios.</p>
    </div>
    {leitura.fatos.map(f => <article key={f.id} data-fato-id={f.id} className="card p-3 grid gap-1.5">
      <div className="flex items-center flex-wrap gap-2 text-[12.5px]">
        <span className="rounded-full border px-2 py-0.5 font-semibold">{rotulo(f.classe)}</span>
        <span className="text-muted">Certeza {f.certeza === 'media' ? 'média' : f.certeza} · {f.lugares[0].nome}</span>
      </div>
      <div lang={lingua}><TapText text={f.de} glossFor={glossForLine(lingua, f.de)} className="text-[15.5px] leading-snug" /></div>
      {comGlosa ? <p className="text-[13px] text-muted">{f.pt}</p> : <details className="text-[13px] text-muted"><summary>Glosa em português</summary><p className="mt-1">{f.pt}</p></details>}
      <div className="flex flex-wrap gap-x-2 gap-y-1 items-center">
        <button type="button" className="btn sm ghost" onClick={() => speak([{ text: f.de, language: lingua }], lingua).catch(() => {})}><Icon n="sound" size={16} /> Ouvir</button>
        {f.fontes.map((fonte, i) => <a key={fonte.url} className="underline text-[13px] text-muted" href={fonte.url} target="_blank" rel="noopener noreferrer" title={fonte.instituicao} aria-label={`Fonte: ${fonte.instituicao}`}>fonte{i > 0 ? ` ${i + 1}` : ''}</a>)}
        <span className="text-[12.5px] text-muted">{f.fontes[0].instituicao}</span>
      </div>
      <details className="text-[12.5px] text-muted">
        <summary>Contexto e evidências</summary>
        <p className="mt-1">{f.texto} {f.contexto}</p>
        {(f.classe === 'tradicao' || f.classe === 'lenda') && <p>A certeza diz respeito ao registro do relato ou costume, não à verdade literal.</p>}
        {f.fontes.map(fonte => <p key={fonte.url} className="mt-1"><b>{fonte.instituicao}</b> · {fonte.acesso}: {fonte.trecho} {fonte.nota}</p>)}
        {f.acervo && <p className="mt-1"><a className="underline" href={f.acervo.url} target="_blank" rel="noopener noreferrer">Registro de acervo</a> · {f.acervo.instituicao} · {f.acervo.licenca} · {f.acervo.credito}</p>}
      </details>
    </article>)}
  </section>
}

export interface CityProps {
  lang?: string
  inv?: Inventory
  onInv?: (inv: Inventory) => void
  onBusy?: (busy: boolean | 'retry') => void
  onPlay: (questId: string) => void
  onAventura?: (id: string) => void
  diretor?: SessaoDiretor
}

export function City({ lang = app.global.current, inv = emptyInventory(), onInv, onBusy, onPlay, onAventura, diretor }: CityProps) {
  const elenco = useMemo(() => elencoDoIdioma(lang), [lang])
  const temElenco = elenco.length > 0

  const [realNow, setRealNow] = useState(() => new Date())
  const [npcState, setNpcState] = useState<{ lang: string; clock: RelogioEstado; memory: MemoriaMundo } | null>(null)
  const [loadErr, setLoadErr] = useState(false)
  const [retrySeq, setRetrySeq] = useState(0)
  const saving = useRef(false)
  const [busy, setBusy] = useState(false)
  const [focoMorador, setFocoMorador] = useState(false)

  // o relógio anda enquanto a aba está aberta (feira fecha, moradores trocam de lugar)
  useEffect(() => { const t = setInterval(() => setRealNow(new Date()), 15_000); return () => clearInterval(t) }, [])

  // relógio e memória chegam juntos antes de liberar interações, para nenhuma ação salvar por cima
  // de um registro ainda não lido (mesmo padrão de Adventure para inventário e progresso)
  useEffect(() => {
    if (!temElenco) {
      setNpcState(null)
      setLoadErr(false)
      setFocoMorador(false)
      return
    }
    let live = true
    setNpcState(null)
    setLoadErr(false)
    setFocoMorador(false)
    loadEstadoNpc(lang).then(async ({ relogio, memoria, inv: recuperado }) => {
      const atual = recuperado ?? (retrySeq > 0 ? cleanInventory(await db.get(INV_PATH)) : undefined)
      if (!live) return
      if (atual) onInv?.(atual)
      setRealNow(new Date())
      setNpcState({ lang, clock: relogio, memory: memoria })
      onBusy?.(false)
    }).catch(() => {
      if (!live) return
      setLoadErr(true)
    })
    return () => { live = false }
  }, [lang, temElenco, retrySeq])

  const estadoPronto = !temElenco || npcState?.lang === lang
  const clock = npcState?.lang === lang ? npcState.clock : relogioInicial()
  const memory = npcState?.lang === lang ? npcState.memory : memoriaVazia()
  const agora = useMemo(() => (temElenco && npcState?.lang === lang ? agoraDoJogo(npcState.clock, realNow) : realNow), [temElenco, npcState, lang, realNow])

  // Confirma só depois da gravação. A trava síncrona também cobre dois toques antes do rerender.
  const persist = async (action: () => Promise<void>, affectsInventory = false) => {
    if (saving.current || npcState?.lang !== lang) return false
    saving.current = true
    setBusy(true)
    onBusy?.(true)
    let failed = false
    try {
      await action()
      return true
    } catch {
      // Um presente pode ter sido interrompido entre os dois documentos. Releia o journal
      // antes de permitir outra ação; jamais continue usando o snapshot da bolsa antigo.
      failed = true
      setNpcState(null)
      setLoadErr(true)
      return false
    } finally {
      saving.current = false
      setBusy(false)
      onBusy?.(failed && affectsInventory ? 'retry' : false)
    }
  }

  const commitClock = (next: RelogioEstado) => persist(async () => {
    await saveRelogio(lang, next)
    setRealNow(new Date())
    setNpcState(prev => prev?.lang === lang ? { ...prev, clock: next } : prev)
  })
  const commitMemory = (next: MemoriaMundo) => persist(async () => {
    await saveMemoria(lang, next)
    setNpcState(prev => prev?.lang === lang ? { ...prev, memory: next } : prev)
  })
  const commitGift = (npc: Morador, itemId: string) => persist(async () => {
    const next = await salvarPresente(lang, memory, inv, npc, itemId, agoraDoJogo(clock, new Date()))
    onInv?.(next.inv)
    setNpcState(prev => prev?.lang === lang ? { ...prev, memory: next.memoria } : prev)
  }, true)

  const [minkaFeita, setMinkaFeita] = useState<boolean | null>(null)
  const [news, setNews] = useState<Novidade[] | null>(null)
  const [aberto, setAberto] = useState<string | null>(null)
  const [residentes, setResidentes] = useState<ResidentesSave | null>(null)
  const [tentativa, setTentativa] = useState(0)
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState('')
  const [visitanteAberto, setVisitanteAberto] = useState(false)
  useEffect(() => { loadRun(minkaQuest()).then(r => setMinkaFeita(r.terminada)).catch(() => setMinkaFeita(false)) }, [])
  useEffect(() => {
    let ativa = true
    loadResidentes(new Date()).then(st => { if (ativa) setResidentes(st) })
      .catch(() => { if (ativa) setErro('Não foi possível carregar os moradores.') })
    return () => { ativa = false }
  }, [tentativa])

  // residentes de moradores.ts gravam datas reais: a visita simulada pelo relógio do jogo não entra no save
  const atualizar = async (mudar: (st: ResidentesSave) => ResidentesSave) => {
    setOcupado(true)
    setErro('')
    try {
      const st = await saveResidentes(realNow, mudar)
      setResidentes(st)
      return st
    } catch {
      setErro('Não foi possível salvar a conversa. Tente de novo.')
      return null
    } finally {
      setOcupado(false)
    }
  }
  const dia = iso(agora)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const avisos = useMemo(() => minkaFeita === null ? [] : mural(agora, { minkaFeita }), [minkaFeita, dia])
  // novidades: compara com a última visita e marca esta como vista (uma vez por abertura da aba).
  // O fallback sem elenco usa a hora real; só a visita simulada não atualiza o save legado.
  useEffect(() => {
    if (minkaFeita === null || news || !estadoPronto) return
    let live = true
    loadVisto().then(v => {
      if (!live) return
      setNews(novidades(v, agora, avisos, VISITANTES_MUNDO, WORLD_NPCS))
      if (!temElenco || clock.avancoMin === 0) saveVisto({ data: iso(agora), avisos: [...new Set([...(v?.avisos || []), ...avisos.map(a => a.id)])] })
    }).catch(() => { if (live) setNews([]) })
    return () => { live = false }
  }, [minkaFeita, estadoPronto])

  if (temElenco && !estadoPronto) {
    if (loadErr) {
      return (
        <div className="grid gap-2">
          <p className="text-[14px] text-muted">Não foi possível carregar ou salvar o relógio e a memória dos moradores.</p>
          <div>
            <button type="button" className="btn sm" onClick={() => setRetrySeq(n => n + 1)}>Tentar novamente</button>
          </div>
        </div>
      )
    }
    return <p className="text-muted">Abrindo a cidade…</p>
  }

  const hoje = WORLD_EVENTS.filter(e => e.regiao === REGIAO && inWindow(e, agora))
  const vem = proximos(agora, REGIAO, 4)
  // o Diretor anda pela hora real (a mesma do Diário de Aventuras); o paradeiro exibido segue a hora do jogo
  const encontros = encontrosNaRua(diretor?.estado || null, realNow)
  const fatos = diretor?.estado ? fatosDe(diretor.estado) : {}
  const situacao = (npc: string) => encontros.filter(e => e.npc === npc)
  // Residentes ocasionais entram no mesmo endereço que os âncoras, sem clone.
  const pessoas = ROTINAS_CIDADE.filter(r => WORLD_NPCS[r.npc] &&
    (ROTINAS.includes(r) || situacao(r.npc).length || ROTINAS_DIRETOR.includes(r) &&
      diretor?.estado?.instancias.some(i => i.slots.pessoa.id === r.npc) &&
      !(r.npc === 'dir-joris-beck' && fatos['dir-walz:joris']?.valor === 'fim')))
    .sort((a, b) => situacao(b.npc).length - situacao(a.npc).length)
  const noticias = [...novidadesDiretor(diretor?.estado?.visita), ...(news || [])]
  // com elenco, Moradores.tsx já diz onde está cada um: aqui ficam só os encontros do Diretor
  // e os residentes ocasionais que não fazem parte do elenco
  const idsElenco = new Set(elenco.map(m => m.id))
  const lista = temElenco ? pessoas.filter(r => situacao(r.npc).length || !idsElenco.has(r.npc)) : pessoas
  const tappable = app.global.current === 'de'
  const temRecado = residentes && !residentes.visita.anotacao && visitanteAgora(residentes, realNow).tipo === 'recado'
  const rua = ouvidos(agora)
  const lugaresAtuais = [...new Set([
    ...pessoas.filter(r => !VISITANTES_MUNDO[r.npc] || WORLD_EVENTS.some(e => e.regiao === REGIAO && e.id === VISITANTES_MUNDO[r.npc] && inWindow(e, realNow)))
      .map(r => paradeiro(r, realNow).lugar.id).filter(Boolean),
    ...ouvidos(realNow).map(r => r.onde.lugar.id),
  ])].filter(l => l !== 'casa')
  const lingua = app.global.current
  const nivel = app.global.langs[lingua]?.level || 'A0'

  const resumoHoje = hoje.map(e => {
    const h = horasDoDia(e, agora), on = abertoAgora(e, agora)
    return `${e.de}: ${h ? (on ? `aberto até ${h[1].replace(':', 'h')}` : `${h[0].replace(':', 'h')}–${h[1].replace(':', 'h')}`) : 'hoje'}`
  }).join(' · ')

  return (
    <div className="grid gap-4">
      {busy && <p role="status" className="text-muted text-[13px]">Salvando…</p>}
      {temElenco ? (
        focoMorador ? (
          <p className="text-[13px] text-muted flex flex-wrap items-center justify-between gap-2">
            <span><b>Freiburg</b> · {DIAS_PT[agora.getDay()]} · <b className="num">{formatarHora(agora).replace(':', 'h')}</b> · {PERIODO_PT[periodoDoDia(agora)]}</span>
            <span className="tag">{clock.avancoMin === 0 ? 'Hora real' : 'Hora do jogo'}</span>
          </p>
        ) : (
          <div className="grid gap-1.5">
            <RelogioJogo
              agora={agora}
              clock={clock}
              onEsperarHora={() => { void commitClock(avancar(clock, 60)) }}
              onEsperarPeriodo={(p: Momento) => { const real = new Date(); void commitClock(esperarAte(clock, real, p)) }}
              onVoltarReal={() => { void commitClock(voltarAHoraReal()) }}
              busy={busy}
            />
            {resumoHoje && <p className="text-[12.5px] text-muted px-0.5">{resumoHoje}.</p>}
          </div>
        )
      ) : (
        <p className="text-[14px] text-muted">Freiburg, {DIAS_PT[agora.getDay()]}, {dataPt(agora)} · {hm(agora)} · {MOMENTOS[momento(agora)]}. O relógio da cidade é o do seu aparelho.</p>
      )}

      {temElenco && (
        <Moradores
          key={lang}
          lang={lang}
          agora={agora}
          elenco={elenco}
          memory={memory}
          inv={inv}
          onMemory={commitMemory}
          onGift={onInv ? commitGift : undefined}
          busy={busy}
          onFocusChange={setFocoMorador}
        />
      )}

      {(!temElenco || !focoMorador) && <>
        {(temRecado || noticias.length > 0) && <section className="card p-3 grid gap-1" aria-labelledby="cidade-novidades">
          <h3 id="cidade-novidades" className="display text-[17px]">Novidades</h3>
          {temRecado && <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <p className="text-[14px]">{VISITANTE.nome} deixou um recado no café. O caderno continua lá.</p>
            <button type="button" className="btn sm" aria-controls="cidade-visitante" onClick={() => {
              setVisitanteAberto(true)
              const visita = document.getElementById('cidade-visitante')
              visita?.focus({ preventScroll: true })
              visita?.scrollIntoView({ block: 'start' })
            }}>Abrir o recado</button>
          </div>}
          {noticias.map((n, i) => <p key={i} className="text-[14px]">{n.texto}</p>)}
        </section>}

        {erro && <p className="text-[14px]" role="alert">{erro}</p>}
        {residentes ? <>
          <ConviteVizinhoCidade residentes={residentes} agora={realNow} />
          <MoradoraDaCidade st={residentes} agora={realNow} ocupado={ocupado || busy} atualizar={atualizar} />
          <VisitanteDaCidade st={residentes} agora={realNow} ocupado={ocupado || busy} atualizar={atualizar} aberto={visitanteAberto} onAbrir={setVisitanteAberto} />
        </> : erro ? <button type="button" className="btn sm justify-self-start" onClick={() => { setErro(''); setTentativa(n => n + 1) }}>Tentar de novo</button>
          : <p className="text-[13px] text-muted" role="status">Carregando moradores…</p>}

        <section className="grid gap-2">
          <h3 className="display text-[17px]">Hoje na cidade</h3>
          {hoje.length === 0 && <p className="text-[14px] text-muted">Domingo ou feriado: a feira não monta, e a cidade anda mais devagar.</p>}
          {hoje.map(e => {
            const h = horasDoDia(e, agora), on = abertoAgora(e, agora)
            return <div key={e.id} className="rounded-lg px-3 py-2 border">
              <p className="text-[14.5px]"><b>{e.de}</b> <span className="text-muted">· {e.nome} · {e.lugar}</span></p>
              <p className="text-[13px] text-muted">{h ? (on ? `Aberto agora, até ${h[1].replace(':', 'h')}.` : `Hoje das ${h[0].replace(':', 'h')} às ${h[1].replace(':', 'h')}.`) : 'O dia todo.'} {cap(e.muda.join('; '))}.</p>
            </div>
          })}
        </section>

        {(!temElenco || lista.length > 0 || diretor?.busy || diretor?.erro) && <section className="grid gap-2" aria-label={temElenco ? 'Encontros na rua' : 'Onde está cada um agora'}>
          <h3 className="display text-[17px]">{temElenco ? 'Encontros na rua' : 'Onde está cada um agora'}</h3>
          {diretor?.busy && <p className="text-[13px] text-muted" role="status">Ouvindo as novidades da rua…</p>}
          {diretor?.erro && <p role="alert" className="text-[13px]">{diretor.erro} <button className="btn sm" onClick={diretor.recarregar}>Tentar novamente</button></p>}
          <ul className="grid gap-1.5">
            {lista.map(r => {
              const npc = WORLD_NPCS[r.npc], ev = VISITANTES_MUNDO[r.npc]
              if (ev && !WORLD_EVENTS.some(e => e.id === ev && inWindow(e, agora))) return <li key={r.npc} className="text-[14px]"><b>{npc.nome}</b> <span className="text-muted">· fora da cidade; volta no {WORLD_EVENTS.find(e => e.id === ev)?.nome}</span></li>
              const p = paradeiro(r, agora)
              const volta = !p.trabalhando && r.trabalho ? proximaVez(r.npc, r.trabalho, agora) : null
              return <li key={r.npc} className={'text-[14px]' + (situacao(r.npc).length ? ' cidade-encontro' : '')}><b>{npc.nome}</b> <span className="text-muted">({npc.papel})</span> · {p.lugar.id === 'casa' ? '' : p.lugar.nome + ': '}{p.faz}{p.ate ? `, até ${p.ate.replace(':', 'h')}` : ''}.
                {volta && <span className="text-muted"> No trabalho de novo {quandoPt(volta, agora)}.</span>}
                {situacao(r.npc).map(e => <div key={e.id} className="cidade-sinal">
                  <button type="button" className="text-left" data-encontro-id={e.id} disabled={diretor?.busy || busy}
                    onClick={() => onAventura?.(e.id)} aria-label={`${npc.nome}: ${e.sinal} — abrir ${e.titulo}`}>
                    <Icon n="chat" size={16} /> <span>{e.sinal} <span className="cidade-seta">→</span></span>
                  </button>
                  {p.lugar.id !== e.lugar && <small>Encontro combinado: {LUGARES[e.lugar]?.nome || e.lugar}.</small>}
                </div>)}
              </li>
            })}
          </ul>
        </section>}

        <CulturaCidade agora={realNow} lugares={lugaresAtuais} lingua={lingua} nivel={nivel} />

        {rua.length > 0 && <section className="grid gap-2">
          <h3 className="display text-[17px]">O que se ouve pela cidade</h3>
          <p className="text-[12.5px] text-muted">Conversas de passagem, sem precisar aceitar uma aventura. A conversa muda a cada hora e nos festivais.</p>
          {rua.map(({ res, onde, fala }) => <div key={res.id} className="rounded-lg px-3 py-2 border">
            <p className="text-[13px] text-muted"><b>{res.nome}</b> ({res.papel}) · {onde.lugar.nome}: {onde.faz}</p>
            {tappable ? <TapText text={fala.de} glossFor={glossForLine('de', fala.de) as any} className="text-[15px] leading-snug" /> : <p lang="de" className="text-[15px] leading-snug">{fala.de}</p>}
            {aberto === res.id && <p className="text-[13px] text-muted mt-1">{fala.pt}</p>}
            <div className="flex flex-wrap gap-2 mt-1.5">
              <button className="btn sm ghost" onClick={() => speak([{ text: fala.de, language: 'de' }], 'de').catch(() => {})}><Icon n="sound" size={16} /> Ouvir</button>
              <button className="btn sm ghost" aria-pressed={aberto === res.id} onClick={() => setAberto(x => x === res.id ? null : res.id)}>Resumo</button>
            </div>
          </div>)}
        </section>}

        <section className="grid gap-2">
          <h3 className="display text-[17px]">Mural da Münsterplatz</h3>
          <p className="text-[12.5px] text-muted">Troca toda segunda. Toque numa palavra para a glosa; o resumo em português fica atrás do botão.</p>
          {avisos.map((a: Aviso) => <div key={a.id} className="card p-3">
            {tappable ? <TapText text={a.de} glossFor={glossForLine('de', a.de) as any} className="text-[15.5px] leading-snug" /> : <p lang="de" className="text-[15.5px] leading-snug">{a.de}</p>}
            {aberto === a.id && <p className="text-[13px] text-muted mt-1">{a.pt}</p>}
            <div className="flex flex-wrap gap-2 mt-2">
              <button className="btn sm ghost" onClick={() => speak([{ text: a.de, language: 'de' }], 'de').catch(() => {})}><Icon n="sound" size={16} /> Ouvir</button>
              <button className="btn sm ghost" aria-pressed={aberto === a.id} onClick={() => setAberto(x => x === a.id ? null : a.id)}>Resumo</button>
              {a.abre && <button className="btn sm" disabled={busy} onClick={() => onPlay(a.abre!)}>Ajudar</button>}
            </div>
          </div>)}
        </section>

        {vem.length > 0 && <section className="grid gap-1">
          <h3 className="display text-[17px]">O que vem aí</h3>
          {vem.map(({ ev, data, dias }) => <p key={ev.id} className="text-[14px]"><b>{ev.de}</b> <span className="text-muted">· {ev.nome}, {dataPt(data)} ({dias === 1 ? 'amanhã' : `em ${dias} dias`})</span></p>)}
          <p className="text-[12.5px] text-muted">Perdeu um festival? Ele fica no Diário em reprise, com as mesmas lembranças.</p>
        </section>}
      </>}
    </div>
  )
}

