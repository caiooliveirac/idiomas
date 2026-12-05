import { useEffect, useRef, useState } from 'react'
import { app } from '../../state'
import { speak } from '../../lib/claude'
import { readEvents } from '../../lib/events'
import { unitStates, type UnitState } from '../../lib/rpg/curriculum'
import { levelFor } from '../../lib/rpg/pilotLines'
import { GameWindow } from '../world3d/hud/Hud'
import { Challenge } from '../rpg/Challenge'
import { actOnStage, stageActions, stageHint, stageItems, stageObjective, stageTexts, type StageAction, type StageSnapshot } from '../../lib/world/story/bridge'
import { RE_ITEM } from '../../lib/rpg/packs/relogio-esquecido'
import { FAIR_DOOR, residentInfo } from '../../lib/world/story/sites'
import type { StageText } from '../../lib/world/story/types'
import type { Interaction } from './engine'
import type { RegionDef } from '../../lib/world/region'
import { RELOGIO_ESQUECIDO_PALCO as PLAN } from '../../lib/world/story/relogio-esquecido'

export function Bilingual({ text, npc }: { text: StageText; npc?: string }) {
  return <div className="card p-3">
    <p lang={text.lingua} className="text-[17px] leading-snug">{text.texto}</p>
    <p className="text-sm text-muted mt-1">{text.glosa}</p>
    <button className="btn sm ghost mt-1" onClick={() => void speak([{ text: text.texto, voice: npc ? `npc:${npc}` : undefined, language: text.lingua }], text.lingua).catch(() => {})}>🔊 Ouvir</button>
  </div>
}

/** O painel vive na própria cena; as opções são atos do lugar, não atalhos do Diário. */
export type StoryFocus = Pick<Interaction, 'region' | 'visit'> & { target: Pick<Interaction['target'], 'kind' | 'id' | 'label'> }

export function StoryPanel({ interaction, snapshot, now, close, onSnapshot, walk }: {
  interaction: StoryFocus; snapshot: StageSnapshot | null; now: Date; close(): void; onSnapshot(s: StageSnapshot): void; walk(id: string): void
}) {
  const { region, target } = interaction
  const actions = stageActions(snapshot, region.id, target.id, now)
  const [choice, setChoice] = useState<StageAction | null>(null)
  const [translated, setTranslated] = useState(false)
  // A glosa já lida conta como ajuda mesmo ao ocultá-la ou voltar à lista
  // e reabrir a mesma ação. A memória vale só para este painel e esta aresta.
  const translatedEdges = useRef(new Set<string>())
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<{ texts: StageText[]; gained: string[]; saved: boolean } | null>(null)
  const [error, setError] = useState('')
  const [units, setUnits] = useState<Map<string, UnitState> | null>(null)
  const allTexts = stageTexts(snapshot, region.id, target.id, now, app.global.langs[region.lang]?.level)
  // Não dar a resposta traduzida antes de uma escuta/leitura independente.
  const hasSameDocument = actions.some(a => ['re-anuncio', 're-canhoto', 're-livro', 're-postal', 're-gravura'].includes(a.edge.id))
  const texts = hasSameDocument ? [] : allTexts
  const hint = stageHint(snapshot, target.id, now)
  const line = choice?.line
  useEffect(() => {
    if (!line) return
    let live = true
    setUnits(null)
    readEvents(line.lingua, 'roleplay_turn').then(ev => { if (live) setUnits(unitStates(ev)) }).catch(() => { if (live) setUnits(new Map()) })
    return () => { live = false }
  }, [line])
  const v = line && units ? line.nivel[levelFor(line, app.global.langs[line.lingua]?.level, units)] : null
  async function perform(a: StageAction, assisted = false, tentativas = 1, unidades: string[] = []) {
    if (busy || a.interaction.tipo === 'viagem') return
    const edge = assisted || translatedEdges.current.has(a.edge.id) ? a.assisted : a.edge
    if (!edge) return
    setBusy(true); setError('')
    try {
      const r = await actOnStage({ region: region.id, target: target.id, quest: a.quest, edge: edge.id, tentativas, unidades })
      onSnapshot(r.snapshot)
      if (r.ok === false) { setError(r.motivo); setChoice(null); return }
      setResult(r); setChoice(null); setTranslated(false)
    } catch { setError('Não foi possível confirmar a ação. Tente novamente.') }
    finally { setBusy(false) }
  }
  function select(a: StageAction) {
    setResult(null); setError('')
    if (a.line) { setUnits(null); setChoice(a); setTranslated(false) }
    else void perform(a)
  }
  const npc = target.kind === 'resident' ? target.id : undefined
  return <GameWindow title={target.label || 'Um detalhe da cidade'} sub={region.name} icon={target.kind === 'resident' ? 'chat' : 'book'} onClose={() => { if (!busy) close() }}>
    <div className="grid gap-3" aria-busy={busy}>
      {error && <p role="alert" className="text-sm">{error}</p>}
      {busy ? <p role="status">Guardando o que aconteceu…</p> : choice && line && !v ? <p role="status">Abrindo a fala…</p> : choice && line && v ? <>
        {translated ? <>
          <Bilingual text={{ lingua: line.lingua, texto: v.fala, glosa: v.glosa }} npc={line.npc} />
          <button className="btn" onClick={() => void perform(choice, true, 1, v.ensina)}>Continuar com tradução</button>
          <button className="btn sm ghost" onClick={() => setTranslated(false)}>Tentar sem tradução</button>
        </> : <>
          <Challenge key={choice.edge.id} edge={choice.edge} line={line} states={units} hasHelp={!!choice.assisted}
            helpLevel={snapshot?.runs[choice.quest]?.ajuda[snapshot.runs[choice.quest].no] || 0}
            onDone={(assisted, attempts, u) => void perform(choice, (assisted || attempts > 1) && !!choice.assisted, attempts, u)} onBack={() => setChoice(null)} />
          {choice.assisted && <button className="btn sm ghost" onClick={() => {
            translatedEdges.current.add(choice.edge.id)
            setTranslated(true)
          }}>Ler com tradução e seguir</button>}
        </>}
      </> : <>
        {result ? <>
          {result.texts.map((t, i) => <Bilingual key={i} text={t} npc={npc} />)}
          {result.gained.length > 0 && <p className="card p-3 text-sm" role="status"><b>Na Bolsa:</b> {result.gained.join(' · ')}</p>}
          {!result.saved && <p role="alert">O save não confirmou a gravação. O progresso continua nesta sessão.</p>}
          {!result.texts.length && result.gained.length === 0 && <p role="status">Feito.</p>}
        </> : <>
          {texts.map((t, i) => <Bilingual key={i} text={t} npc={npc} />)}
          {target.id === FAIR_DOOR && <Bilingual text={PLAN.textos.find(t => t.id === 're-cartaz-feira')!.textos[0]} />}
          {npc && !texts.length && <Bilingual text={{ lingua: region.lang === 'fr' ? 'fr' : 'de', texto: region.residents.find(r => r.id === npc)?.greeting || (region.lang === 'fr' ? 'Bonjour!' : 'Guten Tag!'), glosa: 'Bom dia!' }} npc={npc} />}
          {hint && <p className="text-sm text-muted">{hint}</p>}
          {target.id === FAIR_DOOR && <button className="btn sm ghost justify-self-start" onClick={() => walk('consulta-47')}>Ir à caixa externa</button>}
        </>}
        {actions.filter(a => a.interaction.tipo !== 'viagem' && (a.interaction.tipo !== 'porta' || a.edge.id === 're-sair-sala' && target.id === FAIR_DOOR)).map(a =>
          <button className="btn text-left justify-start" key={a.edge.id} onClick={() => select(a)}>
            {a.edge.id === 're-sair-sala' ? 'Retomar pela caixa externa' : a.edge.texto}
          </button>)}
        {actions.some(a => a.interaction.tipo === 'viagem') && <p className="text-sm text-muted">A pista já indica Saint-Claire. O embarque em 3D será a próxima etapa do Mundo (beta).</p>}
        <button className="btn sm ghost justify-self-start" onClick={close}>Voltar ao mundo</button>
      </>}
    </div>
  </GameWindow>
}

