// Identidades do mundo independem da malha, da planta e dos nomes mostrados.
import { LANGS, type Lang } from '../languages'
import { LUGARES } from '../rpg/routines'
import { lotEntry } from './doors'
import { platforms } from './travel/rail'
import { createNavigation } from './navigation'
import type { Point, RegionDef } from './region'

export type PlaceKind = 'country' | 'city' | 'district' | 'establishment' | 'interior'
export interface Place {
  id: string
  kind: PlaceKind
  parent?: string
  name: string
  labelPt: string
  lang: Lang['code']
  entry: { regionId: string; point: Point }
  address: string // endereço de jogo, nunca endereço postal real
  rpgPlaceId?: string
}
export type Places = readonly Place[]
export const establishmentId = (regionId: string, lotId: string) => `${regionId}/lot/${lotId}`

// Números fictícios: não renumerar ao mover/adicionar lotes.
const FREIBURG: Record<string, { labelPt: string; name: string; number: number; rpgPlaceId?: string }> = {
  arquivo: { name: 'Stadtarchiv', labelPt: 'Arquivo municipal', number: 2, rpgPlaceId: 'archiv' },
  biblioteca: { name: 'Stadtbibliothek', labelPt: 'Biblioteca', number: 4 },
  apotheke: { name: 'Apotheke', labelPt: 'Farmácia', number: 6 },
  baeckerei: { name: 'Bäckerei Schmidt', labelPt: 'Padaria', number: 8 },
  radio: { name: 'Funkhaus', labelPt: 'Rádio', number: 10 },
  klinikum: { name: 'Klinikum', labelPt: 'Hospital', number: 12 },
  gruender: { name: 'Gründerzentrum', labelPt: 'Centro de empreendedorismo', number: 14 },
  ginasio: { name: 'Turnhalle', labelPt: 'Ginásio', number: 16 },
  muenster: { name: 'Münster', labelPt: 'Catedral', number: 1 },
  gasthaus: { name: 'Gasthaus', labelPt: 'Restaurante', number: 18, rpgPlaceId: 'weinstube' },
  werkstatt: { name: 'Uhrenwerkstatt Sommer', labelPt: 'Oficina de relógios', number: 22, rpgPlaceId: 'werkstatt' },
  antiquariat: { name: 'Antiquariat Brandt', labelPt: 'Antiquário', number: 24, rpgPlaceId: 'antiquariat' },
  'antiquariat-archiv': { name: 'Leseraum', labelPt: 'Sala lateral do antiquário', number: 26, rpgPlaceId: 'antiquariat' },
  kaufhaus: { name: 'Kaufhaus', labelPt: 'Loja de departamentos', number: 20 },
}
const SAINT_CLAIRE: Record<string, { labelPt: string; name?: string; number: number; rpgPlaceId?: string }> = {
  boulangerie: { labelPt: 'Padaria', number: 2, rpgPlaceId: 'fr-boulangerie' },
  cafe: { labelPt: 'Café', number: 4 },
  bistrot: { labelPt: 'Bistrô', number: 6 },
  radio: { labelPt: 'Rádio', number: 8 },
  archives: { labelPt: 'Arquivo', number: 10, rpgPlaceId: 'fr-archives' },
  bibliotheque: { labelPt: 'Biblioteca', number: 12, rpgPlaceId: 'fr-bibliotheque' },
  gymnase: { labelPt: 'Ginásio', number: 14 },
}

type AreaPlace = Pick<Place, 'id' | 'kind' | 'name' | 'labelPt' | 'address' | 'parent' | 'rpgPlaceId'>
interface AreaMetadata {
  trail: readonly AreaPlace[]
  lots: Readonly<Record<string, { name?: string; labelPt: string; number: number; rpgPlaceId?: string }>>
}
/** Novas cidades/bairros acrescentam metadados a este registro; motor, HUD e
 *  persistência continuam consultando a mesma árvore. */
const AREAS: Readonly<Record<string, AreaMetadata>> = {
  'de-altstadt': {
    trail: [
      { id: 'de', kind: 'country', name: 'Deutschland', labelPt: 'Alemanha', address: 'Deutschland' },
      { id: 'de-freiburg', kind: 'city', name: 'Freiburg', labelPt: 'Friburgo', address: 'Freiburg, Deutschland', parent: 'de' },
      { id: 'de-altstadt', kind: 'district', name: 'Münsterplatz', labelPt: 'Praça da catedral', address: 'Münsterplatz, Freiburg', parent: 'de-freiburg', rpgPlaceId: 'muensterplatz' },
    ],
    lots: FREIBURG,
  },
  'fr-saint-claire': {
    trail: [
      { id: 'fr', kind: 'country', name: 'France', labelPt: 'França', address: 'France' },
      { id: 'fr-saint-claire', kind: 'district', name: 'Quartier Saint-Claire', labelPt: 'Bairro Saint-Claire', address: 'Saint-Claire, France', parent: 'fr' },
    ],
    lots: SAINT_CLAIRE,
  },
}

