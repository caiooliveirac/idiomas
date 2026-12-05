import { atlasLinks, atlasNodes, validateAtlas, walkingLinks } from './atlas'
import type { RegionDef } from './region'
import { ALTSTADT, ALTSTADT_ASSETS, ALTSTADT_FRANCE_EXIT } from './regions/de-altstadt'
import { SAINT_CLAIRE, SAINT_CLAIRE_ASSETS } from './regions/fr-saint-claire'
import { registerRegions } from './regionValidation'

export const regionPlants: readonly RegionDef[] = [
  { ...ALTSTADT, exits: [ALTSTADT_FRANCE_EXIT] },
  SAINT_CLAIRE,
]
export const regionAssets = { ...ALTSTADT_ASSETS, ...SAINT_CLAIRE_ASSETS }

export function connectedCatalog() {
  const regions = registerRegions(regionPlants, regionAssets, atlasNodes)
  const walk = walkingLinks(regions)
  const routes = [...walk, ...atlasLinks]
  const errors = validateAtlas(atlasNodes, routes, regionPlants)
  if (errors.length) throw new Error(errors.join('\n'))
  return { regions, routes }
}

export const notebookRegion = (code: string) => regionPlants.find(region => region.lang === code)
