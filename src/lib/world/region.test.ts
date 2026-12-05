import { describe, expect, it } from 'vitest'
import { ALTSTADT, ALTSTADT_ASSETS, ALTSTADT_FRANCE_EXIT, LANDSTRASSE } from './regions/de-altstadt'
import { LEGACY_ASSETS, adaptLegacyRegion } from './regionLegacy'
import { registerRegions, validateRegions } from './regionValidation'
import { distance, heightAt, localPoint, type RegionDef } from './region'
import { createNavigation } from './navigation'
import { atlasNodes } from './atlas'
import { DE_WORLD, ES_WORLD, RPG_RESIDENTS, doorOf } from './worlds'

describe('plantas do mundo conectado', () => {
  it('registra Altstadt e estrada com dados serializáveis', () => {
    const regions = [ALTSTADT, LANDSTRASSE]
    expect(validateRegions(regions, ALTSTADT_ASSETS)).toEqual([])
    expect(registerRegions(regions, ALTSTADT_ASSETS).get('de-altstadt')).toBe(ALTSTADT)
    expect(JSON.parse(JSON.stringify(ALTSTADT)).lots).toHaveLength(DE_WORLD.buildings.length + 3)
  })

  it('preserva IDs, placas, estações e missões alemãs na Münsterplatz', () => {
    for (const old of DE_WORLD.buildings) {
      expect(ALTSTADT.lots.find(lot => lot.id === old.id))
        .toMatchObject({ id: old.id, station: old.station, sign: old.sign?.text, door: expect.any(Object) })
    }
    expect([...ALTSTADT.lots, ...ALTSTADT.props].flatMap(p => p.station ? [p.station] : []).sort())
      .toEqual(['arquivo', 'biblioteca', 'radio', 'ginasio', 'praca', 'arena'].sort())
    expect(ALTSTADT.size).toEqual({ width: 76, depth: 62 })
    expect(ALTSTADT.name).toBe('Freiburg · Münsterplatz')
    expect(atlasNodes.find(n => n.id === ALTSTADT.id)?.name).toBe(ALTSTADT.name)
    expect(ALTSTADT.budget.artifactAddedBytes).toBe(0)
    expect(ALTSTADT.spawns.estrada).toEqual({ x: -20.5, z: 2.8 })
    expect(ALTSTADT.residents.filter(resident => resident.missionId)
      .map(resident => [resident.name, resident.missionId, resident.greeting]))
      .toEqual(DE_WORLD.missionNpcs.filter(npc => !RPG_RESIDENTS.has(npc.mission)).map(npc => [npc.name, npc.mission, npc.line]))
    expect(ALTSTADT_FRANCE_EXIT.at).toEqual(ALTSTADT.exits[0].at)
    expect(ALTSTADT_FRANCE_EXIT.toRegion).toBe('fr-saint-claire')
    expect(ALTSTADT.terrain.paths[0].points).toContainEqual(ALTSTADT_FRANCE_EXIT.at)
  })

  it('mantém o contrato de lotes, mercado, Bächle e Haltestelle com acesso navegável', () => {
    const nav = createNavigation(ALTSTADT), home = ALTSTADT.spawns.home
    for (const id of ['muenster', 'kaufhaus', 'gasthaus', 'apotheke', 'baeckerei']) {
      expect(ALTSTADT.lots.find(l => l.id === id)).toMatchObject({ sign: expect.any(String), door: expect.any(Object) })
    }
    for (const id of ['markt-yilmaz', 'markt-meier', 'baechle', 'haltestelle']) {
      expect(ALTSTADT.props.some(p => p.id === id)).toBe(true)
    }
    expect(ALTSTADT.props.some(p => p.appearance.light === 'prop/ubahn')).toBe(false)
    expect(ALTSTADT.props.find(p => p.id === 'haltestelle')).toMatchObject({ sign: 'Bertoldsbrunnen', access: expect.any(Object) })
    expect(ALTSTADT.props.filter(p => p.id.startsWith('markt-')).length).toBeGreaterThanOrEqual(8)
    const yilmaz = ALTSTADT.residents.find(r => r.missionId === 'mercado')!
    const stall = ALTSTADT.props.find(p => p.id === 'markt-yilmaz')!
    expect(distance(yilmaz.at, stall.access!)).toBeGreaterThan(.7)
    for (const lot of ALTSTADT.lots) {
      expect(lot.sign).toBeTruthy()
      expect(lot.door).toBeDefined()
      const local = localPoint(lot.bounds, lot.door!)
      expect(local.z).toBeGreaterThan(lot.bounds.depth / 2)
      expect(nav.path(home, lot.door!, 0), lot.id).not.toBeNull()
      expect(nav.walkable(lot.bounds.center), lot.id).toBe(false)
      expect(nav.clear(lot.door!, lot.bounds.center), lot.id).toBe(false)
      const moved = nav.move(lot.door!, { x: lot.bounds.center.x-lot.door!.x, z: lot.bounds.center.z-lot.door!.z })
      expect(nav.walkable(moved), lot.id).toBe(true)
      expect(localPoint(lot.bounds,moved).z, lot.id).toBeGreaterThan(lot.bounds.depth/2)
    }
    for (const prop of ALTSTADT.props) {
      if (prop.access) expect(nav.path(home, prop.access, 0), prop.id).not.toBeNull()
      if (prop.obstacle) expect(nav.walkable(prop.at), prop.id).toBe(false)
    }
    const arena = ALTSTADT.props.find(p => p.id === 'arena')!
    expect(nav.clear(arena.access!, arena.at)).toBe(true)
    const canal = ALTSTADT.props.find(p => p.id === 'baechle')!
    expect(nav.clear({ x: canal.at.x, z: canal.at.z - .75 }, { x: canal.at.x, z: canal.at.z + .75 })).toBe(true)
    // Corredor entre os toldos, não só contorno externo da feira.
    expect(nav.clear({ x: -10, z: -10 }, { x: -10, z: -5.5 })).toBe(true)
    expect(nav.path(ALTSTADT.spawns.estrada, home, 0)).not.toBeNull()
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
