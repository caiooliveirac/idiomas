import { useCallback, useEffect, useRef, useState, type ComponentType, type PointerEvent, type ReactNode } from 'react'
import { app } from '../../state'
import { missionById } from '../../data/missions'
import { speak } from '../../lib/claude'
import { greet } from '../../lib/game/city'
import { byCode } from '../../lib/languages'
import { useSessionHold } from '../../lib/sessionGuard'
import { atlasNodes, reachableOnAtlas } from '../../lib/world/atlas'
import { connectedCatalog, notebookRegion, regionPlants } from '../../lib/world/regionCatalog'
import { worldFor } from '../../lib/world/worlds'
import { goTo } from '../CityMap'
import Missions from '../Missions'
import WorldStudyLinks from '../WorldStudyLinks'
import type { World3DProps } from '../World3D'
import { BeastWin, GameWindow } from '../world3d/hud/Hud'
import { RoomBody, ROOMS, TRACK_ROOM, type Room } from '../world3d/hud/Interior'
import { createConnectedEngine, type ConnectedEngine, type EngineState, type Interaction } from './engine'
import { worldVisualFactory } from './visual'
import { loadCandidateRenderer, selectedArteId, type BakeryDoorHook, type CandidateAssetStatus, type CandidateVisualContext, type InteriorOverlayProps } from './render'
import { TownsfolkCard, WorldClockHud, useTownsfolkWorld } from './TownsfolkHud'
import WorldAtlas from './WorldAtlas'
import './connectedGame.css'

const FAILURE = 'O Mundo (beta) não abriu neste aparelho.'

export interface ConnectedWorldProps extends World3DProps {
  controls: ReactNode
  onFail(why: string): void
  onNotebook(): void
  onFallback2d?(): void
}

