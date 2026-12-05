import { lotEntry, streetReturn } from './doors'
import { missionById } from '../../data/missions'
import { stations } from '../game/city'
import { LANGS } from '../languages'
import { AVATAR_RADIUS, createNavigation } from './navigation'
import { distance, localPoint, regionObstacles, type Asset, type AtlasNode, type Box, type Point, type RegionDef } from './region'

const ID = /^[a-z0-9]+(?:[/-][a-z0-9]+)*$/
const LANG_CODES = new Set(LANGS.map(lang => lang.code))
const STATIONS = new Set(stations({ due: 0, newCards: 0, beast: null, quests: null, combos: [], leech: null }).map(s => s.id))
const positive = (n: number) => Number.isFinite(n) && n > 0
const color = (value: string) => /^#[a-f\d]{6}$/i.test(value)
export const outsideExits = (region: RegionDef, point: Point) =>
  region.exits.every(exit => distance(exit.at, point) > exit.radius + AVATAR_RADIUS)

export interface RegionAssetEntry {
  /** Bytes deste arquivo (zero para receitas). Dependências são outros IDs do mesmo catálogo. */
  bytes: number
  dependencies?: readonly string[]
  /** Disponível localmente no Artifact. */
  offline?: boolean
}

export type RegionAssets = Readonly<Record<string, RegionAssetEntry>>

function projections(a: Box, b: Box) {
  const { x, z } = localPoint(a, b.center)
  const sin = Math.abs(Math.sin(b.yaw - a.yaw)), cos = Math.abs(Math.cos(b.yaw - a.yaw))
  return Math.abs(x) < (a.width + b.width * cos + b.depth * sin) / 2 - 1e-8 &&
    Math.abs(z) < (a.depth + b.width * sin + b.depth * cos) / 2 - 1e-8
}

