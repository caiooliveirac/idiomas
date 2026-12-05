// HUD discreto da hora do jogo, controle de esperar (manhã/tarde/noite) e balão de conversa com
// moradores de rotina (#390 / #385). Mantém ConnectedWorld.tsx pequeno e localizado.
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { speak } from '../../lib/claude'
import { agoraDoJogo, esperarAte, relogioInicial, loadEstadoNpc, saveRelogio, saveMemoria,
  CLOCK_EVENT, cleanRelogio, elenco, type MemoriaMundo, type RelogioEstado } from '../../lib/rpg/npc'
import type { PresentTownsfolk } from '../../lib/world/presence'
import { FAIXAS_HORARIO, faixaDaHora, formatarHoraJogo, registrarConversaMorador,
  rotuloFasePt, saudacaoMorador, type FaixaHorario, type TownsfolkGreeting } from '../../lib/world/townsfolkState'
import { inViewport } from '../world3d/viewport'
import type { TownsfolkSceneHandle, WorldVisualContext } from './visual/townsfolk'

const TAP_DISTANCE = 8
// Pequena folga sobre TAP_MS=300 de input.ts para evitar corrida de microssegundos no limite.
const TAP_MS = 305

export interface TapInterceptorOptions<T> {
  host: EventTarget
  canvas: HTMLCanvasElement
  enabled: () => boolean
  pick: (clientX: number, clientY: number, canvas: HTMLCanvasElement) => T | null
  onHit: (hit: T) => void
  inView?: (canvas: HTMLCanvasElement) => boolean
  now?: () => number
}

function dispatchPointerCancel(canvas: HTMLCanvasElement, pointerId: number) {
  if (typeof canvas.hasPointerCapture === 'function' && canvas.hasPointerCapture(pointerId)) {
    try { canvas.releasePointerCapture(pointerId) } catch { /* captura já liberada */ }
  }
  const event = typeof PointerEvent === 'function'
    ? new PointerEvent('pointercancel', { pointerId, bubbles: false })
    : Object.assign(new Event('pointercancel', { bubbles: false }), { pointerId })
  canvas.dispatchEvent(event)
}

/**
 * Intercepta toques em moradores de rotina na fase de captura (no elemento pai do canvas),
 * antes do listener nativo de `input.ts` no canvas. Quando há acerto, consome `pointerup`
 * e limpa o ponteiro pendente de `input.ts` via `pointercancel`, impedindo que o engine
 * inicie caminhada ou interação paralela atrás do morador/etiqueta (sem alterar `engine.ts`).
 */
export function bindTownsfolkTapInterceptor<T>(options: TapInterceptorOptions<T>) {
  const { host, canvas, enabled, pick, onHit } = options
  const inView = options.inView ?? inViewport
  const now = options.now ?? (() => performance.now())
  const pointers = new Map<number, { startX: number; startY: number; time: number; dragged: boolean }>()

  const canUse = () => enabled() && inView(canvas) && (typeof document === 'undefined' || !document.hidden)
  const reset = () => { pointers.clear() }

  function onDown(raw: Event) {
    const event = raw as PointerEvent
    if (event.target !== canvas || event.button !== 0 || !canUse()) return
    pointers.set(event.pointerId, { startX: event.clientX, startY: event.clientY, time: now(), dragged: false })
    if (pointers.size > 1) {
      for (const pointer of pointers.values()) pointer.dragged = true
    }
  }

  function onMove(raw: Event) {
    const event = raw as PointerEvent
    const pointer = pointers.get(event.pointerId)
    if (!pointer || pointer.dragged) return
    if (Math.hypot(event.clientX - pointer.startX, event.clientY - pointer.startY) > TAP_DISTANCE) {
      pointer.dragged = true
    }
  }

  function onCancel(raw: Event) {
    const event = raw as PointerEvent
    pointers.delete(event.pointerId)
  }

  function onUp(raw: Event) {
    const event = raw as PointerEvent
    const pointer = pointers.get(event.pointerId)
    pointers.delete(event.pointerId)
    if (event.target !== canvas || !pointer || pointer.dragged || !canUse()) return
    if (now() - pointer.time > TAP_MS || Math.hypot(event.clientX - pointer.startX, event.clientY - pointer.startY) > TAP_DISTANCE) return
    const hit = pick(event.clientX, event.clientY, canvas)
    if (!hit) return
    event.stopPropagation()
    event.stopImmediatePropagation()
    dispatchPointerCancel(canvas, event.pointerId)
    onHit(hit)
  }

  const controller = new AbortController()
  const captureOpts = { capture: true, signal: controller.signal }
  host.addEventListener('pointerdown', onDown, captureOpts)
  host.addEventListener('pointermove', onMove, captureOpts)
  host.addEventListener('pointerup', onUp, captureOpts)
  host.addEventListener('pointercancel', onCancel, captureOpts)
  host.addEventListener('lostpointercapture', onCancel, captureOpts)
  if (typeof window !== 'undefined') window.addEventListener('blur', reset, { signal: controller.signal })
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', reset, { signal: controller.signal })

  return {
    reset,
    dispose() {
      reset()
      controller.abort()
    },
  }
}

