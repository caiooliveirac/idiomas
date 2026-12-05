// HUD discreto da hora do jogo, controle de esperar (manhã/tarde/noite) e balão de conversa com
// moradores de rotina (#390 / #385). Mantém ConnectedWorld.tsx pequeno e localizado.
import { useCallback, useEffect, useRef, useState, type PointerEvent, type RefObject } from 'react'
import { speak } from '../../lib/claude'
import { emptyWorld, type BondWorld } from '../../lib/rpg/bonds'
import type { PresentTownsfolk } from '../../lib/world/presence'
import {
  FAIXAS_HORARIO,
  WORLD_CLOCK_EVENT,
  WORLD_CLOCK_PATH,
  agoraDoJogo,
  cleanWorldClock,
  esperarParaFaixa,
  faixaDaHora,
  formatarHoraJogo,
  loadTownsfolkMemory,
  loadWorldClock,
  registrarConversaMorador,
  rotuloFasePt,
  salvarMemoriaMorador,
  saudacaoMorador,
  saveWorldClock,
  type FaixaHorario,
  type TownsfolkGreeting,
  type WorldClockState,
} from '../../lib/world/townsfolkState'
import type { TownsfolkSceneHandle, WorldVisualContext } from './visual/townsfolk'

export interface TownsfolkTalkState {
  person: PresentTownsfolk
  greeting: TownsfolkGreeting
}

function readInitialClock(): WorldClockState {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem('id:local/' + WORLD_CLOCK_PATH) : null
    return raw ? cleanWorldClock(JSON.parse(raw)) : cleanWorldClock(null)
  } catch {
    return cleanWorldClock(null)
  }
}

export function useTownsfolkWorld(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  regionId: string,
  onOpenTalk: () => void,
) {
  const [clock, setClock] = useState<WorldClockState>(readInitialClock)
  const [tick, setTick] = useState(0)
  const [talk, setTalk] = useState<TownsfolkTalkState | null>(null)
  const clockRef = useRef<WorldClockState>(clock)
  const bondsRef = useRef<BondWorld>(emptyWorld())
  const handleRef = useRef<TownsfolkSceneHandle | null>(null)
  const tapStart = useRef<{ id: number; x: number; y: number; t: number } | null>(null)

  clockRef.current = clock

  useEffect(() => {
    let alive = true
    void loadWorldClock().then(saved => {
      if (!alive) return
      clockRef.current = saved
      setClock(saved)
    })
    void loadTownsfolkMemory().then(saved => {
      if (alive) bondsRef.current = saved
    })
    const onClock = (event: Event) => {
      const next = cleanWorldClock((event as CustomEvent).detail)
      clockRef.current = next
      setClock(next)
    }
    window.addEventListener(WORLD_CLOCK_EVENT, onClock)
    const timer = window.setInterval(() => setTick(n => n + 1), 15_000)
    return () => {
      alive = false
      window.removeEventListener(WORLD_CLOCK_EVENT, onClock)
      clearInterval(timer)
    }
  }, [])

  useEffect(() => {
    setTalk(null)
  }, [regionId])

  useEffect(() => {
    const el = canvasRef.current
    if (!import.meta.env.DEV || !el) return
    Object.defineProperty(el, '__townsfolk', {
      configurable: true,
      value: {
        snapshot: () => handleRef.current?.snapshot() || null,
        nowIso: () => agoraDoJogo(clockRef.current).toISOString(),
        hourLabel: () => formatarHoraJogo(agoraDoJogo(clockRef.current)),
      },
    })
    return () => { Reflect.deleteProperty(el, '__townsfolk') }
  }, [canvasRef, regionId])

  const getDate = useCallback(() => agoraDoJogo(clockRef.current), [])

  const visualContext = useRef<WorldVisualContext>({
    getDate,
    onTownsfolkReady(handle) { handleRef.current = handle },
  })
  visualContext.current.getDate = getDate

  const waitTo = useCallback((faixa: FaixaHorario) => {
    const next = esperarParaFaixa(clockRef.current, faixa)
    clockRef.current = next
    setClock(next)
    setTalk(null)
    saveWorldClock(next)
  }, [])

  const openPerson = useCallback((person: PresentTownsfolk) => {
    const now = agoraDoJogo(clockRef.current)
    const greeting = saudacaoMorador(person, now, bondsRef.current)
    const updated = registrarConversaMorador(bondsRef.current, person, now)
    bondsRef.current = updated
    salvarMemoriaMorador(updated)
    onOpenTalk()
    setTalk({ person, greeting })
  }, [onOpenTalk])

  const onPointerDown = useCallback((event: PointerEvent<HTMLCanvasElement>) => {
    if (event.button !== 0) return
    tapStart.current = { id: event.pointerId, x: event.clientX, y: event.clientY, t: performance.now() }
  }, [])

  const onPointerUp = useCallback((event: PointerEvent<HTMLCanvasElement>) => {
    const start = tapStart.current
    tapStart.current = null
    if (!start || start.id !== event.pointerId) return
    if (performance.now() - start.t > 320 || Math.hypot(event.clientX - start.x, event.clientY - start.y) > 9) return
    const el = canvasRef.current
    const hit = el && handleRef.current ? handleRef.current.pick(event.clientX, event.clientY, el) : null
    if (hit) openPerson(hit)
  }, [canvasRef, openPerson])

  // `tick` garante atualização periódica do relógio no HUD mesmo sem interação.
  void tick
  const now = agoraDoJogo(clock)

  return {
    now,
    talk,
    closeTalk: useCallback(() => setTalk(null), []),
    waitTo,
    visualContext: visualContext.current,
    canvasHandlers: { onPointerDown, onPointerUp },
  }
}

