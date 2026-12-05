import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { arrive, destinationForExit, homeLocation, isSafePoint, loadLocation, locationKey, locationPoint, saveLocation, type LocationContext, type WorldLocation } from '../location'
import { createNavigation } from '../navigation'
import { placeById } from '../places'
import { regionPlants, worldPlaces } from '../regionCatalog'
import { ARCHIVES, BIBLIOTHEQUE, BOULANGERIE } from '../story/sites'
import { initialRail, railDestination, railRoutes, reduceRail, routeAt, routeIds, sanitizeRail, validateRailRoutes, type RailEvent, type RailRouteId, type RailState } from './rail'
import { ESQUECIDO_ID } from '../../rpg/packs/relogio-esquecido'

const regions = new Map(regionPlants.map(r => [r.id, r])), places = worldPlaces
const ctx: LocationContext = { regions, places, code: 'de', homeId: 'de-altstadt' }
const ida = 'freiburg-saint-claire', volta = 'saint-claire-freiburg'
const platform = (route: RailRouteId, state: RailState = initialRail): WorldLocation => {
  const from = railRoutes[route].from, r = regions.get(from.regionId)
  return { ...homeLocation(ctx), ...locationPoint(r, r.spawns[from.spawn], from.yaw), rail: state }
}
let storage: Map<string, string>
beforeEach(() => {
  storage = new Map()
  vi.stubGlobal('localStorage', { getItem: (k: string) => storage.get(k) ?? null, setItem: (k: string, v: string) => storage.set(k, v) })
})
afterEach(() => vi.unstubAllGlobals())
const reload = (loc: WorldLocation, context = ctx) => { saveLocation(context.code, loc); return loadLocation(context) }
const update = (location: WorldLocation, event: RailEvent) => reload({ ...location, rail: reduceRail(location.rail!, event) })
const depart = (route: RailRouteId, loc = platform(route)) => update(loc, { type: 'board', route, regionId: loc.regionId })
function land(loc: WorldLocation, route: RailRouteId) {
  const d = railDestination(route), r = regions.get(d.id)
  return reload(arrive(loc, r, r.spawns[d.spawn], d.yaw!, ctx))
}

