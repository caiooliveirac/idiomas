import { adaptLegacyRegion, legacyBudget, LEGACY_ASSETS } from '../regionLegacy'
import type { RegionDef, RegionExit, RegionProp } from '../region'
import type { RegionAssets } from '../regionValidation'
import { DE_WORLD } from '../worlds'

const germanyRoad: RegionExit = {
  id: 'estrada', kind: 'road', at: { x: -33, z: -1.5 }, radius: 1.55, preloadRadius: 14,
  toRegion: 'de-landstrasse', toSpawn: 'home', labelPt: 'Estrada', sign: 'Nach Frankreich',
}
// O catálogo da t6 troca a ligação provisória pela Route des Champs.
export const ALTSTADT_FRANCE_EXIT: RegionExit = {
  ...germanyRoad, toRegion: 'fr-saint-claire', toSpawn: 'allemagne', labelPt: 'Estrada para a França',
}

const legacy = adaptLegacyRegion(DE_WORLD, {
  id: 'de-altstadt', culture: 'Praça, casas em enxaimel e campos de uma cidade histórica alemã.',
  arrivals: { estrada: { x: -20.5, z: 2.8 } }, exits: [germanyRoad],
})

const size = { width: 76, depth: 62 }
const columns = 39, rows = 32
const meters = Array.from({ length: columns * rows }, (_, i) => {
  const x = (i % columns) * 2 - size.width / 2
  const z = Math.floor(i / columns) * 2 - size.depth / 2
  const edge = Math.max(0, (Math.abs(x) - 25) / 13, (Math.abs(z) - 20) / 11)
  const road = Math.min(1, Math.abs(z - 2.8 + Math.max(0, -x - 23) * 0.43) / 8)
  return Math.round(edge * edge * (0.55 + 1.8 * road * (0.6 + 0.4 * Math.cos(z * 0.19 + x * 0.14))) * 100) / 100
})
const orchard: RegionProp[] = [
  [-34, -19, 1.05], [-34, -11, 0.82], [-29, -14, 0.85], [-30, -22, 1.02],
  [-33, 11, 0.95], [-30, 19, 1.1], [-33, 23, 0.81], [-29, 27, 0.92],
  [-22, -25, 0.85], [-13, -26, 1.02], [4, -26, 0.95], [26, -24, 1.05],
  [33, -13, 1.3], [34, 1, 0.9], [30, 14, 1.05], [34, 23, 1.05],
].map(([x, z, scale], i) => ({
  id: `linde-${i + 1}`, at: { x, z }, scale, appearance: { light: 'prop/tree' },
  obstacle: { shape: 'circle', center: { x, z }, radius: 0.43 * scale },
}))

const townFurniture: RegionProp[] = [
  { id: 'feira-ervas', at: { x: 13.5, z: 1.3 }, yaw: -0.22, scale: 0.85, appearance: { light: 'prop/herb-stall' }, sign: 'Kräuter' },
  { id: 'cafe-oeste', at: { x: 4.6, z: -10.1 }, yaw: 0.48, appearance: { light: 'prop/cafe' } },
  { id: 'cafe-leste', at: { x: 10.0, z: -10.1 }, yaw: -0.39, appearance: { light: 'prop/cafe' } },
  { id: 'jardineira-arquivo', at: { x: -21.8, z: -10.7 }, appearance: { light: 'prop/planter' } },
  { id: 'jardineira-biblioteca', at: { x: -6.0, z: -10.7 }, appearance: { light: 'prop/planter' } },
  { id: 'jardineira-hospital', at: { x: -11.7, z: 10.8 }, appearance: { light: 'prop/planter' } },
  { id: 'jardineira-feira', at: { x: 10.4, z: 1.1 }, yaw: 0.46, appearance: { light: 'prop/planter' } },
].map(prop => ({
  ...prop, obstacle: { shape: 'circle' as const, center: prop.at,
    radius: prop.appearance.light === 'prop/herb-stall' ? 1.4 : 0.67 },
}))

const accents = ['prop/herb-stall', 'prop/cafe', 'prop/planter']
const lotRecipes = legacy.lots.map(lot => `lot/altstadt-${lot.id}`)

