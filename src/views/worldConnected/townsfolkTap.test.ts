import { afterEach, describe, expect, it, vi } from 'vitest'
import { bindInput } from './input'
import { bindTownsfolkTapInterceptor } from './TownsfolkHud'

type Listener = { fn: EventListener; capture: boolean }

class MiniNode {
  private listeners = new Map<string, Listener[]>()
  parent: MiniNode | null = null
  captures = new Set<number>()

  addEventListener(type: string, fn: EventListenerOrEventListenerObject, opts?: boolean | AddEventListenerOptions) {
    const capture = typeof opts === 'boolean' ? opts : !!opts?.capture
    const signal = typeof opts === 'object' ? opts?.signal : undefined
    if (signal?.aborted) return
    const handler: EventListener = typeof fn === 'function' ? fn : event => fn.handleEvent(event)
    const list = this.listeners.get(type) || []
    list.push({ fn: handler, capture })
    this.listeners.set(type, list)
    signal?.addEventListener('abort', () => this.removeEventListener(type, handler, capture), { once: true })
  }

  removeEventListener(type: string, fn: EventListener, capture = false) {
    const list = this.listeners.get(type)
    if (!list) return
    const i = list.findIndex(item => item.fn === fn && item.capture === capture)
    if (i >= 0) list.splice(i, 1)
  }

  setPointerCapture(id: number) { this.captures.add(id) }
  hasPointerCapture(id: number) { return this.captures.has(id) }
  releasePointerCapture(id: number) { this.captures.delete(id) }
  getBoundingClientRect() { return { left: 0, top: 0, right: 400, bottom: 300, width: 400, height: 300 } }

  dispatchEvent(raw: Event) {
    let stopped = false
    let immediate = false
    Object.defineProperty(raw, 'target', { value: this, configurable: true })
    const event = Object.assign(raw, {
      stopPropagation() { stopped = true },
      stopImmediatePropagation() { stopped = true; immediate = true },
    })

    // Fase 1: captura nos ancestrais (de fora para dentro), igual ao DOM padrão.
    const ancestors: MiniNode[] = []
    for (let cur = this.parent; cur; cur = cur.parent) ancestors.unshift(cur)
    for (const node of ancestors) {
      for (const item of [...(node.listeners.get(raw.type) || [])]) {
        if (!item.capture) continue
        item.fn(event)
        if (immediate) return true
      }
      if (stopped) return true
    }

    // Fase 2: listeners no próprio alvo (ordem de registro).
    for (const item of [...(this.listeners.get(raw.type) || [])]) {
      item.fn(event)
      if (immediate) return true
    }
    return true
  }
}

function pointer(type: string, init: { pointerId?: number; clientX?: number; clientY?: number; button?: number } = {}) {
  return Object.assign(new Event(type), {
    pointerId: init.pointerId ?? 1,
    clientX: init.clientX ?? 100,
    clientY: init.clientY ?? 100,
    button: init.button ?? 0,
  })
}

const origWindow = globalThis.window
const origDocument = globalThis.document
const origInnerHeight = (globalThis as { innerHeight?: number }).innerHeight

function installGlobals() {
  const win = new MiniNode()
  const doc = Object.assign(new MiniNode(), { hidden: false })
  Object.defineProperty(globalThis, 'window', { value: win, configurable: true, writable: true })
  Object.defineProperty(globalThis, 'document', { value: doc, configurable: true, writable: true })
  Object.defineProperty(globalThis, 'innerHeight', { value: 800, configurable: true, writable: true })
}

afterEach(() => {
  Object.defineProperty(globalThis, 'window', { value: origWindow, configurable: true, writable: true })
  Object.defineProperty(globalThis, 'document', { value: origDocument, configurable: true, writable: true })
  Object.defineProperty(globalThis, 'innerHeight', { value: origInnerHeight, configurable: true, writable: true })
})