export default function ConnectedWorld(p: ConnectedWorldProps) {
  const home = notebookRegion(p.code)
  const start = home || regionPlants[0]
  const canvas = useRef<HTMLCanvasElement>(null)
  const missionPanel = useRef<HTMLDivElement>(null)
  const engine = useRef<ConnectedEngine>(null)
  const latest = useRef<EngineState | null>(null)
  const [state, setState] = useState<EngineState | null>(null)
  const [shownRegion, setShownRegion] = useState(start)
  const [routes, setRoutes] = useState<ReturnType<typeof connectedCatalog>['routes']>([])
  const [atlas, setAtlas] = useState(false)
  const [markedExit, setMarkedExit] = useState<string | null>(null)
  const [near, setNear] = useState<Interaction | null>(null)
  const [talk, setTalk] = useState<Interaction | null>(null)
  const [routeFailed, setRouteFailed] = useState(false)
  const [quality, setQuality] = useState<'alta' | 'leve'>('leve')
  const [slowNotice, setSlowNotice] = useState(false)
  const [mission, setMission] = useState<string | null>(null)
  const [activity, setActivity] = useState<'list' | 'beast' | Room | null>(null)
  const [assetStatus, setAssetStatus] = useState<CandidateAssetStatus | null>(null)
  const [bakeryDoor, setBakeryDoor] = useState<BakeryDoorHook | null>(null)
  const [InteriorOverlay, setInteriorOverlay] = useState<ComponentType<InteriorOverlayProps> | null>(null)
  const [bakeryOpen, setBakeryOpen] = useState(false)
  const [nearBakery, setNearBakery] = useState(false)
  const onTownsfolkTalk = useCallback(() => {
    setTalk(null)
    // Cancela qualquer rota pendente no engine sem editar engine.ts.
    engine.current?.stick(0.1, 0)
    engine.current?.stick(0, 0)
  }, [])
  const townsfolk = useTownsfolkWorld(canvas, shownRegion.id, shownRegion.lang, onTownsfolkTalk, state?.phase === 'ready' && !atlas && !activity && !bakeryOpen)
  const activitiesButton = useRef<HTMLButtonElement>(null)
  const coarse = matchMedia('(pointer: coarse)').matches
  const regionalMissions = home?.residents.flatMap(resident => resident.missionId
    ? [{ mission: resident.missionId, name: resident.name }] : [])
  const missionLinks = regionalMissions?.length ? regionalMissions : worldFor(p.code, '', '#814434').missionNpcs
  const ready = state?.phase === 'ready' ? state : null
  const visiting = ready && ready.region.lang !== p.code
  useSessionHold('mundo', !!activity && typeof activity === 'object')

  function closeActivity() {
    setActivity(null)
    if (activity !== 'list') window.dispatchEvent(new Event('idiomas:campanha-refresh'))
    requestAnimationFrame(() => activitiesButton.current?.focus())
  }

  useEffect(() => {
    if (!p.gameHome) return
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = overflow }
  }, [p.gameHome])

  useEffect(() => {
    if (!p.gameHome && !bakeryOpen) return
    engine.current?.setPaused(!!activity || atlas || bakeryOpen)
  }, [activity, atlas, bakeryOpen, p.gameHome])

  useEffect(() => {
    if (!bakeryDoor || state?.phase !== 'ready' || bakeryOpen) { setNearBakery(false); return }
    const el = canvas.current
    const host = el?.parentElement
    if (!el || !host) return
    const checkNear = window.setInterval(() => {
      const dbg = (el as HTMLCanvasElement & { __worldConnected?: { point(): { x: number; z: number } } }).__worldConnected
      if (dbg) setNearBakery(bakeryDoor.isNear(dbg.point()))
    }, 220)
    let downX = 0, downY = 0, downAt = 0
    const onDown = (raw: Event) => {
      const ev = raw as globalThis.PointerEvent
      if (ev.target !== el || ev.button !== 0) return
      downX = ev.clientX; downY = ev.clientY; downAt = performance.now()
    }
    const onUp = (raw: Event) => {
      const ev = raw as globalThis.PointerEvent
      if (ev.target !== el || performance.now() - downAt > 305) return
      if (Math.hypot(ev.clientX - downX, ev.clientY - downY) > 8) return
      if (!bakeryDoor.pick(ev.clientX, ev.clientY, el)) return
      ev.stopPropagation()
      ev.stopImmediatePropagation()
      setTalk(null)
      townsfolk.closeTalk()
      setBakeryOpen(true)
    }
    host.addEventListener('pointerdown', onDown, true)
    host.addEventListener('pointerup', onUp, true)
    return () => {
      clearInterval(checkNear)
      host.removeEventListener('pointerdown', onDown, true)
      host.removeEventListener('pointerup', onUp, true)
    }
  }, [bakeryDoor, bakeryOpen, state?.phase, townsfolk])

  useEffect(() => {
    if (!p.gameHome) return
    const key = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey || atlas) return
      if (event.key === 'Escape' && activity) { event.preventDefault(); closeActivity(); return }
      if (event.target instanceof HTMLElement && event.target.closest('input, textarea, select, [contenteditable="true"]')) return
      if (!activity && ready && event.key.toLowerCase() === 'm') { event.preventDefault(); toggleAtlas(true) }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })

  useEffect(() => {
    let alive = true
    setAssetStatus(null)
    setBakeryDoor(null)
    setInteriorOverlay(null)
    setBakeryOpen(false)
    const arteId = selectedArteId()

    const boot = async () => {
      try {
        const candidate = await loadCandidateRenderer(arteId)
        if (!alive || !canvas.current) return
        setInteriorOverlay(() => candidate?.InteriorOverlay ?? null)
        const { regions, routes } = connectedCatalog()
        setRoutes(routes)
        const visualCtx: CandidateVisualContext = {
          ...townsfolk.visualContext,
          onAssetStatus: status => { if (alive) setAssetStatus(status) },
          onBakeryDoorReady: hook => { if (alive) setBakeryDoor(hook) },
          onBakeryDoorDisposed: () => { if (alive) setBakeryDoor(null) },
        }
        engine.current = createConnectedEngine({
          canvas: canvas.current, regions, start: { id: start.id, spawn: 'home' },
          notebookRegion: home?.id,
          antialias: false,
          variant: q => q === 'alta' ? 'high' : 'light',
          createFactory: renderer => candidate
            ? candidate.createFactory(regions, renderer, visualCtx)
            : worldVisualFactory(regions, renderer, townsfolk.visualContext),
          onState(next) {
            latest.current = next
            if (next.phase === 'fatal') {
              if (import.meta.env.DEV) console.error(FAILURE, next.error)
              p.onFail(FAILURE)
              return
            }
            setState(next)
            if (next.phase === 'ready') setShownRegion(next.region)
            else { setTalk(null); setMission(null); setMarkedExit(null); setAtlas(false); setBakeryOpen(false) }
          },
          onNear: setNear, onInteract: next => { townsfolk.closeTalk(); setTalk(next) }, onPath: ok => setRouteFailed(!ok), onQuality: setQuality,
          onSlow: setSlowNotice, onMarkChange: setMarkedExit,
        })
      } catch (error) {
        if (!alive) return
        if (import.meta.env.DEV) console.error(FAILURE, error)
        p.onFail(FAILURE)
      }
    }
    void boot()
    return () => { alive = false; latest.current = null; engine.current?.dispose(); engine.current = null }
  }, [p.code, p.onFail, home, start])

  useEffect(() => {
    if (!mission) return
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    missionPanel.current?.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' })
  }, [mission])

  function isCurrent(interaction: Interaction) {
    return latest.current?.phase === 'ready' && latest.current.visit === interaction.visit &&
      latest.current.region.id === interaction.region.id
  }

  function study(interaction: Interaction, action: () => void) {
    if (isCurrent(interaction) && interaction.region.lang === p.code && app.global.current === p.code) action()
  }

  function openMission(id: string) {
    if (app.global.current !== p.code) return
    if (p.gameHome) setActivity({ kind: 'mission', id })
    else setMission(id)
    setTalk(null)
  }

  function visit(target: string) {
    if (!p.gameHome) { goTo(target); return }
    setTalk(null)
    if (target === '#fera') {
      if (p.hud) setActivity('beast')
      else p.onNotebook()
    } else if (target === '#chefe' || target === 'campanha') setActivity({ kind: 'boss' })
    else if (ROOMS[target]) setActivity({ kind: 'view', go: target })
    else goTo(target)
  }

  function toggleAtlas(open: boolean) {
    engine.current?.setPaused(open)
    setAtlas(open)
  }

  function travelFromAtlas(id: string) {
    const live = latest.current
    if (live?.phase !== 'ready' || app.global.current !== p.code || !reachableOnAtlas(live.region.id, atlasNodes, routes).has(id)) return
    toggleAtlas(false)
    void engine.current?.travel({ id, spawn: 'home' })
  }

  function markExit(id: string) {
    toggleAtlas(false)
    engine.current?.markExit(id)
    setMarkedExit(id)
  }

  function returnToNotebook() {
    const live = latest.current
    if (live?.phase !== 'ready' || live.region.lang === p.code || app.global.current !== p.code) return
    if (home) void engine.current?.returnToNotebook()
    else p.onNotebook()
  }

  function describe(interaction: Interaction) {
    const { region, target } = interaction, ownNotebook = region.lang === p.code
    if (target.kind === 'station') {
      const station = ownNotebook ? p.stations.find(x => x.id === target.id) : undefined
      return {
        title: target.label || station?.label || 'Prédio',
        task: station && `${station.label} · ${station.sub}`,
        action: station && { label: 'Entrar', run: () => study(interaction, () => visit(station.go)) },
      }
    }
    const resident = region.residents.find(x => x.id === target.id)
    if (!resident) return null
    const scenario = ownNotebook && resident.missionId ? missionById(resident.missionId) : undefined
    const challenge = ownNotebook && resident.role
      ? p.npcs.find(x => x.role === resident.role && !x.done) || p.npcs.find(x => x.role === resident.role)
      : undefined
    return {
      title: resident.name, line: resident.greeting,
      task: scenario ? `Missão · ${scenario.title}. ${scenario.pt}` : challenge?.line.slice(greet(p.code).length).trimStart(),
      action: scenario ? { label: 'Começar a missão', run: () => study(interaction, () => openMission(scenario.id)) }
        : challenge && !challenge.done && { label: 'Aceitar', run: () => study(interaction, () => visit(challenge.go)) },
    }
  }
  const focus = talk || near
  const card = ready && focus?.visit === ready.visit ? describe(focus) : null
  const covered = !ready
  const loading = !state || state.phase === 'loading'
  const links = <WorldStudyLinks stations={p.stations} npcs={p.npcs} missions={missionLinks}
    openMission={openMission} canStudy={() => app.global.current === p.code} onGo={visit} expanded={p.gameHome} />

  return (
    <section className={p.gameHome ? 'hud-full connected-game' : 'mb-10'} aria-label={p.gameHome ? 'Mundo conectado' : undefined}>
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2" inert={!!activity}>
        <h2 className="display text-[22px]" lang={shownRegion.lang} aria-live="polite">{shownRegion.name}</h2>
        {p.gameHome ? <nav className="connected-game-nav" aria-label="Exploração">
          <button type="button" className="btn sm ghost" onClick={p.onNotebook}>Voltar à praça</button>
          <button type="button" className="btn sm" onClick={() => toggleAtlas(true)} disabled={covered} aria-haspopup="dialog">Mapa-múndi</button>
          <button type="button" className="btn sm ghost" ref={activitiesButton} onClick={() => setActivity('list')} aria-haspopup="dialog">Atividades</button>
        </nav> : p.controls}
      </div>
      <div className="flex flex-wrap items-center gap-1.5 mb-2" inert={!!activity}>
        {!p.gameHome && <button className="btn sm" onClick={() => toggleAtlas(true)} disabled={covered} aria-haspopup="dialog">Mapa-múndi</button>}
        <button className="btn sm ghost" onClick={() => engine.current?.orbit(Math.PI / 4)} aria-label="Girar a câmera para a esquerda" disabled={covered}>↺</button>
        <button className="btn sm ghost" onClick={() => engine.current?.orbit(-Math.PI / 4)} aria-label="Girar a câmera para a direita" disabled={covered}>↻</button>
        <button className="btn sm ghost" onClick={() => engine.current?.setQuality(quality === 'leve' ? 'alta' : 'leve')} aria-pressed={quality === 'leve'} disabled={covered}>Leve</button>
        {ready?.region.exits.map(exit => (
          <button key={exit.id} className={`btn sm ${markedExit === exit.id ? '' : 'ghost'}`} onClick={() => {
            setMarkedExit(null)
            engine.current?.goToExit(exit.id)
          }}>{exit.labelPt}</button>
        ))}
      </div>
      {visiting && <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm" inert={!!activity}>
        <span className="text-muted">Visitando · {byCode(p.code).pt} é seu idioma de estudo</span>
        <button className="btn sm ghost" onClick={returnToNotebook}>Voltar ao meu caderno</button>
      </div>}
      <div className={`relative rounded-lg border border-line overflow-hidden select-none${p.gameHome ? ' connected-game-scene' : ''}`} style={{ background: '#253830' }} inert={!!activity}>
        <canvas ref={canvas} className="block w-full touch-none cursor-grab active:cursor-grabbing" tabIndex={0}
          style={p.gameHome ? undefined : { height: 'clamp(360px, 62vw, 560px)' }}
          aria-label="Mundo conectado. Clique ou toque no chão para andar. Use WASD, setas ou o joystick. Arraste ou use Q e E para girar." />
        {ready && townsfolk.temElenco && !townsfolk.talk && <WorldClockHud now={townsfolk.now} disabled={covered || !townsfolk.ready || townsfolk.busy} error={townsfolk.error} onRetry={townsfolk.retry} onWait={townsfolk.waitTo} />}
        {coarse && ready && <Joystick key={ready.visit} move={(x, y) => engine.current?.stick(x, y)} />}
        {card && !townsfolk.talk && (
          <div className="absolute right-2 top-2 max-w-[min(24rem,calc(100%-1rem))] rounded-lg p-3 text-sm bg-panel border border-line shadow-sm" aria-live="polite">
            <div className="flex items-center justify-between gap-2">
              <strong lang={focus.target.label ? ready.region.lang : 'pt-BR'}>{card.title}</strong>
              {talk && <button className="btn sm ghost" onClick={() => setTalk(null)} aria-label="Fechar diálogo">✕</button>}
            </div>
            {!talk && <button className="btn sm ghost mt-2" onClick={() => engine.current?.interact()}>{focus.target.kind === 'station' ? 'Olhar' : 'Falar'}</button>}
            {talk && card.line && (
              <p className="mt-1" lang={ready.region.lang}>
                {card.line}
                {ready.region.lang === p.code && <button className="btn sm ghost ml-1" aria-label="Ouvir a fala"
                  onClick={() => study(talk, () => { void speak([{ text: card.line }], p.code).catch(() => {}) })}>🔊</button>}
              </p>
            )}
            {talk && card.task && <p className="text-muted mt-1">{card.task}</p>}
            {talk && card.action && <button className="btn sm mt-2" onClick={card.action.run}>{card.action.label}</button>}
          </div>
        )}
        {townsfolk.talk && ready && !bakeryOpen && (
          <TownsfolkCard talk={townsfolk.talk} regionLang={ready.region.lang} studyCode={p.code} onClose={townsfolk.closeTalk} />
        )}
        {ready && bakeryDoor && nearBakery && !bakeryOpen && !townsfolk.talk && (
          <div className="absolute right-2 bottom-10 z-10 rounded-lg px-3 py-2 text-xs bg-[#211714]/92 text-[#fff5e1] border border-[#e5c17d]/55 shadow-md flex items-center gap-2">
            <span lang="de">Bäckerei Hug</span>
            <button type="button" className="btn sm" onClick={() => { setTalk(null); setBakeryOpen(true) }}>Entrar na padaria</button>
          </div>
        )}
        {ready && assetStatus && !bakeryOpen && (
          <div
            data-testid="asset-seal"
            className="absolute right-2 bottom-2 z-10 rounded-md px-2 py-0.5 text-[11px] font-medium border shadow-sm pointer-events-none"
            style={{
              background: assetStatus.fallbacks === 0 ? 'rgba(22, 34, 29, 0.86)' : 'rgba(92, 36, 28, 0.90)',
              borderColor: assetStatus.fallbacks === 0 ? 'rgba(154, 214, 168, 0.45)' : 'rgba(244, 162, 134, 0.65)',
              color: '#f8eed9',
            }}
          >
            {assetStatus.label} · {assetStatus.loaded}/{assetStatus.total} ativos · {assetStatus.fallbacks === 0 ? '0 fallback' : `${assetStatus.fallbacks} fallback`}
          </div>
        )}
        {ready && bakeryDoor && bakeryOpen && InteriorOverlay && (
          <InteriorOverlay
            door={bakeryDoor}
            studyCode={p.code}
            onExit={() => {
              setBakeryOpen(false)
              engine.current?.setPaused(false)
            }}
          />
        )}
        <div className="absolute inset-0 grid place-items-center bg-[#253830] text-white text-sm transition-opacity duration-150 motion-reduce:transition-none pointer-events-none"
          style={{ opacity: covered ? 1 : 0 }}>
          {loading && <span role="status">Carregando {state?.phase === 'loading'
            ? <span lang={state.destination.lang}>{state.destination.name}</span> : 'a região'}…</span>}
        </div>
      </div>
      <div className="flex flex-wrap justify-between gap-2 mt-2 text-[12.5px] text-muted" inert={!!activity}>
        <span>{coarse ? 'Toque para andar · arraste para girar · pinça para aproximar' : 'Clique para andar · WASD ou setas · arraste para girar · roda para aproximar'}</span>
        {!(globalThis as { __IDIOMAS_KIT?: unknown }).__IDIOMAS_KIT
          ? <a href="/world/CREDITS.md" target="_blank" rel="noreferrer" className="underline">Créditos dos ativos</a>
          : <span>Créditos dos ativos: personagens Quaternius (CC0 1.0) · cenário Projeto Idiomas (CC0 1.0)</span>}
      </div>
      {slowNotice && p.onFallback2d && <div className="flex flex-wrap items-center gap-2 mt-2 text-sm text-muted" role="status" inert={!!activity}>
        <span>Desempenho baixo neste aparelho.</span>
        <button className="btn sm ghost" onClick={p.onFallback2d}>Abrir Cidade 2.5D</button>
        <button className="btn sm ghost" onClick={() => setSlowNotice(false)} aria-label="Dispensar aviso de desempenho">✕</button>
      </div>}
      {routeFailed && <p className="text-sm text-muted mt-2" role="status">Sem caminho até esse ponto.</p>}
      {ready?.retry && <div className="flex flex-wrap items-center gap-2 mt-2 text-sm" role="status" inert={!!activity}>
        A região de destino não abriu. <button className="btn sm ghost" onClick={() => engine.current?.retry()}>Tentar travessia novamente</button>
      </div>}
      {mission && (
        <div className="mt-4 scroll-mt-24" ref={missionPanel}>
          <button className="btn sm ghost mb-2" onClick={() => setMission(null)}>Fechar a missão</button>
          <Missions key={mission} initial={mission} embedded />
        </div>
      )}
      {!p.gameHome && links}
      {activity === 'list' && <GameWindow title="Atividades do caderno" sub={byCode(p.code).pt} icon="book" onClose={closeActivity}>
        <button className="btn sm ghost" onClick={() => visit('#chefe')}>Chefe da semana</button>
        {links}
      </GameWindow>}
      {activity === 'beast' && p.hud && <BeastWin d={p.hud} onClose={closeActivity} onTrain={track => visit(TRACK_ROOM[track])} />}
      {activity && typeof activity === 'object' && <GameWindow key={activity.kind} wide icon="door" onClose={closeActivity}
        title={activity.kind === 'mission' ? missionById(activity.id)?.title || 'Missão' : activity.kind === 'boss' ? 'Chefe da semana' : ROOMS[activity.go].title}>
        <RoomBody room={activity} code={p.code} />
      </GameWindow>}
      {atlas && ready && <WorldAtlas region={ready.region} links={routes} close={() => toggleAtlas(false)} walk={markExit} travel={travelFromAtlas} />}
    </section>
  )
}