export const ALTSTADT: RegionDef = {
  ...legacy, size,
  palette: { sky: '#a9cad6', fog: '#c3d8ce', sun: '#ffedc8', vegetation: '#78874a' },
  view: { yaw: 0.10, pitch: 0.40, distance: 15.8, targetHeight: 2.8 },
  spawns: { ...legacy.spawns, home: { x: 0, z: -3.6 } },
  terrain: {
    ...legacy.terrain, ground: { light: 'ground/painted-plaza', hd: 'altstadt/plaster-normal' },
    splat: { light: 'ground/market-fields', hd: 'altstadt/plaster-grain' },
    heights: { columns, rows, meters },
    paths: [{
      points: [{ x: -14, z: 2.8 }, { x: -24, z: 2.8 }, { x: -29, z: 1.3 }, germanyRoad.at, { x: -38, z: -3.9 }],
      width: 4.25, surface: { light: 'ground/road' },
    }],
    obstacles: [
      ...legacy.terrain.obstacles,
      ...[-2.28, 2.28].map(dz => ({
        shape: 'circle' as const, center: { x: germanyRoad.at.x, z: germanyRoad.at.z + dz }, radius: 0.4,
      })),
    ],
  },
  lots: legacy.lots.map((lot, i) => ({ ...lot, appearance: { light: lotRecipes[i] } })),
  props: [...legacy.props, ...orchard, ...townFurniture],
  assets: {
    light: [...legacy.assets.light.filter(id => !id.startsWith('lot/') && !['ground/plaza', 'ground/meadow', 'fountain', 'tree-oak', 'tree-pine', 'ambulance', 'sedan'].includes(id)),
      'ground/painted-plaza', 'ground/market-fields', 'ground/road', ...accents, ...lotRecipes],
    hd: ['altstadt/plaster-grain', 'altstadt/plaster-normal', 'altstadt/linden', 'altstadt/basis-js', 'altstadt/basis-wasm', 'altstadt/basis-license'],
  },
  budget: { siteLightBytes: 2_100_000, siteHighBytes: 2_600_000, artifactAddedBytes: 0 },
}

export const ALTSTADT_ASSETS: RegionAssets = {
  ...LEGACY_ASSETS,
  // O catálogo da região usa receitas próprias para estas peças.
  ...Object.fromEntries(['fountain', 'tree', 'pine', 'ambulance', 'car'].map(kind => [`prop/${kind}`, { bytes: 0, offline: true }])),
  ...Object.fromEntries([...accents, ...lotRecipes].map(id => [id, { bytes: 0, offline: true }])),
  'ground/painted-plaza': { bytes: 0, offline: true },
  'ground/market-fields': { bytes: 0, offline: true },
  'altstadt/plaster-grain': { bytes: 40_000, dependencies: ['altstadt/basis-js', 'altstadt/basis-wasm'] },
  'altstadt/plaster-normal': { bytes: 300_000, dependencies: ['altstadt/basis-js', 'altstadt/basis-wasm'] },
  'altstadt/linden': { bytes: 100_000 },
  'altstadt/basis-js': { bytes: 100_000, dependencies: ['altstadt/basis-license'] },
  'altstadt/basis-wasm': { bytes: 650_000, dependencies: ['altstadt/basis-license'] },
  'altstadt/basis-license': { bytes: 12_000 },
}

const light = ['ground/meadow', 'ground/road', 'adventurer']

export const LANDSTRASSE: RegionDef = {
  id: 'de-landstrasse', lang: 'de', culture: 'Trecho de estrada que liga a praça ao campo.', name: 'Landstraße',
  size: { width: 30, depth: 18 },
  palette: { sky: '#a9cad6', fog: '#c3d8ce', sun: '#ffedc8', vegetation: '#78874a' },
  terrain: {
    ground: { light: 'ground/meadow' }, obstacles: [],
    paths: [{ points: [{ x: -15, z: 0 }, { x: 15, z: 0 }], width: 4, surface: { light: 'ground/road' } }],
  },
  spawns: { home: { x: 6.5, z: 0 } },
  lots: [], props: [], residents: [],
  exits: [{ id: 'altstadt', kind: 'road', at: { x: 12.5, z: 0 }, radius: 1.55, preloadRadius: 14,
    toRegion: ALTSTADT.id, toSpawn: 'estrada', labelPt: 'Voltar à Altstadt' }],
  assets: { light, hd: [] }, budget: legacyBudget(light),
}
