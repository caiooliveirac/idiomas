import { adaptLegacyRegion, legacyBudget } from '../regionLegacy'
import type { RegionDef } from '../region'
import { DE_WORLD } from '../worlds'

export const ALTSTADT = adaptLegacyRegion(DE_WORLD, {
  id: 'de-altstadt', culture: 'Praça de uma cidade histórica alemã.',
  lotRecipes: { arquivo: 'lot/stadtarchiv' },
  arrivals: { estrada: { x: -20.5, z: 2.8 } },
  exits: [{ id: 'estrada', kind: 'road', at: { x: -25, z: 2.8 }, radius: 1.55, preloadRadius: 14,
    toRegion: 'de-landstrasse', toSpawn: 'home', labelPt: 'Estrada' }],
})

const light = ['ground/meadow', 'ground/road', 'adventurer']

export const LANDSTRASSE: RegionDef = {
  id: 'de-landstrasse', lang: 'de', culture: 'Trecho de estrada que liga a praça ao campo.', name: 'Landstraße',
  size: { width: 30, depth: 18 },
  palette: { sky: '#c4d9ee', fog: '#d7e6ec', sun: '#fff0d0', vegetation: '#7e9258' },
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
