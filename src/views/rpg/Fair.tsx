import { useEffect, useState } from 'react'
import { app } from '../../state'
import { logEvent } from '../../lib/events'
import { Adventure } from './Adventure'
import { RELOGIO_ID, WORLD_CATALOG, WORLD_NPCS } from '../../lib/rpg/stories'
import { FAIR_FOLLOWUP, FAIR_QUEST, fairLine, fairMemory, fairReadingAssisted } from '../../lib/rpg/fair'
import { levelForCefr } from '../../lib/rpg/pilotLines'
import { ajuda, nodeOf, options, restaurar, step, type Edge, type QuestDef, type Run } from '../../lib/rpg/quest'
import { GameWindow } from '../world3d/hud/Hud'
import { FairConversation, type BrandtHint } from './FairConversation'
import { useAdventure } from './useAdventure'
import './fair.css'

type Tab = 'diario' | 'bolsa' | 'conversa'
type Game = ReturnType<typeof useAdventure>

function Compass({ broken, reversed = false, position = '' }: { broken: boolean; reversed?: boolean; position?: string }) {
  return <div aria-hidden="true" className={'fair-compass ' + position + (reversed ? ' reversed' : '')}>
    <div className="fair-dial"><b>N</b><i className="fair-needle"/>{position === 'agulha-presa' || position === 'oficina' ? <i className="fair-wedge"/> : null}<small>B 17</small>{broken && <i className="fair-crack"/>}</div>
  </div>
}

function Loading({ game, onClose }: { game: Game; onClose: () => void }) {
  return <GameWindow title="A feira das descobertas" icon="bag" onClose={onClose}>
    {game.error ? <p role="alert">{game.error} <button className="btn" onClick={game.reload}>Reabrir o diário</button></p> : <p>Abrindo o diário…</p>}
  </GameWindow>
}

export function Fair({ onClose }: { onClose: () => void }) {
  const game = useAdventure(FAIR_QUEST)
  const [clock, setClock] = useState(false)
  const [visitArchive, setVisitArchive] = useState(false)
  const primary = game.snapshot?.run
  if (clock) return <Adventure lang="de" initialStoryId={RELOGIO_ID} onClose={onClose}/>
  if (!primary) return <Loading game={game} onClose={onClose}/>
  if (visitArchive && primary.terminada) return <Archive primary={primary} onClose={onClose}/>
  return <FairDesk def={FAIR_QUEST} game={game} primary={primary} onClose={onClose} openArchive={() => setVisitArchive(true)} openClock={() => setClock(true)}/>
}

function Archive({ primary, onClose }: { primary: Run; onClose: () => void }) {
  const game = useAdventure(FAIR_FOLLOWUP)
  if (!game.snapshot) return <Loading game={game} onClose={onClose}/>
  return <FairDesk def={FAIR_FOLLOWUP} game={game} primary={primary} onClose={onClose}/>
}

