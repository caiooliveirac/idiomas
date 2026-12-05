import { atlasLinks, atlasNodes, validateAtlas, walkingLinks } from './atlas'
import type { RegionDef } from './region'
import { ALTSTADT, ALTSTADT_ASSETS, ALTSTADT_FRANCE_EXIT } from './regions/de-altstadt'
import { SAINT_CLAIRE, SAINT_CLAIRE_ASSETS } from './regions/fr-saint-claire'
import { registerRegions } from './regionValidation'
import { createPlaces, validatePlaces } from './places'
import { validateRailRoutes } from './travel/rail'
import { INTERIOR_ASSETS, withInteriors } from './regions/interiors'

export const regionPlants: readonly RegionDef[] = withInteriors([
  { ...ALTSTADT, exits: [ALTSTADT_FRANCE_EXIT] },
  SAINT_CLAIRE,
])
export const worldPlaces = createPlaces(regionPlants)
export const regionAssets = { ...ALTSTADT_ASSETS, ...SAINT_CLAIRE_ASSETS, ...INTERIOR_ASSETS }

export function connectedCatalog() {
  const regions = registerRegions(regionPlants, regionAssets, atlasNodes)
  // Interiores não são destinos diretos do mapa-múndi. O acesso físico é pela porta.
  const outdoors = regionPlants.filter(region => region.kind !== 'interior')
  const atlasRegions = new Map(outdoors.map(region => [region.id, {
    ...region, exits: region.exits.filter(exit => exit.kind !== 'door'),
  }]))
  const walk = walkingLinks(atlasRegions)
  const routes = [...walk, ...atlasLinks]
  const places = worldPlaces
  const errors = [...validateAtlas(atlasNodes, routes, outdoors), ...validatePlaces(places, regions), ...validateRailRoutes(regions, new Set(places.map(p => p.id)))]
  if (errors.length) throw new Error(errors.join('\n'))
  return { regions, routes, places }
}

export const notebookRegion = (code: string) => regionPlants.find(region => region.lang === code && region.kind !== 'interior')
