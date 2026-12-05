// Portas do W22: a frente de um lote é +z local, girado pelo yaw da planta.
import { type Point, type RegionDef, type RegionExit, type RegionLot } from './region'

export const DOOR_RADIUS = 0.65
export const DOOR_RETURN_DISTANCE = 1.25

export function lotEntry(lot: RegionLot): Point {
  const { center, depth, yaw } = lot.bounds
  return lot.door || { x: center.x + Math.sin(yaw) * (depth / 2 + 1.4), z: center.z + Math.cos(yaw) * (depth / 2 + 1.4) }
}

export function streetReturn(lot: RegionLot): Point {
  const at = lotEntry(lot), { yaw } = lot.bounds
  return { x: at.x + Math.sin(yaw) * DOOR_RETURN_DISTANCE, z: at.z + Math.cos(yaw) * DOOR_RETURN_DISTANCE }
}

/** Conecta por identidade, não por coordenadas copiadas da fachada.
 *  A planta interna declara sua saída 'street'; o catálogo resolve o lado da rua. */
export function connectInterior(parent: RegionDef, room: RegionDef): RegionDef {
  if (room.kind !== 'interior' || room.parent !== parent.id) throw new Error(`${room.id}: pai inválido`)
  const lot = parent.lots.find(l => l.id === room.parentLot)
  const back = room.exits.find(e => e.kind === 'door' && e.toRegion === parent.id)
  if (!lot || !back?.pair) throw new Error(`${room.id}: lote ou porta de saída ausente`)
  if (Object.hasOwn(parent.spawns, back.toSpawn) || parent.exits.some(e => e.id === back.pair || e.kind === 'door' && e.lotId === lot.id))
    throw new Error(`${room.id}: porta ou chegada já registrada no pai`)
  const enter: RegionExit = {
    id: back.pair, kind: 'door', lotId: lot.id, pair: back.id,
    at: lotEntry(lot), radius: DOOR_RADIUS, preloadRadius: 5,
    toRegion: room.id, toSpawn: 'home', arrivalYaw: Math.PI,
    labelPt: `Entrar · ${lot.sign || room.name}`, sign: lot.sign || room.name,
  }
  return {
    ...parent,
    spawns: { ...parent.spawns, [back.toSpawn]: streetReturn(lot) },
    exits: [...parent.exits, enter],
  }
}