function FairDesk({ def, game, primary, openArchive, openClock, onClose }: {
  def: QuestDef; game: Game; primary: Run; openArchive?: () => void; openClock?: () => void; onClose: () => void
}) {
  const [tab, setTab] = useState<Tab>('diario')
  const [hint, setHint] = useState('')
  const { inv, run, provenance } = game.snapshot!
  const node = nodeOf(def, run.no)
  const level = levelForCefr(app.global.langs.de?.level)
  const line = fairLine(node.id, level)
  const memory = fairMemory(primary, level)
  const translated = (run.ajuda[node.id] || 0) >= 4
  const photo = def.id === FAIR_FOLLOWUP.id
  const actions = options(def, run, inv).filter(o => !o.edge.assistida)
  const turn = actions.find(o => o.edge.id === 'testar-com-calco' || o.edge.id === 'girar-estojo')
  const notes = ['medida', 'formato'].flatMap((flag, i) => {
    const clue = run.flags.includes(flag) && fairLine(i === 0 ? 'ficha' : 'caderno', level)
    return clue ? [clue] : []
  })
  useEffect(() => { setHint('') }, [node.id])

  async function act(edge: Edge) {
    const hint = photo ? 'brandt-foto' : 'brandt-vidro'
    const consulted = run.flags.includes(hint) || (photo && primary.flags.includes('brandt-foto'))
    const selected = edge.desafio && (fairReadingAssisted(run) || consulted) ? edge.id + '-ajuda' : edge.id
    const r = step(def, WORLD_CATALOG, run, inv, selected)
    if (!r.ok || !await game.commit(r.inv, r.run, selected)) return
    if (r.evidencia) {
      logEvent({ kind: 'roleplay_turn', result: 'done', src: 'rpg', modality: 'read',
        item: def.id + '/' + edge.id, hints: r.evidencia.tipo === 'assistida' ? 1 : 0,
        meta: { rpg: def.id, tipo: r.evidencia.tipo, formato: 'selecao', alvo: r.evidencia.alvo },
      }, r.evidencia.lingua)
    }
  }
  async function translate() {
    if (!translated) await game.commit(inv, { ...run, ajuda: { ...run.ajuda, [node.id]: 4 } })
  }
  async function ask() {
    const h = ajuda(def, run)
    if (await game.commit(inv, h.run)) setHint(h.texto)
  }
  async function rememberHint(topic: BrandtHint) {
    const flag = 'brandt-' + topic
    if (run.flags.includes(flag) || (photo && primary.flags.includes(flag))) return true
    return game.commit(inv, { ...run, flags: [...run.flags, flag] })
  }
  const broken = !inv.items['vidro-b17'] && !inv.ops.includes('montar:restauro-b17')
  return <GameWindow title={def.titulo} sub={node.lugar} icon="bag" wide onClose={onClose}
    actions={<span className="tabular-nums" aria-label="Carteira">€ {inv.items.euro || 0}</span>}>
    <div className="seg fair-tabs mb-3" aria-label="Atividades da feira">
      <button aria-pressed={tab === 'diario'} onClick={() => setTab('diario')}>Diário</button>
      <button aria-pressed={tab === 'bolsa'} onClick={() => setTab('bolsa')}>Bolsa</button>
      <button aria-pressed={tab === 'conversa'} disabled={game.busy} onClick={() => setTab('conversa')}>Conversar com Brandt</button>
    </div>
    {game.error && <p role="alert">{game.error}</p>}
    {tab === 'conversa' ? <FairConversation memory={primary.no} level={app.global.langs.de?.level} onHint={rememberHint}/> :
      tab === 'bolsa' ? <section><h3 className="display text-lg">Na sua bolsa</h3>
        {Object.keys(inv.items).length === 0 && <p>Brandt deixou um estojo para você na banca.</p>}
        <ul className="fair-inventory">{Object.entries(inv.items).map(([id, n]) => {
          const item = WORLD_CATALOG.get(id), from = provenance[id]
          return <li key={id}><b>{n} × {item?.nome || id}</b><span>{item?.glosa}</span>
            {from && <small>{[from.lugar, from.com && WORLD_NPCS[from.com]?.nome, from.evento, from.quando.split('-').reverse().join('/')].filter(Boolean).join(' · ')}</small>}</li>
        })}</ul></section> :
      <fieldset disabled={game.busy} className="fair-desk">
        <div className="fair-object" aria-label="Estojo da bússola de agrimensor B 17">
          {turn ? <button className="fair-turn" onClick={() => void act(turn.edge)} aria-label={turn.edge.texto}>
            <Compass broken={broken} position={node.id}/><span>{turn.edge.texto}</span>
          </button> : <><Compass broken={broken} position={node.id}/><span>VERMESSUNGSKOMPASS · B 17</span></>}
        
        </div>
        <div className="fair-page">
          {openClock && (node.id === 'banca' || run.terminada) && <button className="underline justify-self-start text-sm" onClick={openClock}>Visitar a banca do relógio cuco</button>}
          <p className="fair-scene">{node.objetivo}</p>
          {line && <blockquote className="fair-slip">
            <small>{line.fonte}</small><p lang="de">{line.de}</p>
            {translated ? <p>{line.pt}</p> : <button className="underline" onClick={() => void translate()}>Traduzir</button>}
          </blockquote>}
          {photo && node.id === 'arquivo' && memory && <p lang="de" className="italic">{memory.de}</p>}
          {notes.length > 0 && (node.id === 'gavetas' || node.id === 'pecas') && <details className="fair-notes">
            <summary>Pistas anotadas ({notes.length})</summary>
            {notes.map(clue => <blockquote key={clue.fonte}><small>{clue.fonte}</small><p lang="de">{clue.de}</p></blockquote>)}
          </details>}
          {hint && <p role="status" className="fair-hint">{hint}</p>}
          {actions.filter(o => o !== turn).map(({ edge, bloqueio }) =>
            <button key={edge.id} className="btn fair-option" disabled={!!bloqueio} onClick={() => void act(edge)}>
              {node.id === 'provas' && edge.id !== 'reler-envelope' && <i className="fair-proof"><Compass broken={edge.id !== 'prova-nova'} reversed={edge.id === 'prova-invertida'}/></i>}
              <span>{edge.texto}{bloqueio && <small>{edge.id === 'comprar-vidro' ? 'Frau Yilmaz paga € 8 para desmontar a banca em O mapa da feirante.' : edge.flags?.length ? 'Consulte a ficha e o caderno' : bloqueio}</small>}</span>
            </button>)}
          {run.terminada && openArchive && <button className="btn y" onClick={openArchive}>Abrir o arquivo fotográfico de Brandt</button>}
          {run.terminada && <button className="btn" onClick={onClose}>Voltar à praça</button>}
          {!run.terminada && <div className="flex gap-3 flex-wrap text-sm">
            <button className="underline" onClick={() => void ask()}>Pedir uma pista</button>
            {run.no !== run.checkpoint && <button className="underline" onClick={() => void game.commit(inv, restaurar(run))}>Voltar ao ponto seguro</button>}
          </div>}
        </div>
      </fieldset>}
  </GameWindow>
}
