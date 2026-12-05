// Linha ferroviária ficcional de #317. Dados puros: nenhum timer, storage ou
// acesso ao caderno. Os anúncios e as arestas vêm do roteiro, não de uma
// segunda implementação da quest.
import type { Destination } from '../location'
import type { RegionDef } from '../region'
import { ESQUECIDO_ID } from '../../rpg/packs/relogio-esquecido'
import { RELOGIO_ESQUECIDO_PALCO as PLAN } from '../story/relogio-esquecido'

export interface Platform {
  regionId: string
  placeId: string
  spawn: string
  target: string
  sign: string
  labelPt: string
  lang: 'de' | 'fr'
  yaw: number
}

export const platforms = {
  freiburg: {
    regionId: 'de-altstadt', placeId: 'de-altstadt/stop/haltestelle', spawn: 'haltestelle',
    target: 'painel-partidas', sign: 'Haltestelle · Freiburg', labelPt: 'Parada de Freiburg', lang: 'de', yaw: Math.PI,
  },
  saintClaire: {
    regionId: 'fr-saint-claire', placeId: 'fr-saint-claire/stop/gare-saint-claire', spawn: 'gare-saint-claire',
    target: 'alto-falante-volta', sign: 'Gare de Saint-Claire', labelPt: 'Estação de Saint-Claire', lang: 'fr', yaw: Math.PI,
  },
} as const satisfies Record<string, Platform>

export const railRoutes = {
  'freiburg-saint-claire': { from: platforms.freiburg, to: platforms.saintClaire, scene: PLAN.viagens[0], before: 'trem', after: 'archives' },
  'saint-claire-freiburg': { from: platforms.saintClaire, to: platforms.freiburg, scene: PLAN.viagens[1], before: 'retour', after: 'reencontro' },
} as const
export type RailRouteId = keyof typeof railRoutes
export const routeIds = Object.keys(railRoutes) as RailRouteId[]
export const routeAt = (regionId: string, target?: string) =>
  routeIds.find(id => railRoutes[id].from.regionId === regionId && (target === undefined || railRoutes[id].from.target === target))
export const railDestination = (id: RailRouteId): Destination => {
  const { to } = railRoutes[id]
  return { id: to.regionId, spawn: to.spawn, yaw: to.yaw }
}


export function validateRailRoutes(regions: ReadonlyMap<string, RegionDef>, placeIds: ReadonlySet<string>): string[] {
  const errors: string[] = []
  for (const id of routeIds) {
    const { from, to, scene } = railRoutes[id]
    for (const p of [from, to]) {
      const r = regions.get(p.regionId)
      // registerRegions/validatePlaces já validam colisão e caminho desses
      // spawns e acessos; aqui verificamos a ligação por identidade.
      if (!r || r.kind === 'interior' || r.lang !== p.lang || !r.spawns[p.spawn] ||
          !r.props.some(prop => prop.id === p.target && prop.access) || !placeIds.has(p.placeId)) {
        errors.push(`${id}: plataforma indisponível: ${p.placeId}`)
      }
    }
    if (scene.chegadaSpawn !== to.spawn || PLAN.locais[scene.de].regiao !== from.regionId ||
        PLAN.locais[scene.para].regiao !== to.regionId || scene.chegada.lingua !== to.lang) errors.push(`${id}: roteiro de viagem incompatível`)
  }
  return errors
}

// O pedido de aresta é gravado ANTES de chamar a ponte assíncrona. Em
// reload, a ponte confere se já chegou ao nó seguinte ou se deve aplicar
// a mesma aresta. Nunca guardar Run/inventário no checkpoint da viagem.
export interface RailRequest {
  quest: typeof ESQUECIDO_ID
  edge: string
  tentativas?: number
  unidades?: string[]
}
export type RailDetail = 'window' | 'passenger'
export interface RailTrip {
  route: RailRouteId
  phase: 'boarding' | 'aboard' | 'arriving'
  request?: RailRequest
  announced: boolean
  detail: RailDetail
}
export interface RailState {
  version: 1
  /** Basta concluir uma viagem para poder abreviar a seguinte, em qualquer sentido. */
  seen: boolean
  trip?: RailTrip
}

