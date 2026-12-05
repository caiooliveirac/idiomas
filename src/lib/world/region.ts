// W22 · Planta serializável. Origem no centro, norte em −z, unidades em metros.
import type { Npc, Station } from '../game/city'
import type { Lang } from '../languages'

export type Point = { x: number; z: number }
export type Box = { center: Point; width: number; depth: number; yaw: number }
export type Asset = { light: string; hd?: string }
export type Obstacle = { shape: 'box'; bounds: Box } | { shape: 'circle'; center: Point; radius: number }

export interface RegionLot {
  id: string; bounds: Box; floors: number; appearance: Asset
  station?: Station['id']; door?: Point; sign?: string
  finish?: { walls: string; roof: string; trim: string; storefront?: string; awning?: string }
}

export interface RegionProp {
  id: string; at: Point; yaw?: number; scale?: number; appearance: Asset; obstacle?: Obstacle
  station?: Station['id']; access?: Point; sign?: string; signLines?: readonly string[]
  /** Altura de um objeto sobre bancada ou fachada, em metros. */
  elevation?: number
}

export interface RegionResident {
  id: string; at: Point; name: string; greeting: string; appearance: Asset
  role?: Npc['role']; missionId?: string
}

export interface RegionExit {
  id: string; kind: 'road' | 'portal' | 'door'; at: Point; radius: number; preloadRadius: number
  toRegion: string; toSpawn: string; labelPt: string; sign?: string
  /** Portas têm uma contraparte exata. No exterior, lotId liga à fachada; yaw orienta a chegada no destino. */
  pair?: string; lotId?: string; arrivalYaw?: number
}

export interface TerrainPaint {
  plaza?: { at: Point; width: number; depth: number; stone: string; inlay: string }
  fields?: readonly { at: Point; width: number; depth: number; color: string; yaw: number }[]
  stream?: { x: number; width: number; color: string }
}

/** Receita sem malhas externas; a planta de cada móvel é também seu colisor. */
export interface InteriorFurniture {
  id: string
  kind: 'counter' | 'shelves' | 'table' | 'cabinet' | 'chair'
  bounds: Box
  height: number
  color?: string
}
export interface InteriorRecipe {
  floor: string; floorAccent: string; walls: string; trim: string; wood: string
  furniture: readonly InteriorFurniture[]
  /** Porta física na parede sul; o ponto de interação fica dentro da sala. */
  doorX: number
}

export interface RegionDef {
  id: string
  kind?: 'outdoor' | 'interior'
  /** Região exterior e lote que contém o interior. */
  parent?: string
  parentLot?: string
  interior?: InteriorRecipe
  lang: Lang['code']
  culture: string
  name: string
  size: { width: number; depth: number }
  palette: { sky: string; fog: string; sun: string; vegetation: string }
  view?: { yaw: number; pitch: number; distance: number; targetHeight: number }
  terrain: {
    heights?: { columns: number; rows: number; meters: readonly number[] }
    ground: Asset
    splat?: Asset
    paths: readonly { points: readonly Point[]; width: number; surface: Asset }[]
    obstacles: readonly Obstacle[]
    paint?: TerrainPaint
  }
  spawns: Readonly<Record<string, Point>>
  lots: readonly RegionLot[]
  props: readonly RegionProp[]
  residents: readonly RegionResident[]
  exits: readonly RegionExit[]
  assets: { light: readonly string[]; hd: readonly string[] }
  budget: { siteLightBytes: number; siteHighBytes: number; artifactAddedBytes: number }
}

export interface AtlasNode {
  id: RegionDef['id']
  lang: Lang['code']
  name: string
  place: string                 // país ou referência geográfica em português
  description: string          // usado também nas regiões planejadas
  map: { u: number; v: number }
  status: 'available' | 'planned'
}

export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)

export function localPoint(box: Box, point: Point): Point {
  const dx = point.x - box.center.x, dz = point.z - box.center.z
  const sin = Math.sin(box.yaw), cos = Math.cos(box.yaw)
  return { x: dx * cos - dz * sin, z: dx * sin + dz * cos }
}

export function regionObstacles(region: RegionDef): Obstacle[] {
  return [
    ...region.lots.map(lot => ({ shape: 'box' as const, bounds: lot.bounds })),
    ...region.props.flatMap(prop => prop.obstacle ? [prop.obstacle] : []),
    ...region.terrain.obstacles,
    ...(region.interior?.furniture || []).map(item => ({ shape: 'box' as const, bounds: item.bounds })),
  ]
}

export function heightAt(region: RegionDef, { x, z }: Point): number {
  const grid = region.terrain.heights
  if (!grid) return 0
  const col = Math.max(0, Math.min(1, x / region.size.width + 0.5)) * (grid.columns - 1)
  const row = Math.max(0, Math.min(1, z / region.size.depth + 0.5)) * (grid.rows - 1)
  const x0 = Math.min(Math.floor(col), grid.columns - 2), z0 = Math.min(Math.floor(row), grid.rows - 2)
  const u = col - x0, v = row - z0, i = z0 * grid.columns + x0
  const top = grid.meters[i] * (1 - u) + grid.meters[i + 1] * u
  const bottom = grid.meters[i + grid.columns] * (1 - u) + grid.meters[i + grid.columns + 1] * u
  return top * (1 - v) + bottom * v
}