export function WorldClockHud({
  now,
  disabled,
  onWait,
}: {
  now: Date
  disabled?: boolean
  onWait: (faixa: FaixaHorario) => void
}) {
  const active = faixaDaHora(now)
  const hora = formatarHoraJogo(now)
  const fase = rotuloFasePt(now)
  return (
    <div
      className="absolute left-2 top-2 z-10 flex flex-wrap items-center gap-1 rounded-lg px-2 py-1 text-xs border border-white/15 bg-[#131d26]/75 text-[#fff6e2] backdrop-blur-xs shadow-sm"
      role="group"
      aria-label="Hora do jogo"
    >
      <span className="font-semibold tabular-nums mr-1" aria-live="polite">
        {hora} · {fase}
      </span>
      {(['manha', 'tarde', 'noite'] as const).map(faixa => (
        <button
          key={faixa}
          type="button"
          disabled={disabled}
          aria-pressed={active === faixa}
          onClick={() => onWait(faixa)}
          className={
            'px-2 py-0.5 rounded text-[11px] font-medium transition-colors cursor-pointer ' +
            (active === faixa
              ? 'bg-[#f4d793] text-[#1a242b]'
              : 'bg-white/10 text-[#f3ead6] hover:bg-white/20')
          }
        >
          {FAIXAS_HORARIO[faixa].label}
        </button>
      ))}
    </div>
  )
}

export function TownsfolkCard({
  talk,
  regionLang,
  studyCode,
  onClose,
}: {
  talk: TownsfolkTalkState
  regionLang: string
  studyCode: string
  onClose: () => void
}) {
  const { person, greeting } = talk
  return (
    <div
      className="absolute right-2 top-2 z-10 max-w-[min(24rem,calc(100%-1rem))] rounded-lg p-3 text-sm bg-panel border border-line shadow-sm"
      aria-live="polite"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <strong lang={regionLang}>{person.name}</strong>
          <div className="text-xs text-muted">{person.rolePt} · {person.placeName}</div>
        </div>
        <button type="button" className="btn sm ghost" onClick={onClose} aria-label="Fechar diálogo">✕</button>
      </div>
      <p className="mt-1.5" lang={regionLang}>
        {greeting.de}
        {regionLang === studyCode && (
          <button
            type="button"
            className="btn sm ghost ml-1"
            aria-label="Ouvir a fala"
            onClick={() => { void speak([{ text: greeting.de, language: regionLang }], studyCode).catch(() => {}) }}
          >
            🔊
          </button>
        )}
      </p>
      <p className="text-muted text-xs mt-1">{greeting.pt}</p>
      {greeting.memoriaPt && <p className="text-xs mt-1 text-muted italic">{greeting.memoriaPt}</p>}
    </div>
  )
}