export function StoryGuide({ snapshot, now, region, close, walk, openDiary, inspect }: {
  snapshot: StageSnapshot | null; now: Date; region: RegionDef; close(): void; walk(id: string): void; openDiary(): void; inspect(id: string, name: string): void
}) {
  const objective = stageObjective(snapshot)
  const items = stageItems(snapshot)
  const available = [
    ...region.residents.map(r => ({ id: r.id, name: r.name })),
    ...region.props.filter(p => p.access).map(p => ({ id: p.id, name: p.sign })),
    ...region.exits.filter(e => e.kind === 'door').map(e => ({ id: e.id, name: e.sign })),
  ].filter(t => stageActions(snapshot, region.id, t.id, now).length)
  const required = objective?.node.lugar
  const npc = ['oficina', 'reencontro'].includes(objective?.node.id) ? 'frau-sommer' : objective?.node.id === 'porta' ? 'herr-brandt' : null
  // Se o objetivo está do outro lado de uma porta, a caminhada termina
  // na soleira, não transporta nem inicia conversa à distância.
  const nextDoors = region.exits.filter(e => e.kind === 'door' && (
    required?.startsWith('Uhrenwerkstatt') && e.id === 'door-werkstatt' ||
    required?.startsWith('Antiquariat') && ['door-antiquariat', FAIR_DOOR, 'door-gasthaus'].includes(e.id)))
  for (const door of nextDoors) if (!available.some(t => t.id === door.id)) available.push({ id: door.id, name: door.sign })
  return <GameWindow title="Pistas e Bolsa" sub={objective?.title} icon="bag" onClose={close}>
    <div className="grid gap-3 text-sm">
      {objective && <><p><b>Próximo lugar:</b> {required}</p><p>{objective.node.objetivo}</p></>}
      {npc && <p className="text-muted"><b>{npc === 'frau-sommer' ? 'Frau Sommer' : 'Herr Brandt'}:</b> {residentInfo(npc, now)}</p>}
      {region.kind === 'interior' && objective && !available.length && <p className="text-muted">O próximo passo fica fora desta sala. Saia pela porta.</p>}
      {!snapshot && <p role="status">Lendo o progresso…</p>}
      {available.length > 0 && <div className="grid gap-1">
        <p className="text-muted">Caminhar até…</p>
        {available.map(t => <button key={t.id} data-walk={t.id} className="btn sm text-left justify-start" onClick={() => walk(t.id)}>{t.name || t.id}</button>)}
      </div>}
      <div className="border-t border-line pt-2">
        <b>Objetos desta história na Bolsa</b>
        {items.length ? <ul className="grid gap-2 mt-2">{items.map(item => <li key={item.id}><span lang={item.lingua}>{item.name}</span><span className="block text-muted">{item.glosa}</span>
          {(item.id === RE_ITEM.relogio || stageActions(snapshot, region.id, item.id, now).length > 0) && <button className="btn sm ghost mt-1" onClick={() => inspect(item.id,item.name)}>Examinar na Bolsa</button>}
        </li>)}</ul> : <p className="text-muted">Nenhum, por enquanto.</p>}
      </div>
      <button className="btn sm ghost justify-self-start" onClick={openDiary}>Abrir Diário completo</button>
    </div>
  </GameWindow>
}
