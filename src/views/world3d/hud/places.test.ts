import { describe, it, expect } from 'vitest'
import { DE_WORLD, ES_WORLD } from '../../../lib/world/worlds'
import { placeMarks, nearPlace, PLACES, portasComEncontro, destinoRpg } from './places'

describe('lugares da Aventura na praça', () => {
  it('cada lugar alemão existe na cena (com o pacote HD) e abre uma aba', () => {
    const hd = new Set((DE_WORLD.decor || []).map(d => d.id))
    const ms = placeMarks(DE_WORLD, hd)
    expect(ms).toHaveLength(PLACES.de.length)
    for (const m of ms) { expect(m.go).toMatch(/^#rpg:/); expect(m.kind).toBe('station') }
  })
  it('sem o pacote HD (Artifact), as casas de fundo ficam de fora', () => {
    const ids = placeMarks(DE_WORLD).map(m => m.id)
    expect(ids).toContain('place:baeckerei')
    expect(ids).not.toContain('place:antiquariat')
    expect(ids).not.toContain('place:weinstube')
  })
  it('outra língua sem lugares não ganha marca', () => {
    expect(placeMarks(ES_WORLD)).toEqual([])
  })
  it('redireciona a entrada real do arquivo sem criar outra marca nem alterar o destino normal', () => {
    const m = { kind: 'station' as const, id: 'arquivo', x: 1, z: 2, name: 'Stadtarchiv', label: 'Cards', h: 3, state: 'idle' as const, go: '#cards' }
    const e = { id: 'dir-exemplo-2026-12-05-0', npc: 'dr-lenz', lugar: 'archiv', titulo: 'Mostra de papel', sinal: 'tem uma pista', combinado: false }
    expect(portasComEncontro(DE_WORLD,[m],[])).toEqual([m])
    const marcas = portasComEncontro(DE_WORLD,[m],[e])
    expect(marcas).toHaveLength(1)
    expect(marcas[0]).toMatchObject({ id: m.id, x: m.x, z: m.z, go: '#rpg:aventuras:' + e.id, label: 'Há uma conversa aqui: Mostra de papel' })
    expect(destinoRpg(marcas[0].go!)).toEqual({ aba: 'aventuras', aventura: e.id })
    expect(destinoRpg('#rpg:oficio')).toEqual({ aba: 'oficio' })
    expect(destinoRpg('#cards')).toBeNull()
    expect(m.go).toBe('#cards')
    expect(portasComEncontro(ES_WORLD,[m],[e])).toEqual([m])
  })
  it('acha a porta ao alcance e ignora as outras marcas', () => {
    const ms = placeMarks(DE_WORLD)
    const b = ms.find(m => m.id === 'place:baeckerei')!
    expect(nearPlace(ms, b.x + 1, b.z)?.id).toBe('place:baeckerei')
    expect(nearPlace(ms, b.x + 9, b.z + 9)).toBeNull()
    expect(nearPlace([{ ...b, id: 'arquivo' }], b.x, b.z)).toBeNull()
  })
})
