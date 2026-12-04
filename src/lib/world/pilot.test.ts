import { describe, expect, it } from 'vitest'
import { drawResidents, pilotEntry, pilotRequest } from './pilot'

const catalog = {
  bodies: ['base', 'rosto-fino'], hair: ['chanel', 'rabo'], outfits: ['saia', 'calca'], colors: ['#a87b54', '#435670', '#4f725a'],
}

describe('Piloto da Altstadt', () => {
  it('sorteia seis moradores por semente de forma estável, com opções de corpo, cabelo, roupa e cor', () => {
    const residents = drawResidents('altstadt-141', catalog)
    expect(residents).toEqual(drawResidents('altstadt-141', structuredClone(catalog)))
    expect(residents).not.toEqual(drawResidents('outra', catalog))
    expect(residents).toHaveLength(6)
    expect(new Set(residents.map(x => x.body))).toEqual(new Set(catalog.bodies))
    expect(new Set(residents.map(x => x.hair))).toEqual(new Set(catalog.hair))
    expect(new Set(residents.map(x => x.outfit))).toEqual(new Set(catalog.outfits))
    expect(new Set(residents.map(x => x.color)).size).toBeGreaterThan(1)
  })

  it('aceita um catálogo de malha fundida com uma opção por peça', () => {
    expect(drawResidents('fusão', { ...catalog, bodies: ['base'], hair: ['fixo'], outfits: ['fixo'] }))
      .toEqual(Array.from({ length: 6 }, () => expect.objectContaining({ body: 'base', hair: 'fixo', outfit: 'fixo' })))
  })

  it('só abre a comparação alemã por opção explícita e preserva uma semente Unicode', () => {
    expect(pilotRequest('de', '')).toBeNull()
    expect(pilotRequest('fr', '?piloto=X')).toBeNull()
    expect(pilotRequest('de', '?piloto=A')).toBeNull()
    expect(pilotRequest('de', '?piloto=y&semente=pra%C3%A7a')).toEqual({ candidate: 'Y', seed: 'praça' })
  })

  it('aceita apenas o GLB do rótulo selecionado na pasta HD do piloto', () => {
    const sha256 = 'a'.repeat(64)
    const file = `hd/piloto-141/x/${sha256}.glb`
    const manifest = { version: 1, candidates: { X: { ...catalog, sha256, file } } }
    expect(pilotEntry(manifest, 'X')).toEqual({ ...catalog, file })
    expect(pilotEntry(manifest, 'Y')).toBeNull()
    manifest.candidates.X.file = `hd/piloto-141/z/${sha256}.glb`
    expect(pilotEntry(manifest, 'X')).toBeNull()
  })
})