export interface TownsfolkTalkState {
  person: PresentTownsfolk
  greeting: TownsfolkGreeting
}

export function useTownsfolkWorld(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  regionId: string,
  lang: string,
  onOpenTalk: (person: PresentTownsfolk) => boolean | void,
  interactive = true,
) {
  const temElenco = elenco(lang, regionId).length > 0
  const [clock, setClock] = useState<RelogioEstado>(relogioInicial)
  const [tick, setTick] = useState(0)
  const [talk, setTalk] = useState<TownsfolkTalkState | null>(null)
  const [error, setError] = useState(false)
  const [retry, setRetry] = useState(0)
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const clockRef = useRef<RelogioEstado>(clock)
  const memoryRef = useRef<MemoriaMundo | null>(null)
  const handlesRef = useRef(new Set<TownsfolkSceneHandle>())
  const interactiveRef = useRef(interactive)
  const regionRef = useRef(regionId)
  const busyRef = useRef(false)
  const tapInterceptorRef = useRef<{ reset(): void } | null>(null)
  interactiveRef.current = interactive
  regionRef.current = regionId
  const activeHandle = () => [...handlesRef.current].reverse().find(h => h.regionId === regionRef.current)

  useEffect(() => {
    clockRef.current = relogioInicial()
    setClock(clockRef.current)
    setTalk(null)
  }, [lang, regionId])

  // Enquanto a Aventura está aberta, ela pode escrever neste mesmo save. Ao voltar à praça,
  // reler antes de aceitar qualquer toque. Não sobrescrever documento ainda não carregado.
  useEffect(() => {
    let alive = true
    memoryRef.current = null
    setReady(false)
    setError(false)
    if (!temElenco) return
    let clockRevision = 0
    const onClock = (event: Event) => {
      const detail = (event as CustomEvent).detail
      if (detail?.lang !== lang) return
      clockRevision++
      clockRef.current = cleanRelogio(detail.clock)
      setClock(clockRef.current)
      setTalk(null)
    }
    window.addEventListener(CLOCK_EVENT, onClock)
    if (interactive) {
      void loadEstadoNpc(lang).then(saved => {
        if (!alive) return
        if (!clockRevision) {
          clockRef.current = saved.relogio
          setClock(saved.relogio)
        }
        memoryRef.current = saved.memoria
        setReady(true)
      }).catch(() => { if (alive) setError(true) })
    }
    const timer = window.setInterval(() => setTick(n => n + 1), 15_000)
    return () => {
      alive = false
      memoryRef.current = null
      window.removeEventListener(CLOCK_EVENT, onClock)
      clearInterval(timer)
    }
  }, [lang, regionId, temElenco, interactive, retry])

  useEffect(() => {
    const el = canvasRef.current
    if (!import.meta.env.DEV || !el) return
    Object.defineProperty(el, '__townsfolk', {
      configurable: true,
      value: {
        snapshot: () => activeHandle()?.snapshot() || null,
        nowIso: () => agoraDoJogo(clockRef.current, new Date()).toISOString(),
        hourLabel: () => formatarHoraJogo(agoraDoJogo(clockRef.current, new Date())),
      },
    })
    return () => { Reflect.deleteProperty(el, '__townsfolk') }
  }, [canvasRef, regionId])

  const getDate = useCallback(() => agoraDoJogo(clockRef.current, new Date()), [])
  const visualContext = useRef<WorldVisualContext>({
    getDate,
    onTownsfolkReady(handle) { handlesRef.current.add(handle) },
    onTownsfolkDisposed(handle) { handlesRef.current.delete(handle) },
  })

  const persist = async (action: () => Promise<void>) => {
    if (!interactive || !memoryRef.current || busyRef.current) return
    busyRef.current = true
    setBusy(true)
    try { await action() }
    catch {
      memoryRef.current = null
      setReady(false)
      setError(true)
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }
  const waitTo = (faixa: FaixaHorario) => {
    void persist(async () => {
      await saveRelogio(lang, esperarAte(clockRef.current, new Date(), faixa))
      setTalk(null)
    })
  }

  const openPerson = (person: PresentTownsfolk) => {
    void persist(async () => {
      const memory = memoryRef.current!
      const now = getDate()
      const greeting = saudacaoMorador(person, now, memory, lang)
      if (!greeting) return
      // Um encontro narrativo usa a ponte e o próprio registro de favor.
      if (onOpenTalk(person)) return
      const next = registrarConversaMorador(memory, person, now)
      await saveMemoria(lang, next)
      if (regionRef.current !== regionId || !interactiveRef.current) return
      memoryRef.current = next
      setTalk({ person, greeting })
    })
  }
  const openPersonRef = useRef(openPerson)
  openPersonRef.current = openPerson

  useEffect(() => {
    const el = canvasRef.current
    const host = el?.parentElement
    if (!el || !host) return
    const interceptor = bindTownsfolkTapInterceptor({
      host,
      canvas: el,
      enabled: () => interactiveRef.current,
      pick: (x, y, canvas) => activeHandle()?.pick(x, y, canvas) ?? null,
      onHit: person => openPersonRef.current(person),
    })
    tapInterceptorRef.current = interceptor
    return () => {
      tapInterceptorRef.current = null
      interceptor.dispose()
    }
  }, [canvasRef])

  useEffect(() => {
    if (!interactive) {
      tapInterceptorRef.current?.reset()
      setTalk(null)
    }
  }, [interactive])

  void tick
  return {
    now: agoraDoJogo(clock, new Date()),
    talk, ready, busy, error, temElenco,
    retry: () => setRetry(n => n + 1),
    closeTalk: useCallback(() => setTalk(null), []),
    waitTo,
    visualContext: visualContext.current,
  }
}

export function WorldClockHud({
  now,
  disabled,
  onWait,
  error, onRetry,
}: {
  now: Date
  disabled?: boolean
  onWait: (faixa: FaixaHorario) => void
  error?: boolean
  onRetry?: () => void
}) {
  const active = faixaDaHora(now)
  const hora = formatarHoraJogo(now)
  const fase = rotuloFasePt(now)
  return (
    <div
      className="absolute left-2 top-2 z-10 flex flex-wrap items-center gap-1 rounded-lg px-2 py-1 text-xs border border-white/15 bg-[#131d26]/90 text-[#fff6e2] shadow-sm"
      role="group"
      aria-label="Hora do jogo"
    >
      <span className="font-semibold tabular-nums mr-1" aria-live="polite">
        {now.toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'numeric' })} · {hora} · {fase}
      </span>
      {error && <button className="px-2 py-1" onClick={onRetry}>Tentar carregar novamente</button>}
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
