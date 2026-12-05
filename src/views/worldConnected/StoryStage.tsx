import { useEffect, useRef, useState } from 'react'
import { app } from '../../state'
import { speak } from '../../lib/claude'
import { readEvents } from '../../lib/events'
import { unitStates, type UnitState } from '../../lib/rpg/curriculum'
import { levelFor } from '../../lib/rpg/pilotLines'
import { GameWindow } from '../world3d/hud/Hud'
import { Challenge } from '../rpg/Challenge'
import { actOnStage, christmasSecretOpen, recordStageMoment, stageActions, stageEpilogue, stageHint, stageItems, stageMemories, stageMoments, stageObjective, stageTexts, type StageAction, type StageMoment, type StageSnapshot } from '../../lib/world/story/bridge'
import { RE_FATO, RE_ITEM, ESQUECIDO_ID } from '../../lib/rpg/packs/relogio-esquecido'
import { railRoutes, routeAt, type RailRequest } from '../../lib/world/travel/rail'
import { BIBLIOTHEQUE, FAIR_DOOR, FREIBURG, WORKSHOP, residentInfo } from '../../lib/world/story/sites'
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

export function StoryPanel({ interaction, snapshot, now, close, onSnapshot, walk, board, studyAction }: {
  interaction: StoryFocus; snapshot: StageSnapshot | null; now: Date; close(): void; onSnapshot(s: StageSnapshot): void; walk(id: string): void; board(request?: RailRequest): boolean
  studyAction?: { label: string; run(): void }
}) {
  const { region, target } = interaction
  const actions = stageActions(snapshot, region.id, target.id, now)
  const moments = stageMoments(snapshot, region.id, target.id, now)
  const route = routeAt(region.id, target.id)
  const departure = route && railRoutes[route]
  const [choice, setChoice] = useState<StageAction | null>(null)
  const [translated, setTranslated] = useState(false)
  // Voltar à lista desmonta Challenge. Conservar ajuda (incluindo glosa,
  // transcrição e word sheet) e erros por aresta durante todo o painel.
  const challengeMarks = useRef(new Map<string, { assisted: boolean; errors: number }>())
  const markKey = (a: StageAction) => `${a.quest}/${a.edge.id}`
  const marksFor = (a: StageAction) => challengeMarks.current.get(markKey(a)) || { assisted: false, errors: 0 }
  const markAssisted = (a: StageAction) => challengeMarks.current.set(markKey(a), { ...marksFor(a), assisted: true })
  const markError = (a: StageAction) => {
    const marks = marksFor(a)
    challengeMarks.current.set(markKey(a), { ...marks, errors: marks.errors + 1 })
  }
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<{ texts: StageText[]; gained: string[]; saved: boolean; note?: string; epilogue?: ReturnType<typeof stageEpilogue> } | null>(null)
  const [error, setError] = useState('')
  const [units, setUnits] = useState<Map<string, UnitState> | null>(null)
  const allTexts = stageTexts(snapshot, region.id, target.id, now, app.global.langs[region.lang]?.level)
  // Não dar a resposta traduzida antes de uma escuta/leitura independente.
  const hasSameDocument = actions.some(a => ['re-anuncio', 're-canhoto', 're-livro', 're-postal', 're-gravura', 're-carta', 're-album', 're-trem', 're-retour'].includes(a.edge.id))
  const texts = hasSameDocument ? [] : allTexts
  const stageCena = hasSameDocument ? actions.find(a => a.line?.cena)?.line?.cena : undefined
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
    if (busy) return
    const marks = marksFor(a)
    // Inclusive se mudar para "Continuar com tradução" após errar.
    tentativas = Math.max(tentativas, marks.errors + 1)
    const edge = (assisted || marks.assisted || tentativas > 1) && a.assisted ? a.assisted : a.edge
    if (a.interaction.tipo === 'viagem') {
      if (!departure || !board({ quest: ESQUECIDO_ID, edge: edge.id, tentativas, unidades }))
        setError('A partida não foi confirmada. Aproxime-se do painel e tente novamente.')
      return
    }
    setBusy(true); setError('')
    try {
      const r = await actOnStage({ region: region.id, target: target.id, quest: a.quest, edge: edge.id, tentativas, unidades })
      onSnapshot(r.snapshot)
      if (r.ok === false) { setError(r.motivo); setChoice(null); return }
      const ended = a.quest === ESQUECIDO_ID && r.snapshot.runs[ESQUECIDO_ID].terminada
      setResult({ ...r, epilogue: ended ? stageEpilogue(r.snapshot) : null }); setChoice(null); setTranslated(false)
    } catch { setError('Não foi possível confirmar a ação. Tente novamente.') }
    finally { setBusy(false) }
  }
  async function performMoment(m: StageMoment) {
    if (busy) return
    setBusy(true); setError('')
    try {
      const r = await recordStageMoment(m.npc, m.fato)
      onSnapshot(r.snapshot)
      setResult({ texts: [m.response], gained: [], saved: r.saved, note: m.savedNote })
    } catch { setError('Não foi possível guardar esta lembrança. Tente novamente.') }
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
            priorAssisted={marksFor(choice).assisted} priorErrors={marksFor(choice).errors}
            onAssist={() => { markAssisted(choice) }} onWrong={() => markError(choice)}
            onDone={(assisted, attempts, u) => void perform(choice, assisted, attempts, u)} onBack={() => setChoice(null)} />
          {choice.assisted && <button className="btn sm ghost" onClick={() => {
            markAssisted(choice)
            setTranslated(true)
          }}>Ler com tradução e seguir</button>}
        </>}
      </> : <>
        {result ? <>
          {result.texts.map((t, i) => <Bilingual key={i} text={t} npc={npc} />)}
          {result.epilogue && <div className="card p-3 text-sm grid gap-1.5" role="status">
            <b>Reencontro concluído</b>
            <p>{result.epilogue.text}</p>
            <p className="text-muted">Lá fora, a vitrine da oficina já mudou — e a vizinhança da Münsterplatz também percebe. No painel de partidas, a linha 03 já aponta para <b>Plaza Mayor</b> (em breve no Mapa-múndi).</p>
          </div>}
          {result.note && <p className="text-sm text-muted" role="status">{result.note}</p>}
          {result.gained.length > 0 && <p className="card p-3 text-sm" role="status"><b>Na Bolsa:</b> {result.gained.join(' · ')}</p>}
          {!result.saved && <p role="alert">O save não confirmou a gravação. O progresso continua nesta sessão.</p>}
          {!result.texts.length && result.gained.length === 0 && !result.epilogue && !result.note && <p role="status">Registrado no Diário.</p>}
        </> : <>
          {stageCena && <p className="text-sm text-muted italic">{stageCena}</p>}
          {texts.map((t, i) => <Bilingual key={i} text={t} npc={npc} />)}
          {departure && <div className="rail-departures">
            <header lang={departure.from.lang}>{departure.from.lang === 'de' ? 'ABFAHRTEN' : 'DÉPARTS'}</header>
            <div className="rail-departures-row">
              <span>02</span><b lang={departure.to.lang}>{departure.to.lang === 'fr' ? 'Saint-Claire' : 'Freiburg'}</b>
              <span lang={departure.from.lang}>{departure.from.lang === 'de' ? 'Einsteigen' : 'À quai'}</span>
            </div>
            {departure.from.lang === 'de' && <div className="rail-departures-row"><span>01</span><b lang="de">Freiburg Nord</b><span lang="de">Später</span></div>}
            <div className="rail-departures-row rail-departures-planned">
              <span>03</span><b lang="es">Plaza Mayor</b>
              <span lang={departure.from.lang}>{departure.from.lang === 'de' ? 'Demnächst' : 'Prochainement'}</span>
            </div>
            <small>Horários e linha fictícios · viagem livre, sem custo. Linha 03 planejada no Mapa-múndi (ainda sem embarque).</small>
          </div>}
          {departure && !actions.some(a => a.interaction.tipo === 'viagem') && <Bilingual text={departure.scene.painel} />}
          {departure && !actions.some(a => a.interaction.tipo === 'viagem') && <button className="btn"
            onClick={() => { if (!board()) setError('Aproxime-se do painel para embarcar.') }}>Embarcar para {departure.to.lang === 'fr' ? 'Saint-Claire' : 'Freiburg'}</button>}
          {target.id === FAIR_DOOR && <Bilingual text={PLAN.textos.find(t => t.id === 're-cartaz-feira')!.textos[0]} />}
          {npc && !texts.length && <Bilingual text={{ lingua: region.lang === 'fr' ? 'fr' : 'de', texto: region.residents.find(r => r.id === npc)?.greeting || (region.lang === 'fr' ? 'Bonjour!' : 'Guten Tag!'), glosa: 'Bom dia!' }} npc={npc} />}
          {hint && <p className="text-sm text-muted">{hint}</p>}
          {['haltestelle', 'gare-saint-claire'].includes(target.id) && routeAt(region.id) && <button className="btn sm"
            onClick={() => walk(railRoutes[routeAt(region.id)!].from.target)}>Ir ao painel de partidas</button>}
          {target.id === FAIR_DOOR && <button className="btn sm ghost justify-self-start" onClick={() => walk('consulta-47')}>Ir à caixa externa</button>}
          {moments.map(m => m.saved && m.id !== 'cafe-segunda-cadeira'
            ? <p key={m.id} className="text-xs text-muted">{m.savedNote}</p>
            : <button key={m.id} className="btn sm text-left justify-start connected-story-action" onClick={() => void performMoment(m)}>{m.label}</button>)}
        </>}
        {actions.filter(a => a.interaction.tipo !== 'porta' || a.edge.id === 're-sair-sala' && target.id === FAIR_DOOR).map(a =>
          <button className="btn text-left justify-start connected-story-action" key={a.edge.id} onClick={() => select(a)}>
            {a.edge.id === 're-sair-sala' ? 'Retomar pela caixa externa' : a.edge.texto}
          </button>)}
        {studyAction && <button className="btn sm ghost justify-self-start connected-story-action" onClick={studyAction.run}>Atividade do caderno · {studyAction.label}</button>}
        <button className="btn sm ghost justify-self-start" onClick={close}>Voltar ao mundo</button>
      </>}
    </div>
  </GameWindow>
}

