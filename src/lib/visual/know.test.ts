import { describe, expect, it } from 'vitest'
import { SCENES } from '../../data/scenes'
import { builtinPack } from '../../data/scenes/packs'
import { knowOf, knowSummary, sceneKnow } from './know'
import { objectSvg } from './scene'

describe('o que já sei (fatia 3)', () => {
  const s = SCENES.find(x => x.id === 'restaurante')!, p = builtinPack('de', 'restaurante')!
  it('St do léxico → 0/1/2; ignorada conta como firme', () => {
    expect([0, 1, 3, 4, 5].map(knowOf)).toEqual([0, 1, 1, 2, 2])
  })
  it('maior entre card da cena e léxico; sem evidência fica apagado', () => {
    const k = sceneKnow(s, p, key => (key === 'bill' ? 2 : key === 'glass' ? 4 : undefined), w => (w === 'Tisch' ? 4 : w === 'Kellner' ? 1 : 0))
    expect(k.bill).toBe(1)
    expect(k.glass).toBe(2)
    expect(k.table).toBe(2)
    expect(k.waiter).toBe(1)
    expect(k.menu).toBe(0)
    expect(knowSummary(k)).toEqual({ firm: 2, learning: 2, total: 8 })
  })
  it('sem pacote: só o card conta', () => {
    const k = sceneKnow(s, null, key => (key === 'chair' ? 4 : undefined), () => 4)
    expect(knowSummary(k).firm).toBe(1)
  })
})

describe('figura do objeto (Pares)', () => {
  it('recorte quadrado só com o objeto, sem fundo nem código', () => {
    const s = SCENES.find(x => x.id === 'hotel')!
    const svg = objectSvg(s, 'key')
    const vb = svg.match(/viewBox="([^"]+)"/)![1].split(' ').map(Number)
    expect(vb[2]).toBe(vb[3])
    expect(svg).not.toContain(s.bg.length ? '#e9dfd0' : 'x')
    expect(svg).not.toMatch(/<script|on\w+=/)
    expect(objectSvg(s, 'nope')).toBe('')
  })
})
