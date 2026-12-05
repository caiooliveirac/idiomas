// Adapta a planta leve do W21. O pacote HD do W21 continua exclusivo daquela vista.
import { greet, type Npc } from '../game/city'
import type { Lang } from '../languages'
import { arenaWalls, colliders, doorOf, placeNpcs, RPG_RESIDENTS, type BuildingStyle, type PropKind, type World } from './worlds'
import kit from './kit.json'
import type { Obstacle, Point, RegionDef } from './region'
import type { RegionAssets } from './regionValidation'

const LOT_STYLES: BuildingStyle[] = ['fachwerk', 'klinik', 'glass', 'brick', 'funk', 'plain']
const PROP_KINDS: PropKind[] = ['fountain', 'litfass', 'tree', 'pine', 'bush', 'flower', 'bench', 'lamp', 'ubahn', 'stall', 'ambulance', 'car', 'stage', 'arena']
const PROP_MODELS: Partial<Record<PropKind, string>> = {
  fountain: 'fountain', tree: 'tree-oak', pine: 'tree-pine', ambulance: 'ambulance', car: 'sedan',
}
const FACE_YAW = [0, Math.PI / 2, Math.PI, -Math.PI / 2]

export const LEGACY_ASSETS: RegionAssets = {
  ...Object.fromEntries(kit.map(entry => [entry.id, { bytes: entry.bytes, offline: true }])),
  ...Object.fromEntries(LOT_STYLES.map(style => [`lot/${style}`, { bytes: 0, offline: true }])),
  ...Object.fromEntries(PROP_KINDS.map(kind => [`prop/${kind}`, {
    bytes: 0, offline: true, dependencies: PROP_MODELS[kind] ? [PROP_MODELS[kind]] : [],
  }])),
  'lot/stadtarchiv': { bytes: 0, offline: true, dependencies: ['stadtarchiv'] },
  'ground/plaza': { bytes: 0, offline: true },
  'ground/meadow': { bytes: 0, offline: true },
  'ground/road': { bytes: 0, offline: true },
  'resident/worker': { bytes: 0, offline: true, dependencies: ['worker'] },
}

export function legacyBudget(ids: readonly string[]): RegionDef['budget'] {
  const bytes = [...new Set(ids)].reduce((sum, id) => sum + LEGACY_ASSETS[id].bytes, 0)
  return { siteLightBytes: bytes, siteHighBytes: bytes, artifactAddedBytes: 0 }
}

type Options = Pick<RegionDef, 'id' | 'culture' | 'exits'> & { arrivals?: Record<string, Point>; lotRecipes?: Record<string, string> }

export function adaptLegacyRegion(world: World, options: Options): RegionDef {
  const { circles } = colliders(world)
  const lots = world.buildings.map(b => ({
    id: b.id,
    bounds: { center: { x: b.x, z: b.z }, width: b.w, depth: b.d, yaw: FACE_YAW[b.face] },
    floors: b.floors, appearance: { light: options.lotRecipes?.[b.id] || `lot/${b.style}` }, station: b.station, door: doorOf(b), sign: b.sign?.text,
  }))
  let circleIndex = 0
  const props = world.props.map((p, i) => {
    const circle = p.kind === 'arena' ? undefined : circles[circleIndex++]
    const obstacle: Obstacle | undefined = circle && { shape: 'circle', center: { x: circle.x, z: circle.z }, radius: circle.r }
    const access = p.station ? { x: p.x - (p.kind === 'arena' ? 5.7 : 2.9), z: p.z } : undefined
    return {
      id: `${p.kind}-${i}`, at: { x: p.x, z: p.z }, yaw: p.rot, scale: p.scale,
      appearance: { light: `prop/${p.kind}` }, obstacle, station: p.station, access, sign: p.text?.[0],
    }
  })
  // W21 testa o poste da estação e deixa a arena livre. No beta, a escada e os blocos visíveis também bloqueiam.
  const obstacles: Obstacle[] = []
  const subway = world.props.find(p => p.kind === 'ubahn')
  if (subway) obstacles.push({
    shape: 'box', bounds: { center: { x: subway.x + 1.8, z: subway.z }, width: 2.5, depth: 3.2, yaw: 0 },
  })
  for (const arena of world.props.filter(p => p.kind === 'arena')) {
    for (const wall of arenaWalls()) obstacles.push({
      shape: 'box', bounds: { center: { x: arena.x + wall.x, z: arena.z + wall.z }, width: wall.width, depth: wall.depth, yaw: wall.yaw },
    })
  }
  const publicRoles: Npc[] = Object.keys(world.roleName).map((role, i) => ({
    id: `morador-${i}`, role, x: 0, y: 0, line: greet(world.code), go: '', done: false, tint: 0,
  }))
  const residents = [
    ...world.missionNpcs.map(m => ({
      id: m.mission, at: { x: m.x, z: m.z }, name: m.name, greeting: m.line,
      // moradora do RPG (Frau Keller) não é missão do caderno: entra como moradora comum
      appearance: { light: 'resident/worker' }, ...(RPG_RESIDENTS.has(m.mission) ? {} : { missionId: m.mission }),
    })),
    ...placeNpcs(world, publicRoles).map(p => ({
      id: p.npc.id,
      at: subway && p.npc.role === 'Viajante' ? { x: subway.x + 1.8, z: subway.z - 2.2 } : { x: p.x, z: p.z }, name: p.name, greeting: greet(world.code),
      appearance: { light: 'resident/worker' }, role: p.npc.role,
    })),
  ]
  const recipes = ['ground/plaza', 'ground/meadow', 'adventurer', 'resident/worker',
    ...lots.map(l => l.appearance.light), ...props.map(p => p.appearance.light)]
  const light = [...new Set(recipes.flatMap(id => [id, ...(LEGACY_ASSETS[id].dependencies || [])]))]
  return {
    id: options.id, lang: world.code as Lang['code'], culture: options.culture, name: world.title,
    size: { width: world.W, depth: world.D },
    palette: { sky: world.sky, fog: world.fog, sun: '#ffe9c9', vegetation: world.ground },
    terrain: { ground: { light: 'ground/plaza' }, paths: [], obstacles },
    spawns: { home: { ...world.spawn }, ...options.arrivals }, lots, props, residents, exits: options.exits,
    assets: { light, hd: [] }, budget: legacyBudget(light),
  }
}