export function StoryGuide({ snapshot, now, region, close, walk, openDiary, inspect }: {
  snapshot: StageSnapshot | null; now: Date; region: RegionDef; close(): void; walk(id: string): void; openDiary(): void; inspect(id: string, name: string): void
}) {
  const objective = stageObjective(snapshot)
  const epilogue = stageEpilogue(snapshot)
  const memories = stageMemories(snapshot)
  const items = stageItems(snapshot)
  const albumHere = region.id === BIBLIOTHEQUE && objective?.node.id === 'archives' && !snapshot?.runs[ESQUECIDO_ID].flags.includes(RE_FATO.segredo)
  const available = [
    ...region.residents.map(r => ({ id: r.id, name: r.name })),
    ...region.props.filter(p => p.access).map(p => ({ id: p.id, name: p.sign })),
    ...region.exits.filter(e => e.kind === 'door').map(e => ({ id: e.id, name: e.sign })),
  ].filter(t => stageActions(snapshot, region.id, t.id, now).some(a => a.edge.id !== 're-bibliotheque' || albumHere))
  const rail = routeAt(region.id)
  if (rail && (!objective || ['trem', 'retour'].includes(objective.node.id) || objective.node.regiao !== region.id) && !available.some(t => t.id === railRoutes[rail].from.target))
    available.push({ id: railRoutes[rail].from.target, name: railRoutes[rail].from.sign })
  const addWalk = (id: string, name: string) => { if (!available.some(t => t.id === id)) available.push({ id, name }) }
  if (epilogue) {
    if (region.id === FREIBURG) {
      addWalk('vitrine-sommer', 'Schaufenster · Uhrenwerkstatt Sommer')
      addWalk('baeckerei-verkauf', 'Bäckerei · Verkauf')
      if (epilogue.postalWaiting) addWalk('door-werkstatt', 'Uhrenwerkstatt Sommer (postal chegou!)')
      if (christmasSecretOpen(now)) addWalk('advent-zettel', 'Adventsgruß (Weihnachtsmarkt)')
    } else if (region.id === WORKSHOP) {
      addWalk('zweiter-stuhl', 'Zweiter Stuhl · café com Sommer')
      addWalk('hannas-lupe', 'Hannas Notizbuch')
    }
  }
  const required = objective?.node.lugar
  const npc = ['oficina', 'reencontro'].includes(objective?.node.id) ? 'frau-sommer' : objective?.node.id === 'porta' ? 'herr-brandt' : objective?.node.id === 'archives' ? 'nadia' : objective?.node.id === 'boulangerie' ? 'lucie' : null
  // Se o objetivo está do outro lado de uma porta, a caminhada termina
  // na soleira, não transporta nem inicia conversa à distância.
  const nextDoors = region.exits.filter(e => e.kind === 'door' && (
    required?.startsWith('Uhrenwerkstatt') && e.id === 'door-werkstatt' ||
    required?.startsWith('Antiquariat') && ['door-antiquariat', FAIR_DOOR, 'door-gasthaus'].includes(e.id) ||
    required?.startsWith('Archives') && e.id === 'door-archives' ||
    required?.startsWith('Bibliothèque') && e.id === 'door-bibliotheque' ||
    required?.startsWith('Boulangerie') && e.id === 'door-boulangerie'))
  for (const door of nextDoors) addWalk(door.id, door.sign || door.id)
  const inspectable = new Set<string>([RE_ITEM.relogio, RE_ITEM.postal, RE_ITEM.foto, RE_ITEM.registro])
  return <GameWindow title="Pistas e Bolsa" sub={objective?.title || (epilogue ? 'O relógio que ninguém buscou · concluída' : undefined)} icon="bag" onClose={close}>
    <div className="grid gap-3 text-sm">
      {objective && <><p><b>Próximo lugar:</b> {required}</p><p>{objective.node.objetivo}</p></>}
      {epilogue && <div className="card p-3 grid gap-1.5">
        <b>Depois do reencontro</b>
        <p>{epilogue.text}</p>
        {epilogue.postalWaiting
          ? <p><b>Chegou um postal de Saint-Claire!</b> Ele espera por você na segunda cadeira da Uhrenwerkstatt Sommer.</p>
          : !epilogue.postalDone && <p className="text-muted">Volte em {epilogue.daysLeft} {epilogue.daysLeft === 1 ? 'dia jogado' : 'dias jogados'} à oficina de Frau Sommer: haverá um recado de Saint-Claire para você.</p>}
      </div>}
      {npc && <p className="text-muted"><b>{({ 'frau-sommer': 'Frau Sommer', 'herr-brandt': 'Herr Brandt', nadia: 'Nadia', lucie: 'Lucie' })[npc]}:</b> {residentInfo(npc, now)}</p>}
      {albumHere && <p className="text-muted">Há um álbum de fotos do bairro aberto sobre a mesa, se quiser folhear antes de ir ao Arquivo.</p>}
      {region.kind === 'interior' && objective && !available.length && <p className="text-muted">O próximo passo fica fora desta sala. Saia pela porta.</p>}
      {!snapshot && <p role="status">Lendo o progresso…</p>}
      {available.length > 0 && <div className="grid gap-1">
        <p className="text-muted">Caminhar até…</p>
        {available.map(t => <button key={t.id} data-walk={t.id} className="btn sm text-left justify-start connected-story-action" onClick={() => walk(t.id)}>{t.name || t.id}</button>)}
      </div>}
      {memories.length > 0 && <div className="border-t border-line pt-2 grid gap-1">
        <b>Lembranças guardadas</b>
        <ul className="grid gap-1 text-muted">{memories.map(m => <li key={m.id}>· {m.text}</li>)}</ul>
      </div>}
      <div className="border-t border-line pt-2">
        <b>Objetos desta história na Bolsa</b>
        {items.length ? <ul className="grid gap-2 mt-2">{items.map(item => <li key={item.id}><span lang={item.lingua}>{item.name}</span><span className="block text-muted">{item.glosa}</span>
          {(inspectable.has(item.id) || stageActions(snapshot, region.id, item.id, now).length > 0) && <button className="btn sm ghost mt-1" onClick={() => inspect(item.id, item.name)}>Examinar na Bolsa</button>}
        </li>)}</ul> : <p className="text-muted">Nenhum, por enquanto.</p>}
      </div>
      {epilogue && <div className="border-t border-line pt-2 grid gap-1 text-muted">
        <b className="text-ink">Próximas portas</b>
        <p>· No painel de partidas, a linha 03 já anuncia <b>Plaza Mayor</b> (Espanha), marcada como «Em breve» no Mapa-múndi.</p>
        <p>· Na Münsterplatz, o <b>Historisches Kaufhaus</b> prepara no andar de cima uma nova mostra de malas de viagem — porta ainda fechada.</p>
      </div>}
      <button className="btn sm ghost justify-self-start" onClick={openDiary}>Abrir Diário completo</button>
    </div>
  </GameWindow>
}
