import { describe, expect, it } from 'vitest'
import { assignGroups, bigEnough, dragBox, hitMask, moveBox, pickTarget, primBox, relationHolds, resizeBox, shapesBox } from './geometry'
import type { Mask } from './types'

const m = (id: string, x: number, y: number, w: number, h: number, g = 0, shape: Mask['shape'] = 'rect'): Mask => ({ id, shape, x, y, w, h, label: id, g })

describe('caixas das primitivas', () => {
  it('rect, círculo, elipse, polígono e linha', () => {
    expect(primBox(['r', 10, 20, 30, 40, 'red'])).toEqual({ x: 10, y: 20, w: 30, h: 40 })
    expect(primBox(['c', 50, 50, 10, 'red'])).toEqual({ x: 40, y: 40, w: 20, h: 20 })
    expect(primBox(['e', 50, 50, 10, 5, 'red'])).toEqual({ x: 40, y: 45, w: 20, h: 10 })
    expect(primBox(['p', '0,0 10,20 30,5', 'red'])).toEqual({ x: 0, y: 0, w: 30, h: 20 })
    expect(primBox(['l', 0, 0, 10, 0, 'ink', 4])).toEqual({ x: -2, y: -2, w: 14, h: 4 })
    expect(shapesBox([['r', 0, 0, 10, 10, 'red'], ['c', 30, 30, 5, 'red']])).toEqual({ x: 0, y: 0, w: 35, h: 35 })
  })
})

describe('relações espaciais', () => {
  const table = { x: 100, y: 200, w: 300, h: 150 }
  it('em cima / embaixo / acima', () => {
    expect(relationHolds({ x: 150, y: 170, w: 40, h: 30 }, 'on', table)).toBe(true)
    expect(relationHolds({ x: 150, y: 300, w: 40, h: 40 }, 'on', table)).toBe(false)
    expect(relationHolds({ x: 150, y: 300, w: 40, h: 40 }, 'under', table)).toBe(true)
    expect(relationHolds({ x: 150, y: 170, w: 40, h: 30 }, 'under', table)).toBe(false)
    expect(relationHolds({ x: 200, y: 20, w: 40, h: 60 }, 'above', table)).toBe(true)
    expect(relationHolds({ x: 600, y: 20, w: 40, h: 60 }, 'above', table)).toBe(false)
  })
  it('esquerda / direita / ao lado / dentro', () => {
    expect(relationHolds({ x: 20, y: 200, w: 70, h: 100 }, 'left_of', table)).toBe(true)
    expect(relationHolds({ x: 20, y: 200, w: 70, h: 100 }, 'right_of', table)).toBe(false)
    expect(relationHolds({ x: 420, y: 200, w: 70, h: 100 }, 'right_of', table)).toBe(true)
    expect(relationHolds({ x: 420, y: 200, w: 70, h: 100 }, 'next_to', table)).toBe(true)
    expect(relationHolds({ x: 700, y: 200, w: 70, h: 100 }, 'next_to', table)).toBe(false)
    expect(relationHolds({ x: 120, y: 220, w: 50, h: 50 }, 'in', table)).toBe(true)
    expect(relationHolds({ x: 120, y: 20, w: 50, h: 50 }, 'in', table)).toBe(false)
  })
})

describe('máscaras normalizadas', () => {
  it('arrasto em qualquer direção e dentro de 0–1', () => {
    expect(dragBox(0.5, 0.5, 0.2, 0.1)).toEqual({ x: 0.2, y: 0.1, w: 0.3, h: 0.4 })
    const b = dragBox(-0.2, 0.9, 0.3, 1.4)
    expect(b).toEqual({ x: 0, y: 0.9, w: 0.3, h: 0.09999999999999998 })
  })
  it('descarta riscos minúsculos', () => {
    expect(bigEnough({ x: 0, y: 0, w: 0.01, h: 0.01 })).toBe(false)
    expect(bigEnough({ x: 0, y: 0, w: 0.05, h: 0.05 })).toBe(true)
    expect(bigEnough({ x: 0, y: 0, w: 0.5, h: 0.004 })).toBe(false)
  })
  it('mover e redimensionar não saem da imagem', () => {
    expect(moveBox({ x: 0.8, y: 0.8, w: 0.3, h: 0.1 }, 0.5, 0.5)).toEqual({ x: 0.7, y: 0.9, w: 0.3, h: 0.1 })
    expect(moveBox({ x: 0.1, y: 0.1, w: 0.2, h: 0.2 }, -1, -1)).toEqual({ x: 0, y: 0, w: 0.2, h: 0.2 })
    const r = resizeBox({ x: 0.6, y: 0.6, w: 0.1, h: 0.1 }, 1.5, 0.61)
    expect(r.x + r.w).toBeLessThanOrEqual(1); expect(r.h).toBeCloseTo(0.01)
  })
  it('toque acerta retângulo e elipse (a de cima ganha)', () => {
    const ms = [m('a', 0, 0, 0.5, 0.5), m('b', 0.25, 0.25, 0.5, 0.5, 0, 'ellipse')]
    expect(hitMask(ms, 0.1, 0.1)?.id).toBe('a')
    expect(hitMask(ms, 0.5, 0.5)?.id).toBe('b')
    expect(hitMask(ms, 0.27, 0.27)?.id).toBe('a') // canto da elipse fica fora dela
    expect(hitMask(ms, 0.9, 0.1)).toBeUndefined()
  })
  it('grupos preenchem buracos e mantêm os existentes (como os ordinais do Anki)', () => {
    const out = assignGroups([m('a', 0, 0, .1, .1, 1), m('b', 0, 0, .1, .1, 3), m('c', 0, 0, .1, .1), m('d', 0, 0, .1, .1), m('e', 0, 0, .1, .1, 3)])
    expect(out.map(x => x.g)).toEqual([1, 3, 2, 4, 3])
  })
})

describe('pickTarget (toque, fatia 3)', () => {
  const boxes = { table: { x: 150, y: 270, w: 320, h: 150 }, apple: { x: 385, y: 232, w: 30, h: 38 }, chair: { x: 60, y: 200, w: 80, h: 214 } }
  it('objeto pequeno colado num grande ganha o toque perto dele', () => {
    expect(pickTarget(boxes, 400, 275, 'table')).toBe('apple')
    expect(pickTarget(boxes, 300, 330, 'table')).toBe('table')
  })
  it('no fundo: o menor objeto num raio de 18; longe de tudo: nada', () => {
    expect(pickTarget(boxes, 420, 228)).toBe('apple')
    expect(pickTarget(boxes, 700, 50)).toBeNull()
  })
  it('objeto de tamanho parecido não rouba o toque', () => {
    expect(pickTarget(boxes, 145, 300, 'chair')).toBe('chair')
  })
})
