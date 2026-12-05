import { Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { app } from '../../state'
import { missionById } from '../../data/missions'
import { speak } from '../../lib/claude'
import { greet } from '../../lib/game/city'
import { byCode } from '../../lib/languages'
import { useSessionHold } from '../../lib/sessionGuard'
import { atlasNodes, reachableOnAtlas } from '../../lib/world/atlas'
import { connectedCatalog, notebookRegion, regionPlants, worldPlaces } from '../../lib/world/regionCatalog'
import { worldClockCounts, worldClockScope } from '../../lib/world/notebookClock'
import { breadcrumb, establishmentId, placeById } from '../../lib/world/places'
import { destinationForExit, loadLocation, saveLocation } from '../../lib/world/location'
import { actOnStage, fairDoorAction, fairDoorOpen, loadStage, stageActions, stageObjective, stageTexts, stageView, type StageSnapshot } from '../../lib/world/story/bridge'
import { FAIR_DOOR, FAIR_EXIT, FREIBURG, READING_ROOM, storyRegion } from '../../lib/world/story/sites'
import { initialRail, railDestination, railRoutes, routeAt, type RailEvent, type RailRequest, type RailRouteId, type RailState } from '../../lib/world/travel/rail'
import { confirmRailBoarding } from '../../lib/world/travel/boarding'
import { TrainScene } from './TrainScene'
import { TRAVESSIA_ID } from '../../lib/rpg/packs/travessia-saint-claire'
import { travessiaAtlasReason, TRAVESSIA_TARGETS, travessiaTargetText } from '../../lib/world/story/travessia-saint-claire'
import type { PresentTownsfolk } from '../../lib/world/presence'
import { ESQUECIDO_ID } from '../../lib/rpg/packs/relogio-esquecido'
import { Adventure } from '../rpg/Adventure'
import { StoryGuide, StoryPanel, type StoryFocus } from './StoryStage'
import { activityFor } from './activities/registry'
import { worldFor } from '../../lib/world/worlds'
import { goTo } from '../CityMap'
import Missions from '../Missions'
import WorldStudyLinks from '../WorldStudyLinks'
import type { World3DProps } from '../World3D'
import { BeastWin, GameWindow } from '../world3d/hud/Hud'
import { RoomBody, ROOMS, TRACK_ROOM, type Room } from '../world3d/hud/Interior'
import { createConnectedEngine, type ConnectedEngine, type EngineState, type Interaction } from './engine'
import { worldVisualFactory } from './visual'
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
  const [localActivity, setLocalActivity] = useState<Interaction | null>(null)
  const [arrival, setArrival] = useState<number | null>(null)
  const [rail, setRail] = useState<RailState>(initialRail)
  const railRef = useRef<RailState>(initialRail)
  const [arrivalRoute, setArrivalRoute] = useState<RailRouteId | null>(null)
  const [boardError, setBoardError] = useState('')
  const [boardAttempt, setBoardAttempt] = useState(0)
  const [arrivalFailed, setArrivalFailed] = useState(false)
  const arrivalBusy = useRef(false)
  const railEvent = useCallback((event: RailEvent) => { engine.current?.railEvent(event) }, [])
  const [storySnapshot, setStorySnapshot] = useState<StageSnapshot | null>(null)
  const storyRef = useRef<StageSnapshot | null>(null)
  const [clock, setClock] = useState(() => new Date())
  const [storyTalk, setStoryTalk] = useState<StoryFocus | null>(null)
  const [guide, setGuide] = useState(false)
  const [diary, setDiary] = useState(false)
  const [localDiary, setLocalDiary] = useState(false)
  const [refreshingStory, setRefreshingStory] = useState(false)
  const queuedWalk = useRef<string | null>(null)
  const [doorBusy, setDoorBusy] = useState(false)
  const doorBusyRef = useRef(false)
  const storyEnabled = p.code === 'de' || p.code === 'fr'
  const questClock = useRef<() => Date>(() => new Date())
  const projectionRef = useRef(stageView(storySnapshot, clock))
  function updateStory(s: StageSnapshot) {
    storyRef.current = s
    setStorySnapshot(s)
    const now = new Date()
    setClock(now); projectionRef.current = stageView(s, now, questClock.current())
  }
  useEffect(() => {
    let live = true
    if (storyEnabled) void loadStage().then(s => { if (live) updateStory(s) })
    let day = new Date().toDateString()
    const update = () => {
      const now = new Date()
      setClock(old => Math.floor(old.getTime() / 60000) === Math.floor(now.getTime() / 60000) ? old : now)
      if (storyEnabled && now.toDateString() !== day) { day = now.toDateString(); void loadStage(now).then(s => { if (live) updateStory(s) }) }
    }
    const timer = setInterval(update, 5000)
    document.addEventListener('visibilitychange', update)
    return () => { live = false; clearInterval(timer); document.removeEventListener('visibilitychange', update) }
  }, [p.code, storyEnabled])
  const [activity, setActivity] = useState<'list' | 'beast' | Room | null>(null)
  const onTownsfolkTalk = useCallback((person: PresentTownsfolk) => {
    setTalk(null)
    // Cancela qualquer rota pendente no engine sem editar engine.ts.
    engine.current?.stick(0.1, 0)
    engine.current?.stick(0, 0)
    const live = latest.current
    if (storyEnabled && live?.phase === 'ready' && (
      stageActions(storyRef.current, live.region.id, person.id, new Date(), questClock.current()).length ||
      travessiaTargetText(storyRef.current, live.region.id, person.id, questClock.current()).length
    )) {
      setStoryTalk({ region: live.region, visit: live.visit, target: { id: person.id, label: person.name, kind: 'resident' } })
      return true
    }
  }, [storyEnabled])
  // O Diário (Cidade) e o palco gravam a mesma memória dos moradores. Suspender
  // o hook até voltar dessas janelas força a releitura antes do próximo encontro.
  const townsfolk = useTownsfolkWorld(canvas, shownRegion.id, shownRegion.lang, onTownsfolkTalk, state?.phase === 'ready' && !atlas && !activity && !storyTalk && !guide && !diary && !rail.trip && !localActivity && !doorBusy && !refreshingStory)
  questClock.current = townsfolk.visualContext.getDate
  const projection = stageView(storySnapshot, clock, townsfolk.now)
  projectionRef.current = projection
  const activitiesButton = useRef<HTMLButtonElement>(null)
  const coarse = matchMedia('(pointer: coarse)').matches
  const regionalMissions = home?.residents.flatMap(resident => resident.missionId
    ? [{ mission: resident.missionId, name: resident.name }] : [])
  const missionLinks = regionalMissions?.length ? regionalMissions : worldFor(p.code, '', '#814434').missionNpcs
  const ready = state?.phase === 'ready' ? state : null
  const visiting = ready && ready.region.lang !== p.code
  const countTime = worldClockCounts(p.code, ready?.region.lang, !!rail.trip, !!mission || !!activity && activity !== 'list')
  useLayoutEffect(() => worldClockScope(p.code, countTime), [p.code, countTime])
  const modalOpen = !!rail.trip || !!activity || !!localActivity || atlas || !!storyTalk || guide || diary || refreshingStory || doorBusy
  const shownPlace = placeById(worldPlaces, shownRegion.id)
  const destinationPlace = state?.phase === 'covering' || state?.phase === 'loading'
    ? placeById(worldPlaces, state.destination.id) : placeById(worldPlaces, start.id)
  const localEntry = localActivity && activityFor(localActivity.region.id, localActivity.target.id)
  const level = (lang: string) => app.global.langs[lang]?.level || 'A0'
  useSessionHold('mundo', !!activity && typeof activity === 'object')
  useSessionHold('rpg-palco', !!storyTalk || diary || doorBusy || refreshingStory || !!rail.trip)

  function closeActivity() {
    setActivity(null)
    if (activity !== 'list') window.dispatchEvent(new Event('idiomas:campanha-refresh'))
    requestAnimationFrame(() => activitiesButton.current?.focus())
  }

  useEffect(() => {
    if (!p.gameHome && !localActivity && !storyTalk && !guide && !diary && !rail.trip) return
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = overflow }
  }, [p.gameHome, !!localActivity, !!storyTalk, guide, diary, !!rail.trip])

  function closeLocalActivity() {
    setLocalActivity(null)
    requestAnimationFrame(() => canvas.current?.focus({ preventScroll: true }))
  }

  function focusScene() { requestAnimationFrame(() => canvas.current?.focus({ preventScroll: true })) }
  function closeStory() { setStoryTalk(null); setTalk(null); focusScene() }
  function closeGuide() { setGuide(false); focusScene() }
  function closeDiary() {
    setDiary(false); setRefreshingStory(true)
    void loadStage().then(updateStory).finally(() => { setRefreshingStory(false); focusScene() })
  }
  function walkStory(id: string) {
    queuedWalk.current = id
    setGuide(false); setStoryTalk(null); setTalk(null)
  }

  useEffect(() => {
    engine.current?.setPaused(modalOpen)
    if (!modalOpen && queuedWalk.current) {
      const id = queuedWalk.current; queuedWalk.current = null
      engine.current?.goToTarget(id)
      focusScene()
    }
  }, [modalOpen])

  useEffect(() => {
    if (modalOpen) setArrival(null)
  }, [modalOpen])

  useEffect(() => {
    if (arrival === null) return
    const timer = window.setTimeout(() => setArrival(null), arrivalRoute ? 5200 : 2600)
    return () => window.clearTimeout(timer)
  }, [arrival, arrivalRoute])

  // Intenção gravada antes de step. Se recarregar entre a gravação do Run e
  // a entrada no vagão, o nó de chegada confirma a operação já executada.
  useEffect(() => {
    const trip = rail.trip
    const instance = engine.current
    if (trip?.phase !== 'boarding' || !ready || !instance || ready.region.id !== railRoutes[trip.route].from.regionId) return
    let live = true
    setBoardError('')
    async function confirm() {
      if (trip.request) {
        const result = await confirmRailBoarding(trip)
        if (!live || engine.current !== instance) return
        updateStory(result.snapshot)
        if (result.ok === false) { setBoardError(result.motivo); return }
      }
      if (live && engine.current === instance) instance.railEvent({ type: 'boarded' })
    }
    void confirm().catch(() => { if (live) setBoardError('A partida não foi confirmada. Tente novamente; a plataforma continua acessível.') })
    return () => { live = false }
  }, [rail.trip, ready?.visit, boardAttempt])

  const tryArrival = useCallback(() => {
    const instance = engine.current
    const current = railRef.current.trip
    if (!instance || current?.phase !== 'arriving' || arrivalBusy.current) return
    arrivalBusy.current = true
    setArrivalFailed(false)
    void instance.travel(railDestination(current.route)).then(ok => {
      if (engine.current !== instance) return
      arrivalBusy.current = false
      if (!ok && railRef.current.trip?.phase === 'arriving') setArrivalFailed(true)
    })
  }, [])
  // Na recarga o motor primeiro restaura a plataforma; um desembarque que
  // já estava em curso tenta montar o destino outra vez. Falha volta à
  // plataforma com a intenção preservada e retry explícito, sem loop.
  useEffect(() => {
    if (rail.trip?.phase === 'arriving' && ready?.region.id === railRoutes[rail.trip.route].from.regionId && !arrivalFailed)
      tryArrival()
  }, [rail.trip, ready?.visit, arrivalFailed, tryArrival])

  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey || atlas || rail.trip) return
      if (event.key === 'Escape' && storyTalk) { event.preventDefault(); closeStory(); return }
      if (event.key === 'Escape' && diary) { event.preventDefault(); closeDiary(); return }
      if (event.key === 'Escape' && guide) { event.preventDefault(); closeGuide(); return }
      if (event.key === 'Escape' && localActivity) { event.preventDefault(); closeLocalActivity(); return }
      if (event.key === 'Escape' && activity) { event.preventDefault(); closeActivity(); return }
      if (event.target instanceof HTMLElement && event.target.closest('input, textarea, select, [contenteditable="true"]')) return
      if (!modalOpen && ready && ready.region.kind !== 'interior' && event.key.toLowerCase() === 'm') { event.preventDefault(); toggleAtlas(true) }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })

  useEffect(() => {
    try {
      const { regions, routes, places } = connectedCatalog()
      setRoutes(routes)
      const locationContext = { code: p.code, homeId: start.id, places, regions }
      const initialLocation = loadLocation(locationContext)
      arrivalBusy.current = false
      setArrivalFailed(false)
      setBoardError('')
      railRef.current = initialLocation.rail || initialRail
      setRail(railRef.current)
      setShownRegion(regions.get(initialLocation.regionId) || start)
      engine.current = createConnectedEngine({
        canvas: canvas.current, regions, locationContext, initialLocation,
        onLocation(location) {
          saveLocation(p.code, location)
          const old = railRef.current
          const next = location.rail || initialRail
          if (old.trip && !next.trip && old.trip.phase === 'arriving' && location.regionId === railRoutes[old.trip.route].to.regionId)
            setArrivalRoute(old.trip.route)
          if (old !== next) { railRef.current = next; setRail(next) }
        },
        antialias: false,
        variant: q => q === 'alta' ? 'high' : 'light',
        createFactory: renderer => worldVisualFactory(regions, renderer, () => projectionRef.current, townsfolk.visualContext),
        targetAvailable: (region, target) => {
          if (!projectionRef.current.visible(region.id, target.id, target.kind)) return false
          if (target.kind !== 'prop' || activityFor(region.id, target.id) || routeAt(region.id, target.id)) return true
          // Props meramente decorativos não escondem o prompt de um morador vizinho.
          return storyEnabled && (region.props.some(p => p.id === target.id && p.appearance.light.startsWith('story/')) ||
            projectionRef.current.ambient(region.id, target.id))
        },
        canTravel: (from, to) => from.id !== FREIBURG || to.id !== READING_ROOM || fairDoorOpen(new Date()),
        onDoor(interaction, exit) {
          if (exit.id !== FAIR_DOOR && exit.id !== FAIR_EXIT) return false
          const now = new Date()
          const entry = exit.id === FAIR_DOOR
          if (entry && (!fairDoorOpen(now) || storyEnabled && !storyRef.current)) {
            setClock(now); setTalk(null); setStoryTalk(interaction)
            return true
          }
          const a = fairDoorAction(storyRef.current, interaction.region.id, exit.id, now)
          // Uma sala já visitada pelo Diário pode ser explorada fisicamente
          // sem novo efeito, quando aberta. Fora, a recuperação está no aviso.
          if (!a || entry && a.edge.id === 're-sair-sala') return false
          if (doorBusyRef.current) return true
          const instance = engine.current
          doorBusyRef.current = true; setDoorBusy(true); instance?.setPaused(true)
          void actOnStage({ region: interaction.region.id, target: exit.id, quest: a.quest, edge: a.edge.id }).then(async result => {
            if (engine.current !== instance) return
            updateStory(result.snapshot)
            if (result.ok) {
              const traveled = await instance.travel(destinationForExit(exit))
              if (!traveled && entry && !fairDoorOpen(new Date())) {
                setClock(new Date()); setStoryTalk(interaction)
              }
            } else if (!entry) {
              // Sair nunca depende da quest, nem de um mercado aberto.
              await instance.travel(destinationForExit(exit))
            } else { setClock(new Date()); setStoryTalk(interaction) }
          }).catch(() => {
            if (engine.current === instance && !entry) void instance.travel(destinationForExit(exit))
          }).finally(() => {
            if (engine.current === instance) {
              doorBusyRef.current = false; setDoorBusy(false)
              instance?.setPaused(false)
            }
          })
          return true
        },
        onState(next) {
          latest.current = next
          if (next.phase === 'fatal') {
            if (import.meta.env.DEV) console.error(FAILURE, next.error)
            p.onFail(FAILURE)
            return
          }
          setState(next)
          if (next.phase === 'ready') {
            setShownRegion(next.region)
            if (!next.retry) setArrival(next.visit)
            if (next.visit > 1) requestAnimationFrame(() => {
              if (latest.current === next) canvas.current?.focus({ preventScroll: true })
            })
          } else {
            setArrival(null); setArrivalRoute(null); setTalk(null); setLocalActivity(null); setStoryTalk(null); setGuide(false); setMission(null); setMarkedExit(null); setAtlas(false)
          }
        },
        onNear: interaction => {
          setNear(interaction)
          setTalk(old => !interaction || interaction.target.kind === 'door' ? null : old)
        }, onInteract: interaction => {
          townsfolk.closeTalk()
          const { region, target } = interaction
          const now = new Date()
          const prop = region.props.find(p => p.id === target.id)
          const storyTarget = prop?.appearance.light.startsWith('story/') ||
            ['frau-sommer', 'herr-brandt', 'nadia', 'ines', 'lucie', 'baeckerei-verkauf', 'kaufhaus-empfang'].includes(target.id) || !!routeAt(region.id, target.id) ||
            stageActions(storyRef.current, region.id, target.id, now, questClock.current()).length > 0 ||
            // As saudações comuns francesas também têm glosa, mas não
            // substituem os moradores de exercício da Campanha.
            travessiaTargetText(storyRef.current, region.id, target.id, questClock.current()).length > 0 ||
            (target.kind !== 'resident' || region.lang !== 'fr') && stageTexts(storyRef.current, region.id, target.id, now, undefined, questClock.current()).length > 0
          if (routeAt(region.id, target.id) || storyEnabled && storyTarget) {
            setClock(now); setTalk(null); setStoryTalk(interaction)
          } else if (activityFor(interaction.region.id, interaction.target.id)) {
            setTalk(null)
            setLocalActivity(interaction)
          } else setTalk(interaction)
        }, onPath: ok => setRouteFailed(!ok), onQuality: setQuality,
        onSlow: setSlowNotice, onMarkChange: setMarkedExit,
      })
    } catch (error) {
      if (import.meta.env.DEV) console.error(FAILURE, error)
      p.onFail(FAILURE)
    }
    return () => { latest.current = null; engine.current?.dispose(); engine.current = null }
  }, [p.code, p.onFail, home, start])

  useEffect(() => {
    if (!mission) return
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    missionPanel.current?.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' })
  }, [mission])

  function isCurrent(interaction: Pick<Interaction, 'region' | 'visit'>) {
    return latest.current?.phase === 'ready' && latest.current.visit === interaction.visit &&
      latest.current.region.id === interaction.region.id
  }

  function board(request?: RailRequest) {
    if (!storyTalk || !isCurrent(storyTalk) || railRef.current.trip) return false
    const route = routeAt(storyTalk.region.id, storyTalk.target.id)
    if (!route || app.global.current !== p.code || storyEnabled && !storyRef.current) return false
    // Se o painel foi aberto antes de a leitura do save terminar, não
    // embarcar sem aplicar a aresta que acabou de ficar disponível.
    const required = stageActions(storyRef.current, storyTalk.region.id, storyTalk.target.id, new Date(), questClock.current())
      .some(a => a.interaction.tipo === 'viagem')
    const delivery = storyRef.current?.runs[TRAVESSIA_ID]
    if (required && !request && (!delivery || delivery.no === 'pedido' || delivery.terminada)) return false
    const ok = engine.current?.railEvent({ type: 'board', route, regionId: storyTalk.region.id, request })
    if (ok) { setStoryTalk(null); setTalk(null); setArrivalRoute(null); setBoardError(''); setArrivalFailed(false) }
    return !!ok
  }
  function walkToRail() {
    const actual = latest.current
    if (actual?.phase !== 'ready') return
    const route = routeAt(actual.region.id)
    if (!route) return
    queuedWalk.current = railRoutes[route].from.target
    setAtlas(false); setGuide(false); setTalk(null)
    // Sem janela aberta, anda imediatamente; com atlas/guia, o effect
    // de modalOpen espera a cena ser liberada.
    if (!modalOpen) {
      queuedWalk.current = null
      engine.current?.goToTarget(railRoutes[route].from.target)
      focusScene()
    }
  }

  function study(interaction: Pick<Interaction, 'region' | 'visit'>, action: () => void) {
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
    if (open && latest.current?.phase === 'ready' && latest.current.region.kind === 'interior') return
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

  function describe(interaction: StoryFocus) {
    const { region, target } = interaction, ownNotebook = region.lang === p.code
    const local = activityFor(region.id, target.id)
    if (target.kind === 'door') {
      const leaving = region.kind === 'interior'
      return { title: target.label, prompt: leaving ? 'Sair' : target.id === FAIR_DOOR && !projection.open ? 'Ler aviso · fechada' : 'Entrar', line: undefined, task: undefined, action: undefined }
    }
    if (local) return { title: target.label, prompt: local.prompt, line: undefined, task: undefined, action: undefined }
    if (target.kind === 'station') {
      const station = ownNotebook ? p.stations.find(x => x.id === target.id) : undefined
      return {
        title: target.label || station?.label || 'Prédio', prompt: 'Olhar', line: undefined,
        task: station && `${station.label} · ${station.sub}`,
        action: station && { label: 'Entrar', run: () => study(interaction, () => visit(station.go)) },
      }
    }
    if (target.kind === 'prop') {
      if (routeAt(region.id, target.id) || storyEnabled && (region.props.some(p => p.id === target.id && p.appearance.light.startsWith('story/')) ||
        stageTexts(storySnapshot, region.id, target.id, clock, undefined, townsfolk.now).length || stageActions(storySnapshot, region.id, target.id, clock, townsfolk.now).length))
        return { title: target.label || 'Detalhe da cidade', prompt: 'Examinar', line: undefined, task: undefined, action: undefined }
      return null
    }
    const resident = region.residents.find(x => x.id === target.id)
    if (!resident) return null
    const scenario = ownNotebook && resident.missionId ? missionById(resident.missionId) : undefined
    const challenge = ownNotebook && resident.role
      ? p.npcs.find(x => x.role === resident.role && !x.done) || p.npcs.find(x => x.role === resident.role)
      : undefined
    return {
      title: resident.name, prompt: 'Falar', line: resident.greeting,
      task: scenario ? `Missão · ${scenario.title}. ${scenario.pt}` : challenge?.line.slice(greet(p.code).length).trimStart(),
      action: scenario ? { label: 'Começar a missão', run: () => study(interaction, () => openMission(scenario.id)) }
        : challenge && !challenge.done && { label: 'Aceitar', run: () => study(interaction, () => visit(challenge.go)) },
    }
  }
  const focus = talk || near
  const card = ready && focus?.visit === ready.visit && projection.visible(ready.region.id, focus.target.id, focus.target.kind) ? describe(focus) : null
  const covered = !ready
  const loading = !state || state.phase === 'loading'
  const inside = ready?.region.kind === 'interior'
  const placeName = (place = shownPlace) => {
    if (place?.kind !== 'interior') return place?.name
    const parent = placeById(worldPlaces, place.parent)?.name
    return parent && parent !== place.name ? `${parent} · ${place.name}` : place.name
  }
  const localTitle = placeName()
  const canAtlas = !covered && !inside
  const showStory = storyEnabled && ready && storyRegion(ready.region)
  const storyStudy = storyTalk?.target.kind === 'resident' ? describe(storyTalk)?.action : undefined
  const objective = stageObjective(storySnapshot)
  const delivery = storySnapshot?.runs[TRAVESSIA_ID]
  const newDelivery = showStory && ready.region.id === FREIBURG && delivery?.no === 'pedido'

  const links = <WorldStudyLinks stations={p.stations} npcs={p.npcs} missions={missionLinks}
    openMission={openMission} canStudy={() => app.global.current === p.code} onGo={visit} expanded={p.gameHome} />

  return (
    <section lang="pt-BR" className={p.gameHome ? 'hud-full connected-game' : 'mb-10 connected-world'} aria-label={p.gameHome ? 'Mundo conectado' : undefined}>
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2" inert={modalOpen}>
        <div className="connected-place min-w-0" aria-live="polite" aria-atomic="true">
          <h2 className="display text-[22px] leading-tight" lang={shownRegion.lang}>{localTitle || shownRegion.name}</h2>
          <p className="text-xs text-muted">{shownPlace?.labelPt} <span aria-hidden="true">·</span> <span lang={shownRegion.lang}>{breadcrumb(worldPlaces, shownRegion.id)}</span></p>
        </div>
        {p.gameHome ? <nav className="connected-game-nav" aria-label="Exploração">
          <button type="button" className="btn sm ghost" onClick={p.onNotebook} title={inside ? 'Trocar para o 3D atual' : undefined}>{inside ? 'Sair do beta' : 'Voltar à praça'}</button>
          <button type="button" className="btn sm" onClick={() => toggleAtlas(true)} disabled={!canAtlas} title={inside ? 'Saia do interior antes de viajar' : undefined} aria-haspopup="dialog">Mapa-múndi</button>
          <button type="button" className="btn sm ghost" ref={activitiesButton} onClick={() => setActivity('list')} aria-haspopup="dialog">Atividades</button>
        </nav> : p.controls}
      </div>
      <div className="flex flex-wrap items-center gap-1.5 mb-2" inert={modalOpen}>
        {!p.gameHome && <button className="btn sm" onClick={() => toggleAtlas(true)} disabled={!canAtlas} title={inside ? 'Saia do interior antes de viajar' : undefined} aria-haspopup="dialog">Mapa-múndi</button>}
        <button className="btn sm ghost" onClick={() => engine.current?.orbit(Math.PI / 4)} aria-label="Girar a câmera para a esquerda" disabled={covered}>↺</button>
        <button className="btn sm ghost" onClick={() => engine.current?.orbit(-Math.PI / 4)} aria-label="Girar a câmera para a direita" disabled={covered}>↻</button>
        <button className="btn sm ghost" onClick={() => engine.current?.setQuality(quality === 'leve' ? 'alta' : 'leve')} aria-pressed={quality === 'leve'} disabled={covered}>Leve</button>
        {ready && routeAt(ready.region.id) && <button className="btn sm ghost" onClick={walkToRail}>Ir à estação</button>}
        {p.code === 'fr' && <button className="btn sm" disabled={covered} onClick={() => { setLocalDiary(true); setDiary(true) }} aria-haspopup="dialog">Aventura</button>}
        {newDelivery && <button className="btn sm ghost" onClick={() => engine.current?.goToTarget(TRAVESSIA_TARGETS.yilmaz)} title="Caminhar até a banca da Frau Yilmaz">◆ Encomenda na feira</button>}
        {showStory && <button className="btn sm ghost" onClick={() => setGuide(true)} aria-haspopup="dialog" title={objective?.node.lugar}>Pistas e Bolsa</button>}
        {!!ready?.region.exits.length && <div className="connected-exits" role="group" aria-label="Caminhos e portas">
          {ready.region.exits.map(exit => (
          <button key={exit.id} className={`btn sm ${markedExit === exit.id ? '' : 'ghost'}`} onClick={() => {
            setMarkedExit(null)
            engine.current?.setPaused(false)
            engine.current?.goToExit(exit.id)
          }}>{exit.kind === 'door' ? inside ? 'Ir à saída' : `Ir à ${exit.sign}` : exit.labelPt}</button>
          ))}
        </div>}
      </div>
      {visiting && <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm" inert={modalOpen}>
        <span className="text-muted">Visitando · {byCode(p.code).pt} é seu idioma de estudo · aqui: {byCode(ready.region.lang).pt}</span>
        <button className="btn sm ghost" onClick={returnToNotebook}>Voltar ao meu caderno</button>
      </div>}
      <div className={`relative rounded-lg border border-line overflow-hidden select-none${p.gameHome ? ' connected-game-scene' : ''}`} style={{ background: '#253830' }} inert={modalOpen} aria-busy={covered}>
        <canvas ref={canvas} className="block w-full touch-none cursor-grab active:cursor-grabbing" tabIndex={0}
          style={p.gameHome ? undefined : { height: 'clamp(360px, 62vw, 560px)' }}
          aria-label="Mundo conectado. Clique ou toque no chão para andar. Use WASD, setas ou o joystick. F ou Enter para interagir. Arraste ou use Q e E para girar." />
        {ready && townsfolk.temElenco && !townsfolk.talk && <WorldClockHud now={townsfolk.now} disabled={covered || !townsfolk.ready || townsfolk.busy} error={townsfolk.error} onRetry={townsfolk.retry} onWait={townsfolk.waitTo} />}
        {coarse && ready && <Joystick key={ready.visit} move={(x, y) => engine.current?.stick(x, y)} />}
        {card && !townsfolk.talk && (
          <div className="connected-world-prompt absolute right-2 top-2 max-w-[min(24rem,calc(100%-1rem))] rounded-lg p-3 text-sm bg-panel border border-line shadow-sm" aria-live="polite" data-target={focus.target.id}>
            <div className="flex items-center justify-between gap-2">
              <strong lang={focus.target.label ? ready.region.lang : 'pt-BR'}>{card.title}</strong>
              {talk && <button className="btn sm ghost" onClick={() => setTalk(null)} aria-label="Fechar diálogo">✕</button>}
            </div>
            {focus.target.kind === 'door' && ready.region.lang === 'fr' && !inside && <p className="text-xs text-muted">
              {placeById(worldPlaces, establishmentId(ready.region.id, ready.region.exits.find(e => e.id === focus.target.id)?.lotId))?.labelPt}
            </p>}
            {!talk && <div className="flex items-center gap-2 mt-2">
              <button className="btn sm" onClick={() => engine.current?.interact(focus.target)}>{card.prompt}</button>
              {!coarse && <span className="text-xs text-muted">F / Enter</span>}
            </div>}
            {talk && card.line && (
              <p className="mt-1" lang={ready.region.lang}>
                {card.line}
                {<button className="btn sm ghost ml-1" aria-label="Ouvir a fala"
                  onClick={() => { if (isCurrent(talk) && app.global.current === p.code) void speak([{ text: card.line }], ready.region.lang).catch(() => {}) }}>🔊</button>}
              </p>
            )}
            {talk && card.line && (ready.region.lang === 'fr' || ready.region.lang === 'de') && stageTexts(storySnapshot, ready.region.id, focus.target.id, clock, undefined, townsfolk.now).map(t =>
              <p key={t.texto} className="mt-1 text-xs text-muted">{t.glosa}</p>)}
            {talk && card.task && <p className="text-muted mt-1">{card.task}</p>}
            {talk && card.action && <button className="btn sm mt-2" onClick={card.action.run}>{card.action.label}</button>}
          </div>
        )}
        {townsfolk.talk && ready && (
          <TownsfolkCard talk={townsfolk.talk} regionLang={ready.region.lang} studyCode={p.code} onClose={townsfolk.closeTalk} />
        )}
        {showStory && objective && !storyTalk && !guide && arrival === null && <div className={'connected-story-goal' + (townsfolk.temElenco ? ' has-world-clock' : '')} role="status">
          <span>{objective.title}</span><b lang={objective.node.regiao.startsWith('fr-') ? 'fr' : 'de'}>{objective.node.lugar}</b>
        </div>}
        {ready && arrival === ready.visit && shownPlace && <div className="connected-arrival" role="status" aria-live="polite">
          <span className="connected-arrival-kicker">Você chegou</span>
          {arrivalRoute ? <>
            <strong lang={railRoutes[arrivalRoute].to.lang}>{railRoutes[arrivalRoute].to.sign}</strong>
            <span>{railRoutes[arrivalRoute].to.labelPt}</span>
            <small lang={railRoutes[arrivalRoute].scene.chegada.lingua}>{railRoutes[arrivalRoute].scene.chegada.texto}</small>
            <small>{railRoutes[arrivalRoute].scene.chegada.glosa}</small>
          </> : <>
            <strong lang={shownPlace.lang}>{localTitle}</strong>
            <span>{shownPlace.labelPt}</span>
            <small lang={shownPlace.lang}>{breadcrumb(worldPlaces, shownPlace.id)}</small>
          </>}
        </div>}
        {slowNotice && p.onFallback2d && ready && arrival === null && <div className="connected-slow flex flex-wrap items-center gap-1.5 text-xs" role="status">
          <span>Desempenho baixo neste aparelho.</span>
          <button className="btn sm ghost" onClick={p.onFallback2d}>Abrir Cidade 2.5D</button>
          <button className="btn sm ghost" onClick={() => setSlowNotice(false)} aria-label="Dispensar aviso de desempenho">✕</button>
        </div>}
        <div className="connected-transition absolute inset-0 grid place-items-center bg-[#253830] text-white text-sm transition-opacity duration-150 motion-reduce:transition-none pointer-events-none"
          data-phase={state?.phase || 'loading'} aria-hidden={!covered} style={{ opacity: covered ? 1 : 0 }}>
          {covered && <div className="connected-transition-card" role="status" aria-live="polite">
            <span className="connected-arrival-kicker">{state?.phase === 'covering' ? 'A caminho' : 'Chegando'}</span>
            <strong lang={destinationPlace?.lang}>{placeName(destinationPlace)}</strong>
            <span>{destinationPlace?.labelPt}</span>
            <small lang={destinationPlace?.lang}>{destinationPlace && breadcrumb(worldPlaces, destinationPlace.id)}</small>
            {loading && <span className="connected-loading">Carregando…</span>}
          </div>}
        </div>
      </div>
      <div className="flex flex-wrap justify-between gap-2 mt-2 text-[12.5px] text-muted" inert={modalOpen}>
        <span>{coarse ? 'Toque para andar · arraste para girar · pinça para aproximar' : 'Clique para andar · WASD ou setas · F/Enter para interagir · arraste para girar'}</span>
        {!(globalThis as { __IDIOMAS_KIT?: unknown }).__IDIOMAS_KIT
          ? <a href="/world/CREDITS.md" target="_blank" rel="noreferrer" className="underline">Créditos dos ativos</a>
          : <span>Créditos dos ativos: personagens Quaternius (CC0 1.0) · cenário Projeto Idiomas (CC0 1.0)</span>}
      </div>

      {refreshingStory && <p className="text-sm" role="status">Revendo o que ficou no Diário…</p>}
      {routeFailed && <p className="text-sm text-muted mt-2" role="status">Sem caminho até esse ponto.</p>}
      {ready?.retry && <div className="flex flex-wrap items-center gap-2 mt-2 text-sm" role="status" inert={modalOpen}>
        A região de destino não abriu. <button className="btn sm ghost" onClick={() => engine.current?.retry()}>Tentar travessia novamente</button>
      </div>}
      {mission && (
        <div className="mt-4 scroll-mt-24" ref={missionPanel}>
          <button className="btn sm ghost mb-2" onClick={() => setMission(null)}>Fechar a missão</button>
          <Missions key={mission} initial={mission} embedded />
        </div>
      )}
      {!p.gameHome && <div inert={modalOpen}>{links}</div>}
      {activity === 'list' && <GameWindow title="Atividades do caderno" sub={byCode(p.code).pt} icon="book" onClose={closeActivity}>
        <button className="btn sm ghost" onClick={() => visit('#chefe')}>Chefe da semana</button>
        {links}
      </GameWindow>}
      {activity === 'beast' && p.hud && <BeastWin d={p.hud} onClose={closeActivity} onTrain={track => visit(TRACK_ROOM[track])} />}
      {activity && typeof activity === 'object' && <GameWindow key={activity.kind} wide icon="door" onClose={closeActivity}
        title={activity.kind === 'mission' ? missionById(activity.id)?.title || 'Missão' : activity.kind === 'boss' ? 'Chefe da semana' : ROOMS[activity.go].title}>
        <RoomBody room={activity} code={p.code} />
      </GameWindow>}
      {localEntry && localActivity && <GameWindow title={localEntry.title} sub={placeName()} icon="door" onClose={closeLocalActivity}>
        <Suspense fallback={<p role="status">Abrindo atividade…</p>}>
          <localEntry.Panel regionId={localActivity.region.id} targetId={localActivity.target.id} lang={localActivity.region.lang}
            level={level(localActivity.region.lang)} visiting={localActivity.region.lang !== p.code} />
        </Suspense>
      </GameWindow>}
      {storyTalk && ready && isCurrent(storyTalk) && <StoryPanel key={`${storyTalk.visit}:${storyTalk.target.id}`} interaction={storyTalk} snapshot={storySnapshot}
        now={clock} gameNow={townsfolk.now} gameClock={() => questClock.current()} close={closeStory} onSnapshot={updateStory} walk={walkStory} board={board}
        studyAction={storyStudy && { label: storyStudy.label, run: () => { closeStory(); storyStudy.run() } }} />}
      {guide && ready && <StoryGuide snapshot={storySnapshot} now={clock} gameNow={townsfolk.now} region={ready.region} close={closeGuide} walk={walkStory} openDiary={() => { setGuide(false); setLocalDiary(false); setDiary(true) }}
        inspect={(id,name) => { setGuide(false); setStoryTalk({ region: ready.region, visit: ready.visit, target: { id, label: name, kind: 'prop' } }) }} />}
      {diary && <Adventure lang={p.code} initialStoryId={localDiary ? undefined : ESQUECIDO_ID} onClose={closeDiary} />}
      {rail.trip && <TrainScene rail={rail} available={!!ready} event={railEvent}
        error={boardError} retry={arrivalFailed} retryArrival={tryArrival}
        retryBoarding={() => setBoardAttempt(n => n + 1)} cancelTrip={() => {
          railEvent({ type: 'cancel' }); setBoardError(''); setArrivalFailed(false); focusScene()
        }} />}
      {atlas && ready && <WorldAtlas region={ready.region} links={routes} reason={travessiaAtlasReason(delivery)} close={() => toggleAtlas(false)} walk={markExit} travel={travelFromAtlas} railway={walkToRail} />}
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
