import { inViewport } from '../world3d/viewport'

const MOVEMENT = new Set(['w', 'a', 's', 'd', 'arrowup', 'arrowleft', 'arrowdown', 'arrowright'])
const TAP_DISTANCE = 8
const TAP_MS = 300

interface InputActions {
  enabled(): boolean
  cancelPath(): void
  tap(x: number, y: number): void
  orbit(radians: number): void
  zoom(factor: number): void
  interact(): void
}

export function bindInput(canvas: HTMLCanvasElement, actions: InputActions) {
  const keys = new Set<string>()
  const pointers = new Map<number, { x: number; y: number; startX: number; startY: number; time: number; dragged: boolean }>()
  let stick = { x: 0, z: 0 }, pinch = 0

  const canUse = () => actions.enabled() && inViewport(canvas) && !document.hidden
  function keydown(event: KeyboardEvent) {
    const target = event.target as HTMLElement | null
    if (event.defaultPrevented || !canUse() || event.ctrlKey || event.altKey || event.metaKey ||
        target?.closest?.('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) return
    const key = event.key.toLowerCase()
    if (MOVEMENT.has(key)) {
      event.preventDefault()
      keys.add(key)
      actions.cancelPath()
    } else if (!event.repeat && (key === 'q' || key === 'e')) {
      actions.orbit(key === 'q' ? Math.PI / 4 : -Math.PI / 4)
    } else if (!event.repeat && (key === 'f' || (key === 'enter' && !target?.closest?.('button, a, summary')))) {
      actions.interact()
    }
  }

  const keyup = (event: KeyboardEvent) => keys.delete(event.key.toLowerCase())

  function pinchDistance() {
    const [a, b] = pointers.values()
    return b ? Math.hypot(a.x - b.x, a.y - b.y) : 0
  }

  function down(event: PointerEvent) {
    if (!canUse() || event.button !== 0) return
    const { pointerId, clientX: x, clientY: y } = event
    canvas.setPointerCapture(pointerId)
    pointers.set(pointerId, { x, y, startX: x, startY: y, time: performance.now(), dragged: false })
    if (pointers.size > 1) {
      for (const pointer of pointers.values()) pointer.dragged = true
      pinch = pinchDistance()
    }
  }

  function move(event: PointerEvent) {
    const pointer = pointers.get(event.pointerId)
    if (!pointer || !canUse()) return
    const dx = event.clientX - pointer.x
    pointer.x = event.clientX
    pointer.y = event.clientY
    if (pointers.size > 1) {
      const next = pinchDistance()
      if (pinch > 1 && next > 1) actions.zoom(pinch / next)
      pinch = next
    } else if (pointer.dragged) {
      actions.orbit(-dx * 0.006)
    } else if (Math.hypot(pointer.x - pointer.startX, pointer.y - pointer.startY) > TAP_DISTANCE) {
      pointer.dragged = true
      actions.orbit((pointer.startX - pointer.x) * 0.006)
    }
  }

  function cancelPointer(event: PointerEvent) {
    pointers.delete(event.pointerId)
    pinch = pinchDistance()
  }

  function up(event: PointerEvent) {
    const pointer = pointers.get(event.pointerId)
    cancelPointer(event)
    if (!pointer || pointer.dragged || !canUse() || performance.now() - pointer.time > TAP_MS ||
        Math.hypot(event.clientX - pointer.startX, event.clientY - pointer.startY) > TAP_DISTANCE) return
    actions.tap(event.clientX, event.clientY)
  }

  function wheel(event: WheelEvent) {
    if (event.defaultPrevented || !canUse() || event.ctrlKey || !event.deltaY) return
    event.preventDefault()
    actions.zoom(event.deltaY > 0 ? 1.09 : 1 / 1.09)
  }

  function reset() {
    keys.clear()
    stick = { x: 0, z: 0 }
    for (const id of pointers.keys()) if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id)
    pointers.clear()
    pinch = 0
  }

  const events = new AbortController()
  const opts = { signal: events.signal }
  window.addEventListener('keydown', keydown, opts)
  window.addEventListener('keyup', keyup, opts)
  window.addEventListener('blur', reset, opts)
  document.addEventListener('visibilitychange', reset, opts)
  canvas.addEventListener('pointerdown', down, opts)
  canvas.addEventListener('pointermove', move, opts)
  canvas.addEventListener('pointerup', up, opts)
  canvas.addEventListener('pointercancel', cancelPointer, opts)
  canvas.addEventListener('lostpointercapture', cancelPointer, opts)
  canvas.addEventListener('wheel', wheel, { ...opts, passive: false })

  return {
    reset,
    stick(x: number, forward: number) {
      if (!canUse()) return
      stick = { x, z: forward }
      if (Math.hypot(x, forward) > 0.08) actions.cancelPath()
    },
    direction() {
      const x = Number(keys.has('d') || keys.has('arrowright')) - Number(keys.has('a') || keys.has('arrowleft')) + stick.x
      const z = Number(keys.has('w') || keys.has('arrowup')) - Number(keys.has('s') || keys.has('arrowdown')) + stick.z
      const scale = Math.max(1, Math.hypot(x, z))
      return { x: x / scale, z: z / scale }
    },
    dispose() { reset(); events.abort() },
  }
}
