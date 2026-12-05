import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { arrive, destinationForExit, homeLocation, loadLocation, locationKey, locationPoint, notebookDestination, sanitizeLocation, saveLocation, type LocationContext } from './location'
import { regionPlants, worldPlaces } from './regionCatalog'
import { APOTHEKE_ID } from './regions/interiors/apotheke'
import { streetReturn } from './doors'

const regions = new Map(regionPlants.map(r => [r.id, r]))
const street = regions.get('de-altstadt'), room = regions.get(APOTHEKE_ID), france = regions.get('fr-saint-claire')
const contexts = {
  de: { code: 'de', homeId: street.id, places: worldPlaces, regions },
  fr: { code: 'fr', homeId: france.id, places: worldPlaces, regions },
} satisfies Record<string, LocationContext>
const enter = street.exits.find(e => e.toRegion === room.id), exit = room.exits[0]
const localPoint = { x: 1.65, z: 0.55 }
let storage: Map<string, string>

beforeEach(() => {
  storage = new Map()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => storage.get(k) ?? null,
    setItem: (k: string, v: string) => storage.set(k, v),
  })
})
afterEach(() => vi.unstubAllGlobals())

describe('local persistente do caderno', () => {
  it('salva e recarrega a rua e a sala, com versão e pilha de retorno', () => {
    const ctx = contexts.de
    expect(loadLocation(ctx)).toEqual(homeLocation(ctx))
    const original = { ...homeLocation(ctx), ...locationPoint(street, street.spawns[exit.toSpawn], 0.34) }
    saveLocation('de', original)
    expect(loadLocation(ctx)).toEqual(original)
    const inside = arrive(original, room, localPoint, enter.arrivalYaw, ctx)
    saveLocation('de', inside)
    const restored = loadLocation(ctx)
    expect(restored).toEqual(inside)
    expect(restored.returns).toEqual([{ kind: 'door', ...locationPoint(street, street.spawns[exit.toSpawn], exit.arrivalYaw) }])
    const destination = destinationForExit(exit)
    expect(destination).toEqual({ id: street.id, spawn: exit.toSpawn, yaw: exit.arrivalYaw })
    const returned = arrive(restored, street, street.spawns[destination.spawn], destination.yaw, ctx)
    expect(returned.returns).toEqual([])
    expect(returned.point).toEqual(streetReturn(street.lots.find(l => l.id === 'apotheke')))
    expect(Math.sin((returned.yaw - exit.arrivalYaw) / 2)).toBeCloseTo(0)
  })

  it('isola cadernos; preserva visita após reload e volta ao ponto de origem', () => {
    const ctx = contexts.de
    const original = { ...homeLocation(ctx), ...locationPoint(street, street.spawns[exit.toSpawn], 0.34) }
    const visit = arrive(original, france, france.spawns.home, 2.1, ctx)
    saveLocation('de', visit)
    expect([...storage.keys()]).toEqual([locationKey('de')])
    expect(loadLocation(contexts.fr)).toEqual(homeLocation(contexts.fr))
    const restored = loadLocation(ctx)
    expect(restored).toEqual(visit)
    expect(restored.returns).toEqual([{ kind: 'visit', ...locationPoint(street, original.point, original.yaw) }])
    expect(notebookDestination(restored, ctx)).toEqual({ id: original.regionId, spawn: 'home', position: original.point, yaw: original.yaw })
    expect(arrive(restored, street, original.point, original.yaw, ctx).returns).toEqual([])
  })

  it('visita a um interior empilha retorno à rua sobre retorno ao caderno, sem escrever no visitado', () => {
    const ctx = contexts.fr, original = homeLocation(ctx)
    const visit = arrive(original, street, street.spawns.home, 0, ctx)
    const inside = arrive(visit, room, localPoint, 0, ctx)
    expect(inside.returns.map(r => r.kind)).toEqual(['visit', 'door'])
    saveLocation('fr', inside)
    expect(storage.has(locationKey('de'))).toBe(false)
    const restored = loadLocation(ctx)
    expect(restored).toEqual(inside)
    const outside = arrive(restored, street, street.spawns[exit.toSpawn], exit.arrivalYaw, ctx)
    expect(outside.returns.map(r => r.kind)).toEqual(['visit'])
    expect(notebookDestination(outside, ctx).position).toEqual(original.point)
  })

  it('retorna a home se o id foi removido, a região sumiu, o ponto bloqueou ou a versão é inválida', () => {
    const ctx = contexts.de, home = homeLocation(ctx), inside = arrive(home, room, localPoint, 0, ctx)
    const cases: unknown[] = [
      null, false, [], 'bad', { ...inside, version: 2 }, { ...inside, regionId: 'ausente' }, { ...inside, placeId: 'removido' },
      { ...inside, placeId: street.id }, { ...inside, point: room.interior.furniture[0].bounds.center },
      { ...inside, point: exit.at }, { ...inside, point: { x: NaN, z: 0 } },
      { ...inside, point: { x: 1000, z: 0 } }, { ...inside, point: { x: '1', z: 0 } },
    ]
    for (const raw of cases) expect(sanitizeLocation(raw, ctx)).toEqual(home)
    expect(sanitizeLocation(inside, { ...ctx, places: worldPlaces.filter(p => p.id !== room.id) })).toEqual(home)
    storage.set(locationKey('de'), 'json quebrado')
    expect(loadLocation(ctx)).toEqual(home)
  })

  it('reconstrói a porta atual e descarta retornos antigos/corrompidos sem prender o jogador', () => {
    const ctx = contexts.de, inside = arrive(homeLocation(ctx), room, localPoint, 0, ctx)
    const malformed = { ...inside, yaw: 'bad', returns: [{ kind: 'visit', ...inside }, { ...inside.returns[0], point: { x: 999, z: 999 } }] }
    const clean = sanitizeLocation(malformed, ctx)
    expect(clean.yaw).toBe(Math.PI)
    expect(clean.returns).toEqual(inside.returns)
    const changed = { ...street, spawns: { ...street.spawns, [exit.toSpawn]: street.spawns.home } }
    const shifted = sanitizeLocation(inside, { ...ctx, regions: new Map(regions).set(street.id, changed) })
    expect(shifted.returns[0].point).toEqual(changed.spawns[exit.toSpawn])
    const blockedExit = { ...street, spawns: { ...street.spawns, [exit.toSpawn]: street.lots.find(l => l.id === 'apotheke').bounds.center } }
    expect(sanitizeLocation(inside, { ...ctx, regions: new Map(regions).set(street.id, blockedExit) })).toEqual(homeLocation(ctx))
  })

  it('continua jogável quando o armazenamento está bloqueado', () => {
    vi.stubGlobal('localStorage', { getItem: () => { throw Error('bloqueado') }, setItem: () => { throw Error('bloqueado') } })
    expect(loadLocation(contexts.de)).toEqual(homeLocation(contexts.de))
    expect(() => saveLocation('de', homeLocation(contexts.de))).not.toThrow()
  })
})
