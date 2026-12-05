import { describe, expect, it } from 'vitest'
import { connectInterior, lotEntry, streetReturn } from './doors'
import { createNavigation, AVATAR_RADIUS } from './navigation'
import { distance, type RegionLot } from './region'
import { connectedCatalog, regionAssets, regionPlants } from './regionCatalog'
import { outsideExits, validateRegions } from './regionValidation'
import { atlasNodes } from './atlas'
import { APOTHEKE_ID, apotheke } from './regions/interiors/apotheke'
import { ALTSTADT, ALTSTADT_FRANCE_EXIT } from './regions/de-altstadt'

const parent = regionPlants.find(r => r.id === 'de-altstadt')
const interior = regionPlants.find(r => r.id === APOTHEKE_ID)
const door = parent.exits.find(e => e.toRegion === interior.id)
const back = interior.exits[0]
const lot = parent.lots.find(l => l.id === door.lotId)
const validate = (plants = regionPlants) => validateRegions(plants, regionAssets, atlasNodes)
const replace = (id: string, patch: object) => regionPlants.map(r => r.id === id ? { ...r, ...patch } : r)

// A validação percorre todas as plantas e recalcula a malha de navegação
// várias vezes por teste. O atlas cresce com os alvos físicos de RPG-18;
// reservar tempo para a suite no CI compartilhado sem relaxar as asserções.
describe('portas e interiores', { timeout: 20_000 }, () => {
  it('liga pela identidade do lote, com par exato e retorno na calçada', () => {
    expect(validate()).toEqual([])
    expect(door).toMatchObject({ kind: 'door', at: lotEntry(lot), pair: back.id, toRegion: interior.id, toSpawn: 'home' })
    expect(back).toMatchObject({ kind: 'door', pair: door.id, toRegion: parent.id, arrivalYaw: lot.bounds.yaw })
    const arrival = parent.spawns[back.toSpawn]
    expect(arrival).toEqual(streetReturn(lot))
    expect(distance(arrival, door.at)).toBeGreaterThan(door.radius + AVATAR_RADIUS)
    expect(outsideExits(parent, arrival)).toBe(true)
    expect(createNavigation(parent).path(parent.spawns.home, arrival, 0)).not.toBeNull()
    expect(createNavigation(interior).path(interior.spawns.home, back.at, 0)).not.toBeNull()
    expect(outsideExits(interior, interior.spawns.home)).toBe(true)
    expect(connectedCatalog().routes.flat()).not.toContain(APOTHEKE_ID)
  })

  it('deriva a frente girada de um lote sem door e acompanha mudanças na fachada', () => {
    const rotated: RegionLot = { ...lot, door: undefined, bounds: { center: { x: 2, z: 3 }, width: 5, depth: 6, yaw: Math.PI / 2 } }
    expect(lotEntry(rotated).x).toBeCloseTo(6.4)
    expect(lotEntry(rotated).z).toBeCloseTo(3)
    expect(streetReturn(rotated).x).toBeCloseTo(7.65)
    expect(streetReturn(rotated).z).toBeCloseTo(3)
    const r = apotheke(rotated)
    const p = connectInterior({ ...ALTSTADT, lots: ALTSTADT.lots.map(l => l.id === rotated.id ? rotated : l),
      exits: [ALTSTADT_FRANCE_EXIT] }, r)
    expect(p.exits.find(e => e.toRegion === r.id).at).toEqual(lotEntry(rotated))
    expect(p.spawns[r.exits[0].toSpawn]).toEqual(streetReturn(rotated))
    expect(r.exits[0].arrivalYaw).toBe(rotated.bounds.yaw)
    expect(() => connectInterior(p, r)).toThrow('já registrada')
  })

  it('rejeita porta sem contraparte, par errado ou interior sem pai', () => {
    expect(validate(replace(parent.id, { exits: parent.exits.filter(e => e.id !== door.id) })).join()).toContain('acesso exclusivo pelo pai')
    expect(validate(replace(interior.id, { exits: [{ ...back, pair: 'outra' }] })).join()).toContain('porta sem par')
    expect(validate(replace(interior.id, { parent: 'fr-saint-claire' })).join()).toContain('acesso exclusivo pelo pai')
  })

  it('rejeita atalho pelo atlas/terceira região e porta que não corresponde ao lote', () => {
    const france = regionPlants.find(r => r.lang === 'fr')
    expect(validate(replace(france.id, { exits: [...france.exits,
      { ...france.exits[0], id: 'atalho', kind: 'portal', toRegion: interior.id, toSpawn: 'home' }],
    })).join()).toContain('interior só é acessível por porta do pai')
    expect(validate(replace(parent.id, { exits: parent.exits.map(e => e.id === door.id ? { ...e, lotId: 'arquivo' } : e) })).join()).toContain('porta não leva a um interior do lote')
    expect(validateRegions(regionPlants, regionAssets, [...atlasNodes, { ...atlasNodes[0], id: interior.id }]).join()).toContain('nó do atlas inválido')
  })

  it('rejeita spawn em obstáculo, em gatilho e longe da porta original', () => {
    const blocked = interior.interior.furniture[0].bounds.center
    expect(validate(replace(interior.id, { spawns: { home: blocked } })).join()).toContain('ponto bloqueado ou inalcançável: home')
    expect(validate(replace(interior.id, { spawns: { home: back.at } })).join()).toContain('chegada em gatilho: home')
    expect(validate(replace(parent.id, { spawns: { ...parent.spawns, [back.toSpawn]: parent.spawns.home } })).join()).toContain('retorno não fica na calçada')
    expect(validate(replace(interior.id, { exits: [{ ...back, arrivalYaw: back.arrivalYaw + Math.PI }] })).join()).toContain('retorno não fica na calçada')
  })
})