function regionErrors(region: RegionDef, catalog: RegionAssets) {
  const errors: string[] = []
  const verify = (ok: boolean, message: string) => { if (!ok) errors.push(message) }
  const { width, depth } = region.size
  const inside = ({ x, z }: Point, mx = 0, mz = mx) => Math.abs(x) + mx <= width / 2 && Math.abs(z) + mz <= depth / 2
  const keys = (ids: readonly string[], label: string) => verify(ids.every(id => ID.test(id)) && new Set(ids).size === ids.length, `IDs inválidos ou repetidos em ${label}`)
  const box = (b: Box) => {
    const sin = Math.abs(Math.sin(b.yaw)), cos = Math.abs(Math.cos(b.yaw))
    return positive(b.width) && positive(b.depth) &&
      inside(b.center, (b.width * cos + b.depth * sin) / 2, (b.depth * cos + b.width * sin) / 2)
  }
  verify(ID.test(region.id) && LANG_CODES.has(region.lang) && !!region.name.trim() && !!region.culture.trim(), 'identidade da região inválida')
  verify(region.kind === undefined || region.kind === 'outdoor' || region.kind === 'interior', 'tipo de região inválido')
  if (region.kind === 'interior') {
    verify(!!region.parent && !!region.parentLot && !!region.interior, 'interior sem pai, lote ou receita')
    verify(region.lots.length === 0 && region.exits.length === 1 && region.exits[0]?.kind === 'door', 'interior exige uma única porta para o pai')
    const room = region.interior
    if (room) {
      verify([room.floor, room.floorAccent, room.walls, room.trim, room.wood].every(color) &&
        Number.isFinite(room.doorX) && Math.abs(room.doorX) + 1 <= width / 2, 'receita de interior inválida')
      keys(room.furniture.map(item => item.id), 'móveis')
      for (const item of room.furniture) verify(box(item.bounds) && positive(item.height) && item.height <= 3 &&
        ['counter', 'shelves', 'table', 'cabinet', 'chair'].includes(item.kind) &&
        (!item.color || color(item.color)), `móvel inválido: ${item.id}`)
      verify(region.exits[0]?.at.x === room.doorX && Math.abs(region.exits[0]?.at.z - (depth / 2 - 0.9)) < 1e-6,
        'gatilho não coincide com a porta interna')
    }
  } else verify(!region.parent && !region.parentLot && !region.interior, 'região externa com dados de interior')
  verify(positive(width) && positive(depth) && width >= 2 && depth >= 2 && width <= 80 && depth <= 80, 'dimensões fora de 2–80 m')
  verify(Object.values(region.palette).every(color), 'paleta inválida')
  const view = region.view
  if (view) verify(Number.isFinite(view.yaw) && view.pitch >= 0.4 && view.pitch <= 0.82 &&
    view.distance >= 12 && view.distance <= 24 && view.targetHeight >= 1 && view.targetHeight <= 3, 'enquadramento inválido')
  const grid = region.terrain.heights
  if (grid) verify(Number.isInteger(grid.columns) && Number.isInteger(grid.rows) && grid.columns >= 2 && grid.rows >= 2 &&
    grid.meters.length === grid.columns * grid.rows && grid.meters.every(Number.isFinite), 'altura do terreno inválida')

  keys(region.lots.map(x => x.id), 'lotes')
  keys(region.props.map(x => x.id), 'props')
  keys(region.residents.map(x => x.id), 'moradores')
  keys(region.exits.map(x => x.id), 'saídas')
  keys(Object.keys(region.spawns), 'chegadas')
  verify(Object.hasOwn(region.spawns, 'home'), 'chegada home obrigatória')
  for (const lot of region.lots) verify(box(lot.bounds) && Number.isInteger(lot.floors) && lot.floors > 0 &&
    (!lot.finish || Object.values(lot.finish).every(color)), `lote inválido: ${lot.id}`)
  for (const [i, lot] of region.lots.entries()) {
    for (const other of region.lots.slice(i + 1)) {
      verify(!(projections(lot.bounds, other.bounds) && projections(other.bounds, lot.bounds)), `lotes sobrepostos: ${lot.id}, ${other.id}`)
    }
  }
  for (const prop of region.props) verify(inside(prop.at) && Number.isFinite(prop.yaw ?? 0) && positive(prop.scale ?? 1) && Number.isFinite(prop.elevation ?? 0) && (prop.elevation ?? 0) >= 0, `prop inválido: ${prop.id}`)
  for (const obstacle of regionObstacles(region)) {
    verify(obstacle.shape === 'circle' ? positive(obstacle.radius) && inside(obstacle.center, obstacle.radius) : box(obstacle.bounds), 'obstáculo fora da planta ou sem dimensão')
  }
  for (const path of region.terrain.paths) verify(path.points.length >= 2 && positive(path.width) && path.points.every(p => inside(p)), 'traçado de estrada inválido')
  const paint = region.terrain.paint
  if (paint?.plaza) {
    const { at, width: w, depth: d, stone, inlay } = paint.plaza
    verify(positive(w) && positive(d) && inside(at, w / 2, d / 2) && color(stone) && color(inlay), 'pintura da praça inválida')
  }
  for (const field of paint?.fields || []) verify(inside(field.at) && positive(field.width) && positive(field.depth) &&
    Number.isFinite(field.yaw) && color(field.color), 'talhão inválido')
  if (paint?.stream) verify(inside({ x: paint.stream.x, z: 0 }) && positive(paint.stream.width) && color(paint.stream.color), 'pintura do riacho inválida')
  for (const lot of region.lots) if (lot.station) verify(STATIONS.has(lot.station) && !!lot.door, `estação ou porta inválida: ${lot.id}`)
  for (const prop of region.props) if (prop.station) verify(STATIONS.has(prop.station) && !!prop.access, `estação ou acesso inválido: ${prop.id}`)
  for (const [i, resident] of region.residents.entries()) {
    verify(!!resident.name.trim() && !!resident.greeting.trim(), `morador sem nome ou fala: ${resident.id}`)
    // As definições de W06 são compartilhadas. O conteúdo da missão nasce no idioma da sessão.
    if (resident.missionId) verify(!!missionById(resident.missionId), `missão desconhecida: ${resident.missionId}`)
    for (const other of region.residents.slice(i + 1)) verify(distance(resident.at, other.at) >= AVATAR_RADIUS * 2, `moradores sobrepostos: ${resident.id}, ${other.id}`)
  }
  const doorLots = region.exits.filter(e => e.kind === 'door' && e.lotId).map(e => e.lotId)
  verify(new Set(doorLots).size === doorLots.length, 'duas portas no mesmo lote')
  for (const exit of region.exits) {
    verify((exit.kind === 'road' || exit.kind === 'portal' || exit.kind === 'door') && inside(exit.at, exit.radius) && positive(exit.radius) &&
      Number.isFinite(exit.preloadRadius) && exit.preloadRadius >= exit.radius && exit.preloadRadius <= 15 && !!exit.labelPt.trim(), `gatilho ou pré-carga inválido: ${exit.id}`)
  }

  const light = new Set(region.assets.light), hd = new Set(region.assets.hd)
  const assets = [...light, ...hd]
  keys(region.assets.light, 'catálogo Leve')
  keys(region.assets.hd, 'catálogo Alto')
  for (const id of assets) {
    const entry = Object.hasOwn(catalog, id) ? catalog[id] : undefined
    verify(!!entry && Number.isSafeInteger(entry.bytes) && entry.bytes >= 0, `ativo desconhecido ou tamanho inválido: ${id}`)
    if (!entry) continue
    if (light.has(id)) verify(!!entry.offline, `ativo Leve sem variante local: ${id}`)
    for (const dependency of entry.dependencies || []) {
      verify(light.has(id) ? light.has(dependency) : light.has(dependency) || hd.has(dependency), `dependência de ${id} não declarada: ${dependency}`)
    }
  }
  const uses: Asset[] = [region.terrain.ground, ...region.terrain.paths.map(p => p.surface),
    ...[...region.lots, ...region.props, ...region.residents].map(x => x.appearance)]
  if (region.terrain.splat) uses.push(region.terrain.splat)
  for (const use of uses) verify(light.has(use.light) && (!use.hd || hd.has(use.hd)), `aparência fora do catálogo regional: ${use.light}`)
  const bytes = (ids: Set<string>) => [...ids].reduce((sum, id) => sum + (catalog[id]?.bytes || 0), 0)
  const budget = region.budget
  verify(Number.isSafeInteger(budget.siteLightBytes) && budget.siteLightBytes >= bytes(light) && budget.siteLightBytes <= 3_000_000, 'orçamento Leve inválido')
  verify(Number.isSafeInteger(budget.siteHighBytes) && budget.siteHighBytes >= Math.max(budget.siteLightBytes, bytes(new Set(assets))) &&
    budget.siteHighBytes <= 5_000_000, 'orçamento Alto inválido')
  verify(budget.artifactAddedBytes === 0, 'a primeira fatia não adiciona binários ao Artifact')
  if (errors.length) return errors

  const nav = createNavigation(region)
  const checkPoint = (point: Point, label: string) => {
    verify(nav.walkable(point) && !!nav.path(region.spawns.home, point, 0), `ponto bloqueado ou inalcançável: ${label}`)
  }
  for (const [id, point] of Object.entries(region.spawns)) {
    checkPoint(point, id)
    verify(outsideExits(region, point), `chegada em gatilho: ${id}`)
  }
  for (const lot of region.lots) if (lot.door) checkPoint(lot.door, lot.id)
  for (const prop of region.props) if (prop.access) checkPoint(prop.access, prop.id)
  for (const resident of region.residents) checkPoint(resident.at, resident.id)
  for (const exit of region.exits) checkPoint(exit.at, exit.id)
  return errors
}

