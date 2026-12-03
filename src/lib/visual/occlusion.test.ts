import { describe, expect, it } from 'vitest'
import { cleanSet, groupAnswer, maskStates, planCards, validateSet } from './occlusion'
import type { Mask, OcclSet } from './types'

const m = (id: string, g: number, label = id): Mask => ({ id, shape: 'rect', x: 0.1, y: 0.1, w: 0.1, h: 0.1, label, g })
const set = (masks: Mask[]): OcclSet => ({ id: 's', title: ' Mapa ', img: 'data:image/jpeg;base64,AAA', iw: 100, ih: 100, masks, mode: 'ao', created: 0, updated: 0 })

describe('estados das máscaras', () => {
  const ms = [m('a', 1), m('b', 2), m('c', 1)]
  it('esconder todas, adivinhar uma', () => {
    expect(maskStates(ms, 1, 'ao', false)).toEqual(['target', 'hidden', 'target'])
    expect(maskStates(ms, 1, 'ao', true)).toEqual(['revealed', 'hidden', 'revealed'])
  })
  it('esconder uma, adivinhar uma', () => {
    expect(maskStates(ms, 2, 'oa', false)).toEqual(['shown', 'target', 'shown'])
    expect(maskStates(ms, 2, 'oa', true)).toEqual(['shown', 'revealed', 'shown'])
  })
  it('resposta do grupo junta rótulos sem repetir', () => {
    expect(groupAnswer([m('a', 1, 'Herz'), m('b', 1, 'Herz'), m('c', 1, 'Lunge'), m('d', 2, 'x')], 1)).toBe('Herz · Lunge')
  })
})

describe('salvar conjunto', () => {
  it('limpa riscos e numera grupos', () => {
    const s = cleanSet(set([{ ...m('a', 0), w: 0.001 }, m('b', 0, ' Tür '), m('c', 2)]))
    expect(s.masks.map(x => [x.id, x.g, x.label])).toEqual([['b', 3, 'Tür'], ['c', 2, 'c']])
    expect(s.title).toBe('Mapa')
  })
  it('grupo apagado não é reaproveitado (o card antigo não herda outra resposta)', () => {
    const a = cleanSet(set([m('a', 0), m('b', 0), m('c', 0)]))
    expect(a.maxG).toBe(3)
    const b = cleanSet({ ...a, masks: [...a.masks.filter(x => x.g !== 2), m('d', 0, 'nova')] })
    expect(b.masks.map(x => x.g)).toEqual([1, 3, 4])
    expect(planCards(b.masks, [{ id: 'c1', g: 1 }, { id: 'c2', g: 2 }, { id: 'c3', g: 3 }])).toEqual({ keep: [{ g: 1, id: 'c1' }, { g: 3, id: 'c3' }], create: [4], remove: ['c2'] })
  })
  it('valida resposta e imagem', () => {
    expect(validateSet(set([m('a', 1, ' ')]))).toContain('máscara 1 sem resposta')
    expect(validateSet({ ...set([m('a', 1)]), img: 'javascript:x' })).toContain('imagem inválida')
    expect(validateSet(set([m('a', 1)]))).toEqual([])
  })
  it('edição mantém cards dos grupos que ficam, cria os novos e apaga os que sumiram', () => {
    const plan = planCards([m('a', 1), m('b', 3), m('c', 4)], [{ id: 'c1', g: 1 }, { id: 'c2', g: 2 }, { id: 'c3', g: 3 }])
    expect(plan).toEqual({ keep: [{ g: 1, id: 'c1' }, { g: 3, id: 'c3' }], create: [4], remove: ['c2'] })
  })
})