export const initialRail: RailState = { version: 1, seen: false }

export type RailEvent =
  | { type: 'board'; route: RailRouteId; request?: RailRequest; regionId: string }
  | { type: 'boarded' }
  | { type: 'cancel' }
  | { type: 'look'; detail: RailDetail }
  | { type: 'announce' }
  | { type: 'disembark' }
  | { type: 'skip' }
  | { type: 'arrived'; regionId: string }

const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value)
function cleanRequest(raw: unknown, route: RailRouteId): RailRequest | undefined {
  if (!record(raw) || raw.quest !== ESQUECIDO_ID || typeof raw.edge !== 'string' || !railRoutes[route].scene.arestas.includes(raw.edge)) return
  return {
    quest: ESQUECIDO_ID, edge: raw.edge,
    tentativas: typeof raw.tentativas === 'number' && Number.isSafeInteger(raw.tentativas) ? Math.max(1, Math.min(100, raw.tentativas)) : 1,
    unidades: Array.isArray(raw.unidades) ? raw.unidades.slice(0, 32).filter(u => typeof u === 'string' && u.length <= 100) : [],
  }
}

export function reduceRail(state: RailState, event: RailEvent): RailState {
  const trip = state.trip
  if (event.type === 'board') {
    if (trip || railRoutes[event.route]?.from.regionId !== event.regionId) return state
    const request = cleanRequest(event.request, event.route)
    if (event.request && !request) return state
    return { ...state, trip: { route: event.route, phase: 'boarding', request, announced: false, detail: 'window' } }
  }
  if (!trip) return state
  switch (event.type) {
    case 'boarded': return trip.phase === 'boarding' ? { ...state, trip: { ...trip, phase: 'aboard', request: undefined } } : state
    case 'cancel': return trip.phase === 'boarding' || trip.phase === 'arriving' ? { ...state, trip: undefined } : state
    case 'look': return trip.phase === 'aboard' ? { ...state, trip: { ...trip, detail: event.detail } } : state
    case 'announce': return trip.phase === 'aboard' && !trip.announced ? { ...state, trip: { ...trip, announced: true } } : state
    case 'disembark': return trip.phase === 'aboard' && trip.announced ? { ...state, trip: { ...trip, phase: 'arriving' } } : state
    case 'skip': return trip.phase === 'aboard' && state.seen ? { ...state, trip: { ...trip, phase: 'arriving' } } : state
    case 'arrived': return trip.phase === 'arriving' && event.regionId === railRoutes[trip.route].to.regionId ? { ...state, seen: true, trip: undefined } : state
  }
}

/** V1 de localização sem trem continua válido. Um trajeto interrompido
 * conserva o checkpoint espacial da plataforma até a montagem do destino.
 * Uma rota removida/corrompida não prende o jogador dentro do vagão. */
export function sanitizeRail(raw: unknown, regionId: string, regions: ReadonlyMap<string, RegionDef>): RailState | undefined {
  if (!record(raw) || raw.version !== 1) return
  const state: RailState = { version: 1, seen: raw.seen === true }
  const t = raw.trip
  if (!record(t) || typeof t.route !== 'string' || !Object.hasOwn(railRoutes, t.route)) return state
  const routeId = t.route as RailRouteId, route = railRoutes[routeId]
  if (regionId !== route.from.regionId || !regions.get(route.to.regionId)?.spawns[route.to.spawn] ||
      !regions.get(route.from.regionId)?.spawns[route.from.spawn]) return state
  if (t.phase !== 'boarding' && t.phase !== 'aboard' && t.phase !== 'arriving') return state
  const request = cleanRequest(t.request, routeId)
  if (t.phase === 'boarding' && t.request != null && !request) return state
  if (t.phase === 'arriving' && t.announced !== true && !state.seen) return state
  state.trip = { route: routeId, phase: t.phase, request: t.phase === 'boarding' ? request : undefined,
    announced: t.announced === true, detail: t.detail === 'passenger' ? 'passenger' : 'window' }
  return state
}