function Joystick({ move }: { move: (x: number, y: number) => void }) {
  const pointer = useRef<number | null>(null)
  const [offset, setOffset] = useState([0, 0])
  const range = 32
  function drag(event: PointerEvent<HTMLDivElement>) {
    if (pointer.current !== event.pointerId) return
    const box = event.currentTarget.getBoundingClientRect()
    const x = event.clientX - box.left - box.width / 2, y = event.clientY - box.top - box.height / 2
    const scale = Math.min(1, range / Math.max(1, Math.hypot(x, y)))
    setOffset([x * scale, y * scale])
    move(x * scale / range, -y * scale / range)
  }
  function release(event: PointerEvent<HTMLDivElement>) {
    if (pointer.current !== event.pointerId) return
    pointer.current = null
    setOffset([0, 0]); move(0, 0)
  }
  return (
    <div className="absolute left-3 bottom-3 grid place-items-center rounded-full border border-white/60 bg-black/25 touch-none"
      style={{ width: 94, height: 94 }} aria-label="Controle de movimento"
      onPointerDown={event => {
        if (pointer.current !== null) return
        pointer.current = event.pointerId
        event.currentTarget.setPointerCapture(event.pointerId)
        drag(event)
      }}
      onPointerMove={drag} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}>
      <i className="block w-10 h-10 rounded-full bg-white/85 pointer-events-none" style={{ transform: `translate(${offset[0]}px, ${offset[1]}px)` }} />
    </div>
  )
}