describe('linha Freiburg ↔ Saint-Claire (#381)', () => {
  it('cada par tem plataforma, nome local, rótulo, acesso seguro e anúncio do roteiro', () => {
    const placeIds = new Set(places.map(p => p.id))
    expect(validateRailRoutes(regions, placeIds)).toEqual([])
    const gone = new Map(regions)
    gone.delete(railRoutes[ida].to.regionId)
    expect(validateRailRoutes(gone, placeIds).join()).toContain('plataforma indisponível')
    expect(validateRailRoutes(regions, new Set()).join()).toContain(railRoutes[ida].from.placeId)
    for (const id of routeIds) {
      const { from, to, scene } = railRoutes[id]
      expect(routeAt(from.regionId, from.target)).toBe(id)
      expect(routeAt(BIBLIOTHEQUE)).toBeUndefined()
      expect(routeAt(from.regionId, 'nunca')).toBeUndefined()
      expect(scene.chegadaSpawn).toBe(to.spawn)
      expect(scene.chegada.lingua).toBe(to.lang)
      for (const p of [from, to]) {
        const region = regions.get(p.regionId)!
        expect(placeById(places, p.placeId)).toMatchObject({ lang: p.lang, name: p.sign, labelPt: p.labelPt, entry: { regionId: p.regionId, point: region.spawns[p.spawn] } })
        expect(isSafePoint(region, region.spawns[p.spawn])).toBe(true)
        const target = region.props.find(x => x.id === p.target)!
        expect(target.access).toBeDefined()
        expect(createNavigation(region).path(region.spawns[p.spawn], target.access!, 0)).not.toBeNull()
      }
    }
  }, 30_000)

  it('ida com pista: reload na plataforma, embarque, vagão, anúncio, desembarque e chegada', () => {
    let loc = reload(platform(ida))
    expect(loc.rail!.trip).toBeUndefined()
    loc = update(loc, { type: 'board', route: ida, regionId: loc.regionId, request: { quest: ESQUECIDO_ID, edge: 're-trem-ajuda', tentativas: 2, unidades: ['de.A1.trem'] } })
    expect(loc.rail!.trip).toMatchObject({ route: ida, phase: 'boarding', request: { edge: 're-trem-ajuda', tentativas: 2 } })
    expect(loc.regionId).toBe('de-altstadt')
    loc = update(loc, { type: 'boarded' })
    expect(loc.rail!.trip).toMatchObject({ phase: 'aboard', detail: 'window', announced: false })
    expect(loc.rail!.trip!.request).toBeUndefined()
    loc = update(loc, { type: 'look', detail: 'passenger' })
    expect(reduceRail(loc.rail!, { type: 'cancel' })).toBe(loc.rail)
    expect(loc.rail!.trip!.detail).toBe('passenger')
    // A primeira cena precisa chegar ao anúncio; não pode pular nem desembarcar ainda.
    for (const event of [{ type: 'skip' }, { type: 'disembark' }] as const) {
      expect(reduceRail(loc.rail!, event)).toBe(loc.rail)
    }
    loc = update(loc, { type: 'announce' })
    expect(loc.rail!.trip).toMatchObject({ phase: 'aboard', announced: true, detail: 'passenger' })
    loc = update(loc, { type: 'disembark' })
    expect(loc.rail!.trip!.phase).toBe('arriving')
    // O streaming não abriu o destino: a origem permanece e o retry tem a mesma intenção.
    const rolledBack = reload(arrive(loc, regions.get(loc.regionId)!, loc.point, loc.yaw, ctx))
    expect(rolledBack.rail).toEqual(loc.rail)
    const aborted = reduceRail(rolledBack.rail!, { type: 'cancel' })
    expect(aborted).toEqual({ version: 1, seen: false, trip: undefined })
    expect(reload({ ...rolledBack, rail: aborted }).regionId).toBe('de-altstadt')
    expect(reduceRail(loc.rail!, { type: 'arrived', regionId: loc.regionId })).toBe(loc.rail)
    loc = land(loc, ida)
    expect(loc.rail).toEqual({ version: 1, seen: true })
    expect(loc.regionId).toBe(railRoutes[ida].to.regionId)
    expect(loc.point).toEqual(regions.get(loc.regionId)!.spawns[railRoutes[ida].to.spawn])
    expect(loc.returns[0].regionId).toBe('de-altstadt')
  }, 30_000)

  it('mantém posição exata em todos os interiores franceses; segunda viagem em um toque e desembarque em Haltestelle', () => {
    let loc = depart(ida)
    loc = update(loc, { type: 'boarded' }); loc = update(loc, { type: 'announce' }); loc = update(loc, { type: 'disembark' })
    loc = land(loc, ida)
    const france = regions.get(loc.regionId)!
    for (const id of [ARCHIVES, BIBLIOTHEQUE, BOULANGERIE]) {
      const room = regions.get(id)!
      const entry = france.exits.find(e => e.toRegion === id)!
      loc = reload(arrive(loc, room, { x: .1, z: 1.35 }, entry.arrivalYaw!, ctx))
      expect(loc.regionId).toBe(id)
      expect(loc.point).toEqual({ x: .1, z: 1.35 })
      expect(loc.returns.map(r => r.kind)).toEqual(['visit', 'door'])
      expect(loc.rail!.seen).toBe(true)
      const exit = destinationForExit(room.exits[0])
      loc = reload(arrive(loc, france, france.spawns[exit.spawn], exit.yaw!, ctx))
      expect(loc.point).toEqual(france.spawns[exit.spawn])
    }
    const start = platform(volta, loc.rail)
    loc = depart(volta, { ...loc, point: start.point, yaw: start.yaw })
    loc = update(loc, { type: 'boarded' })
    loc = update(loc, { type: 'skip' })
    expect(loc.rail!.trip).toMatchObject({ phase: 'arriving', announced: false })
    loc = land(loc, volta)
    expect(loc.regionId).toBe(ctx.homeId)
    expect(loc.point).toEqual(regions.get(ctx.homeId)!.spawns.haltestelle)
    expect(loc.returns).toEqual([])
    expect(loc.rail!.seen).toBe(true)
  }, 30_000)

  it('rejeita partidas duplicadas, fora da plataforma, aresta no sentido errado e save inválido', () => {
    const de = railRoutes[ida].from.regionId
    expect(reduceRail(initialRail, { type: 'board', route: volta, regionId: de })).toBe(initialRail)
    expect(reduceRail(initialRail, { type: 'board', route: ida, regionId: de, request: { quest: ESQUECIDO_ID, edge: 're-retour' } })).toBe(initialRail)
    const event = { type: 'board', route: ida, regionId: de } as const
    const state = reduceRail(initialRail, event)
    expect(reduceRail(state, event)).toBe(state)
    expect(reduceRail(state, { type: 'cancel' }).trip).toBeUndefined()
    for (const t of [
      { route: 'removida', phase: 'aboard' },
      { route: volta, phase: 'aboard' }, { route: ida, phase: 'bad' }, { route: ida, phase: 'arriving', announced: false },
      { route: ida, phase: 'boarding', request: { quest: ESQUECIDO_ID, edge: 're-retour' } },
    ]) expect(sanitizeRail({ version: 1, seen: false, trip: t }, de, regions)?.trip).toBeUndefined()
    expect(sanitizeRail({ version: 2 }, de, regions)).toBeUndefined()
  }, 30_000)

  it('a localização e a viagem do caderno ativo nunca substituem o outro caderno', () => {
    const fr: LocationContext = { ...ctx, code: 'fr', homeId: railRoutes[volta].from.regionId }
    const other = { ...homeLocation(fr), rail: { version: 1 as const, seen: true } }
    saveLocation('fr', other)
    const foreign = storage.get(locationKey('fr'))
    storage.set('id:local/l-fr', '{"level":"B1"}')
    storage.set('id:local/l-de', '{"level":"A1"}')
    let loc = depart(ida)
    loc = update(loc, { type: 'boarded' }); loc = update(loc, { type: 'announce' }); loc = update(loc, { type: 'disembark' })
    land(loc, ida)
    expect(storage.get(locationKey('fr'))).toBe(foreign)
    expect(loadLocation(fr)).toEqual(other)
    expect(storage.get('id:local/l-fr')).toBe('{"level":"B1"}')
    expect(storage.get('id:local/l-de')).toBe('{"level":"A1"}')
  }, 30_000)
})
