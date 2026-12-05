import { describe, it, expect } from 'vitest'
import { DE_WORLD, ES_WORLD } from '../../../lib/world/worlds'
import { placeMarks, nearPlace, PLACES } from './places'

describe('lugares da Aventura na praça', () => {
  it('cada lugar alemão existe na cena e abre uma aba', () => {
    const ms = placeMarks(DE_WORLD)
    expect(ms).toHaveLength(PLACES.de.length)
    for (const m of ms) { expect(m.go).toMatch(/^#rpg:/); expect(m.kind).toBe('station') }
  })
  it('outra língua sem lugares não ganha marca', () => {
    expect(placeMarks(ES_WORLD)).toEqual([])
  })
  it('acha a porta ao alcance e ignora as outras marcas', () => {
    const ms = placeMarks(DE_WORLD)
    const b = ms.find(m => m.id === 'place:baeckerei')!
    expect(nearPlace(ms, b.x + 1, b.z)?.id).toBe('place:baeckerei')
    expect(nearPlace(ms, b.x + 9, b.z + 9)).toBeNull()
    expect(nearPlace([{ ...b, id: 'arquivo' }], b.x, b.z)).toBeNull()
  })
})
