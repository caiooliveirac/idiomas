import { describe, expect, it } from 'vitest'
import { ALTSTADT, ALTSTADT_ASSETS, ALTSTADT_FRANCE_EXIT, LANDSTRASSE } from './regions/de-altstadt'
import { LEGACY_ASSETS, adaptLegacyRegion } from './regionLegacy'
import { registerRegions, validateRegions } from './regionValidation'
import { heightAt, type RegionDef } from './region'
import { DE_WORLD, ES_WORLD, RPG_RESIDENTS, doorOf } from './worlds'

describe('plantas do mundo conectado', () => {
  it('registra Altstadt e estrada com dados serializáveis', () => {
    const regions = [ALTSTADT, LANDSTRASSE]
    expect(validateRegions(regions, ALTSTADT_ASSETS)).toEqual([])
    expect(registerRegions(regions, ALTSTADT_ASSETS).get('de-altstadt')).toBe(ALTSTADT)
    expect(JSON.parse(JSON.stringify(ALTSTADT)).lots).toHaveLength(DE_WORLD.buildings.length)
  })

  it('preserva placas, portas e missões alemãs na região pintada', () => {
    expect(ALTSTADT.lots.map(lot => [lot.id, lot.station, lot.sign, lot.door]))
      .toEqual(DE_WORLD.buildings.map(b => [b.id, b.station, b.sign?.text, doorOf(b)]))
    expect(ALTSTADT.residents.filter(resident => resident.missionId)
      .map(resident => [resident.name, resident.missionId, resident.greeting]))
      .toEqual(DE_WORLD.missionNpcs.filter(npc => !RPG_RESIDENTS.has(npc.mission)).map(npc => [npc.name, npc.mission, npc.line]))
    expect(ALTSTADT_FRANCE_EXIT.at).toEqual(ALTSTADT.exits[0].at)
    expect(ALTSTADT_FRANCE_EXIT.toRegion).toBe('fr-saint-claire')
    expect(ALTSTADT.terrain.paths[0].points).toContainEqual(ALTSTADT_FRANCE_EXIT.at)
  })

  it.each([DE_WORLD, ES_WORLD])('preserva a planta, placas e acessos da vista leve: $title', world => {
    const region = adaptLegacyRegion(world, { id: world.code, culture: 'Planta de referência', exits: [] })
    expect(validateRegions([region], ALTSTADT_ASSETS)).toEqual([])
    expect(region.spawns.home).toEqual(world.spawn)
    expect(region.size).toEqual({ width: world.W, depth: world.D })
    expect(region.lots.map(lot => [lot.id, lot.station, lot.sign, lot.door]))
      .toEqual(world.buildings.map(b => [b.id, b.station, b.sign?.text, doorOf(b)]))
    expect(region.props.map(prop => [prop.at, prop.station, prop.sign]))
      .toEqual(world.props.map(p => [{ x: p.x, z: p.z }, p.station, p.text?.[0]]))
    expect(region.residents.filter(r => r.missionId).map(r => r.greeting)).toEqual(world.missionNpcs.filter(m => !RPG_RESIDENTS.has(m.mission)).map(m => m.line))
  })

  it('rejeita idioma desconhecido, lote sobreposto, referência de estudo e dependência inválidos', () => {
    const bad = structuredClone(ALTSTADT)
    bad.lang = 'xx'
    bad.lots[1].bounds = bad.lots[0].bounds
    bad.lots[1].station = 'nunca'
    bad.assets.light = bad.assets.light.filter(x => x !== 'worker')
    bad.residents[0].missionId = 'nunca'
    const errors = validateRegions([bad, LANDSTRASSE], ALTSTADT_ASSETS).join('\n')
    for (const term of ['identidade', 'sobrepostos', 'estação', 'missão', 'dependência']) expect(errors).toContain(term)
  })

  it('rejeita destino inexistente, planejado ou sem volta, e chegada em gatilho', () => {
    expect(validateRegions([ALTSTADT], ALTSTADT_ASSETS).join()).toContain('destino indisponível')
    expect(validateRegions([ALTSTADT, { ...LANDSTRASSE, exits: [] }], ALTSTADT_ASSETS).join()).toContain('sem rota de volta')
    const planned = { id: LANDSTRASSE.id, name: LANDSTRASSE.name, lang: 'de', place: 'Alemanha',
      description: 'Trecho de estrada', map: { u: 0.5, v: 0.5 }, status: 'planned' as const }
    expect(validateRegions([ALTSTADT, LANDSTRASSE], ALTSTADT_ASSETS, [planned]).join()).toContain('destino indisponível')
    const badArrival = { ...LANDSTRASSE, spawns: { home: LANDSTRASSE.exits[0].at } }
    expect(validateRegions([ALTSTADT, badArrival], ALTSTADT_ASSETS).join()).toContain('chegada em gatilho')
  })

  it('verifica folga e conectividade de portas, moradores e chegadas', () => {
    const split: RegionDef = {
      ...LANDSTRASSE,
      terrain: { ...LANDSTRASSE.terrain, obstacles: [{ shape: 'box', bounds: { center: { x: 0, z: 0 }, width: 1, depth: 18, yaw: 0 } }] },
      spawns: { ...LANDSTRASSE.spawns, esquerda: { x: -6, z: 0 }, parede: { x: 0.7, z: 0 } },
    }
    expect(validateRegions([ALTSTADT, split], LEGACY_ASSETS).join()).toMatch(/inalcançável: esquerda.*inalcançável: parede/)
  })

  it('interpola terreno em metros', () => {
    const region = { ...LANDSTRASSE, terrain: { ...LANDSTRASSE.terrain, heights: { columns: 2, rows: 2, meters: [0, 2, 4, 6] } } }
    expect(heightAt(region, { x: 0, z: 0 })).toBe(3)
    expect(heightAt(region, { x: 15, z: -9 })).toBe(2)
    expect(heightAt(LANDSTRASSE, { x: 0, z: 0 })).toBe(0)
  })
})
