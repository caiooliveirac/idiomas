// W22 · O checkpoint de exploração pertence ao caderno ATIVO, não ao idioma da cena.
// Assim como world-view, é local ao navegador (não é evidência, XP nem documento sincronizado).
import { createNavigation } from './navigation'
import { placeById, type Places } from './places'
import type { Point, RegionDef, RegionExit } from './region'
import { reduceRail, sanitizeRail, type RailState } from './travel/rail'
import { outsideExits } from './regionValidation'

export const LOCATION_VERSION = 1
export const locationKey = (code: string) => `l-${code}/game/world-location`

export interface LocationPoint {
  /** O lugar espacial carregado: bairro no exterior, interior dentro de um estabelecimento. */
  placeId: string
  regionId: string
  point: Point
  yaw: number
}
export interface ReturnPoint extends LocationPoint { kind: 'visit' | 'door' }
export interface WorldLocation extends LocationPoint {
  version: typeof LOCATION_VERSION
  returns: ReturnPoint[]
  rail?: RailState
}
export interface LocationContext {
  regions: ReadonlyMap<string, RegionDef>
  places: Places
  homeId: string
  code: string
}
export type Destination = { id: string; spawn: string; position?: Point; yaw?: number }

const record = (raw: unknown): raw is Record<string, unknown> => !!raw && typeof raw === 'object' && !Array.isArray(raw)
const heading = (yaw: unknown) => typeof yaw === 'number' && Number.isFinite(yaw) ? Math.atan2(Math.sin(yaw), Math.cos(yaw)) : Math.PI

export function isSafePoint(region: RegionDef, point: Point) {
  if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.z) || !outsideExits(region, point)) return false
  const nav = createNavigation(region)
  return nav.walkable(point) && !!nav.path(region.spawns.home, point, 0)
}

export function locationPoint(region: RegionDef, point: Point, yaw = Math.PI): LocationPoint {
  return { placeId: region.id, regionId: region.id, point: { x: point.x, z: point.z }, yaw: heading(yaw) }
}
export function homeLocation(ctx: LocationContext): WorldLocation {
  const region = ctx.regions.get(ctx.homeId)
  return { version: LOCATION_VERSION, ...locationPoint(region, region.spawns.home), returns: [] }
}

function cleanPoint(raw: unknown, ctx: LocationContext): LocationPoint | null {
  if (!record(raw) || typeof raw.regionId !== 'string' || typeof raw.placeId !== 'string' || !record(raw.point)) return null
  const region = ctx.regions.get(raw.regionId), place = placeById(ctx.places, raw.placeId)
  if (!region || !place || place.id !== region.id || place.entry.regionId !== region.id) return null
  const { x, z } = raw.point
  if (typeof x !== 'number' || typeof z !== 'number' || !isSafePoint(region, { x, z })) return null
  return locationPoint(region, { x, z }, heading(raw.yaw))
}

export const destinationForExit = (exit: RegionExit): Destination => ({ id: exit.toRegion, spawn: exit.toSpawn, yaw: exit.arrivalYaw })

/** A pilha tem no máximo um retorno de visita e um de porta. A porta usa sempre a
 * geometria ATUAL do lote (pode ter mudado desde o save), nunca coordenadas antigas. */
function doorReturn(region: RegionDef, regions: ReadonlyMap<string, RegionDef>): ReturnPoint | null {
  if (region.kind !== 'interior') return null
  const exit = region.exits.find(e => e.kind === 'door' && e.toRegion === region.parent)
  const parent = exit && regions.get(exit.toRegion)
  if (!parent || !parent.spawns[exit.toSpawn]) return null
  return { kind: 'door', ...locationPoint(parent, parent.spawns[exit.toSpawn], exit.arrivalYaw) }
}

export function sanitizeLocation(raw: unknown, ctx: LocationContext): WorldLocation {
  if (!record(raw) || raw.version !== LOCATION_VERSION) return homeLocation(ctx)
  const current = cleanPoint(raw, ctx)
  if (!current) return homeLocation(ctx)
  const region = ctx.regions.get(current.regionId)
  const returns: ReturnPoint[] = []
  if (region.lang !== ctx.code && Array.isArray(raw.returns)) {
    // Limita dados lidos mesmo se o documento for grande ou corrompido.
    const saved = raw.returns.slice(0, 2).find(r => record(r) && r.kind === 'visit')
    const visit = cleanPoint(saved, ctx)
    if (visit && ctx.regions.get(visit.regionId)?.lang === ctx.code && ctx.regions.get(visit.regionId)?.kind !== 'interior') {
      returns.push({ ...visit, kind: 'visit' })
    }
  }
  const door = doorReturn(region, ctx.regions)
  if (region.kind === 'interior' && (!door || !isSafePoint(ctx.regions.get(door.regionId), door.point))) return homeLocation(ctx)
  if (door) returns.push(door)
  const rail = sanitizeRail(raw.rail, current.regionId, ctx.regions)
  return { version: LOCATION_VERSION, ...current, returns, ...(rail ? { rail } : {}) }
}

/** Chamada somente após a montagem confirmar o destino; falhas não empilham nem perdem a origem.
 *  O snapshot anterior já contém a última posição segura, antes do gatilho da estrada. */
export function arrive(previous: WorldLocation, region: RegionDef, at: Point, yaw: number, ctx: LocationContext): WorldLocation {
  const origin = ctx.regions.get(previous.regionId)
  const returns: ReturnPoint[] = []
  if (region.lang !== ctx.code) {
    const visit = previous.returns.find(r => r.kind === 'visit')
    if (origin.lang === ctx.code && origin.kind !== 'interior') {
      const { placeId, regionId, point, yaw: facing } = previous
      returns.push({ kind: 'visit', placeId, regionId, point, yaw: facing })
    } else if (visit) returns.push(visit)
  }
  const door = doorReturn(region, ctx.regions)
  if (door) returns.push(door)
  // Ao confirmar o mount do destino ferroviário, grava local E fim da
  // viagem no mesmo documento. Um rollback continua com a viagem pendente.
  const rail = previous.rail && reduceRail(previous.rail, { type: 'arrived', regionId: region.id })
  return { version: LOCATION_VERSION, ...locationPoint(region, at, yaw), returns, ...(rail ? { rail } : {}) }
}

export function notebookDestination(location: WorldLocation, ctx: LocationContext): Destination {
  const visit = location.returns.find(r => r.kind === 'visit')
  return visit ? { id: visit.regionId, spawn: 'home', position: visit.point, yaw: visit.yaw } : { id: ctx.homeId, spawn: 'home' }
}

export function loadLocation(ctx: LocationContext): WorldLocation {
  try { return sanitizeLocation(JSON.parse(localStorage.getItem(locationKey(ctx.code)) || 'null'), ctx) }
  catch { return homeLocation(ctx) }
}
export function saveLocation(code: string, location: WorldLocation) {
  try { localStorage.setItem(locationKey(code), JSON.stringify(location)) } catch { /* Exploração segue disponível sem storage. */ }
}