describe('interceptação de toque em moradores de rotina antes de input.ts', () => {
  it('consome o tap no morador sem disparar engine tap e mantém input.ts limpo para gestos seguintes', () => {
    installGlobals()
    const host = new MiniNode()
    const canvas = new MiniNode()
    canvas.parent = host

    const actions = {
      enabled: () => true,
      cancelPath: vi.fn(),
      tap: vi.fn(),
      orbit: vi.fn(),
      zoom: vi.fn(),
      interact: vi.fn(),
    }

    // Registra input.ts ANTES do interceptor para provar que a fase capture no pai sempre vence.
    const input = bindInput(canvas as unknown as HTMLCanvasElement, actions)
    const onHit = vi.fn()
    let hitNext: { id: string } | null = { id: 'cidade-res-ruf' }
    const interceptor = bindTownsfolkTapInterceptor({
      host: host as unknown as EventTarget,
      canvas: canvas as unknown as HTMLCanvasElement,
      enabled: () => true,
      pick: () => hitNext,
      onHit,
    })

    try {
      // 1) Toque num morador de rotina: abre diálogo e NÃO chama actions.tap.
      canvas.dispatchEvent(pointer('pointerdown', { pointerId: 1, clientX: 120, clientY: 140 }))
      expect(canvas.hasPointerCapture(1)).toBe(true)
      canvas.dispatchEvent(pointer('pointerup', { pointerId: 1, clientX: 121, clientY: 141 }))

      expect(onHit).toHaveBeenCalledTimes(1)
      expect(onHit).toHaveBeenCalledWith({ id: 'cidade-res-ruf' })
      expect(actions.tap).not.toHaveBeenCalled()
      expect(canvas.hasPointerCapture(1)).toBe(false)

      // 2) Toque seguinte no chão (pick retorna null): input.ts deve disparar tap normalmente.
      hitNext = null
      canvas.dispatchEvent(pointer('pointerdown', { pointerId: 2, clientX: 200, clientY: 180 }))
      canvas.dispatchEvent(pointer('pointerup', { pointerId: 2, clientX: 200, clientY: 180 }))
      expect(actions.tap).toHaveBeenCalledTimes(1)
      expect(actions.tap).toHaveBeenCalledWith(200, 180)
      expect(onHit).toHaveBeenCalledTimes(1)

      // 3) Arraste seguinte deve orbitar normalmente (nenhum ponteiro preso em input.ts virando pinça).
      canvas.dispatchEvent(pointer('pointerdown', { pointerId: 3, clientX: 150, clientY: 150 }))
      canvas.dispatchEvent(pointer('pointermove', { pointerId: 3, clientX: 190, clientY: 150 }))
      canvas.dispatchEvent(pointer('pointerup', { pointerId: 3, clientX: 190, clientY: 150 }))
      expect(actions.orbit).toHaveBeenCalled()
      expect(actions.zoom).not.toHaveBeenCalled()
    } finally {
      interceptor.dispose()
      input.dispose()
    }
  })

  it('não abre conversa nem bloqueia câmera quando o jogador arrasta ou faz pinça a partir de um morador', () => {
    installGlobals()
    const host = new MiniNode()
    const canvas = new MiniNode()
    canvas.parent = host

    const actions = {
      enabled: () => true,
      cancelPath: vi.fn(),
      tap: vi.fn(),
      orbit: vi.fn(),
      zoom: vi.fn(),
      interact: vi.fn(),
    }
    const input = bindInput(canvas as unknown as HTMLCanvasElement, actions)
    const onHit = vi.fn()
    const interceptor = bindTownsfolkTapInterceptor({
      host: host as unknown as EventTarget,
      canvas: canvas as unknown as HTMLCanvasElement,
      enabled: () => true,
      pick: () => ({ id: 'frau-hug' }),
      onHit,
    })

    try {
      // Arrasta 30px e volta ao ponto inicial: foi drag, não tap.
      canvas.dispatchEvent(pointer('pointerdown', { pointerId: 1, clientX: 100, clientY: 100 }))
      canvas.dispatchEvent(pointer('pointermove', { pointerId: 1, clientX: 130, clientY: 100 }))
      canvas.dispatchEvent(pointer('pointermove', { pointerId: 1, clientX: 101, clientY: 100 }))
      canvas.dispatchEvent(pointer('pointerup', { pointerId: 1, clientX: 101, clientY: 100 }))
      expect(onHit).not.toHaveBeenCalled()
      expect(actions.tap).not.toHaveBeenCalled()
      expect(actions.orbit).toHaveBeenCalled()

      // Pinça com 2 dedos: nenhum dos dois deve virar tap no morador.
      canvas.dispatchEvent(pointer('pointerdown', { pointerId: 10, clientX: 100, clientY: 100 }))
      canvas.dispatchEvent(pointer('pointerdown', { pointerId: 11, clientX: 160, clientY: 100 }))
      canvas.dispatchEvent(pointer('pointermove', { pointerId: 11, clientX: 200, clientY: 100 }))
      canvas.dispatchEvent(pointer('pointerup', { pointerId: 11, clientX: 200, clientY: 100 }))
      canvas.dispatchEvent(pointer('pointerup', { pointerId: 10, clientX: 100, clientY: 100 }))
      expect(onHit).not.toHaveBeenCalled()
      expect(actions.tap).not.toHaveBeenCalled()
      expect(actions.zoom).toHaveBeenCalled()
    } finally {
      interceptor.dispose()
      input.dispose()
    }
  })

  it('ignora cliques em botões do HUD (irmãos do canvas) e quando desabilitado', () => {
    installGlobals()
    const host = new MiniNode()
    const canvas = new MiniNode()
    const hudButton = new MiniNode()
    canvas.parent = host
    hudButton.parent = host

    let enabled = true
    const onHit = vi.fn()
    const hudUp = vi.fn()
    hudButton.addEventListener('pointerup', hudUp)

    const interceptor = bindTownsfolkTapInterceptor({
      host: host as unknown as EventTarget,
      canvas: canvas as unknown as HTMLCanvasElement,
      enabled: () => enabled,
      pick: () => ({ id: 'frau-keller' }),
      onHit,
    })

    try {
      // Clique no botão do HUD dentro do mesmo host não é interceptado.
      hudButton.dispatchEvent(pointer('pointerdown', { pointerId: 1, clientX: 10, clientY: 10 }))
      hudButton.dispatchEvent(pointer('pointerup', { pointerId: 1, clientX: 10, clientY: 10 }))
      expect(hudUp).toHaveBeenCalledTimes(1)
      expect(onHit).not.toHaveBeenCalled()

      // Quando desabilitado (atlas aberto / carregando), não dispara hit.
      enabled = false
      canvas.dispatchEvent(pointer('pointerdown', { pointerId: 2, clientX: 50, clientY: 50 }))
      canvas.dispatchEvent(pointer('pointerup', { pointerId: 2, clientX: 50, clientY: 50 }))
      expect(onHit).not.toHaveBeenCalled()
    } finally {
      interceptor.dispose()
    }
  })
  it('dispose remove os listeners de captura e remontar não duplica o encontro', () => {
    installGlobals()
    const host = new MiniNode(), canvas = new MiniNode()
    canvas.parent = host
    const onHit = vi.fn()
    const mount = () => bindTownsfolkTapInterceptor({
      host: host as unknown as EventTarget, canvas: canvas as unknown as HTMLCanvasElement,
      enabled: () => true, inView: () => true, pick: () => ({ id: 'cidade-res-ruf' }), onHit,
    })
    const tap = () => {
      canvas.dispatchEvent(pointer('pointerdown', { pointerId: 1, clientX: 50, clientY: 50 }))
      canvas.dispatchEvent(pointer('pointerup', { pointerId: 1, clientX: 50, clientY: 50 }))
    }
    const first = mount()
    first.dispose()
    tap()
    expect(onHit).not.toHaveBeenCalled()
    const second = mount()
    try {
      tap()
      expect(onHit).toHaveBeenCalledOnce()
    } finally { second.dispose() }
    tap()
    expect(onHit).toHaveBeenCalledOnce()
  })

})
