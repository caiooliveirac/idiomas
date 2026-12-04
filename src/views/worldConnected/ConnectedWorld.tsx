import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { app } from '../../state'
import { missionById } from '../../data/missions'
import { speak } from '../../lib/claude'
import { DE_WORLD, worldFor } from '../../lib/world/worlds'
import { ALTSTADT, LANDSTRASSE } from '../../lib/world/regions/de-altstadt'
import { LEGACY_ASSETS } from '../../lib/world/regionLegacy'
import { registerRegions } from '../../lib/world/regionValidation'
import { goTo } from '../CityMap'
import Missions from '../Missions'
import WorldStudyLinks from '../WorldStudyLinks'
import type { World3DProps } from '../World3D'
import { createConnectedEngine, type ConnectedEngine, type EngineState, type Interaction } from './engine'
import { prototypeFactory } from './prototype'

const START = new Map([[ALTSTADT.lang, ALTSTADT]])
const LEGACY = new Map([[ALTSTADT.id, DE_WORLD]])
const FAILURE = 'O Mundo (beta) não abriu neste aparelho.'

export interface ConnectedWorldProps extends World3DProps {
  controls: ReactNode
  onFail(why: string): void
}

export default function ConnectedWorld(p: ConnectedWorldProps) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const missionPanel = useRef<HTMLDivElement>(null)
  const engine = useRef<ConnectedEngine>(null)
  const latest = useRef<EngineState | null>(null)
  const [state, setState] = useState<EngineState | null>(null)
  const [shownRegion, setShownRegion] = useState(START.get(p.code))
  const [near, setNear] = useState<Interaction | null>(null)
  const [talk, setTalk] = useState<Interaction | null>(null)
  const [routeFailed, setRouteFailed] = useState(false)
  const [quality, setQuality] = useState<'alta' | 'leve'>('leve')
  const [mission, setMission] = useState<string | null>(null)
  const start = START.get(p.code)
  const coarse = matchMedia('(pointer: coarse)').matches
  const legacy = worldFor(p.code, '', '#814434')
  const ready = state?.phase === 'ready' ? state : null
  const title = shownRegion?.name || p.title

  useEffect(() => {
    if (!start) { p.onFail('O Mundo (beta) ainda não tem uma região para este idioma.'); return }
    try {
      const regions = registerRegions([ALTSTADT, LANDSTRASSE], LEGACY_ASSETS)
      engine.current = createConnectedEngine({
        canvas: canvas.current, regions, start: { id: start.id, spawn: 'home' },
        createFactory: () => prototypeFactory(regions, LEGACY),
        onState(next) {
          latest.current = next
          if (next.phase === 'fatal') { p.onFail(FAILURE); return }
          setState(next)
          if (next.phase === 'ready') setShownRegion(next.region)
          else setTalk(null)
        },
        onNear: setNear, onInteract: setTalk, onPath: ok => setRouteFailed(!ok), onQuality: setQuality,
      })
    } catch {
      p.onFail(FAILURE)
    }
    return () => { latest.current = null; engine.current?.dispose(); engine.current = null }
  }, [p.code, p.onFail, start])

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
    setMission(id)
    setTalk(null)
  }

  function describe(interaction: Interaction) {
    const { region, target } = interaction, ownNotebook = region.lang === p.code
    if (target.kind === 'station') {
      const station = ownNotebook ? p.stations.find(x => x.id === target.id) : undefined
      return {
        title: target.label || station?.label || 'Prédio',
        task: station && `${station.label} · ${station.sub}`,
        action: station && { label: 'Entrar', run: () => study(interaction, () => goTo(station.go)) },
      }
    }
    const resident = region.residents.find(x => x.id === target.id)
    if (!resident) return null
    const scenario = ownNotebook && resident.missionId ? missionById(resident.missionId) : undefined
    const challenge = ownNotebook && resident.role ? p.npcs.find(x => x.role === resident.role && !x.done) : undefined
    return {
      title: resident.name, line: resident.greeting,
      task: scenario ? `Missão · ${scenario.title}. ${scenario.pt}` : challenge?.line.replace(/^\S+\s/, ''),
      action: scenario ? { label: 'Começar a missão', run: () => study(interaction, () => openMission(scenario.id)) }
        : challenge && { label: 'Aceitar', run: () => study(interaction, () => goTo(challenge.go)) },
    }
  }
  const focus = talk || near
  const card = ready && focus?.visit === ready.visit ? describe(focus) : null
  const covered = !ready
  const loading = !state || state.phase === 'loading'

  return (
    <section className="mb-10">
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2">
        <h2 className="display text-[22px]" lang={shownRegion?.lang || p.code}>{title}</h2>
        {p.controls}
      </div>
      <div className="flex flex-wrap items-center gap-1.5 mb-2">
        <button className="btn sm ghost" onClick={() => engine.current?.orbit(Math.PI / 4)} aria-label="Girar a câmera para a esquerda" disabled={covered}>↺</button>
        <button className="btn sm ghost" onClick={() => engine.current?.orbit(-Math.PI / 4)} aria-label="Girar a câmera para a direita" disabled={covered}>↻</button>
        <button className="btn sm ghost" onClick={() => engine.current?.setQuality(quality === 'leve' ? 'alta' : 'leve')} aria-pressed={quality === 'leve'} disabled={covered}>Leve</button>
        {ready?.region.exits.map(exit => (
          <button key={exit.id} className="btn sm ghost" onClick={() => engine.current?.goToExit(exit.id)}>{exit.labelPt}</button>
        ))}
        {ready?.region.lang && ready.region.lang !== p.code && <span className="text-sm text-muted">Visitando · idioma de estudo: {p.title.replace(/^Cidade · /, '')}</span>}
      </div>
      <div className="relative rounded-lg border border-line overflow-hidden select-none" style={{ background: '#253830' }}>
        <canvas ref={canvas} className="block w-full touch-none cursor-grab active:cursor-grabbing" tabIndex={0}
          style={{ height: 'clamp(360px, 62vw, 560px)' }}
          aria-label="Mundo conectado. Clique ou toque no chão para andar. Use WASD, setas ou o joystick. Arraste ou use Q e E para girar." />
        {coarse && ready && <Joystick key={ready.visit} move={(x, y) => engine.current?.stick(x, y)} />}
        {card && (
          <div className="absolute right-2 top-2 max-w-[min(24rem,calc(100%-1rem))] rounded-lg p-3 text-sm bg-panel border border-line shadow-sm" aria-live="polite">
            <div className="flex items-center justify-between gap-2">
              <strong lang={ready.region.lang}>{card.title}</strong>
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
        <div className="absolute inset-0 grid place-items-center bg-[#253830] text-white text-sm transition-opacity duration-150 motion-reduce:transition-none pointer-events-none"
          style={{ opacity: covered ? 1 : 0 }}>
          {loading && <span role="status">{state?.phase === 'loading' ? `Carregando ${state.destination.name}…` : 'Carregando a região…'}</span>}
        </div>
      </div>
      <div className="flex flex-wrap justify-between gap-2 mt-2 text-[12.5px] text-muted">
        <span>{coarse ? 'Toque para andar · arraste para girar · pinça para aproximar' : 'Clique para andar · WASD ou setas · arraste para girar · roda para aproximar'}</span>
        {!(globalThis as { __IDIOMAS_KIT?: unknown }).__IDIOMAS_KIT && <a href="world/CREDITS.md" target="_blank" rel="noreferrer" className="underline">Créditos dos modelos 3D</a>}
      </div>
      {routeFailed && <p className="text-sm text-muted mt-2" role="status">Sem caminho até esse ponto.</p>}
      {ready?.retry && <div className="flex flex-wrap items-center gap-2 mt-2 text-sm" role="status">
        A região de destino não abriu. <button className="btn sm ghost" onClick={() => engine.current?.retry()}>Tentar travessia novamente</button>
      </div>}
      {mission && (
        <div className="mt-4 scroll-mt-24" ref={missionPanel}>
          <button className="btn sm ghost mb-2" onClick={() => setMission(null)}>Fechar a missão</button>
          <Missions initial={mission} embedded />
        </div>
      )}
      <WorldStudyLinks stations={p.stations} npcs={p.npcs} missions={legacy.missionNpcs} openMission={openMission} />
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