export function createPlaces(regions: readonly RegionDef[]): Places {
  const result: Place[] = []
  for (const region of regions.filter(r => r.kind !== 'interior')) {
    const area = Object.hasOwn(AREAS, region.id) ? AREAS[region.id] : undefined
    if (!area) continue
    for (const place of area.trail) {
      if (result.some(p => p.id === place.id)) continue // país/cidade já registrado por outro bairro
      result.push({ ...place, lang: region.lang, entry: { regionId: region.id, point: region.spawns.home } })
    }
    const parent = result.find(p => p.id === region.id)
    if (!parent) continue
    for (const stop of Object.values(platforms).filter(s => s.regionId === region.id)) {
      if (!region.spawns[stop.spawn]) continue
      result.push({ id: stop.placeId, kind: 'establishment', parent: parent.id, lang: region.lang,
        name: stop.sign, labelPt: stop.labelPt, address: `${parent.address} · ${stop.spawn}`,
        entry: { regionId: region.id, point: region.spawns[stop.spawn] }, rpgPlaceId: stop.lang === 'de' ? 'haltestelle' : 'fr-gare' })
    }
    for (const lot of region.lots) {
      const meta = Object.hasOwn(area.lots, lot.id) ? area.lots[lot.id] : undefined
      result.push({
        id: establishmentId(region.id, lot.id), parent: parent.id, kind: 'establishment', lang: region.lang,
        name: lot.sign || meta?.name || lot.id, labelPt: meta?.labelPt || 'Estabelecimento',
        address: `${parent.address} · ${meta?.number ?? lot.id}`,
        entry: { regionId: region.id, point: lotEntry(lot) }, rpgPlaceId: meta?.rpgPlaceId,
      })
    }
  }
  for (const region of regions.filter(r => r.kind === 'interior')) {
    const parent = result.find(p => p.id === establishmentId(region.parent, region.parentLot))
    result.push({
      id: region.id, parent: parent?.id, kind: 'interior', lang: region.lang,
      name: region.name, labelPt: parent ? `Interior · ${parent.labelPt}` : 'Interior',
      address: parent?.address || region.id, rpgPlaceId: parent?.rpgPlaceId,
      entry: { regionId: region.id, point: region.spawns.home },
    })
  }
  return result
}

export const placeById = (places: Places, id: string) => places.find(p => p.id === id)

/** Da raiz ao nó. Limita a busca mesmo em árvore de dados malformada. */
export function placeTrail(places: Places, id: string): Place[] {
  const trail: Place[] = [], seen = new Set<string>()
  let node = placeById(places, id)
  while (node && !seen.has(node.id)) {
    seen.add(node.id)
    trail.unshift(node)
    node = placeById(places, node.parent)
  }
  return trail
}
export const breadcrumb = (places: Places, id: string) => placeTrail(places, id).map(p => p.name).join(' › ')

const ID = /^[a-z0-9]+(?:[/-][a-z0-9]+)*$/
const PARENTS: Record<PlaceKind, readonly PlaceKind[]> = { country: [], city: ['country'], district: ['country', 'city'], establishment: ['district', 'city'], interior: ['establishment'] }

export function validatePlaces(places: Places, regions: ReadonlyMap<string, RegionDef>): string[] {
  const errors: string[] = []
  const registry = new Map(places.map(p => [p.id, p]))
  const navs = new Map<string, ReturnType<typeof createNavigation>>()
  if (registry.size !== places.length) errors.push('IDs de lugar repetidos')
  for (const place of places) {
    const parent = registry.get(place.parent)
    const trail = placeTrail(places, place.id)
    if (!ID.test(place.id) || !place.name?.trim() || !place.labelPt?.trim() || !place.address?.trim() ||
        !LANGS.some(lang => lang.code === place.lang)) errors.push(`${place.id}: identidade de lugar inválida`)
    if (!Object.hasOwn(PARENTS, place.kind) || (place.kind === 'country' ? place.parent !== undefined :
      !parent || !PARENTS[place.kind].includes(parent.kind) || parent.lang !== place.lang || trail[0]?.kind !== 'country')) {
      errors.push(`${place.id}: pai inexistente ou hierarquia inválida`)
    }
    if (place.rpgPlaceId && !Object.hasOwn(LUGARES, place.rpgPlaceId)) errors.push(`${place.id}: LUGARES desconhecido`)
    const region = regions.get(place.entry?.regionId)
    if (!region || region.lang !== place.lang || !place.entry?.point) {
      errors.push(`${place.id}: região da entrada inválida`)
      continue
    }
    if (!navs.has(region.id)) navs.set(region.id, createNavigation(region))
    const nav = navs.get(region.id)
    if (!nav.walkable(place.entry.point) || !nav.path(region.spawns.home, place.entry.point, 0)) errors.push(`${place.id}: entrada inalcançável`)
    if (place.kind === 'interior' && (region.kind !== 'interior' || region.id !== place.id ||
      parent?.id !== establishmentId(region.parent, region.parentLot))) errors.push(`${place.id}: interior sem estabelecimento correspondente`)
  }
  for (const region of regions.values()) if (!registry.has(region.id)) errors.push(`${region.id}: região sem lugar`)
  return errors
}
