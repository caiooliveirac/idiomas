import { describe, expect, it } from 'vitest'
import { stations } from '../game/city'
import { atlasNodes, reachableOnAtlas, validateAtlas } from './atlas'
import { createNavigation } from './navigation'
import { connectedCatalog, notebookRegion, regionPlants } from './regionCatalog'
import { outsideExits } from './regionValidation'

describe('fatia franco-alemã do W22', () => {
  it('registra as plantas e oferece todas as estações do caderno francês', () => {
    const { regions } = connectedCatalog()
    const france = notebookRegion('fr')!
    expect(regions.get('fr-saint-claire')).toBe(france)
    const serialized = JSON.parse(JSON.stringify(france))
    expect(serialized).toMatchObject({ name: france.name, lots: expect.any(Array), residents: expect.any(Array) })
    const expected = stations({ due: 0, newCards: 0, beast: null, quests: null, combos: [], leech: null }).map(s => s.id)
    const onMap = [...france.lots, ...france.props].flatMap(lot => lot.station ? [lot.station] : [])
    expect(onMap.sort()).toEqual(expected.sort())
    expect(notebookRegion('es')).toBeUndefined()
  })

  it('cruza pelos dois portais, com chegadas fora dos gatilhos e acessíveis a partir da praça', () => {
    const { regions } = connectedCatalog()
    for (const region of [...regions.values()].filter(r => r.kind !== 'interior')) {
      const roads = region.exits.filter(e => e.kind !== 'door')
      expect(roads).toHaveLength(1)
      const [exit] = roads
      expect(region.terrain.paths.some(path => path.points.includes(exit.at))).toBe(true)
      const dest = regions.get(exit.toRegion)!
      const arrival = dest.spawns[exit.toSpawn]
      expect(outsideExits(dest, arrival)).toBe(true)
      expect(createNavigation(dest).path(arrival, dest.spawns.home, 0)).not.toBeNull()
      expect(dest.exits.some(e => e.kind !== 'door' && e.toRegion === region.id)).toBe(true)
    }
  })

  it('permite viagem bidirecional e marca os nós futuros sem atravessá-los', () => {
    const { routes } = connectedCatalog()
    expect(reachableOnAtlas('de-altstadt', atlasNodes, routes)).toEqual(new Set(['fr-saint-claire']))
    expect(reachableOnAtlas('fr-saint-claire', atlasNodes, routes)).toEqual(new Set(['de-altstadt']))
    expect(reachableOnAtlas('es-plaza-mayor', atlasNodes, routes)).toEqual(new Set())
    expect(reachableOnAtlas('de-altstadt', atlasNodes, [['de-altstadt', 'es-plaza-mayor'], ['es-plaza-mayor', 'fr-saint-claire']])).toEqual(new Set())
  })

  it('rejeita laços, duplicatas em ordem inversa, pontas desconhecidas e região ativa sem nó', () => {
    const nodes = atlasNodes.filter(node => node.id !== 'fr-saint-claire')
    expect(validateAtlas(nodes, [['de-altstadt', 'de-altstadt'], ['ja-machiya', 'es-plaza-mayor'],
      ['es-plaza-mayor', 'ja-machiya'], ['de-altstadt', 'inexistente']], regionPlants.filter(r => r.kind !== 'interior'))).toEqual([
      'fr-saint-claire: região sem nó disponível no atlas',
      'Ligação inválida no atlas: de-altstadt ↔ de-altstadt',
      'Ligação inválida no atlas: es-plaza-mayor ↔ ja-machiya',
      'Ligação inválida no atlas: de-altstadt ↔ inexistente',
    ])
  })
})