export function validateRegions(regions: readonly RegionDef[], assets: RegionAssets, atlas: readonly AtlasNode[] = []): string[] {
  const registry = new Map(regions.map(region => [region.id, region]))
  const nodes = new Map(atlas.map(node => [node.id, node]))
  const errors: string[] = []
  if (registry.size !== regions.length) errors.push('IDs de região repetidos')
  if (nodes.size !== atlas.length) errors.push('IDs de nó repetidos')
  for (const node of atlas) {
    if (registry.get(node.id)?.kind === 'interior' || !ID.test(node.id) || !LANG_CODES.has(node.lang) || !node.name.trim() || !node.place.trim() || !node.description.trim() ||
      !['available', 'planned'].includes(node.status) ||
      ![node.map.u, node.map.v].every(n => Number.isFinite(n) && n >= 0 && n <= 1) ||
      (node.status === 'available' ? registry.get(node.id)?.lang !== node.lang : registry.has(node.id))) errors.push(`${node.id}: nó do atlas inválido`)
  }
  for (const region of regions) {
    errors.push(...regionErrors(region, assets).map(error => `${region.id}: ${error}`))
    if (region.kind === 'interior') {
      const parent = registry.get(region.parent)
      if (!parent || parent.kind === 'interior' || parent.lang !== region.lang ||
          !parent.lots.some(lot => lot.id === region.parentLot) ||
          parent.exits.filter(exit => exit.kind === 'door' && exit.toRegion === region.id).length !== 1) {
        errors.push(`${region.id}: interior sem acesso exclusivo pelo pai`)
      }
    }
    for (const exit of region.exits) {
      const dest = registry.get(exit.toRegion)
      if (!dest || nodes.get(exit.toRegion)?.status === 'planned' || !Object.hasOwn(dest.spawns, exit.toSpawn)) {
        errors.push(`${region.id}: destino indisponível para ${exit.id}`)
      } else if (exit.kind === 'door') {
        const back = dest.exits.find(e => e.id === exit.pair)
        if (!back || back.kind !== 'door' || back.pair !== exit.id || back.toRegion !== region.id ||
            !Object.hasOwn(region.spawns, back.toSpawn) || !Number.isFinite(exit.arrivalYaw)) {
          errors.push(`${region.id}: porta sem par de ida e volta: ${exit.id}`)
          continue
        }
        if (region.kind === 'interior') {
          if (dest.id !== region.parent || dest.kind === 'interior' || back.lotId !== region.parentLot)
            errors.push(`${region.id}: porta não leva ao pai: ${exit.id}`)
        } else {
          const lot = region.lots.find(l => l.id === exit.lotId)
          if (dest.kind !== 'interior' || dest.parent !== region.id || !lot || dest.parentLot !== lot.id)
            errors.push(`${region.id}: porta não leva a um interior do lote: ${exit.id}`)
          else {
            const arrival = region.spawns[back.toSpawn]
            if (distance(exit.at, lotEntry(lot)) > 1e-6 || distance(arrival, streetReturn(lot)) > 1e-6 ||
                Math.abs(Math.sin((back.arrivalYaw - lot.bounds.yaw) / 2)) > 1e-6) {
              errors.push(`${region.id}: retorno não fica na calçada da mesma porta: ${exit.id}`)
            }
          }
        }
      } else if (region.kind === 'interior' || dest.kind === 'interior') {
        errors.push(`${region.id}: interior só é acessível por porta do pai: ${exit.id}`)
      } else if (!dest.exits.some(back => back.kind !== 'door' && back.toRegion === region.id && Object.hasOwn(region.spawns, back.toSpawn))) {
        errors.push(`${region.id}: saída sem rota de volta: ${exit.id}`)
      }
    }
  }
  return errors
}

export function registerRegions(regions: readonly RegionDef[], assets: RegionAssets, atlas?: readonly AtlasNode[]): ReadonlyMap<string, RegionDef> {
  const errors = validateRegions(regions, assets, atlas)
  if (errors.length) throw new Error(errors.join('\n'))
  return new Map(regions.map(region => [region.id, region]))
}
