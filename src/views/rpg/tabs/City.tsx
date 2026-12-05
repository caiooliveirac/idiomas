// Aba Cidade (frente "calendário, festivais e cidade viva"): Freiburg agora. O que está acontecendo hoje,
// onde cada pessoa está neste minuto, o mural da Münsterplatz e o que mudou desde a sua última visita.
// As regras ficam em calendar.ts, routines.ts, acontecimentos.ts, residentes.ts e moradores.ts. Nada aqui paga XP (D-84).
import { useEffect, useMemo, useState } from 'react'
import { app } from '../../../state'
import { speak } from '../../../lib/claude'
import { Icon } from '../../world3d/hud/icons'
import { TapText } from '../../WordSheet'
import { glossForLine } from '../../../lib/rpg/curriculum'
import { MOMENTOS, WORLD_EVENTS, abertoAgora, horasDoDia, inWindow, iso, momento, proximos } from '../../../lib/rpg/calendar'
import { DIAS_PT, ROTINAS, ondeEsta, proximaVez, quandoPt } from '../../../lib/rpg/routines'
import { loadVisto, mural, novidades, saveVisto, type Aviso, type Novidade } from '../../../lib/rpg/acontecimentos'
import { ouvidos } from '../../../lib/rpg/residentes'
import { loadRun } from '../../../lib/rpg/save'
import { minkaQuest } from '../../../lib/rpg/packs/cidade-minka'
import { VISITANTES_MUNDO, WORLD_NPCS } from '../../../lib/rpg/stories'
import { VISITANTE, loadResidentes, saveResidentes, visitanteAgora, type ResidentesSave } from '../../../lib/rpg/moradores'
import { MoradoraDaCidade, VisitanteDaCidade } from './CityResidents'
import { ConviteVizinhoCidade } from './CityNeighborInvite'

const REGIAO = 'de-altstadt'
const hm = (d: Date) => `${d.getHours()}h${String(d.getMinutes()).padStart(2, '0')}`
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const dataPt = (d: Date) => d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })

export function City({ onPlay }: { onPlay: (questId: string) => void }) {
  const [agora, setAgora] = useState(() => new Date())
  // o relógio da cidade anda enquanto a aba está aberta (feira fecha, Frau Keller sai com a Luna)
  useEffect(() => { const t = setInterval(() => setAgora(new Date()), 60_000); return () => clearInterval(t) }, [])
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

  const atualizar = async (mudar: (st: ResidentesSave) => ResidentesSave) => {
    setOcupado(true)
    setErro('')
    try {
      const st = await saveResidentes(agora, mudar)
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
  // novidades: compara com a última visita e marca esta como vista (uma vez por abertura da aba)
  useEffect(() => {
    if (minkaFeita === null || news) return
    loadVisto().then(v => {
      setNews(novidades(v, agora, avisos, VISITANTES_MUNDO, WORLD_NPCS))
      saveVisto({ data: iso(agora), avisos: [...new Set([...(v?.avisos || []), ...avisos.map(a => a.id)])] })
    }).catch(() => setNews([]))
  }, [minkaFeita])

  const hoje = WORLD_EVENTS.filter(e => e.regiao === REGIAO && inWindow(e, agora))
  const vem = proximos(agora, REGIAO, 4)
  const pessoas = ROTINAS.filter(r => WORLD_NPCS[r.npc])
  const tappable = app.global.current === 'de'
  const temRecado = residentes && !residentes.visita.anotacao && visitanteAgora(residentes, agora).tipo === 'recado'
  const rua = ouvidos(agora)

  return (
    <div className="grid gap-4">
      <p className="text-[14px] text-muted">Freiburg, {DIAS_PT[agora.getDay()]}, {dataPt(agora)} · {hm(agora)} · {MOMENTOS[momento(agora)]}. O relógio da cidade é o do seu aparelho.</p>

      {(temRecado || !!news?.length) && <section className="card p-3 grid gap-1" aria-labelledby="cidade-novidades">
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
        {news?.map((n, i) => <p key={i} className="text-[14px]">{n.texto}</p>)}
      </section>}

      {erro && <p className="text-[14px]" role="alert">{erro}</p>}
      {residentes ? <>
        <ConviteVizinhoCidade residentes={residentes} agora={agora} />
        <MoradoraDaCidade st={residentes} agora={agora} ocupado={ocupado} atualizar={atualizar} />
        <VisitanteDaCidade st={residentes} agora={agora} ocupado={ocupado} atualizar={atualizar} aberto={visitanteAberto} onAbrir={setVisitanteAberto} />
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

      <section className="grid gap-2">
        <h3 className="display text-[17px]">Onde está cada um agora</h3>
        <ul className="grid gap-1.5">
          {pessoas.map(r => {
            const npc = WORLD_NPCS[r.npc], ev = VISITANTES_MUNDO[r.npc]
            if (ev && !WORLD_EVENTS.some(e => e.id === ev && inWindow(e, agora))) return <li key={r.npc} className="text-[14px]"><b>{npc.nome}</b> <span className="text-muted">· fora da cidade; volta no {WORLD_EVENTS.find(e => e.id === ev)?.nome}</span></li>
            const p = ondeEsta(r.npc, agora)!
            const volta = !p.trabalhando && r.trabalho ? proximaVez(r.npc, r.trabalho, agora) : null
            return <li key={r.npc} className="text-[14px]"><b>{npc.nome}</b> <span className="text-muted">({npc.papel})</span>: {p.faz}{p.ate ? `, até ${p.ate.replace(':', 'h')}` : ''}.
              {volta && <span className="text-muted"> No trabalho de novo {quandoPt(volta, agora)}.</span>}</li>
          })}
        </ul>
      </section>

      {rua.length > 0 && <section className="grid gap-2">
        <h3 className="display text-[17px]">O que se ouve pela cidade</h3>
        <p className="text-[12.5px] text-muted">Moradores que não estão em nenhuma história, cada um na sua rotina. A conversa muda a cada hora e nos festivais.</p>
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
            {a.abre && <button className="btn sm" onClick={() => onPlay(a.abre!)}>Ajudar</button>}
          </div>
        </div>)}
      </section>

      {vem.length > 0 && <section className="grid gap-1">
        <h3 className="display text-[17px]">O que vem aí</h3>
        {vem.map(({ ev, data, dias }) => <p key={ev.id} className="text-[14px]"><b>{ev.de}</b> <span className="text-muted">· {ev.nome}, {dataPt(data)} ({dias === 1 ? 'amanhã' : `em ${dias} dias`})</span></p>)}
        <p className="text-[12.5px] text-muted">Perdeu um festival? Ele fica no Diário em reprise, com as mesmas lembranças.</p>
      </section>}
    </div>
  )
}
